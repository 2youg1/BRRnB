import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import * as Schema from 'effect/Schema'
import baseline from '../fixtures/season-replay.json' with { type: 'json' }
import project from '../package.json' with { type: 'json' }
import { isWorldCommand, Slot, W, WorldSeed } from '../src/core.ts'
import type { Seed, StepResult, WorldCommand, WorldState } from '../src/core.ts'

const bot = createRequire(import.meta.url)('./season-bot.js') as {
  simulate(
    seed: Seed,
    policy: string,
    hooks: {
      trace(previous: WorldState, args: WorldCommand, step: StepResult): void
      onDay(state: WorldState): void
      limit?: number
    }
  ): { s: WorldState; valid: boolean; days: number; finished: boolean }
}

const natural = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))
const digest = Schema.String.check(Schema.isPattern(/^[a-f0-9]{64}$/))
const command = Schema.declare<WorldCommand>(isWorldCommand)
const outcome = Schema.Tuple([Schema.NullOr(Schema.String), natural, natural, Schema.Int, natural, natural])
const point = Schema.Struct({
  day: natural,
  bytes: natural,
  hash: digest,
  fields: Schema.Record(Schema.String, digest),
})
const trace = Schema.Struct({
  format: Schema.Literal(1),
  seed: Schema.declare<Seed>((value): value is Seed => WorldSeed.valid(value)),
  policy: Schema.NonEmptyString,
  commit: Schema.String,
  version: Schema.String,
  node: Schema.String,
  commands: Schema.NonEmptyArray(Schema.Tuple([command, outcome])),
  ends: Schema.Record(Schema.String, point),
  summary: Schema.Struct({
    days: natural,
    finished: Schema.Boolean,
    ending: Schema.NullOr(Schema.String),
    valid: Schema.Literal(true),
    commands: natural,
    rejected: natural,
    acceptedWithoutTimeChange: natural,
    counts: Schema.Record(Schema.String, natural),
    cashCents: Schema.Int,
    bytes: natural,
    checkpoints: natural,
  }),
})
export type Trace = typeof trace.Type
type Point = typeof point.Type
type CommandLine = Trace['commands'][number]
const decode = Schema.decodeUnknownSync(trace)
const hash = (text: string) => createHash('sha256').update(text).digest('hex')

export function decodeReplay(value: unknown): Trace {
  const file = decode(value)
  const count = file.commands.length
  const keys = Object.keys(file.ends)
  if (
    !file.ends[count] ||
    file.summary.commands !== count ||
    keys.length !== file.summary.checkpoints ||
    keys.some((k) => !/^[1-9][0-9]*$/.test(k) || Number(k) > count)
  )
    throw Error('回放的输入数量或检查点不完整')
  return file
}

function snapshot(state: WorldState): Point {
  const text = Slot.exportText(state)
  const fields = Object.entries(JSON.parse(text) as Record<string, unknown>).map(
    ([k, v]) => [k, hash(JSON.stringify(v))] as const
  )
  return {
    day: W.day(state),
    bytes: Buffer.byteLength(text),
    hash: hash(text),
    fields: Object.fromEntries(fields),
  }
}

function response({ s, error, events }: StepResult): typeof outcome.Type {
  return [error ?? null, s.t, s.loc, s.l.cash, s.seq, events.length]
}

function verify(state: WorldState, expected: Point, where: string) {
  const current = snapshot(state)
  const changed = Object.keys({ ...expected.fields, ...current.fields }).filter(
    (k) => expected.fields[k] !== current.fields[k]
  )
  if (
    changed.length ||
    current.hash !== expected.hash ||
    expected.day !== current.day ||
    expected.bytes !== current.bytes
  )
    throw Error(where + '，存档变化，顶层字段 ' + (changed.join(', ') || '顺序或检查点元数据'))
}

function revision() {
  const git = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: import.meta.dirname, encoding: 'utf8' })
  return git.status === 0 ? git.stdout.trim() : 'source'
}

export function record(seed: Seed, policy: string, limit?: number): Trace {
  const commands: CommandLine[] = []
  const ends: Record<number, Point> = {}
  const counts: Record<string, number> = {}
  let rejected = 0,
    acceptedWithoutTimeChange = 0
  const game = bot.simulate(seed, policy, {
    limit,
    trace(old, args, result) {
      counts[args[0]] = (counts[args[0]] ?? 0) + 1
      if (result.error) rejected++
      else if (result.s.t === old.t) acceptedWithoutTimeChange++
      commands.push([args, response(result)])
    },
    onDay(state) {
      ends[commands.length] = snapshot(state)
    },
  })
  ends[commands.length] = snapshot(game.s)
  return decodeReplay({
    format: 1,
    seed,
    policy,
    commit: revision(),
    version: project.version,
    node: process.version,
    commands,
    ends,
    summary: {
      days: game.days,
      finished: game.finished,
      ending: game.s.ending ?? null,
      valid: game.valid,
      commands: commands.length,
      rejected,
      acceptedWithoutTimeChange,
      counts,
      cashCents: game.s.l.cash,
      bytes: ends[commands.length].bytes,
      checkpoints: Object.keys(ends).length,
    },
  })
}

export function replay(file: Trace, every = 250, emit?: (i: number, state: WorldState) => void) {
  if (!Number.isSafeInteger(every) || every < 0) throw Error('重载间隔须为非负整数')
  let state = W.begin(file.seed, 'start'),
    reloads = 0,
    compared = 0
  for (const [index, [args, expected]] of file.commands.entries()) {
    const i = index + 1
    const before = expected[0] === null ? null : Slot.exportText(state)
    const result = W.step(state, ...args)
    const actual = response(result)
    const where = () =>
      '第 ' +
      i +
      ' 次输入 ' +
      JSON.stringify(args) +
      '，此前第 ' +
      W.day(state) +
      ' 天，模拟秒 ' +
      state.t +
      '，地点 ' +
      state.loc
    if (actual.some((n, k) => n !== expected[k]))
      throw Error(
        where() +
          '，拒绝理由、时刻、地点、余额分、流水序号、事件数应为 ' +
          JSON.stringify(expected) +
          '，实际为 ' +
          JSON.stringify(actual)
      )
    if (before !== null && (result.s !== state || before !== Slot.exportText(state)))
      throw Error(where() + '，拒绝后改变了原状态')
    const point = file.ends[i]
    if (point) {
      verify(result.s, point, where())
      compared++
    }
    if (emit && (point || i <= 24)) emit(i, result.s)
    if (every && (point || i % every === 0)) {
      const saved = point ?? snapshot(result.s)
      const loaded = Slot.read(Slot.exportText(result.s))
      if (!loaded.state) throw Error(where() + '，重载失败 ' + loaded.reason)
      verify(loaded.state, saved, where() + '，重载后')
      state = loaded.state
      reloads++
    } else state = result.s
  }
  return {
    seed: file.seed,
    policy: file.policy,
    commands: file.commands.length,
    compared,
    reloads,
    day: W.day(state),
  }
}

export function checkBaseline(file: Trace, expected: (typeof baseline.cases)[number]) {
  let start = 1
  for (const [n, digest] of Object.entries(expected.through)) {
    const actual = hash(JSON.stringify(file.commands.slice(0, Number(n))))
    assert.equal(
      actual,
      digest,
      file.seed + ' ' + file.policy + ' 回放变化，检查第 ' + start + '–' + n + ' 次输入'
    )
    start = Number(n) + 1
  }
  const { through, ...reference } = expected
  assert.ok(Object.hasOwn(through, file.commands.length), '基准缺少最后一条输入')
  const { days, finished, ending, commands, rejected, acceptedWithoutTimeChange, cashCents, checkpoints } =
    file.summary
  assert.deepEqual(
    {
      seed: file.seed,
      policy: file.policy,
      days,
      finished,
      ending,
      commands,
      rejected,
      acceptedWithoutTimeChange,
      cashCents,
      checkpoints,
    },
    reference
  )
}

function main([mode, input, option]: string[]) {
  if (!mode) {
    for (const expected of baseline.cases) {
      const file = record(expected.seed, expected.policy)
      checkBaseline(file, expected)
      console.log(JSON.stringify(replay(file)))
    }
  } else if (mode === 'record' && input?.trim() && option) {
    const file = record(WorldSeed.parse(input), option)
    console.error(JSON.stringify({ seed: file.seed, policy: file.policy, ...file.summary }))
    console.log(JSON.stringify(file))
  } else if ((mode === 'check' || mode === 'snapshots') && input) {
    const file = decodeReplay(JSON.parse(readFileSync(input, 'utf8')))
    const emit =
      mode === 'snapshots' ? (i: number, s: WorldState) => console.log(JSON.stringify([i, s])) : undefined
    const report = replay(file, Number(option ?? 250), emit)
    if (!emit) console.log(JSON.stringify({ recorded: file.commit, checked: revision(), ...report }))
  } else throw Error('使用 record <种子> <策略> 或 check <文件> [重载间隔]')
}

if (import.meta.main) main(process.argv.slice(2))

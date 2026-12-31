import type { Task, TaskJob } from '../src/tasks'
import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as cryptoTools from 'node:crypto'
import * as dockService from './dock-service.ts'
import followRouteDriver from './follow-route.ts'
import playWork from './play-work.ts'
import { jsonCopy } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { DistrictTrades } = runtime

const Tasks = runtime.Tasks
const { make, view, grade } = Tasks
const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
const nums = (s: string) => required(s.match(/-?\d+/g)).map(Number)

function solve(t: Task) {
  const { items, ref, prompt } = t
  const find = (predicate: (card: Task['items'][number], i: number) => boolean) => {
    const matches = items.map((p, i) => (predicate(p, i) ? i : -1)).filter((i) => i >= 0)
    assert.equal(matches.length, 1, t.mode + ' ' + prompt)
    return matches[0]
  }
  switch (t.mode) {
    case 'gauge': {
      assert.ok(ref && 'label' in ref)
      const [lo, hi] = ref.label.split(' ~ ').map(parseFloat)
      return find((v) => (+v.label >= lo && +v.label <= hi) === prompt.includes('入库'))
    }
    case 'scale': {
      assert.ok(ref && 'label' in ref)
      const n = parseInt(ref.label) - Number(required(ref.hint.match(/\d+/))[0])
      return find((v) => parseInt(v.label) === n)
    }
    case 'linen':
      return find((v) => v.aria.endsWith('卷边'))
    case 'window':
      assert.ok(ref && 'labels' in ref)
      return find((v) => v.label === ref.labels[4 - ref.labels.indexOf('空位')])
    case 'pair':
      assert.ok(ref && 'hint' in ref)
      return find((v) => v.hint === ref.hint && v.label !== ref.label)
    case 'dispatch': {
      const ready = items.filter((v) => prompt.includes(v.label)).sort((a, b) => a.hint.localeCompare(b.hint))
      assert.equal(ready.length, 2)
      return items.indexOf(ready[prompt.includes('最早') ? 0 : 1])
    }
    case 'rubbing': {
      assert.ok(ref && 'n' in ref)
      assert.ok(typeof ref.n === 'string')
      const t0 = required(ref.n.match(/.../g))
      const wanted = prompt.includes('上下') ? t0.reverse() : t0.map((r) => [...r].reverse().join(''))
      return find((v) => v.n === wanted.join(''))
    }
    case 'banquet': {
      const main = find((v) => v.label === '主桌')
      const shift = required({ 上: -3, 下: 3, 左: -1, 右: 1 }[required(prompt.match(/主桌(.)边/))[1]])
      const seat = main + shift
      if (Math.abs(shift) === 1) assert.equal(Math.floor(seat / 3), Math.floor(main / 3))
      return seat
    }
    case 'paper':
      assert.ok(ref && 'n' in ref)
      return find((v) => Array.isArray(v.n) && v.n.every((d, i) => Array.isArray(ref.n) && d === ref.n[i]))
    case 'snow':
      return find((v) => v.aria.startsWith('校车') && v.aria.endsWith('雪堆'))
    case 'tags':
      assert.ok(ref && 'label' in ref)
      return find((v) => ref.label === v.label + ' · ' + v.hint.slice(2))
    case 'lights':
      assert.ok(ref && 'aim' in ref)
      return ref.aim + (prompt.includes('左') ? 1 : -1) * Number(required(prompt.match(/\d+/))[0])
    case 'transfer': {
      assert.ok(ref && 'label' in ref)
      const gate = min(ref.label) + nums(prompt)[0]
      const first = Math.min(...items.map((v) => min(v.label)).filter((t) => t >= gate))
      return find((v) => min(v.label) === first)
    }
    case 'bundle':
      assert.ok(ref && 'label' in ref)
      return find((v) => nums(v.aria)[0] + nums(prompt)[0] === nums(ref.label)[0])
    case 'rosette': {
      assert.ok(ref && 'aria' in ref)
      const names = prompt.includes('逆') ? '上左下右' : '上右下左'
      return find((v) => v.aria.at(-1) === names[(names.indexOf(required(ref.aria.at(-1))) + 1) % 4])
    }
    case 'voucher':
      assert.ok(ref && 'label' in ref)
      return find((v) => nums(v.label)[0] + nums(prompt).reduce((a, b) => a + b) === nums(ref.label)[0])
    case 'seats':
      return find((v) => v.aria.includes((prompt.includes('右侧') ? '右' : '左') + '侧空空'))
    case 'formation': {
      assert.ok(ref && 'label' in ref)
      const parts = ref.label.split(' · ')
      if (prompt.includes('另一头')) parts.reverse()
      else parts.unshift(required(parts.pop()))
      return find((v) => v.label === parts.join(' · '))
    }
    case 'porthole':
      return find(
        (v) =>
          typeof v.n === 'string' &&
          v.n.split('1').length - 1 === nums(prompt)[0] + (prompt.includes('多') ? 1 : -1)
      )
    case 'bookcart': {
      assert.ok(ref && 'label' in ref)
      const [begin, end] = ref.label.split(' – ').map(min)
      return find((v) => min(v.label) >= begin && min(v.label) + nums(prompt)[0] <= end)
    }
    case 'slides': {
      assert.ok(ref && 'label' in ref)
      const [box, n] = nums(ref.label)
      return find((v) => nums(v.label)[0] === box && nums(v.hint)[0] === n + (prompt.includes('前一张') ? -1 : 1))
    }
    case 'orchard': {
      const ranks = items.map((v) => v.aria.split('碰伤').length - 1)
      const best = (prompt.includes('果酱') ? Math.max : Math.min)(...ranks)
      return find((_, i) => ranks[i] === best)
    }
    case 'coldbox': {
      assert.ok(ref && 'label' in ref)
      const [lo, hi] = nums(ref.label)
      return find((v) => (parseInt(v.label) < lo || parseInt(v.label) > hi) === prompt.includes('超出'))
    }
    case 'letters':
      assert.ok(ref && 'label' in ref)
      return find((v) => v.label === (prompt.includes('背贴') ? [...ref.label].reverse().join('') : ref.label))
    case 'entry':
      assert.ok(ref && 'label' in ref)
      return find((v) => ref.label.replace('A ', 'A') === v.label + ' · ' + v.hint)
    case 'patrol':
      return find((v) => v.hint === '亮灯' && !prompt.includes(v.label))
    case 'keys':
      assert.ok(ref && 'row' in ref)
      return find(({ n }) => typeof n === 'number' && !ref.row.some((key) => key === String(n)))
    case 'sign':
      return find((v) => prompt.includes(v.label))
    case 'park': {
      assert.ok(ref && 'closed' in ref)
      const slot = ref.row.indexOf(Number(required(prompt.match(/\d+/))[0]))
      assert.notEqual(slot, ref.closed)
      return 2 - slot
    }
    case 'dock':
      assert.ok(ref && 'crate' in ref)
      return find((v) => v.aria.endsWith(['左边', '中间', '右边'][ref.crate]))
    case 'count':
      return find((v) => v.n === Number(required(prompt.match(/\d+/))[0]))
    case 'lots':
      return find(
        (v) =>
          v.n ===
          (prompt.includes('从小') ? Math.min : Math.max)(
            ...items.map((i) => {
              assert.ok(typeof i.n === 'number')
              return i.n
            })
          )
      )
    case 'rack':
      return find((v) => prompt.includes(v.label + v.hint))
    case 'manifest':
      assert.ok(ref && 'label' in ref)
      return find((v) => ref.label === v.label + ' · ' + v.hint)
    case 'bands':
      assert.ok(ref && 'n' in ref)
      return find((v) => v.n === ref.n)
    case 'barcode':
      assert.ok(ref && 'n' in ref)
      return find((v) => typeof v.n === 'string' && [...v.n].reverse().join('') === ref.n)
    case 'clasp':
      return find((v) => v.aria.endsWith('打开'))
    case 'switchyard': {
      assert.ok(ref && 'n' in ref)
      assert.ok(typeof ref.n === 'object' && !Array.isArray(ref.n))
      let lane = ref.n.start
      for (const i of ref.n.ties) {
        if (lane === i) lane++
        else if (lane === i + 1) lane--
      }
      return lane
    }
    case 'clearance': {
      assert.ok(ref && 'label' in ref)
      const h = parseInt(ref.label)
      const bays = items.map((v) => parseInt(v.label)).filter((a) => a > h)
      return find((v) => parseInt(v.label) === Math.min(...bays))
    }
    case 'checkpoint': {
      assert.ok(ref && 'label' in ref)
      const [place, when] = ref.label.split(' · ')
      const read = (s: string) => min(s.slice(-5)) + (s.startsWith('次日') ? 1440 : 0)
      const turns = items.filter((v) => v.label === place && read(v.hint) >= read(when))
      const first = Math.min(...turns.map((v) => read(v.hint)))
      return find((v) => v.label === place && read(v.hint) === first)
    }
    case 'unload':
      assert.ok(ref && 'label' in ref)
      return find((v) => v.aria.includes('空'.repeat(parseInt(ref.label))))
    case 'collection':
      assert.ok(ref && 'label' in ref)
      return find((v) => ref.label === v.label + ' · ' + v.hint)
    case 'padding':
      assert.ok(ref && 'label' in ref)
      return find((v) => Array.isArray(v.n) && nums(ref.label).join() === v.n.join())
    case 'emptycage':
      return find((v) => v.aria.includes('遗留'))
    case 'topup':
      assert.ok(ref && 'hint' in ref)
      return find((v) => typeof v.n === 'number' && v.n + nums(ref.hint)[0] === nums(ref.label)[0])
    case 'defect':
      return find((v) => v.aria.endsWith('破损'))
    case 'shelffit':
      assert.ok(ref && 'n' in ref)
      return find((v) => Array.isArray(v.n) && v.n.every((n, i) => Array.isArray(ref.n) && n + ref.n[i] === 4))
    case 'batching': {
      assert.ok(ref && 'label' in ref)
      const nearest = Math.min(...items.filter((v) => v.label === ref.label).map((v) => nums(v.hint)[0]))
      return find((v) => v.label === ref.label && nums(v.hint)[0] === nearest)
    }
    case 'rotatebox':
      assert.ok(ref && 'n' in ref)
      return find((v) => typeof ref.n === 'number' && v.n === (ref.n + (prompt.includes('逆') ? 3 : 1)) % 4)
    case 'shortlist':
      assert.ok(ref && 'label' in ref)
      return find((v) => !nums(ref.label).includes(+v.label))
    default:
      assert.fail('unrecognized mode ' + t.mode)
  }
}

const modes = new Set()
let count = 0
const seen = Array.from({ length: 24 }, () => new Set())
assert.equal(DistrictTrades.length, 12)
assert.equal(new Set(DistrictTrades.map((j) => j[1])).size, 12)
for (const j of DistrictTrades) {
  assert.equal(j.length, 17)
  assert.equal(j[0], 0)
  assert.ok(j[2] < j[3] && j[4] > 0 && j[5] > 0 && j[6] >= 0)
  for (const k of [1, 10, 11, 12, 15, 16] as const) assert.ok(j[k].length)
}
const replay = cryptoTools.createHash('sha256')
for (const kind of ['trade', 'academy', 'local', 'drive'] as const)
  for (let zone = 0; zone < 12; zone++)
    for (let seed = 1; seed <= 16; seed++)
      for (let stage = 0; stage < 6; stage++) {
        const task = make(
          { seed, t: seed * 87631 },
          { kind, zone, name: '旧城回放', ...(seed % 2 ? { to: (zone + 1) % 12 } : {}) },
          stage
        )
        replay.update(JSON.stringify(task))
      }
assert.equal(replay.digest('hex'), '5c36f877ff39c9c94c8b684f2e95a32cae452874c5071434a8262c51064761e3')
for (const kind of ['trade', 'academy', 'local', 'drive'] as const) {
  const zones = kind === 'academy' ? [8] : Array.from({ length: 24 }, (_, i) => i)
  for (const zone of zones) {
    for (let seed = 1; seed <= 16; seed++) {
      const state = Object.freeze({ seed, t: seed * 87631 })
      const job = Object.freeze({
        kind,
        zone,
        name: kind === 'trade' && zone >= 12 ? DistrictTrades[zone - 12][1] : '工作台 <script>',
        ...(seed % 2 ? { to: (zone + 1) % 24 } : {}),
      })
      for (let stage = 0; stage < 6; stage++) {
        const t = make(state, job, stage)
        const saved = JSON.stringify(t)
        const task = jsonCopy(t)
        modes.add(t.mode)
        if (kind === 'local') seen[zone].add(t.mode)
        assert.deepEqual(make(state, job, stage), task)
        const html = view(task)
        assert.ok(!html.includes('<script>'))
        assert.ok(!/undefined|NaN/.test(html), t.mode)
        assert.equal((html.match(/data-go="task:/g) || []).length, t.items.length)
        assert.equal(new Set(t.items.map((v) => JSON.stringify(v))).size, t.items.length)
        const correct = solve(task)
        const results = t.items.map((_, i) => {
          assert.ok(html.includes('data-go="task:' + i + '"'))
          const score = grade(task, i)
          assert.deepEqual(score, grade(task, String(i)))
          assert.ok(score != null)
          assert.equal(score.ok, i === correct, t.mode)
          assert.ok(score.reply.length)
          return score.ok
        })
        assert.equal(results.filter(Boolean).length, 1)
        for (const bad of [
          null,
          false,
          undefined,
          NaN,
          Infinity,
          -1,
          '-1',
          '',
          t.items.length,
          0.5,
          '0.5',
          '1e0',
          'x',
          {},
        ])
          assert.equal(Reflect.apply(grade, undefined, [task, bad]), null)
        assert.equal(JSON.stringify(task), saved)
        count++
      }
    }
  }
}
const legacyModes = modes.size
assert.equal(legacyModes, 33)
assert.ok(seen.every((z) => z.size === 3))
console.log(
  count +
    ' work tasks verified across ' +
    modes.size +
    ' modes, with save/load, answer validation and direct controls.'
)

const positions = new Map<string, Set<number>>()
for (const kind of ['drive', 'local'] as const)
  for (let zone = 0; zone < 24; zone++) {
    for (let seed = 1; seed <= 12; seed++) {
      const name = '库台样本 <script>'
      const to = (zone + seed) % 24
      const job: TaskJob = { kind, zone, to, name, edition: 2 }
      const contract = {
        name,
        id: zone + '-' + seed,
        type: ['move', 'supply', 'fish', 'lock'][seed % 4],
        count: kind === 'drive' ? (seed % 2) + 2 : 0,
        gross: 178 + seed,
        delay: seed % 8,
      }
      const segments = 2 + (seed % 4)
      const state = { seed, job: contract, bench: { segments }, t: seed % 2 ? 86400 * seed - 330 : 87631 * seed }
      for (let step = 0; step < segments; step++) {
        const task = make(state, job, step)
        const saved = JSON.stringify(task)
        modes.add(task.mode)
        const rendered = view(jsonCopy(task))
        assert.doesNotMatch(rendered, /<script>|undefined|NaN/)
        assert.equal((rendered.match(/data-go="task:/g) || []).length, task.items.length)
        assert.equal((rendered.match(/aria-label=/g) || []).length >= task.items.length, true)
        const answer = solve(task)
        for (const [i] of task.items.entries()) assert.equal(required(grade(task, String(i))).ok, i === answer)
        assert.equal(grade(task, '-1'), null)
        assert.equal(grade(task, task.items.length), null)
        assert.equal(grade(task, '0.0'), null)
        assert.equal(JSON.stringify(make(state, job, step)), saved)
        if (task.station) {
          if (!positions.has(task.mode)) positions.set(task.mode, new Set())
          required(positions.get(task.mode)).add(answer)
        }
        count++
      }
    }
  }
assert.equal(modes.size, 50)
assert.equal(positions.size, 17)
for (const [key, v] of positions) assert.ok(v.size >= 2, key + ' has fixed answer')
console.log(count + ' tasks verified across ' + modes.size + ' modes. All 17 new stations vary answer position.')
const { W } = runtime
const { Bench } = runtime
function run(s: State, ...args: Command) {
  const result = W.step(s, ...args)
  assert.equal(result.error, undefined, result.error)
  assert.ok(W.validSave(jsonCopy(result.s)))
  return result.s
}
const initial = run(W.create(2030, 'easy'), 'leave')
for (const local of [true, false]) {
  const j = W.orders(initial).find((j) => j.from === initial.loc && !j.pro && (local ? !j.count : !!j.count))
  assert.ok(j != null)
  const staged = run(run(initial, 'reserve', j.id), 'load')
  const start = run(dockService.finish(staged, run), 'deliver')
  assert.ok(start.bench != null)
  assert.equal(start.bench.job.edition, 2)
  const old = structuredClone(start)
  assert.ok(old.bench != null)
  delete old.bench.job.edition
  old.bench.task = Bench.current(old, old.bench)
  assert.equal(old.bench.task.station, undefined)
  assert.ok(W.validSave(jsonCopy(old)))
  for (const first of [old, start]) {
    const bad = structuredClone(first)
    assert.ok(bad.bench != null)
    bad.bench.task.answer = (bad.bench.task.answer + 1) % bad.bench.task.items.length
    assert.equal(W.validSave(bad), false)
    const { through } = followRouteDriver
    const ready = through(run, first)
    assert.ok(first.bench != null)
    const wrong = run(ready, 'task', (solve(first.bench.task) + 1) % first.bench.task.items.length)
    const right = run(ready, 'task', solve(first.bench.task))
    assert.equal(wrong.t - right.t, 900)
    assert.ok(wrong.bench != null)
    assert.equal(wrong.bench.misses, 1)
    assert.ok(wrong.effort > right.effort)
    const paused = jsonCopy(first)
    let s = paused
    while (s.bench) s = run(through(run, s), 'task', solve(s.bench.task))
    s = dockService.finish(s, run)
    assert.ok(!s.loaded && !s.job)
    assert.ok(j != null)
    assert.equal(s.loc, j.to)
    assert.deepEqual(playWork(ready, 'task', solve(first.bench.task)).s, s)
    const quit = run(first, 'retire')
    assert.equal(quit.loaded, false)
    assert.ok(!quit.bench && !quit.job)
    assert.equal(quit.workMinutes, first.workMinutes)
  }
}
console.log(
  'Local and freight shifts pass versioned save validation, retries, retirement, direct and assisted play.'
)

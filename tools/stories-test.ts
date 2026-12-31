import type { Incident } from '../src/incidents'
import type { MajorType } from '../src/stories'
import { required } from './service.ts'
import { runtime } from './game.ts'
import { repair } from './play-service.ts'
import { dine } from './play-service.ts'
import { launder } from './play-service.ts'
import assert from 'node:assert/strict'
import playWork from './play-work.ts'
import { jsonCopy as restore } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'

const { W } = runtime
const { Stories } = runtime
const majors = new Set(['plow', 'tire', 'pipes', 'check', 'grid', 'detour', 'screen', 'spill', 'ramp', 'kitchen'])
const minor = {
  van: 'travel',
  water: 'eat',
  line: 'charge',
  lot: 'sleep',
  paper: 'load',
  drawer: 'move',
  road: 'deliver',
}
const count = Object.fromEntries(Object.entries(Stories).map(([type, rows]) => [type, rows.map(() => 0)]))
const seeds = 5000

assert.deepEqual(new Set(Object.keys(Stories)), new Set([...majors, ...Object.keys(minor)]))
assert.equal(
  new Set(
    Object.values(Stories)
      .flat()
      .map((row) => row[0])
  ).size,
  80
)
let overlaps = 0
for (let seed = 0; seed < seeds; seed++) {
  const { schedule } = W.create(seed)
  if (seed < 50) assert.deepEqual(restore(schedule), W.create(seed).schedule)
  const titles = new Set()
  for (const e of schedule) {
    assert.equal(e.major, majors.has(e.type))
    const row = Stories[e.type][required(e.variant)]
    assert.ok(row && Number.isInteger(e.variant))
    assert.ok(!titles.has(row[0]))
    titles.add(row[0])
    count[e.type][required(e.variant)]++
    if (!e.major && schedule.some((b) => b.major && b.at <= e.at && e.at < b.until)) overlaps++
  }
}
assert.ok(overlaps > 0)

function act(s: State, ...args: Command) {
  const { s: next, error } = playWork(s, ...args)
  assert.equal(error, undefined, JSON.stringify([...args, error]))
  return next
}

function trigger(s: State, type: string) {
  switch (type) {
    case 'plow':
    case 'tire':
    case 'van':
      return act(s, 'travel', 2)
    case 'water':
    case 'kitchen':
      return dine(s)
    case 'pipes':
      return launder({ ...s, loc: 2, odor: 2 }, 'van')
    case 'grid':
    case 'line':
      return act({ ...s, p: { ...s.p, charge: 0 } }, 'charge', 100)
    case 'lot':
      return act(s, 'sleep', 'park')
    case 'drawer':
      return act({ ...s, bed: 'roll' }, 'move', 'bed')
    case 'screen':
      return act(s, 'wait', 60)
    default: {
      const job = W.orders(s).find((j) => j.type === 'lock' && !j.pro)
      assert.ok(job != null)
      const loaded = act(act(s, 'reserve', job.id), 'load')
      return ['check', 'ramp', 'paper'].includes(type) ? loaded : act(loaded, 'deliver')
    }
  }
}

const base = { ...act(W.create(), 'leave'), schedule: [] }
const job = W.orders(base).find((j) => j.type === 'lock' && !j.pro)
const local = W.orders(base).find((j) => j.type === 'local')
const majorStory = (type: string): type is MajorType => majors.has(type)
for (const type of Object.keys(Stories) as (keyof typeof Stories)[]) {
  const rows = Stories[type]
  const event: Incident = majorStory(type)
    ? { key: type, type, major: true, at: 0, until: 2 * W.D }
    : { key: type, type, major: false, at: 0, until: W.D }
  const major = event.major
  assert.equal(rows.length, major ? 3 : type === 'van' ? 8 : 7)
  assert.equal(W.issues({ ...base, schedule: [event] })[0].title, rows[0][0])
  const normal = trigger(base, type)
  const average = count[type].reduce((a, b) => a + b) / rows.length
  for (const [variant, row] of rows.entries()) {
    assert.ok(Math.abs(count[type][variant] - average) < average * 0.15, row[0])
    const s = { ...base, schedule: [{ ...event, variant }] }
    const [e] = W.issues(restore(s))
    const effect = row[major ? 6 : 2]
    assert.equal(W.extra(s, type), effect)
    assert.equal(W.extra({ ...s, t: event.until }, type), 0)
    assert.ok(typeof effect === 'number' && e.price > 0 && e.min > 0 && effect > 0)
    if (major) {
      assert.ok(e.major)
      assert.deepEqual([e.title, e.body, e.remedy, e.price, e.min, e.result, e.extra], row.slice(0, 7))
      assert.equal(row[7], type === 'tire' || type === 'screen')
      assert.ok(local != null)
      assert.equal(W.loadMin(s, local), W.loadMin(base, local))
      assert.equal(W.haulMinutes(s, local) - W.haulMinutes(base, local), type === 'spill' ? effect : 0)
      assert.equal(W.bowlPrice(s) - W.bowlPrice(base), type === 'pipes' ? 8 : 0)
      const past = act(
        { ...s, t: event.until - 60, lastMeal: event.until - 60, lastRest: event.until - 60 },
        'wait',
        30
      )
      assert.ok(past.history.some((entry) => entry.title === e.title))
    } else {
      assert.ok(!e.major)
      assert.deepEqual([e.title, e.cmd, e.delay, e.body, e.remedy, e.price], row)
      assert.equal(e.cmd, minor[event.type])
      assert.ok(e.delay < 12 * 60)
    }
    const delayed = trigger(s, type)
    if (type === 'screen') {
      assert.ok(effect != null)
      assert.equal(s.p.charge - delayed.p.charge, (base.p.charge - normal.p.charge) * effect)
    } else {
      assert.ok(effect != null)
      assert.equal(delayed.t - normal.t, effect * 60 * (type === 'ramp' ? required(job).count : 1), e.title)
    }
    assert.deepEqual(delayed.cleared, major ? [] : [type])
    const solved = type === 'tire' ? repair(restore(s), e.key) : act(restore(s), 'resolve', type, 'cash')
    assert.equal(solved.l.cash, s.l.cash - e.price * 100)
    assert.equal(solved.t - s.t, e.min * 60)
    assert.equal(W.extra(solved, type), 0)
    assert.ok(playWork(solved, 'resolve', type, 'cash').error)
    if (major && row[7]) {
      assert.ok(playWork(s, 'resolve', type, 'self').error)
      if (type === 'tire') {
        const tools = { ...s, items: { tool: true } }
        assert.ok(W.step(tools, 'resolve', type, 'self').error)
        assert.ok(W.step(tools, 'resolve', type, 'cash').error)
        assert.equal(repair(tools, type).l.cash, solved.l.cash)
        continue
      }
      const fixed = act({ ...s, items: { tool: true } }, 'resolve', type, 'self')
      assert.equal(fixed.l.cash, s.l.cash)
      assert.equal(fixed.t - s.t, 155 * 60)
      assert.deepEqual(W.issues(fixed), [])
    }
  }
}

const evening: State = {
  ...base,
  t: 20 * W.H + 37 * 60,
  schedule: [
    { key: 'k', type: 'kitchen', major: true, variant: 0, at: 0, until: 2 * W.D },
    { key: 'w', type: 'water', major: false, variant: 3, at: 0, until: W.D },
  ],
}
const late = dine(evening)
assert.equal(late.t, W.D + 22 * 60)
assert.equal(late.l.cash, evening.l.cash - W.bowlPrice(evening) * 100)
assert.deepEqual(late.cleared, ['w'])
assert.equal(dine(restore(late)).t - late.t, (80 + 15) * 60)
const totals = Object.values(count).flat()
console.log(
  seeds +
    ' winters, 30 major and 50 minor stories, ' +
    overlaps +
    ' overlaps, ' +
    Math.min(...totals) +
    '–' +
    Math.max(...totals) +
    ' draws per story. All effects and remedies passed.'
)

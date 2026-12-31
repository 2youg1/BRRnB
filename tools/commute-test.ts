import type { WorkRoad } from '../src/work-state'
import { runtime } from './game.ts'
import { transact } from './motors-service.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import type { WorldState, WorldCommand } from '../src/core'
import { required, rawStep, restored as restoreState, jsonCopy } from './service.ts'

const { W, Slot } = runtime
const { Commute: C, Dispatch, Supply, Laundry, Ledger, Disruption, Pressures } = runtime
const clone = jsonCopy
const line = (...v: unknown[]) => v.join('|')
const ui = { label: line, line, note: line, row: line }
function act(s: WorldState, ...cmd: WorldCommand) {
  const original = clone(s)
  const r = W.step(s, ...cmd)
  assert.equal(r.error, undefined, JSON.stringify(cmd) + ' ' + r.error)
  assert.deepEqual(clone(s), original)
  assert.ok(W.validSave(clone(r.s)), JSON.stringify(cmd))
  assert.deepEqual(clone(W.step(restoreState(original), ...cmd).s), clone(r.s))
  return r.s
}
function deny(s: WorldState, ...cmd: unknown[]) {
  const original = clone(s)
  const r = rawStep(s, ...(cmd.length ? cmd : ['laundry', 'use', 'cuff']))
  assert.ok(r.error)
  assert.doesNotMatch(r.error, /undefined|not a function|cannot read/i)
  assert.equal(s, r.s)
  assert.deepEqual(clone(s), original)
}
function clean(s: WorldState, ...args: [string, (string | number)?]) {
  const result = act(s, 'laundry', ...args)
  const saved = Slot.decode(JSON.stringify(result))
  assert.deepEqual(saved, clone(result))
  return saved
}
function wash(s: WorldState) {
  const c = Laundry.cuff(s)
  const seen = clean(s, 'use', 'cuff')
  deny(seen, 'laundry', 'probe', c.side === 'l' ? 'r' : 'l')
  deny(seen, 'laundry', 'coin')
  const ready = clean(seen, 'probe', c.side)
  assert.equal(clean(ready, 'quit').l.cash, s.l.cash)
  const paid = clean(ready, 'coin')
  deny(paid, 'laundry', 'coin')
  deny(paid, 'laundry', 'scrub', '1' + c.marks[1])
  deny(paid, 'laundry', 'scrub', '0' + c.marks[2])
  deny(paid, 'laundry', 'stamp', c.number)
  const switched = clone(paid)
  Reflect.set(required(switched.l.entries.at(-1)), 'label', '其他收费')
  assert.equal(Slot.decode(JSON.stringify(switched)), null)
  const abort = clean(paid, 'quit')
  assert.equal(abort.l.cash, paid.l.cash)
  assert.equal(C.until({ ...abort, t: abort.t + W.H }), 0)
  const stripped = clean(paid, 'scrub', '0' + c.marks[0])
  deny(stripped, 'laundry', 'scrub', '0' + c.marks[0])
  const washed = clean(clean(stripped, 'scrub', '2' + c.marks[2]), 'scrub', '1' + c.marks[1])
  deny(washed, 'laundry', 'hang', '00')
  const left = required([0, 1, 2].find((n) => n !== c.blocked && n + c.width <= 4 && n + c.width !== c.blocked))
  const dry = clean(washed, 'hang', String(left) + (left + c.width))
  deny(
    dry,
    'laundry',
    'stamp',
    c.tags.find((v) => v !== c.number)
  )
  const last = clean(dry, 'quit')
  assert.equal(last.t, s.t + 600)
  assert.equal(C.until(last), 0)
  assert.equal(C.until({ ...last, t: last.t + W.H }), 0)
  assert.ok(Dispatch.status(last, 8).clothes)
  const issued = clean(dry, 'stamp', c.number)
  assert.equal(issued.laundryShift, undefined)
  deny(issued, 'laundry', 'stamp', c.number)
  required(last.access).cuff = required(issued.access).cuff
  assert.equal(Slot.decode(JSON.stringify(last)), null)
  return issued
}
let driver = W.begin(2030, 'start', { savings: 3000, months: 2 })
for (const cmd of [['opening', 'skip'], ['leave'], ['opening', 'skip']] satisfies WorldCommand[])
  driver = act(driver, ...cmd)
const foot = transact(act(driver, 'garage', 'review', 'sell'), 'sell', undefined, act)
function fixture(loc: number, min = 480, base = foot) {
  const t = W.D + min * 60
  const s = {
    ...clone(base),
    loc,
    t,
    lastMeal: t,
    lastRest: t,
    schedule: [],
    access: { soil: 99, addressUntil: 0 },
  }
  Supply.tick(s)
  assert.ok(W.validSave(s))
  return s
}
const source = fixture(11)
assert.ok(Dispatch.dirty(source))
assert.ok(Dispatch.status(source, 8).clothes)
const q = C.quick(source)
assert.equal(q.reason, '')
assert.match(C.counter(source, ui), /nav:laundry/)
deny(source, 'dispatch', 'quick')
const washed = wash(source)
assert.equal(washed.t - source.t, 600)
assert.equal(washed.l.cash, source.l.cash - 900)
assert.equal(C.until(washed), q.until)
assert.match(C.counter(washed, ui), /到期/)
assert.ok(Dispatch.dirty(washed))
assert.ok(!Dispatch.status(washed, 8).clothes)
assert.ok(Dispatch.status(washed, 11).mail)
assert.ok(Dispatch.status({ ...washed, t: q.until }, 8).clothes)
assert.ok(!Dispatch.status({ ...washed, t: q.until - 60 }, 8).clothes)
assert.equal(C.until({ ...washed, t: q.until - 1 }), q.until)
assert.equal(C.until({ ...washed, t: q.until }), 0)
const legacy = clone(source)
assert.ok(Ledger.post(legacy.l, 'pay' + ++legacy.seq, '南湾早班 · 袖口快洗', -900, source.t))
legacy.t += 600
assert.equal(C.until(required(Slot.decode(JSON.stringify(legacy)))), q.until)
assert.equal(C.until({ ...legacy, t: q.until }), 0)
deny(washed)
deny(fixture(11, 389))
deny(fixture(11, 491))
deny({ ...source, t: W.D + 490 * 60 + 1 })
deny({ ...source, l: { ...source.l, cash: 899 } })
deny(Object.assign({ ...source }, { job: { type: 'local' } }))
deny({ ...source, loaded: true })
deny(fixture(10))
deny({ ...source, access: { soil: 0 } })
deny({ ...source, pressureTable: [{ key: 'linen', at: 0, until: W.end, permanent: false }] })
const water = { ...source, seed: 2031, t: 68 * W.D + 7 * W.H, pressureTable: [] }
assert.ok(!Pressures.has(water, 'linen') && Disruption.grid(water, 11).water < 0.55)
assert.match(C.quick(water).reason, /减供/)
deny(water)
assert.equal(C.quick(fixture(11, 390)).reason, '')
assert.equal(C.quick(fixture(11, 490)).reason, '')
for (const minute of [390, 419, 490]) {
  const point = fixture(11, minute)
  assert.equal(C.until(wash(point)), point.t + 130 * 60)
}
for (let d = 0; d < 100; d++) {
  const c = Laundry.cuff({ ...source, t: d * W.D + 7 * W.H })
  assert.equal(new Set(c.marks).size, 3)
  assert.equal(new Set(c.tags).size, 3)
  assert.ok(c.tags.includes(c.number))
  assert.ok([0, 1, 2].some((n) => n !== c.blocked && n + c.width <= 4 && n + c.width !== c.blocked))
}
const west = through(act, act(washed, 'travel', 8))
assert.equal(west.loc, 8)
assert.ok(!Dispatch.status(west, 8).clothes)
assert.ok((west.t - source.t) / 60 <= 60)
for (const [from, to] of [
  [10, 4],
  [15, 16],
  [23, 18],
] as const) {
  const s = fixture(from, 475)
  const regular: Pick<WorkRoad, 'shuttle'> & { bus: boolean; fee: number; min: number; notice: string } = {
    bus: true,
    min: 62,
    fee: 3,
    notice: '支路限行',
  }
  const fast = C.route(s, from, to, regular)
  assert.equal(fast.fee, 5)
  assert.equal(fast.min, 52)
  assert.ok(fast.shuttle)
  assert.equal(fast.shuttle.ride, 42)
  assert.equal(fast.shuttle.wait, 5)
  assert.equal(fast.shuttle.walk, 5)
  assert.equal(fast.shuttle.depart, s.t + 600)
  assert.match(fast.notice, /支路限行/)
  assert.match(C.view(s, ui), /07:05、08:05/)
  assert.ok(!C.board(fixture(from, 475, driver)))
  assert.equal(C.route(s, from, to, regular, true), regular)
  assert.equal(C.route(s, from, to, regular, false).min, 52)
  assert.equal(C.route(Object.assign({ ...s }, { job: {} }), from, to, regular), regular)
  assert.equal(C.route({ ...s, loaded: true }, from, to, regular), regular)
  assert.equal(C.route(s, to, from, regular), regular)
  assert.equal(C.route(s, from, 11, regular), regular)
  for (const m of [405, 421, 465, 481]) assert.equal(C.route(fixture(from, m), from, to, regular), regular)
  for (const m of [406, 420, 466, 480]) assert.ok(C.route(fixture(from, m), from, to, regular).shuttle)
  const cancelled: WorldState = {
    ...s,
    t: s.t + W.D,
    pressureTable: [{ key: 'ferries', at: 0, until: W.end, permanent: false }],
  }
  assert.ok(!required(C.board(cancelled)).available)
  const route = W.road(s, from, to)
  assert.ok(route.shuttle)
  const going = act(s, 'travel', to)
  assert.equal(going.loc, from)
  assert.ok(required(going.journey).bus)
  deny(going, 'drive', 'on')
  const here = through(act, going)
  assert.equal(here.loc, to)
  assert.equal(here.t - s.t, route.min * 60)
  assert.equal(here.l.cash, s.l.cash - 500)
  assert.equal(here.travelMinutes - s.travelMinutes, route.min)
  assert.equal(here.tank, undefined)
}
console.log('接驳时刻、车费、步行候车、旧公交回退、袖口快洗、地址和现场签到通过')

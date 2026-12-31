import type { MajorType, MinorType } from '../src/stories'
import { required } from './service.ts'
import { jsonCopy as restore } from './service.ts'
import { runtime } from './game.ts'
import { repair } from './play-service.ts'
import { dine } from './play-service.ts'
import assert from 'node:assert/strict'
import usePlayWork from './play-work.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Ledger, Trades } = runtime

const { W } = runtime

function act(s: State, ...args: Command) {
  const result = usePlayWork(s, ...args)
  assert.equal(
    result.error,
    undefined,
    [...args, result.error].map((v) => (typeof v === 'object' ? JSON.stringify(v) : v)).join(' ')
  )
  assert.equal(
    result.s.l.cash,
    result.s.l.entries.reduce((total, row) => total + row.amount, 0)
  )
  return result.s
}

function reject(s: State, ...args: Command) {
  const before = restore(s)
  const result = usePlayWork(s, ...args)
  assert.ok(result.error)
  assert.deepEqual(result.events, [])
  assert.deepEqual(result.s, before)
  assert.deepEqual(s, before)
}

function city(major: MajorType, minor: MinorType) {
  const s = act(W.create(), 'leave')
  s.schedule = [{ key: major, type: major, major: true, at: 0, until: W.D * 2 }]
  if (minor) s.schedule.push({ key: minor, type: minor, major: false, at: 0, until: W.D })
  return s
}

const lengths = new Set()
let overlaps = 0
for (let seed = 0; seed < 32; seed++) {
  const s = W.create(seed)
  assert.deepEqual(W.issues(s), [])
  for (const e of s.schedule) {
    const active = (t: number) => W.issues({ ...s, t }).some((row) => row.key === e.key)
    assert.ok(!active(e.at - 1) && active(e.at) && active(e.until - 1) && !active(e.until))
    if (e.major) lengths.add((e.until - e.at) / W.D)
    else {
      assert.equal(e.until - e.at, W.D)
      const present = W.issues({ ...s, t: e.at })
      const issue = required(present.find((x) => x.key === e.key))
      assert.ok('delay' in issue && issue.delay < 720)
      if (present.some((x) => x.major)) overlaps++
    }
  }
}
assert.deepEqual(lengths, new Set([2, 3]))
assert.ok(overlaps > 0)

const both = city('pipes', 'water')
assert.equal(W.bowlPrice(both), 22)
reject(both, 'eat', 'food')
const first = dine(both)
assert.equal(first.t - both.t, (15 + 105) * 60)
assert.equal(first.lastMeal, both.t + 109 * 60)
assert.equal(first.l.cash, both.l.cash - 2200)
assert.deepEqual(first.cleared, ['water'])
const next = dine(restore(first))
assert.equal(next.t - first.t, 15 * 60)
assert.equal(next.l.cash, first.l.cash - 2200)
reject(next, 'resolve', 'water')
const solved = act(next, 'resolve', 'pipes')
assert.deepEqual(solved, act(restore(next), 'resolve', 'pipes'))
assert.equal(solved.l.cash, next.l.cash - 5200)
assert.equal(solved.t - next.t, 30 * 60)
assert.equal(W.bowlPrice(solved), 14)
assert.deepEqual(W.issues(solved), [])
reject(restore(solved), 'resolve', 'pipes')

const poor = city('tire', 'van')
assert.ok(Ledger.post(poor.l, 'rent', '前一笔支出', 1599 - poor.l.cash, poor.t, -required(poor.l.notes)))
assert.equal(poor.l.cash, 1599)
assert.equal(poor.l.notes, 0)
reject(poor, 'resolve', 'van')
reject(poor, 'resolve', 'tire')
reject(poor, 'resolve', 'tire', 'self')
poor.items.tool = true
reject(poor, 'resolve', 'tire', 'self')
const quote = act(act(poor, 'workshop', 'call', 'tire'), 'workshop', 'inspect')
reject(quote, 'workshop', 'authorize')
const left = act(quote, 'workshop', 'quit')
assert.equal(left.l.cash, poor.l.cash)
assert.equal(W.extra(left, 'tire'), 75)
const funded = city('tire', 'van')
const fixed = repair(funded, 'tire')
assert.equal(fixed.l.cash, funded.l.cash - 9800)
assert.equal(fixed.t - funded.t, 50 * 60)
assert.deepEqual(
  W.issues(fixed).map((e) => e.type),
  ['van']
)
assert.equal(W.road(poor, 0, 2).min - W.road(fixed, 0, 2).min, 75)

const plow = city('plow', 'van')
const road = W.road(plow, 0, 2, true)
const there = act(plow, 'travel', 2)
assert.equal(there.travelMinutes, road.min + 55 + 130)
assert.equal(there.t - plow.t, there.travelMinutes * 60)
assert.equal(there.l.cash, plow.l.cash - road.fee * 100)
assert.equal(W.road(there, 2, 0).min, road.min + 55)
assert.deepEqual(there.cleared, ['van'])

const dispatch = city('check', 'paper')
const job = required(W.orders(dispatch).find((j) => j.type === 'lock' && !j.pro))
const reserved = act(dispatch, 'reserve', job.id)
const loaded = act(reserved, 'load')
const loadMinutes = 18 + 9 * job.count + 65 + 110
assert.equal(loaded.t - reserved.t, loadMinutes * 60)
assert.equal(loaded.workMinutes, loadMinutes)
assert.equal(loaded.l.cash, reserved.l.cash - job.cost * 100)
assert.deepEqual(loaded.cleared, ['paper'])
reject(restore(loaded), 'load')
const delivered = act(restore(loaded), 'deliver')
assert.deepEqual(delivered, act(loaded, 'deliver'))
assert.equal(W.bills(delivered), job.gross * 100)
assert.equal(delivered.l.cash, loaded.l.cash)
reject(delivered, 'deliver')

const queue = city('detour', 'road')
queue.loc = 2
const linen = required(W.orders(queue).find((j) => j.type === 'clean'))
const truck = act(act(queue, 'reserve', linen.id), 'load')
const signed = act(restore(truck), 'deliver')
const trip = linen.duration + W.road(truck, linen.from, linen.to, true).min + 95 + 120
assert.equal(signed.t - truck.t, trip * 60)
assert.equal(signed.workMinutes - truck.workMinutes, trip)
assert.equal(required(signed.l.entries.at(-1)).at, signed.t)
assert.equal(signed.l.cash, truck.l.cash + linen.gross * 100)
assert.deepEqual(signed.cleared, ['road'])

const grid = city('grid', 'line')
grid.p.charge = 50
const queued = act(grid, 'charge', 100)
assert.equal(queued.t - grid.t, (4 + 67 + 120 + 160) * 60)
assert.equal(queued.p.charge, queued.p.capacity)
assert.equal(queued.warmUntil, grid.warmUntil)
assert.equal(grid.l.cash - queued.l.cash, 900)
assert.equal(queued.l.cash, grid.l.cash - W.chargeFee(grid, 100) * 100)
assert.deepEqual(queued.cleared, ['line'])
const bypass = act(grid, 'resolve', 'line')
assert.equal(bypass.l.cash, grid.l.cash - 1500)
reject(restore(bypass), 'resolve', 'line')
const charged = act(bypass, 'charge', 100)
assert.equal(charged.t - bypass.t, (4 + 67 + 120) * 60)
assert.equal(charged.l.cash, bypass.l.cash - W.chargeFee(bypass, 100) * 100)
assert.equal(charged.p.cycles, 1)

const drawer = city('screen', 'drawer')
drawer.bed = 'roll'
const bed = act(drawer, 'move', 'bed')
assert.equal(bed.t - drawer.t, (95 + 10) * 60)
assert.equal(act(restore(bed), 'move', 'bed').t - bed.t, 10 * 60)
const lot = city('ramp', 'lot')
lot.t = 18 * W.H
const plain = { ...lot, schedule: [] }
assert.equal(sleepPlan(lot, 'rough').estimate, sleepPlan(plain, 'rough').estimate)
const night = act(lot, 'sleep', 'park')
assert.equal(night.t - act(plain, 'sleep', 'park').t, 100 * 60)
assert.deepEqual(night.cleared, ['lot'])
console.log('Incident effects passed: 2–3 day windows, overlapping delays, fees, remedies, dispatch and replay')

const badgeDay = city('spill', 'paper')
badgeDay.schedule.forEach((e) => {
  Object.assign(e, { key: '1-' + e.type })
})
Object.assign(badgeDay.schedule[1], { variant: 1 })
const stamp = required(W.delayFor(badgeDay, 'clockin'))
assert.equal(stamp.delay, 25)
assert.equal(required(W.delayFor(badgeDay, 'load')).delay, 65)
assert.equal(Trades.plan(badgeDay, 0).extraTime, 55)
const baseBadge = { ...badgeDay, schedule: [] }
const firstShift = W.step(badgeDay, 'clockin', '0')
assert.ok(!firstShift.error)
assert.equal(required(firstShift.s.bench).duration, Trades.plan(baseBadge, 0).first + 55)
assert.equal(firstShift.s.t, badgeDay.t)
assert.deepEqual(firstShift.s.cleared, ['1-paper'])
assert.equal(W.delayFor(firstShift.s, 'load'), undefined)
assert.ok(W.validSave(restore(firstShift.s)))
const finishBadge = act(badgeDay, 'clockin', '0')
const sameJob = act(baseBadge, 'clockin', '0')
assert.equal(finishBadge.workMinutes - sameJob.workMinutes, 55)
assert.ok(finishBadge.shift && !finishBadge.shift.academy && sameJob.shift && !sameJob.shift.academy)
assert.equal(finishBadge.shift.price, sameJob.shift.price)
assert.equal(finishBadge.l.cash, sameJob.l.cash)
assert.deepEqual(finishBadge, act(restore(badgeDay), 'clockin', '0'))
assert.ok(W.validSave(finishBadge))
const closed = { ...badgeDay, t: 3 * W.H }
reject(closed, 'clockin', '0')
assert.equal(required(W.delayFor(closed, 'clockin')).delay, 25)
for (const [variant, extra] of [
  [1, 25],
  [2, 20],
]) {
  const busy = { ...badgeDay, schedule: [{ ...badgeDay.schedule[0], variant }] }
  assert.equal(Trades.plan(busy, 0).extraTime, 0)
  assert.equal(Trades.plan(busy, 6).extraTime, extra)
}
for (const kind of ['hotel', 'rough', 'berth']) assert.equal(W.delayFor(lot, 'sleep', kind), null)
assert.equal(required(W.delayFor(lot, 'sleep', 'park')).delay, 100)
const foot = Object.assign({ ...poor }, { garage: { type: 'none' } })
const fare = W.road(foot, 0, 2)
assert.ok(fare.bus)
assert.deepEqual(fare, W.road({ ...foot, schedule: [] }, 0, 2))
assert.deepEqual(W.issues(foot), [])
assert.equal(W.issues(Object.assign({ ...badgeDay }, { garage: { type: 'none' } })).length, 2)
console.log(
  'Ordinary shift checks passed with prepaid paperwork, off-vehicle routes, nightly permits, time-only costs and reload'
)

function sleepPlan(...args: Parameters<typeof W.sleepPlan>) {
  const plan = W.sleepPlan(...args)
  assert.ok('kind' in plan, plan.issue)
  return plan
}

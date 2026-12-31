import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { transact } from './motors-service.ts'
import { command, play } from './transit-service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { required, restored as restoreSave, jsonCopy as clone, rawStep } from './service.ts'

const { W, Slot } = runtime
const { Transit: T, Ledger, Supply } = runtime
const base = W.step(W.create(2030), 'leave').s
const passenger = transact(W.step(base, 'garage', 'review', 'sell').s, 'sell')
function fixture(loc = 0, minute = 660, day = 2, source = passenger): State {
  const t = (day - 1) * W.D + minute * 60
  const s = { ...clone(source), t, loc, lastMeal: t, lastRest: t, pressureTable: [], schedule: [] }
  Supply.tick(s)
  assert.ok(W.validSave(s))
  return s
}
let reads = 0
function step(s: State, ...args: Command) {
  const before = JSON.stringify(s)
  const r = W.step(s, ...args)
  assert.ifError(r.error)
  assert.equal(before, JSON.stringify(s))
  const copy = Slot.decode(JSON.stringify(r.s))
  assert(copy, JSON.stringify([args, r.s.mode, r.s.transitShift]))
  assert.deepEqual(copy, clone(r.s))
  assert.deepEqual(clone(W.step(restoreSave(JSON.parse(before)), ...args)), clone(r))
  reads++
  return copy
}
function deny(s: State, ...args: unknown[]) {
  const before = JSON.stringify(s)
  const r = rawStep(s, ...args)
  assert.equal(s, r.s)
  assert.deepEqual(r.events, [])
  assert.equal(before, JSON.stringify(s))
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|Cannot read|not a function/)
}
const act = (s: State, ...args: [action: string, value?: string | number]) => step(s, 'transit', ...args)
const roll = (s: State) => act(s, 'roll', String(required(s.transitShift).serial))
function until(s: State, key = '') {
  for (let i = 0; s.mode === 'city' && s.transitShift && s.transitShift.phase !== key; i++) {
    assert(i < 37, '到站')
    s = step(s, ...command(s))
  }
  return s
}
function bus(s: State) {
  const shift = required(s.transitShift)
  assert(shift.kind === 'bus')
  return shift
}
type Tamper = (shift: ReturnType<typeof bus>, state: State) => void
function reject(s: State, mutate: (state: State) => void) {
  const other = clone(s)
  mutate(other)
  assert.ok(!Slot.decode(JSON.stringify(other)), String(mutate))
}
function rejectBus(s: State, mutate: Tamper) {
  reject(s, (other) => mutate(bus(other), other))
}
const start = fixture()
const sign = step(start, 'travel', 2)
assert.equal(sign.t, start.t)
assert.equal(sign.l.cash, start.l.cash)
assert.equal(sign.loc, 0)
for (const a of [
  ['drive', 'on'],
  ['drive', 'back'],
  ['walk'],
  ['travel', 1],
  ['floor', 1],
  ['transit', 'out'],
  ['transit', 'tap'],
  ['transit', 'bell'],
  ['transit', 'roll', '0'],
  ['mark', ''],
  ['wallet', 'cell'],
])
  deny(sign, ...a)
for (const v of [
  (u) => u.started++,
  (u) => (u.at = 9),
  (u) => Object.assign(u, { side: '1' }),
  (u) => (u.plan = -1),
  (u, s) => delete s.journey,
  (u, s) => delete s.transitShift,
  (u) => (u.phase = 'ride'),
  (u) => (u.phase = 'reader'),
  (u) => (u.reached = true),
  (u) => (u.phase = 'lost'),
] satisfies Tamper[])
  rejectBus(sign, v)
const warm = act(sign, 'warm')
assert.equal(warm.t, sign.t + 1800)
deny(warm, 'transit', 'warm')
deny(step(act(warm, 'leave'), 'travel', 2), 'transit', 'warm')
const reader = until(sign, 'reader')
assert.equal(reader.l.cash, start.l.cash)
assert.ok(reader.t > start.t)
assert.ok(sign.transitShift != null)
assert.equal(reader.t, T.prediction(sign, bus(sign), 0).depart)
const exit = act(act(reader, 'drop'), 'leave')
assert.equal(exit.loc, 0)
assert.equal(exit.l.cash, start.l.cash)
const inBus = act(reader, 'tap')
assert.equal(inBus.l.cash, start.l.cash - 300)
deny(inBus, 'transit', 'tap')
deny(inBus, 'transit', 'leave')
rejectBus(inBus, (u) => (u.paid = 'pay0'))
rejectBus(inBus, (u) => (u.receipts.length = 0))
rejectBus(inBus, (u) => (u.cursor += 9))
const impatient = act(inBus, 'bell')
deny(impatient, 'transit', 'bell')
const early = roll(impatient)
assert.ok(early.transitShift != null)
assert.equal(early.transitShift.phase, 'doors')
const earlyOut = act(early, 'out')
assert.equal(earlyOut.loc, 0)
assert.equal(earlyOut.l.cash, inBus.l.cash)
const turnHome = act(early, 'home')
rejectBus(turnHome, (u) => (u.homeZone = 3))
rejectBus(turnHome, (u) => delete u.homeZone)
const back = until(turnHome)
assert.equal(back.loc, 0)
assert.equal(back.l.cash, inBus.l.cash - 200)
const continueRide = act(early, 'stay')
const dest = until(inBus)
assert.equal(dest.loc, 2)
assert.equal(dest.t, T.prediction(sign, bus(sign), 0).arrival)
assert.equal(dest.travelMinutes, (dest.t - start.t) / 60)
assert.equal(dest.l.cash, inBus.l.cash)
assert.equal(dest.t, until(continueRide).t)
assert.equal(dest.workMinutes, start.workMinutes)
assert.equal(dest.tank, undefined)
const missed = roll(roll(inBus))
assert.ok(missed.transitShift != null)
assert.ok(bus(missed).over)
const lost = act(missed, 'out')
assert.ok(lost.transitShift != null)
assert.equal(bus(lost).lost, 'miss')
deny(lost, 'transit', 'leave')
rejectBus(lost, (u) => {
  u.lostZone = 3
  u.station = T.zone(3)
})
const recall = until(act(lost, 'return'), 'reader')
assert.equal(T.service(recall).platformZone, 2)
const rescued = until(act(lost, 'foot'))
assert.equal(rescued.t, dest.t + 18 * 60)
assert.equal(rescued.loc, 2)
assert.equal(rescued.l.cash, dest.l.cash)
const returning = until(act(lost, 'return'))
assert.equal(returning.loc, 2)
assert.equal(returning.l.cash, dest.l.cash - 200)
const otherSide = until(act(sign, 'cross'), 'stop')
assert.ok(T.service(otherSide).wrong)
const reverse = until(act(otherSide, 'hail'), 'lost')
assert.ok(reverse.transitShift != null)
assert.equal(bus(reverse).lost, 'wrong')
assert.equal(until(act(reverse, 'foot')).loc, 2)
assert.equal(until(act(reverse, 'return')).l.cash, dest.l.cash - 500)
const broke = clone(reader)
assert.ok(broke.l.notes != null)
assert.ok(Ledger.post(broke.l, 'unpaid', '缴纳房费', 299 - broke.l.cash, broke.t, -broke.l.notes))
deny(broke, 'transit', 'tap')
const poorFoot = until(act(act(broke, 'drop'), 'foot'))
assert.equal(poorFoot.loc, 2)
assert.equal(poorFoot.l.cash, 299)
const dark = clone(reader)
dark.p.charge = 0
assert.ok(dark.l.notes != null)
assert.ok(Ledger.post(dark.l, 'purse', '现钞存入', 0, dark.t, -dark.l.notes))
deny(dark, 'transit', 'tap')
assert.ok(Ledger.post(dark.l, 'cash', '取钞', 0, dark.t, 300))
const paper = act(dark, 'tap')
assert.equal(required(paper.l.entries.at(-1)).channel, 'paper')
assert.ok(paper.transitShift != null)
assert.match(paper.transitShift.hint, /投钞/)
assert.equal(paper.l.notes, 0)
const last = step(fixture(0, 1410), 'travel', 2)
assert.equal(T.service(last).depart, T.service(last).last)
const gone = step(fixture(0, 1411), 'travel', 2)
assert.ok(T.service(gone).closed)
deny(gone, 'transit', 'hail')
let overnight = act(gone, 'wait')
assert.equal(overnight.t, gone.t + 33 * 60)
assert.ok(T.service(overnight).idle && !T.service(overnight).closed)
deny(overnight, 'transit', 'hail')
const abandon = act(overnight, 'leave')
assert.equal(abandon.loc, 0)
assert.equal(abandon.t, overnight.t)
assert.equal(abandon.l.cash, gone.l.cash)
while (T.service(overnight).idle) {
  const prev = overnight
  overnight = act(overnight, 'wait')
  assert.ok(overnight.t > prev.t && overnight.t - prev.t <= 1800)
}
overnight = act(overnight, 'hail')
assert.equal(overnight.t, 2 * W.D + 303 * 60)
assert.equal(overnight.l.cash, gone.l.cash)
const dawn = step(fixture(0, 1), 'travel', 2)
assert.ok(T.service(dawn).idle)
deny(dawn, 'transit', 'hail')
const first = until(dawn, 'reader')
assert.equal(first.t, W.D + 303 * 60)
assert.equal(first.l.cash, dawn.l.cash)
const night = step(fixture(2, 1375), 'travel', 23)
const change = until(night, 'doors')
const waiting = act(change, 'out')
assert.ok(T.service(waiting).idle)
assert.ok(waiting.transitShift != null)
assert.ok(night.transitShift != null)
assert.equal(waiting.transitShift.at, T.prediction(night, bus(night), 0).route.change)
const morning = until(waiting)
assert.ok(morning.t > 2 * W.D)
assert.equal(morning.loc, 23)
assert.equal(morning.l.cash, night.l.cash - 600)
const final = step(fixture(0, 1438, 100), 'travel', 2)
const stopped = act(final, 'wait')
assert.equal(stopped.mode, 'end')
assert.equal(stopped.t, W.end)
assert.ok(!stopped.journey && !stopped.transitShift)
const regular = step(fixture(2, 1080), 'travel', 23)
const earlyHome = until(regular, 'ride')
const earlyCross = act(roll(act(earlyHome, 'bell')), 'home')
assert.equal(T.crossing(earlyCross).z, 8)
assert.equal(T.service(until(earlyCross, 'reader')).platformZone, 8)
assert.equal(T.options(regular).length, 2)
for (const choice of [0, 1]) {
  const q = choice ? act(regular, 'line', choice) : regular
  assert.ok(q.transitShift != null)
  const plan = T.prediction(q, bus(q), choice)
  const transfer = until(q, 'doors')
  const interchange = act(transfer, 'out')
  const street = act(interchange, 'leave')
  assert.equal(street.loc, plan.route.list[plan.route.change])
  assert.deepEqual(T.cut(interchange, street).stops, plan.route.list.slice(0, plan.route.change + 1))
  assert.ok(interchange.transitShift != null)
  assert.equal(interchange.transitShift.at, plan.route.change)
  const check = until(interchange, 'reader')
  assert.equal(T.service(check).fare, 0)
  const next = act(check, 'tap')
  const doors = until(next, 'doors')
  const here = act(doors, 'out')
  assert.deepEqual(T.cut(doors, here).stops, plan.route.list)
  assert.equal(here.loc, 23)
  assert.equal(here.l.cash, q.l.cash - plan.route.fare * 100)
  assert.equal(here.t, plan.arrival)
  assert.equal(here.l.entries.length, q.l.entries.length + 1)
}
const shuttle = step(fixture(10, 480), 'travel', 4)
assert.ok(shuttle.transitShift != null)
assert.equal(T.prediction(shuttle, bus(shuttle), 0).depart, shuttle.t + 300)
const ran = until(shuttle)
assert.equal(ran.l.cash, shuttle.l.cash - 500)
const late = act(shuttle, 'warm')
const later = until(act(late, 'cross'), 'stop')
assert.ok(T.service(later).closed)
assert.equal(until(later).loc, 4)
const closed = fixture(10, 475, 3)
Object.assign(closed, { pressureTable: [{ key: 'ferries', at: 0, until: W.end }] })
assert.equal(W.road(closed, 10, 4).shuttle, undefined)
const older = clone(inBus)
delete older.transitShift
assert.ok(older.journey != null)
delete older.journey.ticket
older.t = older.journey.started + older.journey.first * 60
assert.equal(step(required(Slot.decode(JSON.stringify(older))), 'drive', 'on').loc, 2)
const open = fixture(0, 600, 2, base)
const turn = step(open, 'walk', 'turn')
const gesture = command(turn).at(-1)
assert(typeof gesture === 'string')
const side = gesture[0]
const bit = act(turn, 'step', side + '-0-1')
assert.equal(bit.t - turn.t, 105)
deny(bit, 'transit', 'step', side + '-0-1')
deny(bit, 'transit', 'step', side + '-1-5')
deny(bit, 'transit', 'retreat', '0')
reject(bit, (u) => (required(required(u.transitShift).foot).progress = 4))
reject(bit, (u) => delete required(required(u.transitShift).foot).side)
const tiny = act(bit, 'step', side + '-1-2')
assert.equal(tiny.t - turn.t, 315)
assert.ok(tiny.transitShift != null)
assert.ok(tiny.transitShift.foot != null)
assert.equal(tiny.transitShift.foot.progress, 3)
assert.equal(act(tiny, 'retreat', '2').t - turn.t, 630)
assert.equal(act(tiny, 'leave').t - turn.t, 630)
assert.equal(until(tiny).t, turn.t + 900)
const mid = step(turn, ...command(turn))
deny(mid, ...command(turn))
const quit = act(mid, 'leave')
assert.equal(quit.loc, open.loc)
assert.ok(quit.t > mid.t)
assert.equal(quit.walked, open.walked)
const normal = until(turn)
const hurried = until(act(turn, 'pace'))
assert.equal(normal.t - open.t, 900)
assert.ok(normal.t > hurried.t)
assert.ok(hurried.physio != null)
assert.ok(normal.physio != null)
assert.ok(hurried.physio.reserve < normal.physio.reserve)
assert.equal(normal.workMinutes, open.workMinutes)
assert.equal(normal.travelMinutes, open.travelMinutes)
const lobby = step(fixture(4, 690, 2, base), 'walk', 'porch')
const hall = step(lobby, ...command(lobby))
assert.ok(hall.indoor != null)
assert.ok(hall.indoor[4].visitor && !hall.inside)
deny(hall, 'floor', 1)
const porch = until(hall)
assert.equal(porch.walked, 2)
deny(porch, 'walk')
assert.equal(porch.t - lobby.t, 25 * 60)
const weather = new Set()
for (const [z, n] of W.zones.map((_, z) => [z, (z + 11) % 24])) {
  const daytime = fixture(z)
  const result = play(daytime, 'travel', n)
  assert.ifError(result.error)
  assert.equal(result.s.loc, n)
  assert.equal(result.s.l.cash, daytime.l.cash - W.road(daytime, z, n).fee * 100)
  assert.ok(W.validSave(result.s))
  const ice = fixture(z, 600, 65)
  ice.scenario = 'ice'
  const walk = W.step(ice, 'walk', 'turn').s
  const q = T.crossing(walk)
  assert.equal(q.w.storm, true)
  assert.ok(q.lanes.some((l) => l.issue === 'ice'))
  const slippery = act(walk, 'pace')
  const slide = act(slippery, 'step', q.lanes.findIndex((l) => l.issue === 'ice') + '-0')
  assert.ok(slide.transitShift != null)
  assert.match(slide.transitShift.hint, /冰/)
  weather.add(T.crossing(W.step(daytime, 'walk', 'block').s).obstacle)
}
assert.ok(weather.size >= 3)
console.log('乘车、换乘、末班与过站，沿线步行、冰面与门禁通过。逐步核对存读档 ' + reads + ' 次。')

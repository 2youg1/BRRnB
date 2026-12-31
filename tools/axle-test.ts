import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import ride from './follow-route.ts'
import * as station from './forecourt-service.ts'
import * as dock from './dock-service.ts'
import FleetService from './fleet-service.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { rawStep, required, jsonCopy } from './service.ts'

const { W, Slot } = runtime
const { Driving, Bench } = runtime
const readSlot = (s: WorldState) => Slot.read(Slot.exportText(s)).state
const reload = (s: WorldState) => required(readSlot(s))
const copy = jsonCopy
function base(h: number) {
  const s = W.step(W.create(2030, 'easy'), 'leave').s
  return { ...s, t: h * W.H, lastMeal: h * W.H, lastRest: (h - 7) * W.H }
}
function move(s: WorldState, ...args: WorldCommand) {
  const before = structuredClone(s)
  const r = station.step(s, ...args)
  assert.deepEqual(s, before)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  const read = reload(r.s)
  assert.deepEqual(read, copy(r.s), JSON.stringify(args))
  return read
}
function refused(s: WorldState, ...args: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error)
  assert.equal(r.s, s)
  assert.deepEqual(s, before)
  assert.deepEqual(r.events, [])
}
function drive(s: WorldState, ...keys: string[]) {
  return keys.reduce((s, k) => move(s, 'drive', k), s)
}
function until(s: WorldState, ready: (q: ReturnType<typeof Driving.observe>) => unknown) {
  for (let i = 0; i < 60; i++) {
    if (ready(Driving.observe(s))) return s
    s = move(s, ...ride.next(s))
  }
  throw Error('未到路口')
}
const h = (s: WorldState) => Driving.observe(s).a
const home = base(21)
const quote = W.road(home, 0, 5)
const out = move(home, 'travel', 5)
const seen = drive(out, 'lmirror')
const handed = drive(seen, 'brake', 'left')
assert.equal(h(handed).x, 0)
const speed = drive(handed, 'gas', 'gas')
assert.equal(h(speed).v, 32)
assert.equal(h(speed).mark, 1)
assert.ok(h(speed).x < 0 && h(speed).drift < 0 && h(speed).paid > 0)
refused(speed, 'drive', 'reverse')
const roll = drive(speed, 'center', 'gas')
assert.ok(h(roll).x < h(speed).x && Math.abs(h(roll).drift) < Math.abs(h(speed).drift))
assert.equal(h(roll).mark, 2)
assert.equal(required(out.journey).left - required(roll.journey).left, h(roll).paid)
assert.equal(out.t + 60 * h(roll).paid, roll.t)
assert.equal(required(roll.garage?.distance) + required(Driving.remaining(required(roll.journey))), quote.km)
assert.equal(h(drive(speed, 'slightLeft')).angle, -1)
assert.equal(h(drive(speed, 'slightRight')).angle, 1)
const parked = drive(speed, 'stop')
assert.equal(h(parked).z, h(speed).z)
assert.deepEqual([h(parked).v, h(parked).drift, h(parked).angle], [0, 0, 0])
assert.equal(parked.t - speed.t, 1800)
refused(parked, 'drive', 'stop')
const homeAgain = ride.through(move, drive(parked, 'back'))
assert.equal(homeAgain.loc, 0)
assert.equal(required(homeAgain.garage).distance, quote.km)
assert.equal(required(homeAgain.tank).raw, required(out.tank).raw)

const legacy = copy(seen)
delete required(legacy.journey?.cab).axle
delete required(legacy.journey?.cab).series
const old = reload(legacy)
assert.equal(Driving.observe(old).passing, Driving.observe(seen).passing)
assert.deepEqual(drive(old, 'brake', 'left'), handed)
for (const patch of [
  { paid: 0 },
  { mark: -1 },
  { mark: 3 },
  { extra: 1 },
  { x: -441 },
  { z: 2900 },
  { v: 49 },
  { v: 0 },
  { z: 2435 },
  { angle: 3 },
  { drift: 181 },
  { pulse: 0 },
  { bay: 'left' },
]) {
  const bad = copy(speed)
  Object.assign(required(bad.journey?.cab?.axle), patch)
  assert.equal(readSlot(bad), null, JSON.stringify(patch))
}
for (const name of ['axle', 'series']) {
  const bad = copy(out)
  Reflect.deleteProperty(required(bad.journey?.cab), name)
  assert.equal(readSlot(bad), null)
}
const fence = drive(out, 'gas', 'gas', 'gas', 'gas')
assert.equal(required(fence.journey?.cab).report, 'fence')
assert.equal(h(fence).v, 0)
const backed = drive(fence, 'reverse')
assert.equal(h(backed).z, 0)
assert.equal(h(backed).paid, h(fence).paid)
assert.equal(required(backed.garage).distance, required(fence.garage).distance)
assert.equal(backed.t - fence.t, 60)
refused(backed, 'drive', 'reverse')
const fixed = ride.through(move, backed)
assert.equal(fixed.t - home.t, (quote.min + 4) * 60)
assert.equal(required(fixed.garage).distance, quote.km)
const zebra = until(out, (q) => q.red)
const early = drive(zebra, 'coast', 'brake')
assert.equal(h(early).v, 0)
assert.equal(Driving.observe(early).red, true)
refused(early, 'drive', 'brake')
const stopline = drive(zebra, 'coast', 'coast', 'coast', 'coast', 'brake')
assert.equal(Driving.observe(stopline).red, false)
const sign = drive(stopline, 'gas', 'gas')
assert.equal(Driving.observe(sign).signs[0], W.zones[5][0])
const approach = drive(sign, 'lmirror', 'left', 'gas', 'coast', 'center', 'gas')
const over = drive(approach, 'gas')
assert.equal(required(over.journey?.cab).report, 'bend')
assert.equal(h(over).v, 0)
const bay = drive(approach, 'coast')
assert.equal(h(bay).bay, 'left')
assert.equal(h(bay).mark, 2)
assert.equal(bay.loc, 0)
assert.equal(bay.t - home.t, (quote.min - required(bay.journey).left) * 60)
assert.ok(required(bay.journey).left > 0)
assert.equal(required(bay.garage?.distance) + required(Driving.remaining(required(bay.journey))), quote.km)
const at = drive(bay, 'coast', 'brake')
assert.equal(at.loc, 5)
assert.equal(at.t - home.t, quote.min * 60)
assert.equal(required(at.garage).distance, quote.km)
assert.equal(required(at.tank).raw, required(out.tank).raw)
assert.deepEqual(ride.through(move, bay), at)
assert.equal(ride.through(move, drive(over, 'reverse')).t - at.t, 240)
refused(at, 'drive', 'brake')
const late = drive(bay, 'gas', 'gas')
assert.equal(required(late.journey?.cab).report, 'late')
assert.equal(h(late).v, 0)
refused(late, 'drive', 'coast')
const lost = drive(late, 'reverse')
refused(lost, 'drive', 'reverse')
const rescued = drive(lost, 'coast', 'coast', 'brake')
assert.equal(rescued.t - at.t, 180)
assert.equal(required(rescued.garage).distance, required(at.garage).distance)
assert.equal(rescued.l.cash, at.l.cash)
assert.equal(required(rescued.tank).raw, required(at.tank).raw)
assert.equal(rescued.history.filter((e) => e.title.startsWith('抵达')).length, 1)
const winter = move(W.create(2030, 'ice'), 'travel', 1)
const icy = until(winter, (q) => q.ice && !q.obscured)
const slide = drive(icy, 'gas', 'gas')
assert.equal(required(slide.journey?.cab).report, 'skid')
assert.equal(h(slide).v, 0)
assert.equal(ride.through(move, drive(slide, 'reverse')).t - ride.through(move, icy).t, 240)

function replace(s: WorldState, id: string) {
  const car = FleetService(s, id, move)
  return car.loc === 0 ? car : ride.through(move, move(car, 'travel', 0))
}
const long = replace(replace(move(W.create(2030), 'leave'), 'm02'), 'm13')
const cost = W.road(long, 0, 2)
required(long.tank).raw = required(cost.energy).used
const ramp = until(move(reload(long), 'travel', 2), (q) => q.kind === 'sign' && !q.obscured)
assert.ok(Driving.observe(ramp).heavy && !Driving.observe(ramp).loop.available)
assert.equal(h(ramp).v, 16)
const fast = drive(ramp, 'gas', 'gas')
assert.deepEqual([h(fast).z, h(fast).v, h(fast).mark], [1920, 44, 1])
const stop = drive(fast, 'brake')
assert.deepEqual([h(stop).z, h(stop).v, h(stop).mark], [2899, 0, 2])
assert.equal(stop.t - fast.t, (h(stop).paid - h(fast).paid) * 60)
assert.ok(h(stop).paid > h(fast).paid)
const turn = ride.through(move, drive(stop, 'reverse'))
assert.equal(turn.loc, 2)
assert.equal(turn.t - long.t, (cost.min + 1) * 60)
assert.equal(required(turn.garage?.distance) - required(long.garage?.distance), cost.km)
assert.equal(required(turn.tank).raw, 0)

const am = base(10)
const order = required(W.orders(am).find((j) => j.type === 'lock' && j.from === am.loc && !j.pro))
const loaded = dock.finish(move(move(am, 'reserve', order.id), 'load'), move)
const truck = move(loaded, 'deliver')
const prior = copy(truck)
delete required(prior.bench?.cab).axle
delete required(prior.bench?.cab).series
assert.deepEqual(move(reload(prior), ...ride.next(truck)), move(truck, ...ride.next(truck)))
const work = until(truck, (q) => q.a.mark >= 1)
assert.equal(Bench.worked(work), h(work).paid)
assert.equal(work.workMinutes - truck.workMinutes, h(work).paid)
assert.equal(work.t - truck.t, h(work).paid * 60)
assert.equal(work.garage?.distance ?? 0, truck.garage?.distance ?? 0)
refused(work, 'drive', 'back')
refused(work, 'task', required(work.bench).task.answer)
const resting = move(work, 'care', 'rest')
assert.equal(h(resting).v, 0)
assert.equal(h(resting).angle, 0)
assert.equal(h(resting).z, h(work).z)
assert.equal(Bench.worked(resting), Bench.worked(work))
const passed = ride.through(move, work)
assert.deepEqual(passed, ride.through(move, truck))
const answer = (s: WorldState) => move(s, 'task', required(s.bench).task.answer)
const delivery = until(answer(answer(passed)), (q) => q.a.bay)
assert.ok(Driving.active(delivery))
assert.equal(delivery.loc, order.from)
assert.equal(Bench.worked(delivery), delivery.workMinutes - truck.workMinutes)
const doorway = answer(ride.through(move, delivery))
assert.ok(doorway.dockShift)
assert.equal(doorway.loc, order.from)
const signed = dock.finish(doorway, move)
assert.equal(signed.loc, order.to)
assert.equal(signed.workMinutes - truck.workMinutes, required(truck.bench).duration)
assert.equal(required(signed.garage).distance, required(truck.job?.route).km)
assert.equal(required(signed.tank).raw, required(truck.tank).raw)
console.log('车轮与踏板通过。覆盖转向惯性、刹停与倒车、黄线回退、薄冰、半程返家、旧档、分段工时和到货交接。')

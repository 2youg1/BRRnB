import { runtime } from './game.ts'
import { transact } from './motors-service.ts'
import assert from 'node:assert/strict'
import ride from './follow-route.ts'
import * as ForecourtService from './forecourt-service.ts'
import * as DockService from './dock-service.ts'
import PlayWork from './play-work.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { rawStep, required, jsonCopy } from './service.ts'

const { W, Slot } = runtime
const { Driving, Energy, Garage } = runtime
const copy = jsonCopy
const readSlot = (s: WorldState) => Slot.read(JSON.stringify(s)).state
const read = (s: WorldState) => required(readSlot(s))
const at = (hour = 10, seed = 2030) => {
  const s = W.step(W.create(seed, 'easy'), 'leave').s
  const t = hour * W.H
  return { ...s, t, lastMeal: t, lastRest: t - 7 * W.H }
}
function step(s: WorldState, ...args: WorldCommand) {
  const before = structuredClone(s)
  const result = ForecourtService.step(s, ...args)
  assert.equal(result.error, undefined, JSON.stringify(args) + ' ' + result.error)
  assert.deepEqual(s, before)
  const save = read(result.s)
  assert.ok(save, JSON.stringify(args) + ' ' + W.when(result.s.t))
  assert.deepEqual(save, copy(result.s))
  return result.s
}
function reject(s: WorldState, ...args: unknown[]) {
  const before = structuredClone(s)
  const result = rawStep(s, ...args)
  assert.ok(result.error, JSON.stringify(args))
  assert.doesNotMatch(result.error, /TypeError|undefined|cannot read|is not a function/i)
  assert.equal(result.s, s)
  assert.deepEqual(s, before)
  assert.deepEqual(result.events, [])
}
function until(s: WorldState, kind: string) {
  for (let i = 0; i < 36 && s.journey; i++) {
    const q = Driving.observe(s)
    if (q.kind === kind && !q.obscured) return s
    s = step(s, ...ride.next(s))
  }
  throw Error('没找到路况 ' + kind)
}
function roll(s: WorldState, key: string, report: string) {
  for (let i = 0; i < 9; i++) {
    s = step(s, 'drive', key)
    if (required(s.journey?.cab).report === report) return s
  }
  throw Error('没有经过路况 ' + report)
}
function fork(s: WorldState, rejectLast = false) {
  const dir = Driving.observe(s).signs.indexOf(Driving.observe(s).goal) === 0 ? 1 : -1
  for (let i = 0; i < 14; i++) {
    const action = ride.next(s, dir)
    if (rejectLast && W.step(s, ...action).error) {
      reject(s, ...action)
      return s
    }
    s = step(s, ...action)
    if (!rejectLast && (s.journey?.cab || s.bench?.cab)?.missed) return s
  }
  throw Error('没有到分道口')
}
const base = at()
const trip = step(base, 'travel', 8)
const quote = W.road(base, 0, 8)
assert.equal(trip.loc, 0)
assert.equal(trip.t, base.t + 60)
assert.equal(required(trip.journey).left, quote.min - 1)
assert.equal(required(trip.garage).distance, 0.5)
const first = Driving.observe(trip)
assert.equal(first.kind, 'merge')
const side = first.blocked === 'left' ? 'right' : 'left'
for (const args of [
  ['drive', 'on'],
  ['wait', 30],
  ['mark', ''],
  ['drive', 'ahead'],
  ['drive', 'reverse'],
  ['drive', 'turn'],
  ['drive', 'relief'],
  ['drive', 'beam'],
  ['drive', 'cloth'],
  ['drive', 'clock', 800],
  ['travel', 5],
])
  reject(trip, ...args)
const mirror = step(trip, 'drive', side === 'left' ? 'lmirror' : 'rmirror')
assert.equal(mirror.t, trip.t)
assert.ok(Driving.observe(mirror).passing)
const steering = step(trip, 'drive', side)
assert.equal(steering.t, trip.t)
assert.equal(Driving.observe(steering).a.z, 0)
reject(steering, 'drive', 'gas')
reject(step(trip, 'drive', first.blocked), 'drive', 'gas')
const emergency = step(step(mirror, 'drive', side), 'drive', 'gas')
assert.equal(emergency.t - mirror.t, 180)
assert.equal(required(emergency.journey?.cab).step, 0)
assert.equal(required(emergency.garage).distance, required(trip.garage).distance)
assert.equal(required(emergency.journey?.cab).report, 'panic')
const clear = step(mirror, 'drive', 'brake')
assert.equal(Driving.observe(clear).passing, '')
reject(clear, 'drive', 'brake')
const next = until(step(clear, 'drive', side), 'cross')
assert.equal(required(next.journey?.cab).step, 1)
assert.equal(required(next.journey?.cab).mirror, '')
const quick = ride.through(step, next)
assert.equal(quick.t - base.t, quote.min * 60)
assert.equal(required(quick.garage).distance, quote.km)
assert.equal(required(quick.tank).raw, required(quote.energy).to)
assert.deepEqual(ride.finish(read(mirror)).s, quick)
assert.equal(ride.finish(emergency).s.t - quick.t, 180)
reject(quick, 'drive', side)
const cross = until(next, 'cross')
const hard = roll(cross, 'gas', 'red')
assert.equal(hard.t - cross.t, 180 + required(hard.journey?.cab?.axle).paid * 60)
assert.equal(required(hard.journey?.cab).step, required(cross.journey?.cab).step)
assert.equal(ride.finish(hard).s.t - quick.t, 180)
const hole = until(next, 'hole')
const bump = roll(hole, 'gas', 'knock')
assert.equal(required(bump.journey?.cab).report, 'knock')
assert.equal(ride.finish(bump).s.t - quick.t, 360)
const creep = roll(step(hole, 'drive', 'brake'), 'coast', 'crawl')
assert.equal(required(creep.journey?.cab).report, 'crawl')
assert.equal(ride.finish(creep).s.t - quick.t, 120)
const sign = until(next, 'sign')
assert.ok(!Driving.canReturn(required(sign.journey)))
reject(sign, 'drive', 'back')
const missed = fork(sign)
const loop = Driving.observe(sign).loop
assert.equal(missed.t - sign.t, 300 + required(missed.journey?.cab?.axle).paid * 60)
assert.equal(
  required(missed.journey).left + required(missed.journey?.cab?.axle).paid,
  required(sign.journey).left
)
assert.equal(required(missed.tank).raw, required(sign.tank).raw - loop.units)
assert.equal(
  required(missed.garage?.distance) + required(Driving.remaining(required(missed.journey))),
  required(sign.garage?.distance) + required(Driving.remaining(required(sign.journey))) + 1
)
assert.equal(required(missed.journey?.cab).missed, true)
assert.match(required(W.step(fork(missed, true), 'drive', 'coast').error), /挡杆/)
const caught = ride.through(step, read(missed))
assert.equal(caught.t - quick.t, 300)
assert.equal(caught.l.cash, quick.l.cash)
assert.equal(required(caught.garage).distance, required(quick.garage?.distance) + 1)
assert.equal(caught.history.filter((e) => e.title === '错过路口').length, 1)
assert.equal(caught.history.filter((e) => e.title.startsWith('行车联')).length, 1)
const dry = copy(sign)
required(dry.tank).raw = 0
for (const action of ['demist', 'warm']) reject(dry, 'drive', action)
const noExit = fork(dry, true)
assert.match(required(W.step(noExit, 'drive', 'coast').error), /油电/)
const stoppedShort = step(noExit, 'drive', 'brake')
const retreat = step(stoppedShort, 'drive', 'reverse')
assert.equal(retreat.t - stoppedShort.t, 60)
assert.equal(ride.finish(retreat).s.loc, 8)
assert.equal(ride.through(step, dry).loc, 8)
const late = at(21)
const dark = step(late, 'travel', 8)
let dusk = dark
while (Driving.observe(dusk).kind !== 'hole') dusk = step(dusk, ...ride.next(dusk))
assert.ok(Driving.observe(dusk).unlit)
reject(dusk, 'drive', 'gas')
const flash = step(dusk, 'drive', 'beam')
assert.ok(!Driving.observe(flash).unlit)
assert.equal(ride.finish(flash).s.t, late.t + W.road(late, 0, 8).min * 60)
const cold = step(W.create(2030, 'ice'), 'travel', 1)
const wet = Driving.observe(cold)
assert.ok(wet.fog && wet.spray)
reject(cold, 'drive', 'gas')
const demisted = step(cold, 'drive', 'demist')
assert.equal(required(demisted.tank).raw, required(cold.tank).raw - wet.fan.units)
assert.ok(required(demisted.cabin).glass > required(cold.cabin).glass)
assert.ok(!Driving.observe(demisted).fog)
reject(demisted, 'drive', 'demist')
reject(demisted, 'drive', 'gas')
const warmed = step(demisted, 'drive', 'warm')
assert.equal(required(warmed.tank).raw, required(demisted.tank).raw - wet.warm.units)
assert.ok(required(warmed.cabin).temp > required(cold.cabin).temp)
reject(warmed, 'drive', 'warm')
const wiped = step(warmed, 'drive', 'blade')
assert.ok(!Driving.observe(wiped).obscured)
reject(wiped, 'drive', 'blade')
assert.equal(required(ride.through(step, wiped).tank).raw, required(wiped.tank).raw)
const reserve = copy(cold)
required(reserve.tank).raw = 0
assert.equal(ride.through(step, reserve).loc, 1)
const booked = step(base, 'garage', 'contact', 'm02')
const there = ride.through(step, step(booked, 'travel', required(Garage.appointment(booked)).where))
const checked = transact(there, 'check', 'm02', step)
const car = transact(step(checked, 'garage', 'review', 'finance4-m02'), 'finance4', 'm02', step)
assert.equal(required(Energy.status(car)).ev, true)
const ev = step(step(car, 'energy', 'fill', 'full'), 'travel', car.loc === 0 ? 1 : 0)
const fan = Driving.observe(ev).fan
assert.match(fan.text, /kWh/)
assert.equal(required(step(ev, 'drive', 'demist').tank).raw, required(ev.tank).raw - fan.units)

const backward = step(trip, 'drive', 'back')
assert.equal(backward.t, trip.t)
assert.ok(required(backward.journey?.cab).back)
reject(backward, 'drive', 'back')
reject(backward, 'drive', 'on')
const returned = ride.through(step, read(backward))
assert.equal(returned.loc, base.loc)
assert.equal(required(returned.tank).raw, required(quick.tank).raw)
assert.equal(required(returned.garage).distance, required(quick.garage).distance)
let mid = next
while (Driving.position(required(mid.journey)) < 0.5) mid = step(mid, ...ride.next(mid))
assert.equal(mid.t, base.t + required(mid.journey).first * 60)
assert.equal(ride.through(step, mid, true).loc, base.loc)
const old = copy(mid)
delete required(old.journey).cab
assert.ok(read(old))
reject(old, 'drive', 'on')
assert.equal(ride.through(step, read(old)).loc, 8)
assert.equal(ride.through(step, read(old), true).loc, base.loc)
const earlier = copy(old)
delete required(earlier.journey).km
delete required(earlier.journey).wait
assert.ok(read(earlier))
assert.equal(ride.through(step, earlier).loc, 8)
for (const patch of [
  { step: -1 },
  { step: 10 },
  { span: 0 },
  { brake: 0 },
  { beam: 1 },
  { mirror: 'ahead' },
  { report: 'test' },
  { missed: true },
  { extra: 1 },
  { warm: trip.t + 901 },
  { demist: -1 },
]) {
  const bad = copy(trip)
  Object.assign(required(bad.journey?.cab), patch)
  assert.equal(readSlot(bad), null, JSON.stringify(patch))
}
for (const change of [
  (j) => Reflect.deleteProperty(j, 'cab'),
  (j) => j.left--,
  (j) => Reflect.set(j, 'cab', null),
] satisfies ((j: NonNullable<WorldState['journey']>) => unknown)[]) {
  const bad = copy(trip)
  change(required(bad.journey))
  assert.equal(readSlot(bad), null)
}
const midnight = at(23.75)
const out = step(midnight, 'travel', 8)
const dawn = ride.through(step, out)
assert.equal(W.day(dawn), 2)
assert.deepEqual(ride.finish(read(out)).s, dawn)
const last = at()
Object.assign(last, { t: W.end - 480, lastMeal: W.end - 480, lastRest: W.end - 7200 })
const brief = step(last, 'travel', 8)
const stopped = ride.through(step, brief)
assert.equal(stopped.mode, 'end')
assert.equal(stopped.t, W.end)
assert.equal(stopped.loc, last.loc)
assert.equal(stopped.travelMinutes, 8)
assert.ok(required(stopped.garage?.distance) < quote.km)
assert.equal(
  stopped.history.some((e) => e.title.startsWith('抵达')),
  false
)
console.log(
  '城市行驶通过。覆盖镜面盲区、并线让行、夜间闪灯、过坑、绕路、油电与除雾、原路折返、中途旧档、跨日和中断。'
)

function freight() {
  const unload = (s: WorldState) => DockService.finish(s, step)
  const answer = (s: WorldState) => step(s, 'task', required(s.bench).task.answer)
  const run = required(W.orders(base).find((j) => j.type === 'lock' && j.from === base.loc && !j.pro))
  const reserved = step(base, 'reserve', run.id)
  const loaded = unload(step(reserved, 'load'))
  const depart = step(loaded, 'deliver')
  const paid = required(loaded.job?.route)
  const duration = W.haulMinutes(loaded, required(loaded.job))
  assert.ok(Driving.active(depart))
  assert.equal(required(depart.bench).duration, duration)
  assert.equal(required(depart.bench).segments, 3)
  assert.equal(required(depart.tank).raw, paid.energy.to)
  assert.equal(depart.l.cash, base.l.cash - (run.cost + paid.fee) * 100)
  for (const args of [
    ['drive', 'on'],
    ['drive', 'back'],
    ['drive', 'park'],
    ['travel', run.to],
    ['task', required(depart.bench).task.answer],
    ['deliver'],
    ['dock', 'open'],
  ])
    reject(depart, ...args)
  for (const patch of [{ step: 4 }, { done: true }, { mirror: 'ahead' }, { missed: true }, { back: true }]) {
    const invalid = copy(depart)
    Object.assign(required(invalid.bench?.cab), patch)
    assert.equal(readSlot(invalid), null, JSON.stringify(patch))
  }
  const resting = step(depart, 'care', 'rest')
  assert.ok(Driving.active(read(resting)))
  const skipped = copy(resting)
  Object.assign(required(skipped.bench?.cab), { done: true, report: 'merge' })
  assert.equal(readSlot(skipped), null)
  const version = copy(depart)
  Reflect.set(required(version.bench), 'cabVersion', required(version.bench?.cabVersion) + 1)
  assert.equal(readSlot(version), null)
  const erased = copy(depart)
  delete required(erased.bench).cab
  assert.equal(readSlot(erased), null)
  delete required(erased.bench).cabVersion
  assert.deepEqual(read(erased), copy(depart))
  let current = depart
  while (current.bench) {
    const prior = copy(current)
    delete required(prior.bench).cab
    delete required(prior.bench).cabVersion
    const resumed = read(prior)
    assert.deepEqual(resumed, copy(current))
    assert.deepEqual(read(resumed), resumed)
    assert.equal(Driving.active(resumed), required(resumed.bench).step !== 1)
    const arriving = ride.through(step, resumed)
    current = answer(arriving)
  }
  const migrated = unload(current)
  assert.equal(migrated.loc, run.to)
  assert.equal(migrated.t - depart.t, duration * 60)
  assert.equal(migrated.workMinutes - depart.workMinutes, duration)
  assert.equal(required(migrated.tank).raw, required(depart.tank).raw)
  assert.equal(migrated.job, null)
  assert.equal(migrated.punches.length, 1)
  assert.equal(W.bills(migrated), run.gross * 100)
  assert.equal(migrated.l.cash, depart.l.cash)
  assert.equal(required(migrated.garage).distance, paid.km)
  delete required(erased.job).stow
  delete required(erased.job).rig
  assert.ok(read(erased))
  const oldTruck = PlayWork(read(erased), 'task', required(erased.bench).task.answer).s
  assert.equal(oldTruck.loc, run.to)
  assert.equal(oldTruck.workMinutes - depart.workMinutes, duration)
  const paidHeat = step(depart, 'drive', 'warm')
  assert.equal(required(paidHeat.tank).raw, paid.energy.to - Driving.observe(depart).warm.units)
  assert.deepEqual(required(paidHeat.job).route, paid)
  const damaged = copy(paidHeat)
  delete required(damaged.bench).cabVersion
  delete required(damaged.bench).cab
  assert.equal(readSlot(damaged), null)
  const altered = copy(paidHeat)
  required(altered.job).roadSpent = required(altered.job?.roadSpent) + 1
  assert.equal(readSlot(altered), null)
  const reassigned = step(read(paidHeat), 'retire')
  assert.equal(reassigned.loc, run.from)
  assert.ok(!reassigned.job && !reassigned.loaded && !reassigned.bench && !reassigned.punches?.length)
  assert.equal(required(reassigned.tank).raw, required(paidHeat.tank).raw)
  assert.equal(reassigned.l.cash, loaded.l.cash)
  const passed = ride.through(step, read(paidHeat))
  assert.deepEqual(required(passed.bench).task, required(depart.bench).task)
  assert.equal(passed.workMinutes - loaded.workMinutes, Math.ceil(paid.min / 2))
  reject(passed, 'drive', 'warm')
  const middleJob = answer(passed)
  assert.equal(required(middleJob.bench).step, 1)
  assert.ok(!Driving.active(middleJob))
  const lastJob = answer(middleJob)
  assert.equal(required(lastJob.bench).step, 2)
  assert.ok(Driving.active(lastJob))
  const board = Driving.observe(lastJob)
  assert.ok(board.wide)
  assert.equal(board.goal, W.zones[run.to][0])
  const wrong = board.signs[0] === board.goal ? 'right' : 'left'
  reject(step(lastJob, 'drive', wrong), 'drive', 'gas')
  let sideView = step(lastJob, 'drive', wrong === 'left' ? 'lmirror' : 'rmirror')
  if (Driving.observe(sideView).passing) sideView = step(sideView, 'drive', 'brake')
  const detour = fork(read(sideView))
  assert.equal(required(detour.garage).distance, 1)
  assert.equal(required(detour.tank).raw, required(paidHeat.tank).raw - board.loop.units)
  assert.equal(detour.workMinutes - lastJob.workMinutes, 5 + required(detour.bench?.cab?.axle).paid)
  assert.ok(required(detour.bench?.cab).missed)
  reject(detour, 'task', required(lastJob.bench).task.answer)
  for (const road of [lastJob, detour]) {
    const lost = road === detour
    const entering = ride.through(step, read(road))
    const ready = answer(entering)
    assert.ok(ready.loaded && !ready.bench && !ready.punches?.length)
    assert.equal(required(ready.dockShift).trip, duration)
    assert.equal(ready.loc, run.from)
    assert.equal(ready.garage?.distance || 0, Number(lost))
    assert.equal(ready.workMinutes - loaded.workMinutes, duration + (lost ? 5 : 0) - 12 * run.count)
    const signed = unload(read(ready))
    assert.equal(signed.workMinutes - ready.workMinutes, 12 * run.count)
    assert.equal(signed.t - depart.t, (duration + (lost ? 5 : 0)) * 60)
    assert.equal(signed.loc, run.to)
    assert.equal(required(signed.garage).distance, paid.km + Number(lost))
    assert.equal(required(signed.garage).driven, paid.min + (lost ? 5 : 0))
    assert.equal(required(signed.tank).raw, required(road.tank).raw)
    assert.equal(signed.travelMinutes, depart.travelMinutes)
    assert.equal(signed.punches.length, 1)
    assert.equal(signed.punches[0].gross, run.gross)
    assert.equal(W.bills(signed) - W.bills(depart), run.gross * 100)
    assert.equal(signed.l.cash, depart.l.cash)
    const actual = signed.workMinutes - reserved.workMinutes
    assert.ok(
      required(
        signed.history
          .slice()
          .reverse()
          .find((e) => e.title.startsWith('签收'))
      ).text.includes(Math.floor(actual / 60) + ' 小时 ' + (actual % 60) + ' 分钟')
    )
    reject(signed, 'deliver')
  }
  console.log('货运驾驶通过。两处行车操作、原工位与旧单、额外油耗、误入匝道、卸货留时、交班与里程各记一次。')
}
freight()

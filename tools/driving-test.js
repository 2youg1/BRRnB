'use strict'
const { transact } = require('./motors-service.js')

const assert = require('node:assert/strict')
const ride = require('./follow-route.js')
for (const id of ['power', 'cargo', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + id + '.js')
const { W, Slot, Driving, Energy, Garage } = globalThis
const copy = (s) => JSON.parse(JSON.stringify(s))
const read = (s) => Slot.read(JSON.stringify(s)).state
const at = (hour = 10, seed = 2030) => {
  const s = W.step(W.create(seed, 'easy'), 'leave').s
  const t = hour * W.H
  return { ...s, t, lastMeal: t, lastRest: t - 7 * W.H }
}
function step(s, ...args) {
  const before = structuredClone(s)
  const result = require('./forecourt-service.js').step(s, ...args)
  assert.equal(result.error, undefined, args.join('/') + ' ' + result.error)
  assert.deepEqual(s, before)
  const save = read(result.s)
  assert.ok(save, args.join('/') + ' ' + W.when(result.s.t))
  assert.deepEqual(save, copy(result.s))
  return result.s
}
function reject(s, ...args) {
  const before = structuredClone(s)
  const result = W.step(s, ...args)
  assert.ok(result.error, args.join('/'))
  assert.doesNotMatch(result.error, /TypeError|undefined|cannot read|is not a function/i)
  assert.equal(result.s, s)
  assert.deepEqual(s, before)
  assert.deepEqual(result.events, [])
}
function until(s, kind) {
  for (let i = 0; i < 36 && s.journey; i++) {
    const q = Driving.observe(s)
    if (q.kind === kind && !q.obscured) return s
    s = step(s, ...ride.next(s))
  }
  throw Error('没找到路况 ' + kind)
}
function roll(s, key, report) {
  for (let i = 0; i < 9; i++) {
    s = step(s, 'drive', key)
    if (s.journey.cab.report === report) return s
  }
  throw Error('没有经过路况 ' + report)
}
function fork(s, rejectLast = false) {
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
assert.equal(trip.journey.left, quote.min - 1)
assert.equal(trip.garage.distance, 0.5)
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
assert.equal(emergency.journey.cab.step, 0)
assert.equal(emergency.garage.distance, trip.garage.distance)
assert.equal(emergency.journey.cab.report, 'panic')
const clear = step(mirror, 'drive', 'brake')
assert.equal(Driving.observe(clear).passing, '')
reject(clear, 'drive', 'brake')
const next = until(step(clear, 'drive', side), 'cross')
assert.equal(next.journey.cab.step, 1)
assert.equal(next.journey.cab.mirror, '')
const quick = ride.through(step, next)
assert.equal(quick.t - base.t, quote.min * 60)
assert.equal(quick.garage.distance, quote.km)
assert.equal(quick.tank.raw, quote.energy.to)
assert.deepEqual(ride.finish(read(mirror)).s, quick)
assert.equal(ride.finish(emergency).s.t - quick.t, 180)
reject(quick, 'drive', side)
const cross = until(next, 'cross')
const hard = roll(cross, 'gas', 'red')
assert.equal(hard.t - cross.t, 180 + hard.journey.cab.axle.paid * 60)
assert.equal(hard.journey.cab.step, cross.journey.cab.step)
assert.equal(ride.finish(hard).s.t - quick.t, 180)
const hole = until(next, 'hole')
const bump = roll(hole, 'gas', 'knock')
assert.equal(bump.journey.cab.report, 'knock')
assert.equal(ride.finish(bump).s.t - quick.t, 360)
const creep = roll(step(hole, 'drive', 'brake'), 'coast', 'crawl')
assert.equal(creep.journey.cab.report, 'crawl')
assert.equal(ride.finish(creep).s.t - quick.t, 120)
const sign = until(next, 'sign')
assert.ok(!Driving.canReturn(sign.journey))
reject(sign, 'drive', 'back')
const missed = fork(sign)
const loop = Driving.observe(sign).loop
assert.equal(missed.t - sign.t, 300 + missed.journey.cab.axle.paid * 60)
assert.equal(missed.journey.left + missed.journey.cab.axle.paid, sign.journey.left)
assert.equal(missed.tank.raw, sign.tank.raw - loop.units)
assert.equal(
  missed.garage.distance + Driving.remaining(missed.journey),
  sign.garage.distance + Driving.remaining(sign.journey) + 1
)
assert.equal(missed.journey.cab.missed, true)
assert.match(W.step(fork(missed, true), 'drive', 'coast').error, /挡杆/)
const caught = ride.through(step, read(missed))
assert.equal(caught.t - quick.t, 300)
assert.equal(caught.l.cash, quick.l.cash)
assert.equal(caught.garage.distance, quick.garage.distance + 1)
assert.equal(caught.history.filter((e) => e.title === '错过路口').length, 1)
assert.equal(caught.history.filter((e) => e.title.startsWith('行车联')).length, 1)
const dry = copy(sign)
dry.tank.raw = 0
for (const action of ['demist', 'warm']) reject(dry, 'drive', action)
const noExit = fork(dry, true)
assert.match(W.step(noExit, 'drive', 'coast').error, /油电/)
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
assert.equal(demisted.tank.raw, cold.tank.raw - wet.fan.units)
assert.ok(demisted.cabin.glass > cold.cabin.glass)
assert.ok(!Driving.observe(demisted).fog)
reject(demisted, 'drive', 'demist')
reject(demisted, 'drive', 'gas')
const warmed = step(demisted, 'drive', 'warm')
assert.equal(warmed.tank.raw, demisted.tank.raw - wet.warm.units)
assert.ok(warmed.cabin.temp > cold.cabin.temp)
reject(warmed, 'drive', 'warm')
const wiped = step(warmed, 'drive', 'blade')
assert.ok(!Driving.observe(wiped).obscured)
reject(wiped, 'drive', 'blade')
assert.equal(ride.through(step, wiped).tank.raw, wiped.tank.raw)
const reserve = copy(cold)
reserve.tank.raw = 0
assert.equal(ride.through(step, reserve).loc, 1)
const booked = step(base, 'garage', 'contact', 'm02')
const there = ride.through(step, step(booked, 'travel', Garage.appointment(booked).where))
const checked = transact(there, 'check', 'm02', step)
const car = transact(step(checked, 'garage', 'review', 'finance4-m02'), 'finance4', 'm02', step)
assert.equal(Energy.status(car).ev, true)
const ev = step(step(car, 'energy', 'fill', 'full'), 'travel', car.loc === 0 ? 1 : 0)
const fan = Driving.observe(ev).fan
assert.match(fan.text, /kWh/)
assert.equal(step(ev, 'drive', 'demist').tank.raw, ev.tank.raw - fan.units)

const backward = step(trip, 'drive', 'back')
assert.equal(backward.t, trip.t)
assert.ok(backward.journey.cab.back)
reject(backward, 'drive', 'back')
reject(backward, 'drive', 'on')
const returned = ride.through(step, read(backward))
assert.equal(returned.loc, base.loc)
assert.equal(returned.tank.raw, quick.tank.raw)
assert.equal(returned.garage.distance, quick.garage.distance)
let mid = next
while (Driving.position(mid.journey) < 0.5) mid = step(mid, ...ride.next(mid))
assert.equal(mid.t, base.t + mid.journey.first * 60)
assert.equal(ride.through(step, mid, true).loc, base.loc)
const old = copy(mid)
delete old.journey.cab
assert.ok(read(old))
reject(old, 'drive', 'on')
assert.equal(ride.through(step, read(old)).loc, 8)
assert.equal(ride.through(step, read(old), true).loc, base.loc)
const earlier = copy(old)
delete earlier.journey.km
delete earlier.journey.wait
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
  Object.assign(bad.journey.cab, patch)
  assert.equal(read(bad), null, JSON.stringify(patch))
}
for (const change of [(j) => delete j.cab, (j) => j.left--, (j) => (j.cab = null)]) {
  const bad = copy(trip)
  change(bad.journey)
  assert.equal(read(bad), null)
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
assert.ok(stopped.garage.distance < quote.km)
assert.equal(
  stopped.history.some((e) => e.title.startsWith('抵达')),
  false
)
console.log(
  '城市行驶通过。覆盖镜面盲区、并线让行、夜间闪灯、过坑、绕路、油电与除雾、原路折返、中途旧档、跨日和中断。'
)

function freight() {
  const unload = (s) => require('./dock-service.js').finish(s, step)
  const answer = (s) => step(s, 'task', s.bench.task.answer)
  const run = W.orders(base).find((j) => j.type === 'lock' && j.from === base.loc && !j.pro)
  const reserved = step(base, 'reserve', run.id)
  const loaded = unload(step(reserved, 'load'))
  const depart = step(loaded, 'deliver')
  const paid = loaded.job.route
  const duration = W.haulMinutes(loaded, loaded.job)
  assert.ok(Driving.active(depart))
  assert.equal(depart.bench.duration, duration)
  assert.equal(depart.bench.segments, 3)
  assert.equal(depart.tank.raw, paid.energy.to)
  assert.equal(depart.l.cash, base.l.cash - (run.cost + paid.fee) * 100)
  for (const args of [
    ['drive', 'on'],
    ['drive', 'back'],
    ['drive', 'park'],
    ['travel', run.to],
    ['task', depart.bench.task.answer],
    ['deliver'],
    ['dock', 'open'],
  ])
    reject(depart, ...args)
  for (const patch of [{ step: 4 }, { done: true }, { mirror: 'ahead' }, { missed: true }, { back: true }]) {
    const invalid = copy(depart)
    Object.assign(invalid.bench.cab, patch)
    assert.equal(read(invalid), null, JSON.stringify(patch))
  }
  const resting = step(depart, 'care', 'rest')
  assert.ok(Driving.active(read(resting)))
  const skipped = copy(resting)
  Object.assign(skipped.bench.cab, { done: true, report: 'merge' })
  assert.equal(read(skipped), null)
  const version = copy(depart)
  version.bench.cabVersion++
  assert.equal(read(version), null)
  const erased = copy(depart)
  delete erased.bench.cab
  assert.equal(read(erased), null)
  delete erased.bench.cabVersion
  assert.deepEqual(read(erased), copy(depart))
  let current = depart
  while (current.bench) {
    const prior = copy(current)
    delete prior.bench.cab
    delete prior.bench.cabVersion
    const resumed = read(prior)
    assert.deepEqual(resumed, copy(current))
    assert.deepEqual(read(resumed), resumed)
    assert.equal(Driving.active(resumed), resumed.bench.step !== 1)
    const arriving = ride.through(step, resumed)
    current = answer(arriving)
  }
  const migrated = unload(current)
  assert.equal(migrated.loc, run.to)
  assert.equal(migrated.t - depart.t, duration * 60)
  assert.equal(migrated.workMinutes - depart.workMinutes, duration)
  assert.equal(migrated.tank.raw, depart.tank.raw)
  assert.equal(migrated.job, null)
  assert.equal(migrated.punches.length, 1)
  assert.equal(W.bills(migrated), run.gross * 100)
  assert.equal(migrated.l.cash, depart.l.cash)
  assert.equal(migrated.garage.distance, paid.km)
  delete erased.job.stow
  delete erased.job.rig
  assert.ok(read(erased))
  const oldTruck = require('./play-work.js')(read(erased), 'task', erased.bench.task.answer).s
  assert.equal(oldTruck.loc, run.to)
  assert.equal(oldTruck.workMinutes - depart.workMinutes, duration)
  const paidHeat = step(depart, 'drive', 'warm')
  assert.equal(paidHeat.tank.raw, paid.energy.to - Driving.observe(depart).warm.units)
  assert.deepEqual(paidHeat.job.route, paid)
  const damaged = copy(paidHeat)
  delete damaged.bench.cabVersion
  delete damaged.bench.cab
  assert.equal(read(damaged), null)
  const altered = copy(paidHeat)
  altered.job.roadSpent++
  assert.equal(read(altered), null)
  const reassigned = step(read(paidHeat), 'retire')
  assert.equal(reassigned.loc, run.from)
  assert.ok(!reassigned.job && !reassigned.loaded && !reassigned.bench && !reassigned.punches?.length)
  assert.equal(reassigned.tank.raw, paidHeat.tank.raw)
  assert.equal(reassigned.l.cash, loaded.l.cash)
  const passed = ride.through(step, read(paidHeat))
  assert.deepEqual(passed.bench.task, depart.bench.task)
  assert.equal(passed.workMinutes - loaded.workMinutes, Math.ceil(paid.min / 2))
  reject(passed, 'drive', 'warm')
  const middleJob = answer(passed)
  assert.equal(middleJob.bench.step, 1)
  assert.ok(!Driving.active(middleJob))
  const lastJob = answer(middleJob)
  assert.equal(lastJob.bench.step, 2)
  assert.ok(Driving.active(lastJob))
  const board = Driving.observe(lastJob)
  assert.ok(board.wide)
  assert.equal(board.goal, W.zones[run.to][0])
  const wrong = board.signs[0] === board.goal ? 'right' : 'left'
  reject(step(lastJob, 'drive', wrong), 'drive', 'gas')
  let sideView = step(lastJob, 'drive', wrong === 'left' ? 'lmirror' : 'rmirror')
  if (Driving.observe(sideView).passing) sideView = step(sideView, 'drive', 'brake')
  const detour = fork(read(sideView))
  assert.equal(detour.garage.distance, 1)
  assert.equal(detour.tank.raw, paidHeat.tank.raw - board.loop.units)
  assert.equal(detour.workMinutes - lastJob.workMinutes, 5 + detour.bench.cab.axle.paid)
  assert.ok(detour.bench.cab.missed)
  reject(detour, 'task', lastJob.bench.task.answer)
  for (const road of [lastJob, detour]) {
    const lost = road === detour
    const entering = ride.through(step, read(road))
    const ready = answer(entering)
    assert.ok(ready.loaded && !ready.bench && !ready.punches?.length)
    assert.equal(ready.dockShift.trip, duration)
    assert.equal(ready.loc, run.from)
    assert.equal(ready.garage?.distance || 0, Number(lost))
    assert.equal(ready.workMinutes - loaded.workMinutes, duration + (lost ? 5 : 0) - 12 * run.count)
    const signed = unload(read(ready))
    assert.equal(signed.workMinutes - ready.workMinutes, 12 * run.count)
    assert.equal(signed.t - depart.t, (duration + (lost ? 5 : 0)) * 60)
    assert.equal(signed.loc, run.to)
    assert.equal(signed.garage.distance, paid.km + Number(lost))
    assert.equal(signed.garage.driven, paid.min + (lost ? 5 : 0))
    assert.equal(signed.tank.raw, road.tank.raw)
    assert.equal(signed.travelMinutes, depart.travelMinutes)
    assert.equal(signed.punches.length, 1)
    assert.equal(signed.punches[0].gross, run.gross)
    assert.equal(W.bills(signed) - W.bills(depart), run.gross * 100)
    assert.equal(signed.l.cash, depart.l.cash)
    const actual = signed.workMinutes - reserved.workMinutes
    assert.ok(
      signed.history
        .findLast((e) => e.title.startsWith('签收'))
        .text.includes(Math.floor(actual / 60) + ' 小时 ' + (actual % 60) + ' 分钟')
    )
    reject(signed, 'deliver')
  }
  console.log('货运驾驶通过。两处行车操作、原工位与旧单、额外油耗、误入匝道、卸货留时、交班与里程各记一次。')
}
freight()

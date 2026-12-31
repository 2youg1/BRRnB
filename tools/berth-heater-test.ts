import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { lastOrder, step } from './last-order-service.ts'
import { gesture } from './camp-driver.ts'
import type { WorldState, WorldCommand } from '../src/core'

const { CabinAir, Camp, Ledger, Retrofit, W } = runtime

function refuse(s: WorldState, ...args: WorldCommand) {
  const before = structuredClone(s)
  const next = W.step(s, ...args)
  assert.ok(next.error, JSON.stringify(args))
  assert.doesNotMatch(next.error, /undefined|cannot read|is not a function/i)
  assert.equal(next.s, s)
  assert.deepEqual(next.events, [])
  assert.deepEqual(next.s, before)
}

function bed(s: WorldState, kind = 'park') {
  s = step(s, 'camp', kind, 480)
  for (let n = 0; n < 24 && required(s.campShift).stage !== 'cabin'; n++)
    s = step(s, ...required(gesture(s, kind)))
  assert.equal(required(s.campShift).stage, 'cabin')
  s = step(s, 'camp', 'bed', 'spread')
  s = step(s, 'camp', 'head', 'rear')
  assert.ok(W.validSave(s))
  return s
}

function change(s: WorldState, mode: string) {
  const before = structuredClone(s)
  const offer = required(Retrofit.offer(s, mode))
  const done = step(s, 'camp', 'heater', mode)
  assert.deepEqual(s, before)
  assert.deepEqual(done.campShift, s.campShift)
  assert.equal(done.t - s.t, 60 * offer.min)
  assert.equal(s.l.cash - done.l.cash, 100 * offer.fee)
  assert.deepEqual(done.retrofit, { ...s.retrofit, mode })
  assert.equal(Reflect.get(done, 'heaterRun'), undefined)
  assert.equal(done.heat, s.heat)
  assert.ok(W.validSave(done))
  return done
}

const depot = lastOrder()
refuse(depot, 'camp', 'heater', 'night')
const entry = step(depot, 'camp', 'park', 480)
assert.equal(Camp.heater(entry), null)
refuse(entry, 'camp', 'heater', 'night')
const moving = step(entry, ...required(gesture(entry, 'park')))
assert.equal(required(moving.campShift).stage, 'drive')
refuse(moving, 'camp', 'heater', 'night')
const parked = bed(depot)
const initial = structuredClone(parked)
assert.equal(required(Camp.heater(parked)).meter, '70%')
assert.equal(required(Camp.heater(parked)).lamp, '')
for (const mode of ['off', 'heat', 'unit', 'charge', 'service', '0', '', 0]) {
  refuse(parked, 'camp', 'heater', mode)
}
refuse(parked, 'retrofit', 'night')
refuse(parked, 'sleep', 'heat', 480)
refuse(parked, 'sleep', 'park', 180)
const night = change(parked, 'night')
refuse(night, 'camp', 'heater', 'night')
const auto = change(night, 'auto')
assert.deepEqual(change(auto, 'off'), parked)
assert.deepEqual(parked, initial)
assert.deepEqual(W.restore(JSON.parse(JSON.stringify(night))), JSON.parse(JSON.stringify(night)))

const waiting = bed(step(depot, 'reserve', '4:move:4', 'local'))
assert.ok(required(Camp.heater(waiting)).positions.every((item) => item.disabled))
refuse(waiting, 'camp', 'heater', 'night')
for (const patch of [{ loaded: true }, { retrofitShift: { a: 'cell' } }, { garage: { type: 'none' } }]) {
  refuse(Object.assign({ ...parked }, patch), 'camp', 'heater', 'night')
}
const none = step(step(step(W.create(2030, 'easy'), 'take', 'bag'), 'leave'), 'move', 'bed')
const bare = bed(none)
assert.equal(Camp.heater(bare), null)
refuse(bare, 'camp', 'heater', 'night')
const noPack = bed(step(step(none, 'retrofit', 'cell'), 'retrofit', 'unit'))
assert.equal(required(Camp.heater(noPack)).lamp, '断电')
assert.equal(required(Camp.heater(noPack)).meter, '—')
refuse(change(noPack, 'off'), 'camp', 'heater', 'night')
assert.equal(Retrofit.plan(noPack, 'park', 480).heater, false)
const empty = step(noPack, 'sleep', 'park', 480)
assert.equal(required(empty.retrofit).power, 0)
assert.equal(required(empty.retrofit).lint, 0)

for (const bad of [-1, 0.5, 1801, NaN, Infinity, '1260']) {
  const s = structuredClone(parked)
  Reflect.set(required(s.retrofit), 'power', bad)
  assert.equal(Retrofit.valid(s), false)
  refuse(s, 'camp', 'heater', 'night')
}
for (const bad of [-1, 18000, NaN]) {
  const s = structuredClone(parked)
  required(s.cabinAir).credit = bad
  assert.equal(CabinAir.valid(s), false)
  refuse(s, 'camp', 'heater', 'night')
}
for (const [device, fault] of [
  ['retrofit', { power: 0 }],
  ['retrofit', { power: 5 }],
  ['retrofit', { ice: 4 }],
  ['retrofit', { lint: 2880 }],
  ['cabinAir', { cell: -21 }],
] as const) {
  const s = structuredClone(parked)
  Object.assign(required(s[device]), fault)
  assert.ok(W.validSave(s))
  const panel = required(Camp.heater(s))
  assert.ok(panel.lamp)
  assert.ok(panel.positions.every((item) => item.disabled))
  refuse(s, 'camp', 'heater', 'night')
  refuse(s, 'camp', 'heater', 'auto')
  required(s.retrofit).mode = 'night'
  assert.equal(Retrofit.plan(s, 'park', 480).heater, false)
  change(s, 'off')
}

const withPatch = { ...depot, heat: 1 }
for (const kind of ['park', 'heat']) {
  const ready = bed(withPatch, kind)
  const plain = step(ready, 'sleep', kind, 480)
  const warm = step(change(ready, 'night'), 'sleep', kind, 480)
  assert.equal(plain.heat, kind === 'heat' ? 0 : 1)
  assert.equal(warm.heat, plain.heat)
  assert.equal(required(plain.retrofit).power, required(ready.retrofit).power)
  assert.equal(required(warm.dream).reason, 'urge')
  assert.ok(required(warm.dream).minutes > 0 && required(warm.dream).minutes < 480)
  assert.equal(required(ready.retrofit).power - required(warm.retrofit).power, (warm.t - ready.t) / 60)
  assert.equal(warm.l.cash, plain.l.cash)
  assert.equal(Reflect.get(warm, 'heaterRun'), undefined)
  assert.equal(warm.campShift, undefined)
  assert.ok(W.validSave(warm))
}
const worn = structuredClone(parked)
required(worn.retrofit).lint = 2878
const stopped = step(change(worn, 'night'), 'sleep', 'park', 480)
assert.equal(required(stopped.dream).reason, 'air')
assert.equal(required(stopped.retrofit).lint, 2880)
assert.equal(required(stopped.retrofit).power, required(worn.retrofit).power - 2)
assert.equal(Reflect.get(stopped, 'heaterRun'), undefined)
assert.equal(stopped.campShift, undefined)
const parkPlan = W.sleepPlan(worn, 'park', 0, 480)
assert.ok('fee' in parkPlan)
assert.equal(stopped.l.cash, worn.l.cash - parkPlan.fee * 100)
assert.ok(W.validSave(stopped))

const short = structuredClone(depot)
assert.ok(Ledger.post(short.l, 'purchase', '购置', -short.l.cash, short.t, -required(short.l.notes)))
refuse(short, 'camp', 'park', 480)
const credit = change(bed(short, 'lot'), 'night')
const owed = step(credit, 'sleep', 'lot', 480)
const lotPlan = W.sleepPlan(credit, 'lot', 0, 480)
assert.ok('parking' in lotPlan)
assert.equal(required(owed.parking?.hold).amount, required(lotPlan.parking).due)
assert.equal(owed.l.cash, 0)
assert.ok(required(owed.retrofit).power < required(short.retrofit).power)
assert.ok(W.validSave(owed))
assert.equal(Camp.heater(owed), null)
refuse(owed, 'camp', 'heater', 'off')
refuse(owed, 'retrofit', 'off')
refuse(owed, 'camp', 'park', 480)
const away = step(owed, 'travel', 2)
assert.equal(required(away.transitShift).kind, 'hold')
assert.equal(required(away.transitShift).phase, 'street')
assert.deepEqual(required(away.parking).hold, required(owed.parking).hold)
assert.equal(away.journey, undefined)
refuse({ ...credit, parking: owed.parking }, 'camp', 'heater', 'off')
console.log('驻车暖器通过拨档、空电座、保护、暖贴、取暖中断和欠费留车检查。')

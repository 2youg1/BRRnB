import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import * as stove from './stove-service.ts'
import * as bay from './power-bay-service.ts'
import { transact } from './motors-service.ts'
import assert from 'node:assert/strict'
import * as mobileService from './mobile-service.ts'
import { jsonCopy as clone, required } from './service.ts'

const { W, Slot } = runtime
const { Power, CabinAir, Charging, HousePower, Supply, Kitchen, Provisions, Garage } = runtime
const stored = (s: State) => required(s.retrofit).power * 18000 + required(s.cabinAir).credit
function step(s: State, ...args: WorldCommand) {
  const before = clone(s)
  const r = args[0] === 'charge' ? mobileService.play(s, ...args) : bay.play(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify([...args, r.error]))
  assert.deepEqual(clone(s), before)
  const file = Slot.read(Slot.exportText(r.s))
  assert.equal(file.reason, '', JSON.stringify(args))
  assert.deepEqual(file.state, clone(r.s))
  return r.s
}
function refuse(s: State, ...args: WorldCommand) {
  const before = clone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|not a function|cannot read/i)
  assert.deepEqual(r.events, [])
  assert.deepEqual(clone(r.s), before)
  assert.deepEqual(clone(s), before)
}
function at(s: State, time: number) {
  const v = clone(s)
  v.t = v.lastRest = v.lastMeal = time
  v.schedule = []
  Supply.tick(v)
  assert.ok(W.validSave(v))
  return v
}
function phone(s: State, charge = 0, large = true) {
  const v = clone(s)
  if (large) Power.replace(v.p)
  v.p.charge = charge
  v.warmUntil = v.t + 2 * W.H
  return v
}
function kit(s: State, ...ids: string[]) {
  const v = clone(s)
  for (const id of ids) Provisions.receive(v, required(Provisions.item(id)), 1)
  return v
}
function span(v: State, target: number) {
  const cap = v.p.capacity
  for (let m = 1; m <= 100; m++) {
    const left = Math.max(0, v.p.charge - m / 4)
    const quick = Math.max(0, 0.8 * cap - left)
    const tail = target === 100 ? cap - Math.max(0.8 * cap, left) : 0
    if (quick + 2 * tail <= m * 72) return m
  }
  assert.fail('Unexpected charge time')
}
function fast(s: State, source: string, target: number, fan = 0) {
  const before = clone(s)
  const q = Charging.own(s, source, target)
  assert.deepEqual(clone(s), before)
  assert.equal(q.issue, '')
  const min = span(s, target)
  assert.equal(q.minutes, min)
  const wattSeconds = min * 60 * 20
  const units = Math.ceil(wattSeconds / 3600)
  assert.equal(q.used, source === 'box' ? units : wattSeconds)
  const v = step(s, 'fastCharge', source, target)
  assert.equal(v.t, s.t + min * 60)
  assert.equal(v.l.cash, s.l.cash)
  assert.equal(v.l.notes, s.l.notes)
  assert.equal(v.p.cycles, s.p.cycles + 1)
  assert.equal(v.p.fullCharges, s.p.fullCharges + Number(target === 100))
  assert.ok(v.p.capacity < s.p.capacity)
  assert.ok(Math.abs(v.p.charge - (v.p.capacity * target) / 100) < 0.00001)
  const input = v.p.charge - Math.max(0, s.p.charge - min / 4)
  assert.ok(input > 0 && input <= min * 72 + 0.00001)
  if (s.provisions)
    assert.equal(required(v.provisions).cells, s.provisions.cells - (source === 'box' ? units : 0))
  if (s.retrofit) {
    assert.equal(stored(s) - stored(v), min * 60 * (fan + (source === 'house' ? 20 : 0)))
    assert.ok(
      required(v.retrofit).power >= 0 && required(v.cabinAir).credit >= 0 && required(v.cabinAir).credit < 18000
    )
  }
  return v
}
const begin = step(W.create(2030, 'easy'), 'leave')
const socket = step(begin, 'retrofit', 'cell')
const fitted = step(socket, 'air', 'fit')
refuse(fitted, 'fastCharge', 'house', 100)
const order = step(fitted, 'retrofit', 'order-rent')
const parcel = HousePower.status(order).order
const ready = step(at(order, required(parcel).ready), 'retrofit', 'collect')
assert.equal(stored(ready), 6300 * 3600)
for (const [mode, draw] of [
  ['high', 12],
  ['low', 4],
  ['off', 1],
] as const) {
  const rig = kit(step(ready, 'air', mode), 'd17')
  for (const target of [80, 100]) {
    const coldStart = phone(rig)
    assert.equal(span(coldStart, target), target === 80 ? 56 : 84)
    fast(coldStart, 'house', target, draw)
    fast(coldStart, 'box', target, draw)
  }
}
const nearlyEmpty = phone(step(ready, 'air', 'high'))
required(nearlyEmpty.retrofit).power = 4
required(nearlyEmpty.cabinAir).cell = 20
required(nearlyEmpty.cabinAir).credit = 0
assert.ok(W.validSave(nearlyEmpty))
const drained = step(nearlyEmpty, 'fastCharge', 'house', 80)
assert.ok(stored(drained) >= 0 && stored(drained) <= 4800)
assert.ok(stored(nearlyEmpty) - stored(drained) >= 67200)
assert.equal(CabinAir.reserve(drained), 0)
assert.equal(drained.p.cycles, 1)
refuse(drained, 'fastCharge', 'house', 100)
const meter = clone(ready)
for (const n of [1, 17998, 1, 18001, 45, 1200]) {
  const before = stored(meter)
  assert.equal(CabinAir.supply(meter, n), true)
  assert.equal(stored(meter), before - n)
  assert.equal(CabinAir.reserve(meter), before - n)
  assert.ok(W.validSave(meter))
}
for (const n of [0, -1, Infinity, NaN, 2.5, stored(meter) + 1]) {
  const before = clone(meter)
  assert.equal(CabinAir.supply(meter, n), false)
  assert.deepEqual(meter, before)
}
assert.ok(CabinAir.supply(meter, stored(meter)))
assert.equal(stored(meter), 0)
refuse(phone(meter), 'fastCharge', 'house', 100)
const frozen = phone(ready)
required(frozen.cabinAir).cell = -21
assert.equal(CabinAir.reserve(frozen), 0)
assert.equal(CabinAir.supply(frozen, 1), false)
refuse(frozen, 'fastCharge', 'house', 80)
const expires = required(HousePower.status(ready).pack).until
const last = phone(at(ready, expires - 56 * 60))
const final = step(last, 'fastCharge', 'house', 80)
assert.equal(final.t, expires)
assert.equal(HousePower.capacity(final), 0)
assert.equal(CabinAir.reserve(final), 0)
assert.equal(CabinAir.supply(final, 1), false)
refuse(final, 'fastCharge', 'house', 100)
refuse(phone(at(ready, last.t + 60)), 'fastCharge', 'house', 80)

const food = kit(begin, 'd13', 'd17', 'n01', 'd82', 'd83')
const original = phone(food, 0, false)
assert.equal(span(original, 80), 12)
assert.equal(span(original, 100), 17)
fast(original, 'box', 80)
fast(original, 'box', 100)
const locked = kit(at(begin, 63 * W.D + 10 * W.H), 'd17')
Power.replace(locked.p)
locked.p.charge = 1650
locked.handset = { at: locked.t, temp: -40 }
required(locked.provisions).cells = 14
assert.equal(W.power(locked).usable, 0)
assert.equal(W.power(locked).locked, 1650)
const preview = Charging.own(locked, 'box', 80, true)
assert.equal(preview.dark, true)
assert.equal(preview.minutes, 56)
assert.equal(preview.used, 19)
const exact = Charging.own(locked, 'box', 80)
assert.equal(exact.issue, '')
assert.equal(exact.minutes, 33)
assert.equal(exact.used, 11)
const awake = step(locked, 'fastCharge', 'box', 80)
assert.equal(awake.t - locked.t, 33 * 60)
assert.equal(required(awake.provisions).cells, 3)
assert.ok(Math.abs(awake.p.charge - awake.p.capacity * 0.8) < 0.00001)
assert.equal(awake.p.cycles, 1)
const warm = step(food, 'heatkit', 'buy', 'palm')
const charged = step(warm, 'heatkit', 'power', 'cell')
assert.equal(required(charged.provisions).cells, 180 - 12)
assert.equal(required(charged.localHeat).cell, 4 * W.H)
const bank = step(charged, 'ration', 'd83', 'store')
assert.equal(required(bank.provisions).cells, 168)
let cook = step(bank, ...stove.first(bank, 'kitchen', 'start', 'van-n01'))
assert.equal(required(cook.provisions).cells, 138)
refuse(cook, 'fastCharge', 'box', 100)
cook = required(stove.visit(cook, step, 'kitchen', 'start', 'van-n01'))
assert.ok(Kitchen.boxes(cook).length)
assert.ok(!cook.cooking)
const cooked = fast(phone(cook), 'box', 80)
assert.equal(required(cooked.provisions).cells, 119)
assert.equal(required(cooked.outfit).cells, 2)
assert.equal(required(cooked.localHeat).cell, 4 * W.H)
const personal = step(cooked, 'ration', 'd83', 'plug')
assert.equal(required(personal.outfit).cells, 1)
assert.equal(required(personal.provisions).cells, 119)
const sold = transact(step(personal, 'garage', 'review', 'sell'), 'sell', undefined, step)
assert.equal(Garage.model(sold), 'none')
assert.equal(required(sold.provisions).cells, 119)
for (const key of ['house', 'box']) refuse(phone(sold), 'fastCharge', key, 80)
assert.equal(CabinAir.supply(sold, 1), false)
for (const n of [0, 100, 1000, 3500, 3900, 4000, 4100, 4990]) {
  const v = phone(food, n)
  fast(v, 'box', 100)
  if (n < 4000) fast(v, 'box', 80)
  else refuse(v, 'fastCharge', 'box', 80)
}
const low = phone(food)
required(low.provisions).cells = 18
refuse(low, 'fastCharge', 'box', 80)
required(low.provisions).cells++
assert.equal(required(fast(low, 'box', 80).provisions).cells, 0)
const both = phone(kit(ready, 'd17'), 120)
const wet = clone(both)
required(wet.cabin).blocked = true
required(wet.cabin).port = 72
const rented = step(both, 'charge', 'take')
for (const key of ['house', 'box']) {
  refuse(rented, 'fastCharge', key, 80)
  refuse(wet, 'fastCharge', key, 100)
  refuse(both, 'fastCharge', key, 60)
}
const waiting = step(rented, 'wait', 360)
assert(waiting.borrowedPower != null)
assert.equal(waiting.borrowedPower.spent, 4500000)
assert.ok(!Charging.connected(waiting))
for (const key of ['house', 'box']) {
  const v = step(waiting, 'fastCharge', key, 100)
  assert.equal(required(v.borrowedPower).spent, waiting.borrowedPower.spent)
  assert.equal(v.p.cycles, waiting.p.cycles + 1)
}
refuse(both, 'fastCharge', 'unknown', 100)
refuse(begin, 'fastCharge', 'box', 100)
console.log('20 W phone supply, fan draw, metering carry, lease, van cooking, warmer and cable interlock passed')

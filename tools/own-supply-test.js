'use strict'
const stove = require('./stove-service.js')
const bay = require('./power-bay-service.js')
const { transact } = require('./motors-service.js')
const assert = require('node:assert/strict')
for (const file of ['cargo', 'power', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + file + '.js')
const { W, Power, CabinAir, Charging, HousePower, Supply, Kitchen, Provisions, Garage, Slot } = globalThis
const clone = (s) => JSON.parse(JSON.stringify(s))
const stored = (s) => s.retrofit.power * 18000 + s.cabinAir.credit
function step(s, ...args) {
  const before = clone(s)
  const r = args[0] === 'charge' ? require('./mobile-service.js').play(s, ...args) : bay.play(s, ...args)
  assert.equal(r.error, undefined, [...args, r.error].join(' '))
  assert.deepEqual(clone(s), before)
  const file = Slot.read(Slot.exportText(r.s))
  assert.equal(file.reason, '', args.join('/'))
  assert.deepEqual(file.state, clone(r.s))
  return r.s
}
function refuse(s, ...args) {
  const before = clone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, args.join('/'))
  assert.doesNotMatch(r.error, /undefined|not a function|cannot read/i)
  assert.deepEqual(r.events, [])
  assert.deepEqual(clone(r.s), before)
  assert.deepEqual(clone(s), before)
}
function at(s, time) {
  const v = clone(s)
  v.t = v.lastRest = v.lastMeal = time
  v.schedule = []
  Supply.tick(v)
  assert.ok(W.validSave(v))
  return v
}
function phone(s, charge = 0, large = true) {
  const v = clone(s)
  if (large) Power.replace(v.p)
  v.p.charge = charge
  v.warmUntil = v.t + 2 * W.H
  return v
}
function kit(s, ...ids) {
  const v = clone(s)
  for (const id of ids) Provisions.receive(v, Provisions.item(id), 1)
  return v
}
function span(v, target) {
  const cap = v.p.capacity
  for (let m = 1; m <= 100; m++) {
    const left = Math.max(0, v.p.charge - m / 4)
    const quick = Math.max(0, 0.8 * cap - left)
    const tail = target === 100 ? cap - Math.max(0.8 * cap, left) : 0
    if (quick + 2 * tail <= m * 72) return m
  }
  assert.fail('Unexpected charge time')
}
function fast(s, source, target, fan = 0) {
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
  if (s.provisions) assert.equal(v.provisions.cells, s.provisions.cells - (source === 'box' ? units : 0))
  if (s.retrofit) {
    assert.equal(stored(s) - stored(v), min * 60 * (fan + (source === 'house' ? 20 : 0)))
    assert.ok(v.retrofit.power >= 0 && v.cabinAir.credit >= 0 && v.cabinAir.credit < 18000)
  }
  return v
}
const begin = step(W.create(2030, 'easy'), 'leave')
const socket = step(begin, 'retrofit', 'cell')
const fitted = step(socket, 'air', 'fit')
refuse(fitted, 'fastCharge', 'house', 100)
const order = step(fitted, 'retrofit', 'order-rent')
const parcel = HousePower.status(order).order
const ready = step(at(order, parcel.ready), 'retrofit', 'collect')
assert.equal(stored(ready), 6300 * 3600)
for (const [mode, draw] of [
  ['high', 12],
  ['low', 4],
  ['off', 1],
]) {
  const rig = kit(step(ready, 'air', mode), 'd17')
  for (const target of [80, 100]) {
    const coldStart = phone(rig)
    assert.equal(span(coldStart, target), target === 80 ? 56 : 84)
    fast(coldStart, 'house', target, draw)
    fast(coldStart, 'box', target, draw)
  }
}
const nearlyEmpty = phone(step(ready, 'air', 'high'))
nearlyEmpty.retrofit.power = 4
nearlyEmpty.cabinAir.cell = 20
nearlyEmpty.cabinAir.credit = 0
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
frozen.cabinAir.cell = -21
assert.equal(CabinAir.reserve(frozen), 0)
assert.equal(CabinAir.supply(frozen, 1), false)
refuse(frozen, 'fastCharge', 'house', 80)
const expires = HousePower.status(ready).pack.until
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
locked.provisions.cells = 14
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
assert.equal(awake.provisions.cells, 3)
assert.ok(Math.abs(awake.p.charge - awake.p.capacity * 0.8) < 0.00001)
assert.equal(awake.p.cycles, 1)
const warm = step(food, 'heatkit', 'buy', 'palm')
const charged = step(warm, 'heatkit', 'power', 'cell')
assert.equal(charged.provisions.cells, 180 - 12)
assert.equal(charged.localHeat.cell, 4 * W.H)
const bank = step(charged, 'ration', 'd83', 'store')
assert.equal(bank.provisions.cells, 168)
let cook = step(bank, ...stove.first(bank, 'kitchen', 'start', 'van-n01'))
assert.equal(cook.provisions.cells, 138)
refuse(cook, 'fastCharge', 'box', 100)
cook = stove.visit(cook, step)
assert.ok(Kitchen.boxes(cook).length)
assert.ok(!cook.cooking)
const cooked = fast(phone(cook), 'box', 80)
assert.equal(cooked.provisions.cells, 119)
assert.equal(cooked.outfit.cells, 2)
assert.equal(cooked.localHeat.cell, 4 * W.H)
const personal = step(cooked, 'ration', 'd83', 'plug')
assert.equal(personal.outfit.cells, 1)
assert.equal(personal.provisions.cells, 119)
const sold = transact(step(personal, 'garage', 'review', 'sell'), 'sell', undefined, step)
assert.equal(Garage.model(sold), 'none')
assert.equal(sold.provisions.cells, 119)
for (const key of ['house', 'box']) refuse(phone(sold), 'fastCharge', key, 80)
assert.equal(CabinAir.supply(sold, 1), false)
for (const n of [0, 100, 1000, 3500, 3900, 4000, 4100, 4990]) {
  const v = phone(food, n)
  fast(v, 'box', 100)
  if (n < 4000) fast(v, 'box', 80)
  else refuse(v, 'fastCharge', 'box', 80)
}
const low = phone(food)
low.provisions.cells = 18
refuse(low, 'fastCharge', 'box', 80)
low.provisions.cells++
assert.equal(fast(low, 'box', 80).provisions.cells, 0)
const both = phone(kit(ready, 'd17'), 120)
const wet = clone(both)
wet.cabin.blocked = true
wet.cabin.port = 72
const rented = step(both, 'charge', 'take')
for (const key of ['house', 'box']) {
  refuse(rented, 'fastCharge', key, 80)
  refuse(wet, 'fastCharge', key, 100)
  refuse(both, 'fastCharge', key, 60)
}
const waiting = step(rented, 'wait', 360)
assert.equal(waiting.borrowedPower.spent, 4500000)
assert.ok(!Charging.connected(waiting))
for (const key of ['house', 'box']) {
  const v = step(waiting, 'fastCharge', key, 100)
  assert.equal(v.borrowedPower.spent, waiting.borrowedPower.spent)
  assert.equal(v.p.cycles, waiting.p.cycles + 1)
}
refuse(both, 'fastCharge', 'unknown', 100)
refuse(begin, 'fastCharge', 'box', 100)
console.log('20 W phone supply, fan draw, metering carry, lease, van cooking, warmer and cable interlock passed')

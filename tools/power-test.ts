import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { jsonCopy as clone } from './service.ts'

const Power = runtime.Power

function initialAndCold() {
  const phone = Power.create()
  const warm = Power.info(phone, 12)
  assert.equal(warm.design, 5000)
  assert.equal(warm.health, 20)
  assert.equal(warm.capacity, 1000)
  assert.equal(warm.usable, 1000)
  assert.equal(warm.percent, 100)
  const cold = Power.info(phone, -15)
  assert.equal(cold.locked, 160)
  assert.equal(cold.usable, 840)
  assert.equal(cold.health, warm.health)
  assert.ok(Power.info(phone, -50).usable > 0)
  assert.equal(Power.fill(phone), false)
  assert.deepEqual(Power.info(phone, 12), warm)
  for (const amount of [841, -1, '5', NaN, Infinity])
    assert.equal(Reflect.apply(Power.use, Power, [phone, amount, -15]), false)
  assert.deepEqual(phone, Power.create())
  assert.equal(Power.use(phone, 840, -15), true)
  assert.equal(Power.idle(phone, 86400, -15), 0)
  assert.equal(Power.info(phone, -15).percent, 0)
  assert.equal(Power.info(phone, 12).usable, 160)
  assert.equal(Power.use(phone, 160, 12), true)
  assert.equal(Power.info(phone, 12).locked, 0)
  assert.equal(Power.info(phone, 12).usable, 0)
}

function idleAndRestore() {
  const direct = Power.create()
  let resumed = clone(direct)
  Power.idle(direct, 86400, -10)
  for (let i = 0; i < 360; i++) {
    Power.idle(resumed, 1, -10)
    resumed = clone(resumed)
    Power.idle(resumed, 239, -10)
  }
  assert.equal(direct.charge, 640)
  assert.deepEqual(resumed, direct)
  Power.idle(direct, 86400 * 4, -10)
  assert.equal(direct.charge, 120)
  assert.equal(Power.info(direct, -10).usable, 0)
  assert.equal(Power.idle(direct, 86400, 12), 120)
  assert.equal(direct.charge, 0)
  assert.equal(direct.capacity, 1000)
  assert.throws(() => Power.idle(direct, -1, 12), RangeError)
}

function charging() {
  const direct = Power.create()
  for (const percent of [0, -1, 80, 100, 101, Infinity, NaN]) assert.equal(Power.fill(direct, percent), false)
  assert.equal(Power.use(direct, 850, 12), true)
  const split = clone(direct)
  assert.equal(Power.fill(split, 80), true)
  assert.equal(Power.info(split, 12).percent, 80)
  assert.ok(split.capacity < 1000)
  const paused = clone(split)
  assert.equal(Power.fill(split, 80), false)
  assert.deepEqual(split, paused)
  assert.equal(Power.fill(split), true)
  assert.equal(Power.fill(direct), true)
  assert.equal(split.cycles, 2)
  assert.equal(split.fullCharges, 1)
  assert.equal(split.capacity, direct.capacity)
  assert.equal(split.charge, direct.charge)
  assert.equal(split.remainder, direct.remainder)
  assert.ok(997 < direct.capacity && direct.capacity < paused.capacity)
  assert.equal(direct.charge, direct.capacity)
  const repeated = clone(direct)
  for (let n = 0; n < 100; n++) {
    const capacity = repeated.capacity
    Power.idle(repeated, 1, 12)
    assert.equal(Power.fill(repeated), true)
    assert.ok(repeated.capacity < capacity)
  }
  Power.idle(direct, 100, 12)
  Power.fill(direct)
  assert.equal(direct.capacity, repeated.capacity)
  assert.equal(Power.replace(repeated), repeated)
  assert.deepEqual(repeated, { ...Power.create(), capacity: 5000, charge: 5000 })
  assert.equal(Power.info(repeated, 12).health, 100)
}

function winter(temperature: (day: number) => number, swapDay?: number | null, restore = false) {
  let phone = Power.create()
  const topUps = []
  for (let day = 1; day <= 100; day++) {
    if (day === swapDay) Power.replace(phone)
    const temp = temperature(day)
    for (let segment = 0; segment < 4; segment++) {
      if (Power.info(phone, temp).usable < 180) {
        assert.ok(Power.fill(phone))
        topUps.push(day)
      }
      assert.equal(Power.idle(phone, 6 * 3600, temp), 90)
      assert.ok(Power.use(phone, 90, temp))
      if (restore) phone = clone(phone)
    }
    assert.ok(Power.fill(phone))
  }
  return { phone, topUps }
}

initialAndCold()
idleAndRestore()
charging()
const winterTemperature = (day: number) => Math.max(-15, 5 - (day - 1) * 0.33)
const cold = winter(winterTemperature)
assert.deepEqual(cold, winter(winterTemperature, null, true))
assert.ok(cold.topUps[0] >= 60 && cold.topUps[0] <= 80)
assert.equal(cold.topUps.at(-1), 100)
assert.equal(cold.phone.cycles, 100 + cold.topUps.length)
assert.deepEqual(winter(winterTemperature, 60).topUps, [])
const warm = winter(() => 12)
assert.deepEqual(warm.topUps, [])
assert.equal(cold.phone.capacity, warm.phone.capacity)
console.log(
  `Power: 720 mAh/day, cold first extra charge D${cold.topUps[0]}, ${cold.topUps.length} extra charges. Warm or D60 replacement: none.`
)

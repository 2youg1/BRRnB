import { runtime } from './game.ts'
import { transact } from './motors-service.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import * as CampDriver from './camp-driver.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { rawStep, required } from './service.ts'

const { Ledger } = runtime

const { W, Slot } = runtime
const { Hydration, Metabolism, Journey, Provisions } = runtime
const { H, D } = W
const read = (s: unknown) => Slot.read(JSON.stringify(s)).state
const saved = (s: unknown) => required(read(s))
function base(seed = 2030, hour = 18, loc = 2) {
  const s = W.step(W.create(seed), 'leave').s
  return Object.assign(s, {
    loc,
    t: hour * H,
    lastMeal: hour * H,
    lastRest: Math.max(0, hour - 10) * H,
    bed: 'bag',
  })
}
function tipsy(dose: number, seed = 2030, hour = 18, loc = 2) {
  const s = base(seed, hour, loc)
  Object.assign(required(s.metabolism), { dose, drinkAt: s.t, ban: s.t + D })
  return s
}
function step(s: WorldState, ...args: WorldCommand) {
  const before = structuredClone(s)
  const r = CampDriver.play(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.deepEqual(s, before)
  assert.ok(saved(r.s), JSON.stringify(args) + ' ' + W.when(r.s.t))
  return r.s
}
function refuse(s: WorldState, ...args: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.equal(r.s, s)
  assert.deepEqual(s, before)
  assert.deepEqual(r.events, [])
}
function cocktail(s: WorldState, id: string) {
  const paid = step(s, 'habit', 'bar', id)
  const served = step(paid, 'bar', 'watch', 'house')
  assert.equal(required(served.metabolism).drinkAt, required(s.metabolism).drinkAt)
  const tasted = step(served, 'bar', 'sip')
  return tasted.barShift ? step(tasted, 'bar', 'savor') : tasted
}
function chances(dose: number) {
  const stats = { dui: 0, crash: 0, door: 0, injury: 0, safe: 0 }
  const sample = base()
  for (let seed = 0; seed < 10000; seed++) {
    const s = {
      ...sample,
      t: 18 * H,
      loc: 2,
      door: 0,
      seed,
      metabolism: { ...required(sample.metabolism), dose },
    }
    stats[Journey.drivingRisk(s, 3) || 'safe']++
  }
  return stats
}
const clear = chances(0)
const mild = chances(0.0001)
const foggy = chances(35)
const danger = chances(85)
const full = chances(Metabolism.maxDose)
assert.equal(clear.safe, 10000)
assert.ok(mild.dui > 900 && mild.dui < 1100)
assert.equal(mild.dui + mild.safe, 10000)
for (const x of [foggy, danger, full]) {
  assert.equal(x.dui, mild.dui)
  assert.ok(x.injury && x.door && x.safe)
}
assert.ok(!foggy.crash && danger.crash > 2500 && full.crash > danger.crash)
assert.ok(mild.safe > foggy.safe && foggy.safe > danger.safe && danger.safe > full.safe)
for (const [seed, outcome] of [
  [0, 'crash'],
  [1, 'door'],
  [2, 'dui'],
  [4, 'safe'],
  [5, 'injury'],
] as const) {
  const s = tipsy(85, seed)
  refuse(s, 'travel', s.loc)
  refuse(s, 'travel', -1)
  const next = step(s, 'travel', 3)
  assert.ok(next.t > s.t)
  assert.deepEqual(step(saved(s), 'travel', '3'), next)
  assert.equal(next.loc, 2)
  if (outcome === 'crash' || outcome === 'dui') {
    assert.equal(next.ending, outcome)
    assert.equal(next.mode, 'end')
    assert.equal(next.journey, undefined)
    refuse(next, 'drive', 'on')
    continue
  }
  assert.equal(required(next.journey).impact || 'safe', outcome)
  assert.equal(next.door, outcome === 'door' ? 4 : 0)
  assert.equal(required(next.workload).hand >= 50 && required(next.workload).back >= 30, outcome === 'injury')
  assert.equal(read({ ...next, journey: { ...next.journey, impact: 'fake' } }), null)
  const onward = through(step, saved(next))
  const back = through(step, next, true)
  assert.equal(onward.loc, 3)
  assert.equal(back.loc, 2)
  for (const trip of [onward, back]) {
    assert.equal(trip.mode, 'city')
    assert.equal(trip.history.filter((e) => e.title === '酒后撞车').length, Number(outcome !== 'safe'))
  }
}
assert.equal(step(tipsy(0.0001, 2), 'travel', 3).ending, 'dui')
assert.equal(step(base(2), 'travel', 3).mode, 'city')
const sold = transact(step(base(2, 10, 0), 'garage', 'review', 'sell'), 'sell', undefined, step)
Object.assign(sold, { loc: 2, t: 18 * H })
Object.assign(required(sold.metabolism), { drinkAt: sold.t, ban: sold.t + D, dose: 85 })
const bus = step(sold, 'travel', 3)
assert.ok(required(bus.journey).bus && !required(bus.journey).impact)
refuse(saved(bus), 'drive', 'on')
assert.equal(through(step, saved(bus)).loc, 3)
const poor = W.step(W.create(2030, 'start', false, { savings: 0, months: 0 }), 'leave').s
poor.t = 23 * H
poor.tank = { id: 'thin-0', raw: 0, last: -1, prime: 0 }
Ledger.earn(poor.l, 'delay', '次日应收', 7200, 31 * H)
const held = step(poor, 'sleep', 'lot', 360)
assert.ok(required(held.parking).hold)
Object.assign(required(held.metabolism), { drinkAt: held.t, ban: held.t + D, dose: 100 })
const walk = through(step, step(held, 'travel', 1))
assert.ok(!walk.journey && walk.loc === 1 && required(walk.parking).hold)
for (const [seed, ending] of [
  [20, 'frost'],
  [25, 'health'],
  [15, undefined],
] as const) {
  let s = base(seed, 18, 3)
  s.blue = 7
  required(s.physio).pressure = 75
  for (let i = 0; i < 4; i++) {
    const next = cocktail(s, 'island')
    assert.ok(
      required(next.metabolism).dose > required(s.metabolism).dose &&
        required(next.metabolism).dose <= Metabolism.maxDose
    )
    assert.ok(Hydration.urge(next) >= Hydration.urge(s))
    s = next
  }
  assert.equal(s.ending, ending)
  if (ending) assert.match(s.failure, /路边|中毒/)
  else assert.ok(s.history.some((e) => e.title === '回过神来'))
}
function night(seed: number, urge: number) {
  const s = tipsy(85, seed, 22)
  Object.assign(required(s.physio), { pressure: 82, reserve: 45 })
  required(s.hydration).urge = urge
  return s
}
for (const seed of [31, 2030]) {
  const s = night(seed, 100)
  const plain = step(s, 'sleep', 'park', 480)
  const water = step(s, 'care', 'water')
  assert.equal(required(water.metabolism).waterAt, water.t)
  assert.equal(required(water.metabolism).dose, required(s.metabolism).dose - (water.t - s.t) / H)
  const slept = step(saved(water), 'sleep', 'park', 480)
  assert.deepEqual(slept, step(water, 'sleep', 'park', 480))
  assert.equal(required(plain.metabolism).dose, 85 - (plain.t - s.t) / H)
  assert.equal(
    required(slept.metabolism).dose,
    Math.max(0, 85 - (slept.t - s.t + 14 * 60 * required(slept.dream).minutes) / H)
  )
  assert.equal(required(slept.dream).reason === 'urge', seed === 31)
  if (seed === 31) {
    assert.ok(
      required(slept.dream).minutes < 480 && required(slept.dream).minutes >= 45 && Hydration.urge(slept) >= 75
    )
    assert.ok(Metabolism.intoxicated(slept))
    assert.notEqual(required(step(night(seed, 0), 'sleep', 'park', 480).dream).reason, 'urge')
    assert.equal(Hydration.urge(step(slept, 'care', 'toilet')), 0)
  } else {
    assert.equal(required(slept.metabolism).dose, 0)
    assert.equal(required(slept.metabolism).waterAt, undefined)
    assert.equal(required(slept.metabolism).waterMl, undefined)
  }
}
const before = step(base(), 'care', 'water')
const drank = cocktail(before, 'mojito')
assert.equal(required(drank.metabolism).waterAt, undefined)
const water = step(drank, 'care', 'water')
assert.ok(required(water.metabolism?.waterAt) > required(drank.metabolism).drinkAt)
const again = cocktail(water, 'mojito')
assert.equal(required(again.metabolism).waterAt, undefined)
assert.equal(required(again.metabolism).waterMl, undefined)
function shortCup(s: WorldState, ml: number) {
  const r = W.step(s, 'care', 'water')
  assert.ifError(r.error)
  const cup = step(saved(r.s), 'waterpost', 'place', 'warm')
  const filled = step(cup, 'waterpost', 'pour', String(ml))
  assert.equal(required(filled.metabolism).waterAt, required(s.metabolism).waterAt)
  const drank = step(saved(filled), 'waterpost', 'serve')
  return step(saved(drank), 'waterpost', 'leave')
}
for (const [cups, rate] of [
  [[5], 1],
  [[55], 2],
  [[110], 4],
  [[110, 55], 7],
  [[220], 12],
  [[250], 15],
  [[95, 155], 15],
  [[110, 55, 110], 15],
  [[330], 15],
] as const) {
  const s = night(2030, 0)
  const wet = cups.reduce(shortCup, s)
  const ml = cups.reduce<number>((a, b) => a + b, 0)
  assert.equal(Hydration.intake(wet), ml)
  assert.equal(required(wet.metabolism).waterMl, Math.min(250, ml))
  assert.equal(required(wet.metabolism).dose, (85 * H - (wet.t - s.t)) / H)
  const slept = step(saved(wet), 'sleep', 'park', 90)
  assert.equal(required(slept.dream).minutes, 90)
  assert.equal(
    required(slept.metabolism).dose,
    (85 * H - (slept.t - s.t) - (rate - 1) * 60 * required(slept.dream).minutes) / H
  )
  if (ml === 330) {
    const older = structuredClone(wet)
    delete required(older.metabolism).waterMl
    assert.equal(
      required(step(saved(older), 'sleep', 'park', 90).metabolism).dose,
      required(slept.metabolism).dose
    )
    assert.equal(required(shortCup(saved(older), 5).metabolism).waterMl, 250)
  }
}
for (const waterMl of [0, -20, 12.5, 251, '5', null]) {
  assert.equal(read({ ...water, metabolism: { ...water.metabolism, waterMl } }), null)
}
assert.equal(read({ ...drank, metabolism: { ...drank.metabolism, waterMl: 50 } }), null)
for (const id of ['v03', 's18', 'v05', 'd41']) {
  const s = tipsy(40)
  Provisions.receive(s, required(Provisions.item(id)), 1)
  const r = step(s, 'ration', id, 'eat')
  assert.equal(required(r.metabolism).waterAt !== undefined, ['v03', 's18'].includes(id))
}
const flask = tipsy(40)
flask.items.flask = true
flask.flask = { filled: flask.t, sips: 2 }
assert.ok(required(step(flask, 'care', 'sip').metabolism).waterAt)
flask.flask.apple = true
assert.equal(required(step(flask, 'care', 'sip').metabolism).waterAt, undefined)
const legacy = tipsy(0.00035)
delete required(legacy.hydration).urge
legacy.t += D
legacy.lastRest = legacy.t - H
assert.equal(required(saved(legacy).metabolism).dose, 0)
assert.ok(required(saved({ ...legacy, hydration: { ...legacy.hydration, urge: 0 } }).metabolism).dose > 0)
for (const waterAt of [-1, required(drank.metabolism).drinkAt - 1, drank.t + 1, false, null])
  assert.equal(read({ ...drank, metabolism: { ...drank.metabolism, waterAt } }), null)
console.log('酒后驾驶 10000 局抽样、步行公交、事故与中断、旧档、补水前后及实际睡眠通过', {
  mild,
  foggy,
  danger,
  full,
})

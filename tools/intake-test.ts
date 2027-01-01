import assert from 'node:assert/strict'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { runtime } from './game.ts'
import { jsonCopy, required, restored } from './service.ts'

const { W, Kitbag, Metabolism: M, Hydration: H, Physiology, Provisions } = runtime
const rice: Command = ['ration', 'b02', 'eat']
const bottle: Command = ['ration', 'v03', 'eat']
function step(s: State, ...args: Command) {
  const r = W.step(s, ...args)
  assert.ifError(r.error)
  assert.ok(!r.s.failure && W.validSave(r.s))
  return r.s
}
function refused(s: State, args: Command, why: RegExp) {
  const copy = structuredClone(s)
  const result = W.step(s, ...args)
  assert.match(required(result.error), why)
  assert.deepEqual(result.events, [])
  assert.equal(result.s, s)
  assert.deepEqual(s, copy)
}
const start = step(W.create(2030), 'leave')
Provisions.receive(start, required(Provisions.item('b02')), 4)
Provisions.receive(start, required(Provisions.item('v03')), 1)
function liftCost(s: State) {
  const next = structuredClone(s)
  required(next.physio).reserve = 100
  Physiology.lift(next, 1)
  return 1 - required(next.physio).reserve / 100
}
function servings(id: string, count: number, initial = start) {
  let s = structuredClone(initial)
  Provisions.receive(s, required(Provisions.item(id)), count)
  for (let i = 0; i < count; i++) s = step(s, 'ration', id, 'eat')
  return s
}
const normal = step(start, ...rice)
const chocolate = servings('s54', 2)
const nuts = servings('s03', 2)
const potato = servings('s07', 2)
const vegetable = servings('f18', 2)
const calories = (s: State) => required(M.chart(s).at(-1)).kcal
assert.equal(calories(chocolate), 726)
assert.equal(calories(normal), 731)
assert.equal(calories(vegetable), 64)
for (const snack of [chocolate, nuts, potato]) {
  assert.ok(M.satiety(snack) < M.satiety(normal) - 0.25)
  assert.ok(required(snack.metabolism).stomach < 165)
  assert.equal(M.fullness(snack), '肚子里有底了。')
}
assert.ok(M.satiety(vegetable) > M.satiety(chocolate))
assert.ok(M.satiety(step(vegetable, 'wait', 60)) < M.satiety(step(chocolate, 'wait', 60)))
const bars = servings('s05', 4)
assert.equal(calories(bars), 1236)
assert.ok(M.satiety(bars) < 0.8)
const many = servings('s05', 8)
assert.ok(required(many.metabolism).pending > 1780)
assert.equal(M.extraEffort(many), 0)
step(many, ...rice)
const fasted = structuredClone(start)
fasted.lastMeal = 0
assert.ok(M.appetite(servings('s01', 1, fasted)) > M.appetite(step(fasted, ...rice)) + 0.25)
const cola = servings('v14', 1)
assert.equal(required(cola.metabolism).stomach, 0)
assert.equal(calories(cola), 144)
const water = structuredClone(start)
M.sip(water, 330)
water.t += 240
M.advance(water, 240)
assert.ok(required(cola.hydration?.gastric) > required(water.hydration?.gastric))
assert.ok(M.satiety(cola) > M.satiety(water))
assert.equal(W.validSave({ ...cola, hydration: { ...cola.hydration, rich: 325 } }), false)
const lunch = step(normal, ...bottle)
assert.equal(M.extraEffort(lunch), 0)
assert.ok(M.sleep(lunch) > 0.999)
assert.equal(M.intakeFeeling(lunch), '')
assert.equal(required(normal.hydration).gastric, undefined)
assert.ok(required(normal.hydration).pending > 0)
const second = step(normal, ...rice)
const large = step(second, ...rice)
assert.match(Kitbag.feedback(second, large, rice), /泛酸/)
assert.ok(M.extraEffort(large) > 0.1 && M.extraEffort(large) <= 0.16)
assert.ok(liftCost(large) > liftCost(lunch) && liftCost(large) < 1.17 * liftCost(lunch))
assert.ok(M.slower(large) > 0 && M.sleep(large) < M.sleep(lunch))
refused(large, rice, /撑/)
const settled = step(large, 'wait', 60)
assert.equal(M.extraEffort(settled), 0)
assert.equal(M.intakeFeeling(settled), '')
step(settled, ...rice)
const mixed = step(second, ...bottle)
assert.ok(M.extraEffort(mixed) > M.extraEffort(second))
assert.equal(M.extraEffort(step(mixed, 'wait', 30)), 0)

const once = step(start, ...bottle)
const rapid = step(once, ...bottle)
const spaced = step(step(once, 'wait', 60), ...bottle)
assert.equal(H.intake(rapid), H.intake(spaced))
assert.equal(M.extraEffort(once), 0)
assert.equal(M.extraEffort(spaced), 0)
assert.ok(M.extraEffort(rapid) > 0 && M.extraEffort(rapid) < M.extraEffort(large))
assert.equal(M.slower(rapid), 0)
assert.match(Kitbag.feedback(once, rapid, bottle), /晃着水/)
assert.match(M.advice(rapid), /松快/)
assert.match(required(M.observe(rapid).find((row) => row.name === '胃肠反应')).detail, /打嗝.*松快/)
assert.ok(M.sleep(rapid) < 1 && M.sleep(rapid) > M.sleep(large))
refused(rapid, bottle, /缓一阵/)
const later = step(rapid, 'wait', 30)
assert.equal(M.extraEffort(later), 0)
assert.ok(H.urge(later) > H.urge(rapid))
assert.deepEqual(jsonCopy(step(restored(jsonCopy(rapid)), 'wait', 30)), jsonCopy(later))
const legacy = jsonCopy(rapid)
delete required(legacy.hydration).gastric
assert.equal(H.intake(restored(legacy)), 1000)
assert.equal(H.sloshing(legacy), '')
refused(legacy, bottle, /缓一阵/)
for (const gastric of [-1, 1001, NaN, null, '5', 550])
  assert.equal(W.validSave({ ...once, hydration: { ...once.hydration, gastric } }), false)

const wet = structuredClone(start)
const dry = structuredClone(start)
H.loss(dry, 1800)
for (const s of [wet, dry]) M.sip(s, 1000)
assert.equal(H.urge(wet), H.urge(dry))
const divided = structuredClone(wet)
const cost = { base: 95, cold: 0 }
for (const s of [wet, dry]) H.advance(s, 0.25, cost)
for (let i = 0; i < 15; i++) H.advance(divided, 1 / 60, cost)
assert.ok(Math.abs(H.urge(wet) - H.urge(divided)) < 0.1)
assert.ok(H.urge(wet) > H.urge(dry))
assert.ok(Math.abs(required(wet.hydration?.gastric) - 500) < 1e-8)
for (const s of [wet, dry]) H.advance(s, 12, cost)
assert.ok(Math.abs(H.urge(wet) - H.urge(dry)) < 0.01)

const late = structuredClone(start)
late.t = W.D - 60
H.take(late, 1000)
assert.equal(H.intake(late), 1000)
const beforeMidnight = H.urge(late)
late.t += 120
H.advance(late, 120 / W.H, cost)
assert.equal(H.intake(late), 0)
assert.ok(H.sloshing(late) && H.gate(late, 330))
assert.ok(H.urge(late) > beforeMidnight)

function exertion(s: State, labor: 'drive' | 'outside') {
  const worker = structuredClone(s)
  worker.labor = labor
  worker.t += W.H / 4
  Physiology.integrate(worker, W.H / 4, [1, 1, 1])
  return required(worker.physio).reserve
}
assert.equal(exertion(rapid, 'drive'), exertion(legacy, 'drive'))
assert.ok(exertion(rapid, 'outside') < exertion(legacy, 'outside'))

function hour(s: State) {
  s.t += W.H
  M.advance(s, W.H)
  H.tick(s)
}
function schedule(hours: number, eat: boolean, drink: boolean) {
  const s = structuredClone(start)
  for (let i = 0; i < hours; i++) {
    if (eat && i % 8 === 0) M.ingest(s, '便当')
    if (drink && i % 4 === 0) M.sip(s, 330)
    hour(s)
  }
  return s
}
const fed = schedule(72, true, true)
const hungry = schedule(32, false, true)
const thirsty = schedule(72, true, false)
const both = schedule(48, false, false)
assert.equal(M.extraEffort(fed), 0)
assert.equal(M.extraEffort(schedule(12, false, false)), 0)
assert.match(M.intakeFeeling(hungry), /腿发空/)
assert.match(M.intakeFeeling(thirsty), /干得/)
assert.equal(M.extraEffort(both), 0.16)
for (const s of [hungry, thirsty, both]) {
  assert.ok(liftCost(s) > liftCost(fed))
  assert.ok(M.extraEffort(s) > 0.05 && M.extraEffort(s) <= 0.16)
  assert.ok(M.restore(s) < M.restore(fed))
}
const weak = M.extraEffort(hungry)
M.ingest(hungry, '便当')
assert.equal(M.extraEffort(hungry), weak)
for (let i = 0; i < 3; i++) hour(hungry)
assert.ok(M.extraEffort(hungry) < weak)
const parched = M.extraEffort(thirsty)
M.sip(thirsty, 330)
assert.equal(M.extraEffort(thirsty), parched)
for (let i = 0; i < 16; i++) {
  hour(thirsty)
  if (i % 2 === 1) M.sip(thirsty, 330)
  if (i % 8 === 0) M.ingest(thirsty, '便当')
}
assert.equal(M.extraEffort(thirsty), 0)
console.log('同餐、猛喝与分次喝、负重、缺餐与缺水、消化与补回、拒绝和旧档通过')
function season(from: State, days: number, meals: string[], walk: number) {
  const s: State & { walking?: string } = structuredClone(from)
  for (let i = 0; i < days * 24; i++) {
    const time = i % 24
    s.asleep = time >= 16
    s.walking = time >= 4 && time < 4 + walk ? 'park' : undefined
    if (time % 6 === 0 && !s.asleep)
      for (const id of meals) {
        const entry = required(Provisions.item(id))
        M.ingest(s, entry.name, { entry: { ...entry, nutrients: required(entry.nutrients) } })
      }
    if (!s.asleep && time % 4 === 1) M.sip(s, 330)
    hour(s)
    M.hunger(s)
    assert.ok(s.empty < 48)
  }
  s.asleep = false
  assert.ok(M.valid(s))
  return s
}
const regular = season(start, 40, ['b02'], 1)
const heavy = season(start, 40, ['b02', 's05'], 1)
const lean = season(start, 40, ['s01'], 1)
const mass = (s: State) => required(s.metabolism).delta
assert.ok(mass(heavy) > 4 && mass(lean) < -4 && Math.abs(mass(regular)) < 1)
assert.ok(liftCost(heavy) > liftCost(regular) && liftCost(lean) > liftCost(regular))
assert.ok(M.thermal(lean) > M.thermal(regular))
assert.ok(required(lean.conditioning).loss > 0.3)
const resumed = season(lean, 30, ['b02', 's03'], 1)
assert.ok(mass(resumed) > mass(lean) && M.restore(resumed) > M.restore(lean))
assert.ok(required(resumed.conditioning).loss < required(lean.conditioning).loss)
const continued = season(heavy, 20, ['b02', 's05'], 0)
const changed = season(heavy, 20, ['b02', 'f18'], 3)
assert.ok(mass(continued) > mass(heavy) && mass(changed) < mass(heavy))
assert.ok(M.movementCost(changed) < M.movementCost(continued))
const adapting = structuredClone(changed)
required(adapting.metabolism).usualDelta = mass(changed) + 2
assert.ok(M.appetite(adapting) > M.appetite(changed))
const old = jsonCopy(chocolate)
for (const k of ['leanDelta', 'usualDelta', 'balance', 'demand', 'hungerHours', 'arriving'])
  Reflect.deleteProperty(required(old.metabolism), k)
step(restored(old), 'wait', 30)
for (const edit of [{ leanDelta: NaN }, { demand: -1 }, { balance: null }, { hungerHours: 7 }, { arriving: -1 }])
  assert.ok(!M.valid(Object.assign({ ...old }, { metabolism: { ...old.metabolism, ...edit } })))
console.log('零食与正餐、同体积饮料、体重双向变化和恢复通过')

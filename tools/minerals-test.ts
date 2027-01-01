import assert from 'node:assert/strict'
import { runtime } from './game.ts'
import type { WorldState as State } from '../src/core'
import { jsonCopy, required, restored } from './service.ts'

const { W, Provisions: P, Metabolism: M, Kitchen, Conditioning } = runtime
const start = W.step(W.create(2030), 'leave').s
const food = (id: string) => {
  const entry = required(P.item(id))
  return { ...entry, nutrients: required(entry.nutrients) }
}
const stats = (s: State) => required(s.metabolism?.minerals)
const row = (s: State) => required(M.chart(s).at(-1))
function advance(s: State, hours: number, events: string[] = []) {
  s.t += W.H * hours
  M.advance(s, W.H * hours, undefined, { note: (_, title) => events.push(title) })
}
function meal(s: State, id: string) {
  const entry = food(id)
  M.ingest(s, entry.name, { entry })
}
for (const entry of [...P.all, ...runtime.Habits.cocktails]) {
  const n = entry.nutrients
  if (!n) continue
  assert.ok(n.salt >= 0 && n.potassium >= 0 && n.iron >= n.heme && n.heme >= 0, entry.name)
}
const ingredients = ['f01', 'f21', 'f35']
const dish = Kitchen.blend(ingredients, 'pan')
const dinner = structuredClone(start)
M.ingest(dinner, dish.name, { entry: dish })
for (const k of ['iron', 'potassium', 'salt'] as const) {
  const sum = ingredients.reduce((a, id) => a + food(id).nutrients[k], 0)
  assert.ok(Math.abs(row(dinner)[k] - sum) < 1e-8)
}
const plain = structuredClone(start)
const mixed = structuredClone(start)
const late = structuredClone(start)
for (const s of [plain, mixed, late]) meal(s, 'f13')
meal(mixed, 'f20')
assert.equal(stats(mixed).reserve, stats(plain).reserve)
for (const s of [plain, mixed, late]) advance(s, 6)
meal(late, 'f20')
for (const s of [plain, mixed, late]) advance(s, 6)
assert.equal(row(mixed).iron, row(late).iron)
assert.ok(stats(mixed).reserve > stats(late).reserve && stats(late).reserve > stats(plain).reserve)
assert.equal(stats(plain).fatigue, 0)
const before = structuredClone(start)
P.receive(before, food('v03'), 1)
const part = W.step(before, 'ration', 'v03', 'eat').s
assert.equal(row(part).potassium, 2)
assert.equal(row(part).iron, 0)
assert.equal(row(part).salt, 2)
assert.deepEqual(jsonCopy(restored(jsonCopy(part))), jsonCopy(part))
const legacy = jsonCopy(part)
delete required(legacy.metabolism).minerals
for (const day of required(legacy.metabolism).days) {
  Reflect.deleteProperty(day, 'iron')
  Reflect.deleteProperty(day, 'potassium')
}
const old = restored(legacy)
assert.equal(row(old).iron, undefined)
assert.equal(row(old).potassium, undefined)
advance(old, 15)
meal(old, 'f27')
assert.equal(row(old).potassium, 425)
assert.equal(row(old).iron, 0.3)
for (const bad of [
  { reserve: 181 },
  { iron: -1 },
  { potassium: NaN },
  { since: part.t + 1 },
  { tiredNotice: 1 },
]) {
  const copy = structuredClone(part)
  Object.assign(stats(copy), bad)
  assert.ok(!W.validSave(copy))
}
function routine(s: State, days: number, menu: string[], events: string[], potassium?: number) {
  for (let i = 0; i < days * 24; i++) {
    if (i % 8 === 0) {
      for (const id of menu) {
        const item = food(id)
        const entry = potassium === undefined ? item : { ...item, nutrients: { ...item.nutrients, potassium } }
        M.ingest(s, item.name, { entry })
      }
    }
    if (i % 4 === 2) M.sip(s, 330)
    advance(s, 1, events)
  }
  assert.ok(M.valid(s) && Conditioning.valid(s))
  return s
}
const warnings: string[] = []
const salty = routine(structuredClone(start), 16, ['n01', 'f01'], warnings)
assert.equal(warnings.filter((x) => x === '杯底').length, 1)
assert.equal(warnings.filter((x) => x === '菜摊前').length, 1)
const potassium = routine(structuredClone(start), 16, ['n01', 'f01'], [], 600)
const ordinary = routine(structuredClone(start), 16, ['b02', 'f18'], [])
const pressure = (s: State) => required(s.conditioning).pressure
assert.ok(pressure(salty) > pressure(potassium) + 1)
assert.ok(pressure(potassium) > pressure(ordinary))
assert.equal(row(salty).salt, row(potassium).salt)
assert.equal(row(salty).kcal, row(potassium).kcal)
const signs: string[] = []
const low = routine(structuredClone(start), 81, ['f01', 'f30', 'f30'], signs)
assert.ok(signs.includes('翻过两周餐单') && signs.includes('楼梯转角'))
assert.ok(stats(low).fatigue > 0.32)
assert.equal(signs.filter((x) => x === '楼梯转角').length, 1)
const initial = stats(low).fatigue
const rebound = routine(structuredClone(low), 1, ['b46', 'f20', 'f01'], signs)
assert.ok(stats(rebound).fatigue > 0.2)
routine(rebound, 17, ['b46', 'f20', 'f01'], signs)
assert.ok(stats(rebound).fatigue < initial && stats(rebound).reserve > stats(low).reserve)
assert.ok(signs.includes('旧楼梯'))
console.log('钠钾和铁的配方、分装、吸收、长期压力、乏力、事件、恢复和旧档通过')

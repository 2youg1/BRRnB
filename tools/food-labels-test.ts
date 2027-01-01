import { runtime } from './game.ts'
import assert from 'node:assert/strict'
const { FoodLabels, Provisions } = runtime
import { required } from './service.ts'
const item = (id: string) => required(Provisions.item(id))
const facts = (id: string) => required(item(id).nutrients)
const portion = (entry: ReturnType<typeof item>, nutrients = entry.nutrients) =>
  FoodLabels.label(entry.id, entry.name, entry.group, entry.kind, entry.grams, nutrients)
const labels = Provisions.all.filter((e) => e.nutrients)
const counts = { meal: 0, food: 0, snack: 0, noodle: 0, daily: 0, drink: 0 }
assert.equal(Provisions.all.length, 677)
assert.equal(labels.length, 580)
for (const entry of Provisions.all) {
  const { id, kind, grams, alcohol, nutrients: n } = entry
  if (kind === 'daily' && !['d41', 'd42', 'd43', 'd44'].includes(id)) {
    assert.equal(n, null, id)
    assert.equal(portion(entry), null, id)
    continue
  }
  counts[kind]++
  assert.ok(Object.isFrozen(n), id)
  assert.ok(n)
  const { water, freeSugar, saturatedFat, carbs, fat, protein, fiber, potassium, iron, heme } = n
  assert.deepEqual(portion(entry), { freeSugar, saturatedFat, water, potassium, iron, heme }, id)
  assert.ok(
    [water, freeSugar, saturatedFat, potassium, iron, heme].every(
      (value) => Number.isFinite(value) && value >= 0
    ),
    id
  )
  assert.ok(freeSugar <= carbs && saturatedFat <= fat && heme <= iron, id)
  assert.ok(water + carbs + protein + fat + fiber + alcohol <= grams, id)
  assert.equal(n.kcal, Math.round(carbs * 4 + protein * 4 + fat * 9 + fiber * 2 + alcohol * 7), id)
  if (['水果', '叶菜瓜果', '生鲜', '干粮', '干面'].includes(entry.group)) assert.equal(freeSugar, 0, id)
  if (kind === 'noodle') assert.ok(water < grams, id)
}
assert.deepEqual(counts, { meal: 64, food: 200, snack: 152, noodle: 64, daily: 4, drink: 96 })
for (const id of ['f32', 'd41', 'd42', 'd43', 'd44', 's39', 'v45', 'v46', 'v47', 'v48'])
  assert.equal(facts(id).water, 0, id)
for (const id of [
  'f03',
  'f25',
  'f29',
  'f30',
  's03',
  's18',
  's19',
  's46',
  's47',
  's48',
  'v06',
  'v15',
  'v27',
  'v79',
  'v80',
  'v81',
])
  assert.equal(facts(id).freeSugar, 0, id)
for (const id of [
  's17',
  's20',
  's45',
  's50',
  's93',
  's135',
  'v10',
  'v16',
  'v19',
  'v21',
  'v23',
  'v38',
  'v75',
  'v82',
])
  assert.ok(facts(id).freeSugar > 0, id)
for (const id of ['s23', 'v11', 'v28', 'v30', 'v33', 'v73', 'v75', 'v83'])
  assert.ok(facts(id).freeSugar > 0 && facts(id).freeSugar < facts(id).carbs, id)
for (const id of ['s18', 'v01', 'v02', 'v03', 'v49', 'v50', 'v51'])
  assert.equal(facts(id).water, item(id).grams, id)
assert.equal(facts('v03').water, 1500)
assert.equal(facts('f30').water, 219)
assert.equal(facts('f43').water, 0)
assert.ok(facts('f18').water > 190)
assert.ok(facts('f183').saturatedFat > facts('f43').saturatedFat * 5)
assert.ok(facts('s41').fat > facts('s77').fat && facts('s41').saturatedFat < facts('s77').saturatedFat)
assert.ok(facts('n60').salt > 2000 && facts('n32').salt > 0)
assert.ok(facts('v16').freeSugar >= 50 && facts('v15').kcal === 0)
assert.ok(facts('s84').freeSugar > facts('s07').freeSugar)
assert.ok(facts('s37').saturatedFat > facts('s01').saturatedFat)
for (const [standard, alternative, key] of [
  ['s01', 's37', 'freeSugar'],
  ['v09', 'v63', 'freeSugar'],
  ['s07', 's84', 'fat'],
  ['s85', 's87', 'salt'],
  ['n10', 'n30', 'salt'],
] as const) {
  const price = item(alternative).price - item(standard).price
  assert.equal(price, 1, alternative)
  assert.ok(item(alternative).taste < item(standard).taste, alternative)
  assert.ok(
    facts(alternative)[key] * item(standard).grams < facts(standard)[key] * item(alternative).grams * 0.7,
    alternative
  )
}
assert.throws(() => portion({ ...item('s01'), id: 'not-in-catalogue' }))
assert.throws(() => portion({ ...item('s01'), grams: 1 }))
assert.throws(() => portion(item('s01'), { ...facts('s01'), carbs: 0 }))
assert.throws(() => portion(item('s01'), { ...facts('s01'), fat: 0 }))
console.log('Food labels', labels.length, 'edible portions and five shelf comparisons passed')

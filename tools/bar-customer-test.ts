import type { Beverage } from '../src/mixology'
import { required, rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { WorldState, WorldCommand } from '../src/core'

const { W, Slot } = runtime
const { Habits, Hydration, Metabolism, Mixology } = runtime
const { H, D } = W
const save = (s: unknown) => Slot.decode(JSON.stringify(s))
function base(t = 18 * H, loc = 2, seed = 2030) {
  const s = W.step(W.create(seed), 'leave').s
  return Object.assign(s, { t, loc, lastMeal: t, lastRest: t - 8 * H, blue: 7 })
}
function step(s: WorldState, ...cmd: WorldCommand) {
  const before = structuredClone(s)
  const r = W.step(s, ...cmd)
  assert.equal(r.error, undefined, JSON.stringify(cmd) + ' ' + r.error)
  assert.deepEqual(s, before)
  const restored = save(r.s)
  assert.ok(restored, JSON.stringify(cmd))
  assert.deepEqual(W.step(required(save(s)), ...cmd).s, r.s, JSON.stringify(cmd))
  assert.equal(restored.warming, undefined)
  assert.equal(restored.workMinutes, 0)
  return restored
}
function reject(s: WorldState, ...cmd: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...cmd)
  assert.ok(r.error, JSON.stringify(cmd))
  assert.equal(r.s, s)
  assert.deepEqual(r.events, [])
  assert.deepEqual(s, before)
}
const begin = (s: WorldState, v: Beverage) => (v.alcohol ? step(s, 'habit', 'bar', v.id) : step(s, 'bar', 'soft'))
const order = (s: WorldState, ...cmd: [string, string?]) => step(s, 'bar', ...cmd)
const origin = base()
for (const args of [
  ['bar', 'watch', 'house'],
  ['bar', 'sip'],
  ['bar', 'return'],
  ['bar', 'savor'],
  ['bar', 'soft', 'mojito'],
  ['habit', 'bar', 'shuttle'],
  ['habit', 'bar', '__proto__'],
])
  reject(origin, ...args)
const working = { ...origin }
Reflect.set(working, 'job', { type: 'local' })
for (const s of [base(D + 6001), base(18 * H - 1), base(18 * H, 0), working]) {
  reject(s, 'habit', 'bar', 'tonic')
  reject(s, 'bar', 'soft')
}
for (const v of [...Habits.cocktails, Mixology.soft]) {
  const paid = begin(origin, v)
  assert.ok(paid.barShift?.customer)
  assert.equal(paid.barShift.phase, 'paid')
  assert.equal(paid.t, origin.t + 60)
  assert.equal(paid.l.cash, origin.l.cash - v.fee * 100)
  assert.equal(paid.l.entries.length, origin.l.entries.length + 1)
  const full = order(paid, 'watch', 'twist')
  assert.equal(full.t, origin.t + 240)
  assert.ok(full.barShift?.customer)
  assert.equal(full.barShift.phase, 'served')
  assert.notEqual(full.barShift.rim, Mixology.cupRecipe(v).rim)
  for (const s of [paid, full]) {
    assert.equal(required(s.metabolism).drinkAt, 0)
    assert.equal(required(s.metabolism).dose, 0)
    assert.equal(s.habits, undefined)
    assert.deepEqual(s.eaten, origin.eaten)
    const returned = order(s, 'return')
    assert.equal(returned.t, s.t + 60)
    assert.deepEqual(returned.l, paid.l)
    assert.equal(returned.barShift, undefined)
    assert.equal(Metabolism.locked(returned), false)
    assert.equal(Hydration.intake(returned), 0)
  }
  const tasted = order(full, 'sip')
  assert.equal(tasted.t, origin.t + 300)
  assert.ok(tasted.barShift?.customer)
  assert.equal(tasted.barShift.phase, 'tasted')
  assert.equal(required(tasted.metabolism).dose, Math.max(0, v.alcohol / 4 - 1 / 60))
  assert.equal(Hydration.intake(tasted), v.grams / 4)
  assert.equal(required(required(tasted.metabolism).days.at(-1)).water, v.nutrients.water / 4)
  const stopped = order(tasted, 'return')
  assert.equal(stopped.barShift, undefined)
  assert.deepEqual(stopped.l, paid.l)
  assert.deepEqual(stopped.eaten, tasted.eaten)
  assert.equal(required(stopped.metabolism).drinkAt, required(tasted.metabolism).drinkAt)
  assert.equal(Metabolism.locked(stopped), !!v.alcohol)
  const finished = order(tasted, 'savor')
  assert.equal(finished.barShift, undefined)
  assert.equal(Hydration.intake(finished), v.grams)
  assert.equal(required(required(finished.metabolism).days.at(-1)).water, v.nutrients.water)
  assert.deepEqual(finished.l, paid.l)
  assert.equal(Metabolism.locked(finished), !!v.alcohol)
  assert.ok(finished.blue >= tasted.blue)
  assert.equal(Mixology.receipts(finished).length, 0)
  if (v.alcohol) {
    assert.equal(required(tasted.metabolism).drinkAt, full.t)
    assert.equal(required(tasted.habits).firstDrink, full.t)
    assert.equal(required(tasted.metabolism).ban, full.t + D)
    assert.equal(required(finished.metabolism).drinkAt, tasted.t)
    assert.equal(required(finished.metabolism).ban, tasted.t + D)
    assert.ok(Hydration.urge(tasted) > Hydration.urge(full))
    reject(stopped, 'habit', 'bar', v.id)
  } else {
    assert.equal(finished.habits, undefined)
    assert.equal(required(finished.metabolism).ban, 0)
    assert.equal(required(finished.metabolism).drinkAt, 0)
    assert.equal(Mixology.issue(finished), '')
    assert.equal(required(step(finished, 'travel', 3).journey).impact, undefined)
  }
}
const paid = begin(origin, Habits.cocktails[0])
const full = order(paid, 'watch', 'house')
const tasted = order(full, 'sip')
for (const s of [paid, full, tasted]) {
  for (const args of [
    ['bar', 'take'],
    ['bar', 'quit'],
    ['bar', 'soft'],
    ['bar', 'return', 'extra'],
    ['bar', 'watch', '__proto__'],
    ['bar', 'watch', null],
    ['bar', 'sip', 'extra'],
    ['bar', 'finish', 'lime'],
    ['habit', 'bar', 'mojito'],
    ['ration', 'v41', 'eat'],
    ['wait', 5],
    ['travel', 3],
    ['mark', 'bar-2'],
  ])
    reject(s, ...args)
  if (s !== paid) reject(s, 'bar', 'watch', 'house')
  if (s !== full) reject(s, 'bar', 'sip')
  if (s !== tasted) reject(s, 'bar', 'savor')
  for (const patch of [
    { id: 'tonic' },
    { at: 0 },
    { zone: 3 },
    { rim: 'missing' },
    { customer: false },
    { phase: ['paid'] },
    { phase: 'waiting' },
    { steps: [] },
  ]) {
    assert.equal(save({ ...s, barShift: { ...s.barShift, ...patch } }), null)
  }
  const forged = structuredClone(s)
  Reflect.set(required(forged.l.entries.at(-1)), 'label', '楼顶酒吧 · 莫吉托')
  assert.equal(save(forged), null)
}
assert.equal(save({ ...tasted, eaten: [] }), null)
assert.equal(save({ ...tasted, metabolism: { ...tasted.metabolism, drinkAt: origin.t } }), null)
assert.equal(save({ ...tasted, t: full.t, barShift: full.barShift }), null)
const stopped = order(tasted, 'return')
const boundary = required(stopped.metabolism).drinkAt + 15 * 60
reject({ ...stopped, t: boundary - 1 }, 'habit', 'bar', 'tonic')
assert.ok(begin({ ...stopped, t: boundary }, Habits.cocktails[1]).barShift)
const night = base(D - 120)
const late = order(begin(night, Mixology.soft), 'watch', 'house')
assert.equal(late.t, D + 120)
assert.equal(required(late.barShift).zone, 2)
const last = begin(base(D + 6000), Mixology.soft)
const close = order(order(order(last, 'watch', 'house'), 'sip'), 'savor')
assert.equal(close.t, D + 2 * H)
assert.equal(close.barShift, undefined)
reject(close, 'bar', 'soft')
const dizzy = base(18 * H, 3, 25)
Object.assign(required(dizzy.metabolism), { drinkAt: dizzy.t - H, ban: dizzy.t - H + D, dose: 85 })
const cut = order(order(begin(dizzy, required(Habits.cocktails.at(-1))), 'watch', 'house'), 'sip')
assert.ok(cut.mode === 'end' || cut.history.some((e) => e.title === '回过神来'))
assert.equal(cut.barShift, undefined)
assert.equal(cut.eaten.length, dizzy.eaten.length + 1)
assert.equal(cut.l.cash, dizzy.l.cash - 8200)
console.log('酒吧点单、杯沿、试饮、停杯、剩余份量、清醒离店、失控中断、打烊及断点读档通过')

import { required } from './service.ts'
import { rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as useTransitService from './transit-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { W, Slot } = runtime
const { Habits, Metabolism, Physiology, Provisions, Energy } = runtime
const { H, D } = W
function base(loc = 2, hour = 18, savings = 3000, seed = 2030) {
  const s = W.step(W.create(seed, 'start', false, { savings, months: 0 }), 'leave').s
  Object.assign(s, { loc, t: hour * H, blue: 7 })
  required(s.physio).pressure = 75
  return s
}
function step(s: State, ...args: Command) {
  const before = JSON.stringify(s)
  const r = args[0] === 'walk' ? useTransitService.play(s, ...args) : W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ': ' + r.error)
  assert.equal(JSON.stringify(s), before)
  const restored = Slot.read(JSON.stringify(r.s))
  assert.ok(restored.state, JSON.stringify(args) + ': ' + restored.reason)
  return restored.state
}
function reject(s: State, ...args: unknown[]) {
  const before = JSON.stringify(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.equal(r.s, s)
  assert.equal(JSON.stringify(s), before)
}
const origin = base()
assert.equal(required(Slot.decode(JSON.stringify(origin))).habits, undefined)
const stroll = step(origin, 'walk')
assert.equal(stroll.l.cash, origin.l.cash)
assert.equal(stroll.habits, undefined)
assert.ok(stroll.blue < origin.blue)
reject(stroll, 'walk')
reject(base(2, 18, 0), 'habit', 'buy')
reject(origin, 'habit', 'smoke')
const bought = step(origin, 'habit', 'buy')
assert.equal(bought.l.cash, origin.l.cash - Habits.price * 100)
assert.equal(required(bought.habits).stock, Habits.pack)
reject(bought, 'habit', 'buy')
const smoked = step(bought, 'habit', 'smoke')
assert.equal(required(smoked.habits).stock, Habits.pack - 1)
assert.ok(Physiology.fatigue(smoked).sleepy < Physiology.fatigue(bought).sleepy)
assert.ok(
  required(smoked.habits).nicotine > required(step({ ...bought, blue: 0 }, 'habit', 'smoke').habits).nicotine
)
reject(smoked, 'habit', 'smoke')
for (const patch of [
  { stock: 11 },
  { stock: -1 },
  { firstSmoke: -1 },
  { nicotine: 101 },
  { lastSmoke: smoked.t + 1 },
  { gut: 1.1 },
  { fat: -1 },
])
  assert.equal(Slot.decode(JSON.stringify({ ...smoked, habits: { ...smoked.habits, ...patch } })), null)
const quiet = { note() {} }
const regular = structuredClone(smoked)
regular.t = required(regular.habits).firstSmoke
for (let day = 1; day <= 40; day++) {
  for (let hour = 1; hour <= 24; hour++) {
    regular.t += H
    Habits.tick(regular, quiet)
  }
  if (day <= 30) assert.equal(Habits.craving(regular), 0)
  if (day === 35) assert.ok(Habits.craving(regular) > 0 && Habits.craving(regular) < 0.7)
  if (day < 40) {
    required(regular.habits).stock = 1
    Reflect.apply(Habits.act, null, [regular, 'smoke', null, { ...quiet, assert: assert.ok, advance() {} }])
  }
}
regular.blue = 6
assert.ok(Habits.alertness(regular) < 0)
assert.ok(Habits.craving(regular) > Habits.craving({ ...regular, blue: 0 }))
assert.match(Habits.symptom(regular), /烟盒/)
for (let i = 0; i < 24 * 26; i++) {
  regular.t += H
  Habits.tick(regular, quiet)
}
assert.equal(Habits.craving(regular), 0)
assert.equal(required(regular.habits).firstSmoke, -1)
const hard = base()
hard.t += 31 * D
hard.effort = 210
Habits.tick(hard, quiet)
assert.equal(hard.blue, 8)
assert.equal(hard.habits, undefined)
const calm = { ...hard, blue: 3, brightAt: hard.t - H }
Habits.tick(calm, quiet)
assert.equal(calm.blue, 3)
function order(s: State, id: string) {
  const paid = step(s, 'habit', 'bar', id)
  const served = step(paid, 'bar', 'watch', 'house')
  const tasted = step(served, 'bar', 'sip')
  return tasted.barShift ? step(tasted, 'bar', 'savor') : tasted
}
reject(base(0), 'habit', 'bar', 'mojito')
reject(base(2, 17), 'habit', 'bar', 'mojito')
reject(base(2, 18, 0), 'habit', 'bar', 'mojito')
reject(origin, 'habit', 'bar', 'missing')
assert.equal(Habits.barIssue({ ...origin, t: D + 100 * 60 }), '')
assert.ok(Habits.barIssue({ ...origin, t: D + 101 * 60 }))
assert.equal(new Set(Habits.cocktails.map((v) => v.id)).size, 15)
for (const v of Habits.cocktails) {
  const s = order(origin, v.id)
  if (s.history.some((e) => e.title === '回过神来')) assert.ok(s.t > origin.t + 20 * 60)
  else assert.equal(s.t, origin.t + 20 * 60)
  assert.equal(s.l.cash, origin.l.cash - v.fee * 100)
  assert.ok(s.blue < origin.blue && required(s.habits).fat > 0 && required(s.habits).gut > 0)
  assert.ok(Metabolism.locked(s))
  assert.ok(Energy.relocation(s).blocked)
  assert.ok(required(required(s.hydration).urge) > required(required(origin.hydration).urge))
  const driving = step(s, 'travel', '0')
  assert.ok(driving.journey || driving.ending === 'dui')
  reject(s, 'clockin', '1')
}
const mojito = order(origin, 'mojito')
assert.ok(Habits.warmth(order(origin, 'martini')) > Habits.warmth(mojito))
assert.ok(mojito.blue < order(origin, 'mary').blue)
for (const item of Provisions.all.filter((v) => v.alcohol)) {
  assert.doesNotMatch(item.detail, /饮后|出车|驾车|接班|宿醉|中毒/)
  assert.equal(
    Provisions.tip({ ...origin, pages: { n09: origin.t } }, item),
    '瓶签上印着 ' + Habits.degree(item) + '°。'
  )
}
const shop = base()
Provisions.receive(shop, required(Provisions.item('v41')), 2)
const beer = step(shop, 'ration', 'v41', 'eat')
assert.ok(beer.blue > mojito.blue && beer.blue < origin.blue)
reject(beer, 'ration', 'v41', 'eat')
reject(beer, 'habit', 'bar', 'old')
const first = order(base(3, 18, 3000, 25), 'island')
const aching = { ...first, t: first.t + 5 * H }
assert.match(Habits.symptom(aching), /脑袋/)
assert.ok(Habits.alertness(aching) < 0)
assert.equal(Habits.warmth(aching), 0)
const second = order(first, 'island')
assert.ok(second.t - first.t > 20 * 60)
assert.ok(second.history.some((e) => e.title === '回过神来'))
assert.ok(
  required(second.habits).fat > required(first.habits).fat &&
    required(second.habits).gut > required(first.habits).gut
)
const third = order(second, 'island')
assert.ok(required(third.metabolism).dose > required(second.metabolism).dose)
assert.equal(third.mode, 'city')
const end = order(third, 'island')
assert.equal(end.ending, 'health')
assert.match(end.failure, /酒精中毒/)
assert.equal(end.mode, 'end')
const daily = base()
const drink = required(Habits.cocktails.find((v) => v.id === 'colada'))
for (let i = 0; i < 45; i++) {
  daily.blue = 7
  const fresh = structuredClone(daily)
  delete fresh.habits
  Metabolism.ingest(fresh, drink.name, { entry: drink })
  Metabolism.ingest(daily, drink.name, { entry: drink })
  if (i <= 30) assert.equal(daily.blue, fresh.blue)
  if (i === 44) assert.ok(daily.blue > fresh.blue)
  const events: string[] = []
  for (let h = 0; h < 24; h++) {
    daily.t += H
    Metabolism.advance(daily, H)
    Habits.tick(daily, { note: (_, label) => events.push(label) })
  }
  if (i < 30) assert.ok(!events.includes('收工的点'))
  if (i === 44) assert.ok(events.includes('收工的点'))
}
assert.ok(required(daily.habits).fat > 1.5 && required(daily.habits).gut > 0.5)
assert.ok(daily.blue > 2)
assert.ok(Habits.valid(daily))
console.log('烟酒开支、无烟散步、四十日依赖与戒断、十五款酒单、宿醉和急性过量通过')

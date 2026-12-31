import { required } from './service.ts'
import { jsonCopy as copy, rawStep, restored } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Frost, Haven, Supply, Winter } = runtime

const { W } = runtime
function input(s: State, ...args: Command) {
  const before = copy(s)
  const r = W.step(s, ...args)
  const context = W.when(s.t) + ' ' + JSON.stringify(args) + ' ' + r.error
  assert.equal(r.error, undefined, context)
  assert.ok(W.validSave(copy(r.s)), context)
  assert.deepEqual(copy(s), before)
  assert.deepEqual(copy(W.step(restored(before), ...args).s), copy(r.s), context)
  assert.deepEqual(copy(restored(copy(r.s))), copy(r.s), context)
  return r.s
}
const play = (s: State, a: string, b?: string | number) => input(s, 'haven', a, b)
function refuse(s: State, ...args: unknown[]) {
  const before = copy(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, String(args))
  assert.equal(s, r.s)
  assert.deepEqual(before, copy(s))
  assert.deepEqual(r.events, [])
  assert.doesNotMatch(r.error, /undefined|not a function|cannot read/i)
}
const start = input(W.create(2030, 'easy'), 'leave')
for (const [day, loc, flag, warning] of [
  [28, 4, 'east', '东站洗衣房停水'],
  [66, 9, 'off', '热水袋暂停灌装'],
] as const) {
  const t = (day - 1) * W.D + 12 * W.H
  const s = { ...copy(start), loc, t }
  s.subs.info = { tier: 1, until: t }
  const free = Haven.report(s, loc, 1)
  assert.equal(free.alert, '')
  assert.equal(free.east, false)
  assert.equal(free.off, false)
  assert.equal(free.delay, 0)
  assert.equal(free.dry, null)
  assert.doesNotMatch(free.water, /停水|停供|排队|失压/)
  s.subs.info.until = t + W.D
  const subscriber = Haven.report(s, loc, 1)
  assert.ok(subscriber[flag] && subscriber.alert.includes(warning))
  s.t += W.D
  const today = Haven.report(s, loc, 0)
  assert.ok(today[flag] && today.alert.includes(warning))
}
const desk = (s: State, kind: string) => {
  s = play(s, 'queue', kind)
  const v = Haven.ticket(s)
  refuse(s, 'haven', 'lane', 1 - v.lane)
  refuse(s, 'haven', 'pay', Haven.invoice(s).fee)
  s = play(s, 'lane', v.lane)
  refuse(s, 'haven', 'stamp', 1 + (v.room % 3))
  return play(s, 'stamp', v.room)
}
const pay = (s: State) => play(s, 'pay', Haven.invoice(s).fee)
const leave = (s: State) => play(s, 'leave')
const open = (s: State) => play(s, 'enter')
const city = { ...copy(start), loc: 8 }
refuse(city, 'winter', 'register')
const q = Winter.status(city)
let s = open(city)
refuse(s, 'travel', 2)
refuse(s, 'wait', 30)
refuse(s, 'haven', 'pay', q.price)
s = play(s, 'page', 'map')
s = play(s, 'day', 1)
s = play(s, 'pin', 2)
assert.equal(required(s.coldRoute).day, 2)
assert.equal(required(s.coldRoute).zone, 2)
refuse(s, 'haven', 'day', 5)
s = desk(play(s, 'page', 'hall'), 'register')
refuse(s, 'haven', 'pay', q.price + 1)
const booked = pay(s)
assert.equal(booked.l.cash, city.l.cash - q.price * 100)
assert.equal(required(booked.berth).ready, city.t + 8 * W.D)
assert.equal(booked.t, city.t + 45 * 60)
refuse(booked, 'haven', 'pay', q.price)
assert.equal(leave(play(desk(booked, 'release'), 'cut')).berth, undefined)
const ready = leave(booked)
ready.t = 10 * W.D + 21 * W.H
ready.lastRest = ready.t - 16 * W.H
ready.lastMeal = ready.t
Supply.tick(ready)
refuse(ready, 'winter', 'rent', 'berth')
refuse(ready, 'sleep', 'berth')
const stay = pay(desk(open(ready), 'berth'))
assert.equal(stay.l.cash, ready.l.cash - Winter.quote(ready, 'berth').fee * 100)
refuse(stay, 'haven', 'lights')
refuse(stay, 'haven', 'queue', 'release')
const v = required(Haven.cot(stay))
s = play(stay, 'spread')
if (v.need) {
  s = play(s, 'blind', (v.gap % 5) + 1)
  refuse(s, 'haven', 'lights')
  s = play(s, 'blind', v.gap)
}
const wake = play(play(s, 'alarm', 90), 'lights')
assert.equal(required(wake.dream).kind, 'berth')
assert.equal(wake.l.cash, stay.l.cash)
const home = play(open(leave(wake)), 'queue', 'berth')
assert.ok(required(Haven.cot(home)).rolled)
assert.equal(home.l.entries.filter((row) => row.stay).length, 1)
refuse(leave(wake), 'room', 60)
const hurt = copy(city)
Object.assign(hurt, {
  frost: { at: hurt.t, load: 72, numb: 80, bite: 50, damp: 2, pernio: 0, flare: 0, seen: false },
})
const aid = play(open(hurt), 'rescue', 'shelter')
assert.ok(required(aid.frost).seen)
assert.equal(aid.l.cash, hurt.l.cash)
assert.equal(aid.t, hurt.t + Frost.shelterTime * 60)
refuse(aid, 'haven', 'rescue', 'shelter')
for (const bad of [
  (s: State) => Object.assign(required(s.havenShift), { offset: 7 }),
  (s: State) => Object.assign(required(s.havenShift), { zone: 0 }),
  (s: State) => Object.assign(required(s.havenShift), { stamp: true }),
  (s: State) => Object.assign(required(s.havenShift), { alarm: 80 }),
  (s: State) => Object.assign(required(s.havenCot), { id: 'foreign' }),
  (s: State) => Object.assign(required(s.havenCot), { blind: 8 }),
  (s: State) => Object.assign(required(s.coldRoute), { day: 100 }),
]) {
  const invalid = copy(home)
  bad(invalid)
  assert.equal(W.validSave(invalid), false)
}
console.log('Haven · forecast, registration, return, sleep, frost relief, rejection and restore passed.')

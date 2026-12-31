import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import useFollowRoute from './follow-route.ts'
import type { WorldCommand as Command } from '../src/core'
const { Parking, Supply } = runtime

const { W } = runtime
let s = W.create(2030)
let moves = 0
const heatDays = []

function act(...args: Command) {
  const result = useFollowRoute(s, ...args)
  assert.equal(result.error, undefined, JSON.stringify([W.when(s.t), ...args, result.error]))
  assert.ok(result.s.t >= s.t)
  s = result.s
  moves++
}

act('take', 'bag')
act('take', 'jacket')
act('take', 'cup')
act('leave')
act('travel', 3)
act('borrow', 'local')
act('travel', 1)
const opening = Supply.shop(s, 'meals').stock
assert.ok(opening >= 8 && opening < 50)
for (let i = 0; i < opening; i++) act('buy', 'meals', 'local')
assert.match(required(W.step(s, 'buy', 'meals', 'local').error), /卖完/)
act('move', 'bed')
act('travel', 5)
act('buy', 'heat', 'local')
assert.equal(s.meals, 2 * opening)
assert.equal(s.heat, 3)

while (s.mode !== 'end' && moves < 2100) {
  const now = W.minute(s)
  const awake = (s.t - s.lastRest) / W.H
  const hungry = (s.t - s.lastMeal) / W.H
  if (hungry >= 23.5 && s.meals > 0) {
    act('eat', 'meals')
  } else if (hungry >= 24 && !s.meals) {
    act('care', s.l.cash < 900 ? 'aid' : 'snack')
  } else if ((now >= 18 * 60 && now <= 22 * 60 && awake >= 48) || awake > 61) {
    const cold = (kind: string) => {
      const plan = W.sleepPlan(s, kind)
      assert.ok('cold' in plan)
      return plan.cold
    }
    const heat = cold('rough') && s.cold >= 3 && !cold('heat') && s.heat >= 1 && s.l.cash >= 1200
    if (heat) heatDays.push(W.day(s))
    act('sleep', heat ? 'heat' : Parking.impounded(s) ? 'park' : 'rough')
  } else {
    const beforeEvening = awake > 40 && now < 18 * 60 ? (18 * 60 - now) / 60 : 8
    const hours = Math.min(23.5 - hungry, 62 - awake, beforeEvening)
    act('wait', [360, 180, 60, 30].find((min) => min / 60 <= hours) || 30)
  }
}

console.log('Idle route', {
  day: W.day(s),
  nights: s.nights,
  heatDays,
  meals: s.meals,
  cash: s.l.cash / 100,
  debt: s.l.debt / 100,
  workDays: s.workDays.length,
  workMinutes: s.workMinutes,
  failure: s.failure,
})
assert.equal(s.mode, 'end')
assert.deepEqual(s.workDays, [])
assert.equal(s.workMinutes, 0)
assert.ok(required(s.pantry).waste > 0)
assert.ok(s.failure, 'The idle route survived a full winter without regular sleep or adequate meals.')
assert.ok(W.day(s) < 60, 'The idle route should end before day 60.')

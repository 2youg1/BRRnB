import type { WorldCommand, WorldState } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { play } from './camp-driver.ts'
import { through } from './follow-route.ts'
import { dine } from './play-service.ts'
const { W, HousePower } = runtime
export function step(s: WorldState, ...args: WorldCommand) {
  const result = play(s, ...args)
  const label = [W.when(s.t), JSON.stringify(args), result.error, result.s.failure].join(' ')
  assert.equal(result.error, undefined, label)
  assert.equal(result.s.mode === 'end', false, label)
  return result.s
}

export function lastOrder() {
  let s = W.begin(2030, 'start', { savings: 3000, months: 2 })
  const act = (...args: WorldCommand) => (s = step(s, ...args))
  const eat = () => {
    s = dine(s)
    act('care', 'water')
  }
  const night = () => {
    act('care', 'toilet')
    act('sleep', 'park', 480)
  }
  act('opening', 'skip')
  for (const item of ['cup', 'bag', 'tool']) act('take', item)
  act('leave')
  act('opening', 'skip')
  for (const part of ['cell', 'unit', 'off', 'order-new']) act('retrofit', part)
  act('move', 'bed')
  eat()
  act('wait', 360)
  night()
  for (let day = 0; day < 2; day++) {
    act('charge', 100)
    act('wait', 180)
    eat()
    for (let meal = 0; meal < 2; meal++) {
      act('wait', 360)
      eat()
    }
    night()
  }
  const order = HousePower.status(s).order
  assert.ok(order && s.t >= order.ready)
  eat()
  act('charge', 100)
  act('retrofit', 'collect')
  s = through(step, act('travel', 4))
  act('wait', 360)
  eat()
  assert.equal(s.loc, 4)
  assert.equal(W.when(s.t), '11月15日 18:02')
  assert.ok(W.validSave(JSON.parse(JSON.stringify(s))))
  return s
}

if (import.meta.main) process.stdout.write(JSON.stringify(lastOrder()))

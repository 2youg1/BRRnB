import type { WorldCommand, WorldState } from '../src/core'
import { runtime } from './game.ts'
import ride, { finish, type RouteResult } from './follow-route.ts'
import { command } from './dock-service.ts'
const { W, Driving, Tasks } = runtime
export default function complete(s: WorldState, ...args: WorldCommand): RouteResult {
  let result = ride(s, ...args)
  const events = [...result.events]
  let left = 30
  while (!result.error && result.s.mode === 'city' && (result.s.bench || result.s.dockShift) && --left) {
    if (result.s.dockShift) result = W.step(result.s, ...command(result.s))
    else if (Driving.active(result.s)) result = finish(result.s)
    else if (result.s.bench) {
      const task = result.s.bench.task
      const reply = task.items.findIndex((_, i) => Tasks.grade(task, i)?.ok)
      result = W.step(result.s, 'task', reply)
    }
    events.push(...result.events)
  }
  if (!left) throw Error('Work did not terminate')
  return { ...result, events }
}

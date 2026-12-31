import type { WorldState as State, WorldEvent } from '../src/core'
import { required } from './service.ts'
import { runtime } from './game.ts'
const { Galley } = runtime
export default function dine(state: State, key = 'soup') {
  let s = state
  const events: WorldEvent[] = []
  for (const action of ['order', 'cook', 'collect', 'seat', 'eat']) {
    const value =
      action === 'order'
        ? key
        : action === 'collect'
          ? Galley.queue(required(s.galleyShift))
          : action === 'seat'
            ? required(Galley.seats(s).find((t) => !t.occupied)).key
            : ''
    const result = runtime.W.step(s, 'galley', action, value)
    if (result.error) return { s, events, error: result.error }
    s = result.s
    events.push(...result.events)
    if (s.mode !== 'city') break
  }
  return { s, events }
}

import type { WorldCommand, WorldState, WorldEvent } from '../src/core'
import { runtime } from './game.ts'
import { transitInput } from './driving-input.ts'
const { W } = runtime
export const command = (s: WorldState) => transitInput(runtime, s)
export function play(s: WorldState, ...args: WorldCommand) {
  const events: WorldEvent[] = []
  for (let i = 0; i < 45; i++) {
    const r = W.step(s, ...args)
    events.push(...r.events)
    if (r.error || (!r.s.transitShift && !r.s.hikeShift) || r.s.mode !== 'city') return { ...r, events }
    s = r.s
    args = command(s)
  }
  throw Error('还没到站')
}

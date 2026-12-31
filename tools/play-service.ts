import type { WorldState as State } from '../src/core'
import workshop from './workshop-service.ts'
import galley from './galley-service.ts'
import laundry from './laundry-service.ts'
import { runtime } from './game.ts'
const { W } = runtime

function done(result: { s: State; error?: string }) {
  if (result.error) throw Error(result.error)
  return result.s
}
export function repair(s: State, call?: string) {
  if (call) s = done(W.step(s, 'workshop', 'call', call))
  do {
    if (s.mode !== 'city') break
    s = done(W.step(s, 'workshop', ...workshop(s)))
  } while (s.workshopShift)
  return s
}
export const dine = (s: State, key = 'soup') => done(galley(s, key))
export const launder = (s: State, key: string) => done(laundry(s, key))

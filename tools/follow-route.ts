import type { WorldCommand, WorldState, WorldEvent } from '../src/core'
import type { Step } from './service'
import { runtime } from './game.ts'
import { drivingInput, type DrivingInput } from './driving-input.ts'
import * as haven from './shelter-service.ts'
import * as teller from './teller-service.ts'
import * as waterpost from './waterpost-service.ts'
import * as transit from './transit-service.ts'
import * as retail from './retail-service.ts'
import * as hotel from './hotel-service.ts'
import * as camp from './camp-driver.ts'
import * as forecourt from './forecourt-service.ts'
const { W, Driving, Camp } = runtime
export type RouteResult = { s: WorldState; events: WorldEvent[]; error?: string }
export const next = (s: WorldState, turn?: number) => drivingInput(runtime, s, turn)
export const pedal = (key: string) => ['gas', 'coast', 'center'].includes(key)
export function guard() {
  let moves = 0,
    strokes = 0
  return ([, key]: DrivingInput) => {
    if (pedal(key) ? ++strokes > 48 : ++moves > 45) throw Error('行程未结束')
  }
}
export function through(step: Step, s: WorldState, back = false) {
  const check = guard()
  if (s.forecourtShift) s = forecourt.finish(s, step)
  if (back) s = step(s, 'drive', 'back')
  while (s.mode === 'city' && (s.transitShift || s.journey || Driving.active(s))) {
    const args = next(s)
    check(args)
    s = step(s, ...args)
  }
  return s
}

export function finish(s: WorldState, back = false) {
  const events: WorldEvent[] = []
  const check = guard()
  for (let i = 0; s.mode === 'city' && (s.transitShift || s.journey || Driving.active(s)); i++) {
    const args: DrivingInput = back && i === 0 ? ['drive', 'back'] : next(s)
    check(args)
    const r = W.step(s, ...args)
    if (r.error) return r
    s = r.s
    events.push(...r.events)
  }
  return { s, events }
}

function ride(s: WorldState, ...args: WorldCommand): RouteResult {
  if (haven.handles(s, ...args)) return haven.play(s, ...args)
  if (teller.handles(s, ...args)) return teller.play(s, ...args)
  if (args[0] === 'care') return waterpost.play(s, ...args)
  if (args[0] === 'walk') return transit.play(s, ...args)
  if (retail.handles(s, ...args)) return retail.play(s, ...args)
  if (hotel.handles(s, ...args)) return hotel.play(s, ...args)
  if (Camp.key(s, args[0], args[1])) return camp.play(s, ...args)
  const r = forecourt.step(s, ...args)
  if (r.error || (!r.s.journey && !r.s.transitShift) || r.s.mode !== 'city' || args[0] !== 'travel') return r
  const done = finish(r.s)
  return { ...done, events: [...r.events, ...done.events] }
}
export default Object.assign(ride, { next, finish, through, pedal, guard })

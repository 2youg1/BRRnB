import type { WorldCommand, WorldState, WorldEvent, StepResult } from '../src/core'
import { runtime } from './game.ts'

export type Step = (previous: WorldState, ...command: WorldCommand) => WorldState
export type TryStep = (previous: WorldState, ...command: WorldCommand) => WorldState | null | undefined

export function required<T>(value: T | undefined | null): T {
  if (value == null) throw new Error('操作所需的场景状态缺失')
  return value
}

export function playVisit(visit: (next: TryStep) => void) {
  const events: WorldEvent[] = []
  let last: StepResult | undefined
  visit((before, ...command) => {
    last = runtime.W.step(before, ...command)
    events.push(...last.events)
    return last.error ? null : last.s
  })
  return { ...required(last), events }
}

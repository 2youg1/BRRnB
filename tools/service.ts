import type { WorldCommand, WorldState, WorldEvent, StepResult } from '../src/core'
import { isWorldCommand } from '../src/commands.ts'
import { runtime } from './game.ts'

export function jsonCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function restored(raw: unknown): WorldState {
  const state = runtime.W.restore(raw)
  if (!runtime.W.validSave(state)) throw new Error('还原出的存档无效')
  return state
}

export function checkedStep(state: WorldState, ...input: unknown[]): StepResult {
  if (!isWorldCommand(input)) throw new Error('命令格式错误 ' + JSON.stringify(input))
  return runtime.W.step(state, ...input)
}

export function rawStep(state: WorldState, ...input: unknown[]): StepResult {
  return runtime.W.step(state, ...(input as WorldCommand))
}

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

export function sleepPlan(...args: Parameters<typeof runtime.W.sleepPlan>) {
  const plan = runtime.W.sleepPlan(...args)
  if (!('kind' in plan)) throw new Error(plan.issue)
  return plan
}

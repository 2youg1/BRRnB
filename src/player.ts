import * as Result from 'effect/Result'
import type { StepResult, WorldCommand, WorldState } from './core'

type Step = (state: WorldState, ...args: WorldCommand) => StepResult
type Fault = { command: WorldCommand[0]; cause: unknown }

export function submitTo(step: Step, report: (fault: Fault) => void) {
  return (state: WorldState, args: WorldCommand) => {
    const outcome = Result.try(() => step(state, ...args))
    if (Result.isSuccess(outcome)) return outcome.success
    report({ command: args[0], cause: outcome.failure })
    return undefined
  }
}

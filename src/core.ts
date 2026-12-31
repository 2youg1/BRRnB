import runtime from '../game/world.js'
import '../game/slot.js'
import type { WorldCommand } from './commands'
import type { Scenario, Seed, SeedApi, SlotApi, StartSettings, StepResult, WorldState } from './state'

export type { CommandName, WorldCommand } from './commands'
export type {
  Incident,
  LedgerEntry,
  LedgerState,
  OpenSlot,
  Scenario,
  Seed,
  SlotRead,
  SlotStorage,
  StartSettings,
  StepResult,
  TrailEntry,
  WorldEvent,
  WorldState,
} from './state'

interface Simulation {
  create(input?: Seed, scenario?: Scenario, opening?: boolean, settings?: StartSettings): WorldState
  begin(seed?: Seed, scenario?: Scenario, settings?: StartSettings): WorldState
  restore(state: unknown): unknown
  validSave(state: unknown): boolean
  step(state: WorldState, ...command: WorldCommand): StepResult
}

export const W = runtime as Omit<typeof runtime, keyof Simulation> & Simulation
export { isWorldCommand } from './commands.ts'
export const { WorldSeed, Slot } = globalThis as typeof globalThis & { WorldSeed: SeedApi; Slot: SlotApi }

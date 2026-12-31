import { Simulation } from './rules.ts'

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

export const simulation = new Simulation()
export const { W, WorldSeed, Slot } = simulation
Object.assign(globalThis, simulation)
export type { OpeningScene } from './calendar'
export { isWorldCommand, WorldCommandSchema } from './commands.ts'

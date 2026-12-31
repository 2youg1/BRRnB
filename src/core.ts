import W from '../game/world.js'
import '../game/slot.js'
import type { SeedApi, SlotApi } from './state'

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

Object.assign(globalThis, { W })
export { W }
export type { OpeningScene } from './calendar'
export { isWorldCommand, WorldCommandSchema } from './commands.ts'
export const { WorldSeed, Slot } = globalThis as typeof globalThis & { WorldSeed: SeedApi; Slot: SlotApi }

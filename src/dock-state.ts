import type { FitObstacle, FitPlan } from './fit-space'
import type { Bedding, Gear, Move } from './handling'
import type { Seed, WorldState } from './state'

export type DockBox = Readonly<{ x: number; y: number; w: number; h: number }>
export type DockTurn = 0 | 1 | boolean
export type DockVehicle = 'thin' | 'insulated' | 'long' | 'none'
export type DockRail = 'wall' | 'tail'

export type DockDeck = {
  length: number
  width: number
  bed: DockBox | null
  locker: DockBox | null
  rack?: DockBox
  obstacles?: readonly FitObstacle[]
  fittedMat?: boolean
  cages: DockBox[]
  free: number
  capacity: number
  fits: boolean
}
type Material = 'fish' | 'linen' | 'case' | 'move' | 'box' | 'cover' | 'bag' | 'apple'
export type DockKit = readonly [name: string, top: string, material: Material, instructions: string]
export type DockTag = Readonly<{
  rank: number
  tag: string
  number: number
  ring: number
  lid: number
}>
export type DockPlan = DockDeck & {
  load: readonly DockTag[]
  kit: DockKit
  wet: boolean
  stain: number
}
export type DockBoard = {
  gear: Gear
  vehicle: DockVehicle
  rail?: DockRail
  plan: DockPlan
  boxes: (DockBox | null)[]
  tops: boolean[]
  bands: number[]
  ratchet: boolean
  teeth: number[]
  damp: boolean
  landed: number
  jam: number
  open: boolean
  shut: boolean
  mat: boolean
  done: boolean
  drop: boolean
  spent: number
  reply: string
}
export type DockStage =
  'gate' | 'mat' | 'stack' | 'push' | 'tie' | 'shut' | 'close' | 'jam' | 'land' | 'scrape' | 'roll' | 'done'

const cageActions = ['stack', 'push', 'pull', 'tie', 'cinch', 'free', 'nudge', 'park', 'land'] as const
export type DockCageAction = (typeof cageActions)[number]
export const dockActions = [
  'open',
  'wipe',
  'mat',
  'shut',
  'reopen',
  'close',
  'scrape',
  'roll',
  ...cageActions,
] as const
export type DockStep = [action: (typeof dockActions)[number], value: string] | ['move', item: Move, delay: number]
export type DockShift = {
  id: string
  trip: number
  start: number
  work: number
  steps: DockStep[]
}

type Route = { km: number; min: number; fee: number }
export type DockStamp = Gear &
  Route & {
    id: string
    count: number
    plate: string
    rack?: true
    fitout?: string
    wet: boolean
    to: number
    cost: number
    gross: number
    duration: number
    liner: boolean
  }
export type DockJob = NonNullable<WorldState['job']> & {
  type: string
  cost: number
  gross: number
  duration: number
  attendance?: { start: number; work: number }
  route?: Route & { energy?: { delay: number } }
  pumpTicket?: string
  bay?: number
  rig?: DockStamp & { budget: number }
  stow?: 'sealed' | DockStep[]
  loadSpent?: number
}
export type DockState = WorldState & {
  job: DockJob | null
  dockShift?: DockShift
  fitout?: FitPlan
  workZone?: number
  retrofit?: { rail?: DockRail }
}

type Note = (s: DockState, title: string, body: string) => void
export type DockApi = {
  arriveTrip(s: DockState): string
  note: Note
  timed(s: DockState, field: 'workMinutes', span: number): void
  sign(s: DockState, trip: number): void
}
export type DockServices = {
  space: {
    cage(this: void, x: number, y: number, turn: DockTurn): DockBox
    blocks(this: void, box: DockBox, obstacle?: DockBox | null): boolean | null | undefined
  }
  stream(seed: Seed, channel: 'dock.tags', id: string, to: number): (size: number) => number
  vehicle(s: DockState): DockVehicle
  plate(s: DockState): string
  weather(s: DockState, at: number, zone: number): { storm: boolean; precip: number; sky: string }
  zone(index: number): string
  bedName(bed: Bedding): string
  delay(s: DockState): number
  drawerDelay(minutes: number): boolean
  lift(s: DockState): void
  water(s: DockState, api: DockApi): void
  retire(s: DockState, note: Note): void
}

import type { WorldState, LedgerEntry, LedgerState } from './state'
import type { DockVehicle } from './dock-state'
import type { TrackCar } from './test-track'
import type { Tank } from './energy'
import { assertRule } from './rejection.ts'

export type Body = Exclude<DockVehicle, 'none'>
export type Loan = { at: number; balance: number; principal: number; fee: number } & (
  | { count: number; base: number; retry: number }
  | { count?: undefined; cursor: number; unpaid?: number; remainder: number }
)
export type Handover = {
  from: string
  to: string
  price: number
  gross: number
  transfer: number
  old: number
  principal: number
  fee: number
  commission?: number
  count?: number
  upfront?: number
  bay?: boolean
  market?: number
  lot?: string
  sellerFee?: number
}
export type DealerEntry = LedgerEntry
export type DealerFields = {
  handover?: Handover
  motorCheck?: { id: string; level: number }
  motorService?: { id: string; serial: number }
  motorKey?: string
}
export type DealerCheck = {
  serial: number
  legacy: boolean
  notes: Record<string, number>
  proof: string[]
  cut: number
  counter: number
  paper?: boolean
  run?: { faults: number; ticks: number; spill: boolean }
}
export type Cursor = { x: number; y: number; progress: number; sticker?: true }
export type MotorsShift = {
  kind: string
  id: string
  loc: number
  lot: number
  at: number
  key: boolean
  spot: string
  tool: Cursor | null
  reply: string
  shots: string[]
  peeled?: boolean
  target: string
  sorted: number[]
  ink: string
  order: string
  trial?: { bond: string; brake: boolean; notch: number; road: number; car?: TrackCar }
}
export type MotorStock = { sold: string[]; checked: Record<string, number>; current: string }
export type GarageData = {
  type: DockVehicle
  start: number
  driven: number
  distance?: number
  lot: number
  sales: Record<Body, number>
  checked: Body[]
  ad: { at: number; until: number; who: number; percent: number; seen: boolean } | null
  review: { id: string; at: number; loc: number; cash: number; funds?: number } | null
  appointment?: { id: string; from: number; where: number; at: number; until: number }
  loan: Loan | null
  motor?: MotorStock
  checks?: Record<string, DealerCheck>
  milkSticker?: true
  seep?: { at: number; part: string }
}
export interface GarageState extends WorldState {
  garage?: GarageData
  motorsShift?: MotorsShift
  l: Omit<LedgerState, 'entries'> & { vehiclePrincipal?: number; entries: DealerEntry[] }
  tank?: Tank
  shortSince?: number
  transit?: boolean
}
export interface Actions {
  weather: import('./cabin-air-state').CabinClock['weather']
  assert(condition: unknown, reason: string): asserts condition
  pay(s: GarageState, title: string, amount: number): void
  advance(s: GarageState, min: number): void
  note(s: GarageState, title: string, text: string): void
  energy(s: GarageState, amount: number, kind: string): void
  forecast(s: GarageState): { storm: boolean }
  L: {
    post(
      l: LedgerState,
      id: string,
      title: string,
      amount: number,
      at: number,
      notes?: number,
      channel?: string
    ): boolean
  }
}
type Html = (...parts: string[]) => string
export type Ui = {
  fee(n: number): string
  label: Html
  note: Html
  row: import('./work-state').WorkUi['row']
  travel: (zone: number) => string
  primary: Html
  line: Html
  act: Html
}
export function recentPurchase(rows: DealerEntry[]) {
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i].handover?.price) return rows[i]
}
export function required<T>(x: T | undefined | null): T {
  assertRule(x != null)
  return x
}

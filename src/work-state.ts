import type { WorldState, SeedApi } from './state'
import type { TaskJob, Task } from './tasks'
import type { StoreUi } from './grocer-state'
import type { Cab } from './driving'
import type { MeteredRoute, TripEnergy } from './energy'
import type { DockStamp, DockStep } from './dock-state'
export type Attendance = { start: number; work: number; shelter: number }
type Shift = { zone: number; day: number; stage?: number; attendance?: Attendance }
export type AcademyShift = Shift & { academy: true; pay: number; episode: number; weather: number; pick?: 0 | 1 }
export type TradeShift = Shift & {
  academy?: false
  risk: number
  first?: number
  price?: number
  bonus?: number
  supplies?: number
  agency?: number
  hit?: boolean
}
export type WorkShift = AcademyShift | TradeShift
type Punch = { job?: string; zone: number; day: number; at: number; gross: number; pick?: number }
export type AcademyPunch = Punch & { academy: true; episode: number }
export type WorkPunch = AcademyPunch | (Punch & { academy?: false; hit?: boolean })
export type WorkRoad = Omit<MeteredRoute, 'energy'> & {
  walk?: boolean
  bus?: boolean
  shuttle?: {
    from: number
    to: number
    stop: string
    sign: string
    depart: number
    walk: number
    wait: number
    ride: number
    min: number
    fee: number
  }
  energy?: TripEnergy
}
export type Freight = {
  id: string
  name: string
  from: number
  to: number
  count: number
  deadline: number
  close: number
  duration: number
  desc: string
  pro: boolean
  callAt?: number
  replyBy?: number
  pumpTicket?: string
  bay?: number
  rig?: DockStamp & { budget: number }
  attendance?: Attendance
  cost: number
  gross: number
  delay: number
  open: number
  stow?: 'sealed' | DockStep[]
  route?: MeteredRoute
  roadSpent?: number
  loadSpent?: number
} & (
  | { type: 'supply'; key: import('./grocer-state').SupplyKey; priority: number; qty: number }
  | {
      type: 'fish' | 'clean' | 'lock' | 'move' | 'local' | 'print' | 'icebox' | 'outer'
      key?: never
      priority?: never
      qty?: never
    }
)
export type WorkCab = Cab
export type BenchState = {
  command: string
  a: string | number | null
  duration: number
  job: TaskJob
  started: number
  segments: number
  stage: number
  step: number
  misses: number
  feedback: string
  task: Task
  cabVersion?: 1
  cab?: WorkCab
}
export type WorkState = WorldState
export type Listing = { open: boolean; notice: string; remaining: number; end: number }
export type Review = { reason: string; energy: number; open: boolean }
export type WorkUi = Omit<StoreUi, 'row'> & {
  row(this: void, action: string, title: string, text?: string, value?: string, icon?: string): string
  timeLeft(this: void, minutes: number): string
  primary(this: void, id: string, title: string): string
  fee(this: void, n: number): string
  travel(this: void, z: number): string
}
export type WorkApi = {
  index(this: void, value: string | number): number
  pay(this: void, s: WorkState, label: string, amount: number): void
  advance(this: void, s: WorkState, min: number): void
  energy(s: WorkState, n: number, app: string): void
  note(this: void, s: WorkState, title: string, message: string): void
  work(s: WorkState, min: number, command: string, a: string | number | null): void
  L: { earn(l: WorkState['l'], id: string, label: string, amount: number, due: number): boolean }
  seedAt: SeedApi['at']
}
export type WorkServices = {
  W: {
    road(s: WorkState, from: number, to: number, loaded?: boolean): WorkRoad
    forecast(s: WorkState): { storm: boolean; low: number }
  }
  Bench: {
    pay(s: WorkState, amount: number, cost?: number): { gross: number; text: string }
    notice(s: WorkState): string
    start(s: WorkState, cmd: string, a: number, duration: number, job: TaskJob): void
  }
}

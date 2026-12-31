import * as Schema from 'effect/Schema'
import type { Mutable } from 'effect/Types'
import { end } from './calendar.ts'
import type { BatteryOffer, HousePowerApi } from './house-power.ts'
import type { RetrofitApi } from './retrofit.ts'
import type { BatteryRail, RetrofitPart, VehiclePowerState } from './vehicle-power.ts'
import type { DockVehicle } from './dock-state'
import type { SeedApi } from './state'

const trim = Schema.Literals(['floor', 'pane', 'liner', 'seal'])
const fitting = Schema.Union([trim, Schema.Literals(['cell', 'remount', 'unit', 'unit-new', 'fan'])])
const delivery = Schema.Literals([
  'order-rent',
  'order-used',
  'order-new',
  'upgrade',
  'collect',
  'return',
  'cancel',
] satisfies BatteryOffer['a'][])
const job = Schema.Union([fitting, delivery, Schema.Literals(['charge', 'cabin', 'service', 'measure'])])
const rail = Schema.Literals(['wall', 'tail'])
const site = Schema.Union([rail, Schema.Literals(['floor', 'glass', 'roof'])])
const distance = Schema.Literals([10, 20, 30])
const scale = (maximum: number) => Schema.Int.check(Schema.isBetween({ minimum: 0, maximum }))
const charge = scale(1800)
const order = Schema.Struct({
  a: job,
  from: Schema.Literals(['retrofit', 'air', 'energy']),
  at: scale(end),
  loc: Schema.Int,
  lot: Schema.Int,
  cm: scale(360),
  fee: scale(5000),
  min: scale(1000),
  distance,
  match: Schema.Boolean,
  side: Schema.Union([site, Schema.Literal('')]),
  lifted: Schema.Boolean,
  checked: Schema.Boolean,
  paid: Schema.String,
  bolt: scale(100),
  marks: Schema.String.check(Schema.isPattern(/^[0-3]{0,2}$/)),
  clean: Schema.Boolean,
  cable: Schema.String.check(Schema.isPattern(/^[012]{0,3}$/)),
  dial: scale(3),
  trip: Schema.Boolean,
  test: Schema.Boolean,
  done: Schema.Boolean,
  sent: charge,
  delay: scale(144000),
  due: Schema.optional(charge),
  base: Schema.optional(charge),
  initial: Schema.optional(Schema.Finite),
  raw: Schema.optional(scale(200000)),
})

export type WorkOrder = Mutable<typeof order.Type>
export type Job = WorkOrder['a']
export type Site = typeof site.Type
export type Ticket = Pick<WorkOrder, 'a' | 'at' | 'loc' | 'lot'> & Partial<Pick<WorkOrder, 'paid' | 'side'>>
export interface BayState extends VehiclePowerState {
  retrofitShift?: WorkOrder
  tank?: { raw: number }
  cabinAir?: NonNullable<VehiclePowerState['cabinAir']> & { credit: number }
  refueling?: boolean
  airCharging?: boolean
}
type Offer = Pick<WorkOrder, 'min' | 'fee'> & { name: string; detail: string; reason: string }
type VehicleEnergy = { ev: boolean; start: number; usable: number; rate: number }
export type Services = {
  power: Pick<HousePowerApi, 'act' | 'receive'>
  retrofit: Pick<RetrofitApi, 'offer' | 'complete' | 'mountIssue'>
  model(s: BayState): DockVehicle
  stream: SeedApi['stream']
  delay(s: BayState): number
  air: {
    kit(s: BayState): (Offer & { a: 'fan' }) | null
    heat(s: BayState, at: number): number
    fit(s: BayState, id: string): void
  }
  energy: {
    offer(s: BayState, a: 'cabin', distance: WorkOrder['distance']): (Offer & { n: number }) | null
    status(s: BayState): VehicleEnergy | null
    write(s: BayState): { raw: number }
  }
}
export type Transactions = Parameters<HousePowerApi['act']>[2] & {
  counter(s: BayState, label: string, fee: number): void
}

export const isOrder = Schema.is(order)
export const isJob = Schema.is(job)
export const isSite = Schema.is(site)
export const isRail = Schema.is(rail)
export const isDistance = Schema.is(distance)
export const fits = Schema.is(fitting)
export const delivers = Schema.is(delivery)
const isTrim = Schema.is(trim)
export const mobile = (a: Job) => a === 'cabin' || a === 'charge'
export const mounts = (a: Job) => a === 'cell' || a === 'remount'
export const seals = (a: Job) => isTrim(a) || a === 'service'
export const counter = (a: Job) => delivers(a) && a !== 'collect'
export const hoisted = (a: Job) => a === 'collect' || a === 'return'
export const clamped = (a: Job) => fits(a) || a === 'collect'
export const powered = (a: Job) => mobile(a) || (clamped(a) && !seals(a))
export const part = (a: typeof fitting.Type): RetrofitPart | null =>
  a === 'remount' || a === 'fan' ? null : a === 'unit-new' ? 'unit' : a
export const available = (s: BayState) =>
  s.mode === 'city' && !s.loaded && !s.bench && !s.cooking && !s.vendor?.shift && !s.journey && !s.shift
export const matchesQuote = (p: WorkOrder, q: Offer | null) => !!q && p.min === q.min && p.fee === q.fee
export const spareCharge = (car: VehicleEnergy, distance: WorkOrder['distance']) =>
  Math.floor((car.usable - distance * car.rate - car.start) / 5)
export const spacing = (a: Job) => (a === 'charge' ? 36 : 6)
export const preparation = (p: WorkOrder, due: number) => p.min - Math.ceil(due / spacing(p.a))
export const installationMinutes = (p: WorkOrder) => Math.floor(p.min / 2)
export const mountName = (side: BatteryRail) => (side === 'tail' ? '尾架 · 40 × 40 cm' : '壁轨 · 贴墙固定')

const controls = {
  tape: 'measure',
  pick: 'sample',
  take: 'stock',
  place: 'mount',
  jack: 'lift',
  check: 'slip',
  sign: 'slip',
  revise: 'slip',
  ratchet: 'bolt',
  press: 'seal',
  stroke: 'seal',
  roll: 'seal',
  brush: 'probe',
  clip: 'wire',
  undo: 'wire',
  reset: 'dial',
  reserve: 'dial',
  turn: 'dial',
  test: 'dial',
  feed: 'flow',
  stop: 'flow',
} as const
type Command = keyof typeof controls
export type Stage = (typeof controls)[Command] | 'door' | 'receipt'
const known = (cmd: string): cmd is Command => Object.hasOwn(controls, cmd)
export const accepts = (step: Stage, cmd: string): cmd is Command =>
  known(cmd) && (controls[cmd] === step || (step === 'dial' && cmd === 'undo'))

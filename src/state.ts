import type { Berth, StayReceipt } from './winter'
import type { StreetCatState } from './street-cat'
import type { FeedProgress } from './linqin'
import type { Pressure } from './pressures'
import type { WorkShift, WorkPunch, BenchState, Freight } from './work-state'
import type { Chats } from './assistant'
import type { Accounts } from './ai-account'
import type { LaundryShift } from './laundry'
import type { InnRoom, InnShift, InnEntry } from './inn'
import type { LotteryState, LotteryShift } from './lottery'
import type { VendorState } from './vendor-state'
import type { Radio, AirwaveShift } from './airwave'
import type { PostShift } from './post'
import type { MobileShift, TopUp } from './mobile'
import type { HikePhoto, HikeShift } from './hike'
import type { BathShift } from './bath'
import type { Tender } from './purse'
import type { CashPacket, TellerShift } from './teller'
import type { WeeklyBill, LoanPosting } from './ledger'
import type { ResaleState, SalvageShift } from './resale-state'
import type { WaterpostShift } from './waterpost'
import type { HavenShift, HavenCot, ColdRoute } from './haven'
import type { WorkshopShift } from './workshop'
import type { OutpatientShift } from './outpatient'
import type { BarShift } from './mixology'
import type { DispatchReport, Access } from './dispatch'
import type { CivicState } from './benefits'
import type { StudyNote, StudyShift } from './study'
import type { ComplicationsState } from './complications'
import type { ClinicState } from './clinic'
import type { StallsState, HawkerShift } from './stalls'
import type { IndoorPermit } from './admission'
import type { RetailShift } from './retail'
import type { ProduceShift } from './produce'
import type { Dream } from './repose'
import type { FrostState } from './frost'
import type { GarageData, MotorsShift, DealerFields } from './garage-state'
import type { GalleyShift } from './galley'
import type { ParkingState, RestBay } from './parking-rules'
import type { CampBay, CampManeuver, CampShift } from './camp'
import type { LocalHeatState } from './local-heat'
import type { OutfitState } from './outfit'
import type { HeatFrame } from './exposure'
import type { TransitShift } from './transit'
import type { JourneyRecord } from './driving'
import type { KitchenState, Cooking } from './kitchen-state'
import type { MetabolismState } from './metabolism'
import type { ConditioningState } from './conditioning'
import type { PhysiologyState, SleepCycle } from './physiology'
import type { RhinitisState } from './rhinitis'
import type { EncounterRecord } from './people'
import type { ProvisionsState } from './provisions'
import type { Tank } from './energy'
import type { ForecourtShift, PumpVoucher } from './forecourt'
import type { GrocerState, PantryState, SupplyState } from './grocer-state'
import type { WorkloadState } from './workload'
import type { HabitsState } from './habits'
import type { Wardrobe } from './fabrics'
import type { BorrowedPower } from './charging'
import type { PhoneUse, Handset } from './power'
import type { HydrationState } from './hydration'
import type { Cabin, CabinAir } from './cabin-air-state'
import type { PlatformState, PickupShift } from './platform-state'
import type { WorkOrder } from './power-bay-order'
import type { RetrofitState } from './vehicle-power'
import type { FitPlan } from './fit-space'
import type { Bedding, Locker } from './handling'
import type { OpeningScene } from './calendar'

export type Seed = number | string
export type Scenario = 'start' | 'easy' | 'ice'
export type StartSettings = { savings?: number; months?: number }
export type WorldEvent = Readonly<{ at: number; title: string; text: string }> & { workshopReturn?: string }
export type TrailEntry = Readonly<{
  start: number
  end: number
  kind: 'meet' | 'work' | 'drive' | 'rest' | 'life'
  from: number
  to: number
  label: string
}>
export type LedgerEntry = Readonly<
  {
    id: string
    label: string
    amount: number
    at: number
    advance?: number
    notes?: number
    channel?: string
  } & ({ kind: 'missed'; arrears: number } | { kind: 'cash' | 'wage' | 'deduction'; arrears?: never })
> &
  DealerFields &
  LoanPosting &
  CashPacket &
  InnEntry & {
    stay?: StayReceipt
    restBay?: RestBay
    roadside?: string
    began?: number
    station?: number
    topUp?: TopUp
  }
export type LedgerState = {
  vehiclePrincipal?: number
  cash: number
  notes?: number
  debt: number
  maturity: number
  remainder: number
  closedAt: number | null
  contract: { id: string; principal: number; interest: number; rate: number; at: number } | null
  bill?: WeeklyBill | null
  pending: { id: string; label: string; amount: number; due: number; advance?: number }[]
  entries: LedgerEntry[]
}
type Meal = { readonly at: number; readonly label: string; groups?: number; full?: boolean; batch?: number }
import type { Incident } from './incidents'
export type { Incident }
export type WorldState = Wardrobe & {
  dockShift?: import('./dock-state').DockShift
  schema_version: 1
  hero: string
  seed: Seed
  scenario: Scenario
  mode: 'office' | 'city' | 'end'
  prologue?: OpeningScene
  story: number
  played: number
  relax: number
  walked: number
  first: boolean
  sent: Record<string, number>
  labor?: string
  gear?: Record<string, boolean>
  access?: Access
  berth?: Berth
  civic?: CivicState
  legacyPacked?: number
  packingCarry?: number
  firstMorning?: boolean
  done: string[]
  aiAccount?: Accounts
  curtain?: { hung: boolean; damp: number }
  flask?: { apple?: boolean; sips: number; filled: number; pulp?: number }
  shift?: WorkShift | null
  bench?: BenchState | null
  parcel?: { id: number; until: number } | null
  faces?: Record<string, EncounterRecord[]>
  t: number
  loc: number
  seq: number
  l: LedgerState
  p: { capacity: number; charge: number; cycles: number; fullCharges: number; remainder: number }
  subs: Record<string, { tier: number; until: number; days?: number }>
  items: Record<string, boolean>
  bed: Bedding
  locker: Locker
  fitout?: FitPlan
  cabin?: Cabin
  cabinAir?: CabinAir
  retrofit?: RetrofitState
  retrofitShift?: WorkOrder
  platform?: PlatformState
  pickupShift?: PickupShift
  grocer?: GrocerState
  supply?: SupplyState
  warming?: boolean | 'lobby' | 'shelter'
  soupStubs?: Record<number, number>
  kitchen?: KitchenState
  portableRemainder?: number
  pantry?: PantryState
  provisions?: ProvisionsState
  odor: number
  door: number
  meals: number
  heat: number
  liner: boolean
  job: Freight | null
  loaded: boolean
  started: number
  warmUntil: number
  brightAt: number
  pages?: Record<string, number>
  reading?: boolean
  thirst?: number
  hydration?: HydrationState
  conditioning?: ConditioningState
  metabolism?: MetabolismState
  physio?: PhysiologyState
  rhinitis?: RhinitisState
  noseNote?: boolean
  sleepCycle?: SleepCycle
  sleepStart?: number
  sleepQuality?: number
  sleepDebt?: number
  recline?: boolean
  restored?: number
  pauseUntil?: number
  phoneUse?: PhoneUse
  handset?: Handset
  borrowedPower?: BorrowedPower
  workload?: WorkloadState
  habits?: HabitsState
  blue: number
  cold: number
  chill?: number
  exposureAt?: number
  empty: number
  rest: number
  lastMeal: number
  lastRest: number
  nights: number
  strain: number
  effort: number
  thermalReserve: number
  workMinutes: number
  travelMinutes: number
  workDays: number[]
  history: WorldEvent[]
  trail: readonly TrailEntry[]
  schedule: Incident[]
  cleared: string[]
  pressureTable: Pressure[]
  eaten: Meal[]
  readings: Meal[]
  punches: WorkPunch[]
  sleep: Readonly<{ d: number; text: string; at: number }>[]
  palate?: readonly Readonly<{ at: number; parts: Readonly<Record<string, number>>; kcal: number }>[]
  waypoint?: string
  parking?: ParkingState
  journey?: JourneyRecord
  cooking?: Cooking
  vendor?: VendorState
  barShift?: BarShift
  phoneOff?: boolean
  mobileShift?: MobileShift
  transitShift?: TransitShift
  campShift?: CampShift
  hawkerShift?: HawkerShift
  missedJobs?: string[]
  inside?: { zone: number; floor: number; until?: number; direct?: boolean } | null
  innRoom?: InnRoom
  asleep?: boolean
  streaming?: boolean
  workshopShift?: WorkshopShift
  missedCall?: number
  tank?: Tank
  forecourtShift?: ForecourtShift
  pumpVoucher?: PumpVoucher
  pumpShift?: number
  garage?: GarageData
  reliefAt?: number
  heatAt?: number
  heatLog?: HeatFrame[]
  outfit?: OutfitState
  campBay?: CampBay
  campMemory?: CampManeuver[]
  localHeat?: LocalHeatState
  packUntil?: number
  galleyShift?: GalleyShift
  docks?: Record<number, number>
  stubs?: Record<string, number>
  motorsShift?: MotorsShift
  shortSince?: number
  transit?: boolean
  frost?: FrostState
  dream?: Dream
  produceShift?: ProduceShift
  retailShift?: RetailShift
  indoor?: Record<number, IndoorPermit>
  stalls?: StallsState
  reports?: Record<number, DispatchReport>
  breakDay?: number
  studyShift?: StudyShift
  studyNotes?: StudyNote[]
  clinic?: ClinicState
  complications?: ComplicationsState
  outpatientShift?: OutpatientShift
  waterpostShift?: WaterpostShift
  havenShift?: HavenShift
  havenCot?: HavenCot
  coldRoute?: ColdRoute
  bedPatch?: boolean
  resale?: ResaleState
  salvageShift?: SalvageShift
  tender?: Tender
  tellerShift?: TellerShift
  bathShift?: BathShift
  hikeShift?: HikeShift
  hikeAlbum?: HikePhoto[]
  postShift?: PostShift
  airwave?: Radio
  airwaveShift?: AirwaveShift
  nightmail?: number[]
  lottery?: LotteryState
  lotteryShift?: LotteryShift
  innShift?: InnShift
  shortMark?: number
  laundryShift?: LaundryShift
  chats?: Chats
  badge?: boolean
  workZone?: number
  linqin?: FeedProgress
  lodging?: string
  tailgateOpen?: boolean
  refueling?: boolean
  parked?: boolean
  cat?: StreetCatState
  oldRegister?: number
  refuges?: number[]
  failure: string
  ending?: string
}

export type StepResult =
  { s: WorldState; events: WorldEvent[]; error?: undefined } | { s: WorldState; events: []; error: string }

export type SlotRead = { state: WorldState; reason: '' } | { state: null; reason: string }
export type SlotStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> &
  Partial<Pick<Storage, 'length' | 'key'>>
type Preferences = Partial<Record<'sound' | 'still' | 'big' | 'neutral', boolean>>
export interface OpenSlot {
  readonly value: WorldState | null
  readonly notice: string
  write(state: WorldState, fresh?: boolean): boolean
  abandon(): boolean
  replaceImport(state: WorldState): { ok: boolean; reason: string }
  preferences(): Preferences
  configure(settings: Preferences): void
  changed(event: { key: string | null }): boolean
}
export interface SlotApi {
  readonly limit: number
  open(store?: () => SlotStorage): OpenSlot
  exportText(state: WorldState, share?: boolean): string
  read(text: string): SlotRead
  decode(text: string): WorldState | null
}
export interface SeedApi {
  parse(value?: Seed): Seed
  code(seed: Seed): string
  valid(value: unknown): value is Seed
  at: (seed: Seed, index: number, channel?: string, ...keys: Seed[]) => number
  stream: (seed: Seed, channel: string, ...keys: Seed[]) => (size: number) => number
}

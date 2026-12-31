import * as Schema from 'effect/Schema'
import type { Mutable } from 'effect/Types'
import { H } from './calendar.ts'
import type { PowerEntry, VehicleLedger, VehiclePowerState } from './vehicle-power'
import type { StationReading } from './weather-report'

export const wattSecondsPerUnit = 5 * H
export const glassCapacity = 220
export const minVapor = 0.00001
const range = (minimum: number, maximum: number) => Schema.Finite.check(Schema.isBetween({ minimum, maximum }))
const percent = range(0, 100)
const degrees = range(-70, 70)
const nonnegative = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))

const cabin = Schema.Struct({
  at: Schema.Int,
  vent: Schema.Boolean,
  temp: degrees,
  glass: degrees,
  vapor: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(minVapor)),
  water: range(0, glassCapacity),
  frost: Schema.optional(Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0))),
  trim: percent,
  bedding: percent,
  port: percent,
  fault: Schema.Boolean,
  blocked: Schema.Boolean,
  wind: percent,
})

export const depots = [5, 13, 17] as const
const air = Schema.Struct({
  at: nonnegative,
  fan: Schema.Literals(['none', 'off', 'auto', 'low', 'high']),
  ice: percent,
  co2: range(400, 15000),
  co: range(0, 300),
  load: range(0, 1800),
  cell: range(-85, 90),
  credit: nonnegative.check(Schema.isLessThan(wattSecondsPerUnit)),
  filter: nonnegative.check(Schema.isLessThan(wattSecondsPerUnit * 10)),
  away: nonnegative,
  zone: Schema.Literals([-1, ...depots]),
  warning: nonnegative,
})

export type Cabin = Mutable<typeof cabin.Type>
export type CabinAir = Mutable<typeof air.Type>
export function defaults(at: number): CabinAir {
  return {
    at,
    fan: 'none',
    ice: 0,
    co2: 420,
    co: 0,
    load: 0,
    cell: 20,
    credit: 0,
    filter: 0,
    away: 0,
    zone: -1,
    warning: 0,
  }
}
export const isCabin = Schema.is(cabin)
export const isCabinAir = Schema.is(air)

type Entry = PowerEntry & { airKit?: { lot: number; zone: number } }
export interface CabinState extends VehiclePowerState {
  l: Omit<VehicleLedger, 'entries'> & { entries: Entry[] }
  parking?: { hold?: unknown; zone: number }
  campBay?: unknown
  lodging?: string
  recline?: boolean
  transit?: boolean
  airWake?: string
  airTow?: boolean
  airCharging?: boolean
  tailgateOpen?: boolean
}

export type CabinWeather = Pick<StationReading, 'temp' | 'rh' | 'wind' | 'uv' | 'precip'>
export type CabinClock = {
  weather: (s: CabinState, at?: number, zone?: number) => CabinWeather
  note?: (s: CabinState, title: string, text: string) => void
}
export type CabinActions = Required<CabinClock> & {
  advance(s: CabinState, minutes: number): void
  pay(s: CabinState, title: string, amount: number): void
}

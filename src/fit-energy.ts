import { condition } from '../prototypes/cabin/layout.js'
import { fitStamp, type FitPlan } from './fit-space.ts'
import type { WorldState } from './state'
import type { VehiclePowerState } from './vehicle-power'
import { H } from './calendar.ts'

export const timerSeconds = 15 * 60
export function heating(s: Pick<VehiclePowerState, 't' | 'retrofit' | 'heaterRun'>, at = s.t) {
  return !!(s.heaterRun && !s.heaterRun.stop) || (s.retrofit?.preheatUntil ?? 0) > at
}

type Sources = Pick<WorldState, 'fitout' | 'provisions' | 'portableRemainder' | 'cooking'>
type Wiring = { motor: boolean; free: boolean; lamp: boolean; heater: boolean; independent: boolean }

function resolve(p: FitPlan): Wiring {
  const circuit = condition(p)
  const independent = p.items.some((i) => i.t === 'fan' || i.t === 'inlet' || i.t === 'vent')
  return {
    lamp: !!circuit.light,
    motor: !!circuit.fan,
    free: circuit.working,
    independent,
    heater: !p.items.some((i) => i.t === 'heater') || circuit.heat,
  }
}

const factory: Wiring = { motor: false, free: true, lamp: false, heater: true, independent: false }
let cached: { stamp: string; wiring: Wiring } | undefined
export function connections({ fitout: p }: Sources): Wiring {
  if (!p) return factory
  const stamp = fitStamp(p) + p.items.map((i) => i.mode ?? '-').join('')
  if (cached?.stamp !== stamp) cached = { stamp, wiring: resolve(p) }
  return cached.wiring
}
export function boxOnline(s: Sources) {
  const op = s.cooking
  return !!s.provisions?.cells && !(op && typeof op === 'object' && 'kind' in op && op.kind === 'cell')
}
export function canVent(s: Sources, live: boolean) {
  const c = connections(s)
  return c.independent ? boxOnline(s) && c.motor && c.free : live
}
export function useBox(s: Sources, seconds: number, blower: number, consume: boolean) {
  const p = s.provisions
  if (seconds <= 0 || !p || !s.fitout || !boxOnline(s)) return 0
  const c = connections(s)
  const fan = c.independent && c.motor ? blower : 0
  const power = (c.lamp ? 6 : 0) + fan
  if (!power) return 0
  const prior = s.portableRemainder ?? 0
  const draw = Math.min(p.cells * H - prior, power * seconds)
  if (consume) {
    p.cells -= Math.floor((draw + prior) / H)
    s.portableRemainder = (draw + prior) % H
  }
  return c.free ? (fan * draw) / (power * seconds) : 0
}

import { powerStatus, type RetrofitState, type PowerStatus } from './vehicle-power.ts'
import { connections, boxOnline } from './fit-energy.ts'
import { humidity, inVan, type Conditions } from './moisture-model.ts'
import {
  wattSecondsPerUnit as unit,
  type Cabin,
  type CabinAir as Air,
  type CabinState as State,
} from './cabin-air-state.ts'

export const bound = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
export function defaults(at: number): Air {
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
export const change = (value: number, target: number, rate: number, dt: number) =>
  value + (target - value) * -Math.expm1(-rate * dt)
export function mix(a: Air, p: Conditions, source: number, dt: number) {
  const { volume, exchange, output, occupied } = p
  a.co2 = change(a.co2, 420 + output / (volume * exchange), exchange, dt)
  const k = 1 / 6
  const decay = Math.exp(-k * dt)
  const weighted =
    (source * -Math.expm1(-k * dt)) / k + ((a.co - source) * (Math.exp(-exchange * dt) - decay)) / (k - exchange)
  a.load = Math.max(0, a.load * decay + (occupied ? weighted : 0))
  a.co = change(a.co, source, exchange, dt)
  if (a.co < 0.001 && !source) a.co = 0
  if (a.load < 0.001 && !occupied) a.load = 0
}

function deliverable(temp: number) {
  if (temp < -20) return 0
  return bound(temp < 0 ? 0.8 + 0.015 * temp : 0.8 + temp * 0.01, 0, 1)
}
export function available(a: Air, power: number, capacity: number) {
  const held = Math.ceil(capacity * (1 - deliverable(a.cell)) - 1e-8)
  return a.cell < -20 ? 0 : Math.max(0, (power - held) * unit + a.credit)
}
function metering(a: Air, r: RetrofitState, required: number) {
  const charge = Math.max(0, Math.ceil((required - a.credit) / unit))
  r.power -= charge
  a.credit += charge * unit - required
}
export const noCar = (s: State) => s.garage?.type === 'none'
export const occupied = (s: State) => !noCar(s) && (inVan(s) || !!(s.transit && s.labor === 'drive'))
export const probeIssue = (c: Cabin, humid = humidity(c)) =>
  c.temp < -10 ? '过冷' : c.temp > 40 ? '过热' : humid >= 95 ? '凝露' : ''
export const alarm = (a: Air, c: Cabin, powered: boolean) =>
  powered && a.fan !== 'none' && a.co >= 28 && !probeIssue(c)
export const read = (s: State) => s.cabinAir || defaults(s.t)
export const powerAt = (t: number) => (t <= -40 ? 375 : t < -25 ? 330 : 300)
export const reserve = (s: State, a = read(s), status?: PowerStatus) => {
  if (!s.retrofit?.installed?.cell) return 0
  const { live, capacity } = status ?? powerStatus(s)
  return live ? available(a, s.retrofit.power, capacity) : 0
}
export function supply(s: State, wattSeconds: number) {
  if (
    !Number.isSafeInteger(wattSeconds) ||
    wattSeconds <= 0 ||
    !s.retrofit ||
    noCar(s) ||
    reserve(s) < wattSeconds
  )
    return false
  metering((s.cabinAir ??= defaults(s.t)), s.retrofit, wattSeconds)
  return true
}
export function fanIssue(s: State, wiring: ReturnType<typeof connections>, usable: number) {
  if (!wiring.independent) return usable > 0 ? '' : '无供电'
  if (!wiring.motor) return '风机未通电'
  if (!s.provisions?.cells) return '储能箱没电'
  return boxOnline(s) ? '' : '储能箱在充电'
}
export function fanPower(a: Air, c: Cabin, enabled: boolean, person: boolean) {
  if (!enabled || a.fan === 'none') return 0
  if (a.ice >= 100 || a.fan === 'off') return 1
  if (a.fan === 'high') return 12
  if (a.fan === 'low') return 4
  const humid = humidity(c)
  if (!probeIssue(c, humid) && (humid >= 81 || a.co2 >= 1500)) return 12
  return person ? 4 : 1
}
export function fitness(s: State) {
  return inVan(s) ? 1 - bound((read(s).co2 - 1300) / 17500, 0, 0.14) : 1
}
export function blocked(s: State) {
  const r = s.retrofit
  if (!connections(s).heater) return '暖器专线没有接通。'
  if (r && r.ice >= 4) return '进风格栅结冰，暖器停机。'
  if (r && r.lint >= 2880) return '滤芯灯亮，暖器停机。'
  if (read(s).cell < -20) return '电芯过冷，驻车电池停止放电。'
  return ''
}
export function allocation(
  r: RetrofitState | undefined,
  a: Air,
  wanted: number,
  seconds: number,
  availableNow: number,
  blower: number
) {
  if (!r || !availableNow || !(wanted + blower)) return { bill: 0, forHeat: 0, watts: 0, fanPower: 0 }
  const limit = wanted ? Math.floor(((2880 - r.lint) * unit * 10 + a.filter) / (r.fresh ? 7 : 10)) : 0
  const energy = Math.min(wanted * seconds, limit)
  const total = energy + blower * seconds
  const bill = Math.min(availableNow, total)
  const forHeat = total ? Math.round((energy * bill) / total) : 0
  return { bill, forHeat, watts: forHeat / seconds, fanPower: (bill - forHeat) / seconds }
}
export function consume(r: RetrofitState | undefined, a: Air, { bill, forHeat }: ReturnType<typeof allocation>) {
  if (!r || !bill) return
  metering(a, r, bill)
  if (forHeat) {
    const due = forHeat * (r.fresh ? 7 : 10) - a.filter
    const used = Math.max(0, Math.ceil(due / (unit * 10)))
    a.filter = used * unit * 10 - due
    r.lint = Math.min(2880, r.lint + used)
  }
}

export function grilleIce(a: Air, c: Cabin, flow: number, dt: number) {
  const iceRate =
    flow >= 4 && c.temp < 0 && humidity(c) > 80
      ? (c.temp < -20 ? 6 : 2.5) * (flow >= 10 ? 1.4 : 1)
      : c.temp > 4
        ? -14
        : 0
  return bound(a.ice + iceRate * dt, 0, 100)
}

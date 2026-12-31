import { piece, panel, wallEffect } from './bedding.ts'
import { H } from './calendar.ts'
import {
  glassCapacity,
  isCabin,
  minVapor,
  type Cabin,
  type CabinState as State,
  type CabinWeather,
} from './cabin-air-state.ts'

type Window = Pick<Cabin, 'glass' | 'frost' | 'water'>
type Humidity = Pick<Cabin, 'temp' | 'vapor'>
export type Fabric = { name: string; warmth: number; uptake: number; drying: number; loss: number }
export type Conditions = ReturnType<typeof conditions>

export const model = (s: State) => s.garage?.type || 'thin'
const volumeOf = (type: string) => (type === 'long' ? 11.52 : type === 'insulated' ? 7.35 : 7.8)
export const clamp = (n: number, cap = 100) => Math.max(0, Math.min(cap, n))
const relax = (v: number, target: number, rate: number) => target + (v - target) * Math.exp(-rate)
const saturation = (t: number) => 6.112 * Math.exp(t < 0 ? (22.46 * t) / (272.62 + t) : (17.67 * t) / (243.5 + t))
const legacyDensity = (t: number) => (216.68 * 6.112 * Math.exp((17.67 * t) / (243.5 + t))) / (273.15 + t)
export const density = (t: number, air = t) => (216.68 * saturation(t)) / (273.15 + air)
export const humidity = (c: Humidity) => clamp((c.vapor / density(c.temp)) * 100)
export const wet = (s: State) => s.physio?.wet || 0
export const inVan = (s: State) =>
  model(s) !== 'none' &&
  !!(s.asleep || s.recline || s.parked) &&
  !['hotel', 'berth', 'quilt', 'refuge'].includes(s.lodging ?? '')
export const hasBed = (s: State) => s.bed && s.bed !== 'removed'
export const openBed = (s: State) => ['bag', 'mat', 'flat'].includes(s.bed)
const outside = (s: State) =>
  !s.asleep &&
  !s.parked &&
  !s.warming &&
  s.mode !== 'office' &&
  (s.labor === 'outside' || (!s.labor && !s.inside))
export const dryName = (n: number) =>
  n < 8 ? '干爽' : n < 25 ? '微潮' : n < 50 ? '摸着发凉' : n < 75 ? '湿重' : '浸透'
export const bedLoss = (part: Fabric, water: number) =>
  Math.round(part.warmth * (1 - part.loss * clamp((water - 12) / 88, 1)))
export const penalty = (s: State) =>
  model(s) !== 'none' && s.cabin?.vent
    ? Math.min(3, 1 + Number(s.cabin.wind >= 4) + Number(s.cabin.wind >= 10 || s.door >= 4))
    : 0
export const canCharge = (s: State) => !s.cabin?.fault && !s.cabin?.blocked && (s.cabin?.port || 0) < 50
export const frozen = (c?: Window) => c?.frost ?? (c && c.glass < 0 ? c.water : 0)
export const liquid = (c?: Window) => (c?.water ?? 0) - frozen(c)
export function wipe(c: Window, grams = c.water) {
  if (!(grams > 0)) return 0
  const ice = frozen(c)
  const removed = Math.min(grams, c.water)
  c.water -= removed
  c.frost = Math.min(ice, c.water)
  return removed
}
export function deposit(c: Window, grams: number) {
  if (!(grams > 0)) return 0
  const ice = frozen(c)
  const added = Math.min(grams, glassCapacity - c.water)
  c.water += added
  c.frost = c.glass < 0 ? Math.min(c.water, ice + added) : ice
  return added
}

export function initial(w: Pick<CabinWeather, 'temp'> & Partial<CabinWeather>): Cabin {
  return {
    at: -1,
    vent: false,
    temp: w.temp,
    glass: w.temp,
    vapor: Math.max(minVapor, (density(w.temp) * (w.rh ?? 70)) / 100),
    water: 0,
    frost: 0,
    trim: 0,
    bedding: 0,
    port: 0,
    fault: false,
    blocked: false,
    wind: w.wind || 0,
  }
}

export function valid(s: State) {
  const c = s.cabin
  if (c === undefined) return true
  if (!isCabin(c)) return false
  return (
    (c.at === -1 || (c.at >= 0 && c.at <= s.t && c.at % H === 0)) &&
    c.vapor <= Math.max(legacyDensity(c.temp), density(c.temp)) + 1e-7 &&
    (c.frost === undefined || c.frost <= c.water)
  )
}

export function conditions(
  s: State,
  c: Readonly<Cabin>,
  w: CabinWeather,
  watts = 0,
  fanPower = 0,
  rated = fanPower
) {
  const type = model(s)
  const volume = volumeOf(type)
  const sleep = inVan(s)
  const drive = !!(s.transit && s.labor === 'drive' && type !== 'none')
  const occupied = sleep || drive
  const sleeping = sleep && !!s.asleep
  const i = s.retrofit?.installed || {}
  const damage = s.door >= 4 ? 1 : s.door >= 3 ? 0.55 : 0.05 * (s.door || 0)
  const wind = Math.max(0, w.wind || 0)
  const sun = Math.min(1, (w.uv || 0) / 3)
  const passive =
    (type === 'insulated' ? 0.56 : 0.77) +
    Math.min(20, wind) * 0.085 +
    Math.sqrt(Math.abs(c.temp - w.temp)) * 0.07 +
    damage * (0.32 + 0.055 * wind) -
    (i.seal ? 0.25 : 0)
  const openings = (s.tailgateOpen || s.airTow ? 15 + wind : 0) + (c.vent ? 1.65 + wind * 0.24 : 0)
  const flow = rated >= 4 ? (rated >= 10 ? 26 : 11) * Math.min(1, fanPower / rated) : 0
  const exchange = Math.max(0.36, passive) + openings + (drive ? 4.8 : 0) + flow / volume
  const wall =
    (type === 'insulated' ? 28 : type === 'long' ? 53 : 44) *
    (1 - 0.2 * Number(!!i.liner) - 0.12 * Number(!!i.pane) - 0.1 * Number(!!i.floor) - 0.04 * Number(!!i.seal))
  const loss = wall * (1 - wallEffect(s.wallPad, 'warm')) + 0.33 * exchange * volume + wind * 0.46
  const passenger = occupied ? (sleeping ? 49 : 70) : 0
  const driveHeat = drive ? Math.max(0, Math.min(2500, loss * (19 - w.temp))) : 0
  const heat = watts * 0.46 + passenger + driveHeat + sun * (s.curtain?.hung ? 105 : 185)
  const target = Math.max(-69, Math.min(69, w.temp + heat / loss))
  const leak = damage + (s.tailgateOpen ? 0.9 : 0)
  const vapor = (occupied ? (sleeping ? 26 : 34) : 0) + (s.odor === 1 ? 3 : 0) + (occupied ? wet(s) * 0.045 : 0)
  return {
    sleep,
    drive,
    occupied,
    leak,
    sun,
    exchange,
    target,
    volume,
    relax: loss / (volume * 4.45),
    vapor,
    output: occupied ? (sleeping ? 11000 : 15000) : 0,
    ambient: (density(w.temp) * (w.rh ?? 70)) / 100,
  }
}

function changeGlass(c: Window, target: number, dt: number) {
  const rate = 2.7
  const gramsPerDegreeHour = 6
  const next = relax(c.glass, target, rate * dt)
  let ice = frozen(c)
  const change = (from: number, to: number, hours: number) => {
    const degreeHours = target * hours + (from - to) / rate
    ice = clamp(ice - gramsPerDegreeHour * degreeHours, c.water)
  }
  if (c.glass * next < 0) {
    const crossing = Math.log1p(-c.glass / target) / rate
    change(c.glass, 0, crossing)
    change(0, next, dt - crossing)
  } else change(c.glass, next, dt)
  c.glass = next
  c.frost = ice
  return ice
}

export function exchangeAir(s: State, c: Cabin, w: CabinWeather, p: Conditions, seconds: number): void {
  const dt = seconds / H
  const { volume, exchange } = p
  const temp = relax(c.temp, p.target, p.relax * dt)
  const pane = w.temp + (temp - w.temp) * (s.retrofit?.installed?.pane ? 0.74 : p.drive ? 0.66 : 0.36) + p.sun * 2
  if (seconds > 60 && c.glass * pane < 0) {
    for (let left = seconds; left > 0; left -= 60) exchangeAir(s, c, w, p, Math.min(left, 60))
    return
  }
  c.wind = w.wind || 0
  c.temp = temp
  const ice = changeGlass(c, pane, dt)
  const ceiling = density(c.temp)
  const surface = density(c.glass, c.temp)
  const limit = Math.min(ceiling, 0.65 * surface + 0.35 * ceiling)
  const steady = p.ambient + p.vapor / (volume * exchange)
  const start = Math.min(c.vapor, limit)
  const mixed = relax(start, steady, exchange * dt)
  const excess = Math.max(0, steady - limit)
  const wetHours =
    mixed > limit && excess > 0 ? Math.max(0, dt - Math.log1p((limit - start) / excess) / exchange) : 0
  const transfer = (c.vapor - start + wetHours * excess * exchange) * volume
  const room = volume * Math.max(0, Math.min(limit, surface) - mixed)
  const evaporation = Math.min(liquid(c), room * -Math.expm1(-dt * (c.glass < 0 ? 0.18 : 1.45)))
  const sublimation = Math.min(ice, Math.max(0, room * -Math.expm1(-dt * 0.18) - evaporation))
  const returned = evaporation + sublimation
  c.vapor = Math.max(minVapor, Math.min(limit, mixed) + returned / volume)
  c.water = Math.max(0, c.water - returned)
  c.frost = Math.min(c.water, ice - sublimation)
  deposit(c, transfer)
}

export function upholstery(
  s: State,
  c: Cabin,
  w: CabinWeather,
  p: Conditions,
  {
    mesh,
    part,
    packed,
    gear,
  }: {
    mesh: boolean
    part: Fabric
    packed: boolean
    gear?: { glass: number; trim: number }
  }
) {
  const rain = p.leak * w.precip
  const dampAir = clamp((humidity(c) - 72) / 28, 1)
  const runoff = (gear?.glass ?? 1) * clamp((liquid(c) - 32) / 88, 1) * (c.glass < 0 ? 0.38 : 1)
  if (!p.sleep) {
    const keep = Math.exp(-0.05 - 0.05 * p.exchange)
    c.frost = frozen(c) * keep
    c.water *= keep
  }
  const airing = 0.6 + 0.38 * p.exchange + 1.2 * p.sun + (p.drive ? 0.8 : 0)
  const dry = Math.max(0.12, 1 - humidity(c) / 108) * airing
  const soak = (gear?.trim ?? 1) * (1.1 * runoff + 0.23 * dampAir + 2.5 * rain) + (s.odor === 1 ? 1.4 : 0)
  c.trim = clamp(relax(c.trim, 0, 0.055 * dry) + soak * (1 - c.trim / 100))
  const wpad = s.wallPad
  if (wpad) {
    const sound = panel(wpad.sound),
      warm = panel(wpad.warm)
    const wick = (sound?.uptake ?? 0) + (warm?.uptake ?? 0)
    const drain = (sound?.drying ?? 1) * (warm?.drying ?? 1)
    const sheet = w.temp + (c.temp - w.temp) * (model(s) === 'insulated' ? 0.55 : 0.21)
    const condensation = clamp(c.vapor - density(sheet, c.temp), 3)
    const inflow = wick * (rain * 9 + condensation * 3.5)
    wpad.water = clamp(relax(wpad.water, 0, 0.094 * dry * drain) + inflow)
    if (wpad.water > 65) c.trim = clamp(c.trim + (wpad.water - 65) * 0.085)
  }
  if (!hasBed(s)) return
  const laid = openBed(s)
  const contact = (s.odor === 1 ? 1.3 : 0) + 0.009 * c.trim + 0.28 * runoff + 0.48 * rain
  const sleeper = p.sleep && laid ? 0.19 + 0.006 * wet(s) : 0
  const uptake = (0.18 * dampAir + contact * (mesh ? 0.23 : 1)) * (laid ? 1 : 0.19) + sleeper
  const drying = dry * (laid ? 0.11 : 0.035) * (mesh ? 1.36 : 1)
  if (s.linen) {
    const v = s.linen
    const update = (id: string | undefined, value: number, exposure: number, air: number) => {
      const item = piece(id)
      if (!item) return 0
      return clamp(
        relax(value, 0, drying * item.drying * air) +
          exposure * item.uptake * (1 - value / 100) * (packed && !laid ? 0.21 : 1)
      )
    }
    const quilt = piece(v.quilt)
    const escape = quilt ? quilt.permeability / (1 + 0.025 * quilt.cm) : 1
    const retained = sleeper * (1 - escape)
    v.top = update(v.quilt, v.top, uptake * (v.mattress ? 0.75 : 1) + retained, 0.59 + escape)
    v.base = update(
      v.mattress,
      v.base,
      uptake + 0.38 * contact * (laid ? 1 : 0.19) * (mesh ? 0.23 : 1),
      v.quilt ? 0.43 + 0.5 * escape : 1
    )
    c.bedding = Math.max(v.top, v.base)
    return
  }
  c.bedding = clamp(
    relax(c.bedding, 0, drying * part.drying) +
      uptake * part.uptake * (1 - c.bedding / 100) * (packed && !laid ? 0.21 : 1)
  )
}

export function connector(s: State, c: Cabin, w: CabinWeather, sleep: boolean, pouch: boolean) {
  const spray = outside(s) ? Math.min(15, w.precip * (s.labor === 'outside' ? 14 : 2.4)) : 0
  const sleeve = Math.max(0, wet(s) - 42) * 0.095
  const drips = sleep ? clamp((liquid(c) - 80) / 90, 1) * clamp((c.trim - 25) / 50, 1) * 4 : 0
  const exposure = (spray + sleeve + drips) * (pouch ? 0.12 : 1)
  const drying = exposure > 1 ? 0.026 : outside(s) ? 0.085 : sleep ? 0.055 : 0.2
  c.port = clamp(relax(c.port, 0, drying) + exposure)
  if (c.port >= 50) c.blocked = true
  if (c.port <= 12) c.blocked = false
  if (c.port >= 80) c.fault = true
}

export function readings(c: Humidity) {
  const gamma = Math.log((c.vapor * (273.15 + c.temp)) / (216.68 * 6.112))
  return {
    rh: humidity(c),
    dew: gamma < 0 ? (272.62 * gamma) / (22.46 - gamma) : (243.5 * gamma) / (17.67 - gamma),
  }
}

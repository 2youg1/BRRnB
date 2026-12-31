import { D, H, end } from './calendar.ts'

export type Channel =
  'temp' | 'feel' | 'wind' | 'gust' | 'rh' | 'precip' | 'pressure' | 'uv' | 'visibility' | 'dew'
export type Interval = readonly [low: number, high: number]
type Measurements = Readonly<Record<Channel, number>>
export type StationReading = Measurements & {
  at: number
  dir: string
  degrees: number
  sky: string
  trend: number
  shelter: string
  regime: string
  stationPressure: number
  cloud: number
}
export type WeatherReport = {
  at: number
  issued: number
  sky: string
  dir: string
  shelter: string
  regime: string
  ranges: Readonly<Record<Channel, Interval>>
}
type District = {
  elevation: number
  urban: number
  sea: number
  basin: number
  exposure: number
  shelter: string
}
type ColdSpell = { first: number; last: number }
type Observation = Pick<
  StationReading,
  'at' | 'temp' | 'wind' | 'dir' | 'rh' | 'trend' | 'pressure' | 'precip' | 'cloud' | 'visibility'
>
type Conditions = {
  station: District
  observed: Observation
  recent?: Pick<Observation, 'at' | 'temp'>
  notice: ColdSpell | null
  sunlight: (at: number) => number
  apparent: (temp: number, wind: number) => number
}

export const issueAt = (t: number) => Math.floor(t / (6 * H)) * (6 * H)
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n))
const cycle = (at: number) => Math.cos((((at % D) / H - 14) * Math.PI) / 12)
const band = (center: number, spread: number, min = -Infinity, max = Infinity): Interval => [
  clamp(Math.floor(center - spread), min, max),
  clamp(Math.ceil(center + spread), min, max),
]
const tenth = (value: number) => Math.round(value * 10) / 10

function coldWeight(at: number, notice: ColdSpell | null) {
  if (!notice) return 0
  const day = at / D + 1
  const distance = Math.min(day - notice.first, notice.last + 1 - day)
  return 0.65 * clamp(distance + 0.8) + 0.35 * clamp((distance + 4) / 6)
}

function normal(at: number, station: District, cold: number) {
  const night = (1 - cycle(at)) / 2
  const { elevation, sea, urban, basin } = station
  const local = urban * (0.5 + night) + sea * (2.4 * night - 0.7) - basin * night - 0.0065 * elevation
  const seasonal = 2 - 18 * Math.sin((Math.PI * at) / (125 * D))
  return seasonal + local - 18 * cold + (4 + 3.5 * cold) * cycle(at)
}

export function coldRange(station: District, near: boolean) {
  const highland = station.elevation >= 200
  if (!near) return highland ? '−48 至 −36°C' : '−45 至 −33°C'
  return highland ? '−52 至 −41°C' : '−49 至 −38°C'
}

export function dailyTemperatures(now: number, observed: number[], reports: WeatherReport[]) {
  const midnight = Math.floor(now / D) * D
  const days = [{ low: Math.floor(Math.min(...observed)), high: Math.ceil(Math.max(...observed)) }]
  for (const { at, ranges } of reports) {
    const day = Math.floor((at - midnight) / D)
    if (day === 0) continue
    const [low, high] = ranges.temp
    const prior = days[day]
    days[day] = prior ? { low: Math.min(prior.low, low), high: Math.max(prior.high, high) } : { low, high }
  }
  return { days, issued: days.length > 1 ? reports[0].issued : undefined }
}

function skyDescription(wet: number, hours: number, cold: number, wind: number, fog: boolean) {
  const sky = fog
    ? '局地或有雾'
    : hours > 18
      ? '云量多变'
      : wet > 0.57
        ? '或有雨雪'
        : wet > 0.26
          ? '多云'
          : '晴间多云'
  const regime = cold > 0.6 ? '寒潮影响' : wind > 7 ? '风力偏强' : hours > 36 ? '天气趋势' : '短时预报'
  return { sky, regime }
}

export function createReport({ station, observed, recent, notice, sunlight, apparent }: Conditions) {
  const { at: issued } = observed
  const residual = (point: Pick<Observation, 'at' | 'temp'>) =>
    point.temp - normal(point.at, station, coldWeight(point.at, notice))
  const offset = residual(observed)
  const change = recent ? clamp(offset - residual(recent), -3, 3) : 0
  const breeze = (light: number) => station.exposure * (2.55 + 1.6 * light)
  const windChange = observed.wind - breeze(sunlight(issued))
  const saturated = clamp((observed.rh - 75) / 25)
  const cloud = observed.cloud / 100
  const falling = clamp(-observed.trend / 4)
  const wetNow = clamp(0.5 * cloud + 0.2 * saturated + 0.45 * falling + 0.45 * observed.precip)

  function estimate(at: number): WeatherReport {
    const hours = (at - issued) / H
    const soon = Math.exp(-hours / 8)
    const spread = 1 - Math.exp(-hours / 32)
    const cold = coldWeight(at, notice)
    const light = sunlight(at)
    const night = (1 - cycle(at)) / 2
    const mean = normal(at, station, cold)
    const center =
      mean + offset * Math.exp(-hours / 36) + change * Math.min(2.5, hours / 3) * Math.exp(-hours / 12)
    const temp = band(center, 0.35 + 4.1 * spread + cold * (0.95 + 1.6 * spread))
    const wet = wetNow * soon + 0.32 * (1 - soon)
    const speed = Math.max(0, breeze(light) + soon * windChange + 1.8 * wet * station.exposure)
    const wind = band(speed, station.exposure * (1.2 + spread + 1.6 * wet), 0)
    const gust: Interval = [Math.floor(wind[0] * 1.25), Math.ceil(wind[1] * 1.55 + 1)]
    const feel: Interval = [Math.floor(apparent(temp[0], wind[1])), Math.ceil(apparent(temp[1], wind[0]))]
    const humid = 56 + 16 * night + 8 * station.sea + 16 * station.basin * night + 10 * wet
    const rh = band(soon * observed.rh + (1 - soon) * humid, 10 + 11 * spread, 20, 100)
    const dew: Interval = [Math.floor(temp[0] - (100 - rh[0]) / 5), Math.ceil(temp[1] - (100 - rh[1]) / 9)]
    const pressure = band(
      (1019 - 0.25 * mean) * (1 - soon) + (observed.pressure + clamp(observed.trend, -5, 5)) * soon,
      2 + 5 * spread + 2 * wet
    )
    const sun = 10 * light * light * (1 + station.elevation / 10000)
    const cover = cloud * soon + 0.5 * (1 - soon)
    const uv: Interval = [
      tenth(sun * (1 - 0.76 * clamp(cover + 0.35) ** 2)),
      tenth(sun * (1 - 0.76 * clamp(cover - 0.35) ** 2)),
    ]
    const precip: Interval = [0, tenth(wet * 1.8 + Math.min(1, observed.precip) * soon)]
    const fog = station.basin > 0.4 && rh[1] >= 95 && wind[0] <= 2
    const clear = 1 / (0.027 + 0.031 * cover + 0.016 * station.urban)
    const visibility = band(
      soon * observed.visibility + (1 - soon) * clear * (1 - 0.13 * wet),
      6 + 4 * spread + (fog ? 8 : 0),
      0.5,
      35
    )
    return {
      at,
      issued,
      dir: hours <= 9 ? observed.dir : '风向不定',
      shelter: station.shelter,
      ...skyDescription(wet, hours, cold, speed, fog),
      ranges: { temp, feel, wind, gust, rh, pressure, uv, dew, precip, visibility },
    }
  }
  function points(now: number, density: number) {
    if (density !== 1 && density !== 2) return []
    const step = density === 1 ? 6 * H : 3 * H
    const until = Math.min(end, (Math.floor(now / D) + (density === 1 ? 2 : 4)) * D)
    const results = []
    for (let t = (Math.floor(now / step) + 1) * step; t < until; t += step) results.push(estimate(t))
    return results
  }
  return { issued, estimate, points }
}

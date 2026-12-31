import {
  createReport,
  issueAt,
  coldRange,
  dailyTemperatures,
  type StationReading,
  type WeatherReport,
} from './weather-report.ts'
import { D, H, end as limit } from './calendar.ts'
import type { WorldState as State, SeedApi } from './state'

export type Forecast = {
  high: number
  low: number
  sky: string
  storm: boolean
  washClosed: boolean
  coldest: number
}
export type Weather = StationReading & Pick<Forecast, 'sky' | 'storm' | 'high' | 'low'> & { elevation: number }
type Station = {
  day(s: { t: number }): number
  minute(s: { t: number }): number
  forecast(s: State, d: number): Forecast
  seedAt: SeedApi['at']
}
type Dependencies = {
  weather(s: State, t: number, z: number): StationReading
  outlook(s: State, tier: number): WeatherReport[]
  publicSpell(s: State): { first: number; last: number } | null
}
type Profile = ReturnType<typeof dayProfile>

const rad = Math.PI / 180
const { sin, cos, exp } = Math
const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi))
const round = (x: number) => (Math.round(10 * x) || 0) / 10
const ease = (x: number) => (1 - cos(Math.PI * clamp(x))) / 2
const mix = (a: number, b: number, f: number) => a + (b - a) * f
const bell = (x: number, width: number) => ease(1 - Math.abs(x) / width)
const compass = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风']
const districts = (
  [
    [26, 0.78, 0.14, 0.66, 0.04, -0.3, '厂墙挡风，门洞穿堂'],
    [5, 1.06, 0.88, 0.18, 0.35, -0.1, '渔排临海，堤顶迎风'],
    [9, 0.44, 0.12, 0.49, 1, 0.1, '河巷风小，低处易起雾'],
    [33, 0.81, 0.08, 1, 0.05, 0.4, '楼群蓄热，街口阵风'],
    [42, 1.01, 0.05, 0.42, 0.07, 0.55, '高架下方有横风'],
    [17, 0.94, 0.07, 0.12, 0.3, 0.35, '货场开阔，夜里散热快'],
    [7, 1.19, 0.72, 0.21, 0.09, -0.6, '船坞朝北，海风直入'],
    [36, 1.38, 1, 0, 0.03, -0.45, '岬角三面临海，无处挡风'],
    [148, 0.61, 0.02, 0.33, 0.69, -0.25, '山谷背风，冷空气下沉'],
    [288, 1.14, 0.01, 0.21, 0.03, -0.5, '山脊高处，迎风坡偏冷'],
    [53, 1.12, 0.03, 0.08, 0.36, 0.65, '跑道平坦，少有遮蔽'],
    [12, 0.93, 0.63, 0.38, 0.15, 0.5, '滨湾步道，海风带湿气'],
    [251, 1.11, 0, 0.23, 0.06, -0.52, '山口月台，冷风沿铁轨下行'],
    [6, 0.89, 0.76, 0.16, 0.28, -0.19, '筒仓背风，栈桥湿滑'],
    [37, 0.47, 0.03, 0.78, 0.64, 0.14, '院落挡风，背阴巷积冷'],
    [19, 0.84, 0.09, 0.97, 0.36, 0.34, '楼群临江，堤上横风'],
    [66, 1.08, 0, 0.27, 0.14, 0.58, '环道开阔，站棚两头透风'],
    [23, 0.98, 0.03, 0.11, 0.49, 0.22, '道岔低洼，雾贴着枕木'],
    [4, 1.32, 0.98, 0.13, 0.03, -0.59, '船台向海，风卷着雪粒'],
    [59, 0.77, 0.8, 0.22, 0.15, -0.37, '半岛背坡，海雾贴岸'],
    [118, 0.56, 0, 0.53, 0.52, -0.12, '校舍沿坡，墙根避风'],
    [462, 1.23, 0, 0, 0, -0.57, '高坡果园，无遮无挡'],
    [44, 1.06, 0.07, 0.26, 0.23, 0.61, '货坪连着跑道，穿堂风急'],
    [21, 0.7, 0.44, 0.6, 0.11, 0.46, '展馆背街，巷尾通海'],
  ] as const
).map(([elevation, exposure, sea, urban, basin, lag, shelter]) => ({
  elevation,
  exposure,
  sea,
  urban,
  basin,
  lag,
  shelter,
}))

function sunlight(seconds: number) {
  const h = (seconds % D) / H
  const g = (2 * Math.PI * (315 + seconds / D - 0.5)) / 365
  const offset =
    229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g))
  const decl =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g)
  const latitude = 36 * rad
  return Math.max(
    0,
    sin(latitude) * sin(decl) + cos(latitude) * cos(decl) * cos((15 * h + offset / 4 - 180) * rad)
  )
}

function apparent(temp: number, wind: number) {
  const mph = wind / 0.44704
  if (temp >= 10 || mph <= 3) return temp
  const f = temp * 1.8 + 32
  const chill = (35.74 + 0.6215 * f + (0.4275 * f - 35.75) * mph ** 0.16 - 32) / 1.8
  return mix(temp, Math.min(temp, chill), ease((mph - 3) / 2) * ease(10 - temp))
}

function dayProfile(s: State, api: Station, d: number) {
  const day = clamp(d, 1, 100)
  const daily = api.forecast(s, day)
  const word = api.seedAt(s.seed, day, 'weather.profile')
  const phase = (word >>> 24) / 255
  const amplitude = ((word >>> 16) & 255) / 255
  const skew = ((word >>> 8) & 255) / 255
  const wet = daily.storm ? 1 : daily.sky === '小雪' ? 0.49 : 0
  const cover = wet ? 0.81 : daily.sky === '多云' ? 0.54 : 0.12
  return {
    high: daily.high,
    low: daily.low,
    sky: daily.sky,
    storm: daily.storm,
    wet,
    peak: 7.5 + 9 * phase,
    strength: 0.78 + 0.4 * amplitude,
    cloud: cover + 0.12 * (amplitude - 0.5),
    bearing: -65 + 94 * skew + 52 * wet,
    pressure: 1021 - 0.28 * daily.high - 4 * cover + 4 * (skew - 0.5),
    gradient: 0.55 + 0.72 * amplitude + 0.63 * wet,
  }
}

function passage(today: Profile, h: number, lag: number) {
  const x = h - today.peak - lag
  const core = bell(x, 6.5)
  const wake = bell(x - 2, 4.8)
  const depth = today.wet * today.strength
  return {
    x,
    core: core * depth,
    wake: wake * depth,
    pressure: depth * (-10 * core + 2 * bell(x - 4, 2.8)),
    band: depth * (0.81 * bell(x + 0.6, 4.2) + 0.35 * bell(x + 3.7, 2.2) + 0.27 * wake),
  }
}

function layers(previous: Profile, today: Profile, next: Profile, h: number, lag: number) {
  const a = h < 12 ? previous : today
  const b = h < 12 ? today : next
  const f = ease(h < 12 ? (h + 12) / 24 : (h - 12) / 24)
  const blend = (key: 'pressure' | 'cloud' | 'gradient' | 'bearing') => mix(a[key], b[key], f)
  const front = passage(today, h, lag)
  const pressure = blend('pressure') + front.pressure + 0.44 * cos(((h - 10) * Math.PI) / 6)
  return {
    x: front.x,
    core: front.core,
    wake: front.wake,
    band: front.band,
    pressure,
    cloud: blend('cloud'),
    gradient: blend('gradient'),
    bearing: blend('bearing'),
  }
}

function at(s: State, api: Station, seconds = s.t, zone = s.loc): Weather {
  const t = clamp(seconds, 0, limit - 1)
  const place = districts[zone] || districts[0]
  const { elevation, exposure, sea, urban, basin, lag, shelter } = place
  const stamp = { t }
  const d = api.day(stamp)
  const h = api.minute(stamp) / 60 + (t % 60) / H
  const prev = dayProfile(s, api, d - 1)
  const today = dayProfile(s, api, d)
  const next = dayProfile(s, api, d + 1)
  const { high, low, sky, storm } = today
  const { x, pressure, band, core, wake, gradient, bearing, cloud: cover } = layers(prev, today, next, h, lag)
  const past = h >= 3 ? layers(prev, today, next, h - 3, lag) : layers(prev, prev, today, h + 21, lag)
  const trend = round(round(pressure) - round(past.pressure))
  const cloud = clamp(cover + 0.42 * core + 0.17 * band + 0.055 * sin((h * Math.PI) / 3 + lag))
  const light = sunlight(t)
  const night = (1 + cos(((h - 2) * Math.PI) / 12)) / 2
  const thaw = low <= -47 ? 3 : 2
  const baseline =
    h < 2
      ? mix(prev.high, low, ease((h + 10) / 12))
      : h < 14
        ? mix(low, high, ease((h - thaw) / (14 - thaw)))
        : mix(high, next.low, ease((h - 14) / 12))
  const local =
    -0.0065 * elevation +
    urban * (0.45 + 1.08 * night) +
    sea * (2.45 * night - 0.75) -
    1.55 * basin * night * (1 - cloud)
  const temp = Math.max(h >= 2 && h < thaw ? -50 : -49.9, baseline + local)
  const angle = bearing + 12 * sin((h * Math.PI) / 6 + lag) + 33 * core - 81 * wake + 23 * sea * light
  const degrees = (Math.round(angle) + 360) % 360
  const dir = compass[Math.round(degrees / 45) % 8]
  const headwind = Math.max(0, cos(angle * rad))
  const baseWind =
    2.35 * gradient + 1.5 * light + 2.4 * core + 3.8 * wake + 0.29 * Math.abs(pressure - past.pressure)
  const wind = baseWind * exposure * (0.95 + 0.13 * headwind + 0.06 * sin((h * Math.PI) / 2 + lag))
  const gust = round(wind * (1.32 + 0.11 * urban + 0.12 * wake + 0.06 * cos((h * Math.PI) / 1.5 + lag)) + 0.45)
  const precip = round(band * (today.storm ? 1.65 : 0.94) * (1 + 0.19 * sea + 0.0004 * elevation))
  const rh = clamp(
    45 + 26 * cloud + 16 * night + 9 * sea + basin * night * (21 - 6 * cloud) + 16 * band - 2.3 * local,
    24,
    100
  )
  const gamma = Math.log(rh / 100) + (17.67 * temp) / (243.5 + temp)
  const dew = Math.min(temp, (243.5 * gamma) / (17.67 - gamma))
  const fog = ease(1 - (temp - dew) / 2) * ease(1 - wind / 4) * (0.25 + 0.75 * basin)
  const visibility = round(
    1 /
      (0.027 +
        0.031 * cloud +
        0.016 * urban +
        1.2 * fog +
        (0.52 + 0.89 * (1 - today.wet)) * band +
        0.11 * core * wind)
  )
  const uv = round(10 * light ** 2 * (1 - 0.76 * cloud ** 2) * (1 + elevation / 10000))
  const stationPressure = round(
    pressure * exp((-9.80665 * elevation) / (287.05 * (273.15 + temp + 0.00325 * elevation)))
  )
  const regime =
    fog > 0.35
      ? '低处起雾'
      : storm
        ? x < 0
          ? '冻雨锋前'
          : x < 5
            ? '锋后转' + dir
            : '冷空气过境'
        : today.wet
          ? band > 0.12
            ? temp > 2
              ? '降水带过境'
              : '雪带过境'
            : '层云低垂'
          : sky === '多云'
            ? '云层过境'
            : light
              ? '晴空日照'
              : '晴夜降温'
  return {
    at: t,
    temp: round(temp),
    feel: round(apparent(temp, wind)),
    wind: round(wind),
    dir,
    degrees,
    gust,
    rh: Math.round(rh),
    pressure: round(pressure),
    trend,
    uv,
    dew: round(dew),
    precip,
    visibility,
    sky,
    storm,
    high,
    low,
    shelter,
    elevation,
    stationPressure,
    cloud: Math.round(100 * cloud),
    regime,
  }
}

export function createClimate(deps: Dependencies) {
  function report(s: State, observe = (t: number) => deps.weather(s, t, s.loc)) {
    const issued = issueAt(s.t)
    const observed = observe(issued)
    const previous = issued < 3 * H ? null : observe(issued - 3 * H)
    return createReport({
      station: districts[s.loc],
      observed,
      recent: previous ? { at: previous.at, temp: previous.temp } : undefined,
      notice: deps.publicSpell({ ...s, t: issued }),
      sunlight,
      apparent,
    })
  }
  function outlook(s: State, api: Station, tier: number) {
    if (tier !== 1 && tier !== 2) return []
    return report(s, (t) => at(s, api, t)).points(s.t, tier)
  }
  function days(s: State, tier: number, current: Pick<Weather, 'temp'>) {
    const observed = [current.temp]
    for (let t = Math.floor(s.t / D) * D; t < s.t; t += H) observed.push(deps.weather(s, t, s.loc).temp)
    return dailyTemperatures(s.t, observed, tier === 3 ? deps.outlook(s, 2) : [])
  }
  function warning(zone: number, near: boolean) {
    const district = districts[zone]
    return { shelter: district.shelter, range: coldRange(district, near) }
  }

  return { at, outlook, report, days, warning, urban: (zone: number) => districts[zone]?.urban ?? 0 }
}
export type ClimateApi = ReturnType<typeof createClimate>

import { day as dayOf, D, H, date } from './calendar.ts'
import type { SeedApi, WorldState } from './state'
type State = Pick<WorldState, 't' | 'loc' | 'seed' | 'scenario'>
type Kind = 'heat' | 'freight'
type Interruption = {
  type: Kind
  zones: number[]
  start: number
  end: number
  level: number
  lead: string
  reason: string
}
type Grid = Readonly<
  Record<
    'demand' | 'power' | 'industry' | 'water' | 'signal' | 'rail' | 'road' | 'fuel' | 'essentials' | 'heatSupply',
    number
  >
>
type Book = { days: Grid[][]; heat?: Interruption[]; freight?: Interruption[] }
type Links = { pair: number; depot: number; rail: number; peers: readonly number[] }
type Dependencies = {
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    forecast(s: State, d: number): { storm: boolean; sky: string; low: number; coldest: number }
    weather(s: State, at: number, z: number): { temp: number; wind: number; gust: number }
    seedAt: SeedApi['at']
  }
  network(storm: boolean): readonly (readonly { min: number; bridge: boolean; via: string }[])[]
}

export function createDisruption(deps: Dependencies) {
  const trunks = [
    '北岸锅炉房',
    '渔港换热站',
    '里巷支网',
    '新湾东线',
    '东站回水管',
    '货场支线',
    '北海工业线',
    '半岛支管',
    '西山二线',
    '山麓加压站',
    '空港热站',
    '南湾支网',
  ]
  const depots = [0, 1, 5, 9, 12, 13, 17, 18, 21]
  const routes = [
    [0, 12, 13],
    [1, 7, 13],
    [2, 14, 8],
    [3, 15, 4],
    [4, 16, 10],
    [5, 17, 16],
    [6, 18, 19],
    [7, 19, 18],
    [8, 20, 11],
    [9, 21, 20],
    [10, 22, 23],
    [11, 23, 22],
  ]
  const cache = new Map<string, Book>()
  const heatTitle = ['', '回水偏凉', '换热站抢修']
  const cargoTitle = ['', '补给车减班', '支线停发']
  const mode = (type: Kind) => (type === 'heat' ? heatTitle : cargoTitle)
  const street = (z: number) => deps.W.zones[z][0]
  const stamp = (d: number) => date((d - 1) * D).md
  function choose(s: State, d: number, type: Kind, blocked: number) {
    const f = deps.W.forecast(s, d),
      heat = type === 'heat'
    const road = deps.network(f.storm)
    const severe = f.low <= -36
    const reserve = [2, 7, 8, 10]
    const candidates = []
    for (let i = 0; i < 12; i++) {
      if (blocked === i || (heat && severe && d < f.coldest && !reserve.includes(i))) continue
      const zones = heat ? [i, i + 12] : routes[i]
      const z = zones[zones.length - 1]
      const source = depots.filter((n) => !zones.includes(n)).sort((a, b) => road[a][z].min - road[b][z].min)[0]
      const link = road[source][z]
      const wx = deps.W.weather(s, (d - 1) * D + 5 * H, z)
      const strain = heat
        ? Math.max(0, -wx.temp - 13) + wx.wind * 0.85
        : Math.min(85, link.min) * 0.34 + wx.gust * 0.75 + (link.bridge ? 15 : 0)
      const draw = deps.W.seedAt(s.seed, (heat ? 859000 : 862500) + d * 20 + i, 'grid.zone', type, d, i)
      candidates.push({ i, zones, source, link, wx, score: strain + (draw % 37) })
    }
    return candidates.sort((a, b) => b.score - a.score)[0]
  }
  function calendar(s: State, type: Kind) {
    const heat = type === 'heat'
    const peak = deps.W.forecast(s, 1).coldest
    const forced = heat ? [peak - 2, peak + 2] : [peak - 4, peak]
    let blocked = -1,
      clear = 1
    const rows = []
    for (let d = 10; d <= 98; d++) {
      const f = deps.W.forecast(s, d)
      const must = forced.includes(d)
      const draw = deps.W.seedAt(s.seed, (heat ? 865000 : 866000) + d, 'grid.date', type, d)
      if (!must) {
        if (d < clear || forced.some((v) => Math.abs(d - v) < 5)) continue
        const wet = f.storm ? 18 : f.sky === '小雪' ? 8 : 0
        const chance = Math.max(0, -f.low - 14) * (heat ? 3 : 4) + wet
        if (f.low > -15 || draw % 100 >= chance) continue
      }
      const { i, zones, source, link, wx } = choose(s, d, type, blocked)
      blocked = i
      const key = heat ? trunks[i] : street(source) + '发往' + street(zones[zones.length - 1]) + '的班车'
      const severe = f.low <= -36 || (f.storm && (wx.gust >= 9 || f.low <= -22))
      const length = 1 + (((draw >>> 8) + (severe ? 1 : 0)) % 3)
      const start = d,
        end = d + length - 1
      const level = severe ? 2 : 1
      const lead = heat
        ? trunks[i] + '在调低回水压力，明晚屋里可能偏冷。'
        : street(source) + '仓提前收掉了明天的加车牌，柜台可能断档。'
      const cause = f.storm ? '冻雨' : wx.gust >= 10 ? '横风' : f.sky === '小雪' ? '积雪' : '低温'
      const road = link.via.split(' › ')[0]
      const reason = heat
        ? key + '受' + cause + '影响，' + (severe ? '抢修，夜里要补热' : '末端水温下降') + '。'
        : key + '因' + cause + '在' + road + (severe ? '停发，柜台卖现货。' : '压班，补货顺延。')
      rows.push({ type, zones, start, end, level, lead, reason })
      clear = end + 3
    }
    return rows
  }
  function book(s: State) {
    const id = s.seed + '/' + s.scenario
    const cached = cache.get(id)
    if (cached) return cached
    if (cache.size >= 16) {
      const first = cache.keys().next()
      if (!first.done) cache.delete(first.value)
    }
    const rows: Book = { days: [deps.W.zones.map(() => base)] }
    cache.set(id, rows)
    return rows
  }
  const events = (s: State, type: Kind) => (book(s)[type] ??= calendar(s, type))
  const quiet = Object.freeze({ level: 0, reason: '', lead: '', recovering: false, start: 0, end: 0, days: 0 })
  function status(s: State, z: number, d: number, type: Kind) {
    if (d < 9 || d > 100) return quiet
    const list = events(s, type)
    const p = list.find((e) => e.start <= d + 1 && d <= e.end + 1 && e.zones.includes(z))
    if (!p) return quiet
    const active = p.start <= d && d <= p.end
    const level = active ? (p.start === d ? p.level : 1) : 0
    const recovering = d === p.end + 1
    const lead = recovering
      ? list.find((e) => e.start === d + 1 && e.zones.includes(z))?.lead || ''
      : d + 1 === p.start
        ? p.lead
        : ''
    const reason = active
      ? d === p.start
        ? p.reason
        : type === 'heat'
          ? '管网还在升温，夜里供暖偏弱。'
          : '补给车减班，余货还在涨价。'
      : recovering
        ? type === 'heat'
          ? '供热已恢复。'
          : '支线复开，先前的车仍按原单到货。'
        : ''
    return { level, reason, lead, recovering, start: p.start, end: p.end, days: active ? p.end - d + 1 : 0 }
  }
  const heat = (s: State, z = s.loc, d = dayOf(s)) => status(s, z, d, 'heat')
  const freight = (s: State, z = s.loc, d = dayOf(s)) => status(s, z, d, 'freight')
  const clamp = (x: number, min = 0) => Math.max(min, Math.min(1, x))
  const base = Object.freeze({
    demand: 0.18,
    power: 1,
    industry: 1,
    water: 1,
    signal: 1,
    rail: 1,
    road: 1,
    fuel: 1,
    essentials: 1,
    heatSupply: 1,
  })
  const map: Links[] = []
  const stations = [4, 5, 12, 13, 17]
  function links(z: number) {
    if (map[z]) return map[z]
    const distance = deps.network(false)[z]
    const nearest = (ids: number[]) =>
      ids.filter((i) => i !== z).sort((a, b) => distance[a].min - distance[b].min || a - b)
    const pair = (z + 12) % 24
    const depot = nearest(depots)[0]
    const rail = nearest(stations)[0]
    const peers = Object.freeze(nearest(deps.W.zones.map((_, i) => i)).slice(0, 3))
    return (map[z] = Object.freeze({ pair, depot, rail, peers }))
  }
  function forecastDay(s: State, d: number, last: readonly Grid[]) {
    const f = deps.W.forecast(s, d)
    const routes = deps.network(f.storm)
    return deps.W.zones.map((_, z) => {
      const node = links(z)
      const before = last[z]
      const mate = last[node.pair]
      const neighbors = node.peers.reduce((sum, j) => sum + last[j].power, 0) / node.peers.length
      const line = routes[node.depot][z]
      const wx = deps.W.weather(s, (d - 1) * D + 5 * H, z)
      const wind = clamp((wx.gust - 3) / 9)
      const cold = clamp((-wx.temp - 7) / 35)
      const demand = clamp(0.72 * (0.15 + 0.78 * cold + 0.1 * wind) + 0.28 * before.demand)
      const load = clamp((demand - 0.42) / 0.58)
      const outage = heat(s, z, d).level / 2
      const jam = freight(s, z, d).level / 2
      const station = stations.includes(z)
      const store = depots.includes(z)
      const buffer = ((deps.W.seedAt(s.seed, 931001 + z, 'grid.reserve') % 15) - 7) / 100
      const draw = load * (0.3 - buffer + (station ? 0.025 : 0)) + 0.08 * outage
      const power = clamp(
        1 - draw - 0.4 * (1 - before.fuel) - 0.12 * (1 - mate.power) - 0.09 * (1 - neighbors),
        0.28
      )
      const loss = 1 - power
      const heatSupply = clamp(1 - 0.43 * loss - 0.4 * (1 - before.fuel) - 0.36 * outage - 0.06 * load, 0.21)
      const industry = clamp(1 - 0.95 * loss - 0.15 * load - 0.08 * (1 - before.industry), 0.24)
      const water = clamp(1 - 0.58 * loss - 0.12 * load - 0.09 * outage - 0.08 * (1 - before.water), 0.32)
      const signal = clamp(1 - 0.46 * loss - 0.16 * (1 - before.power) - 0.05 * load, 0.42)
      const snow = f.storm ? 0.17 : f.sky === '小雪' ? 0.06 : 0
      const rail = clamp(
        1 -
          0.19 * load -
          0.15 * wind * load -
          0.34 * loss -
          snow * 0.7 -
          0.14 * jam -
          0.07 * (1 - last[node.rail].rail),
        0.27
      )
      const road = clamp(1 - (0.33 + 0.14 * wind) * load - snow - 0.26 * jam - (line.bridge ? 0.1 : 0), 0.21)
      const railDelivery = Math.min(rail, last[node.rail].rail)
      const roadDelivery = Math.min(road, last[node.depot].road)
      const change =
        0.27 * railDelivery + 0.18 * roadDelivery + (store ? 0.024 : 0) - 0.19 - (0.18 - buffer * 0.55) * load
      const fuel = clamp(before.fuel + Math.min(0.15, change), 0.22)
      const intake = 0.56 * industry + 0.25 * last[node.depot].industry + 0.19 * rail
      const essentials = clamp(0.66 * before.essentials + 0.34 * intake - 0.042 * load, 0.23)
      const values = { demand, power, industry, water, signal, rail, road, fuel, essentials, heatSupply }
      for (const key of Object.keys(values) as (keyof Grid)[]) values[key] = Math.round(values[key] * 1000) / 1000
      return Object.freeze(values)
    })
  }
  function grid(s: State, z = s.loc, d = dayOf(s)) {
    const day = Math.max(1, Math.min(100, Math.trunc(d)))
    if (!Number.isFinite(day) || !Number.isInteger(z) || z < 0 || z >= 24) return base
    const { days } = book(s)
    while (days.length <= day) days.push(forecastDay(s, days.length, days[days.length - 1]))
    return days[day][z]
  }
  function report(s: State, tier = 0, z = s.loc) {
    const d = dayOf(s)
    tier = Number.isInteger(tier) ? Math.max(0, Math.min(3, tier)) : 0
    if (tier < 2 || !deps.W.zones[z]) z = s.loc
    const horizon = tier >= 3 ? 4 : tier >= 1 ? 2 : 1
    const rows = []
    for (const type of ['heat', 'freight'] as const) {
      for (const p of events(s, type)) {
        if (d > p.end || p.start > d + horizon) continue
        const day = Math.max(d, p.start)
        for (const zone of p.zones) {
          if (tier < 2 && zone !== z) continue
          const news = status(s, zone, day, type)
          const early = day > d && tier < 1
          const title =
            street(zone) +
            ' · ' +
            (day > d && !early ? '预计' : '') +
            (early ? (type === 'heat' ? '热站调压' : '加车牌收走了') : mode(type)[news.level])
          const estimate =
            tier < 2 || p.end > d + horizon
              ? ''
              : day === p.end
                ? ' 预计当日处置。'
                : ' 预计到 ' + stamp(p.end) + '。'
          const text = early ? p.lead : news.reason + estimate
          rows.push({ type, zone, day, level: early ? 0 : news.level, title, text })
        }
      }
    }
    return rows.sort(
      (a, b) =>
        Number(b.zone === z) - Number(a.zone === z) || a.day - b.day || b.level - a.level || a.zone - b.zone
    )
  }
  return Object.freeze({ heat, freight, report, grid, links, project: forecastDay })
}
export type DisruptionApi = ReturnType<typeof createDisruption>

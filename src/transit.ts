import type { Motion } from './clock'
import { clock, D, day, end } from './calendar.ts'
import { assertRule } from './rejection.ts'
import type { SeedApi, WorldState } from './state'
import type { JourneyRecord } from './driving'
type Foot = {
  key: 'road' | 'stroll' | 'recover' | 'return' | 'home' | 'cross'
  min: number
  parts: number
  step: number
  lane: number
  clear: boolean
  progress?: number
  side?: number
}
type Base = {
  from: number
  to: number
  started: number
  serial: number
  pace: number
  hint: string
  at?: number
  foot?: Foot
  phase: 'street' | 'ride' | 'stop' | 'reader' | 'doors' | 'lost'
  detour?: number
  which?: string
  hall?: number
}
type Stroll = Base & { kind: 'stroll'; which: string }
type Walk = Base & { kind: 'hold'; detour: number }
type Bus = Base & {
  kind: 'bus'
  plan: number
  run: 'main' | 'home' | 'return'
  at: number
  side: number
  reached: boolean
  ride: number
  price: number
  cursor: number
  bell: boolean
  ridden: number
  receipts: string[]
  shuttle?: { stop: string; depart: number }
  delay?: string
  main?: string
  paid?: string
  over?: true
  station?: string
  lost?: 'miss' | 'wrong'
  lostZone?: number
  homeZone?: number
  returnMin?: number
}
type ServiceQuery = Pick<
  Bus,
  | 'from'
  | 'to'
  | 'started'
  | 'ride'
  | 'price'
  | 'plan'
  | 'at'
  | 'run'
  | 'side'
  | 'shuttle'
  | 'lost'
  | 'station'
  | 'lostZone'
  | 'homeZone'
> & { reached?: boolean }
export type TransitShift = Stroll | Walk | Bus
interface State extends WorldState {
  transitShift?: TransitShift
  journey?: JourneyRecord
  parking?: WorldState['parking'] & { zone: number }
  transit?: boolean
  walking?: string
  workZone?: number
}
type Road = {
  min: number
  km: number
  via: string
  bridge: boolean
  walk?: boolean
  shuttle?: { stop: string; depart: number; walk: number; ride: number; wait: number }
}
type Grid = readonly (readonly Road[])[]
type Value = string | number | null | undefined
type Actions = {
  assert(ok: unknown, message: string): asserts ok
  index(v: Value): number
  note(s: State, name: string, text: string): void
  timed(s: State, field: 'travelMinutes', min: number, load?: Motion): void
  advance(s: State, min: number, tag?: string, load?: Motion): void
  pay(s: State, name: string, amount: number): void
}
type Dependencies = {
  W: {
    zones: readonly (readonly [string, unknown, number, ...unknown[]])[]
    forecast(s: State): { storm: boolean }
    weather(s: State, t: number, z: number): { temp: number; storm: boolean; visibility: number; gust: number }
    delayFor(s: State, key: string): { key: string } | null | undefined
    issues(s: State): { key: string; title: string; delay?: number }[]
  }
  network(storm: boolean): Grid
  Shangnanze: {
    streets: readonly (readonly string[])[]
    itinerary(grid: Grid, from: number, to: number): number[]
  }
  WorldSeed: Pick<SeedApi, 'stream'>
  Pressures: { has(s: State, key: string): boolean }
  Streetside: {
    plan(s: State, key: string): { min: number; loop: false | [number, string, string]; label: string }
    finish(s: State, u: Stroll, cold: boolean, api: Actions): void
    begin(s: State, u: Stroll): void
  }
  Garage: { model(s: State): string }
  Parking: { arrive(s: State, z: number, api: Actions): void }
  Frost: { canShelter(s: State): boolean; impaired(s: State): boolean; summary(s: State): string }
  Hydration: { gate(s: State, n: number): unknown }
  Metabolism: { sip(s: State, n: number): void }
}
function active(s: State) {
  assertRule(s.transitShift)
  return s.transitShift
}
function bus(s: State) {
  const u = active(s)
  assertRule(u.kind === 'bus')
  return u
}
function walking(u: TransitShift) {
  assertRule(u.foot)
  return u.foot
}
function present<T>(v: T | undefined) {
  assertRule(v !== undefined)
  return v
}

export function createTransit(deps: Dependencies) {
  const zone = (z: number) => deps.W.zones[z][0]
  const street = (z: number, i: number) => deps.Shangnanze.streets[z][i % 6]
  const int = (n: number | undefined, a: number, b: number) =>
    n !== undefined && Number.isSafeInteger(n) && n >= a && n <= b
  const startState = (s: State, u: Pick<Base, 'started'>) => ({ ...s, t: u.started, journey: undefined })
  const roads = (s: State, u: Pick<Base, 'started'>) => deps.network(deps.W.forecast(startState(s, u)).storm)
  const path = (s: State, u: Pick<Base, 'from' | 'to' | 'started'>) =>
    deps.Shangnanze.itinerary(roads(s, u), u.from, u.to)
  const half = (_s: State, u: ServiceQuery) =>
    Math.ceil((u.lost === 'wrong' ? 3 : u.shuttle && !u.plan ? 5 : u.price) / 2)
  const id = (z: number, n: number) => 11 + 24 * Math.min(z, n) + Math.max(z, n)
  const via = (list: number[], grid: Grid) => list.slice(1).reduce((m, z, i) => m + grid[list[i]][z].min, 0)
  function options(s: State, u: ServiceQuery = bus(s)) {
    const grid = roads(s, u),
      direct = path(s, u),
      last = direct.length - 1
    const base = grid[u.from][u.to].min
    const route = (list: number[], change: number, express = false) => ({
      list,
      change,
      express,
      min: via(list, grid) - base + u.ride + (express ? 0 : 6),
      fare: express ? 5 : u.price,
    })
    const regular = route(direct, Math.ceil(last / 2))
    if (u.shuttle) return [route(direct, last, true), regular]
    if (last > 2) return [regular, route(direct, regular.change === 1 ? last - 1 : 1)]
    let alternate
    for (const n of deps.W.zones.keys()) {
      if (direct.includes(n)) continue
      const left = deps.Shangnanze.itinerary(grid, u.from, n),
        right = deps.Shangnanze.itinerary(grid, n, u.to)
      const list = left.slice(0, -1).concat(right)
      if (new Set(list).size !== list.length) continue
      const q = route(list, left.length - 1)
      if (!alternate || q.min < alternate.min) alternate = q
    }
    return alternate ? [regular, alternate] : [regular]
  }
  function service(s: State, u: ServiceQuery = bus(s)) {
    const route = options(s, u)[u.plan]
    const { list, change, express } = route
    const end = u.at === 0 ? change : list.length - 1
    const from = list[u.at],
      to = list[end]
    const code = express ? '早班' : String(id(from, to))
    const local = street(from, (from + to + 2) % 6)
    const normal = u.run === 'main'
    const destination = u.run === 'home' ? zone(u.from) : u.run === 'return' ? present(u.station) : zone(to)
    const side = normal
      ? express
        ? 1
        : Number(
            deps.W.zones[from][2] > deps.W.zones[to][2] ||
              (deps.W.zones[from][2] === deps.W.zones[to][2] && from > to)
          )
      : u.side
    const wrong = u.side !== side
    const special = express && normal && !wrong
    const fare = wrong ? 3 : !normal ? half(s, u) : u.at ? 0 : route.fare
    const dir = wrong ? local : destination
    const number = special ? code : String(id(from, to))
    const start = u.at === 0 && !u.reached
    const walk = start ? (special ? 5 : 3) : 0
    const now = s.t + walk * 60
    const day = s.t - (s.t % D)
    const offset = id(from, to) % 5
    const first = day + (300 + offset) * 60,
      last = day + (1410 + offset) * 60
    const minute = Math.floor((now - day) / 60)
    const freq = minute < 420 || minute >= 1200 ? 15 : minute < 540 || (minute >= 990 && minute < 1110) ? 5 : 10
    const next = first + Math.max(0, Math.ceil((now - first) / (freq * 60))) * freq * 60
    const depart = special ? present(u.shuttle).depart : next
    const closed = special ? now > depart : next > last
    const wait = ((closed && !special ? first + D : depart) - now) / 60
    const idle = !special && (closed || wait > 15)
    const transfer = normal && end < list.length - 1
    const here = normal
      ? zone(from)
      : u.run === 'home'
        ? present(u.station)
        : u.lost === 'wrong'
          ? local
          : street(present(u.lostZone), (present(u.lostZone) + 3) % 6)
    const stop = special ? present(u.shuttle).stop : here
    return {
      route,
      from,
      to,
      end,
      code,
      local,
      side,
      wrong,
      special,
      fare,
      dir,
      number,
      walk,
      first,
      last,
      depart,
      freq,
      wait,
      idle,
      closed,
      transfer,
      here,
      platformZone: u.run === 'return' ? present(u.lostZone) : u.run === 'home' ? present(u.homeZone) : from,
      stop,
      destination,
    }
  }
  function stops(s: State, u = bus(s)) {
    const q = service(s, u)
    const { route, from, to, end, wrong } = q
    if (u.run !== 'main' || wrong)
      return [
        {
          name: q.dir,
          z: wrong ? from : u.run === 'home' ? u.from : present(u.lostZone),
          min: u.run === 'home' ? present(u.returnMin) : 6,
        },
      ]
    const grid = roads(s, u),
      list = route.list
    const result = []
    for (let i = 1; i < list.length; i++) {
      const z = list[i],
        stepMin = grid[list[i - 1]][z].min
      let min = i === 1 ? stepMin + route.min - via(list, grid) : stepMin
      if (i <= u.at || i > end) continue
      if (end === u.at + 1 && !q.special) {
        const local = Math.max(1, Math.floor(min / 2))
        result.push({ name: street(from, (from + to + 4) % 6), z: from, min: local })
        min -= local
      }
      result.push({ name: zone(z), z, min })
    }
    return result
  }
  function prediction(s: State, u: Bus, plan: number) {
    const temp = { ...u, plan, side: 0 }
    const side = service(s, temp).side
    const q = service(s, { ...temp, side })
    const access = u.reached ? (u.side === side ? 0 : 2) : q.walk
    const t = s.t + access * 60
    const depart = service({ ...s, t }, { ...temp, side, reached: true })
    let arrival = depart.depart + q.route.min * 60
    let change
    if (q.transfer && !q.closed) {
      const next = { ...temp, at: q.end, reached: true, side }
      next.side = service(s, next).side
      const time = depart.depart + 60 * stops(s, { ...temp, side }).reduce((total, r) => total + r.min, 0)
      const begin = time + 60 * (next.side === side ? 0 : 2)
      change = service({ ...s, t: begin }, next)
      arrival += change.depart - time
    }
    return { ...q, depart: depart.depart, change, arrival, closed: depart.closed || !!change?.closed }
  }
  function shift<K extends TransitShift['kind']>(s: State, kind: K, to: number) {
    s.inside = null
    return { kind, from: s.loc, to, started: s.t, serial: 0, pace: 0, hint: '' }
  }
  function streetTrip(u: TransitShift, key: Foot['key'], min: number, parts = 1) {
    u.phase = 'street'
    u.foot = { key, min, parts, step: 0, lane: -1, clear: false }
  }
  function stroll(s: State, which: string, min: number) {
    const u: Stroll = { ...shift(s, 'stroll', s.loc), which, phase: 'street' }
    s.transitShift = u
    streetTrip(u, 'stroll', min, min > 30 ? 2 : 1)
  }
  function start(s: State, to: number, route: import('./work-state').WorkRoad, api: Actions) {
    if (route.walk) {
      const u: Walk = { ...shift(s, 'hold', to), detour: route.min - 12 * route.km, phase: 'street' }
      s.transitShift = u
      return walkRoad(s, u)
    }
    const initial = shift(s, 'bus', to)
    const base = roads(s, initial)[s.loc][to]
    const shuttle = route.shuttle
    const ride = shuttle ? shuttle.ride : route.min - 20
    const price = (base.min > 30 && deps.Pressures.has(s, 'lanes') ? base.min + 14 : base.min) > 50 ? 6 : 3
    const u: Bus = {
      ...initial,
      phase: 'stop',
      plan: 0,
      run: 'main',
      at: 0,
      side: 0,
      reached: false,
      ride,
      price,
      cursor: 0,
      bell: false,
      ridden: 0,
      receipts: [],
    }
    s.transitShift = u
    if (shuttle) u.shuttle = { stop: shuttle.stop, depart: shuttle.depart }
    const wait = shuttle ? shuttle.walk + shuttle.wait : 0
    const first = wait + Math.ceil((route.min - wait) / 2)
    s.journey = {
      bus: true,
      ticket: 1,
      from: s.loc,
      to,
      started: s.t,
      first,
      wait,
      left: route.min - first,
      bridge: !!route.bridge,
      km: route.km,
      via: route.via,
    }
    const minor = deps.W.delayFor(s, 'travel')
    if (minor) u.delay = minor.key
    api.assert(ride >= 1, '站牌上没找到这趟车。')
  }
  function walkRoad(s: State, u: TransitShift) {
    const grid = roads(s, u)
    const list = u.kind === 'bus' ? options(s, u)[u.plan].list : path(s, u)
    const at = u.at || 0
    const min = grid[list[at]][list[at + 1]].km * 12 + (at ? 0 : u.detour || 0)
    streetTrip(u, 'road', min, min >= 160 ? 2 : 1)
  }
  function target(s: State, u: TransitShift) {
    const f = walking(u)
    if (f.key === 'stroll') return { z: u.from, name: deps.Streetside.plan(s, present(u.which)).label }
    if (f.key === 'recover' || f.key === 'return') {
      assertRule(u.kind === 'bus')
      return { z: present(u.lostZone), name: present(u.station) }
    }

    if (u.kind === 'bus' && f.key === 'home') return { z: present(u.homeZone), name: zone(u.from) }
    if (u.kind === 'bus' && f.key === 'cross')
      return { z: service(s, u).from, name: service(s, { ...u, side: 1 - u.side }).dir + '站台' }
    const list = u.kind === 'bus' ? options(s, u)[u.plan].list : path(s, u)
    const at = u.at || 0
    const z = list[at]
    const road = roads(s, u)[z][list[at + 1]]
    return { z, name: zone(list[at + 1]), via: road.via }
  }
  function crossing(s: State, u = active(s)) {
    const f = walking(u)
    const point = target(s, u)
    const seed = deps.WorldSeed.stream(
      s.seed,
      'street.crossing',
      day(startState(s, u)),
      point.z,
      u.started,
      u.to,
      u.at || 0,
      f.key,
      Math.floor(f.step / 2)
    )(65536)
    const far = f.step % 2 === 1
    const direct = seed % 2
    const w = deps.W.weather(s, s.t, point.z)
    const ice = w.storm || (w.temp < 0 && seed % 3 === 0)
    const hazard = ice ? 'ice' : ['van', 'cones', 'red', 'red'][Math.floor(seed / 8) % 4]
    const obstacle = far ? (Math.floor(seed / 4) % 2 ? 'red' : 'cones') : hazard
    const safer = far ? direct : Math.floor(seed / 2) % 2
    const detour = street(point.z, Math.floor(seed / 16))
    const at = f.step
    const chunk = Math.floor(((at + 1) * f.min) / (2 * f.parts)) - Math.floor((at * f.min) / (2 * f.parts))
    const delay = chunk >= 5 ? Math.ceil(chunk * 0.18) : 1
    const lanes = [0, 1].map((n) => {
      const issue = n === safer || (obstacle === 'red' && f.clear) ? '' : obstacle
      const extra = far && n !== direct ? delay + 1 : 0
      const blocked = !!issue && issue !== 'ice'
      const slip = issue === 'ice' && u.pace === 1
      const fast = u.pace === 1 && !deps.Frost.impaired(s) && chunk >= 3
      const min = blocked ? 1 : chunk + extra + (slip ? delay + 2 : fast ? -delay : u.pace === -1 ? delay : 0)
      return { issue, blocked, min, slip, extra, name: n === direct ? point.name : detour }
    })
    return { ...point, far, direct, lanes, w, ice, obstacle, chunk }
  }
  function familiar(s: State, u = active(s)) {
    if (u.kind !== 'stroll' || !u.foot || u.pace || u.foot.progress || deps.Frost.canShelter(s)) return false
    const title = '出门走走 · ' + deps.Streetside.plan(s, u.which).label
    if (!s.history.some((e) => e.title === title && e.at <= u.started && !e.text.startsWith('风太冷')))
      return false
    const c = crossing(s, u)
    return !c.ice && !c.lanes[c.direct].issue && c.w.visibility >= 2 && c.w.gust < 12
  }
  function elapse(s: State, u: TransitShift, min: number, where: string, api: Actions, z = s.loc, rush = false) {
    if (!min) return true
    s.workZone = z
    if (u.kind === 'bus') s.transit = true
    if (where === 'inside') s.labor = 'inside'
    else if (where === 'warm') s.warming = true
    else s.walking = where
    try {
      const load: Motion | undefined = rush ? [0.76, 0.46, 0.53] : undefined
      if (u.kind !== 'stroll') api.timed(s, 'travelMinutes', min, load)
      else if (deps.Streetside.plan(s, u.which).loop) {
        const stop = Math.min(end, s.t + min * 60),
          cold = deps.Frost.canShelter(s)
        while (s.t < stop && s.mode === 'city') {
          api.advance(s, Math.min(5, (stop - s.t) / 60), undefined, load)
          if (!cold && deps.Frost.canShelter(s)) {
            if (s.mode === 'city') deps.Streetside.finish(s, u, true, api)
            delete s.transitShift
            return false
          }
        }
      } else api.advance(s, min, undefined, load)
      return s.mode === 'city'
    } finally {
      delete s.walking
      delete s.warming
      delete s.transit
      delete s.labor
      delete s.workZone
    }
  }
  function cut(old: State, s: State) {
    const u = bus(old)
    const list = options(old, u)[u.plan].list
    const back = s.loc === u.from && u.run === 'home'
    const to = back ? present(u.homeZone) : s.loc
    const stops = list.slice(0, list.indexOf(to) + 1)
    const grid = roads(old, u)
    const legs = stops.slice(1).map((z, i) => grid[stops[i]][z])
    const bridge = legs.some((r) => r.bridge)
    const km = legs.reduce((n, r) => n + r.km, 0)
    const route = { ...grid[u.from][to], bridge, km }
    const road = { ...present(old.journey), to, bridge, km, via: route.via, route }
    const was = km ? (back ? 1 : (km - legs[legs.length - 1].km) / km) : 0
    return { road, back, stops, bridge, was }
  }
  function arrive(s: State, u: TransitShift, z: number, api: Actions) {
    delete s.journey
    delete s.transitShift
    if (u.kind === 'stroll') return
    s.loc = z
    if (u.kind === 'bus') deps.Parking.arrive(s, u.from, api)
    if (z !== u.from || s.t > u.started)
      api.note(
        s,
        (z === u.from ? '折返' : u.phase === 'street' ? '步行抵达' : '抵达') + zone(z),
        Math.ceil((s.t - u.started) / 60) +
          ' 分钟 · ' +
          (u.kind === 'hold'
            ? '车还留在' + zone(present(s.parking).zone)
            : u.receipts.length
              ? '车票留在了口袋里。'
              : '从站口走到街边。')
      )
  }
  function again(u: Bus) {
    u.phase = 'stop'
    u.bell = false
    u.cursor = 0
    u.reached = true
    delete u.paid
  }
  function recovered(s: State, u: Bus, api: Actions) {
    if (u.lost === 'wrong') {
      again(u)
      u.run = 'main'
      u.side = service(s, u).side
      delete u.lost
      delete u.station
      delete u.lostZone
      u.hint = '绕回原站，往另一头坐。'
      return
    }
    if (u.lost === 'miss') u.run = 'main'
    const q = service(s, u)
    if (!q.transfer) return arrive(s, u, u.to, api)
    u.at = q.end
    again(u)
    u.side = q.side
    delete u.lost
    delete u.station
    delete u.lostZone
    u.hint = zone(q.to) + '换乘，留好票根。'
    api.note(s, '换乘 · ' + zone(q.to), '原票换乘，不再扣款。')
  }
  function stride(s: State, u: TransitShift, a: string, b: Value, api: Actions) {
    const f = walking(u),
      c = crossing(s, u)
    const signal = a === 'light'
    const progress = f.progress ?? 0
    const back = a === 'retreat'
    const [n, seq, length] = typeof b === 'string' ? b.split('-') : []
    const lane = c.lanes[Number(n)]
    const count = length ? Number(length) : 4
    api.assert(
      (signal && c.lanes.some((l) => l.issue === 'red')) ||
        (back && progress && b === String(u.serial)) ||
        (a === 'step' &&
          lane &&
          int(count, 1, 4) &&
          seq === String(u.serial) &&
          b === Number(n) + '-' + seq + (length ? '-' + count : '')),
      '先看清脚下。'
    )
    if (u.kind === 'stroll' && u.started === s.t) deps.Streetside.begin(s, u)
    const cover = u.which === 'porch'
    const walk = (min: number, rush = false) => {
      const warm = cover && u.hall !== undefined && u.hall > s.t ? Math.min((u.hall - s.t) / 60, min) : 0
      if (warm && !elapse(s, u, warm, 'warm', api, c.z, rush)) return false
      return elapse(s, u, min - warm, cover ? 'porch' : 'walk', api, c.z, rush)
    }
    const retreat = progress && !signal && (back || f.side !== Number(n))
    if (retreat) {
      if (!walk((progress * c.chunk) / 4)) return
      delete f.progress
      delete f.side
    }
    u.serial++
    if (back) {
      u.hint = c.far ? '退回安全岛。' : '退回路沿。'
      return
    }
    if (signal || lane.blocked) {
      if (!walk(1)) return
      if (signal || lane.issue === 'red') {
        f.clear = true
        u.hint = signal ? '车停下了，绿灯亮起。' : '还在走车。等了一个灯。'
      } else {
        u.hint = lane.issue === 'van' ? '卸货的推车横在眼前，得绕开。' : '前面正在抢修，拐去另一头。'
      }
      return
    }
    const moved = Math.min(4 - (f.progress || 0), count)
    if (!walk((moved * lane.min) / 4, u.pace === 1)) return
    f.progress = (f.progress || 0) + moved
    if (f.progress < 4) {
      f.side = Number(n)
      u.hint = lane.slip ? '脚下打滑，慢点走。' : retreat ? '绕回路沿，重新起步。' : ''
      return
    }
    delete f.progress
    delete f.side
    f.clear = false
    f.lane = Number(n)
    u.hint = lane.slip
      ? '冰上打了个趔趄，绕过水洼。'
      : lane.extra
        ? '绕进支巷，多走了几步。'
        : u.pace === 1
          ? '呼出的白气贴着脸。'
          : ''
    if (++f.step < 2 * f.parts) return
    delete u.foot
    if (f.key === 'stroll') {
      delete s.transitShift
      assertRule(u.kind === 'stroll')
      return deps.Streetside.finish(s, u, false, api)
    }
    if (f.key === 'road') {
      const list = u.kind === 'bus' ? options(s, u)[u.plan].list : path(s, u)
      u.at = (u.at || 0) + 1
      if (list[u.at] === u.to) return arrive(s, u, u.to, api)
      u.hint = '走到了' + zone(list[u.at]) + '。'
      return walkRoad(s, u)
    }
    assertRule(u.kind === 'bus')
    if (f.key === 'recover') return recovered(s, u, api)
    again(u)
    u.side = 1 - u.side
    if (f.key === 'return') u.run = 'return'
    if (f.key === 'home') u.run = 'home'
  }
  function tea(s: State) {
    if (s.journey?.stopped) return false
    const last = s.history
      .slice()
      .reverse()
      .find((e) => e.title === '路旁暖房')
    return (
      !last ||
      last.at < s.t - (s.t % D) ||
      s.l.entries.some((e) => e.at >= last.at && /^公交 · |^接驳 · |^返程车票$/.test(e.label))
    )
  }
  function platform(s: State, u: Bus, a: string, b: Value, api: Actions) {
    const q = service(s, u)
    switch (a) {
      case 'line': {
        const i = api.index(b)
        api.assert(!u.at && u.run === 'main' && i !== u.plan && options(s, u)[i], '已经过了换线口。')
        u.plan = i
        u.hint = '看清站牌上的方向。'
        return
      }
      case 'cross':
        api.assert(u.run === 'main', '这就是回头车。')
        return streetTrip(u, 'cross', u.reached ? 2 : u.shuttle && !u.plan ? 5 : 3)
      case 'foot':
        api.assert(u.run === 'main' || u.run === 'return', '这边没有近路。')
        if (u.run === 'return') return streetTrip(u, 'recover', 12)
        return walkRoad(s, u)
      case 'warm':
        api.assert(tea(s), '壶里的热水已经空了。')
        present(s.journey).stopped = true
        s.transit = true
        s.warming = true
        s.workZone = q.platformZone
        api.advance(s, 30)
        delete s.transit
        delete s.warming
        delete s.workZone
        if (s.mode === 'end') return
        if (!deps.Hydration.gate(s, 250)) deps.Metabolism.sip(s, 250)
        u.hint = '暖房歇了半小时。'
        api.note(s, '路旁暖房', '热水壶烧开了第二遍。')
        return
      case 'wait': {
        api.assert(q.idle, '站台前还有车。')
        if (!elapse(s, u, q.walk, 'walk', api, q.platformZone)) return
        u.reached = true
        const min = Math.min(30, q.wait)
        if (!elapse(s, u, min, 'porch', api, q.platformZone)) return
        u.hint = q.wait === min ? '首班车到了。' : '长凳冰凉。' + deps.Frost.summary(s)
        return
      }
      case 'hail': {
        api.assert(!q.idle && !q.closed, q.special ? '早班车开走了，换普通线。' : '今天已经收班了。')
        if (!elapse(s, u, q.walk, 'walk', api, q.platformZone)) return
        u.reached = true
        const wait = Math.max(0, (q.depart - s.t) / 60)
        if (!elapse(s, u, wait, 'porch', api, q.platformZone)) return
        u.phase = 'reader'
        u.hint = ''
        return
      }
      default:
        api.assert(false, '车还没到。')
    }
  }
  function reader(s: State, u: Bus, a: string, api: Actions) {
    const q = service(s, u)
    if (a === 'drop') {
      if (!elapse(s, u, 1, 'porch', api, q.platformZone)) return
      u.phase = 'stop'
      u.hint = '车关门开走了。'
      return
    }
    api.assert(a === 'tap', '请从前门刷卡。')
    if (q.fare) {
      const label =
        u.run === 'main' ? (q.special ? '接驳 · ' : '公交 · ') + (q.wrong ? q.dir : zone(u.to)) : '返程车票'
      api.pay(s, label, q.fare)
      u.paid = present(s.l.entries.at(-1)).id
      u.receipts.push(u.paid)
      if (!q.wrong && u.run === 'main') u.main = u.paid
    } else {
      api.assert(!!u.main, '先出示上车的票根。')
      u.paid = u.main
    }
    u.phase = 'ride'
    const channel = s.l.entries.at(-1)?.channel
    u.hint = q.fare
      ? (channel === 'paper' ? '已投钞' : channel === 'mix' ? '已合付' : '刷卡成功') + ' · ¥' + q.fare
      : '换乘票 · 不再扣款'
    if (q.special) api.note(s, q.stop, clock(s.t) + ' · ' + q.dir + '早班线发车。')
  }
  function ride(s: State, u: Bus, a: string, b: Value, api: Actions) {
    const q = service(s, u)
    const line = stops(s, u)
    const current = line[u.cursor]
    if (a === 'bell') {
      api.assert(!u.bell, '下车灯已经亮了。')
      u.bell = true
      u.hint = '叮。下站停车。'
      return
    }
    api.assert(a === 'roll' && String(u.serial) === b, '车还在开。')
    if (!elapse(s, u, current.min, 'inside', api, current.z)) return
    if (!q.wrong && u.run === 'main' && !u.ridden && u.delay) {
      const issue = deps.W.issues(startState(s, u)).find((r) => r.key === u.delay)
      if (issue && !s.cleared.includes(issue.key)) {
        s.cleared.push(issue.key)
        api.note(s, issue.title, '等了 ' + issue.delay + ' 分钟。')
      }
    }
    if (!q.wrong && u.run === 'main') u.ridden += current.min
    u.serial++
    if (u.bell || (u.cursor === line.length - 1 && (q.wrong || u.run !== 'main' || q.special))) {
      u.phase = 'doors'
      u.hint = '车停稳了。'
      return
    }
    if (u.cursor < line.length - 1) {
      u.cursor++
      u.hint = '驶过' + current.name + '。'
      return
    }
    if (!elapse(s, u, 6, 'inside', api, current.z)) return
    u.phase = 'doors'
    u.hint = '没按铃，坐过了一站。'
    u.over = true
  }
  function door(s: State, u: Bus, a: string, api: Actions) {
    const q = service(s, u),
      line = stops(s, u)
    const early = u.cursor < line.length - 1
    if (a === 'stay') {
      api.assert(early, '终点站到了。')
      u.phase = 'ride'
      u.cursor++
      u.bell = false
      u.hint = '后门又合上了。'
      return
    }
    if (a === 'home') {
      api.assert(early && u.run === 'main', '过了回车道。')
      u.station = line[u.cursor].name
      u.homeZone = line[u.cursor].z
      u.returnMin = u.ridden
      return streetTrip(u, 'home', 2)
    }
    api.assert(a === 'out', '请从后门下车。')
    if (early) return arrive(s, u, line[u.cursor].z, api)
    if (u.run === 'return') return recovered(s, u, api)
    if (u.run === 'home') return arrive(s, u, u.from, api)
    if (u.over || q.wrong) {
      again(u)
      u.lost = u.over ? 'miss' : 'wrong'
      u.lostZone = u.over ? q.to : q.from
      u.station = u.over ? zone(q.to) : zone(q.from)
      u.phase = 'lost'
      delete u.over
      u.hint = u.lost === 'wrong' ? '坐反了，得回原站。' : '车已经过了' + u.station + '。'
      return
    }
    return recovered(s, u, api)
  }
  function act(s: State, a: string, b: Value, api: Actions) {
    const u = s.transitShift
    api.assert(u, '已经到街边了。')
    if (a === 'leave') {
      api.assert(['stop', 'street', 'reader'].includes(u.phase) && (u.kind !== 'bus' || !u.lost), '请先下车。')
      const list = u.kind === 'bus' ? options(s, u)[u.plan].list : path(s, u)
      const z = (u.kind === 'bus' ? u.homeZone : undefined) ?? list[u.at || 0]
      const f = u.foot
      if (f && (f.step || f.progress)) {
        const min = Math.floor((f.min * f.step) / (2 * f.parts)) + ((f.progress || 0) * crossing(s, u).chunk) / 4
        if (!elapse(s, u, min, 'walk', api, z)) return
      }
      return arrive(s, u, z, api)
    }
    if (u.phase === 'street') {
      if (a === 'pace') {
        u.pace = u.pace === 1 ? -1 : u.pace + 1
        u.hint = u.pace === 1 ? '加快脚步，别踩冰。' : u.pace === -1 ? '收小步子，踩实再走。' : '照常走。'
        return
      }
      if (a === 'familiar') {
        api.assert(familiar(s, u) && b === String(u.serial), '先看清脚下，再沿熟路走。')
        while (s.mode === 'city' && s.transitShift === u && familiar(s, u)) {
          const c = crossing(s, u)
          stride(s, u, 'step', c.direct + '-' + u.serial, api)
        }
        return
      }
      return stride(s, u, a, b, api)
    }
    assertRule(u.kind === 'bus')
    if (u.phase === 'stop') return platform(s, u, a, b, api)
    if (u.phase === 'reader') return reader(s, u, a, api)
    if (u.phase === 'ride') return ride(s, u, a, b, api)
    if (u.phase === 'doors') return door(s, u, a, api)
    api.assert(u.phase === 'lost' && ['foot', 'return'].includes(a), '再看一眼站牌。')
    streetTrip(u, a === 'return' ? 'return' : 'recover', a === 'return' ? 2 : 12)
  }
  function valid(s: State) {
    const u = s.transitShift
    if (u === undefined) return !s.journey?.ticket
    if (
      !u ||
      s.mode !== 'city' ||
      s.bench ||
      s.shift ||
      s.loaded ||
      s.inside ||
      s.cooking ||
      s.vendor?.shift ||
      u.from !== s.loc ||
      !int(u.to, 0, deps.W.zones.length - 1) ||
      !int(u.started, 0, s.t) ||
      !int(u.serial, 0, 1000000) ||
      !int(u.pace, -1, 1) ||
      typeof u.hint !== 'string' ||
      u.hint.length > 80
    )
      return false
    const f = u.foot
    if (
      (u.phase === 'street') !== !!f ||
      (f &&
        (!int(f.parts, 1, 2) ||
          !int(f.step, 0, f.parts * 2 - 1) ||
          !int(f.min, 2, 3000) ||
          (f.progress !== undefined
            ? !int(f.progress, 1, 3) || !int(f.side, 0, 1) || !u.serial || u.started === s.t
            : f.side !== undefined) ||
          !int(f.lane, -1, 1) ||
          (f.step === 0) !== (f.lane === -1) ||
          typeof f.clear !== 'boolean' ||
          f.step > u.serial))
    )
      return false
    if (u.kind === 'stroll') {
      if (
        s.journey ||
        u.to !== u.from ||
        f?.key !== 'stroll' ||
        !['turn', 'block', 'far', 'open', 'porch'].includes(u.which) ||
        (u.hall !== undefined && (u.which !== 'porch' || !int(u.hall, u.started + 1500, u.started + 2 * D)))
      )
        return false
      const min = deps.Streetside.plan(s, u.which).min
      return f.min === min && f.parts === (min > 30 ? 2 : 1)
    }
    if (u.from === u.to) return false
    const grid = roads(s, u)
    if (f?.key === 'road') {
      const temp = { ...u }
      walkRoad(s, temp)
      if (f.min !== temp.foot?.min || f.parts !== temp.foot?.parts) return false
    }
    if (u.kind === 'hold')
      return (
        !!s.parking?.hold &&
        !s.journey &&
        f?.key === 'road' &&
        int(u.at ?? 0, 0, path(s, u).length - 2) &&
        int(u.detour, 0, 42)
      )
    const j = s.journey,
      base = grid[u.from][u.to]
    if (
      u.kind !== 'bus' ||
      deps.Garage.model(s) !== 'none' ||
      s.parking?.hold ||
      !j?.bus ||
      j.ticket !== 1 ||
      j.from !== u.from ||
      j.to !== u.to ||
      j.started !== u.started ||
      j.via !== base.via ||
      j.km !== base.km ||
      j.bridge !== base.bridge ||
      j.cab !== undefined ||
      j.impact !== undefined ||
      j.lobby !== undefined ||
      (j.stopped !== undefined && j.stopped !== true) ||
      j.wait === undefined ||
      j.first + j.left !== u.ride + (u.shuttle ? j.wait : 20) ||
      j.first !== j.wait + Math.ceil((j.first + j.left - j.wait) / 2) ||
      u.started + u.ridden * 60 > s.t ||
      u.price !==
        ((base.min > 30 && deps.Pressures.has(startState(s, u), 'lanes') ? base.min + 14 : base.min) > 50
          ? 6
          : 3) ||
      !int(j.wait, 0, 19) ||
      !int(j.first, 1, 1440) ||
      !int(j.left, 1, 1440) ||
      !int(u.ride, base.min, base.min + 400) ||
      ![3, 6].includes(u.price) ||
      !int(u.side, 0, 1) ||
      !int(u.plan, 0, 1) ||
      !int(u.at, 0, 24) ||
      !['stop', 'street', 'reader', 'ride', 'doors', 'lost'].includes(u.phase) ||
      !['main', 'home', 'return'].includes(u.run) ||
      typeof u.bell !== 'boolean' ||
      typeof u.reached !== 'boolean' ||
      !int(u.ridden, 0, 3000) ||
      !Array.isArray(u.receipts) ||
      u.receipts.length > 10000 ||
      new Set(u.receipts).size !== u.receipts.length ||
      u.receipts.some(
        (id) =>
          !s.l.entries.some(
            (e) =>
              e.id === id &&
              e.at >= u.started &&
              e.at <= s.t &&
              /^公交 · |^接驳 · |^返程车票$/.test(e.label) &&
              [-200, -300, -500, -600].includes(e.amount)
          )
      )
    )
      return false
    if (
      u.shuttle &&
      (typeof u.shuttle.stop !== 'string' ||
        u.shuttle.stop.length > 18 ||
        !int(u.shuttle.depart, u.started + 241, u.started + 1140))
    )
      return false
    const q = service(s, u)
    if ((u.at !== 0 && u.at !== q.route.change && f?.key !== 'road') || u.at >= q.route.list.length - 1)
      return false
    if (
      u.lost !== undefined &&
      (!['miss', 'wrong'].includes(u.lost) ||
        u.lostZone !== (u.lost === 'wrong' ? q.from : q.to) ||
        (u.run !== 'return' && u.phase !== 'lost' && !['return', 'recover'].includes(f?.key ?? '')) ||
        u.station !== zone(u.lostZone))
    )
      return false
    if ((u.phase === 'lost' || u.run === 'return') && !u.lost) return false
    if (u.reached ? s.t < u.started + 180 : !['stop', 'street'].includes(u.phase)) return false
    if (u.phase === 'reader' && (q.depart !== s.t || q.closed)) return false
    if (u.run !== 'main' && f && f.key !== 'recover') return false
    if (f?.key === 'home' && u.homeZone === undefined) return false
    const bus = u.phase === 'ride' || u.phase === 'doors'
    if (
      bus &&
      (!u.paid ||
        (q.fare ? u.receipts.at(-1) : u.main) !== u.paid ||
        !int(u.cursor, 0, stops(s, u).length - 1) ||
        (q.fare && !s.l.entries.some((e) => e.id === u.paid && e.amount === -100 * q.fare)))
    )
      return false
    if (
      u.main !== undefined &&
      (!u.receipts.includes(u.main) ||
        !s.l.entries.some(
          (e) =>
            e.id === u.main &&
            e.label === (q.route.express ? '接驳 · ' : '公交 · ') + zone(u.to) &&
            e.amount === -q.route.fare * 100
        ))
    )
      return false
    if (u.at && !u.main && f?.key !== 'road') return false
    if (u.phase === 'lost' && !u.receipts.length) return false
    if (u.homeZone !== undefined) {
      if ((f?.key !== 'home' && u.run !== 'home') || u.returnMin !== u.ridden || !u.main) return false
      const outbound: Bus = { ...u, run: 'main' }
      outbound.side = service(s, outbound).side
      const early = stops(s, outbound).slice(0, -1)
      if (!early.some((r) => r.z === u.homeZone && r.name === u.station)) return false
    }
    if (
      u.over !== undefined &&
      (!u.over ||
        u.phase !== 'doors' ||
        u.bell ||
        q.wrong ||
        u.run !== 'main' ||
        u.cursor !== stops(s, u).length - 1)
    )
      return false
    if (bus && u.run === 'main' && !q.wrong) {
      const list = stops(s, u)
      const done = list.slice(0, u.cursor + Number(u.phase === 'doors')).reduce((n, r) => n + r.min, 0)
      const prior = u.at
        ? stops(s, { ...u, at: 0, side: service(s, { ...u, at: 0 }).side }).reduce((n, r) => n + r.min, 0)
        : 0
      if (u.ridden !== done + prior || !u.main || u.paid !== u.main) return false
    }
    if (
      u.run === 'home' &&
      (!int(u.returnMin, 1, 3000) || typeof u.station !== 'string' || u.homeZone === undefined)
    )
      return false
    return (
      !f ||
      f.key === 'road' ||
      (f.parts === 1 &&
        ((f.key === 'cross' && [2, 3, 5].includes(f.min)) ||
          (f.key === 'home' && f.min === 2 && !!u.paid) ||
          (!!u.lost && (f.key === 'return' ? f.min === 2 : f.key === 'recover' && f.min === 12))))
    )
  }
  return Object.freeze({
    start,
    stroll,
    options,
    service,
    prediction,
    crossing,
    familiar,
    tea,
    cut,
    stops,
    act,
    valid,
    half,
    zone,
    street,
  })
}
export type TransitApi = ReturnType<typeof createTransit>

import { assertRule, reject } from './rejection.ts'
import { D, H, when, minute, day as dayOf } from './calendar.ts'
import { capacity as houseCapacity, issue as houseIssue } from './vehicle-power.ts'
import { spareCharge, spacing } from './power-bay-order.ts'
import type { SeedApi, WorldState } from './state'
import type { DisruptionApi } from './disruption'
export type Movement = {
  count: number
  km: number
  used: number
  blocked: boolean
  text: string
  from: number
  unit: string
}
export type Tank = { id: string; raw: number; last: number; prime: number }
export type VehicleProfile = {
  id: string
  drive: 'petrol' | 'electric'
  health: number
  wear: number
  heatpump: boolean
  capacity: number
  consumption: number
}
type Road = { min: number; km: number; fee: number; via: string; bridge?: boolean; notice?: string }
export type TripEnergy = {
  drive: string
  unit: string
  km: number
  used: number
  usage: number
  add: number
  delay: number
  stops: number
  purchase: number
  toll: number
  value: number
  total: number
  price: number
  from: number
  to: number
}
export type MeteredRoute = Road & { energy: TripEnergy }
export type TravelJob = NonNullable<WorldState['job']> & {
  cost: number
  route?: MeteredRoute
  roadSpent?: number
  stow?: unknown
  pumpTicket?: string
}
export interface EnergyState extends WorldState {
  job: TravelJob | null
  tank?: Tank
  pumpShift?: number
  refueling?: boolean
}
type State = EnergyState
export type TravelActions = {
  assert(condition: unknown, message: string): asserts condition
  note(s: State, title: string, message: string): void
  pay(s: State, title: string, fee: number): void
}
type Actions = import('./forecourt').ForecourtActions
type Display = { row(...parts: string[]): string; act(...parts: string[]): string; note(text: string): string }
type Dependencies = {
  W: {
    seedAt: SeedApi['at']
    weather(s: State, t: number, z: number): { temp: number }
    workSinceRest(s: State): number
  }
  Disruption: Pick<DisruptionApi, 'grid'>
  Motorpool: { profile(s: State): VehicleProfile | null }
  CabinAir: { driveIssue(s: State): string; coldTransfer(s: State, min: number): boolean }
  Metabolism: { locked(s: State): boolean; stop(s: State): string }
  moveIssue(s: State): string | undefined
  Garage: { drive(s: State, min: number, km: number): void }
  Frost: { impaired(s: State): boolean }
  Forecourt: {
    paidTrip(s: State, id: string, q: MeteredRoute): boolean
    cleared(s: State, q: MeteredRoute): boolean
    coupon(s: State, v: { ev: boolean }): boolean
    begin(s: State, key: string, mode: unknown, api: Actions): void
    act(s: State, key: string, mode: unknown, api: Actions): void
  }
  PowerBay: { start(s: State, key: 'cabin', from: 'energy'): void }
  view(s: State, ui: Display): string
}

export function createEnergy(deps: Dependencies) {
  const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
  const int = (n: number, lo: number, hi: number) => Number.isSafeInteger(n) && n >= lo && n <= hi
  const fixed = (n: number) => Math.round(100 * n) / 100
  const num = (n: number) => Number((n / 1000).toFixed(3))
  const units = (n: number, v: { unit: string }) => num(n) + ' ' + v.unit
  const amount = (n: number) => '¥' + n.toFixed(2)
  const order = (s: State, p: VehicleProfile) => p.id + '-' + (s.garage?.lot || 0)
  const capacity = (p: VehicleProfile) => Math.round(1000 * p.capacity * (p.drive === 'electric' ? p.health : 1))
  function initial(s: State, p: VehicleProfile) {
    const start =
      p.id === 'thin' && !s.garage?.lot
        ? 6800
        : Math.round(
            (capacity(p) *
              (25 +
                (deps.W.seedAt(
                  s.seed,
                  47109 + (s.garage?.lot || 0) * 87 + (p.id.charCodeAt(2) || 0),
                  'energy.tank',
                  p.id
                ) %
                  16))) /
              100
          )
    return { id: order(s, p), raw: start, last: -1, prime: 0 }
  }
  const tank = (s: State, p: VehicleProfile) => s.tank || initial(s, p)
  function atDestination(s: State, loc: number, energy: TripEnergy, wait: number): State {
    const p = deps.Motorpool.profile(s)
    if (!p) reject('请核对车辆和挪车次数。')
    return { ...s, loc, tank: { id: order(s, p), raw: energy.to, prime: 0, last: s.t - wait * 60 } }
  }
  function write(s: State) {
    if (s.tank) return s.tank
    const profile = deps.Motorpool.profile(s)
    if (!profile) reject('请核对车辆和挪车次数。')
    return (s.tank = initial(s, profile))
  }
  function tariff(s: State, z: number, ev: boolean) {
    const grid = deps.Disruption.grid(s, z)
    const supply = ev ? grid.power : grid.fuel
    const grade = supply < 0.38 ? 3 : supply < 0.55 ? 2 : supply < 0.75 ? 1 : 0
    const hour = Math.floor(s.t / H) % 24
    const peak = (hour >= 17 && hour < 21) || (hour >= 8 && hour < 11)
    const low = hour >= 23 || hour < 6
    const day = dayOf(s)
    const delta = ev
      ? (deps.W.seedAt(s.seed, 86209 + z, 'energy.region') % 19) - 7
      : (deps.W.seedAt(s.seed, 18528 + Math.floor((day - 1) / 7), 'energy.week') % 39) - 18
    const stock = ev ? [0, 5, 14, 27] : [0, 8, 18, 32]
    const rate = (ev ? (low ? 84 : peak ? 155 : 119) : 667) + delta
    const price = Math.round((rate * (100 + stock[grade])) / 100) / 100
    const queue = (ev ? [0, 7, 17, 31] : [0, 4, 11, 22])[grade]
    const limit = (ev ? [Infinity, Infinity, 22000, 9500] : [Infinity, Infinity, 14000, 6000])[grade]
    return { price, grade, queue, limit, tariff: ev ? (low ? '夜谷' : peak ? '高峰' : '平段') : '92 号' }
  }
  function status(s: State, z = s.loc) {
    const p = deps.Motorpool.profile(s)
    if (!p) return null
    const ev = p.drive === 'electric'
    const t = tank(s, p)
    const temp = deps.W.weather(s, s.t, z).temp
    const frost = clamp((12 - temp) / 19, 0, 1.95)
    const severe = clamp((-7 - temp) / 38)
    const prime = t.prime > s.t
    const warm = prime ? 1 : t.last < 0 ? 0 : clamp(1 - (s.t - t.last) / (2.5 * H)) * 0.72
    const age = clamp((s.garage?.distance || 0) / 85000, 0, 0.08)
    const worn = p.wear + age
    const inefficiency = 1 + worn * 0.16 + (ev ? 0.09 : 0.28) * (1 - p.health)
    const lock = ev
      ? clamp((frost * 0.115 + severe * 0.145) * (1.04 - p.health * 0.08) * (1 - 0.78 * warm), 0, 0.43)
      : 0
    const full = capacity(p)
    const floor = Math.round(full * lock)
    const usable = Math.max(0, t.raw - floor)
    const heat = ev ? (p.heatpump ? 0.24 : 0.36) : 0.13
    const multiplier = 1 + (heat * frost + severe * (ev ? 0.32 : 0.09)) * (1 - warm * (ev ? 0.29 : 0.19))
    const rate = Math.round(p.consumption * 10 * inefficiency * multiplier)
    const start = Math.round((ev ? 85 : 33) + (1 - warm) * frost * (ev ? (p.heatpump ? 315 : 420) : 73))
    const station = tariff(s, z, ev)
    const range = (n: number) => Math.floor(Math.max(0, n - start) / rate)
    const unit = ev ? 'kWh' : 'L'
    const kmCost = fixed((station.price * rate) / 1000)
    return {
      ...p,
      ...station,
      ev,
      unit,
      temp,
      prime,
      warm,
      rate,
      start,
      floor,
      usable,
      full,
      raw: t.raw,
      stored: num(t.raw),
      available: num(usable),
      nominal: p.capacity,
      capacity: num(full),
      locked: num(t.raw - usable),
      range: range(usable),
      fullRange: range(full - floor),
      kmCost,
    }
  }
  type Reading = NonNullable<ReturnType<typeof status>>
  function fillTime(v: Reading, n: number, visits = 1) {
    if (!n) return 0
    if (!v.ev) return visits * (6 + v.queue) + Math.ceil(n / 9600)
    const chill = clamp((5 - v.temp) / 31) * (1 - 0.8 * v.warm)
    const fast = 420 * (1 - chill * 0.53) * (1 - v.grade * 0.12) * (0.7 + 0.3 * v.health)
    const slow = Math.min(n, Math.max(0, Math.min(v.full, v.raw + n) - Math.max(v.raw, v.full * 0.8)))
    return visits * (6 + v.queue) + Math.ceil((n + slow) / fast)
  }
  const priceOf = (v: { price: number }, n: number) => Math.ceil((Math.round(v.price * 100) * n) / 100000)
  function quote(s: State, z: number, route: Road, loaded = false) {
    const v = status(s, z)
    if (!v || !route.km) return route
    const { km, fee: toll = 0 } = route
    const used = v.start + Math.ceil(km * v.rate * (loaded ? 1.15 : 1))
    const need = Math.max(0, used + v.floor - v.raw)
    const lot = v.ev ? 500 : 100
    const add = need ? Math.min(Math.max(v.full - v.raw, need), Math.ceil(need / lot) * lot) : 0
    const repeat = Math.min(v.limit, v.full - v.floor)
    const first = Math.min(v.limit, v.full - Math.min(v.floor, v.raw))
    const stops = add ? 1 + Math.ceil(Math.max(0, add - first) / repeat) : 0
    const delay = fillTime(v, add, stops)
    const purchase = priceOf(v, add)
    const fee = purchase + toll
    const value = Math.round((v.price * used) / 1000)
    const energy = {
      drive: v.drive,
      unit: v.unit,
      km,
      used,
      usage: num(used),
      add,
      delay,
      stops,
      purchase,
      toll,
      value,
      total: value + toll,
      price: v.price,
      from: v.raw,
      to: v.raw + add - used,
    }
    const extra = add
      ? '到站自助补' +
        (v.ev ? '电 ' : '油 ') +
        units(add, v) +
        ' ¥' +
        purchase +
        ' · ' +
        (stops > 1 ? stops + ' 站 ' : '') +
        delay +
        ' 分'
      : ''
    const notice = [route.notice, extra, toll ? '路桥 ¥' + toll : ''].filter(Boolean).join(' · ')
    return { ...route, min: route.min + delay, fee, energy, ...(notice ? { notice } : {}) }
  }
  function relocation(s: State): Movement
  function relocation(s: State, count: number): Movement | null
  function relocation(s: State, count = 1): Movement | null {
    if (!count) return null
    const v = status(s)
    if (!v || !int(count, 1, 4)) reject('请核对车辆和挪车次数。')
    const km = count / 2
    const used = count * (v.start + Math.ceil(v.rate / 2))
    const unfit = deps.CabinAir.driveIssue(s) || deps.moveIssue(s)
    const blocked = !!unfit || !!s.job?.route || used > v.usable
    const reason =
      unfit || (s.job?.route ? '运单已锁定行车用量。' : v.ev ? '可用电量不够挪车。' : '余油不够挪车。')
    const text = blocked
      ? reason + '移车板送到保管点，取车等 45 分钟。'
      : '挪车 ' + km + ' 公里，用掉 ' + units(used, v) + '。'
    return { count, km, used, blocked, text, from: v.raw, unit: v.unit }
  }
  function reposition(s: State, movement: Movement | null) {
    if (!movement || movement.blocked) return
    const t = write(s)
    if (t.raw !== movement.from || movement.used > t.raw) reject('车辆余量已变，请重新找位。')
    t.raw -= movement.used
    t.prime = 0
    deps.Garage.drive(s, 2 * movement.count, movement.km)
  }
  function burn(s: State, q: MeteredRoute, api: TravelActions) {
    const unfit = deps.CabinAir.driveIssue(s)
    api.assert(!unfit, unfit)
    const e = q.energy
    const v = status(s)
    api.assert(
      v &&
        e &&
        e.drive === v.drive &&
        (e.add ? deps.Forecourt.cleared(s, q) : v.raw === e.from) &&
        e.to === e.from + e.add - e.used &&
        int(e.to, 0, v.full) &&
        q.fee === e.purchase + e.toll,
      '车况有变，请重新核单。'
    )
    if (e.add) delete s.forecourtShift
    else if (e.toll) api.pay(s, '路桥 ¥' + e.toll, e.toll)
    const t = write(s)
    t.raw = e.to
    t.prime = 0
    t.last = s.t
    api.note(
      s,
      '行车联 · ' + e.km + ' 公里',
      '用掉 ' +
        units(e.used, v) +
        '，折合 ¥' +
        e.value +
        '。' +
        (q.fee ? '实付 ¥' + q.fee + '。' : '用车里剩的，未扣款。')
    )
  }
  function auxiliary(s: State, units: number, api: TravelActions) {
    const v = status(s)
    api.assert(v && int(units, 1, v.usable), '这一趟的油电已经留好，表底没有余量。')
    write(s).raw -= units
    if (s.job?.route) s.job.roadSpent = (s.job.roadSpent || 0) + units
  }
  function arrived(s: State) {
    if (s.tank) s.tank.last = s.t
  }
  function valid(s: State) {
    if (s.refueling !== undefined) return false
    if (s.pumpShift !== undefined && !int(s.pumpShift, 0, s.t)) return false
    const p = s.job?.route
    const used = s.job?.roadSpent
    if (used !== undefined && (!s.job?.stow || !p?.energy || !int(used, 1, p.energy.to))) return false
    if (p !== undefined) {
      const e = p?.energy
      if (
        !s.loaded ||
        !s.job?.count ||
        !e ||
        !int(p.min, 1, 1440) ||
        !int(p.km, 1, 300) ||
        !int(p.fee, 0, 999) ||
        !int(e.used, 1, 100000) ||
        !int(e.add, 0, 120000) ||
        !int(e.toll, 0, 99) ||
        !int(e.delay, 0, p.min) ||
        !int(e.stops, 0, 24) ||
        !s.tank ||
        e.to !== s.tank.raw + (used || 0) ||
        e.from + e.add - e.used !== e.to ||
        p.km !== e.km ||
        p.fee !== e.purchase + e.toll ||
        typeof p.via !== 'string' ||
        p.via.length > 150 ||
        /[<>&]/.test(p.via) ||
        e.usage !== num(e.used) ||
        !['kWh', 'L'].includes(e.unit) ||
        !Number.isFinite(e.price) ||
        e.price < 0.1 ||
        e.price > 12 ||
        e.purchase !== priceOf(e, e.add) ||
        e.value !== Math.round((e.price * e.used) / 1000) ||
        e.total !== e.value + e.toll
      )
        return false
    }
    if (s.job?.pumpTicket !== undefined && (!p?.energy?.add || !deps.Forecourt.paidTrip(s, s.job.pumpTicket, p)))
      return false
    const t = s.tank
    if (t === undefined) return true
    const car = deps.Motorpool.profile(s)
    return (
      !!car &&
      !!t &&
      t.id === order(s, car) &&
      int(t.raw, 0, capacity(car)) &&
      int(t.last, -1, s.t) &&
      int(t.prime, 0, s.t + 90 * 60) &&
      (!t.prime || car.drive === 'electric')
    )
  }
  const poor = (s: State, v: Reading) => v.range < 8 && s.l.cash < 1500
  function offer(s: State, key: string, mode: unknown) {
    const v = status(s)
    if (!v) return null
    const busy = s.mode !== 'city' || s.loaded || s.journey || s.bench || s.shift || s.vendor?.shift || s.cooking
    const blocked = busy ? '先把手上的事办完。' : s.parking?.hold ? '车还在停车场，补缴取车再来。' : ''
    if (key === 'fill' && (mode === 'small' || mode === 'full' || mode === 'meter')) {
      const due = v.full - v.raw
      const n = Math.min(due, mode === 'small' ? (v.ev ? 6000 : 4000) : due, v.limit)
      const fee = priceOf(v, n)
      const name =
        mode === 'small'
          ? v.ev
            ? '快充一段'
            : '少加一点'
          : mode === 'meter'
            ? '按预算加注'
            : n < due
              ? '按站限补给'
              : v.ev
                ? '充至满电'
                : '加满油箱'
      const min = fillTime(v, n)
      return {
        name,
        n,
        fee,
        min,
        reason:
          blocked ||
          (!n
            ? '已经满了。'
            : s.l.cash < (mode === 'meter' ? 1 : fee) * 100
              ? '还差 ' + amount((mode === 'meter' ? 1 : fee) - s.l.cash / 100) + '。'
              : ''),
        detail: units(n, v) + ' · ' + min + ' 分钟',
      }
    }
    if (key === 'prime' && v.ev) {
      const min = 12 + Math.round(clamp(-v.temp / 44) * 16) + v.queue
      const n = 600 + Math.round(clamp(-v.temp / 44) * 1350)
      const fee = priceOf(v, n)
      const reason =
        blocked ||
        (v.prime
          ? '电池已预热。'
          : v.temp > 4
            ? '本桩只在 4℃ 及以下提供预热。'
            : s.l.cash < fee * 100
              ? '余额不足。'
              : '')
      return {
        name: '接桩预热',
        min,
        fee,
        n,
        reason,
        detail: min + ' 分 · 通电 ' + units(n, v) + '，停放保温时限 90 分。',
      }
    }
    if (key === 'cabin' && v.ev && s.retrofit?.installed?.cell) {
      const r = s.retrofit
      const km = mode === 20 || mode === 30 ? mode : 10
      const cap = houseCapacity(s)
      const max = (p: Reading) => spareCharge(p, km)
      let n = Math.max(0, Math.min(cap - r.power, max(v)))
      if (n > 0) {
        const finish = status({ ...s, t: s.t + (5 + Math.ceil(n / spacing('cabin'))) * 60 })
        n = Math.max(0, Math.min(n, finish ? max(finish) : 0))
      }
      const min = n ? 5 + Math.ceil(n / spacing('cabin')) : 0
      const reason =
        blocked ||
        houseIssue(s, min, true) ||
        (n && deps.CabinAir.coldTransfer(s, min) ? '外放温度保护，驻车电源座拒接。' : '') ||
        (r.power === cap ? '驻车电已满。' : !n ? '给返程留' + km + ' 公里，暂不能外放。' : '')
      return {
        name: '接驻车电源座',
        min,
        fee: 0,
        n,
        reason,
        detail:
          '转出 ' +
          units(5 * n, v) +
          ' · ' +
          min +
          ' 分 · 驻车电至 ' +
          (cap ? Math.floor(((r.power + n) * 100) / cap) : 0) +
          '%',
      }
    }
    if (key === 'shift' && s.pumpShift !== undefined && deps.Forecourt.coupon(s, v)) {
      const n = Math.min(v.full - v.raw, v.ev ? 4400 : 1600)
      return {
        name: '凭抵工券接枪',
        min: 0,
        n,
        fee: 0,
        reason: blocked || (!n ? '已经满了。' : ''),
        detail: units(n, v) + ' · ' + when(s.pumpShift + 7 * D) + ' 前兑换。',
      }
    }
    if (key === 'shift' && poor(s, v)) {
      const min = 80
      const n = Math.min(v.full - v.raw, v.ev ? 4400 : 1600)
      const again = (s.pumpShift ?? -7 * D) + 7 * D
      const clock = minute(s)
      const reason =
        blocked ||
        (again > s.t
          ? when(again) + ' 后再来。'
          : clock < 360 || clock + min > 1260
            ? '白班收包裹，06:00 至 21:00。'
            : v.temp <= -40
              ? '室外货台停工。'
              : deps.Frost.impaired(s)
                ? '手指僵了，先缓一缓。'
                : deps.Metabolism.locked(s)
                  ? deps.Metabolism.stop(s)
                  : deps.W.workSinceRest(s) >= 475
                    ? '得先睡一阵。'
                    : '')
      return {
        name: '给站里分拣包裹',
        min,
        n,
        fee: 0,
        reason,
        detail: '80 分钟换 ' + units(n, v) + (v.ev ? '，附预热' : '') + '。一周一班，不找现。',
      }
    }
    return null
  }
  function act(s: State, key: string, mode: unknown, api: Actions) {
    if (key === 'bay') {
      const q = offer(s, 'fill', 'meter')
      assertRule(q && !q.reason, q?.reason || '要先把车开到站里。')
      deps.Forecourt.begin(s, 'fill', 'meter', api)
      return deps.Forecourt.act(s, 'bay', mode, api)
    }
    const q = offer(s, key, mode)
    assertRule(q && !q.reason, q?.reason || '没有这个补给项目。')
    if (key !== 'cabin') return deps.Forecourt.begin(s, key, mode, api)
    return deps.PowerBay.start(s, 'cabin', 'energy')
  }
  function link(s: State, ui: Pick<Display, 'row'>) {
    const v = status(s)
    return v
      ? ui.row(
          'nav:energy',
          v.ev ? '电池与快充' : '油箱与加油',
          '表显可用 ' + units(v.usable, v),
          '约 ' + v.range + ' km',
          'truck'
        )
      : ''
  }
  function view(s: State, ui: Display) {
    return deps.view(s, ui)
  }
  return Object.freeze({
    status,
    fillTime,
    priceOf,
    write,
    quote,
    atDestination,
    relocation,
    reposition,
    burn,
    auxiliary,
    arrived,
    valid,
    offer,
    act,
    link,
    view,
  })
}
export type EnergyApi = ReturnType<typeof createEnergy>
export type EnergyReading = NonNullable<ReturnType<EnergyApi['status']>>

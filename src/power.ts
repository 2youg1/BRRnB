import * as Schema from 'effect/Schema'
import type { WorldState } from './state'
import type { BorrowedPower } from './charging'

type Cell = WorldState['p']
type Hour = { hour: number; spent: Record<string, number>; fg: number }
export type PhoneUse = { since: number; hours: Hour[] }
export type Handset = { at: number; temp: number }
interface State extends WorldState {
  phoneUse?: PhoneUse
  handset?: Handset
  borrowedPower?: BorrowedPower
  linqin?: { seconds: number; at: number }
  warming?: boolean
  recline?: boolean
  parked?: boolean
  reading?: boolean
  lodging?: string
  freezing?: boolean
}
type Dependencies = {
  moisture?: { coat(s: State): number; warmth(s: State): number }
  live(s: State, seconds: number): void
  outside: (s: State) => number
}
const isHandset = Schema.is(
  Schema.Struct({
    at: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
    temp: Schema.Finite.check(Schema.isBetween({ minimum: -65, maximum: 65 })),
  })
)

export function createPower(deps: Dependencies) {
  const design = 5000
  const original = 1000
  const unitsPerMah = 240000
  const idlePerSecond = (unitsPerMah * 15) / 3600
  const wearPerThousand = 3
  const units = (mah: number) => Math.round(mah * unitsPerMah)
  const mah = (value: number) => value / unitsPerMah
  const playback = (585 * unitsPerMah) / 3600
  const labels: Readonly<Record<string, string>> = Object.freeze({
    fun: '林檎短剧',
    jobs: '跑一趟',
    shop: '邻里购',
    body: '知身',
    info: '沧讯',
    bank: '泽行',
    ask: '问津',
    wallet: '钱包',
    call: '电话',
    civic: '市民服务',
    work: '工牌与照明',
    idle: '系统待机',
  })
  const hourOf = (t: number) => Math.floor(t / 3600)
  const firstHour = (t: number) => Math.max(0, Math.floor(t / 86400) - 6) * 24
  function log(s: State, at: number, key: string, amount: number, fg = 0) {
    if (!amount) return
    const usage: PhoneUse = (s.phoneUse ??= { since: at, hours: [] })
    const rows = usage.hours
    const hour = hourOf(at)
    let r = rows.at(-1)
    if (r?.hour !== hour) {
      while (rows.length && rows[0].hour < firstHour(at)) rows.shift()
      r = { hour, spent: {}, fg: 0 }
      rows.push(r)
    }
    r.spent[key] = (r.spent[key] || 0) + amount
    r.fg += fg
  }
  function validUsage(s: State) {
    const u = s.phoneUse
    if (u === undefined) return true
    const whole = (x: number, hi: number) => Number.isSafeInteger(x) && x >= 0 && x <= hi
    return (
      u &&
      whole(u.since, s.t) &&
      Array.isArray(u.hours) &&
      u.hours.length <= 168 &&
      u.hours.every(
        (r, i, rows) =>
          r &&
          whole(r.hour, hourOf(s.t)) &&
          r.hour >= hourOf(u.since) &&
          (!i || rows[i - 1].hour < r.hour) &&
          whole(r.fg, 3600) &&
          r.spent &&
          typeof r.spent === 'object' &&
          !Array.isArray(r.spent) &&
          Object.entries(r.spent).every(([k, n]) => Object.hasOwn(labels, k) && n > 0 && whole(n, units(100000)))
      )
    )
  }
  function report(s: State, week = false, key = '') {
    const start = week ? firstHour(s.t) : Math.floor(s.t / 86400) * 24
    const step = week ? 24 : 1
    const series = Array.from({ length: Math.floor((hourOf(s.t) - start) / step) + 1 }, (_, i) => ({
      at: (start + i * step) * 3600,
      value: 0,
    }))
    const sum: Record<string, number> = {}
    let total = 0,
      fg = 0
    for (const r of s.phoneUse?.hours || []) {
      if (r.hour < start || r.hour > hourOf(s.t)) continue
      const point = series[Math.floor((r.hour - start) / step)]
      fg += r.fg
      for (const [id, n] of Object.entries(r.spent)) {
        sum[id] = (sum[id] || 0) + n
        total += n
        if (!key || id === key) point.value += n
      }
    }
    const apps = Object.entries(sum)
      .map(([id, n]) => ({
        id,
        name: labels[id],
        amount: mah(n),
        percent: (100 * n) / total,
      }))
      .sort((a, b) => b.amount - a.amount)
    const since = Math.max(s.phoneUse?.since ?? s.t, start * 3600)
    const samples = series.map(({ at, value }) => ({ at, value: at + step * 3600 <= since ? null : mah(value) }))
    return { total: mah(total), apps, series: samples, since, fg }
  }

  function battery(capacity: number) {
    return { capacity, charge: capacity, cycles: 0, fullCharges: 0, remainder: 0 }
  }

  function create() {
    return battery(original)
  }

  function replace(p: Cell) {
    return Object.assign(p, battery(design))
  }

  function available(p: Cell, tempC = 20) {
    if (!Number.isFinite(tempC)) throw new RangeError('手机温度无效')
    const fraction = Math.min(0.34, Math.max(0, (5 - tempC) * 0.008))
    const reserve = Math.round(units(p.capacity) * fraction)
    return Math.max(0, units(p.charge) - reserve)
  }

  function info(p: Cell, tempC?: number) {
    const usable = available(p, tempC)
    const percent = usable ? Math.max(1, Math.round((100 * usable) / units(p.capacity))) : 0
    return {
      design,
      capacity: p.capacity,
      charge: p.charge,
      health: (p.capacity * 100) / design,
      percent,
      usable: mah(usable),
      locked: mah(units(p.charge) - usable),
      cycles: p.cycles,
      fullCharges: p.fullCharges,
    }
  }

  function use(p: Cell, amount: number, tempC?: number) {
    if (!Number.isFinite(amount) || amount < 0) return false
    const cost = units(amount)
    if ((amount > 0 && !cost) || cost > available(p, tempC)) return false
    p.charge = mah(units(p.charge) - cost)
    return true
  }

  function idle(p: Cell, seconds: number, tempC?: number) {
    if (!Number.isSafeInteger(seconds) || seconds < 0) throw new RangeError('待机时长无效')
    const spent = Math.min(available(p, tempC), seconds * idlePerSecond)
    p.charge = mah(units(p.charge) - spent)
    return mah(spent)
  }
  function spend(s: State, key: string, amount: number, tempC?: number) {
    if (s.phoneOff || !Object.hasOwn(labels, key) || !use(s.p, amount, tempC)) return false
    log(s, s.t, key, units(amount))
    return true
  }

  function fill(p: Cell, percent = 100, continuing = false) {
    if (!Number.isInteger(percent) || percent <= 0 || percent > 100) return false
    const capacity = units(p.capacity)
    const charge = units(p.charge)
    if (charge >= Math.round((capacity * percent) / 100)) return false
    const budget = capacity * 1000 + charge * wearPerThousand + p.remainder
    const nextCapacity = Math.min(capacity - 1, Math.round((budget * 100) / (100000 + percent * wearPerThousand)))
    const nextCharge = Math.round((nextCapacity * percent) / 100)
    if (nextCharge <= charge) return false
    p.remainder = budget - nextCapacity * 1000 - nextCharge * wearPerThousand
    p.capacity = mah(nextCapacity)
    p.charge = mah(nextCharge)
    if (!continuing) p.cycles++
    if (percent === 100) p.fullCharges++
    return true
  }

  function add(p: Cell, amount: number, continuing = false) {
    if (amount < 1) return false
    const nextCharge = units(p.charge) + amount
    if (nextCharge >= units(p.capacity)) return fill(p, 100, continuing)
    const wear = amount * wearPerThousand - p.remainder
    const next = units(p.capacity) - Math.round(wear / 1000)
    if (next <= nextCharge) return fill(p, 100, continuing)
    p.remainder = Math.round(wear / 1000) * 1000 - wear
    p.capacity = mah(next)
    p.charge = mah(nextCharge)
    if (!continuing) p.cycles++
    return true
  }
  function topUp(p: Cell, mahIn: number) {
    return Number.isSafeInteger(mahIn) && mahIn > 0 && add(p, units(mahIn))
  }
  const ceiling = 20
  const rate = (watts: number) => Math.min(ceiling, watts) * 3.6
  function minutes(p: Cell, watts: number, percent = 100, limit = Infinity) {
    if (
      !Number.isFinite(watts) ||
      watts <= 0 ||
      !Number.isFinite(percent) ||
      percent <= 0 ||
      percent > 100 ||
      !(limit > 0)
    )
      return 0
    const needed = Math.min((p.capacity * percent) / 100 - p.charge, limit)
    const fast = Math.max(0, p.capacity * 0.8 - p.charge)
    return needed > 0 ? Math.ceil((needed + Math.max(0, needed - fast)) / rate(watts) - 1e-10) : 0
  }
  function transfer(
    p: Cell,
    watts: number,
    minutes: number,
    limit = Infinity,
    percent = 100,
    continuing = false
  ) {
    if (
      !Number.isFinite(watts) ||
      watts <= 0 ||
      !Number.isFinite(minutes) ||
      minutes <= 0 ||
      !Number.isInteger(percent) ||
      percent < 1 ||
      percent > 100 ||
      !(limit > 0)
    )
      return 0
    const before = units(p.charge)
    const target = Math.round((units(p.capacity) * percent) / 100)
    const budget = units(rate(watts) * minutes)
    const fast = Math.max(0, Math.round(units(p.capacity) * 0.8) - before)
    const amount = Math.min(units(limit), budget - Math.ceil(Math.max(0, budget - fast) / 2))
    if (amount >= target - before) fill(p, percent, continuing)
    else add(p, amount, continuing)
    return mah(units(p.charge) - before)
  }
  const warmed = (s: State) => s.mode === 'office' || s.warmUntil > s.t
  const insulation = (s: State) => 1.4 * (deps.moisture?.coat(s) ?? (s.items?.jacket ? 5 : 0))
  const valid = (s: State) =>
    (s.phoneOff === undefined || s.phoneOff === true) &&
    validUsage(s) &&
    !!s.p &&
    Number.isFinite(s.p.capacity) &&
    s.p.capacity > 0 &&
    s.p.capacity <= design &&
    Number.isFinite(s.p.charge) &&
    s.p.charge >= 0 &&
    s.p.charge <= s.p.capacity &&
    Number.isSafeInteger(s.p.fullCharges) &&
    s.p.fullCharges >= 0 &&
    Number.isSafeInteger(s.p.cycles) &&
    s.p.cycles >= s.p.fullCharges &&
    Number.isSafeInteger(s.p.remainder) &&
    Math.abs(s.p.remainder) <= 505 &&
    (s.handset === undefined || (isHandset(s.handset) && s.handset.at <= s.t))

  function surroundings(s: State, outside: number) {
    if (warmed(s)) return [18, 0]
    if (s.labor === 'drive') {
      const draft = (s.door >= 4 ? 3 : 0) + (s.cabin?.vent ? 2 : 0)
      const cabin = s.cabin?.temp ?? outside
      return [Math.max(8, Math.min(19, outside + 21)) - draft, cabin < 0 ? 23 : 13]
    }
    if (s.asleep || s.recline || s.parked) {
      if (s.lodging === 'hotel') return [18, 14]
      const cabin = s.cabin?.temp ?? outside
      const covered = s.asleep ? !s.freezing : s.warming
      const layers = insulation(s) + (deps.moisture?.warmth(s) || 0) * 0.6
      const target = cabin + layers
      return [Math.min(18, covered ? Math.max(8, target) : target), 32]
    }
    if (s.warming || s.reading || s.labor === 'inside' || (!s.labor && s.inside)) return [18, 14]
    const coat = insulation(s)
    return [Math.min(32, outside + coat), 14 + coat * 1.45]
  }

  function temperature(s: State, outside: (s: State) => number) {
    if (warmed(s)) return 18
    const current = s.handset?.at === s.t ? s.handset.temp : outside(s) + insulation(s)
    return Math.round(current * 10) / 10
  }

  function advance(s: State, seconds: number, outside: (s: State) => number, drain = 1) {
    const air = outside(s)
    const [target, tau] = surroundings(s, air)
    let temp = warmed(s) ? 18 : s.handset?.at === s.t ? s.handset.temp : air + insulation(s)
    const rate = s.phoneOff ? 0 : idlePerSecond * drain
    const app = !s.phoneOff && s.streaming ? playback : 0
    let passed = 0
    while (passed < seconds) {
      const at = s.t + passed
      let dt = Math.min(seconds - passed, 300 - (at % 300))
      if (app) {
        const supply = s.borrowedPower?.plugged ? 60 : dt
        dt = Math.max(1, Math.min(dt, supply, Math.ceil(available(s.p, temp) / (rate + app))))
      }
      const half = tau ? Math.exp(-dt / (120 * tau)) : 0
      const middle = target + (temp - target) * half
      const spent = Math.min(available(s.p, middle), dt * (rate + app))
      const service = app ? Math.round((spent * app) / (rate + app)) : 0
      s.p.charge = mah(units(s.p.charge) - spent)
      log(s, at, 'idle', spent - service)
      if (app) log(s, at, 'fun', service, dt)
      if (s.borrowedPower?.plugged) deps.live(s, dt)
      temp = target + (middle - target) * half
      passed += dt
      if (app && !available(s.p, Math.round(temp * 10) / 10)) break
    }
    s.handset = { at: s.t + passed, temp }
    return passed
  }

  function context(s: State) {
    if (s.linqin && s.linqin.seconds >= 900 && s.t - s.linqin.at < 300) return '后盖发烫，刚换了只手。'
    const temp = temperature(s, deps.outside)
    if (temp <= -7) return '背壳冰得拿不住，换只手才按得下侧键。'
    if (temp < 5) return '金属边框凉得硌手。'
    if (s.warmUntil > s.t) return '后盖还留着余温。'
    return temp < 15 ? '后盖摸着有些凉。' : '机身摸着不凉。'
  }

  return Object.freeze({
    create,
    info,
    use,
    spend,
    report,
    idle,
    fill,
    topUp,
    ceiling,
    minutes,
    transfer,
    replace,
    valid,
    temperature,
    advance,
    context,
  })
}
export type PowerApi = ReturnType<typeof createPower>

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { runtime } from './game.ts'
import type { WorldState, LedgerEntry, Seed, StepResult, WorldCommand, StartSettings } from '../src/core'
import type { WorkPunch, Freight } from '../src/work-state'
import type { RetrofitPart } from '../src/vehicle-power'
import solve from './season-solver.ts'

const {
  Admission,
  Benefits,
  Camp,
  Driving,
  Galley,
  Laundry,
  Workshop,
  W,
  WorldSeed,
  Dispatch,
  Trades,
  Supply,
  Winter,
  Garage,
  Shangnanze,
  Blocks,
  Moisture,
  Frost,
  Exposure,
  Retrofit,
  Energy,
  Workload,
  Parking,
  Metabolism,
  Hydration,
  Pantry,
  Cargo,
  Charging,
  Stalls,
  Grocer,
  Provisions,
  Platform,
  Rhinitis,
} = runtime
type Step = (previous: WorldState, ...args: WorldCommand) => WorldState | null
type Handles = { handles(state: WorldState, ...args: WorldCommand): boolean }
type Service = Handles & { command(state: WorldState, ...args: WorldCommand): WorldCommand }
type Visit<T> = Handles & { visit(state: WorldState, step: Step, ...args: WorldCommand): T }
type Driver = { command(state: WorldState): WorldCommand }
type Action = [string, (string | number)?]
const require = createRequire(import.meta.url)
const post: Service = require('./post-service.js')
const teller: Service = require('./teller-service.js')
const mobileService: Service = require('./mobile-service.js')
const bay: Handles & Driver & { open(...args: WorldCommand): WorldCommand } = require('./power-bay-service.js')
const hawker: Handles & {
  command(state: WorldState, kind: string, id: string | number | undefined | null): WorldCommand
} = require('./hawker-service.js')
const market: Visit<WorldState | null> = require('./produce-service.js')
const retail: Visit<WorldState | null> = require('./retail-service.js')
const bath: Handles & { visit(state: WorldState, step: Step): WorldState | null } = require('./bath-service.js')
const haven: Visit<boolean> = require('./shelter-service.js')
const hotel: Visit<boolean> = require('./hotel-service.js')
const campDriver: {
  gesture(state: WorldState, kind: string, minutes: unknown): WorldCommand | null
} = require('./camp-driver.js')
const route: {
  pedal(key: string): boolean
  guard(): (input: WorldCommand) => void
  next(state: WorldState): WorldCommand
} = require('./follow-route.js')
const transit: Driver = require('./transit-service.js')
const waterpost: Driver = require('./waterpost-service.js')
const forecourt: Driver = require('./forecourt-service.js')
const dock: Driver = require('./dock-service.js')
const workshopService: (state: WorldState) => Action = require('./workshop-service.js')
const laundry: { next(state: WorldState): Action } = require('./laundry-service.js')
const pickup: {
  ticket(state: WorldState, quote: Parameters<typeof Platform.ticket>[1]): ReturnType<typeof Platform.ticket>
  visit(state: WorldState, step: Step, id: number): WorldState | null
} = require('./pickup-service.js')

export const policies = [
  'prepared',
  'dorm',
  'plus',
  'observant',
  'ultra',
  'frugal',
  'credit',
  'mobile',
  'overtime',
  'rotate',
  'maxed',
] as const
export type Policy = (typeof policies)[number]
type Counts = Record<string, number>
type DayActions = { attempts: number; rejected: number; charges: number; subscriptions: string[] }
type FirstCold = {
  day: number
  cash: number
  meals: number
  heat: number
  ready: boolean
  van: boolean
  pack?: string
  range: number
}
type SeasonDay = {
  day: number
  weather: string
  zone: number
  job: number | null
  cash: number
  due: number
  debt: number
  cold: number
  meals: number
  heat: number
  alert: number
  registered: number
  at: string
  work: number
  fees: number
  minutes: number
  road: number
  decision: 'weather' | 'prepare' | 'recover' | 'cash' | 'rush' | 'work'
  reserve: number
  netChange: number
  charge: number
  capacity: number
  reserveEnergy?: number
  empty: number
  strain: number
  blue: number
}
export type SeasonOptions = {
  setup?: StartSettings
  days?: boolean
  kit?: string[]
  pack?: string
  civic?: boolean
  limit?: number
  restoreEvery?: number
  room?: number
  heat?: number
  buffer?: number
  reserve?: number
  coldReserve?: number
  onAwake?(state: WorldState, day: number): void
  onDay?(state: WorldState, row: SeasonDay): void
  trace?(previous: WorldState, command: WorldCommand, result: StepResult): void
}
function validPolicy(value: string): value is Policy {
  return policies.some((k) => k === value)
}
const describe = (part: WorldCommand[number]) =>
  typeof part === 'object' && part !== null ? Object.prototype.toString.call(part) : String(part ?? '')
const commandText = (args: WorldCommand) => args.map(describe).join(' ')
const increment = (o: Counts, k: string, n = 1) => {
  o[k] = (o[k] || 0) + n
}
const total = (rows: { amount: number }[]) => rows.reduce((n, v) => n + v.amount, 0)
const outside = new Set([1, 6, 9, 13, 17, 18, 21])

const refund = (e: LedgerEntry) => e.amount > 0 && (('housePower' in e && e.housePower) || Charging.refunded(e))

export function cashflow(s: WorldState) {
  const group = () => ({ days: 0, paid: 0, spent: 0, lent: 0, refunded: 0, returned: 0, advanced: 0, outlay: 0 })
  const work = group(),
    rest = group()
  const active = (d: number) => (s.workDays.includes(d) ? work : rest)
  for (let d = 1; d <= W.day(s); d++) active(d).days++
  const roles: Record<string, { count: number; gross: number; outlay: number; earned: number; pending: number }> =
    {}
  const loans = s.l.entries.filter((e) => e.label === '周转借款')
  const shifts = s.l.entries.filter((e) => e.kind === 'wage')
  const pending = s.l.pending
  const round = (n: number) => Math.round(n) / 100
  const reclaimed = (rows: { advance?: number }[]) => rows.reduce((n, e) => n + (e.advance || 0), 0)
  for (const row of [...shifts, ...pending]) {
    const job = (roles[row.label] ??= { count: 0, gross: 0, outlay: 0, earned: 0, pending: 0 })
    job.count++
    job.gross += row.amount
    job.outlay += row.advance || 0
    job.earned += row.amount - (row.advance || 0)
    if ('due' in row && row.due !== undefined) job.pending += row.amount - (row.advance || 0)
  }
  for (const job of Object.values(roles))
    for (const k of ['gross', 'outlay', 'earned', 'pending'] as const) job[k] = round(job[k])
  for (const item of s.l.entries) {
    const day = Math.min(W.day(s), Math.floor(item.at / W.D) + 1)
    const g = active(day)
    if (item.amount < 0) g.spent -= item.amount
    if (item.kind === 'wage') g.paid += item.amount - (item.advance || 0)
    if (item.label.startsWith('垫付 · ')) g.advanced -= item.amount
    if (refund(item)) g.refunded += item.amount
    if (item.label === '周转借款') g.lent += item.amount
    if (item.principal && item.amount < 0) g.returned += item.principal
  }
  const advance = reclaimed(shifts) + reclaimed(pending)
  const coverage = work.advanced + rest.advanced
  const earned = total(shifts) + total(pending) - advance
  const spending =
    work.spent + rest.spent - work.refunded - rest.refunded - advance - work.returned - rest.returned
  for (const g of [work, rest]) {
    g.outlay = g.spent - g.refunded - g.advanced - g.returned
    for (const k of ['paid', 'spent', 'lent', 'refunded', 'returned', 'advanced', 'outlay'] as const)
      g[k] = round(g[k])
  }
  const position = Garage.position(s)
  const civic = Benefits.status(s).balance * 100
  const net = position.net - civic
  return {
    received: round(total(shifts) - reclaimed(shifts)),
    pending: round(total(pending) - reclaimed(pending)),
    earned: round(earned),
    advances: round(advance),
    unrecovered: round(coverage - advance),
    outlay: round(spending),
    operating: round(earned - spending),
    civic: round(civic),
    borrowed: round(total(loans)),
    vehicle: round(position.vehicle),
    cashNet: round(net - position.vehicle),
    net: round(net),
    byPaymentDay: { work, rest },
    roles,
  }
}

function calendar(s: WorldState, actions: Partial<Record<number, DayActions>>) {
  const rows = Array.from({ length: W.day(s) }, (_, i) => ({
    day: i + 1,
    date: W.date(i * W.D).md,
    income: 0,
    spent: 0,
    wages: 0,
    earned: 0,
    cash: 0,
    due: 0,
    worked: s.workDays.includes(i + 1),
    jobs: new Array<string>(),
    food: new Array<string>(),
    minutes: {},
    ...actions[i + 1],
  }))
  const at = (t: number) => rows[Math.min(rows.length - 1, Math.floor(t / W.D))]
  for (const x of s.l.entries) {
    const row = at(x.at)
    if (x.amount > 0) row.income += x.amount
    else row.spent -= x.amount
    if (x.kind === 'wage') row.wages += x.amount
  }
  for (const p of s.punches || []) {
    at(p.at).earned += p.gross * 100
    rows[p.day - 1].jobs.push(Dispatch.titles({ ...s, punches: [p] })[0])
  }
  for (const e of s.eaten) at(e.at).food.push(e.label)
  for (const a of s.trail || [])
    for (let t = a.start; t < a.end;) {
      const to = Math.min((Math.floor(t / W.D) + 1) * W.D, a.end)
      increment(at(t).minutes, a.kind, (to - t) / 60)
      t = to
    }
  let cash = 0,
    due = 0
  for (const row of rows) {
    cash += row.income - row.spent
    due += row.earned - row.wages
    row.cash = cash / 100
    row.due = due / 100
    for (const k of ['income', 'spent', 'earned', 'wages'] as const) row[k] /= 100
  }
  assert.equal(cash, s.l.cash)
  assert.equal(due, W.bills(s))
  return rows
}

export function simulate(seed: Seed = 2030, policy = 'prepared', options: SeasonOptions = {}) {
  assert.ok(validPolicy(policy), policy)
  const van = policy === 'prepared'
  const packType = options.pack || 'rent'
  assert.ok(['new', 'used', 'rent', 'none'].includes(packType))
  const accessories: RetrofitPart[] = ['floor', 'seal', 'pane', 'liner']
  const parts: RetrofitPart[] = packType === 'none' ? accessories : [...accessories, 'cell', 'unit']
  const workshopOpen = () => minute() >= 480 && minute() < 1080
  const station = () => [0, 4, 6, 18].includes(s.loc)
  const battery = () => runtime.HousePower.status(s)
  const install = (action: string) => {
    const v = Retrofit.offer(s, action)
    return !!v && !v.reason && cash() >= v.fee && act('retrofit', action)
  }
  const cheap = policy === 'frugal',
    credit = policy === 'credit',
    rotate = policy === 'rotate'
  const overtime = policy === 'overtime' || rotate
  const mobile = policy === 'mobile' || credit
  const plus = policy === 'plus' || policy === 'observant',
    ultra = policy === 'ultra',
    maxed = policy === 'maxed'
  let s = W.begin(seed, 'start', options.setup)
  const cash = () => s.l.cash / 100
  const net = () => cash() + W.bills(s) / 100 - s.l.debt / 100
  const city = () => s.mode === 'city'
  const minute = () => W.minute(s)
  const d = () => W.day(s)
  const awake = () => city() && minute() >= 360
  const commands: Counts = {},
    blocks: Counts = {},
    sales: Counts = {},
    earnings: Counts = {},
    offDays: Counts = {},
    days: SeasonDay[] = [],
    subscriptions: Counts = {},
    actions: Partial<Record<number, DayActions>> = {}
  let waterpostInputs = 0,
    mobileInputs = 0,
    retailInputs = 0,
    roadInputs = 0,
    pedalStrokes = 0
  let calls = 0,
    alert = 0,
    registered = 0,
    firstCold: FirstCold | null = null,
    loans = 0,
    attempts = 0,
    stopped = ''
  let paid = 0,
    restStreak = 0,
    record = 0,
    subscriptionFees = 0
  let preparing = 0,
    notice = 0,
    forewarned = 0,
    recommendations: { day: number; z: number }[] = [],
    longForecast = false,
    bufferDay = 0
  let workshop = 0,
    camp = 0,
    ready = 0,
    alertRange = -1,
    ordered = 0,
    collected = 0,
    returned = 0
  let missed = 0,
    arrivals = 0,
    doubleDays = 0
  let heatUsed = 0,
    peakWork = 0,
    confined = 0,
    doubleCharge = 0
  const rejections: Counts = {},
    awakenings: Counts = {}
  const noticeSeen = (title: string) => s.history.some((e) => e.title === title)
  let overnightLow: number | undefined
  const outsideNow = () => W.temperature(s)
  const expectedLow = () => Math.min(overnightLow ?? outsideNow(), outsideNow())
  function act(...args: WorldCommand): boolean {
    if (s.mode === 'end') return false
    if (post.handles(s, ...args)) {
      do {
        if (!act(...post.command(s, ...args))) {
          if (s.postShift) assert.ok(act('post', 'leave'))
          return false
        }
      } while (s.mode === 'city' && s.postShift)
      if (s.mode !== 'city') return false
      increment(commands, commandText(args))
      return true
    }
    if (teller.handles(s, ...args)) {
      do {
        if (!act(...teller.command(s, ...args))) {
          if (s.tellerShift) assert.ok(act('teller', 'leave'))
          return false
        }
      } while (s.mode === 'city' && s.tellerShift)
      if (s.mode !== 'city') return false
      increment(commands, commandText(args))
      return true
    }
    if (mobileService.handles(s, ...args)) {
      do {
        if (!act(...mobileService.command(s, ...args))) {
          if (s.mobileShift) assert.ok(act('mobile', 'leave'))
          return false
        }
      } while (s.mode === 'city' && s.mobileShift)
      if (s.mode !== 'city') return false
      increment(commands, args[0])
      return true
    }
    if (bay.handles(s, ...args)) {
      if (!act(...bay.open(...args))) return false
      while (s.mode === 'city' && s.retrofitShift) {
        if (!act(...bay.command(s))) {
          if (s.retrofitShift.paid) throw Error('已付的工单被打断')
          act('retrofit', 'leave')
          return false
        }
      }
      if (s.mode !== 'city') return false
      increment(commands, commandText(args))
      return true
    }
    if (args[0] === 'stall' && hawker.handles(s, ...args)) {
      do {
        if (!act(...hawker.command(s, args[1], args[2]))) return false
      } while (s.hawkerShift && s.mode === 'city')
      if (s.mode !== 'city') return false
      increment(commands, args[0] + ' ' + args[1])
      return true
    }
    if (market.handles(s, ...args)) {
      const done = market.visit(s, (_, ...input) => (act(...input) ? s : null), ...args)
      if (s.produceShift) assert.ok(act('produce', 'leave', 'return'))
      return !!done && !done.produceShift && done.mode === 'city'
    }
    if (retail.handles(s, ...args)) {
      const done = retail.visit(s, (_, ...input) => (act(...input) ? s : null), ...args)
      if (s.retailShift) assert.ok(act('retail', 'leave', 'return'))
      return !!done && !done.retailShift && done.mode === 'city'
    }
    if (bath.handles(s, ...args)) {
      const done = bath.visit(s, (_, ...input) => (act(...input) ? s : null))
      if (s.bathShift) assert.ok(act('bath', 'leave', 'forfeit'))
      return !!done && !done.bathShift && done.mode === 'city'
    }
    if (haven.handles(s, ...args)) {
      const today = d()
      const done = haven.visit(s, (_, ...input) => (act(...input) ? s : null), ...args)
      if (done) {
        increment(commands, args[0] + (args[0] === 'room' ? '' : ' ' + describe(args[1])))
        if (args[0] === 'sleep' && s.dream) increment(awakenings, s.dream.reason)
        if (args[0] === 'winter' && args[1] === 'register') registered = today
      }
      return done
    }
    if (hotel.handles(s, ...args)) {
      const finished = hotel.visit(s, (_, ...input) => (act(...input) ? s : null), ...args)
      if (finished && args[0] === 'sleep') {
        increment(commands, 'sleep hotel')
        if (s.dream) increment(awakenings, s.dream.reason)
      }
      return finished
    }
    const where = Camp.key(s, args[0], args[1])
    if (where && !s.campShift) {
      while (s.mode === 'city') {
        const input = campDriver.gesture(s, where, args[2])
        if (!input) break
        if (!act(...input)) {
          if (s.campShift) act('camp', 'leave')
          return false
        }
      }
      if (s.mode !== 'city') return false
    }
    if (args[0] === 'drive' && !s.journey?.bus && !['stop', 'park', 'back', 'heat', 'relief'].includes(args[1])) {
      roadInputs++
      if (route.pedal(args[1])) pedalStrokes++
    }
    if (args[0] === 'waterpost') waterpostInputs++
    if (args[0] === 'retail' && args[1] !== 'door') retailInputs++
    if (args[0] === 'mobile' && args[1] !== 'door') mobileInputs++
    assert.ok(
      ++calls - roadInputs - retailInputs - waterpostInputs - mobileInputs < 7000 &&
        waterpostInputs < 5400 &&
        mobileInputs < 2100 &&
        retailInputs < 3600 &&
        roadInputs < 7200 &&
        pedalStrokes < 4800,
      'Too many actions on day ' + d()
    )
    const r = W.step(s, ...args)
    if (options.trace) options.trace(s, args, r)
    if (options.days) {
      const row: DayActions = (actions[d()] ??= { attempts: 0, rejected: 0, charges: 0, subscriptions: [] })
      row.attempts++
      if (r.error) row.rejected++
      else if (args[0] === 'mobile' && args[1] === 'pay' && s.mobileShift?.plan !== 'boost') row.charges++
      else if (args[0] === 'subscribe') row.subscriptions.push(args[1] + ':' + describe(args[2]))
    }
    if (r.error) {
      if (where && s.campShift) act('camp', 'leave')
      increment(blocks, args[0] + ' ' + r.error)
      return false
    }
    increment(
      commands,
      args[0] +
        ([
          'retrofit',
          'curtain',
          'care',
          'waterpost',
          'sleep',
          'inn',
          'winter',
          'drive',
          'dispatch',
          'workshop',
          'galley',
          'laundry',
          'cabin',
          'eat',
          'pantry',
          'shelter',
          'stall',
          'grocer',
          'retail',
          'produce',
          'platform',
          'ration',
          'rhinitis',
          'civic',
          'energy',
          'forecourt',
        ].includes(args[0])
          ? ' ' + describe(args[1])
          : '')
    )
    assert.ok(r.s.t >= s.t && r.s.t <= W.end && r.s.l.cash >= 0)
    if (args[0] === 'subscribe') {
      increment(subscriptions, args[1] + ':' + describe(args[2]))
      subscriptionFees += s.l.cash - r.s.l.cash
    }
    if (args[0] === 'sleep' && r.s.dream) increment(awakenings, r.s.dream.reason)
    if (args[0] === 'borrow') loans++
    if (args[0] === 'winter' && args[1] === 'register') registered = d()
    if (args[0] === 'retail' && args[1] === 'pay') {
      assert.ok(s.retailShift)
      for (const { id, qty } of s.retailShift.items) sales[id] = (sales[id] || 0) + qty
    }
    if (args[0] === 'produce' && args[1] === 'pay') {
      assert.ok(s.produceShift)
      for (const { id, qty } of s.produceShift.lines) sales[id] = (sales[id] || 0) + qty
    }
    if (args[0] === 'grocer')
      for (const [id, n] of Object.entries(args[2].items)) sales[id] = (sales[id] || 0) + n
    if (args[0] === 'pantry' && args[1] === 'buy') increment(sales, String(args[2]))
    if (args[0] === 'shelter' && args[1] === 'heat') heatUsed++
    if (args[0] === 'floor' && s.loc === 8 && [2, 4].includes(Number(args[1]))) confined++
    if (args[0] === 'clockin' || args[0] === 'reserve') attempts++
    s = r.s
    if (args[0] === 'walk') {
      while (s.hikeShift && s.mode === 'city') assert.ok(act(...transit.command(s)))
    }
    if (args[0] !== 'waterpost' && s.waterpostShift) {
      while (s.waterpostShift && s.mode === 'city') assert.ok(act(...waterpost.command(s)))
    }
    if (args[0] !== 'forecourt') {
      while (s.forecourtShift && s.mode === 'city') {
        if (!act(...forecourt.command(s))) {
          assert.ok(act('forecourt', 'cancel'))
          while (s.forecourtShift && s.mode === 'city') assert.ok(act(...forecourt.command(s)))
          return false
        }
      }
    }
    if (args[0] !== 'rhinitis' && !s.mobileShift && Rhinitis.pending(s)) {
      if (s.rhinitis?.scene === 1) assert.ok(act('rhinitis', 'unfold'))
      assert.ok(act('rhinitis', 'pocket'))
    }
    return true
  }
  function seat() {
    const q = Admission.breakPlan(s)
    return q.open && cash() >= q.fee && act('care', 'warm')
  }
  function care(force = false) {
    if (!city()) return false
    if (Frost.canShelter(s)) return act('care', Benefits.eligible(s) ? 'shelter' : 'clinic')
    if (((s.chill ?? 0) >= 85 || Frost.level(s) >= 2 || (force && (s.chill ?? 0) >= 65)) && seat()) return true
    if (s.t - s.lastMeal >= 23 * W.H) {
      if (s.meals) return act('care', 'meal')
      if (s.items.food) return act('care', 'bread')
      if (cash() >= 9) return act('care', 'snack')
      if (s.t - s.lastMeal >= 24 * W.H) return act('care', 'aid')
    }
    if ((s.thirst ?? 0) >= (van ? (force ? 28 : 45) : force ? 67 : 88)) return act('care', 'water')
    if (Exposure.warning(s) && s.chill !== undefined && s.chill < 85) return act('care', 'rest')
    return false
  }
  function commute(z: number) {
    if (!city()) return false
    if (s.loc === z) return true
    if (!act('travel', z)) return false
    if (city() && s.journey && !s.transitShift && Exposure.warning(s)) act('drive', 'stop')
    const check = route.guard()
    const drive = () => {
      const input = route.next(s)
      check(input)
      return act(...input)
    }
    while (city() && (s.journey || s.transitShift)) {
      if (drive()) continue
      if (s.transitShift) {
        act('transit', 'leave')
        return false
      }
      care()
      if (city() && s.journey && !drive()) throw Error('Drive blocked')
    }
    return city() && s.loc === z
  }
  function complete() {
    let turns = 0
    while (city() && (s.bench || s.dockShift)) {
      assert.ok(++turns <= 24, 'Unresolved task')
      if (s.dockShift) {
        assert.ok(act(...dock.command(s)))
        continue
      }
      if (care()) continue
      if (Driving.active(s)) {
        const first = pedalStrokes
        for (let i = 0; city() && Driving.active(s); i++) {
          if (Exposure.warning(s) && care()) break
          const extra = pedalStrokes - first
          assert.ok(
            i - extra < 12 && extra <= (s.bench?.cab?.axle?.bay ? 11 : 8) && act(...route.next(s)),
            'Freight drive blocked'
          )
        }
        continue
      }
      assert.ok(s.bench)
      const { items, ref, prompt, mode } = s.bench.task
      const i = solve({ items, ref, prompt, mode })
      assert.ok(Number.isInteger(i) && i >= 0 && i < items.length, 'Unresolved prompt ' + mode + ' ' + prompt)
      if (!act('task', i)) return act('retire') && false
    }
    return city()
  }
  function charge(min = 235) {
    if (!city() || W.power(s).usable >= min) return true
    if (!Moisture.canCharge(s)) act('cabin', 'port')
    if (
      W.power(s).usable < 9 &&
      W.digital(s) >= 300 &&
      s.l.notes !== undefined &&
      s.l.notes < W.chargeFee(s, 100) * 100
    )
      act('wallet', 'boost')
    if (s.p.charge + 0.001 < s.p.capacity && cash() >= W.chargeFee(s, 100)) return act('charge', 100)
    if (W.power(s).locked > 50) return act('warm')
    return false
  }
  function open(k: string, tier: number, upgrade = false) {
    if (!city() || cheap) return false
    if (plus) tier = 1
    const current = W.level(s, k)
    charge(170)
    if ((!current || (upgrade && tier > current)) && W.digital(s) >= W.planPrice(s, k, tier) * 100)
      act('subscribe', k, tier)
    return W.level(s, k) > 0 && act('open', k)
  }
  function well(n: number) {
    if (!city()) return
    if (care()) return
    const room = s.inside && !s.inside.direct
    if (!room && !s.loaded && s.loc === 8 && W.temperature(s) < -7 && n >= 30) {
      for (const id of [4, 2]) {
        const f = Blocks.plan(s, 8, id)
        if (!f.reason && f.travel && (!f.limit || id === 4) && act('floor', id)) return
      }
    }
    if (!room && !s.loaded && Garage.model(s) !== 'none' && (n >= 30 || !W.daylight(s))) {
      const q = W.shelter(s)
      if (!q.ticket?.issue && q.min > 0 && q.min <= n && cash() >= q.fee) {
        if (q.safe && act('shelter', 'plain')) return
        if (!q.warm && s.heat && W.shelter(s, true).safe && act('shelter', 'heat')) return
      }
    }
    if (!room && W.temperature(s) < -7 && Blocks.hubs[s.loc] && !s.loaded) {
      const f = Blocks.hubs[s.loc].floors.find((f) => f.kind === 'bench' && f.start === 0 && f.finish === 24)
      if (f && !Blocks.plan(s, s.loc, f.id).reason && act('floor', f.id)) return
    }
    if (!room && W.temperature(s) < -21 && cash() >= 7 && seat()) return
    if (s.inside?.direct || !act('wait', [360, 180, 60, 30].find((v) => v <= n) || 30)) seat()
  }
  function waitUntil(mins: number) {
    const today = d()
    let count = 0
    while (awake() && d() === today && minute() < mins && ++count < 35) {
      const before = s.t
      well(mins - minute())
      if (s.t === before) break
    }
  }
  const boxes = () =>
    (s.pantry?.lots || []).filter((row) => row.until > s.t && Provisions.item(row.key)?.kind === 'meal')
  const stock = (key: 'heat' | 'meals') =>
    key === 'meals' ? s.meals + boxes().reduce((n, row) => n + row.qty, 0) : s[key]
  function packedMeal() {
    const pack = boxes().sort((a, b) => a.until - b.until)[0]
    if (pack && act('ration', pack.key, 'eat')) return true
    return !!s.meals && act('eat', 'meal')
  }
  function dine(key: string) {
    if (!act('galley', 'order', key) || !act('galley', 'cook') || !city()) return false
    const ticket = s.galleyShift
    assert.ok(ticket && 'bill' in ticket)
    if (!act('galley', 'collect', Galley.queue(ticket)) || !city()) return false
    const seat = Galley.seats(s).find((t) => !t.occupied)
    assert.ok(seat)
    return act('galley', 'seat', seat.key) && act('galley', 'eat')
  }
  function meal(type = 0) {
    if (!city()) return
    if (s.items.food) return act('eat', 'food')
    const kitchen = Winter.kitchen(s)
    if (stock('meals') && (!kitchen.open || (type === 1 && !kitchen.limited) || cash() < 45)) return packedMeal()
    if (kitchen.open && !cheap && (type === 1 || (type === 0 && cash() >= 120) || kitchen.limited)) {
      const i = Shangnanze.roles[s.loc].indexOf('meal')
      const site = i >= 0 ? W.visitPlan(s, s.loc, i) : null
      const stand = Stalls.local(s)
      if (
        stand.open &&
        stand.recipe.meals &&
        stand.price <= cash() &&
        (!site?.open || stand.price <= site.fee + 2) &&
        act('stall', 'hot', stand.id)
      )
        return true
      if (site?.open && site.fee <= cash() && dine('local')) return true
    }
    if (cheap && cash() >= 9) return act('care', 'snack')
    if (kitchen.open && cash() >= W.bowlPrice(s) && dine('soup')) return true
    if (stock('meals')) return packedMeal()
    if (cash() >= 9) return act('care', 'snack')
    return care()
  }
  const trailMix = ['s37', 's03', 's28', 's33', 's44', 's108', 's41', 's126', 's42', 's106', 's152']
  const produce = ['f25', 'f26', 'f165', 'f164', 'f163']
  function pickFood(keys: string[]) {
    const list = keys.filter((k) => {
      if (!Provisions.has(s, k)) return false
      const entry = Provisions.item(k)
      assert.ok(entry?.nutrients, k)
      return !Metabolism.gate(s, { ...entry, nutrients: entry.nutrients })
    })
    if (!list.length) return false
    const choice = s.pantry?.lots.find((x) => x.until > s.t && list.includes(x.key))?.key || list[0]
    return act('ration', choice, 'eat')
  }
  function groceries(cold: boolean) {
    if (!city() || cash() < 100) return
    const qty = (keys: string[]) => keys.reduce((n, id) => n + Provisions.qty(s, id), 0)
    const extra = preparing && !firstCold && alertRange <= 4
    const target = extra ? 6 : cold ? 3 : 2
    if (qty(trailMix) >= (extra ? target : 1) && qty(produce)) return
    const shops = Grocer.channels(s).filter((v) => v.id !== 'online' && v.open)
    const recent = s.eaten.slice(-12).map((e) => e.label)
    for (const id of ['mart', 'shop', 'market']) {
      if (!shops.some((x) => x.id === id)) continue
      const items: Counts = {}
      const choose = (keys: string[], count: number) => {
        let need = count - qty(keys)
        if (need <= 0) return
        const sorted = []
        for (const k of keys) {
          const line = Grocer.quote(s, id, k)
          if (line?.stock && !line.reason) sorted.push(line)
          if (sorted.length >= Math.max(3, need)) break
        }
        sorted.sort(
          (a, b) => Number(recent.includes(a.name)) - Number(recent.includes(b.name)) || a.price - b.price
        )
        for (const item of sorted) {
          const n = Math.min(need, item.stock, extra ? 2 : 1)
          items[item.id] = n
          need -= n
          if (!need) return
        }
      }
      choose(trailMix, target)
      choose(produce, 1)
      if (!Object.keys(items).length) continue
      const base = Grocer.basket(s, id, items)
      const q = base.coupon && base.subtotal >= base.coupon.threshold ? Grocer.basket(s, id, items, true) : base
      if (q.reason || q.total > cash() - 40 || minute() + q.min > 1270) continue
      if (act('grocer', id, { items, coupon: !!q.discount })) return
    }
  }
  function supper() {
    if (!city() || !van) return
    const instrument = W.instrument(s, 'body') >= 2 && open('body', 2)
    const today = instrument ? Metabolism.chart(s).at(-1) : null
    const need = () => {
      if (!instrument) return s.workDays.includes(d()) || s.empty >= 12
      const row = Metabolism.chart(s).at(-1)
      assert.ok(row)
      const sleep = Math.max(0, 1440 - minute()) / 60
      return row.kcal < row.burn + sleep * 70 - 100 || Metabolism.observe(s)[0].level > 0
    }
    if (today && today.vitamin < 35) pickFood(produce)
    if (need()) {
      if (!pickFood(trailMix) && cash() >= 9 && Supply.quote(s, 'meals', 9).stock) act('care', 'snack')
      if (instrument && need()) {
        const nutrients = Metabolism.profile('红豆面包')
        assert.ok(nutrients)
        if (!Metabolism.gate(s, { kind: 'meal', nutrients })) pickFood(trailMix)
      }
    }
    if ((s.thirst ?? 0) >= 32) act('care', 'water')
  }
  function side() {
    if (!city() || cheap || cash() < 80) return
    const menu = Pantry.nutrition(s)
    const select: ('egg' | 'fruit' | 'veg')[] =
      menu.seen[1] < 2 && d() % 2 ? ['egg', 'fruit', 'veg'] : ['fruit', 'veg', 'egg']
    const k = select.find((k) => Supply.quote(s, k, Pantry.pick[k].price).stock > 0)
    if (k && act('pantry', 'buy', k)) act('pantry', 'eat', k)
  }
  function shop(key: 'heat' | 'meals', n: number) {
    if (!city() || !W.shopKeys(s).includes(key)) return
    while (city() && stock(key) < n && Supply.shop(s, key).stock > 0 && cash() >= W.localPrice(s, key)) {
      if (key === 'heat' && Provisions.canReceive(s, [{ id: 'd06', qty: 3 }])) break
      if (!act('buy', key)) break
    }
  }
  function order(heat: number, food: number, tier: number) {
    const missingHeat = Math.max(0, heat - s.heat)
    let missingFood = Math.max(0, food - stock('meals'))
    if ((!missingHeat && !missingFood) || cash() < 160 || !open('shop', tier, ultra && tier === 3)) return
    const catalog = Grocer.list(s, 'online')
    const items: Counts = {}
    const pad = catalog.find((it) => it.id === 'd06')
    if (pad?.stock && missingHeat) items[pad.id] = Math.min(missingHeat, pad.stock, 12 - s.heat)
    const choices = catalog
      .filter((it) => it.stock && it.kind === 'meal' && it.days >= 2)
      .sort((a, b) => b.days - a.days || a.price - b.price)
    let foodCount = 0
    for (const it of choices) {
      const qty = Math.min(missingFood, it.stock, it.limit - foodCount, it.days * 2 - foodCount)
      if (qty <= 0) continue
      items[it.id] = qty
      missingFood -= qty
      foodCount += qty
      if (!missingFood) break
    }
    if (!Object.keys(items).length) return
    const coupon = !!Grocer.coupon(s)
    const quote = (express: boolean) => {
      const basket = Grocer.basket(s, 'online', items, coupon, express)
      return 'delivery' in basket ? basket : null
    }
    const regular = quote(false)
    if (!regular) return
    const express = regular.min + regular.handling + minute() > 1290
    const q = express ? quote(true) : regular
    if (!q || q.reason || q.total + 45 > cash() || minute() + q.min + q.handling > 1340) return
    if (!act('grocer', 'online', pickup.ticket(s, q))) return
    const parcel = Platform.orders(s).at(-1)
    if (parcel?.action === 'wait' && !act('platform', 'wait', parcel.id)) return
    if (parcel && city()) pickup.visit(s, (_, ...input) => (act(...input) ? s : null), parcel.id)
  }
  function provisions() {
    if (!city() || cheap || !preparing || minute() > 1290 || cash() < 145) return
    if (!s.pantry?.bag && cash() > 300) act('pantry', 'bag')
    if (van && alertRange > 4) {
      shop('heat', options.heat ?? 12)
      return
    }
    if (s.loc !== 1) shop('meals', van ? 14 : 12)
    const heatTarget = options.heat ?? (mobile || van ? 12 : s.berth?.zone === 8 ? 3 : 6)
    shop('heat', heatTarget)
    if (s.heat < heatTarget || stock('meals') < 10) {
      const tier = ultra ? 3 : 2
      order(heatTarget, 12, tier)
      if (W.instrument(s, 'shop') === 3 && cash() > 400 && minute() < 1080) {
        const hint = W.intel(s, 'shop')[stock('meals') < 8 ? 0 : 1]
        if (hint?.go?.startsWith('nav:area:') && (stock('meals') < 8 || s.heat < heatTarget)) {
          const z = Number(hint.go.split(':')[2])
          if (z !== 1 && commute(z)) {
            shop('meals', 12)
            shop('heat', heatTarget)
          }
        }
      }
    }
  }
  function diversity(history: WorkPunch[]) {
    const latest = history.at(-1)
    if (!latest) return 28
    return -Math.max(0, 12 - d() + latest.day) * 6
  }
  function choose(multiple = false) {
    if (!city() || minute() > 1050) return
    const recommend = (maxed && cash() > 450) || (ultra && cash() > 900 && !subscriptions['jobs:3'])
    const network = open('jobs', recommend ? 3 : cash() > 200 ? 2 : 1)
    const tier = network ? W.level(s, 'jobs') : 0
    const reports = tier ? W.intel(s, 'jobs') : []
    const hints = recommendations.filter((t) => t.day === d())
    if (tier === 3)
      recommendations = reports
        .slice(2)
        .flatMap(({ go }) =>
          go?.startsWith('nav:trade:') ? [{ day: d() + 1, z: Number(go.split(':')[2]) }] : []
        )
    const plans: ({ z: number; value: number } & ({ trade: true; j?: never } | { trade?: false; j: Freight }))[] =
      []
    const freeze = W.temperature(s) < -17
    if (!multiple) {
      for (const j of Trades.all) {
        const z = j.zone
        const r = W.road(s, s.loc, z)
        if (cash() < r.fee || (freeze && outside.has(z)) || r.min > 105) continue
        const onsite = z === s.loc
        if (!onsite && tier < 2 && r.min > 60) continue
        const q = Trades.trip(s, z, r)
        const p = q.j
        if (!p.allowed || !q.hiring || !Dispatch.canApply(s, z, d())) continue
        const wait = q.wait
        if (q.report + 15 >= j.finish * 60 || q.report + q.shift > 1320 || wait > 135) continue
        if (j.delay && cash() < 175 && !(onsite && cash() < 20)) continue
        const seen = (s.punches || []).filter((p) => Dispatch.trade(p) && p.zone === z)
        if (!onsite && seen.filter((p) => d() - p.day < 21).length >= 2) continue
        if (
          onsite &&
          van &&
          'review' in p &&
          p.review.failed.some((item) => !['登记时段', '报到楼层'].includes(item.name))
        )
          continue
        const variation = van
          ? diversity(seen) - j.load * 0.13
          : rotate
            ? (seen.length && seen[seen.length - 1].day >= d() - 7 ? -85 : 0) - j.load * 0.26
            : 0
        const value =
          q.net -
          0.19 * (r.min + wait) -
          0.06 * j.min +
          variation +
          (hints.some((r) => r.z === z) ? 12 : 0) +
          (onsite ? 12 : 0)
        plans.push({ z, value, trade: true })
      }
    }
    for (const j of W.orders(s)) {
      if ((j.pro && tier < 2) || (j.from !== s.loc && !tier) || (j.delay && cash() < 175) || (j.count && freeze))
        continue
      const q = Trades.freight(s, j)
      const { road: r, wait } = q
      const duration = q.drive + q.load
      if (
        cash() < q.advance + (j.count ? 20 : 0) ||
        s.t + (r.min + wait + 20) * 60 >= j.deadline ||
        wait > 90 ||
        minute() + q.minutes > 1310
      )
        continue
      if (
        !Cargo.plan(
          s.bed !== 'removed' && W.spread(s.bed) ? W.folds[s.bed] : s.bed,
          s.locker,
          j.count,
          Garage.model(s),
          s.retrofit?.rail
        ).fits
      )
        continue
      if (['fish', 'icebox'].includes(j.type) && !s.liner) continue
      if (j.type === 'lock' && s.door >= 4) continue
      const past = van ? s.punches.filter((p) => p.job === (j.count ? 'drive' : 'local')) : []
      const variation = van
        ? diversity(past) - j.count * 17
        : rotate
          ? (j.count ? -j.count * 22 : 15) - (s.punches?.at(-1)?.job === (j.count ? 'drive' : 'local') ? 85 : 0)
          : 0
      plans.push({ z: j.from, j, value: q.net - 0.19 * (wait + r.min) - 0.06 * duration + variation })
    }
    return plans.sort((a, b) => b.value - a.value)
  }
  function work(multiple = false) {
    const offers = choose(multiple) || []
    for (const plan of offers.slice(0, 3)) {
      if (!city()) break
      const { z } = plan
      if (plan.trade) {
        let q = Trades.trip(s, z)
        if (!q.local && (!q.post || q.post.stale) && !Dispatch.phone(s, z).reason && W.power(s).usable > 100) {
          if (act('dispatch', 'call', z)) q = Trades.trip(s, z)
        }
        if (q.notice || !q.hiring || q.report + 15 >= q.j.finish * 60 || q.report + q.shift > 1320) continue
        if (!commute(z)) continue
        const role = Trades.all[z]
        waitUntil(role.start * 60)
        if (!awake()) return false
        care(true)
        if (Blocks.hubs[z] && Blocks.here(s, z) !== 0 && !Blocks.plan(s, z, 0).reason) act('floor', 0)
        const actual = Trades.plan(s, z)
        if (actual.reason) {
          missed++
          increment(rejections, actual.reason)
          continue
        }
        arrivals++
        if (!act('clockin', z) || !complete()) return false
        if (!act('clockout', overtime && !rotate ? 1 : 0)) return false
        return complete()
      }
      const j = plan.j
      if (Trades.freight(s, j).issue) continue
      if (j.count && W.spread(s.bed)) act('move', 'bed')
      if ((j.pro || s.loc !== z) && W.level(s, 'jobs') < (j.pro ? 2 : 1)) continue
      if (!act('reserve', j.id, s.loc === z && !j.pro ? 'local' : 'remote')) continue
      if (!commute(z)) {
        if (s.job) act('cancel')
        continue
      }
      waitUntil(j.open * 60)
      care(true)
      if (!s.job || W.jobIssue(s, s.job) || !act('load')) {
        if (s.job) act('cancel')
        continue
      }
      if (!complete() || !act('deliver')) return false
      return complete()
    }
    return false
  }

  function repair() {
    if (s.door <= 0 || cash() < 95 || (!Workshop.open(s) && (minute() > 1080 || !commute(0)))) return false
    if (Workshop.ownerIssue(s) || !act('workshop', 'inspect')) return false
    while (s.workshopShift) {
      if (!act('workshop', ...workshopService(s))) {
        act('workshop', 'quit')
        return false
      }
    }
    return s.door === 0
  }
  function launder(key: string) {
    const q = Laundry.services(s).find((item) => item.key === key)
    if (!q || Laundry.serviceIssue(s, q)) return false
    if (!act('laundry', 'use', key)) return false
    let ok = true
    while (ok && city() && s.laundryShift) ok = act('laundry', ...laundry.next(s))
    if (!ok && s.laundryShift) act('laundry', 'quit')
    return ok
  }
  function paperwork() {
    if (!city() || s.loaded || s.shift || s.bench) return
    if (s.door >= 4) repair()
    if (Dispatch.dirty(s) && !cheap && cash() > 100) launder('uniform')
    const desk = Dispatch.desk(s)
    if (
      desk &&
      !cheap &&
      (s.access?.addressUntil ?? 14) - d() < 4 &&
      minute() >= 60 * desk[3] &&
      minute() < 60 * desk[4] &&
      cash() > 130
    )
      act('dispatch', 'mail')
    if ((s.cabin?.water || 0) > 30 && W.temperature(s) > -24) act('cabin', 'wipe')
    if ((s.cabin?.bedding || 0) > 20 && minute() >= 480 && minute() <= 900 && W.temperature(s) > -16)
      act('cabin', 'air')
  }
  function register() {
    if (!alert || s.berth || !city() || cheap || mobile || minute() > 930 || cash() < 400) return
    if (!Dispatch.hasAddress(s)) {
      if (!commute(8)) return
      const desk = Dispatch.desk(s)
      waitUntil(desk[3] * 60)
      if (!city() || minute() >= desk[4] * 60 || !act('dispatch', 'mail')) return
    }
    const rooms = W.zones
      .map((_, z) => {
        const q = Winter.status(s, z)
        const r = W.road(s, s.loc, z)
        return {
          z,
          room: q.room,
          fee: q.price + 9 * q.night + (r.energy?.total ?? r.fee),
          arrival: minute() + r.min,
        }
      })
      .filter((r) => r.room && r.arrival < 1080 && (options.room === undefined || r.z === options.room))
    const dorm = rooms.sort((a, b) => a.fee - b.fee)[0]
    if (dorm && commute(dorm.z) && !Winter.status(s).reason) act('winter', 'register')
  }
  function reserveCash(civil: ReturnType<typeof Benefits.status>) {
    const recent = Math.min(14, d() - 1)
    const spent = recent
      ? s.l.entries
          .filter(
            (x) =>
              x.at >= (d() - recent - 1) * W.D &&
              x.at < (d() - 1) * W.D &&
              ((x.amount < 0 && x.amount >= -20000) || refund(x))
          )
          .reduce((n, x) => n - x.amount, 0) /
        (100 * recent)
      : 0
    const dailyCost = Math.min(160, Math.max(95, Math.round(spent)))
    const unpaid = civil.rows.filter((x) => !x.paid && x.t <= s.t + 45 * W.D).length * Benefits.monthly
    const fitting = parts
      .filter((k) => !s.retrofit?.installed[k])
      .reduce((sum, k) => {
        const part = Retrofit.offer(s, k)
        assert.ok(part, k)
        return sum + part.fee
      }, 0)
    const pack = battery()
    let batteryCost = 0
    if (packType !== 'none' && !pack?.pack && !returned) {
      if (pack?.order) batteryCost = pack.order.total - pack.order.paid
      else {
        const offer = Retrofit.offer(s, 'order-' + packType)
        if (offer && 'total' in offer) batteryCost = offer.total
      }
    }
    const buffer = options.reserve ?? Benefits.takeHome
    const accident = firstCold ? 0 : (options.buffer ?? Benefits.monthly)
    return buffer + accident + unpaid + fitting + batteryCost + dailyCost * Math.min(30, 101 - d())
  }
  function buyForVan(k: string) {
    if (!W.owned(s, k) && W.shopKeys(s).includes(k) && cash() >= W.localPrice(s, k)) return act('buy', k)
    return false
  }
  function outfit() {
    if (!city() || !preparing) return
    const pack = battery()
    if (firstCold && ready) {
      if (pack?.pack?.kind === 'rent' && expectedLow() > -24 && W.temperature(s) > -22) {
        if (!station() && !commute(4)) return
        waitUntil(480)
        if (workshopOpen() && install('return')) returned = d()
      }
      return
    }
    if (!ready) {
      if (parts.some((k) => !s.retrofit?.installed[k])) {
        if (!station() && !commute(4)) return
        waitUntil(480)
        if (!workshop) workshop = d()
        if (packType !== 'none' && pack && !pack.order && !pack.pack && install('order-' + packType))
          ordered = d()
        for (const k of parts) if (minute() < 1005 && !s.retrofit?.installed[k]) install(k)
        if (parts.some((k) => !s.retrofit?.installed[k])) return
      }
      if (s.retrofit?.installed.unit && s.retrofit.mode !== 'off') install('off')
      if (s.door >= 3) repair()
      const tank = Energy.status(s)
      if (tank && tank.range < 70 && cash() > 450 && !Energy.offer(s, 'fill', 'full')?.reason)
        act('energy', 'fill', 'full')
      if (s.bed === 'removed' || !s.items.curtain || !s.gear?.mesh || !s.gear?.cloth || s.attire !== 'quilted') {
        if (s.loc !== 4 && !commute(4)) return
        for (const k of ['mat', 'quilted', 'mesh', 'cloth', 'curtain']) buyForVan(k)
      }
      if (s.odor === 1) act('air')
      if (s.odor >= 2 && (s.loc === 4 || commute(4)) && W.service(s, 4, 6, 21) && !W.forecast(s).washClosed)
        launder('van')
      if ((s.cabin?.bedding ?? 0) > 10 && s.loc === 4 && minute() < 1260 && !W.forecast(s).washClosed)
        launder('bed')
      const power = battery()
      if (power && packType !== 'none' && !power.live) {
        const { order } = power
        if (!order) {
          if (install('order-' + packType)) ordered = d()
          return
        }
        if (order.until <= s.t) {
          install('cancel')
          return
        }
        if (order.ready >= d() * W.D || !commute(order.zone)) return
        waitUntil(480)
        if (!install('collect')) return
        collected = d()
      }
      if (s.bed !== 'removed' && s.door < 3 && s.items.curtain && !s.odor) ready = d()
    }
    if (
      !firstCold &&
      ready &&
      !camp &&
      ((alertRange >= 0 && alertRange <= 3) || noticeSeen('旅店联合通告')) &&
      commute(5)
    )
      camp = d()
  }
  function restPlan(kind: string, minutes?: number) {
    const plan = W.sleepPlan(s, kind, 0, minutes)
    assert.ok('fee' in plan, plan.issue)
    return plan
  }
  function heating(cold: boolean, night = false) {
    if (!city() || !s.retrofit?.installed.unit || returned || battery()?.live === false) return
    const deep = cold || restPlan('park').cold || W.temperature(s) <= -24 || expectedLow() < -26
    const mode = deep ? (night ? 'night' : 'auto') : 'off'
    if (mode !== s.retrofit.mode) act('retrofit', mode)
    if (!deep) return
    if ((s.cabin?.water ?? 0) > 10) act('cabin', 'wipe')
    if (s.retrofit.ice >= 2 || s.retrofit.lint >= 2100) act('retrofit', 'service')
    if (s.retrofit.power < (night ? 1000 : 1650)) install('charge')
    if (s.heat < 2) shop('heat', 4)
    if (!night && W.temperature(s) < -24 && minute() < 660 && Parking.canBuy(s)) act('permit')
  }
  function getRest(bed: string, minutes?: number) {
    if (Hydration.sensation(s) && cash() >= Hydration.toilet.fee) act('care', 'toilet')
    if (!city()) return false
    const plan = restPlan(bed, minutes)
    if (plan.issue || plan.parkingIssue || (plan.stay && !plan.stay.open) || plan.fee > cash()) return false
    if (minutes) return act('sleep', bed, minutes)
    return act('sleep', bed)
  }
  function morning(day: number) {
    let retry = 0
    for (let pass = 0; city() && (d() === day || minute() < 360) && pass < 24; pass++) {
      const before = s.t
      const remaining = (day * W.D + 6 * W.H - s.t) / 60
      const dream = s.dream
      const short =
        dream &&
        ['noise', 'relocate', 'insomnia', 'checkout', 'cold', 'urge'].includes(dream.reason) &&
        dream.minutes < 345
      if (short && retry < 2 && remaining >= 75) {
        const place = Winter.current(s)
        const minutes = [360, 180, 90].find((n) => n <= remaining + 45)
        const bed = place?.kind || (s.heat && restPlan('park', minutes).cold ? 'heat' : 'park')
        const plan = restPlan(bed, minutes)
        if (plan.feel !== '毫无睡意' && !plan.peril && cash() >= plan.fee) {
          retry++
          if (getRest(bed, minutes)) continue
        }
      }
      if (!care()) {
        const length = [360, 180, 60, 30].find((n) => n <= remaining) || 30
        if (!Winter.current(s) || !act('room', length)) well(length)
      }
      if (s.t === before && !act('wait', 30)) break
    }
  }
  function evening(cold: boolean) {
    if (!city()) return
    const day = d()
    const covered = s.berth && s.t >= s.berth.ready && cold
    if (covered && s.berth && s.loc !== s.berth.zone) commute(s.berth.zone)
    if (
      !(van && camp && (!firstCold || cold)) &&
      !covered &&
      W.restCost(s) > 26 &&
      cash() > 85 &&
      minute() < 1050
    ) {
      const target = [0, 5, 9, 17]
        .map((z) => {
          const r = W.road(s, s.loc, z)
          return { z, fee: r.energy?.total ?? r.fee }
        })
        .sort((a, b) => a.fee - b.fee)[0]
      if (target.fee < W.restCost(s) - 14) commute(target.z)
    }
    if (!city()) return
    paperwork()
    if (s.bed === 'removed' && !cheap && cash() > 395 && W.shopKeys(s).includes('mat')) act('buy', 'mat')
    if (s.bed !== 'removed' && !W.spread(s.bed)) act('move', 'bed')
    if (!cold && cash() > 450 && W.shopKeys(s).includes('curtain') && !s.items.curtain && !cheap)
      act('buy', 'curtain')
    if ((s.curtain || (van && s.items.curtain)) && !s.curtain?.hung && !cheap) act('curtain', 'toggle')
    if (van) heating(cold)
    if (!cheap && !covered && restPlan('park').cold && s.heat < 1) {
      shop('heat', 1)
      if (!s.heat) order(2, 3, 2)
    }
    charge(200)
    waitUntil(1080)
    if (!city()) return
    if (van && s.t - s.lastMeal < 2 * W.H && minute() < 1290)
      waitUntil(minute() + Math.ceil((2 * W.H - (s.t - s.lastMeal)) / 60))
    if (s.t - s.lastMeal >= 2 * W.H) meal(2)
    if (van) supper()
    care()
    waitUntil(cold ? 1200 : 1230)
    if (city() && d() === day && restPlan('park').feel === '毫无睡意') waitUntil(1320)
    if (city() && (s.thirst ?? 0) >= 32) act('care', 'water')
    if (!city()) return
    if (van) heating(cold, true)
    const duration = minute() >= 1320 ? 480 : 540
    const sleep = (kind: string) => restPlan(kind, duration)
    const weather = Winter.status(s)
    let bed =
      weather.open && (cold || sleep('park').peril) ? 'berth' : s.heat && sleep('park').cold ? 'heat' : 'park'
    if (van && sleep(bed).peril && (s.chill ?? 0) >= 40) seat()
    if (sleep(bed).peril && !cheap && policy !== 'mobile') {
      const f = Winter.emergency(s)
      if (W.lodging(s).open && cash() >= W.lodging(s).price) bed = 'hotel'
      else if (f.open && cash() > f.price + 50 && commute(f.zone) && sleep('refuge').stay?.open) bed = 'refuge'
      else if (van) {
        const inn = W.zones
          .map((_, z) => ({ z, q: W.lodging(s, z), r: W.road(s, s.loc, z) }))
          .filter(({ q, r }) => q.open && r.fee + q.price <= cash() && minute() + r.min < 1440)
          .sort((a, b) => a.q.price + a.r.fee - b.q.price - b.r.fee)[0]
        if (inn && commute(inn.z) && sleep('hotel').stay?.open) bed = 'hotel'
      }
    }
    if (!city()) return
    if (sleep(bed).fee > cash()) bed = 'rough'
    if (bed === 'rough' && sleep(bed).parkingIssue) {
      const offer = Energy.offer(s, 'fill', 'small')
      if (offer && !offer.reason && cash() >= offer.fee) act('energy', 'fill', 'small')
    }
    if (!getRest(bed, duration) && bed !== 'rough') getRest('rough', duration)
    morning(day)
  }
  function outlook(day: number) {
    if (ultra && noticeSeen('集体宿舍公告') && outsideNow() <= -21) longForecast = true
    const deeper = longForecast && !alert && cash() > 700
    const tier = (maxed && cash() > 350) || deeper ? 3 : 2
    const info = !cheap && cash() > 90 && open('info', tier)
    const reports = info ? W.intel(s, 'info') : []
    overnightLow = reports[0]?.series?.[1]?.value
    if (!cheap && !bufferDay && expectedLow() <= -16) bufferDay = day
    const bulletin = Winter.status(s)
    const diary = policy === 'observant' && noticeSeen('排队的人')
    if (!notice && bulletin.alert) notice = day
    if (!alert && (notice || diary)) alert = day
    const severe = reports[0]?.series?.findIndex((v) => v.value <= -34) ?? -1
    if (!forewarned && severe >= 0) forewarned = day
    const posted = van && info && W.instrument(s, 'info') >= 2 ? Winter.notice(s) : ''
    const marked =
      posted && Array.from({ length: 8 }, (_, i) => i).find((i) => posted.startsWith(W.date(s.t + i * W.D).md))
    alertRange = typeof marked === 'number' ? marked : severe
    if (van && !preparing && (alertRange >= 0 || noticeSeen('食堂贴告示'))) preparing = day
    if (alert && !preparing && (noticeSeen('旅店联合通告') || (severe > 0 && severe <= 2))) preparing = day
    return bulletin
  }
  function daily() {
    const day = d(),
      was = s.workDays.length
    const shifts = s.punches?.length || 0
    const started = s.t
    const money = cash(),
      charges = s.p.cycles
    const workMinutes = s.workMinutes,
      travelMinutes = s.travelMinutes
    if (options.onAwake) options.onAwake(s, day)
    if (van) {
      charge(125)
      const tank = Energy.status(s)
      if (tank && tank.range < 12 && cash() > 110 && !Energy.offer(s, 'fill', 'small')?.reason)
        act('energy', 'fill', 'small')
    }
    const civil = Benefits.status(s)
    if (!cheap && options.civic !== false) {
      if (!civil.auto && civil.next && !civil.balance) act('civic', 'auto')
      for (const _ of civil.unpaid) {
        if (cash() < Benefits.monthly) break
        if (!act('civic', 'online')) act('civic', 'desk')
      }
    }
    care()
    charge(260)
    const bulletin = outlook(day)
    const cold = Winter.kitchen(s).limited || bulletin.alert.startsWith('持续严寒')
    if (cold && !firstCold)
      firstCold = {
        day,
        cash: cash(),
        meals: stock('meals'),
        heat: s.heat,
        ready: !!s.berth && s.t >= s.berth.ready,
        van: !!ready && !!s.retrofit?.installed.unit && battery()?.live !== false,
        pack: battery()?.pack?.kind,
        range: Energy.status(s)?.range || 0,
      }
    if (credit && !loans && cold && open('bank', 2)) act('borrow', 'app')
    meal()
    if (!city()) return
    if (van && cash() > 80 && W.instrument(s, 'body') < 2) open('body', 2, true)
    paperwork()
    if (van) {
      if (!cold || !ready) outfit()
      if (cold && (!battery()?.order || ready) && commute(5) && !camp) camp = day
      heating(cold)
    } else if (!cold) register()
    const normal = options.reserve ?? 2650
    const extra = bufferDay && !firstCold ? (options.buffer ?? 7 * 90) : 0
    const escrow =
      cheap || !civil.next ? 0 : Math.round(Benefits.monthly * Math.max(0, 1 - (civil.next - s.t) / W.D / 16))
    const reserve = van
      ? reserveCash(Benefits.status(s))
      : escrow +
        Math.min(
          cheap ? 260 : alert && !firstCold ? (options.coldReserve ?? 3800) : normal + extra,
          (101 - day) * (cheap ? 48 : 120)
        )
    const want = overtime || cash() < 150 || net() < reserve
    const recovery = van && (W.tired(s) || Workload.sensation(s) || W.temperature(s) < -25)
    const fitting = van && preparing && !firstCold
    const decision =
      cold && !overtime
        ? 'weather'
        : fitting
          ? 'prepare'
          : recovery
            ? 'recover'
            : !want
              ? 'cash'
              : overtime
                ? 'rush'
                : 'work'
    if (decision === 'work' || decision === 'rush') work()
    if (!city()) return
    if (s.bench || s.shift || s.loaded) throw Error('Outstanding work ' + JSON.stringify(blocks))
    if (overtime && minute() < 835 && s.workDays.length > was) work(true)
    if (!city()) return
    if (s.job && !s.loaded) act('cancel')
    if (cold && s.berth && s.loc !== s.berth.zone) commute(s.berth.zone)
    if (cold && mobile && !s.berth && cash() > 100 && minute() < 900) commute(8)
    if (cold && !cheap && stock('meals') < 4 && cash() > 120) {
      shop('meals', 4)
      if (!stock('meals')) order(2, 4, 2)
    }
    if (s.bed === 'removed' && day === 1 && !cheap && cash() > 395 && commute(2)) act('buy', 'mat')
    if (!cheap && !cold && cash() > 280 && !s.liner && W.shopKeys(s).includes('liner')) act('buy', 'liner')
    if (!cheap && !cold && cash() > 210) {
      shop('meals', 2)
      if (!stock('meals')) {
        const stand = Stalls.local(s)
        if (!stand.packReason) act('stall', 'half', stand.id)
      }
    }
    if (preparing && !firstCold && (!van || ready || battery()?.order)) provisions()
    if (van) groceries(cold)
    if (
      van &&
      (cold || fitting) &&
      (s.curtain?.damp ?? 0) >= 2 &&
      !W.curtainPlan(s, 'dry').error &&
      minute() < 925
    )
      act('curtain', 'dry')
    waitUntil(720)
    if (city() && s.t - s.lastMeal > 2 * W.H) meal(1)
    side()
    if (!city()) return
    if (!cheap && !cold && minute() < 960 && s.blue >= 2 && cash() > 160 && open('fun', 1)) act('listen', 'read')
    const lastMeal = s.eaten.at(-1)
    if (
      !cheap &&
      !cold &&
      minute() < 850 &&
      d() % 3 === 0 &&
      cash() > 250 &&
      lastMeal &&
      lastMeal.at + 3 * W.H > s.t &&
      !s.readings.some((r) => r.at === lastMeal.at) &&
      open('body', van ? 2 : 1) &&
      lastMeal.at + 3 * W.H > s.t
    )
      act('record')
    if (!city()) return
    evening(cold)
    if (city() && s.t <= started) throw Error('No progress')
    if (was !== s.workDays.length) paid++
    else
      increment(offDays, cold ? 'winter' : fitting ? 'prepare' : recovery ? 'recover' : want ? 'noJob' : 'rest')
    if ((s.punches?.length || 0) - shifts > 1) doubleDays++
    if (s.p.cycles - charges > 1) doubleCharge++
    peakWork = Math.max(peakWork, s.workMinutes - workMinutes)
    restStreak = !s.failure && cold && s.workDays.length === was ? restStreak + 1 : 0
    record = Math.max(record, restStreak)
    const row: SeasonDay = {
      day,
      weather: bulletin.stage,
      zone: s.loc,
      job: was < s.workDays.length ? s.punches[s.punches.length - 1].zone : null,
      cash: cash(),
      due: W.bills(s) / 100,
      debt: s.l.debt / 100,
      cold: s.cold,
      meals: stock('meals'),
      heat: s.heat,
      alert,
      registered,
      at: W.when(s.t),
      work: s.workDays.length,
      fees: subscriptionFees / 100,
      minutes: s.workMinutes - workMinutes,
      road: s.travelMinutes - travelMinutes,
      decision,
      reserve,
      netChange: Math.round((cash() - money) * 100) / 100,
      charge: s.p.cycles - charges,
      capacity: s.p.capacity,
      reserveEnergy: s.physio?.reserve,
      empty: s.empty,
      strain: s.strain,
      blue: s.blue,
    }
    days.push(row)
    if (options.onDay) options.onDay(s, row)
    if (options.restoreEvery && day % options.restoreEvery === 0) {
      const restored = W.restore(JSON.parse(JSON.stringify(s)))
      assert.ok(W.validSave(restored), 'Invalid save on day ' + day)
      s = restored
    }
  }
  assert.ok(act('opening', 'skip'))
  if (options.kit) {
    for (const item of options.kit) assert.ok(act('take', item), 'Invalid starting item ' + item)
  } else {
    const pack = (...keys: (keyof typeof W.offices)[]) => {
      const removed = W.coworkers(s)
        .filter((p) => p.taken)
        .map((p) => p.key)
      const k = keys.find((k) => !s.items[k] && !removed.includes(k) && W.offices[k]?.[2] <= W.officeLeft(s))
      return !!k && act('take', k)
    }
    pack(cheap ? 'bag' : 'tool')
    pack('jacket', 'gloves', 'heat')
    pack('cup')
    if (!cheap) {
      pack('food')
      pack('cloth', 'coin')
      if (!s.items.jacket) pack('pouch', 'coin')
    }
  }
  const startingItems = Object.keys(s.items)
  assert.ok(act('leave'))
  assert.ok(act('opening', 'skip'))
  assert.ok(city())
  if (!cheap) {
    if (!s.items.jacket && W.shopKeys(s).includes('quilted')) act('buy', 'quilted')
    if (!s.items.gloves) act('buy', 'gloves')
    if (s.locker === 'rear') act('move', 'locker')
  }
  while (city() && days.length < (options.limit || 105)) {
    const prev = s.t
    daily()
    if (city() && s.t <= prev) {
      stopped = 'stalled'
      break
    }
  }
  const lodging = Object.fromEntries(
    ['park', 'heat', 'rough', 'hotel', 'refuge', 'berth', 'quilt'].map((k) => [k, commands['sleep ' + k] || 0])
  )
  const wages = s.l.entries.filter((v) => v.kind === 'wage')
  for (const e of wages) increment(earnings, e.label, e.amount / 100)
  const spending = s.l.entries.filter((v) => v.amount < 0)
  assert.equal(total(s.l.entries), s.l.cash)
  assert.equal(new Set(s.workDays).size, s.workDays.length)
  const principal = total(s.l.entries.filter((v) => v.label === '周转借款')) / 100
  const { peak } = Winter.windows(s)
  const severeOff = Array.from({ length: 7 }, (_, i) => peak + i - 3).filter(
    (day) => day * W.D <= s.t && !s.workDays.includes(day)
  ).length
  const food: Counts = {}
  for (const e of s.eaten) increment(food, e.label)
  let consecutive = 0,
    streak = 0,
    previous = -1
  for (const day of s.workDays) {
    consecutive = previous === day - 1 ? consecutive + 1 : 1
    streak = Math.max(streak, consecutive)
    previous = day
  }
  const switches = (s.punches || []).filter((p, i, list) => {
    const key = (p: WorkPunch) => p.job || p.zone
    return i && key(list[i - 1]) !== key(p)
  }).length
  function coldSnapshot(): FirstCold | null {
    return firstCold
  }
  const result = {
    seed,
    policy,
    startingItems,
    cashflow: cashflow(s),
    days: d(),
    work: s.workDays.length,
    occupations: Dispatch.titles(s).length,
    finished: s.mode === 'end' && s.t === W.end && !s.failure,
    failure: s.failure || stopped,
    income: total(wages) / 100,
    spent: -total(spending) / 100,
    cash: cash(),
    due: W.bills(s) / 100,
    debt: s.l.debt / 100,
    loans,
    principal,
    charges: s.p.cycles,
    attempts,
    paid,
    workshop,
    camp,
    ready,
    ordered,
    collected,
    returned,
    refund: total(s.l.entries.filter(refund)) / 100,
    alert,
    notice,
    forewarned,
    registered,
    preparing,
    firstCold: coldSnapshot(),
    bufferDay,
    quiet: record,
    severeOff,
    room: s.berth?.zone,
    workMinutes: s.workMinutes,
    travelMinutes: s.travelMinutes,
    arrivals,
    missed,
    doubleDays,
    peakWork,
    heatUsed,
    library: confined,
    doubleCharge,
    hits: (s.punches || []).filter((p) => 'hit' in p && p.hit).length,
    streak,
    switches,
    shifts: s.punches?.length || 0,
    subscriptionFees: subscriptionFees / 100,
    food,
    waste: s.pantry?.waste || 0,
    valid: W.validSave(s),
    lodging,
    awakenings,
    offDays,
    commands,
    blocks,
    rejections,
    subscriptions,
    earnings,
    sales,
    calls,
    s,
  }
  return { ...result, ...(options.days ? { log: days, calendar: calendar(s, actions) } : {}) }
}

if (import.meta.main) {
  const policy = process.argv[2] || 'prepared'
  const seed = WorldSeed.parse(process.argv[3] || 'BRR-0-2030')
  const trace: SeasonOptions['trace'] = process.argv.includes('--trace')
    ? (s, a, r) => console.error(W.day(s), W.clock(s.t), s.loc, s.l.cash / 100, commandText(a), r.error || '')
    : undefined
  const { s: _state, ...result } = simulate(seed, policy, { trace, days: process.argv.includes('--days') })
  console.log(JSON.stringify(result))
}

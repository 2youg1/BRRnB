import { reject, assertRule } from './rejection.ts'
import { H, D, end as winterEnd } from './calendar.ts'
import type { WorldState, LedgerEntry, SeedApi } from './state'
import type { CampBay, CampShift } from './camp'
export type RestBay = { zone: number; lot: number; until: number }
type Area = { grace: number; permit: number; until: number; credit: number }
type Load = [routes: number, units: number]
export type ParkingState = {
  lot: number
  type: string
  zone: number
  at: number
  next: number
  tick: number
  moves: number
  history: { at: number; zone: number }[]
  local: Area[]
  scan: number
  checkout: number
  again: number
  delay: number
  position: string
  yardUntil: number
  employer: string
  manifest?: { day: number; loads: Load[] }
  hold?: { at: number; amount: number }
}
type State = Omit<WorldState, 'punches' | 'l' | 'parking' | 'job'> & {
  parking?: ParkingState
  l: Omit<WorldState['l'], 'entries'> & { entries: (LedgerEntry & { restBay?: RestBay })[] }
  punches: (WorldState['punches'][number] & { academy?: boolean; job?: string })[]
  job: (NonNullable<WorldState['job']> & { route?: unknown }) | null
  campBay?: CampBay
  campShift?: CampShift
  garage?: { lot?: number }
  supply?: { day: number; transit: { from: number; to: number; due: number; qty: number }[] }
  docks?: Record<number, number>
  innRoom?: { bay?: { lot: number; prior: number }; zone: number }
  reading?: boolean
  bench?: { job: { kind: string } }
  transit?: boolean
  recline?: boolean
  refueling?: boolean
  workshopShift?: { id: string }
}
type Loading = {
  active: boolean
  extra: number
  tag: string
  start: number
  end: number
  worker: boolean
  text: string
  day?: number
  routes?: number
  units?: number
}
type Movement = { blocked: boolean; text: string }
export type ParkingTicket = {
  fee: number
  late: number
  broken: boolean
  loss: number
  quality: number
  text: string
  forceWake?: number
  issue?: string
  yard?: boolean
  patrols?: number
  movement?: Movement
  name?: string
  search?: number
  debt?: number
  storage?: number
  included?: boolean
  loading?: Loading | null
  until?: number
  due?: number
  unregistered?: boolean
}
type Actions = {
  note(s: State, title: string, text: string): void
  advance(s: State, min: number): void
  pay(s: State, label: string, fee: number): void
}
type Ui = {
  row: (cmd: string, title: string, text: string, cost: string, icon?: string) => string
  note: (text: string) => string
  line: (name: string, text: string) => string
  label: (title: string) => string
  fee: (value: number) => string
}
type Dependencies = {
  seedAt: SeedApi['at']
  zone(z: number): string
  Garage?: { model(s: State): string }
  Shangnanze: { parking: readonly number[] }
  Pressures?: { has(s: State, id: string): boolean }
  Market: { signal(s: State, z: number, day: number): { rate: number } }
  Winter?: { current?(s: State, z: number): { kind: string; until: number } | null }
  Energy: {
    relocation(s: State): Movement
    reposition(s: State, m: Movement | null): void
    status(s: State): { ev: boolean }
  }
  Venues?: { active(s: State): string | undefined }
  CabinAir: { driveIssue(s: State): string }
  Metabolism: { intoxicated(s: State): boolean; moveIssue(s: State): string }
  Purse: { notes(s: State): number; chargeable(s: State): boolean }
  Motorpool?: {
    card(s: State, current: unknown): unknown
    current(s: State): unknown
    art(lot: unknown): string
    legacy(s: State, model: string): string
  }
  Logbook?: { skyline(s: State, height: number, night: boolean): string }
}
const sites: [name: string, chance: number, lot: string][] = [
  ['北岸换班场', 35, '停炉厂外的旧料坪'],
  ['渔市结算棚', 63, ''],
  ['沿河桥下车场', 72, ''],
  ['新湾地下货位', 87, ''],
  ['东站行包停车楼', 79, ''],
  ['城南重车院', 42, '废弃称台后的水泥地'],
  ['船坞西货场', 55, '旧舾装厂的空场'],
  ['半岛班车坪', 47, ''],
  ['西山访客场', 51, ''],
  ['松岭坡下车库', 58, ''],
  ['空港短驳楼', 92, ''],
  ['南湾会展货位', 64, '拆迁线外的老厂空坪'],
  ['雪线换乘院', 58, ''],
  ['粮仓过磅坪', 46, '废筒仓北侧的旧场'],
  ['红砖里立体车库', 68, ''],
  ['冰江地下停车厅', 89, ''],
  ['环城班车场', 72, ''],
  ['编组站货车院', 44, '断轨边的煤渣地'],
  ['外海船台停车棚', 49, '停用铆接棚外的硬地'],
  ['白塔访客停车楼', 74, ''],
  ['旧师范校友车场', 56, ''],
  ['果园集货坪', 32, '旧果窖门前的晒场'],
  ['冷链园交接场', 82, ''],
  ['会展后街货车场', 66, '拆掉的临展棚地基'],
]
export function createParking(deps: Dependencies) {
  const model = (s: State) => deps.Garage?.model(s) ?? s.garage?.type ?? 'thin'
  const vehicle = (s: State) => model(s) !== 'none'
  const serial = (s: State) => s.garage?.lot || 0
  const site = (s: State) => sites[s.loc]
  const baseRate = (s: State) => deps.Shangnanze.parking[s.loc] + (deps.Pressures?.has(s, 'overnight') ? 7 : 0)
  const hours = (s: State) => (deps.Pressures?.has(s, 'permits') ? 8 : 12)
  const threshold = (s: State) => (deps.Pressures?.has(s, 'stubs') ? 30 : 10)
  const field = (s: State) => !deps.Pressures?.has(s, 'yards')
  const dayRate = (s: State) => Math.ceil(baseRate(s) * 0.45)
  const stamp = (t: number) =>
    String(Math.floor(t / H) % 24).padStart(2, '0') + ':' + String(Math.floor(t / 60) % 60).padStart(2, '0')
  const deadline = (s: State, t: number) => (Math.floor(s.t / D) === Math.floor(t / D) ? '' : '次日 ') + stamp(t)
  const shiftDay = (t: number) => Math.floor((t - 6 * H) / D)
  const depots = [5, 13, 17]
  function manifest(s: State, z: number, d: number): Load {
    if (s.supply?.day !== d) {
      const old = s.parking?.manifest
      return old?.day === d ? old.loads[depots.indexOf(z)] : [0, 0]
    }
    let routes = 0,
      units = 0
    for (const r of s.supply.transit) {
      if (r.due !== d + 1 || (r.from !== z && r.to !== z)) continue
      routes++
      units += r.qty
    }
    return [routes, units]
  }
  function loading(s: State, z = s.loc, t = s.t) {
    const day = shiftDay(t) + 1
    const quiet = { active: false, tag: '', start: 0, end: 0, extra: 0, worker: false, text: '' }
    if (!depots.includes(z) || day < 1 || day > 100) return quiet
    const [routes, units] = manifest(s, z, day)
    if (!routes) return quiet
    const startDay = (day - 1) * D
    const market = deps.Market.signal({ ...s, t: startDay + 12 * H }, z, day)
    const volume = Math.max(routes, Math.ceil(units / 7)) + (market.rate >= 0 ? 1 : market.rate <= -30 ? -2 : 0)
    if (volume < 14) return quiet
    const heavy = volume >= 17
    const start = startDay + (heavy ? 19 : 21) * H
    const end = startDay + D + (heavy ? 6 : 4) * H
    const ticket = (s.punches || []).some(
      (x) =>
        x.zone === z && !x.academy && x.job !== 'drive' && x.at >= startDay + 6 * H && x.at <= s.t && x.at < end
    )
    const docket = s.docks?.[z]
    const worker = ticket || !!(docket && docket - D >= startDay + 6 * H && docket - D <= s.t && docket - D < end)
    const extra = worker ? 0 : heavy ? 22 : 14
    const active = t >= start && t < end
    const tag = heavy ? '加开装卸班' : '夜间装卸'
    const text =
      stamp(start) +
      ' 至 ' +
      stamp(end) +
      '，' +
      routes +
      ' 张运单、' +
      units +
      ' 组货。' +
      (worker
        ? '凭本班回单保留内场位，按原价。'
        : '内场留给当班车。外场另收 ¥' + extra + '，本班签退或卸货凭回单免加收。')
    return { day, active, tag, start, end, extra, worker, text, routes, units }
  }
  function conflict(s: State, from: number, until: number) {
    const slot = loading(s, s.loc, from)
    if (slot.start < until && slot.end > from) return slot
    if (from % D < 6 * H && until > Math.floor(from / D) * D + 18 * H) {
      const next = loading(s, s.loc, Math.floor(from / D) * D + 18 * H)
      if (next.start < until && next.end > from) return next
    }
    return null
  }
  function nightRate(s: State) {
    return baseRate(s) + (conflict(s, s.t, (shiftDay(s.t) + 1) * D + 6 * H)?.extra || 0)
  }
  function reservation(s: State, z = s.loc) {
    const rows = s.l?.entries || []
    for (let j = rows.length - 1; j >= 0; j--) {
      const r = rows[j]
      if (r.at <= s.t - D) break
      const q = r.restBay
      if (q && q.zone === z && q.lot === serial(s) && q.until > s.t) return q
    }
    return null
  }
  function right(s: State) {
    if (impounded(s)) return { name: '', until: s.t }
    const room = booking(s)
    const bay = reservation(s)
    const area = areaOf(s)
    let until = Math.max(s.t, room?.until || 0, bay?.until || 0)
    let name = room?.until === until ? '房费含院内停车' : bay?.until === until ? '休息泊位已付' : ''
    const morning = Math.floor(s.t / D) * D + 6 * H
    const dayEnd = Math.min(area.permit, morning + 12 * H)
    if (until >= morning && dayEnd > until) {
      until = dayEnd
      name = '日票覆盖休息'
    }
    return { name, until }
  }
  function shelter(s: State, minutes = 180) {
    if (!vehicle(s)) return { covered: false, until: s.t, minutes: 0, text: '手头没有车。' }
    if (impounded(s)) return { covered: false, until: s.t, minutes: 0, text: retrieval(s) }
    const q = right(s)
    const day = s.t % D >= 6 * H && s.t % D < 18 * H
    const limit = day ? Math.min(cover(areaOf(s)), Math.floor(s.t / D) * D + 18 * H) : 0
    const until = Math.max(q.until, limit)
    const available = Math.max(0, Math.floor((until - s.t) / 60))
    const text = available
      ? (limit > q.until ? '临停' : q.name) + '至 ' + deadline(s, until) + '。'
      : '还没有休息泊位。'
    return { covered: available > 0 && available >= minutes, until, minutes: Math.min(minutes, available), text }
  }
  const row = () => ({ grace: 0, permit: 0, until: 0, credit: 0 })
  const empty = (s: State): ParkingState => ({
    lot: serial(s),
    type: model(s),
    zone: s.loc,
    at: -1,
    next: 0,
    tick: -1,
    moves: 0,
    history: [],
    local: sites.map(row),
    scan: 0,
    checkout: 0,
    again: 0,
    delay: 0,
    position: '',
    yardUntil: 0,
    employer: '',
  })
  function read(s: State) {
    const p = s.parking
    if (!p || p.lot !== serial(s) || p.type !== model(s) || p.scan === undefined) return empty(s)
    return p.local.length === 12 ? { ...p, local: p.local.concat(sites.slice(12).map(row)) } : p
  }
  const areaOf = (s: State) => read(s).local[s.loc]
  const booking = (s: State, z = s.loc) => deps.Winter?.current?.(s, z)
  const impounded = (s: State) =>
    vehicle(s) &&
    s.parking?.position === 'impound' &&
    s.parking.zone === s.loc &&
    s.parking.lot === serial(s) &&
    deps.Energy.relocation(s).blocked
  const retrieval = (s: State) => '车留在保管点，持本区日票可取车。原地过夜另收保管费 ¥' + dayRate(s) + '。'
  const discount = (s: State, area: Area) => (area.until > s.t ? area.credit : 0)
  const cover = (area: Area) => Math.max(area.grace, area.permit)
  function ensure(s: State) {
    const p = (s.parking = read(s))
    if (p.at < 0 || p.zone !== s.loc) {
      p.zone = s.loc
      p.at = s.t
      p.position = ''
      p.employer = ''
      const until = cover(p.local[s.loc])
      const check = until <= s.t && s.t >= p.again
      p.checkout = check ? s.t + 600 : 0
      if (check) p.again = s.t + 6 * H
      p.scan = Math.max(s.t, until)
      p.next = Math.max(p.checkout, p.scan)
    }
    return p
  }
  function arrive(s: State, from: number, api: Actions) {
    delete s.campBay
    if (!vehicle(s)) return
    const p = ensure(s)
    if (from !== s.loc) api?.note?.(s, site(s)[0], summary(s))
    return p
  }
  function pass(s: State, id: string, fee: number) {
    if (!vehicle(s) || !Number.isSafeInteger(fee) || fee <= 0 || !id || id === 'online') return
    const p = ensure(s),
      area = p.local[s.loc]
    if (impounded(s) && id !== 'permit' && id !== '补给站') return
    const hours = fee >= 80 ? 6 : fee >= 30 ? 4 : fee >= 10 ? 2 : 1
    const bay = s.innRoom?.bay
    if (bay?.lot === p.lot && s.innRoom?.zone === s.loc) bay.prior = Math.max(bay.prior, s.t + hours * H)
    area.grace = Math.max(area.grace, s.t + hours * H)
    p.scan = p.next = cover(area)
    p.position = ''
    p.checkout = 0
    const value =
      fee >= threshold(s) ? Math.min(Math.floor(deps.Shangnanze.parking[s.loc] / 4), Math.floor(fee / 10)) : 0
    if (value > 0 && value >= discount(s, area)) {
      area.until = s.t + 12 * H
      area.credit = value
    }
  }
  function canBuy(s: State) {
    return (
      vehicle(s) &&
      s.mode === 'city' &&
      !s.loaded &&
      !s.bench &&
      !s.shift &&
      !s.journey &&
      (!booking(s) || impounded(s)) &&
      areaOf(s).permit <= s.t
    )
  }
  function buy(s: State, api: Actions) {
    assertRule(
      vehicle(s) && s.mode === 'city' && !s.loaded && !s.bench && !s.shift && !s.journey,
      '先把车卸空，再来登记。'
    )
    assertRule(!booking(s) || impounded(s), '房费已含本区停车。')
    assertRule(areaOf(s).permit <= s.t, '本区日票还有效。')
    const cost = dayRate(s)
    api.pay(s, '临停车票 · ' + site(s)[0], cost)
    const p = ensure(s)
    p.local[s.loc].permit = s.t + hours(s) * H
    pass(s, 'permit', cost)
    api.advance(s, 5)
    api.note(s, site(s)[0], '日票到 ' + deadline(s, areaOf(s).permit) + '。可离场再进，留宿另计。')
  }
  const work = (s: State) =>
    !s.reading &&
    ['inside', 'outside'].includes(s.labor ?? '') &&
    !!(
      (s.bench?.job && ['trade', 'academy', 'local'].includes(s.bench.job.kind)) ||
      (s.job && s.loaded) ||
      (deps.Venues?.active(s) && !s.campShift)
    )
  function patrol(s: State, p: ParkingState, z: number, t: number) {
    const [, chance, lot] = sites[z]
    const draw = deps.seedAt(
      s.seed,
      91900 + Math.floor(t / (3 * H)) * 13 + z + (z >= 12 ? 100000 : 0),
      'parking.inspect',
      Math.floor(t / (3 * H)),
      z
    )
    const pressure = Math.min(3, p.moves)
    if (field(s) && lot && t >= p.yardUntil && draw % 100 < 18)
      return {
        id: 'yard',
        high: false,
        min: 8,
        chill: 0,
        span: 120,
        text: '绕到' + lot + '，在空地上停好车。',
      }
    const roll = (draw >>> 9) % 100
    if (roll >= Math.min(98, chance + pressure * 8))
      return {
        id: 'quiet',
        high: false,
        min: 5,
        chill: 0,
        span: 90,
        text: '路上没见警车，找到了一个空位。',
      }
    if (roll < Math.floor(chance / 4) + pressure * 7)
      return {
        id: 'tow',
        high: true,
        min: 45,
        chill: 14,
        span: 60,
        text: '车被挪到了区内保管点。排队取车时冻得直打哆嗦。',
      }
    return {
      id: 'move',
      high: true,
      min: 20,
      chill: 8,
      span: 60,
      text: '巡查员敲了两下车窗。绕过街口时，手指已经发凉了。',
    }
  }
  function movementIssue(s: State, trip: Movement) {
    if (!trip.blocked) return ''
    if (deps.CabinAir.driveIssue(s)) return '头痛乏力，无法自行挪车。'
    if (deps.Metabolism.intoxicated(s)) return deps.Metabolism.moveIssue(s)
    if (s.job?.route) return '运单已锁定行车用量，无法另行挪车。'
    return '找位需留半公里挪车余量。' + (deps.Energy.status(s).ev ? '可用电量不足。' : '余油不足。')
  }
  const present = (s: State, p: ParkingState, z: number, t: number) =>
    s.mode === 'city' &&
    !s.journey &&
    !s.transit &&
    s.loc === z &&
    p.zone === z &&
    p.at >= 0 &&
    p.at <= s.t &&
    t === s.t
  function sighting(s: State, p: ParkingState, z: number) {
    if (s.t % D < 6 * H || s.t % D >= 18 * H) return false
    const slot = Math.floor(s.t / (30 * 60))
    const signal = deps.seedAt(s.seed, 305149 + slot * 31 + z, 'parking.sighting', slot, z)
    return signal % 100 < Math.floor(sites[z][1] / 2) + 4 * p.moves
  }
  function scout(s: State, z: number, arrivalTime = s.t) {
    if (!vehicle(s) || !sites[z]) return { text: '', high: false }
    const p = read(s),
      area = p.local[z],
      until = cover(area)
    if (present(s, p, z, arrivalTime) && impounded(s)) return { text: retrieval(s), high: false, blocked: true }
    const room = booking(s, z)
    if (room && room.until > arrivalTime)
      return { text: '房费含停车至 ' + deadline(s, room.until) + '。', high: false }
    if (until > arrivalTime) return { text: '本区已登记至 ' + deadline(s, until) + '。', high: false }
    const notice = loading(s, z)
    const board = notice.tag && arrivalTime < notice.end ? ' ' + notice.tag + '，' + notice.text : ''
    if (!present(s, p, z, arrivalTime))
      return { text: sites[z][0] + ' · 挂牌夜泊 ¥' + baseRate({ ...s, loc: z }) + '。' + board, high: false }
    if (p.position && p.next > s.t) return { text: position(s, p), high: false }
    const high = sighting(s, p, z)
    const scene = high
      ? '入口停着一辆巡查车，示廓灯亮着。'
      : s.t % D < 6 * H || s.t % D >= 18 * H
        ? '背街的路灯忽明忽暗。'
        : '路边没有划停车线。'
    const issue = movementIssue(s, deps.Energy.relocation(s))
    return { text: scene + (issue || '找位须留半公里挪车余量。') + board, high, blocked: !!issue }
  }
  function position(s: State, p: ParkingState) {
    if (p.position === 'yard') return '车停在无主空地'
    if (p.position === 'impound') return impounded(s) ? retrieval(s) : '已能开车离场'
    const where: Record<string, string> = { move: '已被劝离', tow: '车被挪到保管点', quiet: '暂未见警车' }
    return where[p.position] + ' · 未登记'
  }
  function consequence(s: State, p: ParkingState, api: Actions, manual: boolean) {
    const found = patrol(s, p, s.loc, p.scan)
    const movement = found.id === 'move' || found.id === 'yard' ? deps.Energy.relocation(s) : null
    const spot = movement?.blocked
      ? {
          id: s.job?.route ? 'tow' : 'impound',
          high: true,
          min: 45,
          chill: 14,
          span: 60,
          text: movement.text + (s.job?.route ? '' : retrieval(s)),
        }
      : movement
        ? { ...found, text: found.text + movement.text }
        : found
    deps.Energy.reposition(s, movement)
    const due = manual ? s.t : p.next
    p.checkout = 0
    p.position = spot.id
    if (['move', 'yard', 'tow', 'impound'].includes(spot.id)) {
      delete s.campBay
      delete s.campShift
    }
    p.scan = p.next = due + (spot.span + (manual ? spot.min : 0)) * 60
    if (spot.id === 'yard') p.yardUntil = due + D
    if (spot.high) {
      p.moves = Math.min(3, p.moves + 1)
      s.chill = Math.min(100, (s.chill || 0) + spot.chill)
    }
    const late = manual ? 0 : Math.min(spot.min, 90 - p.delay)
    p.delay += late
    const titles: Record<string, string> = {
      impound: '车辆代管',
      move: '被劝离',
      tow: '移车通知',
      quiet: '背街偷停',
      yard: '无主空地',
    }
    const title = titles[spot.id]
    const receipt = manual
      ? '已用 ' + spot.min + ' 分钟。'
      : late
        ? '从下次作息中补记 ' + late + ' 分钟。'
        : '本轮挪车耗时已计满。'
    if (manual) api.advance(s, spot.min)
    api.note?.(s, title, spot.text + receipt)
  }
  function canStealth(s: State) {
    if (
      !vehicle(s) ||
      s.mode !== 'city' ||
      s.loaded ||
      s.bench ||
      s.shift ||
      s.journey ||
      s.transit ||
      booking(s) ||
      impounded(s) ||
      cover(areaOf(s)) > s.t
    )
      return false
    const p = read(s)
    return (p.zone !== s.loc || !p.position || s.t >= p.next) && !deps.Energy.relocation(s).blocked
  }
  function act(s: State, cmd: string, api: Actions) {
    assertRule(
      cmd === 'stealth' &&
        vehicle(s) &&
        s.mode === 'city' &&
        !s.loaded &&
        !s.bench &&
        !s.shift &&
        !s.journey &&
        !s.transit,
      '现在不能在街边找位。'
    )
    assertRule(!booking(s) && cover(areaOf(s)) <= s.t, '本区已有登记。')
    assertRule(!impounded(s), retrieval(s))
    const p = ensure(s)
    assertRule(!p.position || s.t >= p.next, '已经找过地方，等下一轮巡查。')
    const issue = movementIssue(s, deps.Energy.relocation(s))
    assertRule(!issue, issue)
    consequence(s, p, api, true)
  }
  const early = new Set([0, 1, 4, 5, 6, 10, 12, 13, 16, 17, 18, 22])
  function clearance(s: State) {
    const local = s.t % D
    const morning = (early.has(s.loc) ? 7 : 8) * H
    if (local < morning) return s.t - local + morning
    if (local >= 18 * H) return s.t - local + D + morning
    const minutes = 120 + 15 * (deps.seedAt(s.seed, Math.floor(s.t / D) * 24 + s.loc, 'parking.clearance') % 5)
    return s.t + minutes * 60
  }
  function night(s: State, scheduled: Loading | null) {
    const movement = deps.Energy.relocation(s)
    const issue = impounded(s) ? retrieval(s) : movementIssue(s, movement)
    if (issue)
      return {
        name: '无法挪车',
        patrols: 0,
        fee: 0,
        late: 0,
        broken: true,
        loss: 0,
        quality: 0.15,
        movement,
        text: issue,
        issue,
      }
    const n = shiftDay(s.t)
    const p = read(s)
    const recent = p.history.filter((x) => n - shiftDay(x.at) < 7)
    const local = recent.filter((x) => x.zone === s.loc)
    const rank = Math.min(5, recent.length + Math.min(2, local.length))
    const draw = deps.seedAt(
      s.seed,
      81900 + 17 * n + s.loc + (s.loc >= 12 ? 100000 : 0),
      'parking.patrol',
      n,
      s.loc
    )
    const [, chance, lot] = site(s)
    const yard =
      present(s, p, s.loc, s.t) &&
      field(s) &&
      lot &&
      !scheduled &&
      s.t >= p.yardUntil &&
      !local.length &&
      recent.length < 3 &&
      draw % 100 < 29
    const checks = Math.min(3, p.moves)
    const guarded =
      !yard && (scheduled || local.length > 0 || recent.length >= 2 || (draw >>> 9) % 100 < chance + 8 * checks)
    const patrols = yard
      ? 0
      : guarded
        ? Math.min(4, 1 + Math.floor((rank + checks) / 2) + Number(!!scheduled))
        : 0
    const loss = yard ? 1 : Math.min(4, 1 + Math.min(2, rank) + Number(!!scheduled || rank >= 2))
    const late = yard ? 15 : Math.min(20, 10 + 5 * rank + 5 * checks + 10 * Number(!!scheduled))
    const quality = yard ? 0.88 : Math.max(0.15, 0.84 - 0.14 * rank - 0.03 * checks - 0.12 * Number(!!scheduled))
    const name = yard ? lot : '路边临停'
    const body = yard ? '空地入口没上锁。' : scheduled ? '装卸通道贴了清场告示。' : '背街没有划停车线。'
    return {
      name,
      patrols,
      fee: 0,
      late,
      broken: true,
      loss,
      quality: Math.round(quality * 100) / 100,
      yard: !!yard,
      ...(!yard && cover(p.local[s.loc]) <= s.t && !booking(s)
        ? { unregistered: true, forceWake: clearance(s) }
        : {}),
      movement,
      text: name + '。' + body + (yard ? movement?.text || '' : ''),
    }
  }
  const canPay = (s: State, cents: number) =>
    cents <= s.l.cash && (deps.Purse.notes(s) >= cents || deps.Purse.chargeable(s))
  function plan(s: State, kind: string, minutes?: number): ParkingTicket {
    const full = { fee: 0, late: 0, broken: false, loss: 0, quality: 1, text: '' }
    if (!vehicle(s)) return full
    if (kind === 'hotel' && impounded(s)) return { ...full, text: retrieval(s) }
    const saved = discount(s, areaOf(s))
    const end =
      minutes === undefined
        ? kind === 'doze'
          ? s.t + 6 * H
          : (shiftDay(s.t) + 1) * D + 6 * H
        : s.t + minutes * 60
    const access = right(s)
    const until = Math.min(winterEnd, Math.max(s.t + 3 * H, end))
    const included = kind !== 'rough' && (kind === 'hotel' || access.until >= end)
    const schedule = conflict(s, kind === 'rough' ? s.t : access.until, kind === 'rough' ? end : until)
    const name = schedule?.extra ? site(s)[0] + '外场' : site(s)[0]
    const option: ParkingTicket = included
      ? {
          ...full,
          included: true,
          text: kind === 'hotel' ? '房费含院内停车。' : access.name + '至 ' + deadline(s, access.until) + '。',
        }
      : kind === 'rough'
        ? night(s, schedule)
        : {
            ...full,
            name,
            until,
            loading: schedule,
            fee: baseRate(s) + (schedule?.extra || 0) - saved,
            text:
              name +
              ' · 休息至 ' +
              deadline(s, until) +
              '。' +
              (schedule?.extra
                ? '装卸班外场加收 ¥' + schedule.extra + '。'
                : schedule?.worker
                  ? '当班回单免加收。'
                  : '') +
              (saved ? '本区小票抵 ¥' + saved + '。' : ''),
          }
    if (!included && kind !== 'rough' && impounded(s)) {
      option.storage = dayRate(s)
      option.fee += option.storage
      option.text += '含代管费 ¥' + option.storage + '。'
    }
    if (kind === 'stranded' || kind === 'lot') {
      const cents = option.fee * 100
      if (!cents || canPay(s, cents) || s.job?.count)
        option.issue = '只有付不了泊位费、手上没有货运单时才能应急留宿。'
      else if (kind === 'lot') {
        return {
          ...full,
          late: 10 + read(s).delay,
          quality: 0.9,
          due: cents,
          text: name + ' · 先入场。醒后欠 ¥' + option.fee + '，车留在闸内，只能步行。回这里补清才能取车。',
        }
      } else if (impounded(s) || !deps.Energy.relocation(s).blocked) {
        option.issue = '街边应急只留给无法自行挪车的车辆，代管车辆不能离场。'
      } else {
        const forceWake = clearance(s)
        return {
          ...full,
          forceWake,
          unregistered: true,
          late: 15 + read(s).delay,
          quality: 0.72,
          broken: true,
          text: '车停在路边，没有夜间停车票。',
        }
      }
    }
    const debt = read(s).delay
    option.search = option.late
    option.debt = debt
    if (debt) {
      option.late += debt
      option.text += '白天挪车另耽误 ' + debt + ' 分钟。'
    }
    return option
  }
  function enter(
    s: State,
    kind: string,
    api: Actions,
    minutes?: number,
    quote?: ParkingTicket,
    keepDelay = false
  ) {
    if (!vehicle(s) || (kind === 'hotel' && impounded(s))) return
    const ticket = quote || plan(s, kind, minutes)
    if (ticket.issue) reject(ticket.issue)
    const p = ensure(s)
    if (kind === 'stranded' || kind === 'lot') {
      p.delay = 0
      if (kind === 'lot') {
        p.local[s.loc].credit = p.local[s.loc].until = 0
        p.checkout = 0
      }
      api.note(s, kind === 'lot' ? '停车场 · 入场单' : '街边应急留宿', ticket.text)
      return
    }
    const area = p.local[s.loc]
    p.history = p.history.filter((x) => shiftDay(s.t) - shiftDay(x.at) < 7)
    const wake = minutes == null ? (shiftDay(s.t) + 1) * D + 6 * H : s.t + minutes * 60
    if (kind === 'rough') {
      if (ticket.yard && ticket.movement && ticket.name) {
        deps.Energy.reposition(s, ticket.movement)
        p.yardUntil = s.t + D
        api?.note?.(s, ticket.name, ticket.movement.text)
      }
      if (!p.history.some((x) => shiftDay(x.at) === shiftDay(s.t) && x.zone === s.loc))
        p.history.push({ at: s.t, zone: s.loc })
      p.history = p.history.slice(-7)
    } else {
      if (!ticket.included && ticket.until != null) {
        const line = s.l?.entries?.at(-1)
        if (line?.label === '休息泊位' && line.at === s.t && line.amount === -ticket.fee * 100 && !line.restBay) {
          line.restBay = { zone: s.loc, lot: serial(s), until: ticket.until }
          api?.note?.(s, '休息泊位', ticket.text)
        } else if (quote) reject('还没有这张休息泊位收据。')
        area.credit = 0
        area.until = 0
        area.grace = Math.max(area.grace, ticket.until + 3 * H)
      }
      const paid = ticket.included && booking(s)
      if (paid) {
        const stay = paid.kind === 'hotel' && s.innRoom
        if (stay && area.grace < paid.until && stay.bay?.lot !== p.lot)
          stay.bay = { lot: p.lot, prior: area.grace }
        area.grace = Math.max(area.grace, paid.until)
      }
    }
    p.scan = p.next = kind === 'rough' ? s.t : Math.max(wake, cover(area))
    p.moves = p.checkout = 0
    if (!keepDelay) p.delay = 0
    p.position = ''
  }
  function wake(s: State, kind: string, api: Actions, reason: string, blocked = false, ticket?: ParkingTicket) {
    if (kind === 'lot' && vehicle(s)) {
      assertRule(ticket?.due != null, '还没有这张休息泊位收据。')
      const p = ensure(s)
      p.position = ''
      p.hold = { at: s.t, amount: ticket.due }
      api.note(
        s,
        site(s)[0] + ' · 欠费留车',
        '闸杆没抬。步行出口在右手边，补齐 ¥' + ticket.due / 100 + ' 再来领车。'
      )
      return
    }
    if (!vehicle(s) || kind !== 'rough') return
    const p = ensure(s)
    const moved = reason === 'relocate'
    if (moved) {
      p.moves = Math.min(3, p.moves + 1)
      p.position = blocked ? 'impound' : 'move'
      if (blocked) api?.note?.(s, '车辆代管', retrieval(s))
    }
    const next = moved ? s.t + H : s.t
    p.scan = p.next = Math.max(next, cover(p.local[s.loc]))
  }
  const due = (s: State) => s.parking?.hold?.amount ?? 0
  function reclaim(s: State, api: Actions) {
    const p = s.parking
    assertRule(p?.hold && p.zone === s.loc, '请回原停车场取车。')
    assertRule(!s.loaded && !s.bench && !s.shift && !s.journey, '先把手上的事情办完。')
    api.pay(s, site(s)[0] + ' · 补缴留车费', due(s) / 100)
    delete p.hold
    const area = p.local[s.loc]
    area.grace = Math.max(area.grace, s.t + H)
    p.scan = p.next = cover(area)
    api.advance(s, 5)
    api.note(s, '取回车辆', '闸杆升起来了。小票含一小时临停，出发前留意油电余量。')
  }
  function claim(s: State, { row, fee, note }: Ui) {
    if (!s.parking?.hold) return ''
    const z = s.parking.zone
    return (
      note('欠费留车 · ' + deps.zone(z) + '，' + sites[z][0] + '。补缴前只能步行。') +
      (s.loc === z
        ? row('reclaim', '补缴取车', '在出口交费 · 5 分钟', fee(due(s) / 100), 'truck')
        : row('nav:area:' + z, '步行回停车场', '回到原街区再交费', '欠 ' + fee(due(s) / 100), 'pin'))
    )
  }
  function tick(s: State, api: Actions) {
    if (!vehicle(s) || s.mode !== 'city') return
    if (s.parking && s.t % D === 0 && s.supply?.day === Math.floor(s.t / D)) {
      const day = s.supply.day
      s.parking.manifest = { day, loads: depots.map((z) => manifest(s, z, day)) }
    }
    if (s.transit) return
    const p = ensure(s)
    if (p.manifest && s.t >= p.manifest.day * D + 6 * H) delete p.manifest
    const stamp = Math.floor(s.t / 60) * 60
    if (p.tick === stamp) return
    p.tick = stamp
    if (impounded(s)) return
    const paid = booking(s)
    if (paid) {
      p.scan = p.next = Math.max(p.next, paid.until)
      return
    }
    if (p.position === 'impound') p.position = ''
    if (
      s.refueling ||
      s.asleep ||
      s.recline ||
      (s.campShift &&
        ['park', 'heat', 'lot', 'warm', 'plain'].includes(s.campShift.kind) &&
        s.t <= s.campShift.at + 45 * 60) ||
      ['owner', 'roadside'].includes(s.workshopShift?.id ?? '') ||
      s.labor === 'drive' ||
      work(s)
    ) {
      if (work(s)) {
        const id = shiftDay(s.t) + '/' + s.loc + '/' + (s.bench?.job.kind || deps.Venues?.active(s) || 'load')
        if (p.employer !== id)
          api.note?.(s, '当班临时车位', '雇主担保本次装货或当班操作。停手离岗、阅读和留宿另计。')
        p.employer = id
      }
      if (p.next < s.t) p.scan = p.next = s.t
      return
    }
    const area = p.local[s.loc]
    if (s.t < cover(area) || s.t <= p.at || s.t <= p.checkout) return
    if (s.t >= p.next) consequence(s, p, api, false)
  }
  function summary(s: State) {
    if (!vehicle(s)) return ''
    const area = areaOf(s),
      until = cover(area),
      p = read(s)
    const bay = reservation(s)
    const term = area.permit >= area.grace ? '日票' : '临停'
    const paid = impounded(s) ? null : booking(s)
    const prefix = paid
      ? '房费含停车至 ' + deadline(s, paid.until)
      : impounded(s)
        ? retrieval(s)
        : bay
          ? '休息泊位至 ' + deadline(s, bay.until) + ' · 停车至 ' + deadline(s, until)
          : work(s)
            ? '雇主当班凭证'
            : until > s.t
              ? term + '至 ' + deadline(s, until)
              : p.position && p.next > s.t
                ? position(s, p)
                : '无登记偷停 · ' +
                  (p.checkout >= s.t ? '剩 ' + Math.ceil((p.checkout - s.t) / 60) + ' 分结账，' : '') +
                  '巡查可劝离或移车'
    return site(s)[0] + ' · ' + prefix + ' · 夜泊 ¥' + plan(s, 'park').fee
  }
  function bayArt(s: State, allowed: boolean, watch: { high: boolean }) {
    const night = s.t % D < 6 * H || s.t % D >= 18 * H
    const color = allowed ? '92e5c9' : watch.high ? 'ff9569' : 'ffd58c'
    const road = night ? '26394e' : '425b6b'
    const rect = (x: number, y: number, w: number, h: number, c: string) =>
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#' + c + '"/>'
    const source = deps.Motorpool
    const lot = source?.card(s, source?.current(s))
    const van = source ? (lot ? source.art(lot) : source.legacy(s, model(s))) : ''
    const window = deps.Logbook?.skyline(s, 40, night) || rect(0, 0, 192, 40, '527182')
    const city =
      window + rect(0, 40, 192, 38, road) + rect(0, 37, 192, 4, '89a2b1') + rect(0, 37, 192, 2, 'c3d4dc')
    const lane =
      '<path d="M0 65h192v2H0zM42 42h2l-9 23h-2zM143 42h2l8 23h-2z" fill="#a1b7be"/>' +
      Array.from({ length: 8 }, (_, i) => rect(i * 26, 73, 16, 1, '778e9f')).join('')
    const light =
      rect(21, 8, 2, 41, '132539') +
      rect(21, 7, 19, 2, '162c41') +
      rect(30, 9, 10, 2, 'ffe3ad') +
      (night ? '<path d="M32 11h8l29 46H1z" fill="#f8cd8d" opacity=".13"/>' : '')
    const post =
      rect(161, 13, 3, 42, '1c344a') +
      rect(164, 13, 1, 42, '638696') +
      rect(152, 9, 22, 23, '142535') +
      rect(153, 10, 20, 21, 'c9dfe3') +
      rect(154, 11, 18, 19, '285980') +
      '<path d="M158 14h8v1h2v7h-2v1h-5v4h-3zM161 17v3h4v-3z" fill="#eef7eb" fill-rule="evenodd"/>' +
      rect(155, 33, 16, 7, '152537') +
      '<g class="lb-bulb">' +
      rect(157, 35, 12, 3, color) +
      '</g>'
    const patrol =
      !allowed && watch.high
        ? '<g class="lb-patrol">' +
          rect(3, 32, 23, 7, '9bbbc7') +
          rect(7, 29, 13, 4, '405872') +
          rect(9, 27, 5, 2, '78c1ef') +
          rect(14, 27, 5, 2, 'ff7967') +
          rect(5, 37, 5, 4, '183144') +
          rect(19, 37, 5, 4, '183144') +
          '</g>'
        : ''
    return (
      '<div class="lb-lot"><svg class="lb-pane" aria-hidden="true" viewBox="0 0 192 78" shape-rendering="crispEdges">' +
      city +
      lane +
      patrol +
      light +
      post +
      '</svg><div>' +
      van +
      '</div></div>'
    )
  }
  function board(s: State, ui: Ui) {
    const shift = loading(s)
    if (!shift.tag || s.t >= shift.end) return ''
    return ui.label(shift.tag + ' · ' + (shift.active ? '正在装车' : '今晚排班')) + ui.note(shift.text)
  }
  function view(s: State, ui: Ui) {
    if (!vehicle(s)) return claim(s, ui)
    const { row, label, note, fee, line } = ui
    const area = areaOf(s),
      saved = discount(s, area),
      r = plan(s, 'rough')
    const marked = !impounded(s) && (work(s) || !!booking(s) || cover(area) > s.t)
    const p = read(s),
      vacant = p.position === 'yard' && p.next > s.t && !marked
    const watch = scout(s, s.loc)
    const ticket = !canBuy(s)
      ? ''
      : row(
          'permit',
          '登记本区日票',
          '付费起 ' + hours(s) + ' 小时内可重返 · 办理 5 分钟 · 仅 06:00 至 18:00 可在票内休息',
          fee(dayRate(s))
        )
    const hide = watch.blocked
      ? note(watch.text)
      : canStealth(s)
        ? row('stealth', '试着在附近找位', watch.text, '¥0')
        : ''
    const state = marked ? '已登记' : impounded(s) ? '已代管' : vacant ? '无主空地' : '未登记'
    const night = plan(s, 'park').fee
    const receipt =
      '<div class="lb-stub"><div><small>夜泊 ／ 本区计费</small><b>夜泊 ' +
      fee(night) +
      '</b></div><div><small>日票 ' +
      hours(s) +
      ' 小时</small><b>' +
      fee(dayRate(s)) +
      '</b></div></div>'
    const status = summary(s)
      .slice(site(s)[0].length + 3)
      .replace(/ · 夜泊 ¥[0-9]+$/, '')
    return (
      '<div class="lb lb-park"><div class="lb-panel"><div class="lb-band"><div><small>' +
      deps.zone(s.loc) +
      ' ／ ' +
      stamp(s.t) +
      '</small><b>' +
      site(s)[0] +
      '</b></div>' +
      '<span class="' +
      (marked || vacant ? '' : 'lb-unpaid') +
      '">' +
      state +
      '</span></div>' +
      bayArt(s, marked || vacant, watch) +
      '<p class="lb-alert">' +
      status +
      '</p></div>' +
      ticket +
      hide +
      row('nav:rest', '过夜 · 看车位', '车里安顿，或到附近找一间房', '', 'night') +
      receipt +
      board(s, ui) +
      note('休息泊位至少三小时，票面时间内可再睡。到点后还能停车三小时。') +
      (saved
        ? line('已抵 · ' + deadline(s, area.until) + ' 前有效', '−' + fee(saved))
        : note('线下消费可临停。满 ¥' + threshold(s) + ' 起抵一次本区夜泊，取最高一张。')) +
      label('不登记留宿') +
      note(r.issue || (r.yard ? '能绕去' + r.name + '，要开半公里。' : '路边没划停车线，挪车需留半公里余量。')) +
      '<div class="lb-values"><div><small>路侧</small><b>不计时</b></div><div><small>遮蔽</small><b>背街</b></div><div><small>巡查</small><b>不定时' +
      '</b></div></div></div>'
    )
  }
  function validBills(s: State) {
    for (const r of s.l?.entries || []) {
      const q = r.restBay
      if (q === undefined) continue
      if (!q || r.label !== '休息泊位' || r.kind !== 'cash' || !Number.isInteger(q.zone) || !sites[q.zone])
        return false
      if (!Number.isSafeInteger(q.lot) || q.lot < 0 || q.lot > serial(s)) return false
      if (!Number.isSafeInteger(q.until) || q.until <= r.at || q.until > Math.min(winterEnd, r.at + D))
        return false
      const base = deps.Shangnanze.parking[q.zone]
      const max = base + 7 + (depots.includes(q.zone) ? 22 : 0) + Math.ceil((base + 7) * 0.45)
      if (
        !Number.isInteger(r.amount / 100) ||
        -r.amount < 100 * (base - Math.floor(base / 4)) ||
        -r.amount > 100 * max
      )
        return false
    }
    return true
  }
  function valid(s: State) {
    const p = s.parking
    if (!validBills(s)) return false
    if (p === undefined) return true
    const int = (x: number, min: number, max: number) => Number.isSafeInteger(x) && x >= min && x <= max
    const zone = (z: number) => int(z, 0, sites.length - 1)
    const until = (t: number) => int(t, 0, s.t + 2 * D)
    if (p?.hold !== undefined) {
      const base = deps.Shangnanze.parking[p.zone]
      if (
        !p.hold ||
        !zone(p.zone) ||
        p.lot !== serial(s) ||
        p.type !== (s.garage?.type ?? 'thin') ||
        s.journey ||
        s.job?.count ||
        (s.loaded && s.job?.count !== 0) ||
        !Number.isSafeInteger(p.hold.amount) ||
        !int(p.hold.at, p.at, s.t) ||
        !int(p.hold.amount / 100, base - Math.floor(base / 4), base + 29 + Math.ceil((base + 7) * 0.45))
      )
        return false
    }
    const m = p?.manifest
    if (
      m !== undefined &&
      (!m ||
        !int(m.day, 1, Math.floor(s.t / D)) ||
        !Array.isArray(m.loads) ||
        m.loads.length !== depots.length ||
        !m.loads.every(
          (a) => Array.isArray(a) && a.length === 2 && int(a[0], 0, 4096) && int(a[1], a[0], 409600)
        ))
    )
      return false
    return (
      !!p &&
      int(p.lot, 0, Number.MAX_SAFE_INTEGER) &&
      ['thin', 'long', 'insulated'].includes(p.type) &&
      zone(p.zone) &&
      int(p.at, 0, s.t) &&
      until(p.next) &&
      int(p.tick, -1, s.t) &&
      (p.tick === -1 || p.tick % 60 === 0) &&
      int(p.moves, 0, 3) &&
      until(p.scan) &&
      until(p.checkout) &&
      until(p.again) &&
      until(p.yardUntil) &&
      int(p.delay, 0, 90) &&
      ['', 'move', 'tow', 'quiet', 'yard', 'impound'].includes(p.position) &&
      typeof p.employer === 'string' &&
      p.employer.length <= 60 &&
      Array.isArray(p.local) &&
      [12, sites.length].includes(p.local.length) &&
      p.zone < p.local.length &&
      p.local.every(
        (a, i) =>
          !!a &&
          until(a.grace) &&
          int(a.permit, 0, s.t + 12 * H) &&
          until(a.until) &&
          int(a.credit, 0, Math.floor((deps.Shangnanze.parking[i] || 0) / 4)) &&
          (!a.credit || a.until > 0)
      ) &&
      Array.isArray(p.history) &&
      p.history.length <= 7 &&
      p.history.every((x, i) => !!x && zone(x.zone) && int(x.at, 0, s.t) && (!i || x.at >= p.history[i - 1].at))
    )
  }
  return {
    hours,
    loading,
    wake,
    shelter,
    nightRate,
    dayRate,
    impounded,
    canBuy,
    canPay,
    due,
    reclaim,
    claim,
    plan,
    enter,
    pass,
    buy,
    arrive,
    tick,
    summary,
    view,
    valid,
    scout,
    act,
    canStealth,
  }
}
export type ParkingApi = ReturnType<typeof createParking>

import { heaterModes } from './retrofit.ts'
import type { EnergyApi } from './energy'
import type { Transactions } from './power-bay-order'
import type { CabinActions } from './cabin-air-state'
import { moveBedding, checkClearance } from './fitout.ts'
import { folds, spread } from './handling.ts'
import { heaterPanel } from './berth-heater.ts'
import { trackVehicle, corners } from './parking.ts'
import { H } from './calendar.ts'
import { assertRule as check } from './rejection.ts'
import type { WorldState, SeedApi } from './state'
import type { Weather } from './climate'
export type CampBay = { zone: number; at: number; site: number; lot: number; spot: number; curb?: boolean }
export type CampManeuver = Pick<CampBay, 'zone' | 'site' | 'lot' | 'spot'> & { curb: boolean; moves: number[] }
export type CampShift = Omit<CampBay, 'curb'> & {
  kind: string
  minutes: number
  wiped: number
  shade: boolean
  stationary?: boolean
  stage: 'choose' | 'drive' | 'cabin' | 'slip'
  heard: boolean
  moves: number[]
  steer: number
  rest: '' | 'seat' | 'bed'
  head: '' | 'front' | 'rear'
}
type State = WorldState & {
  campBay?: CampBay
  campShift?: CampShift
  transit?: unknown
  parked?: boolean
  airWake?: string
  metabolism?: { drinkAt: number }
}
type Quote = { fee?: number; issue?: string; parkingIssue?: string }
type Actions = CabinActions &
  Transactions & {
    advance(s: State, min: number, kind?: string): void
    note(s: State, title: string, text: string): void
    index(v: string): number
  }
type Dependencies = {
  stream: SeedApi['stream']
  Garage: { model(s: State): string }
  W: {
    weather(s: State, at: number): Weather
    daylight(s: State): boolean
    sleepPlan(s: State, kind: string, booked: number, minutes?: number): Quote
    delayFor(s: State, kind: string, id: string): { delay: number } | null | undefined
    bedName(s: State): string
    curtainPlan(
      s: State,
      kind: string
    ): { error: string; min: number; text: string; next: State['curtain'] | null }
  }
  Parking: {
    canBuy(s: State): boolean
    canStealth(s: State): boolean
    impounded(s: State): boolean
    dayRate(s: State): number
  }
  Energy: Pick<EnergyApi, 'relocation' | 'reposition'>
  Metabolism: { moveIssue(s: State): string; intoxicated(s: State): boolean }
  HousePower: { capacity(s: State): number }
  CabinAir: { reserve(s: State): number; blocked(s: State): string; valid(s: State): boolean }
  Retrofit: {
    offer(s: State, id: keyof typeof heaterModes): { name: string; reason: string } | null
    valid(s: State): boolean
  }
  Repose: { presets: readonly number[]; shelter(s: State, pack: boolean): Quote }
  Purse: { tender(s: State & { phoneUse?: undefined }, amount: number): void }
  PowerBay: { act(s: State, id: string, v: string, api: Actions): void }
  Moisture: {
    use(s: State, cmd: string, a: string, b: string, api: Actions): void
    ensure(s: State, api: Actions): NonNullable<State['cabin']>
    wipe(c: NonNullable<State['cabin']>, amount: number): void
  }
  Fabrics: { gear(s: State): { cloth: boolean } }
}
function shift(s: State) {
  check(s.campShift, '先到车边。')
  return s.campShift
}
const nights = ['park', 'heat', 'rough', 'stranded', 'lot']
const curb = (kind: string) => kind === 'rough' || kind === 'stealth'
const ticket = (kind: string) => kind === 'permit' || kind === 'stealth'
const types = [...nights, 'plain', 'warm', 'permit', 'stealth']
const range = (v: number, lo: number, hi: number) => Number.isSafeInteger(v) && v >= lo && v <= hi
const serial = (s: State) => s.garage?.lot || 0
const bodies: Record<string, number[]> = {
  thin: [184, 430, 194, 90, 450],
  long: [196, 532, 252, 105, 520],
  insulated: [202, 482, 232, 98, 495],
}
export function createCamp(deps: Dependencies) {
  function vehicle(s: State) {
    const [width, length, height, rear, radius] = bodies[deps.Garage.model(s)]
    return { width, length, height, rear, radius, front: length - rear }
  }
  const areas = ['open', 'bus', 'wall', 'beam', 'lock'] as const
  const names = { open: '外坪', wall: '墙根', bus: '班车旁', beam: '雨棚', lock: '地锁', here: '原地' }
  const curbNames = {
    open: '路边空地',
    wall: '墙根',
    bus: '送货车旁',
    beam: '低屋檐',
    lock: '堆物处',
    here: '原地',
  }
  const deliveries = [
    ['送货车', '纸箱还摞在车窗旁，司机在清点数目。', '送货车点火开走了。'],
    ['送菜车', '司机把一捆葱当掸子，扫完雪才发现不对。', '旁边的小货车响了两下喇叭。'],
    ['送奶车', '车身一半是霜，一半是旧广告。', '送奶车碾着薄冰开走了。'],
  ]
  const neighbors = [
    [
      '接驳大巴',
      '五十多个座套，一水儿的白。司机拿最后一只擦了擦镜子。',
      '大巴放了气，车门一合，后轮碾过去一串碎冰。',
    ],
    [
      '菜场早班',
      '司机把一捆葱当掸子，扫完雪才发现不对。',
      '旁边的中巴响了两下喇叭。有人跑着追上去，喊葱落下了。',
    ],
    ['浴场通勤', '前窗夹着块牌子，背面写着“搓澡巾请勿系在倒车镜上”。', '玻璃起了一层白雾。浴场的班车发车了。'],
    [
      '机场短驳',
      '车身印着一片云。排气管冒出来的那一片，长得还真像。',
      '短驳车发动了，车底跟着震。拉杆箱的小轮子一路响过去。',
    ],
    ['厂区班车', '前门上挂着一副手套，少一根指头。下头拴着一根粉肠。', '厂车点火了。几只饭盒在车里摞得叮当响。'],
    [
      '幼儿园校车',
      '车头有两只睫毛。司机扫雪时摘下一只，架在自己眉毛上。',
      '小黄车出库了，车载喇叭反复喊着请注意倒车。',
    ],
  ]
  const signature = (s: State, at: number) => Math.floor((at - 6 * H) / (24 * H)) * 24 + s.loc
  function layout(s: State, c = shift(s)) {
    const draw = deps.stream(s.seed, 'parking.ramp', signature(s, c.site), Number(curb(c.kind)))
    const order = [...areas]
    const auto = vehicle(s)
    const passenger = draw(neighbors.length)
    const roadside = curb(c.kind)
    const bus = roadside ? deliveries[passenger % deliveries.length] : neighbors[passenger]
    const am = passenger === 5 ? 390 : 270 + draw(6) * 10
    const depart = (Math.floor((c.site - 6 * H) / (24 * H)) + 1) * 24 * H + am * 60
    const side = draw(2) ? 1 : -1
    const breeze = deps.W.weather(s, c.site)
    const shield = (Math.round(breeze.degrees / 45) * 45 + 360) % 360
    const bays = Array.from({ length: 5 }, (_, id) => {
      const type = order.splice(draw(order.length), 1)[0]
      const limit = type === 'beam' ? [190, 205, 215, 235][draw(4)] : 0
      const locked = type === 'lock'
      const issue = locked
        ? roadside
          ? '墙角堆着木箱，车开不过去。'
          : '地锁竖着，黄漆蹭到了保险杠的高度。'
        : limit && limit < auto.height
          ? '横梁限高 ' + (limit / 100).toFixed(2) + ' 米。车顶过不去。'
          : ''
      const width = (type === 'open' ? 338 : type === 'wall' ? 284 : 298) + 8 * draw(5)
      const sign = draw(2) ? -1 : 1
      const turn = 2 + draw(type === 'open' ? 2 : 3)
      const ticks = 7 + draw(3) + Number(turn === 4)
      return {
        id,
        type,
        lead: 0,
        width,
        sign,
        turn,
        ticks,
        limit,
        locked,
        issue,
        name: roadside ? curbNames[type] : names[type],
      }
    })
    for (const b of bays) b.lead = b.type === 'wall' ? 1 + draw(2) : b.type === 'beam' ? draw(3) : 0
    return { bays, bus, depart, gone: depart <= s.t, shield, side, wind: breeze.dir }
  }
  const bay = (s: State, c = shift(s)) => layout(s, c).bays[c.spot] || { id: -1, type: 'here', name: names.here }
  function track(s: State, c = shift(s)) {
    const slot = bay(s, c)
    check('width' in slot, '先在车场里挑一处。')
    const q = trackVehicle(vehicle(s), slot, c.moves)
    return curb(c.kind) ? { ...q, issue: q.issue.replace('白线', '路边空地') } : q
  }
  const key = (s: State, cmd: string, kind: unknown) =>
    cmd === 'sleep' && typeof kind === 'string' && nights.includes(kind)
      ? kind
      : ticket(cmd)
        ? cmd
        : cmd === 'shelter' && !deps.W.daylight(s) && (kind === 'plain' || kind === 'heat')
          ? kind === 'plain'
            ? 'plain'
            : 'warm'
          : ''
  function issue(s: State, kind: string) {
    if (deps.Garage.model(s) === 'none' || s.parking?.hold) return '先到车行或停车场取车。'
    if (s.loaded || s.shift || s.bench || s.journey || s.transit || s.cooking || s.vendor?.shift)
      return '手里的活还没交。'
    if (kind === 'permit' && !deps.Parking.canBuy(s)) return '本区已有登记。'
    if (curb(kind)) {
      const movement = deps.Energy.relocation(s)
      if (movement.blocked) return deps.Metabolism.moveIssue(s) || '街边找位需留半公里挪车余量。'
      if (kind === 'stealth' && !deps.Parking.canStealth(s)) return '本区已有登记，或还没到下一轮巡查。'
      if (deps.Parking.impounded(s)) return '车还在保管点。'
    }
    return ''
  }
  function reason(s: State, c = shift(s)) {
    if (c.kind === 'stranded') return '应急留宿。不开车，留在路边等清场。'
    if (deps.Parking.impounded(s)) return '车在保管点，值守员指了指原地。'
    if (deps.Metabolism.intoxicated(s)) return '身上还有酒气。钥匙收进包底，不能自行挪车。'
    if (deps.Energy.relocation(s).blocked) return '车挪不动，值守员拿来了移车板。'
    return ''
  }
  function previous(s: State) {
    const q = s.campBay
    return q &&
      q.zone === s.loc &&
      q.lot === serial(s) &&
      !deps.Parking.impounded(s) &&
      q.at + 12 * H > s.t &&
      q.site + 24 * H > s.t &&
      !s.parking?.hold &&
      q.site <= s.t
      ? q
      : null
  }
  function current(s: State, c = shift(s)) {
    const q = previous(s)
    return q && !!q.curb === curb(c.kind) ? q : null
  }
  function safeMoves(s: State, c: CampShift, moves: number[]) {
    const slot = bay(s, c)
    if (!('width' in slot) || slot.issue || !moves.length) return false
    const truck = vehicle(s)
    return (
      !trackVehicle(truck, slot, moves).issue &&
      moves.every((_, i) => !trackVehicle(truck, slot, moves.slice(0, i + 1)).bump)
    )
  }
  function remember(s: State, c: CampShift) {
    if (!safeMoves(s, c, c.moves)) return
    const record = {
      zone: c.zone,
      site: c.site,
      spot: c.spot,
      lot: c.lot,
      curb: curb(c.kind),
      moves: [...c.moves],
    }
    s.campMemory = [
      ...(s.campMemory || []).filter((old) => old.zone !== record.zone || old.curb !== record.curb),
      record,
    ]
  }
  function clearWeather(s: State) {
    const w = deps.W.weather(s, s.t)
    return !w.storm && w.gust < 12 && w.visibility >= 2
  }
  function known(s: State, c = shift(s)) {
    if (c.stage !== 'drive' || c.moves.length || c.steer || reason(s, c) || !clearWeather(s)) return undefined
    const memory = s.campMemory?.find(
      (old) =>
        old.zone === c.zone &&
        old.lot === c.lot &&
        old.spot === c.spot &&
        old.curb === curb(c.kind) &&
        signature(s, old.site) === signature(s, c.site)
    )
    return memory && safeMoves(s, c, memory.moves) ? memory : undefined
  }
  function relocate(s: State, api: Actions) {
    const movement = deps.Energy.relocation(s)
    check(!movement.blocked, movement.text)
    deps.Energy.reposition(s, movement)
    delete s.campBay
    api.note(s, '换一排车位', movement.text)
    api.advance(s, 5)
  }
  function guard(s: State, cmd: string, kind: unknown, minutes: unknown, assert: typeof check) {
    const c = s.campShift
    const id = key(s, cmd, kind)
    if (!id && !c) return
    const why = id && !c ? issue(s, id) : ''
    assert(!why, why)
    assert(
      c &&
        (id === c.kind || (cmd === 'shelter' && c.kind === (kind === 'heat' ? 'warm' : 'plain'))) &&
        (minutes ?? 0) === c.minutes,
      '先看车位，停稳了再办。'
    )
    assert(ticket(c.kind) ? c.stage === 'slip' : c.stage === 'cabin' && c.rest && c.head, '还没安顿好。')
    const blocked = issue(s, c.kind)
    assert(!blocked, blocked)
  }
  function parked(c: CampShift) {
    c.stage = ticket(c.kind) ? 'slip' : 'cabin'
    c.steer = 0
  }
  function clear(c: CampShift) {
    c.stage = 'choose'
    c.heard = false
    c.moves = []
    c.spot = -1
    c.steer = 0
    c.rest = ''
    c.head = ''
  }
  function heater(s: State) {
    const c = s.campShift,
      r = s.retrofit
    if (c?.stage !== 'cabin' || !nights.includes(c.kind) || !r?.installed?.unit) return null
    return heaterPanel(
      {
        mode: r.mode,
        power: r.power,
        capacity: deps.HousePower.capacity(s),
        reserve: deps.CabinAir.reserve(s),
        protection: !!deps.CabinAir.blocked(s),
        locked: !!(s.parking?.hold || s.retrofitShift),
      },
      (id) => deps.Retrofit.offer(s, id) ?? { name: heaterModes[id], reason: '暖器没有响应。' }
    )
  }
  function act(s: State, action: string, v = '', api: Actions) {
    const cabin = s.campShift?.stage === 'cabin' && ['bed', 'drape', 'vent', 'wipe'].includes(action)
    if (!cabin) return operate(s, action, v, api)
    const before = s.t
    s.parked = true
    try {
      const result = operate(s, action, v, api)
      if (s.campShift && !s.airWake && !s.failure && s.t > before && bay(s).type === 'bus') {
        const { depart, bus } = layout(s)
        if (before < depart && depart <= s.t)
          api.note(s, curb(s.campShift.kind) ? '送货车开走' : '班车出发', bus[2])
      }
      return result
    } finally {
      delete s.parked
      if (s.airWake) {
        delete s.airWake
        delete s.campShift
      }
    }
  }
  function operate(s: State, action: string, v: string, api: Actions) {
    const c = s.campShift
    if (!c) {
      check(types.includes(action), '先到车边。')
      const why = issue(s, action)
      check(!why, why)
      const minutes = v === '' ? 0 : api.index(v)
      check(minutes === 0 || (nights.includes(action) && deps.Repose.presets.includes(minutes)), '闹钟没调好。')
      const q: Quote = nights.includes(action)
        ? deps.W.sleepPlan(s, action, 0, minutes || undefined)
        : ticket(action)
          ? { fee: action === 'permit' ? deps.Parking.dayRate(s) : 0 }
          : deps.Repose.shelter(s, action === 'warm')
      check(!q.issue, q.issue)
      check(!q.parkingIssue, q.parkingIssue)
      if (q.fee) deps.Purse.tender({ ...s, p: { ...s.p }, phoneUse: undefined }, q.fee * 100)
      const order: CampShift = {
        kind: action,
        minutes,
        zone: s.loc,
        lot: serial(s),
        site: s.t,
        at: s.t,
        wiped: 0,
        shade: false,
        stage: 'choose',
        heard: false,
        moves: [],
        spot: -1,
        steer: 0,
        rest: '',
        head: '',
      }

      s.campShift = order
      return
    }
    if (action === 'leave') {
      if (!c.stationary && (c.stage === 'cabin' || c.stage === 'slip')) return finish(s, true)
      if (c.stage === 'drive' && c.moves.length) api.advance(s, 2)
      delete s.campShift
      return
    }
    if (action === 'stay') {
      const q = current(s)
      check(c.stage === 'choose' && (reason(s) || q), '这里没有刚才停好的车位。')
      if (q) {
        c.spot = q.spot
        c.site = q.site
      }
      c.stationary = true
      parked(c)
      return
    }
    if (action === 'choose') {
      check(c.stage === 'choose' && range(api.index(v), 0, 4), '先在车场里挑一处。')
      check(!reason(s), reason(s))
      check(!current(s), '车已经停好了。换一排要先把车开出去。')
      c.spot = +v
      const place = bay(s)
      const why = 'issue' in place ? place.issue : ''
      check(!why, why)
      c.stage = 'drive'
      if (previous(s)) {
        relocate(s, api)
        if (s.mode === 'city' && !s.failure && curb(c.kind)) {
          const blocked = issue(s, c.kind)
          check(!blocked, blocked)
        }
      }
      return
    }
    if (action === 'again') {
      check(['drive', 'slip', 'cabin'].includes(c.stage), '车还在入口。')
      check(!reason(s), reason(s))
      const switched = c.stage !== 'drive'
      const driven = c.moves.length > 0
      delete c.stationary
      clear(c)
      if (switched) relocate(s, api)
      else if (driven) api.advance(s, 2)
      c.site = s.t
      return
    }
    if (c.stage === 'drive') {
      check(!reason(s), reason(s))
      if (action === 'steer') {
        check(range(api.index(v), 0, 4), '方向盘到底了。')
        c.steer = +v - 2
        return
      }
      if (action === 'repeat') {
        const memory = known(s, c)
        check(memory, '车位或路况变了，得重新看镜子。')
        for (const input of memory.moves) {
          if (s.mode !== 'city' || s.campShift !== c || reason(s, c) || !clearWeather(s)) return
          c.steer = ((Math.abs(input) - 1) % 5) - 2
          const gear =
            input > 0 ? (Math.abs(input) > 5 ? 'inch' : 'back') : Math.abs(input) > 5 ? 'pull' : 'ahead'
          operate(s, 'roll', gear, api)
        }
        if (s.mode !== 'city' || s.campShift !== c || reason(s, c) || !clearWeather(s)) return
        return operate(s, 'brake', '', api)
      }
      if (action === 'brake') {
        const q = track(s)
        check(!q.issue, q.issue)
        remember(s, c)
        parked(c)
        return
      }
      const gear: Record<string, number> = { back: 1, ahead: -1, inch: 6, pull: -6 }
      check(action === 'roll' && Object.hasOwn(gear, v) && c.moves.length < 80, '先回过道，重新找角度。')
      const code = gear[v]
      c.moves.push(Math.sign(code) * (Math.abs(code) + c.steer + 2))
      const q = track(s)
      if (q.bump || (c.moves.length > 12 && c.moves.length % 4 === 1)) api.advance(s, 1)
      return
    }
    check(c.stage === 'cabin', '先把车停稳。')
    if (action === 'heater') {
      check(valid(s) && deps.Retrofit.valid(s) && deps.CabinAir.valid(s), '暖器没有响应。')
      const setting = heater(s)?.positions.find(({ id }) => id === v)
      check(setting && !setting.disabled, '暖器开关没动。')
      return deps.PowerBay.act(s, v, '', api)
    }
    if (action === 'bed') {
      check(!c.rest && (v === 'seat' || v === 'spread' || v === 'lay'), '先把枕头挪开。')
      if (v === 'lay') {
        check(s.bed !== 'removed' && !spread(s.bed), '车里没收着寝具。')
        if (!moveBedding(s)) s.bed = folds[s.bed]
        checkClearance(s)
        api.advance(s, 10 + (deps.W.delayFor(s, 'move', 'bed')?.delay || 0), 'handling')
        if (s.airWake || !s.campShift) return
        api.note(s, '放下寝具', deps.W.bedName(s) + (s.odor ? '，垫布摸着湿漉漉的。' : '。'))
      }
      check(v === 'seat' ? !spread(s.bed) : spread(s.bed), '看看货厢里的床。')
      c.rest = v === 'seat' ? 'seat' : 'bed'
      return
    }
    if (action === 'head') {
      check(c.rest && (v === 'front' || v === 'rear'), '先铺好躺的地方。')
      c.head = v
      return
    }
    if (action === 'listen') {
      c.heard = true
      return
    }
    if (action === 'shade') {
      c.shade = !c.shade
      return
    }
    if (action === 'drape') {
      const q = deps.W.curtainPlan(s, 'toggle')
      check(!q.error && q.next, q.error)
      api.advance(s, q.min)
      if (s.airWake || !s.campShift) return
      s.curtain = q.next
      api.note(s, '保温帘', q.text)
      return
    }
    if (action === 'vent') return deps.Moisture.use(s, 'cabin', 'vent', '', api)
    if (action === 'wipe') {
      const index = api.index(v)
      const glass = deps.Moisture.ensure(s, api)
      check(range(index, 0, 2) && !(c.wiped & (1 << index)), '这块已经刮过了。')
      check(glass.water >= 1, '玻璃已经擦干了。')
      const n = 3 - Number(!!(c.wiped & 1)) - Number(!!(c.wiped & 2)) - Number(!!(c.wiped & 4))
      const cloth = deps.Fabrics.gear(s).cloth
      api.advance(s, cloth ? (n === 3 ? 1 : 2) : 5)
      if (s.airWake || !s.campShift) return
      c.wiped |= 1 << index
      deps.Moisture.wipe(glass, glass.water * (cloth ? 1 / n : 0.24 / (1 - 0.24 * (3 - n))))
      glass.trim = Math.max(0, glass.trim - (cloth ? 4 : 1))
      return
    }
    check(false, '摸不到这件东西。')
  }
  function finish(s: State, leaving = false) {
    const c = s.campShift
    if (c && c.spot >= 0 && (leaving || !curb(c.kind)) && !s.parking?.hold && !deps.Parking.impounded(s)) {
      s.campBay = { zone: s.loc, at: s.t, site: c.site, lot: serial(s), spot: c.spot }
      if (curb(c.kind)) s.campBay.curb = true
    } else delete s.campBay
    delete s.campShift
  }
  function valid(s: State) {
    const c = s.campShift
    const q = s.campBay
    const memory = s.campMemory
    if (
      memory !== undefined &&
      (!Array.isArray(memory) ||
        memory.length > 48 ||
        new Set(memory.map((m) => m?.zone + ':' + m?.curb)).size !== memory.length ||
        memory.some(
          (m) =>
            !m ||
            !range(m.zone, 0, 23) ||
            !range(m.site, 0, s.t) ||
            !range(m.lot, 0, Number.MAX_SAFE_INTEGER) ||
            !range(m.spot, 0, 4) ||
            typeof m.curb !== 'boolean' ||
            !Array.isArray(m.moves) ||
            !range(m.moves.length, 1, 80) ||
            m.moves.some((n) => !range(n, -10, 10) || !n)
        ))
    )
      return false
    if (
      q !== undefined &&
      !(
        q &&
        (q.curb === undefined || q.curb === true) &&
        range(q.zone, 0, 23) &&
        range(q.at, 0, s.t) &&
        range(q.site, 0, q.at) &&
        range(q.lot, 0, serial(s)) &&
        range(q.spot, 0, 4)
      )
    )
      return false
    if (c === undefined) return true
    if (
      !c ||
      s.mode !== 'city' ||
      s.loaded ||
      s.shift ||
      s.bench ||
      s.journey ||
      s.transit ||
      s.inside ||
      s.cooking ||
      s.vendor?.shift ||
      s.parking?.hold ||
      deps.Garage.model(s) === 'none' ||
      c.zone !== s.loc ||
      c.lot !== serial(s) ||
      !range(c.at, 0, s.t) ||
      !range(c.site, 0, s.t) ||
      !types.includes(c.kind) ||
      !(c.minutes === 0 || (nights.includes(c.kind) && deps.Repose.presets.includes(c.minutes))) ||
      !['choose', 'drive', 'slip', 'cabin'].includes(c.stage) ||
      typeof c.heard !== 'boolean' ||
      !range(c.wiped, 0, 7) ||
      typeof c.shade !== 'boolean' ||
      !['', 'front', 'rear'].includes(c.head) ||
      !['', 'seat', 'bed'].includes(c.rest) ||
      (c.head && !c.rest) ||
      (c.rest && (c.rest === 'bed') !== spread(s.bed)) ||
      !range(c.spot, -1, 4) ||
      !range(c.steer, -2, 2) ||
      !Array.isArray(c.moves) ||
      c.moves.length > 80 ||
      c.moves.some((n) => !range(n, -10, 10) || !n)
    )
      return false
    const resting = c.stage === 'cabin' || c.stage === 'slip'
    if ((resting && ticket(c.kind) !== (c.stage === 'slip')) || (c.rest && c.stage !== 'cabin')) return false
    if (c.stationary !== undefined)
      return (
        c.stationary === true &&
        resting &&
        !c.steer &&
        !c.moves.length &&
        (c.spot === -1
          ? !!reason(s) || !!(s.metabolism?.drinkAt && s.metabolism.drinkAt <= c.at)
          : !!q?.curb === curb(c.kind) &&
            !layout(s).bays[c.spot]?.issue &&
            q?.spot === c.spot &&
            c.site === q.site &&
            q.zone === s.loc &&
            q.lot === serial(s))
      )
    if (c.stage === 'choose') return !c.steer && !c.moves.length && c.spot === -1
    if (c.spot < 0 || layout(s).bays[c.spot]?.issue) return false
    return !resting || (!c.steer && !track(s).issue)
  }
  function effect(s: State, at: number) {
    const c = s.campShift
    if (!c || c.stage !== 'cabin') return null
    const l = layout(s)
    const type = l.bays[c.spot]?.type
    const front = c.head === 'front'
    let warmth = 0,
      noise = 1
    if (type === 'wall') {
      const wind = deps.W.weather(s, at)
      const lee = Math.cos(((wind.degrees - l.shield) * Math.PI) / 180) > 0.35
      warmth = lee ? 1 + Number(wind.wind >= 4) : 0
      noise = 0.76
    }
    if (type === 'beam') {
      warmth = 1
      noise = deps.W.weather(s, at).precip ? 1.38 : 0.92
    }
    if (type === 'bus' && at < l.depart) {
      warmth = 1
      noise = 1.35
    }
    if (front && s.cabin?.vent) warmth--
    if (front && (s.cabin?.water ?? 0) >= 80) warmth--
    if (!front && s.door >= 3) warmth--
    return { warmth, noise }
  }
  function departure(s: State, begin: number, end: number) {
    const c = s.campShift
    if (!c || c.stage !== 'cabin' || bay(s).type !== 'bus') return null
    const { depart, bus } = layout(s)
    if (depart < begin + 45 * 60 || depart >= end - 5 * 60) return null
    return { elapsed: (depart - s.t) / 60, reason: 'noise', text: bus[2] }
  }
  return Object.freeze({
    act,
    valid,
    key,
    guard,
    heater,
    finish,
    layout,
    bay,
    vehicle,
    reason,
    current,
    previous,
    known,
    track,
    corners,
    effect,
    departure,
    ticket,
    nights,
    curb,
  })
}
export type CampApi = ReturnType<typeof createCamp>

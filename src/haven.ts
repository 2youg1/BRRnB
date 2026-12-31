import { reachableFlask } from './luggage.ts'
import { assertRule as assert } from './rejection.ts'
import { day as today, when, end } from './calendar.ts'
import type { WorldState, SeedApi, LedgerEntry } from './state'
import type { Weather, Forecast } from './climate'
import type { WaterpostShift } from './waterpost'
export type HavenShift = {
  stage: string
  zone: number
  at: number
  kind: string
  focus: number
  offset: number
  stamp: boolean
  alarm: number
  wait: number
  patch: boolean
}
export type HavenCot = { id: string; blind: number; rolled: boolean }
export type ColdRoute = { zone: number; day: number; at: number }
type State = WorldState & {
  havenShift?: HavenShift
  bedPatch?: boolean
  havenCot?: HavenCot
  coldRoute?: ColdRoute
  waterpostShift?: WaterpostShift
  refuges?: readonly unknown[]
}
type Stay = { kind: string; id: string; start: number; until: number }
type Actions = {
  index: (v: string) => number
  indoors(s: State, min: number): void
  note(s: State, title: string, text: string): void
}
type Dependencies = {
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    seedAt: SeedApi['at']
    weather(s: State): Weather
    instrument(s: State, k: string): number
    forecast(s: State, day: number): Forecast
    road(s: State, from: number, to: number): { walk?: boolean; bus?: boolean; min: number }
  }
  Winter: {
    districts: readonly number[]
    status(
      s: State,
      z?: number
    ): {
      reason: string
      room: boolean
      night: number
      name: string
      ready: number
      price: number
      transfer: boolean
    }
    held(s: State): Stay | null
    current(s: State): Stay | null
    emergency(s: State): { open: boolean; zone: number; price: number }
    quote(
      s: State,
      kind: string
    ): {
      open: boolean
      reason: string
      fee: number
      name: string
      until: number
      rate: number
      listed: number
      indoors: { reason: string }
    }
    utility(
      s: State,
      z: number,
      d: number
    ): {
      water: number
      heat: { level: number; lead: string; reason: string }
      tap: string
      lobby: string
      cold: number
      delay: number
    }
    room(
      s: State,
      z?: number,
      kind?: string
    ): { morning: string; supplement: boolean; severity: number; comfort: number; reason: string }
    act(s: State, cmd: string, api: Actions, kind?: string): void
    checkin(s: State, kind: string, min: number, api: Actions): void
  }
  Disruption: { grid(s: State, z: number, d: number): { water: number } }
  Repose: {
    presets: readonly number[]
    act(s: State, kind: string, alarm: number | undefined, api: Actions): void
  }
  Frost: { canShelter(s: State): boolean }
  Benefits: { eligible(s: State): boolean }
  Purse: { paperPart(s: State, cents: number): number }
  Complications: { begin(s: State, kind: string): void; attended(s: State, kind: string, api: Actions): void }
  Exposure: { act(s: State, cmd: string, kind: string, b: null, api: Actions): void }
  LocalHeat: { act(s: State, a: string, b: string, api: Actions): void }
  Retail: { act(s: State, a: string, b: string, api: Actions): void }
  Waterpost: { start(s: State, b: string, api: Actions): void }
}
function shift(s: State) {
  assert(s.havenShift, '先去避寒站。')
  return s.havenShift
}
function lastStay(entries: (LedgerEntry & { stay?: { kind: string } })[]) {
  for (let i = entries.length - 1; i >= 0; i--) if (entries[i].stay) return entries[i]
}
const street = (s: State) =>
  s?.mode === 'city' &&
  !s.prologue &&
  !s.journey &&
  !s.bench &&
  !s.labor &&
  !s.shift &&
  !s.loaded &&
  !s.vendor?.shift
export function createHaven(deps: Dependencies) {
  const own = (s: State) => {
    const r = deps.Winter.current(s)
    return r && r.kind !== 'hotel' ? r : null
  }
  const beds = ['berth', 'refuge']
  const alarms = () => [0, ...deps.Repose.presets]
  const waits = [30, 60, 180, 360]
  const stages = ['hall', 'map', 'pack', 'queue', 'desk', 'receipt', 'cot', 'relief']
  const int = (n: number, low: number, high: number) => Number.isSafeInteger(n) && low <= n && n <= high
  const kinds = ['register', 'berth', 'refuge', 'release']
  const sell = (s: State, kind: string) => {
    if (kind === 'register') return deps.Winter.status(s).reason
    if (kind === 'release')
      return !s.berth ? '没有回执。' : deps.Winter.held(s)?.kind === 'berth' ? '先等这次入住结束。' : ''
    const q = deps.Winter.quote(s, kind)
    return q.open ? '' : q.reason
  }
  const zones = (s: State) => {
    const f = deps.Winter.emergency(s)
    return [...new Set([...deps.Winter.districts, s.loc, ...(f.open ? [f.zone] : [])])]
  }
  const horizon = (s: State) =>
    Math.max(0, Math.min(100 - today(s), [1, 2, 2, 4][deps.W.instrument(s, 'info')] ?? 1))
  function report(s: State, z: number, n: number) {
    const tier = deps.W.instrument(s, 'info')
    const local = z === s.loc
    const read = local || tier >= 2
    const day = today(s) + n
    const info = deps.Winter.utility(s, z, day)
    const lead = n && !tier
    const grid = deps.Disruption.grid(s, z, day)
    const off = grid.water < 0.55
    const water = off ? '柜台热水停供' : info.tap || '供水正常'
    const heat = info.heat.level ? (info.heat.level > 1 ? '热站抢修' : '热站降温') : info.lobby || '供暖正常'
    const tomorrow = lead ? deps.Winter.utility(s, z, day - 1).heat.lead : ''
    const note = lead ? tomorrow || (info.cold ? '供暖或减量' : '热站未报修') : heat
    const detail = read && !lead
    const east = detail && z === 4 && deps.W.forecast(s, day).washClosed
    const alert = !read
      ? '外区水热，需到站核实。'
      : lead
        ? ''
        : [east ? '东站洗衣房停水' : '', off ? '热水袋暂停灌装' : '', info.tap, info.heat.reason]
            .filter(Boolean)
            .join(' · ')
    const room = deps.Winter.status(s, z)
    const road = deps.W.road(s, s.loc, z)
    const f = deps.Winter.emergency(s)
    const refuge = f.open && f.zone === z
    return {
      day,
      read,
      water: !read ? '水压待核' : lead ? (off || info.water ? '水压或降低' : '水站未报修') : water,
      heat: read ? note : '供热待核',
      alert,
      delay: detail ? info.delay : 0,
      cold: detail ? info.cold : null,
      dry: detail ? info.water : null,
      east,
      off: detail && off,
      room,
      name: deps.W.zones[z][0],
      refuge,
      path: local ? '此处' : (road.walk ? '步行' : road.bus ? '公交' : '驾车') + road.min + '分',
      price: refuge ? f.price : room.room ? room.night : null,
    }
  }
  const signal = (s: State) => {
    if (!deps.Frost.canShelter(s)) return null
    return deps.Benefits.eligible(s) ? 'shelter' : 'clinic'
  }
  const letters: Record<string, string> = { register: '登记', berth: '宿舍', refuge: '急转', release: '退册' }
  const letter = (kind: string) => letters[kind]
  function ticket(s: State, kind = shift(s).kind) {
    const z = kind === 'release' ? (s.berth?.zone ?? s.loc) : s.loc
    const seed = deps.W.seedAt(s.seed, Math.floor(s.t / 900) + z * 130, 'haven.ticket', z, kind)
    const first = 1 + (seed % 37)
    const room = 1 + (Math.floor(seed / 53) % 3)
    const lane = (seed >> 9) & 1
    const tag = ['梅', '竹', '松'][room - 1]
    const number = first + 1 + ((seed >> 4) & 1)
    return { first, number, lane, room, tag, seal: tag + String(number).padStart(2, '0'), name: letter(kind) }
  }
  function invoice(s: State, kind = shift(s).kind) {
    const q = deps.Winter.status(s, kind === 'release' ? (s.berth?.zone ?? s.loc) : s.loc)
    const f = deps.Winter.quote(s, kind)
    const book = kind === 'register',
      cut = kind === 'release'
    const amt = book ? q.price : cut ? 0 : f.fee
    const paper = deps.Purse.paperPart(s, amt * 100)
    return {
      title: book || cut ? q.name : f.name,
      fee: amt,
      cash: paper,
      scan: amt * 100 - paper,
      contract: book
        ? q.transfer
          ? '旧册补登，免寄信'
          : '登记费不退 · 审核八天'
        : cut
          ? '注销回执 · 登记费不退'
          : kind === 'refuge'
            ? '急转余 ' + (2 - (s.refuges?.length || 0)) + ' 次 · 含停车'
            : '24 小时 · 含停车',
      time: book ? when(q.ready) + ' 启用' : cut ? '重新登记要等八天' : when(f.until) + ' 退房',
      detail: book
        ? '核验 45 分 · 房费另算'
        : cut
          ? '交回后床位放给下一人'
          : f.rate < f.listed
            ? '原价 ¥' + f.listed + ' · 回执限价'
            : f.indoors.reason || '六人间上铺',
    }
  }
  function cot(s: State) {
    const r = own(s)
    if (!r) return null
    const wind = deps.W.weather(s)
    const n = deps.W.seedAt(s.seed, r.start + s.loc, 'haven.draft', s.loc)
    const gap = 1 + (((n % 5) + Math.floor(wind.degrees / 72)) % 5)
    const old = s.havenCot
    const blind = old?.id === r.id ? old.blind : 0
    const rolled = old?.id === r.id && old.rolled
    const conditions = deps.Winter.room(s, s.loc, r.kind)
    const need = r.kind !== 'refuge' && (wind.gust >= 6 || conditions.severity || wind.temp < 0)
    return { r, gap, blind, rolled, need: !!need, conditions, plugged: !need || blind === gap }
  }
  function ensureCot(s: State) {
    const r = own(s)
    assert(r, '房卡已经还了。')
    if (s.havenCot?.id !== r.id) s.havenCot = { id: r.id, rolled: false, blind: 0 }
    return s.havenCot
  }
  function newPage(s: State, stage: string, kind = '') {
    const p = s.havenShift
    const focus = stage === 'map' && s.coldRoute && zones(s).includes(s.coldRoute.zone) ? s.coldRoute.zone : s.loc
    s.havenShift = {
      stage,
      zone: s.loc,
      at: s.t,
      kind,
      focus,
      offset: 0,
      stamp: false,
      alarm: p?.alarm || 0,
      wait: p?.wait || 60,
      patch: stage === 'cot' && !!s.bedPatch && deps.Winter.room(s, s.loc, kind).supplement,
    }
  }
  function start(s: State, stage = 'hall') {
    s.inside = null
    newPage(s, stage)
  }
  const sleepKind = (s: State) => (shift(s).patch ? 'quilt' : own(s)?.kind)
  const aids: Record<string, [string, string]> = {
    jacket: ['patch', 'wear'],
    liner: ['liner', 'on'],
    bare: ['liner', 'off'],
    pour: ['fill', 'flask'],
    empty: ['stop', 'all'],
    palm: ['palm', 'eco'],
    fast: ['palm', 'high'],
  }
  function gear(s: State, a: string, api: Actions) {
    if (a === 'save') {
      assert(s.heat, '没剩下整片的暖贴。')
      if (s.bedPatch) delete s.bedPatch
      else s.bedPatch = true
      return
    }
    if (a === 'drink') {
      assert(reachableFlask(s)?.sips, '壶里没水。')
      deps.Complications.begin(s, 'sip')
      deps.Exposure.act(s, 'care', 'sip', null, api)
      deps.Complications.attended(s, 'sip', api)
    } else {
      assert(Object.hasOwn(aids, a), '先看看手里的东西。')
      if (a === 'jacket') assert(!s.bedPatch || s.heat > 1, '这片留在被卷里了。先从床袋拿出来。')
      deps.LocalHeat.act(s, ...aids[a], api)
    }
    if (s.mode === 'city') newPage(s, 'pack')
  }
  function rescue(s: State, a: string, api: Actions) {
    assert(a && signal(s) === a, '现在不用紧急处置。')
    deps.Complications.begin(s, a)
    deps.Exposure.act(s, 'care', a, null, api)
    deps.Complications.attended(s, a, api)
    if (s.mode === 'city') newPage(s, 'relief', a)
  }
  function sit(s: State, api: Actions) {
    const r = own(s),
      p = s.havenShift
    assert(p && r, '房卡已经还了。')
    const minutes = Math.min(p.wait, (r.until - s.t) / 60, (end - s.t) / 60)
    assert(minutes > 0, '到退房时间了。')
    api.indoors(s, minutes)
    if (!s.failure)
      api.note(
        s,
        s.t >= r.until ? '交还房卡' : '窗帘背后',
        s.t >= r.until ? '还是得把行李搬回去。' : deps.Winter.room(s, s.loc, r.kind).morning
      )
  }
  function act(s: State, a: string, b: string, api: Actions) {
    const { index } = api
    assert(street(s), '先把手上的活交完。')
    const p = s.havenShift
    if (a === 'rescue') return rescue(s, b, api)
    if (a === 'arrive') {
      assert(!p && typeof b === 'string', '先回到站口。')
      const [kind, value] = b.split('.')
      start(s)
      const h = shift(s)
      const r = own(s)
      if (kind === 'sit') {
        assert(r && waits.includes(index(value)), '请先核对住处。')
        h.wait = index(value)
      } else {
        assert(
          ['quilt', 'berth', 'refuge'].includes(kind) && alarms().includes(index(value)),
          '请重新选住处和闹钟。'
        )
        h.alarm = index(value)
      }
      if (r) newPage(s, 'cot', r.kind)
      if (kind === 'quilt' && deps.Winter.room(s).supplement && (r?.kind === 'berth' || !r)) {
        if (r) shift(s).patch = true
        else s.bedPatch = true
      }
      return
    }
    if (a === 'enter') {
      assert(!p, '已经在站里了。')
      start(s)
      if (b === 'release' || b === 'register') {
        const error = sell(s, b)
        assert(!error, error)
        newPage(s, 'queue', b)
      }
      return
    }
    assert(p && p.zone === s.loc, '先去避寒站。')
    if (a === 'leave') {
      delete s.havenShift
      if (b === 'shop' || b === 'depot') deps.Retail.act(s, 'door', b, api)
      return
    }
    if (a === 'page') {
      assert(['hall', 'map', 'pack'].includes(b), '走错门了。')
      newPage(s, b)
      return
    }
    if (a === 'queue') {
      assert(kinds.includes(b), '找不到这个窗口。')
      const error = sell(s, b)
      assert(!error, error)
      if (own(s)?.kind === b) newPage(s, 'cot', b)
      else newPage(s, 'queue', b)
      return
    }
    if (p.stage === 'map') {
      if (a === 'day') {
        assert(int(index(b), 0, horizon(s)), '值班台的预报只到这里。')
        p.offset = index(b)
      } else {
        assert(['spot', 'pin'].includes(a) && zones(s).includes(index(b)), '那里没有这个站点。')
        p.focus = index(b)
        if (a === 'pin') s.coldRoute = { zone: p.focus, at: s.t, day: today(s) + p.offset }
      }
      return
    }
    if (p.stage === 'pack') {
      if (a === 'tap') {
        assert(['water', 'refill'].includes(b), '水台在外面。')
        delete s.havenShift
        deps.Waterpost.start(s, b, api)
        assert(s.waterpostShift, '水台在外面。')
        s.waterpostShift.fromHaven = true
        return
      }
      assert(a === 'pack', '要放在哪儿？')
      gear(s, b, api)
      return
    }
    if (p.stage === 'queue') {
      const v = ticket(s)
      assert(a === 'lane' && index(b) === v.lane, '这是另一队。看头顶的号段和手里的号纸。')
      newPage(s, 'desk', p.kind)
      return
    }
    if (p.stage === 'desk') {
      const q = ticket(s)
      if (a === 'stamp') {
        assert(!p.stamp && index(b) === q.room, '戳上的字对不上号纸。')
        p.stamp = true
        return
      }
      assert(p.stamp, '先把号纸和联单盖在一起。')
      const err = sell(s, p.kind)
      assert(!err, err)
      if (p.kind === 'release') {
        assert(a === 'cut', '交还旧回执才能注销。')
        deps.Winter.act(s, 'release', api)
        newPage(s, 'receipt', 'release')
      } else {
        const bill = invoice(s)
        assert(a === 'pay' && index(b) === bill.fee, '金额有变，先核对票面。')
        if (p.kind === 'register') {
          deps.Winter.act(s, 'register', api)
          if (s.mode === 'city') newPage(s, 'receipt', 'register')
        } else {
          assert(!deps.Winter.held(s), '已经办好入住。')
          if (p.kind === 'berth') deps.Winter.act(s, 'rent', api, 'berth')
          else deps.Winter.checkin(s, 'refuge', 0, api)
          newPage(s, 'cot', p.kind)
        }
      }
      return
    }
    assert(p.stage === 'cot' && own(s)?.kind === p.kind, '房卡已经还了。')
    const bed = cot(s)
    assert(bed, '房卡已经还了。')
    if (a === 'blind') {
      assert(int(index(b), 1, 5), '把挡风帘扣到木轨上。')
      ensureCot(s).blind = index(b)
    } else if (a === 'spread') {
      assert(!bed.rolled, '被子已展开。')
      ensureCot(s).rolled = true
    } else if (a === 'alarm') {
      assert(alarms().includes(index(b)), '闹钟没拧到刻度。')
      p.alarm = index(b)
    } else if (a === 'timer') {
      assert(waits.includes(index(b)), '钟盘上没有这个时间。')
      p.wait = index(b)
    } else if (a === 'patch') {
      assert(p.patch || bed.conditions.supplement, '这张床位用不上暖贴。')
      p.patch = !p.patch
    } else {
      assert(a === 'sit' || a === 'lights', '先回到床边。')
      if (a === 'sit') sit(s, api)
      else {
        assert(bed.rolled, '脚头还有一卷被子。')
        assert(bed.plugged, '纸条还在飘。把挡风帘拉到漏风的窗缝。')
        deps.Repose.act(s, sleepKind(s) ?? p.kind, p.alarm || undefined, api)
      }
      if (s.mode === 'city') {
        const r = own(s)
        newPage(s, r ? 'cot' : 'hall', r?.kind)
      }
    }
  }
  function tidy(s: State) {
    if (s.bedPatch && !s.heat) delete s.bedPatch
    if (s.havenCot && s.havenCot.id !== deps.Winter.held(s)?.id) delete s.havenCot
  }
  function valid(s: State) {
    const card = s.coldRoute
    if (
      card !== undefined &&
      (!card ||
        !int(card.zone, 0, deps.W.zones.length - 1) ||
        !int(card.at, 0, s.t) ||
        !int(card.day, today({ t: card.at }), Math.min(100, today({ t: card.at }) + 4)))
    )
      return false
    if (s.bedPatch !== undefined && (s.bedPatch !== true || !s.heat)) return false
    const c = s.havenCot
    if (c !== undefined) {
      const id = lastStay(s.l.entries)
      if (
        !c ||
        !id ||
        id.stay?.kind === 'hotel' ||
        c.id !== id.id ||
        typeof c.rolled !== 'boolean' ||
        !int(c.blind, 0, 5)
      )
        return false
    }
    const p = s.havenShift
    if (p === undefined) return true
    if (
      !p ||
      !street(s) ||
      s.inside ||
      !stages.includes(p.stage) ||
      p.zone !== s.loc ||
      p.at !== s.t ||
      typeof p.stamp !== 'boolean' ||
      (p.stamp && p.stage !== 'desk') ||
      typeof p.patch !== 'boolean' ||
      (p.patch && p.stage !== 'cot') ||
      !alarms().includes(p.alarm) ||
      !waits.includes(p.wait)
    )
      return false
    if (p.stage === 'map') {
      if (!zones(s).includes(p.focus) || !int(p.offset, 0, horizon(s))) return false
    } else if (p.focus !== s.loc || p.offset !== 0) return false
    if (p.stage === 'queue' || p.stage === 'desk')
      return kinds.includes(p.kind) && !sell(s, p.kind) && own(s)?.kind !== p.kind
    if (p.stage === 'cot')
      return beds.includes(p.kind) && own(s)?.kind === p.kind && (!p.patch || deps.Winter.room(s).supplement)
    if (p.stage === 'relief') return ['shelter', 'clinic'].includes(p.kind)
    if (p.stage === 'receipt')
      return p.kind === 'release' ? !s.berth : p.kind === 'register' && s.berth?.zone === s.loc
    return p.kind === ''
  }
  return Object.freeze({
    street,
    own,
    signal,
    report,
    horizon,
    zones,
    ticket,
    invoice,
    alarms,
    waits,
    cot,
    sleepKind,
    letter,
    start,
    act,
    tidy,
    valid,
  })
}
export type HavenApi = ReturnType<typeof createHaven>

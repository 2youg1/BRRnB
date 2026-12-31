import { reject, assertRule as assert } from './rejection.ts'
import { D, H, day as dayOf, minute, when, date } from './calendar.ts'
import { WorldSeed } from './seeds.ts'
import { Shangnanze } from './city.ts'
import type { WorldState as State } from './state'
import type { BenefitsApi } from './benefits'
import type { ClimateApi, Forecast } from './climate'
import type { HousePowerApi } from './house-power'
import type { DisruptionApi } from './disruption'
import type { LedgerApi } from './ledger'
import type { InnApi } from './inn'
import type { DispatchApi } from './dispatch'
import type { ReposeApi } from './repose'
export type Berth = { zone: number; at: number; paid: number; ready: number; notified?: boolean; transfer?: true }
type StayKind = 'hotel' | 'berth' | 'refuge'
export type StayReceipt = { kind: StayKind; zone: number; start: number }
type Note = { note(s: State, title: string, text: string): void }
type Payment = Note & { L: Pick<LedgerApi, 'post'>; pay(s: State, label: string, yuan: number): void }
type Actions = Payment & {
  advance(s: State, min: number): void
  counter(s: State, label: string, yuan: number): void
}
type Ui = {
  row: (cmd: string, title: string, text?: string, price?: string, icon?: string, cls?: string) => string
  line: (k: string, v: string) => string
  label: (k: string) => string
  note: (v: string) => string
}
type Services = {
  W: {
    forecast(s: State, day?: number): Forecast
    instrument(s: State, k: string): number
    road(s: State, from: number, to: number): { min: number }
    zones: readonly (readonly [string, ...unknown[]])[]
    sleepPlan(
      s: State,
      kind: string
    ): {
      issue?: string
      stay?: { open: boolean; reason: string; covered: boolean } | null
      feel: string
      notice?: string
      fee: number
    }
  }
  Climate: Pick<ClimateApi, 'warning'>
  Dispatch: Pick<DispatchApi, 'hasAddress'>
  HousePower: Pick<HousePowerApi, 'delivery' | 'rotation' | 'rotationText' | 'posted'>
  Benefits: Pick<BenefitsApi, 'monthly' | 'status' | 'eligible' | 'denied' | 'link'>
  Disruption: Pick<DisruptionApi, 'heat' | 'grid'>
  Inn: Pick<InnApi, 'collect'>
  Pressures: { has(s: State, key: string): boolean }
  Ledger: Pick<LedgerApi, 'post'>
  Repose: Pick<ReposeApi, 'here'>
}
const stayKind = (kind: string): kind is StayKind => kind === 'hotel' || kind === 'berth' || kind === 'refuge'

const nights = 9
const lead = 8
const ceiling = 760
const transferPrice = 35
const intake = 45
const dorms: Record<number, [name: string, registration: number, rate: number]> = {
  2: ['里巷集体宿舍', 326, 114],
  7: ['海景员工楼', 315, 118],
  8: ['西山留校楼', 348, 104],
  10: ['空港倒班楼', 299, 125],
  14: ['红砖供暖院', 358, 109],
  19: ['白塔旧护士楼', 330, 113],
}
const point = (z: number) => dorms[z]
const title = (z: number) => point(z)?.[0]
const stamp = (d: number) => date((d - 1) * D).md
const anchored = (s: State, z = s.loc) => s.berth?.zone === z
const overnight = (s: Pick<State, 't'>) => Math.floor((s.t - 6 * H) / D) + 2
export function createWinter(deps: Services) {
  const windows = (s: State) => {
    const peak = deps.W.forecast(s).coldest
    const first = peak - 4
    const last = first + nights - 1
    return { first, last, peak }
  }
  function phase(s: State, d = dayOf(s)) {
    const { first, last } = windows(s)
    return d < first - 14 || d > last + 4 ? 'normal' : d < first ? 'watch' : d <= last ? 'lock' : 'thaw'
  }
  const expires = (s: State) => windows(s).last + 4
  function filing(s: State) {
    const { first, last } = windows(s)
    const start = (first - 2) * D + 18 * H
    const deadline = start - lead * D
    const issued = deadline - D - 12 * H
    const end = (last - 1) * D + 6 * H
    const early = !!s.berth && !s.berth.transfer && s.berth.at < deadline
    return { issued, deadline, start, end, early, posted: issued <= s.t && s.t < end }
  }
  function publicSpell(s: State) {
    if (!filing(s).posted) return null
    const { first, last } = windows(s)
    return { first, last }
  }
  function advisory(s: State) {
    const timing = filing(s)
    if (!timing.posted) return null
    const { first, last, peak } = windows(s)
    const zone = s.loc
    const local = deps.Climate.warning(zone, dayOf(s) >= peak - 3)
    const cold = dayOf(s) <= peak ? '预计凌晨低温 ' + local.range : '夜里仍有冰冻'
    const forecast = stamp(first) + ' 至 ' + stamp(last) + ' 持续严寒。' + local.shelter + '，' + cold + '。'
    const cap = '封冻期每 24 小时最高 ¥' + ceiling + '。'
    const registration =
      timing.early && s.berth
        ? title(s.berth.zone) + '已列入限价名册。' + cap
        : s.t < timing.deadline
          ? '宿舍限价名册在 ' + when(timing.deadline) + ' 截止收件，审核需八天。' + cap
          : '宿舍限价名册已封。普通回执按当日房价入住。'
    const account = deps.Benefits.status(s)
    const bill =
      (account.balance ? '已有 ¥' + account.balance + ' 待缴。' : '') +
      (account.next
        ? when(account.next) +
          (account.auto ? ' 代扣 ¥' : ' 出账 ¥') +
          deps.Benefits.monthly +
          (account.auto ? '。' : '，需手动缴。')
        : '')
    return { ...timing, zone, forecast, registration, bill, delivery: deps.HousePower.delivery(s) }
  }
  function transferWindow(s: State, at: number) {
    const { deadline, end } = filing(s)
    return at >= deadline && at + intake * 60 < end
  }
  const transfer = (s: State) => !s.berth && s.oldRegister !== undefined && transferWindow(s, s.t)
  function utility(s: State, z = s.loc, d = dayOf(s)) {
    const grid = deps.Disruption.grid(s, z, d),
      heat = deps.Disruption.heat(s, z, d)
    const water = grid.water < 0.5 ? 3 : grid.water < 0.6 ? 2 : grid.water < 0.74 ? 1 : 0
    const low = grid.heatSupply
    const brownout = low < 0.38 ? 3 : low < 0.55 ? 2 : low < 0.68 ? 1 : 0
    const cold = Math.max(brownout, heat.level)
    const delay = [0, 5, 14, 28][water]
    const tap = ['', '楼上水压偏低', '临时供水点排队', '管线失压，到水车接水'][water]
    const lobby = ['', '门厅暖气减量', '门厅供暖间歇', '值班室只有一片暖气'][cold]
    return { water, delay, tap, cold, heat, lobby }
  }
  function room(s: State, z = s.loc, kind = 'berth') {
    const d = overnight(s),
      q = utility(s, z, d)
    const hostel = kind === 'berth',
      safe = kind === 'refuge'
    const severity = safe ? 0 : hostel ? Math.max(q.heat.level, q.cold - 1) : q.cold
    const supplement = hostel && severity >= 1 && s.heat > 0
    const quality = [1, 0.89, 0.72, 0.61][severity]
    const cover = (s.items.jacket ? 0.045 : 0) + (s.items.scarf ? 0.018 : 0)
    const stress = Math.max(0, severity - (s.items.jacket ? 0.35 : 0))
    const price = hostel || safe ? 0 : [0, 8, 21, 36][severity]
    const reason = safe
      ? '应急锅炉供暖'
      : hostel
        ? ['', '暖气隔一阵才热', '宿舍改用备用锅炉', '供热分时，夜里停两次'][severity]
        : ['', '客房限温', '分时供热 · 淋浴暂停', '换热站停运'][severity]
    const morning = [
      '窗下的暖气片吱吱作响。',
      '暖气片时凉时热，半夜把外套压在腿上。',
      '备用泵响了几回。天快亮时才睡沉。',
      '水管里空响了半夜。',
    ][severity]
    return {
      severity,
      supplement,
      price,
      quality: Math.min(1, quality + cover),
      comfort: Math.round(19 - 5 * stress),
      delay: [0, 15, 40, 104][severity],
      reason,
      morning,
      broken: severity >= 2,
      water: q.water,
    }
  }
  function kitchen(s: State, z = s.loc, d = dayOf(s)) {
    const { peak } = windows(s)
    const limited = Math.abs(d - peak) <= 4
    const u = utility(s, z, d)
    const locked =
      (u.water === 3 && u.cold >= 2) ||
      (limited && (d === peak || d === peak + 1) && WorldSeed.at(s.seed, z + d, 'winter.kitchen', z, d) % 2 === 0)
    const price = (limited ? Math.max(4, 10 - 2 * Math.abs(d - peak)) : 0) + (u.water >= 2 ? 3 : 0)
    const morning = WorldSeed.at(s.seed, 60400 + 7 * z + d, 'winter.queue', z, d) % 3
    const start = limited ? 9 + morning : 0
    const finish = limited ? 15 + morning : 24
    const claimed = limited && s.soupStubs?.[z] === d
    const reason = locked
      ? '管线封冻，今天停火。'
      : claimed
        ? '这一带今天的热食票已兑。'
        : limited && (minute(s) < start * 60 || minute(s) >= finish * 60)
          ? '限时开火 · ' + start + ' 时至 ' + finish + ' 时'
          : ''
    return { limited, locked, open: !reason, price, start, finish, reason, claimed }
  }
  function serve(s: State) {
    const q = kitchen(s)
    if (!q.open) reject(q.reason)
    if (q.limited) {
      s.soupStubs ??= {}
      s.soupStubs[s.loc] = dayOf(s)
    }
  }
  function visible(s: State) {
    const tier = deps.W.instrument(s, 'info')
    return tier === 3 ? 16 : tier === 2 ? 12 : 5
  }
  function notice(s: State, z = s.berth?.zone ?? s.loc) {
    const { first, last } = windows(s)
    const day = dayOf(s)
    const posted = day >= first - visible(s) && day <= last
    if (!posted) return ''
    const night = overnight(s)
    const horizon = Math.min(
      last,
      night + (deps.W.instrument(s, 'info') >= 3 ? 13 : deps.W.instrument(s, 'info') === 2 ? 6 : 1)
    )
    const detail = deps.W.instrument(s, 'info')
    const cut = []
    for (let d = Math.max(first, day); d <= horizon; d++) {
      if (kitchen(s, z, d).locked) cut.push(stamp(d))
    }
    const advice = '摊饭、汤面共用本区当日一张热食票。'
    const board = cut.length ? '街市停火　' + cut.join('、') + '。' : ''
    return (detail >= 2 ? stamp(first) + ' 起九天。' : '') + advice + board
  }
  function admitted(s: State, z: number) {
    const b = s.berth
    if (!b || !anchored(s, z) || overnight(s) > expires(s)) return false
    return !!point(z) && b.ready <= s.t
  }
  function bulletin(s: State) {
    const d = dayOf(s),
      { first, last, peak } = windows(s)
    const timing = filing(s)
    if (d > last + 2 || (d < first - visible(s) && !timing.posted)) return ''
    if (d > last) return '封冻解除　旅店房价开始回落'
    if (d >= peak - 3 && d <= peak)
      return '市气象台 · 寒潮　预计凌晨低温 ' + deps.Climate.warning(s.loc, true).range
    if (d >= first - 1) return '持续严寒　旅店、宿舍按低温调价'
    if (timing.posted)
      return (
        deps.W.zones[s.loc][0] +
        '　' +
        stamp(first) +
        ' 起九天严寒 · ' +
        (s.t < timing.deadline && !s.berth ? when(timing.deadline) + ' 前登记限价床' : '查看供暖排期')
      )
    if (s.berth)
      return title(s.berth.zone) + '　' + (s.t < s.berth.ready ? when(s.berth.ready) + ' 启用' : '已留位')
    if (transfer(s)) return ''
    return '寒潮前加开冬季床位　审核需 ' + lead + ' 天'
  }
  function held(s: State) {
    const rows = s.l?.entries
    for (let i = (rows?.length || 0) - 1; i >= 0; i--) {
      const r = rows[i]
      if (r.at <= s.t - 2 * D) break
      if (r.innOut) return null
      if (!r.stay) continue
      const { kind, zone, start } = r.stay
      const until = start + D
      return r.at <= s.t && s.t < until
        ? { kind, zone, start, until, at: r.at, id: r.id, paid: -r.amount / 100 }
        : null
    }
    return null
  }
  function current(s: State, z = s.loc) {
    const booking = held(s)
    return booking?.zone === z ? booking : null
  }
  const route = [2, 4, 7, 8, 10, 14, 19]
  const station = (s: State, d: number) => route[WorldSeed.at(s.seed, 76801 + d, 'winter.station') % route.length]
  function tariff(s: State, kind: StayKind, z: number) {
    const day = overnight(s)
    const low = deps.W.forecast(s, Math.min(100, day)).low
    const factor = Math.exp(Math.max(0, -16 - low) / 13)
    const hotel = kind === 'hotel',
      dorm = kind === 'berth'
    const base = hotel
      ? Shangnanze.rooms[z] || 0
      : dorm
        ? point(z)?.[2] || 0
        : 218 + (WorldSeed.at(s.seed, 71500 + day, 'winter.charge') % 8) * 6
    const name = hotel ? (base ? Shangnanze.lodging(z) : '旅店') : dorm ? title(z) || '宿舍' : '急转床'
    const indoors = room(s, z, kind)
    const extra = hotel && base ? indoors.price + (deps.Pressures.has(s, 'rent') ? 38 : 0) : 0
    const listed = Math.round(base * factor) + extra
    const protectedRate = dorm && anchored(s, z) && filing(s).early && phase(s, day) === 'lock'
    const rate = protectedRate ? Math.min(ceiling, listed) : listed
    return { name, rate, listed, low, day, indoors }
  }
  function saleIssue(s: State, kind: StayKind, z: number, q: ReturnType<typeof tariff>, payer = s) {
    if (kind === 'hotel') {
      if (!Shangnanze.rooms[z]) return '这里没有旅店。'
      if (q.indoors.severity === 3) return '换热站停运，暂不接新客。'
      if (deps.W.forecast(s).storm && ![8, 10, 14, 19].includes(z))
        return '冻雨天客满。西山、空港、红砖和白塔还有旅店。'
      return ''
    }
    if (!deps.Benefits.eligible(payer)) return deps.Benefits.denied
    if (kind === 'berth') return admitted(s, z) ? '' : '这张供热回执在这里不能用。'
    const { first, last } = windows(s)
    if (q.day < first || q.day > last || station(s, q.day) !== z) return '这里没有当班的急转床。'
    if ((s.refuges?.length || 0) >= 2) return '本季限转两次，次数已用完。'
    if (s.refuges?.includes(q.day)) return '今天已转过床。'
    return ''
  }
  function quote(s: State, kind: string, minutes = 0, z = s.loc) {
    if (kind === 'quilt') kind = 'berth'
    if (
      !stayKind(kind) ||
      !Number.isInteger(z) ||
      !deps.W.zones[z] ||
      !Number.isFinite(minutes) ||
      minutes < 0 ||
      minutes > 1440
    ) {
      return {
        open: false as const,
        reason: '请核对住处和时间。',
        covered: false as const,
        fee: 0,
        rate: 0,
        zone: z,
      }
    }
    const booking = held(s)
    const match = booking?.kind === kind && booking.zone === z
    const covered = match && s.t + minutes * 60 <= booking.until
    const start = match && !covered ? booking.until : s.t
    const offer = start === s.t ? s : { ...s, t: start }
    const q = tariff(offer, kind, z)
    const issue = covered
      ? ''
      : booking && !match
        ? '已有住处，' + when(booking.until) + ' 退房后再办入住。'
        : s.loaded
          ? '还有货没交。'
          : saleIssue(offer, kind, z, q, s)
    const reason =
      issue ||
      (covered
        ? '房费已付至 ' + when(booking.until)
        : [q.indoors.reason, q.rate < q.listed ? '回执限价' : '', '含停车', '24 小时起租']
            .filter(Boolean)
            .join(' · '))
    return {
      ...q,
      kind,
      zone: z,
      open: !issue,
      reason,
      covered,
      fee: covered || issue ? 0 : q.rate,
      start: covered ? booking.start : start,
      until: covered ? booking.until : start + D,
    }
  }
  function checkin(s: State, kind: string, minutes: number, api: Payment) {
    const q = quote(s, kind, minutes)
    assert(q.open, q.reason)
    if (q.covered) return q
    if (q.kind === 'hotel') deps.Inn.collect(s, q, api)
    else api.pay(s, q.name, q.fee)
    const entry = s.l.entries.at(-1)
    assert(entry)
    entry.stay = { kind: q.kind, zone: q.zone, start: q.start }
    if (q.kind === 'refuge') {
      s.refuges ??= []
      s.refuges.push(q.day)
    }
    const discount = q.rate < q.listed ? '原价 ¥' + q.listed + '，回执限价。' : ''
    api.note(s, q.name, discount + '房费 ¥' + q.fee + '，' + when(q.until) + ' 退房。期间可外出再回。')
    return q
  }
  function lodging(s: State, z = s.loc) {
    const q = quote(s, 'hotel', 0, z)
    return { ...q, price: q.rate }
  }
  const available = (s: State, z = s.loc) => quote(s, 'berth', 0, z).open
  function status(s: State, z = s.loc) {
    const site = point(z)
    const stage = phase(s)
    const reserved = anchored(s, z)
    const dorm = quote(s, 'berth', 0, z)
    const open = dorm.open
    const hotel = lodging(s, z)
    const fee = open ? dorm.fee : hotel.fee
    const old = transfer(s)
    const ready = s.t + (old ? intake * 60 : lead * D)
    const reason = !deps.Benefits.eligible(s)
      ? deps.Benefits.denied
      : !site
        ? '这里没有集中登记点。'
        : s.berth
          ? '名下已经留了一处。'
          : s.loaded
            ? '先送完这批货。'
            : old
              ? ''
              : !deps.Dispatch.hasAddress(s)
                ? '宿舍要寄回执，先办代收信箱。'
                : overnight(s) + lead > expires(s)
                  ? '本期停办。'
                  : minute(s) < 360 || minute(s) >= 18 * 60
                    ? '登记时间 06:00 — 18:00。'
                    : ''
    return {
      alert: bulletin(s),
      indoors: room(s, z),
      stage,
      reserved,
      open,
      room: !!site,
      fee,
      reason,
      ready,
      transfer: old,
      price: old && site ? transferPrice : site?.[1] || 0,
      night: dorm.rate,
      name: site?.[0] || '',
    }
  }
  const isDorm = (s: State, kind: string) => ['berth', 'quilt'].includes(kind) && !!dorms[s.loc]
  const publicRisk = (s: State) => deps.W.instrument(s, 'info') >= 2
  function emergency(s: State) {
    const booking = held(s)
    const zone = booking?.kind === 'refuge' ? booking.zone : station(s, overnight(s))
    const q = quote(s, 'refuge', 0, zone)
    return { ...q, price: q.rate }
  }
  function act(s: State, k: string, api: Actions, kind?: string) {
    if (k === 'rent') {
      assert(kind !== 'hotel', '先到旅店前台挑房间。')
      assert(kind === 'berth', '这里不能办理入住。')
      assert(!held(s), '已有住处，退房前不重复收费。')
      checkin(s, kind, 0, api)
      return
    }
    const q = status(s)
    if (k === 'register') {
      assert(!q.reason, q.reason)
      api.counter(s, (q.transfer ? '旧册补登 · ' : '冬季登记 · ') + q.name, q.price)
      s.berth = { zone: s.loc, ready: q.ready, paid: q.price, at: s.t }
      if (q.transfer) {
        s.berth.transfer = true
        s.berth.notified = true
      }
      delete s.oldRegister
      s.warming = true
      api.advance(s, intake)
      delete s.warming
      api.note(
        s,
        q.name,
        q.transfer
          ? '值班员从旧名册上划掉我的名字，递来一张回执。今日每 24 小时 ¥' + q.night + '。'
          : '回执上有一道蓝色折痕。' + when(q.ready) + ' 起可用。今日每 24 小时 ¥' + q.night + '。'
      )
      return
    }
    if (k === 'release') {
      assert(s.berth && !s.loaded, '没有回执。')
      assert(current(s, s.berth.zone)?.kind !== 'berth', '先等这次入住结束。')
      delete s.berth
      api.note(s, '注销冬季回执', '登记费不退。空位留给下一位排队的人。')
      return
    }
    assert(false)
  }
  function age(s: State, api: Note) {
    const d = dayOf(s)
    const { first, last, peak } = windows(s)
    if (s.berth && !s.berth.notified && s.t >= s.berth.ready) {
      s.berth.notified = true
      api.note(s, title(s.berth.zone), '回执生效，带着它就能办入住。')
    }
    if (minute(s) !== 360) return
    if (d === 28) api.note(s, '集体宿舍公告', '冬季床位开始收件，回执寄到留的地址。审核八天，留宿另付。')
    if (s.t === filing(s).issued) {
      const q = advisory(s)
      if (!q) return
      api.note(s, '市气象台 · ' + deps.W.zones[q.zone][0], q.forecast + q.registration)
      api.note(s, '随身记事', (q.delivery ? '驻车电池 · ' + q.delivery : '') + '专项扣除 · ' + q.bill)
    }
    const shutdown = deps.HousePower.rotation(s, d + 1)
    if (shutdown && (shutdown.zone === s.loc || s.retrofit?.installed.cell))
      api.note(s, '驻车桩 · 明日轮停', deps.HousePower.rotationText(shutdown))
    if (d === first - 5)
      api.note(
        s,
        '食堂贴告示',
        '九天里只开一轮火，早上看开灶时间。摊饭和汤面每天在一个街区只能领一次，带些存粮。'
      )
    if (d >= first && d <= last && kitchen(s).locked)
      api.note(s, '燃气表结冰', deps.W.zones[s.loc][0] + ' 今天不开火。隔壁街区可能还有热饭。')
    if (d === last + 4 && s.berth) api.note(s, title(s.berth.zone), '供热期结束了，最后一盏灯也熄了。')
    if (d === first - 2)
      api.note(s, '旅店联合通告', stamp(first) + ' 凌晨起调度供暖。各处按低温调价，急转床每人限用两次。')
    if (d === peak - 3)
      api.note(
        s,
        '市气象台 · 寒潮',
        '松岭果园未来几夜气温可能降至 ' + deps.Climate.warning(21, true).range + '。'
      )
    if (d === last + 1) api.note(s, '换班的人', '招待所的房价降了一截。街角的水管还在渗水。')
  }
  function restore(s: State) {
    const b = s?.berth
    if (s && s.pressureTable === undefined && WorldSeed.valid(s.seed) && Number.isSafeInteger(s.t)) {
      s.pressureTable = []
      if (
        !b &&
        s.mode === 'city' &&
        transferWindow(s, s.t) &&
        Array.isArray(s.l?.entries) &&
        !s.l.entries.some((r) => /^旧册补登 · |^冬季登记 · /.test(r?.label))
      )
        s.oldRegister = s.t
    }
    if (!b || point(b.zone) || !('lot' in b && Number.isSafeInteger(b.lot)) || !Array.isArray(s.l?.entries))
      return s
    const paid = s.l.entries.find(
      (r) => r.at === b.at && r.label?.startsWith('冬季登记 · ') && r.amount === -b.paid * 100
    )
    if (paid)
      deps.Ledger.post(s.l, 'refund' + ++s.seq, '停办退费', -paid.amount, s.t, -(paid.notes || 0), paid.channel)
    delete s.berth
    s.history.push({
      at: s.t,
      title: '旧凭证注销',
      text: paid ? '原登记费已退。集体宿舍在前台单独收件。' : '旧回执已作废。集体宿舍在前台单独收件。',
    })
    return s
  }
  function paidStays(s: State) {
    if ('stay' in s && s.stay !== undefined) return false
    let previous
    for (const r of s.l.entries) {
      if (r.innOut) previous = undefined
      const record = r.stay
      if (record === undefined) continue
      if (!record || Object.keys(record).length !== 3) return false
      const { kind, zone, start } = record
      if (
        !['hotel', 'berth', 'refuge'].includes(kind) ||
        !Number.isInteger(zone) ||
        !deps.W.zones[zone] ||
        !Number.isSafeInteger(start) ||
        start < r.at ||
        start >= r.at + D ||
        r.at > s.t ||
        r.kind !== 'cash' ||
        r.amount >= 0 ||
        r.amount % 100
      )
        return false
      if (previous && r.at < previous.start + D) {
        if (kind !== previous.kind || zone !== previous.zone || start !== previous.start + D) return false
      } else if (start !== r.at) return false
      const expected =
        kind === 'hotel'
          ? Shangnanze.rooms[zone] && Shangnanze.lodging(zone)
          : kind === 'berth'
            ? title(zone)
            : '急转床'
      if (!expected || r.label !== expected) return false
      if (kind === 'hotel' && r.inn) {
        const bill = { ...s, t: start, loc: zone }
        const q = tariff(bill, 'hotel', zone)
        if (r.amount !== -100 * q.rate || saleIssue(bill, 'hotel', zone, q)) return false
      }
      if (kind === 'refuge') {
        const day = overnight({ t: start })
        if (!s.refuges?.includes(day) || zone !== station(s, day) || phase(s, day) !== 'lock') return false
      }
      previous = record
    }
    const active = held(s)
    if (!active) return true
    const bill = { ...s, t: active.start, loc: active.zone }
    const q = tariff(bill, active.kind, active.zone)
    if (active.paid !== q.rate && active.paid !== q.listed) return false
    if (active.kind === 'hotel') return !saleIssue(bill, 'hotel', active.zone, q)
    return active.kind !== 'berth' || admitted(bill, active.zone)
  }
  function valid(s: State) {
    if (!paidStays(s)) return false
    if (
      s.soupStubs &&
      Object.entries(s.soupStubs).some(
        ([z, d]) =>
          !deps.W.zones[Number(z)] || String(Number(z)) !== z || !Number.isInteger(d) || d < 1 || d > dayOf(s)
      )
    )
      return false
    const r = s.refuges
    if (
      r &&
      (!Array.isArray(r) ||
        r.length > 2 ||
        new Set(r).size !== r.length ||
        r.some((v) => !Number.isInteger(v) || v < 1 || v > 101))
    )
      return false
    const b = s.berth
    const old = Array.isArray(s.pressureTable) && !s.pressureTable.length
    if (
      s.oldRegister !== undefined &&
      (!old ||
        b ||
        !Number.isSafeInteger(s.oldRegister) ||
        s.oldRegister > s.t ||
        !transferWindow(s, s.oldRegister) ||
        s.l.entries.some((r) => /^旧册补登 · |^冬季登记 · /.test(r.label)))
    )
      return false
    if (b?.transfer !== undefined)
      return (
        old &&
        b.transfer === true &&
        Number.isInteger(b.zone) &&
        !!point(b.zone) &&
        Number.isSafeInteger(b.at) &&
        b.at <= s.t &&
        transferWindow(s, b.at) &&
        b.ready === b.at + intake * 60 &&
        b.paid === transferPrice &&
        s.l.entries.some(
          (r) => r.at === b.at && r.label === '旧册补登 · ' + title(b.zone) && r.amount === -transferPrice * 100
        )
      )
    return (
      !b ||
      (Number.isInteger(b.zone) &&
        !!point(b.zone) &&
        Number.isSafeInteger(b.at) &&
        b.at >= 0 &&
        b.at <= s.t &&
        b.ready === b.at + lead * D &&
        b.paid === point(b.zone)[1])
    )
  }
  const stayed = (s: State) => s.berth && title(s.berth.zone)
  function link(s: State, ui: Ui) {
    const q = status(s)
    const timing = filing(s)
    const expired = overnight(s) > expires(s)
    const pending = !s.berth && timing.posted && s.t < timing.deadline
    const detail = !deps.Benefits.eligible(s)
      ? '专项扣除未结 · 服务暂停' + (pending ? ' · 限价收件至 ' + when(timing.deadline) : '')
      : expired
        ? '本期供热已结束'
        : s.berth
          ? stayed(s) + ' · ' + (s.t >= s.berth.ready ? '已到启用日' : when(s.berth.ready) + ' 启用')
          : q.transfer
            ? '旧册补登 · ¥' + transferPrice
            : pending
              ? '限价登记 · ' + when(timing.deadline) + ' 前'
              : q.name || '需提前 ' + lead + ' 天登记'
    return ui.row('nav:winter', '避寒站 · 集体宿舍', detail, '进站', 'snow')
  }
  function board(s: State, ui: Ui) {
    const q = advisory(s)
    if (!q) return ''
    const { label, row, note } = ui
    return (
      '<section class="kb-block">' +
      label('市气象台 · ' + deps.W.zones[q.zone][0]) +
      note(q.forecast) +
      note(q.registration) +
      (q.delivery ? row('nav:retrofit', '驻车电池', q.delivery, '', 'tool') : '') +
      deps.HousePower.posted(s)
        .map((entry) => note(deps.HousePower.rotationText(entry)))
        .join('') +
      (q.bill ? row('nav:benefits', '专项扣除', q.bill, '', 'list') : '') +
      '</section>'
    )
  }
  function view(s: State, ui: Ui) {
    const { label, row, line, note } = ui
    const q = status(s),
      f = emergency(s),
      b = s.berth
    const allowed = deps.Benefits.eligible(s)
    const local = point(s.loc)
    const expired = overnight(s) > expires(s)
    const warning = notice(s)
    const outlook = board(s, ui)
    const site = (z: number) => {
      const road = deps.W.road(s, s.loc, z)
      const registration = q.transfer ? transferPrice : point(z)[1]
      const rate = tariff(s, 'berth', z).rate
      const description = [deps.W.zones[z][0], road.min + ' 分钟', b ? '已登记' : '登记 ¥' + registration].join(
        ' · '
      )
      return row('nav:area:' + z, title(z), description, '¥' + rate + ' / 24 小时', '', b ? 'kb-stayed' : '')
    }
    const options = Object.keys(dorms)
      .map(Number)
      .filter((z) => z !== s.loc && z !== b?.zone)
      .sort((a, c) => deps.W.road(s, s.loc, a).min - deps.W.road(s, s.loc, c).min)
    const statusText = expired ? '已到期' : !allowed ? '暂停' : b && b.ready <= s.t ? '已启用' : '审核中'
    const paper = b
      ? '<div class="room-pass kb-pass"><small>上南泽　/　冬季住宿回执</small><h2>' +
        stayed(s) +
        '</h2><b>' +
        deps.W.zones[b.zone][0] +
        '</b><em>' +
        statusText +
        '</em>' +
        line('启用', when(b.ready)) +
        line('最后开房', stamp(expires(s)) + ' 06:00 前') +
        line('已交登记费', '¥' + b.paid) +
        line('现价 · 24 小时', '¥' + tariff(s, 'berth', b.zone).rate) +
        '</div>'
      : ''
    const reg =
      !local || b
        ? ''
        : '<section class="kb-block kb-reception">' +
          label(q.name) +
          note('六人间上铺，含泊车。' + (q.transfer ? '' : '需留收信地址。') + '房费另算，低温时涨价。') +
          line('登记费 · 不退', '¥' + q.price) +
          line('现价 · 24 小时', '¥' + q.night) +
          (q.reason
            ? note(q.reason)
            : row(
                'winter:register',
                q.transfer ? '旧册补登' : '签字留位',
                intake + ' 分钟 · ' + when(q.ready) + ' 启用',
                '¥' + q.price
              )) +
          '</section>'
    const ledger =
      q.transfer && allowed
        ? note('旧名册补登一次，¥' + transferPrice + '。当面核对 ' + intake + ' 分钟，免寄信。房费另算。')
        : ''
    const booking = held(s)
    const leased = booking?.kind === 'berth'
    const stay = leased
      ? row(
          booking.zone === s.loc ? 'nav:rest' : 'nav:area:' + booking.zone,
          title(booking.zone),
          '已付至 ' + when(booking.until),
          '可往返'
        )
      : q.open
        ? row('winter:rent:berth', '宿舍入住', when(s.t + D) + ' 退房 · 含停车', '¥' + q.night)
        : ''
    const sleepRow = (kind: string) => {
      const plan = deps.W.sleepPlan(s, kind)
      const name = kind === 'quilt' ? '宿舍 · 先暖一暖' : '宿舍 · 自然醒'
      const issue = plan.issue || (!plan.stay?.open && plan.stay?.reason)
      if (issue) return note(name + ' · ' + issue)
      const detail = [plan.feel, deps.Repose.here(s, kind), plan.notice].filter(Boolean).join(' · ')
      return row('sleep:' + kind, name, detail, plan.stay?.covered ? '已付' : '¥' + plan.fee)
    }
    const sleep = q.open
      ? sleepRow('berth') +
        (q.indoors.supplement && s.heat ? sleepRow('quilt') : '') +
        row('nav:rest', '定时睡觉', '选时长，比较休息地点')
      : ''
    const emergencyDesk = f.open
      ? row(
          f.zone === s.loc ? 'nav:rest' : 'nav:area:' + f.zone,
          '急转床',
          deps.W.zones[f.zone][0] +
            ' · ' +
            (f.covered ? '已付至 ' + when(f.until) : '本季剩 ' + (2 - (s.refuges?.length || 0)) + ' 次'),
          f.covered ? '可往返' : '¥' + f.price + ' / 24 小时',
          'snow'
        )
      : ''
    const guide = expired
      ? '本期停止新入住。'
      : !allowed
        ? '专项扣除未结，暂停新办宿舍与急转床。'
        : q.transfer
          ? '凭旧名册现场补登'
          : b
            ? b.ready <= s.t
              ? '凭回执入场，24 小时起租。'
              : '回执审核中 · 生效后凭条入场'
            : '现场登记 · 审核八天 · 24 小时起租'
    const stations = b
      ? ''
      : '<section class="kb-block kb-offices">' +
        label('登记点 · 按路程排列') +
        options.map(site).join('') +
        '</section>'
    return (
      '<div class="kb-bureau">' +
      guide +
      '</div>' +
      (allowed || outlook ? '' : deps.Benefits.link(s, ui)) +
      paper +
      (b && !q.reserved && !expired ? site(b.zone) : '') +
      stay +
      sleep +
      emergencyDesk +
      (warning ? note(warning) : '') +
      (outlook || (q.alert ? note(q.alert) : '')) +
      ledger +
      reg +
      stations +
      row('nav:dispatch', '回执投递', '代收地址与换洗衣物') +
      (b && !leased ? row('winter:release', '注销回执', '登记费不退') : '')
    )
  }
  return Object.freeze({
    districts: Object.freeze(Object.keys(dorms).map(Number)),
    title,
    restore,
    advisory,
    publicSpell,
    utility,
    held,
    current,
    quote,
    checkin,
    room,
    kitchen,
    serve,
    notice,
    expires,
    age,
    windows,
    phase,
    status,
    act,
    available,
    overnight,
    emergency,
    isDorm,
    publicRisk,
    lodging,
    valid,
    link,
    view,
  })
}
export type WinterApi = ReturnType<typeof createWinter>

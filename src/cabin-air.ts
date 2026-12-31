import { isolationLimit, wallEffect } from './bedding.ts'
import { D, H, end, when } from './calendar.ts'
import { assertRule } from './rejection.ts'
import {
  defaults,
  depots,
  isCabinAir,
  wattSecondsPerUnit as unit,
  type Cabin,
  type CabinAir as Air,
  type CabinActions,
  type CabinClock,
  type CabinState as State,
} from './cabin-air-state.ts'
import { connections, heating, useBox } from './fit-energy.ts'
import { handedOver, powerStatus, shops, vehicleLot, workshopOpen } from './vehicle-power.ts'
import { heaterModes } from './retrofit.ts'
import {
  conditions,
  exchangeAir,
  initial,
  humidity,
  inVan,
  openBed,
  penalty,
  type Conditions,
} from './moisture-model.ts'
import {
  alarm,
  allocation,
  available,
  blocked,
  bound,
  change,
  consume,
  fanIssue,
  fanPower,
  fitness,
  grilleIce,
  mix,
  noCar,
  occupied,
  powerAt,
  probeIssue,
  read,
  reserve,
  supply,
} from './cabin-air-model.ts'
import type { MoistureApi } from './moisture'

type Trip = ReturnType<import('./energy').EnergyApi['relocation']>
type Dependencies = {
  world: CabinClock
  moisture: Pick<MoistureApi, 'tick' | 'summary' | 'use'>
  loading(s: State, zone: number, at: number): { active: boolean; start: number; end: number; day?: number }
  grid(s: State, zone: number, day: number): { power: number }
  notes(s: State): number
  chargeable(s: State): boolean
  retrofitTick(s: State): void
  relocate(s: State): Trip
  reposition(s: State, trip: Trip): void
  start(s: State): void
}

const outside = { active: false, high: false, start: 0, end: 0, source: 0 }
type Site = typeof outside
const depot = (zone: number): zone is (typeof depots)[number] => depots.some((z) => z === zone)
const rig = { name: '排风与双探头', fee: 158, min: 45 }
const kitDetail = '车用风扇和 CO、CO₂ 探头。需驻车电，过冷或凝露时读数失效。施工 ' + rig.min + ' 分钟。'
const workIssue = (s: State) =>
  s.loaded || s.job || s.bench || s.shift || s.journey || s.cooking || s.vendor?.shift ? '先交完手上的工作。' : ''
const vehicleZone = (s: State) => (s.parking?.hold ? s.parking.zone : s.loc)
const stepEnd = (t: number) => (Math.floor(t / 900) + 1) * 900
const future = (until: number | undefined, t: number) => (until && until > t ? until : Infinity)
const residual = (a: Air) => a.co > 8.01
const ended = (s: State) => s.mode === 'end'
const driveIssue = (s: State) => (!noCar(s) && read(s).load >= 135 ? '头痛乏力，停止驾驶，请值守员帮忙。' : '')

function copy(s: State) {
  const v = { ...s }
  if (s.linen) v.linen = { ...s.linen }
  if (s.wallPad) v.wallPad = { ...s.wallPad }
  if (s.cabin) v.cabin = { ...s.cabin }
  if (s.cabinAir) v.cabinAir = { ...s.cabinAir }
  if (s.retrofit) v.retrofit = { ...s.retrofit }
  if (s.heaterRun) v.heaterRun = { ...s.heaterRun }
  if (s.provisions) v.provisions = { ...s.provisions }
  return v
}
function swap(s: State) {
  const load = s.cabinAir?.load
  delete s.cabinAir
  if (load) s.cabinAir = { ...defaults(s.t), load }
}
function reset(s: State) {
  const a = (s.cabinAir ??= defaults(s.t))
  a.cell = 20
  a.credit = 0
}
function wake(s: State, api: CabinClock, message: string, title: string) {
  if (!(s.recline || s.parked) || !inVan(s) || s.airWake) return
  s.airWake = message
  api.note?.(s, title, message)
}
function gas(s: State, a: Air, c: Cabin, p: Conditions, dt: number, q: Site, api: CabinClock, hasPower: boolean) {
  mix(a, p, q.source, dt)
  if (!p.occupied) return
  const sounding = alarm(a, c, hasPower)
  if ((q.source > 20 || sounding || residual(a)) && a.warning <= s.t) {
    a.warning = q.end || s.t + 2 * H
    const message = sounding
      ? '一氧化碳报警。立刻离车求助，排风不能保证安全。'
      : q.source > 20
        ? '值守员敲窗。棚内燃气叉车排烟，马上离场求助。'
        : '刚停过排烟异常的货棚，值守员提醒你先离车求助。'
    wake(s, api, message, sounding ? '车内警报' : '货棚警报')
  }
  if (a.load >= 380 && !s.failure) {
    s.failure = '货棚里燃气叉车排烟，车内积存了一氧化碳。长时间暴露后你失去意识，被急送医院，这一季结束了。'
    s.ending = 'air'
    s.mode = 'end'
    api.note?.(s, '一氧化碳中毒', s.failure)
  }
}
function installed(s: State) {
  let found = false
  for (let j = (s.l?.entries?.length || 0) - 1; j >= 0; j--) {
    const r = s.l.entries[j]
    if (handedOver(r)) break
    if (r.airKit === undefined) continue
    const k = r.airKit
    if (
      !k ||
      found ||
      k.lot !== vehicleLot(s) ||
      !shops.includes(k.zone) ||
      r.amount !== -rig.fee * 100 ||
      r.kind !== 'cash' ||
      r.at + rig.min * 60 > s.t ||
      !workshopOpen({ t: r.at })
    )
      return null
    found = true
  }
  return found
}
function valid(s: State) {
  if (
    s.airWake !== undefined ||
    s.airTow !== undefined ||
    s.airCharging !== undefined ||
    s.tailgateOpen !== undefined
  )
    return false
  const a = s.cabinAir
  if (a === undefined) return installed(s) === false
  if (!isCabinAir(a) || a.at > s.t || a.warning > s.t + D || a.away > s.t + D) return false
  if ((a.zone === -1) !== (a.away === 0)) return false
  const fitted = a.fan !== 'none'
  if (installed(s) !== fitted || (fitted && !s.retrofit?.installed?.cell)) return false
  if (!fitted && a.ice) return false
  if (noCar(s) && (a.co || a.away || fitted)) return false
  if ((a.credit && !powerStatus(s).pack) || (a.filter && !s.retrofit?.installed?.unit)) return false
  return true
}

function fit(s: State, id: string) {
  const index = s.l.entries.findIndex((r) => r.id === id)
  if (index < 0) throw new Error('缺少排风设备的付款凭据。')
  s.l.entries[index] = { ...s.l.entries[index], airKit: { lot: vehicleLot(s), zone: s.loc } }
  const a = (s.cabinAir ??= defaults(s.t))
  a.fan = 'auto'
}

export function createCabinAir(deps: Dependencies) {
  const observe = (s: State) => s.cabin || initial(deps.world.weather(s))
  function fitIssue(s: State, block: string) {
    if (block) return block
    if (!s.retrofit?.installed.cell) return '先装驻车电源座。'
    if (!shops.includes(s.loc)) return '去北岸、东站、造船港或修造厂工坊。'
    if (!workshopOpen(s)) return '车间八点开门，十八点收工。'
    if (s.t + rig.min * 60 >= end) return '入春前装不完了。'
    if (s.l.cash < rig.fee * 100) return '余额不足，还差 ¥' + Math.ceil((rig.fee * 100 - s.l.cash) / 100) + '。'
    if (deps.notes(s) < rig.fee * 100 && !deps.chargeable(s)) return '手机无法付款，现钞不够。'
    return ''
  }
  function motor(s: State, wired = connections(s)) {
    const a = s.cabinAir
    if (!a || a.fan === 'none') return 0
    const live = !fanIssue(s, wired, wired.independent ? 0 : reserve(s, a))
    return fanPower(a, observe(s), live, occupied(s))
  }
  function fan(s: State) {
    const wired = connections(s)
    return wired.independent && !wired.free ? 0 : motor(s, wired)
  }
  function site(s: State, t = s.t): Site {
    const zone = vehicleZone(s)
    if (noCar(s) || s.transit || s.journey || s.airTow || !depot(zone)) return outside
    const a = s.cabinAir
    if (a?.zone === zone && a.away > t) return outside
    const slot = deps.loading(s, zone, t)
    if (!slot.day || !slot.start || slot.end <= t) return outside
    const high = slot.end - slot.start > 8 * H && deps.grid(s, zone, slot.day).power < 0.75
    return {
      start: slot.start,
      end: slot.end,
      active: slot.active,
      high,
      source: slot.active ? (high ? 170 : 8) : 0,
    }
  }
  function warning(s: State, minutes = 0, q = site(s)) {
    if (noCar(s)) return ''
    const a = read(s)
    const sounding = residual(a) && alarm(a, observe(s), !fanIssue(s, connections(s), reserve(s, a)))
    return gasNotice(s, minutes, a, q, sounding)
  }
  function gasNotice(s: State, minutes: number, a: Air, q: Site, sounding: boolean) {
    if (a.load >= 135) return '头痛乏力，脚下有些发飘。立即离车求助，不要自行驾驶。'
    if (q.high && q.active) return '货棚排风故障，燃气叉车仍在作业。值守员催离，立即离场求助。'
    if (sounding) return '一氧化碳报警。立即离车求助，开风口不能保证安全。'
    if (residual(a)) return '值守员提醒，车里可能还有残留废气，立即离车求助。'
    if (q.high && q.start <= s.t + minutes * 60)
      return '货棚告示 · ' + when(q.start) + ' 加开燃气叉车班，棚顶排风停用。值守员要求移车。'
    if (q.start && q.start <= s.t + minutes * 60)
      return q.active
        ? '装卸口排着一队柴油车，发动机还在响。'
        : '装卸排班牌 · ' + when(q.start) + ' 柴油货车进场候车。'
    return ''
  }
  function cookIssue(s: State) {
    if (noCar(s)) return ''
    const q = site(s)
    const a = read(s)
    return a.load >= 135 || (q.high && q.active) || residual(a) ? warning(s, 0, q) : ''
  }
  function heat(s: State, at: number, api = deps.world) {
    const start = Math.floor(at / 900) * 900
    return powerAt(api.weather(s, start + 450, s.loc).temp)
  }
  function advance(s: State, seconds: number, api = deps.world, aboard = false) {
    if (!(seconds > 0) || s.failure || s.cabinAir?.at === s.t) return
    const from = Math.max(0, s.t - seconds)
    if (noCar(s)) {
      if (s.cabinAir) {
        const a = s.cabinAir
        a.load *= Math.exp(-Math.max(0, s.t - Math.max(from, a.at)) / (6 * H))
        a.at = s.t
        if (a.load < 0.001) delete s.cabinAir
      }
      return
    }
    const a = (s.cabinAir ??= defaults(from))
    let t = Math.max(from, a.at)
    if (t >= s.t) return
    const zone = vehicleZone(s)
    const c = (s.cabin ??= initial(api.weather(s, t, zone)))
    if (t - a.at > 6 * H) {
      const { temp, glass, vapor, wind } = initial(api.weather(s, t, zone))
      Object.assign(c, { temp, glass, vapor, wind })
    }
    if (a.zone !== zone || s.transit || a.away <= from) {
      a.away = 0
      a.zone = -1
    }
    const r = s.retrofit
    const { pack, capacity: cap } = r?.installed?.cell ? powerStatus(s) : { pack: null, capacity: 0 }
    while (t < s.t && !s.failure) {
      const next = Math.min(s.t, stepEnd(t), future(pack?.until, t), future(r?.preheatUntil, t))
      const elapsed = next - t,
        dt = elapsed / H,
        mid = Math.floor((t + next) / 2)
      const live = !!pack && t >= pack.at && (!pack.until || t < pack.until) && !s.airCharging
      const usable = live && r ? available(a, r.power, cap) : 0
      const active = heating(s, t)
      const wanted = active && !blocked(s) ? heat(s, t, api) : 0
      const wiring = connections(s)
      const powered = !fanIssue(s, wiring, usable)
      const blower = fanPower(a, c, powered, occupied(s))
      const portable = useBox(s, elapsed, blower, true)
      const draw = allocation(r, a, wanted, elapsed, usable, wiring.independent ? 0 : blower)
      consume(r, a, draw)
      const { watts, fanPower: house } = draw
      const flow = house + portable
      const w = api.weather(s, mid, zone)
      const p = conditions(s, c, w, watts, flow, blower)
      if (s.wallPad?.sound && (p.occupied || aboard)) {
        const load = (s.wallPad.isolation ?? 0) + elapsed * Math.round(1000 * wallEffect(s.wallPad, 'sound'))
        s.wallPad.isolation = load % isolationLimit
        if (load >= isolationLimit && s.blue < 8) {
          s.blue = Math.min(8, s.blue + Math.floor(load / isolationLimit))
          api.note?.(s, '车里太静了', '只剩自己呼吸的声音。胸口发闷，想出去走一会儿。')
        }
      }
      exchangeAir(s, c, w, p, elapsed)
      if (pack && t >= pack.at) a.cell = change(a.cell, c.temp + watts * 0.03, 1 / 24, dt)
      if (a.fan !== 'none') {
        const old = a.ice
        a.ice = grilleIce(a, c, flow, dt)
        if (old < 80 && a.ice >= 80) api.note?.(s, '排风格栅积霜', '风罩边缘挂满了一圈冰。')
        if (old < 100 && a.ice >= 100) wake(s, api, '风机冻堵停转，清理风罩后才能再开。', '风机故障')
      }
      const q = site(s, mid)
      gas(s, a, c, p, dt, q, api, powered)
      a.at = next
      const exhausted = !live || !r || available(a, r.power, cap) <= 0
      if (r?.preheatUntil && (next >= r.preheatUntil || !wanted || watts < wanted || exhausted))
        delete r.preheatUntil
      if (s.heaterRun) {
        s.heaterRun.at = next
        const stop = active && blocked(s)
        if (active && (watts < wanted || stop || !wanted || exhausted)) {
          const issue = stop || (!live ? '租期已到，驻车供暖停用。' : '余电不足，驻车供暖停机。')
          s.heaterRun.stop = issue
          if (next < s.heaterRun.until) wake(s, api, issue, '暖器停机')
        }
      }
      t = next
    }
    if (a.away <= s.t) {
      a.zone = -1
      a.away = 0
    }
  }
  function comfort(s: State, at = s.t) {
    const w = deps.world.weather(s, at, s.loc)
    if (noCar(s)) return w.temp
    const c = s.cabin && s.t - read(s).at < 6 * H ? s.cabin : { ...initial(w), vent: !!s.cabin?.vent }
    const i = s.retrofit?.installed || {}
    const spread = openBed(s)
    const loose = s.door >= 3
    const insulate =
      (i.floor ? (spread ? 4 : 1) : 0) + (i.pane ? 3 : 0) + (i.liner ? 2 : 0) + (i.seal && !loose ? 3 : 0)
    const availableNow = reserve(s)
    const wiring = connections(s)
    const blower = fanPower(read(s), c, !fanIssue(s, wiring, availableNow), true)
    const wanted = heating(s, at) && !blocked(s) && availableNow > 0 ? heat(s, at) : 0
    const elapsed = bound((at - s.t) * 2, 1, 900)
    const { watts, fanPower: house } = allocation(
      s.retrofit,
      read(s),
      wanted,
      elapsed,
      availableNow,
      wiring.independent ? 0 : blower
    )
    const flow = house + useBox(s, elapsed, blower, false)
    const p = conditions(s, c, w, watts, flow, blower)
    const air = change(c.temp, p.target, p.relax, bound((at - s.t) / H, 0, 0.25))
    const direct = (watts * 0.54) / (spread ? 10 : 16)
    const draft = penalty(s) + (loose ? (s.door >= 4 ? 4 : 2) : 0) + (blower >= 10 ? flow / blower : 0)
    const damp =
      bound(((s.cabin?.trim || 0) - 25) / 45, 0, 1) * 2 + bound(((s.physio?.wet || 0) - 30) / 55, 0, 1) * 2
    const ice = Math.min(3, s.retrofit?.ice || 0) * 0.55
    return air + insulate + direct - draft - damp - ice
  }
  function estimate(
    s: State,
    kind: string,
    minutes: number,
    run: boolean,
    timing?: { late?: number; heat?: boolean }
  ) {
    const v = copy(s)
    const day = kind === 'day'
    const until = v.t + minutes * 60
    v.lodging = kind
    const asleepAt = day ? Infinity : v.t + (timing?.late || 0) * 60
    const preheat = timing?.heat ? asleepAt - 900 : Infinity
    v.parked = day
    v.recline = !day
    if (run) v.heaterRun = { at: v.t, until }
    let shortfall = ''
    const start = v.retrofit?.power ?? 0
    const api = { weather: deps.world.weather }
    while (v.t < until && !v.failure && !v.airWake) {
      v.asleep = v.t >= asleepAt
      const edge = Math.min(
        until,
        stepEnd(v.t),
        v.t < asleepAt ? asleepAt : Infinity,
        v.t < preheat ? preheat : Infinity
      )
      const seconds = edge - v.t
      v.t = edge
      advance(v, seconds, api)
      if (!(edge % H)) {
        deps.moisture.tick(v, api)
        deps.retrofitTick(v)
      }
      if (!shortfall && v.heaterRun?.stop && v.t < until)
        shortfall = '预计 ' + when(v.t) + ' 停热，' + v.heaterRun.stop
    }
    if (!shortfall && v.airWake && v.t < until) shortfall = '预计 ' + when(v.t) + ' 中断。' + v.airWake
    return { draw: start - (v.retrofit?.power ?? 0), shortfall }
  }
  function coldTransfer(s: State, minutes: number) {
    const v = copy(s)
    const until = s.t + minutes * 60
    if (read(v).cell >= 5 + 75 * Math.expm1(minutes / 1440)) return false
    v.airCharging = true
    while (v.t < until) {
      const from = v.t
      v.t = Math.min(until, stepEnd(from))
      advance(v, v.t - from, { weather: deps.world.weather })
      if (read(v).cell < 5) return true
    }
    return false
  }
  type Control = Exclude<Air['fan'], 'none'> | 'vent' | 'fit' | 'clear' | 'away'
  type Action = { id: Control; title: string; detail: string; value: string; reason: string }

  function move(s: State, q: Site) {
    const a = read(s)
    const emergency = (q.high && q.active) || (!a.away && residual(a))
    if (!q.start && !emergency) return null
    const trip = emergency ? null : deps.relocate(s)
    const help = !trip || trip.blocked
    return { q, trip, help, min: help ? 45 : 15 }
  }
  function powerIssue(state: ReturnType<typeof powerStatus>, usable: number, a: Air) {
    if (!state.live) return state.pack ? '租期已过' : '未装电池'
    if (usable) return ''
    return a.cell < -20 ? '电芯过冷' : '可用电耗尽'
  }
  function power(s: State, a: Air) {
    const state = powerStatus(s)
    const usable = reserve(s, a, state)
    const houseIssue = powerIssue(state, usable, a)
    const wiring = connections(s)
    const issue = wiring.independent ? fanIssue(s, wiring, usable) : houseIssue
    return { state, usable, houseIssue, wiring, issue }
  }
  function controls(s: State, a: Air, c: Cabin, issue: string, siteNow: Site) {
    const actions: Action[] = []
    const add = (id: Control, title: string, detail: string, value: string, reason = '') =>
      actions.push({ id, title, detail, value, reason })
    const block = workIssue(s)
    const relocation = move(s, siteNow)
    if (relocation) {
      const { help, trip, min } = relocation
      add(
        'away',
        !trip ? '离场并求助' : help ? '请移车板协助' : '挪至远场',
        !trip ? '到值守处求助，工作人员把车移到开阔处。车里可能仍有残留废气。' : trip.text + '车位费另计。',
        min + ' 分'
      )
    }
    add(
      'vent',
      c.vent ? '关回通风口' : '打开通风口',
      '手动拨片，不耗电。开风口不能防止一氧化碳中毒。',
      '5 分',
      s.loaded ? '先卸下车里的货。' : ''
    )
    if (a.fan === 'none') {
      add('fit', '安装' + rig.name, kitDetail, '¥' + rig.fee, fitIssue(s, block))
    } else {
      if (a.ice > 0) add('clear', '清理风机结霜', '取下风罩，清掉格栅和叶片上的霜。', '15 分', block)
      for (const [id, label, detail, value] of [
        ['auto', '自动换气', '按湿度和 CO₂ 调档，探头失效时有人低排、无人待机。', '1–12 W'],
        ['low', '调至低排', '持续低排。离车后仍耗电。', '4 W'],
        ['high', '调至强排', '持续强排。离车后仍耗电。', '12 W'],
        ['off', '关闭排风', issue ? '拨到关闭档，通电后双探头待机。' : '风机停转，双探头继续待机。', '1 W'],
      ] as const) {
        if (a.fan !== id)
          add(id, label, detail, value, id === 'off' ? '' : issue || (a.ice >= 100 ? '先清理风罩。' : ''))
      }
    }

    return { actions, relocation }
  }

  function panel(s: State) {
    if (noCar(s)) return null
    const a = read(s)
    const c = observe(s)
    const r = s.retrofit
    const siteNow = site(s)
    const humid = humidity(c)
    const seen = a.fan !== 'none'
    const { state, usable, houseIssue, wiring, issue } = power(s, a)
    const motor = fanPower(a, c, !issue, occupied(s))
    const noFlow = motor >= 4 && wiring.independent && !wiring.free
    const heatIssue = r?.installed.unit && r.mode !== 'off' ? houseIssue || blocked(s) : ''
    const heater = r?.installed.unit ? (heatIssue ? '停机' : heaterModes[r.mode]) : '未安装'
    const house = houseIssue || Math.floor((100 * usable) / (unit * state.capacity)) + '% 可用'
    const supply = wiring.independent && !r?.installed.unit ? (issue ? '排风断电' : '储能箱') : house
    const modes = { off: '关闭', auto: '自动', low: '低排', high: '强排' }
    const vent =
      a.fan === 'none' || a.fan === 'off'
        ? c.vent
          ? '风口开启'
          : '自然漏风'
        : a.ice >= 100
          ? '风机冻堵'
          : issue
            ? '断电停转'
            : noFlow
              ? '风口无风'
              : modes[a.fan] + (c.vent ? '加风口' : '')
    const blockedProbe = !seen ? '无探头' : issue ? '无供电' : probeIssue(c, humid)
    const crowded = !blockedProbe && a.co2 >= 1500
    const sounding = alarm(a, c, !issue)
    const incident = gasNotice(s, D / 60, a, siteNow, sounding)
    const level =
      residual(a) || (siteNow.high && siteNow.active) || a.load >= 135
        ? 2
        : incident || crowded || a.ice >= 80 || heatIssue || noFlow || humid >= 85 || (seen && blockedProbe)
          ? 1
          : 0
    function equipmentNotice() {
      if (a.ice >= 100) return '风罩结了厚冰，叶片已经停转。'
      if (heatIssue) return heatIssue + ' 暖器无法供热。'
      if (seen && issue) return issue + '，排风与探头已停用。'
      if (noFlow) return '风机在转，排风口却摸不到风。'
      if (a.ice >= 80) return '排风格栅挂满了霜。'
      if (crowded) return '二氧化碳探头的黄灯亮了。'
      if (seen && blockedProbe) return '探头' + blockedProbe + '，读数栏变成了横线。'
      return deps.moisture.summary(s)
    }
    const notice = incident || equipmentNotice()
    const metrics: { name: string; value: string }[] = []
    const set = (name: string, value: string) => metrics.push({ name, value })
    set('舱温', c.temp.toFixed(1) + '℃')
    set('湿度', Math.round(humid) + '%')
    set('CO₂', blockedProbe || (a.co2 > 5000 ? '超量程' : Math.round(a.co2 / 10) * 10 + ' ppm'))
    set('CO', blockedProbe || (a.co < 10 ? '低于量程' : Math.round(a.co) + ' ppm'))
    if (wiring.independent) set('排风电源', issue || '储能箱')
    if (state.pack) {
      set('电芯', Math.round(a.cell) + '℃')
      set('可用电量', (usable / 3600000).toFixed(2) + ' kWh')
    }

    const actions = controls(s, a, c, issue, siteNow).actions.map(({ id, ...action }) => ({
      go: 'air:' + id,
      ...action,
    }))
    actions.push({
      go: 'nav:retrofit',
      title: '驻车改造与补电',
      detail: '查看设备、充电桩和电芯回温时间。',
      value: '查看',
      reason: '',
    })
    return { heater, vent, supply, notice, level, metrics, actions, spinning: motor >= 4 }
  }

  function act(s: State, id: unknown, b: unknown, api: CabinActions) {
    assertRule(
      s.mode === 'city' && !noCar(s) && !s.journey && typeof id === 'string' && (b == null || b === ''),
      '现在不能操作车厢设备。'
    )
    const a = read(s)
    const { issue } = power(s, a)
    const { actions, relocation } = controls(s, a, observe(s), issue, site(s))
    const action = actions.find((q) => q.id === id)
    assertRule(action, '没有这项车厢操作。')
    assertRule(!action.reason, action.reason)
    if (action.id === 'vent') return deps.moisture.use(s, 'cabin', 'vent', null, api)
    if (action.id === 'fit') return deps.start(s)
    if (action.id === 'clear') {
      api.advance(s, 15)
      if (ended(s)) return
      a.ice = 0
    } else if (action.id === 'away') {
      assertRule(relocation, '没有这项车厢操作。')
      const { q, trip, min } = relocation
      delete s.campBay
      if (!trip || trip.blocked) {
        s.airTow = true
        if (!trip) s.warming = true
      } else {
        deps.reposition(s, trip)
        s.transit = true
        s.labor = 'drive'
      }
      try {
        api.advance(s, min)
      } finally {
        delete s.airTow
        delete s.warming
        delete s.labor
        delete s.transit
      }
      if (ended(s)) return
      const air = (s.cabinAir ??= defaults(s.t))
      if (q.end > s.t && depot(s.loc)) {
        air.away = q.end
        air.zone = s.loc
      }
    } else {
      a.fan = action.id
    }
    api.note(s, action.title, action.detail)
  }
  return Object.freeze({
    fit,
    kit(s: State) {
      if (noCar(s) || read(s).fan !== 'none') return null
      return { ...rig, a: 'fan' as const, detail: kitDetail, reason: fitIssue(s, workIssue(s)) }
    },
    coldTransfer,
    cookIssue,
    advance,
    act,
    valid,
    copy,
    swap,
    reset,
    panel,
    site,
    warning,
    driveIssue,
    fitness,
    comfort,
    estimate,
    blocked,
    reserve,
    supply,
    heat,
    motor,
    fan,
  })
}
export type CabinAirApi = ReturnType<typeof createCabinAir>

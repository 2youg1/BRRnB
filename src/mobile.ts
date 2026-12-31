import type { WorldState, SeedApi, LedgerEntry, LedgerState } from './state'
import type { BorrowedPower, ChargingApi } from './charging'
import type { PurseApi } from './purse'
import type { PowerApi } from './power'
import { H } from './calendar.ts'
import { assertRule } from './rejection.ts'
type Phase =
  | 'rack'
  | 'intake'
  | 'reel'
  | 'guide'
  | 'wire'
  | 'offer'
  | 'seat'
  | 'done'
  | 'timing'
  | 'bench'
  | 'read'
  | 'open'
  | 'fit'
  | 'verify'
type Plan = { plan: string }
type Bill = { id: string; minutes: number; setup: number; dry: boolean }
export type MobileShift = Plan & { at: number; zone: number; phase: Phase; slot: number; bill?: Bill }
export type TopUp = Plan & { minutes: number; setup: number; extra: number }
type Entry = LedgerEntry & { began?: number; station?: number; topUp?: TopUp }
interface State extends WorldState {
  mobileShift?: MobileShift
  borrowedPower?: BorrowedPower
  l: Omit<LedgerState, 'entries'> & { entries: Entry[] }
}
type Actions = {
  assert: (ok: unknown, reason?: string) => asserts ok
  index: (value: unknown) => number
  advance: (s: WorldState, min: number) => void
  note: (s: WorldState, title: string, text: string) => void
  pay: (s: State, title: string, amount: number) => void
  warm(s: State): void
  counter(s: State, title: string, amount: number): void
}
type Dependencies = {
  WorldSeed: SeedApi
  W: { service(s: State, z: number, start: number, finish: number): boolean }
  Power: PowerApi
  Charging: ChargingApi
  Purse: PurseApi
  Moisture: { canCharge(s: State): boolean; dryPort(c: WorldState['cabin']): void }
  Driving: { active(s: State): boolean }
}
function active(s: State) {
  assertRule(s.mobileShift)
  return s.mobileShift
}

export function createMobile(deps: Dependencies) {
  const service = (p: Plan) => p.plan === 'cell' || p.plan === 'port'
  const stay = (p: Plan) => ['10', '80', '100'].includes(p.plan)
  const sealed = (p: MobileShift) => !!p.bill && p.phase !== 'done'
  const hash = (s: State, at: number, zone: number) =>
    deps.WorldSeed.at(s.seed, at + zone * 107, 'mobile.cabinet', zone)
  const serial = (s: State, at: number, zone: number) => 100 + (hash(s, at, zone) % 900)
  const ticket = (s: State) => s.l.entries.find((e) => e.id === s.borrowedPower?.source)
  const borrowed = (s: State, e = ticket(s)) =>
    e?.station === undefined ? undefined : serial(s, e.at, e.station)
  function unit(s: State, p = active(s)) {
    if (p.plan !== 'return') return serial(s, p.at, p.zone)
    if (p.phase !== 'done') return borrowed(s)
    return borrowed(
      s,
      s.l.entries.find((e) => 'return/' + e.id === p.bill?.id)
    )
  }
  function rack(s: State, p = active(s)) {
    const n = hash(s, p.at, p.zone)
    const id = unit(s, p)
    const offset = n % 6
    const dir = n & 64 ? 1 : -1
    const ids = ['out', 'busy', 'ready', 'jam', 'empty', 'low']
    return Array.from({ length: 6 }, (_, i) => {
      const j = (6 + dir * (i - offset)) % 6
      let kind = ids[j]
      if (kind === 'out' && p.plan === 'return') kind = 'empty'
      if (kind === 'out' && p.plan === 'boost') kind = 'ready'
      if (kind === 'out' && p.phase !== 'rack') kind = 'empty'
      if (p.slot === i) kind = p.phase === 'done' ? 'in' : 'half'
      const number = p.slot === i ? id : 100 + (((id ?? NaN) - 100 + j * (1 + ((n >>> 14) % 84))) % 900)
      return { kind, number }
    })
  }
  const fixture = (s: State, p = active(s)) => {
    const n = hash(s, p.at, p.zone)
    const side = (n >>> 9) & 1 ? '左' : '右'
    const part = (n >>> 6) % 3
    const tips = ['圆口', '扁口', '断线']
    const cable = (n >>> 3) % (service(p) ? 3 : 2)
    return {
      cable,
      part,
      side,
      leads: service(p)
        ? [0, 1, 2].map((i) => tips[(i + 3 - cable) % 3])
        : cable
          ? ['扁口', '圆口']
          : ['圆口', '扁口'],
      pieces: [0, 1, 2].map((i) => {
        const j = (i + 3 - part) % 3
        const notch = j === 1 ? (side === '左' ? '右' : '左') : side
        return p.plan === 'port'
          ? { notch, size: j === 2 ? '扁口' : '圆口' }
          : { notch, size: j === 2 ? '3200' : '5000' }
      }),
    }
  }
  function quote(s: State, p = active(s), display = false) {
    if (service(p)) {
      const cell = p.plan === 'cell'
      const issue = !deps.W.service(s, 3, 9, 20)
        ? '卷帘门落下了。早九点开门。'
        : cell
          ? deps.Charging.connected(s)
            ? '先拔掉共享充电宝。'
            : ''
          : !s.cabin?.fault
            ? '接口自检正常，不收检修费。'
            : s.parking?.hold
              ? '车还在停车场，先回去补缴取车。'
              : s.loaded
                ? '先卸下车里的货。'
                : ''
      return { fee: cell ? 499 : 28, duration: cell ? 90 : 25, issue }
    }
    if (p.plan === 'boost') return { fee: 3, duration: 15, minutes: 15, issue: deps.Purse.chargeIssue(s, false) }
    return stay(p) && display ? deps.Charging.short(s, p.plan, true) : deps.Charging.quote(s, p.plan)
  }
  function begin(s: State, plan: string, api: Actions) {
    if (plan === 'street') plan = s.borrowedPower ? 'return' : '10'
    if (plan === 'shop') plan = s.cabin?.fault ? 'port' : 'cell'
    const p: MobileShift = { plan, at: s.t, zone: s.loc, phase: 'rack', slot: -1 }
    if (service(p)) {
      api.assert(deps.W.service(s, 3, 9, 20), '新湾数码早九点开门，晚八点打烊。')
      p.phase = 'intake'
    } else if (plan === 'return') {
      api.assert(s.borrowedPower, '没有待还的充电宝。')
      p.phase = deps.Charging.connected(s) ? 'reel' : 'guide'
    } else if (plan === 'boost') {
      api.assert(!deps.Charging.connected(s), '先拔掉共享充电宝。')
      p.phase = 'wire'
    } else {
      api.assert(plan === 'take' || stay(p), '没有这个租借时段。')
      api.assert(!s.borrowedPower, '先归还手上这台。')
    }
    s.mobileShift = p
  }
  function mark(s: State, p: MobileShift, minutes = 0, setup = 0) {
    p.bill = { id: s.l.entries[s.l.entries.length - 1].id, minutes, setup, dry: deps.Moisture.canCharge(s) }
  }
  function payment(s: State, p: MobileShift, amount: string, api: Actions) {
    const q = quote(s, p)
    api.assert(!q.issue, q.issue)
    api.assert(amount === String(q.fee), '收款屏上的金额变了，请核对。')
    if (p.plan === 'take') {
      deps.Charging.act(s, 'take', api)
      if (s.mode === 'city') {
        p.phase = 'done'
        assertRule(s.borrowedPower)
        p.bill = { id: s.borrowedPower.source, minutes: 0, setup: 0, dry: deps.Moisture.canCharge(s) }
      }
      return
    }
    assertRule(q.fee !== undefined && 'minutes' in q && q.minutes !== undefined)
    if (p.plan === 'boost') deps.Purse.card(s, api)
    else api.pay(s, '共享充电宝 · 原地租用', q.fee)

    const setup =
      p.plan === 'boost' ? 0 : ('delay' in q && typeof q.delay === 'number' ? q.delay : 0) + deps.Charging.first
    if (stay(p))
      s.l.entries[s.l.entries.length - 1].topUp = {
        plan: p.plan,
        extra: 'extra' in q && typeof q.extra === 'number' ? q.extra : 0,
        minutes: q.minutes,
        setup,
      }
    mark(s, p, q.minutes, setup)
    if (setup) api.advance(s, setup)
    assertRule(p.bill)
    p.bill.dry = deps.Moisture.canCharge(s)
    p.phase = 'timing'
  }
  function shop(s: State, p: MobileShift, a: string, b: string, api: Actions) {
    const { advance } = api
    const cell = p.plan === 'cell'
    if (p.phase === 'intake' && a === 'hand') {
      api.assert(!deps.Charging.connected(s), '还接着共享宝。先把线拔了。')
      p.phase = 'bench'
      return
    }
    if (p.phase === 'read' && a === 'order') {
      api.assert(p.plan !== b && service({ plan: b }), '先核对项目。')
      p.plan = b
      return
    }
    if (p.phase === 'read' && a === 'sign') {
      const q = quote(s, p)
      api.assert(!q.issue, q.issue)
      api.assert(b === p.plan + '-' + q.fee, '工单对不上，看看项目和金额。')
      assertRule(q.fee !== undefined)
      if (cell) api.counter(s, '更换电池', q.fee)
      else api.pay(s, '新湾数码检修', q.fee)
      mark(s, p)
      advance(s, cell ? 25 : 8)
      p.phase = 'open'
      return
    }
    if (p.phase === 'open' && a === 'recover') {
      p.phase = 'fit'
      return
    }
    if (p.phase === 'fit' && a === 'part') {
      const f = fixture(s)
      const item = f.pieces[api.index(b)]
      api.assert(item && item.notch === f.side, '金触点在另一头，合不上。')
      api.assert(
        item.size === (cell ? '5000' : '圆口'),
        cell ? '这是小容量样件，和单子不符。' : '扁口样件套不上圆口。'
      )
      advance(s, cell ? 45 : 12)
      p.phase = 'verify'
      return
    }
    if ((p.phase === 'bench' || p.phase === 'verify') && a === 'probe') {
      const tip = fixture(s).leads[api.index(b)]
      api.assert(tip !== '断线', '红胶带底下露了铜丝。换根线试。')
      api.assert(tip === '圆口', '扁插头卡在外壳上了。')
      if (p.phase === 'bench') p.phase = 'read'
      else {
        advance(s, cell ? 20 : 5)
        if (s.mode !== 'city') return
        if (cell) {
          deps.Power.replace(s.p)
          s.warmUntil = s.t + H
          api.note(s, '维修凭证', '新电池已装好。额定容量 5000 mAh。')
        } else {
          deps.Moisture.dryPort(s.cabin)
          api.note(s, '新湾数码检修', '柜台递来一张自检回单。充电口恢复正常。')
        }
        p.phase = 'done'
      }
      return
    }
    api.assert(false, '先看看台上的手机。')
  }
  function act(s: State, a: string, b: string, api: Actions) {
    const p = s.mobileShift
    const { index } = api
    if (!p) {
      api.assert(a === 'door', '先到柜台。')
      return begin(s, b, api)
    }
    if (a === 'leave') {
      api.assert(!sealed(p), service(p) ? '手机还拆着。' : '先收好充电线，还回这台。')
      delete s.mobileShift
      return
    }
    api.assert(p.phase !== 'done', '回单已经打出来了。')
    if (!p.bill && a === 'warm') {
      api.assert(!s.bench && !s.shift && !deps.Charging.connected(s) && !s.borrowedPower, '先收好手里的东西。')
      api.warm(s)
      if (s.mode === 'city') {
        if (service(p) && !deps.W.service(s, 3, 9, 20)) delete s.mobileShift
        else begin(s, service(p) ? 'shop' : 'street', api)
      }
      return
    }
    if (a === 'unplug' && p.phase === 'intake') {
      deps.Charging.plug(s, 'off', api)
      if (s.mode === 'city') {
        if (deps.W.service(s, 3, 9, 20)) begin(s, 'shop', api)
        else delete s.mobileShift
      }
      return
    }
    if (service(p)) return shop(s, p, a, b, api)
    if (!p.bill && a === 'dial') {
      api.assert(
        !s.bench && !s.shift && !s.borrowedPower && (stay({ plan: b }) || b === 'take' || b === 'boost'),
        '先还手上这台。'
      )
      const wired = ['offer', 'wire'].includes(p.phase) && p.plan !== 'boost' && b !== 'boost'
      const phase = p.phase
      begin(s, b, api)
      if (wired) active(s).phase = phase
      return
    }
    if (p.phase === 'rack' && a === 'pull') {
      const slot = rack(s)[index(b)]
      api.assert(
        slot?.kind === 'out',
        slot?.kind === 'jam'
          ? '空槽里的簧片歪了。'
          : slot?.kind === 'low'
            ? '还没充好。'
            : '这格没解锁，再对一次尾号。'
      )
      p.phase = 'wire'
      return
    }
    if (p.phase === 'wire' && a === 'wire') {
      api.assert(index(b) === fixture(s).cable, '口子太窄。试试另一根圆头线。')
      api.assert(deps.Moisture.canCharge(s), '水滴灯亮着，先晾干或送检。')
      p.phase = 'offer'
      return
    }
    if (p.phase === 'offer' && a === 'loosen') {
      p.phase = 'wire'
      return
    }
    if (p.phase === 'offer' && a === 'pay') return payment(s, p, b, api)
    if (p.phase === 'timing' && a === 'stop') {
      assertRule(p.bill)
      const n = index(b)
      api.assert(n >= 0 && n <= p.bill.minutes, '超出本次租时。')
      p.bill.minutes = n
      if (p.plan === 'boost') {
        deps.Purse.supply(s, false, n, api)
        p.phase = 'done'
      } else {
        api.advance(s, n)
        p.bill.dry = p.bill.dry && deps.Moisture.canCharge(s)
        p.phase = 'guide'
      }
      return
    }
    if (p.phase === 'reel' && a === 'reel') {
      p.phase = 'guide'
      return
    }
    if (p.phase === 'guide' && a === 'slot') {
      const slot = rack(s)[index(b)]
      api.assert(
        slot?.kind === 'empty',
        slot?.kind === 'jam' ? '弹片歪了，槽口上贴着检修条。' : '绿灯底下还有一台，推不进去。'
      )
      p.slot = index(b)
      p.phase = 'seat'
      return
    }
    if (p.phase === 'seat' && a === 'back') {
      p.slot = -1
      p.phase = 'guide'
      return
    }
    if (p.phase === 'seat' && a === 'seat' && index(b) === p.slot) {
      if (p.plan === 'return') {
        assertRule(s.borrowedPower)
        const id = 'return/' + s.borrowedPower.source
        deps.Charging.act(s, 'return', api)
        p.bill = { id, minutes: 0, setup: 0, dry: deps.Moisture.canCharge(s) }
      } else {
        const row = entry(s, p)
        assertRule(row && p.bill)
        deps.Charging.finish(s, p.bill.minutes, p.plan === '80' ? 80 : 100, -row.amount / 100, p.bill.dry, api)
      }
      p.phase = 'done'
      return
    }
    api.assert(false, '线和槽位对不上。')
  }
  const entry = (s: State, p = active(s)) => s.l.entries.find((e) => e.id === p.bill?.id)
  function valid(s: State) {
    const p = s.mobileShift
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.journey ||
      s.vendor?.shift ||
      p.zone !== s.loc ||
      !Number.isSafeInteger(p.at) ||
      p.at < 0 ||
      p.at > s.t ||
      s.prologue ||
      deps.Driving.active(s) ||
      ((s.shift || s.bench) && p.plan !== 'boost')
    )
      return false
    const { phase, plan, slot, bill, at } = p
    const cell = plan === 'cell'
    const shop = service(p)
    const phases = shop
      ? ['intake', 'bench', 'read', 'open', 'fit', 'verify']
      : plan === 'return'
        ? ['reel', 'guide', 'seat']
        : plan === 'boost'
          ? ['wire', 'offer', 'timing']
          : plan === 'take'
            ? ['rack', 'wire', 'offer']
            : stay(p)
              ? ['rack', 'wire', 'offer', 'timing', 'guide', 'seat']
              : []
    if (
      !phases.length ||
      (phase !== 'done' && !phases.includes(phase)) ||
      (shop && !deps.W.service({ ...s, t: at }, 3, 9, 20))
    )
      return false
    if (
      plan === 'return'
        ? Boolean(s.borrowedPower) === (phase === 'done')
        : !shop && plan !== 'boost' && Boolean(s.borrowedPower) !== (plan === 'take' && phase === 'done')
    )
      return false
    if (slot !== -1) {
      if (
        !Number.isInteger(slot) ||
        !['seat', 'done'].includes(phase) ||
        !(stay(p) || plan === 'return') ||
        rack(s, { ...p, slot: -1 })[slot]?.kind !== 'empty'
      )
        return false
    } else if (phase === 'seat' || (phase === 'done' && (stay(p) || plan === 'return'))) return false
    const paid =
      ['done', 'open', 'fit', 'verify', 'timing'].includes(phase) ||
      (stay(p) && ['guide', 'seat'].includes(phase))
    if (Object.keys(p).length !== (paid ? 6 : 5)) return false
    if (!paid)
      return (
        bill === undefined &&
        s.t === at &&
        (!shop || phase === 'intake' || !deps.Charging.connected(s)) &&
        (phase !== 'offer' || deps.Moisture.canCharge(s)) &&
        (plan !== 'boost' || !deps.Charging.connected(s))
      )
    if (
      !bill ||
      Object.keys(bill).length !== 4 ||
      typeof bill.dry !== 'boolean' ||
      !Number.isInteger(bill.minutes) ||
      bill.minutes < 0 ||
      !Number.isSafeInteger(bill.setup) ||
      bill.setup < 0
    )
      return false
    const e = entry(s, p)
    if (!e || e.at !== at) return false
    const elapsed = (s.t - at) / 60
    const n = bill.minutes
    if (stay(p)) {
      const q = e.topUp
      return (
        e.label === '共享充电宝 · 原地租用' &&
        !!q &&
        q.plan === plan &&
        q.setup === bill.setup &&
        Number.isSafeInteger(q.minutes) &&
        q.minutes > 0 &&
        q.minutes <= 306 &&
        Number.isSafeInteger(q.extra) &&
        q.extra >= 0 &&
        q.extra <= 6 &&
        e.amount === -(deps.Charging.rent(q.minutes * 60, deps.Charging.rate(s)) + q.extra) * 100 &&
        bill.setup >= deps.Charging.first &&
        (phase === 'timing' ? n === q.minutes : n <= q.minutes) &&
        (plan !== '10' || q.minutes <= 10) &&
        elapsed === bill.setup + (phase === 'timing' ? 0 : n) + (phase === 'done' ? deps.Charging.last : 0)
      )
    }
    if (bill.setup !== 0) return false
    if (plan === 'boost')
      return (
        e.label === '应急充电 · 插卡' &&
        e.amount === -300 &&
        (phase === 'timing' ? n === 15 : n <= 15) &&
        elapsed === (phase === 'timing' ? 0 : n)
      )
    if (n) return false
    if (plan === 'return') return deps.Charging.refunded(e) && elapsed === deps.Charging.last
    if (plan === 'take') return s.borrowedPower?.source === e.id && s.t === e.began
    const duration = cell ? [25, 70, 90] : [8, 20, 25]
    return (
      e.label === (cell ? '更换电池' : '新湾数码检修') &&
      e.amount === (cell ? -49900 : -2800) &&
      elapsed === duration[phase === 'done' ? 2 : phase === 'verify' ? 1 : 0]
    )
  }
  return Object.freeze({
    act,
    valid,
    rack,
    fixture,
    service,
    stay,
    quote,
    unit,
    entry,
    borrowed,
    sealed,
  })
}
export type MobileApi = ReturnType<typeof createMobile>

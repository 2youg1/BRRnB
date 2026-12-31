import type { Mutable } from 'effect/Types'
import * as Schema from 'effect/Schema'
import type { LedgerEntry, LedgerState, WorldState } from './state'
import { end, clock } from './calendar.ts'
import type { PowerApi } from './power'
import { issue } from './vehicle-power.ts'

const capacity = 4500
const bank = Schema.Struct({
  source: Schema.String,
  spent: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: capacity * 1000 })),
  plugged: Schema.Boolean,
  started: Schema.Boolean,
})
const isBank = Schema.is(bank)
export type BorrowedPower = Mutable<typeof bank.Type>
type Entry = LedgerEntry & { station?: number; began?: number }
type Ticket = Entry & { station: number; began: number; notes: number }
interface State extends WorldState {
  borrowedPower?: BorrowedPower
  l: Omit<LedgerState, 'entries'> & { entries: Entry[] }
}
type Actions = {
  assert(ok: unknown, reason: string): asserts ok
  advance(s: State, min: number): void
  pay(s: State, label: string, amount: number): void
  note(s: State, title: string, message: string): void
}
type Dependencies = {
  Power: PowerApi
  CabinAir: { reserve(s: State): number; supply(s: State, wh: number): boolean }
  Provisions: { has(s: State, key: string): boolean }
  Moisture: { canCharge(s: State): boolean }
  Garage: { model(s: State): string }
  Pressures: { has(s: State, key: string): boolean }
  Ledger: {
    network(s: State): { delay: number; fee: number }
    post(
      l: LedgerState,
      id: string,
      title: string,
      amount: number,
      at: number,
      notes: number,
      channel: string
    ): boolean
  }
  Purse: {
    method(notes: number, amount: number): string
    scanCost(s: State): number
    chargeable(s: State): boolean
    paperPart(s: State, amount: number): number
  }
  W: {
    extra(s: State, key: string): number
    delay(s: State, key: string): number
    power(s: State): ReturnType<PowerApi['info']>
    phoneTemp(s: State): number
    zones: readonly unknown[]
  }
}

export function createCharging(deps: Dependencies) {
  const shared = 5
  const block = 30 * 60
  const deposit = 60
  const first = 2
  const last = 2
  const hold = '共享充电宝 · 押金'
  const release = '共享充电宝 · 归还'
  const refunded = (entry: LedgerEntry) => entry.label === release
  const whole = (n: number, max: number) => Number.isSafeInteger(n) && n >= 0 && n <= max
  const price = (zone: number) => (zone === 5 ? 2 : 3)
  const connected = (s: State) => !!s.borrowedPower?.plugged
  const issued = (e: Entry): e is Ticket =>
    typeof e.station === 'number' && typeof e.began === 'number' && typeof e.notes === 'number'
  function receipt(s: State) {
    const id = s.borrowedPower?.source
    const e = id && s.l.entries.find((row) => row.id === id)
    return e && issued(e) ? e : undefined
  }
  const rate = (s: State) => price(receipt(s)?.station ?? s.loc)
  const reason = (s: State) => (!deps.Moisture.canCharge(s) ? '充电口没通过自检，先晾干或送检。' : '')
  const tariff = (s: State) => {
    const grid = deps.Ledger.network(s)
    const event = deps.Pressures.has(s, 'station')
    const delay = deps.W.extra(s, 'grid') + deps.W.delay(s, 'charge') + (event ? 25 : 0) + grid.delay
    return { delay, extra: (event ? 4 : 0) + grid.fee, rate: price(s.loc) }
  }
  const rent = (seconds: number, base: number) =>
    Math.min(deposit, Math.max(1, Math.ceil(seconds / block)) * base)
  function status(s: State) {
    const ticket = receipt(s)
    if (!ticket || !s.borrowedPower) return null
    const base = price(ticket.station)
    const elapsed = Math.max(0, s.t - ticket.began)
    const fee = rent(elapsed, base)
    return {
      zone: ticket.station,
      at: ticket.began,
      elapsed,
      rate: base,
      fee,
      refund: deposit - fee,
      left: capacity - s.borrowedPower.spent / 1000,
      next: fee >= deposit ? null : ticket.began + (fee / base) * block,
      plugged: connected(s),
    }
  }
  function span(s: State, cell: State['p'], watts: number, to: number, limit: number, setup: number) {
    const projected = { ...cell }
    const standby = s.phoneOff ? 0 : deps.W.extra(s, 'screen') || 1
    let minutes = deps.Power.minutes(cell, watts, to, limit)
    for (let i = 0; i < 4; i++) {
      projected.charge = cell.charge
      deps.Power.idle(projected, (setup + minutes) * standby * 60)
      const next = deps.Power.minutes(projected, watts, to, limit)
      if (next === minutes) break
      minutes = next
    }
    return { minutes, limited: projected.charge + limit < (projected.capacity * to) / 100 }
  }
  function short(s: State, a: string | number = 100, display = false) {
    const q = tariff(s)
    const percent = Number(a)
    const to = percent === 10 ? 100 : percent
    const setup = q.delay + first + last
    const dark = display && !deps.W.power(s).usable
    const measure = (scan: boolean) => {
      const cell = { ...s.p }
      if (dark) cell.charge = Math.max(0, (cell.capacity * to) / 100 - capacity)
      else if (scan) deps.Power.use(cell, deps.Purse.scanCost(s), deps.W.phoneTemp(s))
      const plan = dark
        ? {
            minutes: deps.Power.minutes(cell, shared, to, capacity),
            limited: (cell.capacity * to) / 100 > capacity,
          }
        : span(s, cell, shared, to, capacity, setup)
      const minutes = percent === 10 ? Math.min(10, plan.minutes) : plan.minutes
      const fee = rent(minutes * 60, q.rate) + q.extra
      return { minutes, fee, duration: setup + minutes, limited: plan.limited && percent !== 10 }
    }
    const cash = measure(false)
    const scan = !dark && deps.Purse.chargeable(s) && deps.Purse.paperPart(s, cash.fee * 100) < cash.fee * 100
    const plan = scan ? measure(true) : cash
    const problem = s.borrowedPower
      ? '先归还手上这台。'
      : reason(s) ||
        (![10, 80, 100].includes(percent) || (!dark && s.p.charge + 0.000003 >= (s.p.capacity * to) / 100)
          ? '已达到充电上限。'
          : s.t + plan.duration * 60 >= end
            ? '来不及在入春前还好。'
            : '')
    return { ...q, ...plan, dark, to, issue: problem }
  }
  function own(s: State, key: string, a: string | number, display = false) {
    const house = key === 'house'
    const name = house ? '驻车电池' : '独立储能箱'
    const quantity = house ? deps.CabinAir.reserve(s) : s.provisions?.cells || 0
    const percent = Number(a)
    const dark = display && !deps.W.power(s).usable
    const cell = dark ? { ...s.p, charge: 0 } : s.p
    const { minutes } = span(s, cell, deps.Power.ceiling, percent, Infinity, 0)
    const wattSeconds = deps.Power.ceiling * minutes * 60
    const used = house ? wattSeconds : Math.ceil(wattSeconds / 3600)
    const batteryIssue = house ? issue(s, minutes) : ''
    const cost = house ? Math.ceil(wattSeconds / 360) / 10 + ' Wh' : used + ' 格'
    const problem =
      reason(s) ||
      (connected(s)
        ? '先拔掉共享充电宝。'
        : deps.Garage.model(s) === 'none'
          ? '车还在车行。'
          : !house && (key !== 'box' || !deps.Provisions.has(s, 'd17'))
            ? '没有独立储能箱。'
            : ![80, 100].includes(percent) || !minutes
              ? '已达到充电上限。'
              : s.t + minutes * 60 >= end
                ? '入春前来不及。'
                : house && batteryIssue
                  ? batteryIssue
                  : quantity < used
                    ? name + '可用电量不足。'
                    : '')
    return { name, cost, used, minutes, issue: problem, dark }
  }
  function fast(s: State, key: string, a: string | number, api: Actions) {
    api.assert(['house', 'box'].includes(key) && [80, 100, '80', '100'].includes(a), '请检查电源和充电线。')
    const q = own(s, key, a)
    api.assert(!q.issue, q.issue)
    if (key === 'house') api.assert(deps.CabinAir.supply(s, q.used), '驻车电池无法供电。')
    else {
      api.assert(s.provisions, '没有独立储能箱。')
      s.provisions.cells -= q.used
    }
    api.advance(s, q.minutes)
    if (s.mode === 'end') return
    const added = reason(s) ? 0 : deps.Power.transfer(s.p, deps.Power.ceiling, q.minutes, Infinity, +a)
    api.note(
      s,
      q.name + ' · 快充',
      q.minutes + ' 分钟 · ' + q.cost + '。' + (added ? '充入 ' + Math.round(added) + ' mAh。' : '接口断开。')
    )
  }
  function quote(s: State, a: string | number) {
    if (a === 'return') {
      const v = status(s)
      return { duration: last, ...v, issue: !v ? '没有待还的充电宝。' : '' }
    }
    return a === 'take' ? rental(s) : short(s, a)
  }
  function rental(s: State) {
    const q = tariff(s)
    const duration = first + q.delay
    const problem = s.borrowedPower
      ? '先归还手上这台。'
      : reason(s) || (s.t + (duration + last) * 60 > end ? '来不及在入春前还好。' : '')
    return { ...q, fee: deposit + q.extra, duration, issue: problem }
  }
  function act(s: State, a: string | number, api: Actions) {
    api.assert(a === 'take' || a === 'return', '没有这个租借时段。')
    if (a === 'return') {
      const q = status(s)
      const ticket = receipt(s)
      api.assert(q && ticket, '没有待还的充电宝。')
      const refund = q.refund * 100
      const notes = Math.min(refund, -(ticket.notes || 0))
      const channel = deps.Purse.method(notes, refund)
      api.assert(
        deps.Ledger.post(s.l, 'return/' + ticket.id, release, refund, s.t, notes, channel),
        '请核对取件小票。'
      )
      delete s.borrowedPower
      api.note(
        s,
        '归还成功',
        '借用 ' + Math.ceil(q.elapsed / 60) + ' 分钟 · 租金 ¥' + q.fee + ' · 退回 ¥' + q.refund + '。'
      )
      api.advance(s, last)
      return
    }
    const q = rental(s)
    api.assert(!q.issue, q.issue)
    api.pay(s, hold, q.fee)
    const ticket = s.l.entries.at(-1)
    if (!ticket) throw Error('缺少押金流水。')
    ticket.station = s.loc
    ticket.began = s.t + q.duration * 60
    api.advance(s, q.duration)
    if (s.mode === 'end') return
    const plugged = !reason(s) && s.p.charge < s.p.capacity
    s.borrowedPower = { source: ticket.id, spent: 0, plugged, started: false }
    api.note(
      s,
      '租借小票',
      clock(s.t) + ' 取走 · 每半小时 ¥' + q.rate + ' · ' + (plugged ? '充电灯亮了。' : '线收在侧边。')
    )
  }
  function finish(s: State, minutes: number, to: number, fee: number, dry: boolean, api: Actions) {
    api.advance(s, last)
    if (s.mode === 'end') return
    if (dry && !reason(s)) deps.Power.transfer(s.p, shared, minutes, capacity, to)
    const reading = deps.W.power(s)
    api.note(
      s,
      '已归还充电宝',
      '原地租用 ' +
        minutes +
        ' 分钟 · ¥' +
        fee +
        '。' +
        (!dry || reason(s)
          ? '水滴灯亮了。'
          : reading.usable
            ? (reading.locked ? '电芯 ' + Math.round((100 * reading.charge) / reading.capacity) + '% · ' : '') +
              '可用 ' +
              reading.percent +
              '%。'
            : '屏幕没亮。')
    )
  }
  function plug(s: State, a: string | number, api: Actions) {
    const bank = s.borrowedPower
    const on = a === 'on'
    api.assert(bank && (a === 'off' || on) && bank.plugged !== on, '检查一下充电线。')
    if (on) {
      api.assert(!reason(s), reason(s))
      api.assert(s.p.charge < s.p.capacity, '已经充满了。')
      api.assert(bank.spent < capacity * 1000, '这台已经没电了。')
    }
    if (on) bank.plugged = true
    else disconnect(s)
    api.advance(s, 1)
  }
  function disconnect(s: State) {
    const bank = s.borrowedPower
    if (bank) {
      bank.plugged = false
      bank.started = false
    }
  }
  function live(s: State, seconds: number) {
    const bank = s.borrowedPower
    if (!bank?.plugged) return
    if (deps.Moisture.canCharge(s)) {
      const amount = deps.Power.transfer(
        s.p,
        shared,
        seconds / 60,
        (capacity * 1000 - bank.spent) / 1000,
        100,
        bank.started
      )
      if (amount > 0) {
        bank.started = true
        bank.spent = Math.min(capacity * 1000, bank.spent + Math.round(amount * 1000))
      }
    }
    check(s)
  }
  function check(s: State) {
    const bank = s.borrowedPower
    if (
      bank?.plugged &&
      (!deps.Moisture.canCharge(s) || bank.spent >= capacity * 1000 || s.p.charge >= s.p.capacity)
    )
      disconnect(s)
  }
  function valid(s: State) {
    let ticket: Ticket | null = null
    for (const e of s.l.entries) {
      if (e.label === hold) {
        if (
          ticket ||
          !issued(e) ||
          !/^pay[1-9]\d*$/.test(e.id) ||
          !whole(e.station, deps.W.zones.length - 1) ||
          !whole(e.began, end) ||
          e.began < e.at + first * 60 ||
          (e.began - e.at) % 60 ||
          e.kind !== 'cash' ||
          !whole(-e.amount / 100 - deposit, 6) ||
          !whole(-e.notes, -e.amount) ||
          e.channel !== deps.Purse.method(-e.notes, -e.amount)
        )
          return false
        ticket = e
      }
      if (refunded(e)) {
        if (
          !ticket ||
          e.id !== 'return/' + ticket.id ||
          e.at < ticket.began ||
          e.kind !== 'cash' ||
          e.amount !== 100 * (deposit - rent(e.at - ticket.began, price(ticket.station))) ||
          e.notes !== Math.min(e.amount, -ticket.notes) ||
          e.channel !== deps.Purse.method(e.notes, e.amount)
        )
          return false
        ticket = null
      }
    }
    const b = s.borrowedPower
    if (!ticket) return b === undefined
    if (b === undefined) return s.mode === 'end' && s.t <= ticket.began
    return (
      s.mode !== 'office' &&
      isBank(b) &&
      b.source === ticket.id &&
      ticket.began <= s.t &&
      Object.keys(b).length === 4 &&
      b.spent <= 300 * (s.t - ticket.began) &&
      (!b.plugged || b.spent < capacity * 1000) &&
      (!b.started || (b.plugged && b.spent > 0))
    )
  }
  return Object.freeze({
    shared,
    first,
    last,
    finish,
    capacity,
    own,
    fast,
    rate,
    rent,
    deposit,
    refunded,
    connected,
    quote,
    short,
    tariff,
    status,
    act,
    plug,
    live,
    check,
    disconnect,
    valid,
  })
}
export type ChargingApi = ReturnType<typeof createCharging>

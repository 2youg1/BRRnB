import type { LedgerEntry, LedgerState, WorldState } from './state'
import { D as day, H, end as season } from './calendar.ts'
import { assertRule } from './rejection.ts'
export type LoanPosting = { source?: string; principal?: number; interest?: number }
export type WeeklyBill = {
  next: number
  portion: number
  retry: number
  arrears: number
  season?: boolean
  origin?: number
}
export type Account = Omit<LedgerState, 'entries' | 'bill'> & {
  vehiclePrincipal?: number
  entries: (LedgerEntry & LoanPosting)[]
  bill?: WeeklyBill | null
}
type Withhold = (at: number, id: string, net: number) => void
type State = WorldState
type Dependencies = { grid(s: State, z: number): { signal: number; power: number } | undefined }

export function createLedger(deps: Dependencies) {
  const term = 28 * day
  const basis = 10000
  const historyDays = 56
  const incomeDays = 21
  const incomeCap = 420000
  const cashLoanCap = 60000
  const billHour = 6 * H
  const week = 7 * day

  const mobile = (l: Account) => l.cash - (l.notes ?? 0)
  const principal = (l: Account) => Math.min(l.debt, l.contract?.principal ?? l.debt)
  const withdrawable = (l: Account) => (l.bill?.arrears ? 0 : Math.max(0, mobile(l) - principal(l)))
  const installment = (total: number, at?: number) =>
    Math.ceil(total / (at === undefined ? 8 : Math.max(1, Math.min(8, weeksLeft(at)))))
  const firstBill = (at: number) => midnight(at) + week + billHour
  const weeksLeft = (at: number) => Math.max(0, Math.ceil((season - firstBill(at)) / week))
  const closed = (l: Account) => {
    l.remainder = 0
    if (l.bill) l.bill = null
  }
  const normal = 2500
  const overdue = 4000
  const validTime = (at: unknown): at is number => typeof at === 'number' && Number.isSafeInteger(at) && at >= 0
  const midnight = (at: number) => at - (at % day)
  const interest = (amount: number, rate: number) => Math.floor((amount * rate + basis / 2) / basis)

  function network(s: State, z = s.loc) {
    const state = deps.grid(s, z)
    const level = (n: number) => (n < 0.38 ? 3 : n < 0.55 ? 2 : n < 0.75 ? 1 : 0)
    const strength = state?.signal ?? 1
    const signal = strength < 0.56 ? 3 : strength < 0.65 ? 2 : strength < 0.75 ? 1 : 0
    const power = level(state?.power ?? 1)
    const extra = [0, 2, 5, 8][signal]
    const limit = [Infinity, Infinity, 12000, 6000][signal]
    const delay = [0, 6, 15, 30][power] + [0, 0, 3, 8][signal]
    const fee = [0, 0, 1, 2][power]
    const text = signal
      ? '弱信号，亮码比较费电。' +
        (Number.isFinite(limit) ? '线上单笔限 ¥' + limit / 100 + '，可换区或改用柜台。' : '')
      : ''
    const station = delay
      ? (power ? '网点轮供' : '网点回传慢') + '，多等 ' + delay + ' 分钟' + (fee ? '，加收 ¥' + fee : '') + '。'
      : ''
    return { extra, limit, delay, fee, text, station }
  }

  function create(cash = 0): Account {
    if (!Number.isSafeInteger(cash) || cash < 0) throw new RangeError('Invalid initial cash')
    return {
      cash,
      notes: 0,
      debt: 0,
      maturity: 0,
      contract: null,
      remainder: 0,
      closedAt: null,
      pending: [],
      entries: [],
    }
  }

  function unused(l: Account, id: string, label: string, at: number) {
    return (
      typeof id === 'string' &&
      id.length > 0 &&
      !/^@(repay|bill)\//.test(id) &&
      typeof label === 'string' &&
      label.length > 0 &&
      validTime(at) &&
      (!l.entries.length || l.entries[l.entries.length - 1].at <= at) &&
      !l.entries.some((row) => row.id === id) &&
      !l.pending.some((row) => row.id === id)
    )
  }

  function withinRange(l: Account, amount: number) {
    return Number.isSafeInteger(l.pending.reduce((total, p) => total + p.amount, l.cash + amount))
  }

  function record(l: Account, row: Account['entries'][number]) {
    l.cash += row.amount
    l.entries.push(row)
  }

  function post(l: Account, id: string, label: string, amount: number, at: number, notes = 0, channel = '') {
    if (
      !unused(l, id, label, at) ||
      !Number.isSafeInteger(amount) ||
      !Number.isSafeInteger(notes) ||
      (l.notes ?? 0) + notes < 0 ||
      mobile(l) + amount - notes < 0 ||
      (notes > 0 && notes > amount && notes - amount > withdrawable(l)) ||
      (l.bill && (nextBill(l)?.due ?? Infinity) < at) ||
      !withinRange(l, amount) ||
      (l.pending.length && l.pending[0].due < at)
    )
      return false
    record(l, {
      id,
      label,
      amount: amount || 0,
      at,
      kind: 'cash',
      ...(channel || notes ? { notes: notes || 0, channel } : {}),
    })
    if (notes) l.notes = (l.notes ?? 0) + notes

    return true
  }

  function earn(l: Account, id: string, label: string, amount: number, due: number, advance = 0) {
    if (!validTime(advance) || advance > amount) return false
    if (
      !unused(l, id, label, due) ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > Math.floor(Number.MAX_SAFE_INTEGER / basis) ||
      !withinRange(l, amount)
    )
      return false
    l.pending.push({ id, label, amount, due, ...(advance ? { advance } : {}) })
    l.pending.sort((a, b) => a.due - b.due)
    return true
  }

  function deduct(l: Account, id: string, amount: number, at: number, source = 'wage') {
    const c = l.contract
    const fee = c && Number.isSafeInteger(c.principal) ? Math.min(amount, Math.max(0, l.debt - c.principal)) : 0
    record(l, {
      id,
      label: source === 'wage' ? '工资代扣' : '手机账单 · 周转款',
      amount: -amount || 0,
      at,
      kind: 'deduction',
      source,
      interest: fee,
      principal: amount - fee,
    })
    l.debt -= amount
    if (!l.debt) {
      closed(l)
      l.closedAt = at
    } else if (l.bill) l.bill.arrears = Math.min(l.debt, l.bill.arrears)
  }

  function nextBill(l: Account) {
    const bill = l.bill
    if (!bill || !l.debt) return null
    const due = bill.arrears ? Math.min(bill.retry, bill.next) : bill.next
    const amount = Math.min(l.debt, bill.arrears + (due === bill.next ? bill.portion : 0))
    return { due, amount, arrears: bill.arrears }
  }

  function settle(l: Account, at: number, withhold?: Withhold) {
    if (!validTime(at)) throw new RangeError('Invalid settlement time')
    const start = l.entries.length
    while (true) {
      const bill = nextBill(l)
      const wageAt = l.pending[0]?.due ?? Infinity
      const billAt = bill?.due ?? Infinity
      if (Math.min(wageAt, billAt) > at) break
      if (wageAt <= billAt) {
        const wage = l.pending.shift()
        assertRule(wage)
        const { id, label, amount, due, advance } = wage
        const before = l.cash
        record(l, { id, label, amount, at: due, kind: 'wage', ...(advance ? { advance } : {}) })
        if (l.debt) {
          const share = amount * (due < l.maturity ? normal : overdue) + l.remainder
          const payment = Math.min(l.debt, Math.floor(share / basis))
          l.remainder = share % basis
          if (payment) deduct(l, '@repay/' + id, payment, due)
        }
        withhold?.(due, id, l.cash - before)
      } else {
        assertRule(bill && l.bill && l.contract)
        const paid = Math.min(mobile(l), bill.amount)
        const item = l.bill
        const id = '@bill/' + l.contract.id + '/' + billAt
        if (billAt === item.next) item.next += week
        item.arrears = bill.amount - paid
        item.retry = billAt + day
        if (paid) deduct(l, id, paid, billAt, 'mobile')
        if (item.arrears) {
          record(l, {
            id: id + '/open',
            label: '手机账单 · 扣款不足',
            amount: 0,
            at: billAt,
            kind: 'missed',
            arrears: item.arrears,
          })
        }
      }
    }
    return l.entries.slice(start)
  }

  function underwrite(l: Account, at: number) {
    if (!validTime(at)) throw new RangeError('Invalid quote time')
    const today = midnight(at)
    const from = today - incomeDays * day
    let income = 0
    for (const row of l.entries) {
      if (row.kind === 'wage' && row.at >= from && row.at < today) {
        income = Math.min(incomeCap, income + row.amount)
      }
    }
    const remaining = Math.max(0, historyDays - today / day)
    const scale = 20 * historyDays * incomeCap
    const weight = Math.min(scale, 15 * remaining * incomeCap + 9 * historyDays * income)
    const limit = 10000 * Math.floor((48 * weight) / scale)
    const rate = limit ? 300 + Math.floor((900 * (scale - weight) + scale / 2) / scale) : null
    return { limit, rate }
  }

  function quote(l: Account, at: number) {
    const { limit, rate: base } = underwrite(l, at)
    const today = midnight(at)
    const age = Math.min(100, today / day)
    const cap = Math.floor((cashLoanCap - 540 * age) / 1000) * 1000
    const rate = base !== null ? Math.max(525, base) + age * 10 : null
    const secured = l.vehiclePrincipal || 0
    let available = Math.min(Math.max(0, Math.floor((limit - secured) / 1000) * 1000), cap)
    let reason = l.debt
      ? '这份合同还有余欠。'
      : !weeksLeft(at)
        ? '冬季代收即将结束，已排不进首期账单。'
        : l.closedAt != null && l.closedAt >= today
          ? '本日已结清，明早重新核额。'
          : !available && secured
            ? '原车分期占着额度。车款减少或工钱到账后再来。'
            : !available
              ? '近三周到账的工钱还不够核出额度。'
              : ''
    let limited = secured && available && available < Math.min(limit, cap) ? '已扣未还车款本金，按十元取整。' : ''
    const first = l.contract && firstBill(l.contract.at)
    if (!reason && first && at < first && l.closedAt != null) {
      const closedAt = l.closedAt
      const income = l.entries.reduce(
        (sum, row) => sum + (row.kind === 'wage' && row.at > closedAt && row.at < today ? row.amount : 0),
        0
      )
      const ceiling = Math.floor(income / 1000) * 1000
      if (ceiling < available) {
        limited +=
          '上笔在首期前结清。第 ' +
          (1 + Math.floor(first / day)) +
          ' 天 06:00 前，只认结清后到昨晚新到账的工钱，按十元取整。'
        available = ceiling
        if (!available) reason = limited
      }
    }
    return { limit, cap, rate, available: reason ? 0 : available, reason, limited }
  }

  function amounts(l: Account, at: number) {
    const { available } = quote(l, at)
    if (!available) return []
    return [...new Set([available <= 10000 ? 5000 : 10000, 20000, available].filter((n) => n <= available))]
  }

  function borrow(l: Account, id: string, amount: number, at: number) {
    if (
      !validTime(at) ||
      !validTime(at + term) ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      (l.pending.length && l.pending[0].due <= at)
    )
      return false
    const { available, rate } = quote(l, at)
    if (rate === null || amount > available || !post(l, id, '周转借款', amount, at)) return false
    const fee = interest(amount, rate)
    l.contract = { id, principal: amount, rate, interest: fee, at }
    l.maturity = at + term
    l.debt = amount + fee
    l.bill = { next: firstBill(at), portion: installment(l.debt, at), retry: 0, arrears: 0, season: true }
    l.remainder = 0
    return true
  }

  function repay(l: Account, id: string, at: number, notes = 0, channel = '') {
    if (
      !l.debt ||
      !validTime(notes) ||
      notes > l.debt ||
      (l.pending.length && l.pending[0].due <= at) ||
      (l.bill && (nextBill(l)?.due ?? Infinity) <= at) ||
      !post(l, id, '结清借款', -l.debt, at, -notes, channel)
    )
      return false
    const capital = principal(l)
    Object.assign(l.entries[l.entries.length - 1], { interest: l.debt - capital, principal: capital })
    l.debt = 0
    closed(l)
    l.closedAt = at
    return true
  }

  function retry(l: Account, t: number) {
    const amount = l.bill?.arrears
    if (
      !amount ||
      !l.contract ||
      !l.bill ||
      amount > mobile(l) ||
      !validTime(t) ||
      t < (l.entries.at(-1)?.at ?? 0) ||
      (nextBill(l)?.due ?? Infinity) <= t ||
      (l.pending[0]?.due ?? Infinity) <= t
    )
      return false
    l.bill.arrears = 0
    l.bill.retry = 0
    deduct(l, '@bill/' + l.contract.id + '/' + t + '/manual', amount, t, 'mobile')
    return true
  }

  function restore(l: Account, t: number) {
    if (!l || !validTime(t) || !Array.isArray(l.entries) || Object.hasOwn(l, 'notes')) return l
    if (l.entries.some((row) => row && (row.channel || row.notes || row.source))) return l
    l.notes = 0
    if (l.debt > 0 && l.contract && !l.bill) {
      const total = l.contract.principal + l.contract.interest
      l.bill = { origin: t, next: firstBill(t), portion: installment(total), retry: 0, arrears: 0 }
    }
    return l
  }

  function journal(l: Account, t: number) {
    if (!Array.isArray(l.entries) || !Array.isArray(l.pending)) return false
    const seen = new Set()
    let last = 0
    for (const row of l.entries) {
      if (
        !row ||
        typeof row.id !== 'string' ||
        !row.id ||
        seen.has(row.id) ||
        typeof row.label !== 'string' ||
        !row.label ||
        !validTime(row.at) ||
        row.at < last ||
        row.at > t ||
        !Number.isSafeInteger(row.amount) ||
        !Number.isSafeInteger(row.notes ?? 0) ||
        !['wage', 'cash', 'deduction', 'missed'].includes(row.kind) ||
        (row.advance !== undefined &&
          (row.kind !== 'wage' || !validTime(row.advance) || row.advance > row.amount)) ||
        (row.kind === 'wage' && (row.amount <= 0 || row.amount > Math.floor(Number.MAX_SAFE_INTEGER / basis))) ||
        (row.kind === 'deduction' && row.amount >= 0) ||
        (row.kind === 'missed' && row.amount !== 0)
      )
        return false
      seen.add(row.id)
      last = row.at
    }
    last = t
    for (const p of l.pending) {
      if (
        !p ||
        typeof p.id !== 'string' ||
        !p.id ||
        seen.has(p.id) ||
        /^@(repay|bill)\//.test(p.id) ||
        typeof p.label !== 'string' ||
        !p.label ||
        !validTime(p.due) ||
        p.due < last ||
        p.due <= t ||
        !validTime(p.advance ?? 0) ||
        (p.advance ?? 0) > p.amount ||
        !Number.isSafeInteger(p.amount) ||
        p.amount <= 0 ||
        p.amount > Math.floor(Number.MAX_SAFE_INTEGER / basis)
      )
        return false
      seen.add(p.id)
      last = p.due
    }
    return withinRange(l, 0)
  }

  function intact(l: Account, seq: number) {
    if (!validTime(seq) || !Array.isArray(l?.entries) || !Array.isArray(l.pending)) return false
    const counter = /^(?:pay|wallet|loan|paid|refund)(\d+)$/
    const reserved = (row: { id: string }) => {
      const match = counter.exec(row.id)
      return match && Number(match[1]) > seq
    }
    const opening = l.entries[0]?.id
    const complete = opening === 'savings' || opening === 'carry'
    let total = 0
    let paper = 0
    for (const row of l.entries) {
      if (!row || reserved(row)) return false
      if (!complete) continue
      total += row.amount
      paper += row.notes ?? 0
      if (!validTime(total) || !validTime(paper) || paper > total) return false
    }
    if (complete && (total !== l.cash || paper !== (l.notes ?? 0))) return false
    return !l.pending.some((row) => !row || reserved(row))
  }

  function reconciled(l: Account, c: NonNullable<Account['contract']>) {
    const first = l.entries.findIndex((row) => row.id === c.id)
    if (first < 0) {
      if (
        c.id !== 'old' ||
        c.principal !== 54000 ||
        c.interest !== 2000 ||
        c.rate !== 370 ||
        c.at !== 46 * day + billHour ||
        l.entries[0]?.id !== 'carry'
      )
        return false
    } else {
      const opened = l.entries[first]
      if (
        opened.kind !== 'cash' ||
        opened.at !== c.at ||
        opened.amount !== c.principal ||
        opened.label !== '周转借款' ||
        interest(c.principal, c.rate) !== c.interest
      )
        return false
    }
    let balance = c.principal + c.interest
    for (let i = first + 1; i < l.entries.length; i++) {
      const row = l.entries[i]
      if (row.kind !== 'deduction' && !(row.kind === 'cash' && row.label === '结清借款')) continue
      if (row.amount >= 0 || balance + row.amount < 0) return false
      if (
        row.principal !== undefined &&
        (!validTime(row.principal) || !validTime(row.interest) || row.principal + row.interest !== -row.amount)
      )
        return false
      balance += row.amount
      if (!balance && l.closedAt !== row.at) return false
    }
    return balance === l.debt
  }

  function valid(l: Account, t: number) {
    if (
      !l ||
      !validTime(t) ||
      !validTime(l.cash) ||
      !validTime(l.notes ?? 0) ||
      mobile(l) < 0 ||
      !validTime(l.debt) ||
      !validTime(l.vehiclePrincipal ?? 0) ||
      !validTime(l.remainder) ||
      l.remainder >= basis ||
      (l.closedAt !== null && (!validTime(l.closedAt) || l.closedAt > t)) ||
      !journal(l, t)
    )
      return false
    const b = l.bill
    const c = l.contract
    if (!c)
      return (
        !l.debt &&
        !b &&
        !l.remainder &&
        !l.maturity &&
        l.closedAt === null &&
        !l.entries.some((r) => r.label === '周转借款' || r.kind === 'deduction' || r.id === 'carry')
      )
    if (
      !validTime(c.at) ||
      c.at > t ||
      typeof c.id !== 'string' ||
      !c.id ||
      l.maturity !== c.at + term ||
      !validTime(c.principal) ||
      !c.principal ||
      c.principal > cashLoanCap ||
      !validTime(c.rate) ||
      c.rate > basis ||
      !validTime(c.interest) ||
      c.interest > c.principal ||
      !reconciled(l, c)
    )
      return false
    if (!l.debt) return !b && !l.remainder && l.closedAt !== null && l.closedAt >= c.at
    if (!b || (l.closedAt !== null && l.closedAt >= c.at)) return false
    const origin = b.origin ?? c.at
    return (
      validTime(origin) &&
      origin >= c.at &&
      origin <= t &&
      l.debt <= c.principal + c.interest &&
      (b.season === undefined || b.season === true) &&
      b.portion === installment(c.principal + c.interest, b.season ? c.at : undefined) &&
      validTime(b.next) &&
      b.next > t &&
      b.next <= t + week + billHour &&
      b.next >= firstBill(origin) &&
      (b.next - firstBill(origin)) % week === 0 &&
      validTime(b.arrears) &&
      b.arrears <= l.debt &&
      validTime(b.retry) &&
      (!b.arrears || (b.retry > t && b.retry <= t + day))
    )
  }

  const api = Object.freeze({
    network,
    create,
    post,
    earn,
    settle,
    underwrite,
    quote,
    amounts,
    interest,
    borrow,
    repay,
    nextBill,
    firstBill,
    installment,
    mobile,
    withdrawable,
    principal,
    weeksLeft,
    valid,
    intact,
    retry,
    restore,
  })
  return api
}
export type LedgerApi = ReturnType<typeof createLedger>

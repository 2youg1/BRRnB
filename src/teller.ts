import * as Schema from 'effect/Schema'
import { reject, assertRule } from './rejection.ts'
import { D } from './calendar.ts'
import type { BenefitsApi } from './benefits'
import type { SeedApi } from './state'
import type { Account, LedgerApi } from './ledger'
import type { PurseApi, PurseState, PaymentActions, Tender } from './purse'

const deskKinds = Schema.Literals(['atm', 'loan', 'pay', 'bill', 'civic'])
const isDeskKind = Schema.is(deskKinds)
type Kind = typeof deskKinds.Type | 'draw' | 'deposit'
type Base = { kind: Kind; zone: number; at: number; amount: number }
type Receipt = Base & { stage: 'stub' | 'card'; entry: number }
type Active = Base & {
  entry?: never
  stage: 'slot' | 'key' | 'ticket' | 'sort' | 'crease' | 'verify' | 'cash' | 'desk' | 'signed' | 'sealed'
  digits: string
  method: Tender
  flat: boolean
  matched: boolean
  pack: number[]
  tray: number[]
  coins: boolean
  scanned: boolean
  lifted?: number
}
export type TellerShift = Receipt | Active
export type CashPacket = { pieces?: number[]; packet?: number[] }
interface State extends PurseState {
  l: Omit<Account, 'entries'> & { entries: (Account['entries'][number] & CashPacket)[] }
  tellerShift?: TellerShift
}
type ContractActions = Pick<PaymentActions, 'assert' | 'note'> & { index: (value: unknown) => number }
type Actions = ContractActions & Parameters<BenefitsApi['act']>[2]
type Dependencies = {
  W: { service(s: State, z: number, start: number, finish: number): boolean; weather(s: State): { temp: number } }
  WorldSeed: SeedApi
  Benefits: {
    status(s: State): { balance: number; unpaid: number[] }
    monthly: number
    act(s: State, k: 'desk', api: Actions): void
    counterTime(s: State): number
  }
  Solvency: { freeze(s: State): string }
  Garage: { arrears(s: State): number }
  Ledger: LedgerApi
  Purse: PurseApi
}

export function createTeller(deps: Dependencies) {
  const notes = [10000, 5000, 2000, 1000]
  const denominations = [20, 50, 100, 300]
  const labels = {
    loan: '周转借款',
    pay: '提前结清',
    bill: '补扣欠付',
    civic: '专项扣除',
    draw: '取现',
    deposit: '存现',
  }
  const open = (s: State) => deps.W.service(s, 3, 9, 17)
  const machine = (p: TellerShift) => ['atm', 'draw', 'deposit'].includes(p?.kind)
  const done = (p: TellerShift): p is Receipt => p && ['stub', 'card'].includes(p.stage)
  const total = (counts: number[]) => counts.reduce((v, n, i) => v + n * notes[i], 0)
  const blank = () => [0, 0, 0, 0]
  const validCounts = (counts: number[] | undefined): counts is number[] =>
    Array.isArray(counts) &&
    counts.length === notes.length &&
    counts.every((n) => Number.isSafeInteger(n) && n >= 0) &&
    Number.isSafeInteger(total(counts))
  function packet(cents: number) {
    return notes.map((n) => {
      const count = Math.floor(cents / n)
      cents -= count * n
      return count
    })
  }
  function pocket(s: State) {
    let i = s.l.entries.length - 1
    while (i >= 0 && !s.l.entries[i].notes) i--
    const last = s.l.entries[i]
    return last?.packet &&
      validCounts(last.packet) &&
      total(last.packet) === deps.Purse.notes(s) - (deps.Purse.notes(s) % 1000)
      ? last.packet.slice()
      : packet(deps.Purse.notes(s))
  }
  function receive(s: State, label: string, pieces: number[]) {
    if (!validCounts(pieces) || !total(pieces)) reject('再核对一次钞票面额。')
    const packet = pocket(s).map((n, i) => n + pieces[i])
    deps.Purse.pay(s, label, -total(pieces) / 100)
    Object.assign(s.l.entries[s.l.entries.length - 1], { packet, pieces: pieces.slice() })
  }
  function number(s: State) {
    const base = (s.tellerShift?.at ?? s.t) + s.loc + (s.tellerShift?.entry ?? s.l.entries.length)
    const n = (deps.WorldSeed.at(s.seed, base, 'teller') % 899) + 100
    return { id: 'A' + n, window: 1 + (n % 2), n }
  }
  function issue(s: State, kind: string) {
    if (kind === 'civic') return deps.Benefits.status(s).balance ? '' : '专项扣除都齐了。'
    if (['atm', 'draw', 'deposit'].includes(kind)) return s.loaded ? '先把货送完。' : ''
    if (!open(s)) return '周转柜在新湾总行，早九点到下午五点。'
    if (kind === 'loan')
      return deps.Garage.arrears(s)
        ? '到期车款未缴清，周转额度暂停。'
        : deps.Solvency.freeze(s) || deps.Ledger.quote(s.l, s.t).reason
    if (kind === 'bill') return s.l.bill?.arrears ? '' : '这期没有欠付。'
    if (kind === 'pay') return s.l.debt ? '' : '没有未结的周转款。'
    return '没有这项业务。'
  }
  function cashIssue(s: State, kind: string, cents: number) {
    const gate = deps.Purse.cashpoint(s)
    if (s.loaded) return '先把货送完。'
    if (!denominations.includes(cents / 100)) return '只收 20、50、100 或 300 元整。'
    if (kind === 'draw' && cents + gate.fee * 100 > deps.Ledger.withdrawable(s.l))
      return s.l.bill?.arrears ? '本期有欠付，暂停取现。' : '可取余额不足，未偿本金不能取现。'
    if (kind === 'deposit' && cents > deps.Purse.notes(s)) return '钱包里的现钞不够。'
    return ''
  }
  function due(s: State, kind: string) {
    if (kind === 'civic') return deps.Benefits.monthly * 100
    if (kind === 'pay') return s.l.debt
    if (kind === 'bill') return s.l.bill?.arrears ?? 0
    return 0
  }
  function term(s: State, p: Active) {
    if (p.kind === 'loan') {
      const fee = deps.Ledger.interest(p.amount, deps.Ledger.quote(s.l, s.t).rate ?? 0)
      return {
        at: deps.Ledger.firstBill(s.t),
        amount: deps.Ledger.installment(p.amount + fee, s.t),
        fee,
        label: '首期',
      }
    }
    if (p.kind === 'civic')
      return { at: deps.Benefits.status(s).unpaid[0], amount: p.amount, fee: 0, label: '账期' }
    const bill = deps.Ledger.nextBill(s.l)
    assertRule(bill)
    return {
      at: bill.due,
      amount: p.kind === 'bill' ? bill.arrears : bill.amount,
      fee: 0,
      label: p.kind === 'bill' ? '补扣' : '下期',
    }
  }
  function slips(s: State, p: Active) {
    const { at, amount } = term(s, p)
    const n = number(s).n
    const other = p.kind === 'loan' ? deps.Ledger.amounts(s.l, s.t).find((other) => other !== p.amount) : 0
    const alternate = other ? term(s, { ...p, amount: other }).amount : 0
    const list = [
      { at, amount },
      { at: at + (p.kind === 'civic' ? 1 : 7) * D, amount },
      { at, amount: alternate || amount + ((n % 9) + 1) * 100 },
    ]
    const k = n % 3
    return list.slice(k).concat(list.slice(0, k))
  }
  function paper(s: State, p: Active) {
    if (p.kind === 'draw' || p.kind === 'deposit') return p.amount
    if (p.kind === 'loan' || p.kind === 'bill') return 0
    return deps.Purse.paperPart({ ...s, tender: p.method }, p.amount)
  }
  function count(s: State, p: Active) {
    const cash = paper(s, p)
    const usingCoins = cash > Math.floor(deps.Purse.notes(s) / 1000) * 1000 && p.kind !== 'draw'
    const picked = total(p.tray) + (p.coins ? deps.Purse.notes(s) % 1000 : 0)
    const target = usingCoins ? deps.Purse.notes(s) : Math.ceil(cash / 1000) * 1000
    const online = p.kind === 'loan' ? 0 : p.amount - cash
    return { cash, target, usingCoins, picked, change: target - cash, online }
  }
  function authorize(s: State, p: Active) {
    if (p.kind === 'loan') return ''
    if (s.l.cash < p.amount) return '余额不足，待结工钱还没到账。'
    if (p.kind === 'bill') return deps.Purse.digital(s) < p.amount ? '电子余额不足以补扣。' : ''
    if (count(s, p).online && !deps.Purse.chargeable(s)) return '付款码没亮，现金也不够。'
    return ''
  }
  function reserve(s: State, p: Active) {
    return p.kind === 'draw' ? [3, 6, 15, 30] : p.pack
  }
  function resetTray(s: State, p: Active) {
    p.pack = p.kind === 'draw' ? blank() : pocket(s)
    p.tray = blank()
    p.coins = false
    p.scanned = false
  }
  function move(s: State, p: Active, a: string, b: string, api: Actions) {
    const i = api.index(b)
    api.assert(i >= 0 && i < notes.length)
    const left = reserve(s, p)[i] - p.tray[i]
    if (a === 'pull') {
      api.assert(p.tray[i] > 0, '这一格没有钞票。')
      p.tray[i]--
    } else if (a === 'split') {
      api.assert(p.kind !== 'draw' && i < 3 && left > 0, '没剩可以找开的整钞。')
      p.pack[i]--
      p.pack[i + 1] += 2
      if (i === 1) p.pack[3]++
    } else {
      api.assert(left > 0, '这格空了，先换开大票。')
      api.assert(total(p.tray) + notes[i] <= Math.max(40000, p.amount + 10000), '钞槽装满了。')
      p.tray[i]++
    }
  }
  const folded = (s: State, p: Active) =>
    p.kind === 'deposit' && (number(s).n % 3 !== 0 || deps.W.weather(s).temp < 1)
  function post(s: State, p: Active, api: Actions) {
    const entry = s.l.entries.length
    const { kind, amount, at, zone } = p
    const reason = issue(s, kind)
    api.assert(!reason, reason)
    if (machine(p)) {
      const why = cashIssue(s, kind, amount)
      api.assert(!why, why)
      api.assert(total(p.tray) === amount)
      const add = kind === 'draw' ? 1 : -1
      const stack = (add === 1 ? pocket(s) : p.pack).map((n, i) => n + add * p.tray[i])
      deps.Purse.transfer(s, kind, amount / 100, api)
      Object.assign(s.l.entries[entry], { packet: stack, pieces: p.tray.slice() })
    } else {
      const why = authorize(s, p)
      api.assert(!why, why)
      const method = s.tender
      s.tender = p.method
      if (kind === 'civic') deps.Benefits.act(s, 'desk', api)
      else if (kind === 'bill') deps.Purse.retry(s, api)
      else contract(s, kind === 'loan' ? 'borrow' : 'repay', false, amount / 100, api)
      if (method === undefined) delete s.tender
      else s.tender = method
    }
    s.tellerShift = { zone, at, stage: 'stub', kind, amount, entry }
  }
  function contract(
    s: State,
    cmd: string,
    remote: boolean,
    b: number | string | null | undefined,
    api: ContractActions
  ) {
    const { assert, note } = api
    if (cmd === 'borrow') {
      const why = deps.Garage.arrears(s)
        ? '到期车款未缴清，周转额度暂停。'
        : deps.Solvency.freeze(s) || deps.Ledger.quote(s.l, s.t).reason
      assert(!why, why)
      const principal = b == null ? deps.Ledger.quote(s.l, s.t).available : api.index(b) * 100
      assert(deps.Ledger.amounts(s.l, s.t).includes(principal), '本期没有这个档位。')
      assert(deps.Ledger.borrow(s.l, 'loan' + ++s.seq, principal, s.t), '本次未能放款。')
    } else {
      const { paper: paid, channel } = deps.Purse.tender(s, s.l.debt, remote, true)
      assert(deps.Ledger.repay(s.l, 'paid' + ++s.seq, s.t, paid, channel), '余额不足，未能结清。')
    }
    note(s, '泽行回单', cmd === 'borrow' ? '周转款已入账。' : '本笔借款已结清。')
  }
  function fan(p: Active) {
    const all = p.tray.flatMap((n, i) => Array<number>(n).fill(i))
    const remaining = all.slice(p.lifted || 0)
    return {
      visible: remaining.slice(0, 5),
      count: remaining.length,
      left: remaining.reduce((n, i) => n + notes[i], 0),
    }
  }
  function terminal(s: State, p: Active, a: string, b: string, api: Actions) {
    const { assert } = api
    if (p.stage === 'slot' && a === 'insert') p.stage = 'key'
    else if (p.stage === 'key') {
      if (a === 'mode') {
        assertRule(b === 'draw' || b === 'deposit')
        p.kind = b
        p.digits = ''
        resetTray(s, p)
      } else {
        assert(p.kind !== 'atm', '先选存现或取现。')
        if (a === 'digit') {
          assert(
            typeof b === 'string' && /^[0-9]$/.test(b) && p.digits.length < 3 && (b !== '0' || p.digits),
            '按退格改金额。'
          )
          p.digits += b
        } else if (a === 'erase') p.digits = p.digits.slice(0, -1)
        else {
          assert(a === 'enter')
          const amount = Number(p.digits) * 100
          const why = cashIssue(s, p.kind, amount)
          assert(!why, why)
          p.amount = amount
          p.stage = 'sort'
        }
      }
    } else if (p.stage === 'sort') {
      if (['push', 'pull', 'split'].includes(a)) move(s, p, a, b, api)
      else if (a === 'edit') {
        p.amount = 0
        p.digits = ''
        p.flat = false
        resetTray(s, p)
        p.stage = 'key'
      } else {
        assert(a === 'feed')
        const delta = p.amount - total(p.tray)
        assert(!delta, delta > 0 ? '还差 ¥' + delta / 100 + '。' : '多了 ¥' + -delta / 100 + '，点钞槽把票取回。')
        p.stage = !p.flat && folded(s, p) ? 'crease' : 'verify'
      }
    } else if (p.stage === 'crease' && a === 'flatten') {
      p.flat = true
      p.stage = 'sort'
    } else if (p.stage === 'verify' && a === 'edit') p.stage = 'sort'
    else if (p.stage === 'verify' && a === 'release' && p.kind === 'draw') {
      p.stage = 'cash'
      p.lifted = 0
    } else if (p.stage === 'cash' && a === 'cash') {
      const fanout = fan(p)
      const take = b == null || b === '' ? 1 : api.index(b)
      assert(take >= 1 && take <= fanout.visible.length, '夹口没有这么多张。')
      p.lifted = (p.lifted || 0) + take
      if (take === fanout.count) post(s, p, api)
    } else if (p.stage === 'verify' && p.kind === 'deposit' && a === 'book') post(s, p, api)
    else assert(false, '请核对机上的指示。')
  }
  function desk(s: State, p: Active, a: string, b: string, api: Actions) {
    const { assert } = api
    if (p.stage === 'ticket') {
      assert(a === 'window' && api.index(b) === number(s).window, '叫的不是这张号。看看另一扇窗。')
      p.stage = 'desk'
    } else if (p.stage === 'signed' || p.stage === 'sealed') {
      if (a === 'amend') p.stage = 'desk'
      else if (p.stage === 'signed') {
        assert(a === 'stamp', '在两联骑缝处盖好铜雀核对章。')
        p.stage = 'sealed'
      } else {
        assert(a === 'lodge', '把双联单递进槽里。')
        post(s, p, api)
      }
    } else if (p.kind === 'loan' && a === 'amount') {
      const amount = api.index(b) * 100
      assert(deps.Ledger.amounts(s.l, s.t).includes(amount), '本期没有这个档位。')
      p.amount = amount
      p.matched = false
    } else if (a === 'method' && ['pay', 'civic'].includes(p.kind)) {
      p.method = p.method === 'paper' ? 'mobile' : 'paper'
      resetTray(s, p)
    } else {
      assert(p.amount, '先把要借的金额圈上。')
      if (a === 'match') {
        const pick = slips(s, p)[api.index(b)]
        const q = term(s, p)
        assert(pick && pick.at === q.at, '这联的日期不对。对照存折上的' + q.label + '日。')
        assert(pick.amount === q.amount, '对上了日期，金额没对上。')
        p.matched = true
        return
      }
      assert(p.matched, '先把日期和金额相符的账单联夹到存折上。')
      const why = authorize(s, p)
      assert(!why, why)
      const c = count(s, p)
      if (['push', 'pull', 'split', 'coins'].includes(a)) {
        assert(c.cash && !p.scanned, '不用交现金。')
        if (a === 'coins') {
          assert(c.usingCoins && deps.Purse.notes(s) % 1000)
          p.coins = !p.coins
        } else move(s, p, a, b, api)
      } else if (a === 'scan') {
        assert(!p.scanned && c.online, '这张联不用再刷了。')
        assert(c.picked === c.target, '先把现金点清。')
        p.scanned = true
      } else {
        assert(a === 'sign')
        assert(c.picked === c.target, c.picked < c.target ? '现金没点够。' : '多点了，取回一张。')
        assert(!c.online || p.scanned, p.kind === 'bill' ? '先刷银行卡。' : '先亮付款码。')
        p.stage = 'signed'
      }
    }
  }
  function act(s: State, a: string, b: string, api: Actions) {
    const p = s.tellerShift
    const { assert } = api
    if (!p) {
      assertRule(a === 'number' && isDeskKind(b), '先去大厅取号，或到自助机插卡。')
      const why = issue(s, b)
      assert(!why, why)
      const shift: Active = {
        pack: blank(),
        tray: blank(),
        coins: false,
        scanned: false,
        zone: s.loc,
        at: s.t,
        kind: b,
        stage: b === 'atm' ? 'slot' : 'ticket',
        amount: due(s, b),
        digits: '',
        method: s.tender || 'mobile',
        flat: false,
        matched: false,
      }
      resetTray(s, shift)
      s.tellerShift = shift
      return
    }
    assert(p.zone === s.loc)
    if (done(p)) {
      if (p.stage === 'stub' && a === 'tear') {
        if (machine(p)) p.stage = 'card'
        else delete s.tellerShift
      } else if (p.stage === 'card' && a === 'take') delete s.tellerShift
      else assert(false, '别忘了拿回单和卡。')
    } else if (a === 'leave' || a === 'cancel') delete s.tellerShift
    else if (machine(p)) terminal(s, p, a, b, api)
    else desk(s, p, a, b, api)
  }
  function receipt(s: State, p: Receipt) {
    const row = s.l.entries[p.entry]
    const duration = machine(p)
      ? deps.Purse.cashpoint(s).time
      : p.kind === 'civic'
        ? deps.Benefits.counterTime(s)
        : 0
    if (
      s.t !== p.at + duration * 60 ||
      !row ||
      row.at !== p.at ||
      !Number.isSafeInteger(p.entry) ||
      p.entry < 0 ||
      (p.stage === 'card' && !machine(p))
    )
      return false
    if (p.kind === 'draw' || p.kind === 'deposit') {
      const cashAt = s.l.entries
        .slice(p.entry + 1)
        .reduce((amount, row) => amount - (row.notes || 0), deps.Purse.notes(s))
      return (
        denominations.includes(p.amount / 100) &&
        row.channel === 'card' &&
        row.notes === (p.kind === 'draw' ? p.amount : -p.amount) &&
        row.amount === -deps.Purse.cashpoint(s).fee * 100 &&
        validCounts(row.pieces) &&
        total(row.pieces) === p.amount &&
        validCounts(row.packet) &&
        total(row.packet) === cashAt - (cashAt % 1000)
      )
    }
    if (p.kind === 'civic')
      return row.id.startsWith('city/') && -row.amount === p.amount && p.amount === deps.Benefits.monthly * 100
    if (!open(s)) return false
    if (p.kind === 'loan')
      return row.label === '周转借款' && row.amount === p.amount && row.id === s.l.contract?.id
    if (p.kind === 'pay') return row.label === '结清借款' && !s.l.debt && -row.amount === p.amount
    return p.kind === 'bill' && row.id.endsWith('/manual') && row.kind === 'deduction' && -row.amount === p.amount
  }
  const fields = new Set([
    'zone',
    'at',
    'kind',
    'stage',
    'amount',
    'digits',
    'method',
    'flat',
    'matched',
    'pack',
    'tray',
    'coins',
    'scanned',
    'lifted',
  ])
  function valid(s: State) {
    const p = s.tellerShift
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.prologue ||
      s.bench ||
      s.shift ||
      s.journey ||
      s.vendor?.shift ||
      s.inside ||
      p.zone !== s.loc ||
      !Number.isSafeInteger(p.at) ||
      p.at < 0 ||
      p.at > s.t ||
      !Number.isSafeInteger(p.amount) ||
      p.amount < 0
    )
      return false
    if (done(p)) return Object.keys(p).length === 6 && receipt(s, p)
    if (p.stage === 'cash') {
      if (
        p.lifted === undefined ||
        !Number.isInteger(p.lifted) ||
        p.lifted < 0 ||
        !validCounts(p.tray) ||
        p.lifted >= p.tray.reduce((a, b) => a + b, 0)
      )
        return false
    } else if (p.lifted !== undefined) return false
    if (
      Object.keys(p).some((k) => !fields.has(k)) ||
      p.at !== s.t ||
      issue(s, p.kind) ||
      !validCounts(p.pack) ||
      !validCounts(p.tray) ||
      !['paper', 'mobile'].includes(p.method) ||
      typeof p.digits !== 'string' ||
      !/^(?:[1-9]\d{0,2})?$/.test(p.digits) ||
      ![p.coins, p.scanned, p.matched, p.flat].every((k) => typeof k === 'boolean') ||
      total(p.pack) !== (p.kind === 'draw' ? 0 : deps.Purse.notes(s) - (deps.Purse.notes(s) % 1000)) ||
      p.tray.some((n, i) => n > reserve(s, p)[i]) ||
      total(p.tray) > Math.max(40000, p.amount + 10000)
    )
      return false
    if (machine(p)) {
      if (p.scanned || p.coins || p.matched || (p.flat && !folded(s, p))) return false
      if (p.stage === 'slot' || p.stage === 'key')
        return !p.amount && !p.flat && !total(p.tray) && (p.kind === 'atm' ? !p.digits : p.stage === 'key')
      if (p.kind === 'atm' || p.amount !== +p.digits * 100 || cashIssue(s, p.kind, p.amount)) return false
      if (p.stage === 'sort') return true
      return (
        total(p.tray) === p.amount &&
        (p.stage === 'crease'
          ? !p.flat && folded(s, p)
          : (p.stage === 'verify' || (p.stage === 'cash' && p.kind === 'draw')) && (p.flat || !folded(s, p)))
      )
    }
    if (
      p.flat ||
      p.digits ||
      !['ticket', 'desk', 'signed', 'sealed'].includes(p.stage) ||
      (p.kind === 'loan'
        ? p.amount && !deps.Ledger.amounts(s.l, s.t).includes(p.amount)
        : due(s, p.kind) !== p.amount)
    )
      return false
    if (p.stage === 'ticket' && (p.matched || (p.kind === 'loan' && p.amount))) return false
    const c = count(s, p)
    if (
      (p.matched && !p.amount) ||
      (!p.matched && (c.picked || p.scanned)) ||
      (!c.cash && c.picked) ||
      (p.coins && !c.usingCoins) ||
      (p.scanned && (!c.online || c.picked !== c.target))
    )
      return false
    return (
      !['signed', 'sealed'].includes(p.stage) ||
      (p.matched && !authorize(s, p) && c.picked === c.target && (!c.online || p.scanned))
    )
  }
  return Object.freeze({
    act,
    valid,
    open,
    number,
    term,
    slips,
    issue,
    cashIssue,
    receive,
    notes,
    denominations,
    labels,
    fan,
    contract,
    count,
    authorize,
    reserve,
    total,
    machine,
    done,
  })
}
export type TellerApi = ReturnType<typeof createTeller>

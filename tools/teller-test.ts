import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as bank from './teller-service.ts'
import * as salvageService from './salvage-service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { required, restored as restoreSave, jsonCopy as copy, rawStep } from './service.ts'

const { Benefits, Purse, Supply } = runtime
const { W } = runtime
const { Teller: R, Ledger: L } = runtime
const { D, H } = W
function branch(t = 12 * H, loc = 3, savings = 680): State {
  const s = W.step(W.create(2030, 'start', false, { savings, months: 0 }), 'leave').s
  Object.assign(s, { t, loc, lastRest: t, lastMeal: t, schedule: [], pressureTable: [] })
  Supply.tick(s)
  assert.ok(W.validSave(s))
  return s
}
function go(s: State, ...args: Command) {
  const before = copy(s)
  const r = W.step(s, ...args)
  const mark = JSON.stringify([W.when(s.t), s.loc, ...args, r.error || r.s.failure])
  assert.equal(r.error, undefined, mark)
  assert.deepEqual(copy(s), before)
  assert.ok(W.validSave(copy(r.s)), mark)
  const recovered = restoreSave(copy(r.s))
  assert.deepEqual(copy(recovered), copy(r.s), mark)
  assert.deepEqual(copy(W.step(restoreSave(before), ...args)), copy(r), mark)
  return recovered
}
const tap = (s: State, ...args: [string, (string | number)?]) => go(s, 'teller', ...args)
function reject(s: State, ...args: unknown[]) {
  const before = copy(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|Cannot read|is not a function/)
  assert.equal(r.s, s)
  assert.deepEqual(copy(s), before)
  assert.deepEqual(r.events, [])
  return r.error
}
const deny = (s: State, ...args: [string, (string | number)?]) => reject(s, 'teller', ...args)
function drive(s: State, ...args: Command) {
  for (let n = 0; n < 150; n++) {
    s = go(s, ...bank.command(s, ...args))
    if (!s.tellerShift || s.mode === 'end') return s
  }
  assert.fail('没有收回银行卡')
}
function active(s: State) {
  const shift = required(s.tellerShift)
  assert('pack' in shift)
  return shift
}
function digits(s: State, mode: string, text: string) {
  let next = s
  for (const args of [
    ['number', 'atm'],
    ['insert'],
    ['mode', mode],
    ...[...text].map((c) => ['digit', c] as const),
  ] as const)
    next = args.length === 1 ? tap(next, args[0]) : tap(next, args[0], args[1])
  return next
}
function secondhand() {
  const start = go(go(W.create(2030), 'take', 'tool'), 'leave')
  start.loc = 4
  const sold = salvageService.visit(start, 'tool', 'tool', go)
  const bill = sold.l.entries.at(-1)
  assert.ok(bill != null)
  assert.equal(bill.amount, 9000)
  assert.deepEqual(bill.pieces, [0, 0, 0, 9])
  assert.equal(sold.l.cash, start.l.cash + 9000)
  assert.ok(start.l.notes != null)
  assert.equal(sold.l.notes, start.l.notes + 9000)
  assert.equal(sold.items.tool, undefined)
  const opened = tap(digits(sold, 'deposit', '50'), 'enter')
  assert.ok(opened.tellerShift != null)
  assert.deepEqual(active(opened).pack, [1, 0, 0, 9])
  deny(opened, 'push', 1)
  let s = opened
  for (let i = 0; i < 5; i++) s = tap(s, 'push', 3)
  s = tap(s, 'feed')
  if (required(s.tellerShift).stage === 'crease') s = tap(tap(s, 'flatten'), 'feed')
  s = tap(s, 'book')
  deny(s, 'book')
  const done = tap(tap(s, 'tear'), 'take')
  assert.equal(done.l.notes, start.l.notes + 4000)
  assert.deepEqual(required(done.l.entries.findLast((e) => e.notes)).packet, [1, 0, 0, 4])
  assert.equal(done.l.cash, sold.l.cash - Purse.cashpoint(sold).fee * 100)
}
secondhand()
function invalid(s: State, diff: object) {
  assert.equal(
    W.validSave(copy({ ...s, tellerShift: { ...s.tellerShift, ...diff } })),
    false,
    JSON.stringify(diff)
  )
}
function counters() {
  const base = branch()
  for (const a of [
    ['borrow', 'desk'],
    ['borrow', 'local'],
    ['repay', 'desk'],
    ['wallet', 'draw', '20'],
    ['wallet', 'deposit', 20],
    ['civic', 'desk'],
    ['borrow', 'app'],
    ['teller', 'lodge'],
    ['teller', 'cash'],
  ])
    reject(base, ...a)
  for (const t of [D + 9 * H - 1, D + 17 * H]) assert.match(deny(branch(t), 'number', 'loan'), /新湾/)
  for (const t of [D + 9 * H, D + 17 * H - 1])
    assert.equal(required(tap(branch(t), 'number', 'loan').tellerShift).stage, 'ticket')
  deny(branch(14 * H, 2), 'number', 'loan')
  const black = branch()
  black.p.charge = 0
  const ticket = tap(black, 'number', 'loan')
  const n = R.number(ticket)
  deny(ticket, 'window', 3 - n.window)
  reject(ticket, 'travel', 2)
  reject(ticket, 'wallet', 'bill')
  reject(ticket, 'wait', 30)
  deny(ticket, 'sign')
  invalid(ticket, { zone: 1 })
  invalid(ticket, { at: ticket.t - 1 })
  invalid(ticket, { matched: true })
  const desk = tap(ticket, 'window', n.window)
  deny(desk, 'amount', 123)
  const pending = tap(desk, 'amount', 100)
  deny(pending, 'sign')
  assert.ok(pending.tellerShift != null)
  const q = R.term(pending, active(pending))
  assert.equal(q.fee, 525)
  assert.equal(q.amount, 1316)
  const candidates = R.slips(pending, active(pending))
  for (const [i, d] of candidates.entries()) if (d.at !== q.at || d.amount !== q.amount) deny(pending, 'match', i)
  const matched = go(pending, ...bank.command(pending, 'borrow', 'desk', 100))
  assert.ok(matched.tellerShift != null)
  assert.ok(active(matched).matched)
  assert.equal(active(tap(matched, 'amount', 200)).matched, false)
  const signed = tap(matched, 'sign')
  assert.equal(signed.l.debt, 0)
  assert.equal(required(tap(signed, 'amend').tellerShift).stage, 'desk')
  assert.deepEqual(tap(signed, 'cancel').l, black.l)
  deny(signed, 'lodge')
  const sealed = tap(signed, 'stamp')
  deny(sealed, 'stamp')
  const loan = tap(sealed, 'lodge')
  assert.equal(loan.l.debt, 10525)
  assert.equal(loan.l.cash - black.l.cash, 10000)
  assert.equal(L.withdrawable(loan.l), Purse.digital(black))
  assert.equal(loan.p.charge, 0)
  deny(loan, 'lodge')
  deny(loan, 'cancel')
  invalid(loan, { entry: 0 })
  const clear = tap(loan, 'tear')
  deny(clear, 'tear')
  deny(clear, 'number', 'loan')
  const short = bank.play(clear, 'repay', 'desk')
  assert.ok(short.error != null)
  assert.match(short.error, /付款码/)
  const notes = drive(clear, 'wallet', 'draw', 20)
  const paid = drive(notes, 'repay', 'desk')
  assert.equal(paid.l.debt, 0)
  assert.equal(paid.l.cash, black.l.cash - 525)
  assert.equal(paid.l.notes, 1475)
  assert.equal(required(paid.l.entries.at(-1)).channel, 'paper')
  assert.match(deny(paid, 'number', 'loan'), /本日/)
}
function machines() {
  const start = branch(23 * H + 58 * 60, 1)
  const fee = Purse.cashpoint(start)
  assert.equal(fee.fee, 3)
  const bad = digits(start, 'draw', '205')
  assert.match(deny(bad, 'enter'), /20/)
  const set = tap(tap(bad, 'erase'), 'enter')
  deny(set, 'feed')
  invalid(set, { tray: [1, -1, 0, 0] })
  invalid(set, { amount: 30000 })
  invalid(set, { stage: 'cash' })
  const excess = tap(set, 'push', 0)
  assert.match(deny(excess, 'feed'), /多了/)
  const sorted = tap(tap(excess, 'pull', 0), 'push', 2)
  const verified = tap(sorted, 'feed')
  const cash = tap(verified, 'release')
  assert.equal(cash.l.notes, start.l.notes)
  assert.equal(tap(cash, 'cancel').l.cash, start.l.cash)
  const done = tap(cash, 'cash')
  assert.equal(done.l.cash, start.l.cash - 300)
  assert.equal(done.t, start.t + 35 * 60)
  assert.ok(start.l.notes != null)
  assert.equal(done.l.notes, start.l.notes + 2000)
  assert.deepEqual(required(done.l.entries.at(-1)).pieces, [0, 0, 1, 0])
  deny(done, 'cash')
  const card = tap(done, 'tear')
  deny(card, 'tear')
  const home = tap(card, 'take')
  assert.equal(home.tellerShift, undefined)
  const inBank = tap(digits(home, 'deposit', '50'), 'enter')
  assert.ok(inBank.tellerShift != null)
  assert.deepEqual(active(inBank).pack, [1, 0, 1, 0])
  const split = tap(inBank, 'split', 0)
  assert.ok(split.tellerShift != null)
  assert.deepEqual(active(split).pack, [0, 2, 1, 0])
  deny(split, 'split', 0)
  const inserted = tap(split, 'push', 1)
  const seen = tap(inserted, 'feed')
  if (required(seen.tellerShift).stage === 'crease') {
    deny(seen, 'book')
    assert.equal(required(tap(seen, 'flatten').tellerShift).stage, 'sort')
  }
  const paid = drive(seen, 'wallet', 'deposit', 50)
  assert.equal(paid.l.cash, start.l.cash - 600)
  assert.equal(paid.l.notes, start.l.notes - 3000)
  assert.equal(paid.t, start.t + 70 * 60)
  const no = branch(10 * H, 1, 123)
  const exact = drive(no, 'wallet', 'draw', 20)
  assert.equal(Purse.digital(exact), 0)
  assert.ok(L.post(no.l, 'small', '一分', -1, no.t))
  assert.match(deny(digits(no, 'draw', '20'), 'enter'), /可取余额不足/)
  const january = branch(28 * D - 120)
  const signed = go(january, 'civic', 'auto')
  assert.ok(Benefits.status(signed).balance)
  const final = branch(W.end - 181)
  deny(final, 'number', 'loan')
  const ended = drive(final, 'wallet', 'deposit', 100)
  assert.equal(ended.mode, 'end')
  assert.ok(!ended.tellerShift)
}
function fan() {
  const start = branch()
  let s = tap(digits(start, 'draw', '50'), 'enter')
  for (const i of [2, 2, 3]) s = tap(s, 'push', i)
  s = tap(tap(s, 'feed'), 'release')
  assert.ok(s.tellerShift != null)
  assert.deepEqual(R.fan(active(s)), { visible: [2, 2, 3], count: 3, left: 5000 })
  deny(s, 'cash', 4)
  invalid(s, { lifted: -1 })
  invalid(s, { lifted: 3 })
  const one = tap(s, 'cash', 1)
  assert.ok(one.tellerShift != null)
  assert.deepEqual(R.fan(active(one)), { visible: [2, 3], count: 2, left: 3000 })
  assert.deepEqual(one.l, start.l)
  assert.deepEqual(tap(one, 'cancel').l, start.l)
  const paid = tap(one, 'cash', 2)
  assert.deepEqual(required(paid.l.entries.at(-1)).pieces, [0, 0, 2, 1])
  const bad = copy(paid)
  required(required(bad.l.entries.at(-1)).packet)[0]++
  assert.ok(!W.validSave(bad))
  assert.ok(!W.validSave({ ...paid, t: paid.t + 1 }))
  deny(paid, 'cash', 2)
  s = tap(digits(start, 'draw', '300'), 'enter')
  for (let i = 0; i < 30; i++) s = tap(s, 'push', 3)
  s = tap(tap(s, 'feed'), 'release')
  for (let i = 30; i > 0; i -= 5) {
    assert.ok(s.tellerShift != null)
    const f = R.fan(active(s))
    assert.deepEqual(f, { visible: [3, 3, 3, 3, 3], count: i, left: i * 1000 })
    deny(s, 'cash', 6)
    assert.deepEqual(s.l, start.l)
    s = tap(s, 'cash', 5)
  }
  assert.ok(start.l.notes != null)
  assert.equal(s.l.notes, start.l.notes + 30000)
  assert.equal(s.l.entries.length, start.l.entries.length + 1)
  const backed = drive(s, 'wallet', 'draw', 300)
  assert.deepEqual(active(tap(digits(backed, 'deposit', '20'), 'enter')).pack, [1, 0, 0, 30])
}
function payday() {
  const base = drive(branch(), 'borrow', 'local', 100)
  const first = L.nextBill(base.l)
  assert.ok(first != null)
  base.t = first.due - 120
  base.lastMeal = base.lastRest = base.t
  Supply.tick(base)
  assert.ok(L.earn(base.l, 'port/1', '码头工钱', 4000, first.due))
  assert.ok(W.validSave(base))
  const count = base.l.entries.length
  const after = drive(base, 'wallet', 'deposit', 50)
  assert.equal(after.l.debt, base.l.debt - 1000 - first.amount)
  assert.equal(after.l.cash, base.l.cash + 4000 - 1000 - first.amount)
  assert.ok(base.l.notes != null)
  assert.equal(after.l.notes, base.l.notes - 5000)
  assert.equal(after.l.pending.length, 0)
  assert.deepEqual(
    after.l.entries.slice(count).map((r) => [r.at, r.amount]),
    [
      [base.t, 0],
      [required(first).due, 4000],
      [required(first).due, -1000],
      [required(first).due, -required(first).amount],
    ]
  )
}
function change() {
  const loan = drive(branch(), 'borrow', 'local', 100)
  loan.p.charge = 0
  assert.ok(L.post(loan.l, 'refund-change', '找回零钱', 765, loan.t, 765, 'paper'))
  let s = tap(loan, 'number', 'pay')
  s = tap(s, 'window', R.number(s).window)
  s = go(s, ...bank.command(s, 'repay', 'local'))
  assert.ok(s.tellerShift != null)
  const change = R.count(s, active(s))
  assert.equal(change.change, 240)
  assert.ok(change.usingCoins)
  s = tap(s, 'push', 0)
  deny(s, 'sign')
  deny(s, 'scan')
  const withCoins = tap(s, 'coins')
  assert.deepEqual(tap(withCoins, 'coins'), s)
  assert.ok(withCoins.tellerShift != null)
  assert.equal(R.count(withCoins, active(withCoins)).picked, 10765)
  const repaid = drive(withCoins, 'repay', 'desk')
  assert.equal(repaid.l.notes, 240)
  assert.equal(repaid.l.cash, loan.l.cash - 10525)
  assert.equal(repaid.l.debt, 0)
  assert.equal(repaid.p.charge, 0)
}
function channels() {
  const start = branch()
  const sub = go(start, 'subscribe', 'bank', 2)
  const off = copy(sub)
  off.phoneOff = true
  assert.match(reject(off, 'borrow', 'app', 100), /关机/)
  const dark = copy(sub)
  dark.p.charge = 0
  assert.match(reject(dark, 'borrow', 'app', 100), /电量/)
  const phone = go(sub, 'borrow', 'app', 100)
  assert.equal(phone.p.charge, sub.p.charge - 25)
  assert.equal(phone.l.debt, 10525)
  const online = go(phone, 'repay', 'app')
  assert.equal(online.l.notes, phone.l.notes)
  const failed = copy(phone)
  const next = L.nextBill(failed.l)
  assert.ok(L.post(failed.l, 'spend', '购物', -L.mobile(failed.l), failed.t))
  assert.ok(next != null)
  Object.assign(failed, { t: next.due + 4 * H, lastMeal: next.due, lastRest: next.due })
  L.settle(failed.l, failed.t)
  Supply.tick(failed)
  assert.equal(L.withdrawable(failed.l), 0)
  assert.ok(W.validSave(failed))
  const restored = drive(failed, 'wallet', 'deposit', 20)
  assert.equal(L.withdrawable(restored.l), 0)
  const cold = copy(restored)
  cold.p.charge = 0
  assert.match(reject(cold, 'wallet', 'bill'), /付款码/)
  const manual = drive(tap(cold, 'number', 'bill'), 'repay', 'desk')
  assert.ok(manual.l.bill != null)
  assert.equal(manual.l.bill.arrears, 0)
  assert.equal(manual.l.debt, 10525 - next.amount)
  assert.equal(manual.p.charge, 0)
  const retry = go(restored, 'wallet', 'bill')
  reject(retry, 'wallet', 'bill')
  assert.equal(retry.l.debt, manual.l.debt)
  const due = branch(28 * D + 2 * H, 1, 1000)
  const city = drive(due, 'civic', 'desk')
  assert.equal(city.t - due.t, 40 * 60)
  assert.equal(city.l.cash, 0)
  assert.equal(required(city.l.entries.at(-1)).channel, 'mix')
  assert.ok(Benefits.eligible(city))
}
counters()
machines()
fan()
payday()
change()
channels()
console.log('泽行 · 叫号、错联、点钞、签单、换钞、原路退钞、跨日、无电、到账、付清和续档通过')

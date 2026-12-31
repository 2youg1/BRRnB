import { required } from './service.ts'
import { jsonCopy } from './service.ts'
import winter from '../fixtures/winter.json' with { type: 'json' }
import { runtime } from './game.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as useRetailService from './retail-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { credit } = winter
const Ledger = runtime.Ledger
const day = 86400

void test('授信只读此前 21 个完整日的已结毛收入', () => {
  for (const row of credit.quotes) {
    const at = (row.day - 1) * day
    const l = Ledger.create()
    if (at) {
      Ledger.earn(l, 'old', '过期工资', 400000, at - 21 * day - 1)
      if (row.w21_yuan) Ledger.earn(l, 'wage', '工资', row.w21_yuan * 100, at - 21 * day)
    }
    Ledger.earn(l, 'current', '今天的工资', 100000, at)
    Ledger.earn(l, 'pending', '待收', 400000, at + day)
    Ledger.settle(l, at)
    Ledger.post(l, 'sale', '卖车款', 300000, at)
    const q = Ledger.underwrite(l, at + 3600)
    assert.equal(q.limit, row.limit_yuan * 100)
    assert.equal(q.rate, row.rate_bp)
    const offer = Ledger.quote(l, at + 3600)
    assert.equal(offer.available, Math.min(q.limit, offer.cap))
  }
})

void test('分笔扣款、到期当秒、重复投递、债务上限', () => {
  for (const row of credit.settlements) {
    let l = Ledger.create()
    l.maturity = credit.term_days * day
    l.debt = row.debt_fen
    for (const [offset, id, amount] of row.events) {
      assert.ok(typeof offset === 'number' && typeof id === 'string' && typeof amount === 'number')
      Ledger.earn(l, id, '工资', amount, offset * day)
      Ledger.settle(l, offset * day)
      l = jsonCopy(l)
    }
    assert.deepEqual([l.cash, l.debt], row.expected, row.id)
  }
})

void test('签约总息半分向上，结清次日恢复，逾期无滚息', () => {
  const l = Ledger.create(20000)
  assert.equal(Ledger.interest(200, 525), 11)
  assert.equal(Ledger.borrow(l, 'too-much', 60001, 0), false)
  assert.equal(Ledger.borrow(l, 'loan', 60000, 1), true)
  assert.equal(l.debt, 63150)
  assert.equal(Ledger.borrow(l, 'second', 5000, 1), false)
  assert.equal(required(l.contract).rate, 525)
  assert.equal(l.maturity, 28 * day + 1)
  assert.deepEqual(Ledger.nextBill(l), { due: 7 * day + 21600, amount: 7894, arrears: 0 })
  Ledger.earn(l, 'before', '日结', 12000, l.maturity - 1)
  Ledger.earn(l, 'on', '日结', 12000, l.maturity)
  const rows = Ledger.settle(l, 40 * day)
  assert.deepEqual(
    rows.map((e) => e.amount),
    [-7894, -7894, -7894, 12000, -3000, 12000, -4800, -7894, -7894]
  )
  assert.equal(l.debt, 55350 - 7894 * 5)
  assert.equal(required(l.contract).rate, 525)
  assert.equal(Ledger.repay(l, 'payoff', 40 * day), true)
  assert.equal(l.debt, 0)
  assert.equal(Ledger.quote(l, 41 * day - 1).available, 0)
  assert.ok(Ledger.quote(l, 41 * day).available > 0)
})

void test('无效交易、重复入账、同一应收的多次快进均不改账', () => {
  const l = Ledger.create(800)
  for (const amount of [-801, 0.5, Number.NaN, Infinity]) {
    assert.equal(Ledger.post(l, 'a', '收费', amount, 0), false)
  }
  assert.equal(Ledger.earn(l, 'a', '应收', 100, 10), true)
  assert.equal(Ledger.post(l, 'a', '重复', -10, 0), false)
  assert.equal(Ledger.earn(l, 'a', '重复', 100, 5), false)
  assert.deepEqual(Ledger.settle(l, 9), [])
  assert.equal(l.cash, 800)
  assert.equal(Ledger.settle(l, 10).length, 1)
  assert.deepEqual(Ledger.settle(l, 10), [])
  assert.equal(Ledger.earn(l, 'a', '重复', 100, 10), false)
  assert.equal(l.cash, 900)
})

void test('核对期初、现钞和电子余额，未到账与存取款不重复计入', () => {
  const l = Ledger.create()
  assert.ok(Ledger.post(l, 'savings', '随身存款', 30000, 0, 10000))
  assert.ok(Ledger.post(l, 'wallet2', '取现', -300, 60, 5000, 'card'))
  assert.ok(Ledger.post(l, 'pay3', '合付', -18000, 120, -15000, 'mix'))
  assert.ok(Ledger.post(l, 'refund/pay3', '退费', 18000, 180, 15000, 'mix'))
  assert.ok(Ledger.post(l, 'wallet5', '存款', 0, 240, -10000, 'card'))
  assert.ok(Ledger.earn(l, 'shift-1', '工资', 12000, day))
  assert.deepEqual([l.cash, l.notes, Ledger.mobile(l)], [29700, 5000, 24700])
  assert.ok(Ledger.intact(l, 5))
  assert.equal(Ledger.intact(l, 4), false)
  const short = structuredClone(l)
  Object.assign(short.entries[1], { notes: -5000 })
  Object.assign(short.entries[4], { notes: 0 })
  assert.equal(Ledger.intact(short, 5), false)
  assert.ok(Ledger.borrow(l, 'loan6', 10000, 300))
  Ledger.settle(l, day)
  assert.ok(Ledger.valid(l, day))
  assert.ok(Ledger.intact(l, 6))
  assert.equal(l.notes, 5000)
  const old = Ledger.create(4000)
  assert.ok(Ledger.post(old, 'pay1', '路费', -200, 0))
  assert.ok(Ledger.intact(old, 1))
})

void test('导入前拒绝缺笔、余额异常和下笔撞号，保留旧档及可继续付款的备用进度', () => {
  const { Slot, W } = runtime
  const { Purse } = runtime
  const key = 'shangnanze.2030.game.2'
  const memory = new Map<string, string>()
  const open = () =>
    Slot.open(() => ({
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, v),
      removeItem: (k) => memory.delete(k),
    }))
  const step = (s: State, ...cmd: Command) => {
    const result = useRetailService.play(s, ...cmd)
    assert.equal(result.error, undefined)
    const replay = Slot.read(Slot.exportText(result.s))
    assert.equal(replay.reason, '')
    return required(replay.state)
  }
  const before = step(W.create(2030), 'leave')
  const later = step(before, 'buy', 'gloves')
  const slot = open()
  assert.ok(slot.write(before))
  assert.ok(slot.write(later))
  const snapshot = new Map(memory)
  for (const change of [
    (s: State) => s.l.entries.pop(),
    (s: State) => s.l.cash++,
    (s: State) => s.l.notes!--,
    (s: State) => s.seq--,
    (s: State) => Ledger.earn(s.l, 'pay' + (s.seq + 1), '待收', 1, s.t + day),
  ]) {
    const broken = structuredClone(later)
    change(broken)
    assert.equal(Slot.read(Slot.exportText(broken)).state, null)
    assert.equal(slot.replaceImport(broken).ok, false)
    assert.deepEqual(memory, snapshot)
    assert.deepEqual(slot.value, later)
  }
  const old = structuredClone(before)
  delete old.l.notes
  for (const entry of old.l.entries) {
    Reflect.deleteProperty(entry, 'channel')
    Reflect.deleteProperty(entry, 'notes')
  }
  assert.equal(required(Slot.read(Slot.exportText(old)).state).l.notes, 0)
  assert.ok(Slot.read(Slot.exportText(W.create(2030, 'ice'))).state)
  const bad = structuredClone(later)
  bad.seq--
  memory.set(key, Slot.exportText(bad))
  const recovered = open()
  assert.deepEqual(recovered.value, before)
  const show = (v: string | number) => String(v)
  const ui = { act: show, row: show, note: show, label: show, line: show, cash: show }
  assert.match(Purse.view(recovered.value, ui), /电子余额/)
  assert.deepEqual(step(recovered.value, 'buy', 'gloves'), later)
})

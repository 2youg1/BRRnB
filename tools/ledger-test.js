'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { credit } = require('../fixtures/winter.json')
const Ledger = require('../game/ledger.js')
const day = 86400

test('授信只读此前 21 个完整日的已结毛收入', () => {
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

test('分笔扣款、到期当秒、重复投递、债务上限', () => {
  for (const row of credit.settlements) {
    let l = Ledger.create()
    l.maturity = credit.term_days * day
    l.debt = row.debt_fen
    for (const [offset, id, amount] of row.events) {
      Ledger.earn(l, id, '工资', amount, offset * day)
      Ledger.settle(l, offset * day)
      l = JSON.parse(JSON.stringify(l))
    }
    assert.deepEqual([l.cash, l.debt], row.expected, row.id)
  }
})

test('签约总息半分向上，结清次日恢复，逾期无滚息', () => {
  const l = Ledger.create(20000)
  assert.equal(Ledger.interest(200, 525), 11)
  assert.equal(Ledger.borrow(l, 'too-much', 60001, 0), false)
  assert.equal(Ledger.borrow(l, 'loan', 60000, 1), true)
  assert.equal(l.debt, 63150)
  assert.equal(Ledger.borrow(l, 'second', 5000, 1), false)
  assert.equal(l.contract.rate, 525)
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
  assert.equal(l.contract.rate, 525)
  assert.equal(Ledger.repay(l, 'payoff', 40 * day), true)
  assert.equal(l.debt, 0)
  assert.equal(Ledger.quote(l, 41 * day - 1).available, 0)
  assert.ok(Ledger.quote(l, 41 * day).available > 0)
})

test('无效交易、重复入账、同一应收的多次快进均不改账', () => {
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

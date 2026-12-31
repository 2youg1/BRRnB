import { runtime } from './game.ts'
import { transact } from './motors-service.ts'
import assert from 'node:assert/strict'
import { play } from './teller-service.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { required, rawStep, restored as restoreState, jsonCopy } from './service.ts'

const { Benefits, Solvency } = runtime

const { W } = runtime
const { Ledger: L, Garage: G } = runtime
const { D, H } = W
const clone = jsonCopy
const initial = (seed?: number) => W.step(W.create(seed, 'start', false, { savings: 680, months: 0 }), 'leave').s
function act(s: WorldState, ...args: WorldCommand) {
  const before = clone(s)
  const r = play(s, ...args)
  assert.equal(r.error, undefined, [JSON.stringify(args), r.error].join(' '))
  assert.deepEqual(clone(s), before)
  assert.ok(W.validSave(clone(r.s)), JSON.stringify(args))
  return r.s
}
function deny(s: WorldState, ...args: unknown[]) {
  const before = clone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|Cannot read|is not a function/)
  assert.deepEqual(clone(s), before)
  assert.deepEqual(r.s, s)
}
const api: Parameters<typeof G.tick>[1] = {
  L,
  assert: (v, msg) => assert.ok(v, msg),
  note() {},
  pay: () => assert.fail(),
}
function advance(s: WorldState, t: number) {
  s.t = t
  L.settle(s.l, s.t, (at) => G.withhold(s, api, at))
  G.tick(s, api)
  assert.ok(L.valid(s.l, t))
  assert.ok(G.valid(s))
  return s
}
function wages(s: WorldState, each = 46000) {
  assert(L.earn(s.l, 'earned-A', '旧班 A', each, s.t + 60))
  assert(L.earn(s.l, 'earned-B', '旧班 B', each, s.t + D))
  return advance(s, s.t + 2 * D)
}
function meet(s: WorldState, id: string) {
  const linked = act(s, 'garage', 'contact', id)
  linked.loc = required(G.appointment(linked)).where
  return linked
}
function sign(s: WorldState, op: string, type?: string) {
  if (type && !G.here(s, type)) s = meet(s, type)
  if (op === 'sell') s = { ...s, loc: 0 }
  const reviewed = act(s, 'garage', 'review', op + (type ? '-' + type : ''))
  return transact(clone(reviewed), op, type, act)
}
function cashAndCard() {
  const s = act(initial(), 'subscribe', 'bank', 2)
  assert.deepEqual(L.amounts(s.l, s.t), [10000, 20000, 60000])
  deny(s, 'borrow', 'app', '3.0')
  deny(s, 'borrow', 'app', '99')
  const p = act(s, 'borrow', 'app', '100')
  assert.equal(p.l.debt, 10525)
  assert.equal(p.l.cash - s.l.cash, 10000)
  assert.equal(L.withdrawable(p.l), L.mobile(s.l))
  const a = act(p, 'wallet', 'draw', '300')
  deny(a, 'wallet', 'draw', '300')
  const before = clone(a)
  const failed = play(a, 'wallet', 'draw', '300')
  assert.match(required(failed.error), /可取余额不足/)
  assert.deepEqual(clone(a), before)
  assert.deepEqual(failed.s.l, a.l)
  assert.equal(failed.s.t, a.t)
  deny(failed.s, 'teller', 'enter')
  const b = act(a, 'wallet', 'deposit', '300')
  assert.equal(b.l.cash, p.l.cash)
  assert.equal(b.l.notes, p.l.notes)
  assert.equal(L.withdrawable(b.l), L.withdrawable(p.l))
  const end = act(b, 'repay', 'app')
  assert.equal(end.l.debt, 0)
  assert.equal(end.l.cash, s.l.cash - 525)
  deny(end, 'borrow', 'app')
  const l = L.create()
  assert.ok(L.borrow(l, 'sample', 60000, H))
  assert.equal(L.withdrawable(l), 0)
  assert.equal(L.post(l, 'wallet', '取现', 0, H, 60000, 'card'), false)
  assert.ok(L.post(l, 'spend', '结账', -60000, H))
  assert.equal(l.cash, 0)
  const due = L.firstBill(H)
  L.settle(l, due)
  assert.deepEqual(L.nextBill(l), { due: due + D, amount: 7894, arrears: 7894 })
  assert.ok(L.post(l, 'cash', '收现金', 10000, due, 10000, 'paper'))
  assert.equal(L.retry(l, due), false)
  assert.ok(L.post(l, 'cash-in', '存款', 0, due, -10000, 'card'))
  assert.equal(L.withdrawable(l), 0)
  assert.equal(L.post(l, 'wallet', '取现', 0, due, 2000, 'card'), false)
  assert.ok(L.retry(l, due))
  assert.equal(L.retry(l, due), false)
  assert.equal(l.cash, 2106)
  assert.equal(l.debt, 55256)
  assert.equal(required(L.nextBill(l)).due, due + 7 * D)
  assert.equal(required(l.entries.at(-1)).interest, 3150)
  assert.equal(required(l.entries.at(-1)).principal, 4744)
  assert.equal(new Set(l.entries.map((r) => r.id)).size, l.entries.length)
  assert.ok(L.valid(l, due))
}

function renewal() {
  const l = L.create(75000)
  const first = L.firstBill(H)
  assert.ok(L.borrow(l, 'a', 20000, H))
  assert.ok(L.repay(l, 'b', H + 1))
  assert.equal(L.quote(l, D).available, 0)
  assert.ok(L.post(l, 'sale', '售车', 100000, D))
  assert.ok(L.earn(l, 'wage', '结算', 12678, D + H))
  assert.ok(L.earn(l, 'waiting', '未到', 36000, 10 * D))
  L.settle(l, D + H)
  assert.equal(L.quote(l, D + 2 * H).available, 0)
  assert.equal(L.quote(l, 2 * D).available, 12000)
  assert.ok(L.quote(l, first - 1).limited)
  assert.equal(L.quote(l, first).limited, '')
  assert.ok(L.quote(l, first).available > 12000)
  const idle = L.create(75000)
  let loans = 0
  for (let i = 0; i < 56; i++) {
    const t = i * D + 10 * H
    const amount = L.quote(idle, t).available
    if (!amount) continue
    assert.ok(L.borrow(idle, 'loan' + i, amount, t))
    assert.ok(L.repay(idle, 'repay' + i, t))
    loans++
  }
  assert.equal(loans, 8)
  assert.ok(idle.cash < 75000)
  assert.equal(L.quote(idle, 56 * D).available, 0)
  const flat = L.create()
  assert.ok(L.borrow(flat, 'opening', 60000, 10 * H))
  assert.ok(L.post(flat, 'eat', '生活费', -60000, 11 * H))
  L.settle(flat, 70 * D)
  assert.equal(flat.debt, 63150)
  assert.equal(required(flat.bill).arrears, flat.debt)
  assert.equal(flat.cash, 0)
  assert.deepEqual(L.settle(flat, 70 * D), [])
  assert.ok(L.earn(flat, 'late', '工钱', 10000, 70 * D + H))
  L.settle(flat, 70 * D + H)
  assert.equal(flat.cash, 6000)
  assert.equal(flat.debt, 59150)
  assert.ok(L.post(flat, 'food', '柜台用餐', -2600, 70 * D + 2 * H))
  L.settle(flat, 70 * D + 6 * H)
  assert.equal(flat.cash, 0)
  assert.equal(flat.debt, 55750)
  assert.equal(required(flat.bill).arrears, 55750)
  assert.equal(L.valid(flat, 70 * D + 6 * H), true)
}

function tradeIn() {
  const rich = wages(initial())
  assert.ok(L.post(rich.l, 'budget', '存款', 980000, rich.t))
  const s = act(act(rich, 'subscribe', 'bank', 2), 'borrow', 'app', '200')
  const before = G.position(s)
  const q = required(G.quote(s, 'finance', 'long'))
  const after = sign(s, 'finance', 'long')
  const receipt = required(after.l.entries.find((e) => e.handover))
  assert.equal(required(receipt.handover).principal, q.principal)
  assert.equal(
    receipt.amount,
    required(q.gross) -
      required(q.transfer) -
      required(q.old) -
      required(q.price) +
      required(q.principal) -
      required(q.upfront)
  )
  assert.equal(after.l.vehiclePrincipal, q.principal)
  assert.equal(G.position(after).turnover, s.l.debt)
  assert.ok(G.position(after).net < before.net)
  const sale = required(G.quote(after, 'sell'))
  const closed = sign(after, 'sell')
  assert.equal(G.position(closed).net, G.position(after).net)
  assert.equal(closed.l.cash, after.l.cash + sale.cash)
  assert.equal(G.position(closed).vehicle, 0)
  assert.equal(G.position(closed).car, 0)
  assert.equal(closed.l.vehiclePrincipal, undefined)
  assert.equal(closed.l.debt, s.l.debt)
  const underwater = sign(closed, 'finance', 'thin')
  const sell = required(G.quote(underwater, 'sell'))
  assert.ok(required(sell.net) > 0 && required(sell.net) < required(sell.gross))
  const swap = required(G.quote(underwater, 'finance', 'long'))
  assert.equal(swap.principal, Math.ceil((required(swap.price) - required(swap.net)) / 2))
  assert.equal(swap.cash, required(swap.net) - required(swap.price) + swap.principal - required(swap.upfront))
  const swapped = sign(underwater, 'finance', 'long')
  assert.equal(G.debt(swapped), swap.principal + required(swap.fee))
  assert.ok(G.position(swapped).net < G.position(underwater).net)
  const corrupt = clone(swapped)
  required(corrupt.garage?.loan).balance--
  assert.equal(W.validSave(corrupt), false)
  const copy = clone(underwater)
  delete copy.l.vehiclePrincipal
  assert.equal(G.valid(copy), false)
  W.restore(copy)
  assert.deepEqual(copy, underwater)
  const withOldLoan = act(underwater, 'repay', 'app')
  assert.equal(withOldLoan.l.debt, 0)
  assert.equal(L.quote(withOldLoan.l, withOldLoan.t).available, 0)
  assert.ok(G.debt(withOldLoan) > 0)
  const late = { ...initial(), t: 89 * D + 10 * H }
  assert.equal(G.quote(late, 'finance', 'long'), null)
  assert.equal(G.financing(late).limit, 0)
  assert.ok(L.earn(late.l, 'pay0', '旧班', 150000, 87 * D))
  assert.ok(L.earn(late.l, 'pay', '到账', 150000, 88 * D))
  advance(late, late.t)
  assert.equal(G.financing(late).limit, 0)
  assert.equal(G.quote(late, 'finance', 'long'), null)
  assert.equal(L.weeksLeft(93 * D - 1), 1)
  assert.equal(L.weeksLeft(93 * D), 0)
  assert.ok(L.quote(late.l, 93 * D - 1).available > 0)
  for (const at of [93 * D, 99 * D + 10 * H, 100 * D - 1]) {
    const l = clone(late.l)
    assert.ok(L.underwrite(l, at).limit > 0)
    assert.equal(L.quote(l, at).available, 0)
    assert.equal(L.borrow(l, 'last', 1000, at), false)
    assert.equal(G.quote({ ...late, t: at }, 'finance', 'long'), null)
    assert.ok(G.quote({ ...late, t: at }, 'buy', 'long'))
    assert.ok(G.quote({ ...late, t: at }, 'sell'))
  }
}

function dualDebits() {
  const p = wages(initial())
  assert.ok(L.post(p.l, 'fund', '分期自备款', 520000, p.t))
  assert.ok(L.borrow(p.l, 'a', L.quote(p.l, p.t).available, p.t))
  const active = sign(p, 'finance', 'long')
  const due = required(L.nextBill(active.l)).due
  assert.ok(L.post(active.l, 'need', '此前开销', -active.l.cash, active.t, -required(active.l.notes)))
  const wage = 8500
  assert.ok(L.earn(active.l, 'a1', '午班', wage, due))
  assert.ok(L.earn(active.l, 'a2', '午班', 500, due))
  const batch = advance(clone(active), due)
  assert.equal(G.debt(active) - G.debt(batch), 0)
  assert.equal(active.l.debt - batch.l.debt, wage + 500)
  assert.equal(required(batch.l.bill).arrears, required(active.l.bill).portion - (wage + 500 - 2250))
  assert.equal(batch.l.cash, 0)
  const expected = clone(batch)
  advance(batch, due)
  assert.deepEqual(batch, expected)
  const partial = advance(clone(active), due - 1)
  advance(partial, due)
  assert.deepEqual(partial, batch)
  const tiny = clone(batch)
  for (let i = 0; i < 23; i++) assert.ok(L.earn(tiny.l, 'one' + i, '尾账', 1, due + H))
  assert.ok(L.earn(batch.l, 'all', '合账', 23, due + H))
  advance(tiny, due + H)
  advance(batch, due + H)
  assert.deepEqual([tiny.l.cash, tiny.l.debt, G.debt(tiny)], [batch.l.cash, batch.l.debt, G.debt(batch)])
  assert.ok(L.earn(tiny.l, 'next', '明早结', 30000, due + D))
  advance(tiny, due + D)
  assert.equal(required(tiny.l.bill).arrears, 0)
  assert.equal(Reflect.get(required(tiny.garage?.loan), 'unpaid'), undefined)
}

function migrate() {
  for (const s of [initial(), W.create(2030, 'ice')]) {
    const old = clone(s)
    if (!old.l.debt) assert.ok(L.borrow(old.l, 'a', 40000, old.t))
    delete old.l.notes
    delete old.l.bill
    for (const e of old.l.entries) {
      Reflect.deleteProperty(e, 'notes')
      Reflect.deleteProperty(e, 'channel')
    }
    const past = clone(old)
    const restored = restoreState(old)
    assert.ok(W.validSave(restored))
    assert.equal(restored.l.cash, past.l.cash)
    assert.equal(restored.l.debt, past.l.debt)
    assert.equal(restored.l.maturity, past.l.maturity)
    assert.equal(restored.l.notes, 0)
    assert.equal(required(restored.l.bill).next, L.firstBill(old.t))
    assert.deepEqual(clone(W.restore(clone(restored))), clone(restored))
    for (const change of [
      (l: WorldState['l']) => {
        delete l.bill
      },
      (l: WorldState['l']) => {
        l.debt--
      },
      (l: WorldState['l']) => {
        l.debt = 0
        l.bill = null
        l.closedAt = old.t
      },
      (l: WorldState['l']) => {
        required(l.bill).next++
      },
      (l: WorldState['l']) => {
        required(l.contract).at--
      },
      (l: WorldState['l']) => {
        l.pending.push({ id: 'x', label: 'x', due: old.t + 3, amount: -50 })
      },
      (l: WorldState['l']) => {
        l.pending.push({ id: l.entries[0].id, label: 'x', due: old.t + 30 * D, amount: 50 })
      },
      (l: WorldState['l']) => {
        l.remainder = -1
      },
      (l: WorldState['l']) => {
        l.notes = l.cash + 1
      },
    ]) {
      const copy = clone(restored)
      change(copy.l)
      assert.equal(W.validSave(W.restore(copy)), false)
    }
  }
}

function changedReview() {
  const start = wages({ ...initial(), t: 28 * D + 10 * H })
  const bank = meet(act(start, 'subscribe', 'bank', 2), 'insulated')
  const first = act(bank, 'garage', 'review', 'finance-insulated')
  const unsigned = required(first.garage?.review).cash
  const borrowed = act(first, 'borrow', 'app')
  assert.equal(required(borrowed.garage).review, null)
  deny(borrowed, 'garage', 'finance', 'insulated')
  const updated = act(borrowed, 'garage', 'review', 'finance-insulated')
  assert.equal(required(updated.garage?.review).cash, unsigned)
  const cleared = act(updated, 'repay', 'app')
  assert.equal(required(cleared.garage).review, null)
  assert.equal(required(G.quote(cleared, 'finance', 'insulated')).cash, unsigned)
}

function assetLoop() {
  const types = ['thin', 'long', 'insulated']
  let count = 0
  for (const d of [1, 9, 10, 11, 30, 40, 41, 50, 58, 70, 71, 79, 84, 90, 93, 94, 100]) {
    for (const wage of d === 1 ? [0] : [0, 120000, 420000]) {
      const s = initial()
      s.t = (d - 1) * D + 9 * H
      if (wage) {
        assert.ok(L.earn(s.l, 'known1', '工钱', wage / 2, s.t - 2 * D))
        assert.ok(L.earn(s.l, 'known2', '工钱', wage / 2, s.t - D))
        L.settle(s.l, s.t)
      }
      const original = G.position(s)
      const sold = required(G.quote(s, 'sell'))
      const gone = { ...s, l: { ...s.l, cash: s.l.cash + sold.cash } }
      Reflect.set(gone, 'garage', { type: 'none' })
      assert.equal(G.position(gone).net, original.net)
      for (const kind of types) {
        const q = G.quote(gone, 'finance', kind)
        assert.equal(!!q, d <= 70)
        if (!q) continue
        const bestPrivate = Math.floor(required(q.price) * 0.86) - 8000
        assert.ok(gone.l.cash + q.cash + bestPrivate - required(q.principal) - required(q.fee) < original.net)
        assert.equal(required(q.rows)[1].at, s.t + 30 * D)
        assert.equal(required(q.fee) + required(q.upfront), Math.round((required(q.gap) * 7) / 100))
        count++
      }
    }
  }
  assert.equal(count, 84)
}

cashAndCard()
renewal()
tradeIn()
dualDebits()
migrate()
changedReview()
assetLoop()
function installments() {
  const api: Parameters<typeof G.tick>[1] = {
    L,
    assert: (v, msg) => assert.ok(v, msg),
    note() {},
    pay: () => assert.fail(),
  }
  const seed = W.step(W.create(2030, 'start', false, { savings: 3000, months: 0 }), 'leave').s
  assert.equal(seed.l.cash, 300000)
  const arrived = meet(seed, 'm00')
  const q = required(G.quote(arrived, 'buy', 'm00'))
  assert.ok(required(q.price) > seed.l.cash)
  const byTerm = []
  for (let n = 2; n <= 4; n++) {
    const label = 'finance' + n
    const boundary = (100 - 30 * (n - 1)) * D
    assert.ok(G.quote({ ...seed, t: boundary - 1 }, label, 'm00'))
    assert.equal(G.quote({ ...seed, t: boundary }, label, 'm00'), null)
    const plan = required(G.quote(arrived, label, 'm00'))
    const s = sign(arrived, label, 'm00'),
      rows = G.schedule(s)
    byTerm.push(plan)
    assert.equal(rows.length, n)
    assert.equal(rows[0].left, 0)
    assert.equal(rows[0].at, arrived.t)
    assert.equal(rows[0].total, -plan.cash)
    assert.equal(
      rows.reduce((a, r) => a + r.principal, 0),
      required(q.price) - required(q.net)
    )
    assert.equal(
      rows.reduce((a, r) => a + r.fee, 0),
      Math.round(((required(q.price) - required(q.net)) * 7 * (n - 1)) / 100)
    )
    assert.equal(
      G.debt(s),
      rows.slice(1).reduce((a, r) => a + r.total, 0)
    )
    assert.equal(G.due(s), arrived.t + 30 * D)
    const partial = clone(s),
      bad = clone(s)
    const badLoan = required(bad.garage?.loan)
    assert.ok('base' in badLoan)
    badLoan.base++
    assert(!G.valid(bad))
    assert(L.post(s.l, 'large', '储蓄', 1200000, s.t))
    for (const r of rows.slice(1)) {
      assert.equal(r.at, arrived.t + 30 * D * (r.number - 1))
      const rest = G.debt(s)
      advance(s, r.at - 1)
      assert.equal(G.debt(s), rest)
      advance(s, r.at)
      assert.equal(G.debt(s), rest - r.total)
      const before = clone(s)
      G.collect(s, api)
      assert.deepEqual(clone(s), before)
    }
    assert.equal(G.debt(s), 0)
    assert.equal(G.due(s), Infinity)
    assert.equal(s.l.vehiclePrincipal, undefined)
    const due = G.due(partial)
    assert(L.post(partial.l, 'spend', '之前的支出', -partial.l.cash, partial.t, -required(partial.l.notes)))
    assert(L.earn(partial.l, 'hourly', '月初工钱', 4829, due))
    advance(partial, due)
    const owing = rows[1].total - 4829
    assert.equal(G.arrears(partial), owing)
    assert.equal(G.due(partial), due + D)
    assert.equal(G.quote(partial, 'finance2', 'long'), null)
    assert.equal(L.mobile(partial.l), 0)
    const delayed = clone(partial)
    for (let i = 1; i <= 30; i++) advance(delayed, due + i * D)
    assert.equal(G.arrears(delayed), owing + (rows[2]?.total || 0))
    assert(L.post(partial.l, 'gift', '垫付', 9000, partial.t, 9000))
    const small = act(partial, 'garage', 'arrears')
    assert.equal(G.arrears(small), owing - 9000)
    assert(L.post(small.l, 'recovery', '补入车款', owing - 9000, small.t))
    advance(small, due + D)
    assert.equal(G.arrears(small), 0)
    assert.equal(
      G.debt(small),
      rows.slice(2).reduce((a, r) => a + r.total, 0)
    )
    Solvency.assess(small, api)
    const civic = Benefits.status(small).balance * 100
    assert.ok(civic > 0 && Solvency.freeze(small))
    assert.equal(G.quote(small, 'finance2', 'long'), null)
    assert(L.post(small.l, 'benefit-fund', '补足专项缺口', civic, small.t))
    Solvency.assess(small, api)
    assert.equal(Solvency.freeze(small), '')
    assert.ok(G.quote(small, 'finance2', 'long'))
    assert(L.post(partial.l, 'fund', '补缴', owing, partial.t))
    const paid = act(partial, 'garage', 'arrears')
    assert.equal(G.arrears(paid), 0)
    assert.equal(G.due(paid), rows[2]?.at ?? Infinity)
    const sold = sign({ ...paid, loc: 0 }, 'sell')
    assert.equal(G.debt(sold), 0)
    assert.equal(G.due(sold), Infinity)
    assert.equal(G.position(sold).net, G.position(paid).net)
  }
  assert.ok(
    required(byTerm[0]).cash < required(byTerm[1]).cash && required(byTerm[1]).cash < required(byTerm[2]).cash
  )
  assert.ok(
    required(byTerm[0]?.fee) < required(byTerm[1]?.fee) && required(byTerm[1]?.fee) < required(byTerm[2]?.fee)
  )
  const tiny = meet(initial(), 'm00')
  const offer = act(tiny, 'garage', 'review', 'finance4-m00')
  deny(offer, 'garage', 'finance4', 'm00')
  for (const n of ['0', '1', '5', '04', '4x']) deny(offer, 'garage', 'review', 'finance' + n + '-m00')
}
installments()
console.log(
  'Credit · cash, old saves, dual deductions, trade-ins, 2–4 installments, day limits, missed payments and clean recovery passed.'
)
function preciseCollection() {
  const base = W.step(W.create(2030), 'leave').s
  let lot = meet(base, 'm00')
  lot = transact(lot, 'check', 'm00', act)
  const charge = required(G.quote(lot, 'finance4', 'm00'))
  for (const [tender, paper] of [
    ['paper', true],
    ['mobile', false],
  ] as const) {
    const s = clone(lot)
    s.tender = tender
    if (paper) assert(L.post(s.l, 'arrive', '备用现金', 0, s.t, -charge.cash, 'card'))
    else s.p.charge = 1000
    const x = sign(s, 'finance4', 'm00')
    const bill = required(
      x.l.entries
        .slice()
        .reverse()
        .find((r) => r.handover)
    )
    assert.equal(bill.amount, charge.cash)
    assert.equal(bill.channel, tender)
    assert.equal(bill.notes, paper ? charge.cash : 0)
  }
  const purse = act(clone(lot), 'wallet', 'paper')
  const signed = sign(purse, 'finance4', 'm00')
  assert.equal(
    required(
      signed.l.entries
        .slice()
        .reverse()
        .find((r) => r.handover)
    ).channel,
    'mix'
  )
  const due = G.due(signed)
  assert.notEqual(due % H, 0)
  signed.t = due - 16 * 60
  signed.lastRest = signed.lastMeal = signed.t
  assert(L.post(signed.l, 'spent', '本月开销', -signed.l.cash, signed.t, -required(signed.l.notes)))
  assert(L.earn(signed.l, 'salary', '当天到账', 13891, due))
  const at = act(signed, 'wait', 30)
  assert.equal(required(at.l.entries.at(-1)).at, due)
  assert.equal(required(at.l.entries.at(-1)).amount, -13891)
  const missed = G.arrears(at)
  assert.equal(missed, required(charge.rows)[1].total - 13891)
  for (let i = 1; i <= 3; i++) {
    const cut = G.due(at)
    assert.equal(cut, due + i * D)
    at.t = cut - 16 * 60
    at.lastRest = at.lastMeal = at.t
    const left = G.arrears(at)
    const income = i === 3 ? left + 1200 : 2311
    assert(L.earn(at.l, 'later' + i, '补发工资', income, cut))
    const newer = act(clone(at), 'wait', 30)
    assert.equal(required(newer.l.entries.at(-1)).at, cut)
    assert.equal(required(newer.l.entries.at(-1)).amount, -Math.min(left, income))
    assert.equal(G.arrears(newer), Math.max(0, left - income))
    Object.assign(at, newer)
  }
  assert.equal(G.due(at), required(charge.rows)[2].at)
}
preciseCollection()

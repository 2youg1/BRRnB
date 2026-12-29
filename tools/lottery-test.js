'use strict'
const { transact } = require('./motors-service.js')
const assert = require('node:assert/strict')
for (const id of ['power', 'cargo', 'ledger', 'incidents', 'world']) require('../game/' + id + '.js')
const { W, Lottery: L } = globalThis
const travel = require('./follow-route.js')
const copy = structuredClone
const initial = W.step(W.create(2030), 'leave').s
const at = (hour = 10, minute = 0) => ({ ...copy(initial), loc: L.zone, t: hour * W.H + minute * 60 })
function run(s, ...args) {
  const before = copy(s)
  const out = travel(s, ...args)
  assert.equal(out.error, undefined, args.join(' ') + ' ' + out.error)
  assert.deepEqual(s, before)
  assert.ok(L.valid(out.s))
  assert.ok(W.validSave(JSON.parse(JSON.stringify(out.s))))
  return out.s
}
function refused(s, cost) {
  const before = copy(s)
  const result = W.step(s, 'scratch', cost)
  assert.ok(result.error)
  assert.doesNotMatch(result.error, /not a function|undefined|Cannot read/)
  assert.deepEqual(result.s, before)
  assert.deepEqual(result.events, [])
}
for (const cost of [10, 20]) {
  const tickets = Array.from({ length: 10000 }, (_, i) => L.payout(cost, i))
  assert.equal(
    tickets.reduce((a, b) => a + b, 0),
    cost === 10 ? 80000 : 150000
  )
  assert.deepEqual([...new Set(tickets)], [0, 5, 10, 50, 100, 200, 500])
  assert.equal(Math.max(...tickets), 500)
  assert.throws(() => L.payout(cost, -1))
  assert.throws(() => L.payout(cost, 10000))
  console.log(
    'Ticket',
    cost,
    'mean',
    tickets.reduce((a, b) => a + b, 0) / 10000,
    'empty',
    tickets.filter((x) => !x).length
  )
}
assert.throws(() => L.payout(5, 0))
assert.ok(L.valid(initial))
for (const id of [0, '010', '10x', -20, '10:10', 100, [10], { tickets: 10 }, null, undefined]) refused(at(), id)
refused(initial, 10)
refused(at(8, 59), 20)
refused(at(18, 52), 10)
refused(at(19), 10)
refused({ ...at(), loaded: true }, 20)
refused({ ...at(), l: { ...initial.l, notes: 0, cash: 999 } }, 10)
const cold = at()
cold.p.charge = 0
cold.l.notes = 0
refused(cold, 20)
const cash = at()
cash.p.charge = 0
const paper = run(cash, 'scratch', '10')
assert.equal(paper.l.entries.findLast((x) => x.label.startsWith('旧市票款')).channel, 'paper')
assert.equal(paper.t, cash.t + 9 * 60)
const close = run(at(18, 51), 'scratch', '20')
assert.equal(W.minute(close), 19 * 60)
refused(close, '20')
const car = run(initial, 'travel', L.zone)
assert.equal(car.loc, L.zone)
const reviewed = run(initial, 'garage', 'review', 'sell')
const sold = transact(reviewed, 'sell', undefined, run)
assert.equal(Garage.model(sold), 'none')
const bus = run(sold, 'travel', L.zone)
assert.equal(bus.loc, L.zone)
assert.ok(bus.l.entries.some((q) => q.label.includes('公交')))
assert.equal(run(bus, 'scratch', '20').lottery.tickets, '2')
const outside = at()
const scene = run(outside, 'grocer', 'mart', { items: { d13: 1 } })
const voucher = Grocer.coupon(scene)
assert.ok(voucher)
const water = Grocer.water(scene)
const bought = run(scene, 'scratch', '20')
assert.deepEqual(Grocer.coupon(bought), voucher)
assert.equal(Grocer.water(bought).paid, water.paid)
assert.ok(bought.p.charge < scene.p.charge)
assert.equal(bought.l.entries.findLast((x) => x.label.startsWith('旧市票款')).amount, -2000)
let state = at()
const before = copy(state)
const value = (s) => s.l.entries.findLast((q) => q.label.startsWith('旧市兑付'))?.amount || 0
const sample = run(state, 'scratch', '10')
assert.equal(value(sample), value(run(at(17), 'scratch', '10')))
assert.equal(value(sample), value(run(car, 'scratch', '10')))
assert.deepEqual(run(W.restore(copy(state)), 'scratch', '10'), sample)
assert.deepEqual(W.restore(copy(sample)).lottery, sample.lottery)
for (let i = 0; i < 24; i++) {
  const next = run(state, 'scratch', i % 2 ? '20' : '10')
  const lines = next.l.entries.slice(state.l.entries.length)
  assert.ok(lines.every((v) => v.kind === 'cash'))
  assert.equal(lines.length, lines.at(-1).amount > 0 ? 2 : 1)
  assert.equal(
    next.l.cash - state.l.cash,
    lines.reduce((sum, v) => sum + v.amount, 0)
  )
  assert.equal(next.lottery.tickets.length, i + 1)
  assert.equal(next.t - state.t, 9 * 60)
  state = next
}
assert.deepEqual(state.workDays, before.workDays)
assert.deepEqual(state.l.pending, before.l.pending)
assert.deepEqual(Ledger.quote(state.l, state.t), Ledger.quote(before.l, state.t))
assert.equal(value(state) > 0, true)
for (const bad of [
  null,
  {},
  'test',
  { ...state.lottery, tickets: '1' },
  { ...state.lottery, at: state.t + 1 },
  { ...state.lottery, tickets: '2'.repeat(6601) },
])
  assert.equal(L.valid({ ...state, lottery: bad }), false)
const corrupt = copy(state)
corrupt.l.entries.findLast((q) => q.label.startsWith('旧市兑付')).amount++
assert.equal(W.validSave(corrupt), false)
delete corrupt.lottery
assert.equal(L.valid(corrupt), false)
const heavy = { mode: 'city', seed: 2030, t: 0, loc: L.zone, l: { entries: [] }, history: [] }
const api = {
  pay: (s, label, amount) =>
    s.l.entries.push({
      id: 'pay' + s.l.entries.length,
      kind: 'cash',
      at: s.t,
      label,
      amount: -amount * 100,
      channel: 'paper',
      notes: -amount * 100,
    }),
  advance: (s, min) => {
    s.t += min * 60
  },
  assert: assert.ok,
  note: (s, title, text) => s.history.push({ at: s.t, title, text }),
}
for (let d = 0; d < 100; d++) {
  heavy.t = d * W.D + 9 * W.H
  for (let i = 0; i < 66; i++) L.act(heavy, '20', api)
}
assert.ok(L.valid(heavy))
assert.equal(heavy.lottery.tickets.length, 6600)
const records = heavy.l.entries.filter((v) => v.amount > 0)
assert.ok(records.every((v) => v.amount <= 50000))
const bytes = (v) => Buffer.byteLength(JSON.stringify(v))
console.log(
  'Extreme synthetic stress, 6600 receipts, summary bytes',
  bytes(heavy.lottery),
  'with ledger + diary',
  bytes(heavy),
  'realized payout',
  records.reduce((sum, v) => sum + v.amount, 0) / 660000
)
console.log('Opening hours, travel, phone, coupons, ledger, save, replay and bounds passed')

import { required } from './service.ts'
import { jsonCopy, rawStep, restored } from './service.ts'
import { runtime } from './game.ts'
import { transact } from './motors-service.ts'
import assert from 'node:assert/strict'
import travel from './follow-route.ts'
import { play, mark, next } from './lottery-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Garage, Grocer, Ledger, Supply } = runtime

const { W } = runtime
const { Lottery: L } = runtime

const copy = structuredClone
const initial = W.step(W.create(2030), 'leave').s
const at = (hour = 10, minute = 0) => ({ ...copy(initial), loc: L.zone, t: hour * W.H + minute * 60 })
function run(s: State, ...args: Command) {
  const before = copy(s)
  const out = travel(s, ...args)
  assert.equal(out.error, undefined, JSON.stringify(args) + ' ' + out.error)
  assert.deepEqual(s, before)
  assert.ok(L.valid(out.s))
  assert.ok(W.validSave(jsonCopy(out.s)))
  return out.s
}
function refused(s: State, ...args: unknown[]) {
  const before = copy(s)
  const result = rawStep(s, ...args)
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
for (const id of [0, '010', '10x', -20, '10:10', 100, [10], { tickets: 10 }, null, undefined, 10, 20, '10', '20'])
  refused(at(), 'scratch', id)
for (const id of [-1, null, undefined, {}, '01', 0, 5, '6', '+1', '10', 3.4])
  refused(at(), 'lottery', 'choose', id)
refused(initial, 'lottery', 'choose', '0')
refused(at(8, 59), 'lottery', 'choose', '3')
refused(at(18, 52), 'lottery', 'choose', '0')
refused(at(19), 'lottery', 'choose', '0')
refused({ ...at(), loaded: true }, 'lottery', 'choose', '3')
const short = run(at(), 'lottery', 'choose', '0')
refused({ ...short, l: { ...short.l, notes: 0, cash: 999 } }, 'lottery', 'pay', 'mobile')
const cold = at()
cold.p.charge = 0
cold.l.notes = 0
refused(W.step(cold, 'lottery', 'choose', '3').s, 'lottery', 'pay', 'mobile')
const cash = at()
cash.p.charge = 0
const paper = play(cash, 10, run)
assert.equal(required(paper.l.entries.findLast((x) => x.label.startsWith('旧市票款'))).channel, 'paper')
assert.equal(paper.t, cash.t + 9 * 60)
const close = play(at(18, 51), 20, run)
assert.equal(W.minute(close), 19 * 60)
refused(close, 'lottery', 'choose', '4')
const car = run(initial, 'travel', L.zone)
assert.equal(car.loc, L.zone)
const reviewed = run(initial, 'garage', 'review', 'sell')
const sold = transact(reviewed, 'sell', undefined, run)
assert.equal(Garage.model(sold), 'none')
const bus = run(sold, 'travel', L.zone)
assert.equal(bus.loc, L.zone)
assert.ok(bus.l.entries.some((q) => q.label.includes('公交')))
assert.equal(required(play(bus, 20, run).lottery).tickets, '2')
const outside = at()
const scene = run(outside, 'grocer', 'mart', { items: { d13: 1 } })
const voucher = Grocer.coupon(scene)
assert.ok(voucher)
const water = Grocer.water(scene)
const bought = play(scene, 20, run)
assert.deepEqual(Grocer.coupon(bought), voucher)
assert.equal(Grocer.water(bought).paid, water.paid)
assert.ok(bought.p.charge < scene.p.charge)
assert.equal(required(bought.l.entries.findLast((x) => x.label.startsWith('旧市票款'))).amount, -2000)
let state: State = at()
const before = copy(state)
const value = (s: State) => s.l.entries.findLast((q) => q.label.startsWith('旧市兑付'))?.amount || 0
const sample = play(state, 10, run)
assert.equal(value(sample), value(play(at(17), 10, run)))
assert.equal(value(sample), value(play(car, 10, run)))
assert.deepEqual(play(restored(copy(state)), 10, run), sample)
assert.deepEqual(restored(copy(sample)).lottery, sample.lottery)
for (let i = 0; i < 24; i++) {
  const next = play(state, i % 2 ? 20 : 10, run)
  const lines = next.l.entries.slice(state.l.entries.length)
  assert.ok(lines.every((v) => v.kind === 'cash'))
  assert.equal(lines.length, required(lines.at(-1)).amount > 0 ? 2 : 1)
  assert.equal(
    next.l.cash - state.l.cash,
    lines.reduce((sum, v) => sum + v.amount, 0)
  )
  assert.equal(required(next.lottery).tickets.length, i + 1)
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
  assert.equal(L.valid(Object.assign({ ...state }, { lottery: bad })), false)
const corrupt = copy(state)
const corruptPayout = required(corrupt.l.entries.findLast((q) => q.label.startsWith('旧市兑付')))
Object.assign(corruptPayout, { amount: corruptPayout.amount + 1 })
assert.equal(W.validSave(corrupt), false)
delete corrupt.lottery
assert.equal(L.valid(corrupt), false)
const get = (s: State, a: string, b?: string | number) => run(s, 'lottery', a, b)
const bad = (s: State, a: string, b?: unknown) => refused(s, 'lottery', a, b)
const roundTrip = (s: State) => {
  const stored = jsonCopy(s)
  assert.ok(W.validSave(stored))
  const out = restored(stored)
  assert.deepEqual(out.lottery, s.lottery)
  assert.deepEqual(out.lotteryShift, s.lotteryShift)
  return out
}
const choice = get(at(), 'choose', '1')
const first = get(roundTrip(choice), 'pay', 'twenty')
const returned = get(first, 'change')
const spread = get(roundTrip(returned), 'spread')
const coin = get(spread, 'tool', 'coin')
const partial = get(coin, 'rub', '0,9;28,9')
assert.equal(first.l.cash, choice.l.cash - 1000)
assert.deepEqual(first.l, returned.l)
assert.equal(first.t - choice.t, 300)
assert.equal(required(required(first.lottery).open).change, 10)
assert.equal(L.book(first).rows[0].paid, null)
assert.deepEqual(L.numbers(first).cells, [null, null, null])
assert.ok(L.numbers(partial).cells[0])
assert.deepEqual(L.numbers(partial).cells.slice(1), [null, null])
assert.equal(get(choice, 'leave').lottery, undefined)
assert.equal(required(get(choice, 'choose', '3').lotteryShift).slot, 3)
for (const q of [choice, first, returned, spread, coin, partial]) {
  refused(q, 'travel', 2)
  refused(q, 'scratch', '10')
  refused(q, 'mark', 'site3-4')
  bad(q, 'claim')
  bad(q, 'mark', '3')
}
bad(choice, 'pay', 'loan')
bad(first, 'spread')
bad(first, 'leave')
bad(first, 'pay', 'twenty')
bad(returned, 'change')
bad(spread, 'rub', '0,9;95,9')
bad(spread, 'tool', 'knife')
bad(partial, 'rub', '0,9;28,9')
for (const b of ['', '-1,9', '99,18', '0,18', '96,7', '1,9:2,10', '1,9;'.repeat(201) + '94,9', {}, true])
  bad(coin, 'rub', b)
for (const [key, val] of [
  ['mask', []],
  ['tool', 'stone'],
  ['slot', 6],
  ['mark', 1],
  ['change', 1],
  ['paid', 50],
] as const) {
  const invalid = copy(partial)
  Object.assign(required(required(invalid.lottery).open), { [key]: val })
  assert.equal(W.validSave(invalid), false)
}
const resume = get(partial, 'leave')
assert.equal(resume.t, choice.t + 540)
bad(resume, 'choose', '0')
bad({ ...resume, t: 19 * W.H }, 'unclip')
const day = { ...copy(resume), t: W.D + 9 * W.H, lastRest: W.D + 8 * W.H, lastMeal: W.D + 8 * W.H }
Supply.tick(day)
const back = get(roundTrip(day), 'unclip')
assert.deepEqual(back.lottery, partial.lottery)
const read = get(roundTrip(back), 'rub', '27,9;95,9')
const wrong = get(read, 'mark', String((+mark(read) + 1) % 4))
bad(wrong, 'claim')
const right = get(wrong, 'mark', mark(read))
const paid = get(roundTrip(right), 'claim')
assert.equal(paid.t, day.t)
assert.deepEqual(paid.l, day.l)
assert.equal(L.book(paid).rows[0].paid, 0)
bad(paid, 'claim')
bad(paid, 'choose', '3')
const done = get(roundTrip(paid), 'leave')
bad(done, 'claim')
assert.equal(required(play(done, 20, run).lottery).tickets, '12')
const previous = copy(sample)
delete required(previous.lottery).last
assert.deepEqual(roundTrip(previous).lottery, previous.lottery)
for (const slot of [0, 1, 2]) {
  const a = play(at(), 10, run, slot)
  assert.equal(value(a), value(sample))
  assert.equal(required(a.lottery).tickets, '1')
  assert.equal(a.t, sample.t)
}
const key = get(spread, 'tool', 'key')
const keyDone = get(key, 'rub', '95,8;0,8')
assert.deepEqual(L.numbers(keyDone), L.numbers(read))
const finalDay = { ...at(18, 51), t: W.D * 99 + 18 * W.H + 51 * 60 }
Object.assign(finalDay, { lastRest: finalDay.t, lastMeal: finalDay.t, pressureTable: [], schedule: [] })
Supply.tick(finalDay)
const finalTicket = play(finalDay, 10, run)
assert.equal(finalTicket.t, W.D * 99 + 19 * W.H)
bad({ ...at(18, 51), t: 18 * W.H + 51 * 60 + 1 }, 'choose', '1')
bad({ ...at(), t: W.end - 2 }, 'choose', '0')
const win = { ...W.step(W.create(9), 'leave').s, loc: 4 }
const paidBefore = get(get(win, 'choose', '3'), 'pay', 'mobile')
const uncovered = get(get(get(paidBefore, 'spread'), 'tool', 'key'), 'rub', '1,9;94,9')
assert.equal(L.book(uncovered).rows[0].paid, null)
assert.ok(!uncovered.l.entries.some((r) => r.label.startsWith('旧市兑付')))
assert.notEqual(mark(uncovered), '3')
const picked = get(uncovered, 'mark', mark(uncovered))
const closedTicket = get(picked, 'leave')
const nextDay = { ...copy(closedTicket), t: W.D + 10 * W.H, lastRest: W.D + 9 * W.H, lastMeal: W.D + 9 * W.H }
Supply.tick(nextDay)
const payout = get(get(roundTrip(nextDay), 'unclip'), 'claim')
assert.equal(payout.l.cash - nextDay.l.cash, 5000)
assert.equal(required(payout.l.notes) - required(nextDay.l.notes), 5000)
assert.equal(payout.t, nextDay.t)
bad(roundTrip(payout), 'claim')
const samePrice = play(win, 20, run, 5)
assert.equal(value(samePrice), value(payout))
assert.equal(samePrice.l.cash, payout.l.cash)
const oldPaid = copy(samePrice)
delete required(oldPaid.lottery).last
Object.assign(required(oldPaid.l.entries.find((r) => r.label.startsWith('旧市兑付'))), { at: win.t })
roundTrip(oldPaid)
const mixed = get(at(), 'choose', '0')
const mixBefore = copy(mixed)
assert.equal(L.method(mixed, 10, 'mobile').digital, 1000)
assert.deepEqual(mixed, mixBefore)
const dead = copy(mixed)
dead.p.charge = 0
bad(dead, 'pay', 'mobile')
const allPaper = get(dead, 'pay', 'paper')
assert.equal(allPaper.l.notes, required(dead.l.notes) - 1000)
const partialPay = copy(mixed)
partialPay.l.notes = 500
assert.equal(L.method(partialPay, 10, 'paper').paper, 500)
const noCash = copy(mixed)
noCash.l.notes = 0
bad(noCash, 'pay', 'paper')
bad(noCash, 'pay', 'twenty')
const heavy: State = {
  ...initial,
  mode: 'city',
  seed: 2030,
  t: 0,
  loc: L.zone,
  l: { ...initial.l, entries: [], cash: 14000000, notes: 14000000 },
  history: [],
}
const api = {
  pay: (s: State, label: string, amount: number) =>
    s.l.entries.push({
      id: 'pay' + s.l.entries.length,
      kind: 'cash',
      at: s.t,
      label,
      amount: -amount * 100,
      channel: 'paper',
      notes: -amount * 100,
    }),
  advance: (s: State, min: number) => {
    s.t += min * 60
  },
  assert: assert.ok,
  note: (s: State, title: string, text: string) => s.history.push({ at: s.t, title, text }),
}
for (let d = 0; d < 100; d++) {
  heavy.t = d * W.D + 9 * W.H
  for (let i = 0; i < 66; i++) {
    do {
      const [a, b] = next(heavy, 3, 'paper')
      L.act(heavy, a, b ?? '', api)
    } while (heavy.lotteryShift)
  }
}
assert.ok(L.valid(heavy))
assert.equal(required(heavy.lottery).tickets.length, 6600)
const records = heavy.l.entries.filter((v) => v.amount > 0)
assert.ok(records.every((v) => v.amount <= 50000))
const bytes = (v: unknown) => Buffer.byteLength(JSON.stringify(v))
console.log(
  'Extreme synthetic stress, 6600 receipts, summary bytes',
  bytes(heavy.lottery),
  'with ledger + diary',
  bytes({
    mode: heavy.mode,
    seed: heavy.seed,
    t: heavy.t,
    loc: heavy.loc,
    l: { entries: heavy.l.entries, cash: heavy.l.cash, notes: heavy.l.notes },
    history: heavy.history,
    lottery: heavy.lottery,
  }),
  'realized payout',
  records.reduce((sum, v) => sum + v.amount, 0) / 660000
)
console.log('Opening hours, travel, phone, coupons, ledger, save, replay and bounds passed')

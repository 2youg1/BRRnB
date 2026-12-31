import { required, jsonCopy, rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as helper from './retail-service.ts'
import type { WorldState as State } from '../src/core'
const { Supply } = runtime
const { W, Slot } = runtime
const { Retail: R, Grocer: G, Provisions: P } = runtime
const { H, D } = W
const home = W.step(W.create(2030), 'leave').s
function at(loc = 0, t = 18 * H): State {
  const s = {
    ...structuredClone(home),
    loc,
    t,
    lastMeal: t,
    lastRest: t - 7 * H,
    schedule: [],
    pressureTable: [],
  }
  Supply.tick(s)
  return s
}
function save(s: State) {
  const before = jsonCopy(s)
  assert(W.validSave(before))
  const saved = Slot.read(Slot.exportText(s)).state
  assert(saved)
  assert.deepEqual(saved.retailShift, before.retailShift)
  return saved
}
function step(s: State, a: string, b: number | string = '') {
  const before = structuredClone(s)
  const r = W.step(s, 'retail', a, String(b))
  assert.equal(r.error, undefined, a + ' ' + b + ' ' + r.error)
  assert.deepEqual(s, before)
  assert.deepEqual(r.s, W.step(before, 'retail', a, String(b)).s)
  return save(r.s)
}
function run(s: State, ...acts: string[]) {
  for (const act of acts) {
    const [action, value] = act.split(':')
    s = step(s, action, value)
  }
  return s
}
function refuse(s: State, ...args: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|Cannot read|not a function/)
  assert.deepEqual(r.events, [])
  assert.deepEqual(r.s, before)
  assert.deepEqual(s, before)
  return r.error
}
function broken(s: State, corrupt: (shift: NonNullable<State['retailShift']>) => void) {
  const bad = structuredClone(s)
  assert.ok(bad.retailShift != null)
  corrupt(bad.retailShift)
  assert(!W.validSave(bad))
}
const original = at()
assert.equal(save(original).retailShift, undefined)
for (const args of [
  ['grocer', 'shop', { items: { v01: 1 } }],
  ['grocer', 'mart', { items: { b01: 1 } }],
  ['pantry', 'bag'],
  ['pantry', 'box'],
  ['buy', 'tool'],
  ['retail', 'pay', 1],
  ['retail', 'door', 'online'],
])
  refuse(original, ...args)
const enter = run(original, 'door:mart')
refuse(enter, 'retail', 'pick', 'v01')
refuse(enter, 'travel', 1)
refuse(enter, 'grocer', 'online', { items: { d13: 2 } })
refuse(enter, 'inn', 'bell')
refuse(enter, 'mark', 'shop-0')
const meal = run(enter, 'take:hand', 'go:0', 'red:b19')
refuse(meal, 'retail', 'red', 'b19')
refuse(meal, 'retail', 'pick', 'v01')
refuse(meal, 'retail', 'pay', 8)
refuse(meal, 'retail', 'leave')
broken(meal, (p) => p.zone++)
broken(meal, (p) => (p.items[0].qty = 2))
broken(meal, (p) => (p.items[0].id = 'b9000'))
broken(meal, (p) => (p.items[0].id = 'v01'))
broken(meal, (p) => (p.read = true))
const offered = R.product(meal, 'b19')
const sale = R.markdown(meal, offered)
assert.ok(offered && 'days' in offered)
assert(sale > 0 && sale < offered.price)
const pair = run(meal, 'pick:b19')
assert.equal(R.quote(pair).total, offered.price + sale)
const gone = run(pair, 'drop:1', 'leave:return')
assert.equal(gone.l.cash, original.l.cash)
assert.equal(P.qty(gone, 'b19'), 0)
assert.equal(required(G.quote(gone, 'mart', 'b19')).stock, offered.stock)
const queued = run(pair, 'back', 'go:3', 'pick:f71', 'back', 'go:9', 'pick:s18', 'queue')
const lanes = R.queues(queued)
const faster = step(
  queued,
  'join',
  lanes.findIndex((l) => !l.delay)
)
const slower = step(
  queued,
  'join',
  lanes.findIndex((l) => l.delay)
)
assert(faster.t < slower.t)
const lifted = run(faster, 'lift:0')
refuse(lifted, 'retail', 'scan')
refuse(lifted, 'retail', 'bag', 0)
const wrong = run(lifted, 'turn', 'scan', 'bag:0', 'lift:3', 'scan')
assert.match(refuse(wrong, 'retail', 'bag', 0), /压扁/)
broken(wrong, (p) => p.bags[1].push(0))
broken(wrong, (p) => p.bags[0].push(3))
const correct = run(wrong, 'aside', 'unpack:0', 'aside', 'lift:3', 'scan', 'bag:0', 'lift:2', 'turn', 'scan')
assert.match(refuse(correct, 'retail', 'bag', 0), /保冷袋/)
const packed = run(correct, 'bag:1', 'lift:0', 'turn', 'scan', 'bag:0', 'lift:1', 'scan', 'bag:0')
const due = R.quote(packed)
refuse(packed, 'retail', 'pay', due.total - 1)
const poor = structuredClone(packed)
poor.l.notes = 0
poor.l.cash = due.total * 100 - 1
assert.match(refuse(poor, 'retail', 'pay', due.total), /余额/)
const off = structuredClone(packed)
off.l.notes = 0
off.p.charge = 0
assert.match(refuse(off, 'retail', 'pay', due.total), /手机/)
const slip = step(packed, 'pay', due.total)
assert.equal(original.l.cash - slip.l.cash, due.total * 100)
assert.equal(slip.l.entries.length, original.l.entries.length + 1)
assert.ok(slip.retailShift != null)
assert.ok(slip.retailShift.slip != null)
assert.equal(slip.retailShift.slip.paid, due.total)
assert.equal(G.water(slip).uses, 3)
assert.equal(P.qty(slip, 'b19'), 2)
assert.ok(slip.pantry != null)
const lots = slip.pantry.lots.filter((r) => r.key === 'b19')
assert.deepEqual(
  lots.map((l) => l.printed - slip.t),
  [D, D * offered.days]
)
assert.ok(slip.grocer != null)
assert.ok(slip.grocer.marked != null)
assert(slip.grocer.marked['0/b19'])
refuse(slip, 'retail', 'pay', due.total)
broken(slip, (p) => required(p.slip).lines[0][2]++)
const out = run(slip, 'leave')
assert.equal(R.markdown(out, G.quote(out, 'mart', 'b19')), 0)
const locked = run(at(0, 22 * H), 'door:mart')
assert.match(refuse(locked, 'retail', 'take', 'hand'), /营业时间/)
assert.equal(step(locked, 'leave').t, 22 * H)
const late = run(at(0, 22 * H - 120), 'door:mart', 'take:wheel', 'go:9', 'pick:v01', 'queue', 'join:0')
assert.ok(late.retailShift != null)
assert.equal(late.retailShift.stage, 'door')
assert.equal(P.qty(late, 'v01'), 0)
const midnight = run(at(5, D - 120), 'door:shop', 'take:wheel', 'go:9', 'pick:v01', 'queue', 'join:1')
assert.ok(midnight.retailShift != null)
assert.equal(midnight.retailShift.stage, 'door')
assert.equal(midnight.l.cash, original.l.cash)
const last = W.step(
  { ...original, t: W.end - 30, lastMeal: W.end - 30, lastRest: W.end - 30 },
  'retail',
  'door',
  'depot'
).s
const end = W.step(last, 'retail', 'take', 'hand').s
assert.equal(end.mode, 'end')
assert(!end.retailShift)
const tools = helper.play(at(), 'buy', 'tool')
assert(!tools.error)
assert.equal(tools.s.locker, 'rear')
assert.equal(tools.s.t - original.t, 600)
const toolShop = run(tools.s, 'door:depot', 'take:hand')
refuse(toolShop, 'retail', 'pick', 'tool')
const hot = helper.play(at(), 'grocer', 'shop', { items: { n01: 2 } })
assert(!hot.error)
assert.equal(G.water(hot.s).uses, 1)
assert.equal(hot.s.t - original.t, 420)
const forced = run(
  at(),
  'door:mart',
  'take:hand',
  'go:0',
  'pick:b02',
  'pick:b02',
  'pick:b02',
  'pick:b02',
  'pick:b02',
  'pick:b02'
)
refuse(forced, 'retail', 'pick', 'b03')
const swap = run(forced, 'swap', 'pick:b03')
assert.ok(swap.retailShift != null)
assert.equal(R.count(swap.retailShift), 7)
assert.equal(swap.t - forced.t, 60)
const redeemed = helper.play(at(), 'grocer', 'mart', { items: { b01: 1, b02: 1, b03: 1 } })
assert(!redeemed.error && G.coupon(redeemed.s))
refuse(run(redeemed.s, 'door:mart', 'take:hand', 'go:0', 'pick:b02'), 'retail', 'coupon')
const again = helper.play(redeemed.s, 'grocer', 'mart', { items: { b02: 2 }, coupon: true })
assert(!again.error && !G.coupon(again.s))
const couponTill = run(
  redeemed.s,
  'door:mart',
  'take:hand',
  'go:0',
  'pick:b02',
  'pick:b02',
  'queue',
  'join:0',
  'lift:0',
  'scan',
  'bag:0',
  'coupon'
)
const redeemedSlip = step(couponTill, 'pay', R.quote(couponTill).total)
assert.ok(redeemedSlip.retailShift != null)
assert.ok(redeemedSlip.retailShift.slip != null)
assert.equal(redeemedSlip.retailShift.slip.discount, 6)
broken(redeemedSlip, (p) => (p.coupon = false))
assert.equal(
  redeemed.s.l.cash - again.s.l.cash,
  (2 * required(G.quote(redeemed.s, 'mart', 'b02')).price - 6) * 100
)
console.log(
  'Retail: timed lanes, two dates, packing mistakes, counter, cross-day, coupon, receipts and restore passed'
)

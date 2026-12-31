import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as helper from './produce-service.ts'
import { transact } from './motors-service.ts'
import { jsonCopy as copy, required } from './service.ts'

const { Garage } = runtime

const { W, Slot } = runtime
const { Produce: P, Grocer: G, Pantry, Provisions: I, Supply } = runtime
const { H, D } = W
const start = W.step(W.create(2030), 'leave').s

function at(loc = 0, t = 10 * H) {
  const s = { ...copy(start), loc, t, lastMeal: t, lastRest: t - 7 * H, schedule: [], pressureTable: [] }
  Supply.tick(s)
  return s
}
function save(s: State) {
  assert(W.validSave(copy(s)))
  const a = Slot.read(Slot.exportText(s)).state
  assert(a)
  assert.deepEqual(a.produceShift, s.produceShift)
  return a
}
function doIt(s: State, ...args: WorldCommand) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  assert(!r.error, JSON.stringify(args) + ' ' + r.error)
  assert.deepEqual(s, before)
  assert.deepEqual(W.step(before, ...args), r)
  return save(r.s)
}
function run(s: State, ...actions: string[]) {
  for (const action of actions) {
    const [key, value] = action.split(':')
    s = value === undefined ? doIt(s, 'produce', key) : doIt(s, 'produce', key, value)
  }
  return s
}
function deny(s: State, ...args: WorldCommand) {
  const old = structuredClone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|Cannot read|not a function/)
  assert.deepEqual(s, old)
  assert.deepEqual(r.s, old)
  assert.deepEqual(r.events, [])
  return r.error
}
function refuse(s: State, ...args: [action: string, value?: string | number]) {
  return deny(s, 'produce', ...args)
}
type Shift = NonNullable<State['produceShift']>
function rejectSave(s: State, change: (p: Shift) => void) {
  const t = copy(s)
  change(required(t.produceShift))
  assert(!W.validSave(t))
}
function until(s: State, items: Record<string, number>, stage: string) {
  const plan = helper.plan('grocer', 'market', { items })
  for (let j = 0; j < 350; j++) {
    if (s.produceShift?.stage === stage) return s
    s = doIt(s, ...helper.command(s, plan))
  }
  throw Error(stage)
}
const base = at()
assert.equal(save(base).produceShift, undefined)
deny(base, 'grocer', 'market', { items: { f17: 1 } })
deny(base, 'pantry', 'buy', 'egg')
refuse(base, 'pay', 0)
refuse(base, 'enter', 'mart')
refuse(at(3), 'enter', 'market')
const lane = run(base, 'enter:market')
for (const args of [
  ['mark', 'shop-1'],
  ['grocer', 'online', { items: { d13: 2 } }],
  ['retail', 'door', 'mart'],
  ['travel', 1],
  ['wait', 30],
  ['kitchen', 'start', 'bench-f17'],
] as const)
  deny(lane, ...args)
refuse(lane, 'enter', 'veg')
refuse(lane, 'pack')
const rack = run(lane, 'stall:0')
refuse(rack, 'lot', 'f36')
refuse(rack, 'lot', '__proto__')
const chosen = run(rack, 'lot:f17', 'pick:0')
const preview = P.beam(chosen)
assert(preview.item != null)
assert.equal(preview.item.mark, '压伤')
assert.equal(preview.item.delta, 2)
assert.equal(preview.set, 0)
assert.equal(preview.balance, preview.paper)
const faults: ((b: NonNullable<Shift['beam']>) => void)[] = [
  (b) => (b.poise = 21),
  (b) => (b.trim = 5),
  (b) => (b.cut = 1),
  (b) => (b.qty = 0),
  (b) => (b.sample = 3),
  (b) => (b.id = 'f55'),
  (b) => b.at++,
]
for (const bad of faults) rejectSave(chosen, (p) => bad(required(p.beam)))
refuse(chosen, 'pay', 3)
refuse(chosen, 'tag')
refuse(chosen, 'slide', 21)
refuse(chosen, 'qty', 4)
const blind = run(chosen, 'bid:1')
assert.equal(required(blind.produceShift?.beam).cut, 0)
const marked = run(blind, 'flip', 'bid:1')
assert.equal(required(marked.produceShift?.beam).cut, 1)
refuse(marked, 'bid', 1)
const gross = run(marked, 'pan')
assert.match(refuse(gross, 'zero'), /空盘/)
refuse(gross, 'qty', 2)
refuse(gross, 'flip')
const tare = run(gross, 'pan', 'zero')
assert.equal(P.beam(tare).balance, 0)
const heavy = run(tare, 'pan', 'slide:17', 'slide:0', 'slide:' + preview.position)
assert.match(refuse(heavy, 'tag'), /沉/)
const light = run(heavy, 'less', 'less', 'less')
assert.match(refuse(light, 'tag'), /翘/)
const packed = run(light, 'more', 'tag', 'pack', 'hold:0', 'bag:0')
refuse(packed, 'pay', 2)
refuse(packed, 'leave')
refuse(packed, 'bag', 0)
const wrapped = run(packed, 'tie:0')
assert.equal(P.quote(wrapped).total, 2)
assert.equal(P.quote(wrapped).min, 10)
refuse(wrapped, 'pay', 3)
const poor = copy(wrapped)
poor.l.cash = 199
poor.l.notes = 0
assert.match(refuse(poor, 'pay', 2), /余额/)
const off = copy(wrapped)
off.p.charge = 0
off.l.notes = 0
assert.match(refuse(off, 'pay', 2), /手机/)
const paid = run(wrapped, 'pay:2')
assert.equal(paid.t - base.t, 900)
assert.equal(base.l.cash - paid.l.cash, 200)
assert.equal(paid.l.entries.length, base.l.entries.length + 1)
assert.equal(I.qty(paid, 'f17'), 1)
assert.equal(G.water(paid).uses, 0)
const lot = required(paid.pantry).lots.find((v) => v.key === 'f17')
assert(lot != null)
assert.equal(lot.blemish, '压伤')
assert(lot.until < lot.printed)
assert.equal(lot.printed - paid.t, required(I.item('f17')).days * D)
assert.match(Pantry.condition(lot), /压伤/)
assert(Pantry.season(required(I.item('f17')), lot).taste < required(I.item('f17')).taste)
refuse(paid, 'pay', 2)
refuse(paid, 'back')
rejectSave(paid, (p) => required(p.slip).rows[0][2]++)
rejectSave(paid, (p) => (p.tied[0] = false))
rejectSave(paid, (p) => p.bags[1].push(0))
const out = run(paid, 'leave')
assert.equal(P.goods(out, 'f17').stock, P.goods(base, 'f17').stock - 1)
const escaped = run(wrapped, 'leave:return')
assert.equal(escaped.t, wrapped.t)
assert.equal(escaped.l.cash, base.l.cash)
assert.equal(I.qty(escaped, 'f17'), 0)
const top = run(chosen, 'back', 'back', 'leave')
assert.equal(top.t, base.t + 60)
const good = helper.play(base, 'grocer', 'market', { items: { f17: 1 } })
assert(!good.error)
assert.equal(good.s.l.cash, base.l.cash - 300)
assert(!required(good.s.pantry?.lots.find((v) => v.key === 'f17')).blemish)
assert(good.events.some((e) => e.title.includes('小票')))
const queue = until(base, { f36: 3, f17: 1, d45: 1 }, 'pack')
const seafood = run(queue, 'hold:0', 'bag:1', 'hold:2')
assert.match(refuse(seafood, 'bag', 1), /串水/)
const protectedBag = run(seafood, 'line:1', 'bag:1')
const mixed = run(protectedBag, 'lift:1', 'bag:0', 'hold:1', 'bag:0', 'tie:1', 'tie:0')
rejectSave(mixed, (p) => (p.held = 0))
const invoice = P.quote(mixed)
assert.equal(invoice.total, 66)
const full = run(mixed, 'pay:66', 'leave')
assert(G.coupon(full))
assert.equal(I.qty(full, 'd45'), 1)
assert.equal(I.qty(full, 'f36'), 3)
const again = helper.play(full, 'grocer', 'market', { items: { d48: 1 }, coupon: true })
assert(!again.error, again.error)
assert.equal(full.l.cash - again.s.l.cash, (P.goods(full, 'd48').price - 6) * 100)
assert(!G.coupon(again.s))
const squash = run(until(base, { f19: 1, f08: 1 }, 'pack'), 'hold:0', 'bag:0', 'hold:1')
assert.match(refuse(squash, 'bag', 0), /软货/)
const right = run(squash, 'hold:1', 'lift:0', 'hold:0', 'hold:1', 'bag:0', 'hold:0', 'bag:0', 'tie:0')
assert(P.done(required(right.produceShift)))
const back = run(right, 'undo:0', 'lift:0', 'drop')
assert.deepEqual(required(back.produceShift).bags, [[0], []])
const rain = run(at(0, 28 * D + 8 * H), 'enter:market', 'stall:0', 'lot:f17')
const chilly = P.beam(rain).q
assert(W.forecast(rain).storm)
assert.equal(P.bundleSize(rain, chilly, rain.t), 4)
const spots = [0, 1, 2].map((i) => P.bundle(rain, chilly, i).mark)
assert(spots.includes('霜斑'))
assert(spots.includes(''))
const iced = run(rain, 'pick:' + spots.indexOf('霜斑'), 'flip', 'bid:1', 'zero', 'pan')
const m = P.beam(iced)
const adjusted = run(
  iced,
  'slide:' + m.position,
  ...Array<string>(Math.abs(required(m.item).delta)).fill(required(m.item).delta < 0 ? 'more' : 'less')
)
const ready = run(adjusted, 'tag', 'pack', 'hold:0', 'bag:0', 'tie:0')
const house = run(ready, 'pay:' + P.quote(ready).total, 'leave')
assert(required(house.pantry).lots.some((v) => v.key === 'f17' && v.blemish === '霜斑' && required(v.frost) >= H))
const day = at(0, 13 * H)
assert(P.closing(day))
assert(!P.closing(at(1, 13 * H)))
const left = run(day, 'enter:market', 'stall:0', 'lot:f17', 'pick:0', 'bid:1')
assert.equal(required(left.produceShift?.beam).cut, 1)
const closed = run(at(0, 14 * H), 'enter:market')
assert.match(refuse(closed, 'stall', 0), /营业/)
for (const [zone, close] of [
  [0, 14 * H],
  [1, 16 * H],
] as const) {
  const late = run(at(zone, close - 60), 'enter:market', 'stall:0')
  assert.equal(late.t, close)
  assert(late.produceShift != null)
  assert.equal(late.produceShift.stage, 'lane')
  assert.equal(late.produceShift.rack, -1)
  assert.equal(late.l.cash, base.l.cash)
  const gone = run(late, 'leave')
  assert(!gone.produceShift)
  assert.equal(gone.l.cash, base.l.cash)
}
const lastOrder = helper.play(at(0, 14 * H - 900), 'grocer', 'market', { items: { f17: 1 } })
assert(!lastOrder.error)
assert.equal(lastOrder.s.t, 14 * H)
assert.equal(I.qty(lastOrder.s, 'f17'), 1)
assert(!lastOrder.s.produceShift)
for (const over of [0, 1]) {
  const edge = run(until(at(0, 14 * H - 900 + over), { f17: 1 }, 'pack'), 'hold:0', 'bag:0', 'tie:0')
  const cost = P.quote(edge).total
  if (over) assert.match(refuse(edge, 'pay', cost), /打烊/)
  else assert.equal(run(edge, 'pay:' + cost, 'leave').t, 14 * H)
}
const near = run(until(at(0, 14 * H - 600), { f17: 1 }, 'pack'), 'hold:0', 'bag:0', 'tie:0')
assert.match(refuse(near, 'pay', P.quote(near).total), /打烊/)
const port = run(at(1, 15 * H), 'enter:market', 'stall:1')
assert.equal(required(port.produceShift).stage, 'stall')
const s0 = at(0, 23 * H + 59 * 60)
const side = run(s0, 'enter:egg', 'side:fruit', 'side:egg', 'bag:0', 'tie:0')
assert.equal(side.t, D)
refuse(side, 'side', 'fruit')
refuse(side, 'bag', 1)
refuse(side, 'coupon')
const egg = P.quote(side)
const supper = run(side, 'pay:' + egg.total, 'leave:pantry')
assert.equal(supper.t - s0.t, 600)
assert.equal(Pantry.stock(required(supper.pantry), 'egg', supper.t), 1)
assert.equal(supper.l.cash, s0.l.cash - egg.total * 100)
const ate = doIt(supper, 'pantry', 'eat', 'egg')
assert.equal(Pantry.stock(required(ate.pantry), 'egg', ate.t), 0)
const sold = transact(doIt(at(), 'garage', 'review', 'sell'), 'sell')
assert.equal(Garage.model(sold), 'none')
const quick = helper.play(sold, 'pantry', 'buy', 'veg')
assert(!quick.error, quick.error)
assert.equal(quick.s.t - sold.t, 600)
const shortage = run(base, 'enter:fruit')
Supply.remove(shortage, 'fruit', shortage.loc, P.goods(shortage, 'fruit').stock, 'sold')
assert.match(refuse(shortage, 'side', 'fruit'), /卖完/)
const last = at(0, W.end - 90)
const winter = run(last, 'enter:egg', 'side:egg', 'bag:0', 'tie:0')
assert.match(refuse(winter, 'pay', P.quote(winter).total), /入春/)
const end = run(winter, 'undo:0', 'tie:0')
assert.equal(end.mode, 'end')
assert(!end.produceShift)
console.log(
  'Produce · weighing, hand sorting, bargaining, receipt, mixed bags, supply, sunset, no van, midnight and restore passed'
)

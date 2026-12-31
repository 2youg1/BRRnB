import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as station from './pickup-service.ts'
import { required, jsonCopy as roundtrip, rawStep } from './service.ts'

const { Fabrics, Supply, Winter } = runtime
const { W, Slot } = runtime
const { Platform: P, Provisions: I, Grocer: G } = runtime
function at(z = 0, d = 1, h = 10) {
  const s = W.step(W.create(2030), 'leave').s
  s.loc = z
  s.t = (d - 1) * W.D + h * W.H
  s.schedule = []
  s.pressureTable = []
  s.lastMeal = s.lastRest = s.t
  s.subs.shop = { tier: 2, until: s.t + W.D }
  Supply.tick(s)
  return s
}
function apply(s: State, ...args: WorldCommand) {
  const old = roundtrip(s)
  const r = W.step(s, ...args)
  assert.deepEqual(roundtrip(s), old)
  assert.ok(!r.error, JSON.stringify(args) + ' · ' + r.error)
  assert.ok(!r.s.failure, r.s.failure)
  assert.ok(P.valid(roundtrip(r.s)))
  assert.ok(W.validSave(roundtrip(r.s)), JSON.stringify(args))
  assert.deepEqual(roundtrip(W.step(old, ...args).s), roundtrip(r.s))
  return r.s
}
function refuse(s: State, ...args: unknown[]) {
  const old = roundtrip(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error)
  assert.doesNotMatch(r.error, /Cannot read|undefined|not a function/)
  assert.deepEqual(roundtrip(r.s), old)
  assert.deepEqual(r.events, [])
}
const next = (s: State, cmd: string, id = 1) =>
  cmd === 'collect' ? required(station.visit(s, apply, id)) : apply(s, 'platform', cmd, id)
const pickup = (s: State, id?: number) => next(next(s, 'wait', id), 'collect', id)
const send = (s: State, items: Record<string, number>, express = false) =>
  apply(s, 'platform', 'takeout', station.meal(s, items, express))
const mart = (s: State, items: Record<string, number>, express = false, coupon = false) =>
  apply(s, 'grocer', 'online', station.mart(s, items, express, coupon))
const checks = () => {
  const v = P.split({ kind: 'meal', minutes: 24, subtotal: 20 })
  assert.deepEqual([v.total, v.merchant, v.fee, v.commission, v.rider, v.platform], [28, 13, 8, 7, 4, 11])
  for (const kind of ['ride', 'meal', 'haul', 'mart'] as const)
    for (const minutes of [12, 18, 30, 35, 45, 100]) {
      const subtotal = kind === 'meal' ? 20 : kind === 'mart' ? 150 : 0
      const regular = P.split({ kind, minutes, subtotal })
      const express = P.split({ kind, minutes, subtotal, express: true })
      assert.equal(regular.fee * 2, express.fee)
      assert.equal(regular.total, regular.merchant + regular.rider + regular.platform)
      assert.equal(regular.rider, Math.floor(regular.fee / 2))
      assert.equal(regular.deliveryCommission, Math.ceil(regular.fee / 2))
      assert.equal(regular.commission, Math.ceil(regular.subtotal / 3))
    }
  const s = at()
  assert.ok(P.valid(s))
  const menu = P.meals(s)
  assert.equal(menu.length, 20)
  assert.equal(new Set(menu.map((v) => v.from)).size, 4)
  const main = menu[0],
    other = menu[5]
  assert.match(P.basket(s, { [main.id]: 1 }).reason, /满 ¥18/)
  assert.match(P.basket(s, { [main.id]: 1, [other.id]: 1 }).reason, /不同店/)
  assert.match(P.basket(s, { t03: 4, t04: 1 }).reason, /主食/)
  for (const items of [
    { t01: -1 },
    { t02: 2 },
    { t01: 1.5 },
    { t01: 7 },
    { t230: 1 },
    { t241: 1 },
    { t01: '1' },
    null,
    {},
    [],
  ])
    refuse(s, 'platform', 'takeout', { items })
  const sub = at()
  delete sub.subs.shop
  refuse(sub, 'platform', 'takeout', { items: { t01: 1 } })
  const paid = send(s, { t00: 1, t03: 1 })
  assert.equal(paid.l.cash, s.l.cash - 2700)
  assert.equal(required(paid.supply).sold - required(s.supply).sold, 2)
  assert.equal(paid.t, s.t + 120)
  assert.equal(P.food(paid).length, 0)
  refuse(paid, 'platform', 'collect', 1)
  refuse({ ...paid, loc: 1 }, 'platform', 'wait', 1)
  const ready = next({ ...paid, subs: {} }, 'wait')
  assert.equal(P.orders(ready)[0].status, '已到站')
  refuse({ ...ready, loc: 1 }, 'platform', 'collect', 1)
  const received = next(ready, 'collect')
  assert.equal(P.orders(received).length, 0)
  refuse(received, 'platform', 'collect', 1)
  assert.equal(I.payload(received), I.payload(s) + 480)
  const ate = next(received, 'eat', 2)
  assert.equal(P.food(ate).length, 1)
  assert.equal(required(ate.eaten.at(-1)).label, '白菜炖肉')
  assert.equal(I.payload(ate), I.payload(s) + 65)
  const reorder = send(paid, { t01: 1 })
  assert(reorder.supply != null)
  assert.equal(reorder.supply.sold, required(paid.supply).sold)
  const third = send(reorder, { t01: 1 })
  assert.equal(required(third.supply).sold, reorder.supply.sold + 1)
  refuse(third, 'platform', 'takeout', { items: { t01: 1 } })
  const edits: ((q: NonNullable<State['platform']>['orders'][number]) => void)[] = [
    (q) => Object.assign(q, { total: q.total + 1 }),
    (q) => Object.assign(q.lines[0], { qty: 0 }),
    (q) => Object.assign(q, { expires: q.expires + 10 * W.D }),
    (q) => Object.assign(q, { zone: q.zone + 1 }),
    (q) => Object.assign(q, { due: q.due + 1 }),
    (q) => Object.assign(q, { rider: q.rider + 1 }),
  ]
  for (const mutate of edits) {
    const bad = roundtrip(paid)
    mutate(required(bad.platform).orders[0])
    assert.ok(!W.validSave(bad))
  }
}
function temperature() {
  const late = at(5, 1, 23)
  late.t += 50 * 60
  const supper = send(late, { t51: 1 })
  const arrived = next(supper, 'wait')
  assert.equal(W.day(arrived), 2)
  assert.equal(P.orders(arrived)[0].expires, late.t + 6 * W.H)
  const fresh = send(arrived, { t51: 1 })
  assert.equal(required(fresh.supply).sold, required(arrived.supply).sold + 1)
  assert.equal(required(fresh.platform?.halves)[5], 2)
  const held = mart(late, { mat: 1 })
  const afterMidnight = apply(held, 'wait', 30)
  assert.equal(W.day(afterMidnight), 2)
  assert.match(required(P.home(afterMidnight).find((q) => q.id === 'mat')).reason, /签收/)
  refuse(afterMidnight, 'grocer', 'online', { items: { mat: 1 } })
  const complete = pickup(afterMidnight)
  assert.equal(complete.bedding, 'mat')
  const s = at()
  const sku = P.meals(s)[6].id
  const items = { [sku]: 2 }
  const q = P.basket(s, items)
  const fast = P.basket(s, items, true)
  assert.ok(q.min > fast.min && fast.fee === q.fee * 2)
  const normal = pickup(send(s, items)),
    quick = pickup(send(s, items, true))
  assert.equal(P.food(normal)[0].hot, false)
  assert.equal(P.food(quick)[0].hot, true)
  assert.equal(P.food(quick)[0].qty, 2)
  const later = next(quick, 'eat', 2)
  assert.equal(P.food(later)[0].qty, 1)
  assert.ok(required(later.metabolism).spiceHeat > required(next(normal, 'eat', 2).metabolism).spiceHeat)
  const cold = structuredClone(quick)
  cold.t += W.H
  assert.equal(P.food(cold)[0].hot, false)
  cold.t += 6 * W.H
  P.tick(cold, { note: () => {} })
  assert.equal(P.payload(cold), 0)
  const missed = send(s, items)
  const cash = missed.l.cash
  missed.t += 7 * W.H
  let expired = 0
  P.tick(missed, {
    note: () => {
      expired++
    },
  })
  P.tick(missed, {
    note: () => {
      expired++
    },
  })
  assert.equal(expired, 1)
  assert.equal(P.orders(missed).length, 0)
  assert.equal(missed.l.cash, cash)
  const peak = W.forecast(s).coldest
  const ice = at(0, peak, 12)
  const hot = P.meals(ice).find((v) => v.stock && v.group === '热饭' && v.price >= 18)
  assert.ok(P.meals(ice).some((v) => !v.stock))
  assert.ok(hot)
  const ticket = send(ice, { [hot.id]: 1 })
  assert.equal(required(ticket.soupStubs)[hot.from], peak)
  assert.ok(!Winter.kitchen(ticket, hot.from).open)
  refuse(ticket, 'platform', 'takeout', { items: { [hot.id]: 1 } })
  console.log('Hot meals', sku, 'regular', q.min, q.fee, 'express', fast.min, fast.fee, 'coldest', peak)
}
function fittedDelivery() {
  const start = at(5)
  I.receive(start, required(I.item('d04')), 1)
  Fabrics.buy(start, 'bag')
  const order = mart(start, { mat: 1, d06: 1 })
  const floor = { f: 'F', z: 0, turn: 0 } as const
  const blocked = apply(order, 'fitout', { _tag: 'Install', t: 'bin', u: 12, v: 4, ...floor })
  const ready = next(blocked, 'wait')
  assert.equal(P.orders(ready)[0].reason, '')
  const returned = next(ready, 'collect')
  assert.equal(returned.t, ready.t + P.orders(ready)[0].seconds)
  assert.equal(returned.pickupShift, undefined)
  assert.equal(returned.bedding, 'bag')
  assert.deepEqual(returned.fitout, ready.fitout)
  assert.equal(returned.heat, ready.heat)
  assert(returned.platform != null)
  assert.deepEqual(returned.platform.orders[0].lines, required(ready.platform).orders[0].lines)
  assert.equal(returned.platform.orders[0].checked, 2)
  assert.equal(P.orders(returned)[0].id, 1)
  const saved = Slot.read(JSON.stringify(returned))
  assert.ok(saved.state, saved.reason)
  const moved = apply(saved.state, 'fitout', { _tag: 'Place', id: 1, u: 6, v: 18, ...floor })
  const done = next(moved, 'collect')
  assert.equal(done.t - moved.t, P.orders(moved)[0].seconds)
  assert.equal(done.bedding, 'mat')
  assert.equal(done.heat, ready.heat + 1)
  assert.equal(done.l.cash, ready.l.cash)
  assert.equal(P.orders(done).length, 0)
  assert.ok(Slot.read(JSON.stringify(done)).state)
}
function groceries() {
  const s = at(5)
  const items = { v03: 4, d06: 3 }
  const q = G.basket(s, 'online', items)
  assert('delivery' in q)
  assert.notEqual(q.bundle, 0)
  assert.equal(q.total, q.fee + q.subtotal + q.pack - q.bundle)
  assert.equal(q.total, q.rider + q.platform + q.merchant)
  assert.ok(q.grams >= 6000 && q.litres >= 6)
  const fast = G.basket(s, 'online', items, false, true)
  const light = G.basket(s, 'online', { d06: 4 })
  assert.ok(fast.min < q.min && fast.fee === q.fee * 2 && light.fee < q.fee)
  const waiting = mart(s, items)
  const extended = roundtrip(waiting)
  Object.assign(required(extended.platform?.orders[0].lines.find((line) => line.id === 'v03')), { days: 3650 })
  const restored = Slot.read(JSON.stringify(extended))
  assert.ok(restored.state, restored.reason)
  assert.equal(
    required(P.orders(restored.state)[0].lines.find((line) => line.id === 'v03')).days,
    required(I.item('v03')).days
  )
  assert.equal(I.qty(waiting, 'v03'), 0)
  assert.equal(waiting.heat, s.heat)
  assert.equal(required(waiting.supply).sold, required(s.supply).sold + 1)
  assert.equal(waiting.l.cash, s.l.cash - 100 * q.total)
  assert.equal(required(G.quote(waiting, 'online', 'v03')).stock, 4)
  assert.equal(G.coupon(waiting), null)
  const before = next(waiting, 'wait')
  const done = next(before, 'collect')
  assert.equal(done.t - before.t, q.handling * 60)
  assert.equal(done.heat, s.heat + 3)
  assert.equal(I.qty(done, 'v03'), 4)
  assert.equal(required(done.pantry?.lots.find((v) => v.key === 'v03')).born, s.t)
  assert.equal(P.orders(done).length, 0)
  assert.equal(G.water(done).uses, 0)
  const cot = G.basket(s, 'online', { mat: 1 })
  assert('delivery' in cot && 'delivery' in light)
  assert.ok(cot.fee > q.fee && cot.litres > 80 && cot.handling > q.handling)
  const bed = mart(s, { mat: 1 })
  assert.equal(bed.bed, s.bed)
  assert.ok(G.coupon(bed))
  refuse(bed, 'grocer', 'online', { items: { mat: 1 } })
  refuse(s, 'grocer', 'online', { items: { mat: 1, flat: 1 } })
  const installed = pickup(bed)
  assert.equal(installed.bedding, 'mat')
  const used = mart(installed, { d06: 4 }, false, true)
  assert.equal(G.coupon(used), null)
  const discounted = P.orders(used)[0]
  assert('voucher' in discounted)
  assert.equal(discounted.voucher, 6)
  const reserve = mart(s, { d13: 1, d06: 1 })
  refuse(reserve, 'grocer', 'online', { items: { d13: 1, d06: 1 } })
  const weak = at(9, 68)
  assert.match(G.basket(weak, 'online', { d17: 1 }).reason, /信号弱/)
  console.log('Market delivery', light.fee, q.fee, cot.fee, 'handling', light.handling, q.handling, cot.handling)
}
checks()
temperature()
fittedDelivery()
groceries()
console.log(
  'Platform: quotes, admission, allocations, schedules, inventory, collection, reloading and hot food verified.'
)

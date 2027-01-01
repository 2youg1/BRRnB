import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as station from './pickup-service.ts'
import followRoute from './follow-route.ts'
import { jsonCopy as copy, required, rawStep } from './service.ts'

const { Grocer, Ledger, Pickup, Supply } = runtime
const { W, Slot } = runtime
const { Platform: P, Provisions: I } = runtime
const { H, D } = W
function at(loc = 0, t = 10 * H) {
  const s = W.step(W.create(2030), 'leave').s
  Object.assign(s, {
    loc,
    t,
    lastMeal: t,
    lastRest: t,
    schedule: [],
    pressureTable: [],
    subs: { shop: { tier: 2, until: t + D } },
  })
  Supply.tick(s)
  return s
}
function go(s: State, ...args: WorldCommand) {
  const original = copy(s)
  const result = W.step(s, ...args)
  assert.deepEqual(copy(s), original)
  assert.equal(result.error, undefined, JSON.stringify(args) + ' ' + result.error)
  assert.ok(W.validSave(result.s), JSON.stringify(args))
  assert.deepEqual(copy(W.step(original, ...args).s), copy(result.s))
  const decoded = Slot.decode(Slot.exportText(result.s))
  assert.ok(decoded, JSON.stringify(args))
  return decoded
}
function refuse(s: State, ...args: unknown[]) {
  const original = copy(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /Cannot read|not a function|undefined/)
  assert.deepEqual(r.events, [])
  assert.equal(r.s, s)
  assert.deepEqual(copy(s), original)
}
const order = (s: State, items: Record<string, number> = { t01: 1, t03: 1 }) =>
  go(s, 'platform', 'takeout', station.meal(s, items))
const first = (s: State) => P.orders(s)[0]
const room = (s: State, a: string, b = '1') => go(s, 'pickup', a, b)
const wait = (s: State, id = 1) => go(s, 'platform', 'wait', id)
const enter = (s: State) => room(s, 'open', first(s).id + '.' + first(s).slot)
const open = (s: State) => room(room(enter(s), 'pull'), 'tear')
function digital(s: State, left: number) {
  const cash = copy(s)
  assert.ok(Ledger.post(cash.l, 'pay' + ++cash.seq, '生活杂费', left - W.digital(s), s.t, 0, 'mobile'))
  return cash
}
function price() {
  const s = at()
  const args = station.meal(s, { t01: 1, t03: 1 })
  const price = P.basket(s, args.items).total * 100
  assert.equal(price, 3200)
  for (const extra of [
    { plate: '' },
    { plate: '13' },
    { plate: 12 },
    { plate: '012' },
    { stamp: '' },
    { express: true },
    { items: { t01: 2 } },
  ])
    refuse(s, 'platform', 'takeout', { ...args, ...extra })
  refuse({ ...s, t: s.t + 1 }, 'platform', 'takeout', args)
  refuse({ ...s, loc: 1 }, 'platform', 'takeout', args)
  refuse(digital(s, price - 1), 'platform', 'takeout', args)
  const paid = go(digital(s, price), 'platform', 'takeout', args)
  assert.equal(W.digital(paid), 0)
  assert.equal(required(paid.l.entries.at(-1)).amount, -price)
  assert.equal(paid.l.notes, s.l.notes)
  const full = go(s, 'platform', 'takeout', args)
  refuse(full, 'platform', 'takeout', args)
  refuse({ ...s, p: { ...s.p, charge: 36 } }, 'platform', 'takeout', args)
  const carton = at(5)
  const req = station.mart(carton, { v03: 4, d06: 3 })
  const total = Grocer.basket(carton, 'online', req.items).total * 100
  refuse(digital(carton, total - 1), 'grocer', 'online', req)
  refuse(carton, 'grocer', 'online', { ...req, plate: '12' })
  const shipment = go(digital(carton, total), 'grocer', 'online', req)
  assert.equal(W.digital(shipment), 0)
  const done = station.visit(wait(shipment), go)
  assert.equal(I.qty(required(done), 'v03'), 4)
  assert(done != null)
  assert.equal(done.heat - carton.heat, 3)
  assert.equal(done.t, first(shipment).due + first(shipment).handling * 60)
  assert.equal(required(done.pantry?.lots.find((r) => r.key === 'v03')).born, carton.t)
}
function readback() {
  const paid = order(at())
  const args = ['pickup', 'open', '1.' + first(paid).slot]
  refuse(paid, ...args)
  const ready = wait(paid)
  assert.equal(first(ready).slot, 5)
  refuse(ready, 'platform', 'collect', 1)
  refuse({ ...ready, loc: 5 }, ...args)
  refuse(ready, 'pickup', 'open', '1.4')
  refuse(ready, 'pickup', 'sign', '1')
  const door = enter(ready)
  refuse(door, 'wait', 30)
  refuse(door, 'pickup', 'tear', '1')
  refuse(door, 'pickup', 'pull', '2')
  refuse(door, 'pickup', 'open', '1.5')
  const board = room(door, 'pull')
  refuse(board, 'pickup', 'pack', '1.t01')
  const unsealed = room(board, 'tear')
  refuse(unsealed, 'pickup', 'tear', '1')
  refuse(unsealed, 'pickup', 'pack', '1.t03')
  refuse(unsealed, 'pickup', 'lift', '1')
  const one = room(unsealed, 'pack', '1.t01')
  assert.equal(first(one).checked, 1)
  assert.equal(P.food(one).length, 0)
  refuse(one, 'pickup', 'pack', '1.t01')
  refuse(one, 'pickup', 'pack', '1.t03')
  refuse(one, 'pickup', 'sign', '1')
  const left = room(one, 'leave')
  assert.equal(left.pickupShift, undefined)
  assert.equal(I.payload(left), I.payload(paid))
  const back = room(enter(left), 'pull')
  assert.equal(first(back).checked, 1)
  const peeled = room(back, 'lift')
  refuse(peeled, 'pickup', 'lift', '1')
  const complete = room(peeled, 'pack', '1.t03')
  const done = room(complete, 'sign')
  assert.equal(done.t, ready.t + first(ready).handling * 60)
  assert.equal(done.t, 10 * H + 40 * 60)
  assert.equal(done.l.cash, paid.l.cash)
  assert.equal(I.payload(done) - I.payload(paid), 450)
  assert.equal(P.food(done).length, 2)
  assert.equal(P.orders(done).length, 0)
  refuse(done, 'pickup', 'sign', '1')
  refuse(done, ...args)
  const again = copy(done)
  required(again.platform).orders = required(complete.platform).orders
  assert.ok(!W.validSave(again))
  const changes: ((s: State) => void)[] = [
    (r) => {
      const shift = required(r.pickupShift)
      Object.assign(shift, { id: shift.id + 1 })
    },
    (r) => Object.assign(required(r.pickupShift), { stage: 'sign' }),
    (r) => r.loc++,
    (r) => Object.assign(required(r.platform).orders[0], { checked: 3 }),
    (r) => Object.assign(required(r.platform).orders[0], { plate: '27' }),
    (r) => Object.assign(required(r.platform).orders[0], { slot: 9 }),
    (r) => Object.assign(required(r.platform).orders[0], { handling: 1 }),
    (r) => Object.assign(required(r.platform).orders[0], { lifted: true }),
    (r) => {
      const order = required(r.platform).orders[0]
      Object.assign(order, { placed: order.placed - 1 })
    },
    (r) => {
      const line = required(r.l.entries.at(-1))
      Object.assign(line, { amount: line.amount + 1 })
    },
  ]
  for (const update of changes) {
    const bad = copy(complete)
    update(bad)
    assert.ok(!W.validSave(bad))
  }
}
function limits() {
  const waiting = order(at(), { t01: 3 })
  const heavy = wait(waiting)
  I.receive(heavy, required(I.item('v03')), 14)
  assert.ok(I.payload(heavy) + first(heavy).grams > I.capacity(heavy))
  assert.match(first(heavy).reason, /食袋/)
  refuse(heavy, 'pickup', 'open', '1.' + first(heavy).slot)
  const lighter = go(heavy, 'ration', 'v03', 'eat')
  assert.ok(I.payload(lighter) + first(lighter).grams <= I.capacity(lighter))
  const received = station.visit(lighter, go)
  assert.equal(I.payload(required(received)), I.payload(lighter) + first(lighter).grams)
  const cot = at(5, 23 * H + 50 * 60)
  const bed = go(cot, 'grocer', 'online', station.mart(cot, { mat: 1 }))
  assert.ok(first(bed).slot >= 7)
  const midnight = wait(bed)
  assert.equal(W.day(midnight), 2)
  assert.equal(required(station.visit(midnight, go)).bedding, 'mat')
  const trip = followRoute(order(at(), { t01: 1 }), 'travel', 1)
  assert.ifError(trip.error)
  const town = order(trip.s, { t01: 1 })
  assert.deepEqual(
    P.orders(town).map(({ zone, slot }) => [zone, slot]),
    [
      [0, 5],
      [1, 5],
    ]
  )
  assert.deepEqual(
    Pickup.local(town).map((q) => q.id),
    [2]
  )
  const old = copy(town)
  required(old.platform).orders[1].slot = 6
  assert.equal(Pickup.local(required(Slot.decode(JSON.stringify(old))))[0].slot, 6)
  const legacy = order(order(order(at(), { t01: 1 }), { t01: 1 }), { t01: 1 })
  for (const row of required(legacy.platform).orders) {
    delete row.slot
    Reflect.deleteProperty(row, 'plate')
  }
  assert.ok(Slot.decode(JSON.stringify(legacy)))
  const doors = P.orders(legacy).map((q) => q.slot)
  assert.equal(new Set(doors).size, 3)
  const conflict = copy(legacy)
  for (const row of required(conflict.platform).orders) row.slot = doors[0]
  assert.ok(!W.validSave(conflict))
  const dropped = go(legacy, 'platform', 'drop', 1)
  assert.deepEqual(
    P.orders(dropped).map((q) => q.slot),
    doors.slice(1)
  )
  assert.equal(dropped.l.cash, legacy.l.cash)
  refuse(dropped, 'platform', 'drop', 1)
  const atDoor = enter(wait(dropped, 2))
  const removed = room(atDoor, 'drop', '2')
  assert.equal(removed.pickupShift, undefined)
  assert.equal(first(removed).id, 3)
  assert.equal(first(removed).slot, doors[2])
  assert.equal(P.food(removed).length, 0)
  assert.equal(removed.l.cash, legacy.l.cash)
  assert.equal(P.orders(required(station.visit(wait(removed, 3), go, 3))).length, 0)
}
function interruptions() {
  const paid = order(at())
  const off = go(paid, 'handset', 'off')
  const arrived = go(off, 'wait', 60)
  assert.equal(first(arrived).arrived, undefined)
  refuse(arrived, 'platform', 'drop', 1)
  const on = go(arrived, 'handset', 'on')
  const notice = on.history.find((e) => e.title === '第 1 单到了')
  assert.match(required(notice).text, /12 号 · B2 柜/)
  assert.equal(go(on, 'wait', 30).history.filter((e) => e.title === '第 1 单到了').length, 1)
  const dark = station.visit({ ...arrived, subs: {} }, go)
  assert.ok(required(dark).phoneOff && !P.food(required(dark))[0].hot)
  assert.equal(required(dark).l.cash, paid.l.cash)
  const die = open(wait(paid))
  die.p.charge = 0
  const black = station.visit(die, go)
  assert.equal(P.food(required(black)).length, 2)
  const returning = room(die, 'leave')
  returning.t = first(returning).expires - first(returning).seconds
  const lastSecond = station.visit({ ...returning, t: returning.t - 1 }, go)
  assert(lastSecond != null)
  assert.equal(lastSecond.t, first(returning).expires - 1)
  assert.equal(P.food(lastSecond)[0].expires, lastSecond.t + 1)
  refuse(returning, 'pickup', 'open', '1.5')
  const expired = go(returning, 'wait', 30)
  assert.equal(P.orders(expired).length, 0)
  assert.equal(expired.l.cash, paid.l.cash)
  refuse(expired, 'pickup', 'open', '1.5')
  const tired = order(at(0, 3 * D + 10 * H), { t01: 1 })
  const prepared = room(open(wait(tired)), 'pack', '1.t01')
  prepared.lastRest = 0
  prepared.t = 3 * D + 11 * H - 1
  Object.assign(required(prepared.physio), { pressure: 99, debt: 98, danger: 82 })
  assert.equal(room({ ...prepared, physio: { ...required(prepared.physio), danger: 0 } }, 'sign').mode, 'city')
  const stop = room(prepared, 'sign')
  assert.equal(stop.t, prepared.t + 1)
  assert.equal(stop.mode, 'end')
  assert.equal(stop.ending, 'fatigue')
  assert.equal(stop.pickupShift, undefined)
  assert.equal(P.food(stop).length, 0)
  assert.equal(stop.l.cash, tired.l.cash)
  const last = at(5, W.end - 40 * 60)
  const request = station.meal(last, { t51: 1 })
  assert.equal(P.basket(last, request.items).reason, '')
  const late = at(5, last.t + 1)
  refuse(late, 'platform', 'takeout', station.meal(late, { t51: 1 }))
  const due = wait(go(last, 'platform', 'takeout', request))
  refuse({ ...due, t: due.t + 1 }, 'pickup', 'open', '1.' + first(due).slot)
  const final = station.visit(due, go)
  assert(final != null)
  assert.equal(final.t, W.end)
  assert.equal(final.mode, 'end')
  assert.equal(final.pickupShift, undefined)
  assert.equal(P.food(final).length, 1)
}
price()
readback()
limits()
interruptions()
console.log('门牌与报价、分拣和复核、断电、弃单、跨日、满载、旧单、到期、读档防重取、途中结局与百日截止通过')

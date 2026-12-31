import type { WorldState as State, WorldCommand } from '../src/core'
import { onMilkRoute } from '../src/milk-route.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { transact, drive as around, probe } from './motors-service.ts'
import ride from './follow-route.ts'
import { jsonCopy as copy, required } from './service.ts'

const { Purse, Solvency, TestTrack } = runtime
const { W, Slot } = runtime
const { Garage: G, Motorpool: M, Motors: Y, Ledger: L } = runtime
const city = () => W.step(W.create(2030), 'leave').s
function restored(s: State) {
  const { state, reason } = Slot.read(JSON.stringify(s))
  assert(state, reason)
  assert.deepEqual(copy(state), copy(s))
  return state
}
function perform(s: State, ...args: WorldCommand) {
  const before = copy(s)
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.deepEqual(copy(s), before)
  assert.deepEqual(W.step(copy(s), ...args).s, r.s)
  return restored(r.s)
}
function block(s: State, ...args: WorldCommand) {
  const before = copy(s)
  const r = W.step(s, ...args)
  assert(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|not a function|Cannot read/)
  assert.equal(r.s, s)
  assert.deepEqual(copy(s), before)
}
const go = (s: State, ...args: [action: string, value?: string | number]) => perform(s, 'motors', ...args)
const deny = (s: State, ...args: [action: string, value?: string | number]) => block(s, 'motors', ...args)
function corrupt(s: State, fn: (x: State) => void) {
  const x = copy(s)
  fn(x)
  assert(!W.validSave(x))
}
function visit(id: string) {
  const s = perform(city(), 'garage', 'contact', id)
  deny(s, 'meet', id)
  const r = ride(s, 'travel', required(G.appointment(s)).where)
  assert(!r.error, r.error)
  assert(G.here(r.s, id))
  return restored(r.s)
}
function open(s: State, id: string) {
  const x = go(s, 'meet', id)
  block(x, 'travel', '0')
  block(x, 'garage', 'check', id)
  block(x, 'mark', '')
  deny(x, 'match', '0')
  deny(x, 'review', 'buy')
  deny(x, 'light', '1.3')
  let plate = go(x, 'light', '33.48')
  deny(plate, 'probe', '-1.4')
  deny(plate, 'probe', '22.51/54.61/40.120')
  deny(plate, 'match', '0')
  plate = go(plate, 'probe', '27.47/39.45')
  deny(plate, 'match', '1')
  plate = go(plate, 'probe', probe.plate)
  const key = Y.detail(s, id).key
  const wrong = go(plate, 'match', String((key + 1) % 3))
  assert(!required(wrong.motorsShift).key)
  const right = go(wrong, 'match', String(key))
  assert(required(right.motorsShift).key)
  deny(right, 'match', String(key))
  return right
}
function note(s: State, k: keyof typeof Y.spots, n: boolean | number) {
  const light = go(s, 'light', Y.spots[k].join('.'))
  deny(light, 'mark', '1')
  return go(go(light, 'probe', probe[k]), 'mark', String(+n))
}
function beforeRoad(s: State, id: string) {
  let x = open(s, id)
  const d = Y.detail(x, id)
  deny(x, 'ticket', '00')
  deny(x, 'borrow')
  x = go(x, 'ticket', d.plate)
  deny(x, 'ticket', d.plate)
  assert.equal(x.l.cash, s.l.cash - (M.is(id) ? 800 : 0))
  for (const k of Y.fields) {
    assert(k in Y.spots && (k === 'tyre' || k === 'paint' || k === 'seam' || k === 'lining'))
    x = note(x, k, required(d.details[k][3]))
  }
  deny(x, 'point', 'report')
  deny(x, 'bid', '200')
  return x
}
function drive(s: State, id: string) {
  let x = go(s, 'borrow')
  assert.equal(x.l.cash, s.l.cash - 10000)
  deny(x, 'turn', '1')
  deny(x, 'return')
  deny(x, 'borrow')
  x = go(x, 'brake')
  deny(x, 'turn', '2')
  x = go(go(x, 'turn', '1'), 'turn', '2')
  deny(x, 'pedal', 'gas')
  x = go(x, 'listen', String(+required(Y.detail(x, id).details.motor[3])))
  deny(x, 'pedal', 'gas')
  deny(x, 'steer', '1')
  deny(x, 'clock', '0,0,g')
  deny(x, 'clock', '7,0,g')
  deny(x, 'clock', '1,101,g')
  deny(x, 'clock', '1,80,n')
  deny(x, 'gear', '3')
  const drunk = copy(x)
  required(drunk.metabolism).dose = 0.01
  deny(drunk, 'gear', 'D')
  deny(drunk, 'clock', '1,0,g')
  let hit = go(x, 'gear', 'D')
  for (let i = 0; i < 24 && !required(hit.motorsShift?.trial?.car).hit; i++) hit = go(hit, 'clock', '6,0,g')
  assert.equal(required(hit.motorsShift?.trial?.car).hit, 'cone')
  assert.equal(required(hit.motorsShift?.trial).road, 0)
  assert.equal(hit.t, x.t + 60)
  deny(hit, 'return')
  deny(hit, 'gear', 'P')
  deny(hit, 'clock', '1,0,g')
  const reset = go(hit, 'recover')
  assert.equal(required(reset.motorsShift?.trial?.car).z, 0)
  assert.deepEqual(go(reset, 'leave').l.cash, s.l.cash)
  corrupt(reset, (x) => Object.assign(required(x.motorsShift?.trial?.car), { gear: 'A' }))
  corrupt(reset, (x) => (required(x.motorsShift?.trial?.car).speed = 501))
  corrupt(reset, (x) => (required(x.motorsShift?.trial?.car).ticks = -1))
  corrupt(reset, (x) => (required(x.motorsShift?.trial).road = 2))
  let beforeParking: State | undefined, firstGate: State | undefined
  around(
    () => x,
    (a, b) => {
      if (a === 'gear' && b === 'P') beforeParking = x
      if (required(x.motorsShift?.trial).road === 1 && !firstGate) firstGate = x
      x = go(x, a, b)
    }
  )
  if (id === 'm14') {
    assert(beforeParking && firstGate)
    let speed: State = firstGate
    deny(speed, 'gear', 'R')
    for (let i = 0; i < 18 && required(speed.motorsShift?.trial).road === 1; i++)
      speed = go(speed, 'clock', '6,0,g')
    assert.equal(required(speed.motorsShift?.trial?.car).spill, 1)
    assert.equal(speed.t - firstGate.t, 4 * 60)
    deny(speed, 'clock', '1,0,g')
    deny(speed, 'gear', 'P')
    deny(speed, 'recover')
    const wiped = go(speed, 'wipe')
    deny(wiped, 'wipe')
    assert.equal(required(wiped.motorsShift?.trial?.car).spill, 2)
    assert.equal(go(wiped, 'leave').l.cash, s.l.cash)
    let back: State = beforeParking
    const car = () => required(back.motorsShift?.trial?.car)
    for (let i = 0; i < 5; i++) back = go(back, 'clock', '6,0,g')
    while (car().speed) back = go(back, 'clock', '5,0,b')
    assert(car().z > TestTrack.bay + 1550)
    back = go(back, 'gear', 'P')
    deny(back, 'return')
    back = go(back, 'gear', 'R')
    const reverse = car().z
    while (car().z > TestTrack.bay + 830) back = go(back, 'clock', '4,0,g')
    assert(car().z < reverse)
    while (car().speed) back = go(back, 'clock', '5,0,b')
    back = go(back, 'gear', 'P')
    assert.equal(required(back.motorsShift?.trial).road, 4)
    const near = copy(beforeParking)
    near.t = Math.floor(near.t / W.D) * W.D + 18 * W.H - 2
    near.lastMeal = near.t
    const expired = go(near, 'gear', 'P')
    assert(!expired.motorsShift)
    assert.equal(expired.l.cash, s.l.cash)
    assert.equal(expired.l.entries.filter((e) => e.id.startsWith('motors/return/')).length, 1)
    deny(expired, 'return')
  }
  deny(x, 'clock', '5,40,g')
  deny(x, 'pedal', 'stop')
  return x
}
function sort(s: State) {
  const items = Y.parcels(s, required(s.motorsShift))
  deny(s, 'sign', required(s.motorsShift).order)
  deny(s, 'sort', '0.4')
  const incorrect = go(s, 'sort', '0.' + ((Y.bins.indexOf(items[0][1]) + 1) % 4))
  assert.deepEqual(required(incorrect.motorsShift).sorted, [])
  for (const [i, [, bin]] of items.entries()) {
    const key = i + '.' + Y.bins.indexOf(bin)
    s = go(s, 'sort', key)
    deny(s, 'sort', key)
  }
  deny(s, 'sign', required(s.motorsShift).order)
  deny(s, 'ink', '90.20/44.43/10.68')
  const ok = go(s, 'ink', '11.43/42.56/61.27/85.67')
  deny(ok, 'ink', '11.43/42.56/61.27/85.67')
  corrupt(ok, (x) => (required(x.motorsShift).ink = '0.0'))
  return ok
}
{
  const id = 'm15'
  const meet = go(visit(id), 'meet', id)
  assert.equal(Y.vehicle(meet, id).name, '白桦 52')
  const inspect = (s: State) => go(s, 'light', Y.spots.lining.join('.'))
  const first = inspect(meet)
  const part = go(first, 'probe', '49.82/49.51')
  assert.equal(part.garage?.milkSticker, undefined)
  assert.ok(Y.detail(part, id).sticker)
  deny(part, 'probe', '49.32/100.111')
  const found = go(part, 'probe', '49.32')
  assert.equal(found.garage?.milkSticker, true)
  assert.ok(Y.detail(found, id).sticker)
  assert.equal(found.t, first.t)
  assert.deepEqual(found.l, first.l)
  const another = go(inspect(found), 'probe', probe.lining)
  assert.ok(!Y.detail(another, id).sticker)
  assert.equal(another.motorsShift?.reply, found.motorsShift?.reply)
  const left = go(found, 'leave')
  assert.ok(left.garage?.milkSticker)
  const count = W.zones.length
  for (const day of [1, 2, 100]) {
    let visits = 0
    for (let hour = 0; hour < 24; hour++) {
      const t = (day - 1) * W.D + hour * W.H
      for (const zone of W.zones.keys()) {
        const before = onMilkRoute({ seed: first.seed, t }, zone, count)
        if (before) visits++
        assert.equal(onMilkRoute({ seed: first.seed, t: t + W.H - 1 }, zone, count), before)
        assert.equal(onMilkRoute({ seed: left.seed, garage: left.garage, t }, zone, count), false)
      }
    }
    assert.equal(visits, 2)
  }
  corrupt(found, (x) => {
    delete required(x.garage).milkSticker
  })
  corrupt(left, (x) => {
    Reflect.set(required(x.garage), 'milkSticker', 'true')
  })
}
const base = city()
deny(base, 'meet', 'm00')
deny(base, 'sign', 'sell')
block(base, 'garage', 'list')
block(perform(base, 'garage', 'review', 'sell'), 'garage', 'sell')
const seen = visit('m14')
for (const a of ['papers', 'check', 'buy', 'finance4']) block(seen, 'garage', a, 'm14')
const start = beforeRoad(seen, 'm14')
function shortTest(gap: number) {
  const x = copy(start)
  x.t = x.lastRest = x.lastMeal = start.t + 60 * W.D
  required(x.garage?.appointment).until += 60 * W.D
  required(x.garage?.appointment).at += 60 * W.D
  required(x.motorsShift).at += 60 * W.D
  const sum = Solvency.position(x).due
  assert(sum >= 100000)
  assert(L.post(x.l, 'due', '日用支出', sum - gap - x.l.cash, x.t, -required(x.l.notes)))
  if (gap >= 30000) x.shortSince = x.t - 31 * W.D + 180
  return restored(x)
}
const closeToLimit = shortTest(29999)
const withBond = go(closeToLimit, 'borrow')
assert.equal(withBond.l.cash, closeToLimit.l.cash - 10000)
assert.equal(Solvency.position(withBond).liquid, Solvency.position(closeToLimit).liquid)
assert.equal(Solvency.position(withBond).gap, 29999)
assert.equal(withBond.shortSince, undefined)
const release = go(withBond, 'leave')
assert.equal(release.l.cash, closeToLimit.l.cash)
assert.equal(Solvency.position(release).gap, 29999)
const tight = go(drive(closeToLimit, 'm14'), 'return')
assert.equal(tight.l.cash, closeToLimit.l.cash - 2800)
assert.equal(Solvency.position(tight).gap, 32799)
assert(tight.shortSince !== undefined)
const lastMoments = shortTest(30000)
const beforeLoss = go(go(go(lastMoments, 'borrow'), 'brake'), 'turn', '1')
const loss = go(beforeLoss, 'turn', '2')
assert.equal(loss.mode, 'end')
assert.equal(loss.ending, 'lost')
assert(!loss.motorsShift)
assert.equal(loss.l.cash, lastMoments.l.cash)
assert.equal(loss.l.entries.filter((r) => r.id.startsWith('motors/return/')).length, 1)
assert.equal(loss.l.entries.filter((r) => r.motorService).length, 0)
assert.equal(Solvency.position(loss).gap, 30000)
const early = shortTest(30000)
early.shortSince = required(early.shortSince) - 75
const pressed = go(go(go(early, 'borrow'), 'brake'), 'turn', '1')
const actionEnds = go(pressed, 'turn', '2')
assert.equal(actionEnds.mode, 'end')
assert.equal(actionEnds.t, early.t + 105)
assert.equal(actionEnds.l.cash, early.l.cash)
assert.equal(actionEnds.l.entries.filter((r) => r.id.startsWith('motors/return/')).length, 1)
const storm = shortTest(10000)
storm.frost = { ...required(storm.frost), at: storm.t, load: 59.99, numb: 79.99 }
const stopped = go(go(go(go(restored(storm), 'borrow'), 'brake'), 'turn', '1'), 'turn', '2')
assert(!stopped.motorsShift)
assert.equal(stopped.l.cash, storm.l.cash)
assert.match(
  required(
    stopped.history
      .slice()
      .reverse()
      .find((e) => e.title === '寄售场 · 铁门边')
  ).text,
  /手冻得/
)
const waiting = copy(start)
required(waiting.metabolism).dose = 1
deny(waiting, 'borrow')
const frozen = copy(start)
frozen.frost = { ...required(frozen.frost), numb: 80 }
deny(frozen, 'borrow')
const short = copy(start)
assert(L.post(short.l, 'spent', '杂费', 9999 - short.l.cash, short.t, -required(short.l.notes)))
deny(short, 'borrow')
const penny = copy(start)
assert(L.post(penny.l, 'spent', '杂费', 10000 - penny.l.cash, penny.t, -required(penny.l.notes)))
const exact = go(penny, 'borrow')
assert.equal(exact.l.cash, 0)
assert.equal(go(exact, 'leave').l.cash, 10000)
const penniless = copy(start)
assert(L.post(penniless.l, 'spent', '杂费', -penniless.l.cash, penniless.t, -required(penniless.l.notes)))
deny(penniless, 'borrow')
const loan = go(start, 'borrow')
corrupt(loan, (x) => delete x.motorsShift)
corrupt(loan, (x) => (required(x.motorsShift?.trial).road = 4))
corrupt(loan, (x) => (required(x.motorsShift?.trial).bond = 'none'))
corrupt(loan, (x) => (required(x.motorsShift).loc = 3))
corrupt(loan, (x) => (required(x.garage?.checks).m14.notes.paint = -1))
corrupt(loan, (x) => (required(x.garage?.checks).m14.cut = 5000))
corrupt(loan, (x) => (required(x.garage?.checks).m14.proof = ['report']))
const abandoned = go(loan, 'leave')
assert.equal(abandoned.l.cash, start.l.cash)
assert.equal(abandoned.l.notes, start.l.notes)
assert.equal(required(M.card(abandoned, 'm14')).checked, 1)
deny(abandoned, 'leave')
const cash = copy(start)
cash.tender = 'paper'
const held = go(cash, 'borrow')
const closed = copy(go(held, 'brake'))
closed.t = 18 * W.H - 30
closed.lastMeal = closed.t
const locked = go(go(closed, 'turn', '1'), 'turn', '2')
assert(!locked.motorsShift)
assert.equal(locked.l.cash, cash.l.cash)
assert.equal(locked.l.notes, cash.l.notes)
const mixed = copy(start)
mixed.tender = 'paper'
assert(L.post(mixed.l, 'store', '存现', 0, mixed.t, 2300 - required(mixed.l.notes), 'card'))
const paid = go(mixed, 'borrow')
assert.equal(required(paid.l.entries.at(-1)).channel, 'mix')
const refund = go(paid, 'leave')
assert.equal(refund.l.cash, mixed.l.cash)
assert.equal(refund.l.notes, mixed.l.notes)
assert.equal(required(refund.l.entries.at(-1)).channel, 'mix')
corrupt(refund, (x) => Object.assign(required(x.l.entries.at(-1)), { channel: 'paper' }))
const due = copy(loan)
const target = required(G.appointment(due)).until - 60
due.t = due.lastRest = due.lastMeal = target
required(due.motorsShift).at = target - 60
Object.assign(required(due.l.entries.at(-1)), { at: target - 30 })
const expired = go(go(go(restored(due), 'brake'), 'turn', '1'), 'turn', '2')
assert.equal(expired.l.cash, start.l.cash)
assert(!expired.motorsShift && !required(expired.garage).appointment)
const returned = drive(start, 'm14')
const flat = copy(returned)
flat.p.charge = 0
const atZero = go(flat, 'return')
assert.equal(atZero.l.cash, start.l.cash - 2800)
corrupt(atZero, (x) => delete required(x.garage).checks)
corrupt(atZero, (x) => delete required(x.garage?.checks).m14.run)
corrupt(atZero, (x) => (required(x.garage?.checks?.m14.run).ticks = 3))

const verified = go(returned, 'return')
deny(verified, 'return')
assert.equal(verified.t, seen.t + 38 * 60)
assert.equal(verified.l.cash, seen.l.cash - 3600)
assert.equal(required(M.card(verified, 'm14')).checked, 2)
assert.equal(required(M.card(verified, 'm14')).price, required(M.card(seen, 'm14')).asking)
const say = go(verified, 'bid', '300')
assert.equal(required(M.card(say, 'm14')).concession, 0)
const no = go(say, 'point', 'paint')
assert.deepEqual(required(Y.depot(no, 'm14')).proof, [])
const first = go(go(no, 'point', 'tyre'), 'bid', '990')
assert(required(Y.depot(first, 'm14')).counter > 0)
deny(first, 'point', 'tyre')
const last = go(go(first, 'point', 'motor'), 'bid', '990')
const revised = required(Y.depot(last, 'm14')).counter
assert(revised > required(Y.depot(first, 'm14')).counter)
const agreed = go(last, 'bid', String(revised / 100))
deny(agreed, 'bid', String(revised / 100))
assert.equal(required(M.card(agreed, 'm14')).concession, revised)
deny(go(go(agreed, 'light', '23.72'), 'probe', probe.tyre), 'mark', '0')
const q = G.quote(agreed, 'finance4', 'm14')
const draft = go(agreed, 'review', 'finance4')
const pending = sort(draft)
deny(pending, 'sign', 'finance2-m14')
assert.equal(required(go(pending, 'back').garage).review, null)
const signed = go(pending, 'sign', 'finance4-m14')
deny(signed, 'sign', 'finance4-m14')
assert(q != null)
assert.equal(signed.l.cash, agreed.l.cash + q.cash)
assert.equal(signed.t, agreed.t + 75 * 60)
assert(signed.garage != null)
assert.equal(required(signed.garage.loan).balance, required(q.principal) + required(q.fee))
assert.equal(signed.garage.distance, 0)
assert.equal(signed.tank, undefined)
assert.equal(required(signed.parking).at, signed.t)
assert.equal(signed.l.entries.filter((e) => e.handover).length, 1)
assert.equal(required(signed.l.entries.find((e) => e.handover)?.handover).price, q.price)
assert(!signed.odor)
const at = required(signed.garage.seep).at
assert(at >= 2 * W.D + agreed.t)
const later = copy(signed)
later.t = at - 600
later.lastRest = later.lastMeal = later.t
const smell = perform(later, 'wait', 30)
assert.equal(smell.odor, 2)
assert(!required(smell.garage).seep)
assert.equal(perform(smell, 'wait', 30).history.filter((e) => e.title === '地板夹层').length, 1)
const dealer = visit('long')
block(dealer, 'garage', 'inspect', 'long')
const own = go(drive(beforeRoad(dealer, 'long'), 'long'), 'return')
assert.equal(own.t, dealer.t + 35 * 60)
assert.equal(own.l.cash, dealer.l.cash - 3200)
assert.deepEqual(required(own.garage).checked, ['long'])
const legacy = copy(dealer)
Purse.pay(legacy, '验车 · 长轴高顶', 32)
required(legacy.garage).checked.push('long')
const oldPrice = required(G.quote(legacy, 'buy', 'long')).price
const prior = open(restored(legacy), 'long')
assert.equal(required(G.quote(prior, 'buy', 'long')).price, oldPrice)
deny(prior, 'borrow')
const previous = copy(seen)
Purse.pay(previous, '试车复验 · 鱼尾 40', 36)
required(previous.l.entries.at(-1)).motorCheck = { id: 'm14', level: 2 }
required(previous.garage).motor = { sold: [], checked: { m14: 2 }, current: '' }
const oldCut = required(M.card(previous, 'm14')).concession
assert(oldCut > 0)
const again = open(restored(previous), 'm14')
assert.equal(required(M.card(again, 'm14')).concession, oldCut)
deny(again, 'point', 'report')
const firstLot = visit('m00')
const asIs = transact(firstLot, 'buy', 'm00')
assert.equal(asIs.t - firstLot.t, 75 * 60)
assert.equal(asIs.tank, undefined)
assert.equal(required(asIs.garage).distance, 0)
assert.equal(required(asIs.parking).at, asIs.t)
assert(!required(M.listing(asIs, 'm00')).checked)
const closingSale = copy(open(firstLot, 'm00'))
closingSale.t = closingSale.lastMeal = closingSale.lastRest = 18 * W.H - 1
const finalOffer = go(restored(closingSale), 'review', 'buy')
const lastTrade = go(sort(finalOffer), 'sign', 'buy-m00')
assert.equal(lastTrade.t, closingSale.t + 75 * 60)
assert.equal(required(lastTrade.parking).at, lastTrade.t)
assert(!lastTrade.transit)
assert.equal(lastTrade.tank, undefined)
assert.equal(required(lastTrade.garage).distance, 0)
assert(!lastTrade.motorsShift)
assert.equal(lastTrade.l.entries.filter((e) => e.handover).length, 1)
const following = copy(lastTrade)
following.t = following.lastMeal = following.lastRest = W.D - 80
const tomorrow = perform(following, 'wait', 30)
assert.equal(W.day(tomorrow), 2)
assert.equal(required(tomorrow.garage?.motor).current, 'm00')
assert.equal(tomorrow.l.entries.filter((e) => e.handover).length, 1)
assert(!tomorrow.transit)
deny(lastTrade, 'sign', 'buy-m00')
const heldCar = copy(base)
Object.assign(heldCar, { parking: { hold: { amount: 1000 } } })
deny(heldCar, 'sell')
deny(heldCar, 'list')
const endDay = copy(base)
endDay.t = endDay.lastMeal = endDay.lastRest = 99 * W.D + 10 * W.H
const finalSale = go(go(go(endDay, 'list'), 'photo', '52.46.100'), 'photo', '87.54.208')
deny(finalSale, 'post', 'latch')
assert(!required(go(finalSale, 'leave').garage).ad)
const lastCall = copy(base)
lastCall.t = lastCall.lastMeal = 18 * W.H - 95
const gateShut = go(go(lastCall, 'list'), 'photo', '52.46.100')
assert(!gateShut.motorsShift && !required(gateShut.garage).ad)
deny(gateShut, 'sell')
const image = go(base, 'list')
deny(image, 'post', 'dash')
const outOfFocus = go(image, 'photo', '52.46.213')
assert.deepEqual(required(outOfFocus.motorsShift).shots, [])
const side = go(image, 'photo', '52.46.100')
deny(side, 'photo', '52.46.100')
deny(side, 'post', 'latch')
const ad = go(go(side, 'photo', '87.54.211'), 'post', 'latch')
assert.equal(ad.t - base.t, 20 * 60)
assert(required(ad.garage).ad)
block(ad, 'garage', 'cancel')
const removed = go(go(ad, 'cancel'), 'peel', 'card')
assert(!required(removed.garage).ad)
const offered = copy(ad)
offered.t = offered.lastRest = offered.lastMeal = required(offered.garage?.ad).at
const offer = G.quote(offered, 'offer')
const sold = go(sort(go(go(offered, 'offer'), 'review', 'offer')), 'sign', 'offer')
assert(offer != null)
assert.equal(sold.l.cash, offered.l.cash + offer.cash)
assert.equal(required(sold.l.entries.find((e) => e.handover)?.handover).commission, offer.commission)
assert.equal(G.model(sold), 'none')
deny(sold, 'sell')
console.log('寄售车场通过。覆盖拍照、车主证据、冷启动、短道、退押、交割、不验车接手、延迟隐患和旧档。')

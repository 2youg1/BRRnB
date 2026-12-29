'use strict'
const assert = require('node:assert/strict')
for (const f of ['power', 'cargo', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + f + '.js')
const { transact } = require('./motors-service.js')
const { W, Slot, Garage: G, Motorpool: M, Motors: Y, Ledger: L } = globalThis
const ride = require('./follow-route.js')
const copy = (x) => JSON.parse(JSON.stringify(x))
const city = () => W.step(W.create(2030), 'leave').s
function restored(s) {
  const { state, reason } = Slot.read(JSON.stringify(s))
  assert(state, reason)
  assert.deepEqual(copy(state), copy(s))
  return state
}
function perform(s, ...args) {
  const before = copy(s)
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, args.join('/') + ' ' + r.error)
  assert.deepEqual(copy(s), before)
  assert.deepEqual(W.step(copy(s), ...args).s, r.s)
  return restored(r.s)
}
function block(s, ...args) {
  const before = copy(s)
  const r = W.step(s, ...args)
  assert(r.error, args.join('/'))
  assert.doesNotMatch(r.error, /undefined|not a function|Cannot read/)
  assert.equal(r.s, s)
  assert.deepEqual(copy(s), before)
}
const go = (s, ...args) => perform(s, 'motors', ...args)
const deny = (s, ...args) => block(s, 'motors', ...args)
function corrupt(s, fn) {
  const x = copy(s)
  fn(x)
  assert(!W.validSave(x))
}
function visit(id) {
  const s = perform(city(), 'garage', 'contact', id)
  deny(s, 'meet', id)
  const r = ride(s, 'travel', G.appointment(s).where)
  assert(!r.error, r.error)
  assert(G.here(r.s, id))
  return restored(r.s)
}
function open(s, id) {
  const x = go(s, 'meet', id)
  block(x, 'travel', '0')
  block(x, 'garage', 'check', id)
  block(x, 'mark', '')
  deny(x, 'match', '0')
  deny(x, 'review', 'buy')
  deny(x, 'light', '1.3')
  const plate = go(x, 'light', '33.48')
  const key = Y.detail(s, id).key
  const wrong = go(plate, 'match', String((key + 1) % 3))
  assert(!wrong.motorsShift.key)
  const right = go(wrong, 'match', String(key))
  assert(right.motorsShift.key)
  return right
}
function note(s, k, n) {
  const light = go(s, 'light', Y.spots[k].join('.'))
  return go(light, 'mark', String(+n))
}
function beforeRoad(s, id) {
  let x = open(s, id)
  const d = Y.detail(x, id)
  deny(x, 'ticket', '00')
  deny(x, 'borrow')
  x = go(x, 'ticket', d.plate)
  deny(x, 'ticket', d.plate)
  assert.equal(x.l.cash, s.l.cash - (M.is(id) ? 800 : 0))
  for (const k of Y.fields) x = note(x, k, d.details[k][3])
  deny(x, 'point', 'report')
  deny(x, 'bid', '200')
  return x
}
function drive(s, id) {
  let x = go(s, 'borrow')
  assert.equal(x.l.cash, s.l.cash - 10000)
  deny(x, 'turn', '1')
  deny(x, 'return')
  deny(x, 'borrow')
  x = go(x, 'brake')
  deny(x, 'turn', '2')
  x = go(go(x, 'turn', '1'), 'turn', '2')
  deny(x, 'pedal', 'gas')
  x = go(x, 'listen', String(+Y.detail(x, id).details.motor[3]))
  const pause = go(x, 'pedal', 'gas')
  assert.equal(pause.motorsShift.trial.road, 0)
  assert.equal(pause.t, x.t + 60)
  const drunk = copy(x)
  drunk.metabolism.dose = 0.01
  deny(drunk, 'steer', '1')
  for (const [lane, pedal] of Y.courses(x, id)) {
    x = go(x, 'steer', String(lane))
    x = go(x, 'pedal', pedal)
  }
  deny(x, 'pedal', 'stop')
  return x
}
function sort(s) {
  const items = Y.parcels(s, s.motorsShift)
  deny(s, 'sign', s.motorsShift.order)
  deny(s, 'sort', '0.4')
  const incorrect = go(s, 'sort', '0.' + ((Y.bins.indexOf(items[0][1]) + 1) % 4))
  assert.deepEqual(incorrect.motorsShift.sorted, [])
  for (const [i, [, bin]] of items.entries()) {
    const key = i + '.' + Y.bins.indexOf(bin)
    s = go(s, 'sort', key)
    deny(s, 'sort', key)
  }
  return s
}
const base = city()
deny(base, 'meet', 'm00')
deny(base, 'sign', 'sell')
block(base, 'garage', 'list')
block(perform(base, 'garage', 'review', 'sell'), 'garage', 'sell')
const seen = visit('m14')
for (const a of ['papers', 'check', 'buy', 'finance4']) block(seen, 'garage', a, 'm14')
const start = beforeRoad(seen, 'm14')
const waiting = copy(start)
waiting.metabolism.dose = 1
deny(waiting, 'borrow')
const penniless = copy(start)
assert(L.post(penniless.l, 'spent', '杂费', -penniless.l.cash, penniless.t, -penniless.l.notes))
deny(penniless, 'borrow')
const loan = go(start, 'borrow')
corrupt(loan, (x) => delete x.motorsShift)
corrupt(loan, (x) => (x.motorsShift.trial.road = 4))
corrupt(loan, (x) => (x.motorsShift.trial.bond = 'none'))
corrupt(loan, (x) => (x.motorsShift.loc = 3))
corrupt(loan, (x) => (x.garage.checks.m14.notes.paint = -1))
corrupt(loan, (x) => (x.garage.checks.m14.cut = 5000))
corrupt(loan, (x) => (x.garage.checks.m14.proof = ['report']))
const abandoned = go(loan, 'leave')
assert.equal(abandoned.l.cash, start.l.cash)
assert.equal(abandoned.l.notes, start.l.notes)
assert.equal(M.card(abandoned, 'm14').checked, 1)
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
assert(L.post(mixed.l, 'store', '存现', 0, mixed.t, 2300 - mixed.l.notes, 'card'))
const paid = go(mixed, 'borrow')
assert.equal(paid.l.entries.at(-1).channel, 'mix')
const refund = go(paid, 'leave')
assert.equal(refund.l.cash, mixed.l.cash)
assert.equal(refund.l.notes, mixed.l.notes)
assert.equal(refund.l.entries.at(-1).channel, 'mix')
corrupt(refund, (x) => (x.l.entries.at(-1).channel = 'paper'))
const due = copy(loan)
const target = G.appointment(due).until - 60
due.t = due.lastRest = due.lastMeal = target
due.motorsShift.at = target - 60
due.l.entries.at(-1).at = target - 30
const expired = go(go(go(restored(due), 'brake'), 'turn', '1'), 'turn', '2')
assert.equal(expired.l.cash, start.l.cash)
assert(!expired.motorsShift && !expired.garage.appointment)
const returned = drive(start, 'm14')
const flat = copy(returned)
flat.p.charge = 0
const atZero = go(flat, 'return')
assert.equal(atZero.l.cash, start.l.cash - 2800)
corrupt(atZero, (x) => delete x.garage.checks)

const verified = go(returned, 'return')
deny(verified, 'return')
assert.equal(verified.t, seen.t + 38 * 60)
assert.equal(verified.l.cash, seen.l.cash - 3600)
assert.equal(M.card(verified, 'm14').checked, 2)
assert.equal(M.card(verified, 'm14').price, M.card(seen, 'm14').asking)
const say = go(verified, 'bid', '300')
assert.equal(M.card(say, 'm14').concession, 0)
const no = go(say, 'point', 'paint')
assert.deepEqual(Y.depot(no, 'm14').proof, [])
const first = go(go(no, 'point', 'tyre'), 'bid', '990')
assert(Y.depot(first, 'm14').counter > 0)
deny(first, 'point', 'tyre')
const last = go(go(first, 'point', 'motor'), 'bid', '990')
const revised = Y.depot(last, 'm14').counter
assert(revised > Y.depot(first, 'm14').counter)
const agreed = go(last, 'bid', String(revised / 100))
deny(agreed, 'bid', String(revised / 100))
assert.equal(M.card(agreed, 'm14').concession, revised)
deny(go(agreed, 'light', '23.72'), 'mark', '0')
const q = G.quote(agreed, 'finance4', 'm14')
const draft = go(agreed, 'review', 'finance4')
const pending = sort(draft)
deny(pending, 'sign', 'finance2-m14')
assert.equal(go(pending, 'back').garage.review, null)
const signed = go(pending, 'sign', 'finance4-m14')
deny(signed, 'sign', 'finance4-m14')
assert.equal(signed.l.cash, agreed.l.cash + q.cash)
assert.equal(signed.t, agreed.t + 75 * 60)
assert.equal(signed.garage.loan.balance, q.principal + q.fee)
assert.equal(signed.garage.distance, 0)
assert.equal(signed.tank, undefined)
assert.equal(signed.parking.at, signed.t)
assert.equal(signed.l.entries.filter((e) => e.handover).length, 1)
assert.equal(signed.l.entries.find((e) => e.handover).handover.price, q.price)
assert(!signed.odor)
const at = signed.garage.seep.at
assert(at >= 2 * W.D + agreed.t)
const later = copy(signed)
later.t = at - 600
later.lastRest = later.lastMeal = later.t
const smell = perform(later, 'wait', 30)
assert.equal(smell.odor, 2)
assert(!smell.garage.seep)
assert.equal(perform(smell, 'wait', 30).history.filter((e) => e.title === '地板夹层').length, 1)
const dealer = visit('long')
block(dealer, 'garage', 'inspect', 'long')
const own = go(drive(beforeRoad(dealer, 'long'), 'long'), 'return')
assert.equal(own.t, dealer.t + 35 * 60)
assert.equal(own.l.cash, dealer.l.cash - 3200)
assert.deepEqual(own.garage.checked, ['long'])
const legacy = copy(dealer)
Purse.pay(legacy, '验车 · 长轴高顶', 32)
legacy.garage.checked.push('long')
const oldPrice = G.quote(legacy, 'buy', 'long').price
const prior = open(restored(legacy), 'long')
assert.equal(G.quote(prior, 'buy', 'long').price, oldPrice)
deny(prior, 'borrow')
const previous = copy(seen)
Purse.pay(previous, '试车复验 · 鱼尾 40', 36)
previous.l.entries.at(-1).motorCheck = { id: 'm14', level: 2 }
previous.garage.motor = { sold: [], checked: { m14: 2 }, current: '' }
const oldCut = M.card(previous, 'm14').concession
assert(oldCut > 0)
const again = open(restored(previous), 'm14')
assert.equal(M.card(again, 'm14').concession, oldCut)
deny(again, 'point', 'report')
const firstLot = visit('m00')
const asIs = transact(firstLot, 'buy', 'm00')
assert.equal(asIs.t - firstLot.t, 75 * 60)
assert.equal(asIs.tank, undefined)
assert.equal(asIs.garage.distance, 0)
assert.equal(asIs.parking.at, asIs.t)
assert(!M.listing(asIs, 'm00').checked)
const heldCar = copy(base)
heldCar.parking = { hold: { amount: 1000 } }
deny(heldCar, 'sell')
deny(heldCar, 'list')
const image = go(base, 'list')
deny(image, 'post', 'dash')
const side = go(image, 'photo', '52.46')
deny(side, 'photo', '52.46')
deny(side, 'post', 'latch')
const ad = go(go(side, 'photo', '87.54'), 'post', 'latch')
assert.equal(ad.t - base.t, 20 * 60)
assert(ad.garage.ad)
block(ad, 'garage', 'cancel')
const removed = go(go(ad, 'cancel'), 'peel', 'card')
assert(!removed.garage.ad)
const offered = copy(ad)
offered.t = offered.lastRest = offered.lastMeal = offered.garage.ad.at
const offer = G.quote(offered, 'offer')
const sold = go(sort(go(go(offered, 'offer'), 'review', 'offer')), 'sign', 'offer')
assert.equal(sold.l.cash, offered.l.cash + offer.cash)
assert.equal(sold.l.entries.find((e) => e.handover).handover.commission, offer.commission)
assert.equal(G.model(sold), 'none')
deny(sold, 'sell')
console.log('寄售车场通过。覆盖拍照、车主证据、冷启动、短道、退押、交割、不验车接手、延迟隐患和旧档。')

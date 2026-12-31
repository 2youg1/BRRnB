import { required } from './service.ts'
import { jsonCopy as clone, rawStep, restored } from './service.ts'
import { runtime } from './game.ts'
import { transact } from './motors-service.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import complete from './play-work.ts'
import * as useForecourtService from './forecourt-service.ts'
import * as useDockService from './dock-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Admission, Benefits, Vendor } = runtime

const { W } = runtime
const { Energy: E, Ledger, Garage, Motorpool, Frost, Journey, Purse, HousePower } = runtime

const start = (seed = 2030, savings = 3000) =>
  W.step(W.create(seed, 'start', false, { savings, months: 0 }), 'leave').s
const dummy = (...xs: (string | number | undefined | boolean)[]) => xs.join(' ')
const ui = { act: dummy, note: dummy, row: dummy, label: dummy, fee: dummy, line: dummy, primary: dummy }
function next(s: State, ...args: Command) {
  const r = useForecourtService.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert(W.validSave(clone(r.s)), args.map((v) => (typeof v === 'object' ? JSON.stringify(v) : v)).join('/'))
  return r.s
}
function deny(s: State, ...args: unknown[]) {
  const original = clone(s)
  const r = rawStep(s, ...args)
  assert(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read/)
  assert.equal(r.s, s)
  assert.deepEqual(clone(s), original)
}
function car(id = 'm02') {
  let s = next(start(), 'garage', 'contact', id)
  s = through(next, next(s, 'travel', required(Garage.appointment(s)).where))
  assert(s.tank)
  s = transact(s, 'check', id, next)
  const prediction = Motorpool.forecast(s, required(Motorpool.card(s, id))).meter
  s = transact(next(s, 'garage', 'review', 'finance4-' + id), 'finance4', id, next)
  assert.equal(s.tank, undefined)
  assert.equal(required(prediction).stored, required(E.status(s)).stored)
  assert.equal(required(s.garage).distance, 0)
  return s
}
function dry(s: State) {
  const paid = next(s, 'energy', 'fill', 'small')
  required(paid.tank).raw = 0
  return paid
}
const boot = start()
assert.equal(required(E.status(boot)).stored, 6.8)
const road = W.road(boot, 0, 1)
assert.equal(road.km, 6)
assert.equal(road.fee, 0)
assert(required(road.energy).value > 0)
assert(required(road.energy).used < required(W.road(boot, 0, 1, true).energy).used)
const sent = next(boot, 'travel', '1')
assert.equal(boot.l.cash, sent.l.cash)
assert.equal(required(sent.tank).raw, 6800 - required(road.energy).used)
const mid = clone(sent)
const on = through(next, mid)
const back = through(next, mid, true)
assert.equal(required(on.tank).raw, required(back.tank).raw)
assert.equal(required(on.tank).raw, required(sent.tank).raw)
assert.equal(on.l.cash, back.l.cash)
assert.equal(required(on.garage).distance, road.km)
assert.equal(required(back.garage).distance, road.km)
assert.equal(required(on.garage).driven, road.min)
assert.equal(on.t - boot.t, road.min * 60)
assert.equal(back.loc, boot.loc)
assert.equal(Garage.odometer(on), Garage.odometer(boot) + road.km)
assert(
  required(W.road(on, 1, 0).energy).used <
    required(W.road({ ...on, tank: { ...required(on.tank), last: -1 } }, 1, 0).energy).used
)
const empty = dry(boot)
assert.equal(W.validSave({ ...clone(empty), refueling: true }), false)
const quote = W.road(empty, 0, 1)
assert(required(quote.energy).add > 0 && required(quote.energy).delay > 0)
assert.equal(quote.fee, required(quote.energy).purchase)
const moving = next(empty, 'travel', '1')
assert.equal(moving.l.cash, empty.l.cash - quote.fee * 100)
assert.equal(required(moving.tank).raw, required(quote.energy).add - required(quote.energy).used)
const returned = through(next, moving, true)
assert.equal(required(returned.tank).raw, required(moving.tank).raw)
assert.equal(returned.l.cash, moving.l.cash)
assert.equal(returned.t - empty.t, quote.min * 60)
const cash: State = { ...clone(empty), tender: 'paper' }
cash.p.charge = 0
assert.equal(next(cash, 'travel', '1').l.notes, required(cash.l.notes) - quote.fee * 100)
deny(empty, 'energy', 'fill', 'none')
deny(empty, 'energy', 'prime')
deny(empty, 'energy', 'cabin')
const full = next(boot, 'energy', 'fill', 'full')
assert.equal(required(full.tank).raw, 45000)
deny(full, 'energy', 'fill', 'full')
const sold = transact(next(full, 'garage', 'review', 'sell'), 'sell', undefined, next)
assert.equal(E.status(sold), null)
assert(!sold.tank)
deny(sold, 'energy', 'fill', 'small')
const bus = W.road(sold, 0, 1)
assert(bus.bus && !bus.energy)
const atStop = next(sold, 'travel', '1')
assert.equal(atStop.l.cash, sold.l.cash)
assert.equal(through(next, atStop).l.cash, sold.l.cash - bus.fee * 100)
const total = clone(empty)
assert(Ledger.post(total.l, 'drop', '尾款', -total.l.cash, total.t, -required(total.l.notes)))
deny(total, 'travel', '1')
const help = next(total, 'energy', 'shift')
assert.equal(required(help.tank).raw, 1600)
assert.equal(help.t - total.t, 4800)
assert.equal(help.workMinutes - total.workMinutes, 80)
assert(required(help.workload).hand > 0)
assert.equal(help.l.cash, 0)
assert.equal(through(next, next(help, 'travel', '1')).loc, 1)
required(help.tank).raw = 0
deny(help, 'energy', 'shift')
const ev = car()
const meter = required(E.status(ev))
assert.equal(meter.drive, 'electric')
assert(meter.stored / meter.capacity >= 0.25 && meter.stored / meter.capacity <= 0.4)
assert(meter.capacity < meter.nominal)
assert(meter.kmCost < required(E.status(boot)).kmCost)
const recharge = {
  ...ev,
  loc: 12,
  t: 54 * W.D + 6 * W.H,
  tank: { id: 'm02-' + required(ev.garage).lot, raw: 0, prime: 0, last: -1 },
}
const fresh = required(E.status(recharge))
const single = W.road(recharge, 12, 22)
assert(fresh.floor > 0 && required(single.energy).add <= Math.min(fresh.limit, fresh.full))
assert(single.km <= fresh.fullRange)
assert.equal(required(single.energy).stops, 1)
const distant = { ...recharge, t: 65 * W.D + 6 * W.H }
const double = W.road(distant, 12, 22)
assert(required(E.status(distant)).fullRange < double.km)
assert.equal(required(double.energy).stops, 2)
assert.equal(required(double.energy).add - required(double.energy).used, required(double.energy).to)
const ice = { ...ev, t: 65 * W.D + 5 * W.H }
const winter = required(E.status(ice))
const coldMove = clone(ice)
coldMove.tank = { id: 'm02-' + required(ice.garage).lot, raw: winter.floor, prime: 0, last: -1 }
const blocked = E.relocation(coldMove)
assert.equal(blocked.blocked, true)
E.reposition(coldMove, blocked)
assert.equal(coldMove.tank.raw, winter.floor)
coldMove.tank.raw += blocked.used
const exact = E.relocation(coldMove)
assert.equal(exact.blocked, false)
E.reposition(coldMove, exact)
assert.equal(coldMove.tank.raw, winter.floor)
assert.equal(required(coldMove.garage).distance, required(required(ice.garage).distance) + 0.5)
assert.ok(E.valid(coldMove))
assert(winter.temp < -30)
assert(winter.fullRange < meter.fullRange / 2)
assert.equal(winter.stored, meter.stored)
assert(winter.locked > meter.locked)
assert.equal(winter.stored * 1000, Math.round(1000 * winter.locked + 1000 * winter.available))
assert(required(E.status({ ...ice, t: ev.t })).available > winter.available)
const near = { ...ev, t: 20 * W.D + 7 * W.H, lastRest: 20 * W.D + 6 * W.H, lastMeal: 20 * W.D + 6 * W.H }
const before = required(E.status(near))
const offer = required(E.offer(near, 'prime', undefined))
assert.equal(offer.reason, '')
const preview = required(
  E.status(Object.assign({ ...near }, { tank: { ...near.tank, raw: before.raw, prime: near.t + 90 * 60 } }))
)
assert(preview.range > before.range)
assert.doesNotMatch(offer.detail, /多走|公里|预计/)
assert.match(offer.detail, /90 分/)
assert.doesNotMatch(E.view(near, ui), /满电 [0-9]+ km|多走|回暖后可用/)
const primed = next(near, 'energy', 'prime')
assert(required(E.status(primed)).prime)
assert.equal(required(E.status(primed)).stored, before.stored)
assert.equal(primed.l.cash, near.l.cash - offer.fee * 100)
assert(required(E.status(primed)).range >= before.range)
assert.equal(required(E.status({ ...primed, t: primed.t + 90 * 60 })).prime, false)
deny(primed, 'energy', 'prime')
const destination = primed.loc === 0 ? 1 : 0
const driving = next(primed, 'travel', destination)
assert.equal(required(E.status(driving)).prime, false)
const coldSlow = required(E.offer(ice, 'fill', 'small'))
assert(coldSlow.min > required(E.offer(ev, 'fill', 'small')).min)
const earlier = { ...ev, t: W.H * 4 },
  later = { ...ev, t: W.H * 19 }
assert(required(E.status(earlier)).price < required(E.status(later)).price)
const charger = next(ev, 'energy', 'fill', 'full')
charger.retrofit = {
  lot: required(charger.garage).lot,
  installed: { cell: true },
  power: 350,
  mode: 'off',
  ice: 0,
  lint: 0,
  at: -1,
}
assert.ok(required(E.offer(charger, 'cabin', undefined)).reason)
deny(charger, 'energy', 'cabin')
Purse.pay(charger, '车厢 · 驻车电源座', 109)
assert.equal(required(HousePower.status(restored(clone(charger))).pack).kind, 'legacy')
const volume = required(E.offer(charger, 'cabin', undefined))
const startMileage = required(charger.garage).distance
const warmed = next(charger, 'energy', 'cabin')
assert.equal(required(warmed.garage).distance, startMileage)
assert.equal(warmed.refueling, undefined)
assert.equal(required(warmed.tank).raw, required(charger.tank).raw - volume.n * 5)
assert.equal(required(warmed.retrofit).power, 1800)
assert.equal(warmed.heat, charger.heat)
assert.equal(warmed.l.cash, charger.l.cash)
deny(warmed, 'energy', 'cabin')
for (const state of [boot, full, ev, ice, sold, total, warmed]) {
  const v = clone(state)
  const html = E.view(state, ui)
  assert.doesNotMatch(html, /undefined|NaN|Infinity/)
  assert.deepEqual(clone(state), v)
}
for (const change of [
  { raw: -1 },
  { raw: 45001 },
  { raw: 0.5 },
  { prime: 1 },
  { id: 'm99' },
  { last: full.t + 1 },
]) {
  const bad = { ...full, tank: { ...full.tank, ...change } }
  assert(!W.validSave(bad))
}
const j = required(W.orders(empty).find((a) => a.count && a.from === empty.loc && !a.pro))
const held = next(empty, 'reserve', j.id)
const loaded = useDockService.finish(next(held, 'load'), next)
const cost = W.road(held, j.from, j.to, true)
assert(cost.fee > 0)
assert.deepEqual(required(loaded.job).route, cost)
assert.equal(loaded.l.cash, held.l.cash - (j.cost + cost.fee) * 100)
assert.equal(required(loaded.tank).raw, required(cost.energy).to)
deny(loaded, 'energy', 'fill', 'full')
const delivered = complete(clone(loaded), 'deliver')
assert.equal(delivered.error, undefined)
assert.equal(required(delivered.s.tank).raw, required(loaded.tank).raw)
assert.equal(required(delivered.s.garage).distance, cost.km)
assert.equal(delivered.s.l.cash, loaded.l.cash + (j.delay ? 0 : j.gross * 100))
const altered = clone(loaded)
required(required(altered.job).route).energy.to++
assert(!W.validSave(altered))
const lost = clone(held)
assert(Ledger.post(lost.l, 'drop', '只留货押', j.cost * 100 - lost.l.cash, lost.t, -required(lost.l.notes)))
deny(lost, 'load')
assert.match(Admission.freight(lost, j).reason, /垫付款不足/)
const driver = { ...empty, subs: { shop: { tier: 1, until: W.D * 7 }, jobs: { tier: 1, until: W.D * 7 } } }
const licensed = next(driver, 'vendor', 'card', 'freight')
const gig = required(Vendor.offer(licensed, 'freight'))
assert(required(gig.q.fuel) > 0)
const pickup = next(licensed, 'vendor', 'start', 'freight')
assert.equal(pickup.l.cash, licensed.l.cash - gig.q.fee * 100)
assert.equal(required(pickup.tank).raw, required(W.road(licensed, licensed.loc, gig.q.to, true).energy).to)
const dispatch = next(driver, 'vendor', 'card', 'courier')
assert.deepEqual(next(dispatch, 'vendor', 'start', 'courier').tank, driver.tank)
const weather = (d: number, load: number) => {
  const t = (d - 1) * W.D + 5 * W.H
  const x = next({ ...boot, t, lastMeal: t, lastRest: t }, 'travel', '1')
  Object.assign(x, { frost: { at: x.t, load, numb: 86, bite: 0, seen: false, damp: 0, flare: 0, pernio: 0 } })
  assert(W.validSave(clone(x)))
  return x
}
const severe = weather(31, 87)
assert(!Benefits.eligible(severe))
assert(Frost.impaired(severe))
const pane = Journey.view(severe, ui)
assert.match(pane, /care:clinic/)
assert.match(pane, /drive:stop/)
assert.doesNotMatch(pane, /nav:care|care:shelter/)
deny(severe, 'care', 'shelter')
deny(severe, 'drive', 'on')
deny(severe, 'drive', 'relief')
const clinic = next(severe, 'care', 'clinic')
assert.equal(clinic.l.cash, severe.l.cash - 18600)
assert.equal(clinic.t - severe.t, 105 * 60)
assert(!Frost.impaired(clinic))
assert.equal(through(next, clinic).loc, 1)
const pause = next(severe, 'drive', 'stop')
assert(required(pause.frost).load < required(severe.frost).load)
deny(pause, 'drive', 'stop')
const doorway = next(pause, 'care', 'warm')
deny(doorway, 'care', 'warm')
const urgent = clone(pause)
assert(Ledger.post(urgent.l, 'drop', '没有余钱', -urgent.l.cash, urgent.t, -required(urgent.l.notes)))
deny(urgent, 'care', 'clinic')
const arrived = next(urgent, 'drive', 'relief')
assert.equal(arrived.loc, 1)
assert.equal(arrived.l.cash, 0)
assert.equal(arrived.travelMinutes, W.road({ ...severe, t: required(severe.journey).started }, 0, 1).min)
assert.equal(arrived.t - urgent.t, (30 + required(urgent.journey).left) * 60)
const cooling = next({ ...urgent, packUntil: urgent.t + 60 }, 'drive', 'relief')
assert.equal(cooling.t, arrived.t)
assert.equal(cooling.loc, 1)
deny({ ...urgent, reliefAt: urgent.t - 1 }, 'drive', 'relief')
const pack = next({ ...severe, heat: 1 }, 'drive', 'heat')
assert.equal(pack.heat, 0)
assert(required(pack.packUntil) > pack.t)
deny(pack, 'drive', 'heat')
const frozen = weather(66, 99)
const danger = next(frozen, 'drive', 'park')
assert.equal(danger.mode, 'end')
assert(danger.failure)
console.log('Mileage, weather, charging, fallback, 2 delivery paths, low cash and interrupted trips passed.')

import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import route from './follow-route.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { required, restored as restoreSave, sleepPlan, jsonCopy as clone, rawStep } from './service.ts'

const { W } = runtime
const { Winter, Ledger, Benefits, Supply, Shangnanze } = runtime
const { H, D } = W
const entries = (s: State) => s.l.entries.filter((r) => r.stay)
const rooms = Object.keys(Shangnanze.rooms).map(Number)
const dorms = [2, 7, 8, 10, 14, 19]
const prices = [114, 118, 104, 125, 109, 113]
function act(s: State, ...args: Command) {
  const old = clone(s)
  const r = route(s, ...args)
  const label = JSON.stringify([W.when(s.t), s.loc, ...args, r.error || r.s.failure])
  assert.equal(r.error, undefined, label)
  assert.equal(r.s.failure, '', label)
  assert.deepEqual(clone(s), old)
  assert.ok(W.validSave(clone(r.s)), label)
  assert.deepEqual(restoreSave(clone(r.s)), clone(r.s))
  assert.deepEqual(clone(route(restoreSave(old), ...args).s), clone(r.s))
  return r.s
}
function reject(s: State, ...args: unknown[]) {
  const old = clone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, args.join('/'))
  assert.doesNotMatch(r.error, /undefined|not a function|cannot read/i)
  assert.equal(r.s, s)
  assert.deepEqual(clone(s), old)
  assert.deepEqual(r.events, [])
}
function opening(seed = 2030) {
  let s = W.begin(seed, 'start', { savings: 3000, months: 2 })
  s = act(act(act(s, 'opening', 'skip'), 'leave'), 'opening', 'skip')
  assert.equal(s.l.cash, 1000000)
  assert.equal(s.l.notes, 10000)
  return s
}
const base = opening()
function at(day: number, hour: number, loc: number, source = base) {
  const s = clone(source)
  const t = (day - 1) * D + hour * H
  Object.assign(s, { loc, t, lastMeal: t, lastRest: t, schedule: [] })
  Supply.tick(s)
  assert.ok(W.validSave(s))
  return s
}
function solvent(s: State) {
  while (Benefits.status(s).balance) s = act(s, 'civic', 'desk')
  return s
}
function calendars() {
  const hotels = rooms.map((z) => Winter.lodging(base, z).price)
  const dorm = dorms.map((z) => Winter.status(base, z).night)
  assert.deepEqual(dorm, prices)
  for (const list of [hotels, dorm]) assert.ok(list.reduce((n, x) => n + x, 0) > 100 * list.length)
  const rates = new Map<number, number>()
  for (const seed of [2030, 17, 701, 3031, 4096]) {
    const start = seed === 2030 ? base : opening(seed)
    const { first, last } = Winter.windows(start)
    const lows = []
    for (let day = 1; day <= 100; day++) {
      const s = { ...start, t: (day - 1) * D + 20 * H }
      const quotes = rooms.map((z) => Winter.quote(s, 'hotel', 0, z))
      assert.ok(
        quotes.some((q) => q.open),
        seed + ' D' + day
      )
      for (const q of quotes) {
        assert('low' in q)
        assert.equal(q.low, W.lowTonight(s))
        assert.equal(q.fee, q.open ? q.rate : 0)
        if (q.open) assert.equal(q.until, s.t + D)
      }
      const anchor = Winter.overnight(s)
      if (anchor < first || anchor > last) continue
      const q = Winter.quote(s, 'berth', 0, 8)
      assert('low' in q)
      lows.push(q.low)
      const fee = Math.round(104 * Math.exp((-16 - q.low) / 13))
      assert.equal(q.rate, fee)
      if (rates.has(q.low)) assert.equal(rates.get(q.low), fee)
      rates.set(q.low, fee)
      const empty = { ...s, l: { ...s.l, cash: 0, notes: 0 } }
      assert.deepEqual(Winter.lodging(empty, 10), Winter.lodging(s, 10))
    }
    assert.deepEqual(lows, [-36, -38, -41, -43, -47, -43, -41, -38, -36])
  }
  assert.equal(rates.size, 5)
}
function hotel() {
  reject(base, 'winter', 'rent', 'hotel')
  reject(base, 'sleep', 'berth')
  reject(at(1, 19, 1), 'sleep', 'berth')
  const arrived = act(base, 'travel', 8)
  reject(arrived, 'room', 60)
  for (const k of [undefined, 'berth', 'quilt', 'refuge', 'park', 'guest']) reject(arrived, 'winter', 'rent', k)
  reject({ ...arrived, loaded: true }, 'winter', 'rent', 'hotel')
  const quote = Winter.quote(arrived, 'hotel')
  const s = act(arrived, 'winter', 'rent', 'hotel')
  assert.equal(s.t, arrived.t)
  assert.equal(s.l.cash, arrived.l.cash - 11200)
  assert.equal(quote.fee, 112)
  assert.equal(required(Winter.held(s)).paid, quote.fee)
  assert.equal(required(Winter.held(s)).until, s.t + D)
  assert.equal(required(Winter.held(s)).start, s.t)
  assert.equal(required(Winter.held(s)).id, entries(s)[0].id)
  assert.equal(s.lastRest, arrived.lastRest)
  assert.equal(s.meals, arrived.meals)
  assert.equal(s.heat, arrived.heat)
  assert.equal(s.nights, arrived.nights)
  assert.ok(!s.inside)
  assert.deepEqual(Winter.current(s), Winter.held(s))
  assert.ok(Winter.quote(s, 'hotel', 1440).covered)
  for (const bad of [NaN, -1, 1441, Infinity, '60']) {
    const result: unknown = Reflect.apply(Winter.quote, Winter, [s, 'hotel', bad])
    assert(result && typeof result === 'object' && 'open' in result)
    assert.ok(!result.open)
  }
  reject(s, 'winter', 'rent', 'hotel')
  reject(s, 'winter', 'rent', 'berth')
  reject(s, 'room', 45)
  reject(s, 'permit')
  reject(s, 'stealth')
  const away = act(s, 'travel', 2)
  assert.equal(Winter.current(away), null)
  assert.deepEqual(Winter.current(away, 8), Winter.held(s))
  reject(away, 'room', 60)
  reject(away, 'winter', 'rent', 'hotel')
  reject({ ...away, t: 20 * H }, 'sleep', 'hotel')
  const back = act(away, 'travel', 8)
  assert.deepEqual(Winter.current(back), Winter.held(s))
  const evening = act(back, 'room', 360)
  assert.equal(evening.lastRest, arrived.lastRest)
  assert.equal(evening.t, back.t + 6 * H)
  assert.equal(sleepPlan(evening, 'hotel').fee, 0)
  assert.equal(sleepPlan(evening, 'park').fee, 0)
  const parked = act(evening, 'sleep', 'park')
  assert.equal(parked.l.cash, evening.l.cash)
  assert.ok(parked.parking != null)
  assert.equal(parked.parking.local[8].grace, required(Winter.held(s)).until)
  const morning = act(evening, 'sleep', 'hotel')
  assert.equal(morning.nights, 1)
  assert.ok(morning.t < required(Winter.held(s)).until)
  assert.equal(entries(morning).length, 1)
  assert.equal(morning.l.cash, evening.l.cash)
  let out = morning
  while (Winter.current(out)) out = act(out, 'room', 360)
  assert.equal(out.t, required(Winter.held(s)).until)
  assert.equal(Winter.current(out), null)
  assert.equal(out.lastRest, morning.lastRest)
  reject(out, 'room', 30)
  const second = act(out, 'winter', 'rent', 'hotel')
  assert.equal(entries(second).length, 2)
  assert.equal(required(Winter.held(second)).until, required(Winter.held(s)).until + D)
  assert.equal(second.l.cash, out.l.cash - 11200)
  return s
}
function renew() {
  const desk = at(2, 4, 8)
  const room = act(desk, 'winter', 'rent', 'hotel')
  const evening = at(2, 21, 8, room)
  const edge = (required(Winter.held(room)).until - evening.t) / 60
  assert.equal(edge, 420)
  assert.equal(Winter.quote(evening, 'hotel', edge).fee, 0)
  assert.equal(Winter.quote(evening, 'hotel', edge + 1).fee, 112)
  const q = sleepPlan(evening, 'hotel')
  assert.equal(q.estimate, edge)
  assert.ok(q.cutoff && required(q.stay).covered && q.fee === 0)
  assert.ok(sleepPlan(evening, 'park').fee > 0)
  assert.ok(q.stay != null)
  assert('until' in q.stay)
  assert.equal(q.stay.until, required(Winter.held(room)).until)
  const short = clone(evening)
  assert.ok(Ledger.post(short.l, 'debit', '测试支出', 11199 - short.l.cash, short.t))
  const out = act(short, 'sleep', 'hotel')
  assert.equal(out.l.cash, short.l.cash)
  assert.equal(out.t, q.stay.until)
  assert.ok(out.dream != null)
  assert.equal(out.dream.reason, 'checkout')
  reject(out, 'winter', 'rent', 'hotel')
  const awake = act(evening, 'sleep', 'hotel')
  assert.equal(awake.t, q.stay.until)
  const next = act(awake, 'winter', 'rent', 'hotel')
  assert.equal(next.l.cash, evening.l.cash - 11200)
  assert.equal(entries(next).length, 2)
  assert.equal(required(Winter.held(next)).start, q.stay.until)
  assert.equal(required(Winter.held(next)).at, awake.t)
  assert.equal(required(Winter.held(next)).until, q.stay.until + D)
  const frost = at(65, 4, 8)
  const first = act(frost, 'winter', 'rent', 'hotel')
  const later = at(65, 21, 8, first)
  const quote = Winter.quote(later, 'hotel', 600)
  assert('start' in quote)
  assert.equal(quote.low, -47)
  assert.equal(quote.start, required(Winter.held(first)).until)
  assert.ok(quote.fee > required(Winter.held(first)).paid)
  const renewal = { ...later, t: quote.start, stay: undefined }
  assert.equal(quote.rate, Winter.quote(renewal, 'hotel').rate)
  let daybreak = act(later, 'sleep', 'hotel')
  assert.equal(daybreak.l.cash, later.l.cash)
  while (Winter.current(daybreak)) daybreak = act(daybreak, 'room', 60)
  const cold = act(daybreak, 'winter', 'rent', 'hotel')
  assert.equal(required(Winter.held(cold)).paid, quote.fee)
  assert.equal(required(Winter.held(cold)).until, required(Winter.held(first)).until + D)
}
function dormitory() {
  const arrived = act(base, 'travel', 8)
  const approved = act(arrived, 'winter', 'register')
  assert.equal(approved.l.cash, arrived.l.cash - 34800)
  assert.equal(Winter.held(approved), null)
  reject(approved, 'winter', 'rent', 'berth')
  reject(approved, 'room', 30)
  const ready = at(10, 18, 8, approved)
  const rent = act(ready, 'winter', 'rent', 'berth')
  assert.equal(required(Winter.held(rent)).paid, 104)
  assert.equal(Winter.quote(rent, 'quilt', 480).fee, 0)
  reject(rent, 'winter', 'release')
  reject(rent, 'winter', 'rent', 'hotel')
  reject(rent, 'sleep', 'hotel')
  reject(rent, 'sleep', 'quilt')
  const night = act(rent, 'sleep', 'berth')
  assert.equal(night.l.cash, rent.l.cash)
  assert.equal(entries(night).length, 1)
  const late = at(28, 21, 8, approved)
  const paid = act(late, 'winter', 'rent', 'berth')
  const overdue = act(paid, 'sleep', 'berth')
  assert.equal(Benefits.eligible(overdue), false)
  assert.ok(Winter.current(overdue))
  assert.ok(Winter.quote(overdue, 'berth', 30).covered)
  assert.equal(act(overdue, 'room', 30).l.cash, overdue.l.cash)
  reject(at(29, 22, 8, overdue), 'winter', 'rent', 'berth')
  const close = Winter.expires(approved)
  const end = solvent(at(close, 4, 8, approved))
  const last = act(end, 'winter', 'rent', 'berth')
  const after = at(close, 20, 8, last)
  assert.ok(Winter.current(after))
  assert.equal(Winter.quote(after, 'berth', 30).fee, 0)
  assert.ok(!Winter.quote(after, 'berth', 600).open)
  const held = act(after, 'sleep', 'berth', 540)
  assert.equal(held.l.cash, after.l.cash)
  assert.ok(held.t <= required(Winter.held(last)).until)
  assert.ok(held.dream != null)
  assert.equal(held.dream.reason, 'checkout')
  reject(held, 'winter', 'rent', 'berth')
}
function refuge() {
  const frozen = at(65, 19, 8)
  const spot = Winter.emergency(frozen)
  assert.ok(!spot.open)
  reject({ ...frozen, loc: spot.zone }, 'sleep', 'refuge')
  const paid = solvent(frozen)
  const grant = Winter.emergency(paid)
  assert('low' in grant)
  assert.equal(grant.low, -47)
  assert.ok(grant.open)
  reject({ ...paid, loc: (grant.zone + 1) % 24 }, 'sleep', 'refuge')
  const guest = { ...paid, loc: grant.zone }
  reject(guest, 'winter', 'rent', 'refuge')
  const first = act(guest, 'sleep', 'refuge')
  assert.deepEqual(first.refuges, [grant.day])
  assert.equal(first.l.cash, guest.l.cash - grant.price * 100)
  assert.ok(Winter.emergency(first).covered)
  assert.equal(Winter.emergency(first).zone, grant.zone)
  const short = act(first, 'room', 60)
  assert.equal(short.l.cash, first.l.cash)
  assert.deepEqual(short.refuges, first.refuges)
  const next = at(66, 21, grant.zone, short)
  const second = Winter.emergency(next)
  assert('day' in second)
  const used = act({ ...next, loc: second.zone }, 'sleep', 'refuge')
  assert.deepEqual(used.refuges, [grant.day, second.day])
  assert.equal(entries(used).length, 2)
  assert.equal(used.l.cash, next.l.cash - second.price * 100)
  assert.ok(Winter.emergency(used).covered)
  const late = at(67, 22, second.zone, used)
  assert.ok(!Winter.emergency(late).open)
  reject({ ...late, loc: Winter.emergency(late).zone }, 'sleep', 'refuge')
  assert.equal(W.validSave({ ...used, refuges: [grant.day] }), false)
}
function receipts(paid: State) {
  const old = clone(base)
  assert.ok(!Winter.current(restoreSave(old)))
  assert.equal(Reflect.get(paid, 'stay'), undefined)
  const noReceipt = clone(paid)
  delete entries(noReceipt)[0].stay
  assert.equal(Winter.current(noReceipt), null)
  reject(noReceipt, 'room', 30)
  for (const edit of [
    (s) => {
      Object.assign(s, { stay: Winter.current(s) })
    },
    (s) => {
      required(entries(s)[0].stay).zone = 7
    },
    (s) => {
      required(entries(s)[0].stay).kind = 'refuge'
    },
    (s) => {
      Object.assign(required(entries(s)[0].stay), { until: s.t + D })
    },
    (s) => {
      required(entries(s)[0].stay).start++
    },
    (s) => {
      required(entries(s)[0].stay).start--
    },
    (s) => {
      Object.assign(entries(s)[0], { label: '冒名票据' })
    },
    (s) => {
      Object.assign(entries(s)[0], { amount: entries(s)[0].amount - 100 })
      s.l.cash -= 100
    },
  ] satisfies ((s: State) => void)[]) {
    const bad = clone(paid)
    edit(bad)
    assert.equal(W.validSave(bad), false, String(edit))
  }
}
calendars()
receipts(hotel())
renew()
dormitory()
refuge()
console.log(
  'Stay · 500 date checks, 24-hour receipts, return trips, expiry, surge renewals, six dorm rates and two transfers passed.'
)

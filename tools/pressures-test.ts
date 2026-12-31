import type { WorldState as State } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as campDriver from './camp-driver.ts'
import * as pickupService from './pickup-service.ts'
import * as retailService from './retail-service.ts'
import { jsonCopy, required } from './service.ts'

const { Dispatch, Market, Parking, Pressures, Supply, Winter } = runtime

const { W } = runtime
type Key = keyof typeof Pressures.types
const P = Pressures,
  { D, H } = W,
  keys = Object.keys(P.types).filter((k): k is Key => Object.hasOwn(P.types, k))
assert.equal(keys.length, 24)
const clean = W.step(W.create(2030), 'leave').s
clean.pressureTable = []
const event = (key: Key, at = 6 * H) => {
  const days = P.types[key][1]
  return { key, at, until: days ? at + days * D : 100 * D, permanent: !days }
}
const on = (key: Key) => ({ ...structuredClone(clean), pressureTable: [event(key)] })
const delta = (key: Key, read: (s: State) => number, n: number) =>
  assert.equal(read(on(key)) - read(structuredClone(clean)), n, key)
const seedCount = 10000
const frequencies = Object.fromEntries(keys.map((k) => [k, 0]))
const counts = [0, 0, 0, 0]
let overlap = 0,
  permanent = 0
for (let i = 0; i < seedCount; i++) {
  const list = P.draw(i, W.seedAt)
  assert.deepEqual(list, P.draw(i, W.seedAt))
  assert.ok(P.valid({ pressureTable: list }))
  assert.ok(list.filter((e) => e.permanent).length <= 1)
  assert.ok(
    list.every((e, n) => e.at % D === 6 * H && e.at >= 9 * D && e.at < 80 * D && (!n || e.at > list[n - 1].at))
  )
  counts[list.length]++
  if (list.some((e) => e.permanent)) permanent++
  if (list.some((e, j) => list.slice(0, j).some((other) => e.at < other.until))) overlap++
  for (const e of list) frequencies[e.key]++
}
assert.ok(Object.values(frequencies).every((n) => n > 0))
assert.ok(Reflect.apply(P.valid, P, [{}]))
assert.equal(Reflect.apply(P.recent, P, [{}, 0]), null)
assert.ok(!Reflect.apply(P.valid, P, [{ pressureTable: [null] }]))
assert.ok(!P.valid({ pressureTable: [event('rent'), event('rent')] }))
const time = 10 * D + 6 * H
for (const key of keys) {
  const e = event(key, time)
  const s = { ...clean, pressureTable: [e] }
  assert.ok(P.valid(s))
  const title = P.types[key][2]
  for (const t of [e.at - 2 * D, e.at, e.until]) {
    s.t = t
    const hit = P.recent(s, t - 1)
    const notes: { title: string; text: string }[] = []
    P.tick(s, { note: (_, name, text) => notes.push({ title: name, text }) })
    if (e.permanent && t === e.until) {
      assert.equal(hit, null)
      continue
    }
    assert.equal(required(hit).title, title)
    assert.deepEqual(notes, [hit])
    assert.equal(P.recent(s, t), null)
    assert.deepEqual(P.recent({ ...s, t: t + H }, t - H), hit)
  }
  s.t = time
  const html = P.view(s, {
    note: (t: string) => t,
    tag: (t) => t,
    label: (t: string) => t,
    line: (a: string, b: string) => a + b,
  })
  assert.ok(html.includes(title))
  assert.doesNotMatch(html, /任务|奖励|类别|data-go|button/i)
}
const overlapState = { ...clean, t: time, pressureTable: [event('stubs', time + 2 * D), event('rent', time)] }
assert.equal(required(P.recent(overlapState, time - H)).title, P.types.rent[2])
delta('lanes', (s) => W.road(s, 0, 2).min, 14)
delta('lanes', (s) => W.road(s, 0, 2).fee, 3)
delta('lanes', (s) => W.road(s, 0, 1).min, 0)
delta('overnight', (s) => Parking.nightRate(s), 7)
delta('catering', (s) => Supply.quote(s, 'veg', 100).price, 40)
delta('catering', (s) => Supply.quote(s, 'fruit', 100).price, 40)
delta('checks', (s) => required(W.orders(s).find((j) => j.type === 'fish')).delay, 2)
delta('checks', (s) => required(W.orders(s).find((j) => j.type === 'local')).delay, 0)
delta('reroute', (s) => Number(W.labor({ ...s, access: { soil: 70 } }, 0).clothes), 1)
delta('rent', (s) => W.lodging(s, 2).price, 38)
delta('station', (s) => W.chargeFee(s, 100), 4)
delta('station', (s) => W.chargingTime(s, 80), 25)
delta('coldchain', (s) => Supply.quote(s, 'heat', 100).price, 25)
delta('linen', (s) => W.washTime(s), 50)
delta('linen', (s) => Dispatch.benefit(s, 'wash')[2], 50)
delta('docks', (s) => W.labor(s, 1).remaining, -1)
delta('tariff', (s) => W.planPrice(s, 'info', 2), 3)
delta('lease', (s) => Dispatch.benefit(s, 'mail')[1], 22)
delta('permits', (s) => Parking.hours(s), -4)
delta('permits', (s) => required(campDriver.play(s, 'permit').s.parking).local[0].permit, -4 * H)
delta(
  'stubs',
  (s) => {
    Parking.pass(s, 'shop', 25)
    return Parking.plan(s, 'paid').fee
  },
  2
)
delta(
  'stubs',
  (s) => {
    Parking.pass(s, 'shop', 30)
    return Parking.plan(s, 'paid').fee
  },
  0
)
const yardSeed = Array.from({ length: 150 }, (_, i) => i).find(
  (seed) =>
    Parking.plan({ ...clean, seed }, 'rough').loss === 1 &&
    Parking.plan({ ...clean, seed }, 'rough').text.includes('空地')
)
assert.notEqual(yardSeed, undefined)
assert.ok(!Parking.plan({ ...on('yards'), seed: required(yardSeed) }, 'rough').text.includes('空地'))
function refill(s: State) {
  s.t = D + H * 6
  required(s.supply).day = 1
  required(s.supply).bins.fill(0)
  required(s.supply).transit = []
  Supply.tick(s)
  assert.ok(Supply.valid(s))
  return required(s.supply)
}
const normal = refill(structuredClone(clean))
const sent = (ledger: ReturnType<typeof refill>, key: string) =>
  ledger.transit.filter((e) => e.key === key).reduce((sum, e) => sum + e.qty, 0)
assert.ok(sent(refill(on('preorders')), 'meals') < sent(normal, 'meals'))
assert.ok(sent(refill(on('catering')), 'veg') < sent(normal, 'veg'))
const eggs = (s: State) => {
  s.t = D + H * 6
  required(s.supply).day = 1
  required(s.supply).transit = []
  required(s.supply).bins.fill(20)
  Supply.tick(s)
  return required(s.supply).waste
}
assert.ok(eggs(on('cracked')) > eggs(structuredClone(clean)))
for (const key of ['relay', 'coldchain'] as const) {
  const changed = refill(on(key))
  assert(changed != null)
  const shifts = changed.transit.map((trip, i) => trip.due - required(normal).transit[i].due)
  assert.ok(shifts.includes(1) && shifts.includes(0))
  for (const [n, trip] of changed.transit.entries())
    if (shifts[n]) assert.ok((key === 'coldchain' ? ['heat'] : ['veg', 'fruit', 'egg']).includes(trip.key))
}
delta('kiosk', (s) => Supply.quote(s, 'meals', 20, 4).price, 3)
delta('kiosk', (s) => Supply.quote(s, 'meals', 20, 5).price, 0)
delta(
  'weigh',
  (s) => {
    refill(s)
    return required(Supply.assignment(s)).duration
  },
  35
)
delta('booths', (s) => Market.quote(s, 3, 100).price, -8)
delta('booths', (s) => Market.quote(s, 0, 100).price, 0)
delta('ferries', (s) => Market.quote(s, 4, 100, 1).price, -10)
delta('ferries', (s) => Market.quote(s, 4, 100, 2).price, 0)
delta('seals', (s) => Market.freight(s, 0, 4, 250, false).gross, -19)
delta('seals', (s) => Market.freight(s, 5, 3, 300, true).gross, -18)
delta('scales', (s) => Market.freight(s, 1, 5, 300, false).gross, -12)
delta('scales', (s) => Market.freight(s, 1, 5, 300, true).gross, 0)
const held = on('checks')
held.pressureTable[0] = event('checks', held.t + H)
const original = W.orders(held).find((j) => j.type === 'lock' && j.from === 0)
assert(original != null)
const result = W.step(held, 'reserve', original.id, 'local')
assert.ok(!result.error)
result.s.t += 2 * H
assert.equal(required(result.s.job).delay, original.delay)
assert.equal(required(W.orders(result.s).find((j) => j.id === original.id)).delay, original.delay + 2)
console.log(JSON.stringify({ seedCount, counts, overlap, permanent, frequencies }))

function balance(s: State) {
  const p = s.supply
  return (
    required(p).bins.reduce((n, v) => n + v, 0) +
    required(p).transit.reduce((n, r) => n + r.qty, 0) +
    required(p).waste +
    required(p).consumed +
    required(p).sold -
    required(p).output
  )
}
const supplyDays = [0, 0, 0]
const stores = [0, 0, 0]
const totalDays = 64
for (let seed = 0; seed < totalDays; seed++) {
  const s = { ...structuredClone(clean), seed, pressureTable: P.draw(seed, W.seedAt) }
  const { peak } = Winter.windows(s)
  const initial = balance(s)
  for (let day = 2; day <= peak + 6; day++) {
    s.t = (day - 1) * D + 12 * H
    const low = W.forecast(s).low
    const level = low <= -43 ? 2 : low <= -36 ? 1 : 0
    Supply.tick(s)
    assert.equal(balance(s), initial)
    assert.ok(Supply.valid(s))
    if (day < peak - 7) continue
    supplyDays[level]++
    let total = 0
    for (const key of ['heat', 'meals', 'veg'] as const) {
      const available = W.zones.filter((_, z) => {
        const q = Supply.local(s, key, z)
        return q.soldHere && q.stock > 0
      }).length
      assert.ok(available > 0)
      total += available
    }
    stores[level] += total
    if (level === 2) assert.ok(required(s.supply).transit.every((v) => v.due > day))
    if (level)
      for (const k of ['heat', 'meals']) {
        const q = Supply.shop(s, k, true)
        assert.ok(q.stock <= 1)
        if (!q.stock) continue
        const before = Supply.quote(s, k, 1, 5).stock
        Supply.remove(s, k, 5, 1, 'sold', true)
        assert.equal(Supply.shop(s, k, true).stock, 0)
        assert.equal(Supply.quote(s, k, 1, 5).stock, before - 1)
        assert.throws(() => Supply.remove(s, k, 5, 1, 'sold', true), /限额/)
        assert.equal(balance(s), initial)
      }
    if (!level) assert.ok(!required(s.supply).online)
  }
}
assert.equal(supplyDays[1] + supplyDays[2], totalDays * 9)
assert.ok(stores[2] / supplyDays[2] < stores[1] / supplyDays[1])
const lock = structuredClone(clean)
lock.t = (W.forecast(lock).coldest - 1) * D + 12 * H
lock.subs.shop = { tier: 3, until: W.end }
lock.p.charge = 4000
lock.loc = 5
Supply.tick(lock)
for (const k of ['meals', 'heat']) {
  assert.match(required(W.step(lock, 'buy', k, 'online').error), /邻里购/)
  const items: Record<string, number> = k === 'meals' ? { b01: 2, d14: 1 } : { d06: 3, d14: 1 }
  const r = W.step(lock, 'grocer', 'online', pickupService.mart(lock, items))
  assert.equal(r.error, undefined)
  const again = jsonCopy(r.s)
  assert.ok(Supply.valid(again))
  const second = W.step(again, 'grocer', 'online', { items })
  assert.match(required(second.error), /限额/)
  assert.deepEqual(second.s.supply, again.supply)
  const local = retailService.play(again, 'buy', k, 'local')
  assert.equal(local.error, undefined)
  assert.equal(balance(local.s), balance(lock))
  assert.equal(required(local.s.supply).sold, required(lock.supply).sold + 2)
}
console.log(JSON.stringify({ supplyDays, stores }))

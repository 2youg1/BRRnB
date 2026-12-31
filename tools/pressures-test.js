'use strict'
const { runtime } = require('./game.ts')
const { Dispatch, Market, Parking, Pressures, Supply, Winter } = runtime

const assert = require('node:assert/strict')
const { W } = runtime
const P = Pressures,
  { D, H } = W,
  keys = Object.keys(P.types)
assert.equal(keys.length, 24)
const clean = W.step(W.create(2030), 'leave').s
clean.pressureTable = []
const event = (key, at = 6 * H) => {
  const days = P.types[key][1]
  return { key, at, until: days ? at + days * D : 100 * D, permanent: !days }
}
const on = (key) => ({ ...structuredClone(clean), pressureTable: [event(key)] })
const delta = (key, read, n) => assert.equal(read(on(key)) - read(structuredClone(clean)), n, key)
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
assert.ok(P.valid({}))
assert.equal(P.recent({}, 0), null)
assert.ok(!P.valid({ pressureTable: [null] }))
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
    const notes = []
    P.tick(s, { note: (_, name, text) => notes.push({ title: name, text }) })
    if (e.permanent && t === e.until) {
      assert.equal(hit, null)
      continue
    }
    assert.equal(hit.title, title)
    assert.deepEqual(notes, [hit])
    assert.equal(P.recent(s, t), null)
    assert.deepEqual(P.recent({ ...s, t: t + H }, t - H), hit)
  }
  s.t = time
  const html = P.view(s, { note: (t) => t, tag: (t) => t, label: (t) => t, line: (a, b) => a + b })
  assert.ok(html.includes(title))
  assert.doesNotMatch(html, /任务|奖励|类别|data-go|button/i)
}
const overlapState = { ...clean, t: time, pressureTable: [event('stubs', time + 2 * D), event('rent', time)] }
assert.equal(P.recent(overlapState, time - H).title, P.types.rent[2])
delta('lanes', (s) => W.road(s, 0, 2).min, 14)
delta('lanes', (s) => W.road(s, 0, 2).fee, 3)
delta('lanes', (s) => W.road(s, 0, 1).min, 0)
delta('overnight', (s) => Parking.nightRate(s), 7)
delta('catering', (s) => Supply.quote(s, 'veg', 100).price, 40)
delta('catering', (s) => Supply.quote(s, 'fruit', 100).price, 40)
delta('checks', (s) => W.orders(s).find((j) => j.type === 'fish').delay, 2)
delta('checks', (s) => W.orders(s).find((j) => j.type === 'local').delay, 0)
delta('reroute', (s) => Number(W.labor({ ...s, access: { soil: 70 } }, 0).clothes), 1)
delta('rent', (s) => W.lodging(s, 2).price, 38)
delta('station', (s) => W.chargeFee(s), 4)
delta('station', (s) => W.chargingTime(s, 80), 25)
delta('coldchain', (s) => Supply.quote(s, 'heat', 100).price, 25)
delta('linen', (s) => W.washTime(s), 50)
delta('linen', (s) => Dispatch.benefit(s, 'wash')[2], 50)
delta('docks', (s) => W.labor(s, 1).remaining, -1)
delta('tariff', (s) => W.planPrice(s, 'info', 2), 3)
delta('lease', (s) => Dispatch.benefit(s, 'mail')[1], 22)
delta('permits', (s) => Parking.hours(s), -4)
delta('permits', (s) => require('./camp-driver.ts').play(s, 'permit').s.parking.local[0].permit, -4 * H)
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
assert.ok(!Parking.plan({ ...on('yards'), seed: yardSeed }, 'rough').text.includes('空地'))
function refill(s) {
  s.t = D + H * 6
  s.supply.day = 1
  s.supply.bins.fill(0)
  s.supply.transit = []
  Supply.tick(s)
  assert.ok(Supply.valid(s))
  return s.supply
}
const normal = refill(structuredClone(clean))
const sent = (ledger, key) => ledger.transit.filter((e) => e.key === key).reduce((sum, e) => sum + e.qty, 0)
assert.ok(sent(refill(on('preorders')), 'meals') < sent(normal, 'meals'))
assert.ok(sent(refill(on('catering')), 'veg') < sent(normal, 'veg'))
const eggs = (s) => {
  s.t = D + H * 6
  s.supply.day = 1
  s.supply.transit = []
  s.supply.bins.fill(20)
  Supply.tick(s)
  return s.supply.waste
}
assert.ok(eggs(on('cracked')) > eggs(structuredClone(clean)))
for (const key of ['relay', 'coldchain']) {
  const changed = refill(on(key))
  const shifts = changed.transit.map((trip, i) => trip.due - normal.transit[i].due)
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
    return Supply.assignment(s).duration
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
const result = W.step(held, 'reserve', original.id, 'local')
assert.ok(!result.error)
result.s.t += 2 * H
assert.equal(result.s.job.delay, original.delay)
assert.equal(W.orders(result.s).find((j) => j.id === original.id).delay, original.delay + 2)
console.log(JSON.stringify({ seedCount, counts, overlap, permanent, frequencies }))

function balance(s) {
  const p = s.supply
  return (
    p.bins.reduce((n, v) => n + v, 0) +
    p.transit.reduce((n, r) => n + r.qty, 0) +
    p.waste +
    p.consumed +
    p.sold -
    p.output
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
    for (const key of ['heat', 'meals', 'veg']) {
      const available = W.zones.filter((_, z) => {
        const q = Supply.local(s, key, z)
        return q.soldHere && q.stock > 0
      }).length
      assert.ok(available > 0)
      total += available
    }
    stores[level] += total
    if (level === 2) assert.ok(s.supply.transit.every((v) => v.due > day))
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
    if (!level) assert.ok(!s.supply.online)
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
  assert.match(W.step(lock, 'buy', k, 'online').error, /邻里购/)
  const items = k === 'meals' ? { b01: 2, d14: 1 } : { d06: 3, d14: 1 }
  const r = W.step(lock, 'grocer', 'online', require('./pickup-service.ts').mart(lock, items))
  assert.equal(r.error, undefined)
  const again = JSON.parse(JSON.stringify(r.s))
  assert.ok(Supply.valid(again))
  const second = W.step(again, 'grocer', 'online', { items })
  assert.match(second.error, /限额/)
  assert.deepEqual(second.s.supply, again.supply)
  const local = require('./retail-service.ts').play(again, 'buy', k, 'local')
  assert.equal(local.error, undefined)
  assert.equal(balance(local.s), balance(lock))
  assert.equal(local.s.supply.sold, lock.supply.sold + 2)
}
console.log(JSON.stringify({ supplyDays, stores }))

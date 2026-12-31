import { rawStep } from './service.ts'
import { required } from './service.ts'
import { jsonCopy as clone, restored } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as station from './pickup-service.ts'
import * as useRetailService from './retail-service.ts'
import type { WorldState as State } from '../src/core'
const { Ledger, Platform, Sections } = runtime

const { W } = runtime
const { Grocer: G, Provisions: P, Supply } = runtime
const base = W.step(W.create(2030), 'leave').s
function at(z = 0, d = 1, h = 10) {
  const t = (d - 1) * W.D + h * W.H
  const s = {
    ...clone(base),
    loc: z,
    t,
    lastMeal: t,
    lastRest: t,
    warmUntil: t + W.H,
    schedule: [],
    pressureTable: [],
  }
  Supply.tick(s)
  return s
}
function online(s: State, tier = 2) {
  return { ...s, subs: { shop: { tier, until: s.t + W.D } } }
}

function collect(s: State) {
  const order = Platform.orders(s)[0]
  assert.ok(order)
  const r = W.step(s, 'platform', 'wait', order.id)
  assert.equal(r.error, undefined, r.error)
  return required(
    station.visit(
      r.s,
      (before, ...args) => {
        const v = W.step(before, ...args)
        assert.equal(v.error, undefined, v.error)
        assert.ok(W.validSave(clone(v.s)))
        return v.s
      },
      order.id
    )
  )
}
function topUp(s: State, id: string, key: string) {
  if (id !== 'online' || required(G.quote(s, id, key))?.price >= 100) return { [key]: 1 }
  for (const extra of ['d17', 'd13', 'd83', 'd04']) {
    if (extra === key) continue
    const items = { [key]: 1, [extra]: 1 }
    if (!G.basket(s, id, items).reason) return items
  }
  return { [key]: 1 }
}
function buy(s: State, id: string, items: Record<string, number>, coupon = false) {
  const q = G.basket(s, id, items, coupon)
  assert.equal(q.reason, '', JSON.stringify([id, items, q.reason]))
  const before = clone(s)
  const req = id === 'online' ? station.ticket(s, q) : { items, coupon }
  const r = useRetailService.play(s, 'grocer', id, req)
  assert.equal(r.error, undefined, r.error)
  assert.equal(r.s.failure, '')
  assert.equal(r.s.t - s.t, (id === 'online' ? 2 : q.min) * 60)
  assert.equal(s.l.cash - r.s.l.cash, q.total * 100)
  assert.equal(r.s.l.entries.length, s.l.entries.length + 1)
  const taken = id === 'online' ? collect(clone(r.s)) : r.s
  for (const [key, n] of Object.entries(items)) assert.equal(P.qty(taken, key), P.qty(s, key) + n, key)
  assert.ok(G.valid(r.s) && Supply.valid(r.s) && W.validSave(clone(r.s)))
  assert.deepEqual(clone(s), before)
  assert.deepEqual(clone(useRetailService.play(clone(s), 'grocer', id, req).s), clone(r.s))
  return taken
}
function refused(s: State, id: string, items: unknown, coupon = false) {
  const before = clone(s)
  const r = rawStep(s, 'grocer', id, { items, coupon })
  assert.ok(r.error, id + ' ' + JSON.stringify(items))
  assert.doesNotMatch(r.error, /undefined|not a function|Cannot read/)
  assert.deepEqual(r.events, [])
  assert.deepEqual(clone(r.s), before)
  assert.deepEqual(clone(s), before)
}
function channels() {
  const variants = new Set(),
    coverage = new Map<string, Set<string>>(),
    purchases = new Map<string, [State, string]>()
  const ranges: Record<string, number[]> = {},
    variety: Record<string, number[]> = {}
  const departments = new Set()
  const groups = new Set()
  assert.ok(P.all.length >= 677 && P.all.every((v) => v.name && v.name !== 'undefined'))
  assert.equal(new Set(P.all.map((v) => v.name)).size, P.all.length)
  const codes = P.all.map(G.stockCode)
  assert.equal(new Set(codes).size, P.all.length)
  assert.ok(codes.every((v) => Number.isInteger(v) && v > 0 && v < 1024))
  let marts = 0,
    markets = 0
  for (let z = 0; z < W.zones.length; z++) {
    const s = online(at(z))
    const before = clone(s)
    const shops = G.channels(s)
    assert.ok(shops.some((v) => v.id === 'shop') && shops.some((v) => v.id === 'online'))
    for (const row of shops) {
      const lines = G.list(s, row.id)
      assert.ok(lines.length > Math.floor(P.all.length * 0.3) && lines.length < P.all.length)
      assert.equal(new Set(lines.map((v) => v.kind)).size, 6)
      assert.ok(lines.every((v) => v.group))
      const sections = lines.map((v) => P.section(v))
      assert.ok(sections.every((v) => required(v).department && required(v).aisle))
      for (const v of sections) {
        departments.add(required(v).department)
        groups.add(required(v).department + '/' + required(v).aisle)
      }
      const offered = new Set(sections.map((v) => required(v).department))
      const shelves = new Set(sections.map((v) => required(v).department + '/' + required(v).aisle))
      if (P.all.length >= 677) assert.equal(offered.size, Sections.departments.length)
      ;(variety[row.id] ??= []).push(shelves.size)
      ;(ranges[row.id] ??= []).push(lines.length)
      for (const v of lines) {
        if (!coverage.has(v.id)) coverage.set(v.id, new Set())
        required(coverage.get(v.id)).add(row.id)
        if (v.stock && !purchases.has(v.id) && row.id !== 'online') purchases.set(v.id, [s, row.id])
      }
      assert.equal(new Set(lines.map((l) => l.id)).size, lines.length)
      assert.ok(
        lines.every(
          (l) =>
            Number.isInteger(l.stock) &&
            l.stock >= 0 &&
            l.stock <= l.limit &&
            Number.isInteger(l.price) &&
            l.price > 0 &&
            l.origin
        )
      )
      if (row.id !== 'market')
        for (const [key, price] of [
          ['n01', 3],
          ['n02', 6],
        ])
          assert.equal(required(lines.find((l) => l.id === key)).price, price)
      if (row.id === 'mart') {
        marts++
        assert.ok(lines.filter((v) => v.kind === 'meal').length >= 16)
        assert.ok(lines.filter((v) => v.kind === 'food').length >= 30)
        variants.add(lines.map((l) => l.id).join(','))
        assert.ok(lines.some((v) => v.kind === 'drink'))
      }
      if (row.id === 'market') markets++
    }
    assert.deepEqual(clone(s), before)
  }
  assert.equal(coverage.size, P.all.length)
  for (const [key, channel] of [
    ['f49', 'market'],
    ['f56', 'market'],
    ['s69', 'shop'],
    ['s72', 'shop'],
    ['v45', 'online'],
    ['v48', 'online'],
    ['b32', 'mart'],
  ])
    assert.deepEqual([...required(coverage.get(key))], [channel])
  assert.deepEqual(coverage.get('d44'), new Set(['mart', 'online']))
  if (P.item('f200')) {
    assert.ok(P.all.length >= 677)
    for (const [prefix, n] of Object.entries({ b: 64, f: 200, s: 152, d: 101, n: 64, v: 96 })) {
      for (let i = 1; i <= n; i++) assert.ok(coverage.has(prefix + String(i).padStart(2, '0')))
    }
    for (const [key, channel] of [
      ['f129', 'market'],
      ['f143', 'market'],
      ['s118', 'shop'],
      ['b64', 'shop'],
      ['s125', 'mart'],
    ]) {
      assert.deepEqual([...required(coverage.get(key))], [channel])
    }
    assert.deepEqual(coverage.get('d79'), new Set(['mart', 'online']))
    assert.equal(G.quote(at(3), 'shop', 'b64'), null)
    assert.ok(G.quote(at(4), 'shop', 'b64'))
    assert.notEqual(G.stockCode(required(P.item('f129'))), G.stockCode(required(P.item('s01'))))
    assert.notEqual(G.stockCode(required(P.item('s129'))), G.stockCode(required(P.item('d01'))))
  }
  assert.equal(required(G.quote(at(3), 'mart', 'b32')).stock, 0)
  assert.equal(required(G.quote(at(3, 1, 18), 'mart', 'b32')).stock, 1)
  purchases.set('b32', [at(3, 1, 18), 'mart'])
  for (let d = 1; d <= 10 && purchases.size < P.all.length; d++) {
    for (let z = 0; z < W.zones.length && purchases.size < P.all.length; z++) {
      const s = online(at(z, d, d === 1 ? 18 : 8))
      for (const row of G.channels(s).filter((r) => r.open))
        for (const [key, available] of coverage) {
          if (purchases.has(key) || !available.has(row.id)) continue
          const q = G.quote(s, row.id, key)
          if (q?.stock && !G.basket(s, row.id, topUp(s, row.id, key)).reason) purchases.set(key, [s, row.id])
        }
    }
  }
  assert.deepEqual(
    P.all.filter((v) => !purchases.has(v.id)).map((v) => v.id),
    []
  )
  for (const [id, [s, channel]] of purchases) {
    const items = topUp(s, channel, id)
    const req = channel === 'online' ? station.mart(s, items) : { items, coupon: false }
    const r = useRetailService.play(s, 'grocer', channel, req)
    assert.equal(r.error, undefined, id + ' ' + r.error)
    assert.equal(P.qty(channel === 'online' ? collect(r.s) : r.s, id), P.qty(s, id) + 1, id)
    assert.ok(W.validSave(clone(r.s)), id)
  }
  for (const k of ['f97', 'f98', 'f99', 'f100'])
    assert.ok(required(P.item(k)).kitchen && !required(P.item(k)).steep)
  for (const k of ['n01', 'v45', 'v46', 'v47', 'v48']) assert.ok(required(P.item(k)).steep)
  console.log(
    'Catalog ranges',
    Object.entries(ranges).map(([k, v]) => [k, Math.min(...v), Math.max(...v)])
  )
  console.log(
    'Department/aisle coverage',
    departments.size,
    groups.size,
    Object.entries(variety).map(([k, v]) => [k, Math.min(...v), Math.max(...v)])
  )
  assert.ok(marts >= 12 && markets >= 10 && variants.size >= 12)
  const a = at(5),
    b = at(5, 1, 13)
  assert.ok(required(G.quote(a, 'market', 'f17')).price <= required(G.quote(a, 'mart', 'f17')).price)
  assert.ok(required(G.quote(b, 'market', 'f17')).price <= required(G.quote(a, 'market', 'f17')).price)
  assert.ok(G.basket(at(0, 1, 21.95), 'mart', { n01: 1 }).reason)
  assert.equal(G.quote(at(1), 'mart', 'b01'), null)
  console.log(
    'Catalog',
    P.all.length,
    'items,',
    marts,
    'supermarkets,',
    markets,
    'markets,',
    variants.size,
    'supermarket assortments.'
  )
}
function hardware() {
  const ids = ['d76', ...Array.from({ length: 11 }, (_, i) => 'd' + (91 + i))]
  for (let z = 0; z < W.zones.length; z++) {
    const s = online(at(z))
    for (const { id } of G.channels(s).filter((q) => ['mart', 'online'].includes(q.id))) {
      const tools = G.list(s, id).filter((it) => it.group === '五金')
      assert.deepEqual(tools.map((it) => it.id).sort(), ids.slice().sort())
      for (const tool of tools) assert.equal(required(P.section(tool)).department, '车居工具')
    }
  }
  const s = at()
  const basket = { d91: 1, d76: 1, d92: 2, d93: 1, d99: 2, d100: 1 }
  refused(online(s), 'online', { ...basket, d98: 1 })
  const paid = required(buy(s, 'mart', basket))
  assert.deepEqual(restored(clone(paid)), clone(paid))
  for (const [id, qty] of Object.entries(basket)) {
    assert.equal(required(P.bag(paid).find((it) => it.id === id)).qty, qty)
    assert.equal(required(paid.grocer).sold['0/' + id], qty)
  }
  refused(paid, 'mart', { d91: 1 })
  refused(s, 'mart', { d94: 2 })
  const invalid = required(clone(paid))
  required(invalid.provisions).goods.d91.qty = 2
  assert.ok(!W.validSave(invalid))
  const stocked = buy(online(at(5)), 'online', { d91: 1, d94: 1, d95: 1, d96: 1, d97: 1, d100: 1, d101: 1 })
  assert.equal(P.qty(stocked, 'd101'), 1)
}
function vouchers() {
  const s = at(3)
  const a = required(buy(s, 'mart', { b01: 1, b02: 1, b03: 1 }))
  const ticket = required(G.coupon(a))
  assert.equal(ticket.value, 6)
  assert.equal(ticket.until, a.t + 5 * W.D)
  assert.equal(G.coupon({ ...a, t: ticket.until }), null)
  refused(a, 'mart', { n01: 1 }, true)
  const quote = G.basket(a, 'mart', { b15: 1 }, true)
  assert.equal(quote.total, quote.subtotal - 6)
  const same = buy(a, 'mart', { b01: 1, b02: 1, b03: 1 }, true)
  assert.equal(G.coupon(same), null)
  const b = buy(a, 'mart', { b15: 1 }, true)
  assert.equal(G.coupon(b), null)
  assert.equal(G.coupon(buy(b, 'mart', { b01: 1, b02: 1, b03: 1 })), null)
  refused(b, 'mart', { b15: 1 }, true)
  assert.equal(G.water(b).uses, 3)
  for (let i = 0; i < 3; i++) assert.ok(G.draw(b))
  assert.ok(!G.draw(b))
  const first = required(buy(at(), 'shop', { n01: 1 }))
  const second = buy(first, 'mart', { n01: 1 })
  assert.equal(G.water(first).need, 3)
  assert.equal(G.water(second).uses, 1)
  assert.equal(G.water(second).until, first.t + 6 * W.H)
  const elsewhere = { ...clone(second), loc: 1 }
  assert.equal(G.water(elsewhere).uses, 0)
  assert.ok(!G.draw(elsewhere))
  assert.equal(G.water({ ...second, t: first.t + 6 * W.H }).paid, 3)
  assert.ok(G.draw(second))
  assert.equal(G.water(second).uses, 0)
  assert.ok(!G.draw(second))
  assert.ok(G.valid(second))
  const night = buy(at(5, 1, 23.75), 'shop', { n01: 2 })
  assert.equal(G.water(night).uses, 1)
  const reloaded = required(clone(night))
  reloaded.t += W.H
  assert.ok(G.draw(reloaded))
  const stall = buy(at(5), 'market', { b01: 1 })
  assert.equal(G.water(stall).paid, 0)
  const bad = required(clone(first))
  required(required(bad.grocer).water)[0][0][1] = 50
  assert.ok(!G.valid(bad))
}
function inventory() {
  const s = at(3)
  const old = Supply.quote(s, 'meals', 32).stock
  assert.ok(old > 2)
  Supply.remove(s, 'meals', 3, old - 1, 'sold')
  refused(s, 'mart', { b01: 1, b02: 1, b03: 1 })
  const a = buy(s, 'shop', { b01: 1 })
  assert.equal(Supply.quote(a, 'meals', 32).stock, 0)
  assert.equal(required(G.quote(a, 'mart', 'b02')).stock, 1)
  const b = required(buy(a, 'mart', { b02: 1 }))
  assert.equal(required(b.supply).sold - required(s.supply).sold, 1)
  assert.equal(required(G.quote(b, 'mart', 'b01')).stock, 0)
  refused(b, 'mart', { b01: 1 })
  const delivery = { type: 'supply', key: 'meals', qty: 2, from: 5, to: 3 }
  const moved = clone(b)
  Reflect.apply(Supply.dispatch, null, [moved, delivery])
  Reflect.apply(Supply.receive, null, [moved, delivery, () => {}])
  assert.ok(required(G.quote(moved, 'mart', 'b01')).stock > 0)
  const before = required(G.quote(at(), 'shop', 'n01'))
  const taken = buy(at(), 'mart', { n01: 1 })
  assert.equal(required(G.quote(taken, 'shop', 'n01')).stock, before.stock - 1)
}
function delivery() {
  const s = online(at(5), 1)
  assert.equal(G.basket(s, 'online', { n01: 1 }).fee, 12)
  const onlineOrder = G.basket(online(s), 'online', { n01: 1 })
  assert.ok('pack' in onlineOrder)
  assert.equal(onlineOrder.pack, 0)
  assert.match(G.basket(s, 'online', { n01: 1 }).reason, /满 ¥100/)
  refused(s, 'online', { n01: 1 })
  refused(at(5), 'online', { n01: 1 })
  const blank = clone(s)
  blank.p.charge = 0
  refused(blank, 'online', { n01: 1 })
  const paid = required(buy(s, 'online', { d17: 1, n01: 1 }))
  assert.ok(paid.p.charge < s.p.charge)
  assert.equal(G.water(paid).paid, 0)
  assert.equal(required(G.quote(s, 'online', 's18')).category, 'drink')
  const protein = required(buy(s, 'online', { f32: 1, d41: 1, d17: 1 }))
  assert.equal(required(protein.grocer).used.supp, 2)
  refused(protein, 'online', { d44: 1 })
  const mixed = online(at(5))
  for (const [k, groups] of [
    ['meals', 4],
    ['heat', 3],
  ] as const) {
    assert.equal(Supply.shop(mixed, k, true).stock, groups)
    for (let i = 1; i < groups; i++) Supply.remove(mixed, k, 5, 1, 'sold', true)
  }
  const half = buy(mixed, 'online', { b01: 1, d06: 1, d13: 1 })
  assert.equal(Supply.shop(half, 'meals', true).stock, 0)
  assert.equal(Supply.shop(half, 'heat', true).stock, 0)
  assert.throws(() => Supply.remove(half, 'meals', 5, 1, 'sold', true), /限额/)
  const both = required(buy(half, 'online', { b02: 1, d06: 2, d14: 1 }))
  assert.equal(required(both.grocer).used.meals, 8)
  assert.equal(required(both.grocer).used.heat, 9)
  refused(both, 'online', { b01: 1 })
  refused(both, 'online', { d06: 1 })
  assert.equal(required(G.quote({ ...both, loc: 6 }, 'online', 'd06')).stock, 0)
  assert.ok(Supply.shop({ ...both, t: both.t + W.D }, 'meals', true).stock > 0)
  const cold = online(at(5, W.forecast(s).coldest))
  assert.ok(W.forecast(cold).low <= -43)
  assert.ok(G.basket(cold, 'online', { n01: 1 }).min > G.basket(online(s), 'online', { n01: 1 }).min)
  const food = G.list(cold, 'online').filter((v) => v.kind === 'meal' && v.stock)
  assert.ok(food.length > 2 && food.every((v) => v.limit <= 2))
  refused(cold, 'online', { [food[0].id]: 1, [food[1].id]: 1, [food[2].id]: 1 })
  const split = buy(cold, 'online', { [food[0].id]: 1, d06: 1, d13: 1 })
  assert.equal(Supply.shop(split, 'meals', true).stock, 0)
  assert.equal(Supply.shop(split, 'heat', true).stock, 0)
  const rest = required(buy(split, 'online', { [food[1].id]: 1, d06: 2, d14: 1 }))
  assert.equal(required(rest.supply).sold - required(cold.supply).sold, 2)
  refused(rest, 'online', { [food[2].id]: 1 })
  refused(rest, 'online', { d06: 1 })
  const old = clone(cold)
  Supply.remove(old, 'meals', 5, 1, 'sold', true)
  assert.equal(required(G.quote(old, 'online', food[0].id)).stock, 0)
  const disruption = Object.assign({ ...s }, { pressureTable: [{ key: 'coldchain', at: 0, until: W.D }] })
  assert.ok(required(G.quote(disruption, 'online', 'd06')).price > required(G.quote(s, 'online', 'd06')).price)
}
function invalid() {
  const s = at(3)
  const weak = online(at(9, 68))
  assert.equal(Ledger.network(weak).limit, 12000)
  assert.match(G.basket(weak, 'online', { d17: 1 }).reason, /线上单笔限 ¥120/)
  refused(weak, 'online', { d17: 1 })
  assert.ok(
    G.list(weak, 'online').some(
      (v) =>
        v.stock &&
        v.price >= 100 &&
        v.price < 120 &&
        /单笔限/.test(G.basket(weak, 'online', { [v.id]: 1 }).reason)
    )
  )
  for (const value of [
    null,
    [],
    {},
    { ['__proto__']: 1 },
    { n01: 0 },
    { n01: 1.5 },
    { n01: '2' },
    { n01: -1 },
    { n01: 25 },
    { n01: 2, nope: 1 },
  ])
    refused(s, 'mart', value)
  refused(s, 'unknown', { b01: 1 })
  refused(s, 'market', { b01: 1 })
  refused(at(3, 1, 23), 'mart', { n01: 1 })
  const full = clone(s)
  P.receive(full, required(P.item('b01')), 50)
  assert.match(G.basket(full, 'mart', { b01: 1 }).reason, /装不下/)
  refused(full, 'mart', { b01: 1 })
  const noCash = clone(s)
  assert.ok(
    Ledger.post(noCash.l, 'empty', '本月开支', -noCash.l.cash, noCash.t, -required(noCash.l.notes), 'mix')
  )
  refused(noCash, 'mart', { n01: 1 })
  const broken = required(buy(s, 'mart', { n01: 1 }))
  required(broken.grocer).sold['3/nope'] = 1
  assert.ok(!G.valid(broken))
}
channels()
hardware()
vouchers()
inventory()
delivery()
invalid()
console.log(
  'Grocer · Cart settlement, shared split packs, regional restocking, winter limits, vouchers, water receipts and reload passed.'
)

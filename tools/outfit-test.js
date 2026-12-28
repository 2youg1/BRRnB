'use strict'

const assert = require('node:assert/strict')
for (const k of ['power', 'cargo', 'ledger', 'incidents', 'world']) require('../game/' + k + '.js')
const { W, Provisions: P, Outfit: O, Disruption } = globalThis
const clone = (x) => JSON.parse(JSON.stringify(x))
const day = W.D,
  hour = W.H
const ids = O.stock.map((_, i) => 'd' + (i + 45))
const actions = (s, id) => P.bag(s).find((row) => row.id === id)?.actions || []
function supply(s, id, n = 1) {
  assert.equal(P.canReceive(s, [{ id, qty: n }]), '', id)
  P.receive(s, P.item(id), n)
  assert.equal(P.qty(s, id), n, id)
}
function player() {
  const s = W.step(W.create(2030), 'leave').s
  s.t = 28 * day + 11 * hour
  s.lastRest = s.lastMeal = s.t
  s.items.flask = true
  s.flask = { sips: 2, filled: s.t }
  s.physio.wet = 16
  s.physio.grit = 24
  s.physio.stiff = 25
  s.access = { soil: 37 }
  s.cabin.water = 22
  s.cabin.trim = 14
  s.p.charge = 175
  s.bed = 'mat'
  assert.ok(W.forecast(s).storm)
  assert.ok(W.validSave(s))
  return s
}
function go(s, id, key) {
  const label = id + '/' + key
  const q = actions(s, id).find((q) => q.go === 'ration:' + id + ':' + key)
  assert.ok(q, label)
  assert.equal(q.reason, '', label + ' ' + q.reason)
  const before = clone(s)
  const next = W.step(s, 'ration', id, key)
  assert.equal(next.error, undefined, label + ' ' + next.error)
  const v = next.s
  assert.equal(v.t, s.t + q.minutes * 60, label)
  assert.equal(v.l.cash, s.l.cash - q.cost * 100, label)
  assert.ok(W.validSave(clone(v)), label)
  assert.deepEqual(W.restore(clone(v)), clone(v), label)
  assert.deepEqual(before, clone(s), label)
  assert.ok(!v.failure)
  return v
}
function blocked(s, id, key) {
  const r = W.step(s, 'ration', id, key)
  assert.ok(r.error, id + '/' + key)
  assert.equal(r.s, s)
  assert.doesNotMatch(r.error, /undefined|Cannot read|is not a function/)
}
function samples() {
  const s = player()
  assert.equal(O.stock.length, 44)
  assert.ok(O.valid(s))
  assert.equal(O.effects(s).capacity, 0)
  for (const id of ids) {
    const entry = P.item(id)
    assert.ok(entry, id)
    assert.equal(entry.kind, 'daily')
    assert.ok(entry.grams > 0 && entry.price > 0 && !entry.days)
    assert.equal(entry.name, O.stock[+id.slice(1) - 45][0])
    supply(s, id)
    assert.equal(Boolean(P.canReceive(s, [{ id, qty: 1 }])), O.unique(id), id)
    assert.ok(P.canReceive(s, [{ id, qty: 13 }]))
  }
  supply(s, 'd09')
  const food = P.all.find((v) => v.days > 15 && v.kind === 'food')
  supply(s, food.id)
  const before = clone(s)
  const reachable = []
  for (const id of ids) {
    const base = id === 'd54' ? go(s, 'd53', 'wear') : s
    const offers = actions(base, id)
    assert.ok(offers.length, id)
    for (const q of offers) assert.doesNotMatch(q.title + q.reason, /\d+\s*小时|\d{2}:\d{2}/)
    assert.ok(
      offers.every(
        (q) => Number.isInteger(q.minutes) && Number.isInteger(q.cost) && q.cost >= 0 && q.minutes >= 0
      )
    )
    if (id === 'd87' || id === 'd88') {
      assert.equal(offers[0].go, 'nav:kitchen')
      continue
    }
    const q = offers.find((q) => !q.reason && q.go.startsWith('ration:'))
    assert.ok(q, id + JSON.stringify(offers))
    const key = q.go.split(':')[2]
    const v = go(base, id, key)
    for (const active of actions(v, id))
      assert.doesNotMatch(active.title + active.reason, /\d+\s*小时|\d{2}:\d{2}/)
    reachable.push(id)
    if (O.unique(id)) assert.equal(P.qty(v, id), 1)
    else assert.equal(P.qty(v, id), 0, id)
    if (!['d82', 'd83'].includes(id)) blocked(v, id, key)
    blocked(base, id, 'not-an-action')
  }
  assert.deepEqual(before, clone(s))
  assert.equal(reachable.length, 42)
  return s
}
function observations(s) {
  for (const [id, price, grams] of [
    ['d52', 23, 125],
    ['d85', 5, 59],
  ]) {
    const item = P.item(id)
    assert.doesNotMatch(item.detail, /叠加|效果|较好|取最好/)
    assert.equal(item.price, price)
    assert.equal(item.grams, grams)
  }
  const wearing = go(s, 'd53', 'wear')
  assert.equal(wearing.t - s.t, 3 * 60)
  const until = wearing.outfit.until.d53
  assert.equal(until - wearing.t, 8 * hour)
  const current = actions(wearing, 'd53')[0]
  assert.equal(current.title, '戴棉手套')
  assert.match(current.reason, /还戴着/)
  const restored = W.restore(clone(wearing))
  assert.deepEqual(actions(restored, 'd53')[0], current)
  const last = { ...restored, t: until - 1 }
  assert.equal(O.effects(last).gloves, true)
  assert.deepEqual(actions(last, 'd53')[0], current)
  blocked(last, 'd53', 'wear')
  const expired = { ...restored, t: until }
  assert.equal(O.effects(expired).gloves, false)
  assert.equal(actions(expired, 'd53')[0].reason, '')
  const scarf = { ...s, items: { ...s.items, scarf: true } }
  assert.match(actions(scarf, 'd52')[0].reason, /围巾/)
  blocked(scarf, 'd52', 'wear')
  const ice = actions(s, 'd86')[0]
  assert.ok(ice.minutes >= 8 && ice.cost >= 3)
}
function protection(s) {
  let v = s
  const neutral = P.capacity(player())
  assert.equal(P.capacity(s) - neutral, 550)
  const oldTime = W.road(s, 0, 1).min
  for (const n of [45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 68, 69, 72, 73, 75, 76, 78, 79, 85]) {
    if (n === 69) v.physio.wet = 8
    if (n === 73) v.cabin.water = 12
    v = go(v, 'd' + n, 'wear')
  }
  v = go(v, 'd84', 'tie')
  v = go(v, 'd80', 'lamp')
  v = go(v, 'd86', 'ice')
  const gear = O.effects(v)
  assert.equal(gear.gloves, true)
  assert.equal(gear.warm, 2.5)
  assert.ok(gear.rain < 0.5 && gear.drying > 1 && gear.light < 1 && gear.knee < 1)
  assert.ok(gear.glass < 1 && gear.trim < 1 && gear.wrap < 1 && gear.ice < 1)
  assert.equal(gear.pad, 1)
  assert.equal(gear.snow, 9)
  assert.equal(gear.capacity, 850)
  assert.equal(P.capacity(v), neutral + 850)
  assert.equal(W.road(v, 0, 1).min, oldTime - 9)
  assert.equal(v.flask.sips, 1)
  assert.equal(P.qty(v, 'd77'), 0)
  assert.equal(P.qty(v, 'd81'), 0)
  const cold = O.effects({ ...v, t: v.t + 25 * hour })
  assert.equal(cold.capacity, 550)
  assert.equal(cold.gloves, false)
  assert.equal(cold.snow + cold.warm + cold.pad, 0)
  assert.equal(cold.light * cold.rain * cold.drying * cold.glass * cold.trim * cold.ice * cold.wrap, 1)
}
function stores() {
  const s = player()
  for (const id of ['d83', 'd59', 'd80', 'd70', 'd84']) supply(s, id)
  for (const [id, key] of [
    ['d83', 'plug'],
    ['d59', 'brush'],
    ['d80', 'lamp'],
    ['d70', 'care'],
    ['d84', 'tie'],
  ])
    blocked(s, id, key)
  const v = go(s, 'd83', 'store')
  assert.equal(v.outfit.cells, 2)
  blocked(v, 'd83', 'store')
  const bare = go(v, 'd83', 'plug')
  assert.equal(bare.outfit.cells, 1)
  assert.ok(bare.p.charge > s.p.charge && bare.p.capacity < s.p.capacity)
  supply(v, 'd82')
  const wired = go(v, 'd82', 'plug')
  assert.ok(wired.t < bare.t)
  assert.ok(wired.l.cash > bare.l.cash)
  const empty = go(wired, 'd83', 'plug')
  blocked(empty, 'd83', 'plug')
  assert.equal(empty.outfit.cells, 0)
  assert.equal(empty.provisions.cells, 0)
  const wet = clone(v)
  wet.cabin.blocked = true
  wet.cabin.port = 65
  blocked(wet, 'd83', 'plug')
  const dark = clone(v)
  dark.p.charge = 0
  const restored = go(dark, 'd83', 'plug')
  assert.equal(restored.p.charge, 300)
  for (const outfit of [
    null,
    [],
    { until: {}, cells: 3 },
    { until: { d70: v.t + 10 * day }, cells: 0 },
    { until: { d68: v.t + hour }, cells: 0 },
    { until: { d99: 0 }, cells: 0 },
  ]) {
    assert.ok(!O.valid({ ...s, outfit }))
    assert.ok(!W.validSave({ ...s, outfit }))
  }
  const paper = player()
  supply(paper, 'd59')
  supply(paper, 'd60', 2)
  try {
    globalThis.Disruption = { ...Disruption, grid: (...args) => ({ ...Disruption.grid(...args), water: 0.25 }) }
    const done = go(paper, 'd60', 'brush')
    assert.equal(done.flask.sips, 1)
    assert.equal(P.qty(done, 'd60'), 1)
    blocked(done, 'd59', 'brush')
    blocked(done, 'd60', 'brush')
  } finally {
    globalThis.Disruption = Disruption
  }
}
const all = samples()
observations(all)
stores()
protection(all)
console.log('44 件日用品 · 42 种实用操作、2 件厨房衔接、库存扣除、冷却与跨时段、存读档通过')

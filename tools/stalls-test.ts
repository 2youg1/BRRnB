import { isSupplyKey } from '../src/grocer-state.ts'
import { required, jsonCopy as copy, rawStep } from './service.ts'
import { runtime } from './game.ts'
import * as counter from './hawker-service.ts'
import { dine } from './play-service.ts'
import assert from 'node:assert/strict'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { Shangnanze } = runtime

const { W } = runtime
const { Stalls, Supply, Pantry, Winter } = runtime
const local = (s: State) => Stalls.board(s).find((p) => p.z === s.loc)

function go(s: State, ...args: Command) {
  const r = counter.play(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  return r.s
}

function refuse(s: State, ...args: Command) {
  const snapshot = copy(s)
  const r = counter.play(s, ...args)
  if (args[0] === 'stall') assert.equal(rawStep(s, ...args).s, s)
  assert.ok(r.error, 'Accepted ' + JSON.stringify(args))
  assert.deepEqual(copy(r.s), snapshot)
  assert.deepEqual(copy(s), snapshot)
  assert.deepEqual(r.events, [])
}

function start(seed = 2030, items = ['cup', 'flask', 'book']) {
  let s = go(W.begin(seed), 'opening', 'skip')
  for (const k of items) s = go(s, 'take', k)
  s = go(go(s, 'leave'), 'opening', 'skip')
  assert.equal(s.mode, 'city')
  assert.deepEqual(Stalls.board(s), Stalls.board(copy(s)))
  return s
}

const morning = start()
const first = local(morning)
assert.ok(first != null)
assert.equal(first.z, 0)
assert.ok(first.start > W.minute(morning))
refuse(morning, 'stall', 'hot', first.id)
const at = go(morning, 'wait', 30)
const q = local(at)
assert.ok(q != null)
assert.ok(q.open && required(q).stock && required(q).discount && required(q).recipe.meals)
assert.equal(q.start, first.start)
assert.equal(q.id, first.id)
assert.ok(Stalls.hint(at).includes('精工厂侧门'))
assert.equal(required(local(go(start(2030, []), 'wait', 30))).price, q.price + 2)
refuse(at, 'stall', 'hot', required(Stalls.board(at).find((v) => v.z !== at.loc)).id)
refuse(at, 'stall', 'hot', required(Stalls.board(at, 2).find((v) => v.z === at.loc)).id)
refuse(at, 'stall', 'free', q.id)
refuse(at, 'stall', 'hot')
refuse(at, 'stall', 'flask', q.id)
refuse({ ...at, l: { ...at.l, cash: 0, notes: 0 } }, 'stall', 'hot', q.id)
refuse({ ...at, loaded: true }, 'stall', 'half', q.id)

const stock = (s: State, k: Parameters<typeof Supply.local>[1], z = s.loc) => Supply.local(s, k, z).stock
const pack = go(at, 'stall', 'half', q.id)
assert.equal(pack.t - at.t, 5 * 60)
assert.equal(pack.meals, at.meals + 1)
assert.equal(Pantry.countAt(pack, pack.t), pack.meals)
assert.equal(at.l.cash - pack.l.cash, q.unitPrice * 100)
assert.equal(stock(at, 'meals') - stock(pack, 'meals'), 1)
assert.ok(pack.supply != null)
assert.ok(at.supply != null)
assert.equal(pack.supply.sold - at.supply.sold, 1)
assert.equal(required(local(pack)).half, 1)
assert.ok(W.validSave(copy(pack)))
const forged = copy(pack)
assert.ok(forged.stalls != null)
forged.stalls.sales[0][1] = 2
assert.ok(!W.validSave(forged))
const second = go(copy(pack), 'stall', 'half', q.id)
assert.equal(stock(pack, 'meals'), stock(second, 'meals'))
assert.equal(second.meals, at.meals + 2)
assert.equal(required(local(second)).half, 0)
refuse(second, 'stall', 'half', q.id)
const lunch = go(copy(pack), 'stall', 'hot', q.id)
assert.equal(stock(lunch, 'meals'), stock(pack, 'meals'))
assert.equal(lunch.meals, pack.meals)
assert.equal(required(lunch.eaten.at(-1)).label, q.food)
assert.equal(lunch.t - pack.t, q.minutes * 60)
assert.equal(required(local(lunch)).half, 0)
assert.ok(Stalls.valid(lunch))
const empty = copy(at)
assert.ok(empty.flask != null)
empty.flask.sips = 0
const refill = go(empty, 'stall', 'flask', q.id)
assert.equal(refill.t - empty.t, 8 * 60)
assert.deepEqual(refill.flask, { sips: 2, filled: refill.t, apple: true })
assert.equal(stock(empty, 'fruit') - stock(refill, 'fruit'), 1)
refuse(refill, 'stall', 'flask', q.id)
refuse({ ...refill, flask: { ...refill.flask, sips: 0 } }, 'stall', 'flask', q.id)

function fixture(d: number, z: number, time: number): State {
  const s = copy(morning)
  s.loc = z
  s.t = (d - 1) * W.D + time * 60
  s.lastRest = s.t - 2 * W.H
  s.lastMeal = s.t - 4 * W.H
  Supply.tick(s)
  return s
}

const seen = new Set()
for (const p of Stalls.board(at)) {
  const way = at.loc === p.z ? { min: 0, fee: 0 } : W.road(at, at.loc, p.z)
  assert.equal(p.min, way.min)
  assert.equal(p.fee, 'energy' in way && way.energy ? way.energy.value + way.energy.toll : way.fee)
  assert.ok(p.start < p.end)
  if (p.start < W.minute(morning)) continue
  const s = fixture(1, p.z, p.start)
  if (!required(local(s)).open) continue
  const after = go(s, 'stall', 'hot', p.id)
  seen.add(p.food)
  assert.equal(required(after.eaten.at(-1)).label, p.food)
  assert.equal(after.t - s.t, p.minutes * 60)
  const last = fixture(1, p.z, p.end - p.minutes)
  assert.equal(go(last, 'stall', 'hot', p.id).t, p.end * 60)
  refuse(fixture(1, p.z, p.end - 4), 'stall', 'half', p.id)
  assert.equal(go(fixture(1, p.z, p.end - 5), 'stall', 'half', p.id).t, p.end * 60)
  const flask = fixture(1, p.z, p.end - 8)
  assert.ok(flask.flask != null)
  flask.flask.sips = 0
  if (stock(flask, 'fruit') > 0) {
    assert.equal(go(flask, 'stall', 'flask', p.id).t, p.end * 60)
    refuse({ ...flask, t: flask.t + 60 }, 'stall', 'flask', p.id)
  }
  for (const key of Supply.keys) {
    const amount = p.recipe[key] || 0
    assert.equal(stock(s, key) - stock(after, key), amount)
    assert.equal(stock(s, key, (p.z + 1) % 24), stock(after, key, (p.z + 1) % 24))
  }
  const out = copy(s)
  const k = Object.keys(p.recipe)[0]
  assert.ok(isSupplyKey(k))
  Supply.remove(out, k, p.z, stock(out, k), 'sold')
  refuse(out, 'stall', 'hot', p.id)
  refuse(fixture(1, p.z, p.end - p.minutes + 1), 'stall', 'hot', p.id)
}
assert.equal(seen.size, 6)
assert.notDeepEqual(
  Stalls.board(at).map((p) => p.start),
  Stalls.board(start(2031)).map((p) => p.start)
)
let stops = 0
for (let d = 1; d <= 100; d++) {
  const points = Stalls.board(at, d)
  assert.equal(points.length, 24)
  assert.equal(new Set(points.map((p) => p.z)).size, 24)
  const network = Shangnanze.network(W.zones, W.forecast(at, d).storm)
  const prior: Record<string, (typeof points)[number]> = {}
  for (const p of points) {
    stops++
    assert.ok(p.start >= 0 && p.end > p.start && p.end <= 1440)
    const gate = Winter.kitchen({ ...at, t: (d - 1) * W.D + p.start * 60 }, p.z, d)
    if (!p.closed) {
      assert.ok(gate.open && p.end <= gate.finish * 60)
      assert.ok(p.start + p.minutes <= p.end)
    }
    const a = prior[p.name]
    if (a) assert.ok(p.start >= a.end + network[a.z][p.z].min)
    prior[p.name] = p
  }
}
assert.deepEqual(Stalls.board(at, 101), [])
const { first: freeze, peak } = Winter.windows(at)
let gates = 0,
  closures = 0,
  weather = 0,
  receipts = 0,
  restaurants = 0
for (let d = freeze; d <= peak + 1; d++)
  for (const p of Stalls.board(at, d)) {
    const s = fixture(d, p.z, p.start)
    const plan = local(s)
    if (required(plan).closed) {
      refuse(s, 'stall', 'hot', p.id)
      refuse(s, 'stall', 'half', p.id)
      if (Winter.kitchen(s).locked) closures++
      if (!p.covered && W.forecast(s).storm) weather++
      continue
    }
    if (!required(plan).open) continue
    const hot = go(s, 'stall', 'hot', p.id)
    assert.equal(hot.mode, 'city')
    assert.ok(hot.soupStubs != null)
    assert.equal(hot.soupStubs[p.z], d)
    refuse(hot, 'stall', 'hot', p.id)
    refuse(hot, 'galley', 'order', 'soup')
    const soup = dine(s)
    assert.equal(soup.mode, 'city')
    assert.equal(soup.t - s.t, (15 + W.delay(s, 'eat', 'hot') + W.extra(s, 'kitchen')) * 60)
    refuse(soup, 'stall', 'hot', p.id)
    const index = Shangnanze.roles[p.z].indexOf('meal')
    if (index >= 0 && required(W.visitPlan(s, p.z, index)).open) {
      const dinner = dine(s, 'local')
      assert.equal(dinner.mode, 'city')
      assert.equal(dinner.t - s.t, 30 * 60)
      assert.ok(dinner.soupStubs != null)
      assert.equal(dinner.soupStubs[p.z], d)
      refuse(dinner, 'stall', 'hot', p.id)
      refuse(hot, 'galley', 'order', 'local')
      restaurants++
    }
    gates++
    if (stock(s, 'fruit') > 0) {
      assert.ok(s.flask != null)
      s.flask.sips = 0
      const cider = go(s, 'stall', 'flask', p.id)
      refuse(cider, 'galley', 'order', 'soup')
      receipts++
    }
  }
if (!weather) {
  const ice = W.create(2030, 'ice')
  const p = Stalls.board(ice).find((v) => !v.covered)
  assert.ok(p != null)
  assert.ok(p.closed)
  weather++
}
assert.ok(gates && closures && weather && receipts && restaurants)
for (const bad of [
  null,
  { day: 3, sales: {} },
  { day: 1, sales: { 24: [1, 0, 0] } },
  { day: 1, sales: { 0: [0, 3, 0] } },
  { day: 1, sales: { 0: [-1, 0, 0] } },
  { day: 1, sales: { 0: [1.7, 0, 1] } },
  { day: 1, sales: { 0: [40, 0, 0] } },
]) {
  const damaged = structuredClone(at)
  Reflect.set(damaged, 'stalls', bad)
  assert.ok(!Stalls.valid(damaged))
  assert.ok(!W.validSave({ ...at, stalls: bad }))
}
console.log(
  'Stalls passed',
  seen.size,
  'dishes,',
  stops,
  'stops,',
  gates,
  'limited kitchen checks,',
  closures,
  'closures,',
  restaurants,
  'meal-counter checks'
)

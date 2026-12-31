import type { WorldState as State } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { MealEvidence } from '../src/citations/meals.ts'
import * as studyService from './study-service.ts'
import { restored as restoreState, jsonCopy as clone, required } from './service.ts'

const { W } = runtime
const { Provisions: P, Metabolism: M, Library, Sources } = runtime
const template = W.step(W.create(2030), 'leave').s
const base = () => clone(template)
const add = (s: State, id: string, qty = 1) => {
  assert.equal(P.canReceive(s, [{ id, qty }]), '', id)
  P.receive(s, required(P.item(id)), qty)
  assert.ok(P.valid(s))
}
function catalog() {
  const totals: Record<string, number> = {},
    names = new Set(),
    ids = new Set()
  let edible = 0,
    eaten = 0
  for (const e of P.all) {
    const id = e.id
    totals[e.kind] = (totals[e.kind] || 0) + 1
    assert.match(id, /^[bfnsdv]\d{2,3}$/)
    assert.equal(P.item(id), e)
    assert.ok(!ids.has(id) && !names.has(e.name))
    ids.add(id)
    names.add(e.name)
    assert.ok(e.price > 0 && e.grams > 0 && e.group && e.detail)
    const s = base()
    add(s, id)
    assert.equal(P.qty(s, id), 1, id)
    if (!e.nutrients) continue
    edible++
    assert.equal(P.find(e.name), e)
    const n = e.nutrients
    assert.ok(
      Object.values(n).every((v) => Number.isFinite(v) && v >= 0),
      id
    )
    assert.ok(n.speed <= 1 && n.carbs + n.fiber + n.fat + n.protein + e.alcohol <= e.grams, id)
    assert.equal(n.kcal, Math.round(n.carbs * 4 + n.protein * 4 + n.fat * 9 + n.fiber * 2 + e.alcohol * 7), id)
    const row = P.bag(s).find((x) => x.id === id)
    assert(row != null)
    assert.ok(row.actions.length, id)
    const go = row.actions.find((a) => a.go === 'ration:' + id + ':eat')
    if (e.kitchen || e.steep) {
      assert.ok(!go)
      assert.ok(row.actions.some((a) => a.go === 'nav:kitchen:' + id))
      continue
    }
    assert.ok(go && !go.reason, id)
    const result = W.step(s, 'ration', id, 'eat')
    assert.equal(result.error, undefined, id)
    const next = result.s
    assert.equal(next.t - s.t, go.minutes * 60, id)
    assert.ok(W.validSave(clone(next)), id)
    if (id === 'v03') {
      let state = next
      for (let i = 1; i <= 3; i++) {
        const left = e.grams - 500 * i
        assert.equal(P.payload(state), P.payload(s) - 500 * i)
        assert.equal(P.qty(state, id), left > 0 ? 1 : 0)
        if (left) assert.equal(required(P.bag(state).find((x) => x.id === id)).left, left)
        assert.equal(required(M.chart(state).at(-1)).water, 500 * i)
        assert.ok(W.validSave(clone(state)))
        if (i === 2) {
          const burst = W.step(state, 'ration', id, 'eat')
          assert.match(required(burst.error), /晃着水/)
          assert.deepEqual(burst.s, state)
          const rest = W.step(state, 'wait', 60)
          assert.equal(rest.error, undefined)
          state = rest.s
        }
        const follow = W.step(restoreState(clone(state)), 'ration', id, 'eat')
        if (left) assert.equal(follow.error, undefined)
        else assert.ok(follow.error)
        state = follow.s
      }
      assert.equal(required(M.chart(state).at(-1)).salt, n.salt)
    } else assert.equal(P.qty(next, id), 0, id)
    assert.equal(P.qty(s, id), 1, id)
    const day = M.chart(next).at(-1)
    assert(day != null)
    assert.equal(day.kcal, n.kcal, id)
    assert.deepEqual(day.labels, [e.name])
    if (e.kind === 'daily' || id === 'f32') {
      assert.equal(day.water, 240 + n.water, id)
      assert.equal(row.actions.length, 1, id)
      assert.equal(next.lastMeal, s.lastMeal, id)
    }
    eaten++
  }
  assert.deepEqual(totals, { meal: 64, food: 200, snack: 152, noodle: 64, drink: 96, daily: 101 })
  assert.equal(edible, 580)
  assert.ok(eaten > 300)
  console.log('Provisions:', ids.size, 'SKUs,', edible, 'nutrition labels,', eaten, 'direct serving actions.')
}
function limits() {
  const s = base()
  for (const bad of [
    null,
    [null],
    [{ id: '__proto__', qty: 1 }],
    [{ id: 'v01', qty: 0.1 }],
    [{ id: 'v01', qty: 0 }],
    [{ id: 'v01', qty: 1e30 }],
    [
      { id: 'd17', qty: 1 },
      { id: 'd17', qty: 1 },
    ],
    [
      { id: 'd01', qty: 7 },
      { id: 'd01', qty: 6 },
    ],
  ]) {
    assert.ok(Reflect.apply(P.canReceive, P, [s, bad]))
  }
  const walking: State = { ...s, garage: { ...runtime.Garage.ensure({ ...s }), type: 'none' } }
  for (const id of ['d04', 'd13', 'd17', 'd39']) assert.ok(P.canReceive(walking, [{ id, qty: 1 }]))
  const qty = Math.floor(P.capacity(walking) / required(P.item('v01')).grams) + 1
  assert.ok(P.canReceive(walking, [{ id: 'v01', qty }]))
  assert.equal(
    P.canReceive(walking, [
      { id: 'v01', qty },
      { id: 'd03', qty: 1 },
    ]),
    ''
  )
  add(s, 'd17')
  assert(s.provisions != null)
  assert.equal(s.provisions.cells, 180)
  assert.ok(P.canReceive(s, [{ id: 'd17', qty: 1 }]))
  assert.ok(!P.take(s, 'd17') && P.remove(s, 'd17'))
  assert.equal(s.provisions.cells, 0)
  assert.ok(!P.has(s, 'd17'))
  add(s, 'd01', 12)
  assert.ok(P.canReceive(s, [{ id: 'd01', qty: 1 }]))
  assert.ok(P.take(s, 'd01'))
  assert.equal(P.qty(s, 'd01'), 11)
  assert.ok(!P.valid({ ...s, provisions: { ...s.provisions, cells: 1 } }))
  assert.ok(!P.valid({ ...s, provisions: { ...s.provisions, goods: { d01: { qty: 13 } } } }))
  assert.ok(Reflect.apply(P.valid, P, [{}]))
}
function suppliesInUse() {
  for (const id of ['d05', 'd07', 'd12', 'd24', 'd27', 'd29', 'd30', 'd38', 'd40']) {
    const s = base()
    const pack = ['d05', 'd29', 'd30'].includes(id)
    const action = pack ? 'pack' : 'care'
    if (id === 'd05') s.bed = 'bag'
    if (id === 'd38') required(s.cabin).water = 100
    add(s, id, pack ? 2 : 1)
    const menu = (v: State) => required(P.bag(v).find((q) => q.id === id)).actions[0]
    const before = menu(s)
    const r = W.step(s, 'ration', id, action)
    assert.equal(r.error, undefined, id)
    assert.equal(r.s.t - s.t, before.minutes * 60)
    assert.equal(P.qty(r.s, id), 1)
    const used = restoreState(clone(r.s))
    assert.ok(W.validSave(used))
    const active = menu(used)
    assert.ok(active.reason)
    assert.doesNotMatch(active.reason, /\d{2}:\d{2}|小时|分钟|等到/)
    assert.equal(active.cost, before.cost)
    const repeat = W.step(used, 'ration', id, action)
    assert.equal(repeat.error, active.reason)
    assert.equal(repeat.s, used)
    const until = required(used.provisions).timers[id]
    assert.ok(until > used.t)
    assert.deepEqual(menu({ ...used, t: until - 1 }), active)
    assert.equal(P.packed({ ...used, t: until }, id), false)
    assert.equal(menu({ ...used, t: until }).reason, '')
  }
}
function batches() {
  const s = base()
  add(s, 'b01', 2)
  assert(s.pantry != null)
  const first = s.pantry.lots[0]
  s.t += W.H
  add(s, 'b01')
  const recent = s.pantry.lots.at(-1)
  assert.equal(P.bag(s)[0].until, first.until)
  assert.equal(P.qty(s, 'b01'), 3)
  assert.equal(P.payload(s), 3 * required(P.item('b01')).grams)
  assert.ok(P.take(s, 'b01'))
  assert.equal(first.qty, 1)
  assert(recent != null)
  assert.equal(recent.qty, 1)
  s.t = first.until
  assert.equal(P.qty(s, 'b01'), 1)
  assert.equal(P.payload(s), required(P.item('b01')).grams)
  assert.equal(P.bag(s)[0].until, recent.until)
  assert.ok(P.take(s, 'b01'))
  assert.ok(!P.take(s, 'b01'))
  assert.equal(P.bag(s).length, 0)
  assert.equal(P.payload(s), 0)
}
function books() {
  const articles = Library.articles.filter((e) => e.code === 'n')
  assert.ok(articles.length >= 24 && articles.length <= 30)
  const titles = new Set()
  for (const e of articles) {
    const size = required(e.text.match(/\p{Script=Han}/gu)).length
    assert.ok(size >= 220 && size <= 350, e.id + ' ' + size)
    assert.ok(!titles.has(e.title))
    titles.add(e.title)
    assert.ok(Sources.related(e.id).length, e.id)
  }
  assert.ok(MealEvidence.length >= 10)
  for (const [, url, , , refs] of MealEvidence) {
    assert.ok(url.startsWith('https://'))
    assert.equal(Sources.catalog.filter((e) => e.url === url).length, 1, url)
    for (const ref of refs.split(' '))
      assert.ok(
        articles.some((e) => e.id === ref),
        ref
      )
  }
  const s = base()
  s.loc = 8
  const seat = W.step(s, 'floor', 4).s
  for (const [id, key] of Object.entries({
    n02: 'f09',
    n03: 'b07',
    n04: 'f20',
    n05: 'b02',
    n06: 'b03',
    n07: 'n01',
    n09: 'v44',
    n10: 'v32',
  })) {
    const e = P.item(key)
    assert.equal(P.tip(seat, required(e)), '')
    const read = studyService.play(seat, id)
    assert.equal(read.error, undefined, id)
    assert.equal(read.s.t - seat.t, W.H)
    assert.equal(read.s.l.cash, seat.l.cash)
    assert.ok(W.validSave(clone(read.s)))
    const restored = restoreState(clone(read.s))
    assert.ok(P.tip(restored, required(e)), key)
    assert.ok(Library.has(restored, id))
    assert.ok(W.step(restored, 'read', id).error)
  }
}
catalog()
limits()
suppliesInUse()
batches()
books()
console.log('Provisions: capacity, batch order, expiry, reading unlocks, source links and saves passed.')

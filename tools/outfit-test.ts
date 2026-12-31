import type { WorldState as State } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as mobileService from './mobile-service.ts'
import { restored as restoreState, jsonCopy as clone, required } from './service.ts'

const { W } = runtime
const { Provisions: P, Outfit: O, Disruption, Power } = runtime
const day = W.D,
  hour = W.H
const ids = P.all.filter((item) => O.includes(item.id)).map((item) => item.id)
const actions = (s: State, id: string) => P.bag(s).find((row) => row.id === id)?.actions || []
function supply(s: State, id: string, n = 1) {
  assert.equal(P.canReceive(s, [{ id, qty: n }]), '', id)
  P.receive(s, required(P.item(id)), n)
  assert.equal(P.qty(s, id), n, id)
}
function player() {
  const s = W.step(W.create(2030), 'leave').s
  s.t = 28 * day + 11 * hour
  s.lastRest = s.lastMeal = s.t
  s.items.flask = true
  s.flask = { sips: 2, filled: s.t }
  required(s.physio).wet = 16
  required(s.physio).grit = 24
  required(s.physio).stiff = 25
  s.access = { soil: 37 }
  required(s.cabin).water = 22
  required(s.cabin).trim = 14
  s.p.charge = 175
  s.bed = 'mat'
  assert.ok(W.forecast(s).storm)
  assert.ok(W.validSave(s))
  return s
}
function go(s: State, id: string, key: string) {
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
  assert.deepEqual(restoreState(clone(v)), clone(v), label)
  assert.deepEqual(before, clone(s), label)
  assert.ok(!v.failure)
  return v
}
function blocked(s: State, id: string, key: string) {
  const r = W.step(s, 'ration', id, key)
  assert.ok(r.error, id + '/' + key)
  assert.equal(r.s, s)
  assert.doesNotMatch(r.error, /undefined|Cannot read|is not a function/)
}
function samples() {
  const s = player()
  assert.equal(ids.length, 55)
  assert.equal(required(P.item('d89')).name, '鸡肉全价猫粮')
  assert.equal(required(P.item('d90')).name, '鲭鱼主食猫罐')
  assert.ok(!O.includes('d89') && !O.includes('d90'))
  assert.ok(O.valid(s))
  assert.equal(O.effects(s).capacity, 0)
  for (const id of ids) {
    const entry = P.item(id)
    assert.ok(entry, id)
    assert.equal(entry.kind, 'daily')
    assert.ok(entry.grams > 0 && entry.price > 0 && !entry.days)
    const n = Number(id.slice(1))
    assert.equal(entry.name, (n < 89 ? O.stock[n - 45] : O.hardware[n - 91])[0])
    supply(s, id)
    assert.equal(Boolean(P.canReceive(s, [{ id, qty: 1 }])), O.unique(id), id)
    assert.ok(P.canReceive(s, [{ id, qty: 13 }]))
  }
  supply(s, 'd09')
  const food = P.all.find((v) => v.days > 15 && v.kind === 'food')
  supply(s, required(food).id)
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
    if (entryNav(id)) {
      assert.equal(offers[0].go, entryNav(id))
      blocked(base, id, 'wear')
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
  assert.equal(reachable.length, 43)
  return s
}
function entryNav(id: string) {
  if (id === 'd96') return 'nav:cargo'
  if (['d91', 'd92', 'd99'].includes(id)) return 'nav:battery'
  if (['d94', 'd95', 'd97', 'd98', 'd100', 'd101'].includes(id)) return 'nav:retrofit'
  return ''
}
function hardware() {
  const s = player()
  for (const id of ['d76', 'd93', 'd96']) supply(s, id)
  assert.match(actions(s, 'd96')[0].title, /260 × 160 厘米/)
  const van: State = { ...s, garage: { ...runtime.Garage.ensure({ ...s }), type: 'long' } }
  assert.match(actions(van, 'd96')[0].title, /320 × 180 厘米/)
  blocked({ ...s, garage: { ...runtime.Garage.ensure({ ...s }), type: 'none' } }, 'd93', 'wear')
  const thin = go(s, 'd76', 'wear')
  blocked(thin, 'd93', 'wear')
  const thick = go(s, 'd93', 'wear')
  blocked(thick, 'd76', 'wear')
  assert.equal(P.qty(thick, 'd76'), 1)
  assert.equal(P.qty(thick, 'd93'), 0)
  assert.equal(O.effects(thick).trim, O.effects(thin).trim)
  assert.equal(O.effects({ ...thin, t: thin.t + day }).trim, 1)
  assert.equal(O.effects({ ...thick, t: thick.t + day }).trim, O.effects(thick).trim)
  const end = { ...thick, t: thick.t + 2 * day }
  assert.equal(O.effects(end).trim, 1)
  assert.equal(actions(end, 'd76')[0].reason, '')
}
function observations(s: State) {
  for (const [id, price, grams] of [
    ['d52', 23, 125],
    ['d85', 5, 59],
  ] as const) {
    const item = P.item(id)
    assert(item != null)
    assert.doesNotMatch(item.detail, /叠加|效果|较好|取最好/)
    assert.equal(item.price, price)
    assert.equal(item.grams, grams)
  }
  const wearing = go(s, 'd53', 'wear')
  assert.equal(wearing.t - s.t, 3 * 60)
  const until = required(wearing.outfit).until.d53
  assert.equal(until - wearing.t, 8 * hour)
  const current = actions(wearing, 'd53')[0]
  assert.equal(current.title, '戴棉手套')
  assert.match(current.reason, /还戴着/)
  const restored = restoreState(clone(wearing))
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
function protection(s: State) {
  let v = s
  const neutral = P.capacity(player())
  assert.equal(P.capacity(s) - neutral, 550)
  const oldTime = W.road(s, 0, 1).min
  for (const n of [45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 68, 69, 72, 73, 75, 76, 78, 79, 85]) {
    if (n === 69) required(v.physio).wet = 8
    if (n === 73) required(v.cabin).water = 12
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
  assert.equal(required(v.flask).sips, 1)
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
  ] as const)
    blocked(s, id, key)
  const v = go(s, 'd83', 'store')
  assert.equal(required(v.outfit).cells, 2)
  blocked(v, 'd83', 'store')
  const old = clone(v)
  old.p.charge = 0
  const filled = go(old, 'd83', 'plug')
  assert.equal(filled.t - old.t, 27 * 60)
  assert.equal(filled.p.charge, filled.p.capacity)
  assert.equal(filled.p.fullCharges, old.p.fullCharges + 1)
  assert.equal(required(filled.outfit).cells, 1)
  blocked(filled, 'd83', 'plug')
  Power.replace(v.p)
  v.p.charge = 0
  const bare = go(v, 'd83', 'plug')
  assert.equal(required(bare.outfit).cells, 1)
  assert.equal(bare.p.charge, 1000)
  assert.equal(bare.p.capacity, 4997)
  assert.equal(bare.t, v.t + 24 * 60)
  assert.equal(bare.l.cash, v.l.cash - 100)
  assert.equal(bare.p.cycles, 1)
  supply(v, 'd82')
  const wired = go(v, 'd82', 'plug')
  assert.equal(wired.t, v.t + 14 * 60)
  assert.equal(wired.l.cash, v.l.cash)
  assert.deepEqual(wired.p, bare.p)
  assert.equal(required(wired.outfit).cells, 1)
  wired.warmUntil = wired.t + hour
  const empty = go(wired, 'd83', 'plug')
  blocked(empty, 'd83', 'plug')
  assert.equal(empty.p.charge, 2000 - 14 * 0.25)
  assert.equal(empty.p.cycles, 2)
  assert.equal(required(empty.outfit).cells, 0)
  assert.equal(required(empty.provisions).cells, 0)
  const wet = clone(v)
  required(wet.cabin).blocked = true
  required(wet.cabin).port = 65
  blocked(wet, 'd83', 'plug')
  blocked(wet, 'd82', 'plug')
  const request = mobileService.play(wired, 'charge', 'take')
  assert.equal(request.error, undefined)
  const taken = request.s
  assert.ok(runtime.Charging.connected(taken))
  for (const id of ['d82', 'd83']) {
    const choices = O.actions(taken, id)
    assert.match(required(choices.find((q) => q.go.endsWith(':plug'))).reason, /拔掉共享充电宝/)
    assert.equal(required(choices.find((q) => q.go.endsWith(':store'))).reason, '')
    blocked(taken, id, 'plug')
  }
  const simultaneous = go(taken, 'd83', 'store')
  assert.equal(required(simultaneous.outfit).cells, 2)
  assert.ok(simultaneous.p.charge > taken.p.charge)
  assert.equal(required(simultaneous.borrowedPower).spent, ((simultaneous.t - taken.t) / 60) * 18 * 1000)
  const off = W.step(simultaneous, 'bankPlug', 'off')
  assert.equal(off.error, undefined)
  const personal = go(off.s, 'd83', 'plug')
  assert.equal(required(personal.borrowedPower).spent, required(off.s.borrowedPower).spent)
  assert.equal(required(personal.outfit).cells, 1)
  assert.equal(personal.p.cycles, off.s.p.cycles + 1)
  const interrupted = clone(v)
  O.act(interrupted, 'd82', 'plug', {
    pay: () => assert.fail('不应额外支付'),
    counter: () => assert.fail('不应额外结算'),
    advance: (state, min) => {
      state.t += min * 60
      required(state.cabin).blocked = true
    },
    note() {},
  })
  assert.equal(required(interrupted.outfit).cells, 2)
  assert.deepEqual(interrupted.p, v.p)
  const finish = { ...v, t: W.end - 120 }
  blocked(finish, 'd83', 'plug')
  for (const outfit of [
    null,
    [],
    { until: {}, cells: 3 },
    { until: { d70: v.t + 10 * day }, cells: 0 },
    { until: { d68: v.t + hour }, cells: 0 },
    { until: { d99: 0 }, cells: 0 },
  ]) {
    assert.ok(!O.valid(Object.assign({ ...s }, { outfit })))
    assert.ok(!W.validSave({ ...s, outfit }))
  }
  const paper = player()
  supply(paper, 'd59')
  supply(paper, 'd60', 2)
  try {
    Object.assign(runtime, {
      Disruption: {
        ...Disruption,
        grid: (...args) => ({ ...Disruption.grid(...args), water: 0.25 }),
      } satisfies typeof Disruption,
    })
    const done = go(paper, 'd60', 'brush')
    assert.equal(required(done.flask).sips, 1)
    assert.equal(P.qty(done, 'd60'), 1)
    blocked(done, 'd59', 'brush')
    blocked(done, 'd60', 'brush')
  } finally {
    Object.assign(runtime, { Disruption })
  }
}
function darkPhone() {
  const s = W.step(W.create(2030), 'leave').s
  supply(s, 'd83')
  s.outfit = { until: {}, cells: 2 }
  s.handset = { at: s.t, temp: -20 }
  const option = (
    state: State,
    id: string
  ): (ReturnType<typeof actions>[number] & { dark?: boolean }) | undefined =>
    actions(state, id).find((q) => q.go.endsWith(':plug'))
  for (const cable of [false, true]) {
    if (cable) supply(s, 'd82')
    const fee = cable ? 0 : 1
    const setup = cable ? 0 : 10
    for (const id of cable ? ['d83', 'd82'] : ['d83']) {
      const empty = clone(s)
      empty.p.charge = 0
      const locked = clone(empty)
      locked.p.charge = 180
      const upper = option(empty, id)
      assert(upper != null)
      assert.equal(upper.dark, true)
      assert.equal(upper.minutes, 17 + setup)
      assert.equal(upper.cost, fee)
      assert.deepEqual(actions(locked, id), actions(empty, id))
      for (const [state, actual] of [
        [empty, 17],
        [locked, 15],
      ] as const) {
        assert.ok(W.validSave(state))
        assert.equal(W.power(state).usable, 0)
        const before = clone(state)
        const r = W.step(state, 'ration', id, 'plug')
        assert.equal(r.error, undefined)
        assert.equal(r.s.t - state.t, (actual + setup) * 60)
        assert.equal(required(r.s.outfit).cells, 1)
        assert.equal(r.s.l.cash, state.l.cash - fee * 100)
        assert.equal(r.s.p.charge, r.s.p.capacity)
        assert.equal(r.s.p.fullCharges, state.p.fullCharges + 1)
        assert.ok(W.validSave(r.s))
        assert.deepEqual(restoreState(clone(r.s)), clone(r.s))
        assert.deepEqual(state, before)
      }
      required(locked.handset).temp = 12
      assert.ok(W.power(locked).usable > 0)
      assert.ok(!required(option(locked, id)).dark)
      assert.equal(required(option(locked, id)).minutes, 15 + setup)
    }
  }
  const last = clone(s)
  last.t = W.end - 16 * 60
  last.lastRest = last.lastMeal = required(last.handset).at = last.t
  last.p.charge = 0
  const offer = option(last, 'd83')
  assert.ok(W.validSave(last))
  blocked(last, 'd83', 'plug')
  last.p.charge = 180
  assert.deepEqual(option(last, 'd83'), offer)
  const fit = W.step(last, 'ration', 'd83', 'plug')
  assert.equal(fit.error, undefined)
  assert.equal(fit.s.t, W.end - 60)
  assert.equal(required(fit.s.outfit).cells, 1)
  assert.ok(W.validSave(fit.s))
  for (const capacity of [850, 1000, 1150, 1250, 1500, 2000, 5000]) {
    s.p.capacity = capacity
    s.p.charge = 0
    const upper = option(s, 'd83')
    for (let value = 0; value <= capacity / 5; value += 5) {
      s.p.charge = value
      assert.equal(W.power(s).usable, 0)
      assert.deepEqual(option(s, 'd83'), upper)
      assert.ok(Power.minutes(s.p, Power.ceiling, 100, 1000) <= required(upper).minutes)
    }
  }
}
function outlets() {
  const s = W.step(W.create(2030), 'leave').s
  s.loc = 5
  s.schedule = []
  supply(s, 'd83')
  Power.replace(s.p)
  s.p.charge = 2000
  s.warmUntil = s.t + 2 * hour
  const ready = go(s, 'd83', 'store')
  assert.equal(ready.t, s.t + 40 * 60)
  assert.equal(ready.p.charge, 2000 - 9 - 40 * 0.25)
  assert.equal(ready.l.cash, s.l.cash - 600)
  const used = go(ready, 'd83', 'plug')
  assert.equal(used.p.charge, ready.p.charge - 9 - 24 * 0.25 + 1000)
  assert.equal(used.l.cash, ready.l.cash - 100)
  assert.equal(required(used.parking).local[5]?.grace || 0, required(s.parking).local[5]?.grace || 0)
  assert.equal(used.indoor?.[5]?.paid || 0, s.indoor?.[5]?.paid || 0)
  const upstairs = W.step(ready, 'floor', 4)
  assert.equal(upstairs.error, undefined)
  const visitor = upstairs.s
  assert.equal(required(visitor.inside).floor, 4)
  assert.ok(!go(visitor, 'd83', 'plug').inside)
  supply(visitor, 'd82')
  const seated = go(visitor, 'd83', 'plug')
  assert.deepEqual(seated.inside, visitor.inside)
  const interrupted = clone(used)
  interrupted.t = 11 * hour + 55 * 60
  interrupted.empty = 47.8
  Object.assign(required(interrupted.metabolism), { bank: -2800, kcalTrend: 400, delta: -8.2, pending: 0 })
  for (const key of ['plug', 'store']) {
    const result = W.step(interrupted, 'ration', 'd83', key)
    assert.equal(result.error, undefined)
    assert.equal(result.s.mode, 'end')
    assert.equal(result.s.ending, 'hunger')
    assert.equal(required(result.s.outfit).cells, 1)
    assert.equal(result.s.p.cycles, interrupted.p.cycles)
    assert.ok(W.validSave(result.s))
  }
  const near = clone(ready)
  near.p.charge = 4420
  const high = go(near, 'd83', 'plug')
  assert.equal(high.t, near.t + (17 + 10) * 60)
  assert.equal(high.p.fullCharges, 1)
  try {
    Object.assign(runtime, {
      Disruption: {
        ...Disruption,
        grid: (...args) => ({ ...Disruption.grid(...args), power: 0.36, signal: 0.5 }),
      } satisfies typeof Disruption,
    })
    const charged = go(used, 'd83', 'store')
    assert.equal(charged.t, used.t + (20 + 38) * 60)
    assert.equal(charged.l.cash, used.l.cash - 500)
    assert.equal(required(charged.outfit).cells, 2)
    const own = go(charged, 'd83', 'plug')
    assert.equal(own.t, charged.t + 24 * 60)
    assert.equal(own.l.cash, charged.l.cash - 100)
  } finally {
    Object.assign(runtime, { Disruption })
  }
}
const all = samples()
hardware()
observations(all)
stores()
darkPhone()
outlets()
protection(all)
console.log('55 件日用品 · 43 种实用操作、12 件关联入口、库存扣除、冷却与跨时段、存读档通过')

'use strict'
const assert = require('node:assert/strict')
for (const name of ['power', 'cargo', 'ledger', 'incidents', 'world']) require('../game/' + name + '.js')
const { W, Commute: C, Dispatch, Supply } = globalThis
const clone = (v) => JSON.parse(JSON.stringify(v))
const ui = Object.fromEntries(['label', 'line', 'note', 'row'].map((k) => [k, (...v) => v.join('|')]))
function act(s, ...cmd) {
  const original = clone(s)
  const r = W.step(s, ...cmd)
  assert.equal(r.error, undefined, cmd.join('/') + ' ' + r.error)
  assert.deepEqual(clone(s), original)
  assert.ok(W.validSave(clone(r.s)), cmd.join('/'))
  assert.deepEqual(clone(W.step(W.restore(original), ...cmd).s), clone(r.s))
  return r.s
}
function deny(s) {
  const r = W.step(s, 'dispatch', 'quick')
  assert.ok(r.error)
  assert.doesNotMatch(r.error, /undefined|not a function|cannot read/i)
  assert.equal(s, r.s)
}
let driver = W.begin(2030, 'start', { savings: 3000, months: 2 })
for (const cmd of [['opening', 'skip'], ['leave'], ['opening', 'skip']]) driver = act(driver, ...cmd)
const foot = act(act(driver, 'garage', 'review', 'sell'), 'garage', 'sell')
function fixture(loc, min = 480, base = foot) {
  const t = W.D + min * 60
  const s = {
    ...clone(base),
    loc,
    t,
    lastMeal: t,
    lastRest: t,
    schedule: [],
    access: { soil: 99, addressUntil: 0 },
  }
  Supply.tick(s)
  assert.ok(W.validSave(s))
  return s
}
const source = fixture(11)
assert.ok(Dispatch.dirty(source))
assert.ok(Dispatch.status(source, 8).clothes)
const q = C.quick(source)
assert.equal(q.reason, '')
assert.match(C.counter(source, ui), /dispatch:quick/)
const washed = act(source, 'dispatch', 'quick')
assert.equal(washed.t - source.t, 600)
assert.equal(washed.l.cash, source.l.cash - 900)
assert.equal(C.until(washed), q.until)
assert.match(C.counter(washed, ui), /到期/)
assert.ok(Dispatch.dirty(washed))
assert.ok(!Dispatch.status(washed, 8).clothes)
assert.ok(Dispatch.status(washed, 11).mail)
assert.ok(Dispatch.status({ ...washed, t: q.until }, 8).clothes)
assert.ok(!Dispatch.status({ ...washed, t: q.until - 60 }, 8).clothes)
deny(washed)
deny(fixture(11, 389))
deny(fixture(11, 491))
deny(fixture(10))
deny({ ...source, access: { soil: 0 } })
deny({ ...source, pressureTable: [{ key: 'linen', at: 0, until: W.end }] })
assert.equal(C.quick(fixture(11, 390)).reason, '')
assert.equal(C.quick(fixture(11, 490)).reason, '')
const west = act(act(washed, 'travel', 8), 'drive', 'on')
assert.equal(west.loc, 8)
assert.ok(!Dispatch.status(west, 8).clothes)
assert.ok((west.t - source.t) / 60 <= 60)
for (const [from, to] of [
  [10, 4],
  [15, 16],
  [23, 18],
]) {
  const s = fixture(from, 475)
  const regular = { bus: true, min: 62, fee: 3, notice: '支路限行' }
  const fast = C.route(s, from, to, regular)
  assert.equal(fast.fee, 5)
  assert.equal(fast.min, 52)
  assert.equal(fast.shuttle.ride, 42)
  assert.equal(fast.shuttle.wait, 5)
  assert.equal(fast.shuttle.walk, 5)
  assert.equal(fast.shuttle.depart, s.t + 600)
  assert.match(fast.notice, /支路限行/)
  assert.match(C.view(s, ui), /07:05、08:05/)
  assert.ok(!C.board(fixture(from, 475, driver)))
  assert.equal(C.route(s, from, to, regular, true), regular)
  assert.equal(C.route(s, from, to, regular, false).min, 52)
  assert.equal(C.route({ ...s, job: {} }, from, to, regular), regular)
  assert.equal(C.route({ ...s, loaded: true }, from, to, regular), regular)
  assert.equal(C.route(s, to, from, regular), regular)
  assert.equal(C.route(s, from, 11, regular), regular)
  for (const m of [405, 421, 465, 481]) assert.equal(C.route(fixture(from, m), from, to, regular), regular)
  for (const m of [406, 420, 466, 480]) assert.ok(C.route(fixture(from, m), from, to, regular).shuttle)
  const cancelled = { ...s, t: s.t + W.D, pressureTable: [{ key: 'ferries', at: 0, until: W.end }] }
  assert.ok(!C.board(cancelled).available)
  const route = W.road(s, from, to)
  assert.ok(route.shuttle)
  const going = act(s, 'travel', to)
  assert.equal(going.loc, from)
  assert.ok(going.journey.bus)
  const here = act(going, 'drive', 'on')
  assert.equal(here.loc, to)
  assert.equal(here.t - s.t, route.min * 60)
  assert.equal(here.l.cash, s.l.cash - 500)
  assert.equal(here.travelMinutes - s.travelMinutes, route.min)
  assert.equal(here.tank, undefined)
}
console.log('接驳时刻、车费、步行候车、旧公交回退、袖口快洗、地址和现场签到通过')

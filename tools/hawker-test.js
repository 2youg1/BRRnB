'use strict'
const assert = require('node:assert/strict')
for (const f of ['cargo', 'power', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + f + '.js')
const counter = require('./hawker-service.js')
const clone = structuredClone
function doIt(s, ...args) {
  const result = W.step(s, ...args)
  assert.ifError(result.error)
  const { state, reason } = Slot.read(JSON.stringify(result.s))
  assert(state, args.join(' ') + ': ' + reason)
  assert.equal(JSON.stringify(result.s), JSON.stringify(state))
  return state
}
const doAt = (s, a, b = '') => doIt(s, 'hawker', a, b)
function bad(s, ...args) {
  const before = clone(s)
  const result = W.step(s, ...args)
  assert.ok(result.error, args.join('/'))
  assert.deepEqual(result.events, [])
  assert.equal(result.s, s)
  assert.deepEqual(s, before)
}
function fresh(z = 0, seed = 2030) {
  const s = W.step(W.create(seed), 'leave').s
  s.loc = z
  s.t = Stalls.local(s).start * 60 + 60
  s.lastRest = s.t - 4 * W.H
  s.lastMeal = s.t - 4 * W.H
  s.items.flask = s.items.book = true
  s.flask = { sips: 0, filled: s.t }
  s.subs = { shop: { tier: 1, until: 7 * W.D } }
  Supply.tick(s)
  return s
}
const order = (s, k) => counter.command(s, k, Stalls.local(s).id)
const first = fresh()
for (const k of ['half', 'hot', 'cup', 'flask']) {
  const s = clone(first)
  const [name, cost, min] = Stalls.menu(s)[k]
  const args = order(s, k)
  bad(s, 'stall', k, Stalls.local(s).id)
  bad(s, 'hawker', 'collect')
  bad(s, 'hawker', 'order', k + '.100.1')
  const poor = clone(s)
  poor.l.cash = cost * 100 - 1
  poor.l.notes = 0
  bad(poor, ...args)
  const paid = doIt(s, ...args)
  assert.equal(paid.l.cash, s.l.cash - cost * 100)
  assert.equal(paid.t, s.t + 60 * (min - 2))
  bad(paid, 'hawker', 'collect')
  bad(paid, ...args)
  bad(paid, 'care', 'water')
  bad(paid, 'travel', 1)
  bad(paid, 'galley', 'order', 'soup')
  bad(paid, 'vendor', 'card', 'noodles')
  const busted = clone(paid)
  busted.hawkerShift.price++
  assert(!W.validSave(busted))
  const gone = doAt(paid, 'leave', 'discard')
  assert.equal(gone.l.cash, paid.l.cash)
  assert(!gone.hawkerShift)
  assert.equal(gone.meals, first.meals)
  const finished = counter.play(s, 'stall', k, Stalls.local(s).id)
  assert.ifError(finished.error)
  assert(!finished.s.hawkerShift)
  assert.equal(finished.s.t, s.t + 60 * min)
  assert.equal(finished.s.l.cash, s.l.cash - cost * 100)
  assert(finished.events.some((e) => e.title.includes(name)))
  bad(finished.s, 'hawker', 'collect')
}
for (const type of ['cup', 'flask']) {
  for (const strength of [1, 2, 3]) {
    const s = fresh()
    let p = doIt(s, ...order(s, type))
    if (type === 'cup') p = doAt(p, 'seat')
    const n = type === 'flask' ? 2 : 1
    p = doAt(p, 'water', 11 * n)
    bad(p, 'hawker', 'collect')
    bad(p, 'hawker', 'press', 1)
    const overflow = clone(p)
    overflow.hawkerShift.hot++
    assert(!W.validSave(overflow))
    p = doAt(p, 'drain', n * strength)
    p = doAt(p, 'press', n * strength)
    p = doAt(p, 'collect')
    if (type === 'flask') {
      assert.equal(Hydration.intake(p), 0)
      assert.equal(p.flask.pulp ?? 2, strength)
      p = doIt(p, 'care', 'sip')
      assert.equal(Hydration.intake(p), 275)
      p = doIt(p, 'care', 'sip')
      assert.equal(p.flask.sips, 0)
    }
    assert.equal(Hydration.intake(p), 275 * n)
    assert(p.hydration.filtering > 0)
    bad(p, ...order(p, 'cup'))
    bad(p, ...order(p, 'flask'))
  }
}
const full = clone(first)
full.hydration.recent = 800
bad(full, ...order(full, 'cup'))
const sober = doIt(first, 'vendor', 'card', 'noodles')
const drunk = clone(sober)
drunk.metabolism.ban = sober.t + W.H
bad(drunk, 'vendor', 'start', 'noodles')
const raw = doIt(sober, 'vendor', 'start', 'noodles')
const q = raw.vendor.shift.q
bad(raw, 'vendor', 'choose', String(Vendor.challenge(raw).right))
bad(raw, 'vendor', 'drop', 'yes')
bad(raw, 'hawker', 'hand', '0')
bad(raw, 'hawker', 'box')
bad(raw, 'hawker', 'flip', 'high')
bad(raw, ...order(first, 'hot'))
bad(raw, 'travel', 1)
const fake = clone(raw)
fake.hawkerShift.steps.push('hand.0')
assert(!W.validSave(fake))
const missing = clone(raw)
delete missing.hawkerShift
assert(!W.validSave(W.restore(missing)))
raw.hydration.urge = 91
const fire = doAt(raw, 'fire', '3')
assert.equal(Hydration.urge(fire), 91)
const nests = doAt(doAt(fire, 'nest'), 'nest')
assert.equal(Hydration.urge(nests), 0)
bad(nests, 'hawker', 'nest')
const wok = doAt(doAt(nests, 'greens'), 'soy')
const pan = doAt(wok, 'flip', 'high')
bad(pan, 'hawker', 'box')
const retired = doAt(pan, 'quit', 'return')
assert(retired.vendor.book.at(-1).drop)
assert(!retired.hawkerShift && !retired.vendor.shift)
assert.equal(retired.l.cash, raw.l.cash)
bad(retired, 'vendor', 'start', 'noodles')
function complete(s, burn = false) {
  for (let i = 0; i < 128; i++) {
    const orders = Hawker.replay(s)
    if (orders.box && orders.box.sticks === 1 && orders.guests.some((g) => g.sticks !== 1)) {
      bad(s, 'hawker', 'hand', String(orders.guests.find((g) => g.sticks !== 1).i))
    }
    s = doIt(s, ...counter.cook(s, burn))
    if (!s.hawkerShift) return s
  }
  throw Error('队伍里还有人。')
}
const clean = complete(raw)
const burnt = complete(raw, true)
assert.deepEqual(clean, complete(clone(raw)))
assert.equal(clean.workMinutes, raw.workMinutes + q.stages.reduce((n, x) => n + x))
assert.equal(burnt.workMinutes, clean.workMinutes + 12)
assert.equal(clean.l.cash, burnt.l.cash + 200)
assert.equal(clean.vendor.book.at(-1).amount, Vendor.receipt(q).gross)
bad(clean, 'hawker', 'hand', '0')
bad(clean, 'hawker', 'box')
console.log('街角炒面 · 合锅、焦壳补救、交班回单、分量浓淡、原站限售、旧命令拒绝、逐步续档通过')

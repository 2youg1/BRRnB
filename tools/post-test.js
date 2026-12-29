'use strict'
const assert = require('node:assert/strict')
for (const id of ['power', 'cargo', 'ledger', 'incidents', 'city', 'world']) require('../game/' + id + '.js')
const { W, Post: P, Dispatch: D } = globalThis
const { command } = require('./post-service.js')
const clone = (s) => JSON.parse(JSON.stringify(s))
const start = W.step(W.create(2030), 'leave').s
function at(day = 1, minute = 600, loc = 0, seed = 2030) {
  const s = clone(seed === 2030 ? start : W.step(W.create(seed), 'leave').s)
  const t = (day - 1) * W.D + minute * 60
  Object.assign(s, { loc, t, lastMeal: t, lastRest: t, schedule: [], pressureTable: [], civic: undefined })
  Supply.tick(s)
  assert.ok(W.validSave(s))
  return W.restore(s)
}
function step(s, ...args) {
  const before = clone(s)
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, [args, W.when(s.t), r.error].join(' '))
  assert.deepEqual(clone(s), before)
  assert.ok(W.validSave(clone(r.s)), [args, W.when(s.t), JSON.stringify(r.s.postShift)].join(' '))
  const restored = W.restore(before)
  assert.deepEqual(clone(W.step(restored, ...args).s), clone(r.s))
  return W.restore(clone(r.s))
}
const post = (s, ...args) => step(s, 'post', ...args)
function refuse(s, ...args) {
  const before = clone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, [args, W.when(s.t)].join(' '))
  assert.doesNotMatch(r.error, /undefined|is not|Cannot|NaN|not a function/)
  assert.equal(r.s, s)
  assert.deepEqual(clone(s), before)
  assert.deepEqual(r.events, [])
}
function through(s, kind, z, until = 'stub') {
  for (let i = 0; i < 10; i++) {
    if (s.postShift?.stage === until) return s
    s = step(s, ...command(s, 'dispatch', kind, z))
  }
  throw Error('联单还没送到')
}
const home = at()
for (const k of ['mail', 'book', 'audit', 'quick', 'wash']) refuse(home, 'dispatch', k, 0)
for (const [a, b] of [
  ['queue'],
  ['pick', 'book-08'],
  ['pick', 'audit-1'],
  ['stamp', '50,62'],
  ['tear'],
  ['leave'],
])
  refuse(home, 'post', a, b)
for (const loc of W.zones.keys()) if (!P.name(loc)) refuse(at(13, 600, loc), 'post', 'pick', 'mail')
refuse(step(home, 'clockin', 0), 'post', 'pick', 'book-0')
for (const loc of [0, 4, 5, 8, 15, 17]) {
  const s = at(13, 600, loc)
  const d = D.desk(s)
  assert.equal(Places.get('post-' + loc).go, 'nav:post')
  assert.deepEqual(Places.directions(s, '本区邮局在哪').places, ['post-' + loc])
  assert.deepEqual(Places.directions(s, d[0] + '怎么走').places, ['post-' + loc])
  refuse(at(13, d[3] * 60 - 1, loc), 'post', 'pick', 'mail')
  refuse(at(13, d[4] * 60, loc), 'post', 'pick', 'mail')
  for (const y of [d[3] * 60, d[4] * 60 - 1]) {
    const before = at(13, y, loc)
    const ok = through(before, 'mail')
    assert.equal(ok.t, before.t + 35 * 60)
    assert.equal(ok.access.addressUntil, 35)
    assert.equal(ok.l.cash, before.l.cash - 3500)
    assert.equal(ok.access.mailbox.loc, loc)
    assert.ok(P.address(ok).includes(d[0]))
    refuse(ok, 'post', 'tear')
    const out = post(ok, 'leave')
    if (P.open(out)) refuse(post(out, 'pick', 'mail'), 'post', 'queue')
    else refuse(out, 'post', 'pick', 'mail')
    const wrong = clone(ok)
    wrong.access.mailbox.payment = 'pay9'
    assert.ok(!W.validSave(wrong))
  }
  const offers = D.offers(s)
  for (const o of offers) {
    const ready = through(s, 'book', o.zone)
    const signed = post(ready, 'back')
    assert.equal(signed.t, s.t + 25 * 60)
    assert.equal(signed.l.cash, s.l.cash)
    assert.deepEqual(signed.access.placement, { zone: o.zone, day: 14, fee: o.fee })
    assert.equal(D.loss(signed, o.zone), 0)
    assert.equal(D.loss({ ...signed, t: signed.t + W.D }, o.zone), o.fee)
    assert.equal(D.loss({ ...signed, t: signed.t + 2 * W.D }, o.zone), 0)
    refuse(signed, 'post', 'pick', 'book-' + o.zone)
    refuse(signed, 'dispatch', 'book', o.zone)
  }
}
const late = at(17, 720, 4)
const letter = post(post(late, 'pick', 'mail'), 'queue')
refuse(letter, 'post', 'piece', 0)
refuse(letter, 'post', 'queue')
refuse(letter, 'travel', 1)
refuse(letter, 'dispatch', 'call', 8)
refuse(letter, 'post', 'tear')
refuse(letter, 'wait', 60)
refuse(letter, 'post', 'wheel', 5)
refuse(letter, 'post', 'liftbad')
const peeled = post(letter, 'lift')
refuse(peeled, 'post', 'lift')
refuse(peeled, 'post', 'stamp', '50,71')
const abandoned = post(peeled, 'leave')
assert.equal(abandoned.t, late.t + 4 * 60)
assert.equal(abandoned.l.cash, late.l.cash)
assert.ok(!D.hasAddress(abandoned))
const mail = through(late, 'mail')
assert.equal(mail.t, late.t + 55 * 60)
assert.equal(mail.access.addressUntil, 37)
const trial = at(17, 698, 4)
trial.reports = {
  13: { day: 16, until: 20, strikes: 1, checked: false },
  0: { day: 17, until: 21, strikes: 1, checked: false },
}
let prep = post(post(trial, 'pick', 'audit-13'), 'queue')
const q = P.form(prep)
const wheel = P.wheel(q).indexOf(q.stamp),
  piece = P.pieces(prep, q).findIndex((_, i) => P.match(prep, q, i))
prep = post(post(prep, 'piece', (piece + 1) % 6), 'wheel', wheel)
const position = P.spot(q).join(',')
refuse(prep, 'post', 'stamp', '-1,68')
refuse(prep, 'post', 'stamp', '3,60')
refuse(prep, 'post', 'tear')
let miss = post(prep, 'stamp', position)
assert.equal(miss.t, prep.t + 240)
assert.equal(miss.l.cash, prep.l.cash)
assert.equal(miss.postShift.misses, 1)
miss = post(post(post(miss, 'wheel', (wheel + 1) % 5), 'piece', piece), 'stamp', position)
assert.equal(miss.postShift.misses, 2)
miss = post(post(miss, 'wheel', wheel), 'stamp', '32,56')
assert.equal(miss.postShift.misses, 3)
const verified = post(miss, 'stamp', position)
assert.equal(verified.postShift.stage, 'signed')
const bad = clone(verified)
bad.postShift.choice = (piece + 1) % 6
assert.ok(!W.validSave(bad))
for (const patch of [
  { loc: 8 },
  { day: 6 },
  { stage: 'stub' },
  { at: 12 },
  { key: 'audit-88' },
  { misses: -1 },
]) {
  const wrong = clone(verified)
  Object.assign(wrong.postShift, patch)
  assert.ok(!W.validSave(wrong))
}
const clear = post(verified, 'tear')
assert.equal(clear.t, trial.t + (85 + 12) * 60)
assert.equal(clear.l.cash, trial.l.cash - 1200)
assert.equal(clear.reports[13].until, 17)
assert.equal(clear.reports[13].checked, true)
assert.equal(D.block(clear, 0), true)
assert.equal(D.block(clear, 13), false)
refuse(clear, 'post', 'tear')
refuse(post(clear, 'leave'), 'post', 'pick', 'audit-13')
const last = at(100, 600)
assert.deepEqual(D.offers(last), [])
refuse(last, 'post', 'pick', 'book-0')
const lateLetter = through(last, 'mail')
assert.equal(lateLetter.access.addressUntil, 120)
const lastSlot = post(post(at(17, 1019), 'pick', 'mail'), 'queue')
const shut = post(post(post(post(lastSlot, 'lift'), 'piece', 0), 'wheel', 0), 'stamp', '30,20')
assert.equal(shut.postShift.stage, 'closed')
refuse(shut, 'post', 'tear')
assert.ok(!D.hasAddress(post(shut, 'leave')))
const cash = at(22)
const required = D.benefit(cash, 'mail')[1] * 100
for (const deficit of [0, 1]) {
  const s = clone(cash)
  Ledger.post(
    s.l,
    'balance',
    '现钞杂费',
    required - s.l.cash - deficit,
    s.t,
    required - s.l.notes - deficit,
    'paper'
  )
  s.phoneOff = true
  assert.equal(s.l.cash, required - deficit)
  const queued = through(s, 'mail', undefined, 'signed')
  if (deficit) refuse(queued, 'post', 'tear')
  else assert.equal(post(queued, 'tear').l.cash, 0)
}
const booked = post(through(home, 'book', 0), 'leave')
const next = at(2)
next.access = booked.access
const shift = step(next, 'clockin', 0)
assert.equal(shift.shift.agency, booked.access.placement.fee)
assert.ok(!shift.access.placement)
refuse(shift, 'post', 'pick', 'mail')
console.log(
  'Post · six desks, filing, noon wait, late reprint, mail fees, one-cent deficit, reports, shifts and recovery.'
)

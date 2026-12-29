'use strict'
const assert = require('node:assert/strict')
for (const key of ['power', 'cargo', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + key + '.js')
const { command, play } = require('./outpatient-service.js')
const O = Outpatient
function patient(loc = 19, seed = 2036) {
  const s = W.step(W.create(seed, 'easy'), 'leave').s
  s.loc = loc
  return s
}
const copy = (s) => JSON.parse(JSON.stringify(s))
function step(s, ...args) {
  const old = structuredClone(s),
    r = W.step(s, ...args)
  assert.equal(r.error, undefined, [W.when(s.t), ...args, r.error].join(' '))
  assert.deepEqual(s, old)
  assert.ok(W.validSave(copy(r.s)), JSON.stringify(r.s.outpatientShift))
  assert.deepEqual(copy(r.s), copy(Slot.decode(JSON.stringify(r.s))))
  assert.deepEqual(copy(r.s), copy(W.step(W.restore(copy(old)), ...args).s))
  return r.s
}
function deny(s, ...args) {
  const old = structuredClone(s),
    r = W.step(s, ...args)
  assert.ok(r.error, args.join(':'))
  assert.doesNotMatch(r.error, /undefined|not a function|Cannot read/)
  assert.deepEqual(r.events, [])
  assert.deepEqual(s, old)
  assert.equal(r.s, s)
  return r.error
}
const go = (s, a, b = '') => step(s, 'outpatient', a, b)
const next = (s) => step(s, ...command(s))
function bad(s, ...edits) {
  for (const edit of edits) {
    const broken = copy(s)
    Object.assign(broken.outpatientShift, edit)
    assert.ok(!W.validSave(broken), JSON.stringify(edit))
  }
}
function receipt(s) {
  const served = go(s, 'give')
  deny(served, 'outpatient', 'give')
  deny(served, 'outpatient', 'pay', 'mobile')
  deny(served, 'outpatient', 'leave')
  bad(served, { price: 0 }, { id: 'fiction' }, { at: s.t + 1 }, { stage: 'desk' })
  const done = go(served, 'collect')
  deny(done, 'outpatient', 'collect')
  return done
}
for (const loc of [19, 9, 3]) {
  const s = patient(loc)
  const q = Clinic.quote(s, 'take')
  const form = step(s, 'checkup', 'take')
  assert.equal(form.outpatientShift.stage, 'form')
  assert.equal(s.t, form.t)
  assert.deepEqual(s.l, form.l)
  deny(form, 'outpatient', 'ticket', 'visit')
  const start = next(form)
  assert.equal(Venues.active(start), 'outpatient')
  const ended = go(start, 'leave')
  assert.equal(ended.t, s.t)
  assert.deepEqual(ended.l, s.l)
  bad(
    start,
    { loc: 4 },
    { at: s.t - 1 },
    { paper: 'junk' },
    { stage: 'receipt' },
    { kind: '__proto__' },
    { stage: 'desk' },
    { foo: 1 }
  )
  for (const args of [
    ['outpatient', 'door', '2'],
    ['outpatient', 'give'],
    ['outpatient', 'pin', 'notes'],
    ['outpatient', 'pay', 'paper'],
    ['care', 'water'],
    ['care', 'clinic'],
    ['checkup', 'take'],
    ['travel', '0'],
    ['wait', 120],
    ['outpatient', 'ticket', 'take'],
  ])
    deny(start, ...args)
  const pinned = next(start)
  deny(pinned, 'outpatient', 'pin', 'meal')
  const call = O.call(pinned)
  const missed = go(pinned, 'door', String((call.slot + 2) % 3))
  assert.equal(missed.t, pinned.t + call.extra * 60)
  assert.equal(missed.outpatientShift.stage, 'queue')
  assert.deepEqual(missed.l, pinned.l)
  const counter = next(missed)
  deny(counter, 'outpatient', 'pay', 'card')
  deny(counter, 'outpatient', 'drop', 'bp')
  const paid = go(counter, 'pay', 'paper')
  assert.equal(paid.l.cash, s.l.cash - q.price * 100)
  assert(!Clinic.reports(paid).length)
  assert(paid.t > counter.t && paid.t < counter.t + q.min * 60)
  assert.equal(paid.tender, s.tender)
  assert(!paid.warming)
  deny(paid, 'outpatient', 'pay', 'paper')
  deny(paid, 'outpatient', 'leave')
  deny(paid, 'outpatient', 'collect')
  deny(paid, 'outpatient', 'mark', '7')
  bad(paid, { price: 0 }, { min: q.min + 1 }, { id: 'unknown' }, { length: 7 }, { mark: -1 }, { paper: 'notes' })
  const quit = go(paid, 'leave', 'tear')
  assert.equal(quit.t, paid.t)
  assert.deepEqual(quit.l, paid.l)
  assert.equal(Clinic.reports(quit).length, 0)
  assert.match(deny(paid, 'outpatient', 'give'), /号码/)
  const aligned = next(paid)
  assert.match(deny(aligned, 'outpatient', 'give'), /夹口/)
  const done = receipt(next(aligned))
  assert.equal(Clinic.reports(done).length, 1)
  assert.equal(done.t, s.t + (q.min + call.extra) * 60)
  assert.equal(done.l.cash, paid.l.cash)
  const last = copy(s)
  last.t = (Clinic.site(s).close - q.min) * 60
  const close = next(go(last, 'ticket', 'take'))
  const shut = go(close, 'door', String((O.call(close).slot + 1) % 3))
  assert(!shut.outpatientShift)
  assert.equal(shut.l.cash, s.l.cash)
  assert.match(deny(shut, 'outpatient', 'ticket', 'take'), /挂号/)
  const exact = play(last, 'checkup', 'take')
  assert.equal(exact.s.t, Clinic.site(s).close * 60)
  assert.equal(Clinic.reports(exact.s).length, 1)
  const short = copy(s)
  short.l.cash = q.price * 100 - 1
  assert.match(deny(short, 'outpatient', 'ticket', 'take'), /不够/)
  const off = copy(s)
  off.p.charge = 0
  assert.ok(Ledger.post(off.l, 'atm', '转存', 0, off.t, -off.l.notes, 'card'))
  const unlit = next(next(go(off, 'ticket', 'take')))
  assert.match(deny(unlit, 'outpatient', 'pay', 'mobile'), /付款码/)
  const cash = copy(s)
  cash.p.charge = 0
  const consult = go(next(next(go(cash, 'ticket', 'visit'))), 'pay', 'paper')
  assert.equal(consult.l.entries.at(-1).channel, 'paper')
  deny(consult, 'outpatient', 'give')
  assert.equal(receipt(next(consult)).clinic.order.stage, 'request')
}
{
  const s = patient(3)
  s.conditioning = {
    at: s.t,
    from: s.t,
    runs: [],
    motion: 49,
    loss: 0.48,
    pressure: 116,
    gly: 4.94,
    a1c: 5.24,
    ldl: 2.52,
    tg: 1.07,
    last: -1,
    difficulty: 0,
    complaint: 0,
  }
  const visit = play(s, 'checkup', 'visit').s
  let counter = next(next(go(visit, 'ticket', 'lab')))
  for (const item of Clinic.lines(visit).filter((l) => l.selected)) counter = go(counter, 'drop', item.key)
  assert.equal(counter.outpatientShift.kind, 'review')
  const lab = go(counter, 'add', 'bp')
  assert.equal(lab.outpatientShift.kind, 'lab')
  assert.equal(lab.l.cash, counter.l.cash)
  const reviewed = receipt(next(next(counter)))
  assert.equal(Clinic.order(reviewed).stage, 'fill')
  const invoice = next(next(go(reviewed, 'ticket', 'fill')))
  const cheaper = go(invoice, 'drop', 'other')
  assert(Clinic.quote(cheaper, 'fill').price < Clinic.quote(invoice, 'fill').price)
  const packs = next(cheaper)
  assert(!Clinic.receipt(packs))
  deny(packs, 'outpatient', 'give')
  deny(packs, 'outpatient', 'pack', '0')
  bad(packs, { turned: -1 }, { packed: 1 }, { turned: 32 })
  const items = O.parcels(packs)
  const tag = O.call(packs).code
  const wrong = items.findIndex((v) => v.damaged || v.tag !== tag)
  let state = go(packs, 'reverse', String(wrong))
  assert.match(deny(state, 'outpatient', 'pack', String(wrong)), /裂|旁边/)
  bad(state, { packed: 1 << wrong })
  for (const i of items.keys()) {
    if (i === wrong) continue
    state = go(go(state, 'reverse', String(i)), 'pack', String(i))
    deny(state, 'outpatient', 'pack', String(i))
  }
  const got = receipt(state)
  assert.deepEqual(got.clinic.pickup.drugs, ['core', 'bag'])
  assert.equal(got.clinic.care.recovery.t, got.t)
  assert.equal(reviewed.l.cash - got.l.cash, Clinic.quote(cheaper, 'fill').price * 100)
  assert.equal(got.t - reviewed.t, Clinic.quote(cheaper, 'fill').min * 60)
}
{
  const s = patient(9)
  s.t = Rhinitis.onset(s) + 4 * W.H
  s.lastMeal = s.lastRest = s.t
  Supply.tick(s)
  Rhinitis.tick(s, { weather: W.weather, note() {} })
  const a = step(step(s, 'rhinitis', 'unfold'), 'rhinitis', 'pocket')
  const q = Rhinitis.clinic(a)
  const form = step(a, 'rhinitis', 'visit')
  assert.equal(form.l.cash, a.l.cash)
  const seen = next(next(next(next(form))))
  assert.equal(seen.rhinitis.visits, 0)
  assert.match(deny(seen, 'outpatient', 'give'), /月历/)
  const recovered = receipt(next(seen))
  assert.equal(recovered.rhinitis.visits, 1)
  assert.equal(recovered.t, a.t + q.min * 60)
  assert.equal(recovered.rhinitis.consult, O.strip(seen).due)
  assert.equal(recovered.l.cash, a.l.cash - q.cost * 100)
  deny(recovered, 'outpatient', 'ticket', 'nose')
}
{
  const s = patient(2)
  assert.equal(Places.directions(s, '附近的宠物医院在哪里？').places[0], 'vet-2')
  assert.equal(Places.directions(s, '白塔医院在哪里？').places[0], 'clinic-19')
  assert.equal(Places.get('clinic-9').go, 'nav:outpatient')
  deny(s, 'outpatient', 'ticket', 'visit')
  deny(patient(19), 'outpatient', 'ticket', 'constructor')
  deny({ ...patient(3), job: { id: 1 } }, 'outpatient', 'ticket', 'visit')
  const cold = copy(s)
  cold.t = Benefits.status(cold).next + 10 * W.H
  cold.lastMeal = cold.lastRest = cold.t
  cold.frost = { ...cold.frost, load: 64, at: cold.t }
  Supply.tick(cold)
  const rescued = step(cold, 'care', 'clinic')
  assert.equal(cold.l.cash - rescued.l.cash, 18600)
  assert.equal(rescued.t - cold.t, 105 * 60)
  assert(!rescued.outpatientShift)
}
console.log(
  'Three outpatient halls, calls, interrupted payment, validated envelopes, recovery, dates and nearby clinics passed.'
)

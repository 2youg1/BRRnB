import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { command, play } from './outpatient-service.ts'
import { restored as restoreState, jsonCopy as copy, required } from './service.ts'

const { Benefits, Clinic, Conditioning, Ledger, LocalHeat, Outpatient, Places, Rhinitis, Supply, Venues } =
  runtime
const { W, Slot } = runtime
const O = Outpatient
function patient(loc = 19, seed = 2036) {
  const s = W.step(W.create(seed, 'easy'), 'leave').s
  s.loc = loc
  return s
}
function step(s: State, ...args: WorldCommand) {
  const old = structuredClone(s),
    r = W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify([W.when(s.t), ...args, r.error]))
  assert.deepEqual(s, old)
  assert.ok(W.validSave(copy(r.s)), JSON.stringify(r.s.outpatientShift))
  assert.deepEqual(copy(r.s), copy(Slot.decode(JSON.stringify(r.s))))
  assert.deepEqual(copy(r.s), copy(W.step(restoreState(copy(old)), ...args).s))
  return r.s
}
function deny(s: State, ...args: WorldCommand) {
  const old = structuredClone(s),
    r = W.step(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|not a function|Cannot read/)
  assert.deepEqual(r.events, [])
  assert.deepEqual(s, old)
  assert.equal(r.s, s)
  return r.error
}
const go = (s: State, a: string, b = '') => step(s, 'outpatient', a, b)
const next = (s: State) => step(s, ...command(s))
function bad(s: State, ...edits: object[]) {
  for (const edit of edits) {
    const broken = copy(s)
    Object.assign(required(broken.outpatientShift), edit)
    assert.ok(!W.validSave(broken), JSON.stringify(edit))
  }
}
function receipt(s: State) {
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
  assert.equal(required(form.outpatientShift).stage, 'form')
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
  ] as const)
    deny(start, ...args)
  const pinned = next(start)
  deny(pinned, 'outpatient', 'pin', 'meal')
  const call = O.call(pinned)
  const missed = go(pinned, 'door', String((call.slot + 2) % 3))
  assert.equal(missed.t, pinned.t + call.extra * 60)
  assert.equal(required(missed.outpatientShift).stage, 'queue')
  assert.deepEqual(missed.l, pinned.l)
  const counter = next(missed)
  deny(counter, 'outpatient', 'pay', 'card')
  deny(counter, 'outpatient', 'drop', 'bp')
  const paid = go(counter, 'pay', 'paper')
  assert.equal(paid.l.cash, s.l.cash - required(q.price) * 100)
  assert(!Clinic.reports(paid).length)
  assert(paid.t > counter.t && paid.t < counter.t + required(q.min) * 60)
  assert.equal(paid.tender, s.tender)
  assert(!paid.warming)
  deny(paid, 'outpatient', 'pay', 'paper')
  deny(paid, 'outpatient', 'leave')
  deny(paid, 'outpatient', 'collect')
  deny(paid, 'outpatient', 'mark', '7')
  bad(
    paid,
    { price: 0 },
    { min: required(q.min) + 1 },
    { id: 'unknown' },
    { length: 7 },
    { mark: -1 },
    { paper: 'notes' }
  )
  const quit = go(paid, 'leave', 'tear')
  assert.equal(quit.t, paid.t)
  assert.deepEqual(quit.l, paid.l)
  assert.equal(Clinic.reports(quit).length, 0)
  assert.match(deny(paid, 'outpatient', 'give'), /号码/)
  const aligned = next(paid)
  assert.match(deny(aligned, 'outpatient', 'give'), /夹口/)
  const done = receipt(next(aligned))
  assert.equal(Clinic.reports(done).length, 1)
  assert.equal(done.t, s.t + (required(q.min) + call.extra) * 60)
  assert.equal(done.l.cash, paid.l.cash)
  const last = copy(s)
  last.t = (required(Clinic.site(s)).close - required(q.min)) * 60
  const close = next(go(last, 'ticket', 'take'))
  const shut = go(close, 'door', String((O.call(close).slot + 1) % 3))
  assert(!shut.outpatientShift)
  assert.equal(shut.l.cash, s.l.cash)
  assert.match(deny(shut, 'outpatient', 'ticket', 'take'), /挂号/)
  const exact = play(last, 'checkup', 'take')
  assert.equal(exact.s.t, required(Clinic.site(s)).close * 60)
  assert.equal(Clinic.reports(exact.s).length, 1)
  const short = copy(s)
  short.l.cash = required(q.price) * 100 - 1
  assert.match(deny(short, 'outpatient', 'ticket', 'take'), /不够/)
  const off = copy(s)
  off.p.charge = 0
  assert.ok(Ledger.post(off.l, 'atm', '转存', 0, off.t, -required(off.l.notes), 'card'))
  const unlit = next(next(go(off, 'ticket', 'take')))
  assert.match(deny(unlit, 'outpatient', 'pay', 'mobile'), /付款码/)
  const cash = copy(s)
  cash.p.charge = 0
  const consult = go(next(next(go(cash, 'ticket', 'visit'))), 'pay', 'paper')
  assert.equal(required(consult.l.entries.at(-1)).channel, 'paper')
  deny(consult, 'outpatient', 'give')
  assert.equal(required(required(receipt(next(consult)).clinic).order).stage, 'request')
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
  assert.equal(required(counter.outpatientShift).kind, 'review')
  const lab = go(counter, 'add', 'bp')
  assert.equal(required(lab.outpatientShift).kind, 'lab')
  assert.equal(lab.l.cash, counter.l.cash)
  const reviewed = receipt(next(next(counter)))
  assert.equal(required(Clinic.order(reviewed)).stage, 'fill')
  const invoice = next(next(go(reviewed, 'ticket', 'fill')))
  let empty = invoice
  for (const row of Clinic.lines(invoice)) empty = go(empty, 'drop', row.key)
  assert.deepEqual(required(Clinic.order(empty)).drugs, [])
  assert.match(deny(empty, 'outpatient', 'pay', 'paper'), /没有勾选/)
  const blank = go(empty, 'leave')
  assert.deepEqual(blank.l, reviewed.l)
  for (const action of ['ticket', 'attach']) assert.match(deny(blank, 'outpatient', action, 'fill'), /没有勾选/)
  const single = next(go(empty, 'add', 'core'))
  assert.deepEqual(required(Clinic.order(single)).drugs, ['core'])
  assert.equal(
    reviewed.l.cash - single.l.cash,
    100 * required(Clinic.lines(invoice).find((l) => l.key === 'core')).price
  )
  const cheaper = go(invoice, 'drop', 'other')
  assert(required(Clinic.quote(cheaper, 'fill').price) < required(Clinic.quote(invoice, 'fill').price))
  const packs = next(cheaper)
  assert(!Clinic.receipt(packs))
  deny(packs, 'outpatient', 'give')
  deny(packs, 'outpatient', 'pack', '0')
  bad(packs, { turned: -1 }, { packed: 1 }, { turned: 32 })
  const items = O.parcels(packs)
  const tag = O.call(packs).code
  const wrong = items.findIndex((v) => ('damaged' in v && v.damaged) || v.tag !== tag)
  let state = go(packs, 'reverse', String(wrong))
  assert.match(deny(state, 'outpatient', 'pack', String(wrong)), /裂|旁边/)
  bad(state, { packed: 1 << wrong })
  for (const i of items.keys()) {
    if (i === wrong) continue
    state = go(go(state, 'reverse', String(i)), 'pack', String(i))
    deny(state, 'outpatient', 'pack', String(i))
  }
  const got = receipt(state)
  assert(got.clinic != null)
  assert.deepEqual(required(got.clinic.pickup).drugs, ['core', 'bag'])
  assert.equal(required(got.clinic.care.recovery).t, got.t)
  assert.equal(reviewed.l.cash - got.l.cash, required(Clinic.quote(cheaper, 'fill').price) * 100)
  assert.equal(got.t - reviewed.t, required(Clinic.quote(cheaper, 'fill').min) * 60)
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
  assert.equal(required(seen.rhinitis).visits, 0)
  assert.match(deny(seen, 'outpatient', 'give'), /月历/)
  const marked = next(seen)
  assert.match(deny(marked, 'outpatient', 'give'), /空着/)
  deny(marked, 'outpatient', 'memory', 'unknown')
  bad(marked, { memory: 'unknown' }, { unwrapped: true })
  const wake = go(marked, 'memory', 'wake')
  const recovered = receipt(wake)
  assert(recovered.rhinitis != null)
  assert(recovered.rhinitis.memory != null)
  assert.equal(recovered.rhinitis.memory.value, seen.lastRest)
  assert.equal(recovered.rhinitis.memory.choice, 'wake')
  assert.match(Rhinitis.caption(recovered.rhinitis.memory), /醒来/)
  const wind = receipt(next(marked))
  assert(wind.rhinitis != null)
  assert(wind.rhinitis.memory != null)
  assert.equal(wind.rhinitis.memory.choice, 'wind')
  assert.equal(wind.rhinitis.memory.value, Math.round(W.weather(seen).gust))
  assert.equal(wind.rhinitis.burden, recovered.rhinitis.burden)
  const altered = copy(wind)
  required(altered.rhinitis?.memory).value = -1
  assert.ok(!W.validSave(altered))
  assert.equal(recovered.rhinitis.visits, 1)
  assert(q != null)
  assert.equal(recovered.t, a.t + q.min * 60)
  assert.equal(recovered.rhinitis.consult, O.strip(seen).due)
  assert.equal(recovered.l.cash, a.l.cash - q.cost * 100)
  deny(recovered, 'outpatient', 'ticket', 'nose')
  deny(recovered, 'outpatient', 'attach', 'nose')
  const back = copy(recovered)
  back.loc = 3
  back.t = required(back.rhinitis).consult - 2 * W.D
  back.lastMeal = back.lastRest = back.t
  Supply.tick(back)
  const book = go(back, 'attach', 'nose')
  assert.equal(required(book.outpatientShift).paper, 'nose')
  assert.equal(book.t, back.t)
  assert.equal(book.l.cash, back.l.cash)
  assert.ok(
    required(required(O.papers(book).find((l) => l.key === 'nose')).text).includes(
      Rhinitis.caption(recovered.rhinitis.memory)
    )
  )
  const again = receipt(next(next(next(next(book)))))
  assert(again.rhinitis != null)
  assert.equal(again.rhinitis.visits, 2)
  assert.equal(again.rhinitis.consult, recovered.rhinitis.consult + 30 * W.D)
  const old = copy(recovered)
  delete required(old.rhinitis).memory
  assert.ok(W.validSave(old))
}
{
  const s = patient(3)
  s.t = 8 * W.D + 10 * W.H
  s.lastRest = s.lastMeal = s.t
  Supply.tick(s)
  for (const min of [1, 25, 70]) {
    const burn = copy(s)
    burn.localHeat = {
      at: s.t,
      cell: null,
      mode: 0,
      hand: null,
      bottle: false,
      filled: null,
      liner: false,
      body: 0,
      fingers: 0,
      warned: true,
      residue: null,
      wound: { at: s.t - 8 * W.D + 60 * min, seen: null, site: 'hand' },
    }
    assert.ok(W.validSave(burn))
    const q = Clinic.quote(burn, 'burn')
    const paid = next(next(next(go(burn, 'ticket', 'burn'))))
    const aligned = next(paid)
    let served = aligned
    if (LocalHeat.wound(aligned)) {
      assert.match(deny(aligned, 'outpatient', 'give'), /领用联/)
      served = go(aligned, 'unwrap')
      deny(served, 'outpatient', 'unwrap')
      bad(served, { unwrapped: 'yes' }, { memory: 'wind' })
    } else deny(aligned, 'outpatient', 'unwrap')
    const done = receipt(served)
    assert.equal(done.t, s.t + required(q.min) * 60)
    assert.equal(done.l.cash, s.l.cash - required(q.price) * 100)
    if (min <= required(q.min)) assert.equal(LocalHeat.wound(done), null)
    else assert.ok(required(LocalHeat.wound(done)).dressed)
  }
}
{
  const s = patient(3)
  deny(s, 'outpatient', 'attach', 'visit')
  deny(s, 'outpatient', 'transfer', 'lab')
  const front = go(s, 'ticket', 'visit')
  const visit = go(next(next(next(next(front)))), 'give')
  deny(visit, 'outpatient', 'transfer', 'fill')
  const carry = go(visit, 'transfer', 'lab')
  const folder = go(visit, 'collect')
  for (const action of ['ticket', 'attach'])
    deny(Object.assign({ ...folder }, { job: { id: 1 } }), 'outpatient', action, 'lab')
  const later = go(folder, 'attach', 'lab')
  const separate = go(go(folder, 'ticket', 'lab'), 'pin', 'request')
  assert.deepEqual(copy(carry), copy(later))
  assert.deepEqual(copy(carry), copy(separate))
  assert.equal(carry.l.cash, visit.l.cash)
  assert.equal(carry.t, visit.t)
  assert.equal(required(carry.outpatientShift).paper, 'request')
  deny(carry, 'outpatient', 'pay', 'mobile')
  deny(carry, 'outpatient', 'transfer', 'lab')
  const result = go(next(next(next(next(carry)))), 'give')
  const review = go(result, 'transfer', 'review')
  assert.equal(required(review.outpatientShift).paper, 'report')
  const checked = play(s, 'checkup', 'take').s
  const notes = go(go(checked, 'ticket', 'visit'), 'pin', 'notes')
  const old = go(go(checked, 'ticket', 'visit'), 'pin', 'report')
  assert.ok(O.topics(notes).some((l) => l.key === 'rest'))
  assert.deepEqual(
    O.topics(old).map((l) => l.key),
    Conditioning.items(Clinic.reports(checked)[0]).map((l) => l.key)
  )
  const seen = play(s, 'checkup', 'visit').s
  const amount = Clinic.quote(seen, 'lab').price
  const thin = copy(seen)
  assert.ok(
    Ledger.post(thin.l, 'other', '过冬物资', required(amount) * 100 - thin.l.cash - 1, thin.t, 0, 'mobile')
  )
  if (required(thin.l.notes) > thin.l.cash) thin.l.notes = 0
  assert.ok(W.validSave(thin))
  assert.match(deny(thin, 'checkup', 'lab'), /不够/)
  let counter = next(next(go(thin, 'ticket', 'lab')))
  deny(counter, 'outpatient', 'pay', 'paper')
  const cut = Clinic.lines(counter).find((l) => l.selected)
  counter = go(counter, 'drop', required(cut).key)
  assert(cut != null)
  assert.equal(Clinic.quote(counter, 'lab').price, required(amount) - cut.price)
  const reduced = next(counter)
  assert.equal(thin.l.cash - reduced.l.cash, (required(amount) - cut.price) * 100)
  const late = copy(s)
  late.t = W.end - W.D + 20 * W.H
  late.lastMeal = late.lastRest = late.t
  Supply.tick(late)
  assert.match(deny(late, 'outpatient', 'ticket', 'take'), /挂号/)
  const finalDay = copy(s)
  finalDay.t = W.end - W.D + 10 * W.H
  finalDay.lastMeal = finalDay.lastRest = finalDay.t
  Supply.tick(finalDay)
  const last = play(finalDay, 'checkup', 'take')
  assert.ok(!last.error)
  assert.equal(Clinic.reports(last.s)[0].t, last.s.t)
  assert.ok(W.validSave(last.s))
}
{
  const s = patient(2)
  assert.equal(required(required(Places.directions(s, '附近的宠物医院在哪里？')).places)[0], 'vet-2')
  assert.equal(required(required(Places.directions(s, '白塔医院在哪里？')).places)[0], 'clinic-19')
  assert.equal(required(Places.get('clinic-9')).go, 'nav:outpatient')
  deny(s, 'outpatient', 'ticket', 'visit')
  deny(patient(19), 'outpatient', 'ticket', 'constructor')
  deny(Object.assign(patient(3), { job: { id: 1 } }), 'outpatient', 'ticket', 'visit')
  const cold = copy(s)
  cold.t = required(Benefits.status(cold).next) + 10 * W.H
  cold.lastMeal = cold.lastRest = cold.t
  Object.assign(cold, { frost: { ...cold.frost, load: 64, at: cold.t } })
  Supply.tick(cold)
  const rescued = step(cold, 'care', 'clinic')
  assert.equal(cold.l.cash - rescued.l.cash, 18600)
  assert.equal(rescued.t - cold.t, 105 * 60)
  assert(!rescued.outpatientShift)
}
console.log(
  'Three outpatient halls, calls, interrupted payment, validated envelopes, recovery, dates and nearby clinics passed.'
)

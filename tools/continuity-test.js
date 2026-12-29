'use strict'
const { through } = require('./follow-route.js')

const assert = require('node:assert/strict')
for (const k of ['cargo', 'power', 'ledger', 'incidents', 'world']) require('../game/' + k + '.js')
const { W, Winter, Ledger, Dispatch, Frost } = globalThis
const { D, H } = W
const copy = (v) => JSON.parse(JSON.stringify(v))
const read = (s) => W.restore(copy(s))
const ui = Object.fromEntries(['row', 'label', 'line', 'note'].map((k) => [k, (...v) => v.join('|')]))
const act = (s, ...cmd) => {
  const r = require('./camp-driver.js').play(s, ...cmd)
  assert.equal(r.error, undefined, [W.when(s.t), ...cmd, r.error].join(' '))
  assert.ok(W.validSave(copy(r.s)), cmd.join('/'))
  assert.deepEqual(read(r.s), copy(r.s), cmd.join('/'))
  return r.s
}
const refused = (s, ...cmd) => {
  const r = W.step(s, ...cmd)
  assert.ok(r.error, cmd.join('/'))
  assert.equal(s, r.s)
}

function legacyIce() {
  const s = W.create(2030, 'ice')
  delete s.pressureTable
  delete s.berth
  delete s.l.notes
  delete s.l.bill
  delete s.l.entries[0].notes
  delete s.l.entries[0].channel
  s.history = s.history.slice(1)
  s.heat = 1
  s.meals = 2
  return s
}

function boundaries() {
  for (let seed = 0; seed < 11; seed++) {
    const city = act(W.create(seed), 'leave')
    const { first, last } = Winter.windows(city)
    const end = (last - 1) * D + 6 * H
    const start = (first - 10) * D + 18 * H
    for (const [t, want] of [
      [start - 60, false],
      [start, true],
      [start + 60, true],
      [end - 46 * 60, true],
      [end - 45 * 60, false],
      [end, false],
    ]) {
      const fresh = { ...city, t }
      assert.equal(W.winter(read(fresh)).transfer, false)
      const old = copy(fresh)
      delete old.pressureTable
      const converted = read(old)
      assert.deepEqual(read(converted), converted)
      assert.ok(Winter.valid(converted))
      assert.equal(W.winter(converted).transfer, want)
      assert.equal(W.winter({ ...converted, t: start + H }).transfer, want)
      assert.equal(W.winter({ ...converted, t: end }).transfer, false)
      assert.equal(
        W.winter(read({ ...converted, t: Math.max(start + H, t) })).transfer,
        want && t < end - 45 * 60
      )
    }
  }
  for (const s of [W.create(), W.create(2030, 'ice'), W.begin(15)]) {
    assert.deepEqual(read(s), copy(s))
    assert.ok(!W.winter(s).transfer)
  }
  const regular = W.create(2030, 'ice')
  delete regular.pressureTable
  const restored = read(regular)
  assert.deepEqual(restored.berth, regular.berth)
  const released = read(act(restored, 'winter', 'release'))
  assert.equal(W.winter(released).transfer, false)
  const early = W.create()
  delete early.pressureTable
  const inCity = act(read(early), 'leave')
  inCity.t = 63 * D
  assert.equal(W.winter(read(inCity)).transfer, false)
  const expired = legacyIce()
  expired.mode = 'end'
  assert.equal(W.winter(read(expired)).transfer, false)
}

function incoming() {
  const old = legacyIce()
  const s = read(old)
  assert.ok(W.validSave(s))
  assert.ok(W.winter(s).transfer)
  assert.deepEqual(read(s), s)
  for (const k of ['history', 't', 'items', 'heat', 'meals', 'p', 'trail']) assert.deepEqual(old[k], s[k])
  for (const k of ['pending', 'entries', 'cash', 'debt', 'contract', 'remainder'])
    assert.deepEqual(old.l[k], s.l[k])
  assert.equal(s.l.notes, 0)
  assert.equal(Ledger.nextBill(s.l).due, 71 * D + 6 * H)
  assert.equal(Dispatch.hasAddress(s), false)
  assert.match(Winter.link(s, ui), /补登/)
  assert.match(Winter.view(s, ui), /旧名册/)
  assert.doesNotMatch(Winter.view(s, ui), /审核八天/)
  refused(s, 'winter', 'register')
  return through(act, act(s, 'travel', 8))
}

function signed(s) {
  const q = W.winter(s)
  assert.equal(q.reason, '')
  assert.equal(q.price, 35)
  assert.equal(q.ready, s.t + 45 * 60)
  refused({ ...s, loaded: true }, 'winter', 'register')
  const short = copy(s)
  assert.ok(Ledger.post(short.l, 'debit', '支出', 3499 - short.l.cash, short.t))
  refused(short, 'winter', 'register')
  assert.ok(W.winter(short).transfer)
  const out = act(s, 'winter', 'register')
  assert.equal(out.l.cash, s.l.cash - 3500)
  assert.equal(out.t, q.ready)
  assert.equal(out.berth.paid, 35)
  assert.ok(W.winter(out).open)
  assert.equal(W.winter(out).transfer, false)
  assert.equal(W.sleepPlan(out, 'berth').fee, q.night)
  assert.equal(W.sleepPlan(out, 'berth').peril, false)
  assert.ok(!W.winter({ ...out, loc: 7 }).open)
  refused(out, 'winter', 'register')
  const released = read(act(out, 'winter', 'release'))
  assert.equal(released.l.cash, out.l.cash)
  refused(released, 'winter', 'register')
  assert.equal(W.winter(released).transfer, false)
  assert.ok(!W.validSave({ ...released, oldRegister: s.t }))
  for (const edit of [
    (f) => {
      f.berth.paid++
    },
    (f) => {
      f.berth.ready++
    },
    (f) => {
      f.berth.zone = 7
    },
    (f) => {
      f.l.entries.at(-1).amount++
    },
    (f) => {
      f.pressureTable = W.create(2030).pressureTable
    },
  ]) {
    const bad = copy(out)
    edit(bad)
    assert.equal(W.validSave(bad), false)
  }
  return out
}

function savingsForRoom(s, fee) {
  refused(s, 'sleep', 'berth')
  const funded = copy(s)
  assert.ok(fee > funded.l.cash / 100)
  assert.ok(Ledger.post(funded.l, 'room-fund', '测试补存', fee * 100 - funded.l.cash, funded.t))
  assert.ok(W.validSave(funded))
  return funded
}
function firstNight(start) {
  let s = act(act(start, 'eat', 'meals'), 'permit')
  const local = W.orders(s).find((j) => j.type === 'local' && j.from === s.loc)
  assert.ok(local)
  s = act(act(act(s, 'reserve', local.id), 'load'), 'deliver')
  while (s.bench) s = act(s, 'task', s.bench.task.answer)
  assert.equal(s.mode, 'city')
  while (W.daylight(s) && s.mode === 'city')
    s = Frost.canShelter(s) ? act(s, 'care', 'shelter') : act(s, 'shelter', s.heat ? 'heat' : 'plain')
  assert.equal(s.mode, 'city')
  const dinner = act(s, 'eat', 'meals')
  const fee = Winter.quote(dinner, 'berth').fee
  assert.equal(fee, Math.round(104 * Math.exp(31 / 13)))
  const funded = savingsForRoom(dinner, fee)
  const slept = act(funded, 'sleep', 'berth')
  assert.equal(W.day(slept), 66)
  assert.equal(slept.mode, 'city')
  assert.equal(slept.l.cash, 0)
  assert.equal(Winter.held(slept).paid, fee)
  assert.equal(Winter.held(slept).until, dinner.t + D)
  assert.equal(slept.l.entries.filter((r) => r.label.startsWith('旧册补登')).length, 1)
  assert.deepEqual(slept.l.pending, start.l.pending)
}

function nightShift(s) {
  for (const zone of [2, 7, 8, 10, 14, 19]) {
    const at = copy(s)
    at.t = 64 * D + 21 * H
    at.loc = zone
    const q = W.winter(at)
    assert.equal(q.reason, '')
    assert.equal(q.price, 35)
    const reserved = act(at, 'winter', 'register')
    assert.equal(reserved.l.cash, at.l.cash - 3500)
    const funded = savingsForRoom(reserved, q.night)
    const slept = act(funded, 'sleep', 'berth')
    assert.equal(slept.l.cash, 0)
    assert.equal(Winter.held(slept).paid, q.night)
    assert.equal(Winter.held(slept).until, reserved.t + D)
    assert.equal(slept.mode, 'city')
  }
}

boundaries()
const start = incoming()
firstNight(signed(start))
nightShift(start)
console.log(
  'Continuity · 11 winter windows, six 24-hour rates, D65 legacy credit, real shortfalls and one paid transfer passed.'
)

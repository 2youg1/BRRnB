import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import * as CampDriver from './camp-driver.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { sleepPlan, required, rawStep, restored as restoreState, jsonCopy } from './service.ts'

const { W } = runtime
const { Winter, Ledger, Dispatch, Frost } = runtime
const { D, H } = W
const copy = jsonCopy
const read = (s: WorldState) => restoreState(copy(s))
const line = (...v: unknown[]) => v.join('|')
const ui = { row: line, label: line, line, note: line }
const act = (s: WorldState, ...cmd: WorldCommand) => {
  const r = CampDriver.play(s, ...cmd)
  assert.equal(r.error, undefined, [W.when(s.t), JSON.stringify(cmd), r.error].join(' '))
  assert.ok(W.validSave(copy(r.s)), JSON.stringify(cmd))
  assert.deepEqual(read(r.s), copy(r.s), JSON.stringify(cmd))
  return r.s
}
const refused = (s: WorldState, ...cmd: unknown[]) => {
  const r = rawStep(s, ...cmd)
  assert.ok(r.error, JSON.stringify(cmd))
  assert.equal(s, r.s)
}

function legacyIce() {
  const s = W.create(2030, 'ice')
  Reflect.deleteProperty(s, 'pressureTable')
  delete s.berth
  delete s.l.notes
  delete s.l.bill
  Reflect.deleteProperty(s.l.entries[0], 'notes')
  Reflect.deleteProperty(s.l.entries[0], 'channel')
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
    ] as const) {
      const fresh = { ...city, t }
      assert.equal(W.winter(read(fresh)).transfer, false)
      const old = copy(fresh)
      Reflect.deleteProperty(old, 'pressureTable')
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
  Reflect.deleteProperty(regular, 'pressureTable')
  const restored = read(regular)
  assert.deepEqual(restored.berth, regular.berth)
  const released = read(act(restored, 'winter', 'release'))
  assert.equal(W.winter(released).transfer, false)
  const early = W.create()
  Reflect.deleteProperty(early, 'pressureTable')
  const inCity = act(read(early), 'leave')
  inCity.t = 63 * D
  assert.equal(W.winter(read(inCity)).transfer, false)
  const expired = legacyIce()
  expired.mode = 'end'
  const expiredWindow = Reflect.apply(W.winter, undefined, [W.restore(copy(expired))]) as ReturnType<
    typeof W.winter
  >
  assert.equal(expiredWindow.transfer, false)
}

function incoming() {
  const old = legacyIce()
  const s = read(old)
  assert.ok(W.validSave(s))
  assert.ok(W.winter(s).transfer)
  assert.deepEqual(read(s), s)
  for (const k of ['history', 't', 'items', 'heat', 'meals', 'p', 'trail'] as const)
    assert.deepEqual(old[k], s[k])
  for (const k of ['pending', 'entries', 'cash', 'debt', 'contract', 'remainder'] as const)
    assert.deepEqual(old.l[k], s.l[k])
  assert.equal(s.l.notes, 0)
  assert.equal(required(Ledger.nextBill(s.l)).due, 71 * D + 6 * H)
  assert.equal(Dispatch.hasAddress(s), false)
  assert.match(Winter.link(s, ui), /补登/)
  assert.match(Winter.view(s, ui), /旧名册/)
  assert.doesNotMatch(Winter.view(s, ui), /审核八天/)
  refused(s, 'winter', 'register')
  return through(act, act(s, 'travel', 8))
}

function signed(s: WorldState) {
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
  assert.equal(required(out.berth).paid, 35)
  assert.ok(W.winter(out).open)
  assert.equal(W.winter(out).transfer, false)
  assert.equal(sleepPlan(out, 'berth').fee, q.night)
  assert.equal(sleepPlan(out, 'berth').peril, false)
  assert.ok(!W.winter({ ...out, loc: 7 }).open)
  refused(out, 'winter', 'register')
  const released = read(act(out, 'winter', 'release'))
  assert.equal(released.l.cash, out.l.cash)
  refused(released, 'winter', 'register')
  assert.equal(W.winter(released).transfer, false)
  assert.ok(!W.validSave({ ...released, oldRegister: s.t }))
  for (const edit of [
    (f: WorldState) => {
      required(f.berth).paid++
    },
    (f: WorldState) => {
      required(f.berth).ready++
    },
    (f: WorldState) => {
      required(f.berth).zone = 7
    },
    (f: WorldState) => {
      const e = required(f.l.entries.at(-1))
      Reflect.set(e, 'amount', e.amount + 1)
    },
    (f: WorldState) => {
      f.pressureTable = W.create(2030).pressureTable
    },
  ]) {
    const bad = copy(out)
    edit(bad)
    assert.equal(W.validSave(bad), false)
  }
  return out
}

function savingsForRoom(s: WorldState, fee: number) {
  refused(s, 'sleep', 'berth')
  const funded = copy(s)
  assert.ok(fee > funded.l.cash / 100)
  assert.ok(Ledger.post(funded.l, 'room-fund', '测试补存', fee * 100 - funded.l.cash, funded.t))
  assert.ok(W.validSave(funded))
  return funded
}
function firstNight(start: WorldState) {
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
  assert.equal(required(Winter.held(slept)).paid, fee)
  assert.equal(required(Winter.held(slept)).until, dinner.t + D)
  assert.equal(slept.l.entries.filter((r) => r.label.startsWith('旧册补登')).length, 1)
  assert.deepEqual(slept.l.pending, start.l.pending)
}

function nightShift(s: WorldState) {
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
    assert.equal(required(Winter.held(slept)).paid, q.night)
    assert.equal(required(Winter.held(slept)).until, reserved.t + D)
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

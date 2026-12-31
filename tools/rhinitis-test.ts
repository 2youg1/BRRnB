import { required } from './service.ts'
import { restored as restoreSave } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as outpatientService from './outpatient-service.ts'
import { jsonCopy as clone } from './service.ts'
import type { WorldState as State } from '../src/core'
const { Benefits, Clinic } = runtime
const { W } = runtime
const { Rhinitis: R, Supply } = runtime
const { D, H } = W
const conditions = W.weather(W.create())
const api = { weather: () => ({ ...conditions, feel: -19, gust: 9 }), note() {} }
function base(seed = 2030): State {
  const s = W.step(W.create(seed), 'leave').s
  s.t = R.onset(s)
  s.lastMeal = s.lastRest = s.t
  Supply.tick(s)
  return s
}
function step(s: State, key: string) {
  const snapshot = clone(s)
  const r = outpatientService.play(s, 'rhinitis', key)
  assert.equal(r.error, undefined, key)
  assert.ok(!r.s.failure && R.valid(r.s) && W.validSave(clone(r.s)))
  assert.deepEqual(clone(s), snapshot)
  assert.deepEqual(clone(outpatientService.play(restoreSave(snapshot), 'rhinitis', key).s), clone(r.s))
  return r.s
}
function refused(s: State, key: string) {
  const r = W.step(s, 'rhinitis', key)
  assert.ok(r.error)
  assert.deepEqual(clone(s), clone(r.s))
  assert.deepEqual(r.events, [])
}
function start() {
  const s = base()
  R.tick(s, api)
  return step(step(s, 'unfold'), 'pocket')
}
function scene() {
  const days = new Set()
  for (let seed = 2030; seed < 2040; seed++) {
    const s = base(seed)
    days.add(W.day(s))
    s.t--
    R.tick(s, api)
    assert.equal(s.rhinitis, undefined)
    s.t++
    const notes: string[] = []
    const notice = { ...api, note: (_: State, title: string) => notes.push(title) }
    R.tick(s, notice)
    R.tick(s, notice)
    assert.equal(notes.length, 1)
    assert.ok(R.pending(s))
    for (const flag of ['journey', 'cooking', 'bench', 'shift', 'loaded', 'asleep'])
      assert.ok(!R.pending({ ...s, [flag]: true }))
    assert.ok(!R.pending(Object.assign({ ...s }, { vendor: { shift: true } })))
    refused(s, 'pocket')
    const unfolded = step(s, 'unfold')
    assert.ok(R.pending(unfolded))
    refused(unfolded, 'unfold')
    const result = step(unfolded, 'pocket')
    assert.equal(result.t, s.t)
    assert.ok(!R.pending(result))
    refused(result, 'pocket')
  }
  assert.deepEqual([...days].sort(), [7, 8])
  const migrated = base()
  migrated.t += 4 * D
  R.tick(migrated, api)
  assert.ok(R.valid(migrated) && !R.pending(migrated))
  assert.ok(migrated.rhinitis != null)
  assert.ok(migrated.rhinitis.burden < 20)
}
function knowledge() {
  const s = start()
  refused(s, 'plan')
  assert.ok(!R.known(s))
  const before = base()
  R.learn(before)
  R.tick(before, api)
  assert.ok(before.rhinitis != null)
  assert.ok(before.rhinitis.learned)
  R.learn(s)
  assert.ok(R.known(s))
  const planned = step(s, 'plan')
  assert.equal(planned.t, s.t + 28 * 60)
  assert.ok(planned.rhinitis != null)
  assert.equal(planned.rhinitis.plan, planned.t + 7 * D)
  assert.equal(planned.l.cash, s.l.cash)
  refused(planned, 'plan')
  const book = start()
  book.pages = { r03: book.t }
  assert.ok(R.known(book))
  const read = step(book, 'plan')
  assert.ok(read.rhinitis != null)
  assert.equal(read.rhinitis.plan, planned.rhinitis.plan)
  read.rhinitis.plan = read.t + 12 * H + 1
  refused(read, 'plan')
  read.rhinitis.plan--
  assert.ok(required(step(read, 'plan').rhinitis).learned)
  refused(Object.assign({ ...book }, { job: { id: 1 } }), 'plan')
}
function visits() {
  for (const [loc, cost] of [
    [19, 68],
    [9, 46],
    [3, 238],
  ]) {
    const s = start()
    s.loc = loc
    assert.match(required(R.clinic(s)).reason, /挂号/)
    refused(s, 'visit')
    const c = R.clinic(s)
    assert.ok(c != null)
    assert.equal(c.public, loc !== 3)
    assert.equal(c.cost, required(Clinic.site(s)).nose)
    assert.equal(c.min, required(Clinic.site(s)).noseMin)
    s.t += H * 4
    assert.equal(required(R.clinic(s)).reason, '')
    const busy = Object.assign({ ...s }, { job: { id: 1 } })
    assert.equal(required(R.clinic(busy)).reason, required(Clinic.site(busy)).noseIssue)
    assert.match(required(R.clinic(busy)).reason, /还没交/)
    refused(busy, 'visit')
    const result = step(s, 'visit')
    assert.equal(s.l.cash - result.l.cash, cost * 100)
    assert.equal(result.t, s.t + c.min * 60)
    assert.ok(result.rhinitis != null)
    assert.equal(result.rhinitis.consult, result.t + 30 * D)
    assert.equal(result.rhinitis.visits, 1)
    assert.ok(s.rhinitis != null)
    assert.ok(result.rhinitis.burden < s.rhinitis.burden)
    assert.ok(!result.warming)
    refused(result, 'visit')
    R.learn(result)
    refused(result, 'plan')
    result.rhinitis.consult = result.t + 3 * D
    assert.ok(!required(R.clinic(result)).reason)
    const t = Math.floor(s.t / D) * D + 60 * (c.close - c.min)
    assert.equal(required(R.clinic({ ...s, t })).reason, '')
    assert.match(required(R.clinic({ ...s, t: t + 60 })).reason, /挂号/)
    assert.match(required(R.clinic({ ...s, l: { ...s.l, cash: cost * 100 - 1 } })).reason, /不够/)
    const missed = { ...s, t: 31 * D + 10 * H }
    assert.ok(Benefits.reason(missed))
    if (required(c).public) {
      assert.equal(required(R.clinic(missed)).reason, Benefits.reason(missed))
      refused(missed, 'visit')
    } else {
      assert.equal(required(R.clinic(missed)).reason, '')
      const selfPaid = step(missed, 'visit')
      assert.equal(missed.l.cash - selfPaid.l.cash, cost * 100)
      assert.ok(Benefits.reason(selfPaid))
      assert.ok(selfPaid.rhinitis != null)
      assert.equal(selfPaid.rhinitis.consult, selfPaid.t + 30 * D)
    }
  }
  assert.equal(R.clinic({ ...base(), loc: 0 }), null)
}
function burden() {
  const s = start()
  s.loc = 0
  s.labor = 'outside'
  const stress = (
    extra: { labor?: string; items?: { scarf: true }; odor?: number; metabolism?: { spice: number } } = {}
  ) => R.triggers(Object.assign({ ...s }, extra), api.weather())
  assert.ok(stress().dust)
  assert.ok(stress().stress > stress({ labor: 'inside' }).stress)
  assert.ok(stress().stress > stress({ items: { scarf: true } }).stress)
  assert.ok(stress({ labor: 'drive', odor: 1 }).stress > stress({ labor: 'drive', odor: 0 }).stress)
  assert.ok(stress({ metabolism: { spice: 0.85 } }).stress > stress().stress)
  const planned = clone(s),
    seen = clone(s)
  assert.ok(planned.rhinitis != null)
  planned.rhinitis.plan = s.t + 7 * D
  assert.ok(seen.rhinitis != null)
  seen.rhinitis.consult = s.t + 30 * D
  for (const state of [s, planned, seen]) {
    for (let i = 0; i < 36; i++) {
      state.t += H
      R.tick(state, api)
      const p = clone(state.rhinitis)
      R.tick(state, api)
      assert.deepEqual(state.rhinitis, p)
      assert.ok(R.valid(state))
    }
    assert.equal(R.observe(state)[0].history.length, 12)
    assert.ok(!state.failure)
  }
  assert.ok(s.rhinitis != null)
  assert.ok(
    s.rhinitis.burden > planned.rhinitis.burden &&
      required(planned.rhinitis).burden > required(seen.rhinitis).burden
  )
  assert.ok(R.sleep(s) < R.sleep(seen) && R.drag(s) > R.drag(seen))
  const previous = s.rhinitis.burden
  delete s.labor
  s.asleep = true
  s.lodging = 'hotel'
  s.thirst = 12
  s.t += H
  R.tick(s, api)
  assert.ok(s.thirst > 12 && required(s.rhinitis).burden < previous)
  for (const edit of [
    { scene: 3 },
    { burden: 101 },
    { plan: s.t + 7 * D + 1 },
    { consult: s.t + 33 * D + 1 },
    { record: Array(13).fill(6) },
    { at: 0 },
    { since: s.t + 1 },
  ]) {
    assert.ok(!R.valid({ ...s, rhinitis: { ...s.rhinitis, ...edit } }))
  }
}
scene()
knowledge()
visits()
burden()
console.log(
  'Rhinitis: scene, legacy saves, consultations, eligibility, route planning, weather and work exposure passed.'
)

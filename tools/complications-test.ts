import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as WaterpostService from './waterpost-service.ts'
import * as SeasonBot from './season-bot.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { required, restored as restoreState, jsonCopy } from './service.ts'

const { Supply } = runtime

const { W } = runtime
const { Complications: C, Workload } = runtime
const { H, D } = W
const copy = jsonCopy
const rig = (mask = 15, extra: object = {}) => {
  const t = 4 * D
  return {
    mode: 'city' as const,
    t,
    lastRest: t,
    lastMeal: t,
    empty: mask & 1 ? 9 : 0,
    thirst: mask & 1 ? 75 : 0,
    chill: mask & 2 ? 67 : 0,
    physio: { debt: mask & 4 ? 52 : 0 },
    workload: { back: mask & 8 ? 53 : 0 },
    schedule: [],
    history: [] as WorldState['history'],
    ...extra,
  }
}
const note = (s: WorldState, title: string, text: string) => s.history.push({ at: s.t, title, text })
type Rig = ReturnType<typeof rig> &
  Partial<Pick<WorldState, 'failure' | 'ending' | 'complications' | 'sleepQuality' | 'asleep'>>
function hours(s: Rig, n: number) {
  for (let i = 0; i < n && !s.failure; i++) {
    s.t += H
    s.lastRest = s.lastMeal = s.t
    Reflect.apply(C.tick, undefined, [s, { note }])
    assert.ok(Reflect.apply(C.valid, undefined, [s]), JSON.stringify(s.complications))
  }
  return s
}
for (let mask = 0; mask < 15; mask++) {
  const s = hours(rig(mask), 240)
  assert.ok(!s.failure)
  assert.ok((s.complications?.risk || 0) <= 28)
}
const symptom = (variant: number) => ({
  key: '4-spill',
  at: 4 * D,
  until: 7 * D,
  major: true,
  type: 'spill',
  variant,
})
for (const condition of [
  { schedule: [symptom(0)] },
  { rhinitis: { burden: 100 } },
  { frost: { bite: 90, seen: false } },
  { frost: { pernio: 90 } },
  { metabolism: { crampAt: 4 * D, crampEnd: 5 * D } },
]) {
  const lone = hours(rig(0, condition), 120)
  assert.equal(lone.complications, undefined)
  assert.equal(lone.failure, undefined)
}
for (const condition of [
  { rhinitis: { burden: 100 } },
  { schedule: [symptom(1)] },
  { schedule: [symptom(2)] },
  { schedule: [symptom(0)], cleared: ['4-spill'] },
  { frost: { bite: 60, seen: true } },
]) {
  const s = hours(rig(7, condition), 120)
  assert.equal(s.failure, undefined)
}
for (const extra of [
  {},
  { workload: { back: 0 }, frost: { bite: 51 } },
  { workload: { back: 0 }, schedule: [symptom(0)] },
  { workload: { hand: 45 }, thirst: 0 },
  { empty: 0 },
]) {
  const s = hours(rig(15, extra), 48)
  assert.ok(!s.failure)
  const when = copy(s)
  Reflect.apply(C.tick, undefined, [s, { note }])
  assert.deepEqual(s, when)
  const t = hours(s, 24)
  assert.deepEqual(hours(when, 24), t)
  assert.equal(t.ending, 'health')
  assert.ok(t.failure)
  assert.ok(t.t - required(t.complications).first >= 2 * D)
  assert.ok(t.t - required(t.complications).alarm >= 12 * H)
  assert.equal(t.history.length, 5)
  assert.equal((Reflect.apply(C.observe, undefined, [t]) as ReturnType<typeof C.observe>)[0].level, 4)
  console.log(
    'Overlap hours',
    t.t / H - 96,
    'warnings at',
    t.history.slice(0, -1).map((v) => v.at / H - 96)
  )
}
const rescue = hours(rig(), 45)
assert.ok(Reflect.apply(C.alert, undefined, [rescue]))
const rest = hours({ ...copy(rescue), asleep: true, sleepQuality: 0.96, chill: 0, thirst: 0, empty: 0 }, 9)
assert.ok(required(rest.complications).risk < required(rescue.complications).risk)
assert.ok(required(rest.complications).risk > 0)
assert.ok(!hours(rest, 50).complications)
const shield = hours(Object.assign(copy(rescue), { inside: true }), 50)
assert.ok(!shield.failure)
const acute = { ...copy(rescue), failure: '在先', ending: 'cold', t: rescue.t + H }
const old = copy(acute)
Reflect.apply(C.tick, undefined, [acute, { note }])
assert.deepEqual(acute, old)
assert.ok(Reflect.apply(C.valid, undefined, [{ t: 0 }]))
for (const change of [
  { risk: 101 },
  { risk: -1 },
  { risk: NaN },
  { at: rescue.t + H },
  { at: 3 },
  { visit: '0' },
  { alarm: -1 },
  { alarm: 0 },
  { noted: 5 },
  { first: -2 },
]) {
  assert.ok(
    !Reflect.apply(C.valid, undefined, [{ ...rescue, complications: { ...rescue.complications, ...change } }])
  )
}
function step(s: WorldState, ...args: WorldCommand) {
  const q = WaterpostService.play(s, ...args)
  assert.ok(!q.error, JSON.stringify(args) + ' ' + q.error)
  assert.ok(W.validSave(q.s), 'unrestorable ' + JSON.stringify(args))
  return q.s
}
const city = step(W.create(2030), 'leave')
const morning = 5 * D + 6 * H
function strained(start: WorldState) {
  const strain = Object.assign(copy(start), {
    t: morning,
    lastRest: morning - H,
    lastMeal: morning - 13 * H,
    chill: 95,
    thirst: 82,
    frost: {
      at: morning,
      bite: 58,
      numb: 0,
      load: 0,
      seen: false,
      damp: 0,
      flare: 0,
      pernio: 0,
    },
  })
  required(strain.physio).debt = 36
  strain.items.scarf = true
  Supply.tick(strain)
  assert.ok(W.validSave(strain))
  assert.equal(strain.complications, undefined)
  return strain
}
function unattended(s: WorldState, stop = morning + 54 * H) {
  for (let i = 0; i < 25 && s.mode === 'city' && s.t < stop; i++)
    s = step(s, 'wait', s.t + 3 * H <= stop ? 180 : Math.min(60, (stop - s.t) / 60))
  return s
}
const collapse = unattended(strained(city))
assert.equal(collapse.ending, 'fatigue')
assert.ok(required(collapse.complications).risk < 100)
assert.equal(required(collapse.complications).at, collapse.t - H)
const strain = strained(step(W.create(2032), 'leave'))
const unprotected = copy(strain)
delete unprotected.items.scarf
const frostFirst = unattended(unprotected)
assert.equal(frostFirst.ending, 'frost')
assert.ok(required(frostFirst.complications).risk < 100)
const neglected = unattended(strain)
assert.equal(neglected.ending, 'health')
assert.equal(neglected.t, collapse.t)
assert.equal(required(neglected.complications).risk, 100)
assert.ok(neglected.t - required(neglected.complications).first >= 2 * D)
assert.ok(neglected.t - required(neglected.complications).alarm >= 12 * H)
assert.ok(neglected.t - morning >= 2 * D)
const saved = step(strain, 'care', 'shelter')
assert.equal(strain.l.cash, saved.l.cash)
assert.ok(required(saved.frost).seen)
const paired = unattended(saved, neglected.t)
assert.equal(paired.t, neglected.t)
assert.equal(paired.mode, 'city')
assert.ok(!C.alert(paired))
assert.notEqual(unattended(paired).ending, 'health')
console.log('World, unattended hours without initial complication', (neglected.t - morning) / H)
const fixture = () => {
  const t = 5 * D + 11 * H
  const q = {
    ...copy(city),
    t,
    empty: 3,
    lastRest: t - 23 * H,
    lastMeal: t - 16 * H,
    chill: 90,
    thirst: 91,
    workload: { ...Workload.create(), back: 57, at: t, last: t },
    complications: { at: t, first: t - 50 * H, alarm: t - 14 * H, risk: 99, visit: -1, noted: 4 },
  }
  Supply.tick(q)
  assert.ok(W.validSave(q))
  return q
}
const original = fixture()
assert.equal(C.panel(city, { row: () => assert.fail() }), '')
assert.ok(W.step(city, 'care', 'consult').error)
assert.equal(step(original, 'wait', 60).ending, 'health')
assert.equal(step(restoreState(copy(original)), 'wait', 60).failure, step(original, 'wait', 60).failure)
const warm = step(step(original, 'care', 'warm'), 'care', 'snack')
assert.equal(step(warm, 'wait', 60).mode, 'city')
for (const action of ['water', 'warm', 'snack']) {
  const q = step({ ...fixture(), t: original.t + 59 * 60 }, 'care', action)
  assert.equal(q.mode, 'city')
  assert.ok(!Object.hasOwn(q, 'warming'))
}
assert.ok(W.step(original, 'care', 'consult').error)
assert.ok(C.panel(original, { row: (k) => k }).includes('nav:checkup'))
const clinic = copy(original)
C.treat(clinic, { note })
assert.ok(clinic.complications.risk < original.complications.risk)
const held = copy(clinic)
C.treat(clinic, { note })
assert.deepEqual(held, clinic)
const failed = fixture()
failed.p.charge = 0
failed.l.notes = 0
const before = copy(failed)
assert.ok(W.step(failed, 'care', 'consult').error)
assert.deepEqual(failed, before)
const frost = fixture()
Reflect.set(frost, 'frost', {
  at: frost.t,
  load: 62,
  numb: 63,
  bite: 52,
  damp: 0,
  pernio: 0,
  flare: 0,
  seen: false,
})
assert.ok(W.step(frost, 'care', 'consult').error)
const front = step(frost, 'care', 'shelter')
assert.ok(required(front.frost).seen)
assert.ok(required(front.complications).risk < 84)
const sick = copy(frost)
sick.t = 65 * D
sick.lastMeal = sick.t - H
sick.lastRest = sick.t - H
required(sick.frost).at = sick.t
sick.complications.at = sick.t
Supply.tick(sick)
assert.ok(W.step(sick, 'care', 'shelter').error)
const privateAid = step(sick, 'care', 'clinic')
assert.ok(required(privateAid.frost).seen && required(privateAid.complications).risk < 72)
assert.ok(!W.validSave({ ...original, complications: { ...original.complications, at: 3 } }))
console.log(
  'Complications: 15 exclusions, 5 cumulative paths, grace, save, clinic, cash, shelter, unpaid services and recovery passed'
)
if (process.argv.includes('--season')) {
  const { simulate } = SeasonBot
  for (const seed of [2030, 2031, 2032]) {
    let peak = 0
    const r = simulate(seed, 'prepared', {
      trace: (s) => {
        peak = Math.max(peak, s.complications?.risk || 0)
      },
    })
    console.log(seed, r.finished, r.work, r.cash, peak)
    assert.ok(r.valid && r.finished && !r.failure)
    assert.equal(r.commands['care consult'] || 0, 0)
  }
}

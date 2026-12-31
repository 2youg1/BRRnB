import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { jsonCopy as copy } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'

const { W } = runtime
const { Workload: B, Tasks } = runtime
function make() {
  const sample: Pick<State, 't' | 'workload' | 'items' | 'eaten' | 'thermalReserve'> = {
    t: 8 * W.H,
    workload: B.create(),
    items: {},
    eaten: [],
    thermalReserve: 1,
  }
  return sample as State
}
const keys = ['back', 'hand', 'focus'] as const
const notes: [string, string][] = []
function run(
  s: State & { rush?: boolean },
  h: number,
  job: number | 'sleep' | 'drive' | 'lift' | 'commute' | 'rest',
  parts = 1
) {
  const travel = job === 'commute'
  for (let i = 0; i < h; i++) {
    s.asleep = job === 'sleep'
    const active = job !== 'sleep' && job !== 'rest'
    if (active) {
      const kind = Number.isInteger(job) ? 'trade' : job
      Object.assign(s, {
        bench: { job: { kind, zone: job }, command: s.rush ? 'clockout' : 'clockin', a: s.rush ? 1 : 0 },
      })
      s.labor = job === 'drive' || travel ? 'drive' : job === 'lift' ? 'outside' : 'inside'
    }
    for (let n = 0; n < parts; n++) {
      s.t += W.H / parts
      if (active) B.log(s, 60 / parts, travel ? 'travelMinutes' : 'workMinutes')
      B.tick(s, { note: (s, title, text) => notes.push([title, text]) })
    }
    delete s.bench
    delete s.labor
    delete s.asleep
    assert.ok(B.valid(s))
  }
  return s
}
function comparisons() {
  const a = run(make(), 5, 6),
    b = run(make(), 5, 6, 4)
  for (const k of keys) assert.ok(Math.abs(required(a.workload)[k] - required(b.workload)[k]) < 1e-9)
  const old = copy(a)
  B.tick(a)
  assert.deepEqual(copy(a), old)
  run(a, 1, 'rest')
  run(old, 1, 'sleep')
  for (const k of keys)
    assert.ok(required(a.workload)[k] > required(old.workload)[k] && required(old.workload)[k] > 0)
  const drive = run(make(), 4, 'drive').workload
  const commute = run(make(), 4, 'commute').workload
  const light = run(Object.assign(make(), { job: { count: 1 } }), 1, 'lift').workload
  const heavy = run(Object.assign(make(), { job: { count: 4 } }), 1, 'lift').workload
  assert.ok(drive != null)
  assert.ok(drive.focus > drive.back && required(drive).back > required(drive).hand)
  assert.ok(heavy != null)
  assert.ok(light != null)
  assert.ok(heavy.back > light.back && required(heavy).hand > required(light).hand)
  assert.ok(heavy.back > heavy.focus)
  assert.ok(keys.every((k) => required(drive)[k] > required(commute)[k]))
  const routine = run(make(), 5, 11).workload
  const fast = run({ ...make(), rush: true }, 5, 11).workload
  const chilled = run({ ...make(), chill: 72 }, 5, 11).workload
  const numb = run(Object.assign(make(), { frost: { numb: 80 } }), 5, 11).workload
  assert.ok(numb != null)
  assert.ok(routine != null)
  assert.ok(numb.hand > routine.hand && required(numb).back === required(routine).back)
  const food = runtime.Metabolism
  try {
    Object.assign(runtime, { Metabolism: { strain: () => 0.7 } })
    const poor = run(make(), 5, 11).workload
    assert.ok(poor != null)
    assert.ok(routine != null)
    assert.ok(poor.hand > routine.hand && required(poor).focus > required(routine).focus)
  } finally {
    if (food) Object.assign(runtime, { Metabolism: food })
    else Reflect.deleteProperty(runtime, 'Metabolism')
  }
  const hungry = run({ ...make(), empty: 28 }, 5, 11).workload
  const short = run(Object.assign(make(), { physio: { debt: 55 } }), 5, 11).workload
  assert.ok(
    keys.every((k) => required(routine)[k] < required(fast)[k] && required(routine)[k] < required(hungry)[k])
  )
  assert.ok(chilled != null)
  assert.ok(chilled.hand > routine.hand && required(short).focus > required(routine).focus)
  const moving = run(make(), 8, 11)
  const stagger = run(run(run(make(), 4, 11), 2, 'rest'), 4, 11)
  assert.ok(stagger.workload != null)
  assert.ok(moving.workload != null)
  assert.ok(stagger.workload.hand < moving.workload.hand)
  assert.ok(B.penalty(moving, 11) > B.penalty(make(), 11))
  assert.ok(B.penalty(moving, 11) <= 15)
}
function schedule(days: number[]) {
  const s = make()
  for (let d = 0; d < 6; d++) {
    const active = days.includes(d)
    if (active) run(s, 5, 6)
    run(s, active ? 11 : 16, 'rest')
    run(s, 8, 'sleep')
  }
  return s
}
function cycle() {
  const packed = schedule([3, 4, 5]),
    spaced = schedule([1, 3, 5])
  assert.equal(packed.t, spaced.t)
  assert.ok(keys.every((k) => required(packed.workload)[k] > required(spaced.workload)[k]))
  assert.ok(B.sensation(packed))
  assert.ok(!B.permitted(spaced, 6))
  const heavy = run(packed, 1, 6)
  assert.ok(B.permitted(heavy, 6))
  assert.ok(!B.permitted(heavy, 12))
  assert.ok(notes.length)
  const before = copy(heavy)
  const rows = B.observe(heavy)
  const tips = /少搬|费腰|反复装配|试试|好好睡|更快|引导或值班/
  assert.doesNotMatch(B.sensation(heavy), tips)
  for (const [, text] of notes) assert.doesNotMatch(text, tips)
  assert.deepEqual(B.observe(heavy, 0), [])
  assert.deepEqual(B.observe(heavy, 1), [])
  const pro = B.observe(heavy, 2)
  assert.doesNotMatch(JSON.stringify(pro), tips)
  assert.ok(pro.every((r) => Number.isFinite(r.score) && r.reading && r.detail))
  assert.deepEqual(rows, B.observe(heavy, 3))
  assert.match(JSON.stringify(rows), tips)
  assert.doesNotMatch(JSON.stringify(B.observe(make(), 3)), tips)
  for (const [i, row] of pro.entries()) {
    assert.ok(heavy.workload != null)
    assert.equal(rows[i].score, heavy.workload[keys[i]])
    assert.equal(rows[i].score, row.score)
    assert.equal(rows[i].level, row.level)
    assert.equal(rows[i].reading, row.reading)
  }
  assert.equal(rows.length, 3)
  for (const row of rows)
    assert.ok(row.level >= 0 && row.level <= 4 && row.reading && row.detail && row.name && !('value' in row))
  assert.deepEqual(copy(heavy), before)
  const recovery = run(run(copy(heavy), 16, 'rest'), 8, 'sleep')
  assert.equal(B.permitted(recovery, 6), '')
  assert.ok(recovery.workload != null)
  assert.ok(recovery.workload.hand > 0)
  const history = { ...make(), workDays: Array.from({ length: 99 }, (_, i) => i + 1) }
  assert.equal(B.permitted(history, 6), '')
  assert.ok(Reflect.apply(B.valid, null, [{}]))
  for (const invalid of [
    { warn: 9 },
    { last: -1 },
    { used: 61 },
    { at: 128 },
    { hand: -2 },
    { focus: Infinity },
    { back: NaN },
  ]) {
    assert.ok(!B.valid({ ...heavy, workload: { ...required(heavy.workload), ...invalid } }))
  }
}
function actual() {
  const act = (s: State, ...args: Command) => {
    const r = W.step(s, ...args)
    assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
    assert.ok(W.validSave(r.s))
    return r.s
  }
  let s = act(W.create(2030), 'leave')
  delete s.workload
  assert.ok(W.validSave(s))
  s = act(s, 'clockin', 0)
  const answer = () =>
    required(s.bench).task.items.findIndex((_, i) => required(Tasks.grade(required(s.bench).task, i)).ok)
  s = act(s, 'task', answer())
  assert.ok(s.workload != null)
  assert.ok(s.workload.focus > 0 && required(s.workload).hand > 0)
  const ready = copy(s)
  s = act(s, 'clockout', 0)
  while (s.bench) s = act(s, 'task', answer())
  assert.ok(ready.workload != null)
  assert.ok(s.workload != null)
  assert.ok(s.workload.hand > ready.workload.hand)
  assert.ok(s.workload.hand > s.workload.back)
  assert.equal(s.workload.last, s.t)
  const signed = act(ready, 'clockout', 1)
  s = signed
  required(s.workload).hand = 100
  assert.ok(B.permitted(s, 0))
  while (s.bench) s = act(s, 'task', answer())
  assert.equal(s.shift, null)
  assert.equal(s.punches.length, 1)
}
comparisons()
cycle()
actual()
console.log(
  'Workload · Carrying, hand strain, focus, overtime, food, cold, sleep, shift spacing, paid work and recovery passed.'
)

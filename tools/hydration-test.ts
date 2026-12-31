import { required } from './service.ts'
import { jsonCopy as clone, rawStep, restored } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as useWaterpostService from './waterpost-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Places } = runtime

const water = runtime.Hydration
const { W } = runtime
const { Metabolism: M, Provisions: P } = runtime
const rest = { base: 95, cold: 0 }
function step(s: State, ...args: Command) {
  const r = useWaterpostService.play(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify([W.when(s.t), ...args, r.error]))
  assert.equal(r.s.failure, '')
  assert.ok(W.validSave(clone(r.s)))
  return r.s
}
const city = () => step(step(W.create(2030), 'take', 'cup'), 'leave')
function rejected(s: State, ...args: unknown[]) {
  if (args[0] === 'care' && args[1] === 'water' && !water.gate(s, 5)) {
    const r = rawStep(s, ...args)
    assert.ifError(r.error)
    const entry = r.s
    assert.ok(W.validSave(clone(entry)))
    assert.equal(entry.t, s.t)
    assert.equal(required(entry.waterpostShift).stage, 'tap')
    const filled = step(step(entry, 'waterpost', 'place', 'warm'), 'waterpost', 'pour', '330')
    assert.deepEqual(filled.hydration, s.hydration)
    return rejected(filled, 'waterpost', 'serve')
  }
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.match(required(r.error), /缓一阵/)
  assert.deepEqual(r.events, [])
  assert.deepEqual(r.s, before)
  assert.deepEqual(s, before)
}
function validation() {
  assert.equal(water, runtime.Hydration)
  const old = city()
  delete old.hydration
  old.thirst = 84
  const frozen = structuredClone(old)
  assert.ok(W.validSave(old))
  assert.equal(water.strain(old), 0)
  assert.equal(water.fullness(old), 0)
  assert.equal(water.gate(old, 330), '')
  assert.deepEqual(old, frozen)
  const migrated = step(old, 'care', 'water')
  assert.ok(required(migrated.thirst) > 50 && required(migrated.thirst) < 60)
  assert.ok(required(migrated.hydration).gap > 700 && required(migrated.hydration).gap < 800)
  assert.ok(water.strain(migrated) < 0.02)
  const resumed = step(restored(clone(migrated)), 'wait', 60)
  const control = step(migrated, 'wait', 60)
  assert.deepEqual(resumed.hydration, control.hydration)
  assert.equal(resumed.thirst, control.thirst)
  for (const key of ['thirst', 'gap', 'pending', 'recent', 'load']) {
    for (const bad of [NaN, Infinity, null, '0', key === 'gap' ? -451 : -1, 5001]) {
      const s = clone(migrated)
      if (key === 'thirst') Object.assign(s, { thirst: bad })
      else Object.assign(required(s.hydration), { [key]: bad })
      assert.ok(!water.valid(s), key)
      assert.ok(!W.validSave(s), key)
    }
  }
  for (const hydration of [null, [], {}, 'wrong']) assert.ok(!W.validSave({ ...migrated, hydration }))
  for (const ml of [0, -1, NaN, Infinity, 1500]) {
    const before = structuredClone(migrated)
    assert.throws(() => M.sip(migrated, ml))
    assert.deepEqual(migrated, before)
  }
}

function capacity() {
  let s = city()
  const start = s.t
  for (let i = 0; i < 3; i++) s = step(s, 'care', 'water')
  assert.equal(required(M.chart(s).at(-1)).water, 990)
  assert.equal(required(s.metabolism).stomach, 0)
  assert.ok(water.fullness(s) > 300 && water.fullness(s) <= 420)
  for (let i = 0; i < 24; i++) rejected(s, 'care', 'water')
  const rested = step(s, 'wait', 30)
  assert.ok(water.fullness(rested) < water.fullness(s))
  assert.equal(water.gate(rested, 330), '')
  for (let i = 0; i < 3; i++) {
    rejected(s, 'care', 'water')
    s = step(step(s, 'wait', 30), 'care', 'water')
  }
  assert.equal(s.t - start, 2 * W.H)
  assert.equal(required(M.chart(s).at(-1)).water, 1980)
  assert.equal(s.thirst, 0)
  const edge: Pick<State, 't' | 'thirst'> = { thirst: 90, t: W.D - 60 }
  const clockEdge = edge as State
  M.sip(clockEdge, 500)
  assert.equal(water.gate(edge, 500), '')
  M.sip(clockEdge, 500)
  assert.ok(water.gate(edge, 1))
  assert.equal(water.fullness(edge), 420)
  edge.t += 120
  M.advance(clockEdge, 120)
  assert.ok(water.gate(edge, 330))
  assert.deepEqual(
    M.chart(clockEdge).map((r) => r.water),
    [1000, 0]
  )
  edge.t += W.H
  M.advance(clockEdge, W.H)
  M.sip(clockEdge, 330)
  assert.deepEqual(
    M.chart(clockEdge).map((r) => r.water),
    [1000, 330]
  )
  const full = city()
  P.receive(full, required(P.item('v03')), 1)
  P.receive(full, required(P.item('d41')), 1)
  const one = step(full, 'ration', 'v03', 'eat')
  const two = step(one, 'ration', 'v03', 'eat')
  assert.equal(water.intake(one), 500)
  assert.equal(water.intake(two), 1000)
  assert.equal(required(M.chart(two).at(-1)).water, 1000)
  assert.equal(P.payload(full) - P.payload(two), 1000)
  for (const id of ['v03', 'd41']) rejected(two, 'ration', id, 'eat')
  rejected(two, 'care', 'water')
  const done = step(step(two, 'wait', 60), 'ration', 'v03', 'eat')
  assert.equal(P.qty(done, 'v03'), 0)
  assert.equal(required(M.chart(done).at(-1)).water, 1500)
  const shake = step(full, 'ration', 'd41', 'eat')
  assert.equal(water.intake(shake), 240)
  assert.equal(required(M.chart(shake).at(-1)).water, 240)
  assert.ok(required(shake.hydration).recent > 200 && required(shake.hydration).recent < 240)
}
type WaterState = Parameters<typeof water.take>[0]
function absorption() {
  const a: WaterState = { t: 0, thirst: 80 },
    b = clone(a),
    c = clone(a)
  water.take(a, 300)
  water.take(b, 300, false, 0)
  water.take(c, 300, true)
  assert.equal(a.thirst, b.thirst)
  assert.ok(required(c.thirst) > required(a.thirst))
  assert.equal(required(a.hydration).gap, 720)
  assert.equal(required(a.hydration).pending, 300)
  assert.equal(water.fullness(b), 0)
  assert.equal(water.fullness(a), water.fullness(c))
  for (const s of [a, b, c]) water.advance(s, 1, rest)
  assert.equal(required(a.hydration).gap, required(b.hydration).gap)
  assert.ok(required(a.hydration).gap < 600 && required(c.hydration).gap > required(a.hydration).gap)
  const d = clone(a)
  water.loss(d, 230)
  assert.equal(required(d.hydration).gap - required(a.hydration).gap, 230)
  assert.equal(d.thirst, a.thirst)
  const batched = clone(a),
    split = clone(a)
  water.advance(batched, 8, rest)
  for (let i = 0; i < 32; i++) water.advance(split, 0.25, rest)
  assert.deepEqual(batched, split)
  const clear: WaterState = { t: 0, thirst: 0 },
    loaded: WaterState = { t: 0, thirst: 0 }
  water.take(loaded, 1000)
  for (const s of [clear, loaded]) water.advance(s, 24, rest)
  assert.ok(required(loaded.hydration).gap > 0 && required(loaded.hydration).gap < required(clear.hydration).gap)
  assert.ok(required(clear.hydration).gap - required(loaded.hydration).gap < 450)
  const rate = (cost: typeof rest, metabolism?: Partial<NonNullable<WaterState['metabolism']>>) => {
    const s: WaterState = { t: 0, metabolism: metabolism ? { salt: 0, protein: 0, ...metabolism } : undefined }
    water.advance(s, 8, cost)
    return required(s.hydration).gap
  }
  assert.ok(rate(rest) < rate(rest, { protein: 155 }))
  assert.ok(rate(rest) < rate(rest, { salt: 5550 }))
  assert.ok(rate(rest) < rate({ base: 164, cold: 0 }))
  assert.ok(rate({ base: 240, cold: 0 }) < rate({ base: 240, cold: 44 }))
}
function season(role: string | null, threshold = 40, food = 650, fixed = 0) {
  const s: WaterState & { failure?: string; thirst: number } = {
    t: 0,
    thirst: 0,
    metabolism: { salt: 2200, protein: 68 },
  }
  let cups = 0,
    total = 0,
    warnings = 0
  const days = []
  for (let day = 1; day <= 100; day++) {
    for (let t = 0; t < 24; t++) {
      s.t = ((day - 1) * 24 + t) * W.H
      Object.assign(s, { labor: t >= 2 && t < 10 ? role : null })
      s.asleep = t >= 16
      if ([0, 6, 12].includes(t)) water.take(s, food / 3, false, 0)
      if (!s.asleep && (fixed ? t % 4 === 0 : s.thirst >= threshold)) {
        const cup = fixed ? (fixed - food) / 4 : 330
        assert.equal(water.gate(s, cup), '')
        water.take(s, cup)
        if (day > 10) cups++
      }
      const base = s.asleep ? 68 : s.labor === 'outside' ? 240 : s.labor === 'inside' ? 164 : 95
      water.advance(s, 1, { base, cold: 0 })
      water.tick(s)
      assert.ok(water.valid(s))
      if (day > 10) total += water.strain(s)
      if (day > 10 && !s.asleep && s.thirst >= 90) warnings++
    }
    days.push(water.strain(s))
  }
  return { cups: cups / 90, mean: total / (90 * 24), warnings, days, s }
}
function seasons() {
  const early = season(null),
    late = season(null, 88)
  const shift = season('outside'),
    delayed = season('outside', 88)
  const dry = season(null, 40, 70)
  const low = season(null, 40, 54, 714)
  const rich = season('outside', 40, 600, 2400)
  assert.ok(early.cups > 1.5 && early.cups < 3)
  assert.ok(shift.cups > early.cups + 1 && shift.cups < 5)
  assert.ok(dry.cups > early.cups + 1.2)
  assert.ok(early.mean < 0.1 && late.mean > 0.25)
  assert.ok(shift.mean < 0.1 && delayed.mean > 0.35)
  assert.equal(early.warnings + shift.warnings, 0)
  assert.ok(late.warnings > 0 && delayed.warnings > late.warnings)
  assert.ok(low.days[0] < 0.15 && low.days[4] > 0.85 && low.mean > 0.95)
  assert.equal(low.s.failure, undefined)
  assert.ok(rich.mean < 0.02)
  const weak = city(),
    fit = clone(weak)
  weak.hydration = low.s.hydration
  weak.thirst = fit.thirst = 10
  assert.ok(M.strain(weak) > M.strain(fit))
  assert.ok(M.restore(weak) < M.restore(fit))
  assert.ok(M.slower(weak) > M.slower(fit))
  assert.equal(M.thermal(weak), M.thermal(fit))
  for (const s of [weak, fit]) {
    s.t += W.H
    M.advance(s, W.H)
  }
  assert.ok(required(weak.metabolism).stool > required(fit.metabolism).stool)
  const sick = clone(low.s)
  const before = water.strain(sick)
  water.take(sick, 330)
  assert.equal(water.strain(sick), before)
  assert.ok(sick.thirst < 80)
  for (let t = 0; t < 48; t++) {
    if (t > 0 && t % 24 < 16 && t % 2 === 0) {
      assert.equal(water.gate(sick, 330), '')
      water.take(sick, 330)
    }
    water.advance(sick, 1, rest)
  }
  assert.ok(water.strain(sick) < 0.1)
  console.log(
    '100-day cup actions and mean load after day 10',
    [early, late, shift, delayed, dry, low, rich].map((r) => [+r.cups.toFixed(2), +r.mean.toFixed(3)])
  )
}
validation()
capacity()
absorption()
seasons()
console.log('Hydration, meal water, repeated cups, work, recovery, rollover and save validation passed.')

function drinkingDay(cups: number) {
  const s = { t: 0, thirst: 0 }
  let visits = 0
  for (let tick = 0; tick < 96; tick++) {
    s.t = tick * 900
    if (tick % 4 === 0) water.tick(s)
    const due = (n: number) => Math.floor(((n - 20) * cups) / 64)
    if (tick >= 20 && tick < 84 && due(tick) !== due(tick - 1)) {
      assert.equal(water.gate(s, 330), '')
      water.take(s, 330)
    }
    water.advance(s, 0.25, rest)
    if (water.urge(s) >= 75) {
      water.relieve(s)
      visits++
    }
  }
  assert.equal(water.intake(s), cups * 330)
  const carry = water.urge(s)
  s.t = W.D
  assert.equal(water.intake(s), 0)
  assert.equal(water.urge(s), carry)
  assert.ok(water.valid(s))
  return { visits, parched: water.parched(s) }
}
for (const n of [5, 6]) assert.deepEqual(drinkingDay(n), { visits: 2, parched: false })
for (const n of [10, 12, 14, 16]) assert.deepEqual(drinkingDay(n), { visits: 4, parched: false })
for (const n of [0, 2]) assert.deepEqual(drinkingDay(n), { visits: 0, parched: true })
const onShift = city()
required(onShift.hydration).urge = 99
const started = step(onShift, 'clockin', '0')
assert.equal(water.urge(started), 99)
const worked = step(started, 'task', required(started.bench).task.answer)
assert.equal(water.urge(worked), 0)
assert.equal(worked.l.cash, started.l.cash)
const pub = { ...onShift, loc: 2, t: 18 * W.H, lastMeal: 18 * W.H }
const ready = step(pub, 'bar', 'take')
assert.ok(required(ready.parking).employer.endsWith('/bar'))
assert.ok(ready.history.some((e) => e.title === '当班临时车位'))
assert.ok(water.urge(step(ready, 'bar', 'quit')) >= 99)
const measured = step(ready, 'bar', 'gauge', 'gin.5')
assert.equal(water.urge(measured), 0)
assert.equal(water.urge(step(measured, 'bar', 'pour', 'gin.5')), 0)
for (const [loc] of W.zones.entries()) {
  const s = { ...onShift, loc, t: 11 * W.H - 120 + loc }
  const next = step(s, 'care', 'toilet')
  assert.equal(next.t - s.t, 300)
  assert.equal(next.l.cash, s.l.cash - 200)
  assert.equal(water.urge(next), 0)
  assert.equal(required(Places.get('toilet-' + loc)).zone, loc)
  assert.deepEqual(required(Places.directions(s, '本区公厕在哪？')).places, ['toilet-' + loc])
}
const paper = clone(onShift)
P.receive(paper, required(P.item('d21')), 1)
const done = step(paper, 'ration', 'd21', 'care')
assert.equal(water.urge(done), 0)
assert.equal(done.l.cash, paper.l.cash - 200)
const broke = step(W.create(2030, 'start', false, { savings: 0, months: 0 }), 'leave')
required(broke.hydration).urge = 100
for (const s of [broke, started, { ...onShift, loaded: true }]) {
  const old = structuredClone(s)
  const r = W.step(s, 'care', 'toilet')
  assert.ok(r.error)
  assert.equal(r.s, s)
  assert.deepEqual(s, old)
}
const legacy = city()
delete required(legacy.hydration).urge
assert.ok(W.validSave(legacy))
assert.equal(water.urge(legacy), 0)
const thirsty = step(legacy, 'wait', 60)
assert.ok(required(thirsty.thirst) > required(legacy.thirst) && water.urge(thirsty) > 0)
for (const fields of [
  { urge: 101 },
  { urge: -1 },
  { urge: null },
  { filtering: '8' },
  { filtering: -1 },
  { drinks: false },
  { drinks: { day: 1, ml: 1 } },
  { drinks: { day: 0, ml: -1 } },
  { drinks: { day: 0, ml: '400' } },
])
  assert.ok(!W.validSave({ ...onShift, hydration: { ...onShift.hydration, ...fields } }))
console.log('全天饮水量、尿意跨日、工间免费如厕、24 区自费清零、秒级时刻与旧档通过')

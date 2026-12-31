import { required } from './service.ts'
import { sleepPlan } from './service.ts'
import { runtime } from './game.ts'
import { launder } from './play-service.ts'
import assert from 'node:assert/strict'
import followRouteDriver from './follow-route.ts'
import { jsonCopy as clone } from './service.ts'
import { rawStep } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { Ledger, Repose } = runtime

const Thermal = runtime.Thermal
const { W } = runtime
const integrated = process.argv.includes('--integrated')
const clear = { low: -18, sky: '晴', storm: false }
const storm = { low: -18, sky: '冻雨', storm: true }
const bare = { t: 0, odor: 0, items: {} }
const start = { odor: 0, items: { curtain: true }, t: 8 * W.H }
const hung = { ...start, curtain: { hung: true, damp: 0 } }
const night = (s: Parameters<typeof Thermal.plan>[0], weather = clear, wake = 600, kind = 'park') =>
  Thermal.plan(s, kind, weather, wake)

assert.equal(runtime.Thermal, Thermal)
assert.deepEqual(night(bare), { bonus: 0, late: 0, text: '', next: null })
assert.deepEqual(night({ ...bare, curtain: hung.curtain }), night(bare))
assert.deepEqual(night(start), { bonus: 0, late: 0, text: '', next: { hung: false, damp: 0 } })
assert.equal(Thermal.action(start, 'toggle', clear).min, 10)
assert.deepEqual(Thermal.action(start, 'toggle', clear).next, hung.curtain)
assert.equal(Thermal.info({ ...start, curtain: { hung: true, damp: 999 } }).damp, 4)
assert.equal(Thermal.info({ ...start, curtain: { hung: true, damp: -1 } }).damp, 0)

let s = clone(hung)
const days = []
for (let i = 0; i < 6; i++) {
  const before = clone(s)
  const plan = night(s)
  assert.deepEqual(night(clone(s)), plan)
  assert.deepEqual(s, before)
  assert.ok(plan.next != null)
  days.push([plan.bonus, plan.late, plan.next.damp])
  s = { ...s, curtain: plan.next }
}
assert.deepEqual(days, [
  [4, 0, 1],
  [3, 0, 2],
  [2, 0, 3],
  [1, 15, 4],
  [0, 30, 4],
  [0, 30, 4],
])
assert.equal(required(night(hung, storm, 119).next).damp, 0)
assert.equal(required(night(hung, storm, 120).next).damp, 1)
assert.equal(required(night(hung, storm, 359).next).damp, 1)
assert.equal(required(night(hung, storm, 360).next).damp, 2)
assert.equal(required(night(hung, { ...clear, low: 0 }).next).damp, 1)
assert.equal(required(night(hung, { ...clear, low: 1 }).next).damp, 0)
assert.equal(required(night({ ...hung, odor: 1 }).next).damp, 2)
assert.equal(required(night({ ...hung, odor: 1 }, storm).next).damp, 2)
assert.equal(required(night({ ...hung, odor: 2 }).next).damp, 1)
assert.deepEqual(night(hung, clear, 600, 'heat'), night(hung))
assert.deepEqual(night(hung, clear, 600, 'rough'), night(hung))
assert.deepEqual(night(s, storm, 600, 'hotel'), { bonus: 0, late: 0, text: '', next: s.curtain })
assert.deepEqual(night(s, storm, 0), { bonus: 0, late: 0, text: '', next: s.curtain })

const folded = { ...s, curtain: required(Thermal.action(s, 'toggle', clear).next) }
assert.deepEqual(night(folded), { bonus: 0, late: 0, text: '', next: folded.curtain })
assert.deepEqual(Thermal.action(folded, 'toggle', clear).next, s.curtain)
for (const [state, cmd] of [
  [bare, 'toggle'],
  [start, 'dry'],
  [start, 'service'],
  [s, 'unknown'],
  [{ ...s, t: 8 * W.H - 1 }, 'dry'],
  [{ ...s, t: 16 * W.H }, 'dry'],
] as const) {
  const rejected = Thermal.action(state, cmd, clear)
  assert.ok(rejected.error)
  assert.deepEqual([rejected.next, rejected.min, rejected.fee], [null, 0, 0])
}
for (const [cmd, weather, min, fee, damp] of [
  ['dry', clear, 60, 0, 1],
  ['dry', { ...clear, sky: '多云' }, 90, 0, 2],
  ['dry', { ...clear, sky: '小雪' }, 90, 0, 3],
  ['dry', storm, 90, 0, 3],
  ['service', storm, 20, 18, 0],
] as const) {
  for (const state of [s, folded]) {
    const before = clone(state)
    const result = Thermal.action({ ...state, t: W.D + 16 * W.H - 1 }, cmd, weather)
    assert.equal(result.error, '')
    assert.ok(result.next != null)
    assert.deepEqual([result.min, result.fee, result.next.damp], [min, fee, damp])
    assert.ok(state.curtain != null)
    assert.equal(result.next.hung, state.curtain.hung)
    assert.deepEqual(state, before)
  }
}

const seeds = [2030, 7, 21, 2024, 12345, 3100, 3101, 3102, 3103, 3104]
const cohorts = [
  { attire: 'jacket', expected: [428, 428, 231, 230], peril: [83, 83, 79, 79] },
  { attire: 'quilted', expected: [331, 331, 143, 143], peril: [79, 79, 79, 79] },
].map((group) => ({ ...group, cold: [0, 0, 0, 0], danger: [0, 0, 0, 0], severe: 0 }))
function traceNight(state: State, kind: string) {
  const calls: { at: number; seconds: number; comfort: number }[] = []
  const real = runtime.Exposure
  try {
    Object.assign(runtime, {
      Exposure: {
        ...real,
        integrate(...[v, api, seconds]: Parameters<typeof real.integrate>) {
          calls.push({ at: v.t, seconds, comfort: required(v.bedComfort) })
          return real.integrate(v, api, seconds)
        },
      },
    })
    const q = sleepPlan(state, kind)
    assert.ok(calls.length > 0)
    assert.equal(q.comfort, Math.min(...calls.map((v) => v.comfort)))
    assert.equal(calls[0].at - calls[0].seconds, state.t)
    if (required(calls.at(-1)).at < state.t + q.estimate * 60) assert.ok(q.peril)
    return { ...q, calls }
  } finally {
    Object.assign(runtime, { Exposure: real })
  }
}
let comparable = 0
let longer = 0
let nights = 0
for (const seed of seeds) {
  const base = W.create(seed)
  for (const group of cohorts)
    for (let day = 0; day < 99; day++) {
      const t = day * W.D + 20 * W.H
      const state: State = {
        ...base,
        t,
        started: t,
        lastMeal: t,
        lastRest: t - 14 * W.H,
        mode: 'city',
        loc: 2,
        items: { jacket: true },
        attire: group.attire,
        bed: 'bag',
        heat: 2,
        schedule: [],
      }
      const fitted = { ...state, items: { jacket: true, curtain: true }, curtain: hung.curtain }
      const parked = traceNight(state, 'park')
      const heated = traceNight(state, 'heat')
      const dry = traceNight(fitted, 'park')
      const both = traceNight(fitted, 'heat')
      const wish = Repose.drive(state).wish
      const bonus = night(fitted, W.forecast(state), parked.estimate).bonus
      assert.equal(bonus, 4)
      assert.equal(parked.low, heated.low)
      assert.equal(heated.heat, 1)
      assert.equal(parked.heat, 0)
      assert.equal(heated.late, 15)
      assert.equal(parked.late, 10)
      assert.ok(Math.abs(heated.comfort - parked.comfort) <= 1)
      assert.equal(state.heat, 2)
      assert.equal(state.packUntil, undefined)
      assert.deepEqual(fitted.curtain, { hung: true, damp: 0 })
      const plans = [parked, heated, dry, both]
      if (parked.low <= -36) group.severe++
      for (const [k, q] of plans.entries()) {
        assert.equal(q.issue, '')
        assert.equal(q.wake, wish)
        assert.equal(q.estimate, wish + q.late)
        assert.equal(q.fee, parked.fee)
        assert.equal(q.heat, k % 2)
        assert.equal(q.low, parked.low)
        assert.equal(q.cold, q.comfort < -6)
        if (q.peril) assert.ok(q.cold)
        if (parked.low <= -36) assert.ok(q.cold && q.peril)
        if (q.cold) group.cold[k]++
        if (q.peril) group.danger[k]++
      }
      for (const [bare, covered] of [
        [parked, dry],
        [heated, both],
      ]) {
        assert.ok(covered.calls.length >= bare.calls.length)
        for (const [i, a] of bare.calls.entries()) {
          const b = covered.calls[i]
          assert.equal(a.at, b.at)
          assert.equal(a.seconds, b.seconds)
          assert.ok(Math.abs(b.comfort - a.comfort - bonus) < 1e-6)
          comparable++
        }
        if (covered.calls.length === bare.calls.length)
          assert.ok(Math.abs(covered.comfort - bare.comfort - bonus) < 1e-6)
        else {
          assert.ok(bare.peril)
          longer++
        }
        if (covered.cold) assert.ok(bare.cold)
      }
      nights++
    }
}
assert.equal(nights, 1980)
assert.ok(longer > 0)
console.log(
  'Curtain bonus checked over',
  comparable,
  'matching intervals;',
  longer,
  'pairs had different stopping times.'
)
for (const { attire, cold, danger, expected, peril, severe } of cohorts) {
  assert.deepEqual(cold, expected)
  assert.deepEqual(danger, peril)
  assert.equal(severe, 79)
  assert.ok(cold[2] < cold[0] && cold[3] < cold[1])
  console.log(attire, '990 nights, cold and danger counts for bare, preheated, dry curtain, both:', cold, danger)
}
console.log('Curtain checks passed for replay, accumulation, delayed effects, indoor stays and recovery.')

function act(state: State, ...cmd: Command) {
  const result = followRouteDriver(state, ...cmd)
  assert.equal(result.error, undefined, JSON.stringify([W.when(state.t), ...cmd, result.error]))
  return result.s
}

function reject(state: State, ...cmd: unknown[]) {
  const before = clone(state)
  const result = rawStep(state, ...cmd)
  assert.ok(result.error)
  assert.deepEqual(result.s, before)
  assert.deepEqual(state, before)
}

function market() {
  const oldTown = { ...act(W.create(7), 'leave'), loc: 2 }
  reject(oldTown, 'curtain', 'toggle')
  const bought = act(oldTown, 'buy', 'curtain')
  assert.equal(oldTown.l.cash - bought.l.cash, 9600)
  assert.equal(Thermal.info(bought).owned, true)
  assert.equal(Thermal.info(bought).hung, false)
  reject(bought, 'buy', 'curtain')
  reject(bought, 'laundry', 'use', 'curtain')
  const ready = act(bought, 'curtain', 'toggle')
  assert.equal(ready.t - bought.t, 600)
  assert.deepEqual(ready.curtain, hung.curtain)
  const morning = { ...ready, t: 10 * W.H + 25 * 60, curtain: { hung: true, damp: 4 } }
  const paid = launder(morning, 'curtain')
  const free = act(clone(morning), 'curtain', 'dry')
  assert.equal(W.clock(paid.t), '10:45')
  assert.equal(W.clock(free.t), '11:25')
  assert.equal(paid.l.cash, morning.l.cash - 1800)
  assert.equal(free.l.cash, morning.l.cash)
  assert.ok(paid.curtain != null)
  assert.equal(paid.curtain.damp, 0)
  assert.ok(free.curtain != null)
  assert.equal(free.curtain.damp, 1)
  const job = W.orders(paid).find((j) => j.type === 'clean')
  assert.ok(job != null)
  assert.ok(act(act(paid, 'reserve', job.id), 'load').loaded)
  reject(free, 'reserve', job.id)
  reject(paid, 'laundry', 'use', 'curtain')
  reject({ ...morning, loc: 0 }, 'laundry', 'use', 'curtain')
  reject({ ...morning, t: 19 * W.H }, 'laundry', 'use', 'curtain')
  const ice = W.create(2030, 'ice')
  ice.items.curtain = true
  ice.curtain = morning.curtain
  reject(ice, 'laundry', 'use', 'curtain')
  const poor = clone(morning)
  assert.ok(poor.l.notes != null)
  assert.ok(Ledger.post(poor.l, 'cash-test', '此前开销', 1799 - poor.l.cash, poor.t, -poor.l.notes, 'mix'))
  reject(poor, 'laundry', 'use', 'curtain')
}

function overnight() {
  const base: State = { ...act(W.create(2030), 'leave'), t: 20 * W.H, loc: 2, bed: 'bag', heat: 1 }
  const ready = { ...base, items: { curtain: true }, curtain: { hung: true, damp: 3 } }
  const before = clone(ready)
  const plan = sleepPlan(ready, 'park')
  assert.deepEqual(plan, sleepPlan(ready, 'park'))
  assert.deepEqual(ready, before)
  const ordinary = act(base, 'sleep', 'park')
  const damp = act(ready, 'sleep', 'park')
  assert.deepEqual(act(clone(ready), 'sleep', 'park'), damp)
  assert.equal(damp.t - ordinary.t, 15 * 60)
  assert.ok(damp.curtain != null)
  assert.equal(damp.curtain.damp, 4)
  assert.equal(damp.l.cash, ordinary.l.cash)
  const hot = act(ready, 'sleep', 'heat')
  assert.equal(hot.heat, 0)
  assert.ok(hot.curtain != null)
  assert.equal(hot.curtain.damp, 4)
  const room = act(ready, 'sleep', 'hotel')
  assert.deepEqual(room.curtain, ready.curtain)
  assert.equal(room.t, act(base, 'sleep', 'hotel').t)
}

if (integrated) {
  market()
  overnight()
  console.log('Integrated checks passed for the 11:00 registration window, overnight timing and saved state.')
}

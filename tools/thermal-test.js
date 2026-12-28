'use strict'

const assert = require('node:assert/strict')
const Thermal = require('../game/thermal.js')
for (const file of ['power', 'cargo', 'ledger', 'incidents', 'world']) require('../game/' + file + '.js')
const { W } = globalThis
const integrated = process.argv.includes('--integrated')
const clear = { low: -18, sky: '晴', storm: false }
const storm = { low: -18, sky: '冻雨', storm: true }
const clone = (x) => JSON.parse(JSON.stringify(x))
const start = { items: { curtain: true }, t: 8 * W.H }
const hung = { ...start, curtain: { hung: true, damp: 0 } }
const night = (s, weather = clear, wake = 600, kind = 'park') => Thermal.plan(s, kind, weather, wake)

assert.equal(globalThis.Thermal, Thermal)
assert.deepEqual(night({}), { bonus: 0, late: 0, text: '', next: null })
assert.deepEqual(night({ curtain: hung.curtain }), night({}))
assert.deepEqual(night(start), { bonus: 0, late: 0, text: '', next: { hung: false, damp: 0 } })
assert.equal(Thermal.action(start, 'toggle', clear).min, 10)
assert.deepEqual(Thermal.action(start, 'toggle', clear).next, hung.curtain)
assert.equal(Thermal.info({ items: start.items, curtain: { hung: true, damp: 999 } }).damp, 4)
assert.equal(Thermal.info({ items: start.items, curtain: { hung: true, damp: -1 } }).damp, 0)

let s = clone(hung)
const days = []
for (let i = 0; i < 6; i++) {
  const before = clone(s)
  const plan = night(s)
  assert.deepEqual(night(clone(s)), plan)
  assert.deepEqual(s, before)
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
assert.equal(night(hung, storm, 119).next.damp, 0)
assert.equal(night(hung, storm, 120).next.damp, 1)
assert.equal(night(hung, storm, 359).next.damp, 1)
assert.equal(night(hung, storm, 360).next.damp, 2)
assert.equal(night(hung, { ...clear, low: 0 }).next.damp, 1)
assert.equal(night(hung, { ...clear, low: 1 }).next.damp, 0)
assert.equal(night({ ...hung, odor: 1 }).next.damp, 2)
assert.equal(night({ ...hung, odor: 1 }, storm).next.damp, 2)
assert.equal(night({ ...hung, odor: 2 }).next.damp, 1)
assert.deepEqual(night(hung, clear, 600, 'heat'), night(hung))
assert.deepEqual(night(hung, clear, 600, 'rough'), night(hung))
assert.deepEqual(night(s, storm, 600, 'hotel'), { bonus: 0, late: 0, text: '', next: s.curtain })
assert.deepEqual(night(s, storm, 0), { bonus: 0, late: 0, text: '', next: s.curtain })

const folded = { ...s, curtain: Thermal.action(s, 'toggle', clear).next }
assert.deepEqual(night(folded), { bonus: 0, late: 0, text: '', next: folded.curtain })
assert.deepEqual(Thermal.action(folded, 'toggle', clear).next, s.curtain)
for (const [state, cmd] of [
  [{}, 'toggle'],
  [start, 'dry'],
  [start, 'service'],
  [s, 'unknown'],
  [{ ...s, t: 8 * W.H - 1 }, 'dry'],
  [{ ...s, t: 16 * W.H }, 'dry'],
]) {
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
]) {
  for (const state of [s, folded]) {
    const before = clone(state)
    const result = Thermal.action({ ...state, t: W.D + 16 * W.H - 1 }, cmd, weather)
    assert.equal(result.error, '')
    assert.deepEqual([result.min, result.fee, result.next.damp], [min, fee, damp])
    assert.equal(result.next.hung, state.curtain.hung)
    assert.deepEqual(state, before)
  }
}

const seeds = [2030, 7, 21, 2024, 12345, 3100, 3101, 3102, 3103, 3104]
const cohorts = [
  { attire: 'jacket', lining: 4, cold: [0, 0, 0, 0, 0, 0] },
  { attire: 'quilted', lining: 6, cold: [0, 0, 0, 0, 0, 0] },
]
let nights = 0
for (const seed of seeds) {
  const base = W.create(seed)
  for (const { attire, lining, cold } of cohorts)
    for (let day = 0; day < 99; day++) {
      const t = day * W.D + 20 * W.H
      const state = {
        ...base,
        t,
        started: t,
        lastMeal: t,
        lastRest: t - 14 * W.H,
        mode: 'city',
        loc: 2,
        items: { jacket: true },
        attire,
        bed: 'bag',
        heat: 2,
        schedule: [],
      }
      const weather = W.forecast(state)
      const parked = W.sleepPlan(state, 'park')
      const heated = W.sleepPlan(state, 'heat')
      const draft = Math.round(Math.max(0, -parked.low - 23) * 0.31)
      const pack = Math.max(7, 16 - draft)
      const margin = parked.low + 6 + lining - draft
      assert.equal(parked.wake, Repose.drive(state).wish)
      assert.equal(parked.low, heated.low)
      assert.equal(parked.cold, margin < -6)
      assert.equal(heated.cold, margin + pack < -6)
      const fitted = { ...state, items: { jacket: true, curtain: true }, curtain: hung.curtain }
      const bonus = night(fitted, weather, parked.wake).bonus
      if (integrated || weather.low === -38) {
        const withHeat = W.sleepPlan(fitted, 'heat')
        assert.equal(W.sleepPlan(fitted, 'park').cold, margin + bonus < -6)
        assert.equal(withHeat.cold, margin + bonus + pack < -6)
        assert.equal(withHeat.heat, heated.heat)
        assert.equal(withHeat.fee, heated.fee)
        if (parked.low <= -38) {
          assert.equal(heated.cold, true)
          assert.ok(withHeat.cold && Math.abs(withHeat.comfort - heated.comfort - bonus) < 1e-6)
        }
      }
      const changes = [0, bonus - 1, bonus, bonus + 1, 16, 16 + bonus]
      changes.forEach((n, k) => {
        if (margin + n < -6) cold[k]++
      })
      nights++
    }
}
assert.equal(nights, 1980)
for (const { attire, cold } of cohorts) {
  assert.ok(cold.every((n, i) => !i || cold[i - 1] >= n))
  console.log(attire, '990 nights, cold counts for 0, +3, +4, +5, +16, +20 points:', cold)
}
const combined = cohorts[0].cold.map((n, i) => n + cohorts[1].cold[i])
assert.ok(combined.slice(0, 5).every((n, i) => !i || combined[i - 1] > n))
assert.equal(combined[5], seeds.length * cohorts.length * 9)
assert.ok(combined[4] > combined[5])
console.log('Curtain checks passed for replay, accumulation, delayed effects, indoor stays and recovery.')

function act(state, ...cmd) {
  const result = W.step(state, ...cmd)
  assert.equal(result.error, undefined, [W.when(state.t), ...cmd, result.error].join(' '))
  return result.s
}

function reject(state, ...cmd) {
  const before = clone(state)
  const result = W.step(state, ...cmd)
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
  reject(bought, 'curtain', 'service')
  const ready = act(bought, 'curtain', 'toggle')
  assert.equal(ready.t - bought.t, 600)
  assert.deepEqual(ready.curtain, hung.curtain)
  const morning = { ...ready, t: 10 * W.H + 25 * 60, curtain: { hung: true, damp: 4 } }
  const paid = act(morning, 'curtain', 'service')
  const free = act(clone(morning), 'curtain', 'dry')
  assert.equal(W.clock(paid.t), '10:45')
  assert.equal(W.clock(free.t), '11:25')
  assert.equal(paid.l.cash, morning.l.cash - 1800)
  assert.equal(free.l.cash, morning.l.cash)
  assert.equal(paid.curtain.damp, 0)
  assert.equal(free.curtain.damp, 1)
  const job = W.orders(paid).find((j) => j.type === 'clean')
  assert.ok(act(act(paid, 'reserve', job.id), 'load').loaded)
  reject(free, 'reserve', job.id)
  reject(paid, 'curtain', 'service')
  reject({ ...morning, loc: 0 }, 'curtain', 'service')
  reject({ ...morning, t: 19 * W.H }, 'curtain', 'service')
  const ice = W.create(2030, 'ice')
  ice.items.curtain = true
  ice.curtain = morning.curtain
  reject(ice, 'curtain', 'service')
  const poor = clone(morning)
  assert.ok(Ledger.post(poor.l, 'cash-test', '此前开销', 1799 - poor.l.cash, poor.t, -poor.l.notes, 'mix'))
  reject(poor, 'curtain', 'service')
}

function overnight() {
  const base = { ...act(W.create(2030), 'leave'), t: 20 * W.H, loc: 2, bed: 'bag', heat: 1 }
  const ready = { ...base, items: { curtain: true }, curtain: { hung: true, damp: 3 } }
  const before = clone(ready)
  const plan = W.sleepPlan(ready, 'park')
  assert.deepEqual(plan, W.sleepPlan(ready, 'park'))
  assert.deepEqual(ready, before)
  const ordinary = act(base, 'sleep', 'park')
  const damp = act(ready, 'sleep', 'park')
  assert.deepEqual(act(clone(ready), 'sleep', 'park'), damp)
  assert.equal(damp.t - ordinary.t, 15 * 60)
  assert.equal(damp.curtain.damp, 4)
  assert.equal(damp.l.cash, ordinary.l.cash)
  const hot = act(ready, 'sleep', 'heat')
  assert.equal(hot.heat, 0)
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

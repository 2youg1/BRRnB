import { required, rawStep, jsonCopy } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { WorldState as State } from '../src/core'

const { W } = runtime
const start = W.step(W.create(2030, 'easy'), 'leave').s
function act(s: State, k: string, tier: number, days: number) {
  const r = W.step(s, 'subscribe', k, { tier, days })
  assert.equal(r.error, undefined, [k, tier, days, r.error].join('/'))
  assert.ok(W.validSave(jsonCopy(r.s)))
  return r.s
}
function deny(s: State, k: string, tier: unknown, days: unknown) {
  const prior = JSON.stringify(s)
  const r = rawStep(s, 'subscribe', k, { tier, days })
  assert.ok(r.error)
  assert.doesNotMatch(r.error, /undefined|Cannot read|is not a function/)
  assert.equal(JSON.stringify(s), prior)
  assert.equal(JSON.stringify(r.s), prior)
}
let runs = 0
for (const key of Object.keys(W.apps)) {
  const plans = W.plans[key]
  for (const [days, percent] of [
    [7, 100],
    [30, 90],
    [90, 70],
  ]) {
    let user = start
    for (const { price, tier } of plans) {
      const rate = Math.round((price * percent * days) / 7)
      const quote = W.subscription(start, key, tier, days)
      assert.ok(quote != null)
      assert.equal(quote.amount, rate)
      assert.equal(quote.saving, Math.round((price * 100 * days) / 7) - rate)
      const direct = act(start, key, tier, days)
      user = act(user, key, tier, days)
      for (const s of [user, direct]) {
        assert.equal(s.l.cash, start.l.cash - rate)
        assert.equal(W.digital(s), W.digital(start) - rate)
        assert.equal(W.subscriptionTerm(s, key), days)
        assert.equal(s.subs[key].until, start.t + days * W.D)
        assert.equal(W.level(s, key), tier)
        deny(s, key, tier, days)
        const at = { ...s, t: s.subs[key].until }
        assert.equal(W.level(at, key), 0)
        assert.equal(W.level({ ...at, t: at.t - 1 }, key), tier)
        const after = W.step(at, 'subscribe', key, 1).s
        assert.equal(after.subs[key].until, at.t + 7 * W.D)
      }
      runs++
    }
    const paid = act(start, key, 1, days)
    const later = { ...paid, t: start.t + (days * W.D) / 2 }
    const newTier = act(later, key, 3, days)
    assert.equal(newTier.subs[key].until, paid.subs[key].until)
    const elapsed = paid.l.cash - newTier.l.cash
    assert.ok(Math.abs(elapsed - ((plans[2].price - plans[0].price) * percent * days) / 14) <= 1)
    deny(later, key, 2, days === 7 ? 90 : 7)
  }
}
for (const days of [false, '90', NaN, 0, 6, 8, 31, 91, null, {}, []]) deny(start, 'body', 2, days)
for (const k of ['bad', '__proto__', 'hasOwnProperty']) deny(start, k, 2, 30)
for (const t of [0, 4, NaN, '01', true, null, {}]) deny(start, 'body', t, 90)
const tariff: State = { ...start, pressureTable: [{ key: 'tariff', at: 0, until: W.end, permanent: false }] }
if (runtime.Pressures.has(tariff, 'tariff')) {
  for (const d of [7, 30, 90])
    assert.equal(
      required(W.subscription(tariff, 'info', 1, d)).amount -
        required(W.subscription(start, 'info', 1, d)).amount,
      300
    )
}
const low = structuredClone(start)
low.p.charge = 0
deny(low, 'info', 1, 90)
const poor = W.step(W.create(2030, 'start', false, { savings: 680, months: 0 }), 'leave').s
deny(poor, 'jobs', 3, 90)
const bad = act(start, 'jobs', 2, 30)
bad.subs.jobs.days = 31
assert.equal(W.validSave(bad), false)
bad.subs.jobs.days = 7
assert.equal(W.validSave(bad), false)
assert.equal(required(W.subscription({ ...start, t: W.end - W.D }, 'shop', 1, 90)).overhang, 89 * W.D)
console.log(
  'Subscriptions:',
  runs,
  'term/tier combinations; exact cents, pro-rata upgrades, expiry, faulty requests, no overdraft.'
)

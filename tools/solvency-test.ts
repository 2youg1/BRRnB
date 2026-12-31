import { required } from './service.ts'
import { restored as restoreSave } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { jsonCopy as copy } from './service.ts'
import type { WorldState as State } from '../src/core'

const { W } = runtime
const { Solvency: S, Ledger: L, Garage: G, Benefits: B } = runtime
const { D, H } = W
const create = (savings = 0) => W.step(W.create(2030, 'start', false, { savings, months: 0 }), 'leave').s
const api = {
  note(s: State, title: string, text: string) {
    s.history.push({ title, text, at: s.t })
  },
}
const pay = (s: State, amount: number, id = 'correction') => assert.ok(L.post(s.l, id, '柜台补差', amount, s.t))
function wage(s: State, amount: number, advance = 0, due = s.t) {
  assert.ok(L.earn(s.l, 'job-' + s.l.entries.length, '晚班', amount, due, advance))
  L.settle(s.l, s.t)
}
const stamp = (s: State, t: number) => {
  s.t = t
  S.assess(s, api)
  return s
}
const begin = (s: State) => stamp(s, required(B.status(s).next))
const wire = (s: State, k: string) => {
  const restored = restoreSave(copy(s))
  assert.ok(W.validSave(restored), k)
  assert.deepEqual(S.position(restored), S.position(s))
  return restored
}

function rollover() {
  const a = begin(create(700))
  assert.equal(S.position(a).gap, 30000)
  assert.equal(S.position(a).limit, 30000)
  assert.ok(S.freeze(a))
  assert.equal(G.financing(a).limit, 0)
  assert.equal(S.deadline(a), a.t + 31 * D)
  const at = a.t
  for (const i of [1, 7, 14, 21, 28, 30]) {
    stamp(a, at + i * D)
    const n = a.history.length
    const p = S.position(a)
    assert.equal(p.days, i)
    assert.equal(p.late, false)
    assert.equal(p.severe, true)
    stamp(a, a.t)
    assert.equal(a.history.length, n)
    wire(a, 'short ' + i)
  }
  const saved = wire(a, 'checkpoint')
  const last = stamp(saved, at + 31 * D - 1)
  assert.equal(last.failure, '')
  assert.equal(S.position(last).late, false)
  assert.ok(!S.valid({ ...last, shortMark: 7 }))
  assert.ok(!S.valid({ ...last, shortSince: last.t + 1 }))
  assert.ok(!S.valid({ ...last, shortSince: 0 }))
  const paid = copy(last)
  pay(paid, 1)
  S.assess(paid, api)
  assert.equal(S.position(paid).severe, false)
  assert.equal(S.deadline(paid), Infinity)
  assert.equal(S.freeze(paid), '')
  assert.ok(G.financing(paid).limit)
  stamp(paid, at + 31 * D)
  assert.equal(paid.shortSince, paid.t)
  assert.equal(paid.mode, 'city')
  assert.equal(S.position(paid).days, 0)
  stamp(last, at + 31 * D)
  assert.equal(last.mode, 'end')
  assert.equal(last.ending, 'lost')
  assert.ok(S.position(last).late)
  assert.equal(S.position(last).days, 31)
  wire(last, 'lost')
  assert.equal(W.validSave({ ...last, ending: '__proto__' }), false)
  assert.equal(W.validSave({ ...last, ending: 'spring' }), false)
  assert.equal(W.validSave({ ...last, mode: 'city' }), false)
  assert.equal(W.validSave({ ...last, shortSince: -1 }), false)
  const ill = { ...saved, mode: 'end' as const, ending: 'frost', failure: '没有醒来' }
  S.assess(ill, api, true)
  assert.equal(ill.ending, 'frost')
}
function finalDay() {
  for (const delta of [-1, 0, 1]) {
    const s = create(1690)
    s.t = W.end
    wage(s, 100000)
    if (delta) pay(s, delta)
    const q = S.position(s)
    assert.equal(q.civic, 300000)
    assert.equal(q.income, 100000)
    assert.equal(q.cutoff, 31000)
    assert.equal(q.closingGap, 31000 - delta)
    s.mode = 'end'
    S.assess(s, api, true)
    assert.equal(s.ending === 'lost', delta < 0)
    assert.equal(!s.failure, delta >= 0)
    wire(s, 'final ' + delta)
  }
  const x = create(2500)
  x.t = W.end - 1
  wage(x, 50000, 1200, x.t + H)
  assert.equal(S.position(x).closingGap, 0)
  assert.equal(S.position(x).income, 0)
  assert.equal(S.position(x).cutoff, 0)
  S.assess(x, api, true)
  assert.equal(x.failure, '')
  const y = create(0)
  y.t = W.end - 10
  wage(y, 400003, 200000)
  assert.equal(S.position(y).income, 200003)
  assert.equal(S.position(y).cutoff, 62000)
  assert.equal(S.position(y).limit, 46668)
  const z = create(0)
  wage(z, 400003, 200000)
  z.t = W.end - 10
  assert.equal(S.position(z).recent, 0)
  assert.equal(S.position(z).income, 200003)
  assert.equal(S.position(z).limit, 30000)
  assert.equal(S.position(z).cutoff, 62000)
}
function actions() {
  const s = begin(create(0))
  const apiView: Parameters<typeof S.report>[1] = {
    line: (a, b) => a + b,
    row: (a, ...b) => a + b.join(' '),
    note: (v) => v,
    label: (v) => v,
  }
  const copy1 = copy(s)
  const report = S.report(s, apiView)
  assert.deepEqual(copy(s), copy1)
  assert.doesNotMatch(report, /31 天收入线|日均收入|100 天|¥300。|undefined|NaN/)
  assert.match(report, /移交/)
  assert.ok(s.shortSince != null)
  const late = stamp(s, s.shortSince + 10 * H)
  late.loc = 3
  late.lastMeal = late.lastRest = late.t
  const denied = W.step(late, 'borrow', 'desk')
  assert.ok(denied.error != null)
  assert.match(denied.error, /复核/)
  assert.deepEqual(denied.s, late)
  const window = W.step(late, 'teller', 'number', 'loan')
  assert.ok(window.error != null)
  assert.match(window.error, /复核/)
  assert.equal(window.s, late)
  assert.deepEqual(window.events, [])
  const close = stamp(copy(s), S.deadline(s) - 30 * 60)
  close.lastRest = close.lastMeal = close.t
  close.warmUntil = close.t + H
  const end = W.step(close, 'wait', 180)
  assert.equal(end.error, undefined)
  assert.equal(end.s.ending, 'lost')
  assert.equal(end.s.t, S.deadline(s))
  assert.equal(end.s.history.filter((x) => x.title === '未能投递').length, 1)
  wire(end.s, 'elapsed past deadline')
}
rollover()
finalDay()
actions()
console.log(
  'Solvency: unpaid bills, credit freeze, checkpoint recovery, earned advances and one-cent close passed.'
)

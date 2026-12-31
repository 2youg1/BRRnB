import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import play from './play-work.ts'
import { jsonCopy as clone, required } from './service.ts'

const { Ledger } = runtime

const { W } = runtime
const { Trades, Bench, Dispatch, Tasks, Frost } = runtime

function run(step: typeof play, s: State, ...args: WorldCommand) {
  const r = step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.equal(r.s.failure, '')
  assert.ok(W.validSave(clone(r.s)))
  return r.s
}
const act = (s: State, ...args: WorldCommand) => run(play, s, ...args)
const step = (s: State, ...args: WorldCommand) => run(W.step, s, ...args)
const rest = (s: State, n: number) => Array.from({ length: n }).reduce<State>((p) => step(p, 'care', 'rest'), s)
const city = act(W.create(2030), 'leave')
const half = act(city, 'clockin', 0)
const slip = (s: State, pick = 0) => required(required(act(s, 'clockout', pick).punches).at(-1))

function attendance() {
  const base = slip(half)
  assert.match(Bench.notice(half), /休息余 2 时/)
  const pause = act(act(rest(half, 2), 'care', 'snack'), 'care', 'water')
  assert.equal(Bench.attendance(pause).idle, 120)
  assert.equal(slip(pause).gross, base.gross)
  const expired = act(pause, 'care', 'water')
  assert.equal(Bench.attendance(expired).rate, 98)
  assert.equal(slip(expired).gross, Math.round(base.gross * 0.98))
  const t = rest(half, 9)
  const late = act(t, 'clockout', 0)
  assert.ok(Bench.attendance(t).missed)
  assert.match(required(late.history.at(-1)).text, /错过交班/)
  assert.equal(required(late.punches.at(-1)).gross, Math.round(base.gross * 0.3))
  assert.deepEqual(late, act(clone(t), 'clockout', 0))
  assert.ok(W.step(late, 'clockout', 0).error)
  assert.equal(late.workMinutes, act(half, 'clockout', 0).workMinutes)
  const old = clone(half)
  delete required(old.shift).attendance
  Reflect.deleteProperty(required(old.shift), 'first')
  assert.ok(W.validSave(old))
  assert.equal(slip(old).gross, base.gross)
  assert.equal(Trades.options(old)[1].late, 60)
  const corrupt = clone(half)
  required(corrupt.shift?.attendance).shelter = 1
  assert.ok(!W.validSave(corrupt))
  const b = step(half, 'clockout', 0)
  const miss = required(b.bench).task.items.findIndex(
    (_, i) => !required(Tasks.grade(required(b.bench).task, i)).ok
  )
  assert.ok(miss >= 0)
  const repair = step(b, 'task', miss)
  assert.equal(Bench.attendance(repair).idle, 0)
  const finish = rest(repair, 3)
  assert.equal(Bench.attendance(finish).rate, 97)
  assert.match(Bench.notice(finish), /最多 ¥/)
  const i = required(finish.bench).task.items.findIndex(
    (_, i) => required(Tasks.grade(required(finish.bench).task, i)).ok
  )
  assert.equal(required(act(finish, 'task', i).punches.at(-1)).gross, Math.round(base.gross * 0.97))
  const empty = clone(half)
  empty.lastMeal = empty.t - 24 * W.H
  assert.ok(Ledger.post(empty.l, 'poor', '日常开支', -empty.l.cash, empty.t, -required(empty.l.notes), 'mix'))
  const helped = rest(act(act(empty, 'care', 'aid'), 'care', 'warm'), 1)
  assert.equal(Bench.attendance(helped).idle, 80)
  assert.equal(slip(helped).gross, base.gross)
  const chilled = { ...half, frost: { ...required(half.frost), load: 75 } }
  assert.ok(Frost.canShelter(required(chilled)))
  const safe = act(chilled, 'care', 'shelter')
  assert.equal(safe.t - chilled.t, Frost.shelterTime * 60)
  assert.equal(Bench.attendance(safe).idle, 0)
  assert.equal(slip(act(rest(safe, 1), 'care', 'snack')).gross, base.gross)
}

function mixed() {
  for (const type of ['local', 'lock']) {
    const j = W.orders(city).find((j) => j.type === type && !j.pro)
    assert(j != null)
    const ready = act(act(city, 'reserve', j.id), 'load')
    assert.equal(Bench.attendance(ready).idle, 0)
    const s = rest(ready, 5)
    const pay = Bench.pay(s, j.gross, j.cost)
    const rate = type === 'local' ? 0.74 : 0.78
    assert.ok(Bench.notice(s).includes('回单 ¥' + pay.gross))
    assert.equal(pay.gross, j.cost + Math.round((j.gross - j.cost) * rate))
    const done = act(s, 'deliver')
    assert.equal(required(done.punches.at(-1)).gross, pay.gross)
    assert.ok(done.history.some((e) => e.title === '交班回单' && e.text === pay.text))
    assert.equal(done.l.cash - s.l.cash + W.bills(done) - W.bills(s), pay.gross * 100)
    assert.deepEqual(done, act(clone(s), 'deliver'))
    assert.equal(required(act(ready, 'deliver').punches.at(-1)).gross, j.gross)
  }
  const n = act({ ...city, t: 20 * W.H, loc: 8, lastRest: 19 * W.H, lastMeal: 19 * W.H }, 'academy')
  const p = act(rest(n, 4), 'care', 'snack')
  assert.equal(Bench.attendance(p).rate, 92)
  const late = act(p, 'patrol', 1)
  assert.ok(Bench.notice(step(p, 'patrol', 1)).includes('交班 ¥' + required(late.punches.at(-1)).gross))
  assert.equal(
    required(late.punches.at(-1)).gross,
    Math.round(required(act(n, 'patrol', 1).punches.at(-1)).gross * 0.92)
  )
  assert.match(required(late.history.at(-1)).text, /92%/)
  const roll = {
    ...city,
    t: 28 * W.D,
    punches: [26, 27, 28].map((day) => ({ zone: 0, day, at: day * W.D - 60, gross: 0 })),
  }
  const here = Dispatch.batch(roll, 0)
  assert.ok(here.remaining > 0 && !here.open)
  assert.match(here.notice, /先发给别人/)
  assert.doesNotMatch(Dispatch.batch(roll, 1).notice, /先发给别人/)
  assert.doesNotMatch(Dispatch.batch(roll, 0, 'trade', 31).notice, /先发给别人/)
}

function wages() {
  const salts = new Set()
  const steady = [0, 10, 25, 45].map((extra) => {
    let wins = 0
    for (const j of Trades.all) {
      const z = j.zone
      if (!extra) for (let d = 1; d <= 100; d++) salts.add(Trades.roll(d, z))
      const first = Trades.plan({ ...city, schedule: [] }, z).first
      const shift = { zone: z, day: W.day(city), first, risk: j.risk + extra, bonus: 0 }
      const [safe, rush] = Trades.options({ ...city, shift })
      assert.equal(first + rush.min, j.min)
      assert.equal(first + safe.min, j.min + j.extra)
      assert.ok(safe.risk < rush.risk && rush.risk <= 100)
      const hourly = (o: typeof safe) =>
        (o.gross * 100 - o.risk * o.loss) / (100 * (first + o.min) + o.risk * o.late)
      if (hourly(safe) > hourly(rush)) wins++
    }
    return wins
  })
  assert.equal(salts.size, 2400)
  assert.ok(steady[0] > 0 && steady[0] < 24)
  assert.ok(steady[1] > steady[0] && steady[2] > steady[1] && steady[3] >= steady[2])
  console.log('Higher expected hourly rate for deliberate work, risk +0/10/25/45:', steady)
}

attendance()
mixed()
wages()
console.log('Work breaks, handoff, emergency shelter, receipts, freight costs, quotas and replay passed.')

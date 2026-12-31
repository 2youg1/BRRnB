import { runtime } from './game.ts'
import { dine } from './play-service.ts'
import assert from 'node:assert/strict'
import play from './play-work.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { required, restored as restoreState, jsonCopy } from './service.ts'

const { Exposure, Frost, Metabolism } = runtime

const { W } = runtime

const { Academy, Blocks, Trades, Ledger, Tasks } = runtime
const restore = jsonCopy
const zone = 8
const ui: Parameters<typeof Academy.view>[1] = {
  line: (a, b) => a + ' ' + b,
  note: (t) => t,
  label: (t) => t,
  fee: (n) => '¥' + n,
  timeLeft: (n) => n + '分钟',
  travel: (z) => '旅行' + z,
  row: (id, title, detail, value) =>
    '<button data-go="' + id + '">' + title + ' ' + detail + ' ' + value + '</button>',
  primary: (id, t) => '<button data-go="' + id + '">' + t + '</button>',
}

function act(s: WorldState, ...args: WorldCommand) {
  const result = play(s, ...args)
  assert.equal(result.error, undefined, [W.when(s.t), JSON.stringify(args), result.error].join(' '))
  assert.equal(result.s.failure, '')
  assert.ok(!result.s.bench)
  return result.s
}

function denied(s: unknown, ...args: unknown[]) {
  const old = structuredClone(s)
  const result = Reflect.apply(play, undefined, [s, ...args]) as ReturnType<typeof play>
  assert.ok(result.error, 'unexpected success: ' + JSON.stringify(args))
  assert.doesNotMatch(result.error, /Cannot read|not a function|undefined/)
  assert.deepEqual(result.s, old)
  assert.deepEqual(result.events, [])
  assert.deepEqual(s, old)
}

function night(day = 1, minute = 1200, seed: WorldState['seed'] = 2030): WorldState {
  const base = act(W.create(seed), 'leave')
  const t = (day - 1) * W.D + minute * 60
  return {
    ...base,
    t,
    loc: zone,
    bed: 'bag',
    items: { bag: true, jacket: true },
    lastMeal: t - 1800,
    lastRest: t - 3600,
    thirst: 0,
    chill: 0,
    schedule: [],
  }
}

function hiring() {
  const s = night()
  const local = Academy.view(s, ui)
  assert.match(local, /A·1 学院/)
  assert.match(local, /高中部/)
  assert.match(local, /data-go="academy"/)
  const away = Academy.view({ ...s, loc: 0 }, ui)
  assert.match(away, /旅行8/)
  assert.doesNotMatch(away, /data-go="academy"/)
  denied(W.create(), 'academy')
  denied({ ...s, loc: 7 }, 'academy')
  denied({ ...s, loaded: true }, 'academy')
  denied({ ...s, job: { id: 'held' } }, 'academy')
  denied({ ...s, punches: [{ day: 1, zone: 0, at: 12 * W.H }] }, 'academy')
  denied({ ...s, shift: { day: 1, zone: 8 } }, 'patrol', 0)
  denied({ ...s, shift: { day: 1, zone: 8 } }, 'academy')
  denied(night(1, 1199), 'academy')
  denied(night(1, 1320), 'academy')
  denied(night(100), 'academy')
  denied(s, 'sleep', 'doze')
  denied(s, 'patrol', 0)
  assert.equal(Academy.plan(night(1, 1319)).pay, 176)
  assert.equal(Academy.plan(night(1, 1230)).pay, 200)
  assert.equal(Academy.plan(night(1, 1200)).pay, 208)
  const ice = restoreState({ ...night(65), scenario: 'ice', civic: undefined })
  assert.ok(W.forecast(ice).storm)
  assert.equal(Academy.plan(ice).weather, 18)
  const start = act(ice, 'academy')
  const patrol = W.step(start, 'patrol', 0)
  assert.equal(patrol.error, undefined)
  const task = required(patrol.s.bench).task
  const response = task.items.findIndex((_, i) => required(Tasks.grade(task, i)).ok)
  const outside = W.step(patrol.s, 'task', response).s
  assert.ok(Frost.canShelter(outside))
  const recovered = W.step(outside, 'care', 'shelter').s
  assert.ok(!Frost.canShelter(recovered))
  assert.equal(
    required(
      play(
        recovered,
        'task',
        required(recovered.bench).task.items.findIndex(
          (_, i) => required(Tasks.grade(required(recovered.bench).task, i)).ok
        )
      ).s.punches.at(-1)
    ).gross,
    226
  )
  assert.equal(W.day(act(act(night(99, 1319), 'academy'), 'patrol', 1)), 100)
}

function payroll() {
  const s = night()
  const signed = act(s, 'academy')
  assert.equal(W.clock(signed.t), '00:30')
  assert.equal(required(signed.shift).academy, true)
  assert.equal(required(signed.shift).day, 1)
  assert.equal(signed.workMinutes, 270)
  assert.equal(signed.l.cash, s.l.cash)
  assert.equal(signed.punches.length, 0)
  assert.equal(Academy.rest(signed, ui), '')
  for (const args of [
    ['clockout', 0],
    ['academy'],
    ['wait', 30],
    ['travel', 7],
    ['floor', 0],
    ['sleep', 'doze'],
    ['sleep', 'hotel'],
  ])
    denied(signed, ...args)
  for (const arg of [null, '', false, -1, 2, '01']) denied(signed, 'patrol', arg)
  const view = Academy.view(restore(signed), ui)
  assert.match(view, /data-go="patrol:0"/)
  assert.match(view, /data-go="patrol:1"/)
  for (const pick of [0, 1]) {
    const paid = act(signed, 'patrol', pick)
    const gross = 208 + 24 * pick
    assert.deepEqual(act(restore(signed), 'patrol', `${pick}`), paid)
    assert.equal(paid.shift, null)
    assert.equal(W.clock(paid.t), pick ? '06:30' : '06:00')
    assert.equal(paid.workMinutes, 600 + 30 * pick)
    assert.deepEqual(paid.workDays, [1])
    assert.equal(paid.l.cash, s.l.cash + gross * 100)
    assert.equal(W.bills(paid), 0)
    assert.equal(required(paid.l.entries.at(-1)).kind, 'wage')
    assert.equal(paid.punches.length, 1)
    const slip = paid.punches[0]
    assert.equal(slip.academy, true)
    assert.equal(slip.at, paid.t)
    assert.equal(slip.zone, zone)
    assert.equal(slip.pick, pick)
    assert.equal(slip.gross, gross)
    assert.ok(W.tired(paid))
    assert.equal(Trades.plan(paid, zone).done, 0)
    assert.ok(!Blocks.plan(paid, zone, 3).access)
    const noon = { ...paid, t: W.D + 12 * W.H }
    denied(noon, 'floor', 3)
    denied(paid, 'patrol', pick)
    denied(paid, 'clockout', 0)
    const replay = Academy.view(paid, ui)
    assert.match(replay, /上回交班/)
  }
  const loan = night()
  assert.ok(Ledger.borrow(loan.l, 'turnover', 10000, loan.t))
  const paid = act(act(loan, 'academy'), 'patrol', 0)
  assert.equal(loan.l.debt - paid.l.debt, 208 * 25)
  assert.equal(paid.l.cash - loan.l.cash, 208 * 75)
  assert.equal(required(paid.l.entries.at(-1)).kind, 'deduction')
}

function daySleep() {
  const paid = act(act(night(), 'academy'), 'patrol', 0)
  assert.ok(Academy.canDoze(paid))
  assert.match(Academy.rest(paid, ui), /nav:rest:360/)
  assert.ok(Academy.canDoze({ ...paid, t: W.D + 14 * W.H - 60 }))
  denied(paid, 'sleep', 'doze')
  denied({ ...paid, loaded: true }, 'sleep', 'park', 360)
  denied({ ...paid, l: { ...paid.l, cash: 0, notes: 0 } }, 'sleep', 'park', 360)
  const breakfast = dine(act(restore(paid), 'travel', 2))
  const plan = W.sleepPlan(breakfast, 'park', 0, 360)
  assert.ok('wish' in plan)
  assert.equal(plan.wish, 360)
  assert.ok(plan.fee > 0)
  const awake = act(breakfast, 'sleep', 'park', 360)
  assert.ok(awake.t > breakfast.t)
  assert.ok(required(awake.dream).minutes >= 45 && required(awake.dream).minutes <= 360)
  assert.equal(awake.l.cash, breakfast.l.cash - plan.fee * 100)
  assert.equal(awake.lastRest, awake.t)
  assert.equal(awake.workMinutes, paid.workMinutes)
  assert.equal(Academy.rest(awake, ui), '')
  assert.deepEqual(act(restore(breakfast), 'sleep', 'park', 360), awake)
}

function stories() {
  const seed = night(1, 1260, 275)
  const seen = new Set()
  let history: WorldState['punches'] = []
  for (let i = 0; i < 9; i++) {
    const s = { ...night([1, 31, 79][Math.floor(i / 3)] + (i % 3), 1260, seed.seed), punches: history }
    const signed = act(s, 'academy')
    assert.ok(signed.shift?.academy)
    const episode = signed.shift.episode
    assert.ok(!seen.has(episode))
    seen.add(episode)
    const early = act(signed, 'patrol', 0)
    const late = act(signed, 'patrol', 1)
    assert.notEqual(required(early.history.at(-1)).text, required(late.history.at(-1)).text)
    assert.equal(Trades.plan(late, zone).level, 0)
    history = late.punches
  }
  assert.equal(seen.size, 9)
  const last = history.at(-1)
  assert.ok(last?.academy)
  assert.equal(last.episode, 8)
}

function pauses() {
  const s = night()
  const first = W.step(s, 'academy').s
  assert.equal(required(first.bench).job.kind, 'academy')
  const cancelled = W.step(first, 'retire').s
  assert.equal(cancelled.shift, null)
  assert.equal(cancelled.l.cash, s.l.cash)
  assert.ok(!Academy.canDoze(cancelled))
  const water = W.step(restore(first), 'care', 'water')
  assert.ok(!water.error && water.s.t > first.t)
  const extra = water.s.t - first.t
  const task = required(water.s.bench).task
  const miss = task.items.findIndex((_, i) => !required(Tasks.grade(task, i)).ok)
  assert.ok(miss >= 0)
  const delayed = act(water.s, 'task', miss)
  assert.equal(delayed.t, W.D + W.H / 2 + extra + 15 * 60)
  const paid = act(restore(delayed), 'patrol', 0)
  assert.equal(paid.t, W.D + 6 * W.H + extra + 15 * 60)
  assert.equal(paid.workMinutes, 615)
  assert.equal(paid.punches.length, 1)
  assert.ok(Academy.canDoze(paid))

  const patrol = W.step(restore(delayed), 'patrol', 1).s
  assert.equal(required(patrol.bench).job.kind, 'academy')
  assert.ok(patrol.shift?.academy)
  assert.equal(patrol.shift.pick, 1)
  const quit = act(patrol, 'retire')
  assert.ok(!quit.shift && !quit.punches.length && !Academy.canDoze(quit))
  assert.equal(quit.l.cash, s.l.cash)
  denied(quit, 'patrol', 0)
  const cold = { ...restore(patrol), thirst: 99, chill: 96, meals: 1, lastMeal: patrol.t - W.D }
  denied(cold, 'task', required(cold.bench).task.answer)
  const fed = W.step(cold, 'care', 'meal').s
  assert.equal(fed.meals, 0)
  assert.ok(required(fed.thirst) > 70 && required(fed.thirst) < cold.thirst)
  assert.equal(
    required(Metabolism.chart(fed).at(-1)).water - required(Metabolism.chart(cold).at(-1)).water,
    required(Metabolism.profile('便当')).water
  )
  denied(fed, 'task', required(fed.bench).task.answer)
  const warm = W.step(fed, 'care', 'warm').s
  assert.ok(required(warm.chill) > 0 && required(warm.chill) < required(fed.chill))
  assert.equal(Exposure.warning(warm), '')
  assert.equal(warm.t, patrol.t + 50 * 60)
  const stopped = play(restore(warm), 'task', required(warm.bench).task.answer)
  assert.match(required(stopped.error), /嗓子干/)
  assert.ok(
    required(stopped.s.bench).step > required(warm.bench).step && stopped.s.workMinutes > warm.workMinutes
  )
  const hydrated = W.step(W.step(restore(warm), 'care', 'water').s, 'care', 'water').s
  assert.ok(required(hydrated.thirst) < required(warm.thirst))
  const released = act(restore(hydrated), 'task', required(hydrated.bench).task.answer)
  assert.equal(released.t, hydrated.t + 360 * 60)
  assert.equal(released.workMinutes, 645)
  assert.equal(required(released.punches.at(-1)).pick, 1)
  assert.ok(Academy.canDoze(released))
}

hiring()
payroll()
daySleep()
stories()
pauses()
console.log('Academy: night shifts, gate checks, work interruptions, wages, 9 stories and daytime sleep passed.')

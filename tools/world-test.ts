import { isWorldCommand } from '../src/commands.ts'
import { rawStep } from './service.ts'
import { required } from './service.ts'
import { sleepPlan } from './service.ts'
import { runtime } from './game.ts'
import { repair } from './play-service.ts'
import { dine } from './play-service.ts'
import { launder } from './play-service.ts'
import assert from 'node:assert/strict'
import winterFixture from '../fixtures/winter.json' with { type: 'json' }
import playWork from './play-work.ts'
import * as campDriver from './camp-driver.ts'
import * as salvageService from './salvage-service.ts'
import * as seasonBot from './season-bot.ts'
import { jsonCopy as restore } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { Dock, Exposure, Hydration, Ledger, LocalHeat, Physiology, Winter } = runtime

const { W } = runtime
const { calendar } = winterFixture
const dateOf = (day: number) => {
  const { year, md } = W.date((day - 1) * W.D)
  return year + '-' + md.replace('月', '-').replace('日', '')
}
assert.equal(dateOf(1), calendar.day_one)
for (const [day, date] of Object.entries(calendar.expected_dates)) assert.equal(dateOf(Number(day)), date)
const order = (s: State, type: string) => W.orders(s).find((j) => j.type === type && !j.pro)

function act(s: State, ...args: Command) {
  const result = playWork(s, ...args)
  assert.equal(result.error, undefined, JSON.stringify([W.when(s.t), ...args, result.error]))
  assert.ok(result.s.t >= s.t && result.s.t <= W.end)
  assert.ok(result.s.l.cash >= 0)
  return result.s
}

function refused(s: State, ...args: Command | ['wash'] | ['fix', 'self']) {
  const before = restore(s)
  const result = isWorldCommand(args) ? playWork(s, ...args) : rawStep(s, ...args)
  assert.ok(result.error, 'unexpected success: ' + JSON.stringify(args))
  assert.deepEqual(result.events, [])
  assert.deepEqual(result.s, before)
  assert.deepEqual(s, before)
}

function reach(s: State, target: number) {
  for (let turn = 0; s.t < target && turn < 70 && s.mode === 'city'; turn++) {
    const minutes = (target - s.t) / 60
    const n = [360, 180, 60, 30].find((n) => n <= minutes) || 30
    if ((s.thirst ?? 0) >= 50) s = act(s, 'care', 'water')
    else if (Winter.current(s)) s = act(s, 'room', n)
    else if (W.daylight(s) && s.t + W.shelter(s).min * 60 <= target)
      s = act(
        s,
        'shelter',
        !W.shelter(s).safe && !LocalHeat.patchIssue(s) && !W.shelter(s).warm ? 'heat' : 'plain'
      )
    else s = act(s, 'wait', n)
  }
  assert.ok(s.t >= target || s.mode === 'end')
  return s
}

function nextDay(s: State, kind: string, minutes = 480) {
  const day = W.day(s)
  s = reach(s, (day - 1) * W.D + 21 * W.H)
  if (s.mode === 'end') return s
  if (Hydration.sensation(s) && s.l.cash >= 200) s = act(s, 'care', 'toilet')
  s = act(s, 'sleep', kind, minutes)
  return reach(s, day * W.D + 6 * W.H)
}

function reconcile(s: State) {
  const entries = s.l.entries
  assert.equal(
    s.l.cash,
    entries.reduce((sum, e) => sum + e.amount, 0)
  )
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length)
  assert.ok(entries.every((e, i) => !i || e.at >= entries[i - 1].at))
  assert.equal(new Set(s.done).size, s.done.length)
}

function deferredJob() {
  let s = W.create()
  assert.equal(s.l.cash, 1000000)
  assert.deepEqual(
    s.l.entries.map((e) => [e.id, e.amount]),
    [
      ['savings', 300000],
      ['office', 700000],
    ]
  )
  assert.equal(W.create(2030, 'easy').l.cash, 720000)
  assert.equal(W.clock(s.t), '09:00')
  s = act(s, 'take', 'bag')
  s = act(s, 'take', 'tool')
  refused(s, 'take', 'jacket')
  s = act(s, 'take', 'cup')
  s = act(s, 'leave')
  assert.equal(W.clock(s.t), '10:00')
  refused(s, 'take', 'food')
  s = act(s, 'subscribe', 'bank', 1)
  refused(s, 'borrow', 'app')
  const expires = s.subs.bank.until
  const price = W.planPrice(s, 'bank', 2)
  const balance = s.l.cash
  s = act(s, 'subscribe', 'bank', 2)
  assert.equal(s.l.cash, balance - price * 100)
  assert.equal(s.subs.bank.until, expires)
  s = act(s, 'borrow', 'app')
  refused(s, 'borrow', 'app')
  const j = order(s, 'lock')
  assert.ok(j != null)
  s = act(s, 'reserve', j.id)
  s = act(s, 'move', 'bed')
  const start = W.step(s, 'load')
  assert.equal(start.error, undefined)
  assert.ok(start.s.dockShift)
  assert.equal(Dock.board(start.s).plan.fits, false)
  assert.equal(start.s.l.cash, s.l.cash - j.cost * 100)
  assert.ok(W.validSave(restore(start.s)))
  s = act(s, 'move', 'locker')
  s = act(s, 'move', 'bed')
  const cash = s.l.cash
  const beforeLoading = s.t
  s = act(s, 'load')
  assert.equal(s.l.cash, cash - j.cost * 100)
  refused(s, 'move', 'locker')
  refused(s, 'load')
  refused(s, 'cancel')
  refused(s, 'travel', 2)
  refused(s, 'sleep', 'rough')
  s = act(s, 'deliver')
  assert.equal(s.loc, j.to)
  assert.equal(s.workMinutes, (s.t - beforeLoading) / 60)
  assert.equal(s.travelMinutes, 0)
  assert.deepEqual(s.workDays, [1])
  const second = act(s, 'reserve', required(order(s, 'local')).id)
  const extra = act(act(second, 'load'), 'deliver')
  assert.deepEqual(extra.workDays, [1])
  assert.ok(extra.workMinutes > s.workMinutes)
  assert.equal(s.l.cash, cash - j.cost * 100)
  assert.equal(W.bills(s), j.gross * 100)
  assert.ok(!W.orders(s).some((o) => o.id === required(j).id))
  refused(s, 'deliver')
  s = act(s, 'move', 'bed')
  s = act(s, 'buy', 'heat')
  for (let d = 0; d < required(j).delay; d++) {
    while (W.minute(s) < 1080) s = act(s, 'wait', 180)
    s = dine(s)
    s = nextDay(s, s.heat ? 'heat' : 'park')
  }
  const previousCash = s.l.cash
  const debt = s.l.debt
  const direct = act(s, 'wait', 180)
  const resumed = act(act(restore(act(s, 'wait', 60)), 'wait', 60), 'wait', 60)
  for (const paid of [direct, resumed]) {
    assert.equal(W.bills(paid), 0)
    assert.ok(j != null)
    assert.equal(paid.l.cash, previousCash + j.gross * 75)
    assert.equal(paid.l.debt, debt - j.gross * 25)
    reconcile(paid)
  }
  assert.deepEqual(resumed.l, direct.l)
  assert.deepEqual(resumed.p, direct.p)
  assert.equal(act(act(direct, 'charge', 100), 'repay', 'app').l.debt, 0)
}

function routingAndCleaning() {
  const start = act(W.create(), 'leave')
  let s = act(start, 'subscribe', 'jobs', 1)
  const special = W.orders(s).find((j) => j.pro)
  assert.ok(special != null)
  refused(s, 'reserve', special.id, 'remote')
  s = act(s, 'subscribe', 'jobs', 2)
  const hold = act(s, 'reserve', special.id, 'remote')
  assert.equal(act(hold, 'cancel').job, null)
  assert.equal(act(hold, 'wait', 360).job, null)
  assert.equal(hold.l.cash, s.l.cash)
  for (const liner of [true, false]) {
    let truck = liner ? act(start, 'buy', 'liner') : start
    truck = act(truck, 'travel', 1)
    assert.equal(truck.travelMinutes, W.road(start, 0, 1).min)
    assert.equal(truck.workMinutes, 0)
    truck = act(truck, 'reserve', required(order(truck, 'fish')).id)
    truck = act(truck, 'load')
    refused(truck, 'air')
    truck = act(truck, 'deliver')
    assert.equal(truck.odor, liner ? 0 : 1)
    const aired = act(truck, 'air')
    assert.equal(aired.odor, 0)
    assert.equal(aired.t, truck.t + 1800)
    truck = act(truck, 'travel', 2)
    truck = dine(truck)
    truck = act(truck, 'permit')
    truck = nextDay(truck, 'park')
    truck = act(truck, 'reserve', required(order(truck, 'clean')).id)
    if (!liner) {
      assert.equal(truck.odor, 2)
      truck = act(truck, 'air')
      assert.equal(truck.odor, 2)
      refused(truck, 'load')
      truck = launder(reach(truck, (W.day(truck) - 1) * W.D + 7 * W.H), 'van')
      assert.equal(truck.odor, 0)
    }
    assert.equal(act(truck, 'load').loaded, true)
  }
}

function restAndSupplies() {
  let late = act(W.create(), 'leave')
  for (const minutes of [360, 360, 360, 60, 30]) late = act(late, 'wait', minutes)
  late = dine(late)
  assert.equal(W.clock(late.t), '05:45')
  const short = act(late, 'sleep', 'park', 180)
  assert.ok(short.t - late.t >= W.H * 3)
  assert.ok(W.tired(short))
  assert.ok(!short.failure)

  const stocked = W.create(2030, 'ice')
  Object.assign(stocked, { bed: 'mat', odor: 0, door: 0, heat: 21, meals: 14 })
  stocked.items.jacket = true
  assert.ok(Ledger.post(stocked.l, 'cash', '预留七夜寒潮住宿费', 700000, stocked.t))
  let rested = act(stocked, 'travel', 8)
  rested = act(rested, 'heatkit', 'liner', 'on')
  let chilly = 0
  assert.ok(!campDriver.play(rested, 'sleep', 'heat', 90).error)
  for (let i = 0; i < 7; i++) {
    rested = act(rested, 'eat', 'meals')
    if (Winter.current(rested)) refused(rested, 'permit')
    else rested = act(rested, 'permit')
    while (W.daylight(rested)) {
      if ((rested.thirst ?? 0) >= 50) rested = act(rested, 'care', 'water')
      if (Winter.current(rested)) rested = act(rested, 'room', 180)
      else
        rested = act(
          rested,
          'shelter',
          !W.shelter(rested).safe && !LocalHeat.patchIssue(rested) ? 'heat' : 'plain'
        )
    }
    rested = act(rested, 'eat', 'meals')
    if (W.power(rested).usable < 480) rested = act(rested, 'charge', 100)
    const day = W.day(rested)
    rested = reach(rested, (day - 1) * W.D + 20 * W.H)
    if (Winter.current(rested)) rested = act(rested, 'room', 180)
    const hot = sleepPlan(rested, 'heat', 0, 540)
    const kind = hot.issue || hot.peril ? 'berth' : 'heat'
    const plan = sleepPlan(rested, kind, 0, 540)
    if (!i) assert.equal(act(rested, 'sleep', 'heat').mode, 'end')
    const next = act(rested, 'sleep', kind, 540)
    assert.equal(rested.heat - next.heat, plan.heat)
    assert.equal(rested.meals, next.meals)
    assert.equal(next.mode, 'city')
    if (plan.cold) chilly++
    assert.ok(next.cold >= 0 && next.cold < 5)
    if (kind === 'berth') assert.ok(next.cold <= rested.cold)
    rested = reach(restore(next), day * W.D + 6 * W.H)
  }
  assert.ok(chilly <= 3)
  assert.ok(rested.l.entries.some((r) => r.label === W.winter(rested).name))
  assert.equal(W.day(rested), 72)
  assert.deepEqual(rested.workDays, [])
  assert.ok(rested.heat >= 0 && rested.heat < stocked.heat)
  assert.equal(rested.meals, 0)
  const walked = act(rested, 'walk')
  assert.equal(walked.t - rested.t, 2700)
  assert.equal(walked.l.cash, rested.l.cash)
  assert.ok(walked.blue < rested.blue)
  refused(walked, 'walk')
  let unheated = stocked
  unheated = act(unheated, 'eat', 'meals')
  for (let i = 0; i < 20 && unheated.mode !== 'end'; i++) unheated = act(unheated, 'sleep', 'park', 540)
  assert.ok(unheated.failure && unheated.cold)
  assert.equal(unheated.mode, 'end')
  assert.ok(unheated.meals > 0)

  let sparse = W.create()
  for (const item of ['bag', 'jacket', 'cup']) sparse = act(sparse, 'take', item)
  sparse = act(sparse, 'leave')
  sparse = act(sparse, 'travel', 5)
  sparse = act(sparse, 'move', 'bed')
  for (let i = 0; i < 30 && sparse.mode !== 'end'; i++) {
    if (W.power(sparse).usable < 465) sparse = act(sparse, 'charge', 100)
    sparse = dine(sparse)
    if (sparse.mode === 'city') sparse = nextDay(sparse, 'park')
  }
  assert.equal(sparse.mode, 'end')
  assert.ok(sparse.failure && sparse.empty > 0)
  assert.ok(sparse.l.cash > 0)
}

function exertionAndRecovery() {
  function work(s: State, job: NonNullable<ReturnType<typeof order>>) {
    const start = s.t
    const predicted = W.loadMin(s, job) + W.haulMinutes(s, job)
    s = act(s, 'reserve', job.id)
    s = act(s, 'load')
    s = act(s, 'deliver')
    assert.equal(s.t - start, predicted * 60)
    return s
  }
  let s = act(W.create(), 'take', 'bag')
  s = act(s, 'take', 'jacket')
  s = act(s, 'leave')
  const freight = order(s, 'lock')
  assert.ok(freight != null)
  const usualLoad = W.loadMin(s, freight)
  const usualTrip = W.haulMinutes(s, freight)
  const light = work(s, required(order(s, 'local')))
  assert.equal(W.loadMin(light, freight), usualLoad)
  const long = work(s, freight)
  assert.ok(long.effort > light.effort)
  assert.match(W.feelings(long), /掌心/)
  assert.equal(W.loadMin(long, freight), usualLoad)
  const double = work(long, required(order(long, 'local')))
  assert.ok(W.loadMin(double, freight) > usualLoad)
  assert.ok(W.haulMinutes(double, freight) > usualTrip)
  assert.ok(double.history.some((entry) => entry.title.startsWith('签收') && entry.text.includes('分钟')))
  s = act(double, 'move', 'bed')
  s = dine(s)
  s = nextDay(s, 'park')
  assert.ok(W.loadMin(s, freight) > usualLoad)
  const shorter = work(s, required(order(s, 'local')))
  const recoveredSome = nextDay(dine(shorter), 'park')
  assert.ok(recoveredSome.strain < s.strain)
  s = act(s, 'buy', 'meals')
  s = act(s, 'walk')
  s = nextDay(restore(s), 'park')
  s = act(s, 'eat', 'meals')
  if (s.strain > 0) {
    assert.ok(s.strain < recoveredSome.strain)
    s = dine(s)
    s = nextDay(s, 'park')
  }
  assert.equal(s.strain, 0)
  assert.equal(W.loadMin(s, freight), usualLoad + (W.tired(s) ? 25 : 0))
  assert.equal(
    W.haulMinutes(s, freight),
    freight.duration +
      W.road(s, freight.from, freight.to, true).min +
      Physiology.workDelay(s) +
      (W.tired(s) ? 30 : 0)
  )
}

function dampAndRepeat() {
  let s = act(act(W.create(), 'take', 'bag'), 'leave')
  s = act(s, 'travel', 1)
  s = act(s, 'reserve', required(order(s, 'fish')).id)
  const loaded = act(s, 'load')
  s = act(loaded, 'deliver')
  s = act(s, 'move', 'bed')
  s = dine(s)
  s = reach(s, 20 * W.H)
  const dry = act(act(s, 'air'), 'sleep', 'park', 480)
  const wet = act(act(s, 'wait', 30), 'sleep', 'park', 480)
  assert.equal(dry.odor, 0)
  assert.equal(wet.odor, 2)
  assert.ok(wet.t > dry.t)
  assert.ok(wet.rest < dry.rest)
  let late = loaded
  for (let i = 0; i < 3; i++) late = act(late, 'wait', 360)
  late = act(late, 'care', 'snack')
  if ((late.thirst ?? 0) >= 60) late = act(late, 'care', 'water')
  if (Exposure.warning(late)) late = act(late, 'care', 'warm')
  late = act(late, 'deliver')
  if ((late.thirst ?? 0) >= 55) late = act(late, 'care', 'water')
  const hotel = act(late, 'travel', 2)
  assert.equal(hotel.odor, 1)
  const clean = act(hotel, 'reserve', required(order(hotel, 'clean')).id)
  assert.equal(act(clean, 'load').loaded, true)
  let repeat = act(late, 'travel', 1)
  repeat = act(repeat, 'reserve', required(order(repeat, 'fish')).id)
  repeat = act(repeat, 'load')
  if ((repeat.thirst ?? 0) >= 60) repeat = act(repeat, 'care', 'water')
  assert.equal(act(repeat, 'deliver').odor, 2)
}

function coldAndPhone() {
  const start = W.create(2030, 'ice')
  assert.equal(start.l.cash, 33000)
  assert.equal(W.day(start), 65)
  assert.ok(W.power(start).locked > 0)
  assert.equal(W.bills(start), 72000)
  refused(start, 'wash')
  refused(start, 'sell')
  const sold = salvageService.visit(start, 'tool', 'tool', act)
  assert.equal(sold.l.cash, start.l.cash + 9000)
  refused(sold, 'fix', 'self')
  let pending: State = {
    ...start,
    items: { ...start.items, jacket: true },
    bed: 'mat',
    odor: 0,
    door: 0,
    heat: 6,
    meals: 6,
  }
  assert.ok(Ledger.post(pending.l, 'winter-fund', '预留三夜寒潮住宿费', 400000, pending.t))
  pending = act(pending, 'travel', 8)
  pending = act(pending, 'heatkit', 'liner', 'on')
  for (let night = 1; night <= 3; night++) {
    pending = act(pending, 'eat', 'meals')
    if (Winter.current(pending)) refused(pending, 'permit')
    else pending = act(pending, 'permit')
    while (W.daylight(pending) && pending.mode === 'city') {
      if ((pending.thirst ?? 0) >= 50) pending = act(pending, 'care', 'water')
      if (Winter.current(pending)) {
        pending = act(pending, 'room', 180)
        continue
      }
      const pack = !W.shelter(pending).safe && !LocalHeat.patchIssue(pending)
      pending = act(pending, 'shelter', pack ? 'heat' : 'plain')
    }
    refused(pending, 'galley', 'order', 'soup')
    pending = act(pending, 'eat', 'meals')
    if (W.power(pending).usable < 480) pending = act(pending, 'charge', 100)
    const day = W.day(pending)
    pending = reach(pending, (day - 1) * W.D + 20 * W.H)
    if (Winter.current(pending)) pending = act(pending, 'room', 180)
    const quote = sleepPlan(pending, 'berth', 0, 540)
    assert.ok(quote.stay != null)
    assert.ok(quote.stay.open && quote.fee > 0)
    const before = pending.l.entries.length
    pending = act(pending, 'sleep', 'berth', 540)
    const receipt = pending.l.entries.slice(before).find((r) => r.stay?.kind === 'berth')
    assert.ok(receipt != null)
    assert.equal(receipt.amount, -quote.fee * 100)
    assert.ok(receipt.stay != null)
    assert.equal(receipt.stay.start, quote.stay.start)
    pending = reach(pending, day * W.D + 6 * W.H)
  }
  assert.equal(pending.l.debt, 49000)
  assert.equal(pending.l.entries.filter((r) => r.amount === -7000 && r.label.includes('账单')).length, 1)
  assert.ok(pending.t < 67 * W.D + 8 * W.H)
  const payout = act(restore(pending), 'wait', 180)
  assert.equal(W.bills(payout), 0)
  assert.equal(payout.l.cash - pending.l.cash, 54000)
  assert.equal(pending.l.debt - payout.l.debt, 18000)
  reconcile(payout)
  let s = act(start, 'travel', 0)
  s = act(s, 'reserve', required(order(s, 'lock')).id)
  s = act(s, 'wait', 60)
  refused(s, 'load')
  s = repair(s)
  assert.equal(act(s, 'load').loaded, true)

  s = start
  while (W.power(s).usable >= W.apps.info[4]) s = act(s, 'open', 'info')
  refused(s, 'open', 'info')
  s = act(s, 'eat', 'meal')
  s = act(s, 'warm')
  assert.equal(W.power(s).locked, 0)
  s = act(s, 'open', 'info')
  s = act(s, 'charge', 80)
  assert.equal(W.power(s).percent, 80)
  refused(s, 'charge', 80)
  s = act(s, 'charge', 100)
  assert.ok(s.p.capacity < start.p.capacity)
  refused(s, 'charge', 100)

  s = act(W.create(), 'leave')
  s = act(s, 'travel', 3)
  s = act(s, 'replace')
  assert.equal(W.power(s).health, 100)
  assert.equal(s.p.charge, 5000)
  const expiry = start.subs.jobs.until
  s = { ...start, t: expiry - 1800, lastMeal: expiry - 3600, lastRest: expiry - 7200 }
  assert.equal(W.level(s, 'jobs'), 1)
  s = act(s, 'wait', 30)
  assert.equal(s.t, expiry)
  assert.equal(W.level(s, 'jobs'), 0)
  refused(s, 'open', 'jobs')
  for (let i = 0; i < 6 && s.mode !== 'end'; i++) s = act(s, 'wait', 360)
  assert.ok(s.failure)
  assert.equal(s.mode, 'end')
  refused(s, 'galley', 'order', 'soup')
}

function seasonBoundary(s: State) {
  while (W.minute(s) < 14 * 60) s = act(s, 'wait', 60)
  const shift = W.orders(s).find((j) => j.from === s.loc && j.type === 'move')
  assert.ok(shift != null)
  s = act(s, 'reserve', shift.id)
  let late = s
  while (W.minute(late) < 20 * 60 + 30) late = act(late, 'wait', 30)
  refused(late, 'load')
  assert.equal(act(late, 'cancel').l.cash, s.l.cash)
  s = act(s, 'load')
  s = act(s, 'wait', 360)
  s = act(s, 'wait', 60)
  if (required(s.chill) >= 75) s = act(s, 'care', 'warm')
  if ((s.thirst ?? 0) >= 75) s = act(s, 'care', 'water')
  const last = act(s, 'deliver')
  assert.equal(last.mode, 'end')
  assert.equal(last.t, W.end)
  assert.ok(!last.failure)
  assert.equal(last.l.cash, s.l.cash)
}

function workingWinter() {
  const q = seasonBot.simulate(2030, 'prepared', { restoreEvery: 10 })
  const s = q.s
  assert.ok(q.finished, q.failure)
  assert.equal(s.mode, 'end')
  assert.equal(s.t, W.end)
  assert.ok(s.workDays.length >= 30 && s.workDays.length <= 70)
  assert.ok(q.occupations >= 10)
  assert.ok(s.workMinutes > s.travelMinutes && s.travelMinutes > 0)
  assert.ok(s.nights >= 90)
  assert.ok(s.p.cycles >= 10)
  assert.ok(s.p.capacity < 1000)
  assert.ok(q.severeOff >= 5)
  reconcile(s)
  assert.ok(W.validSave(restore(s)))
  const base = act(W.create(2030, 'easy'), 'leave')
  const morning = W.end - W.D + 10 * W.H
  seasonBoundary({
    ...base,
    t: morning,
    lastRest: morning,
    lastMeal: morning,
    started: morning,
    loc: 3,
    bed: 'removed',
    locker: 'none',
    schedule: [],
    pressureTable: [],
  })
  console.log('Full winter', q.work, q.occupations, s.l.cash / 100, s.p.capacity)
}

deferredJob()
routingAndCleaning()
dampAndRepeat()
coldAndPhone()
restAndSupplies()
exertionAndRecovery()
workingWinter()
console.log('World checks passed.')

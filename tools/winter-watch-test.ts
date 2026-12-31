import { required } from './service.ts'
import { restored as restoreSave, sleepPlan } from './service.ts'
import { runtime } from './game.ts'
import * as post from './post-service.ts'
import * as power from './power-bay-service.ts'
import * as teller from './teller-service.ts'
import assert from 'node:assert/strict'
import * as shelterService from './shelter-service.ts'
import { jsonCopy as copy } from './service.ts'
import { rawStep } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { PowerBayRoom } = runtime

const { W } = runtime
const { Benefits, Dispatch, Winter, Supply, Retrofit, HousePower, Disruption } = runtime
const { D, H } = W
const join = (...words: (string | number | undefined)[]) => words.join(' ')
const ui = { row: join, label: join, line: join, note: join, travel: join }
function act(s: State, ...args: Command) {
  const before = copy(s)
  const haven = shelterService
  const { play } = post.handles(s, ...args)
    ? post
    : haven.handles(s, ...args)
      ? haven
      : teller.handles(s, ...args)
        ? teller
        : power
  const r = play(s, ...args)
  const msg = JSON.stringify([W.when(s.t), s.loc, ...args, r.error || r.s.failure])
  assert.equal(r.error, undefined, msg)
  assert.equal(r.s.failure, '', msg)
  assert.deepEqual(copy(s), before)
  assert.ok(W.validSave(copy(r.s)), msg)
  assert.deepEqual(copy(play(restoreSave(before), ...args).s), copy(r.s), msg)
  return r.s
}
function refuse(s: State, ...args: unknown[]) {
  const before = copy(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, String(args))
  assert.equal(s, r.s)
  assert.deepEqual(before, copy(s))
  assert.deepEqual(r.events, [])
  return r.error
}
function city(seed: number) {
  let s = W.begin(seed, 'start', { savings: 3000, months: 2 })
  s = act(act(act(s, 'opening', 'skip'), 'leave'), 'opening', 'skip')
  return s
}
function at(source: State, t: number, loc = source.loc) {
  const s = copy(source)
  Object.assign(s, { t, loc, lastRest: t, lastMeal: t, schedule: [] })
  Supply.tick(s)
  assert.ok(W.validSave(s), W.when(t))
  return s
}
const midnight = (day: number) => (day - 1) * D
const paid = (s: State) => (Benefits.eligible(s) ? s : act(s, 'civic', 'desk'))
const start = city(2030)
const { first, last, peak } = Winter.windows(start)
const issue = midnight(peak - 14) + 6 * H
const close = midnight(peak - 13) + 18 * H
function warning() {
  const before = at(start, issue - 60, 5)
  assert.equal(Winter.advisory(before), null)
  assert.equal(Winter.publicSpell(before), null)
  assert.equal(W.winter(before).alert, '')
  const local = act(before, 'wait', 30)
  const q = Winter.advisory(local)
  assert.equal(W.level(local, 'info'), 0)
  assert.ok(q != null)
  assert.equal(q.zone, local.loc)
  assert.equal(q.issued, issue)
  assert.deepEqual(Winter.publicSpell(local), { first, last })
  assert.equal(q.deadline, close)
  assert.equal(q.start, midnight(first - 1) + 18 * H)
  assert.ok(q.registration.includes(W.when(close)))
  assert.ok(q.bill.includes(W.when(required(Benefits.status(local).next))))
  assert.match(q.bill, /待缴.*手动/)
  assert.match(q.registration, /760/)
  assert.doesNotMatch(q.forecast, /−50|-50/)
  assert.match(q.forecast, /货场开阔/)
  assert.ok(W.winter(local).alert.includes(W.zones[5][0]))
  assert.ok(Winter.link(local, ui).includes(W.when(close)))
  assert.ok(
    local.history.some((r) => r.at === issue && r.text === required(q).forecast + required(q).registration)
  )
  const availability = Retrofit.offer(local, 'order-rent')
  assert.ok(availability != null && 'ready' in availability)
  assert.ok(q.delivery.includes(W.when(availability.ready)))
  assert.ok(q.delivery.includes(W.zones[availability.zone][0]))
  const flat = copy(local)
  flat.p.charge = 0
  assert.deepEqual(Winter.advisory(flat), q)
  const board = Winter.view(flat, ui)
  for (const detail of [
    required(q).registration,
    required(q).delivery,
    required(q).bill,
    'nav:retrofit',
    'nav:benefits',
  ])
    assert.ok(board.includes(detail), detail)
  const booked = act(local, 'retrofit', 'order-rent')
  const elsewhere = at(booked, booked.t, 21)
  assert.ok(required(Winter.advisory(elsewhere)).delivery.includes(W.when(availability.ready)))
  assert.match(required(Winter.advisory(elsewhere)).delivery, /尾款 ¥1780/)
  assert.match(required(Winter.advisory(elsewhere)).forecast, /高坡果园/)
  assert.match(HousePower.delivery(at(elsewhere, availability.ready)), /已到货/)
  assert.match(HousePower.delivery(at(elsewhere, availability.ready + 5 * D)), /退款/)
  assert.match(required(Winter.advisory(act(paid(local), 'civic', 'auto'))).bill, /代扣 ¥1000/)
  const highland = at(local, midnight(peak - 3), 21)
  const alert = W.winter(highland).alert
  assert.match(alert, /寒潮.*预计.*至.*°C/)
  assert.doesNotMatch(alert, /−50|-50|02:00/)
  assert.match(required(Winter.advisory(highland)).forecast, /高坡果园.*预计.*至/)
  assert.doesNotMatch(required(Winter.advisory(highland)).forecast, /−50|-50|02:00/)
  const latest = act(at(local, midnight(peak - 3) + 6 * H - 60, 21), 'wait', 30)
  const posted = latest.history.find((r) => r.title === '市气象台 · 寒潮')
  assert.ok(posted != null)
  assert.match(posted.text, /松岭果园.*可能.*至/)
  assert.doesNotMatch(posted.text, /−50|-50|02:00/)
  assert.equal(Winter.publicSpell(at(local, midnight(last) + 6 * H)), null)
  assert.equal(Winter.advisory(at(local, midnight(last) + 6 * H)), null)
}
function pricing() {
  const mailed = act(paid(at(start, issue + 3 * H, 8)), 'dispatch', 'mail')
  assert.ok(Dispatch.hasAddress(mailed))
  const early = act(at(mailed, close - 60), 'winter', 'register')
  assert.ok(early.berth != null)
  assert.equal(early.berth.ready, close - 60 + 8 * D)
  assert.equal(early.l.cash, mailed.l.cash - 34800)
  assert.match(required(Winter.advisory(early)).registration, /已列入限价名册/)
  assert.match(refuse(at(mailed, close), 'winter', 'register'), /登记时间/)
  const late = act(at(mailed, close + 12 * H), 'winter', 'register')
  assert.match(required(Winter.advisory(late)).registration, /已封/)
  const firstNight = at(early, early.berth.ready)
  assert.equal(Winter.quote(firstNight, 'berth').open, false)
  const valid = paid(firstNight)
  assert.ok(Winter.quote(valid, 'berth').open)
  assert.equal(Winter.quote(at(late, valid.t), 'berth').open, false)
  const hour = midnight(peak - 1) + 20 * H
  const frozen = at(valid, hour)
  assert.ok(late.berth != null)
  const after = at(paid(at(late, late.berth.ready)), hour)
  const capped = Winter.quote(frozen, 'berth')
  assert.equal(Winter.overnight(frozen), peak)
  assert.equal(capped.rate, 760)
  assert.ok('listed' in capped)
  assert.equal(capped.listed, 1129)
  assert.equal(Winter.quote(frozen, 'quilt').fee, 760)
  assert.equal(sleepPlan(frozen, 'berth').fee, 760)
  assert.equal(Winter.quote(after, 'berth').fee, 1129)
  assert.deepEqual(Winter.lodging(frozen), Winter.lodging(after))
  assert.equal(Winter.emergency(frozen).price, Winter.emergency(after).price)
  const registered = act(frozen, 'winter', 'rent', 'berth')
  assert.equal(required(Winter.held(registered)).paid, 760)
  assert.equal(registered.l.cash, frozen.l.cash - 76000)
  assert.equal(Winter.quote(registered, 'berth', 1440).fee, 0)
  const charged = at(registered, hour + 23 * H)
  assert.equal(Winter.quote(charged, 'berth', 61).fee, 760)
  assert.equal(Winter.quote(charged, 'berth', 60).fee, 0)
  const old = copy(registered)
  const row = old.l.entries.at(-1)
  assert.ok(row != null)
  Object.assign(row, { amount: row.amount - 36900 })
  old.l.cash -= 36900
  assert.ok(W.validSave(old))
  assert.equal(required(Winter.held(restoreSave(copy(old)))).paid, 1129)
  old.l.cash += 100
  Object.assign(row, { amount: row.amount + 100 })
  assert.equal(W.validSave(old), false)
  const already = act(at(start, midnight(2) + 10 * H, 8), 'winter', 'register')
  assert.match(required(Winter.advisory(at(already, issue))).registration, /限价名册/)
  let total = early.berth.paid
  for (let d = first; d <= last; d++) {
    const r = Winter.quote({ ...valid, t: midnight(d - 1) + 20 * H }, 'berth')
    total += r.rate
    assert.ok('listed' in r)
    assert.equal(r.rate, Math.min(r.listed, 760))
  }
  assert.equal(total, 6150)
}
function rolling() {
  assert.equal(HousePower.docks.length, 13)
  assert.equal(new Set(HousePower.docks).size, 13)
  let planned = 0,
    quiet = 0
  for (const seed of [2030, 17, 701, 2047, 2048]) {
    const city = { ...start, seed }
    const window = Winter.windows(city)
    const used = new Set()
    for (let day = window.first - 1; day <= window.last + 1; day++) {
      const q = HousePower.rotation(city, day)
      if (!q) {
        quiet++
        continue
      }
      planned++
      assert.ok(day >= window.first && day <= window.last)
      const local = Disruption.grid(city, q.zone, day)
      assert.ok(local.demand >= 0.78 && local.power < 0.55)
      assert.ok(!used.has(q.zone))
      used.add(q.zone)
      assert.ok(HousePower.docks.includes(q.alternate))
      assert.notEqual(q.zone, q.alternate)
      assert.equal(q.start, midnight(day) + 11 * H)
      assert.equal(q.until, midnight(day) + 15 * H)
      assert.equal(q.issued, midnight(day - 1) + 6 * H)
      const atStation = { ...city, t: q.start, loc: q.zone }
      assert.ok(HousePower.openDocks(atStation).includes(q.alternate))
      assert.equal(HousePower.openDocks(atStation).length, 12)
      assert.ok(!HousePower.posted({ ...city, t: q.issued - 1 }).some((x) => x.day === day))
      assert.ok(HousePower.posted({ ...city, t: q.issued }).some((x) => x.day === day))
      assert.ok(!HousePower.posted({ ...city, t: q.until }).some((x) => x.day === day))
    }
  }
  assert.ok(planned > 0 && quiet > 10)
  const task = HousePower.rotation(start, peak)
  assert.ok(task)
  const booked = act(at(start, issue + 3 * H, 0), 'retrofit', 'order-used')
  const mounted = act(booked, 'retrofit', 'cell')
  const shipped = required(HousePower.status(mounted).order).ready
  const pack = act(at(mounted, shipped), 'retrofit', 'collect')
  const announced = act(at(pack, task.issued - 60, task.zone), 'wait', 30)
  assert.ok(announced.history.some((h) => h.at === task.issued && h.text === HousePower.rotationText(task)))
  const state = at(pack, task.start, task.zone)
  const job = Retrofit.offer(state, 'charge')
  assert.ok(job != null)
  const cutoff = task.start - job.min * 60
  assert.ok(job.reason.includes(W.zones[task.alternate][0]))
  assert.match(job.reason, /11:00 至 15:00/)
  const onTime = act(at(pack, cutoff, task.zone), 'retrofit', 'charge')
  assert.equal(onTime.t, task.start)
  assert.ok(onTime.retrofit != null)
  assert.equal(onTime.retrofit.power, 1440)
  for (const t of [cutoff + 60, task.start, task.until - 60]) {
    const s = at(pack, t, task.zone)
    assert.ok(job != null)
    assert.equal(refuse(s, 'retrofit', 'charge'), job.reason)
    assert.equal(HousePower.issue(s, job.min, true), '')
  }
  const dead = at(pack, task.start, task.alternate)
  dead.p.charge = 0
  assert.equal(required(Retrofit.offer(dead, 'charge')).reason, '')
  const alternate = act(dead, 'retrofit', 'charge')
  assert.ok(alternate.retrofit != null)
  assert.equal(alternate.retrofit.power, 1440)
  assert.ok(alternate.l.notes != null)
  assert.ok(dead.l.notes != null)
  assert.ok(alternate.l.notes < dead.l.notes)
  const restored = act(at(pack, task.until, task.zone), 'retrofit', 'charge')
  assert.ok(restored.retrofit != null)
  assert.equal(restored.retrofit.power, 1440)
  assert.equal(HousePower.openDocks(restored).length, 13)
  PowerBayRoom.select(state, 'bin', 'power')
  assert.ok(Retrofit.view(state).includes(W.zones[task.alternate][0]))
}
warning()
pricing()
rolling()
console.log(
  'Winter watch · free local notice, receipts, registration cutoff, 24-hour cap, prior saves, grid rotation and cash detours passed.'
)

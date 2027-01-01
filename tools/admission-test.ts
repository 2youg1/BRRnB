import { jsonCopy, required, restored as restoreState } from './service.ts'
import { runtime } from './game.ts'
import { launder } from './play-service.ts'
import assert from 'node:assert/strict'
import * as TellerService from './teller-service.ts'
import * as TransitService from './transit-service.ts'
import * as RetailService from './retail-service.ts'
import * as StudyService from './study-service.ts'
import FollowRoute from './follow-route.ts'
import PlayWork from './play-work.ts'
import type { WorldState, WorldCommand } from '../src/core'

const { Frost } = runtime

const { W } = runtime
const { Faces, Blocks, Library, Admission, Streetside, Tasks, TowerArt } = runtime
const base = W.step(W.create(2030), 'leave').s
function at(loc: number, h: number, m = 0, d = h < 10 ? 2 : 1) {
  const t = (d - 1) * W.D + h * W.H + m * 60
  return restoreState({
    ...structuredClone(base),
    t,
    loc,
    lastRest: t,
    lastMeal: t,
    schedule: [],
    civic: undefined,
  })
}
function act(s: WorldState, ...args: WorldCommand) {
  const r =
    args[0] === 'wallet'
      ? TellerService.play(s, ...args)
      : args[0] === 'walk'
        ? TransitService.play(s, ...args)
        : RetailService.play(s, ...args)
  assert.equal(r.error, undefined, [s.loc, W.when(s.t), JSON.stringify(args), r.error].join(' '))
  assert.equal(r.s.failure, '')
  assert.ok(Admission.valid(r.s))
  return r.s
}
function refused(s: WorldState, ...args: WorldCommand) {
  const old = structuredClone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|Cannot read|is not a function/)
  assert.deepEqual(r.s, old)
  assert.deepEqual(s, old)
  return r.error
}
function reload(s: WorldState) {
  const state = jsonCopy(s)
  assert.ok(W.validSave(state))
  return state
}
const enter = (s: WorldState, id: number) => act(s, 'floor', id)
const read = (s: WorldState, k: number) => StudyService.visit(s, act, Library.articles[k].id)
function reading() {
  const source = at(8, 10)
  const t = enter(source, 4)
  let s = read(t, 0)
  const until = t.t + 135 * 60
  assert.equal(required(s.inside).until, until)
  s = read(reload(s), 1)
  assert.equal(s.l.cash, source.l.cash)
  assert.match(refused(s, 'read', Library.articles[2].id), /余 15 分钟/)
  assert.match(refused(s, 'tenant', 4), /余 15 分钟/)
  Admission.voucher(s, 100)
  assert.equal(required(s.inside).until, until)
  s = act(s, 'wait', 360)
  assert.equal(s.inside, null)
  assert.equal(s.t, until)
  s = enter(s, 4)
  assert.match(Library.opening(s), /再登记/)
  s = act(s, 'wait', 180)
  assert.equal(s.inside, null)
  assert.equal(s.t, until + 43 * 60)
  assert.equal(read(enter(s, 4), 2).l.cash, source.l.cash)
  s = enter(at(8, 9), 2)
  const before = required(s.inside).until
  s = enter(read(s, 0), 4)
  assert.equal(required(s.inside).until, before)
  assert.equal(required(read(s, 1).inside).until, before)
  assert.ok(Blocks.plan(at(8, 7, 59), 8, 2).reason)
  assert.ok(Blocks.plan(at(8, 20, 58), 8, 2).reason)
  assert.match(Library.opening(enter(at(8, 17, 3), 4)), /闭馆/)
  assert.equal(Library.opening(enter(at(8, 17, 3), 2)), '')
  const late = read(enter(at(8, 19, 54), 2), 0)
  assert.equal(late.t, 21 * W.H)
  assert.equal(late.inside, null)
  const early = read(enter(at(8, 11), 2), 0)
  assert.equal(Library.opening(early), '')
  for (const crowded of [at(8, 12), at(8, 10, 0, 6), { ...at(8, 10, 0, 65), scenario: 'ice' as const }]) {
    const f = Blocks.plan(crowded, 8, 2)
    assert.equal(f.seats, 0)
    assert.match(f.reading, /满座/)
    assert.ok(required(Blocks.plan(crowded, 8, 4).seats) > 0)
    const a = enter(crowded, 2)
    assert.equal(required(a.inside?.until) - a.t, 25 * 60)
    refused(a, 'tenant', 2)
    refused(a, 'read', Library.articles[0].id)
    assert.equal(Library.opening(enter(a, 4)), '')
    const b = act(a, 'wait', 360)
    assert.equal(b.t, a.t + 25 * 60)
    if (W.minute(b) + 18 < 11 * 60 || crowded.scenario === 'ice') refused(b, 'floor', 2)
    assert.doesNotMatch(TowerArt.windowView(a, 8, 2), /NaN|undefined/)
  }
  const quiet = at(8, 9)
  quiet.l.cash = 0
  quiet.l.notes = 0
  assert.equal(read(enter(quiet, 4), 0).l.cash, 0)
}
function residents() {
  let doors = 0
  for (const p of Faces.all) {
    let s = at(p.zone, p.start)
    const f = Blocks.floor(p)
    if (f) {
      doors++
      assert.ok(required(Faces.person(s, p.id)).reason)
      s = enter(s, f.id)
    }
    const v = required(Faces.person(s, p.id))
    assert.equal(v.reason, '', p.name)
    const index = required(v.scene).choices.findIndex((c) => !c.cost && !c.needs)
    assert.ok(index >= 0, p.name)
    assert.ok(required(act(s, 'meet', p.id, index).faces)[p.id].length)
  }
  assert.equal(doors, 15)
  assert.equal(Faces.all.length, 144)
}
function visitors() {
  for (const [z, duration] of [
    [1, 50],
    [3, 35],
    [4, 75],
    [5, 55],
    [7, 35],
    [8, 45],
    [10, 70],
    [11, 45],
  ] as const) {
    const initial = at(z, 11)
    const arrived = enter(initial, 1)
    assert.equal(Streetside.closing(arrived), arrived.t + duration * 60)
    const exit = act(reload(arrived), 'wait', 360)
    assert.equal(exit.t, required(arrived.inside).until)
    assert.equal(exit.inside, null)
    refused(exit, 'floor', 1)
    const job = enter(exit, 0)
    assert.equal(required(job.inside).direct, true)
    refused(job, 'wait', 30)
    const covered = act(exit, 'walk', 'porch')
    assert.deepEqual(covered.indoor, exit.indoor)
    const tour = act(initial, 'walk', 'porch')
    assert.equal(required(tour.indoor)[z].visitor, initial.t + duration * 60)
    assert.equal(tour.inside, null)
    Admission.voucher(exit, 0)
    refused(exit, 'floor', 1)
    Admission.voucher(exit, 8)
    Admission.voucher(exit, 8)
    const receipt = enter(exit, 1)
    assert.equal(required(receipt.inside).until, exit.t + 65 * 60)
    assert.equal(act(receipt, 'wait', 180).inside, null)
    const staff = { ...initial, docks: { [z]: initial.t + W.D } }
    const free = enter(staff, 1)
    const pause = act(free, 'wait', 30)
    assert.equal(required(enter(pause, 0).inside).until, required(free.inside).until)
    assert.notEqual(Blocks.plan(act(free, 'wait', 180), z, 1).gate.label, '工牌通道')
  }
  const close = act(enter(at(3, 11), 1), 'wait', 30)
  assert.match(refused(close, 'tenant', 1), /时间不够/)
  assert.equal(act(close, 'wait', 60).t, close.t + 5 * 60)
  const old = at(4, 11)
  old.inside = { zone: 4, floor: 1 }
  assert.equal(act(reload(old), 'wait', 360).inside, null)
  const oldSeat = at(8, 10)
  oldSeat.inside = { zone: 8, floor: 4, until: 18 * W.H }
  assert.equal(act(reload(oldSeat), 'wait', 360).t, oldSeat.t + 135 * 60)
  assert.ok(Blocks.plan({ ...at(3, 14), docks: { 3: 14 * W.H + 60 } }, 3, 2).reason)
}
function errands() {
  const start = enter(at(8, 10), 4)
  let s = act(start, 'wallet', 'draw', 20)
  assert.equal(s.inside, null)
  assert.equal(Admission.atmInside(s, 0), false)
  assert.equal(Admission.atmInside(s, 3), true)
  s = act(reload(s), 'wallet', 'deposit', 20)
  assert.equal(Admission.atmInside(s, 0), false)
  s = act(s, 'wallet', 'draw', 20)
  assert.equal(Admission.atmInside(s, 0), true)
  assert.equal(s.l.cash, start.l.cash)
  const washed = launder({ ...start, items: { towel: true } }, 'uniform')
  assert.equal(washed.inside, null)
  assert.equal(washed.l.cash, start.l.cash)
  assert.ok(!washed.items.towel)
  refused(washed, 'laundry', 'use', 'uniform')
  const moved = act(start, 'wallet', 'mobile')
  assert.deepEqual(moved.inside, start.inside)
}
function working() {
  let s = enter(at(8, 10), 4)
  const start = s.t
  s = act(enter(s, 0), 'clockin', 8)
  assert.equal(s.inside, null)
  assert.ok(s.bench)
  const cash = s.l.cash
  s = act(s, 'care', 'warm')
  assert.equal(s.l.cash, cash)
  assert.equal(Admission.breakPlan(s).fee, 5)
  s = act(reload(s), 'tend', 'dry')
  assert.equal(s.l.cash, cash - 500)
  assert.equal(Admission.breakPlan(s).fee, 5)
  const answer = (t: Parameters<typeof Tasks.grade>[0]) =>
    t.items.findIndex((_, n: number) => required(Tasks.grade(t, n)).ok)
  s = act(s, 'task', answer(required(s.bench).task))
  assert.ok(s.workMinutes >= 90)
  assert.equal(Admission.breakPlan(s).fee, 0)
  s = act(s, 'tend', 'dry')
  assert.equal(Admission.breakPlan(s).fee, 5)
  s = act(s, 'clockout', 0)
  s = act(s, 'task', answer(required(s.bench).task))
  assert.equal(s.inside, null)
  assert.ok(s.workMinutes > 120 && s.t > start + 135 * 60)
  assert.equal(s.shift, null)
  assert.ok(W.validSave(s))
  const first = act(at(4, 22), 'care', 'warm')
  assert.equal(Admission.breakPlan(first).fee, 0)
  assert.equal(required(first.inside).until, first.t + 40 * 60)
  const extra = act(first, 'care', 'warm')
  assert.equal(Admission.breakPlan(extra).fee, 9)
  const last = act(extra, 'care', 'warm')
  assert.equal(Admission.breakPlan(last).open, false)
  refused(last, 'tend', 'dry')
  refused(last, 'care', 'warm')
  const urgent = { ...first, l: { ...first.l, cash: 0, notes: 0 }, frost: { ...required(first.frost), load: 70 } }
  assert.ok(Frost.canShelter(urgent))
  assert.equal(act(urgent, 'care', 'shelter').l.cash, 0)
}
reading()
residents()
visitors()
errands()
working()
console.log(
  'Admission · 144 residents, 15 indoor contacts, 8 buildings, rotating free reading, emergency shelter, lobby, vouchers, ATMs, laundry and shift breaks passed.'
)
function approvals() {
  const { Trades, Academy, Bench } = runtime
  const missing = (q: { failed: readonly { name: string }[] }) => q.failed.map((t) => t.name)
  for (let seed = 2020; seed < 2040; seed++) {
    const city = act(act(act(W.begin(seed), 'opening', 'skip'), 'leave'), 'opening', 'skip')
    const starting = Trades.plan(city, 0)
    assert.ok(starting.review.open)
    assert.equal(starting.review.reason, '')
    assert.equal(starting.reason, '')
    const first = required(W.orders(city).find((j) => j.type === 'local'))
    assert.ok(Admission.freight(city, first, 'reserve').open)
    assert.ok(Admission.freight(city, first, 'load').open)
  }
  const all = Trades.all.map((j) => Trades.plan(base, j.zone).review)
  assert.equal(new Set(all.map((r) => r.title)).size, 24)
  for (const q of all) {
    assert.ok(q.checks.length >= 12)
    assert.equal(
      q.open,
      q.checks.every((t) => t.ok)
    )
    assert.equal(q.reason, q.failed[0]?.reason || '')
    assert.ok(q.failed.every((t) => t.reason.length))
    assert.doesNotMatch(Admission.card(q), /undefined|NaN/)
  }
  const v = at(0, 10)
  required(v.physio).eyes = 85
  required(v.physio).wet = 91
  required(v.frost).numb = 60
  const review = Trades.plan(v, 0).review
  assert.deepEqual(missing(review), ['辨读细字', '手指灵活', '干燥衣袖'])
  assert.match(Admission.card(review), /nav:care/)
  assert.equal(refused(v, 'clockin', 0), review.reason)
  const watched = act(v, 'tend', 'look')
  assert.ok(!missing(Trades.plan(watched, 0).review).includes('辨读细字'))
  const dry = act(watched, 'tend', 'dry')
  assert.ok(!missing(Trades.plan(dry, 0).review).includes('干燥衣袖'))
  const slope = at(9, 7, 0, 4)
  assert.deepEqual(missing(Trades.plan(slope, 9).review), ['备好外套', '防护手套'])
  const coat = act(slope, 'buy', 'jacket')
  assert.deepEqual(missing(Trades.plan(coat, 9).review), ['防护手套'])
  refused(coat, 'clockin', 9)
  const trip = FollowRoute
  const outbound = trip(coat, 'travel', 0)
  assert.ok(!outbound.error, outbound.error)
  const equipped = act(outbound.s, 'buy', 'gloves')
  const inbound = trip(equipped, 'travel', 9)
  assert.ok(!inbound.error, inbound.error)
  const protectedWorker = inbound.s
  assert.ok(Trades.plan(protectedWorker, 9).review.open)
  const signed = act(protectedWorker, 'clockin', 9)
  assert.ok(signed.bench)
  const desk = at(5, 10, 0, 4)
  desk.p.charge = 0
  required(desk.access).addressUntil = 2
  const incomplete = Trades.plan(desk, 5).review
  for (const field of ['任意两天出工记录', '回执地址', '报到楼层', '手机可用电量'])
    assert.ok(missing(incomplete).includes(field))
  assert.doesNotMatch(Admission.card(incomplete, true), /本批工票|五日轮班|当日排班/)
  const approved = at(0, 10)
  const assigned = act(approved, 'clockin', 0)
  const legacy = reload(assigned)
  required(legacy.physio).eyes = 95
  delete required(legacy.shift).attendance
  assert.ok(W.validSave(legacy))
  assert.ok(Bench.hiring(legacy, 0).tests.some((t) => t[1]))
  const answers = PlayWork
  const finished = answers(
    legacy,
    'task',
    required(legacy.bench).task.items.findIndex(
      (_, n) => required(Tasks.grade(required(legacy.bench).task, n)).ok
    )
  )
  assert.ok(!finished.error, finished.error)
  assert.ok(finished.s.shift)
  const night = at(8, 20, 0, 65)
  night.p.charge = 12
  assert.deepEqual(missing(Academy.plan(night).review), ['巡逻外套', '手机照明'])
  refused(night, 'academy')
  night.items.jacket = true
  assert.deepEqual(missing(Academy.plan(night).review), ['手机照明'])
  night.p.charge = 98
  assert.match(refused(night, 'academy'), /捂热/)
  const warm = act(night, 'warm')
  assert.ok(W.power(warm).usable >= 90)
  const lit = act(warm, 'academy')
  assert.equal(lit.p.charge, warm.p.charge - 90)
  const shop = act(at(0, 18), 'grocer', 'mart', { items: { d80: 1, d81: 1 } })
  const campus = trip(shop, 'travel', 8)
  assert.ok(!campus.error, campus.error)
  const lamp = act(act(campus.s, 'wait', 60), 'ration', 'd80', 'lamp')
  lamp.p.charge = 0
  assert.equal(Academy.plan(lamp).review.energy, 0)
  const dark = act(lamp, 'academy')
  assert.equal(dark.p.charge, 0)
  assert.ok(required(dark.shift).academy)
  const booth = enter({ ...at(5, 10, 0, 4), workDays: [1, 2] }, 0)
  const scanned = act(booth, 'clockin', 5)
  assert.equal(scanned.p.charge, booth.p.charge - 65)
  assert.match(refused({ ...booth, p: { ...booth.p, charge: 0 } }, 'clockin', 5), /电量不足/)
  night.p.charge = night.p.capacity
  assert.ok(Academy.plan(night).review.open)
  assert.ok(Admission.card(Academy.plan(night).review).includes('手机照明'))
  const normal = at(8, 20)
  assert.ok(Academy.plan(normal).review.open)
  function longDay(s: WorldState) {
    const v = structuredClone(s)
    v.lastRest = 0
    v.trail = [{ start: v.t - 8 * W.H, end: v.t, from: v.loc, to: v.loc, kind: 'work', label: '上一班' }]
    Object.assign(required(v.physio), { pressure: 91, debt: 79 })
    assert.equal(W.workSinceRest(v), 480)
    assert.ok(W.tired(v))
    return v
  }
  assert.ok(Academy.plan(longDay(normal)).review.open)
  const source = at(0, 10)
  const order = required(W.orders(source).find((j) => j.type === 'lock'))
  assert.ok(Admission.freight(longDay(source), order, 'reserve').open)
  assert.ok(Trades.plan(longDay(source), 0).review.open)
  required(source.physio).eyes = 90
  assert.match(refused(source, 'reserve', order.id), /望远/)
  const fresh = act(source, 'tend', 'look')
  const held = act(fresh, 'reserve', order.id)
  held.door = 4
  held.l.notes = 0
  held.l.cash = 0
  held.thirst = 95
  const review2 = Admission.freight(held, required(held.job), 'load')
  assert.ok(missing(review2).includes('车门封签'))
  assert.ok(missing(review2).includes('班前补给'))
  assert.ok(missing(review2).some((s) => s.startsWith('垫付')))
  assert.equal(refused(held, 'load'), review2.reason)
  console.log(
    'Hiring · 20 playable openings, 24 distinct checks, night, recovery, old shift and prepayment passed.'
  )
}
approvals()

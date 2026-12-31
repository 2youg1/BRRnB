import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import { restored as restoreState, jsonCopy, required } from './service.ts'

const { Blocks, Workdesk, Workload } = runtime
const { W } = runtime
const { Trades: T, Dispatch: D } = runtime

function step(s: State, ...args: WorldCommand) {
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.ok(W.validSave(jsonCopy(r.s)))
  return r.s
}
function at(seed: number, z = 0, day = 6, h = 450, tier = 2) {
  const t = (day - 1) * W.D + h * 60
  const s: State = {
    ...step(W.create(seed), 'leave'),
    t,
    loc: z,
    lastRest: t,
    lastMeal: t,
    civic: undefined,
    schedule: [],
    subs: { jobs: { tier, until: t + W.D } },
    items: { tool: true, jacket: true, gloves: true },
    access: { addressUntil: 100, soil: 0 },
  }
  W.restore(s)
  return s
}
function denied(s: State, z: number | string) {
  const record = JSON.stringify(s)
  assert.ok(W.step(s, 'dispatch', 'call', z).error)
  assert.equal(record, JSON.stringify(s))
}
function arrive(s: State, z: number) {
  const a = through(step, step(s, 'travel', z))
  return Blocks.hubs[z] ? step(a, 'floor', 0) : a
}
const ui = {
  label: (x: string) => x,
  fee: String,
  travel: () => '',
  act: () => '',
  row: (go: string, ...text: string[]) => go + ' ' + text.join(' '),
  line: () => '',
  primary: (id: string) => id,
  note: (t: string) => t,
  timeLeft: String,
}
for (const [seed, z] of [
  [2030, 1],
  [17, 8],
] as const) {
  const s = at(seed)
  const before = JSON.stringify(s)
  const shift = T.trip(s, z)
  const old = D.published(s, z)
  assert.ok(required(old).open && required(old).stale && !required(old).phone)
  assert.equal(required(old).at, 4 * W.D + 9 * W.H)
  assert.equal(shift.report, 450 + shift.road.min + shift.upstairs)
  assert.equal(shift.net, shift.pay - shift.cost)
  assert.ok(Workdesk.trade(s, ui, z).includes('dispatch:call:' + z))
  assert.doesNotMatch(Workdesk.trade(s, ui, z), /当日排班|今天不加人|本批余|不加人|劳损/)
  assert.equal(before, JSON.stringify(s))
  const direct = arrive(s, z)
  const refused = W.step(direct, 'clockin', z)
  assert.match(required(refused.error), /今天不加人/)
  assert.equal(direct.t - s.t, (shift.road.min + shift.upstairs) * 60)
  assert.equal(s.l.cash - direct.l.cash, shift.advance * 100)
  const called = step(s, 'dispatch', 'call', String(z))
  const answered = D.published(called, z)
  assert.ok(required(answered).phone && !required(answered).stale && !required(answered).open)
  assert(answered != null)
  assert.equal(answered.reason, refused.error)
  assert.equal(answered.at, called.t)
  assert.equal(called.t - s.t, 4 * 60)
  assert.ok(s.p.charge - called.p.charge >= D.phone(s, z).energy)
  assert.equal(called.l.cash, s.l.cash)
  assert.equal(called.job, null)
  const restored = restoreState(jsonCopy(called))
  assert.deepEqual(D.published(restored, z), answered)
  assert.equal(W.step(arrive(restored, z), 'clockin', z).error, refused.error)
  assert.ok(D.clue(step(restored, 'travel', z), z).includes(answered.reason))
  assert.equal(D.clue(step(s, 'travel', z), z), '')
  assert.equal(required(D.published({ ...s, t: 5 * W.D + 9 * W.H }, z)).reason, refused.error)
  const dayAfter = { ...called, t: called.t + W.D, subs: { jobs: { tier: 1, until: called.t + 2 * W.D } } }
  assert.equal(D.published(dayAfter, z), null)
  assert.equal(D.published({ ...called, subs: {} }, z), null)
  assert.equal(D.published({ ...called, p: { ...called.p, charge: 0 } }, z), null)
  for (const calls of [{ [z]: called.t + 1 }, { 25: 0 }, { 1: -1 }, { 1: '0' }, []])
    assert.ok(!W.validSave({ ...called, access: { ...called.access, calls } }))
}
const early = at(2030, 0, 6, 450, 1)
assert.equal(D.published(early, 1), null)
assert.ok(required(D.published(step(early, 'dispatch', 'call', 1), 1)).phone)
for (const z of [0, -1, 24, 'bad', '08']) denied(early, z)
denied({ ...early, subs: {} }, 1)
denied({ ...early, p: { ...early.p, charge: 0 } }, 1)
denied(Object.assign({ ...early }, { l: { ...early.l, bill: { arrears: 5 } } }), 1)
const raw = at(2030, 22, 25, 500)
const tired = {
  ...raw,
  workload: { ...Workload.create(), focus: 65.4 },
  tank: { id: 'thin-0', raw: 49, last: raw.t - 3 * W.H, prime: 0 },
}
const call = step(tired, 'dispatch', 'call', 17)
assert.ok(required(D.published(call, 17)).open)
assert.ok(!Workload.permitted(call, 17))
assert.equal(Workdesk.trade(call, ui, 17), Workdesk.trade({ ...call, workload: Workload.create() }, ui, 17))
const arrival = arrive(call, 17)
assert.match(required(W.step(arrival, 'clockin', 17).error), /看串了/)
const late = at(2030, 0, 1, 9 * 60 + 58)
const closed = step(late, 'dispatch', 'call', 1)
assert.ok(!required(D.published(closed, 1)).open)
assert.match(required(D.published(closed, 1)).reason, /已收/)
const v = at(17, 0, 1, 600)
const j = W.orders(v).find((a) => a.type === 'clean')
const order = T.freight(v, required(j))
assert(order.haul.energy != null)
assert(order.road.energy != null)
assert.equal(order.road.energy.to, order.haul.energy.from)
assert(j != null)
assert.equal(order.advance, order.road.fee + order.haul.fee + j.cost)
assert.equal(order.net, j.gross - j.cost - order.road.energy.total - order.haul.energy.total)
assert.equal(order.minutes, order.road.min + order.wait + order.load + order.drive)
assert.equal(order.due, order.done)
const signed = step(v, 'reserve', j.id, 'remote')
const expired = { ...signed, subs: {} }
assert.equal(T.freight(expired, { ...j, gross: 1000 }).gross, j.gross)
assert.ok(Workdesk.job(expired, ui, j, true, 'remote').includes('已留单'))
assert.ok(!Workdesk.job({ ...v, subs: {} }, ui, j, false, 'remote').includes(j.name))
const posts = new Set()
for (const { zone, name } of T.all) {
  const fresh = at(2030, zone)
  const tired = { ...fresh, strain: 96 }
  assert.equal(T.plan(tired, zone).pressure, true)
  const ad = Workdesk.trade(fresh, ui, zone)
  assert.ok(ad.includes(name))
  assert.doesNotMatch(ad, /容易出错|明早手上|返工风险|undefined/)
  assert.equal(Workdesk.trade(tired, ui, zone), ad)
  posts.add(required(ad.match(/([^。>]+。)返工扣件钱/))[1])
}
assert.equal(posts.size, T.all.length)
try {
  const depot = at(2030)
  for (const snow of [false, true]) {
    Object.assign(runtime, {
      W: {
        ...W,
        weather: () => ({ sky: snow ? '大雪' : '多云' }),
        forecast: () => ({ sky: snow ? '晴' : '小雪', storm: !snow }),
      },
    })
    assert.equal(Workdesk.depot(depot).includes('wd-flurry'), snow)
  }
} finally {
  Object.assign(runtime, { W })
}
const end = at(17, 0, 99, 480)
const lock = W.orders(end).find((a) => a.type === 'lock' && a.from === 0)
assert.match(T.freight(end, required(lock)).payday, /季后应收/)
console.log(
  'Two old notices, two calls and four commutes, late answer, fatigue refusal, subscription, saved calls and route costs passed.'
)

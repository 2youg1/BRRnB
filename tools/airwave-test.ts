import type { RadioTicket } from '../src/airwave'
import { required, rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import route from './follow-route.ts'
import * as lottery from './lottery-service.ts'
import type { WorldState, WorldCommand } from '../src/core'

const { Parking } = runtime

const { W, Slot } = runtime
const { Airwave: R, Nightmail, Driving, Venues } = runtime
const { D, H } = W

const clone = structuredClone
const base = W.step(W.create(2030), 'leave').s
function fixture(hour = 22, loc = 0, day = 1) {
  const t = (day - 1) * D + hour * H
  return { ...clone(base), loc, t, lastMeal: t, lastRest: t - 5 * H }
}
function read(s: WorldState) {
  const { state, reason } = Slot.read(JSON.stringify(s))
  assert.ok(state, reason)
  assert.deepEqual(state.airwave, s.airwave)
  return state
}
function step(s: WorldState, ...args: WorldCommand) {
  const before = clone(s)
  const out = W.step(s, ...args)
  assert.deepEqual(s, before)
  assert.equal(out.error, undefined, JSON.stringify(args) + ' · ' + out.error)
  assert.ok(W.validSave(out.s))
  return read(out.s)
}
function refuse(s: WorldState, ...args: unknown[]) {
  const before = clone(s)
  const out = rawStep(s, ...args)
  assert.ok(out.error, JSON.stringify(args))
  assert.doesNotMatch(out.error, /undefined|not a function|cannot read/i)
  assert.equal(out.s, s)
  assert.deepEqual(s, before)
  assert.deepEqual(out.events, [])
}
const args = (s: WorldState, a: string, n?: number | string | null): WorldCommand => [
  'airwave',
  a,
  String(required(s.airwave).rev) + (n === undefined ? '' : '.' + n),
]
const turn = (s: WorldState, a: string, n?: number | string | null) => step(s, ...args(s, a, n))
const deny = (s: WorldState, a: string, n?: string | number | null) => refuse(s, ...args(s, a, n))
const enter = (s: WorldState) => step(s, 'airwave', 'enter', 'radio')
const aim = (s: WorldState, n: number) => (required(s.airwave).dial === n ? s : turn(s, 'dial', n))
const clip = (s: WorldState, station: { fm: number }) => turn(aim(s, station.fm), 'record')
const begin = (s: WorldState) => {
  const r = R.report(s)
  return turn(clip(clip(s, r.first), r.second), 'flip')
}
const mark = (s: WorldState, i: number, error = false) => {
  const r = R.report(s)
  const word = i ? r.condition : r.road
  const n = (r.choices[i].indexOf(word) + Number(error)) % 3
  return turn(s, 'write', String(i) + n)
}
const written = (s: WorldState) => mark(mark(begin(enter(s)), 0), 1)
const post = (s: WorldState) => turn(written(s), 'send')
const reply = (s: WorldState) => turn(aim(s, 1061), 'read')
function patrol(s: WorldState) {
  const dry = { ...clone(s), tank: { id: 'thin-0', raw: 0, last: -1, prime: 0 } }
  delete dry.parking
  Parking.arrive(dry, null)
  dry.t = 11 * H - 5
  return read(dry)
}
const onAir = patrol(aim(enter(fixture(10)), 968))
const impound = turn(onAir, 'record')
assert.ok(Parking.impounded(impound))
assert.ok(!R.parked(impound) && !Venues.active(impound))
assert.equal(impound.t, 11 * H)
assert.deepEqual(R.ticket(impound), R.ticket(onAir))
for (const from of ['radio', 'cabin'] as const) {
  refuse(impound, 'airwave', 'enter', from)
  const legacy = { ...impound, airwaveShift: { from } }
  deny(legacy, 'record')
  assert.ok(!W.validSave(legacy))
  assert.deepEqual(read(legacy), impound)
}
const posting = patrol(written(fixture(10)))
const held = turn(posting, 'send')
assert.ok(Parking.impounded(held) && !held.airwaveShift)
assert.equal(held.t, 11 * H)
assert.deepEqual(R.ticket(held), R.ticket(posting))
assert.ok(!held.history.some((e) => e.title === '废票背面'))
const booth = step(held, 'camp', 'permit')
const released = step(step(booth, 'camp', 'stay'), 'permit')
assert.ok(R.parked(released))
assert.ok(required(R.ticket(turn(enter(released), 'send'))).sent)
const active = enter(fixture())
assert.equal(Venues.active(active), 'airwave')
assert.equal(required(R.ticket(active)).paper, -1)
assert.equal(R.report(active).first.fm, 968)
assert.equal(R.report(active).second.fm, 1035)
assert.equal(R.report(active).road, '雪线支路')
for (const candidate of [
  W.create(),
  active,
  Object.assign({ ...base }, { garage: { type: 'none' } }),
  Object.assign({ ...base }, { parking: { hold: {} } }),
  { ...base, loaded: true },
])
  refuse(candidate, 'airwave', 'enter', 'radio')
refuse(base, 'airwave', 'enter', 'other')
refuse(active, 'wait', '60')
refuse(active, 'listen', 'read')
refuse(active, 'airwave', 'flip', '0.x')
refuse(active, 'airwave', 'flip', [0])
refuse(active, 'airwave', 'write', '0.0.1')
for (const n of [879, 1081, 880, '+923', '9e2', '923.5', null]) deny(active, 'dial', n)
deny(active, 'record')
deny(active, 'write', '00')
deny(active, 'send')
deny(active, 'read')
deny(active, 'next')
const first = clip(active, R.report(active).first)
assert.equal(first.t - active.t, 12)
deny(first, 'record')
const partial = turn(first, 'flip')
deny(partial, 'write', '10')
const pencil = mark(partial, 0)
const away = turn(pencil, 'leave')
assert.ok(!Venues.active(away))
const back = step(away, 'airwave', 'enter', 'cabin')
assert.deepEqual(R.ticket(back), R.ticket(pencil))
const second = clip(back, R.report(back).second)
const wrong = mark(second, 1, true)
deny(wrong, 'send')
deny(mark(mark(wrong, 1), 0, true), 'send')
const correct = mark(wrong, 1)
const submit = args(correct, 'send')
const sent = step(correct, ...submit)
assert.equal(required(R.ticket(sent)).sent, sent.t)
assert.ok(R.ready(sent))
assert.ok(R.waiting(sent))
assert.ok(!R.waiting({ ...sent, phoneOff: true }))
refuse(sent, ...submit)
deny(sent, 'send')
deny(sent, 'flip')
deny(sent, 'read')
const opened = reply(sent)
assert.equal(opened.t - sent.t, 20)
assert.equal(opened.t - active.t, 82)
assert.equal(required(R.ticket(opened)).read, opened.t)
assert.equal(required(opened.history.at(-1)).title, '夜泊回信')
assert.match(required(opened.history.at(-1)).text, /雪线支路/)
assert.deepEqual(opened.l, active.l)
assert.equal(opened.played, 0)
assert.equal(opened.story, 0)
assert.equal(opened.relax, active.relax)
assert.ok(!opened.nightmail)
assert.ok(!W.validSave({ ...opened, airwave: undefined, airwaveShift: undefined }))
deny(opened, 'read')
deny(opened, 'next')
deny(enter(turn(opened, 'leave')), 'read')

const day = post(fixture(12))
assert.ok(!R.ready(day))
deny(aim(day, 1061), 'read')
const midnight = reply(post(fixture(23 + 59 / 60)))
assert.equal(W.day(midnight), 2)
assert.equal(midnight.t, D + 16)
assert.ok(!R.next(midnight))
const recovered = turn({ ...opened, t: D + 10 * H }, 'next')
assert.equal(required(recovered.airwave).tickets.length, 2)
assert.deepEqual(required(recovered.airwave).tickets[0], R.ticket(opened))
deny(recovered, 'next')
const nearClose = aim({ ...day, t: D + 5 * H - 7, lastMeal: D, lastRest: D - H }, 1061)
const cut = turn(nearClose, 'read')
assert.equal(cut.t, D + 5 * H)
assert.ok(!required(R.ticket(cut)).read)
assert.ok(nearClose.p.charge - cut.p.charge > 2 && nearClose.p.charge - cut.p.charge < 3)
deny(cut, 'read')
const later = reply({ ...cut, t: D + 22 * H, lastMeal: D + 22 * H, lastRest: D + 15 * H })
assert.deepEqual(
  required(later.history.at(-1)).text,
  Nightmail.reply(day, required(R.ticket(day)), R.report(day))
)
assert.equal(later.history.filter((e) => e.title === '夜泊回信').length, 1)

for (const action of ['send', 'read']) {
  const s = action === 'send' ? correct : aim(sent, 1061)
  deny({ ...s, phoneOff: true }, action)
  deny({ ...s, p: { ...s.p, charge: 0 } }, action)
  const cost = action === 'send' ? 8 : 6
  const warm = { ...s, warmUntil: s.t + H }
  deny({ ...warm, p: { ...s.p, charge: cost - 0.01 } }, action)
  const interrupted = turn({ ...warm, p: { ...s.p, charge: cost } }, action)
  assert.deepEqual(R.ticket(interrupted), R.ticket(s))
  assert.equal(required(interrupted.history.at(-1)).title, '电台断讯')
  assert.equal(interrupted.p.charge, 0)
  assert.equal(interrupted.t - s.t, 20)
}
const weak = enter(fixture(12, 9, 66))
assert.ok(R.reception(weak).weak)
assert.equal(clip(weak, R.report(weak).first).t - weak.t, 24)
const outage = enter(fixture(12, 9, 70))
assert.ok(R.reception(outage).off)
deny(aim(outage, R.report(outage).first.fm), 'record')
const dark = enter({ ...fixture(), phoneOff: true })
assert.equal(clip(dark, R.report(dark).first).t - dark.t, 12)
const stopped = turn({ ...correct, t: W.end - 7, lastMeal: W.end - 10, lastRest: W.end - 2 * H }, 'send')
assert.equal(stopped.t, W.end)
assert.equal(stopped.mode, 'end')
assert.ok(!required(R.ticket(stopped)).sent && !Venues.active(stopped))
assert.ok(correct.p.charge - stopped.p.charge < 4)
const final = clip(
  { ...active, t: W.end - 6, lastMeal: W.end - 10, lastRest: W.end - 2 * H },
  R.report(active).first
)
assert.equal(final.mode, 'end')
assert.equal(required(R.ticket(final)).clips, 0)
assert.ok(!R.notice(fixture(12, 0, 100)).includes('明日'))

for (const [d, z, text] of [
  [28, 4, '东站洗衣房停水'],
  [66, 9, '热水袋暂停灌装'],
] as const) {
  const s = fixture(12, z, d)
  const check = () => {
    assert.ok(R.notice(s).includes('明日'))
    assert.ok(!R.notice(s).includes(text))
    const v = R.report(s, { at: s.t, zone: z, paper: -1, back: false, clips: 0, marks: [] })
    assert.ok(!v.clips.join('').includes(text))
    assert.ok(!Nightmail.reply(s, { at: s.t, zone: z }, v).includes(text))
  }
  check()
  s.subs.info = { tier: 1, until: s.t }
  check()
  s.subs.info.until++
  assert.ok(R.notice(s).includes('明日 · ' + text))
  assert.ok(!R.notice({ ...s, phoneOff: true }).includes(text))
  s.t += D
  assert.ok(R.notice(s).includes('今日 · ' + text))
}
const subscribed = step(fixture(12), 'subscribe', 'fun', 1)
const watched = step(subscribed, 'listen', 'read')
const oldLetter = clone(watched.nightmail)
const free = turn(reply(post({ ...watched, t: 22 * H })), 'leave')
assert.deepEqual(free.nightmail, oldLetter)
assert.equal(free.story, watched.story)
assert.equal(free.played, watched.played)
refuse(free, 'listen', 'read')
refuse(free, 'listen', 'film')

const scratch = lottery.play(fixture(10, 4), 10, step)
const scratchDone = reply(post({ ...scratch, t: 22 * H }))
const paper = required(R.ticket(scratchDone)).paper
assert.equal(required(R.stub(scratchDone, paper, 22 * H)).stamp, '核销')
assert.deepEqual(scratchDone.lottery, scratch.lottery)
assert.deepEqual(scratchDone.l, scratch.l)
refuse(turn(scratchDone, 'leave'), 'lottery', 'claim')
const unclaimed = step(step(fixture(10, 4), 'lottery', 'choose', '0'), 'lottery', 'pay', 'mobile')
assert.equal(R.stub(unclaimed, unclaimed.l.entries.length - 1, unclaimed.t), null)
const permit = route(base, 'permit').s
const until = required(permit.parking).local[0].permit
assert.equal(required(R.ticket(enter({ ...permit, t: until - 1 }))).paper, -1)
const clipped = reply(post({ ...permit, t: until }))
const used = required(R.stub(clipped, required(R.ticket(clipped)).paper, clipped.t))
assert.equal(used.name, '北岸换班场')
assert.equal(used.stamp, '过期')
assert.equal(required(clipped.parking).local[0].permit, until)
assert.deepEqual(clipped.l, permit.l)
assert.equal(required(R.ticket(turn({ ...clipped, t: D + 12 * H }, 'next'))).paper, -1)
for (const [from, to] of [
  [2, 8],
  [7, 11],
] as const) {
  const road = step(fixture(13, from), 'travel', `${to}`)
  assert.ok(R.tunnel(Driving.observe(road)))
  refuse(road, 'airwave', 'enter', 'radio')
  assert.ok(!R.tunnel({ road: Driving.observe(road).road, a: { bay: 'here' } }))
  assert.equal(route.finish(road).s.loc, to)
}
for (const patch of [
  (q) => (q.clips = 1),
  (q) => (q.marks[0] = -1),
  (q) => (q.read = required(q.read) + 1),
  (q) => (q.zone = -1),
  (q) => delete q.sent,
  (q) => delete q.read,
  (q) => q.marks.push(1),
  (q) => (q.paper = 0),
  (q) => Reflect.set(q, 'code', 10),
  (q) => (q.at = W.end),
] satisfies ((q: RadioTicket) => unknown)[]) {
  const corrupt = clone(opened)
  patch(required(R.ticket(corrupt)))
  assert.equal(W.validSave(corrupt), false)
}
for (const patch of [
  { dial: 800 },
  { rev: '4' },
  { tickets: [] },
  { tickets: [R.ticket(opened), R.ticket(opened)] },
])
  assert.ok(!W.validSave({ ...opened, airwave: { ...opened.airwave, ...patch } }))
for (let d = 1; d <= 100; d++)
  for (let z = 0; z < 24; z++) {
    const q = { at: (d - 1) * D + 10 * H, zone: z, paper: -1, back: false, clips: 0, marks: [] }
    const row = R.report(base, q)
    assert.ok(row.road && row.target && row.condition)
    assert.notEqual(row.first.fm, row.second.fm)
    for (const choice of row.choices) assert.equal(new Set(choice).size, 3)
    assert.ok(row.choices[0].includes(row.road) && row.choices[1].includes(row.condition))
    assert.deepEqual(R.report({ ...base, t: W.end - 1, loc: (z + 1) % 24 }, q), row)
  }
console.log('旧票夹通过 · 2400 期两段路报、两条隧道、跨夜读档、错圈改写、核销、停供预报与中断')

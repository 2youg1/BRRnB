import assert from 'node:assert/strict'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { runtime } from './game.ts'
import { jsonCopy, required, restored } from './service.ts'

const { W, Trades, Workdesk, Bench } = runtime
const button = (id: string, label: string, detail = '', value = '') =>
  '<button data-go="' + id + '">' + label + '｜' + detail + '｜' + value + '</button>'
const ui: Parameters<typeof Workdesk.trade>[1] = {
  act: (id, label) => button(id, label),
  row: button,
  primary: button,
  line: (a, b) => a + '｜' + b,
  label: (s) => s,
  note: (s) => s,
  travel: (z) => button('travel:' + z, '前往'),
  timeLeft: (n) => n + ' 分钟',
  fee: (n) => '¥' + n,
}
function fixture(seed: number, zone: number, hour: number, min = 0) {
  const t = W.D + hour * W.H + min * 60
  return restored({
    ...W.step(W.create(seed), 'leave').s,
    t,
    loc: zone,
    lastRest: t,
    lastMeal: t,
    schedule: [],
    civic: undefined,
  })
}
const early = fixture(2041, 4, 4, 46)
const before = jsonCopy(early)
assert.equal(Trades.trip(early, 4).wait, 74)
const board = Workdesk.trade(early, ui, 4)
assert.match(board, /data-go="nav:time">在附近等开门｜06:00 开放登记.*1 时 14 分/)
assert.doesNotMatch(board, /data-go="clockin:4"/)
assert.deepEqual(early, before)
assert.doesNotMatch(Workdesk.trade(fixture(2041, 4, 6), ui, 4), /在附近等开门/)
const remote = Workdesk.trade(early, ui, 3)
assert.match(remote, /资格未满足 · 出工记录 0 \/ 2 天/)
assert.match(remote, /data-go="travel:3"/)
assert.doesNotMatch(remote, /在附近等开门/)
assert.match(Workdesk.jobs(early, ui), /夜间橱窗陈列.*资格未满足 · 出工记录 0 \/ 2 天/)
const duplicate = { ...early, workDays: [1, 1] }
assert.equal(Trades.trip(duplicate, 3).j.allowed, false)
assert.match(Workdesk.trade(duplicate, ui, 3), /出工记录 1 \/ 2 天/)
const experienced = { ...early, t: early.t + W.D, workDays: [1, 2] }
assert.equal(Trades.trip(experienced, 3).j.allowed, true)
assert.doesNotMatch(Workdesk.trade(experienced, ui, 3), /资格未满足/)
const local = fixture(2041, 3, 14)
assert.equal(Trades.plan({ ...local, workDays: [1, 1] }, 3).allowed, false)
assert.match(Workdesk.trade(local, ui, 3), /资格未满足 · 出工记录 0 \/ 2 天/)

function step(s: State, ...args: Command) {
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined)
  const saved = jsonCopy(r.s)
  assert.ok(W.validSave(saved))
  return { ...r, s: restored(saved) }
}
for (const [seed, hit] of [
  [2030, false],
  [2041, true],
] as const) {
  const arrival = step(fixture(seed, 4, 6), 'floor', 0).s
  const initial = step(arrival, 'clockin', 4).s
  const first = step(initial, 'task', required(initial.bench).task.answer)
  assert.match(required(first.events.find((e) => e.title === '失物袋')).text, /实物配对通过/)
  const offer = Trades.options(first.s)[0]
  const pending = step(first.s, 'clockout', 0).s
  assert.ok(pending.shift && !pending.shift.academy)
  assert.equal(pending.shift.hit, hit)
  const beforeReview = Bench.view(pending, ui)
  assert.match(beforeReview, /待复核/)
  assert.doesNotMatch(beforeReview, /来单重号|退回补录/)
  const reviewed = step(pending, 'task', required(pending.bench).task.answer).s
  const afterReview = Bench.view(reviewed, ui)
  assert.match(afterReview, /实物配对通过/)
  if (hit) assert.match(afterReview, /站务处两张寻物来单重号，工头退回补录。返工多留 15 分钟/)
  else assert.doesNotMatch(afterReview, /来单重号|退回补录/)
  const final = step(reviewed, 'task', required(reviewed.bench).task.answer)
  const signoff = required(final.events.find((e) => e.title === '签退 · 失物编目员'))
  if (hit) assert.match(signoff.text, /站务处的两张寻物来单用了同一编号.*多留了 15 分钟，少计 ¥13。/)
  else assert.doesNotMatch(signoff.text, /同一编号|少计 ¥13/)
  assert.equal(final.s.bench, null)
  const expected = hit ? offer.bad.gross : offer.good.gross
  assert.equal(required(final.s.punches.at(-1)).gross, expected)
  assert.equal(final.s.l.cash - first.s.l.cash, expected * 100)
  assert.equal(final.s.t - first.s.t, 60 * (offer.min + (hit ? offer.late : 0)))
  assert.equal(final.s.workMinutes - first.s.workMinutes, offer.min + (hit ? offer.late : 0))
  assert.equal(final.s.reports?.[4], undefined)
}
const wrongBegin = step(step(fixture(2041, 4, 6), 'floor', 0).s, 'clockin', 4).s
const wrong = step(wrongBegin, 'task', (required(wrongBegin.bench).task.answer + 1) % 3)
const penalty = required(wrong.s.history.findLast((e) => e.title === '失物袋')).text
assert.match(penalty, /实物配对退回.*返工多花了 15 分钟/)
assert.doesNotMatch(penalty, /站务处|来单重号/)
assert.ok(wrong.s.reports?.[4])
console.log(
  'job board, distinct qualification, correct and incorrect glove pairs, external duplicate claim settlement passed'
)

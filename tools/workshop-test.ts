import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import nextAction from './workshop-service.ts'
import type { WorldState as State } from '../src/core'
import { required, rawStep } from './service.ts'

const { Benefits, Ledger, Solvency } = runtime
const { W, Slot, WorldSeed } = runtime
const { Workshop: M } = runtime
const { H, D } = W
function base(t = 10 * H, loc = 0, seed: State['seed'] = 2030): State {
  const s = W.step(W.create(seed), 'leave').s
  return Object.assign(s, { loc, t, lastMeal: t, lastRest: t - 7 * H })
}
function step(s: State, ...args: [string, (string | number)?]) {
  const q = s.workshopShift && M.current(s)
  if (q) {
    if (args[0] === 'diagnose' && !args[1]) args[1] = String(q.fault)
    const tool = M.toolFor(q, args[0], Number(args[1]))
    if (tool && args[1] !== undefined) args[1] += '.' + tool
  }
  return raw(s, ...args)
}
function raw(s: State, ...args: [string, (string | number)?]) {
  const copy = JSON.stringify(s)
  const r = W.step(s, 'workshop', ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.equal(JSON.stringify(s), copy)
  const result = Slot.read(JSON.stringify(r.s))
  assert.ok(result.state, JSON.stringify(args) + ' ' + result.reason)
  assert.equal(result.state.labor, undefined)
  return result.state
}
function reject(s: State, ...args: unknown[]) {
  const before = JSON.stringify(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.equal(r.s, s)
  assert.equal(JSON.stringify(r.s), before)
}
function invalid(s: State, ...patches: object[]) {
  for (const patch of patches) {
    const invalid = { ...s, workshopShift: { ...s.workshopShift, ...patch } }
    assert.equal(Slot.decode(JSON.stringify(invalid)), null, JSON.stringify(patch))
  }
}
function workOrder(s: State) {
  const job = required(s.workshopShift)
  assert('steps' in job)
  return job
}
function phase(s: State) {
  const job = required(s.workshopShift)
  assert('phase' in job)
  return job.phase
}
const origin = base()
assert.equal(required(Slot.decode(JSON.stringify(origin))).workshopShift, undefined)
assert.equal(M.issue(origin, M.ticket(origin, 'lamp')), '')
for (const state of [
  base(7 * H - 1),
  base(19 * H),
  base(10 * H, 6),
  base(10 * H, 2),
  Object.assign({ ...origin }, { job: {} }),
  { ...origin, loaded: true },
  Object.assign({ ...origin }, { workload: { hand: 96, back: 0, focus: 0 } }),
  Object.assign({ ...origin }, { metabolism: { ...origin.metabolism, ban: origin.t + H } }),
  Object.assign({ ...origin }, { bench: {} }),
  Object.assign({ ...origin }, { shift: {} }),
  Object.assign({ ...origin }, { cooking: {} }),
  Object.assign({ ...origin }, { galleyShift: {} }),
  Object.assign({ ...origin }, { barShift: {} }),
  Object.assign({ ...origin }, { laundryShift: {} }),
])
  reject(state, 'workshop', 'take', 'wheel')
for (const cmd of [
  ['inspect'],
  ['verify'],
  ['collect'],
  ['authorize'],
  ['rent', 'self'],
  ['take', 'constructor'],
  ['take'],
  ['probe', '0'],
  ['quit'],
  ['diagnose'],
  ['test'],
])
  reject(origin, 'workshop', ...cmd)
assert.ok(step({ ...origin, rest: -1 }, 'take', 'wheel').workshopShift)
const first = step(origin, 'take', 'wheel')
for (const cmd of [
  ['mark', 'bar-2'],
  ['wait', 5],
  ['travel', 1],
  ['fix', 'self'],
  ['bar', 'take'],
  ['workshop', 'inspect'],
  ['workshop', 'diagnose'],
  ['workshop', 'fit', '0'],
  ['workshop', 'probe', 0],
  ['workshop', 'probe', '01'],
  ['workshop', 'probe', '3'],
  ['workshop', 'take', 'lamp'],
])
  reject(first, ...cmd)
const wheel = M.current(first)
function raise(s: State) {
  const q = M.current(s)
  assert.ok(q != null)
  const a = step(s, 'pad', String(q.slot))
  const b = step(a, 'lift', String(q.height))
  const c = step(b, 'light', '0')
  return q.dirty ? step(c, 'wipe', '0') : c
}
function remove(s: State) {
  const q = required(M.current(s))
  for (const i of q.id === 'wheel' ? [0, 2, 1, 3] : q.strip.keys()) s = step(s, 'remove', String(i))
  return s
}
function dismantle(s: State) {
  s = remove(step(s, 'diagnose'))
  return step(s, 'part', String(required(M.current(s)).match))
}
const raised = raise(first)
reject(first, 'workshop', 'probe', '0.vibe')
reject(raised, 'workshop', 'probe', '0.meter')
reject(raised, 'workshop', 'probe', '1')
assert.ok(wheel != null)
const normal = step(raised, 'probe', String(1 - wheel.fault))
reject(normal, 'workshop', 'diagnose')
reject(step(raised, 'probe', String(wheel.fault)), 'workshop', 'diagnose')
reject(normal, 'workshop', 'probe', String(1 - wheel.fault))
const measured = step(normal, 'probe', String(wheel.fault))
const miss = step(measured, 'diagnose', String(1 - wheel.fault))
assert.ok(miss.workshopShift != null)
assert.equal(required(M.replay(workOrder(miss), wheel)).diagnosed, false)
const bench = dismantle(measured)
assert.equal(bench.workMinutes, 12)
assert.equal(bench.t - origin.t, 12 * 60)
assert.ok(bench.workload != null)
assert.ok(bench.workload.hand > 0)
assert.ok(bench.physio != null)
assert.ok(origin.physio != null)
assert.ok(bench.physio.reserve < origin.physio.reserve)
for (const cmd of [
  ['clip', '01'],
  ['probe', '0'],
  ['clip', '6'],
  ['clip', 3],
  ['turn', '0'],
  ['fit', '0'],
  ['dial', '4'],
  ['dial', '00'],
  ['dial', 0],
  ['test'],
  ['pluck', '0'],
  ['press', '8'],
  ['chalk', '0'],
  ['__proto__', '0'],
  ['diagnose'],
])
  reject(bench, 'workshop', ...cmd)
assert('weights' in wheel.start)
const failed = step(bench, 'clip', String(wheel.start.target.indexOf(0)))
reject(failed, 'workshop', 'fit', '0')
const wrong = step(step(failed, 'seat'), 'dial', String((wheel.gauge.set + 1) % 4))
const fastened = step(step(wrong, 'dial', String(wheel.gauge.set)), 'fit', '0')
function state(s: State) {
  return required(M.replay(workOrder(s), M.current(s)))
}
function dents(s: State) {
  const board = state(s)
  assert('dents' in board)
  return board.dents
}
assert.match(state(step(wrong, 'fit', '0')).error, /铭牌/)
reject(wrong, 'workshop', 'dial', String(state(wrong).dial))
reject(fastened, 'workshop', 'dial', String(state(wrong).dial))
assert.deepEqual(state(fastened).fitted, [0])
const loose = step(fastened, 'fit', '1')
assert.match(state(loose).error, /对角/)
assert.deepEqual(state(loose).fitted, [0])
reject(loose, 'workshop', 'fit', '0')
reject(loose, 'workshop', 'clip', '0')
reject(loose, 'workshop', 'test')
const again = step(step(step(step(loose, 'fit', '2'), 'fit', '1'), 'fit', '3'), 'test')
assert.ok(!state(again).clean)
assert.match(state(again).error, /红珠/)
assert.equal(again.l.cash, origin.l.cash)
const mark = step(again, 'chalk')
assert.equal(required(state(mark).mark)[0], 'pluck')
reject(mark, 'workshop', 'chalk')
const reset = step(mark, 'reset')
assert.ok(!state(reset).clean)
assert.equal(state(reset).mark, null)
const resetBoard = state(reset)
assert('weights' in resetBoard)
assert.deepEqual(resetBoard.weights, Array<number>(6).fill(0))
invalid(
  mark,
  { at: 0 },
  { id: 'lamp' },
  { id: 'owner' },
  { id: [] },
  { zone: 0 },
  { steps: [] },
  { steps: [['quit', '']] },
  { steps: [['probe', 0]] },
  { steps: [['constructor', '0']] },
  { steps: Array<[string, string]>(721).fill(['test', '']) }
)
assert.equal(Slot.decode(JSON.stringify({ ...mark, t: mark.t + 1 })), null)
assert.equal(Slot.decode(JSON.stringify({ ...mark, loc: 6 })), null)
assert.equal(Slot.decode(JSON.stringify({ ...mark, workshopShift: null })), null)
const quit = step(reset, 'quit')
assert.equal(quit.workshopShift, undefined)
assert.equal(quit.l.cash, origin.l.cash)
assert.equal(quit.t, reset.t + 60)
assert.deepEqual(M.ticket(quit, 'wheel'), wheel)
assert.ok(M.again(quit, wheel))
function solve(s: State) {
  let n = 0
  const q = required(M.current(s))
  while (M.check(q.id, state(s))) {
    assert.ok(q != null)
    const [action, i] = required(M.hint(q.id, state(s)))
    s = step(s, action, String(i))
    assert.ok(++n <= 25)
  }
  return s
}
function assemble(s: State) {
  const q = required(M.current(s))
  if (!state(s).seated) s = step(s, 'seat')
  if (state(s).dial !== q.gauge.set) s = step(s, 'dial', String(q.gauge.set))
  for (const i of q.id === 'wheel' ? [0, 2, 1, 3] : [0, 1]) s = step(s, 'fit', String(i))
  return s
}
function ready(s: State, id: string) {
  const q = M.ticket(s, id)
  const p = step(step(raise(step(s, 'take', id)), 'probe', '0'), 'probe', '1')
  assert.deepEqual(M.current(p), q)
  return dismantle(p)
}
const done = assemble(solve(reset))
function deliver(s: State) {
  const ok = step(s, 'test')
  if (!ok.workshopShift) return ok
  assert.equal(ok.l.cash, s.l.cash)
  reject(ok, 'workshop', 'test')
  return step(ok, 'deliver')
}
const paid = deliver(done)
const retry = deliver(assemble(solve(ready(quit, 'wheel'))))
assert.equal(retry.l.cash, origin.l.cash + 900)
assert.ok(!M.again(retry, required(M.ticket({ ...retry, t: retry.t + D }, 'wheel'))))
for (const patch of [
  { id: 'workshop/1/unknown' },
  { id: 'workshop/2/wheel' },
  { label: '老周汽修 · 冻品厢车' },
  { amount: 930 },
  { amount: 1200 },
  { kind: 'cash' },
]) {
  const corrupt = structuredClone(paid)
  Object.assign(required(corrupt.l.entries.at(-1)), patch)
  corrupt.l.cash += (patch.amount || 900) - 900
  assert.equal(Slot.decode(JSON.stringify(corrupt)), null, JSON.stringify(patch))
}
assert.deepEqual(paid, deliver(done))
assert.equal(paid.workshopShift, undefined)
assert.equal(paid.l.cash, origin.l.cash + 900)
reject(paid, 'workshop', 'take', 'wheel')
reject(paid, 'workshop', 'test')
const deadline = 19 * H
const tooLate = base(deadline - wheel.estimate * 60 - 60)
reject(base(deadline - wheel.estimate * 60 + 1), 'workshop', 'take', 'wheel')
const onTime = deliver(assemble(solve(ready(base(deadline - wheel.estimate * 60), 'wheel'))))
assert.equal(onTime.t, deadline)
assert.equal(onTime.l.cash, origin.l.cash + 1200)
const overtime = deliver(assemble(solve(step(ready(tooLate, 'wheel'), 'chalk'))))
assert.equal(overtime.t, deadline)
assert.equal(overtime.workshopShift, undefined)
assert.equal(overtime.l.cash, origin.l.cash)
const carTypes = new Set<number>()
for (const seed of [2030, '北岸红桶']) {
  for (let day = 0; day < 4; day++) {
    let s = base(day * D + 10 * H, 0, seed)
    const cash = s.l.cash
    for (const id of M.ids) {
      const q = M.ticket(s, id)
      assert.ok(q != null)
      carTypes.add(q.skin)
      s = ready(s, id)
      if (id === 'panel') {
        const before = dents(s)
        s = step(s, 'press', '4')
        assert.equal(before.filter((v, i) => v !== dents(s)[i]).length, 5)
        s = step(s, 'press', '4')
        assert.deepEqual(before, dents(s))
      }
      if (id === 'latch') {
        reject(s, 'workshop', 'rail', '0')
        s = step(s, 'nut', '0')
        reject(s, 'workshop', 'fit', '0')
      }
      s = solve(s)
      reject(s, 'workshop', 'chalk')
      s = step(s, 'seat')
      const miss = q.gauge.set === 0 ? 1 : q.gauge.set - 1
      const slipped = step(step(s, 'dial', String(miss)), 'fit', '0')
      assert.deepEqual(state(slipped).fitted, [])
      assert.match(state(slipped).error, /铭牌/)
      assert.equal(slipped.t - s.t, 120)
      s = step(slipped, 'dial', String(q.gauge.set))
      if (id === 'lamp') {
        const lamp = state(s)
        assert('lit' in lamp)
        assert.ok(lamp.lit)
        s = step(s, 'fit', '1')
        assert.match(state(s).error, /灯座/)
        s = step(step(s, 'fit', '0'), 'unfit')
      }
      const completed = assemble(s)
      assert.ok(completed.workshopShift != null)
      invalid(completed, { steps: [...workOrder(completed).steps, ['test', ''], ['deliver', '']] })
      s = deliver(completed)
      assert.equal(s.workshopShift, undefined)
      assert.equal(required(s.l.entries.at(-1)).amount, (q.wage + 3) * 100)
      assert.equal(required(s.trail.at(-1)).kind, 'work')
      assert.equal(s.door, 0)
    }
    assert.equal(s.l.cash, cash + 5600)
    assert.equal(M.receipts(s).length, 4)
    assert.equal(s.workDays.length, 1)
    assert.equal(M.receipts({ ...s, t: s.t + D }).length, 0)
  }
}
assert.equal(carTypes.size, 16)
for (let i = 0; i < 320; i++) {
  const s = { ...origin, seed: i < 160 ? 2030 + i : WorldSeed.parse('厂' + i), t: (i % 100) * D + 10 * H }
  for (const id of M.ids) {
    const q = M.ticket(s, id)
    const p: ReturnType<typeof workOrder> = {
      id,
      at: s.t,
      steps: [
        ['probe', '0'],
        ['probe', '1'],
        ['diagnose', ''],
      ],
    }
    let u = M.replay(p, q)
    assert.ok(u != null)
    assert.ok(M.check(id, u))
    assert.doesNotMatch(M.check(id, u), /undefined/)
    while (M.check(id, u)) {
      assert.ok(u != null)
      const [action, index] = required(M.hint(id, u))
      p.steps.push([action, String(index)])
      assert.ok(q != null)
      assert.ok(p.steps.length <= q.start.moves + 3, id)
      u = required(M.replay(p, q))
      assert.doesNotMatch(M.check(id, u), /undefined/)
    }
  }
}
const proceed = (s: State) => step(s, ...nextAction(s))
function quoted(s: State) {
  const trace = proceed(s)
  if (phase(trace) === 'quote') return trace
  assert.ok(trace.workshopShift != null)
  assert.equal(phase(trace), 'review')
  assert.ok(s.workshopShift != null)
  assert.equal(trace.t, s.workshopShift.at + 240)
  reject(trace, 'workshop', 'authorize')
  const { extra, invoice } = M.order(trace)
  assert.equal(invoice.length, 3)
  reject(trace, 'workshop', 'strike', String((extra + 1) % 3))
  assert.equal(step(trace, 'quit').l.cash, s.l.cash)
  const quote = proceed(trace)
  assert.deepEqual(step(trace, 'strike', 'shop'), quote)
  assert.ok(quote.workshopShift != null)
  assert.equal(phase(quote), 'quote')
  assert.equal(quote.l.cash, s.l.cash)
  return quote
}
function observe(s: State) {
  const q = M.order(s)
  assert.ok(s.workshopShift != null)
  assert.equal(phase(s), 'opened')
  reject(s, 'workshop', 'install', String((q.size + 1) % 3))
  reject(s, 'workshop', 'authorize')
  reject(s, 'workshop', 'collect')
  reject(s, 'workshop', 'verify')
  const part = proceed(s)
  reject(part, 'workshop', 'secure', String(1 - q.slot))
  const repaired = proceed(part)
  assert.ok(repaired.workshopShift != null)
  assert.equal(phase(repaired), 'repaired')
  assert.equal(repaired.l.cash, s.l.cash)
  return repaired
}
function recheck(s: State) {
  reject(s, 'workshop', 'verify')
  let t = step(s, 'push')
  if (phase(t) === 'snag') {
    reject(t, 'workshop', 'verify')
    reject(t, 'workshop', 'correct', String(M.order(t).slot))
    t = proceed(t)
  }
  return step(t, 'verify')
}
for (const [loc, hours, price, minutes] of [
  [0, [7, 19], 95, 35],
  [6, [6, 16], 66, 70],
] as const) {
  const at = (t: number) => ({ ...base(D + t, loc), door: 5 })
  const start = at(hours[0] * H)
  reject(at(hours[0] * H - 1), 'workshop', 'inspect')
  reject(at(hours[1] * H), 'workshop', 'inspect')
  reject(Object.assign({ ...start }, { parking: { hold: {} } }), 'workshop', 'inspect')
  reject({ ...start, loaded: true }, 'workshop', 'inspect')
  reject(Object.assign({ ...start }, { garage: { type: 'none' } }), 'workshop', 'inspect')
  const sight = step(start, 'inspect')
  reject(sight, 'workshop', 'trace', String(1 - M.order(sight).slot))
  reject(sight, 'workshop', 'authorize')
  assert.equal(step(sight, 'quit').l.cash, start.l.cash)
  const quote = quoted(sight)
  assert.equal(quote.l.cash, start.l.cash)
  assert.equal(quote.t, start.t + 300)
  invalid(
    quote,
    { phase: 'repaired' },
    { phase: ['quote'] },
    { id: 'latch' },
    { zone: 1 },
    { at: 0 },
    { door: 2 }
  )
  const returned = step(quote, 'quit')
  assert.equal(returned.door, start.door)
  assert.equal(returned.workshopShift, undefined)
  reject(quote, 'workshop', 'collect')
  reject(quote, 'workshop', 'authorize', 'free')
  reject({ ...quote, l: { ...quote.l, cash: 0, notes: 0 } }, 'workshop', 'authorize')
  const fixed = observe(step(quote, 'authorize'))
  assert.equal(fixed.l.cash, start.l.cash - price * 100)
  invalid(fixed, { phase: 'checked' }, { phase: 'quote' })
  assert.equal(Slot.decode(JSON.stringify({ ...fixed, l: start.l, seq: start.seq })), null)
  for (const cmd of ['authorize', 'inspect', 'quit', 'collect', 'take']) reject(fixed, 'workshop', cmd)
  const tested = recheck(fixed)
  assert.equal(tested.door, 5)
  const collected = step(tested, 'collect')
  assert.equal(collected.door, 0)
  assert.equal(collected.workshopShift, undefined)
  assert.equal(collected.t, start.t + minutes * 60)
  assert.equal(collected.workMinutes, 0)
  assert.equal(collected.l.cash, fixed.l.cash)
  reject(collected, 'workshop', 'collect')
  reject(collected, 'workshop', 'inspect')
  const late = at(hours[1] * H - 60)
  const closed = step(recheck(observe(step(quoted(step(late, 'inspect')), 'authorize'))), 'collect')
  assert.equal(closed.t, late.t + minutes * 60)
  assert.equal(closed.door, 0)
}
const trouble = (variant = 0, t = 10 * H, until = D, loc = 9): State => ({
  ...base(t, loc),
  door: 3,
  schedule: [{ type: 'tire', key: '1-tire', variant, at: 0, until, major: true }],
})
const request = (s: State) => step(s, 'call', '1-tire')
reject(origin, 'workshop', 'call', '1-tire')
reject(trouble(0, D), 'workshop', 'call', '1-tire')
reject(Object.assign({ ...trouble() }, { garage: { type: 'none' } }), 'workshop', 'call', '1-tire')
reject({ ...trouble(), loaded: true }, 'workshop', 'call', '1-tire')
reject(Object.assign({ ...trouble() }, { parking: { hold: {} } }), 'workshop', 'call', '1-tire')
reject({ ...trouble(), cleared: ['1-tire'] }, 'workshop', 'call', '1-tire')
reject(
  { ...trouble(), schedule: [{ key: '1-tire', type: 'pipes', major: true, at: 0, until: D }] },
  'workshop',
  'call',
  '1-tire'
)
for (const [variant, price, min] of [
  [0, 98, 50],
  [1, 73, 30],
  [2, 115, 45],
]) {
  const s = trouble(variant, 10 * H, D, [0, 13, 23][variant])
  if (variant !== 1) s.items.tool = true
  for (const how of ['self', 'cash', '']) reject(s, 'resolve', '1-tire', how)
  const curb = request(s)
  assert.ok(curb.workshopShift != null)
  assert.equal(phase(curb), 'arrived')
  assert.equal(curb.t, s.t + 300)
  assert.equal(step(curb, 'quit').t, curb.t + 60)
  invalid(curb, { key: '2-tire' }, { lot: 2 }, { phase: 'quote' }, { zone: 4 }, { id: 'owner' })
  reject(curb, 'workshop', 'call', '1-tire')
  reject(curb, 'workshop', 'authorize')
  reject(curb, 'workshop', 'inspect', '1')
  reject(curb, 'travel', 4)
  const quote = step(curb, 'inspect')
  assert.equal(quote.t, s.t + 600)
  assert.equal(quote.l.cash, s.l.cash)
  const refusal = step(quote, 'quit')
  assert.equal(refusal.l.cash, s.l.cash)
  assert.equal(W.issues(refusal)[0].key, '1-tire')
  reject({ ...quote, l: { ...quote.l, cash: 0, notes: 0 } }, 'workshop', 'authorize')
  const fixed = observe(step(quote, 'authorize'))
  assert.equal(fixed.l.cash, s.l.cash - price * 100)
  assert.equal(fixed.t, s.t + (min - 10) * 60)
  assert.equal(fixed.l.entries.filter((e) => e.roadside === '1-tire').length, 1)
  assert.equal(Slot.decode(JSON.stringify({ ...fixed, workshopShift: undefined })), null)
  assert.equal(Slot.decode(JSON.stringify({ ...fixed, workshopShift: undefined, cleared: ['1-tire'] })), null)
  const missing = structuredClone(fixed)
  delete required(missing.l.entries.find((e) => e.roadside)).roadside
  assert.equal(Slot.decode(JSON.stringify(missing)), null)
  for (const action of ['inspect', 'authorize', 'quit', 'collect', 'take']) reject(fixed, 'workshop', action)
  const verified = step(fixed, 'verify')
  assert.deepEqual(verified.cleared, [])
  const collected = step(verified, 'collect')
  assert.equal(collected.t, s.t + min * 60)
  assert.equal(collected.workshopShift, undefined)
  assert.equal(collected.door, s.door)
  assert.equal(collected.l.cash, fixed.l.cash)
  assert.deepEqual(collected.cleared, ['1-tire'])
  const repeated = structuredClone(collected)
  repeated.l.entries.push({ ...required(repeated.l.entries.find((e) => e.roadside)), id: 'pay99999' })
  assert.equal(Slot.decode(JSON.stringify(repeated)), null)
  assert.deepEqual(W.issues(collected), [])
  reject(collected, 'workshop', 'call', '1-tire')
  reject(collected, 'workshop', 'collect')
  const miss = request(trouble(variant, D - 300))
  assert.equal(miss.t, D)
  assert.equal(miss.workshopShift, undefined)
  assert.equal(miss.l.cash, s.l.cash)
  const expired = step(request(trouble(variant, D - 600)), 'inspect')
  assert.equal(expired.t, D)
  assert.equal(expired.workshopShift, undefined)
  assert.equal(expired.l.cash, s.l.cash)
  reject(expired, 'workshop', 'authorize')
  const late = trouble(variant, D - 660)
  const paidLate = observe(step(step(request(late), 'inspect'), 'authorize'))
  assert.ok(paidLate.t >= D)
  const next = step(step(paidLate, 'verify'), 'collect')
  assert.equal(next.t, late.t + min * 60)
  assert.deepEqual(next.cleared, ['1-tire'])
  assert.equal(next.l.cash, late.l.cash - price * 100)
}
const debt = W.step(W.create(2030, 'start', false, { savings: 700, months: 0 }), 'leave').s
const ledgerApi = {
  note(s: State, title: string, text: string) {
    s.history.push({ at: s.t, title, text })
  },
}
debt.t = required(Benefits.status(debt).next)
Solvency.assess(debt, ledgerApi)
debt.t = Solvency.deadline(debt) - 15 * 60
debt.lastRest = debt.t - 4 * H
debt.lastMeal = debt.t
debt.schedule = [{ type: 'tire', key: '1-tire', at: debt.t, until: debt.t + D, major: true, variant: 0 }]
Solvency.assess(debt, ledgerApi)
const interrupted = step(step(request(debt), 'inspect'), 'authorize')
assert.equal(interrupted.ending, 'lost')
assert.equal(interrupted.workshopShift, undefined)
assert.equal(interrupted.t, debt.t + 15 * 60)
assert.equal(interrupted.l.cash, debt.l.cash - 9800)
console.log('北岸四种工单、逐车调档、返工计件、两处尾门委托、三类流动检修、到期与中断读档通过')
for (const zone of [0, 6]) {
  const owner = { ...base(10 * H, zone), door: 4 }
  const cents = M.garage(owner).price * 100
  const funds = (amount: number) => {
    const s = structuredClone(owner)
    assert.ok(s.l.notes != null)
    assert.ok(Ledger.post(s.l, 'wallet-test', '上笔消费', amount - s.l.cash, s.t, -s.l.notes))
    return quoted(step(s, 'inspect'))
  }
  const short = funds(cents - 1)
  reject(short, 'workshop', 'authorize')
  const exact = funds(cents)
  const offline = { ...exact, phoneOff: true }
  reject(offline, 'workshop', 'authorize')
  const paid = step(exact, 'authorize')
  assert.equal(paid.l.cash, 0)
  assert.deepEqual(paid, step(exact, 'authorize'))
  assert.equal(offline.l.cash, cents)
  assert.equal(offline.phoneUse, exact.phoneUse)
  invalid(paid, { phase: 'quote' }, { phase: 'installed' }, { phase: 'repaired' }, { door: 1 })
  for (const cmd of [
    ['travel', 1],
    ['workshop', 'quit'],
    ['workshop', 'inspect'],
    ['workshop', 'test'],
    ['camp', 'park'],
    ['galley', 'order', 'soup'],
  ])
    reject(paid, ...cmd)
  const ready = recheck(observe(paid))
  const claimed = step(ready, 'collect')
  assert.equal(claimed.l.cash, 0)
  assert.equal(claimed.l.entries.filter((v) => v.label.endsWith('尾门检修')).length, 1)
}
const archived = structuredClone(raised)
const oldTicket = M.current(archived)
assert.ok(archived.workshopShift != null)
assert('steps' in archived.workshopShift)
delete archived.workshopShift.prefix
archived.workshopShift.steps = []
assert.equal(archived.t, origin.t + 240)
assert.ok(Slot.decode(JSON.stringify(archived)))
const resumed = step(archived, 'probe', '1')
assert.ok(resumed.workshopShift != null)
assert.equal(workOrder(resumed).prefix, 0)
reject(resumed, 'workshop', 'probe', '0')
invalid(
  resumed,
  { prefix: '0' },
  { prefix: 1 },
  { prefix: -2 },
  { prefix: 2 },
  { steps: [['probe', '0.driver']] }
)
assert.equal(required(M.replay(workOrder(resumed), oldTicket)).examined[0], 1)
const past: State = {
  ...archived,
  t: origin.t + 9 * 60,
  workMinutes: 9,
  workshopShift: {
    ...archived.workshopShift,
    steps: [
      ['probe', '1'],
      ['probe', '0'],
      ['diagnose', ''],
    ],
  },
}
assert.ok(Slot.decode(JSON.stringify(past)))
const legacyPaid = deliver(assemble(solve(past)))
assert.equal(legacyPaid.l.cash, origin.l.cash + 1200)
const wet = Array.from({ length: 30 }, (_, d) => ({
  ...origin,
  t: d * D + 10 * H,
  lastMeal: d * D + 10 * H,
  lastRest: d * D + 3 * H,
})).find((s) => required(M.ticket(s, 'panel')).dirty)
assert.ok(wet)
const wetTicket = M.ticket(wet, 'panel')
assert.ok(wetTicket != null)
const up = step(
  step(step(step(wet, 'take', 'panel'), 'pad', String(wetTicket.slot)), 'lift', String(wetTicket.height)),
  'light',
  '0'
)
reject(up, 'workshop', 'probe', '0.stripe')
assert.ok(ticketDry(step(up, 'wipe', '0')))
function ticketDry(s: State) {
  assert.ok(s.workshopShift != null)
  return state(s).dry
}
const lastDay: State = {
  ...base(W.end - 99 * 60, 9),
  schedule: [{ type: 'tire', major: true, key: '100-tire', variant: 0, at: W.end - 6 * H, until: W.end }],
}
const end = step({ ...lastDay, t: W.end - 13 * 60 }, 'call', '100-tire')
const paidAtEnd = step(step(end, 'inspect'), 'authorize')
assert.equal(paidAtEnd.mode, 'end')
assert.equal(paidAtEnd.t, W.end)
assert.equal(paidAtEnd.workshopShift, undefined)
assert.equal(paidAtEnd.l.cash, lastDay.l.cash - 9800)
assert.deepEqual(paidAtEnd.cleared, [])
console.log('旧档接台、工具防错、缺一分拒绝、雪天和冬末中断通过')

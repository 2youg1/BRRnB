import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { required } from './service.ts'

const { W, Slot } = runtime
const { Mixology, Habits, Physiology } = runtime
const { H, D } = W
function base(t = 18 * H, loc = 2, seed: State['seed'] = 2030) {
  const s = W.step(W.create(seed), 'leave').s
  return Object.assign(s, { loc, t, lastMeal: t, lastRest: t - 8 * H })
}
function work(s: State, ...args: [action: string, value?: string | number]) {
  const before = JSON.stringify(s)
  const r = W.step(s, 'bar', ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.equal(JSON.stringify(s), before)
  const restored = Slot.read(JSON.stringify(r.s))
  assert.ok(restored.state, JSON.stringify(args) + ' ' + restored.reason)
  assert.equal(restored.state.labor, undefined)
  return restored.state
}
function step(s: State, action: string, value?: string) {
  if (action === 'pour') s = work(s, 'gauge', value)
  if (action === 'mix') {
    if (value !== 'crush') s = work(s, 'ice', value + '.' + required(Mixology.ticket(s)).ice)
    const count = Mixology.target(required(Mixology.ticket(s)), cup(s))
    for (let i = 0; i < count; i++) s = work(s, 'turn', value + '.1')
  }
  if (action === 'finish') {
    const q = Mixology.ticket(s)
    s = work(s, 'dress', value)
    if (cup(s).trim || cup(s).error) return s
    value = String(required(q).goal - required(q).drift)
  }
  return work(s, action, value)
}
function reject(s: State, ...args: WorldCommand) {
  const before = JSON.stringify(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.equal(r.s, s)
  assert.equal(JSON.stringify(r.s), before)
}
function fill(s: State, entries: Record<string, number>) {
  for (const [k, n] of Object.entries(entries)) {
    for (let left = n; left > 0;) {
      const amount = Mixology.bottles[k][2]
        ? 1
        : required(
            Mixology.measures
              .slice()
              .reverse()
              .find((a) => a <= left)
          )
      s = step(s, 'pour', k + '.' + amount)
      left -= amount
    }
  }
  return s
}
const cup = (s: State) => {
  const p = required(s.barShift)
  assert(!p.customer)
  return required(Mixology.replay(p, required(Mixology.ticket(s)))).cup
}
const origin = base()
assert.equal(required(Slot.decode(JSON.stringify(origin))).barShift, undefined)
assert.ok(step({ ...origin, rest: -1 }, 'take').barShift)
reject(base(18 * H - 1), 'bar', 'take')
reject(base(D + 6001), 'bar', 'take')
reject(base(18 * H, 0), 'bar', 'take')
reject(Object.assign({ ...origin }, { workload: { hand: 95, back: 0, focus: 0 } }), 'bar', 'take')
reject(Object.assign({ ...origin }, { job: { type: 'local' } }), 'bar', 'take')
reject(Object.assign({ ...origin }, { shift: { zone: 2 } }), 'bar', 'take')
const seated = W.step(origin, 'habit', 'bar', 'mojito').s
reject(seated, 'bar', 'take')
const served = step(seated, 'watch', 'house')
reject(served, 'bar', 'take')
reject(step(step(served, 'sip'), 'return'), 'bar', 'take')
assert.equal(required(step(step(served, 'return'), 'take').barShift).id, 'martini')
reject(origin, 'bar', 'finish', 'olive')
const first = step(origin, 'take')
assert.equal(required(first.barShift).id, 'martini')
assert.equal(first.workMinutes, 4)
assert.equal(first.t, origin.t + 240)
assert.ok(required(first.physio).reserve < required(origin.physio).reserve)
assert.ok(Physiology.fatigue(first).fatigue > Physiology.fatigue(origin).fatigue)
for (const cmd of [
  ['wait', 10],
  ['travel', 3],
  ['habit', 'bar', 'old'],
  ['mark', 'bar-2'],
  ['bar', 'take'],
  ['bar', 'mix', 'stir'],
  ['bar', 'wash'],
  ['bar', 'soft'],
  ['bar', 'sip'],
  ['bar', 'return'],
  ['bar', 'watch', 'house'],
  ['bar', 'finish', 'olive'],
  ['bar', 'pour', 'gin.5'],
  ['bar', 'gauge', 'gin.27'],
  ['bar', 'turn', 'shake.2'],
  ['bar', 'pour', 'gin.25'],
  ['bar', 'pour', 'cube.30'],
  ['bar', 'pour', '__proto__.1'],
  ['bar', 'pour', 'gin.-5'],
  ['bar', 'pour', 'mint.1.0'],
] as const)
  reject(first, ...cmd)
const part = step(first, 'pour', 'gin.60')
assert.deepEqual(cup(part).poured, { gin: 60 })
for (const patch of [
  { at: 0 },
  { zone: 3 },
  { number: 2 },
  { id: 'mule' },
  { customer: true },
  { steps: [] },
  { steps: [['finish', 'olive']] },
  { steps: [['pour', 'gin.55']] },
  { steps: [['quit', '']] },
  { steps: [['wash', null]] },
]) {
  assert.equal(Slot.decode(JSON.stringify({ ...part, barShift: { ...part.barShift, ...patch } })), null)
}
const quit = step(part, 'quit')
assert.equal(quit.barShift, undefined)
assert.equal(quit.l.cash, origin.l.cash)
assert.equal(quit.workMinutes, 7)
assert.equal(required(Mixology.ticket(quit)).id, required(first.barShift).id)
const complete = step(part, 'pour', 'dry.10')
const wrong = step(complete, 'mix', 'shake')
const right = step(complete, 'mix', 'stir')
assert.match(cup(wrong).error, /手法/)
assert.equal(cup(right).phase, 'serve')
assert(wrong.workload != null)
assert.ok(wrong.workload.hand > required(right.workload).hand)
assert.ok(wrong.effort > right.effort && required(wrong.physio).reserve < required(right.physio).reserve)
reject(wrong, 'bar', 'finish', 'olive')
const washed = step(wrong, 'wash')
assert.deepEqual(cup(washed), cup(first))
assert.ok(required(washed.workload).hand > wrong.workload.hand)
assert.equal(washed.workMinutes, wrong.workMinutes + 3)
assert.match(cup(step(part, 'mix', 'stir')).error, /干味美思/)
assert.match(cup(step(step(complete, 'pour', 'red.5'), 'mix', 'stir')).error, /多放/)
assert.match(cup(step(step(complete, 'pour', 'gin.15'), 'mix', 'stir')).error, /75 ml/)
const changed = step(right, 'finish', 'lime')
assert.ok(cup(changed).trim)
assert.equal(changed.l.cash, origin.l.cash)
const paid = step(changed, 'finish', 'olive')
assert.equal(paid.l.cash, origin.l.cash + 1100)
assert.equal(paid.barShift, undefined)
assert.equal(required(paid.metabolism).dose, required(origin.metabolism).dose)
reject(paid, 'bar', 'finish', 'olive')
const short = fill(first, { gin: 55, dry: 10 })
const small = step(step(short, 'mix', 'stir'), 'finish', 'olive')
assert.equal(small.l.cash, origin.l.cash + 800)
assert.deepEqual(step(step(short, 'mix', 'stir'), 'finish', 'olive'), small)
const hourly = step(base(19 * H - 120), 'take')
assert.ok(Math.abs(required(hourly.physio).reserve - required(first.physio).reserve) < 0.01)
for (const [action, minutes, boost] of [
  ['stretch', 15, 70],
  ['look', 10, 55],
] as const) {
  const rested = W.step(base(19 * H - (minutes + 5) * 60), 'tend', action).s
  const ready = step(rested, 'take')
  assert.equal(required(ready.physio).boost, boost)
  const poured = step(ready, 'pour', 'gin.5')
  assert.equal(poured.t, 19 * H)
  assert.equal(
    required(poured.physio).boost,
    Math.max(boost * Math.exp(-0.58), 0.45 * required(poured.physio).reserve)
  )
}
const midnight = step(base(D - 120), 'take')
assert.equal(midnight.t, D + 120)
assert.equal(required(Mixology.ticket(midnight)).id, required(first.barShift).id)
let last = step(base(D + 6000 - (required(Mixology.ticket(origin)).beat + 1) * 15), 'take')
for (let i = 0; i < 7; i++) last = step(last, 'pour', 'lime.5')
last = step(last, 'wash')
last = fill(last, { gin: 60, dry: 10 })
last = step(last, 'mix', 'stir')
assert.equal(last.t, D + 2 * H - 60)
const closed = step(last, 'finish', 'olive')
assert.equal(closed.barShift, undefined)
assert.equal(closed.l.cash, last.l.cash)
assert.equal(closed.workMinutes, 20 + (required(Mixology.ticket(origin)).beat + 1) / 4)
assert.equal(closed.t, D + 2 * H)
reject(closed, 'bar', 'take')
const made = new Set()
for (const loc of [2, 3]) {
  for (let day = 0; day < 5; day++) {
    let s = base(day * D + 18 * H, loc, loc === 2 ? 2030 : '靠河那张桌')
    const cash = s.l.cash
    for (let i = 0; i < 3; i++) {
      const q = Mixology.ticket(s)
      assert(q != null)
      assert.equal(q.number, i)
      made.add(q.id)
      s = step(s, 'take')
      if (i) {
        assert.equal(cup(s).phase, 'ask')
        reject(s, 'bar', 'pour', 'rum.60')
        reject(s, 'bar', 'suggest', 'missing')
        s = step(s, 'suggest', required(q.choices.find((d) => d.id !== q.id)).id)
        assert.ok(cup(s).hint)
        s = step(s, 'suggest', q.id)
      }
      const r = q.recipe
      if (r.prep) s = step(fill(s, r.prep), 'mix', 'crush')
      s = fill(s, r.parts)
      if (r.top) {
        const early = step(step(s, 'pour', Object.keys(r.top)[0] + '.5'), 'mix', r.mix)
        assert.match(cup(early).error, /多放/)
      }
      s = step(s, 'mix', r.mix)
      if (r.top) s = fill(s, r.top)
      s = step(s, 'finish', q.rim)
      assert.equal(s.barShift, undefined)
      assert.equal(required(s.l.entries.at(-1)).amount, (q.wage + 3) * 100)
      assert.equal(Mixology.receipts(s).length, i + 1)
      assert.equal(s.workDays.length, 1)
      assert.equal(required(s.trail.at(-1)).kind, 'work')
    }
    reject(s, 'bar', 'take')
    assert.equal(s.l.cash, cash + 3900)
    assert.equal(Mixology.receipts({ ...s, t: s.t + D }).length, 0)
    assert.equal(Mixology.receipts({ ...s, loc: loc === 2 ? 3 : 2 }).length, 0)
  }
}
assert.deepEqual(made, new Set(Habits.cocktails.map((v) => v.id)))
console.log('两处吧台、十五张配方、口味推荐、返工、疲劳、跨日打烊、按杯结算与读档通过')

import { required } from './service.ts'
import { rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import dine from './galley-service.ts'
import type { WorldState as State } from '../src/core'
const { W, Slot, WorldSeed } = runtime
const { Galley: G, Winter } = runtime
const { H, D } = W
const origin = W.step(W.create(2030), 'leave').s
function base(t = 12 * H, loc = 1) {
  return { ...origin, t, loc, lastRest: Math.max(0, t - 8 * H), lastMeal: t }
}
function step(s: State, a: string, b = '') {
  const before = JSON.stringify(s)
  const r = W.step(s, 'galley', a, b)
  assert.equal(r.error, undefined, [a, b, r.error].join(' '))
  assert.equal(JSON.stringify(s), before)
  const { state, reason } = Slot.read(JSON.stringify(r.s))
  assert.ok(state, [s.loc, s.t, a, b, reason].join(' '))
  assert.equal(state.warming, undefined)
  assert.equal(state.labor, undefined)
  return state
}
function reject(s: State, ...args: unknown[]) {
  const before = JSON.stringify(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.equal(r.s, s)
  assert.equal(JSON.stringify(s), before)
}
function damage(s: State, patch: object) {
  const copy = { ...s, galleyShift: { ...s.galleyShift, ...patch } }
  assert.equal(Slot.decode(JSON.stringify(copy)), null, JSON.stringify(patch))
}
function cook(s: State, actions: string, ms = 1000) {
  for (const entry of actions.split(' ')) {
    const [a, b = ''] = entry.split(':')
    if (a === 'serve' && !required(stove(s)).carrying) s = step(s, 'pass', '~0')
    s = step(
      s,
      a,
      (a === 'serve' ? String(required(G.ticket(s)).number + 1) + '.' + required(G.current(s)).lane : b) +
        '~' +
        ms
    )
  }
  return s
}
function dining(s: State) {
  const shift = required(s.galleyShift)
  assert.ok('phase' in shift)
  return shift
}
function stove(s: State) {
  const shift = required(s.galleyShift)
  assert.ok('steps' in shift)
  return G.replay(shift, required(G.current(s)))
}
const sit = (s: State) => {
  const received = step(s, 'collect', G.queue(dining(s)))
  assert.equal(dining(received).phase, 'seat')
  reject(received, 'galley', 'eat')
  reject(received, 'galley', 'seat', required(G.seats(received).find((t) => t.occupied)).key)
  return step(received, 'seat', required(G.seats(received).find((t) => !t.occupied)).key)
}
assert.equal(required(Slot.decode(JSON.stringify(origin))).galleyShift, undefined)
const first = base()
reject(base(12 * H, 2), 'galley', 'take')
reject(base(12 * H, 2), 'galley', 'order', 'local')
reject(base(12 * H, 3), 'galley', 'order', 'eel.radish')
reject(first, 'galley', 'order', 'tofu.kelp')
reject(first, 'galley', 'order', 'eel.__proto__')
reject(first, 'galley', 'order', 'eel.kelp.')
reject(first, 'galley', 'order', 0)
reject(first, 'galley', 'collect')
reject(first, 'galley', 'eat')
reject(first, 'galley', 'serve', '~0')
reject(first, 'galley', 'clock', '60')
reject({ ...first, loaded: true }, 'galley', 'order', 'soup')
reject(Object.assign({ ...first }, { job: {} }), 'galley', 'take')
assert.equal(W.step(Object.assign({ ...first }, { job: {} }), 'galley', 'order', 'soup').error, undefined)
reject({ ...first, rest: -1 }, 'galley', 'take')
reject(Object.assign({ ...first }, { workload: { back: 0, hand: 95, focus: 0 } }), 'galley', 'take')
reject(Object.assign({ ...first }, { metabolism: { ban: first.t + 100 } }), 'galley', 'take')
reject(Object.assign({ ...first }, { metabolism: { stomach: 1900 } }), 'galley', 'order', 'local')
reject({ ...first, l: { ...first.l, cash: 0, notes: 0 } }, 'galley', 'order', 'soup')
reject(base(20 * H - 899), 'galley', 'take')
reject(base(20 * H), 'galley', 'order', 'local')
reject(base(20 * H - 20 * 60), 'galley', 'order', 'salmon.kelp')
assert.ok(dine(base(20 * H), 'soup').s.eaten.length)
const entered = step(first, 'take')
reject(entered, 'galley', 'lay', 'left.eel~0')
reject(entered, 'galley', 'glaze', 'eel~0')
const taken = cook(entered, 'cut:eel glaze:eel rice', 0)
assert.equal(taken.workMinutes, 4)
assert.ok(required(taken.physio).reserve < required(first.physio).reserve)
for (const command of [
  ['wait', 5],
  ['travel', 5],
  ['mark', 'bar-2'],
  ['galley', 'take'],
  ['galley', 'order', 'soup'],
  ['galley', 'serve', '~0'],
  ['galley', 'lift', 'left~0'],
  ['galley', 'fire', 'even~1'],
  ['galley', 'lay', 'left.corn~1'],
  ['galley', 'lay', 'left.eel.1~9'],
  ['galley', '__proto__', '~0'],
])
  reject(taken, ...command)
for (const bad of [
  'left.eel',
  'left.eel~-1',
  'left.eel~1.0',
  'left.eel~50000',
  'left.eel~',
  'left.eel~NaN',
  'left.eel~02',
  'left.eel~0~1',
])
  reject(taken, 'galley', 'lay', bad)
const loaded = cook(taken, 'lay:left.eel')
assert.equal(required(stove(loaded)).ms, 1000)
for (const value of ['1.0', '1e1', '00', '3 ', '0', '-1', '', '34001', 'Infinity', 50])
  reject(loaded, 'galley', 'clock', value)
const held = step(loaded, 'clock', '1891')
assert.deepEqual(held, { ...loaded, galleyShift: { ...loaded.galleyShift, clock: 1891 } })
assert.equal(required(stove(held)).ms, 2891)
assert.deepEqual(step(held, 'clock', '3076'), step(loaded, 'clock', '4967'))
const expired = step(held, 'clock', '32109')
assert.equal(required(stove(expired)).ms, 35000)
reject(expired, 'galley', 'clock', '1')
for (const patch of [
  { at: taken.t },
  { number: 1 },
  { steps: [] },
  { extra: 1 },
  { code: 'x' },
  { clock: 0 },
  { clock: -500 },
  { clock: 35001 },
  { clock: '2300' },
  { clock: 3.5 },
  { steps: [['flip', 'left~0']] },
  { steps: [['lay', 'left.eel~-9']] },
])
  damage(loaded, patch)
assert.equal(Slot.decode(JSON.stringify({ ...loaded, loc: 3 })), null)
reject(loaded, 'galley', 'lay', 'right.eel~100')
reject(loaded, 'galley', 'lift', 'left~0')
const scorched = cook(loaded, 'fire:left fire:left fire:left')
assert.ok(G.burnt(required(required(stove(scorched)).pans[0])))
reject(scorched, 'galley', 'flip', 'left~10')
const clean = cook(scorched, 'clean:left')
assert.equal(required(stove(clean)).remade, 1)
assert.equal(required(stove(clean)).pans[0], null)
const quit = step(clean, 'quit')
assert.equal(quit.galleyShift, undefined)
assert.equal(quit.l.cash, first.l.cash)
const rounds = [
  'lay:left.eel fire:left fire:even flip:left side:kelp lift:left',
  'lay:left.mackerel side:kimchi lay:right.tofu flip:left flip:right lift:left lift:right',
  'lay:left.salmon side:radish lay:right.squid flip:left flip:right fire:even lift:left lift:right',
  'lay:left.eel side:kimchi fire:even fire:even lay:right.prawns flip:left flip:right lift:left lay:left.potato lift:right flip:left fire:even lift:left',
]
const mise = [
  'cut:eel glaze:eel rice',
  'cut:mackerel cut:tofu rice',
  'cut:salmon glaze:salmon cut:squid thread:squid rice',
  'cut:eel glaze:eel shell:prawns thread:prawns cut:potato rice',
]
const prepared = cook(taken, rounds[0])
reject(prepared, 'galley', 'serve', '')
const wrong = cook(prepared, 'side:radish')
reject(wrong, 'galley', 'serve', '~0')
const cold = cook(wrong, 'side:kimchi side:kelp serve')
assert.equal(cold.l.cash - first.l.cash, 800)
const late = cook(prepared, 'serve', 29000)
const fast = cook(prepared, 'serve', 28999)
assert.equal(fast.l.cash - first.l.cash, 900)
assert.equal(late.l.cash - first.l.cash, 700)
assert.deepEqual(cook(prepared, 'serve', 28999), fast)
assert.deepEqual(cook(step(prepared, 'clock', '28999'), 'serve', 0), fast)
assert.deepEqual(cook(step(prepared, 'clock', '28999'), 'serve', 1), late)
function changeWage(paid: State, modify: (r: { id: string; amount: number; advance?: number }) => unknown) {
  const s = structuredClone(paid)
  const r = required(G.bills(s).at(-1))
  const before = r.amount
  modify(r)
  s.l.cash += r.amount - before
  return Slot.decode(JSON.stringify(s))
}
assert.equal(
  changeWage(late, (r) => (r.amount += 200)),
  null
)
assert.equal(
  changeWage(fast, (r) => (r.id = r.id.replace('34999', '35000'))),
  null
)
assert.equal(
  changeWage(fast, (r) => (r.id += '0')),
  null
)
assert.equal(
  changeWage(fast, (r) => (r.id += '/x')),
  null
)
assert.equal(
  changeWage(fast, (r) => (r.advance = 100)),
  null
)
assert.ok(changeWage(fast, (r) => (r.id = 'galley/1/0')))
assert.equal(G.valid({ ...fast, workMinutes: fast.workMinutes - 1 }), false)
assert.equal(cook(clean, 'cut:eel glaze:eel ' + rounds[0] + ' serve').l.cash - first.l.cash, 800)
reject(fast, 'galley', 'serve', '~0')
const end = base(20 * H - 900)
const final = cook(step(end, 'take'), mise[0] + ' ' + rounds[0] + ' side:radish side:kimchi side:kelp')
assert.equal(final.t, 20 * H - 120)
const atClose = cook(final, 'serve')
assert.equal(atClose.l.cash - first.l.cash, 800)
assert.equal(atClose.t, 20 * H)
const miss = cook(final, 'side:radish side:kelp')
assert.equal(miss.t, 20 * H)
assert.equal(miss.galleyShift, undefined)
assert.equal(miss.l.cash, first.l.cash)
let all = first
for (const [i, actions] of rounds.entries()) {
  const q = required(G.ticket(all))
  assert.equal(q.number, i)
  const tray = cook(step(all, 'take'), mise[i] + ' ' + actions)
  assert.ok(G.ready(required(stove(tray)), q))
  const left = q.seconds * 1000 - required(stove(tray)).ms
  const paid = cook(tray, 'serve', left - 1)
  const timedOut = cook(tray, 'serve', left)
  assert.equal(paid.l.cash - all.l.cash, q.wage + q.rush + q.bonus)
  assert.equal(timedOut.l.cash - all.l.cash, q.wage + q.bonus)
  assert.equal(paid.t, timedOut.t)
  assert.equal(timedOut.workMinutes, paid.workMinutes)
  assert.equal(paid.workMinutes - all.workMinutes, (paid.t - all.t) / 60)
  assert.equal(paid.galleyShift, undefined)
  assert.equal(required(paid.trail.at(-1)).kind, 'work')
  assert.equal(G.bills(paid).length, i + 1)
  all = paid
}
reject(all, 'galley', 'take')
assert.deepEqual(all.workDays, [1])
assert.equal(G.bills({ ...all, t: all.t + D }).length, 0)
assert.equal(all.l.cash - first.l.cash, 5900)
assert.equal(G.valid({ ...all, workDays: [] }), false)
const keys = new Set()
for (let i = 0; i < 6; i++) keys.add(required(G.ticket(base(12 * H + i * D))).items[0])
assert.deepEqual(keys, new Set(G.mains))
const seeded = { ...first, seed: WorldSeed.parse('凌晨四点的鱼市') }
assert.deepEqual(G.ticket(seeded), G.ticket(structuredClone(seeded)))
assert.notEqual(required(G.ticket(seeded)).code, required(G.ticket(first)).code)
type Ticket = NonNullable<ReturnType<typeof G.ticket>>
function feasible(q: Ticket, steps: [string, string][] = [], seen = new Set<string>(), line?: string): boolean {
  const k = G.replay({ steps, line, at: 0 }, q)
  if (!k || k.pans.some((p) => p && G.burnt(p)) || G.oldest(k) > q.warm || k.elapsed + 2 > q.limit) return false
  if (G.ready(k, q)) return true
  const state = JSON.stringify(k)
  if (seen.has(state)) return false
  seen.add(state)
  const moves = []
  if (!k.side) moves.push(['side', q.side])
  for (const [i, key] of ['left', 'right'].entries()) {
    const p = k.pans[i]
    if (!p) {
      for (const item of q.items) if (G.waiting(item, k)) moves.push(['lay', key + '.' + item])
    } else if (G.cooked(p, q)) moves.unshift(['lift', key])
    else if (p.heat[p.face] >= G.target(p, p.face) + Number(!p.face && p.key === q.crisp))
      moves.unshift(['flip', key])
  }
  if (k.pans.some(Boolean)) moves.push(['fire', 'even'], ['fire', 'left'], ['fire', 'right'])
  return moves.some(([a, b]) => feasible(q, [...steps, [a, b + '~1000']], seen, line))
}
const cases = new Map<string, Ticket>()
const sample = structuredClone(first)
for (let seed = 1; seed <= 400; seed++) {
  for (let day = 0; day < 15; day++) {
    for (let number = 0; number < 4; number++) {
      sample.seed = seed
      sample.t = day * D
      const q = required(G.ticket(sample, number))
      const key = q.items.map((k) => G.fish[k].slice(1, 3).join('') + (k === q.crisp ? 'x' : '')).join(' ')
      if (!cases.has(key)) cases.set(key, q)
    }
  }
}
assert.equal(cases.size, 350)
for (const [key, q] of cases) {
  assert.ok(feasible(q), key)
  const steps = q.items.flatMap((v) => G.prep[v].map<[string, string]>((a) => [a, v + '~1000']))
  steps.push(['rice', '~1000'])
  assert.ok(feasible({ ...q, warm: q.warm - 1 }, steps, new Set(), 'n'), key)
}
const meals = new Set()
for (let loc = 0; loc < W.zones.length; loc++) {
  const seed = base(12 * H, loc)
  for (const key of ['soup', 'local']) {
    if (key === 'local' && G.site(seed) < 0) continue
    const quote = required(G.menu(seed, key))
    const ordered = step(seed, 'order', key)
    assert.equal(seed.l.cash - ordered.l.cash, quote.fee * 100)
    assert.equal(dining(ordered).phase, 'cook')
    const prepared = step(ordered, 'cook')
    const received = sit(prepared)
    const eaten = step(received, 'eat')
    assert.equal(eaten.galleyShift, undefined)
    assert.equal(required(eaten.eaten.at(-1)).label, quote.meal.name)
    assert.equal(required(eaten.metabolism).pending > 0, true)
    assert.equal(eaten.t - seed.t, quote.min * 60)
    assert.equal(ordered.l.cash, eaten.l.cash)
    assert.equal(eaten.workMinutes, seed.workMinutes)
    meals.add(quote.meal.name)
  }
}
assert.equal(meals.size, 22)
for (const main of G.mains) {
  for (const side of Object.keys(G.sides)) {
    const code = main + '.' + side
    const d = required(G.menu(first, code))
    const r = dine(first, code)
    assert.equal(r.error, undefined)
    assert.ok(Slot.read(JSON.stringify(r.s)).state)
    assert.equal(required(r.s.eaten.at(-1)).label, d.meal.name)
    assert.equal(required(r.s.eaten.at(-1)).full, true)
    assert.ok(required(required(r.s.palate).at(-1)).parts.大米)
    assert.equal(first.l.cash - r.s.l.cash, d.fee * 100)
    assert.equal(r.s.t - first.t, d.min * 60)
  }
}
const bill = step(first, 'order', 'soup')
const strayBill = structuredClone(bill)
const paidEntry = required(strayBill.l.entries.find((r) => r.id === dining(strayBill).bill))
dining(strayBill).bill = 'odd-no-counter'
Object.assign(paidEntry, { id: dining(strayBill).bill })
assert.equal(Slot.decode(JSON.stringify(strayBill)), null)
for (const patch of [
  { at: bill.t },
  { zone: 2 },
  { order: 'local' },
  { bill: 'pay0' },
  { phase: 'collect' },
  { spice: 'vinegar' },
  { minor: 'water' },
  { x: 0 },
])
  damage(bill, patch)
for (const [a, b] of [['order', 'local'], ['collect'], ['eat'], ['cook', 'toString'], ['take'], ['quit', 'x']])
  reject(bill, 'galley', a, b)
reject(bill, 'wait', 5)
reject(bill, 'mark', '')
reject(bill, 'galley', 'clock', '10')
assert.equal(step(bill, 'quit').l.cash, bill.l.cash)
const spicy = step(sit(step(bill, 'cook', 'chili')), 'eat')
assert.ok(required(spicy.metabolism).spice > 0)
reject(spicy, 'galley', 'eat')
const lateMeal = step(base(D - 60), 'order', 'soup')
assert.equal(lateMeal.t, D)
assert.equal(step(sit(step(lateMeal, 'cook')), 'eat').t, D + 14 * 60)
const limited = base(61 * D + 12 * H)
assert.ok(Winter.kitchen(limited).limited)
const winter = step(limited, 'order', 'salmon.kelp')
assert.equal(required(winter.soupStubs)[1], 62)
const spent = step(sit(step(winter, 'cook')), 'eat')
reject(spent, 'galley', 'order', 'soup')
reject(spent, 'galley', 'order', 'local')
assert.ok(step(spent, 'take').galleyShift)
const locked = base(66 * D + 12 * H)
assert.ok(Winter.kitchen(locked).locked)
reject(locked, 'galley', 'order', 'local')
reject(locked, 'galley', 'order', 'soup')
reject(locked, 'galley', 'take')
const delay = base(18 * D + 12 * H)
const waiting = step(delay, 'order', 'soup')
assert.ok(waiting.cleared.includes(dining(waiting).minor))
assert.equal(W.delay(waiting, 'eat', 'hot'), 0)
assert.equal(waiting.t - delay.t, 101 * 60)
assert.equal(step(sit(step(waiting, 'cook')), 'eat').t - delay.t, 115 * 60)
console.log('双灶翻面、连盘与赶船赏、焦锅返工、四桌结算、跨日点菜、二十四区堂食和寒潮热食票通过')

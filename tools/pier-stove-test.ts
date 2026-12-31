import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { required } from './service.ts'

const { W, Slot } = runtime
const { Galley: G, Hydration } = runtime
const start = W.step(W.create(2030), 'leave').s
const at = (hour: number, day = 1) => {
  const t = (day - 1) * W.D + hour * W.H
  return { ...start, loc: 1, t, lastMeal: t, lastRest: Math.max(t - 6 * W.H, 0) }
}
function step(s: State, a: string, b = '') {
  const original = JSON.stringify(s)
  const r = W.step(s, 'galley', a, b)
  assert.equal(r.error, undefined, [a, b, r.error].join(' '))
  assert.equal(JSON.stringify(s), original)
  const { state, reason } = Slot.read(JSON.stringify(r.s))
  assert.ok(state, [a, b, reason].join(' '))
  return state
}
function denied(s: State, ...args: WorldCommand) {
  const before = JSON.stringify(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.equal(r.s, s)
  assert.equal(before, JSON.stringify(s))
}
const work = (s: State, items: string) =>
  items.split(' ').reduce((previous, move) => {
    const [a, b = ''] = move.split(':')
    return step(previous, a, b + '~519')
  }, s)
function workTicket(s: State) {
  const ticket = required(s.galleyShift)
  assert('steps' in ticket)
  return ticket
}
function dining(s: State) {
  const ticket = required(s.galleyShift)
  assert('order' in ticket)
  return ticket
}
const stove = (s: State) => G.replay(workTicket(s), required(G.current(s)))
const serve = (s: State) =>
  step(s, 'serve', String(workTicket(s).number + 1) + '.' + required(G.current(s)).lane + '~332')
const base = at(12)
assert.equal(new Set([at(7), at(12), at(18)].map((s) => required(G.current(s)).guest)).size, 3)
const take = step(base, 'take')
const prep = work(take, 'cut:eel glaze:eel rice')
const first = work(prep, 'lay:left.eel fire:left fire:even flip:left side:kelp lift:left')
denied(first, 'galley', 'serve', '1.right~0')
denied(first, 'galley', 'serve', '~0')
const pass = work(first, 'pass')
assert.equal(required(stove(pass)).carrying, true)
for (const action of ['side:radish', 'pass', 'wipe', 'cut:next', 'serve:2.right', 'serve:1.left', 'serve:1']) {
  const [a, b = ''] = action.split(':')
  denied(pass, 'galley', a, b + '~0')
}
denied(pass, 'travel', 2)
denied(pass, 'workshop', 'take', 'wheel')
const mess = work(pass, 'stumble')
denied(mess, 'galley', 'serve', '1.right~0')
denied(mess, 'galley', 'stumble', '~0')
const wiped = work(mess, 'wipe')
assert.equal(required(stove(wiped)).spill, false)
const paid = serve(wiped)
assert.equal(paid.l.cash - base.l.cash, 900)
denied(paid, 'galley', 'serve', '1.right~10')
const spill = work(pass, 'stumble wipe stumble wipe')
assert.equal(serve(spill).l.cash - base.l.cash, 800)
const covered = work(first, 'side:kimchi side:kelp lid pass')
assert.equal(serve(covered).l.cash - base.l.cash, 900)
const staged = work(first, 'cut:next lay:right.next pass')
const follow = serve(staged)
assert.equal(workTicket(follow).number, 1)
assert.deepEqual(required(stove(follow)).pans[1], { key: 'mackerel', face: 0, heat: [1, 0] })
assert.equal(required(stove(follow)).elapsed, 0)
assert.equal(follow.l.cash - base.l.cash, 900)
assert.equal(follow.t - base.t, 14 * 60)
denied(follow, 'galley', 'cut', 'mackerel~99')
denied(follow, 'galley', 'take')
for (const line of ['n', '11011', '1', true, '']) {
  const altered = { ...follow, galleyShift: { ...follow.galleyShift, line } }
  assert.equal(Slot.decode(JSON.stringify(altered)), null)
}
const second = work(
  follow,
  'rice cut:tofu lay:left.tofu flip:right flip:left lift:right lift:left side:kimchi pass'
)
assert.ok(second)
const settled = serve(second)
assert.equal(G.bills(settled).length, 2)
assert.equal(settled.l.cash - base.l.cash, 2200)
assert.equal(settled.workMinutes, (settled.t - base.t) / 60)
const broken = structuredClone(settled)
const bill = G.bills(broken)[1]
Object.assign(bill, { id: bill.id.replace('!11010!', '!01010!') })
assert.equal(Slot.decode(JSON.stringify(broken)), null)
const nearClose = { ...base, t: 20 * W.H - 31 * 60, lastMeal: 20 * W.H - 31 * 60, lastRest: 14 * W.H }
const late = work(
  step(nearClose, 'take'),
  'cut:eel glaze:eel rice lay:left.eel fire:left fire:even flip:left side:kelp lift:left cut:next side:radish side:kelp pass'
)
const handoff = serve(late)
assert.equal(handoff.galleyShift, undefined)
assert.equal(handoff.l.cash - nearClose.l.cash, 800)
denied(handoff, 'galley', 'take')
const out = step(follow, 'quit')
assert.equal(out.l.cash, follow.l.cash)
assert.equal(required(G.current(out)).number, 1)
assert.equal(required(stove(step(out, 'take'))).pans[1], null)
const archived = {
  ...prep,
  galleyShift: { at: base.t, number: 0, code: required(G.ticket(base)).code, steps: [] },
}
assert.ok(Slot.decode(JSON.stringify(archived)))
const old = work(archived, 'lay:left.eel fire:left fire:even flip:left side:kelp lift:left serve')
assert.equal(old.l.cash - base.l.cash, 900)
assert.equal(G.bills(old)[0].id, 'galley/1/0/3633/5op9ra')
const order = step(base, 'order', 'soup')
const oldOrder = structuredClone(order)
delete dining(oldOrder).seat
assert.ok(Slot.decode(JSON.stringify(oldOrder)))
assert.equal(required(step(step(step(oldOrder, 'cook'), 'collect'), 'eat').eaten.at(-1)).label, '鱼丸汤面')
const cooked = step(order, 'cook', 'chili')
denied(cooked, 'galley', 'collect')
denied(cooked, 'galley', 'collect', '99')
const meal = step(cooked, 'collect', G.queue(dining(cooked)))
const vacant = G.seats(meal).filter((t) => !t.occupied)
assert.equal(vacant.length, 1)
denied(meal, 'galley', 'tea')
const seated = step(meal, 'seat', vacant[0].key)
const tea = step(seated, 'tea')
assert.equal(Hydration.intake(tea) - Hydration.intake(seated), 150)
denied(tea, 'galley', 'tea')
const eaten = step(tea, 'eat')
assert.equal(eaten.t - base.t, 15 * 60)
assert.equal(eaten.l.cash, order.l.cash)
assert.equal(eaten.workMinutes, base.workMinutes)
denied(eaten, 'galley', 'eat')
const lunch = G.menu(base, 'soup')
denied({ ...base, l: { ...base.l, cash: required(lunch).fee * 100 - 1, notes: 0 } }, 'galley', 'order', 'soup')
denied(at(23.99, 100), 'galley', 'order', 'soup')
const drySeat = at(15)
assert.equal(G.seats(step(drySeat, 'order', 'soup')).filter((t) => !t.occupied).length, 2)
const winter = at(12, 62)
assert.equal(required(G.current(winter)).cold, true)
assert.equal(required(G.current(winter)).warm, required(G.ticket(winter)).warm - 1)
console.log('渔港备料、次桌接灶与旧档、双通道送餐洒汁补救、堂食核号与热茶、错拿与重复结算通过')

import { required } from './service.ts'
import { rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as counter from './hawker-service.ts'
import * as useWaterpostService from './waterpost-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Hawker, Hydration, Stalls, Supply, Vendor } = runtime

const { W, Slot } = runtime

const clone = structuredClone
function doIt(s: State, ...args: Command) {
  const result = W.step(s, ...args)
  assert.ifError(result.error)
  const { state, reason } = Slot.read(JSON.stringify(result.s))
  assert(state, JSON.stringify(args) + ': ' + reason)
  assert.equal(JSON.stringify(result.s), JSON.stringify(state))
  return state
}
function wokShift(s: State) {
  const shift = required(s.hawkerShift)
  assert.ok(shift.kind === 'wok')
  return shift
}
function serving(s: State) {
  const shift = required(s.hawkerShift)
  assert.ok(shift.kind !== 'wok')
  return shift
}
const doAt = (s: State, a: string, b: string | number = '') => doIt(s, 'hawker', a, b)
function bad(s: State, ...args: unknown[]) {
  const before = clone(s)
  const result = rawStep(s, ...args)
  assert.ok(result.error, JSON.stringify(args))
  assert.deepEqual(result.events, [])
  assert.equal(result.s, s)
  assert.deepEqual(s, before)
}
function fresh(z = 0, seed = 2030) {
  const s = W.step(W.create(seed), 'leave').s
  s.loc = z
  s.t = Stalls.local(s).start * 60 + 60
  s.lastRest = s.t - 4 * W.H
  s.lastMeal = s.t - 4 * W.H
  s.items.flask = s.items.book = true
  s.flask = { sips: 0, filled: s.t }
  s.subs = { shop: { tier: 1, until: 7 * W.D } }
  Supply.tick(s)
  return s
}
const order = (s: State, k: string) => counter.command(s, k, Stalls.local(s).id)
const first = fresh()
for (const k of ['half', 'hot', 'cup', 'flask'] as const) {
  const s = clone(first)
  const [name, cost, min] = Stalls.menu(s)[k]
  const args = order(s, k)
  bad(s, 'stall', k, Stalls.local(s).id)
  bad(s, 'hawker', 'collect')
  bad(s, 'hawker', 'order', k + '.100.1')
  const poor = clone(s)
  poor.l.cash = cost * 100 - 1
  poor.l.notes = 0
  bad(poor, ...args)
  const paid = doIt(s, ...args)
  assert.equal(paid.l.cash, s.l.cash - cost * 100)
  assert.equal(paid.t, s.t + 60 * (min - 2))
  bad(paid, 'hawker', 'collect')
  bad(paid, ...args)
  bad(paid, 'care', 'water')
  bad(paid, 'travel', 1)
  bad(paid, 'galley', 'order', 'soup')
  bad(paid, 'vendor', 'card', 'noodles')
  const busted = clone(paid)
  serving(busted).price++
  assert(!W.validSave(busted))
  const swapped = clone(paid)
  Object.assign(serving(swapped), k === 'hot' ? { hot: 10 } : { ladle: 'rim' })
  assert(!W.validSave(swapped))
  const gone = doAt(paid, 'leave', 'discard')
  assert.equal(gone.l.cash, paid.l.cash)
  assert(!gone.hawkerShift)
  assert.equal(gone.meals, first.meals)
  const finished = counter.play(s, 'stall', k, Stalls.local(s).id)
  assert.ifError(finished.error)
  assert(!finished.s.hawkerShift)
  assert.equal(finished.s.t, s.t + 60 * min)
  assert.equal(finished.s.l.cash, s.l.cash - cost * 100)
  assert(finished.events.some((e) => e.title.includes(name)))
  bad(finished.s, 'hawker', 'collect')
}
for (const type of ['cup', 'flask'] as const) {
  for (const strength of [1, 2, 3]) {
    const s = fresh()
    let p = doIt(s, ...order(s, type))
    if (type === 'cup') p = doAt(p, 'seat')
    const n = type === 'flask' ? 2 : 1
    bad(p, 'hawker', 'water', [2])
    p = doAt(p, 'water', 11 * n)
    bad(p, 'hawker', 'collect')
    bad(p, 'hawker', 'press', 1)
    const overflow = clone(p)
    serving(overflow).hot = required(serving(overflow).hot) + 1
    assert(!W.validSave(overflow))
    p = doAt(p, 'drain', n * strength)
    p = doAt(p, 'press', n * strength)
    p = doAt(p, 'collect')
    if (type === 'flask') {
      assert.equal(Hydration.intake(p), 0)
      assert.equal(required(p.flask).pulp ?? 2, strength)
      p = doIt(p, 'care', 'sip')
      assert.equal(Hydration.intake(p), 275)
      p = doIt(p, 'care', 'sip')
      assert.equal(required(p.flask).sips, 0)
      for (const pulp of ['0.5', 2, 6, Infinity, null]) {
        const altered = clone(p)
        Object.assign(required(altered.flask), { pulp })
        assert(!W.validSave(altered))
      }
      let plain = doIt(p, 'care', 'refill')
      assert.equal(required(plain.waterpostShift).kind, 'refill')
      while (plain.waterpostShift) plain = doIt(plain, ...required(useWaterpostService.command(plain)))
      assert.deepEqual(plain.flask, { sips: 2, filled: plain.t })
      const sip = doIt(plain, 'care', 'sip')
      assert.equal(Hydration.intake(sip), 825)
      assert(!required(sip.flask).apple && !required(sip.flask).pulp)
    }
    assert.equal(Hydration.intake(p), 275 * n)
    assert(required(required(p.hydration).filtering) > 0)
    bad(p, ...order(p, 'cup'))
    bad(p, ...order(p, 'flask'))
  }
}
const full = clone(first)
required(full.hydration).recent = 800
bad(full, ...order(full, 'cup'))
const sober = doIt(first, 'vendor', 'card', 'noodles')
const drunk = clone(sober)
required(drunk.metabolism).ban = sober.t + W.H
bad(drunk, 'vendor', 'start', 'noodles')
const raw = doIt(sober, 'vendor', 'start', 'noodles')
const q = required(required(raw.vendor).shift).q
bad(raw, 'vendor', 'choose', String(required(Vendor.challenge(raw)).right))
bad(raw, 'vendor', 'drop', 'yes')
bad(raw, 'hawker', 'hand', '0')
bad(raw, 'hawker', 'box')
bad(raw, 'hawker', 'flip', 'high')
bad(raw, ...order(first, 'hot'))
bad(raw, 'travel', 1)
const fake = clone(raw)
wokShift(fake).steps.push('hand.0')
assert(!W.validSave(fake))
const missing = clone(raw)
delete missing.hawkerShift
assert(!W.validSave(W.restore(missing)))
required(raw.hydration).urge = 91
const fire = doAt(raw, 'fire', '3')
assert.equal(Hydration.urge(fire), 91)
const nests = doAt(doAt(fire, 'nest'), 'nest')
assert.equal(Hydration.urge(nests), 0)
bad(nests, 'hawker', 'nest')
const wok = doAt(doAt(nests, 'greens'), 'soy')
const pan = doAt(wok, 'flip', 'high')
bad(pan, 'hawker', 'box')
const retired = doAt(pan, 'quit', 'return')
assert(required(required(retired.vendor).book.at(-1)).drop)
assert(!retired.hawkerShift && !required(retired.vendor).shift)
assert.equal(retired.l.cash, raw.l.cash)
bad(retired, 'vendor', 'start', 'noodles')
function complete(s: State, burn = false) {
  for (let i = 0; i < 128; i++) {
    const orders = Hawker.replay(s)
    if (orders.box && orders.box.sticks === 1 && orders.guests.some((g) => g.sticks !== 1)) {
      bad(s, 'hawker', 'hand', String(required(orders.guests.find((g) => g.sticks !== 1)).i))
    }
    s = doIt(s, ...counter.cook(s, burn))
    if (!s.hawkerShift) return s
  }
  throw Error('队伍里还有人。')
}
const clean = complete(raw)
const burnt = complete(raw, true)
assert.deepEqual(clean, complete(clone(raw)))
assert.equal(clean.workMinutes, raw.workMinutes + q.stages.reduce((n, x) => n + x))
assert.equal(burnt.workMinutes, clean.workMinutes + 12)
assert.equal(clean.l.cash, burnt.l.cash + 200)
assert.equal(required(required(clean.vendor).book.at(-1)).amount, Vendor.receipt(q).gross)
bad(clean, 'hawker', 'hand', '0')
bad(clean, 'hawker', 'box')
console.log('街角炒面 · 合锅、焦壳补救、交班回单、分量浓淡、原站限售、旧命令拒绝、逐步续档通过')
for (const z of [0, 2, 12]) {
  const start = doIt(doIt(fresh(z), 'vendor', 'card', 'noodles'), 'vendor', 'start', 'noodles')
  const target = Hawker.rush(Hawker.replay(start))
  bad(doAt(start, 'fire', '1'), 'hawker', 'cider')
  bad(doAt(start, 'nest'), 'hawker', 'cider')
  let s = doAt(start, 'cider')
  bad(s, 'hawker', 'vessel', target.vessel === 'flask' ? 'cup' : 'flask')
  bad(s, 'hawker', 'nest')
  assert.deepEqual(doAt(s, 'release').flask, start.flask)
  s = doAt(s, 'vessel', target.vessel)
  const n = target.vessel === 'flask' ? 2 : 1
  if (n === 1) s = doAt(s, 'seat')
  s = doAt(doAt(s, 'press', n * 2), 'water', n * 9)
  if (target.flavor !== '酸甜') bad(s, 'hawker', 'offer')
  if (target.flavor === '清淡') s = doAt(s, 'thin')
  if (target.flavor === '浓果香') s = doAt(doAt(s, 'drain', n), 'press', n)
  s = doAt(s, 'offer')
  assert.equal(s.t - start.t, Hawker.service(target.vessel) * 60)
  assert.equal(Hydration.intake(s), Hydration.intake(start))
  assert.deepEqual(s.flask, start.flask)
  assert.equal(s.l.cash, start.l.cash)
  bad(s, 'hawker', 'cider')
  const end = complete(s)
  const last = required(required(end.vendor).book.at(-1))
  assert.equal(last.misses, 0)
  assert.equal(last.refill, target.vessel)
  assert.equal(last.amount, Vendor.receipt(last.q).gross)
  const forged = clone(end)
  Object.assign(required(required(forged.vendor).book.at(-1)), { refill: 'other' })
  assert(!W.validSave(forged))
}
console.log('赶车客的寄存果浆、错杯、浓淡与饮水归属通过')
const long = clone(wok)
wokShift(long).steps.push(...Array<string>(513).fill('flap'))
assert(!W.validSave(long))
let steady = wok
for (let i = 0; i < 202; i++) steady = doAt(steady, 'flap')
assert.deepEqual(Hawker.replay(steady), Hawker.replay(wok))
assert(wokShift(steady).steps.length < 96)
let glass = doAt(raw, 'cider')
for (let i = 0; i < 100; i++) glass = doAt(doAt(glass, 'release'), 'cider')
assert.deepEqual(Hawker.replay(glass), Hawker.replay(doAt(raw, 'cider')))
assert(wokShift(glass).steps.length < 96)
const starving = clone(raw)
starving.empty = 47.99
required(starving.metabolism).bank = -1800
required(starving.metabolism).kcalTrend = 590
assert(W.validSave(starving))
const fallen = complete(starving)
assert.equal(fallen.mode, 'end')
assert(!fallen.hawkerShift && !required(fallen.vendor).shift)
assert.equal(required(required(fallen.vendor).book.at(-1)).amount, 0)
assert(required(required(fallen.vendor).book.at(-1)).drop)
for (const [picks, spent] of [
  [[], 0],
  [[0], 32],
  [[0, 1], 104],
] satisfies [number[], number][]) {
  const old = clone(raw)
  delete old.hawkerShift
  delete required(required(old.vendor).shift).q.wok
  Object.assign(required(old.l.entries.at(-1)), { label: '街角炒面 · 灶租与领料 · 1sw1p6p' })
  required(required(old.vendor).shift).picks = picks
  old.t += spent * 60
  old.workMinutes += spent
  const oldShift = required(Slot.read(JSON.stringify(old)).state)
  assert.deepEqual(required(oldShift).hawkerShift, { kind: 'wok', steps: [] })
  bad(oldShift, 'vendor', 'choose', '0')
  if (picks.length === 2) {
    let again = doAt(doAt(oldShift, 'nest'), 'greens')
    for (let i = 0; i < 2; i++) {
      again = doAt(again, 'fire', '3')
      while (Hawker.replay(again).pan.brown < 8) again = doAt(again, 'flip', 'high')
      again = doAt(doAt(again, 'fire', '0'), 'scrape')
      assert.equal(Hawker.replay(again).misses, 1)
      assert.equal(again.workMinutes, required(oldShift).workMinutes + 12)
    }
    const restored = complete(again)
    const b = required(required(restored.vendor).book.at(-1))
    assert.equal(b.misses, 3)
    assert.equal(b.amount, Vendor.receipt(b.q).gross - 6)
    assert.equal(restored.workMinutes, clean.workMinutes + 36)
    assert.equal(restored.t, clean.t + 36 * 60)
    assert.equal(restored.l.cash, clean.l.cash - 600)
    assert.deepEqual(Slot.read(JSON.stringify(restored)).state, restored)
    console.log('旧档两次错单后两次烧焦，每笔、总时、实收、完工再读均封顶三次通过')
  }
  const end = complete(oldShift, true)
  const bill = required(required(end.vendor).book.at(-1))
  assert.equal(bill.misses, picks.length + 1)
  assert.equal(end.workMinutes, clean.workMinutes + 12 * bill.misses)
  assert.equal(end.l.cash, clean.l.cash - 200 * bill.misses)
}
console.log('热水续壶、旧版炒面中途复工、饥饿终局、长时操作压缩通过')
const gust = fresh(4)
assert(Hawker.windy(gust))
const uncovered = doAt(doIt(gust, ...order(gust, 'half')), 'sleeve')
bad(uncovered, 'hawker', 'wrap', 'fold')
assert.equal(doAt(doAt(uncovered, 'wrap', 'knot'), 'collect').meals, gust.meals + 1)
const windyCup = doIt(gust, ...order(gust, 'cup'))
bad(windyCup, 'hawker', 'press', 1)
bad(windyCup, 'hawker', 'water', 11)
const onTray = doAt(windyCup, 'seat')
const finished = doAt(doAt(doAt(onTray, 'press', 1), 'water', 10), 'collect')
assert.equal(Hydration.intake(finished), 275)
const late = fresh()
late.t = Stalls.local(late).end * 60 - 5 * 60 + 1
bad(late, ...order(late, 'cup'))
late.t--
assert.equal(counter.play(late, 'stall', 'cup', Stalls.local(late).id).s.t, late.t + 5 * 60)
const thirsty = fresh()
delete thirsty.flask
delete thirsty.items.flask
bad(thirsty, ...order(thirsty, 'flask'))
assert.equal(Hydration.intake(counter.play(thirsty, 'stall', 'cup', Stalls.local(thirsty).id).s), 275)
const hurry = Hawker.rush(Hawker.replay(raw))
const other = required(Hawker.replay(raw).guests.find((g) => !g.urgent))
let firstBox = raw
for (const [a, b] of [['nest'], ['greens'], ['soy'], ['fire', '3'], ['flip', 'low']])
  firstBox = doAt(firstBox, a, b)
if (other.soy === 2) firstBox = doAt(firstBox, 'soy')
if (other.crisp) firstBox = doAt(firstBox, 'flip', 'low')
firstBox = doAt(doAt(firstBox, 'fire', '0'), 'box')
if (other.herb) firstBox = doAt(firstBox, 'herb')
while (required(required(Hawker.replay(firstBox)).box).sticks !== other.sticks)
  firstBox = doAt(firstBox, 'sticks')
assert.notEqual(hurry.i, other.i)
const delayed = complete(doAt(firstBox, 'hand', String(other.i)))
assert.equal(delayed.l.cash, clean.l.cash - 200)
assert.equal(delayed.workMinutes, clean.workMinutes + 12)
console.log('风压杯托、绑绳、无壶、营业最后一秒、未兑饮品误了车通过')

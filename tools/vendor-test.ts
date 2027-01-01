import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as hawkerService from './hawker-service.ts'
import type { WorldState as State } from '../src/core'
import { required, jsonCopy as clone, rawStep } from './service.ts'

const { Hawker, Workdesk } = runtime
const { W } = runtime
const { Vendor: V, Provisions: P, Platform } = runtime
const player = (seed = 2030) => {
  const s = W.step(W.create(seed), 'leave').s
  s.subs = { shop: { tier: 1, until: W.D * 7 }, jobs: { tier: 1, until: W.D * 7 } }
  return s
}
function doIt(s: State, ...cmd: [action: string, value?: string | number]) {
  const r =
    s.hawkerShift?.kind === 'wok' && cmd[0] === 'drop'
      ? W.step(s, 'hawker', 'quit', 'return')
      : W.step(s, 'vendor', ...cmd)
  assert.ifError(r.error)
  assert(W.validSave(clone(r.s)), JSON.stringify(cmd))
  return r.s
}
function fail(s: State, ...cmd: unknown[]) {
  const r = rawStep(s, ...cmd)
  assert(r.error, JSON.stringify(cmd))
  assert.equal(s, r.s)
}
function tick(s: State, wrong = false) {
  if (required(s.vendor?.shift).q.k !== 'noodles')
    return doIt(s, 'choose', String((required(V.challenge(s)).right + Number(wrong)) % 3))
  fail(s, 'vendor', 'choose', String(required(V.challenge(s)).right))
  const first = Hawker.replay(s)
  for (let i = 0; i < 120; i++) {
    const cmd = hawkerService.cook(s, wrong)
    const r = W.step(s, ...cmd)
    assert.ifError(r.error)
    s = r.s
    assert(W.validSave(clone(s)), JSON.stringify(cmd))
    if (!s.hawkerShift) return s
    const p = Hawker.replay(s)
    if (!first.loaded && p.loaded && (!wrong || p.misses)) return s
    if (first.loaded && !first.box && p.box) return s
  }
  throw Error('炒面没有交齐。')
}
const done = (s: State) => tick(tick(tick(s)))
const line = Platform.split({ kind: 'meal', subtotal: 20, minutes: 24, grams: 385, litres: 1 })
assert.deepEqual([line.total, line.merchant, line.rider, line.platform, line.commission], [28, 13, 4, 11, 7])
assert.equal(V.offer(player(), '__proto__'), null)
assert(V.valid(player()))
const newbie = player()
assert.match(required(V.offer(newbie, 'taxi')).sign, /回单/)
newbie.subs = {}
fail(newbie, 'vendor', 'card', 'courier')
newbie.subs.shop = { tier: 1, until: W.D }
Object.assign(newbie.l, { bill: { arrears: 100 } })
assert.match(required(V.offer(newbie, 'courier')).sign, /账单/)
for (const k of ['courier', 'freight', 'taxi', 'noodles']) {
  let s = player()
  if (k === 'taxi') {
    s = done(doIt(doIt(s, 'card', 'courier'), 'start', 'courier'))
  }
  fail(s, 'vendor', 'start', k)
  s = doIt(s, 'card', k)
  fail(s, 'vendor', 'card', k)
  const o = V.offer(s, k)
  assert.ok(o != null)
  assert.equal(o.reason, '', o.reason)
  const late = { ...s, rest: -1 }
  assert.ok(W.tired(late))
  assert.equal(required(V.offer(late, k)).reason, '')
  const before = s
  s = doIt(s, 'start', k)
  assert.equal(before.l.cash - s.l.cash, o.q.fee * 100)
  assert(s.p.charge < before.p.charge)
  assert.ok(s.vendor != null)
  assert.ok(s.vendor.shift != null)
  assert.deepEqual(o.q, s.vendor.shift.q)
  assert.equal(o.money.total, o.money.merchant + o.money.rider + o.money.platform)
  const bad = clone(s)
  assert.ok(bad.vendor != null)
  assert.ok(bad.vendor.shift != null)
  bad.vendor.shift.q.n++
  assert(!V.valid(bad))
  bad.vendor.shift = clone(s.vendor.shift)
  bad.vendor.shift.picks.push(0)
  assert(!V.valid(bad))
  for (const a of [
    ['sleep', 'rough'],
    ['travel', 1],
    ['ration', 'f97'],
    ['wallet', 'boost'],
    ['vendor', 'choose', -1],
    ['vendor', 'choose', '3'],
    ['vendor', 'start', 'taxi'],
    ['vendor', 'card', 'noodles'],
  ])
    fail(s, ...a)
  const drop = doIt(tick(s), 'drop', 'yes')
  assert.ok(drop.vendor != null)
  assert.equal(drop.vendor.shift, null)
  assert.equal(drop.l.cash, s.l.cash)
  fail(drop, 'vendor', 'choose', '0')
  fail(drop, 'vendor', 'start', k)
  const wrong = tick(tick(tick(s, true)))
  assert.ok(wrong.vendor != null)
  assert.equal(required(wrong.vendor.book.at(-1)).misses, 1)
  assert.equal(required(wrong.vendor.book.at(-1)).amount, o.money.gross - 2)
  const r = done(clone(s))
  assert.ok(r.vendor != null)
  assert.equal(r.vendor.shift, null)
  assert.equal(r.workMinutes - before.workMinutes, o.mins)
  assert.equal(r.t - s.t, o.mins * 60)
  assert.equal(r.t + 12 * 60, wrong.t)
  assert.equal(r.l.cash - before.l.cash, o.money.net * 100)
  assert.equal(r.workDays.length, 1)
  assert.equal(r.loc, o.q.to)
  assert.equal(r.door, s.door + (k === 'freight' ? 1 : 0))
  assert(required(r.vendor.book.at(-1)).amount > 0)
  assert.equal(required(r.vendor.book.at(-1)).amount, o.money.gross)
  fail(r, 'vendor', 'choose', 1)
  fail(r, 'vendor', 'start', k)
  assert.deepEqual(r, done(s))
  console.log(k, o.mins + ' min', o.money.gross + ' gross', o.money.net + ' balance change')
}
{
  const s = doIt(player(), 'card', 'noodles')
  fail(s, 'vendor', 'pantry', 'noodles')
  for (const [id, n] of [
    ['f97', 1],
    ['f07', 1],
    ['f44', 1],
    ['f22', 1],
  ] as const)
    P.receive(s, required(P.item(id)), n)
  const menu = V.offer(s, 'noodles', true),
    standard = V.offer(s, 'noodles')
  assert.ok(menu != null)
  assert.equal(menu.q.own, 2)
  assert.ok(standard != null)
  assert(menu.q.fee < standard.q.fee)
  const shop = doIt(s, 'pantry', 'noodles')
  for (const id of ['f97', 'f07', 'f44', 'f22']) assert.equal(P.qty(shop, id), 0)
  assert.equal(done(shop).l.cash, s.l.cash + menu.money.net * 100)
  assert.equal(P.qty(doIt(shop, 'drop', 'yes'), 'f97'), 0)
}
{
  const s = doIt(player(), 'card', 'freight')
  const { q, money } = required(V.offer(s, 'freight'))
  const left = money.gross - q.base - required(W.road(s, q.z, q.to, true).energy).total
  assert.equal(money.earnings, left)
  assert.notEqual(money.net, left)
  const text = (html: string) => html.replace(/<[^>]+>/g, '')
  const ui = {
    timeLeft: () => '',
    fee: () => '',
    travel: () => '',
    act: (go: string, body: string) => (go === 'nav:vendor:freight' ? body : ''),
    label: () => '',
    note: () => '',
    row: () => '',
    line: () => '',
    primary: () => '',
  }
  const menu = text(Workdesk.vendor(s, ui, ''))
  assert.ok(menu.includes('预计余¥' + left))
  assert.ok(!menu.includes('¥' + money.net))
  const detail = text(Workdesk.vendor(s, ui, 'freight'))
  assert.ok(detail.includes('扣能耗后¥' + left))
  assert.ok(detail.includes('余款¥' + left))
  assert.ok(detail.includes('现金流 · 预付后¥' + money.net))
  s.door = 4
  assert.match(required(V.offer(s, 'freight')).reason, /尾门/)
  assert.doesNotMatch(text(Workdesk.vendor(s, ui, '')), /预计余/)
  s.door = 0
  s.odor = 2
  assert.match(required(V.offer(s, 'freight')).reason, /清洗/)
  s.odor = 0
  s.p.charge = 0
  fail(s, 'vendor', 'start', 'freight')
}
{
  const early = doIt(player(), 'card', 'courier')
  early.t = 10 * W.H + 13 * 60
  const cancelled = doIt(doIt(early, 'start', 'courier'), 'drop', 'yes')
  cancelled.t = 11 * W.H + 30 * 60
  assert.match(required(V.offer(cancelled, 'courier')).reason, /复核/)
}
for (let seed = 1; seed < 6; seed++) {
  const s = player(seed)
  for (let z = 0; z < W.zones.length; z++) {
    s.loc = z
    for (const k of ['courier', 'taxi', 'freight', 'noodles']) {
      const { q, money } = required(V.offer(s, k))
      assert.equal(money.total, money.merchant + money.rider + money.platform)
      assert.equal(money.unit.rider, Math.floor(money.unit.fee / 2))
      if (k === 'freight') assert.notEqual(q.z, q.to)
      for (let i = 0; i < 3; i++) {
        const task = V.challenge(s, { q, picks: Array<number>(i).fill(0) })
        assert.ok(task != null)
        assert.equal(new Set(task.choices.map((c) => c.join('/'))).size, 3)
        assert(task.choices[task.right])
      }
    }
  }
}
console.log(
  '24 districts × 5 seeds · cards, access, receipts, penalties, reroutes, cancellations and kitchen stock verified'
)

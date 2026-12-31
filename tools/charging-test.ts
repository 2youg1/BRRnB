import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import { cashflow } from './season-bot.ts'
import * as MobileService from './mobile-service.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { required, rawStep, jsonCopy } from './service.ts'

const { Supply } = runtime

const { W, Charging, Power, Slot, Ledger } = runtime
const clone = jsonCopy
const restore = (s: WorldState, share = false) => {
  const file = Slot.read(Slot.exportText(s, share))
  assert.equal(file.reason, '')
  return required(file.state)
}
function step(s: WorldState, ...args: WorldCommand) {
  const before = clone(s)
  const next = MobileService.play(s, ...args)
  assert.equal(next.error, undefined, [JSON.stringify(args), next.error].join('/'))
  assert.deepEqual(clone(s), before)
  assert.deepEqual(restore(next.s), clone(next.s))
  return next.s
}
function reject(s: WorldState, ...args: unknown[]) {
  const before = clone(s)
  const next = rawStep(s, ...args)
  assert.ok(next.error, JSON.stringify(args))
  assert.doesNotMatch(next.error, /undefined|not a function|cannot read/i)
  assert.deepEqual(next.events, [])
  assert.deepEqual(clone(next.s), before)
  assert.deepEqual(clone(s), before)
}
function invalid(s: WorldState, edit: (s: WorldState) => void) {
  const v = clone(s)
  edit(v)
  assert.ok(!W.validSave(v))
  assert.equal(Slot.read(JSON.stringify(v)).state, null)
}
const initial = (savings = 3000, months = 2) => step(W.create(2030, 'start', false, { savings, months }), 'leave')
const dark = (n: number, fresh = false) => {
  const s = initial()
  if (fresh) Power.replace(s.p)
  s.p.charge = n
  s.handset = { at: s.t, temp: -40 }
  assert.equal(W.power(s).usable, 0)
  return s
}
const begin = initial()
const broke = initial(0, 0)
reject(broke, 'charge', 'take')
reject(broke, 'charge', 10)
reject(begin, 'charge', 'return')
reject(begin, 'charge', 30)
reject(begin, 'bankPlug', 'on')
reject(begin, 'bankPlug', 'off')
reject(begin, 'charge', 80)
for (const [s, channel, notes] of [
  [begin, 'mobile', 0],
  [dark(0), 'paper', 6000],
  [initial(125, 0), 'mix', 3500],
  [step(begin, 'wallet', 'paper'), 'paper', 6000],
] as const) {
  const taken = step(s, 'charge', 'take')
  const ticket = required(taken.l.entries.at(-1))
  assert.equal(ticket.channel, channel)
  assert.equal(-required(ticket.notes) || 0, notes)
  assert.equal(ticket.amount, -6000)
  assert.equal(taken.l.cash, s.l.cash - 6000)
  assert.equal(ticket.began, s.t + 120)
  assert.equal(taken.t, ticket.began)
  assert.equal(required(Charging.status(taken)).fee, 3)
  assert.equal(required(Charging.status(taken)).next, taken.t + 1800)
  assert.ok(Charging.connected(taken))
  assert.equal(taken.p.cycles, 0)
  assert.equal(required(taken.borrowedPower).spent, 0)
  reject(taken, 'charge', 'take')
  reject(taken, 'charge', 100)
  reject(taken, 'bankPlug', 'on')
  const returned = step(restore(taken, true), 'charge', 'return')
  assert.equal(returned.t, taken.t + 120)
  const refund = required(returned.l.entries.at(-1))
  assert.equal(refund.amount, 5700)
  assert.equal(refund.at, taken.t)
  assert.equal(refund.channel, channel)
  assert.equal(refund.notes, Math.min(5700, notes))
  assert.equal(returned.l.cash, s.l.cash - 300)
  assert.equal(returned.l.notes, required(s.l.notes) - Math.max(0, notes - 5700))
  assert.equal(returned.borrowedPower, undefined)
  assert.equal(Charging.status(returned), null)
  assert.equal(cashflow(returned).outlay, 3)
  assert.equal(cashflow(returned).earned, 0)
  assert.equal(cashflow(returned).byPaymentDay.rest.refunded, 57)
  assert.deepEqual(returned.workDays, s.workDays)
  assert.equal(Ledger.quote(returned.l, returned.t).limit, Ledger.quote(s.l, s.t).limit)
  reject(returned, 'charge', 'return')
  invalid(returned, (v) => {
    const entry = required(v.l.entries.at(-1))
    Reflect.set(entry, 'amount', entry.amount + 1)
  })
  invalid(returned, (v) => Reflect.set(required(v.l.entries.at(-1)), 'channel', 'auto'))
  invalid(taken, (v) =>
    Reflect.set(required(v.l.entries.at(-1)), 'channel', channel === 'paper' ? 'mobile' : 'paper')
  )
  invalid(returned, (v) => Reflect.set(required(v.l.entries.at(-1)), 'id', 'return/pay78'))
  invalid(returned, (v) => (v.borrowedPower = taken.borrowedPower))
}
const cell = dark(0, true)
const loan = step(cell, 'charge', 'take')
for (const edit of [
  (v: WorldState) => delete v.borrowedPower,
  (v: WorldState) => Reflect.set(required(v.borrowedPower), 'plugged', 1),
  (v: WorldState) => Reflect.set(required(v.borrowedPower), 'started', true),
  (v: WorldState) => Reflect.set(required(v.borrowedPower), 'spent', 1),
  (v: WorldState) => Reflect.set(required(v.borrowedPower), 'spent', -1),
  (v: WorldState) => Reflect.set(required(v.borrowedPower), 'source', 'pay8'),
  (v: WorldState) => Reflect.set(required(v.borrowedPower), 'extra', true),
  (v: WorldState) => Reflect.set(required(v.l.entries.at(-1)), 'station', 24),
  (v: WorldState) => {
    const e = required(v.l.entries.at(-1))
    e.began = required(e.began) + 1
  },
  (v: WorldState) => {
    const e = required(v.l.entries.at(-1))
    e.began = required(e.began) - 60
  },
  (v: WorldState) => Reflect.set(required(v.l.entries.at(-1)), 'amount', -5900),
])
  invalid(loan, edit)
const half = step(loan, 'wait', 30)
assert.equal(required(half.borrowedPower).spent, 540000)
assert.equal(half.p.cycles, 1)
assert.equal(required(Charging.status(half)).fee, 3)
assert.equal(required(Charging.status(half)).left, 3960)
assert.equal(required(Charging.status({ ...half, t: half.t + 1 })).fee, 6)
const atBoundary = step(half, 'charge', 'return')
assert.equal(atBoundary.l.cash, cell.l.cash - 300)
const unplugged = step(half, 'bankPlug', 'off')
assert.equal(required(unplugged.borrowedPower).spent, 540000)
assert.equal(required(Charging.status(unplugged)).fee, 6)
assert.ok(!Charging.connected(unplugged))
reject(unplugged, 'bankPlug', 'off')
const replugged = step(unplugged, 'bankPlug', 'on')
assert.equal(required(replugged.borrowedPower).spent, 558000)
assert.equal(replugged.p.cycles, 2)
const wet = clone(replugged)
required(wet.cabin).blocked = true
required(wet.cabin).port = 75
const oldWet = restore(wet)
assert.ok(!required(Charging.status(oldWet)).plugged && !required(oldWet.borrowedPower).started)
assert.equal(required(oldWet.borrowedPower).spent, required(wet.borrowedPower).spent)
assert.equal(required(Charging.status(wet)).fee, required(Charging.status(oldWet)).fee)
invalid(wet, (v) => Reflect.set(required(v.borrowedPower), 'plugged', 'true'))
assert.equal(step(wet, 'charge', 'return').l.cash, cell.l.cash - 600)
const damp = clone(unplugged)
required(damp.cabin).blocked = true
required(damp.cabin).port = 75
reject(damp, 'bankPlug', 'on')
const dampSleeve = dark(0, true)
dampSleeve.t += (30 - Charging.quote(dampSleeve, 'take').duration) * 60
required(dampSleeve.handset).at = dampSleeve.t
required(dampSleeve.cabin).port = 49
required(dampSleeve.physio).wet = 96
const humid = step(dampSleeve, 'charge', 'take')
assert.equal(W.clock(humid.t), '10:30')
assert.ok(Charging.connected(humid))
const aired = step(humid, 'cabin', 'port')
assert.equal(required(aired.borrowedPower).spent, 0)
assert.ok(!Charging.connected(aired))
const interrupted = step(humid, 'wait', 30)
assert.equal(W.clock(interrupted.t), '11:00')
assert.equal(required(interrupted.borrowedPower).spent, 540000)
assert.ok(!Charging.connected(interrupted) && required(interrupted.cabin).blocked)
reject(interrupted, 'bankPlug', 'on')
const dry = step(step(interrupted, 'wait', 30), 'cabin', 'port')
assert.ok(!Charging.connected(dry) && !required(dry.cabin).blocked)
assert.equal(required(dry.borrowedPower).spent, 540000)
assert.equal(required(step(dry, 'bankPlug', 'on').borrowedPower).spent, 558000)
const exhausted = step(loan, 'wait', 360)
assert.equal(required(exhausted.borrowedPower).spent, 4500000)
assert.equal(exhausted.p.cycles, 1)
assert.equal(exhausted.p.fullCharges, 0)
assert.ok(!Charging.connected(exhausted))
assert.equal(required(Charging.status(exhausted)).fee, 36)
reject(exhausted, 'bankPlug', 'on')
const capped = step(exhausted, 'wait', 360)
assert.equal(required(Charging.status(capped)).fee, 60)
assert.equal(required(Charging.status(capped)).next, null)
const cleared = step(capped, 'charge', 'return')
assert.equal(cleared.l.cash, cell.l.cash - 6000)
assert.equal(cashflow(cleared).outlay, 60)
assert.equal(required(cleared.l.entries.at(-1)).amount, 0)
const running = step(loan, 'travel', 5)
assert.ok(required(running.borrowedPower).spent > 0)
reject(running, 'charge', 'return')
const arrival = through(step, running)
const same = through(step, restore(running, true))
assert.deepEqual(clone(arrival), clone(same))
assert.equal(arrival.loc, 5)
assert.equal(required(arrival.borrowedPower).spent, (arrival.t - loan.t) * 300)
assert.equal(arrival.p.cycles, 1)
assert.equal(required(Charging.status(arrival)).rate, 3)
assert.equal(required(Charging.status(arrival)).fee, 6)
const atMarket = step(arrival, 'charge', 'return')
assert.equal(required(atMarket.l.entries.at(-1)).amount, 5400)
assert.equal(Charging.rate(atMarket), 2)
const cheaper = step(step(atMarket, 'charge', 'take'), 'wait', 30)
assert.equal(required(Charging.status(cheaper)).fee, 2)
assert.equal(required(step(cheaper, 'charge', 'return').l.entries.at(-1)).amount, 5800)
for (const fresh of [false, true]) {
  for (const target of [10, 80, 100]) {
    const worst = Charging.short(dark(0, fresh), target, true)
    for (const n of fresh ? [0, 300, 500, 850, 1600, 1650] : [0, 40, 160, 300]) {
      const s = dark(n, fresh)
      assert.deepEqual(Charging.short(s, target, true), worst)
      const plan = Charging.short(s, target)
      assert.ok(plan.minutes <= worst.minutes && plan.fee <= worst.fee)
      const after = step(s, 'charge', target)
      assert.equal(after.t - s.t, plan.duration * 60)
      assert.equal(s.l.cash - after.l.cash, plan.fee * 100)
      assert.equal(after.borrowedPower, undefined)
      assert.ok(after.p.charge > s.p.charge && after.p.charge <= s.p.charge + 4500)
      assert.equal(after.p.cycles, 1)
      assert.equal(after.warmUntil, s.warmUntil)
    }
  }
}
assert.equal(Charging.short(cell, 100, true).minutes, 306)
assert.equal(Charging.short(cell, 100).minutes, 278)
assert.equal(Charging.short(cell, 100).fee, 30)
assert.equal(Charging.short(cell, 10).fee, 3)
assert.equal(Charging.short(cell, 80).minutes, 223)
assert.equal(step(cell, 'charge', 100).p.charge, 4500)
assert.equal(step(cell, 'charge', 10).p.charge, 180)
for (const [charge, fresh, target] of [
  [80, false, 80],
  [600, true, 100],
] as const) {
  const frozen = dark(charge, fresh)
  required(frozen.handset).temp = -20
  const after = step(frozen, 'charge', target)
  assert.ok(Math.abs((100 * after.p.charge) / after.p.capacity - target) < 0.00001)
}
let thaw = W.create('小雪的第一站', 'ice')
for (const minutes of [60, 60, 30]) thaw = step(thaw, 'wait', minutes)
for (let i = 0; i < 16; i++) thaw = step(thaw, 'open', 'info')
const topped = step(thaw, 'charge', 80)
assert.ok(Math.abs((100 * topped.p.charge) / topped.p.capacity - 80) < 0.00001)
assert.ok(W.power(topped).percent < 80)
const sealed = step(step(W.create(2030, 'ice'), 'wait', 60), 'charge', 100)
assert.equal(sealed.p.charge, sealed.p.capacity)
assert.equal(W.power(sealed).percent, 66)
const overnight = step(W.create(701), 'leave')
const midnight = required(overnight.schedule.find((e) => e.type === 'screen')).at
overnight.t = overnight.lastMeal = overnight.lastRest = midnight - W.H
Supply.tick(overnight)
Power.replace(overnight.p)
overnight.p.charge = 2200
overnight.handset = { at: overnight.t, temp: 18 }
const noIncident = clone(overnight)
noIncident.schedule = noIncident.schedule.filter((e) => e.type !== 'screen')
const offer = Charging.short(overnight, 100, true)
assert.deepEqual(offer, Charging.short(noIncident, 100, true))
const changed = step(overnight, 'charge', 100)
assert.equal(changed.t - overnight.t, offer.duration * 60)
assert.equal(overnight.l.cash - changed.l.cash, offer.fee * 100)
assert.equal(W.extra(changed, 'screen'), 4)
assert.ok(changed.p.charge < changed.p.capacity && changed.p.fullCharges === 0)
assert.match(required(changed.history.at(-1)).text, /电芯 99% · 可用 67%/)
assert.equal(step(noIncident, 'charge', 100).p.fullCharges, 1)
const queued = clone(begin)
queued.schedule = [
  { key: '1-grid', type: 'grid', major: true, at: 0, until: W.D * 2 },
  { key: '1-line', type: 'line', major: false, at: 0, until: W.D },
]
const delayed = step(queued, 'charge', 'take')
assert.equal(delayed.t - queued.t, 282 * 60)
assert.equal(required(Charging.status(delayed)).elapsed, 0)
assert.equal(required(Charging.status(delayed)).fee, 3)
assert.equal(required(delayed.borrowedPower).spent, 0)
assert.deepEqual(delayed.cleared, ['1-line'])
assert.equal(step(delayed, 'charge', 'return').t, delayed.t + 120)
console.log(
  'Portable charging, elapsed billing, offline quotes, travel, refunds, release, storage and replay passed'
)

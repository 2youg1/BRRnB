import { required, rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as MobileService from './mobile-service.ts'
import type { WorldState, WorldCommand } from '../src/core'

const { W } = runtime
const { Power, Blocks, Purse, Charging } = runtime

function step(s: WorldState, ...args: WorldCommand) {
  const r = MobileService.play(s, ...args)
  assert.equal(r.error, undefined, [JSON.stringify(args), r.error].join(' '))
  assert.ok(W.validSave(JSON.parse(JSON.stringify(r.s))))
  return r.s
}
function refuse(s: WorldState, ...args: unknown[]) {
  const before = structuredClone(s)
  const result = rawStep(s, ...args)
  assert.ok(result.error, JSON.stringify(args))
  assert.deepEqual(result.s, before)
  assert.deepEqual(s, before)
  return result.error
}
function wallet(s: WorldState, ...expected: string[]) {
  const show = (v: string | number) => String(v)
  const html = Purse.view(s, { row: show, note: show, label: show, cash: show, line: show, act: show })
  assert.equal(Purse.canBoost(s), expected.includes('wallet:boost'))
  assert.deepEqual(html.match(/wallet:(?:cell|boost)/g) || [], expected)
  assert.deepEqual([Purse.boostLink(show, s), Purse.cellLink(show, s)].filter(Boolean), expected)
  return html
}
const opening = step(W.create(2030), 'leave')
function empty(z = 0) {
  const s = structuredClone(opening)
  s.loc = z
  s.p.charge = 0
  s.schedule = []
  return s
}

let desks = 0
for (const [zone, hub] of Object.entries(Blocks.hubs)) {
  const desk = required(hub.floors.find((f) => f.kind === 'desk'))
  const s = empty(+zone)
  Power.replace(s.p)
  s.p.charge = 0
  const seated = step(s, 'floor', desk.id)
  const out = step(seated, 'tenant', desk.id)
  assert.equal(out.t - seated.t, desk.min * 60)
  assert.equal(seated.l.cash - out.l.cash, desk.fee * 100)
  assert.equal(out.p.charge, desk.min * 36)
  assert.equal(out.p.cycles, 1)
  assert.equal(out.p.fullCharges, 0)
  assert.ok(out.p.capacity < seated.p.capacity)
  assert.equal(out.warmUntil, out.t + 1800)
  refuse(out, 'tenant', desk.id)
  desks++
}
assert.equal(desks, 8)

const taper = step(empty(1), 'floor', 3)
Power.replace(taper.p)
taper.p.charge = 4100
taper.tender = 'paper'
const slow = step(taper, 'tenant', 3)
assert.equal(slow.p.charge, 4100 - 10 + 40 * 18)
assert.equal(slow.p.cycles, 1)
assert.equal(slow.p.fullCharges, 0)

const study = step(empty(8), 'floor', 2)
const full = step(study, 'tenant', 2)
assert.equal(full.p.charge, full.p.capacity)
assert.equal(full.p.fullCharges, 1)
const wet = structuredClone(study)
required(wet.cabin).blocked = true
required(wet.cabin).port = 65
wet.items.bank = true
assert.match(wallet(wet), /先晾干或送检/)
const dry = step(wet, 'tenant', 2)
assert.equal(dry.p.charge, 0)
assert.equal(dry.p.cycles, 0)
assert.equal(dry.t, wet.t + 90 * 60)
refuse(wet, 'wallet', 'cell')
refuse(wet, 'wallet', 'boost')

const bank = empty()
bank.items.bank = true
wallet(bank, 'wallet:boost', 'wallet:cell')
const once = step(bank, 'wallet', 'cell')
wallet(once)
assert.equal(once.t, bank.t + 18 * 60)
assert.equal(once.l.cash, bank.l.cash)
assert.equal(once.p.charge, 280)
assert.equal(once.p.cycles, 1)
assert.equal(once.warmUntil, bank.warmUntil)
assert.ok(!once.items.bank)
refuse(once, 'wallet', 'cell')
const almost = structuredClone(bank)
almost.p.charge = almost.p.capacity - 10
assert.match(wallet(almost), /几乎满电/)
refuse(almost, 'wallet', 'cell')

const boost = step(bank, 'wallet', 'boost')
wallet(boost, 'wallet:cell')
assert.equal(boost.t, bank.t + 900)
assert.equal(boost.p.charge, 45)
assert.equal(boost.p.cycles, 1)
assert.equal(boost.l.cash, bank.l.cash - 300)
assert.equal(boost.l.notes, bank.l.notes)
assert.equal(required(boost.l.entries.at(-1)).channel, 'card')
assert.equal(boost.warmUntil, bank.warmUntil)
assert.deepEqual(required(boost.parking).local[0].grace, required(bank.parking).local[0].grace)
assert.ok(boost.items.bank)
refuse(boost, 'wallet', 'boost')
const cold = empty()
cold.t += 63 * W.D
cold.lastRest = cold.lastMeal = cold.t
cold.handset = { at: cold.t, temp: -23 }
const iced = step(cold, 'wallet', 'boost')
assert.equal(iced.p.charge, 45)
assert.equal(iced.warmUntil, 0)
assert.ok(!Purse.chargeable(iced))
assert.ok(!iced.warming)
assert.ok(iced.history.some((x) => x.title === '公用应急线' && x.text.includes('捂热')))

const broke = step(W.create(2030, 'start', false, { savings: 0, months: 0 }), 'leave')
broke.p.charge = 0
assert.match(wallet(broke), /电子余额不足/)
refuse(broke, 'wallet', 'boost')
for (const [id, duration, added] of [
  ['cell', 18, 280],
  ['boost', 15, 45],
] as const) {
  const night = structuredClone(bank)
  night.t = W.D - 5 * 60
  night.lastMeal = night.lastRest = night.t
  const next = step(night, 'wallet', id)
  assert.equal(next.t, night.t + duration * 60)
  assert.equal(next.p.charge, added)
  assert.equal(next.p.cycles, 1)
  assert.equal(next.warmUntil, 0)
}
const last = structuredClone(bank)
last.t = W.end - 5 * 60
assert.match(wallet(last), /来不及/)
refuse(last, 'wallet', 'cell')
refuse(last, 'wallet', 'boost')
for (const action of [
  ['wallet', 'cell'],
  ['wallet', 'boost'],
  ['tenant', 2],
] satisfies WorldCommand[]) {
  const start = empty(8)
  start.items.bank = true
  start.t += 45 * 60
  const s = step(start, 'floor', 2)
  s.empty = 47.8
  Object.assign(required(s.metabolism), { bank: -2800, kcalTrend: 400, delta: -8.2, pending: 0 })
  assert.ok(W.validSave(s))
  const stopped = step(s, ...action)
  assert.equal(stopped.mode, 'end')
  assert.equal(stopped.ending, 'hunger')
  assert.equal(stopped.t, 11 * W.H)
  assert.equal(stopped.p.charge, 0)
  assert.equal(stopped.p.cycles, 0)
  assert.equal(stopped.warmUntil, 0)
  assert.ok(stopped.items.bank)
}
function shared() {
  const s = empty(1)
  Power.replace(s.p)
  s.p.charge = 120
  s.items.bank = true
  s.tender = 'paper'
  const rented = step(s, 'charge', 'take')
  assert.ok(Charging.connected(rented))
  assert.match(wallet(rented), /先拔掉共享充电宝/)
  const dark = step(bank, 'charge', 'take')
  assert.ok(!Purse.chargeable(dark))
  assert.match(wallet(dark), /先拔掉共享充电宝/)
  for (const cmd of ['cell', 'boost']) {
    assert.match(refuse(rented, 'wallet', cmd), /拔掉共享充电宝/)
  }
  const seated = step(rented, 'floor', 3)
  assert.match(Blocks.plan(seated, 1, 3).text, /共享充电宝/)
  const occupied = step(seated, 'tenant', 3)
  assert.equal(required(occupied.borrowedPower).spent - required(seated.borrowedPower).spent, 18 * 40 * 1000)
  assert.equal(occupied.p.cycles, seated.p.cycles)
  assert.ok(occupied.p.charge > seated.p.charge)
  assert.ok(occupied.p.charge - seated.p.charge <= 18 * 40)
  assert.ok(occupied.history.some((x) => x.text.includes('没接墙上的插座')))
  const off = step(seated, 'bankPlug', 'off')
  wallet(off, 'wallet:cell')
  assert.equal(Blocks.here(off, 1), 3)
  const wall = step(off, 'tenant', 3)
  assert.equal(required(wall.borrowedPower).spent, required(off.borrowedPower).spent)
  assert.equal(wall.p.charge - off.p.charge, 40 * (36 - 0.25))
  assert.equal(wall.p.cycles, off.p.cycles + 1)
  assert.ok(!Charging.connected(off))
  const plugged = step(off, 'wallet', 'cell')
  assert.equal(Blocks.here(plugged, 1), 3)
  assert.equal(required(plugged.borrowedPower).spent, required(off.borrowedPower).spent)
  assert.ok(!plugged.items.bank)
  assert.ok(plugged.p.charge - off.p.charge <= 280)
  const done = step(plugged, 'charge', 'return')
  assert.ok(!done.borrowedPower)
}
shared()
console.log('Eight public sockets, old power bank, card lead, cold, damp port and interrupted service passed')

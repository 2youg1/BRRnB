'use strict'
const assert = require('node:assert/strict')
for (const f of ['power', 'cargo', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + f)
const { W, Energy: E, Forecourt: F, Ledger, Garage, Vendor, Power, Slot } = globalThis
const { command, finish } = require('./forecourt-service.js')
const { through } = require('./follow-route.js')
const clone = (x) => JSON.parse(JSON.stringify(x))
const boot = () => W.step(W.create(2030, 'start', false, { savings: 3000, months: 0 }), 'leave').s
const empty = () => ({ ...boot(), tank: { id: 'thin-0', raw: 0, prime: 0, last: -1 } })
const clock = (s, t) => ({ ...clone(s), t, lastMeal: t, lastRest: t, p: Power.create() })
let reads = 0,
  rejects = 0
function read(s) {
  const saved = Slot.read(JSON.stringify(s)).state
  assert(saved && W.validSave(saved), [
    s.mode,
    W.when(s.t),
    s.forecourtShift?.service,
    s.forecourtShift?.steps.at(-1),
    F.valid(s),
  ])
  assert.deepEqual(saved.l, s.l)
  assert.deepEqual(saved.tank, s.tank)
  assert.deepEqual(saved.forecourtShift, s.forecourtShift)
  reads++
  return saved
}
function next(s, ...args) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  assert.ifError(r.error)
  assert.deepEqual(s, before)
  return read(r.s)
}
function deny(s, ...args) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  assert(r.error, args)
  assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read/)
  assert.equal(r.s, s)
  assert.deepEqual(s, before)
  assert.deepEqual(r.events, [])
  rejects++
}
function tainted(s, mutate) {
  const bad = clone(s)
  mutate(bad, bad.forecourtShift)
  assert(!W.validSave(bad), String(mutate))
  rejects++
}
const act = (s, key, v = '') => next(s, 'forecourt', key, String(v))
const refuse = (s, key, v = '') => deny(s, 'forecourt', key, String(v))
const advance = (s) => next(s, ...command(s))
function reach(s, phase) {
  for (let i = 0; i < 80 && s.forecourtShift; i++) {
    if (F.board(s).phase === phase) return s
    s = advance(s)
  }
  throw Error(phase)
}
function electric() {
  const s = boot()
  assert(Ledger.post(s.l, 'audit', '验车备用金', 1000000, s.t))
  const signed = next(s, 'garage', 'contact', 'm02')
  signed.loc = Garage.appointment(signed).where
  const checked = next(signed, 'garage', 'check', 'm02')
  return next(next(checked, 'garage', 'review', 'buy-m02'), 'garage', 'buy', 'm02')
}
const fill = (s, mode = 'small') => next(s, 'energy', 'fill', mode)
const start = boot(),
  v = E.status(start)
const yard = fill(start),
  p = F.board(yard)
assert.equal(yard.t, start.t)
assert.deepEqual(yard.l, start.l)
assert.equal(E.status(yard).raw, v.raw)
for (const cmd of [
  ['energy', 'fill', 'small'],
  ['permit'],
  ['travel', 1],
  ['load'],
  ['mark', ''],
  ['forecourt', 'leave'],
  ['forecourt', 'flow', '2.100'],
])
  deny(yard, ...cmd)
tainted(yard, (_, o) => o.raw++)
tainted(yard, (_, o) => o.steps.push(['read', '123']))
tainted(yard, (s) => (s.t += 60))
const wrong = act(
  yard,
  'bay',
  p.bays.findIndex((b, i) => b.ev === p.v.ev && !F.goodBay(p, i))
)
assert.equal(F.board(wrong).phase, 'wrong')
refuse(wrong, 'open')
const backed = act(wrong, 'back')
const withdraw = act(backed, 'cancel')
assert.equal(withdraw.t, start.t + 120)
assert.deepEqual(withdraw.l, start.l)
assert.equal(E.status(withdraw).raw, v.raw)
const rack = reach(fill(withdraw), 'rack')
refuse(rack, 'connect', 'd0')
const picked = act(rack, 'pick', 'd0')
refuse(picked, 'insert')
const retract = act(picked, 'cancel')
assert.equal(F.board(retract).phase, 'hang')
refuse(retract, 'cancel')
refuse(retract, 'hang', 'p92')
assert.deepEqual(finish(retract, next).l, start.l)
const quote = act(act(picked, 'replace'), 'connect', 'p92')
const undone = act(quote, 'cancel')
assert.equal(F.board(undone).phase, 'unlock')
refuse(undone, 'leave')
assert.deepEqual(finish(undone, next).l, start.l)
refuse(quote, 'hold', 0)
refuse(quote, 'hold', 31)
const paid = act(quote, 'hold', 30)
assert.equal(paid.l.cash, start.l.cash - 3000)
assert.equal(E.status(paid).raw, v.raw)
for (const [a, b] of [
  ['hold', 30],
  ['cancel'],
  ['leave'],
  ['park'],
  ['unplug'],
  ['flow', '2.101'],
  ['flow', '2.-1'],
  ['flow', '3.5'],
])
  refuse(paid, a, b)
tainted(paid, (_, o) => (o.steps.at(-1)[1] = '27'))
tainted(paid, (_, o) => (o.txn = 'pay999'))
const quarter = act(paid, 'flow', '2.25')
assert.equal(quarter.tank.raw, v.raw + 1000)
tainted(quarter, (s) => s.tank.raw++)
const slip = act(quarter, 'stop')
refuse(slip, 'read', F.board(slip).serial + 1)
refuse(slip, 'unplug')
const hanging = reach(slip, 'hang')
refuse(hanging, 'hang', 'dc')
refuse(hanging, 'leave')
const exit = reach(hanging, 'exit')
assert.equal(exit.l.cash, paid.l.cash)
const settled = act(exit, 'leave')
assert.equal(settled.l.cash, start.l.cash - 700)
assert.equal(settled.tank.raw, v.raw + 1000)
assert.equal(settled.l.entries.filter((e) => e.id === 'release/' + paid.forecourtShift.txn).length, 1)
assert.deepEqual(act(read(exit), 'leave'), settled)
refuse(settled, 'leave')
const all = reach(fill(start, 'full'), 'flow')
const jumped = act(all, 'flow', '2.100')
assert.equal(F.board(jumped).phase, 'trip')
const recover = act(jumped, 'reset')
refuse(recover, 'flow', '2.100')
const recovered = finish(recover, next)
const careful = finish(act(act(all, 'flow', '2.90'), 'flow', '1.100'), next)
assert.equal(careful.tank.raw, v.full)
assert.equal(careful.l.cash, recovered.l.cash)
assert.equal(careful.t, recovered.t - 60)
const cash = { ...boot(), tender: 'paper' }
const mix = act(reach(fill(cash, 'full'), 'terminal'), 'hold', 260)
assert.equal(mix.l.notes, 0)
const taken = act(mix, 'flow', '2.10')
const limited = finish(act(taken, 'stop'), next)
const price = 100 * F.actual(F.board(taken))
assert.equal(limited.l.cash, cash.l.cash - price)
assert.equal(limited.l.notes, cash.l.notes - price)
assert.equal(limited.l.entries.at(-1).channel, 'mix')
const meter = empty()
assert(Ledger.post(meter.l, 'drop', '留一元', 100 - meter.l.cash, meter.t, 100 - meter.l.notes))
deny(meter, 'energy', 'fill', 'small')
const budget = finish(fill(meter, 'meter'), next)
assert.equal(budget.l.cash, 0)
assert.equal(E.priceOf(v, budget.tank.raw), 1)
const noFunds = empty()
assert(Ledger.post(noFunds.l, 'drop', '清账', -noFunds.l.cash, noFunds.t, -noFunds.l.notes))
const sort = next(noFunds, 'energy', 'shift')
assert.equal(F.board(sort).phase, 'sort')
refuse(sort, 'sort', (F.board(sort).sorted[0].bin + 1) % 3)
const work = reach(sort, 'yard')
assert.equal(work.workMinutes - noFunds.workMinutes, 80)
assert.equal(work.t - noFunds.t, 4800)
assert.equal(work.pumpShift, work.t)
assert.equal(work.tank.raw, 0)
const pocket = act(work, 'cancel')
const redeem = next(pocket, 'energy', 'shift')
assert.equal(F.board(redeem).phase, 'yard')
tainted(redeem, (s) => delete s.pumpVoucher)
const free = finish(redeem, next)
assert.equal(free.t, work.t)
assert.equal(free.l.cash, 0)
assert.equal(free.tank.raw, 1600)
assert.equal(free.pumpVoucher, undefined)
const legacy = empty()
legacy.pumpShift = legacy.t
assert(W.validSave(legacy))
deny({ ...noFunds, pumpShift: legacy.t }, 'energy', 'shift')
const drunk = empty()
Object.assign(drunk.metabolism, { dose: 85, drinkAt: drunk.t, ban: drunk.t + W.D })
deny({ ...noFunds, metabolism: drunk.metabolism }, 'energy', 'shift')
const original = globalThis.WorldSeed
let tests = 0
try {
  globalThis.WorldSeed = {
    ...original,
    stream(...args) {
      if (args[1] === 'journey.alcohol') tests++
      return original.stream(...args)
    },
  }
  const wet = reach(next(drunk, 'travel', 1), 'exit')
  assert.equal(tests, 0)
  const idle = act(wet, 'park')
  assert(!idle.journey)
  assert.equal(tests, 0)
  const drive = act(read(wet), 'leave')
  assert(drive.journey || drive.mode === 'end')
  assert.equal(tests, 1)
} finally {
  globalThis.WorldSeed = original
}
const dry = empty()
const line = next(dry, 'travel', '1')
assert(!line.journey)
tainted(line, (_, o) => o.route.energy.to++)
tainted(line, (_, o) => (o.to = 2))
const auth = reach(line, 'flow')
const zero = finish(act(auth, 'stop'), next)
assert.equal(zero.l.cash, dry.l.cash)
assert.equal(zero.tank.raw, 0)
assert(!zero.journey)
const route = W.road(zero, 0, 1)
const retry = reach(next(zero, 'travel', 1), 'exit')
const trip = advance(retry)
assert(trip.journey)
assert.equal(trip.l.cash, zero.l.cash - route.fee * 100)
assert.equal(trip.tank.raw, route.energy.to)
for (const back of [true, false]) {
  const arrival = through(next, trip, back)
  assert.equal(arrival.loc, back ? 0 : 1)
  assert.equal(arrival.t - zero.t, route.min * 60)
  assert.equal(arrival.l.cash, trip.l.cash)
  assert.equal(arrival.tank.raw, trip.tank.raw)
}
const id = W.orders(dry).find((j) => j.count && j.from === dry.loc && !j.pro && j.cost)
const remote = next(next(dry, 'subscribe', 'jobs', 1), 'reserve', id.id, 'remote')
assert.ok(remote.job.callAt)
const pending = next(remote, 'load')
assert.equal(pending.job.callAt, remote.job.callAt)
const declined = act(pending, 'cancel')
assert.deepEqual(declined.job, remote.job)
assert.deepEqual(declined.l, remote.l)
const missed = next(next(declined, 'handset', 'off'), 'walk', 'turn')
deny(missed, 'load')
const back = next(next(missed, 'handset', 'on'), 'replyJob')
assert.equal(back.job.id, id.id)
assert.ok(next(back, 'load').forecourtShift)
const accepted = reach(pending, 'flow')
assert.equal(accepted.job.replyBy, undefined)
assert.equal(accepted.job.callAt, undefined)
assert.equal(finish(accepted, next).loaded, true)
const reserved = next(dry, 'reserve', id.id)
const priceTag = W.road(reserved, id.from, id.to, true)
const job = reach(next(reserved, 'load'), 'flow')
assert(!job.loaded && !job.dockShift)
assert.equal(job.workMinutes - reserved.workMinutes, E.status(reserved).queue + 6)
assert.equal(job.l.cash, reserved.l.cash - (id.cost + priceTag.fee) * 100)
tainted(job, (_, o) => delete o.loadPay)
const returned = finish(act(job, 'stop'), next)
assert.equal(returned.l.cash, reserved.l.cash)
assert(!returned.loaded && returned.job.id === id.id)
const rerun = reach(next(returned, 'load'), 'exit')
const parked = act(rerun, 'park')
assert(!parked.loaded)
assert.equal(parked.l.cash, returned.l.cash - rerun.forecourtShift.route.energy.purchase * 100)
const loading = advance(rerun)
assert(loading.loaded && loading.job.pumpTicket)
assert.equal(loading.l.cash, rerun.l.cash)
assert.equal(loading.tank.raw, rerun.forecourtShift.route.energy.to)
tainted(loading, (s) => (s.job.pumpTicket = 'pay999'))
const licensed = next(
  { ...empty(), subs: { shop: { tier: 1, until: W.D * 7 }, jobs: { tier: 1, until: W.D * 7 } } },
  'vendor',
  'card',
  'freight'
)
const q = Vendor.offer(licensed, 'freight').q
const freight = reach(next(licensed, 'vendor', 'start', 'freight'), 'flow')
assert(!freight.vendor.shift)
assert.equal(freight.l.cash, licensed.l.cash - q.fee * 100)
tainted(freight, (_, o) => o.booking.q.to++)
const rejected = finish(act(freight, 'stop'), next)
assert.equal(rejected.l.cash, licensed.l.cash)
const pickedUp = finish(freight, next)
let van = pickedUp
for (let i = 0; i < 3; i++) van = next(van, 'vendor', 'choose', String(Vendor.challenge(van).right))
assert.equal(van.loc, q.to)
assert.equal(van.tank.raw, pickedUp.tank.raw)
assert.equal(van.t - licensed.t, 60 * q.stages.reduce((a, b) => a + b))
const ev = electric()
const ice = clock(ev, 65 * W.D + 6 * W.H)
ice.loc = 12
ice.tender = 'paper'
ice.tank = { id: 'm02-' + ev.garage.lot, raw: 0, prime: 0, last: -1 }
const plug = reach(fill(ice), 'flow')
assert.equal(F.limit(F.board(plug)), 1)
const cut = act(plug, 'flow', '3.50')
assert.equal(cut.tank.raw, 0)
assert.equal(F.board(cut).phase, 'trip')
const charged = finish(act(cut, 'reset'), next)
assert.equal(charged.tank.raw, 6000)
assert.equal(charged.t - ice.t, (E.offer(ice, 'fill', 'small').min + 1) * 60)
const preheat = finish(next(ice, 'energy', 'prime'), next)
assert.equal(preheat.tank.raw, 0)
assert(E.status(preheat).prime)
const forecast = W.road(ice, 12, 22)
assert.equal(forecast.energy.stops, 2)
const fst = reach(next(ice, 'travel', 22), 'close')
const snd = advance(fst)
assert.equal(F.board(snd).visit, 1)
assert.equal(F.board(snd).phase, 'yard')
const stranded = act(snd, 'park')
assert.equal(stranded.tank.raw, E.status(ice).full)
assert.equal(stranded.l.cash, ice.l.cash - E.priceOf(E.status(ice), stranded.tank.raw) * 100)
const cross = finish(snd, next)
assert.equal(cross.tank.raw, forecast.energy.to)
assert.equal(cross.l.cash, ice.l.cash - forecast.fee * 100)
assert.equal(cross.t - ice.t, (forecast.energy.delay + 1) * 60)
const warm = clock(ev, 20 * W.D + 7 * W.H)
const high = reach(fill(warm, 'full'), 'flow')
const dial = F.limit(F.board(high))
assert(dial > 1)
const tapered = act(high, 'flow', dial + '.100')
assert.equal(F.board(tapered).phase, 'flow')
assert.equal(F.limit(F.board(tapered)), dial - 1)
assert.equal(finish(tapered, next).tank.raw, E.status(warm).full)
const late = clock(ice, 65 * W.D - 120)
late.tank.raw = 7000
const midnight = finish(fill(late), next)
assert.equal(midnight.l.cash, late.l.cash - E.offer(late, 'fill', 'small').fee * 100)
const last = clock(start, W.end - 60)
const final = advance(reach(fill(last), 'terminal'))
assert.equal(final.mode, 'end')
assert(!final.forecourtShift)
assert.equal(final.l.cash, last.l.cash)
assert.equal(E.status(final).raw, v.raw)
const when = clock(start, W.end - 600)
const queue = E.status(when).queue
const closing = clock(start, W.end - 60 * (8 + queue))
const about = reach(fill(closing, 'full'), 'flow')
const short = advance(about)
assert.equal(short.mode, 'end')
assert(!short.forecourtShift)
assert(short.tank.raw > v.raw && short.tank.raw < v.full)
assert.equal(short.l.cash, closing.l.cash - E.priceOf(E.status(closing), short.tank.raw - v.raw) * 100)
console.log(
  '补给站 · ' +
    reads +
    ' 次存档往返，' +
    rejects +
    ' 次错单拒绝。接枪、收款、分拣、两类货运、酒驾、联供、跨日和冬末中断通过。'
)

import { required } from './service.ts'
import { jsonCopy as clone, rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { command, finish } from './forecourt-service.ts'
import { through } from './follow-route.ts'
import * as useTransitService from './transit-service.ts'
import useElectricFixture from './electric-fixture.ts'
import * as usePowerBayService from './power-bay-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Benefits, ForecourtRoom, Hydration, Purse, Solvency } = runtime

const { W, Slot } = runtime
const { Energy: E, Forecourt: F, Ledger, Vendor, Power } = runtime

const boot = (seed = 2030) => W.step(W.create(seed, 'start', false, { savings: 3000, months: 0 }), 'leave').s
const empty = () => ({ ...boot(), tank: { id: 'thin-0', raw: 0, prime: 0, last: -1 } })
const clock = (s: State, t: number) => ({ ...clone(s), t, lastMeal: t, lastRest: t, p: Power.create() })
let reads = 0,
  rejects = 0
function read(s: State) {
  const saved = Slot.read(JSON.stringify(s)).state
  assert(
    saved && W.validSave(saved),
    JSON.stringify([s.mode, W.when(s.t), s.forecourtShift?.service, s.forecourtShift?.steps.at(-1), F.valid(s)])
  )
  assert.deepEqual(saved.l, s.l)
  assert.deepEqual(saved.tank, s.tank)
  assert.deepEqual(saved.forecourtShift, s.forecourtShift)
  reads++
  return saved
}
function next(s: State, ...args: Command) {
  const before = structuredClone(s)
  const r = args[0] === 'walk' ? useTransitService.play(s, ...args) : W.step(s, ...args)
  assert.ifError(r.error)
  assert.deepEqual(s, before)
  return read(r.s)
}
function deny(s: State, ...args: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read/)
  assert.equal(r.s, s)
  assert.deepEqual(s, before)
  assert.deepEqual(r.events, [])
  rejects++
}
function tainted(s: State, mutate: (s: State, o: State['forecourtShift']) => unknown) {
  const bad = clone(s)
  mutate(bad, bad.forecourtShift)
  assert(!W.validSave(bad), String(mutate))
  rejects++
}
const act = (s: State, key: string, v: string | number = '') => next(s, 'forecourt', key, String(v))
const refuse = (s: State, key: string, v: string | number = '') => deny(s, 'forecourt', key, String(v))
const advance = (s: State) => next(s, ...command(s))
function reach(s: State, phase: string) {
  for (let i = 0; i < 80 && s.forecourtShift; i++) {
    if (F.board(s).phase === phase) return s
    s = advance(s)
  }
  throw Error(phase)
}
const fill = (s: State, mode = 'small') => next(s, 'energy', 'fill', mode)
const start = boot(),
  v = required(E.status(start))
const yard = fill(start),
  p = F.board(yard)
assert.equal(yard.t, start.t)
assert.deepEqual(yard.l, start.l)
assert.equal(required(E.status(yard)).raw, v.raw)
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
tainted(yard, (_, o) => required(o).raw++)
tainted(yard, (_, o) => required(o).steps.push(['read', '123']))
tainted(yard, (s: State) => (s.t += 60))
const wrong = act(
  yard,
  'bay',
  p.bays.findIndex((b, i) => b.ev === p.v.ev && !F.goodBay(p, i))
)
assert.equal(F.board(wrong).phase, 'wrong')
refuse(wrong, 'open')
const backed = act(wrong, 'back')
assert.equal(backed.t, start.t + 120)
const lane = p.bays.findIndex((b, i) => F.goodBay(p, i))
const approach = next(start, 'energy', 'bay', String(lane))
deny(start, 'energy', 'bay', '3')
assert.equal(F.board(approach).phase, 'align')
refuse(approach, 'open')
refuse(approach, 'roll', 641)
refuse(approach, 'roll', 0)
const passed = act(approach, 'roll', 460)
assert.equal(F.board(passed).misses, 1)
assert.equal(passed.t, start.t + 60)
assert.equal(act(passed, 'cancel').t, passed.t)
const retrying = reach(passed, 'flow')
assert.equal(required(retrying.l.entries.at(-1)).at, passed.t)
assert.equal(finish(act(retrying, 'stop'), next).l.cash, start.l.cash)
const withdraw = act(backed, 'cancel')
assert.equal(withdraw.t, start.t + 120)
assert.deepEqual(withdraw.l, start.l)
assert.equal(required(E.status(withdraw)).raw, v.raw)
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
assert.equal(required(E.status(paid)).raw, v.raw)
for (const [a, b] of [
  ['hold', 30],
  ['cancel'],
  ['leave'],
  ['park'],
  ['unplug'],
  ['flow', '2.101'],
  ['flow', '2.-1'],
  ['flow', '3.5'],
  ['flow', '2.100,1.1'],
  ['flow', '2.3,2'],
  ['flow', Array<string>(15).fill('2.2').join(',')],
] as const)
  refuse(paid, a, b)
tainted(paid, (_, o) => (required(required(o).steps.at(-1))[1] = '27'))
tainted(paid, (_, o) => (required(o).txn = 'pay999'))
const quarter = act(paid, 'flow', '2.25')
assert.equal(required(quarter.tank).raw, v.raw + 1000)
tainted(quarter, (s: State) => required(s.tank).raw++)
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
assert.equal(required(settled.tank).raw, v.raw + 1000)
assert.equal(settled.l.entries.filter((e) => e.id === 'release/' + required(paid.forecourtShift).txn).length, 1)
assert.deepEqual(act(read(exit), 'leave'), settled)
refuse(settled, 'leave')
const all = reach(fill(start, 'full'), 'flow')
const jumped = act(all, 'flow', '2.100')
assert.equal(F.board(jumped).phase, 'trip')
const recover = act(jumped, 'reset')
refuse(recover, 'flow', '2.100')
const recovered = finish(recover, next)
const careful = finish(act(act(all, 'flow', '2.90'), 'flow', '1.100'), next)
const grip = finish(act(all, 'flow', '2.90,1.10'), next)
assert.equal(grip.t, careful.t)
assert.deepEqual(grip.tank, careful.tank)
assert.deepEqual(grip.l, careful.l)
assert.equal(required(careful.tank).raw, v.full)
assert.equal(careful.l.cash, recovered.l.cash)
assert.equal(careful.t, recovered.t - 60)
const cash: State = { ...boot(), tender: 'paper' }
const mix = act(reach(fill(cash, 'full'), 'terminal'), 'hold', 260)
assert.equal(mix.l.notes, 0)
const taken = act(mix, 'flow', '2.10')
const limited = finish(act(taken, 'stop'), next)
const price = 100 * F.actual(F.board(taken))
assert.equal(limited.l.cash, cash.l.cash - price)
assert.equal(limited.l.notes, required(cash.l.notes) - price)
assert.equal(required(limited.l.entries.at(-1)).channel, 'mix')
const edge = next(W.create(2030, 'start', false, { savings: 701, months: 0 }), 'leave')
const near = clock(edge, required(Benefits.status(edge).next))
const gate = reach(fill(near, 'full'), 'flow')
assert.equal(Solvency.position(gate).gap, 29900)
assert.equal(gate.shortSince, undefined)
assert.equal(gate.l.cash + F.refundable(gate), near.l.cash)
const returnedCap = finish(act(gate, 'stop'), next)
assert.equal(returnedCap.shortSince, undefined)
assert.equal(returnedCap.l.cash, near.l.cash)
const poured = act(gate, 'flow', '1.5')
assert.equal(Solvency.position(poured).gap, 29900 + F.actual(F.board(poured)) * 100)
assert.equal(poured.shortSince, poured.t)
const meter = empty()
assert(Ledger.post(meter.l, 'drop', '留一元', 100 - meter.l.cash, meter.t, 100 - required(meter.l.notes)))
deny(meter, 'energy', 'fill', 'small')
const budget = finish(fill(meter, 'meter'), next)
assert.equal(budget.l.cash, 0)
assert.equal(E.priceOf(v, required(budget.tank).raw), 1)
const penny = empty()
assert(Ledger.post(penny.l, 'drop', '差一分', 99 - penny.l.cash, penny.t, 99 - required(penny.l.notes)))
deny(penny, 'energy', 'fill', 'meter')
deny(penny, 'energy', 'bay', String(lane))
const noFunds = empty()
assert(Ledger.post(noFunds.l, 'drop', '清账', -noFunds.l.cash, noFunds.t, -required(noFunds.l.notes)))
deny(clock(noFunds, 19 * W.H + 41 * 60), 'energy', 'shift')
deny(clock(noFunds, 5 * W.H + 59 * 60), 'energy', 'shift')
const tooCold = clock({ ...noFunds, loc: 21 }, 64 * W.D + 7 * W.H)
assert(required(E.status(tooCold)).temp <= -40)
deny(tooCold, 'energy', 'shift')
const justOnTime = clock(noFunds, 19 * W.H + 40 * 60)
assert.equal(reach(next(justOnTime, 'energy', 'shift'), 'yard').t, 21 * W.H)
required(noFunds.hydration).urge = 98
const sort = next(noFunds, 'energy', 'shift')
assert.equal(F.board(sort).phase, 'sort')
refuse(sort, 'sort', (F.board(sort).sorted[0].bin + 1) % 3)
const one = advance(sort)
assert.equal(Hydration.urge(one), 0)
assert.equal(one.workMinutes, sort.workMinutes + 20)
const gone = act(one, 'cancel')
assert(!gone.pumpVoucher)
assert.equal(gone.t, noFunds.t + 1200)
const work = reach(one, 'yard')
assert.equal(work.workMinutes - noFunds.workMinutes, 80)
assert.equal(work.t - noFunds.t, 4800)
assert.equal(work.pumpShift, work.t)
assert.equal(required(work.tank).raw, 0)
const pocket = act(work, 'cancel')
const redeem = next(pocket, 'energy', 'shift')
assert.equal(F.board(redeem).phase, 'yard')
tainted(redeem, (s: State) => delete s.pumpVoucher)
const free = finish(redeem, next)
assert.equal(free.t, work.t)
assert.equal(free.l.cash, 0)
assert.equal(required(free.tank).raw, 1600)
assert.equal(free.pumpVoucher, undefined)
const legacy = empty()
legacy.pumpShift = legacy.t
assert(W.validSave(legacy))
deny({ ...noFunds, pumpShift: legacy.t }, 'energy', 'shift')
const drunk = empty()
Object.assign(required(drunk.metabolism), { dose: 85, drinkAt: drunk.t, ban: drunk.t + W.D })
deny({ ...noFunds, metabolism: drunk.metabolism }, 'energy', 'shift')
const original = runtime.WorldSeed
let tests = 0
try {
  Object.assign(runtime, {
    WorldSeed: {
      ...original,
      stream(...args: Parameters<typeof original.stream>) {
        if (args[1] === 'journey.alcohol') tests++
        return original.stream(...args)
      },
    },
  })
  const wet = reach(next(drunk, 'travel', 1), 'exit')
  assert.equal(tests, 0)
  const idle = act(wet, 'park')
  assert(!idle.journey)
  assert.equal(tests, 0)
  const drive = act(read(wet), 'leave')
  assert(drive.journey || drive.mode === 'end')
  assert.equal(tests, 1)
} finally {
  Object.assign(runtime, { WorldSeed: original })
}
const dry = empty()
const line = next(dry, 'travel', '1')
assert(!line.journey)
tainted(line, (_, o) => required(required(required(o).route).energy).to++)
tainted(line, (_, o) => (required(o).to = 2))
const auth = reach(line, 'flow')
const zero = finish(act(auth, 'stop'), next)
assert.equal(zero.l.cash, dry.l.cash)
assert.equal(required(zero.tank).raw, 0)
assert(!zero.journey)
const route = W.road(zero, 0, 1)
const retry = reach(next(zero, 'travel', 1), 'exit')
const trip = advance(retry)
assert(trip.journey)
assert.equal(trip.l.cash, zero.l.cash - route.fee * 100)
assert.equal(required(trip.tank).raw, required(route.energy).to)
for (const back of [true, false]) {
  const arrival = through(next, trip, back)
  assert.equal(arrival.loc, back ? 0 : 1)
  assert.equal(arrival.t - zero.t, route.min * 60)
  assert.equal(arrival.l.cash, trip.l.cash)
  assert.equal(required(arrival.tank).raw, required(trip.tank).raw)
}
const lanes = clock({ ...boot(2009), tank: clone(dry.tank) }, 16 * W.D + 10 * W.H)
const bill = W.road(lanes, 0, 2)
assert.equal(required(bill.energy).toll, 3)
const taxable = reach(next(lanes, 'travel', 2), 'exit')
assert.equal(taxable.l.cash, lanes.l.cash - bill.fee * 100)
const settledToll = act(taxable, 'park')
assert.equal(settledToll.l.cash, taxable.l.cash + 300)
assert.equal(required(settledToll.tank).raw, required(bill.energy).add)
const bridge = advance(taxable)
assert.equal(bridge.l.cash, taxable.l.cash)
assert.equal(required(bridge.tank).raw, required(bill.energy).to)
const goods = required(W.orders(dry).find((j) => j.type === 'supply'))
const warehouse = next({ ...dry, loc: goods.from }, 'reserve', goods.id)
const inventory = (s: State) => required(s.supply).bins.reduce((a, b) => a + b)
const dispatched = reach(next(warehouse, 'load'), 'flow')
assert.equal(inventory(dispatched), inventory(warehouse) - goods.qty)
const backAtDock = finish(act(dispatched, 'stop'), next)
assert.equal(inventory(backAtDock), inventory(warehouse))
assert.equal(backAtDock.l.cash, warehouse.l.cash)
const freshOrder = finish(next(backAtDock, 'load'), next)
assert(freshOrder.loaded)
assert.equal(inventory(freshOrder), inventory(warehouse) - goods.qty)
const id = required(W.orders(dry).find((j) => j.count && j.from === dry.loc && !j.pro && j.cost))
const remote = next(next(dry, 'subscribe', 'jobs', 1), 'reserve', id.id, 'remote')
assert.ok(required(remote.job).callAt)
const pending = next(remote, 'load')
assert.equal(required(pending.job).callAt, required(remote.job).callAt)
const declined = act(pending, 'cancel')
assert.deepEqual(declined.job, remote.job)
assert.deepEqual(declined.l, remote.l)
const missed = next(next(declined, 'handset', 'off'), 'walk', 'turn')
deny(missed, 'load')
const back = next(next(missed, 'handset', 'on'), 'replyJob')
assert.equal(required(back.job).id, id.id)
assert.ok(next(back, 'load').forecourtShift)
const accepted = reach(pending, 'flow')
assert.equal(required(accepted.job).replyBy, undefined)
assert.equal(required(accepted.job).callAt, undefined)
assert.equal(finish(accepted, next).loaded, true)
const reserved = next(dry, 'reserve', id.id)
const closeAt = clock(reserved, id.deadline - 60)
const closingLoad = next(closeAt, 'load')
const wrongLane = F.board(closingLoad).bays.findIndex((_, i) => !F.goodBay(F.board(closingLoad), i))
const tooLate = reach(act(act(closingLoad, 'bay', wrongLane), 'back'), 'terminal')
refuse(tooLate, 'hold', F.board(tooLate).fee)
const surrendered = finish(act(tooLate, 'cancel'), next)
assert.equal(surrendered.job, null)
assert.equal(surrendered.l.cash, closeAt.l.cash)
const onTime = reach(closingLoad, 'flow')
assert.equal(required(onTime.forecourtShift).service, 'load')
assert(onTime.job && onTime.t >= id.deadline)
const lostOrder = finish(act(onTime, 'stop'), next)
assert.equal(lostOrder.job, null)
assert.equal(lostOrder.l.cash, closeAt.l.cash)
const priceTag = W.road(reserved, id.from, id.to, true)
const job = reach(next(reserved, 'load'), 'flow')
assert(!job.loaded && !job.dockShift)
assert.equal(Solvency.position(job).liquid, reserved.l.cash)
assert.equal(job.workMinutes - reserved.workMinutes, required(E.status(reserved)).queue + 6)
assert.equal(job.l.cash, reserved.l.cash - (id.cost + priceTag.fee) * 100)
tainted(job, (_, o) => delete required(o).loadPay)
const returned = finish(act(job, 'stop'), next)
assert.equal(returned.l.cash, reserved.l.cash)
assert(!returned.loaded && required(returned.job).id === id.id)
const rerun = reach(next(returned, 'load'), 'exit')
const parked = act(rerun, 'park')
assert(!parked.loaded)
assert.equal(
  parked.l.cash,
  returned.l.cash - required(required(rerun.forecourtShift).route).energy.purchase * 100
)
const loading = advance(rerun)
assert(loading.loaded && required(loading.job).pumpTicket)
assert.equal(loading.l.cash, rerun.l.cash)
assert.equal(required(loading.tank).raw, required(required(rerun.forecourtShift).route).energy.to)
tainted(loading, (s: State) => Object.assign(required(s.job), { pumpTicket: 'pay999' }))
const licensed = next(
  { ...empty(), subs: { shop: { tier: 1, until: W.D * 7 }, jobs: { tier: 1, until: W.D * 7 } } },
  'vendor',
  'card',
  'freight'
)
const q = required(Vendor.offer(licensed, 'freight')).q
const freight = reach(next(licensed, 'vendor', 'start', 'freight'), 'flow')
assert(!required(freight.vendor).shift)
assert.equal(Solvency.position(freight).liquid, licensed.l.cash)
assert.equal(freight.l.cash, licensed.l.cash - q.fee * 100)
tainted(freight, (_, o) => required(required(o).booking).q.to++)
const rejected = finish(act(freight, 'stop'), next)
assert.equal(rejected.l.cash, licensed.l.cash)
const pickedUp = finish(freight, next)
let van = pickedUp
for (let i = 0; i < 3; i++) van = next(van, 'vendor', 'choose', String(required(Vendor.challenge(van)).right))
assert.equal(van.loc, q.to)
assert.equal(required(van.tank).raw, required(pickedUp.tank).raw)
assert.equal(van.t - licensed.t, 60 * q.stages.reduce((a, b) => a + b))
const ev = useElectricFixture(boot(), next)
const outlet = clone(ev)
outlet.tender = 'paper'
outlet.retrofit = {
  lot: required(outlet.garage).lot,
  installed: { cell: true },
  power: 1700,
  mode: 'off',
  ice: 0,
  lint: 0,
  at: -1,
}
Purse.pay(outlet, '车厢 · 驻车电源座', 109)
const socket = read(outlet)
const panel = {
  act: (...a: (string | undefined)[]) => a.join(' '),
  row: (...a: (string | undefined)[]) => a.join(' '),
  note: (text: string) => text,
}
assert.match(E.view(socket, panel), /forecourtview:socket/)
assert.doesNotMatch(E.view(socket, panel), /energy:cabin/)
ForecourtRoom.select(socket, 'socket', '')
assert.match(E.view(socket, panel), /nav:retrofit/)
assert.match(E.view(socket, panel), /转出 0.5 kWh/)
ForecourtRoom.enter()
let sent = next(socket, 'energy', 'cabin')
while (sent.retrofitShift) sent = next(sent, ...usePowerBayService.command(sent))
assert.equal(required(sent.tank).raw, required(E.status(socket)).raw - 500)
assert.equal(required(sent.retrofit).power, 1800)
assert.equal(sent.t - socket.t, 22 * 60)
assert.equal(sent.l.cash, socket.l.cash)
deny(sent, 'energy', 'cabin')
deny(fill(socket), 'energy', 'cabin')
const ice = clock(ev, 65 * W.D + 6 * W.H)
ice.loc = 12
ice.tender = 'paper'
ice.tank = { id: 'm02-' + required(ev.garage).lot, raw: 0, prime: 0, last: -1 }
const frozen = reach(fill(ice), 'frozen')
const turn = F.board(frozen).turn
const reverse = turn === 'right' ? 'left' : 'right'
refuse(frozen, 'wipe', reverse)
refuse(frozen, 'open')
const latch = reach(frozen, 'latch')
refuse(latch, 'latch', reverse)
refuse(latch, 'hold', F.board(latch).fee)
const plug = reach(latch, 'flow')
refuse(plug, 'flow', '1.2,1.2')
assert.equal(F.limit(F.board(plug)), 1)
const cut = act(plug, 'flow', '3.50')
assert.equal(required(cut.tank).raw, 0)
assert.equal(F.board(cut).phase, 'trip')
const charged = finish(act(cut, 'reset'), next)
assert.equal(required(charged.tank).raw, 6000)
assert.equal(charged.t - ice.t, (required(E.offer(ice, 'fill', 'small')).min + 1) * 60)
const preheat = finish(next(ice, 'energy', 'prime'), next)
assert.equal(required(preheat.tank).raw, 0)
assert(required(E.status(preheat)).prime)
const forecast = W.road(ice, 12, 22)
assert.equal(required(forecast.energy).stops, 2)
const fst = reach(next(ice, 'travel', 22), 'close')
const snd = advance(fst)
assert.equal(F.board(snd).visit, 1)
assert.equal(F.board(snd).phase, 'yard')
const stranded = act(snd, 'park')
assert.equal(required(stranded.tank).raw, required(E.status(ice)).full)
assert.equal(stranded.l.cash, ice.l.cash - E.priceOf(required(E.status(ice)), required(stranded.tank).raw) * 100)
const cross = finish(snd, next)
assert.equal(required(cross.tank).raw, required(forecast.energy).to)
assert.equal(cross.l.cash, ice.l.cash - forecast.fee * 100)
assert.equal(cross.t - ice.t, (required(forecast.energy).delay + 1) * 60)
const warm = clock(ev, 20 * W.D + 7 * W.H)
const high = reach(fill(warm, 'full'), 'flow')
const dial = F.limit(F.board(high))
assert(dial > 1)
const tapered = act(high, 'flow', dial + '.100')
assert.equal(F.board(tapered).phase, 'flow')
assert.equal(F.limit(F.board(tapered)), dial - 1)
assert.equal(required(finish(tapered, next).tank).raw, required(E.status(warm)).full)
const late = clock(ice, 65 * W.D - 120)
required(late.tank).raw = 7000
const midnight = finish(fill(late), next)
assert.equal(midnight.l.cash, late.l.cash - required(E.offer(late, 'fill', 'small')).fee * 100)
const last = clock(start, W.end - 60)
const final = advance(reach(fill(last), 'terminal'))
assert.equal(final.mode, 'end')
assert(!final.forecourtShift)
assert.equal(final.l.cash, last.l.cash)
assert.equal(required(E.status(final)).raw, v.raw)
const when = clock(start, W.end - 600)
const queue = required(E.status(when)).queue
const closing = clock(start, W.end - 60 * (8 + queue))
const about = reach(fill(closing, 'full'), 'flow')
const short = advance(about)
assert.equal(short.mode, 'end')
assert(!short.forecourtShift)
assert(required(short.tank).raw > v.raw && required(short.tank).raw < v.full)
assert.equal(
  short.l.cash,
  closing.l.cash - E.priceOf(required(E.status(closing)), required(short.tank).raw - v.raw) * 100
)
console.log(
  '补给站 · ' +
    reads +
    ' 次存档往返，' +
    rejects +
    ' 次错单拒绝。接枪、收款、分拣、两类货运、酒驾、联供、跨日和冬末中断通过。'
)

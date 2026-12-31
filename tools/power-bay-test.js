'use strict'
const { runtime } = require('./game.ts')
const { CabinAir } = runtime
const assert = require('node:assert/strict')
const { W, Slot } = runtime
const { PowerBay: P, Cargo, Dock, Motorpool, HousePower, Energy, Garage, Ledger, Supply } = runtime
const service = require('./power-bay-service.ts')
const dock = require('./dock-service.ts')
const { transact } = require('./motors-service.ts')
const { through } = require('./follow-route.ts').default
const exchange = require('./fleet-service.ts').default
const clone = (s) => JSON.parse(JSON.stringify(s))
const read = (s) => {
  const result = Slot.read(JSON.stringify(s))
  assert.ok(result.state, result.reason + ' ' + JSON.stringify(s.retrofitShift))
  assert.deepEqual(result.state, clone(s))
  return result.state
}
function move(s, ...args) {
  const saved = clone(s)
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, args.join(' ') + ' ' + r.error)
  assert.deepEqual(clone(s), saved)
  assert.equal(r.s.failure, '')
  const q = read(r.s)
  const again = W.step(W.restore(saved), ...args)
  assert.deepEqual(q, clone(again.s), args.join(' '))
  return q
}
const act = (s, ...args) => move(s, 'retrofit', ...args)
const pick = (s, k) => act(s, 'pick', k)
function stop(s, ...args) {
  const before = clone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, args.join('/'))
  assert.doesNotMatch(r.error, /Cannot read|undefined|not a function/)
  assert.deepEqual(r.events, [])
  assert.equal(r.s, s)
  assert.deepEqual(before, clone(s))
  return r.error
}
function deny(s, ...args) {
  return stop(s, 'retrofit', ...args)
}
function spoil(s, bad) {
  const c = clone(s)
  Object.assign(c.retrofitShift, bad)
  assert.equal(W.validSave(c), false, JSON.stringify(bad))
}
function time(s, t, loc = s.loc) {
  const v = { ...clone(s), t, loc, lastMeal: t, lastRest: t, schedule: [] }
  Supply.tick(v)
  return read(v)
}
function end(s, until = 'door', rail = 'wall') {
  for (let j = 0; P.stage(s) !== until; j++) {
    assert(j < 30)
    s = move(s, ...service.command(s, rail))
  }
  return s
}
function install(s, k, rail) {
  return end(pick(s, k), 'door', rail)
}
const base = move(W.create(2030), 'leave')
const t0 = base.t
deny(base, 'cell')
deny(base, 'pick', 'unit')
deny(base, 'pick', 'remount')
deny(base, 'pick', 'charge')
deny(base, 'pick', 'cabin')
deny(base, 'sign')
deny(time(base, 18 * W.H), 'pick', 'cell')
assert.equal(P.stage(pick(time(base, 18 * W.H - 1), 'cell')), 'measure')
deny(time(base, W.end - 60), 'pick', 'order-new')
deny(time(base, t0, 12), 'pick', 'cell')
const original = pick(base, 'measure')
deny(original, 'tape', '1.1')
deny(original, 'tape', '-1')
deny(original, 'tape', '361')
deny(original, 'take', '0')
const small = act(original, 'tape', '257')
assert.equal(P.stage(small), 'measure')
assert.equal(P.stage(act(small, 'tape', '263')), 'measure')
const marked = act(small, 'tape', '262')
assert.equal(P.stage(marked), 'sample')
deny(marked, 'pick', 'charge')
const measured = pick(marked, 'cell')
assert.equal(P.stage(measured), 'stock')
assert.equal(measured.t, t0)
deny(measured, 'take', '2')
assert.deepEqual(act(measured, 'leave').l, base.l)
const matched = act(measured, 'take', '0')
deny(matched, 'place', 'glass')
const sign = act(matched, 'place', 'tail')
assert.equal(sign.t, t0)
deny(sign, 'sign')
const revised = act(act(sign, 'check'), 'revise')
assert.equal(P.stage(revised), 'mount')
assert.equal(revised.retrofitShift.checked, false)
const ready = act(sign, 'check')
for (const field of ['min', 'fee']) {
  const outdated = clone(ready)
  outdated.retrofitShift[field]++
  assert.match(deny(outdated, 'sign'), /报价已变/)
  assert.equal(W.validSave(outdated), false)
}
const poor = clone(ready)
assert(Ledger.post(poor.l, 'audit', '留付款差额', 10899 - poor.l.cash, poor.t, -poor.l.notes))
deny(read(poor), 'sign')
const mounted = act(ready, 'sign')
assert.equal(mounted.l.cash, base.l.cash - 10900)
assert.equal(mounted.t, t0 + 32 * 60)
assert.equal(mounted.retrofit, undefined)
for (const args of [['sign'], ['pick', 'cell'], ['leave'], ['clip', '0'], ['test']]) deny(mounted, ...args)
for (const args of [
  ['travel', 1],
  ['air', 'fit'],
  ['garage', 'contact', 'm02'],
  ['energy', 'cabin'],
  ['sleep', 'rough'],
  ['load'],
])
  stop(mounted, ...args)
for (const bad of [
  { paid: 'free' },
  { side: 'glass' },
  { lot: 4 },
  { at: t0 + 1 },
  { lifted: true },
  { clean: true },
  { done: true },
  { checked: false },
  { match: false },
  { marks: '0' },
  { fee: 100 },
  { distance: 20 },
])
  spoil(mounted, bad)
const tight = act(mounted, 'ratchet', '99')
deny(tight, 'ratchet', '40')
const eased = act(tight, 'ratchet', '0')
assert.equal(eased.t, mounted.t + 120)
const probe = end(eased, 'probe')
const spec = P.wiring(probe, probe.retrofitShift)
assert.equal(spec.columns, 2)
deny(probe, 'brush', String((spec.pad + 1) % 3))
const wire = end(probe, 'wire')
deny(wire, 'clip', String(spec.broken[0]))
deny(wire, 'clip', '10x')
deny(wire, 'undo')
spoil(wire, { cable: String(spec.broken[0]) })
const plugged = end(wire, 'dial')
const path = plugged.retrofitShift.cable
deny(wire, 'clip', path[0] + spec.broken[1])
deny(plugged, 'reset')
assert.deepEqual(act(wire, 'clip', path), plugged)
assert.equal(P.stage(act(plugged, 'undo')), 'wire')
deny(plugged, 'test')
const tripped = act(act(plugged, 'turn', '1'), 'test')
assert.equal(tripped.retrofitShift.trip, true)
deny(tripped, 'turn', '3')
deny(tripped, 'test')
deny(tripped, 'undo')
spoil(tripped, { dial: 3 })
const receipt = end(tripped, 'receipt')
deny(receipt, 'sign')
deny(receipt, 'test')
assert.equal(receipt.t, t0 + 67 * 60)
const tail = act(receipt, 'leave')
const wall = end(act(revised, 'place', 'wall'))
assert.equal(wall.t, t0 + 65 * 60)
assert.equal(tail.retrofit.rail, 'tail')
assert.equal(wall.retrofit.rail, 'wall')
assert.equal(wall.l.cash, tail.l.cash)
assert.equal(Cargo.plan(tail.bed, tail.locker, 0, 'thin', 'wall').capacity, 4)
assert.equal(Cargo.plan(tail.bed, tail.locker, 0, 'thin', 'tail').capacity, 3)
assert.equal(Motorpool.forecast(tail, { id: 'mine', type: 'thin' }).rack, true)
assert.equal(Motorpool.forecast(tail, { id: 'm02', type: 'thin' }).rack, false)
assert.match(Cargo.own(tail), /40 × 40/)
assert.doesNotMatch(Cargo.own(wall), /电源尾架/)
const old = clone(wall)
delete old.retrofit.rail
assert.equal(Cargo.plan(read(old).bed, old.locker, 0, 'thin', old.retrofit.rail).capacity, 4)
for (const type of ['thin', 'long', 'insulated']) {
  for (const bed of ['flat', 'folded', 'removed', 'mat', 'upright', 'bag', 'roll']) {
    for (const locker of ['front', 'rear', 'none']) {
      const a = Cargo.plan(bed, locker, 0, type)
      const b = Cargo.plan(bed, locker, 8, type, 'tail')
      const restored = Cargo.plan(bed, locker, 0, type, 'wall')
      assert.deepEqual(a, restored)
      assert.equal(a.free - 4, b.free + 24 * b.cages.length)
      assert.equal(b.rack.x, b.length - 2)
      assert(b.capacity <= a.capacity)
      assert(b.cages.every((r) => r.y >= 2))
    }
  }
}
const moved = install(tail, 'remount')
assert.equal(moved.retrofit.rail, 'wall')
assert.equal(moved.t, tail.t + 35 * 60)
assert.equal(moved.l.cash, tail.l.cash)
assert.equal(install(moved, 'remount').retrofit.rail, 'tail')
assert.equal(P.wiring(wall, { a: 'cell', at: t0, side: 'wall', loc: 0, lot: 0 }).columns, 3)
const job = W.orders(tail).find((j) => j.from === 0 && j.type === 'lock')
let loading = move(move(tail, 'reserve', job.id), 'load')
assert.equal(loading.job.rig.rack, true)
assert.equal(Dock.board(loading).plan.rack.w, 2)
const forged = clone(loading)
forged.retrofit.rail = 'wall'
assert.equal(W.validSave(forged), false)
deny(loading, 'pick', 'remount')
while (Dock.stage(Dock.board(loading)) !== 'push') loading = move(loading, ...dock.command(loading))
const [, , first] = dock.command(loading)
const contact = move(loading, 'dock', 'push', first.split('.')[0] + '.0.0.0')
assert.match(Dock.board(contact).reply, /电源尾架/)
assert.equal(contact.t, loading.t + 120)
assert.deepEqual(Dock.board(contact).boxes, Dock.board(loading).boxes)
assert(dock.finish(read(contact), move).loaded)
const trim = pick(base, 'pane')
const seam = end(trim, 'seal')
deny(seam, 'roll')
const marks = P.marks(seam, seam.retrofitShift)
deny(seam, 'press', String([0, 1, 2, 3].find((v) => !marks.includes(v))))
deny(seam, 'stroke', String(marks[0]).repeat(2))
deny(seam, 'stroke', '202')
assert.deepEqual(
  act(seam, 'stroke', marks.join('')),
  act(act(seam, 'press', String(marks[0])), 'press', String(marks[1]))
)
const half = act(seam, 'press', String(marks[0]))
deny(half, 'press', String(marks[0]))
assert(end(half).retrofit.installed.pane)
const dispatch = pick(wall, 'order-rent')
const tag = P.stock(dispatch, dispatch.retrofitShift).value
const hired = end(dispatch)
const order = HousePower.status(hired).order
deny(hired, 'pick', 'collect')
const waiting = time(hired, order.ready, order.zone)
const pickup = pick(waiting, 'collect')
assert.equal(P.stock(pickup, pickup.retrofitShift).value, tag)
const jack = end(pickup, 'lift')
deny(jack, 'jack', '0')
const pack = end(jack)
assert.equal(pack.retrofit.power, 1260)
assert.equal(pack.t, waiting.t + 65 * 60)
const evening = time(pack, Math.floor(pack.t / W.D) * W.D + 23 * W.H + 55 * 60)
const overnight = install(evening, 'charge')
assert.equal(W.day(overnight), W.day(evening) + 1)
assert.equal(overnight.retrofit.power, 1800)
const noRack = transact(move(tail, 'garage', 'review', 'sell'), 'sell', undefined, move)
assert.equal(Garage.model(noRack), 'none')
assert.equal(noRack.retrofit, undefined)
deny(noRack, 'pick', 'measure')
deny(noRack, 'pick', 'cell')
const frost = clone(pack)
frost.cabinAir.cell = -11
const bill = P.quote(frost, 'charge')
const charging = end(pick(read(frost), 'charge'), 'flow')
assert.equal(charging.cabinAir.cell, 20)
assert.equal(charging.l.cash, frost.l.cash - bill.fee * 100)
assert.equal(charging.retrofit.power, 1260)
deny(charging, 'stop')
deny(charging, 'feed', '0')
deny(charging, 'feed', '-1')
const tick = act(charging, 'feed', '1')
assert.equal(tick.retrofit.power, 1296)
spoil(tick, { sent: 35 })
spoil(tick, { done: true })
const full = end(tick)
assert.equal(full.t, frost.t + bill.min * 60)
assert.equal(full.retrofit.power, 1800)
const returning = pick(full, 'return')
assert.equal(P.stock(returning, returning.retrofitShift).value, tag)
assert.equal(end(returning).retrofit.power, 0)
let ev = move(base, 'garage', 'contact', 'm02')
ev = through(move, move(ev, 'travel', Garage.appointment(ev).where))
ev = transact(ev, 'check', 'm02', move)
ev = transact(move(ev, 'garage', 'review', 'finance4-m02'), 'finance4', 'm02', move)
const debt = Garage.debt(ev)
assert(debt > 0)
const unit = install(time(ev, ev.t, 4), 'cell', 'tail')
assert.equal(Garage.debt(unit), debt)
const sold = install(unit, 'order-rent')
const shipped = HousePower.status(sold).order
const powered = install(time(sold, shipped.ready, shipped.zone), 'collect')
const initial = Energy.status(powered)
const cabin = end(move(powered, 'energy', 'cabin'), 'dial')
deny(cabin, 'reserve', '15')
const reserve = act(cabin, 'reserve', '20')
assert.equal(reserve.retrofitShift.distance, 20)
const delivering = end(reserve, 'flow')
assert.equal(delivering.t, powered.t + 300)
for (const malformed of [
  { distance: 40 },
  { raw: initial.raw + 5 },
  { due: 2000 },
  { sent: 1 },
  { initial: 1 },
  { clean: false },
  { dial: 3 },
])
  spoil(delivering, malformed)
const partial = act(delivering, 'feed', '3')
assert.equal(partial.retrofit.power, powered.retrofit.power + 18)
assert.equal(partial.tank.raw, initial.raw - 90)
const returned = end(act(partial, 'stop'))
assert.equal(returned.t, powered.t + 480)
assert.equal(returned.l.cash, powered.l.cash)
assert(Energy.status(returned).range >= 20)
const topped = end(partial)
assert.equal(topped.retrofit.power, powered.retrofit.power + delivering.retrofitShift.due)
assert(topped.retrofit.power < 1800)
assert.equal(topped.tank.raw, initial.raw - delivering.retrofitShift.due * 5)
assert(Energy.status(topped).range >= 20)
const frozen = clone(powered)
frozen.cabinAir.cell = 4
assert.match(stop(frozen, 'energy', 'cabin'), /5℃/)
const ratings = new Set()
for (let d = 1; d <= 95; d++)
  for (const z of HousePower.shops)
    for (const hour of [5, 9]) {
      const at = (d - 1) * W.D + W.H * hour
      const current = { ...wall, t: at, loc: z }
      const specification = P.wiring(current, { a: 'unit-new', at, loc: z, lot: 0 })
      assert.equal([300, 330, 375][specification.set - 1], CabinAir.heat(current, at))
      ratings.add(specification.set)
    }
assert.equal(ratings.size, 3)
const next = exchange(tail, 'm17', move)
assert.equal(next.retrofit, undefined)
assert.equal(next.garage.lot, 1)
assert.doesNotMatch(Cargo.own(next), /电源尾架/)
assert.equal(Motorpool.current(next), 'm17')
assert.equal(P.length(next), Cargo.plan(next.bed, next.locker, 0, Garage.model(next)).length * 20)
console.log('暖风工坊 · 两种安装位、返工、交付、闭锁、充电、出车和换车的逐步回放通过。')

import type { DockBox } from '../src/dock-state'
import { runtime } from './game.ts'
import * as stove from './stove-service.ts'
import assert from 'node:assert/strict'
import { command, finish } from './dock-service.ts'
import * as V from '../src/cabin/layout.ts'
import { fitDeck, gearConflict } from '../src/fit-space.ts'
import FollowRoute from './follow-route.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { required, rawStep, jsonCopy } from './service.ts'

const { Driving, Fabrics, Habits, Kitchen, Ledger, Metabolism, Provisions } = runtime

const { W, Slot } = runtime
const { Dock, Cargo, Hydration, Tasks, Garage } = runtime

const clone = jsonCopy
const restore = (s: WorldState) => {
  const saved = Slot.read(JSON.stringify(s))
  assert.ok(saved.state, saved.reason)
  assert.deepEqual(saved.state, clone(s))
  return saved.state
}
function step(s: WorldState, ...args: WorldCommand) {
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.ok(W.validSave(clone(r.s)), JSON.stringify(args))
  return r.s
}
function reject(s: WorldState, ...args: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /Cannot read|undefined|not a function/)
  assert.strictEqual(r.s, s)
  assert.deepEqual(s, before)
  assert.deepEqual(r.events, [])
  return r.error
}
function job(z: number, type: string, bed = 'removed', locker = 'none', hour = 10) {
  const start = step(W.create(2030, 'easy'), 'leave')
  Object.assign(start, { loc: z, t: hour * W.H, lastMeal: hour * W.H, bed, locker })
  const j = required(W.orders(start).find((item) => item.type === type && item.from === z))
  return step(start, 'reserve', j.id)
}
const act = (s: WorldState, key: string, v = '') => step(s, 'dock', key, v)
function arrival(s: WorldState) {
  let r = step(s, 'deliver')
  while (r.bench) {
    r = FollowRoute.through(step, r)
    const task = required(r.bench).task
    r = step(
      r,
      'task',
      task.items.findIndex((_, i) => required(Tasks.grade(task, i)).ok)
    )
  }
  assert.ok(r.dockShift?.trip)
  return r
}
function replay(s: WorldState) {
  while (s.dockShift) {
    const args = command(s)
    const before = restore(s)
    s = step(s, ...args)
    assert.deepEqual(clone(step(before, ...args)), clone(s))
  }
  return s
}
function printRun() {
  const offer = job(4, 'print', 'removed', 'front')
  Fabrics.buy(offer, 'mat')
  const blank = V.empty()
  const mat = { ...V.create(blank, 'mat', 'F'), u: 40, v: 18, fold: true }
  offer.fitout = V.put(blank, mat)
  const deck = fitDeck('thin', offer.bed, offer.locker, 1, undefined, offer.fitout)
  assert.equal(deck.bed, null)
  assert.equal(deck.free, 13 * 8 - 3 * 3.5 - 4 - 24)
  assert.match(gearConflict('thin', 'upright', 'rear', undefined, offer.fitout), /工具箱/)
  assert.match(gearConflict('thin', 'upright', 'none', 'tail', V.put(blank, { ...mat, v: 0 })), /尾架/)
  assert.deepEqual(
    fitDeck('long', 'upright', 'front', 1, undefined, offer.fitout),
    Cargo.plan('upright', 'front', 1, 'long')
  )
  const start = step(offer, 'load')
  const opened = act(start, 'open')
  assert.match(reject(opened, 'dock', 'move', 'bed'), /三折床垫/)
  assert.match(reject(opened, 'dock', 'move', 'locker'), /工具箱/)
  const altered = clone(opened)
  required(altered.fitout).items[0].u--
  assert.equal(Dock.valid(altered), false)
  delete altered.fitout
  assert.equal(Dock.valid(altered), false)
  const ordered = clone(opened)
  Reflect.set(required(ordered.fitout).items, 0, Object.fromEntries(Object.entries(mat).reverse()))
  assert.ok(Dock.valid(ordered))
  let ready = opened
  while (Dock.stage(Dock.board(ready)) !== 'push') ready = step(ready, ...command(ready))
  const board = Dock.board(ready)
  assert.match(Dock.fit(board, Dock.shape(2, 4, 0)), /三折床垫/)
  assert.ok(!Dock.positions(board, 0).some((r) => r.x === 2 && r.y === 4))
  const bump = restore(act(ready, 'push', '0.2.4.0'))
  assert.equal(bump.t - ready.t, 120)
  assert.equal(Dock.board(bump).boxes[0], null)
  assert.match(Dock.board(bump).reply, /三折床垫/)
  const loaded = replay(bump)
  assert.equal(required(loaded.job).loadSpent, W.loadMin(offer, required(offer.job)) + 2)
  const unloading = arrival(loaded)
  const done = replay(unloading)
  assert.equal(done.workMinutes - unloading.workMinutes, 12)
  assert.equal(done.t - unloading.t, 12 * 60)
}

printRun()
const original = job(0, 'lock')
reject(original, 'dock', 'open')
reject(original, 'deliver')
const val = (required(original.job).cost + W.road(original, 0, required(original.job).to, true).fee) * 100
for (const due of [val - 1, val]) {
  const loose = clone(original)
  assert.ok(Ledger.post(loose.l, 'freight', '购置', due - loose.l.cash, loose.t, -required(loose.l.notes)))
  if (due < val) assert.match(reject(restore(loose), 'load'), /垫付款不足/)
  else assert.equal(step(restore(loose), 'load').l.cash, 0)
}
const drunk = clone(original)
const cup = Habits.cocktails[0]
assert.throws(() => Metabolism.ingest(drunk, cup.name, { entry: cup }), /上工|出车/)
Reflect.deleteProperty(drunk, 'job')
Metabolism.ingest(drunk, cup.name, { entry: cup })
assert.match(reject(drunk, 'reserve', required(original.job).id), /酒/)
assert.match(reject({ ...original, t: required(original.job).deadline }, 'load'), /登记时间/)
assert.match(reject(Object.assign({ ...original }, { garage: { type: 'none' } }), 'load'), /没有可用的货车/)
assert.match(reject({ ...original, door: 4 }, 'load'), /车门/)
const start = step(original, 'load')
assert.ok(start.dockShift)
assert.equal(start.l.cash, original.l.cash - 100 * (required(original.job).cost + required(start.job?.route).fee))
for (const action of [
  ['load'],
  ['deliver'],
  ['drive', 'on'],
  ['cancel'],
  ['task', 0],
  ['retire'],
  ['travel', 1],
  ['move', 'bed'],
  ['sleep', 'rough'],
  ['mark', ''],
  ['dock', 'nudge', '0'],
  ['dock', 'close'],
  ['dock', 'mat'],
  ['dock', 'open', 0],
  ['dock', 'open', '1'],
])
  reject(start, ...action)
const door = act(start, 'open')
const water = act(door, 'water')
assert.equal(water.workMinutes, door.workMinutes)
assert.ok(Hydration.intake(water) > Hydration.intake(door))
assert.deepEqual(water.dockShift, door.dockShift)
const mat = act(door, 'mat')
assert.equal(Hydration.urge(mat), 0)
reject(mat, 'dock', 'push', '0.0.0.0')
reject(mat, 'dock', 'stack', '0.0')
const paired = step(mat, ...command(mat))
reject(paired, 'dock', ...command(mat).slice(1))
for (const change of [
  (s: WorldState) => delete s.dockShift,
  (s: WorldState) => required(s.dockShift).steps.pop(),
  (s: WorldState) => required(s.dockShift).steps.push(['close', '']),
  (s: WorldState) => required(s.dockShift).steps.reverse(),
  (s: WorldState) => (required(s.dockShift).steps[2][1] = '0.0'),
  (s: WorldState) => Reflect.apply(Array.prototype.push, required(s.dockShift).steps, [1]),
  (s: WorldState) => (required(s.dockShift).trip = 199),
  (s: WorldState) => (required(s.dockShift).start = s.t + 1),
  (s: WorldState) => required(s.dockShift).work++,
  (s: WorldState) => (required(s.dockShift).id += '9'),
  (s: WorldState) => Reflect.set(s, 'dockShift', null),
  (s: WorldState) => Reflect.set(s, 'barShift', {}),
  (s: WorldState) => {
    const cargo = required(s.job)
    cargo.bay = required(cargo.bay) + 1
  },
  (s: WorldState) => (required(s.job).count = 1),
  (s: WorldState) => (required(s.job).count = 3),
  (s: WorldState) => required(s.job).cost++,
  (s: WorldState) => required(s.job).gross++,
  (s: WorldState) => required(s.job).duration++,
  (s: WorldState) => required(s.job?.route).min++,
  (s: WorldState) => required(s.job?.route).km++,
  (s: WorldState) => required(s.job?.route).fee++,
  (s: WorldState) => delete required(s.job).route,
  (s: WorldState) => (required(s.job?.rig).plate = 'm02'),
  (s: WorldState) => (required(s.job?.rig).wet = !required(s.job?.rig).wet),
  (s: WorldState) => (required(s.job?.rig).liner = !required(s.job?.rig).liner),
  (s: WorldState) => required(s.job?.rig).budget++,
  (s: WorldState) => (s.bed = 'flat'),
  (s: WorldState) => (s.locker = 'rear'),
  (s: WorldState) => (s.loaded = false),
]) {
  const bad = clone(paired)
  change(bad)
  assert.equal(W.validSave(bad), false, String(change))
}
const ready = step(paired, ...command(paired))
for (const bad of ['0.0.0.2', '0.0.00.0', '0.9.0.0', '0.8.3.1', '2.0.0.0', '0.0', '0.0.0.-1', '__proto__'])
  reject(ready, 'dock', 'push', bad)
const cfg = Dock.plan(ready)
const first = cfg.load.findIndex((b) => !b.rank)
const second = 1 - first
const norm = finish(ready, step)
assert.equal(required(norm.job?.loadSpent), W.loadMin(original, required(original.job)))
assert.equal(norm.t - original.t, required(norm.job?.loadSpent) * 60)
assert.ok(required(norm.job).stow && !norm.dockShift)
reject(norm, 'dock', 'close')
assert.deepEqual(clone(replay(start)), clone(norm))
const broken = clone(norm)
const stow = required(broken.job?.stow)
assert.ok(Array.isArray(stow))
stow.pop()
assert.equal(W.validSave(broken), false)
const wrong = act(ready, 'push', first + '.0.0.0')
const bump = act(wrong, 'push', second + '.2.1.0')
assert.equal(bump.t, wrong.t + 120)
assert.equal(bump.workMinutes, wrong.workMinutes + 2)
assert.deepEqual(Dock.board(bump).boxes, Dock.board(wrong).boxes)
assert.match(Dock.board(restore(bump)).reply, /号笼挡着/)
reject(bump, 'dock', 'move', 'bed')
const reversed = act(wrong, 'push', second + '.6.0.0')
reject(reversed, 'dock', 'close')
reject(reversed, 'dock', 'pull', String(first))
const hauledBack = act(act(reversed, 'pull', String(second)), 'pull', String(first))
assert.deepEqual(Dock.board(hauledBack).boxes, [null, null])
assert.equal(required(finish(hauledBack, step).job).loadSpent, required(norm.job?.loadSpent) + 16)
let strapped = act(reversed, 'tie', first + '.' + cfg.load[first].ring)
const cinch = (s: WorldState, i: number) => act(s, 'cinch', i + '.' + Dock.tension(Dock.board(s), i))
reject(strapped, 'dock', 'cinch', second + '.1')
const tooth = Dock.tension(Dock.board(strapped), first)
if (tooth < 2) assert.match(reject(strapped, 'dock', 'cinch', first + '.' + (tooth + 1)), /箱沿/)
if (tooth > 0) {
  const loose = restore(act(strapped, 'cinch', first + '.' + (tooth - 1)))
  assert.equal(Dock.slack(Dock.board(loose), first), true)
  assert.equal(Dock.slack(Dock.board(cinch(loose, first)), first), false)
}
strapped = cinch(strapped, first)
const ring = cfg.load[second].ring
strapped = act(strapped, 'tie', second + '.' + ((ring + 1) % 3))
reject(strapped, 'dock', 'close')
strapped = cinch(strapped, second)
assert.equal(Dock.snag(Dock.board(strapped)), second)
assert.equal(Dock.snag(Dock.board(cinch(act(strapped, 'tie', second + '.' + ring), second))), -1)
reject(strapped, 'dock', 'pull', String(second))
reject(strapped, 'dock', 'close')
const lowered = restore(act(strapped, 'shut'))
reject(lowered, 'dock', 'shut')
reject(lowered, 'dock', 'free', String(first))
reject(lowered, 'dock', 'tie', second + '.' + ring)
assert.equal(Dock.stage(Dock.board(act(lowered, 'reopen'))), 'shut')
const sloppy = act(lowered, 'close')
const badTrip = arrival(restore(sloppy))
assert.ok(badTrip.loaded && !badTrip.bench && !badTrip.punches?.length)
assert.equal(badTrip.l.cash, sloppy.l.cash)
assert.equal(W.bills(badTrip), 0)
assert.equal(Dock.board(badTrip).jam, second)
for (const a of [
  ['deliver'],
  ['load'],
  ['dock', 'close'],
  ['dock', 'open'],
  ['dock', 'nudge', String(first)],
  ['dock', 'free', String(second)],
])
  reject(badTrip, ...a)
let unload = act(act(restore(badTrip), 'nudge', String(second)), 'open')
reject(unload, 'dock', 'roll')
reject(unload, 'dock', 'land', String(first))
unload = act(act(unload, 'free', String(first)), 'free', String(second))
assert.match(reject(unload, 'dock', 'land', String(first)), /挡在外边/)
assert.match(reject(unload, 'dock', 'land', String(second)), /正等/)
unload = act(unload, 'park', String(second))
reject(unload, 'dock', 'park', String(second))
unload = act(restore(unload), 'land', String(first))
reject(unload, 'dock', 'land', String(first))
for (const handoff of [arrival(norm), badTrip, unload]) {
  const before = restore(handoff)
  const end = restore(act(before, 'quit'))
  assert.equal(end.loc, required(before.job).to, '卸货台交班后人车应留在收货区')
  assert.equal(required(end.parking).zone, end.loc)
  assert.equal(required(end.parking).at, before.t)
  assert.equal(required(end.tank).last, before.t)
  assert.equal(required(end.tank).raw, required(before.tank).raw)
  assert.equal(required(end.garage).driven, (before.garage?.driven ?? 0) + required(before.job?.route).min)
  assert.equal(required(end.garage).distance, (before.garage?.distance ?? 0) + required(before.job?.route).km)
  assert.equal(end.t, before.t)
  assert.equal(end.workMinutes, before.workMinutes)
  assert.equal(end.door, before.door + 1)
  assert.deepEqual(end.l, before.l)
  assert.deepEqual(end.docks, before.docks)
  assert.deepEqual(end.punches, before.punches)
  assert.equal(end.done.filter((id) => id === required(before.job).id).length, 1)
  assert.ok(!end.job && !end.loaded && !end.dockShift)
  assert.ok(required(end.reports)[required(before.job).from])
  reject(end, 'deliver')
  reject(end, 'dock', 'quit')
}
const late = replay(unload)
const accurate = replay(arrival(norm))
assert.equal(accurate.t + 9 * 60, late.t)
assert.equal(accurate.workMinutes + 9, late.workMinutes)
assert.equal(accurate.workMinutes, required(norm.job?.loadSpent) + W.haulMinutes(norm, required(norm.job)))
for (const done of [accurate, late]) {
  assert.ok(!done.loaded && !done.dockShift && !done.job)
  assert.equal(done.loc, required(norm.job).to)
  assert.equal(done.l.cash, norm.l.cash)
  assert.equal(done.door, norm.door + 1)
  assert.equal(W.bills(done), required(norm.job).gross * 100)
  assert.equal(done.punches.length, 1)
  reject(done, 'deliver')
  reject(done, 'dock', 'close')
}
const legacy = clone(paired)
delete required(legacy.job).rig
const secured = replay(restore(legacy))
const restoredSteps = required(secured.job?.stow)
assert.ok(Array.isArray(restoredSteps))
assert.ok(!restoredSteps.some(([key]) => key === 'cinch' || key === 'shut'))
assert.equal(required(secured.job).loadSpent, required(norm.job?.loadSpent))
assert.deepEqual(replay(arrival(secured)).l, accurate.l)
const old = clone(norm)
delete required(old.job).stow
assert.equal(W.validSave(old), false)
delete required(old.job).rig
const missing = clone(old)
delete required(missing.job).route
assert.equal(W.validSave(missing), false)
reject(missing, 'deliver')
const resumed = restore(step(old, 'deliver'))
assert.ok(resumed.bench)
assert.equal(required(resumed.job).stow, 'sealed')
assert.ok(Driving.active(resumed))
assert.deepEqual(resumed.l, old.l)
assert.equal(resumed.t, old.t)
assert.deepEqual(resumed.tank, old.tank)
const resumedDelivery = replay(arrival(restore(old)))
assert.deepEqual(resumedDelivery.l, accurate.l)
const prepaid = clone(original)
prepaid.tank = { ...required(start.tank), raw: required(start.job?.route).energy.used, last: -1 }
const empty = finish(step(restore(prepaid), 'load'), step)
assert.equal(required(empty.tank).raw, 0)
delete required(empty.job).rig
delete required(empty.job).stow
const noRefill = arrival(restore(empty))
assert.equal(required(noRefill.tank).raw, 0)
assert.deepEqual(noRefill.l, empty.l)
delete required(noRefill.job).stow
const atDock = restore(noRefill)
reject(atDock, 'deliver')
const endOfRoute = replay(atDock)
assert.equal(endOfRoute.workMinutes - atDock.workMinutes, 12 * required(empty.job).count)
assert.equal(required(endOfRoute.garage).distance, required(empty.job?.route).km)
assert.equal(required(endOfRoute.tank).raw, 0)
assert.deepEqual(endOfRoute.l, accurate.l)
const resigned = act(water, 'quit')
assert.equal(resigned.l.cash, start.l.cash)
assert.equal(resigned.loc, start.loc)
assert.deepEqual(resigned.garage, water.garage)
assert.equal(resigned.door, start.door)
assert.ok(!resigned.job && !resigned.loaded && !resigned.dockShift)
assert.ok(resigned.done.includes(required(start.job).id))
reject(resigned, 'dock', 'quit')
const crowded = job(4, 'move', 'flat', 'none')
const dockPaid = step(crowded, 'load')
assert.equal(
  dockPaid.l.cash,
  crowded.l.cash - 100 * (required(crowded.job).cost + required(dockPaid.job?.route).fee)
)
assert.equal(Dock.board(dockPaid).plan.fits, false)
reject(dockPaid, 'dock', 'move', 'bed')
reject(dockPaid, 'move', 'bed')
const open = act(dockPaid, 'open')
reject(open, 'dock', 'move', 'locker')
reject(open, 'dock', 'move', 'screen')
reject(open, 'dock', 'move', 'bed.5')
const stuck = clone(open)
stuck.schedule.push({ key: '1-drawer', at: 0, until: W.D, variant: 0, type: 'drawer', major: false })
const delayed = act(restore(stuck), 'move', 'bed')
assert.equal(delayed.workMinutes - stuck.workMinutes, 105)
assert.ok(delayed.cleared.includes('1-drawer'))
const again = act(restore(delayed), 'move', 'bed')
assert.equal(again.t - delayed.t, 600)
assert.equal(again.bed, open.bed)
assert.equal(again.l.cash, dockPaid.l.cash)
const adjusted = act(restore(open), 'move', 'bed')
assert.equal(adjusted.bed, 'folded')
assert.equal(adjusted.workMinutes - open.workMinutes, 10)
assert.equal(adjusted.t, open.t + 600)
const startedLate = replay(adjusted)
assert.equal(required(startedLate.job).loadSpent, W.loadMin(crowded, required(crowded.job)) + 10)
assert.equal(startedLate.l.cash, dockPaid.l.cash)
assert.ok(Dock.manifest(restore(startedLate)).plan.fits)
const abandon = act(restore(open), 'quit')
assert.equal(abandon.l.cash, dockPaid.l.cash)
assert.equal(abandon.job, null)
for (const mutate of [
  (s: WorldState) => (s.bed = 'flat'),
  (s: WorldState) => (required(s.job?.rig).bed = 'folded'),
  (s: WorldState) => (required(s.dockShift?.steps.at(-1))[2] = 1),
  (s: WorldState) => required(s.dockShift?.steps.at(-1)).pop(),
  (s: WorldState) => required(s.dockShift).steps.pop(),
]) {
  const invalid = clone(adjusted)
  mutate(invalid)
  assert.equal(W.validSave(invalid), false, String(mutate))
}
for (const badMove of ['crate', 'none', '', '__proto__', undefined]) reject(crowded, 'move', badMove)

const racked = job(4, 'move', 'roll', 'rear')
let pushing = step(racked, 'load')
while (Dock.stage(Dock.board(pushing)) !== 'push') pushing = step(pushing, ...command(pushing))
const firstBox = step(pushing, ...command(pushing))
reject(firstBox, 'dock', 'move', 'locker')
const retracted = act(restore(firstBox), 'pull', String(Dock.board(firstBox).boxes.findIndex(Boolean)))
const rearranged = act(restore(retracted), 'move', 'locker')
assert.equal(rearranged.locker, 'front')
assert.equal(rearranged.t - pushing.t, (4 + 4 + 10) * 60)
const afterReturn = replay(rearranged)
assert.equal(required(afterReturn.job).loadSpent, W.loadMin(racked, required(racked.job)) + 18)
assert.ok(Dock.manifest(restore(afterReturn)).plan.fits)
assert.ok(replay(arrival(restore(afterReturn))).punches.length)
const closingWindow = {
  ...crowded,
  t: required(crowded.job).deadline - 599,
  lastMeal: required(crowded.job).deadline - 600,
  lastRest: required(crowded.job).deadline - 1800,
}
const miss = step(closingWindow, 'move', 'bed')
assert.equal(miss.bed, 'folded')
assert.ok(miss.t >= required(crowded.job).deadline)
assert.equal(miss.job, null)
reject(miss, 'load')
const folded = step(crowded, 'move', 'bed')
const three = step(folded, 'load')
const loaded = replay(three)
const groceries = clone(loaded)
Provisions.receive(groceries, required(Provisions.item('n01')), 1)
let lunch = step(groceries, ...stove.first(groceries, 'kitchen', 'start', 'bench-n01'))
reject(lunch, 'deliver')
lunch = required(stove.visit(lunch, (s, ...cmd) => step(restore(s), ...cmd)))
assert.ok(Kitchen.boxes(lunch).length)
assert.ok(!lunch.cooking)
assert.deepEqual(Dock.manifest(lunch), Dock.manifest(loaded))
assert.ok(step(restore(lunch), 'deliver').loaded)
assert.equal(Dock.manifest(loaded).boxes.filter((r) => required(r).w === 4).length, 3)
const bare = Dock.board(three)
assert.match(Dock.fit(bare, Dock.shape(0, 0, 0)), /寝具/)
assert.match(Dock.fit(Dock.board(step(job(1, 'fish', 'roll', 'rear'), 'load')), Dock.shape(2, 4, 0)), /工具箱/)
const paid = replay(arrival(loaded))
assert.equal(paid.bed, 'folded')
assert.ok(paid.l.cash > loaded.l.cash)
for (const mode of ['thin', 'long', 'insulated'] as const) {
  for (const bed of ['flat', 'folded', 'mat', 'upright', 'bag', 'roll', 'removed'] as const) {
    for (const box of ['rear', 'front', 'none'] as const) {
      const plan = Cargo.plan(bed, box, 3, mode)
      const p = {
        plan: { ...plan, load: plan.cages.map((_, k) => ({ number: k + 10 })) },
        boxes: [] as DockBox[],
      }
      for (const r of plan.cages) {
        assert.equal(Dock.fit(p, r), '')
        assert.ok(Dock.positions(p, r.w === 4).some((a) => a.x === r.x && a.y === r.y))
        p.boxes.push(r)
      }
      assert.equal(plan.fits, plan.cages.length >= 3)
    }
  }
}
assert.equal(Garage.model(start), 'thin')
for (const liner of [false, true]) {
  const fish = job(1, 'fish')
  fish.liner = liner
  const truck = finish(step(fish, 'load'), step)
  const docked = arrival(truck)
  const done = finish(docked, step)
  assert.equal(act(docked, 'quit').odor, done.odor)
  assert.equal(done.odor, liner ? 0 : 1)
}
const snowy = job(0, 'lock', 'removed', 'none', 34)
snowy.lastRest = 33 * W.H
const wet = act(step(snowy, 'load'), 'open')
const mark = Dock.board(wet).plan.stain
assert.ok(Dock.board(wet).damp)
reject(wet, 'dock', 'wipe', String(1 - mark))
const swept = restore(act(wet, 'wipe', String(mark)))
reject(swept, 'dock', 'wipe', String(mark))
const clear = finish(swept, step)
const sticky = finish(act(wet, 'mat'), step)
assert.equal(required(sticky.job?.loadSpent) + 1, required(clear.job).loadSpent)
let peel = arrival(sticky)
for (let i = 0; Dock.stage(Dock.board(peel)) !== 'scrape'; i++) {
  assert.ok(i < 12)
  peel = step(peel, ...command(peel))
}
reject(peel, 'dock', 'roll')
reject(peel, 'dock', 'scrape', String(1 - mark))
const dragged = replay(peel)
const lined = finish(arrival(clear), step)
assert.equal(dragged.workMinutes, lined.workMinutes + 3)
assert.equal(dragged.t, lined.t + 3 * 60)
assert.equal(dragged.l.cash, lined.l.cash)
assert.equal(W.bills(dragged), W.bills(lined))
const sealed = step({ ...snowy, liner: true }, 'load')
assert.ok(!Dock.board(sealed).damp)
const dusk = job(3, 'move', 'removed', 'none', 20)
const night = replay(arrival(finish(step(dusk, 'load'), step)))
assert.equal(W.day(night), 2)
assert.equal(night.punches[0].day, 2)
const near = clone(badTrip)
near.t = W.end - 60
near.lastMeal = near.lastRest = near.t
const end = W.step(near, 'dock', 'nudge', String(second))
assert.equal(end.error, undefined)
assert.equal(end.s.mode, 'end')
assert.equal(end.s.t, W.end)
assert.ok(!end.s.dockShift && !end.s.done.includes(required(near.job).id))
assert.equal(W.bills(end.s), 0)
assert.equal(W.validSave(clone(end.s)), true)
const interrupted = clone(start)
interrupted.lastRest = interrupted.lastMeal = interrupted.t = W.end - 60
const stop = step(interrupted, 'dock', 'open')
assert.equal(stop.mode, 'end')
assert.ok(!stop.dockShift && !required(stop.job).stow)
assert.deepEqual(stop.l, start.l)
assert.equal(W.bills(stop), 0)
const local = step(job(0, 'local'), 'load')
assert.ok(!local.dockShift)
assert.equal(required(local.job).count, 0)
assert.equal(required(step(local, 'deliver').bench).job.kind, 'local')
console.log('货场通过。核过实物配笼、63 种厢体、顺序重排、带松卡门、垫付与回单、旧档、跨夜和季末。')

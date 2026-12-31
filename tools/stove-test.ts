import { required } from './service.ts'
import { restored as restoreSave } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as service from './stove-service.ts'
import { jsonCopy as clone } from './service.ts'
import { rawStep } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { Kitchen, Provisions, Stove, Venues } = runtime
const { W } = runtime
function base(...ids: string[]): State {
  const s = W.step(W.create(2030), 'leave').s
  s.loc = 0
  s.schedule = []
  s.pressureTable = []
  s.lastMeal = s.lastRest = s.t = 12 * W.H
  for (const id of ids) Provisions.receive(s, required(Provisions.item(id)), 1)
  assert(W.validSave(clone(s)))
  return s
}
function step(s: State, ...args: Command) {
  const old = clone(s)
  const r = W.step(s, ...args)
  assert(!r.error, JSON.stringify(args) + ' · ' + r.error)
  assert.deepEqual(clone(s), old)
  assert(W.validSave(clone(r.s)), JSON.stringify(args))
  const fresh = W.step(restoreSave(old), ...args)
  assert.deepEqual(clone(fresh), clone(r))
  return r.s
}
const move = (s: State, a: string, b: number | string = '') => step(s, 'kitchen', a, String(b))
function no(s: State, ...args: unknown[]) {
  const prev = clone(s)
  const result = rawStep(s, ...args)
  assert(result.error, JSON.stringify(args))
  assert.doesNotMatch(result.error, /undefined|Cannot|not a function|NaN/)
  assert.equal(result.s, s)
  assert.deepEqual(result.events, [])
  assert.deepEqual(clone(s), prev)
}
const bad = (s: State, a: string, b: number | string = '') => no(s, 'kitchen', a, String(b))
const continueCooking = (s: State) => required(service.visit(s, step))
function read(s: State) {
  const board = Stove.replay(required(s.cooking))
  assert.ok(!board.cell)
  return board
}
function batches() {
  const s = base('f13', 'f13', 'f40')
  assert.ok(s.pantry != null)
  s.pantry.lots[0].frost = 3600
  s.pantry.lots[0].until = s.t + 30 * 60
  const clean = Kitchen.plan(s, 'bench', ['f13'], [2])
  assert(!clean.reason)
  assert.match(Kitchen.plan(s, 'bench', ['f13'], [1]).reason, /临期/)
  for (const input of [
    'bench-1',
    'bench-2-2',
    'bench-1-2',
    'bench-0',
    'bench-04',
    'van-2',
    '__proto__-2',
    'bench-2-x',
  ])
    bad(s, 'hire', input)
  for (const [a, b] of [
    ['start', 'bench-f13'],
    ['wash', ''],
    ['heat', '1-0-5'],
    ['reheat', '1'],
  ])
    bad(s, a, b)
  const poor = clone(s)
  poor.l.cash = clean.fee * 100 - 1
  bad(poor, 'hire', 'bench-2')
  const spent = move(s, 'hire', 'bench-2')
  assert.equal(spent.l.cash, s.l.cash - clean.fee * 100)
  assert.ok(spent.pantry != null)
  assert.equal(required(spent.pantry.lots.find((l) => l.key === 'f13')).id, 1)
  assert.equal(Venues.active(spent), 'kitchen')
  for (const cmd of [
    ['mark', ''],
    ['wait', 1],
    ['retail', 'door', 'shop'],
    ['travel', 1],
    ['platform', 'reheat', 1],
    ['kitchen', 'heat', '1-0-7'],
    ['kitchen', 'seal', '1'],
  ])
    no(spent, ...cmd)
  const done = continueCooking(spent)
  assert(!done.cooking)
  assert.equal(Kitchen.boxes(done)[0].frost, 0)
  assert.equal(done.l.cash, spent.l.cash)
  bad(done, 'seal', 1)
  bad(done, 'steam', 'k1')
  const before = step(done, 'wait', 60)
  const rack = move(before, 'steam', 'k1')
  bad(rack, 'seal', 2)
  bad(rack, 'load', 0)
  bad(rack, 'turn')
  const steam = continueCooking(rack)
  assert.equal(steam.l.cash, before.l.cash - 200)
  assert.equal(steam.t - before.t, 7 * 60)
  assert.ok(steam.kitchen != null)
  assert.equal(steam.kitchen.boxes[0].reheated, steam.t)
  assert.equal(steam.kitchen.boxes[0].at, done.t)
  bad(steam, 'steam', 'k1')
  const eaten = move(steam, 'eat', '1')
  assert.ok(eaten.kitchen != null)
  assert.equal(eaten.kitchen.boxes.length, 0)
  bad(eaten, 'eat', '1')
}
function simmer() {
  const s = base('f48', 'f33', 'f40', 'f44', 'd11')
  const hired = move(s, 'hire', 'bench-1-2-3-4')
  bad(hired, 'drop', 0)
  bad(hired, 'rinse', 1)
  bad(hired, 'board', 2)
  bad(hired, 'flame', 3)
  bad(hired, 'clock', 1)
  let a = move(hired, 'rinse', 0)
  bad(a, 'board', 1)
  a = move(a, 'drop', 0)
  bad(a, 'pour', 49)
  a = move(a, 'pour', 400)
  bad(a, 'pour', 150)
  a = move(a, 'flame', 3)
  a = move(a, 'cover')
  bad(a, 'stir')
  bad(a, 'clock', Stove.pace + 1)
  const hot = move(move(a, 'clock', Stove.pace - 1), 'clock', 1)
  assert.equal(hot.t, a.t + 60)
  const meat = move(hot, 'board', 1)
  const thin = move(meat, 'cut', 'thin')
  const chunk = move(meat, 'cut', 'thick')
  assert.equal(thin.t, chunk.t + 60)
  assert(Stove.need(read(thin).food[1]) < Stove.need(read(chunk).food[1]))
  assert(read(thin).heat > read(chunk).heat)
  bad(thin, 'drop', 1)
  const lifted = move(thin, 'cover')
  const both = move(lifted, 'drop', 1)
  bad(both, 'rinse', 2)
  const tidy = move(move(both, 'flame', 2), 'scour')
  assert(read(tidy).food[0].cooked > 0)
  const done = continueCooking(tidy)
  assert.ok(done.kitchen != null)
  assert.equal(done.kitchen.boxes[0].ids.length, 4)
  const corrupt = clone(tidy)
  assert.ok(corrupt.cooking != null)
  assert.ok(corrupt.cooking.turns != null)
  corrupt.cooking.turns[0] = ['pack', 'all']
  assert(!W.validSave(corrupt))
  for (const diff of [
    { clock: Stove.pace },
    { extra: 6 },
    { batches: [1, 1, 3, 4] },
    { stage: 1 },
    { turns: [] },
    { kind: 'wash' },
    { batches: undefined },
    { kind: '', turns: undefined },
  ]) {
    const broken = clone(tidy)
    Object.assign(required(broken.cooking), diff)
    assert(!W.validSave(broken))
  }
  const stale = clone(hired)
  for (const key of ['batches', 'turns', 'clock', 'sheltered'])
    Reflect.deleteProperty(required(stale.cooking), key)
  assert(W.validSave(stale))
  const old = continueCooking(stale)
  assert.equal(old.t, done.t)
  assert.ok(stale.cooking != null)
  stale.cooking.stage = 1
  assert.ok(stale.cooking.prep != null)
  stale.t += Math.ceil((stale.cooking.min - stale.cooking.prep) / 2) * 60
  assert(W.validSave(stale))
  const last = continueCooking(stale)
  assert.equal(last.t, done.t)
  assert.equal(last.l.cash, hired.l.cash)
}
function oil() {
  const before = base('f13', 'f43', 'f85')
  const hired = move(before, 'hire', 'bench-1-2-3')
  const colza = move(hired, 'oil', 18)
  const restored = restoreSave(clone(colza))
  assert.equal(required(read(restored).oil).id, 'f85')
  assert.deepEqual(
    read(restored).food.map((l) => l.poured),
    [0, 18, 0]
  )
  bad(restored, 'oil', '1-1')
  bad(restored, 'oil', 15)
  const sesame = move(move(restored, 'oil', 5), 'oil', 9)
  assert.equal(read(sesame).grease, 32)
  bad(sesame, 'oil', 1)
  const done = continueCooking(restoreSave(clone(sesame)))
  assert.ok(done.kitchen != null)
  assert.equal(done.kitchen.boxes.length, 1)
  assert.deepEqual(done.kitchen.boxes[0].ids, ['f13', 'f43', 'f85'])
  assert.equal(done.l.cash, hired.l.cash)
  assert.ok(done.pantry != null)
  assert.equal(done.pantry.lots.length, 0)
  bad(done, 'seal', '1')
}
function overlap() {
  const s = base('f48', 'f40')
  const begin = move(s, 'hire', 'bench-1-2')
  let a = move(move(begin, 'rinse', 0), 'drop', 0)
  a = move(move(move(a, 'pour', 400), 'cover'), 'flame', 2)
  a = move(a, 'watch', 5)
  const prepped = move(move(move(move(a, 'rinse', 1), 'cut', 'thin'), 'line'), 'cover')
  assert.equal(Stove.saved(read(prepped)), 4)
  bad(prepped, 'line')
  bad(prepped, 'cut', 'thin')
  bad(prepped, 'rinse', 1)
  const toggled = move(move(prepped, 'cover'), 'cover')
  assert.equal(Stove.saved(read(toggled)), 4)
  const waited = move(toggled, 'watch', 5)
  assert.equal(Stove.saved(read(restoreSave(clone(waited)))), 4)
  let late = waited
  while (read(late).fire) late = move(late, 'watch', 5)
  assert.equal(Stove.saved(read(late)), 0)
  const poor = clone(late)
  poor.l.cash = 199
  bad(poor, 'extend')
  const extra = move(late, 'extend')
  assert.equal(Stove.saved(read(extra)), 0)
  assert.equal(extra.l.cash, late.l.cash - 200)
  assert.ok(extra.cooking != null)
  assert.ok(late.cooking != null)
  assert.equal(Stove.deadline(extra.cooking) - Stove.deadline(late.cooking), 360)
  bad(extra, 'extend')
  const salvaged = continueCooking(extra)
  assert.equal(salvaged.t, Stove.deadline(extra.cooking))
  assert.ok(salvaged.kitchen != null)
  assert.equal(salvaged.kitchen.boxes.length, 1)
  const done = continueCooking(prepped)
  const regular = continueCooking(begin)
  assert.equal(regular.t - done.t, 240)
  assert.equal(regular.l.cash, done.l.cash)
  assert.ok(regular.kitchen != null)
  assert.ok(done.kitchen != null)
  assert.equal(regular.kitchen.boxes.length, done.kitchen.boxes.length)
}
function cooling() {
  const s = base('f40', 'f48')
  let batch = move(s, 'hire', 'bench-1-2')
  for (const turn of [
    ['rinse', 0],
    ['cut', 'thin'],
    ['drop', 0],
    ['scour'],
    ['rinse', 1],
    ['drop', 1],
    ['line'],
    ['pour', 400],
    ['flame', 2],
    ['stir'],
    ['stir'],
    ['stir'],
    ['stir'],
  ] as const)
    batch = move(batch, turn[0], turn[1])
  bad(batch, 'pack', 'all')
  const packed = move(batch, 'pack', 0)
  bad(packed, 'pack', 0)
  const cooled = move(move(packed, 'watch', 5), 'watch', 5)
  const age = Stove.cooling(read(cooled))
  assert.equal(age, 11)
  const done = continueCooking(cooled)
  const regular = continueCooking(move(s, 'hire', 'bench-1-2'))
  assert.equal(regular.t, done.t)
  assert.ok(regular.kitchen != null)
  assert.ok(done.kitchen != null)
  assert.equal(regular.kitchen.boxes[0].hotUntil - done.kitchen.boxes[0].hotUntil, age * 60)
}
function fire() {
  const both = move(base('f40', 'f13', 'f43', 'f85', 'd14', 'd15', 'd16', 'd11'), 'hire', 'pan-1-2-3-4')
  bad(both, 'oil', '1-5')
  const part = move(move(both, 'oil', '3-5'), 'oil', '4')
  assert.deepEqual(
    read(part).food.map((l) => l.poured),
    [0, 0, 4, 5]
  )
  const boxed = continueCooking(part)
  assert.ok(boxed.kitchen != null)
  assert.deepEqual(boxed.kitchen.boxes[0].ids, ['f40', 'f13', 'f43', 'f85'])
  const s = base('f40', 'f13', 'f43', 'd14', 'd15', 'd16', 'd11', 'd34', 'd35')
  const start = move(s, 'hire', 'pan-1-2-3')
  assert.ok(start.provisions != null)
  assert.equal(start.provisions.fuel, 90)
  bad(start, 'oil', 19)
  const oily = move(start, 'oil', 5)
  assert.equal(read(oily).grease, 5)
  bad(oily, 'pour', 100)
  const hot = move(move(oily, 'flame', 3), 'watch', 5)
  const smoking = move(hot, 'watch', 2)
  assert(read(smoking).singe > 0)
  const lost = move(smoking, 'watch', 5)
  assert(!lost.cooking && !required(lost.kitchen).boxes.length)
  assert.ok(lost.provisions != null)
  assert.equal(lost.provisions.fuel, 90)
  const rescued = continueCooking(move(smoking, 'flame', 0))
  assert.ok(rescued.kitchen != null)
  assert.equal(rescued.kitchen.boxes.length, 1)
  assert(rescued.kitchen.boxes[0].score > 0)
  assert.ok(rescued.provisions != null)
  assert.equal(rescued.provisions.fuel, 90)
  bad(rescued, 'wash')
  const wash = move(rescued, 'soak', 0)
  bad(wash, 'rub', 0)
  const scrub = move(move(wash, 'wet'), 'rub', 0)
  bad(scrub, 'rub', 0)
  assert.ok(scrub.cooking != null)
  bad(scrub, 'seal', scrub.cooking.id)
  const done = continueCooking(scrub)
  assert.equal(done.t - rescued.t, Kitchen.wash(rescued).min * 60)
  assert.ok(done.kitchen != null)
  assert.equal(done.kitchen.soil, 0)
  assert.equal(Provisions.qty(done, 'd35'), 0)
}
function battery() {
  const s = base('d17')
  assert.ok(s.provisions != null)
  s.provisions.cells = 340
  bad(s, 'charge')
  const poor = clone(s)
  poor.l.cash = 899
  bad(poor, 'dock', 9)
  const start = move(s, 'dock', 9)
  bad(start, 'feed', 1)
  const loaded = move(start, 'plug')
  bad(loaded, 'plug')
  bad(loaded, 'seal', 1)
  assert.equal(move(loaded, 'stop', 1).l.cash, s.l.cash)
  const fed = move(loaded, 'feed', 1)
  assert.equal(fed.t - s.t, Kitchen.charge(s).min * 60)
  assert.ok(fed.provisions != null)
  assert.equal(fed.provisions.cells, 360)
  assert.equal(fed.l.cash, s.l.cash - 900)
  bad(fed, 'feed', 1)
  const wrong = clone(fed)
  assert.ok(wrong.provisions != null)
  wrong.provisions.cells = 299
  assert(!W.validSave(wrong))
  const done = move(fed, 'seal', 1)
  assert.ok(done.provisions != null)
  assert.equal(done.provisions.cells, 360)
  assert.equal(done.t, fed.t)
  bad(done, 'dock', 9)
}
function interruption() {
  const s = base('n01', 'd13', 'd17')
  const a = move(s, 'hire', 'bench-1')
  const b = move(move(move(a, 'drop', 0), 'pour', 300), 'flame', 2)
  const grid = runtime.Disruption
  try {
    Object.assign(runtime, {
      Disruption: {
        ...grid,
        grid(s: State) {
          return { ...grid.grid(s), water: 0 }
        },
      },
    })
    const lost = move(b, 'watch', 2)
    assert(!lost.cooking)
    assert.equal(lost.t, b.t + 120)
    assert.equal(lost.l.cash, b.l.cash)
    assert.equal(Provisions.qty(lost, 'n01'), 0)
    assert.ok(lost.kitchen != null)
    assert.equal(lost.kitchen.boxes.length, 0)
  } finally {
    Object.assign(runtime, { Disruption: grid })
  }
  const evening = base('n01')
  evening.t = 20 * W.H + 31 * 60
  bad(evening, 'hire', 'bench-1')
  const end = clone(s)
  end.t = W.end - 29 * 60
  bad(end, 'hire', 'van-1')
  const midnight = clone(s)
  midnight.t = 23 * W.H + 48 * 60
  const done = continueCooking(move(midnight, 'hire', 'van-1'))
  assert.equal(W.day(done), 2)
  assert.ok(done.provisions != null)
  assert.ok(s.provisions != null)
  assert.equal(done.provisions.cells, s.provisions.cells - 30)
  assert.ok(done.kitchen != null)
  assert.equal(done.kitchen.boxes.length, 1)
}
batches()
simmer()
oil()
overlap()
cooling()
fire()
battery()
interruption()
console.log(
  'Stove · chosen lots, utensils, cross contamination, active minutes, steam, smoke, rescue, shutdown and old saves passed'
)

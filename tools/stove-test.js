'use strict'
const assert = require('node:assert/strict')
for (const name of ['power', 'cargo', 'ledger', 'incidents', 'world']) require('../game/' + name + '.js')
const service = require('./stove-service.js')
const clone = (s) => JSON.parse(JSON.stringify(s))
function base(...ids) {
  const s = W.step(W.create(2030), 'leave').s
  s.loc = 0
  s.schedule = []
  s.pressureTable = []
  s.lastMeal = s.lastRest = s.t = 12 * W.H
  for (const id of ids) Provisions.receive(s, Provisions.item(id), 1)
  assert(W.validSave(clone(s)))
  return s
}
function step(s, ...args) {
  const old = clone(s)
  const r = W.step(s, ...args)
  assert(!r.error, args.join('/') + ' · ' + r.error)
  assert.deepEqual(clone(s), old)
  assert(W.validSave(clone(r.s)), JSON.stringify(args))
  const fresh = W.step(W.restore(old), ...args)
  assert.deepEqual(clone(fresh), clone(r))
  return r.s
}
const move = (s, a, b = '') => step(s, 'kitchen', a, String(b))
function no(s, ...args) {
  const prev = clone(s)
  const result = W.step(s, ...args)
  assert(result.error, args.join('/'))
  assert.doesNotMatch(result.error, /undefined|Cannot|not a function|NaN/)
  assert.equal(result.s, s)
  assert.deepEqual(result.events, [])
  assert.deepEqual(clone(s), prev)
}
const bad = (s, a, b = '') => no(s, 'kitchen', a, String(b))
const continueCooking = (s) => service.visit(s, step)
const read = (s) => Stove.replay(s.cooking)
function batches() {
  const s = base('f13', 'f13', 'f40')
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
  assert.equal(spent.pantry.lots.find((l) => l.key === 'f13').id, 1)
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
  assert.equal(steam.kitchen.boxes[0].reheated, steam.t)
  assert.equal(steam.kitchen.boxes[0].at, done.t)
  bad(steam, 'steam', 'k1')
  const eaten = move(steam, 'eat', '1')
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
  assert.equal(done.kitchen.boxes[0].ids.length, 4)
  const corrupt = clone(tidy)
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
    Object.assign(broken.cooking, diff)
    assert(!W.validSave(broken))
  }
  const stale = clone(hired)
  for (const key of ['batches', 'turns', 'clock', 'sheltered']) delete stale.cooking[key]
  assert(W.validSave(stale))
  const old = continueCooking(stale)
  assert.equal(old.t, done.t)
  stale.cooking.stage = 1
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
  const restored = W.restore(clone(colza))
  assert.equal(read(restored).oil.id, 'f85')
  assert.deepEqual(
    read(restored).food.map((l) => l.poured),
    [0, 18, 0]
  )
  bad(restored, 'oil', '1-1')
  bad(restored, 'oil', 15)
  const sesame = move(move(restored, 'oil', 5), 'oil', 9)
  assert.equal(read(sesame).grease, 32)
  bad(sesame, 'oil', 1)
  const done = continueCooking(W.restore(clone(sesame)))
  assert.equal(done.kitchen.boxes.length, 1)
  assert.deepEqual(done.kitchen.boxes[0].ids, ['f13', 'f43', 'f85'])
  assert.equal(done.l.cash, hired.l.cash)
  assert.equal(done.pantry.lots.length, 0)
  bad(done, 'seal', '1')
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
  assert.deepEqual(boxed.kitchen.boxes[0].ids, ['f40', 'f13', 'f43', 'f85'])
  const s = base('f40', 'f13', 'f43', 'd14', 'd15', 'd16', 'd11', 'd34', 'd35')
  const start = move(s, 'hire', 'pan-1-2-3')
  assert.equal(start.provisions.fuel, 90)
  bad(start, 'oil', 19)
  const oily = move(start, 'oil', 5)
  assert.equal(read(oily).grease, 5)
  bad(oily, 'pour', 100)
  const hot = move(move(oily, 'flame', 3), 'watch', 5)
  const smoking = move(hot, 'watch', 2)
  assert(read(smoking).singe > 0)
  const lost = move(smoking, 'watch', 5)
  assert(!lost.cooking && !lost.kitchen.boxes.length)
  assert.equal(lost.provisions.fuel, 90)
  const rescued = continueCooking(move(smoking, 'flame', 0))
  assert.equal(rescued.kitchen.boxes.length, 1)
  assert(rescued.kitchen.boxes[0].score > 0)
  assert.equal(rescued.provisions.fuel, 90)
  bad(rescued, 'wash')
  const wash = move(rescued, 'soak', 0)
  bad(wash, 'rub', 0)
  const scrub = move(move(wash, 'wet'), 'rub', 0)
  bad(scrub, 'rub', 0)
  bad(scrub, 'seal', scrub.cooking.id)
  const done = continueCooking(scrub)
  assert.equal(done.t - rescued.t, Kitchen.wash(rescued).min * 60)
  assert.equal(done.kitchen.soil, 0)
  assert.equal(Provisions.qty(done, 'd35'), 0)
}
function interruption() {
  const s = base('n01', 'd13', 'd17')
  const a = move(s, 'hire', 'bench-1')
  const b = move(move(move(a, 'drop', 0), 'pour', 300), 'flame', 2)
  const grid = globalThis.Disruption
  try {
    globalThis.Disruption = {
      ...grid,
      grid(s) {
        return { ...grid.grid(s), water: 0 }
      },
    }
    const lost = move(b, 'watch', 2)
    assert(!lost.cooking)
    assert.equal(lost.t, b.t + 120)
    assert.equal(lost.l.cash, b.l.cash)
    assert.equal(Provisions.qty(lost, 'n01'), 0)
    assert.equal(lost.kitchen.boxes.length, 0)
  } finally {
    globalThis.Disruption = grid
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
  assert.equal(done.provisions.cells, s.provisions.cells - 30)
  assert.equal(done.kitchen.boxes.length, 1)
}
batches()
simmer()
oil()
fire()
interruption()
console.log(
  'Stove · chosen lots, utensils, cross contamination, active minutes, steam, smoke, rescue, shutdown and old saves passed'
)

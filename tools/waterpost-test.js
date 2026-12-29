'use strict'
const assert = require('node:assert/strict')
for (const f of ['cargo', 'power', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + f + '.js')
const { W, Waterpost: R, Hydration: Y, Provisions: P } = globalThis
const helper = require('./waterpost-service.js')
const { H, D } = W
const save = (s) => Slot.decode(JSON.stringify(s))
function step(s, ...args) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, args.join(' ') + ' ' + r.error)
  assert.deepEqual(s, before)
  const result = save(r.s)
  assert.ok(result, args.join(' ') + ' ' + JSON.stringify(r.s.waterpostShift))
  assert.deepEqual(result, JSON.parse(JSON.stringify(r.s)))
  assert.deepEqual(save(W.step(save(s), ...args).s), result)
  return result
}
const move = (s, k, v = '') => step(s, 'waterpost', k, v)
function no(s, ...args) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, args.join(' '))
  assert.doesNotMatch(r.error, /undefined|Cannot read|not a function/)
  assert.equal(r.s, s)
  assert.deepEqual(r.events, [])
  assert.deepEqual(s, before)
}
const bad = (s, ...parts) => no(s, 'waterpost', ...parts)
const city = W.step(W.create(2030), 'leave').s
function at(loc, t = 19 * H) {
  const s = structuredClone(city)
  Object.assign(s, { loc, t, lastMeal: t, lastRest: t - 8 * H })
  s.hydration.urge = 98
  Supply.tick(s)
  assert.ok(save(s))
  return s
}
function corrupt(s, patch) {
  const copy = structuredClone(s)
  Object.assign(copy.waterpostShift, patch)
  assert.ok(!save(copy), JSON.stringify(patch))
}
const key = (s) => (R.free(s, s.waterpostShift, 'A') ? 'A' : 'B')
let busy = 0
for (const loc of W.zones.keys()) {
  const s = at(loc, 11 * H - 53 + loc)
  const entry = step(s, 'care', 'toilet')
  const f = entry.waterpostShift
  assert.equal(f.stage, 'gate')
  assert.equal(entry.t, s.t)
  assert.equal(entry.l.cash, s.l.cash)
  assert.equal(Y.urge(entry), 98)
  assert.deepEqual(Places.directions(s, '本区公共饮水点在哪？').places, ['water-' + loc])
  assert.equal(Places.get('water-' + loc).go, 'care:water')
  for (const id of ['A', 'B'])
    if (!R.free(s, f, id)) {
      busy++
      bad(entry, 'hook', id)
      corrupt(entry, { hook: id })
    }
  const held = move(entry, 'hook', key(entry))
  const ready = move(held, 'fare', loc % 2 ? 'mobile' : 'paper')
  assert.deepEqual(ready.phoneUse, entry.phoneUse)
  const paid = move(ready, 'push')
  assert.equal(paid.l.cash, s.l.cash - 200)
  assert.equal(paid.t, s.t + 300)
  assert.equal(Y.urge(paid), 0)
  assert.equal(paid.l.entries.at(-1).channel, loc % 2 ? 'mobile' : 'paper')
  bad(paid, 'push')
  bad(paid, 'leave')
  const dry = move(paid, 'hands', 'swd')
  const water = move(dry, 'walk', 'water')
  const full = move(move(water, 'place', 'warm'), 'pour', 330)
  const used = move(full, 'serve')
  assert.equal(used.t, water.t + (10 + Winter.utility(water).delay) * 60)
  assert.equal(Y.intake(used), 330)
  assert.equal(used.l.cash, s.l.cash - 200)
  const done = move(used, 'leave')
  assert.ok(!done.waterpostShift)
}
assert.ok(busy > 0)
const sample = at(2)
const entrance = step(sample, 'care', 'toilet')
for (const a of [
  ['care', 'water'],
  ['care', 'toilet'],
  ['wait', 30],
  ['travel', 4],
  ['mark', 'water-2'],
  ['bar', 'take'],
  ['ration', 'd21', 'care'],
])
  no(entrance, ...a)
for (const change of [
  { at: sample.t + 1 },
  { zone: 1 },
  { stage: 'wash' },
  { hands: 'd' },
  { fare: 'paper ' },
  { kind: 'paper' },
  { tap: 'cold' },
  { ml: 2 },
  { spill: true },
])
  corrupt(entrance, change)
bad(sample, 'push')
bad(entrance, 'push')
bad(move(entrance, 'fare', 'paper'), 'push')
bad(move(entrance, 'hook', key(entrance)), 'push')
bad(entrance, 'hands', 'swd')
const hung = move(move(entrance, 'fare', 'paper'), 'hook', key(entrance))
const returned = move(hung, 'leave')
assert.equal(returned.l.cash, sample.l.cash)
assert.equal(returned.t, sample.t)
assert.equal(Y.urge(returned), 98)
const wash = move(hung, 'push')
bad(wash, 'hands', 'd')
bad(wash, 'hands', 'wdwdw')
bad(wash, 'walk', 'water')
corrupt(wash, { fare: '' })
corrupt(wash, { at: wash.t })
const clean = move(move(wash, 'hands', 'w'), 'hands', 'd')
assert.ok(!move(clean, 'leave').waterpostShift)
const paper = at(0)
P.receive(paper, P.item('d21'), 1)
const withPaper = step(paper, 'ration', 'd21', 'care')
assert.equal(P.qty(withPaper, 'd21'), 1)
const paperUsed = move(move(move(withPaper, 'hook', key(withPaper)), 'fare', 'paper'), 'push')
assert.equal(P.qty(paperUsed, 'd21'), 0)
assert.equal(paperUsed.l.cash, paper.l.cash - 200)
assert.equal(paperUsed.t, paper.t + 11 * 60)
assert.equal(Y.urge(paperUsed), 0)
function money(amount, notes, flat = false) {
  const s = at(2)
  assert.ok(Ledger.post(s.l, 'coins', '零用', amount - s.l.cash, s.t, notes - s.l.notes, 'mix'))
  if (flat) s.p.charge = 0
  return s
}
no(money(199, 199), 'care', 'toilet')
no(money(200, 199, true), 'care', 'toilet')
const exact = money(200, 200, true)
const entered = step(exact, 'care', 'toilet')
bad(entered, 'fare', 'mobile')
const outcome = helper.play(exact, 'care', 'toilet')
assert.ifError(outcome.error)
assert.equal(outcome.s.l.cash, 0)
assert.equal(outcome.s.l.notes, 0)
const mixed = helper.play(money(200, 100), 'care', 'toilet')
assert.ifError(mixed.error)
assert.equal(mixed.s.l.entries.at(-1).channel, 'mix')
assert.equal(mixed.s.l.cash, 0)
const cross = step(at(2, D - 50), 'care', 'water')
const first = move(move(cross, 'place', 'cold'), 'pour', 110)
const mixedCup = move(move(first, 'place', 'warm'), 'pour', 110)
assert.ok(R.temperature(first) < R.temperature(mixedCup))
assert.equal(Y.intake(mixedCup), 0)
assert.equal(Y.intake(move(mixedCup, 'leave')), 0)
const drink = move(mixedCup, 'serve')
assert.equal(Y.intake(drink), 220)
assert.equal(drink.hydration.drinks.day, 1)
bad(drink, 'serve')
bad(drink, 'pour', '110')
bad(cross, 'pour', '110')
bad(cross, 'serve')
for (const n of [-5, 0, 2, 110.5, '00', 99999, {}, null]) bad(first, 'pour', n)
for (const patch of [
  { ml: 331 },
  { tap: '' },
  { spill: true },
  { warm: 120 },
  { stage: 'served' },
  { hands: 'd' },
])
  corrupt(first, patch)
const spill = move(mixedCup, 'pour', '220')
bad(spill, 'serve')
bad(spill, 'pour', 110)
const fixed = move(spill, 'wipe')
assert.equal(Y.intake(move(fixed, 'serve')), 330)
assert.equal(Y.intake(fixed), 0)
const flask = at(1)
flask.items.flask = true
flask.flask = { sips: 0, filled: flask.t }
const bottle = step(flask, 'care', 'refill')
bad(bottle, 'place', 'cold')
const little = move(move(bottle, 'place', 'warm'), 'pour', 275)
bad(little, 'serve')
assert.equal(little.l.cash, flask.l.cash)
const closed = move(move(little, 'pour', 275), 'serve')
assert.equal(Y.intake(closed), 0)
assert.equal(closed.t, bottle.t + (8 + Winter.utility(bottle).delay) * 60)
assert.deepEqual(closed.flask, { sips: 2, filled: closed.t })
assert.equal(closed.l.cash, flask.l.cash - 200)
bad(closed, 'serve')
no(move(closed, 'leave'), 'care', 'refill')
assert.equal(Y.intake(step(move(closed, 'leave'), 'care', 'sip')), 275)
for (const pulp of [1, 2, 3]) {
  const s = structuredClone(flask)
  Object.assign(s.metabolism, { dose: 40, drinkAt: s.t, ban: s.t + D })
  Object.assign(s.flask, { sips: 2, apple: true, ...(pulp === 2 ? {} : { pulp }) })
  const empty = step(step(s, 'care', 'sip'), 'care', 'sip')
  assert.equal(Y.intake(empty), 550)
  assert.equal(empty.metabolism.waterAt, undefined)
  const next = helper.play(empty, 'care', 'refill')
  assert.ifError(next.error)
  assert.deepEqual(next.s.flask, { sips: 2, filled: next.s.t })
  assert.equal(next.s.metabolism.waterAt, undefined)
  const water = step(next.s, 'care', 'sip')
  assert.equal(Y.intake(water), 825)
  assert.equal(water.metabolism.waterAt, water.t)
  assert.equal(water.metabolism.dose, 40 - (water.t - s.t) / H)
}
for (const id of ['v14', 'v01', 'v41', 'v08', 'v10', 'v27', 'v52', 'v03']) {
  const s = at(0)
  const e = P.item(id)
  P.receive(s, e, 1)
  const part = P.portion(s, e)
  const finished = step(s, 'ration', id, 'eat')
  assert.equal(Y.intake(finished), part.grams)
  assert.equal(finished.metabolism.days.at(-1).water, part.nutrients.water)
}
const rush = at(0)
rush.hydration.recent = 702
P.receive(rush, P.item('v14'), 1)
no(rush, 'ration', 'v14', 'eat')
const over = move(move(step(rush, 'care', 'water'), 'place', 'warm'), 'pour', 330)
bad(over, 'serve')
const sip = move(move(move(over, 'drain'), 'pour', 5), 'serve')
assert.equal(Y.intake(sip), 5)
assert.equal(sip.t - rush.t, (10 + Winter.utility(rush).delay) * 60)
rush.hydration.recent = 996
no(rush, 'care', 'water')
const end = at(2, W.end - 300)
no({ ...end, t: end.t + 1 }, 'care', 'toilet')
no(end, 'care', 'water')
const fin = helper.play(end, 'care', 'toilet')
assert.ifError(fin.error)
assert.ok(save(fin.s))
assert.equal(fin.s.mode, 'end')
assert.equal(fin.s.l.cash, end.l.cash - 200)
assert.equal(Y.urge(fin.s), 0)
assert.ok(!fin.s.waterpostShift)
console.log('街边水亭 · 24 区空位、扫码投币、寄物、洗手、混水、溢水、还杯、卷纸、壶与摄入量、午夜和冬末通过')

import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as helper from './waterpost-service.ts'
import * as motorsService from './motors-service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { required, jsonCopy, rawStep } from './service.ts'

const { Ledger, Places, Purse, Supply, Winter } = runtime
const { W, Slot } = runtime
const { Waterpost: R, Hydration: Y, Provisions: P } = runtime
const { H, D } = W
const save = (s: State) => Slot.decode(JSON.stringify(s))
function step(s: State, ...args: Command) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.deepEqual(s, before)
  const result = save(r.s)
  assert.ok(result, JSON.stringify(args) + ' ' + JSON.stringify(r.s.waterpostShift))
  assert.deepEqual(result, jsonCopy(r.s))
  assert.deepEqual(save(W.step(required(save(s)), ...args).s), result)
  return result
}
const move = (s: State, k: string, v: number | string = '') => step(s, 'waterpost', k, v)
function no(s: State, ...args: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|Cannot read|not a function/)
  assert.equal(r.s, s)
  assert.deepEqual(r.events, [])
  assert.deepEqual(s, before)
}
const bad = (s: State, ...parts: unknown[]) => no(s, 'waterpost', ...parts)
const city = W.step(W.create(2030), 'leave').s
function at(loc: number, t = 19 * H): State {
  const s = structuredClone(city)
  Object.assign(s, { loc, t, lastMeal: t, lastRest: t - 8 * H })
  assert.ok(s.hydration != null)
  s.hydration.urge = 98
  Supply.tick(s)
  assert.ok(save(s))
  return s
}
function corrupt(s: State, patch: object) {
  const copy = structuredClone(s)
  Object.assign(required(copy.waterpostShift), patch)
  assert.ok(!save(copy), JSON.stringify(patch))
}
const key = (s: State) => (R.free(s, required(s.waterpostShift), 'A') ? 'A' : 'B')
let busy = 0
for (const loc of W.zones.keys()) {
  const s = at(loc, 11 * H - 53 + loc)
  const entry = step(s, 'care', 'toilet')
  const f = entry.waterpostShift
  assert.ok(f != null)
  assert.equal(f.stage, 'gate')
  assert.equal(entry.t, s.t)
  assert.equal(entry.l.cash, s.l.cash)
  assert.equal(Y.urge(entry), 98)
  assert.deepEqual(required(Places.directions(s, '本区公共饮水点在哪？')).places, ['water-' + loc])
  assert.equal(required(Places.get('water-' + loc)).go, 'care:water')
  for (const id of ['A', 'B'])
    if (!R.free(s, required(f), id)) {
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
  assert.equal(required(paid.l.entries.at(-1)).channel, loc % 2 ? 'mobile' : 'paper')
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
const ice = W.create(2030, 'ice')
const icy = step(ice, 'care', 'water')
assert.ok(R.pressure(icy).delay > 0)
const heated = move(move(icy, 'place', 'warm'), 'pour', 220)
const mixedIcy = move(move(heated, 'place', 'cold'), 'pour', 110)
assert.ok(R.match(mixedIcy))
const icyCup = move(mixedIcy, 'serve')
assert.equal(Y.intake(icyCup), 330)
assert.equal(icyCup.t - ice.t, 60 * (10 + Winter.utility(ice).delay))
const sample = at(2)
const noVan = motorsService.transact(step(at(0, 10 * H), 'garage', 'review', 'sell'), 'sell', undefined, step)
assert.ok(noVan.garage != null)
assert.equal(noVan.garage.type, 'none')
const pedestrian = helper.play(noVan, 'care', 'toilet')
assert.ifError(pedestrian.error)
assert.equal(pedestrian.s.l.cash, noVan.l.cash - 200)
assert.equal(Y.urge(pedestrian.s), 0)
const cupOnly = helper.play(pedestrian.s, 'care', 'water')
assert.ifError(cupOnly.error)
assert.ok(save(cupOnly.s))
assert.equal(Y.intake(cupOnly.s), 330)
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
corrupt(wash, { fare: 'mobile' })
corrupt(wash, { at: wash.t })
const clean = move(move(wash, 'hands', 'w'), 'hands', 'd')
assert.ok(!move(clean, 'leave').waterpostShift)
const paper = at(0)
P.receive(paper, required(P.item('d21')), 1)
const withPaper = step(paper, 'ration', 'd21', 'care')
assert.equal(P.qty(withPaper, 'd21'), 1)
const paperUsed = move(move(move(withPaper, 'hook', key(withPaper)), 'fare', 'paper'), 'push')
assert.equal(P.qty(paperUsed, 'd21'), 0)
assert.equal(paperUsed.l.cash, paper.l.cash - 200)
assert.equal(paperUsed.t, paper.t + 11 * 60)
assert.equal(Y.urge(paperUsed), 0)
function money(amount: number, notes: number, flat = false) {
  const s = at(2)
  assert.ok(s.l.notes != null)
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
assert.equal(required(mixed.s.l.entries.at(-1)).channel, 'mix')
assert.equal(mixed.s.l.cash, 0)
for (const notes of [1, 199, 390, 580]) {
  const s = money(605, notes)
  const choice = notes < 200 ? 'paper' : 'mobile'
  const who = notes < 200 ? 'mobile' : 'paper'
  s.tender = choice
  const post = step(s, 'care', 'toilet')
  if (notes < 200) bad(post, 'fare', 'paper')
  const mark = move(post, 'fare', who)
  const ticket = move(mark, 'hook', key(mark))
  const receipt = move(ticket, 'push')
  assert.equal(receipt.tender, choice)
  assert.equal(receipt.l.cash, 405)
  assert.equal(receipt.l.notes, notes < 200 ? notes : notes - 200)
  assert.equal(required(receipt.l.entries.at(-1)).channel, who)
}
for (const electronic of [1, 99, 199]) {
  const s = money(440, 440 - electronic)
  const post = step(s, 'care', 'toilet')
  const chip = move(post, 'fare', 'mobile')
  const popped = move(chip, 'fare', 'mobile')
  assert.ok(popped.waterpostShift != null)
  assert.equal(popped.waterpostShift.fare, '')
  assert.deepEqual(s.l, popped.l)
  assert.deepEqual(s.phoneUse, popped.phoneUse)
  const paid = move(move(chip, 'hook', key(chip)), 'push')
  assert.equal(paid.l.cash, 240)
  assert.equal(paid.l.notes, 240)
  assert.equal(required(paid.l.entries.at(-1)).channel, 'mix')
  assert.equal(Purse.digital(paid), 0)
  bad(paid, 'push')
}
const disconnected = money(725, 325)
disconnected.phoneOff = true
const offPost = step(disconnected, 'care', 'toilet')
bad(offPost, 'fare', 'mobile')
const offPaid = move(move(move(offPost, 'hook', key(offPost)), 'fare', 'paper'), 'push')
assert.equal(offPaid.l.cash, 525)
assert.equal(offPaid.l.notes, 125)
assert.equal(required(offPaid.l.entries.at(-1)).channel, 'paper')
const paperLate = at(1, D - 91)
P.receive(paperLate, required(P.item('d21')), 1)
const paperDone = helper.play(paperLate, 'ration', 'd21', 'care')
assert.ifError(paperDone.error)
assert.ok(save(paperDone.s))
assert.equal(paperDone.s.t, D + 569)
assert.equal(paperDone.s.l.cash, paperLate.l.cash - 200)
assert.equal(P.qty(paperDone.s, 'd21'), 0)
assert.equal(Y.urge(paperDone.s), 0)
const cross = step(at(2, D - 50), 'care', 'water')
const first = move(move(cross, 'place', 'cold'), 'pour', 110)
const mixedCup = move(move(first, 'place', 'warm'), 'pour', 110)
assert.ok(R.temperature(first) < R.temperature(mixedCup))
assert.equal(Y.intake(mixedCup), 0)
assert.equal(Y.intake(move(mixedCup, 'leave')), 0)
const drink = move(mixedCup, 'serve')
assert.equal(Y.intake(drink), 220)
assert.ok(drink.hydration != null)
assert.ok(drink.hydration.drinks != null)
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
bad(spill, 'place', 'cold')
bad(spill, 'drain')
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
  Object.assign(required(s.metabolism), { dose: 40, drinkAt: s.t, ban: s.t + D })
  Object.assign(required(s.flask), { sips: 2, apple: true, ...(pulp === 2 ? {} : { pulp }) })
  const empty = step(step(s, 'care', 'sip'), 'care', 'sip')
  assert.equal(Y.intake(empty), 550)
  assert.ok(empty.metabolism != null)
  assert.equal(empty.metabolism.waterAt, undefined)
  const next = helper.play(empty, 'care', 'refill')
  assert.ifError(next.error)
  assert.deepEqual(next.s.flask, { sips: 2, filled: next.s.t })
  assert.ok(next.s.metabolism != null)
  assert.equal(next.s.metabolism.waterAt, undefined)
  const water = step(next.s, 'care', 'sip')
  assert.equal(Y.intake(water), 825)
  assert.ok(water.metabolism != null)
  assert.equal(water.metabolism.waterAt, water.t)
  assert.equal(water.metabolism.dose, 40 - (water.t - s.t) / H)
}
for (const id of ['v14', 'v01', 'v41', 'v08', 'v10', 'v27', 'v52', 'v03']) {
  const s = at(0)
  const e = P.item(id)
  assert.ok(e != null)
  P.receive(s, e, 1)
  const part = P.portion(s, e)
  const finished = step(s, 'ration', id, 'eat')
  assert.equal(Y.intake(finished), part.grams)
  assert.ok(finished.metabolism != null)
  assert.ok(part.nutrients != null)
  assert.equal(required(finished.metabolism.days.at(-1)).water, part.nutrients.water)
}
for (const id of ['v14', 'v41', 'v08', 'v10']) {
  const s = at(0)
  Object.assign(required(s.metabolism), { dose: 40, drinkAt: s.t - H, ban: s.t - H + D })
  P.receive(s, required(P.item(id)), 1)
  const drink = step(s, 'ration', id, 'eat')
  assert.ok(drink.metabolism != null)
  assert.equal(drink.metabolism.waterAt, undefined)
}
const harmony = step(at(2, 19 * H + 300), 'care', 'water')
const half = move(move(harmony, 'place', 'cold'), 'pour', 110)
const song = move(move(half, 'place', 'warm'), 'pour', 110)
assert.ok(!R.match(half))
assert.ok(R.match(song))
const echo = move(song, 'serve')
assert.ok(R.match(echo))
assert.match(required(echo.history.findLast((e) => e.title === '接杯水')).text, /麻雀/)
assert.equal(Y.intake(echo), 220)
assert.equal(echo.l.cash, harmony.l.cash)
const rush = at(0)
assert.ok(rush.hydration != null)
rush.hydration.recent = 702
P.receive(rush, required(P.item('v14')), 1)
no(rush, 'ration', 'v14', 'eat')
const over = move(move(step(rush, 'care', 'water'), 'place', 'warm'), 'pour', 330)
bad(over, 'serve')
const sip = move(move(move(over, 'drain'), 'pour', 5), 'serve')
assert.equal(Y.intake(sip), 5)
assert.equal(sip.t - rush.t, (10 + Winter.utility(rush).delay) * 60)
rush.hydration.recent = 996
no(rush, 'care', 'water')
const oldCup = step(at(2), 'care', 'water')
const amount = move(move(oldCup, 'place', 'warm'), 'pour', 5)
assert.equal(Y.intake(amount), 0)
assert.equal(Y.intake(move(amount, 'serve')), 5)
const tooPoor = money(199, 199)
tooPoor.items.flask = true
tooPoor.flask = { sips: 0, filled: tooPoor.t }
no(tooPoor, 'care', 'refill')
const nearly = money(200, 199, true)
nearly.items.flask = true
nearly.flask = { sips: 0, filled: nearly.t }
no(nearly, 'care', 'refill')
const thermos = money(200, 1)
thermos.items.flask = true
thermos.flask = { sips: 0, filled: thermos.t }
const filled = helper.play(thermos, 'care', 'refill')
assert.ifError(filled.error)
assert.ok(save(filled.s))
assert.equal(filled.s.l.cash, 0)
assert.equal(filled.s.l.notes, 0)
assert.equal(required(filled.s.l.entries.at(-1)).channel, 'mix')
assert.ok(filled.s.flask != null)
assert.equal(filled.s.flask.sips, 2)
assert.equal(Y.intake(filled.s), 0)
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

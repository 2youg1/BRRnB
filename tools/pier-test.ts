import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { required } from './service.ts'

const { W, Slot } = runtime
const { Mixology: M, Venues, Hydration } = runtime
const { H, D } = W
function base(loc = 2, t = 18 * H, seed = 2030) {
  const s = W.step(W.create(seed), 'leave').s
  required(s.hydration).urge = 98
  return Object.assign(s, { t, loc, lastMeal: t, lastRest: t - 7 * H })
}
const read = (s: unknown) => Slot.decode(JSON.stringify(s))
function act(s: State, ...args: [action: string, value?: string | number]) {
  const old = structuredClone(s)
  const next = W.step(s, 'bar', ...args)
  assert.equal(next.error, undefined, JSON.stringify(args) + ' ' + next.error)
  assert.deepEqual(s, old)
  const loaded = read(next.s)
  assert.ok(loaded, JSON.stringify(args))
  assert.deepEqual(W.step(required(read(s)), 'bar', ...args).s, next.s)
  return loaded
}
function reject(s: State, ...args: WorldCommand) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.equal(r.s, s)
  assert.deepEqual(before, s)
  assert.deepEqual(r.events, [])
}
const start = act(base(), 'take')
function bar(s: State) {
  const p = required(s.barShift)
  assert(!p.customer)
  return p
}
const cup = (s: State) => required(M.replay(bar(s), required(M.ticket(s)))).cup
assert.ok(Hydration.urge(start) >= 98)
for (const [action, key] of [
  ['gauge', 'gin.00'],
  ['gauge', 'gin.1e1'],
  ['gauge', 'gin.61'],
  ['gauge', 'mint.1.1'],
  ['gauge', '__proto__.5'],
  ['gauge', 'water.0'],
  ['spill', 'cube.60'],
  ['spill', 'gin.55'],
  ['adjust', 'dry.5'],
  ['pour', 'gin.60'],
  ['mix', 'stir'],
  ['turn', 'stir.1'],
  ['ice', 'stir.chips'],
  ['prepare', 'towel'],
  ['dress', 'olive'],
  ['finish', '35'],
] as const)
  reject(start, 'bar', action, key)
const measured = act(start, 'gauge', 'gin.55')
assert.equal(Hydration.urge(measured), 0)
assert.equal(measured.t, start.t + 15)
assert.equal(cup(measured).gauge, 'gin.55')
for (const [action, key] of [
  ['gauge', 'gin.5'],
  ['gauge', 'dry.5'],
  ['adjust', 'dry.10'],
  ['adjust', 'gin.55'],
  ['pour', 'gin.60'],
  ['pour', 'dry.55'],
  ['wipe', ''],
  ['lift', ''],
  ['mix', 'stir'],
  ['spill', 'dry.60'],
] as const)
  reject(measured, 'bar', action, key)
const fixed = act(measured, 'adjust', 'gin.60')
assert.equal(fixed.t, measured.t + 15)
assert.equal(cup(act(measured, 'adjust')).gauge, '')
const spilled = act(start, 'spill', 'gin.60')
assert.equal(cup(spilled).stain, true)
assert.equal(cup(spilled).gauge, 'gin.60')
assert.equal(cup(act(spilled, 'wash')).stain, true)
const dry = act(spilled, 'wipe')
assert.equal(cup(dry).stain, false)
reject(dry, 'bar', 'wipe')
for (const command of [
  ['wait', 10],
  ['travel', 3],
  ['laundry', 'take', 'sock'],
  ['care', 'toilet'],
  ['habit', 'bar', 'martini'],
  ['bar', 'take'],
] as const)
  reject(fixed, ...command)
const part = act(fixed, 'pour', 'gin.60')
reject(part, 'bar', 'pour', 'gin.60')
reject(part, 'bar', 'turn', 'stir.2')
const old = structuredClone(part)
bar(old).steps = [['pour', 'gin.60']]
bar(old).at += 15
delete bar(old).rail
const legacy = read(old)
assert.ok(legacy)
assert.deepEqual(cup(legacy).poured, { gin: 60 })
reject(legacy, 'bar', 'pour', 'dry.10')
const resume = act(legacy, 'gauge', 'dry.10')
assert.equal(bar(resume).rail, 1)
const iced = act(part, 'ice', 'stir.chips')
const cleared = cup(act(iced, 'lift'))
assert.equal(cleared.ice, '')
assert.equal(cleared.poured.gin, 60)
reject(iced, 'bar', 'ice', 'stir.chips')
reject(iced, 'bar', 'gauge', 'dry.10')
const exchanged = act(iced, 'ice', 'stir.block')
const open = act(exchanged, 'turn', 'stir.2')
for (const [op, key] of [
  ['turn', 'shake.1'],
  ['turn', 'stir.3'],
  ['turn', 'stir.2.2'],
  ['turn', 'stir.02'],
  ['turn', 'stir.0'],
  ['mix', 'stir'],
  ['dress', 'olive'],
  ['ice', 'stir.chips'],
  ['finish', '35'],
  ['lift', ''],
] as const)
  reject(open, 'bar', op, key)
const cold = act(open, 'turn', 'stir.2')
reject(cold, 'bar', 'turn', 'stir.1')
reject(cold, 'bar', 'mix', 'shake')
const short = act(cold, 'mix', 'stir')
assert.match(cup(short).error, /干味美思/)
assert.equal(cup(short).strain, true)
reject(short, 'bar', 'gauge', 'dry.10')
const lifted = act(short, 'lift')
assert.equal(lifted.t, short.t + 60)
assert.equal(cup(lifted).power, 0)
assert.equal(cup(lifted).ice, '')
assert.equal(cup(lifted).poured.gin, 60)
const add = (s: State, key: string) => act(act(s, 'gauge', key), 'pour', key)
const stir = (s: State, kind = 'block') =>
  act(act(act(act(s, 'ice', 'stir.' + kind), 'turn', 'stir.2'), 'turn', 'stir.2'), 'mix', 'stir')
const exact = add(lifted, 'dry.10')
const topUp = act(stir(act(measured, 'pour', 'gin.55')), 'lift')
const correct = stir(add(add(topUp, 'gin.5'), 'dry.10'))
assert.equal(cup(correct).exact, true)
const bad = stir(act(spilled, 'pour', 'gin.60'))
const towel = cup(act(bad, 'wipe'))
assert.ok(towel.error)
assert.equal(towel.stain, false)
const ready = stir(exact)
assert.equal(cup(ready).phase, 'serve')
reject(ready, 'bar', 'finish', '35')
const returned = act(ready, 'dress', 'cherry')
assert.equal(cup(returned).trim, true)
reject(returned, 'bar', 'finish', '35')
const glass = act(returned, 'dress', 'olive')
assert.equal(cup(glass).rim, 'olive')
const q = M.ticket(glass)
assert.equal(required(q).goal, 45)
assert.equal(M.landing(required(q), cup(glass), 35), 45)
for (const key of ['olive', '35.0', '+35', '035', '36', '-5', '101', ' 35', '35 '])
  reject(glass, 'bar', 'finish', key)
reject(glass, 'bar', 'prepare', 'screen')
const over = act(glass, 'finish', '45')
assert.equal(cup(over).miss, 55)
assert.equal(over.t, glass.t + 30)
assert.deepEqual(over.l, glass.l)
const clean = act(over, 'prepare', 'towel')
assert.equal(cup(clean).miss, null)
reject(clean, 'bar', 'prepare', 'towel')
const paid = act(clean, 'finish', '45')
assert.equal(Venues.active(paid), undefined)
assert.equal(paid.l.cash, glass.l.cash + 1100)
assert.equal(M.receipts(paid).length, 1)
reject(paid, 'bar', 'finish', '45')
const quick = act(glass, 'finish', '35')
assert.equal(quick.t, paid.t - 90)
assert.equal(quick.l.cash, paid.l.cash)
const rough = act(act(stir(exact, 'chips'), 'dress', 'olive'), 'finish', '35')
assert.equal(rough.l.cash, glass.l.cash + 800)
const messy = act(act(stir(add(act(spilled, 'pour', 'gin.60'), 'dry.10')), 'dress', 'olive'), 'finish', '35')
assert.equal(messy.l.cash, glass.l.cash + 800)
for (const patch of [
  { steps: [['gauge', 'gin.60']] },
  { steps: [] },
  { rail: 1 },
  { rail: undefined },
  { rail: '0' },
  { extra: 1 },
  { steps: [...bar(glass).steps, ['finish', '35']] },
  { steps: [...bar(glass).steps, ['quit', '']] },
])
  assert.equal(read({ ...glass, barShift: { ...glass.barShift, ...patch } }), null)
const roof = act(base(3), 'take')
let shot = add(add(add(roof, 'rum.60'), 'lime.20'), 'sugar.2')
const skyline = M.ticket(shot)
assert(skyline != null)
assert.equal(skyline.roof, true)
shot = act(shot, 'ice', 'shake.' + skyline.ice)
for (let i = 0; i < skyline.beat; i++) shot = act(shot, 'turn', 'shake.1')
const top = act(act(shot, 'mix', 'shake'), 'dress', 'lime')
reject(top, 'bar', 'prepare', 'towel')
const target = String(skyline.goal)
assert.ok(cup(act(top, 'finish', target)).miss !== null)
const wind = act(top, 'finish', String(skyline.goal - skyline.drift))
const shutter = act(act(top, 'prepare', 'screen'), 'finish', target)
assert.equal(wind.t, shutter.t - 60)
assert.equal(wind.l.cash, shutter.l.cash)
assert.equal(wind.l.cash, roof.l.cash + 1100)
const fizz = act(base(2, D + 18 * H), 'take')
const spritz = M.ticket(fizz)
assert(spritz != null)
assert.equal(spritz.id, 'spritz')
let chilled = act(add(fizz, 'aperol.60'), 'ice', 'build.' + spritz.ice)
for (let i = 0; i < spritz.beat; i++) chilled = act(chilled, 'turn', 'build.1')
const baseGlass = act(chilled, 'mix', 'build')
const flat = act(add(baseGlass, 'prosecco.60'), 'dress', spritz.rim)
assert.match(cup(flat).error, /起泡酒/)
const corrected = act(flat, 'lift')
assert.equal(cup(corrected).phase, 'top')
assert.equal(cup(corrected).ice, spritz.ice)
const topped = act(add(add(corrected, 'prosecco.30'), 'soda.30'), 'dress', spritz.rim)
assert.equal(act(topped, 'finish', String(spritz.goal - spritz.drift)).l.cash, fizz.l.cash + 1100)
const dawn = act(base(2, D - 255), 'take')
const mid = act(dawn, 'gauge', 'gin.5')
assert.equal(mid.t, D)
assert.deepEqual(M.ticket(mid), M.ticket(dawn))
assert.equal(required(M.ticket(mid)).id, 'martini')
const last = act(base(2, D + 6000), 'take')
function closing(extra: number) {
  const order = M.ticket(last)
  assert(order != null)
  const adjustments = 29 - order.beat + extra
  let s = act(last, 'gauge', adjustments % 2 ? 'gin.55' : 'gin.60')
  for (let i = adjustments; i; i--) s = act(s, 'adjust', i % 2 ? 'gin.60' : 'gin.55')
  s = act(add(act(s, 'pour', 'gin.60'), 'dry.10'), 'ice', 'stir.' + order.ice)
  for (let i = 0; i < order.beat; i++) s = act(s, 'turn', 'stir.1')
  s = act(act(s, 'mix', 'stir'), 'dress', order.rim)
  assert.equal(s.t, D + 2 * H - 180 + extra * 15)
  const end = act(s, 'finish', String(order.goal - order.drift))
  assert.equal(end.t, D + 2 * H)
  assert.equal(end.barShift, undefined)
  return end.l.cash - last.l.cash
}
assert.equal(closing(0), 1100)
assert.equal(closing(1), 0)
let working = last
for (let i = 0; i < 22; i++) working = act(working, 'spill', 'gin.60')
assert.equal(working.t, D + 2 * H)
assert.equal(Venues.active(working), undefined)
assert.equal(working.l.cash, last.l.cash)
assert.equal(working.workMinutes, 20)
console.log('握瓶、溢杯、换冰、分拍、返工、滑杯与转盘、风挡、工时、旧档和逐步回放通过')

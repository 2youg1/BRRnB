import type { WorldCommand, WorldState } from '../src/core'
import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as transitService from './transit-service.ts'
import './season-bot.ts'
const { W, WorldSeed, Slot, Checkout, Motorpool, Grocer } = runtime
const { stream, at } = WorldSeed
const root = WorldSeed.parse('上南泽')
assert.equal(root, 'BRR-6B5E-631B-B073-51F7')
assert.equal(WorldSeed.parse(root.toLowerCase()), root)
assert.equal(WorldSeed.parse('  上南泽  '), root)
assert.equal(WorldSeed.parse('ＡＢＣ'), WorldSeed.parse('ABC'))
assert.equal(WorldSeed.parse('2030'), 'BRR-F927-1138-F370-1DFD')
assert.notEqual(WorldSeed.parse('2030'), 2030)
assert.ok(WorldSeed.valid(WorldSeed.parse('夕'.repeat(48))))
for (const bad of [
  'BRR-invalid',
  'BRR-0-02',
  'BRR-0-9007199254740992',
  'BRR-1111-2222-3333-444G',
  '夕'.repeat(49),
  1.25,
  Infinity,
  {},
  null,
]) {
  assert.equal(WorldSeed.valid(bad), false)
  assert.throws(() => Reflect.apply(WorldSeed.parse.bind(WorldSeed), WorldSeed, [bad]))
}
for (const old of [0, 1, -1, 2030, 2147483647]) {
  assert.equal(WorldSeed.parse(WorldSeed.code(old)), old)
  assert.deepEqual(W.begin(WorldSeed.code(old)), W.begin(old))
  assert.equal(required(Slot.decode(Slot.exportText(W.create(old)))).seed, old)
}
const blanks = Array.from({ length: 32 }, () => WorldSeed.parse(' '))
assert.equal(new Set(blanks).size, blanks.length)
assert.ok(blanks.every((seed) => WorldSeed.valid(seed) && WorldSeed.code(seed) === seed))
assert.equal(at(root, 0, 'weather.phase'), 404707809)
assert.equal(at(root, 1, 'weather.sky'), 2711264676)
assert.equal(at(root, 256, 'weather.sky'), 2286876576)
assert.equal(at(root, 3, 'shop.lot', 10, 2, 99), 2556224458)
assert.equal(
  new Set([
    at(root, 0, 'storm', 1, 23),
    at(root, 0, 'storm', 12, 3),
    at(root, 0, 'storm', 1, '23'),
    at(root, 0, 'wind', 1, 23),
    at(root, 1, 'storm', 1, 23),
  ]).size,
  5
)
assert.equal(
  new Set([root, 'BRR-6B5F-631B-B073-51F7', 'BRR-6B5E-631B-B073-51F6'].map((k) => at(k, 0, 'weather.sky'))).size,
  3
)
const draw = stream(root, 'tasks.stage', 1, '夜巡', 4, 0, 'academy')
const other = stream(WorldSeed.parse('旁边一辆车'), 'tasks.stage', 1, '夜巡', 4, 0, 'academy')
for (const x of [41, 34, 69, 10, 77, 82]) {
  other(65536)
  assert.equal(draw(100), x)
}
const privateName = '上南泽 01 · 半串钥匙'
let first = W.begin(privateName),
  second = W.begin(WorldSeed.code(first.seed))
assert.ok(!Slot.exportText(first).includes(privateName))
const plan: WorldCommand[] = [
  ['opening', 'skip'],
  ['take', 'cup'],
  ['leave'],
  ['opening', 'skip'],
  ['walk', 'porch'],
]
for (const args of plan) {
  const play = args[0] === 'walk' ? transitService.play : W.step
  first = play(first, ...args).s
  assert.ok(W.validSave(first))
  const before = Slot.exportText(second)
  for (const seed of [root, WorldSeed.parse('门前另一场雪'), 2030, first.seed]) {
    const side = W.create(seed)
    for (let i = 1; i <= 100; i++) W.forecast(side, i)
    Checkout.coworkers(side)
    Motorpool.card(side, 'm00')
    Grocer.quote(side, 'shop', 'n01')
  }
  assert.equal(Slot.exportText(second), before)
  second = required(Slot.decode(Slot.exportText(play(second, ...args).s)))
  assert.equal(Slot.exportText(second), Slot.exportText(first))
}
assert.equal(first.mode, 'city')
assert.equal(first.walked, 1)
const worlds = Array.from({ length: 128 }, (_, i) => W.create('冬眠' + i))
const variants = (fn: (world: WorldState) => unknown) => new Set(worlds.map(fn)).size
assert.equal(
  variants((s) => s.seed),
  128
)
assert.equal(
  variants((s) => W.forecast(s).coldest),
  11
)
assert.ok(variants((s) => required(Motorpool.card(s, 'm00')).km) > 120)
assert.ok(
  variants((s) =>
    Checkout.coworkers(s)
      .map((c) => c.key)
      .join()
  ) > 100
)
assert.ok(variants((s) => s.schedule.map((e) => e.key).join()) > 120)
assert.ok(variants((s) => JSON.stringify(s.pressureTable)) > 100)
assert.ok(variants((s) => required(Grocer.quote(s, 'shop', 'n01')).stock) > 1)
for (const s of worlds) {
  const day = W.forecast(s).coldest
  assert.ok(day >= 60 && day <= 70)
  assert.equal(W.weather(s, (day - 1) * W.D + 2 * W.H, 21).temp, -50)
}
const old = structuredClone(first)
Reflect.deleteProperty(old, 'sleep')
assert.deepEqual(required(Slot.decode(JSON.stringify(old))).sleep, [])
for (const damage of [
  (s) => Reflect.set(s, 'mode', 'end'),
  (s) => Reflect.deleteProperty(s, 'seq'),
  (s) => Reflect.set(s, 'seq', -1),
  (s) => Reflect.set(s, 'sleep', {}),
  (s) => Reflect.set(s, 'sleep', [null]),
  (s) => Reflect.set(s, 'readings', [{}]),
  (s) => Reflect.set(s, 'punches', [null]),
  (s) => Reflect.set(s, 'workDays', [101]),
  (s) => Reflect.set(s, 'done', null),
  (s) => Reflect.set(s, 'seed', '已损坏'),
  (s) => Reflect.set(s, 'history', null),
  (s) => Reflect.set(s.history[0], 'at', s.t + 1),
  (s) => Reflect.set(s.history[0], 'title', {}),
  (s) => Reflect.set(s.trail[0], 'kind', 'unknown'),
  (s) => Reflect.set(s.schedule[0], 'type', 'unknown'),
  (s) => Reflect.set(s.schedule[0], 'until', s.schedule[0].at),
  (s) => Reflect.set(s, 't', W.end),
] satisfies ((s: WorldState) => unknown)[]) {
  const s = structuredClone(first)
  damage(s)
  assert.equal(Slot.decode(JSON.stringify(s)), null)
}
console.log(
  '128 worlds, isolated draws, independent jobs, garage, shops, cold fronts, office, journal and replay passed.'
)

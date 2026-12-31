'use strict'

const assert = require('node:assert/strict')
const { basename, dirname } = require('node:path')

const touches = []
for (const name of [
  'document',
  'window',
  'navigator',
  'Image',
  'Audio',
  'AudioContext',
  'OffscreenCanvas',
  'requestAnimationFrame',
  'matchMedia',
  'localStorage',
]) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    get() {
      touches.push(name)
      throw new Error('Headless simulation accessed ' + name)
    },
  })
}

const { W, WorldSeed, Slot, isWorldCommand } = require('../src/core.ts')
assert.equal(W, globalThis.W)
assert.equal(WorldSeed, globalThis.WorldSeed)
assert.equal(Slot, globalThis.Slot)
const seed = WorldSeed.parse('上南泽')
const office = W.create(seed)
const packed = W.step(office, 'take', 'bag')
const city = W.step(packed.s, 'leave')
assert.equal(city.s.mode, 'city')
assert.equal(city.s.items.bag, true)
assert.equal(city.s.seed, seed)
const restored = Slot.read(Slot.exportText(city.s))
assert.ok(restored.state, restored.reason)
assert.deepEqual(W.step(restored.state, 'wait', 60), W.step(city.s, 'wait', 60))
assert.deepEqual(touches, [])

const gameModules = Object.keys(require.cache)
  .filter((path) => basename(dirname(path)) === 'game')
  .map((path) => basename(path))
const presentation = /(?:-room|-art|-pixels|^ui|^cockpit|^curb|^radio|^tracks|^ambient|^foley|^venue-views)\.js$/
assert.ok(gameModules.includes('world.js'))
assert.deepEqual(
  gameModules.filter((name) => presentation.test(name)),
  []
)
console.log('Simulation · deterministic steps and save round trip without browser, graphics, audio or storage')

for (const args of [
  ['opening', 'skip'],
  ['leave'],
  ['wait', '30'],
  ['mark', ''],
  ['retail', 'leave', ''],
  ['sleep', 'park', null],
  ['ask', 'c', { id: '', text: '车放在哪里？' }],
  ['platform', 'takeout', { items: { t01: 1 }, coupon: false, express: false, plate: '12', stamp: '[]' }],
  ['subscribe', 'jobs', { tier: 2, days: 30 }],
])
  assert.equal(isWorldCommand(args), true, JSON.stringify(args))

for (const invalid of [
  null,
  [],
  {},
  ['__proto__'],
  ['constructor'],
  ['wait'],
  ['wait', Infinity],
  ['wait', '60mins'],
  ['leave', 'extra'],
  ['take', ['bag']],
  ['ask', 'c', { id: 7, text: '车放在哪里？' }],
  ['grocer', 'online', { items: { b02: false } }],
  ['subscribe', 'jobs', { days: 30 }],
])
  assert.equal(isWorldCommand(invalid), false, JSON.stringify(invalid))
assert.ok(isWorldCommand(['take', 'bag']))
assert.ok(W.step(packed.s, 'take', 'bag').error)

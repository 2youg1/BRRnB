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

function freeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value
  for (const child of Object.values(value)) freeze(child)
  return Object.freeze(value)
}

const penniless = W.step(W.create(2030, 'start', false, { savings: 0, months: 0 }), 'leave').s
const before = Slot.exportText(penniless)
const refused = W.step(freeze(penniless), 'subscribe', 'jobs', 1)
assert.match(refused.error, /余额不足/)
assert.equal(refused.s, penniless)
assert.deepEqual(refused.events, [])
assert.equal(Slot.exportText(penniless), before)
assert.throws(() => W.step({ ...office, items: null }, 'take', 'bag'), TypeError)

const t = W.end - 37
const last = { ...structuredClone(city.s), t, lastMeal: t, lastRest: t }
assert.ok(Ledger.earn(last.l, 'last-cent', '末班工资', 1, W.end))
const interrupted = W.step(freeze(last), 'wait', 60)
assert.equal(interrupted.error, undefined)
assert.equal(interrupted.s.mode, 'end')
assert.equal(interrupted.s.t - t, 37)
assert.equal(interrupted.s.l.cash - last.l.cash, 1)
assert.equal(interrupted.s.l.pending.length, 0)
assert.equal(last.l.pending.length, 1)
assert.deepEqual(interrupted.events, interrupted.s.history.slice(last.history.length))
assert.equal(interrupted.events.filter((event) => event.title === '末班工资').length, 1)
const trail = interrupted.s.trail.at(-1)
assert.equal(trail.start, t)
assert.equal(trail.end, W.end)
assert.equal(W.step(interrupted.s, 'wait', 30).s, interrupted.s)
assert.deepEqual(touches, [])
console.log('Simulation · rejected payments roll back, last-second wages settle and programming errors surface')

const legacy = structuredClone(office)
legacy.t += 4 * 60
legacy.items.photo = true
legacy.photos = 1
legacy.photoDay = 1
delete legacy.sleep
legacy.history.push(
  { at: legacy.t, title: '合照背面', text: '旧记录' },
  { at: legacy.t, title: '夜航来信', text: '天气' }
)
const upgraded = Slot.read(JSON.stringify(legacy))
assert.ok(upgraded.state, upgraded.reason)
assert.equal(upgraded.state.packingCarry, 4)
assert.equal(upgraded.state.items.photo, undefined)
assert.equal(upgraded.state.history.at(-1).title, '林檎来信')
assert.ok(!upgraded.state.history.some((entry) => entry.title === '合照背面'))
assert.deepEqual(upgraded.state.sleep, [])
assert.deepEqual(W.restore(structuredClone(upgraded.state)), upgraded.state)
assert.equal(W.step(upgraded.state, 'leave').s.t, W.officeClosing * 60)
assert.equal(W.validSave({ ...upgraded.state, schema_version: 2 }), false)
assert.equal(W.validSave({ ...upgraded.state, history: [{ at: W.end, title: '', text: '' }] }), false)
assert.equal(W.validSave({ ...upgraded.state, trail: [{ start: 1, end: 0 }] }), false)
assert.deepEqual(touches, [])
console.log('Simulation · old office packing time and journal migration survive a second restore')

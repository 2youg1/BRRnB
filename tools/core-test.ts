import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const gameModules: string[] = []
const imports = registerHooks({
  load(url, context, next) {
    if (url.startsWith('file:')) {
      const path = fileURLToPath(url)
      if (dirname(path) === resolve(import.meta.dirname, '../src')) gameModules.push(basename(path))
    }
    return next(url, context)
  },
})

const touches: string[] = []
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

const { W, WorldSeed, Slot, isWorldCommand, simulation: runtime } = await import('../src/core.ts')
const { Ledger } = runtime
for (const name of ['W', 'WorldSeed', 'Slot']) assert.equal(Object.hasOwn(globalThis, name), false)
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

function freeze<const T>(value: T): T {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value
  for (const child of Object.values(value)) freeze(child)
  return Object.freeze(value)
}

const penniless = W.step(W.create(2030, 'start', false, { savings: 0, months: 0 }), 'leave').s
const before = Slot.exportText(penniless)
const refused = W.step(freeze(penniless), 'subscribe', 'jobs', 1)
assert.match(refused.error ?? '', /余额不足/)
assert.equal(refused.s, penniless)
assert.deepEqual(refused.events, [])
assert.equal(Slot.exportText(penniless), before)
assert.throws(() => W.step(Object.assign({ ...office }, { items: null }), 'take', 'bag'), TypeError)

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
assert.ok(trail)
assert.equal(trail.start, t)
assert.equal(trail.end, W.end)
assert.equal(W.step(interrupted.s, 'wait', 30).s, interrupted.s)
console.log('Simulation · rejected payments roll back, last-second wages settle and programming errors surface')

const legacy = { ...structuredClone(office), photos: 0, photoDay: 0 }
legacy.t += 4 * 60
legacy.items.photo = true
legacy.photos = 1
legacy.photoDay = 1
Reflect.deleteProperty(legacy, 'sleep')
legacy.history.push(
  { at: legacy.t, title: '合照背面', text: '旧记录' },
  { at: legacy.t, title: '夜航来信', text: '天气' }
)
const oldEvent = freeze(legacy.history.at(-1))
const oldRoute = freeze({ start: 1, end: 2, kind: 'life', from: 0, to: 0, label: '合照背面' })
legacy.trail = freeze([oldRoute])
const upgraded = Slot.read(JSON.stringify(legacy))
assert.ok(upgraded.state, upgraded.reason)
assert.equal(upgraded.state.packingCarry, 4)
assert.equal(upgraded.state.items.photo, undefined)
assert.equal(upgraded.state.history.at(-1)?.title, '林檎来信')
assert.ok(!upgraded.state.history.some((entry) => entry.title === '合照背面'))
assert.deepEqual(upgraded.state.sleep, [])
assert.deepEqual(W.restore(legacy), upgraded.state)
assert.equal(oldEvent?.title, '夜航来信')
assert.equal(oldRoute.label, '合照背面')
assert.equal(legacy.trail[0].label, '歇了一会儿')
assert.deepEqual(W.restore(structuredClone(upgraded.state)), upgraded.state)
assert.equal(W.step(upgraded.state, 'leave').s.t, W.officeClosing * 60)
assert.equal(W.validSave({ ...upgraded.state, schema_version: 2 }), false)
assert.equal(W.validSave({ ...upgraded.state, history: [{ at: W.end, title: '', text: '' }] }), false)
assert.equal(W.validSave({ ...upgraded.state, trail: [{ start: 1, end: 0 }] }), false)
console.log('Simulation · old office packing time and journal migration survive a second restore')

for (const [field, value] of [
  ['items', true],
  ['items', []],
  ['faces', []],
  ['faces', { constructor: [] }],
  ['gear', true],
  ['sent', { 0: office.t + 1 }],
  ['sent', false],
  ['scenario', []],
  ['liner', {}],
  ['started', '09:00'],
  ['workMinutes', '0'],
  ['travelMinutes', 1e24],
  ['lastRest', {}],
  ['empty', null],
  ['chill', []],
] as const) {
  const invalid = { ...office, [field]: value }
  assert.equal(W.validSave(invalid), false, field)
  assert.equal(Slot.read(JSON.stringify(invalid)).state, null, field)
}
const sparse = { ...office }
Reflect.deleteProperty(sparse, 'faces')
Reflect.deleteProperty(sparse, 'sent')
Reflect.deleteProperty(sparse, 'travelMinutes')
assert.ok(Slot.read(JSON.stringify(sparse)).state)
console.log('Simulation · invalid inventories, contacts and clocks are rejected before play')

const collected = W.step(W.step(W.create(2030), 'take', 'food').s, 'take', 'meals')
assert.equal(collected.error, undefined)
const ready = W.step(collected.s, 'leave')
const breakfast = W.step(ready.s, 'eat', 'food')
assert.equal(breakfast.error, undefined)
const branch = freeze(breakfast.s)
const snapshot = Slot.exportText(branch)
const lunch = W.step(branch, 'eat', 'meal')
const wait = W.step(branch, 'wait', 30)
assert.equal(lunch.error, undefined)
assert.equal(wait.error, undefined)
assert.equal(lunch.s.meals, branch.meals - 1)
assert.equal(wait.s.meals, branch.meals)
const served = lunch.s.palate?.at(-1),
  previous = branch.palate?.at(-1)
assert.ok(served && previous && served.kcal > previous.kcal)
assert.deepEqual(wait.s.palate, branch.palate)
assert.equal(Slot.exportText(branch), snapshot)
const decoded = Slot.decode(snapshot)
assert.ok(decoded)
assert.deepEqual(W.step(decoded, 'eat', 'meal'), lunch)
console.log('Simulation · branches preserve earlier meals and shared journal rows')

imports.deregister()
const presentation =
  /(?:-room|-art|-pixels|^ui|^cockpit|^curb|^radio|^tracks|^ambient|^foley|^venue-views|^scenes|^browser)\.ts$/
assert.ok(gameModules.includes('world.ts'))
assert.deepEqual(
  gameModules.filter((name) => presentation.test(name)),
  []
)
assert.deepEqual(touches, [])
console.log('Simulation · deterministic steps and save round trip without browser, graphics, audio or storage')

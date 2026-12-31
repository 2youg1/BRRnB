'use strict'
const { runtime } = require('./game.ts')
const assert = require('node:assert/strict')
const { isWorldCommand } = require('../src/commands.ts')
const { W } = runtime
const { submitTo } = require('../src/player.ts')
const { createVenueViews } = require('../src/venue-views.ts')
const { registerVenues } = require('../src/venues.ts')
const { Venues } = runtime

let clock, send
const calls = []
function controller() {
  return {
    enter() {},
    view() {
      return ['', '']
    },
    after() {},
    select() {},
    mount(_same, _still, save, dispatch) {
      clock = save
      send = dispatch
    },
    pause() {
      clock(20)
    },
  }
}

const rooms = Object.fromEntries(
  Venues.keys.map((key) => {
    const name = { kitchen: 'Stove', retrofit: 'PowerBay' }[key] || key[0].toUpperCase() + key.slice(1)
    return [name + 'Room', controller()]
  })
)
const host = {
  ...rooms,
  Mobile: runtime.Mobile,
  Camp: runtime.Camp,
  Study: runtime.Study,
  Airwave: { parked: (s) => s.loc === 3 },
  Hike: { urgent: (s) => s.urgent },
}

const views = createVenueViews(host)
const mount = (panel, blocked = false) =>
  views.mount(
    panel,
    false,
    false,
    blocked,
    (ms) => {
      calls.push(ms)
      return true
    },
    (action) => calls.push(action)
  )

assert.throws(() => registerVenues({}), /Missing rule/)
assert.throws(() => createVenueViews({ ...host, GalleyRoom: undefined }), /galley.view/)
assert.equal(views.get('constructor'), undefined)
assert.equal(Venues.get('__proto__'), undefined)
assert.equal(Venues.keys.length, 28)
assert.equal(Venues.active(null), undefined)
const controls = new Set()
for (const key of Venues.keys) {
  const status = { [key === 'kitchen' ? 'cooking' : key + 'Shift']: {} }
  assert.equal(Venues.active(status), key)
  Venues.clear(status)
  assert.deepEqual(status, {})
  assert.ok(isWorldCommand([key, 'leave']))
  const rule = Venues.get(key)
  assert.ok(rule.stop)
  assert.equal(typeof rule.rules.valid, 'function')
  assert.equal(rule.view, undefined)
  const panel = views.get(key)
  assert.ok(panel.skin)
  assert.ok(!controls.has(panel.room))
  controls.add(panel.room)
  calls.length = 0
  mount(panel)
  const late = clock,
    click = send
  assert.equal(clock(10), true)
  send('before')
  views.pause(key)
  assert.equal(late(21), false)
  mount(panel)
  click('old')
  assert.equal(late(30), false)
  send('new')
  mount(panel, true)
  assert.equal(clock(40), false)
  send('blocked')
  assert.deepEqual(calls, [10, 'before', 20, 'new'], key)
}

const next = (key, attrs = {}, a = 'leave', b = '', state = {}) =>
  views.destination({ loc: 3, [key + 'Shift']: attrs }, { loc: 3, ...state }, [key, a, b])
for (const key of ['inn', 'bath', 'lottery', 'teller', 'salvage', 'post']) assert.deepEqual(next(key), ['area:3'])
for (const key of ['teller', 'salvage', 'post']) assert.deepEqual(next(key, {}, 'done'), [key])
assert.deepEqual(next('waterpost'), [])
assert.deepEqual(next('hike', { from: true }), ['time:street'])
assert.deepEqual(next('hike', { from: true }, 'leave', '', { urgent: true }), ['care'])
assert.deepEqual(next('mobile', { plan: 'cell' }), ['area:3'])
assert.deepEqual(next('mobile', { plan: 'boost' }), ['battery'])
assert.deepEqual(next('mobile', { plan: 'boost' }, 'pay', '', { bench: {} }), ['shift'])
assert.deepEqual(next('outpatient', { origin: 'file' }), ['checkup'])
assert.deepEqual(next('outpatient', { origin: 'nose' }), ['nose'])
assert.deepEqual(next('outpatient', {}, 'collect'), ['outpatient'])
assert.deepEqual(next('haven', { focus: 9 }, 'leave', 'area'), ['area:9'])
assert.deepEqual(next('haven', {}, 'leave', 'news'), ['winter'])
assert.deepEqual(next('haven', {}, 'leave', 'mail'), ['dispatch'])
assert.deepEqual(next('haven', {}, 'leave', 'civic'), ['benefits'])
assert.deepEqual(next('study', {}, 'leave', 'pages'), ['pages'])
assert.deepEqual(next('transit', { kind: 'stroll' }), ['time:street'])
assert.deepEqual(next('transit', { kind: 'bus' }, 'step', '', { loc: 4 }), ['curb'])
assert.deepEqual(next('pickup', {}, 'sign'), ['pantry'])
assert.deepEqual(next('retail', {}, 'pay', 'cat'), ['cat:food'])
assert.deepEqual(next('produce', {}, 'pay', 'pantry'), ['pantry'])
assert.deepEqual(next('retrofit', { from: 'air' }), ['cabin'])
assert.deepEqual(next('airwave', { from: 'radio' }), ['radio'])
assert.deepEqual(next('airwave', { from: 'radio' }, 'leave', '', { loc: 4 }), ['area:4'])
assert.deepEqual(next('camp', { kind: 'stealth' }), ['parking'])
assert.deepEqual(next('camp', { kind: 'stay', minutes: 90 }), ['rest:90'])
assert.deepEqual(next('forecourt'), ['energy'])
assert.deepEqual(next('dock'), [])
assert.deepEqual(next('dock', {}, 'leave', '', { job: {} }), ['job'])
assert.deepEqual(next('dock', {}, 'leave', '', { job: {}, loc: 6 }), ['curb'])
assert.deepEqual(next('dock', {}, 'leave', '', { job: {}, shift: {} }), ['shift'])
assert.equal(next('galley'), undefined)

const faults = []
const act = submitTo(W.step, (problem) => faults.push(problem))
const original = W.create(2030)
const packed = act(original, ['take', 'bag'])
const rejected = act(packed.s, ['take', 'bag'])
assert.ok(rejected.error)
assert.equal(rejected.s, packed.s)
assert.deepEqual(faults, [])
const fault = new TypeError('test failure')
const broken = submitTo(
  () => {
    throw fault
  },
  (problem) => faults.push(problem)
)
assert.equal(broken(original, ['leave']), undefined)
assert.deepEqual(faults, [{ command: 'leave', cause: fault }])
console.log('Venue controllers, clocks, exit routes, dispatch and unexpected failures passed')

'use strict'

const assert = require('node:assert/strict')
const { layout } = require('../fixtures/winter.json')
require('../game/cargo.js')
require('../game/dock.js')
const { Dock } = globalThis
const { plan } = globalThis.Cargo
const { survey } = require('../src/vehicle.ts')
const { vehicleSlot } = require('../src/cargo.ts')

function checkLoading(deck) {
  const { length, width, bed, locker, rack, cages, free } = deck
  const occupied = new Set()
  function mark({ x, y, w, h }, sliding) {
    assert.ok(x >= 0 && y >= 0 && x + w <= length && y + h <= width)
    for (let row = y; row < y + h; row++) {
      for (let col = x; col < (sliding ? length : x + w); col++) {
        const cell = row * length + col
        assert.ok(!occupied.has(cell), '装卸路径受阻')
        if (col < x + w) occupied.add(cell)
      }
    }
  }
  if (bed) mark(bed, false)
  if (locker) mark(locker, false)
  if (rack) mark(rack, false)
  const p = { plan: { ...deck, load: cages.map((_, number) => ({ number })) }, boxes: [] }
  for (const cage of cages) {
    assert.equal(Dock.fit(p, cage), '')
    assert.ok(Dock.positions(p, Number(cage.w < cage.h)).some(({ x, y }) => x === cage.x && y === cage.y))
    p.boxes.push(cage)
    assert.match(Dock.fit(p, cage), /号笼挡着/)
    assert.deepEqual([cage.w, cage.h].sort(), [...layout.cargo].sort())
    mark(cage, true)
  }
  assert.equal(length * width - occupied.size, free)
}

const baseline = Object.keys(layout.bed_modes)
const modes = [...baseline, 'mat', 'upright', 'bag', 'roll']
let verified = 0
for (const { id, floor, expected } of layout.vehicles) {
  for (const [i, mode] of modes.entries()) {
    for (const [j, locker] of layout.locker_modes.entries()) {
      const empty = plan(mode, locker, 0, id)
      assert.deepEqual([empty.length, empty.width], floor)
      if (i < baseline.length) assert.equal(empty.capacity, expected[i][j], [id, mode, locker].join('/'))
      for (const rail of ['wall', 'tail']) {
        const full = plan(mode, locker, empty.capacity, id, rail)
        assert.ok(full.capacity <= empty.capacity)
        for (let n = 0; n <= full.capacity + 1; n++) {
          const loaded = plan(mode, locker, n, id, rail)
          assert.equal(loaded.fits, n <= full.capacity)
          assert.equal(loaded.cages.length, Math.min(n, full.capacity))
          assert.deepEqual(loaded.cages, full.cages.slice(0, n))
          checkLoading(loaded)
          verified++
        }
      }
      if (id === 'thin') {
        const rendered = vehicleSlot(survey({ bed: mode, locker }, id, null))
        assert.match(rendered, /role="img"/)
        assert.match(rendered, /data-vehicle/)
        assert.match(rendered, /已装0笼/)
        assert.doesNotMatch(rendered, /NaN|undefined/)
      }
    }
  }
}

for (const locker of ['front', 'rear']) assert.equal(plan('flat', locker).free, 73)
assert.equal(plan('flat', 'front', 2).fits, true)
assert.equal(plan('flat', 'rear', 2).fits, false)
assert.equal(plan('folded', 'rear', 2).fits, true)
assert.equal(plan('bag', 'rear', 1).fits, false)
assert.equal(plan('roll', 'rear', 1).fits, true)

const tail = { plan: plan('roll', 'rear', 2, 'thin', 'tail'), boxes: [] }
assert.match(Dock.fit(tail, Dock.shape(8, 2, 0)), /车外/)
assert.match(Dock.fit(tail, Dock.shape(0, 1, 0)), /寝具/)
assert.match(Dock.fit(tail, Dock.shape(2, 1, 0)), /尾架/)
assert.match(Dock.fit(tail, Dock.shape(2, 3, 0)), /工具箱/)
assert.equal(Dock.fit(tail, Dock.shape(0, 2, 0)), '')
assert.equal(Dock.fit(tail, Dock.shape(7, 2, 0)), '')
assert.deepEqual(plan('roll', 'front', 3).cages, [
  { x: 0, y: 2, w: 6, h: 4 },
  { x: 6, y: 0, w: 6, h: 4 },
  { x: 6, y: 4, w: 6, h: 4 },
])
const temporary = plan('flat', 'front', 2)
temporary.cages[0].x = -1
checkLoading(plan('flat', 'front', 2))
for (const n of [-1, 0.5, Infinity, NaN, '1']) assert.throws(() => plan('flat', 'front', n), RangeError)
assert.throws(() => plan('flat', 'top'), RangeError)
assert.throws(() => plan('toString', 'none'), RangeError)
assert.throws(() => plan('folded', 'rear', 1, 'unknown'), RangeError)
console.log(`Cargo: 27 reference layouts, ${verified} load attempts, 21 truck diagrams passed.`)
function fittedCabin() {
  const { W, Slot } = require('../src/core.ts')
  const service = require('./power-bay-service.js')
  const { wiring } = require('../prototypes/cabin/spans.js')
  const { Provisions, Fabrics, Retrofit, HousePower, Supply, Exposure } = globalThis
  let s = W.create(2030, 'easy')
  function act(...action) {
    const result = service.play(s, ...action)
    assert.equal(result.error, undefined, JSON.stringify(action))
    assert.equal(result.s.failure, '')
    s = result.s
  }
  function fit(cmd) {
    act('fitout', cmd)
  }
  act('take', 'cup')
  act('leave')
  for (const id of ['d04', 'd10', 'd17', 'd32', 'd92', 'd99']) Provisions.receive(s, Provisions.item(id), 1)
  for (const id of ['mat', 'boots', 'lamp']) Fabrics.buy(s, id)
  Retrofit.complete(s, 'cell', 'wall')
  act('retrofit', 'order-used')
  const order = HousePower.status(s).order
  Object.assign(s, {
    t: order.ready,
    lastMeal: order.ready,
    lastRest: order.ready,
    loc: order.zone,
    schedule: [],
  })
  Supply.tick(s)
  act('retrofit', 'collect')
  Retrofit.complete(s, 'unit')
  act('move', 'bed')
  const install = (t, f, u, v, z = 0) => fit({ _tag: 'Install', t, f, u, v, z, turn: 0 })
  const expected = JSON.parse(JSON.stringify(s.flask))
  install('bin', 'F', 6, 18)
  install('flask', 'F', 7, 20, 7)
  install('mug', 'F', 11, 20, 7)
  assert.equal(s.fitout.items.length, 3)
  assert.ok(W.step(s, 'move', 'bed').error)
  const time = s.t
  const stable = structuredClone(s.fitout)
  install('boots', 'F', 6, 18)
  assert.equal(s.t, time + 120)
  assert.deepEqual(s.fitout, stable)
  fit({ _tag: 'Pack', id: 1 })
  assert.equal(s.fitout.boxed.length, 2)
  assert.ok(!Exposure.choices(s).some(([k]) => k === 'refill'))
  assert.ok(W.step(s, 'care', 'refill').error)
  const corrupt = structuredClone(s)
  corrupt.fitout.boxed[1].id = 1
  assert.equal(W.validSave(corrupt), false)
  fit({ _tag: 'Place', id: 1, u: 6, v: 18, z: 0, f: 'F', turn: 1 })
  const read = Slot.read(JSON.stringify(s))
  assert.ok(read.state, read.reason)
  s = read.state
  fit({ _tag: 'Unpack', id: 1 })
  assert.deepEqual(s.flask, expected)
  assert.ok(Exposure.choices(s).some(([k]) => k === 'refill'))
  assert.equal(s.fitout.items.length, 3)
  assert.ok(W.validSave(s))
  install('heater', 'L', 15, 11)
  fit({ _tag: 'Wire', circuit: 'heat', ...wiring('heat') })
  const pending = service.play(s, 'retrofit', 'remount')
  assert.match(pending.error, /暖器专线/)
  assert.equal(pending.s.t, s.t)
  assert.equal(pending.s.retrofitShift.paid, '')
  const withdrawn = W.step(pending.s, 'retrofit', 'leave')
  assert.equal(withdrawn.error, undefined)
  assert.equal(withdrawn.s.retrofit.rail, 'wall')
  const disconnected = W.step(withdrawn.s, 'fitout', { _tag: 'Unplug', circuit: 'heat' })
  const moved = service.play(disconnected.s, 'retrofit', 'remount')
  assert.equal(moved.error, undefined)
  assert.equal(moved.s.retrofit.rail, 'tail')
  assert.ok(W.validSave(moved.s))
  const signing = structuredClone(pending.s)
  delete signing.fitout.links.heat
  const signed = W.step(signing, 'retrofit', 'sign')
  assert.equal(signed.error, undefined)
  assert.ok(W.step(signed.s, 'retrofit', 'leave').error)
  const stuck = Slot.read(JSON.stringify({ ...signed.s, fitout: s.fitout }))
  assert.ok(stuck.state, stuck.reason)
  const recovered = W.step(stuck.state, 'retrofit', 'leave')
  assert.equal(recovered.error, undefined)
  assert.equal(recovered.s.t, signed.s.t)
  assert.equal(recovered.s.retrofitShift, undefined)
  assert.ok(W.validSave(recovered.s))
  const power = s.retrofit.power
  const at = s.t
  fit({ _tag: 'Heat', id: 4 })
  assert.equal(s.retrofit.preheatUntil, at + 900)
  assert.ok(W.validSave(s))
  install('lamp', 'L', 28, 20)
  assert.equal(s.retrofit.preheatUntil, undefined)
  assert.ok(s.retrofit.power < power)
  assert.ok(W.validSave(s))
}
fittedCabin()

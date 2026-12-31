'use strict'

const assert = require('node:assert/strict')
const { layout } = require('../fixtures/winter.json')
require('../game/cargo.js')
require('../game/dock.js')
const { Dock } = globalThis
const { plan, view } = globalThis.Cargo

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
        const rendered = view(mode, locker, empty.capacity)
        assert.match(rendered, /role="img"/)
        assert.ok(rendered.includes('已装' + empty.capacity + '笼'))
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

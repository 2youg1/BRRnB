'use strict'

const assert = require('node:assert/strict')
for (const file of ['incidents', 'power', 'ledger', 'cargo', 'world', 'slot']) require('../game/' + file + '.js')
const { command } = require('./retail-service.js')
const { W, Retail, Slot, Supply, Provisions, Pantry } = globalThis
const home = W.step(W.create(2030), 'leave').s
function till(loc, items, full = false) {
  const t = 18 * W.H
  let s = {
    ...structuredClone(home),
    loc,
    t,
    lastMeal: t,
    lastRest: t - 7 * W.H,
    schedule: [],
    pressureTable: [],
  }
  Supply.tick(s)
  if (full) {
    const room = Provisions.capacity(s) - Provisions.payload(s)
    Pantry.add(s, Math.floor(room / Provisions.mass('meal')))
    assert(W.validSave(s))
  }
  const before = structuredClone(s)
  const lines = Object.entries(items).map(([id, qty]) => {
    const q = Retail.product(before, id, 'depot')
    assert(q && !q.reason && q.stock >= qty, id)
    return [id, qty, q.price * qty]
  })
  const cost = lines.reduce((total, line) => total + line[2], 0)
  for (let i = 0; i < 80; i++) {
    const args = command(s, { store: 'depot', items })
    const result = W.step(s, ...args)
    if (full && args[1] === 'pay') {
      const capacity = Retail.capacity(s, s.retailShift.items)
      if (!items.coldbag && !items.drybox) {
        assert.match(result.error, /食袋装不下/)
        assert.strictEqual(result.s, s)
        assert.deepEqual(s.l, before.l)
        assert.deepEqual(s.pantry, before.pantry)
        return
      }
      assert.ifError(result.error)
      assert.equal(Provisions.capacity(result.s), capacity)
    }
    assert.ifError(result.error)
    s = result.s
    if (s.retailShift.stage === 'receipt') break
    assert.deepEqual(s.l, before.l)
  }
  const slip = s.retailShift.slip
  assert.deepEqual(slip, { paid: cost, discount: 0, lines })
  assert.equal(before.l.cash - s.l.cash, cost * 100)
  assert.equal(s.l.entries.length, before.l.entries.length + 1)
  assert(W.validSave(s))
  const copy = Slot.read(Slot.exportText(s)).state
  assert(copy)
  assert.deepEqual(copy.retailShift, s.retailShift)
  assert.deepEqual(copy.l, s.l)
  const rejected = W.step(copy, 'retail', 'pay', String(cost))
  assert.ok(rejected.error)
  assert.strictEqual(rejected.s, copy)
  const forged = structuredClone(copy)
  forged.retailShift.slip.lines[0][2]++
  assert(!W.validSave(forged))
  const left = W.step(copy, 'retail', 'leave')
  assert.ifError(left.error)
  assert(!left.s.retailShift)
  assert.deepEqual(left.s.l, copy.l)
  assert(W.validSave(left.s))
  return { s: left.s, before, slip }
}
const tool = till(0, { tool: 1 })
assert.equal(tool.slip.paid, 170)
assert.equal(tool.s.locker, 'rear')
const supplies = till(4, { meals: 2, heat: 1 })
assert.equal(supplies.s.meals, supplies.before.meals + 4)
assert.equal(supplies.s.heat, supplies.before.heat + 3)
assert(till(2, { bag: 1 }).s.bedding)
assert(till(0, { coldbag: 1, drybox: 1 }).s.pantry.box)
for (const [gear, extra] of [
  ['coldbag', 1200],
  ['drybox', 2400],
]) {
  for (const items of [
    { meals: 1, [gear]: 1 },
    { [gear]: 1, meals: 1 },
  ]) {
    const { s, before } = till(4, items, true)
    assert.equal(s.meals, before.meals + 2)
    assert.equal(Provisions.capacity(s), Provisions.capacity(before) + extra)
    assert(Provisions.payload(s) > Provisions.capacity(before))
    assert(Provisions.payload(s) <= Provisions.capacity(s))
  }
}
assert.equal(till(4, { meals: 1 }, true), undefined)
console.log('门市收银联、工具箱、两组便当与取暖包、寝具和食袋器具的付款后重载通过。')

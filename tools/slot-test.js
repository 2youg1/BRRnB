'use strict'
const assert = require('node:assert/strict')
for (const k of ['power', 'cargo', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + k + '.js')
const { W, Slot } = globalThis
const key = 'shangnanze.2030.game.2'
const backup = key + '.prev'
const memory = new Map()
let full = false,
  spare = false,
  blocked = false
const quota = () => new DOMException('no space', 'QuotaExceededError')
const disk = {
  getItem: (k) => memory.get(k) ?? null,
  setItem(k, v) {
    if (full || (k === backup && spare)) throw quota()
    memory.set(k, v)
  },
  removeItem: (k) => memory.delete(k),
}
function open() {
  return Slot.open(() => {
    if (blocked) throw Error('storage locked')
    return disk
  })
}
const begin = W.begin(2030)
const start = W.step(begin, 'opening', 'skip').s
const packed = W.step(start, 'take', 'cup').s
const other = W.begin(17)
const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b))
const active = open()
assert.equal(active.value, null)
assert.equal(active.write(begin, true), true)
assert.equal(active.write(start), true)
same(active.value, start)
same(open().value, start)
assert.equal(memory.get(backup), JSON.stringify(begin))
assert.equal(active.write(start), true)
assert.equal(memory.get(backup), JSON.stringify(begin))
const second = open()
assert.equal(active.write(packed), true)
assert.ok(second.changed({ key }))
assert.equal(second.write(other), false)
same(open().value, packed)
assert.match(second.notice, /窗口/)
assert.equal(second.changed({ key: 'unrelated' }), false)
memory.set(key, '{')
const recovered = open()
same(recovered.value, start)
assert.match(recovered.notice, /最近/)
same(open().value, start)
assert.equal(recovered.write(other, true), true)
assert.ok(!memory.has(backup))
same(open().value, other)
assert.equal(recovered.write(start), true)
full = true
assert.equal(recovered.write(packed), false)
assert.match(recovered.notice, /导出/)
same(recovered.value, packed)
same(open().value, start)
full = false
spare = true
assert.equal(recovered.write(packed), true)
assert.equal(recovered.notice, '')
same(open().value, packed)
assert.equal(memory.has(backup), false)
spare = false
blocked = true
const limited = open()
assert.match(limited.notice, /导出/)
assert.equal(limited.write(start), false)
blocked = false
assert.equal(limited.write(start), false)
same(open().value, packed)
assert.equal(Slot.decode('{"t":5}'), null)
assert.equal(Slot.decode('{"x":'), null)
assert.equal(Slot.decode(JSON.stringify({ ...start, mode: 'wishes' })), null)
memory.clear()
memory.set('beicang.2030.game.2', JSON.stringify(start))
same(open().value, start)
assert.ok(memory.has(key))
memory.set(key, '{}')
assert.ok(!open().value)
memory.set('shangnanze.2030.pref.1', '{"big":true,"sound":null,"extra":7,"neutral":false}')
assert.deepEqual(open().preferences(), { big: true, neutral: false })
console.log(
  'One local slot: ordered writes, denial, quota, recovery, new season, duplicate tabs, imports and preferences passed.'
)

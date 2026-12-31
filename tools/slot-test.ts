import type { OpenSlot, SlotStorage, WorldState } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
const { W, Slot } = runtime
const key = 'shangnanze.2030.game.2'
const backup = key + '.prev'
const memory = new Map<string, string>()
let full = false,
  spare = false,
  blocked = false
const quota = () => new DOMException('no space', 'QuotaExceededError')
const disk: SlotStorage = {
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
const same = (a: unknown, b: unknown) => assert.equal(JSON.stringify(a), JSON.stringify(b))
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
assert.match(recovered.notice, /备用副本.*当前进度已保存/)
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
function parser() {
  assert.equal(Slot.limit, 3000000)
  const text = Slot.exportText(start)
  assert.equal(text, JSON.stringify(start))
  same(Slot.read('\ufeff' + text).state, start)
  assert.equal(Slot.read(text).reason, '')
  for (const [raw, pattern] of [
    ['', /空/],
    ['{"x":', /JSON/],
    ['{}', /版本/],
    [JSON.stringify({ ...start, schema_version: 2 }), /更新/],
    [JSON.stringify({ ...start, schema_version: 0 }), /版本/],
    [JSON.stringify({ ...start, mode: '内部标记甲乙丙' }), /记录/],
  ] as const) {
    const r = Slot.read(raw)
    assert.equal(r.state, null)
    assert.match(r.reason, pattern)
    assert.doesNotMatch(r.reason, /内部标记甲乙丙/)
    assert.equal(Slot.decode(raw), null)
  }
  const exact = text.padEnd(text.length + Slot.limit - Buffer.byteLength(text), ' ')
  assert.equal(Buffer.byteLength(exact), Slot.limit)
  assert.ok(exact.length < Slot.limit)
  same(Slot.read(exact).state, start)
  assert.match(Slot.read(exact + ' ').reason, /3 MB/)
  assert.equal(Slot.decode(exact + ' '), null)
  memory.clear()
  memory.set(key, exact + ' ')
  same(open().value, start)
  const legacy = { ...start, t: start.t + 240, items: { ...start.items, photo: true }, photos: true }
  const migrated = Slot.read(JSON.stringify(legacy))
  assert.equal(migrated.reason, '')
  assert.ok(migrated.state != null)
  assert.equal(migrated.state.items.photo, undefined)
  assert.equal(Reflect.get(migrated.state, 'photos'), undefined)
}
function sharing() {
  const left = W.step(W.create(2030), 'leave').s
  const paid = W.step(left, 'aiPlan', 'c').s
  const marker = '临时聊天原句青铜鞋带'
  const asked = W.step(paid, 'ask', 'c', { id: '', text: marker })
  assert.equal(asked.error, undefined)
  const before = structuredClone(asked.s)
  const full = Slot.exportText(asked.s)
  const reduced = Slot.exportText(asked.s, true)
  assert.ok(full.includes(marker) && !reduced.includes(marker))
  assert.deepEqual(asked.s, before)
  const original = Slot.decode(full),
    shared = Slot.decode(reduced)
  assert.ok(original != null)
  assert.ok(original.chats != null)
  assert.ok(original.chats.c != null)
  assert.ok(original.chats.c.length)
  assert.ok(shared != null)
  assert.equal(shared.chats, undefined)
  assert.deepEqual(shared.aiAccount, original.aiAccount)
  assert.deepEqual(shared.l, original.l)
  const fullNext = W.step(original, 'wait', 30)
  const shareNext = W.step(shared, 'wait', 30)
  assert.equal(fullNext.error, undefined)
  assert.equal(shareNext.error, undefined)
  assert.equal(Slot.exportText(fullNext.s, true), Slot.exportText(shareNext.s))
}
function refused(slot: OpenSlot, state: WorldState, why: RegExp) {
  const diskBefore = new Map(memory)
  const old = slot.value
  const result = slot.replaceImport(state)
  assert.equal(result.ok, false)
  assert.match(result.reason, why)
  assert.equal(slot.value, old)
  assert.deepEqual(memory, diskBefore)
}
function imports() {
  memory.clear()
  const local = open()
  assert.deepEqual(local.replaceImport(start), { ok: true, reason: '' })
  assert.equal(memory.size, 1)
  assert.ok(local.write(packed))
  const stale = open()
  const fresh = structuredClone(other)
  assert.deepEqual(local.replaceImport(fresh), { ok: true, reason: '' })
  fresh.t++
  same(local.value, other)
  same(open().value, other)
  assert.equal(memory.get(backup), JSON.stringify(packed))
  assert.equal(memory.size, 2)
  refused(stale, start, /窗口/)
  refused(local, Object.assign(structuredClone(start), { mode: 'wrong' }), /记录/)
  refused(local, Object.assign(structuredClone(start), { schema_version: 9 }), /更新/)
  assert.ok(local.replaceImport(other).ok)
  assert.equal(memory.get(backup), JSON.stringify(packed))
  assert.ok(local.write(begin))
  assert.equal(memory.get(backup), JSON.stringify(other))
  spare = true
  refused(local, start, /备份/)
  spare = false
  full = true
  refused(local, start, /备份/)
  full = false
  const rejectMain = Slot.open(() => ({
    ...disk,
    setItem(k, v) {
      if (k === key) throw quota()
      disk.setItem(k, v)
    },
  }))
  refused(rejectMain, start, /备份/)
  memory.delete(backup)
  refused(rejectMain, start, /备份/)
  assert.ok(local.write(start))
  const draft = Slot.open(() => ({
    ...disk,
    setItem(k, v) {
      if (k === key) throw Error('storage locked')
      disk.setItem(k, v)
    },
  }))
  assert.equal(draft.write(packed), false)
  refused(draft, other, /还没有保存/)
  assert.ok(draft.value != null)
  assert.equal(Slot.exportText(draft.value), JSON.stringify(packed))
  blocked = true
  refused(local, other, /本机无法保存/)
  const closed = open()
  assert.equal(closed.write(start), false)
  refused(closed, other, /本机无法保存/)
  assert.ok(closed.value != null)
  assert.equal(Slot.exportText(closed.value), JSON.stringify(start))
  blocked = false
  memory.clear()
  memory.set(key, '{')
  const damaged = open()
  assert.equal(damaged.value, null)
  assert.ok(damaged.replaceImport(start).ok)
  assert.equal(damaged.notice, '')
  same(open().value, start)
}
function interrupted() {
  memory.clear()
  memory.set(key, JSON.stringify(start))
  memory.set(backup, JSON.stringify(begin))
  let locked = false
  const local = Slot.open(() => ({
    ...disk,
    setItem(k, v) {
      if (k === key) locked = true
      if (locked) throw quota()
      disk.setItem(k, v)
    },
  }))
  assert.equal(local.replaceImport(other).ok, false)
  assert.equal(memory.get(key), JSON.stringify(start))
  same(local.value, start)
  same(open().value, start)
  assert.equal(memory.get(backup), JSON.stringify(begin))
  assert.equal(memory.size, 2)
}
function competing() {
  memory.clear()
  memory.set(key, JSON.stringify(start))
  memory.set(backup, JSON.stringify(begin))
  const original = open()
  let moved = false
  const here = Slot.open(() => ({
    ...disk,
    setItem(k, v) {
      disk.setItem(k, v)
      if (k === backup && !moved) {
        moved = true
        assert.ok(original.write(packed))
      }
    },
  }))
  const result = here.replaceImport(other)
  assert.equal(result.ok, false)
  assert.ok(moved)
  assert.match(result.reason, /窗口/)
  same(here.value, start)
  same(open().value, packed)
  assert.equal(memory.get(backup), JSON.stringify(start))
  assert.equal(memory.size, 2)
}
parser()
competing()
sharing()
imports()
interrupted()
console.log(
  'One local slot: legacy saves, UTF-8 import limit, private chats, backup rotation, failed imports, recovery, quota and duplicate tabs passed.'
)

function abandon() {
  memory.clear()
  memory.set('beicang.2030.game.2', JSON.stringify(other))
  const current = open()
  current.configure({ still: true, big: true })
  const stale = open()
  assert.ok(current.write(start))
  assert.equal(stale.abandon(), false)
  assert.match(stale.notice, /窗口/)
  full = true
  assert.equal(current.abandon(), false)
  full = false
  same(open().value, start)
  const competing = open()
  assert.ok(current.abandon())
  assert.equal(current.value, null)
  assert.equal(competing.write(packed), false)
  assert.ok(!memory.has(backup))
  const empty = open()
  assert.equal(empty.value, null)
  assert.equal(empty.notice, '')
  assert.deepEqual(empty.preferences(), { still: true, big: true })
  assert.ok(empty.write(begin, true))
  same(open().value, begin)
  blocked = true
  const local = open()
  assert.equal(local.write(start), false)
  assert.ok(local.abandon())
  assert.equal(local.value, null)
  blocked = false
  same(open().value, begin)
}
abandon()

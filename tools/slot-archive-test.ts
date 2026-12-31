import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import * as seasonBot from './season-bot.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { W, Slot } = runtime
const key = 'shangnanze.2030.game.2'
const backup = key + '.prev'
const pending = backup + '.import'
const prefix = key + '.journals.'
const marker = '冰窗上的小字'
const quota = () => new DOMException('no space', 'QuotaExceededError')

type Disk = ReturnType<typeof storage>
function storage(records: Iterable<[string, string]> = []) {
  const data = new Map(records)
  const disk = {
    data,
    get length() {
      return data.size
    },
    key(i: number) {
      return [...data.keys()][i] ?? null
    },
    getItem(this: void, k: string) {
      return data.get(k) ?? null
    },
    setItem(this: void, k: string, value: string) {
      data.set(k, value)
    },
    removeItem(this: void, k: string) {
      data.delete(k)
    },
  }
  return disk
}
const open = (disk: Disk) => Slot.open(() => disk)
const books = (disk: Disk) => [...disk.data.keys()].filter((k) => k.startsWith(prefix))
function book(disk: Disk, k = key) {
  const entry: unknown = JSON.parse(required(disk.getItem(k)))
  assert.ok(Array.isArray(entry) && typeof entry[0] === 'string')
  return prefix + entry[0]
}
function matches(actual: State | null, expected: State | null) {
  assert.ok(actual && expected && Slot.exportText(actual) === Slot.exportText(expected), '完整存档与提交时不同')
}
function step(s: State, ...args: Command) {
  const { s: next, error } = W.step(s, ...args)
  assert.equal(error, undefined)
  return next
}
const city = step(W.create(2030), 'leave')
const asked = step(step(city, 'aiPlan', 'c'), 'ask', 'c', { id: '', text: marker + '，公厕在哪里？' })
function late() {
  const s = structuredClone(asked)
  for (let i = 0; i < 1800; i++) s.history.push({ at: s.t, title: '日记 ' + i, text: '街上有雪，天快黑了。' })
  assert.ok(W.validSave(s))
  return s
}
function ready() {
  const disk = storage()
  const slot = open(disk)
  const seed = late()
  const previous = step(seed, 'mark', 'toilet-0')
  const active = step(previous, 'mark', '')
  for (const s of [seed, previous, active]) assert.ok(slot.write(s), slot.notice)
  assert.equal(books(disk).length, 2)
  assert.notEqual(book(disk), book(disk, backup))
  return { disk, slot, previous, active }
}

await test('长局每次提交都可回读，零时间操作和分享副本保留各自语义', () => {
  const { disk, active } = ready()
  const slot = open(disk)
  matches(slot.value, active)
  const before = new Map(disk.data)
  const writes: [string, number][] = []
  const put = disk.setItem
  disk.setItem = (k, v) => {
    writes.push([k, v.length])
    put(k, v)
  }
  assert.ok(slot.value != null)
  assert.ok(slot.write(slot.value))
  assert.equal(writes.length, 0)
  assert.ok(slot.replaceImport(active).ok)
  assert.deepEqual(disk.data, before)
  const marked = step(slot.value, 'mark', 'toilet-0')
  assert.equal(marked.t, active.t)
  assert.ok(slot.write(marked))
  assert.deepEqual(
    writes.map(([k]) => k),
    [key, backup]
  )
  assert.ok(writes.reduce((n, [, length]) => n + length, 0) < Slot.exportText(marked).length)
  assert.equal(disk.getItem(backup), before.get(key))
  const loaded = open(disk).value
  matches(loaded, marked)
  assert.equal(Slot.decode(required(disk.getItem(key))), null)
  assert.ok(loaded != null)
  matches(Slot.decode(Slot.exportText(loaded)), marked)
  assert.ok(Slot.exportText(loaded).includes(marker))
  const shared = Slot.exportText(loaded, true)
  assert.ok(!shared.includes(marker))
  assert.equal(required(Slot.decode(shared)).chats, undefined)
  const waited = step(loaded, 'wait', 30)
  assert.ok(slot.write(waited))
  matches(open(disk).value, waited)
  matches(step(required(open(disk).value), 'wait', 30), step(waited, 'wait', 30))
})

await test('修改旧行、嵌套流水、缩短和重建历史都不会复用过期记录', () => {
  const { disk } = ready()
  const slot = open(disk)
  const state = required(slot.value)
  const memo = { refs: ['一', '二'] }
  for (const edit of [
    () => Object.assign(required(state.history.at(-2)), { text: '车窗上有水。' }),
    () => Object.assign(state.trail[0], { label: '歇了一会儿' }),
    () => {
      assert.ok(state != null)
      const { at, title, text } = required(state.history.at(-2))
      state.history[state.history.length - 2] = { text, at, title }
    },
    () => Object.assign(state.l.entries[0], { memo }),
    () => (memo.refs[1] = '三'),
    () => state.history.splice(4, 40),
    () => state.history.push(...state.history.slice(-500)),
    () => (state.history = state.history.slice(0, 8)),
  ]) {
    edit()
    assert.ok(state != null)
    const before = Slot.exportText(state)
    assert.ok(slot.write(state), slot.notice)
    assert.ok(Slot.exportText(state) === before)
    matches(open(disk).value, state)
    assert.ok(books(disk).length <= 2)
  }
  assert.ok(state != null)
  assert.ok(slot.write(step(state, 'wait', 30)))
  assert.equal(books(disk).length, 0)
})

await test('主记录缺失、损坏或串档均从独立副本恢复，文件导入不能解引用本机记录', () => {
  for (const damage of ['remove', 'truncate', 'replace', 'head', 'foreign']) {
    const { disk, slot, active, previous } = ready()
    const page = book(disk)
    if (damage === 'remove') disk.removeItem(page)
    if (damage === 'truncate') disk.setItem(page, '[')
    if (damage === 'replace') disk.setItem(page, required(disk.getItem(page)).replace('街上有雪', '街上有雨'))
    if (damage === 'head') disk.setItem(key, '{')
    if (damage === 'foreign') disk.setItem(key, JSON.stringify(['../../unrelated', active]))
    assert.equal(Slot.decode(required(disk.getItem(key))), null)
    assert.ok(slot.changed({ key: damage === 'head' || damage === 'foreign' ? key : page }))
    assert.equal(slot.write(active), false)
    assert.match(slot.notice, /窗口/)
    const recovered = open(disk)
    assert.match(recovered.notice, /最近/)
    matches(recovered.value, previous)
    matches(open(disk).value, previous)
    assert.ok(recovered.write(active))
    matches(open(disk).value, active)
  }
})

await test('主键交换前后任意中断均能完整恢复，切换时不会留下第三份历史', () => {
  const { disk, slot, active } = ready()
  const next = structuredClone(active)
  next.history.push(...active.history.slice(-400))
  const cuts: Map<string, string>[] = []
  const before = disk.getItem(key)
  const { setItem, removeItem } = disk
  disk.setItem = (k, v) => {
    setItem(k, v)
    cuts.push(new Map(disk.data))
  }
  disk.removeItem = (k) => {
    removeItem(k)
    cuts.push(new Map(disk.data))
  }
  assert.ok(slot.write(next))
  assert.ok(cuts.length >= 4)
  assert.equal(cuts[0].get(key), before)
  for (const cut of cuts) {
    const copy = storage(cut)
    matches(open(copy).value, cut.get(key) === before ? active : next)
    assert.ok(books(copy).length <= 2)
  }
  assert.equal(books(disk).length, 2)
  disk.removeItem(book(disk))
  matches(open(disk).value, active)
})

await test('准备历史时窗口竞争，过期页面不能覆盖、放弃或导入', () => {
  const { disk, slot, active } = ready()
  const other = open(disk)
  const winner = step(active, 'mark', 'toilet-0')
  const draft = step(active, 'wait', 30)
  draft.history[0] = { ...draft.history[0], text: '雪还在下' }
  const write = disk.setItem
  let moved = false
  disk.setItem = (k, v) => {
    write(k, v)
    if (k.startsWith(prefix) && !moved) {
      moved = true
      assert.ok(other.write(winner))
    }
  }
  assert.equal(slot.write(draft), false)
  assert.ok(moved)
  assert.match(slot.notice, /窗口/)
  matches(slot.value, draft)
  assert.equal(slot.abandon(), false)
  assert.equal(slot.replaceImport(city).ok, false)
  matches(open(disk).value, winner)
  assert.equal(books(disk).length, 2)
  disk.removeItem(book(disk))
  matches(open(disk).value, active)
})

await test('配额不足时保留最近已提交进度并允许导出草稿，恢复后可继续保存', () => {
  const { disk, slot, active } = ready()
  const next = step(active, 'wait', 30)
  next.history.push(...active.history.slice(-400))
  const write = disk.setItem
  const before = new Map(disk.data)
  disk.setItem = (k, v) => {
    if (k === key) throw quota()
    write(k, v)
  }
  assert.equal(slot.write(next), false)
  assert.deepEqual(disk.data, before)
  assert.match(slot.notice, /导出/)
  matches(slot.value, next)
  matches(open(disk).value, active)
  assert.equal(slot.replaceImport(city).ok, false)
  disk.setItem = (k, v) => {
    if (k.startsWith(prefix)) throw quota()
    write(k, v)
  }
  assert.ok(slot.write(next), slot.notice)
  assert.equal(slot.notice, '')
  matches(open(disk).value, next)
  assert.ok(disk.getItem(key) === Slot.exportText(next))
  disk.setItem = write
  assert.ok(slot.write(step(next, 'wait', 30)))
  matches(open(disk).value, slot.value)
})

await test('跨格式导入中断和回滚失败后重开可恢复原主备，放弃后清理私密数据', () => {
  const { disk, slot, active, previous } = ready()
  const write = disk.setItem
  let failed = false
  disk.setItem = (k, v) => {
    if (k === key) failed = true
    if (failed) throw quota()
    write(k, v)
  }
  assert.equal(slot.replaceImport(city).ok, false)
  matches(slot.value, active)
  assert.ok(disk.getItem(pending))
  disk.setItem = write
  matches(open(disk).value, active)
  assert.equal(disk.getItem(pending), null)
  const copy = storage(disk.data)
  copy.removeItem(book(copy))
  matches(open(copy).value, previous)
  assert.ok(slot.replaceImport(city).ok)
  matches(open(disk).value, city)
  assert.equal(books(disk).length, 1)
  disk.setItem(key, '{')
  const restored = open(disk)
  matches(restored.value, active)
  assert.ok(restored.write(previous))
  restored.configure({ still: true })
  disk.setItem('unrelated', 'ok')
  assert.ok(restored.abandon())
  assert.equal(disk.getItem(key), 'null')
  assert.equal(books(disk).length, 0)
  assert.equal(disk.getItem(backup), null)
  assert.equal(disk.getItem(pending), null)
  assert.ok(![...disk.data.values()].join('').includes(marker))
  assert.equal(disk.getItem('unrelated'), 'ok')
  assert.equal(open(disk).value, null)
  assert.deepEqual(open(disk).preferences(), { still: true })
})

await test('主键已提交而备份没来得及轮换时，即使再缺一片也能恢复', () => {
  const { disk, slot, active, previous } = ready()
  const next = step(active, 'wait', 30)
  const write = disk.setItem
  let cut
  disk.setItem = (k, v) => {
    write(k, v)
    if (k === key) cut = new Map(disk.data)
  }
  assert.ok(slot.write(next))
  const interrupted = storage(cut)
  assert.equal(book(interrupted), book(interrupted, backup))
  matches(open(interrupted).value, next)
  assert.notEqual(book(interrupted), book(interrupted, backup))
  const damaged = storage(cut)
  damaged.removeItem(book(damaged))
  const recovered = open(damaged)
  assert.match(recovered.notice, /最近/)
  matches(recovered.value, previous)
  matches(open(damaged).value, previous)
})

await test('两份存档有余量但容不下第三份历史时，仍能更新并保留上一份', () => {
  const { disk, slot, active } = ready()
  const next = step(active, 'wait', 30)
  next.history[0] = { ...next.history[0], text: '车窗外还在下雪。' }
  const occupancy = () => [...disk.data.values()].reduce((n, value) => n + value.length, 0)
  const ceiling = occupancy() + 4096
  const write = disk.setItem
  let failures = 0
  disk.setItem = (k, v) => {
    if (occupancy() - (disk.getItem(k)?.length || 0) + v.length > ceiling) {
      failures++
      throw quota()
    }
    write(k, v)
  }
  assert.ok(slot.write(next), slot.notice)
  assert.ok(failures >= 2)
  assert.equal(slot.notice, '')
  matches(open(disk).value, next)
  disk.setItem(key, '{')
  matches(open(disk).value, active)
})

await test('放弃时清理被打断，下一次打开只保留空槽和偏好', () => {
  const { disk, slot } = ready()
  const remove = disk.removeItem
  disk.removeItem = (k) => {
    if (k.startsWith(prefix)) throw Error('locked')
    remove(k)
  }
  assert.ok(slot.abandon())
  assert.match(slot.notice, /清理/)
  assert.ok(books(disk).length > 0)
  disk.removeItem = remove
  assert.equal(open(disk).value, null)
  assert.equal(books(disk).length, 0)
})

await test('单片读权限暂时丢失时不会回退覆盖主进度', () => {
  const { disk, active } = ready()
  const read = disk.getItem
  const before = new Map(disk.data)
  disk.getItem = (k) => {
    if (k.startsWith(prefix)) throw new DOMException('denied', 'SecurityError')
    return read(k)
  }
  const locked = open(disk)
  assert.match(locked.notice, /无法保存/)
  assert.equal(locked.value, null)
  assert.equal(locked.write(city), false)
  assert.deepEqual(disk.data, before)
  disk.getItem = read
  assert.ok(locked.abandon())
  assert.match(locked.notice, /原有副本/)
  assert.deepEqual(disk.data, before)
  matches(open(disk).value, active)
})

await test('旧长档打开和重复提交时保持原样，跨过分段边界才改写', () => {
  const disk = storage()
  const slot = open(disk)
  const old = late()
  assert.ok(slot.replaceImport(old).ok)
  const exact = new Map(disk.data)
  const reopened = open(disk)
  assert.ok(reopened.value != null)
  assert.ok(reopened.write(reopened.value))
  assert.deepEqual(disk.data, exact)
  const small = late()
  small.history.length = 1535 - small.trail.length - small.l.entries.length
  assert.ok(reopened.write(small))
  assert.equal(books(disk).length, 0)
  const atLimit = structuredClone(small)
  atLimit.history.push({ at: small.t, title: '小雪', text: '地上有一层白。' })
  assert.ok(reopened.write(atLimit))
  assert.equal(books(disk).length, 1)
  matches(open(disk).value, atLimit)
  assert.ok(reopened.write(atLimit, true))
  assert.equal(books(disk).length, 0)
  assert.equal(disk.getItem(backup), null)
})

await test('另一页标记再取消后，即便主键恢复原值，已暂停的窗口仍保留可导出草稿', () => {
  const { disk, slot, active } = ready()
  const other = open(disk)
  const original = disk.getItem(key)
  const marked = step(active, 'mark', 'toilet-0')
  assert.ok(other.write(marked))
  assert.ok(slot.changed({ key }))
  assert.ok(other.write(step(marked, 'mark', '')))
  assert.ok(disk.getItem(key) === original)
  const draft = step(active, 'wait', 30)
  assert.equal(slot.write(draft), false)
  assert.equal(slot.abandon(), false)
  assert.equal(slot.replaceImport(city).ok, false)
  matches(slot.value, draft)
  matches(open(disk).value, active)
})

await test('分段档仍只在文件导入时检查 3 MB 上限', () => {
  const { disk, slot, active } = ready()
  const large = structuredClone(active)
  Object.assign(large.history[0], { text: '雪'.repeat(1000000) })
  assert.ok(slot.write(large))
  const restored = open(disk).value
  matches(restored, large)
  assert.ok(restored != null)
  assert.match(Slot.read(Slot.exportText(restored)).reason, /3 MB/)
})

if (process.argv.includes('--bench'))
  await test('整季写量。各次写入与磁盘占用按值的 UTF-16 单元计', () => {
    const { simulate } = seasonBot
    const disk = storage()
    let maximum = 0,
      written = 0,
      pages = 0,
      previous = '',
      accepted = 0,
      immediate = 0
    const write = disk.setItem
    disk.setItem = (k, v) => {
      write(k, v)
      if (k.startsWith(prefix)) pages++
      written += v.length
      maximum = Math.max(
        maximum,
        [...disk.data.values()].reduce((n, item) => n + item.length, 0)
      )
    }
    const samples: { full: number; actual: number }[] = []
    let slot = open(disk)
    const result = simulate(2030, 'prepared', {
      trace(before, _args, turn) {
        if (turn.error) return
        const initial = written
        assert.ok(slot.write(turn.s), slot.notice)
        assert.equal(slot.notice, '')
        accepted++
        if (before.t === turn.s.t) immediate++
        const full = Slot.exportText(turn.s)
        samples.push({
          full: previous === full ? 0 : previous.length + full.length,
          actual: written - initial,
        })
        previous = full
      },
      onDay(state) {
        slot = open(disk)
        assert.equal(slot.notice, '')
        matches(slot.value, state)
      },
    })
    matches(open(disk).value, result.s)
    assert.ok(slot.value != null)
    assert.equal(slot.value.mode, 'end')
    assert.equal(slot.abandon(), false)
    const amount = (rows: typeof samples) => ({
      full: rows.reduce((n, row) => n + row.full, 0),
      actual: rows.reduce((n, row) => n + row.actual, 0),
    })
    const season = amount(samples)
    const final200 = amount(samples.slice(-200))
    console.log(JSON.stringify({ accepted, immediate, pages, maximum, season, final200 }))
    assert.ok(final200.actual < final200.full / 4)
    assert.ok(season.actual < season.full / 2)
  })

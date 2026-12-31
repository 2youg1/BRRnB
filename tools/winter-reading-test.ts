import { required } from './service.ts'
import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import * as studyService from './study-service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { W, Slot } = runtime
const { Library, Sources } = runtime

const works: Record<string, [string, number, string[]]> = {
  k13: ['给水袋留把椅子', 2, ['热水袋', '暖手宝', '暖贴', '低温烫伤']],
  k14: ['第二只左手套', 3, ['失温', '冻伤', '冻疮']],
  k15: ['玻璃上的鱼', 3, ['结露', '通风', '二氧化碳']],
  k16: ['留在货棚里的点名册', 4, ['排烟', '一氧化碳', '二氧化碳']],
}
const ids = Object.keys(works)
const ui = { row: (go: string) => go, note: (text: string) => text }
const turn = (s: State, ...args: Command) => {
  const result = W.step(s, ...args)
  assert.equal(result.error, undefined, JSON.stringify(args))
  assert.ok(!result.s.failure, result.s.failure)
  assert.ok(W.validSave(result.s))
  return result.s
}
function denied(s: State, id: string, reason: RegExp) {
  const before = structuredClone(s)
  const result = W.step(s, 'read', id)
  assert.ok(result.error != null)
  assert.match(result.error, reason)
  assert.deepEqual(result.events, [])
  assert.deepEqual(result.s, before)
  assert.deepEqual(s, before)
}
function read(s: State, id: string) {
  assert.equal(Library.opening(s), '')
  assert.equal(Library.page(s, id, ui), '先借到这本书。')
  assert.equal(
    Library.model(s, true).rows.some((r) => r.id === id),
    false
  )
  const next = studyService.visit(s, turn, id)
  assert.equal(next.t - s.t, W.H)
  assert.ok(next.pages != null)
  assert.equal(next.pages[id], next.t)
  assert.equal(next.l.cash, s.l.cash)
  assert.equal(Library.has(s, id), false)
  assert.ok(Library.has(next, id))
  return next
}

const start = turn(W.create(2030), 'leave')
denied(start, 'k13', /西山图书馆/u)
const seat = turn(through(turn, turn(start, 'travel', 8)), 'floor', 4)
const shelf = Library.model(seat, false)
assert.equal(shelf.reason, '')
for (const id of ids) {
  const item = shelf.rows.find((r) => r.id === id)
  assert.ok(item != null)
  assert.equal(item.series, '值班室失物簿')
  assert.equal(item.title, works[id][0])
  assert.equal(item.read, false)
  for (const term of works[id][2]) assert.ok(item.text.includes(term), id + ' ' + term)
  const size = required(item.text.match(/\p{Script=Han}/gu)).length
  assert.ok(size >= 220 && size <= 350, id + ' ' + size)
  const refs = Sources.related(id)
  assert.ok(refs.length >= works[id][1])
  for (const ref of refs) {
    assert.equal(new URL(ref.url).protocol, 'https:')
    assert.equal(Sources.catalog.filter((r) => r.url === ref.url).length, 1, ref.url)
  }
}

const edge = structuredClone(seat)
assert.ok(edge.inside != null)
edge.inside.until = edge.t + 59 * 60
assert.ok(W.validSave(edge))
denied(edge, 'k13', /余 59 分钟/u)
edge.inside.until += 60
assert.ok(W.validSave(edge))
assert.equal(read(edge, 'k13').t, edge.inside.until)

const weak = structuredClone(seat)
weak.empty = 47
Object.assign(required(weak.metabolism), { bank: -2400, kcalTrend: 500, delta: -7.7 })
assert.ok(W.validSave(weak))
const lost = studyService.play(weak, 'k13').s
assert.equal(lost.ending, 'hunger')
assert.ok(lost.t > weak.t && lost.t < weak.t + W.H)
assert.equal(Library.has(lost, 'k13'), false)
assert.equal(lost.reading, undefined)

let state = read(seat, 'k13')
denied(state, 'k13', /已经抄/u)
state = read(state, 'k14')
denied(state, 'k15', /余 15 分钟/u)
state = turn(turn(turn(state, 'wait', 60), 'wait', 60), 'floor', 4)
state = read(read(state, 'k15'), 'k16')
state = through(turn, turn(turn(state, 'wait', 60), 'travel', 2))
assert.equal(state.loc, 2)
for (const share of [false, true]) {
  const restored = Slot.decode(Slot.exportText(state, share))
  assert.ok(restored != null)
  assert.deepEqual(restored.pages, state.pages)
  const before = structuredClone(restored)
  const notes = Library.model(restored, true)
  assert.deepEqual(
    notes.rows.map((r) => r.id),
    ids.toReversed()
  )
  for (const { id, read: owned, text } of notes.rows) {
    assert.ok(owned)
    assert.ok(restored != null)
    const html = Library.page(restored, id, ui)
    assert.ok(html.includes('<h3>' + works[id][0] + '</h3>'))
    assert.equal(
      html
        .split('</h3>')[1]
        .split('<footer>')[0]
        .replaceAll(/<\/?p>/gu, ''),
      text
    )
    for (const ref of Sources.related(id)) assert.ok(html.includes('href="' + ref.url + '"'))
    assert.ok(html.endsWith('nav:pages'))
  }
  assert.deepEqual(restored, before)
}
console.log('winter reading', ids.join(' '), 'one hour each, interrupted loan, notebook and save round trips')

import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { jsonCopy as clone, required } from './service.ts'

const { W } = runtime
const { Nightmail: N } = runtime

function run(s: State, ...args: WorldCommand) {
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, r.error)
  assert.ok(W.validSave(clone(r.s)))
  return r.s
}
function deny(s: State, ...args: WorldCommand) {
  const before = clone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error)
  assert.deepEqual(clone(r.s), before)
  assert.deepEqual(clone(s), before)
}

assert.equal(N.total, 100)
assert.equal(N.edition(-1), null)
assert.equal(N.edition(100), null)
const catalog = Array.from({ length: N.total }, (_, id) => [N.edition(id), N.edition(id, 'film')]).flat()
assert.equal(new Set(catalog.map((row) => required(row).text)).size, 200)
assert.equal(new Set(catalog.map((row) => required(row).title)).size, 200)
for (const row of catalog) {
  assert(row != null)
  assert.ok(row.text.includes(row.title))
  assert.ok(row.byline && row.place)
  assert.doesNotMatch(row.text, /三号公寓|[<>]/)
}
for (const [zone] of W.zones) assert.equal(catalog.filter((row) => required(row).place === zone).length, 6)

function fixture(seed: number, d: number, loc = 5) {
  const s = W.create(seed)
  s.mode = 'city'
  s.loc = loc
  s.t = (d - 1) * W.D + 17 * W.H
  s.lastMeal = s.t - W.H
  s.lastRest = s.t - 9 * W.H
  return s
}
const fixed = new Map([
  [1, '第一次写信'],
  [43, '苹果纸'],
  [51, '双份的头一天'],
  [72, '守岁'],
  [85, '春天算半天'],
  [87, '谜底'],
  [100, '雨水来信'],
])
for (const seed of [2030, 7, 21, 2024, 12345]) {
  const seen = new Set(),
    lineup: number[] = []
  for (let d = 1; d <= 100; d++) {
    const s = fixture(seed, d, (d * 13 + seed) % 24)
    s.story = d - 1
    s.played = d - 1
    if (d > 1) s.nightmail = lineup.slice()
    const before = clone(s)
    const letter = N.preview(s, 'read'),
      film = N.preview(s, true)
    assert.equal(letter.id, film.id)
    assert.deepEqual(letter, N.preview(clone(s)))
    assert.deepEqual(film, N.preview(clone(s), 'film'))
    assert.deepEqual(clone(s), before)
    if (fixed.has(d)) assert.equal(letter.title, fixed.get(d))
    if (d === W.forecast(s).coldest) assert.equal(letter.title, '等水开')
    assert.ok(!seen.has(letter.id))
    seen.add(letter.id)
    for (const kind of ['read', 'film']) {
      const branch = clone(s)
      const target = kind === 'film' ? film : letter
      assert.equal(N.play(branch, kind), target.text)
      branch.played = d
      assert.equal(branch.story, d)
      assert.deepEqual(N.preview(clone(branch), kind), target)
      assert.deepEqual(branch.nightmail, [...lineup, letter.id])
    }
    lineup.push(letter.id)
  }
  assert.equal(seen.size, N.total)
}

const sample = fixture(2030, 10)
const at = sample.t
const best = (patch: object) => N.preview({ ...sample, ...patch }).title
assert.equal(best({ odor: 2 }), '连夜买了薄荷')
assert.equal(best({ parcel: { id: 84, until: at + W.D } }), '请本人签收')
assert.equal(best({ sent: { 1: at - 4 * W.H } }), '带回一声谢谢')
assert.equal(best({ door: 4 }), '老毛病')
assert.equal(best({ punches: [{ academy: true, at }] }), '给早班留半壶')
assert.equal(best({ p: { ...sample.p, charge: 245 } }), '尚余一格')
assert.equal(best({ cabin: { bedding: 40 } }), '玻璃上的字')
assert.equal(best({ faces: { 0: [{ at }] } }), '旁听生')
assert.equal(best({ faces: { 8: [{ at }] } }), '代还')
assert.notEqual(best({ faces: { 8: [{ at: at - 4 * W.D }] } }), '代还')
const crossed = { from: 17, to: 5, start: at - W.H, end: at, kind: 'drive' as const, label: '' }
const recent = { ...sample, trail: [crossed], nightmail: [15] }
assert.equal(N.preview(recent).place, W.zones[17][0])
assert.equal(N.preview({ ...recent, trail: [] }).place, W.zones[5][0])
const late = fixture(2030, 92)
assert.ok(!fixed.has(W.day(late)))
assert.ok(![...fixed.values()].includes(N.preview(late).title))

const start = run(run(W.create(2030), 'take', 'jacket'), 'leave')
deny(start, 'listen', 'read')
const standard = run(start, 'subscribe', 'fun', 1)
deny(standard, 'listen', 'film')
const premium = run(standard, 'subscribe', 'fun', 2)
for (const [kind, min, cost, relax, label] of [
  ['read', 30, 95, 45, '林檎来信'],
  ['film', 60, 195, 90, '深夜短片'],
] as const) {
  const legacy = clone(premium)
  legacy.story = 57
  const wanted = N.preview(legacy, kind)
  const after = run(legacy, 'listen', kind)
  assert.equal(after.story, 58)
  assert.deepEqual(after.nightmail, [wanted.id])
  assert.equal(required(after.history.at(-1)).title, label)
  assert.equal(required(after.history.at(-1)).text, wanted.text)
  assert.equal(after.t - legacy.t, min * 60)
  assert.equal(after.relax, relax)
  assert.equal(after.played, W.day(legacy))
  assert.equal(legacy.p.charge - after.p.charge, cost + min / 4)
  assert.equal(legacy.l.cash, after.l.cash)
  assert.deepEqual(N.preview(clone(after), kind), wanted)
  deny(after, 'listen', 'film')
  deny(after, 'listen', 'read')
  deny({ ...legacy, p: { ...legacy.p, charge: 1 } }, 'listen', kind)
}
console.log('Nightmail passed · 100 letters and 100 films · 24 districts · five complete schedules')

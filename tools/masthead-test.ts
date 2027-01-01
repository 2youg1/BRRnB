import type { WorldState as State } from '../src/core'
import { releaseStatus } from '../src/project-links.ts'
import manifest from '../package.json' with { type: 'json' }
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { required } from './service.ts'

assert.equal(releaseStatus('v' + manifest.version).label, '已是最新版')
assert.equal(releaseStatus('v0.0.0').newer, '')
assert.equal(releaseStatus('v999.0.0').newer, 'v999.0.0')
for (const tag of ['v1.2.3-beta', 'v1.2.3<img>', null, {}, 42]) assert.equal(releaseStatus(tag).label, '检查失败')
const { W } = runtime
const { Masthead: M, AtlasArt } = runtime
const ui = {
  act: (go: string, t: string, c: string) => '<button class="' + c + '" data-go="' + go + '">' + t + '</button>',
  I: (k: string) => k,
}
const paths = new Set<string>()
const check = (s: State | undefined | null, expected: string) => {
  const clean = structuredClone(s)
  const a = M.scene(s)
  const html = M.view(s, ui)
  assert.deepEqual(a, M.scene(s))
  assert.deepEqual(clean, s)
  assert.equal(a.key, expected)
  assert.equal(a.name, W.zones[a.loc][0])
  assert.deepEqual(a.coords.map(Number), AtlasArt.places[a.loc])
  assert.equal(a.src, 'art/title' + (expected === 'title' ? '' : '-' + expected) + '.png')
  paths.add(a.src)
  const data = fs.readFileSync(path.join(import.meta.dirname, '../game/', a.src))
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [1672, 941])
  assert.equal((html.match(/class="mh-key/g) || []).length, 3)
  {
    const sign = html.match(/<svg\b[^>]*class="logo"[\s\S]*?<\/svg>/)?.[0] || ''
    assert.match(sign, /aria-label="BRR&amp;B"/)
    assert.match(sign, /role="img"/)
    assert.match(sign, /viewBox="0 0 300 211"/)
    assert.doesNotMatch(sign, /<(script|audio|image|animate|foreignObject|text)\b|undefined|NaN/)
    const nodes = [...sign.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])
    assert.equal(nodes.length, new Set(nodes).size)
    for (const [, target] of sign.matchAll(/(?:href="|url\()#([\w-]+)/g))
      assert.ok(nodes.includes(target), target)
    for (const k of ['brr', 'trim', 'lamps', 'aura', 'vacancy', 'red'])
      assert.ok(sign.includes('class="mh-' + k + '"'))
  }
  for (const link of ['start', 'ice', 'nav:settings']) assert.ok(html.includes('data-go="' + link + '"'))
  assert.equal(html.includes('data-go="continue"'), !!s)
  assert.equal(html.includes('查看结局'), s?.mode === 'end')
  if (s) {
    assert.ok(html.includes(a.date.md) && html.includes(a.time) && html.includes(a.name))
    assert.ok(a.day > 0 && a.day <= 100)
  }
  return a
}
check(undefined, 'title')
check(null, 'title')
check(W.begin(2030), 'arrival')
const s = W.step(W.create(2030), 'leave').s
assert(W.validSave(s))
const day = [
  'arrival',
  'port',
  'alley',
  'neon',
  'rail',
  'rail',
  'port',
  'port',
  'school',
  'alley',
  'rail',
  'neon',
  'rail',
  'port',
  'alley',
  'neon',
  'rail',
  'rail',
  'port',
  'port',
  'school',
  'school',
  'rail',
  'alley',
]
for (const [loc, key] of day.entries()) {
  const here = check({ ...s, loc }, key)
  assert.equal(here.temp, W.weather(s, s.t, loc).temp)
  assert.equal(here.sky, W.weather(s, s.t, loc).sky)
}
check({ ...s, t: 22 * W.H }, 'title')
assert.equal(check({ ...s, loc: 9, t: 22 * W.H }, 'neon').night, true)
const ev: State = {
  ...s,
  garage: { ...runtime.Garage.ensure({ ...s }), type: 'thin', motor: { current: 'm00', checked: {}, sold: [] } },
}
check(ev, 'electric')
check(
  { ...s, retrofit: { lot: 0, power: 0, mode: 'off', ice: 0, lint: 0, at: s.t, installed: { seal: true } } },
  'arrival'
)
check(
  { ...s, retrofit: { lot: 0, power: 0, mode: 'off', ice: 0, lint: 0, at: s.t, installed: { floor: true } } },
  'built'
)
check({ ...s, garage: { ...runtime.Garage.ensure({ ...s }), type: 'none' } }, 'empty')
const frozen = { ...ev, t: (W.forecast(ev).coldest - 1) * W.D + 4 * W.H }
assert(required(check(frozen, 'freeze').temp) <= -30)
check({ ...frozen, garage: { ...runtime.Garage.ensure({ ...s }), type: 'none' } }, 'empty')
const completed: State = { ...s, mode: 'end', t: W.end }
assert.equal(check(completed, 'title').day, 100)
assert.equal(paths.size, 11)
const art = {
  dataset: {},
  style: { setProperty() {}, removeProperty() {} },
  toggleAttribute() {},
  removeAttribute() {},
  setAttribute() {},
}
Object.assign(globalThis, { document: { getElementById: () => art }, Image: class {} })
M.mount(ev, true)
assert.equal(M.current()?.key, 'electric')
M.mount(s, false)
assert.equal(M.current()?.key, 'arrival')
M.clear()
M.clear()
assert(!M.current())
console.log('Masthead passed · 11 plates · 24 districts · weather, vehicle, menu and end state')

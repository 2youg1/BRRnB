'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
for (const name of ['masthead', 'power', 'cargo', 'ledger', 'incidents', 'world', 'atlas-art'])
  require('../game/' + name + '.js')
const { Masthead: M, W, AtlasArt } = globalThis
const ui = { act: (go, t, c) => '<button class="' + c + '" data-go="' + go + '">' + t + '</button>', I: (k) => k }
const paths = new Set()
const check = (s, expected) => {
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
  const data = fs.readFileSync(path.join(__dirname, '../game/', a.src))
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
const ev = { ...s, garage: { type: 'thin', motor: { current: 'm00', checked: {}, sold: [] } } }
check(ev, 'electric')
check({ ...s, retrofit: { installed: { seal: true } } }, 'arrival')
check({ ...s, retrofit: { installed: { floor: true } } }, 'built')
check({ ...s, garage: { type: 'none' } }, 'empty')
const frozen = { ...ev, t: (W.forecast(ev).coldest - 1) * W.D + 4 * W.H }
assert(check(frozen, 'freeze').temp <= -30)
check({ ...frozen, garage: { type: 'none' } }, 'empty')
const completed = { ...s, mode: 'end', t: W.end }
assert.equal(check(completed, 'title').day, 100)
assert.equal(paths.size, 11)
const art = {
  dataset: {},
  style: { setProperty() {}, removeProperty() {} },
  toggleAttribute() {},
  removeAttribute() {},
  setAttribute() {},
}
globalThis.document = { getElementById: () => art }
globalThis.Image = class {}
M.mount(ev, true)
assert.equal(M.current().key, 'electric')
M.mount(s, false)
assert.equal(M.current().key, 'arrival')
M.clear()
M.clear()
assert(!M.current())
console.log('Masthead passed · 11 plates · 24 districts · weather, vehicle, menu and end state')

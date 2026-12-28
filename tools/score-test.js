'use strict'
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const dir = join(__dirname, '..')
const spec = require('../fixtures/score.json')
const meters = require('../fixtures/audio-checks.json')
require('../game/tracks.js')
require('../game/console-deck.js')
const { Tracks } = globalThis
const credits = ConsoleDeck.credits({ I: () => '' })
const listings = [
  ...credits.matchAll(/<details class="cd-track"><summary>(.*?)<\/summary><p>(.*?)<\/p><\/details>/g),
]
const playlist = readFileSync(join(dir, 'game/ost/上南泽.m3u8'), 'utf8').trim().split('\n').slice(2)
const takes = spec.flatMap((r) => (r[2].parts || []).map((p) => p.take))
assert.equal(spec.length, 81)
assert.equal(meters.length, spec.length)
assert.equal(Tracks.length, spec.length)
assert.equal(playlist.length, spec.length * 2)
assert.equal(new Set(Tracks.map((t) => t.station)).size, 10)
assert.equal(new Set(Tracks.map((t) => t.title)).size, spec.length)
assert.equal(new Set(Tracks.map((t) => t.liner)).size, spec.length)
assert.equal(listings.length, spec.length)
assert.doesNotMatch(credits, /<details\b[^>]*\bopen\b/)
assert.equal(new Set(meters.map((c) => c.sha256)).size, spec.length)
assert.equal(new Set(takes).size, takes.length)
assert.equal(takes.length, 56)
const count = (k) => spec.filter((r) => r[2].kind === k).length
assert.deepEqual(
  [count('remaster'), count('keep'), count('new'), spec.filter((r) => r[2].retired).length],
  [30, 15, 36, 5]
)
const total = meters.reduce((sum, c) => sum + c.duration, 0)
assert.ok(total > 4 * 3600)
assert.ok(Tracks.filter((t) => t.duration >= 360).length >= 3)
for (const n of [120, 180, 240, 300, 360]) assert.ok(Tracks.some((t) => Math.abs(t.duration - n) <= 20))
for (const [i, t] of Tracks.entries()) {
  const row = spec[i]
  const m = meters[i]
  assert.equal(t.id, i + 1)
  assert.equal(t.title, row[0])
  assert.equal(t.liner, row[2].liner)
  assert.equal(typeof t.liner, 'string')
  assert.ok(t.liner.trim())
  const line = listings.find(([, heading]) =>
    heading.startsWith('<span>' + String(t.id).padStart(2, '0') + '</span>')
  )
  assert.ok(line, t.title)
  const seconds = Math.round(t.duration)
  const time = [Math.floor(seconds / 60), seconds % 60].map((v) => String(v).padStart(2, '0')).join(':')
  assert.ok(line[1].includes('<b>' + htmlText(t.title) + '</b><time>' + time + '</time>'))
  assert.equal(line[2], htmlText(t.liner))
  assert.equal(t.family, row[2].family)
  assert.equal(t.station, row[2].station)
  assert.equal(t.title, m.title)
  assert.match(t.spectrum, /^[0-9A-F]+$/)
  assert.equal(t.spectrum.length % 7, 0)
  assert.ok(Math.abs(t.spectrum.length / 7 - m.duration * 4) < 1.01)
  assert.equal(t.id, m.index)
  assert.equal(t.src, 'ost/' + m.filename)
  assert.equal(playlist[2 * i + 1], m.filename)
  assert.ok(playlist[2 * i].includes(t.title))
  assert.equal(Number(playlist[2 * i].slice(8).split(',')[0]), m.container_seconds)
  assert.equal(t.duration, m.container_seconds)
  assert.ok(Math.abs(t.duration - m.duration) < 0.08)
  assert.ok(m.peak_db <= -1)
  assert.ok(Math.abs(m.lufs + 18) <= 0.7)
  assert.ok(m.longest_pause <= 3)
  assert.equal(
    createHash('sha256')
      .update(readFileSync(join(dir, 'game', t.src)))
      .digest('hex'),
    m.sha256
  )
  for (const [j, p] of (t.parts || []).entries()) {
    assert.equal(p.title, row[2].parts[j].title)
    assert.ok(p.start < t.duration)
    if (j) assert.ok(p.start > t.parts[j - 1].start + 70)
    else assert.equal(p.start, 0)
  }
}
console.log('OST files verified', Tracks.length, 'tracks', total.toFixed(3), 'seconds')

for (const piece of ['power', 'cargo', 'incidents', 'ledger', 'world']) require(join(dir, 'game', piece + '.js'))
const { W } = globalThis
const handlers = {}
let storage = null
const decks = []
let clock = 0
let timer = null
let failed = false
class Player {
  constructor() {
    this.currentTime = 0
    this.readyState = 0
    this.paused = true
    this.events = {}
    decks.push(this)
  }
  addEventListener(name, fn) {
    this.events[name] = fn
  }
  play() {
    if (failed) return Promise.reject(new Error('decode'))
    this.paused = false
    this.readyState = 1
    this.duration = Tracks.find((t) => t.src === this.src).duration
    this.events.loadedmetadata()
    return Promise.resolve()
  }
  pause() {
    this.paused = true
  }
  end() {
    this.paused = true
    this.currentTime = this.duration
    this.events.ended()
  }
}
globalThis.document = {
  querySelector: () => null,
  addEventListener: (name, fn) => {
    handlers[name] = fn
  },
}
globalThis.window = {
  addEventListener: (name, fn) => {
    handlers[name] = fn
  },
}
globalThis.Audio = Player
globalThis.localStorage = {
  getItem: () => storage,
  setItem: (_key, s) => {
    storage = s
  },
}
globalThis.performance = { now: () => clock }
globalThis.setInterval = (fn) => {
  timer = fn
  return 1
}
globalThis.clearInterval = () => {
  timer = null
}
const click = (radio) => handlers.click({ target: { closest: () => ({ dataset: { radio } }) } })
const wait = async (ms = 4000) => {
  await Promise.resolve()
  await Promise.resolve()
  clock += ms
  timer?.()
  decks.at(-1)?.events.timeupdate()
  await Promise.resolve()
}
function init() {
  const m = require.resolve(join(dir, 'game', 'radio.js'))
  delete require.cache[m]
  require(m)
  return globalThis.Radio
}
function update(w, over = {}) {
  const snapshot = JSON.stringify(w)
  const hour = Math.floor(W.minute(w) / 60)
  Radio.sync({
    world: w,
    hour,
    night: hour >= 19 || hour < 6,
    day: W.day(w),
    area: W.zones[w.loc][0],
    temp: 4,
    weather: '晴',
    ...over,
  })
  assert.equal(JSON.stringify(w), snapshot)
  return Radio.status()
}
const assertSong = (world, n, over) => {
  const s = update(world, over)
  assert.equal(s.id, n, s.program + ' · ' + s.title)
}
async function run() {
  const w = { ...W.create(), mode: 'city' }
  const radio = init()
  assert.equal(decks.length, 0)
  assertSong({ ...w, mode: 'office' }, 52)
  radio.enable(true)
  await wait()
  assert.equal(radio.status().playing, true)
  assert.equal(decks.length, 1)
  assert.equal(decks[0].volume, 0.42)
  assertSong({ ...w, history: [{ title: '十点整' }] }, 3)
  await wait()
  assert.equal(decks.filter((d) => !d.paused).length, 1)
  update({ ...w, journey: { bus: false } })
  await wait(24000)
  assert.equal(radio.status().id, 10)
  await wait()
  assert.equal(decks.filter((d) => !d.paused).length, 1)
  assertSong({ ...w, shift: { academy: true } }, 53, { hour: 21 })
  assertSong({ ...w, shift: { academy: true } }, 56, { hour: 5 })
  assertSong({ ...w, frost: { load: 88 } }, 29)
  await wait()
  assert.equal(decks.filter((d) => !d.paused).length, 1)
  assertSong(w, 65, { temp: -47 })
  await wait()
  assert.equal(decks.filter((d) => !d.paused).length, 1)
  const active = decks.at(-1)
  const id = Tracks[64].parts[1]
  active.currentTime = id.start + 0.5
  assert.ok(radio.status().chapter.includes(id.title))
  assert.ok(radio.render().includes('Ⅱ / ' + id.title))
  click('part-2')
  assert.equal(decks.at(-1).currentTime, Tracks[64].parts[2].start)
  click('part-0')
  assert.equal(decks.at(-1).currentTime, 0)
  assert.equal((radio.render().match(/data-radio="dial-/g) || []).length, 10)
  radio.enable(false)
  assert.ok(decks.every((d) => d.paused))
  assertSong({ ...w, history: [{ title: '车窗内' }] }, 58)
  assertSong({ ...w, journey: { stopped: true } }, 62)
  assertSong({ ...w, bench: { job: { kind: 'trade' } } }, 69)
  assertSong({ ...w, loaded: true }, 16)
  assertSong({ ...w, trail: [{ kind: 'meet' }] }, 73)
  assertSong({ ...w, p: { charge: 45 } }, 31)
  assertSong({ ...w, pressureTable: [{ key: 'lanes', at: w.t, until: w.t + 86400 }] }, 68)
  assertSong({ ...w, journey: {}, pressureTable: [{ key: 'lanes', at: w.t - 30000, until: w.t + 86400 }] }, 68)
  assertSong({ ...w, empty: 14 }, 73)
  assertSong({ ...w, history: [{ title: '洗护单' }] }, 74)
  assertSong({ ...w, t: 98 * 86400 }, 80)
  assertSong({ ...w, rhinitis: { scene: 1 } }, 61)
  assertSong({ ...w, journey: { bus: false } }, 13, { hour: 21, night: true })
  assertSong({ ...w, journey: { bus: false } }, 13, { hour: 4, night: true })
  assertSong({ ...w, vendor: { shift: { q: { k: 'taxi' } } } }, 17, { hour: 18 })
  assertSong({ ...w, vendor: { shift: { q: { k: 'freight' } } } }, 11)
  assertSong({ ...w, vendor: { shift: { q: { k: 'courier' } } } }, 26)
  assertSong({ ...w, vendor: { shift: { q: { k: 'noodles' } } } }, 47)
  assertSong({ ...w, cooking: {} }, 47)
  assertSong({ ...w, vendor: { shift: { q: { k: 'taxi' } } } }, 38, { hour: 21, night: true })
  assertSong({ ...w, history: [{ title: '林檎来信' }] }, 78)
  radio.enable(true)
  await wait(4000)
  update({ ...w, history: [{ title: '深夜短片' }] })
  await wait(18500)
  assert.equal(radio.status().id, 78)
  await wait(1800)
  assert.equal(radio.status().id, 77)
  await wait(2000)
  assert.equal(decks.filter((d) => !d.paused).length, 1)
  const chosen = decks.at(-1)
  radio.setVolume(0)
  assert.equal(chosen.volume, 0)
  radio.setVolume(0.42)
  assert.equal(chosen.volume, 0.42)
  radio.enable(false)
  assert(decks.every((d) => d.paused))
  click('dial-8')
  assertSong({ ...w, empty: 14 }, 69)
  click('mode-2')
  click('track-81')
  radio.enable(true)
  await wait()
  assert.equal(radio.status().id, 81)
  decks.at(-1).end()
  await wait()
  assert.equal(radio.status().id, 1)
  click('prev')
  assert.equal(radio.status().id, 81)
  click('track-45')
  radio.setVolume(0.33)
  await wait()
  decks.at(-1).currentTime = 42
  assertSong({ ...w, mode: 'end', t: 100 * 86400 }, 45)
  assertSong({ ...w, mode: 'end', failure: 'cold' }, 45)
  assert.equal(decks.at(-1).currentTime, 42)
  assert.equal(radio.status().volume, 0.33)
  click('toggle')
  assert.ok(decks.every((d) => d.paused))
  assertSong({ ...w, mode: 'end', t: 100 * 86400 }, 45)
  assert.ok(decks.every((d) => d.paused))
  assertSong(w, 45)
  click('toggle')
  await wait()
  assert.ok(radio.status().playing)
  const original = globalThis.Coda
  globalThis.Coda = { key: (state) => state.cause }
  click('mode-0')
  await wait()
  const prior = radio.status().id
  decks.at(-1).currentTime = 42
  for (const [cause, n] of Object.entries({
    lost: 39,
    frost: 79,
    hunger: 73,
    fatigue: 42,
    health: 75,
    spring: 81,
  })) {
    const ending = { ...w, mode: 'end', failure: cause === 'spring' ? '' : cause, cause, t: 100 * 86400 }
    assertSong(ending, n)
    const saved = JSON.parse(storage)
    assert.equal(saved.id, prior)
    assert.equal(saved.seek, 42)
    assert.equal(saved.volume, 0.33)
    await wait(1530)
    if (cause !== 'spring') assert.ok(decks.every((d) => d.paused || d.volume < 0.001))
    await wait(4700)
    assert.equal(decks.filter((d) => !d.paused).length, 1)
    assert.ok(decks.at(-1).volume > 0 && decks.at(-1).volume < 0.33)
    decks.at(-1).end()
    await wait()
    assertSong(ending, n)
    assert.ok(decks.every((d) => d.paused))
  }
  const theme = {
    paused: true,
    volume: 1,
    muted: false,
    plays: 0,
    play() {
      this.plays++
      this.paused = false
      return Promise.resolve()
    },
    pause() {
      this.paused = true
    },
  }
  radio.title(theme, true)
  await wait(900)
  assert.equal(theme.volume, 0.33 * 0.6)
  radio.title(theme, true)
  assert.equal(theme.plays, 1)
  assert(decks.every((d) => d.paused))
  radio.setVolume(0)
  assert(theme.paused && theme.muted)
  radio.setVolume(0.33)
  radio.title(theme, true)
  radio.title(theme, false)
  await wait(900)
  assert(theme.paused && theme.muted)
  radio.enable(true)
  assert(radio.status().terminal && !radio.status().playing)
  click('toggle')
  await wait()
  assert(radio.status().playing)
  radio.setVolume(0)
  click('track-45')
  assert(decks.at(-1).muted && decks.at(-1).volume === 0)
  radio.setVolume(0.33)
  assertSong({ ...w, mode: 'end', cause: 'health' }, 45)
  assertSong(w, 45)
  await wait()
  decks.at(-1).currentTime = 37
  radio.title(theme, true)
  await wait(900)
  assert(decks.every((d) => d.paused) && !theme.paused)
  update(w)
  radio.enable(true)
  await wait()
  assert(theme.paused && theme.muted)
  assert.equal(decks.at(-1).currentTime, 37)
  click('toggle')
  radio.title(theme, true)
  assert(theme.paused)
  radio.enable(true)
  assert(!radio.status().playing)
  click('toggle')
  await wait()
  assert(radio.status().playing)
  globalThis.Coda = original
  radio.enable(false)
  assert.ok(decks.every((d) => d.paused))
  const next = init()
  assert.equal(next.status().volume, 0.33)
  assert.equal(next.status().id, 45)
  failed = true
  next.enable(true)
  await wait()
  assert.equal(next.status().playing, false)
  assert.ok(next.render().includes('未收到音频信号'))
  failed = false
  click('toggle')
  await wait()
  assert.equal(next.status().playing, true)
  console.log('Radio transitions and recovery passed')
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

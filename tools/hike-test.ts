import { required } from './service.ts'
import { jsonCopy, rawStep, restored } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as transit from './transit-service.ts'
import * as useMotorsService from './motors-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Frost, Garage, Places, Supply, Transit, Venues } = runtime

const { W, Slot } = runtime
const { Hike: H } = runtime

const base = W.step(W.create(2030), 'leave').s
function start(loc = 7, minute = 1140, day = 1) {
  const t = (day - 1) * W.D + minute * 60
  const s = {
    ...structuredClone(base),
    loc,
    t,
    lastMeal: t,
    lastRest: t - 2 * W.H,
    pressureTable: [],
    schedule: [],
    blue: 5,
  }
  Supply.tick(s)
  assert.ok(W.validSave(s))
  return s
}
const action = (s: State, key: string, ...args: (string | number)[]): Command => [
  'hike',
  key,
  [H.ready(s).serial, ...args].join('.'),
]
let count = 0
function step(s: State, ...args: Command) {
  const old = JSON.stringify(s)
  const r = W.step(s, ...args)
  assert.ifError(r.error)
  assert.equal(JSON.stringify(s), old)
  const copy = Slot.decode(JSON.stringify(r.s))
  assert.ok(copy, JSON.stringify([args, r.s.hikeShift]))
  const result = W.step(restored(JSON.parse(old)), ...args)
  assert.deepEqual(jsonCopy(r), jsonCopy(result))
  count++
  return copy
}
const play = (s: State, ...args: [string, ...(string | number)[]]) => step(s, ...action(s, ...args))
function refuse(s: State, ...args: unknown[]) {
  const old = JSON.stringify(s),
    r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.equal(r.s, s)
  assert.equal(JSON.stringify(s), old)
  assert.deepEqual(r.events, [])
  assert.doesNotMatch(r.error, /undefined|Cannot read|not a function/)
}
const move = (s: State, node: number, progress = 100) => play(s, 'move', node, progress)
function shoot(s: State) {
  const u = required(s.hikeShift)
  const dual = required(required(u).lens).length === 5
  const q = H.viewfinder(s, dual ? 4 : required(u).node)
  s = play(s, 'glass', q.x, q.y, q.focus, q.light, ...(dual ? [q.slide] : []))
  const out = play(s, 'snap')
  assert.equal(required(out.hikeShift).proof, s.t)
  assert.equal(out.t - s.t, 45)
  assert.equal(required(required(out.hikeAlbum).at(-1))[0], s.loc)
  refuse(out, ...action(out, 'snap'))
  return play(out, 'lower')
}
const initial = start()
const part = move(initial, 1, 25)
assert.equal(part.t - initial.t, 180)
refuse(part, ...action(part, 'move', 2, 1))
refuse(part, 'hike', 'move', '0.1.25')
refuse(part, 'walk', 'porch')
refuse(part, 'travel', 2)
refuse(part, 'hike', 'leave', '1')
const back = play(move(part, 0, 25), 'leave')
assert.equal(back.t - initial.t, 360)
assert.equal(back.walked, 0)
const high = move(part, 1, 75)
const lens = play(high, 'raise')
const miss = play(lens, 'snap')
assert.equal(required(miss.hikeShift).miss, lens.t)
assert.equal(miss.hikeAlbum, undefined)
const success = shoot(miss)
const tip = move(success, 3)
const complete = play(move(move(tip, 1), 0), 'leave')
assert.equal(complete.t - initial.t, 2790)
assert.equal(complete.walked, W.day(initial))
assert.equal(complete.l.cash, initial.l.cash)
assert.ok(complete.blue < initial.blue)
refuse(complete, 'walk')
refuse(complete, 'walk', 'porch')
const again = play(move(move(move(move(complete, 1), 3), 1), 0), 'leave')
assert.equal(again.blue, complete.blue)
assert.equal(again.walked, complete.walked)
const zones = W.zones.map((_, n) => n).filter((loc) => H.local({ ...initial, loc }))
assert.equal(zones.length, 10)
for (const z of zones) {
  const day = start(z, 730)
  const loop = transit.play(day, 'walk')
  assert.ifError(loop.error)
  assert.equal(loop.s.t - day.t, 2700)
  assert.equal(loop.s.walked, 1)
  assert.equal(required(Venues.site(z, 5)).id, 'hike')
  const exposed = shoot(play(move(day, 1), 'raise'))
  assert.equal(exposed.loc, z)
}
const inspectBroken = (s: State, change: (s: State) => unknown) => {
  const copy = structuredClone(s)
  change(copy)
  assert.equal(Slot.decode(JSON.stringify(copy)), null, String(change))
}
refuse(lens, ...action(lens, 'glass', 0, 0, 35, 1, 0))
refuse(lens, ...action(lens, 'hood'))
refuse(lens, ...action(lens, 'glass', 161, 0, 35, 1))
refuse(lens, 'hike', 'snap', '2.0')
refuse(initial, 'hike', 'move', '0.3.100')
refuse(initial, 'hike', 'move', '0.1.101')
refuse(initial, 'hike', 'move', '0.2.0')
refuse(initial, 'visit', 7, 5)
refuse(initial, 'hike', 'leave', '0')
refuse({ ...initial, loaded: true }, 'hike', 'move', '0.1.100')
refuse({ ...initial, loc: 0 }, 'hike', 'move', '0.1.100')
refuse(high, 'visit', 7, 3)
refuse(high, 'care', 'water')
refuse(high, 'mark', 'site5-7')
refuse(high, 'sleep', 'rough')
assert.equal(required(Places.get('site5-7')).go, 'nav:hike')
assert.equal(required(required(Places.directions(initial, '观景台在哪')).places)[0], 'site5-7')
const refs = shoot(play(tip, 'raise'))
assert.equal(H.references(refs).length, 2)
const dual = play(play(move(refs, 2), 'raise'), 'hood')
const badSlide = play(dual, 'snap')
assert.equal(required(badSlide.hikeAlbum).length, 2)
const album = shoot(badSlide)
assert.deepEqual(
  required(album.hikeAlbum).map((r) => r[1]),
  [1, 3, 4]
)
const one = shoot(play(album, 'raise'))
assert.equal(required(one.hikeAlbum).length, 4)
const two = shoot(play(one, 'raise'))
assert.equal(required(two.hikeAlbum).length, 4)
assert(required(required(two.hikeAlbum).at(-1))[2] > required(required(one.hikeAlbum).at(-1))[2])
const home = play(move(two, 0), 'leave')
assert.equal(home.walked, 1)
assert.ok(JSON.stringify(home.hikeAlbum).length < 200)
inspectBroken(lens, (s: State) => (required(required(s.hikeShift).lens)[2] = 101))
inspectBroken(lens, (s: State) => (required(s.hikeShift).next = 3))
inspectBroken(lens, (s: State) => (required(s.hikeShift).zone = 9))
inspectBroken(part, (s: State) => (required(s.hikeShift).progress = 100))
inspectBroken(part, (s: State) => (required(s.hikeShift).far = true))
inspectBroken(home, (s: State) => (required(s.hikeAlbum)[0][0] = 0))
inspectBroken(home, (s: State) => (required(s.hikeAlbum)[0][2] = s.t))
inspectBroken(home, (s: State) => (required(s.hikeAlbum)[0][3] = 160))
inspectBroken(home, (s: State) => required(s.hikeAlbum).push(required(s.hikeAlbum)[0]))
inspectBroken(home, (s: State) => required(s.hikeAlbum).shift())
inspectBroken(dual, (s: State) => required(s.hikeAlbum).shift())
inspectBroken(dual, (s: State) => (required(required(s.hikeShift).lens)[4] = 100))
const rising = start(7, 1406)
assert.equal(H.air(rising).rise, 5)
const caught = move(rising, 2)
assert.equal(H.air(caught).block, '涨潮')
refuse(caught, ...action(caught, 'move', 3, 100))
refuse(caught, ...action(caught, 'move', 0, 100))
const detour = play(move(move(caught, 1), 0), 'leave')
assert.equal(detour.t - rising.t, 24 * 60)
assert.equal(detour.walked, 0)
const midnight = start(7, 1420)
const cross = transit.play(midnight, 'walk').s
assert.equal(W.day(cross), 2)
assert.equal(cross.walked, 1)
assert.equal(transit.play(cross, 'walk', 'porch').s.walked, 2)
const broke = W.step(W.create(2030, 'start', false, { savings: 0, months: 0 }), 'leave').s
broke.loc = 7
assert.equal(broke.l.cash, 0)
assert.equal(move(broke, 1).l.cash, 0)
const none = useMotorsService.transact(W.step(base, 'garage', 'review', 'sell').s, 'sell')
none.loc = 7
assert.equal(Garage.model(none), 'none')
none.phoneOff = true
none.p.charge = 0
const noGear = shoot(play(move(none, 1), 'raise'))
assert.equal(required(noGear.hikeAlbum).length, 1)
assert.equal(noGear.p.charge, 0)
const old = start()
Transit.stroll(old, 'open', 45)
assert.ok(W.validSave(old))
const classic = transit.play(old, ...transit.command(old)).s
assert.equal(classic.walked, 1)
assert.equal(classic.t - old.t, 2700)
for (const name of ['turn', 'far', 'block', 'porch'])
  assert.equal(required(step(initial, 'walk', name).transitShift).which, name)
const other = start(3)
assert.equal(required(step(other, 'walk').transitShift).which, 'open')
const gale = start(7, 720, 42)
assert.ok(H.air(gale).block)
refuse(gale, ...action(gale, 'move', 2, 100))
const freezing = start(7, 120, 40)
freezing.frost = {
  at: freezing.t,
  load: 59.9,
  numb: 79,
  residual: 0,
  bite: 0,
  seen: false,
  damp: 0,
  flare: 0,
  pernio: 0,
}
const saved = move(freezing, 1)
assert.ok(Frost.canShelter(saved))
assert.equal(saved.hikeShift, undefined)
assert.equal(saved.walked, 0)
assert.ok(saved.t - freezing.t < 720)
const last = start(7, 1439, 100)
const end = move(last, 1)
assert.equal(end.mode, 'end')
assert.equal(end.t, W.end)
assert.equal(end.hikeShift, undefined)
assert.equal(end.walked, 0)
console.log('Hike · ' + zones.length + ' places, ' + count + ' saves and replays verified.')

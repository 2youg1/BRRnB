'use strict'
const assert = require('node:assert/strict')
for (const f of ['cargo', 'power', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + f)
const { Hike: H, W, Slot } = globalThis
const transit = require('./transit-service')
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
const action = (s, key, ...args) => ['hike', key, [H.ready(s).serial, ...args].join('.')]
let count = 0
function step(s, ...args) {
  const old = JSON.stringify(s)
  const r = W.step(s, ...args)
  assert.ifError(r.error)
  assert.equal(JSON.stringify(s), old)
  const copy = Slot.decode(JSON.stringify(r.s))
  assert.ok(copy, JSON.stringify([args, r.s.hikeShift]))
  const result = W.step(W.restore(JSON.parse(old)), ...args)
  assert.deepEqual(JSON.parse(JSON.stringify(r)), JSON.parse(JSON.stringify(result)))
  count++
  return copy
}
const play = (s, ...args) => step(s, ...action(s, ...args))
function refuse(s, ...args) {
  const old = JSON.stringify(s),
    r = W.step(s, ...args)
  assert.ok(r.error, args.join(':'))
  assert.equal(r.s, s)
  assert.equal(JSON.stringify(s), old)
  assert.deepEqual(r.events, [])
  assert.doesNotMatch(r.error, /undefined|Cannot read|not a function/)
}
const move = (s, node, progress = 100) => play(s, 'move', node, progress)
function shoot(s) {
  const u = s.hikeShift
  const q = H.viewfinder(s, u.node)
  s = play(s, 'glass', q.x, q.y, q.focus, q.light)
  const out = play(s, 'snap')
  assert.equal(out.hikeShift.proof, s.t)
  assert.equal(out.t - s.t, 45)
  assert.equal(out.hikeAlbum.at(-1)[0], s.loc)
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
assert.equal(miss.hikeShift.miss, lens.t)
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
const zones = W.zones.map((_, n) => n).filter((loc) => H.local({ loc }))
assert.equal(zones.length, 10)
for (const z of zones) {
  const day = start(z, 730)
  const loop = transit.play(day, 'walk')
  assert.ifError(loop.error)
  assert.equal(loop.s.t - day.t, 2700)
  assert.equal(loop.s.walked, 1)
  assert.equal(Venues.site(z, 5).id, 'hike')
  const exposed = shoot(play(move(day, 1), 'raise'))
  assert.equal(exposed.loc, z)
}
console.log('Hike · ' + zones.length + ' places, ' + count + ' saves and replays verified.')

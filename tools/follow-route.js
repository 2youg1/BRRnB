'use strict'
const { runtime } = require('./game.ts')
const { Camp, Driving, W } = runtime

function next(s, turn) {
  if (s.transitShift) return require('./transit-service.js').command(s)
  if (s.journey?.bus) return ['drive', 'on']
  const q = Driving.observe(s)
  if (q.fog) return ['drive', 'cloth']
  if (q.spray) return ['drive', 'blade']
  if (q.unlit) return ['drive', 'beam']
  const { a } = q
  if (a.bay) {
    if (a.z === q.gate - 1) return ['drive', 'reverse']
    if (a.angle) return ['drive', 'center']
    return ['drive', a.z < 2210 || !a.v ? 'coast' : 'brake']
  }
  if (a.z && !a.v && ['fence', 'kerb', 'bend', 'skid'].includes(q.c.report)) return ['drive', 'reverse']
  const dir =
    q.kind === 'sign'
      ? (turn ?? q.signs.indexOf(q.goal) - 1)
      : q.kind === 'cross'
        ? 0
        : q.blocked === 'left'
          ? 1
          : -1
  const side = dir > 0 ? 'right' : 'left'
  if (dir && q.c.mirror !== side) return ['drive', side === 'left' ? 'lmirror' : 'rmirror']
  if (q.red && a.z < 1540) return ['drive', 'coast']
  if (q.red || q.passing || (dir && q.joining)) return ['drive', 'brake']
  const target = dir * (q.heavy ? 310 : 292) - (dir ? q.wind * (q.ice ? 58 : 36) : 0)
  const dx = target - a.x - a.drift * (q.ice ? 0.43 : 0.18)
  const angle = Math.abs(dx) > 116 ? 2 * Math.sign(dx) : 0
  if (a.angle !== angle) return ['drive', angle > 0 ? 'right' : angle < 0 ? 'left' : 'center']
  const slow = q.ice || q.gust || (dir && q.kind === 'sign')
  const faster = Math.min(48, a.v + (q.heavy ? 14 : 16))
  const close = a.z + 16 * (a.v + faster) >= q.gate
  const corner = dir && q.kind === 'sign' && close && faster > q.bend
  return ['drive', corner || (slow && a.v >= 18) ? 'coast' : 'gas']
}

const pedal = (key) => ['gas', 'coast', 'center'].includes(key)
function guard() {
  let moves = 0,
    strokes = 0
  return ([, key]) => {
    if (pedal(key) ? ++strokes > 48 : ++moves > 45) throw Error('行程未结束')
  }
}
function through(step, s, back = false) {
  const check = guard()
  if (s.forecourtShift) s = require('./forecourt-service.js').finish(s, step)
  if (back) s = step(s, 'drive', 'back')
  while (s.mode === 'city' && (s.transitShift || s.journey || Driving.active(s))) {
    const args = next(s)
    check(args)
    s = step(s, ...args)
  }
  return s
}

function finish(s, back = false) {
  const events = []
  const check = guard()
  for (let i = 0; s.mode === 'city' && (s.transitShift || s.journey || Driving.active(s)); i++) {
    const args = back && i === 0 ? ['drive', 'back'] : next(s)
    check(args)
    const r = W.step(s, ...args)
    if (r.error) return r
    s = r.s
    events.push(...r.events)
  }
  return { s, events }
}

function ride(s, ...args) {
  const haven = require('./shelter-service.js')
  if (haven.handles(s, ...args)) return haven.play(s, ...args)
  const teller = require('./teller-service.js')
  if (teller.handles(s, ...args)) return teller.play(s, ...args)
  if (args[0] === 'care') return require('./waterpost-service.js').play(s, ...args)
  if (args[0] === 'walk') return require('./transit-service.js').play(s, ...args)
  const retail = require('./retail-service.js')
  if (retail.handles(s, ...args)) return retail.play(s, ...args)
  const hotel = require('./hotel-service.js')
  if (hotel.handles(s, ...args)) return hotel.play(s, ...args)
  if (Camp.key(s, ...args)) return require('./camp-driver.js').play(s, ...args)
  const r = require('./forecourt-service.js').step(s, ...args)
  if (r.error || (!r.s.journey && !r.s.transitShift) || r.s.mode !== 'city' || args[0] !== 'travel') return r
  const done = finish(r.s)
  return { ...done, events: [...r.events, ...done.events] }
}
module.exports = Object.assign(ride, { next, finish, through, pedal, guard })

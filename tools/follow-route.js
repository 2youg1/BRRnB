'use strict'

function next(s) {
  if (s.transitShift) return require('./transit-service.js').command(s)
  if (s.journey?.bus) return ['drive', 'on']
  const q = Driving.observe(s)
  if (q.fog) return ['drive', 'cloth']
  if (q.spray) return ['drive', 'blade']
  if (q.unlit) return ['drive', 'beam']
  if (q.caution) return ['drive', 'brake']
  if (q.kind === 'cross') return ['drive', 'ahead']
  const sign = q.kind === 'sign'
  const side = sign
    ? ['left', 'ahead', 'right'][q.signs.indexOf(q.goal)]
    : q.blocked === 'left'
      ? 'right'
      : 'left'
  if (sign && (!q.wide || side === 'ahead')) return ['drive', side]
  if (q.c.mirror !== side) return ['drive', side === 'left' ? 'lmirror' : 'rmirror']
  return ['drive', q.passing ? 'brake' : side]
}

function through(step, s, back = false) {
  if (s.forecourtShift) s = require('./forecourt-service.js').finish(s, step)
  if (back) s = step(s, 'drive', 'back')
  for (let i = 0; s.mode === 'city' && (s.transitShift || s.journey || Driving.active(s)); i++) {
    if (i > 45) throw Error('行程未结束')
    s = step(s, ...next(s))
  }
  return s
}

function finish(s, back = false) {
  const events = []
  for (let i = 0; s.mode === 'city' && (s.transitShift || s.journey || Driving.active(s)); i++) {
    if (i > 45) throw Error('行程未结束')
    const args = back && i === 0 ? ['drive', 'back'] : next(s)
    const r = W.step(s, ...args)
    if (r.error) return r
    s = r.s
    events.push(...r.events)
  }
  return { s, events }
}

function ride(s, ...args) {
  if (args[0] === 'walk') return require('./transit-service.js').play(s, ...args)
  const hotel = require('./hotel-service.js')
  if (hotel.handles(s, ...args)) return hotel.play(s, ...args)
  if (Camp.key(s, ...args)) return require('./camp-driver.js').play(s, ...args)
  const r = require('./forecourt-service.js').step(s, ...args)
  if (r.error || (!r.s.journey && !r.s.transitShift) || r.s.mode !== 'city' || args[0] !== 'travel') return r
  const done = finish(r.s)
  return { ...done, events: [...r.events, ...done.events] }
}
module.exports = Object.assign(ride, { next, finish, through })

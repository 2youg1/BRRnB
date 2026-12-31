'use strict'
const { runtime } = require('./game.ts')
const { Camp, W } = runtime
function gesture(s, kind, minutes) {
  const c = s.campShift
  if (!c) return ['camp', kind, minutes ?? '']
  if (c.stage === 'choose') {
    if (Camp.reason(s) || Camp.current(s)) return ['camp', 'stay']
    const space = Camp.layout(s).bays.find((b) => b.type === 'open')
    return ['camp', 'choose', space.id]
  }
  if (c.stage === 'drive') {
    const q = Camp.track(s)
    if (!q.issue) return ['camp', 'brake']
    const steer = q.mark > 16 || Math.abs(q.car.a) < 0.05 ? 0 : q.car.a > 0 ? -2 : 2
    if (c.steer !== steer) return ['camp', 'steer', steer + 2]
    return ['camp', 'roll', 'back']
  }
  if (c.stage === 'cabin') {
    if (!c.rest) return ['camp', 'bed', W.spread(s.bed) ? 'spread' : 'seat']
    if (!c.head) return ['camp', 'head', s.door >= 3 ? 'front' : 'rear']
  }
  return null
}
function play(s, ...args) {
  const haven = require('./shelter-service.js')
  if (haven.handles(s, ...args)) return haven.play(s, ...args)
  if (args[0] === 'care') return require('./waterpost-service.js').play(s, ...args)
  const mobile = require('./mobile-service.js')
  if (mobile.handles(s, ...args)) return mobile.play(s, ...args)
  const bay = require('./power-bay-service.js')
  if (bay.handles(s, ...args)) return bay.play(s, ...args)
  const kind = Camp.key(s, ...args)
  if (!kind || s.campShift || s.mode !== 'city') return W.step(s, ...args)
  const events = []
  let state = s
  for (let count = 0; count < 24; count++) {
    const input = gesture(state, kind, args[2])
    const r = W.step(state, ...(input || args))
    if (r.error) {
      if (r.s.campShift) return { ...r, s: W.step(r.s, 'camp', 'leave').s }
      return r
    }
    events.push(...r.events)
    if (!input || !r.s.campShift) return { ...r, events }
    state = r.s
  }
  throw Error('Car did not reach the space')
}
module.exports = { play, gesture }

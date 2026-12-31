'use strict'
const { runtime } = require('./game.ts')
const { Workshop } = runtime
module.exports = (s) => {
  const p = s.workshopShift
  if (!p) return ['inspect']
  const q = Workshop.order(s)
  return {
    arrived: ['inspect'],
    sight: ['trace', String(q.slot)],
    review: ['strike', String(q.extra)],
    quote: ['authorize'],
    opened: ['install', String(q.size)],
    installed: ['secure', String(q.slot)],
    repaired: [q.owner ? 'push' : 'verify'],
    snag: ['correct', String(1 - q.slot)],
    pushed: ['verify'],
    checked: ['collect'],
  }[p.phase]
}

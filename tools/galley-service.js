'use strict'
const { runtime } = require('./game.ts')
const { Galley } = runtime
module.exports = function dine(state, key = 'soup') {
  let s = state
  const events = []
  for (const action of ['order', 'cook', 'collect', 'seat', 'eat']) {
    const value =
      action === 'order'
        ? key
        : action === 'collect'
          ? Galley.queue(s.galleyShift)
          : action === 'seat'
            ? Galley.seats(s).find((t) => !t.occupied).key
            : ''
    const result = runtime.W.step(s, 'galley', action, value)
    if (result.error) return { s, events, error: result.error }
    s = result.s
    events.push(...result.events)
    if (s.mode !== 'city') break
  }
  return { s, events }
}

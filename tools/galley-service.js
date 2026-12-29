'use strict'
module.exports = function dine(state, key = 'soup') {
  let s = state
  const events = []
  for (const action of ['order', 'cook', 'collect', 'eat']) {
    const result = globalThis.W.step(s, 'galley', action, action === 'order' ? key : '')
    if (result.error) return { s, events, error: result.error }
    s = result.s
    events.push(...result.events)
    if (s.mode !== 'city') break
  }
  return { s, events }
}

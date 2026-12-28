'use strict'

module.exports = function ride(s, ...args) {
  const r = W.step(s, ...args)
  if (r.error || !r.s.journey || r.s.mode !== 'city' || args[0] !== 'travel') return r
  const done = W.step(r.s, 'drive', 'on')
  return { ...done, events: [...r.events, ...done.events] }
}

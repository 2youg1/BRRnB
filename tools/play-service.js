'use strict'

function done(result) {
  if (result.error) throw Error(result.error)
  return result.s
}
function repair(s, call) {
  if (call) s = done(W.step(s, 'workshop', 'call', call))
  for (const action of ['inspect', 'authorize', 'verify', 'collect']) {
    s = done(W.step(s, 'workshop', action))
    if (s.mode !== 'city') break
  }
  return s
}
exports.repair = repair
exports.dine = (s, key = 'soup') => done(require('./galley-service.js')(s, key))
exports.launder = (s, key) => done(require('./laundry-service.js')(s, key))

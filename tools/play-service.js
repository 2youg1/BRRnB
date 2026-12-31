'use strict'
const { runtime } = require('./game.ts')
const { W } = runtime

function done(result) {
  if (result.error) throw Error(result.error)
  return result.s
}
function repair(s, call) {
  if (call) s = done(W.step(s, 'workshop', 'call', call))
  do {
    if (s.mode !== 'city') break
    s = done(W.step(s, 'workshop', ...require('./workshop-service.js')(s)))
  } while (s.workshopShift)
  return s
}
exports.repair = repair
exports.dine = (s, key = 'soup') => done(require('./galley-service.js')(s, key))
exports.launder = (s, key) => done(require('./laundry-service.js')(s, key))

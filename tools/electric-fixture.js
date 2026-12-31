'use strict'
const { runtime } = require('./game.ts')
const assert = require('node:assert/strict')
const exchange = require('./fleet-service.js')

function electric(s, next) {
  const { Ledger } = runtime
  assert(Ledger.post(s.l, 'audit', '验车备用金', 1000000, s.t))
  return exchange(s, 'm02', next)
}

if (require.main === module) {
  const { W, Slot } = runtime
  function action(s, ...cmd) {
    const r = W.step(s, ...cmd)
    assert.ifError(r.error)
    const state = Slot.read(JSON.stringify(r.s)).state
    assert(state)
    return state
  }
  const s = action(W.create(2030, 'start', false, { savings: 3000, months: 0 }), 'leave')
  process.stdout.write(JSON.stringify(electric(s, action)))
}
module.exports = electric

'use strict'
const assert = require('node:assert/strict')
const { through } = require('./follow-route.js')
const { transact } = require('./motors-service.js')

function electric(s, next) {
  const { Ledger, Garage } = globalThis
  assert(Ledger.post(s.l, 'audit', '验车备用金', 1000000, s.t))
  const signed = next(s, 'garage', 'contact', 'm02')
  const z = Garage.appointment(signed).where
  const there = z === signed.loc ? signed : through(next, next(signed, 'travel', z))
  const checked = transact(there, 'check', 'm02', next)
  const quoted = next(checked, 'garage', 'review', 'buy-m02')
  return transact(quoted, 'buy', 'm02', next)
}

if (require.main === module) {
  for (const file of ['power', 'cargo', 'ledger', 'incidents', 'world', 'slot'])
    require('../game/' + file + '.js')
  const { W, Slot } = globalThis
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

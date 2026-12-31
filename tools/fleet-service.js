'use strict'
const { runtime } = require('./game.ts')
const { Garage, Motorpool } = runtime

const assert = require('node:assert/strict')
const { through } = require('./follow-route.js')
const { transact } = require('./motors-service.js')

function ride(s, z, next) {
  return s.loc === z ? s : through(next, next(s, 'travel', z))
}

function exchange(s, id, next) {
  const signed = next(s, 'garage', 'contact', id)
  const there = ride(signed, Garage.appointment(signed).where, next)
  const checked = transact(there, 'check', id, next)
  const quoted = next(checked, 'garage', 'review', 'buy-' + id)
  const after = transact(quoted, 'buy', id, next)
  assert.equal(Motorpool.current(after), id)
  return after
}

if (require.main === module) {
  const { W, Slot } = runtime
  const next = (s, ...cmd) => {
    const r = W.step(s, ...cmd)
    assert(!r.error, cmd.join(' ') + ' ' + r.error)
    const saved = Slot.read(JSON.stringify(r.s)).state
    assert(saved)
    return saved
  }
  const home = next(W.create(2030), 'leave')
  const replace = (s, id) => ride(exchange(s, id, next), 0, next)
  const m02 = replace(home, 'm02')
  const m13 = replace(m02, 'm13')
  const m17 = replace(m02, 'm17')
  const dock = ride(exchange(home, 'm17', next), 6, next)
  process.stdout.write(JSON.stringify({ home, m02, m13, m17, dock }))
}
module.exports = exchange

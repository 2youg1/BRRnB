'use strict'
const assert = require('node:assert/strict')
for (const id of ['cargo', 'power', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + id + '.js')
const { W, Slot, Hydration, Venues } = globalThis
function fresh(loc, hour) {
  const s = W.step(W.create(2030), 'leave').s
  const t = hour * W.H
  s.hydration.urge = 99
  return { ...s, t, loc, lastMeal: t, lastRest: t - 5 * W.H }
}
function done(s, ...args) {
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, args.join(' ') + ' ' + r.error)
  const { state, reason } = Slot.read(JSON.stringify(r.s))
  assert.ok(state, reason)
  return state
}
const jobs = [
  [0, 10, 'workshop', 'wheel', 'probe', '0'],
  [1, 12, 'galley', '', 'lay', 'left.eel~950'],
  [2, 11, 'laundry', 'sock', 'turn', 'l'],
  [2, 18, 'bar', '', 'gauge', 'gin.5'],
]
for (const [loc, at, venue, id, command, value] of jobs) {
  const start = fresh(loc, at)
  const shift = done(start, venue, 'take', id)
  assert.equal(Venues.active(shift), venue)
  assert.ok(shift.parking.employer.endsWith('/' + venue))
  assert.ok(Hydration.urge(shift) >= 99)
  assert.ok(Hydration.urge(done(shift, venue, 'quit')) >= 99)
  const before = structuredClone(shift)
  for (const [, , other, ticket] of jobs) {
    if (other === venue) continue
    const r = W.step(shift, other, 'take', ticket)
    assert.ok(r.error)
    assert.equal(r.s, shift)
    assert.deepEqual(shift, before)
    assert.equal(W.validSave({ ...shift, [other + 'Shift']: shift[venue + 'Shift'] }), false)
  }
  const working = done(shift, venue, command, value)
  assert.equal(Hydration.urge(working), 0)
  assert.equal(working.l.cash, start.l.cash)
  assert.equal(Venues.active(done(working, venue, 'quit')), undefined)
}
for (const [s, venue, action, key] of [
  [{ ...fresh(0, 10), door: 3 }, 'workshop', 'inspect', ''],
  [fresh(1, 12), 'galley', 'order', 'soup'],
  [{ ...fresh(2, 11), odor: 2 }, 'laundry', 'use', 'van'],
  [fresh(2, 18), 'bar', 'soft', ''],
]) {
  const guest = done(s, venue, action, key)
  assert.equal(guest.workMinutes, s.workMinutes)
  assert.ok(Hydration.urge(guest) >= 99)
  assert.equal(guest.parking.employer, s.parking?.employer)
}
console.log('四处短工的工间如厕、顾客与雇员车位、开工即退出和跨店占用校验通过')

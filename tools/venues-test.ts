import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { W, Slot } = runtime
const { Hydration, Venues } = runtime
function fresh(loc: number, hour: number): State {
  const s = W.step(W.create(2030), 'leave').s
  const t = hour * W.H
  assert.ok(s.hydration != null)
  s.hydration.urge = 99
  return { ...s, t, loc, lastMeal: t, lastRest: t - 5 * W.H }
}
function done(s: State, ...args: Command) {
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  const { state, reason } = Slot.read(JSON.stringify(r.s))
  assert.ok(state, reason)
  return state
}
const jobs = [
  [0, 10, 'workshop', 'wheel', 'pad', '0'],
  [1, 12, 'galley', '', 'cut', 'eel~950'],
  [2, 11, 'laundry', 'sock', 'turn', 'l'],
  [2, 18, 'bar', '', 'gauge', 'gin.5'],
] as const
for (const [loc, at, venue, id, command, value] of jobs) {
  const start = fresh(loc, at)
  const shift = done(start, venue, 'take', id)
  assert.equal(Venues.active(shift), venue)
  assert.ok(shift.parking != null)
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
    assert.equal(W.validSave({ ...shift, [other + 'Shift']: shift[`${venue}Shift` as const] }), false)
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
] as const) {
  const guest = done(s, venue, action, key)
  assert.equal(guest.workMinutes, s.workMinutes)
  assert.ok(Hydration.urge(guest) >= 99)
  assert.ok(guest.parking != null)
  assert.equal(guest.parking.employer, s.parking?.employer)
}
console.log('四处短工的工间如厕、顾客与雇员车位、开工即退出和跨店占用校验通过')

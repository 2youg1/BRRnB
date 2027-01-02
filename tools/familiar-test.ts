import assert from 'node:assert/strict'
import type { WorldState, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import ride from './follow-route.ts'
import { gesture } from './camp-driver.ts'
import * as TransitService from './transit-service.ts'
import { required } from './service.ts'

const { W, Slot, Driving, Camp, Transit } = runtime
const start = W.step(W.create(2030, 'easy'), 'leave').s
const base = { ...start, t: 10 * W.H, lastMeal: 10 * W.H, lastRest: 3 * W.H }
function step(s: WorldState, ...args: WorldCommand) {
  const before = JSON.stringify(s)
  const result = W.step(s, ...args)
  assert.ifError(result.error)
  assert.equal(JSON.stringify(s), before)
  assert.deepEqual(Slot.decode(JSON.stringify(result.s)), JSON.parse(JSON.stringify(result.s)))
  return result.s
}
function deny(s: WorldState, ...args: WorldCommand) {
  const result = W.step(s, ...args)
  assert.ok(result.error)
  assert.equal(result.s, s)
  assert.deepEqual(result.events, [])
}
function travel(s: WorldState, to: number) {
  const result = ride(s, 'travel', to)
  assert.ifError(result.error)
  assert.equal(result.s.loc, to)
  return result.s
}
const first = step(base, 'travel', 2)
deny(first, 'drive', 'steady')
const there = ride.finish(first).s
const back = travel(there, 0)
let again = step(back, 'travel', 2)
deny(again, 'drive', 'steady')
for (let i = 0; !Driving.steady(again); i++) {
  assert(i < 30)
  again = step(again, ...ride.next(again))
}
const before = required(again.journey?.cab).step
assert.equal(Driving.observe(again).kind, 'cross')
assert.equal(Driving.observe(again).red, false)
const fogged = structuredClone(again)
required(fogged.cabin).water = 100
Object.assign(required(fogged.journey?.cab), { cloth: false, demist: 0 })
assert(Driving.observe(fogged).obscured)
deny(fogged, 'drive', 'steady')
const quick = step(again, 'drive', 'steady')
let manual = again
for (let i = 0; Driving.steady(manual) && manual.journey?.cab?.step === before; i++) {
  assert(i < 8)
  manual = step(manual, 'drive', 'coast')
}
for (const field of ['t', 'loc', 'tank', 'garage', 'journey', 'travelMinutes', 'l'] as const)
  assert.deepEqual(quick[field], manual[field], field)
assert.ok(quick.t > again.t)
const finish = ride.finish(quick)
assert(!('error' in finish), '完成熟路后能够抵达')
assert.equal(finish.s.loc, 2)

const firstWalk = step(base, 'walk', 'turn')
deny(firstWalk, 'transit', 'familiar', '0')
const wandered = TransitService.play(base, 'walk', 'turn')
assert.ifError(wandered.error)
const familiar = step(wandered.s, 'walk', 'far')
assert(Transit.familiar(familiar))
deny(familiar, 'transit', 'familiar', '999')
const walked = step(familiar, 'transit', 'familiar', '0')
let along = familiar
while (along.transitShift && Transit.familiar(along)) {
  const c = Transit.crossing(along)
  along = step(along, 'transit', 'step', c.direct + '-' + along.transitShift.serial)
}
assert.deepEqual(walked.transitShift, along.transitShift)
assert.equal(walked.t, along.t)
assert.equal(walked.l.cash, along.l.cash)
assert.ok(walked.transitShift && walked.transitShift.foot?.step === 2)
assert.equal(Transit.familiar(walked), false)
deny(walked, 'transit', 'familiar', String(walked.transitShift.serial))

let parking = step(base, 'camp', 'permit')
const spot = required(Camp.layout(parking).bays.find((b) => b.type === 'open')).id
parking = step(parking, 'camp', 'choose', spot)
deny(parking, 'camp', 'repeat')
function reverse(s: WorldState) {
  for (let i = 0; s.campShift?.stage === 'drive'; i++) {
    assert(i < 30)
    s = step(s, ...required(gesture(s, 'permit')))
  }
  return s
}
const parked = reverse(parking)
assert.equal(parked.campMemory?.length, 1)
assert.equal(parked.campShift?.stage, 'slip')
const gone = travel(travel(step(parked, 'camp', 'leave'), 1), 0)
const bay = step(step(gone, 'camp', 'permit'), 'camp', 'choose', spot)
assert(Camp.known(bay))
const freezing = { ...bay, t: W.create(2030, 'ice').t, scenario: 'ice' as const }
assert(W.weather(freezing).storm)
deny(freezing, 'camp', 'repeat')
const repeat = step(bay, 'camp', 'repeat')
const ordinary = reverse(bay)
assert.deepEqual(repeat.campShift, ordinary.campShift)
assert.deepEqual(repeat.campMemory, ordinary.campMemory)
assert.equal(repeat.t, ordinary.t)
assert.equal(repeat.l.cash, ordinary.l.cash)
assert.deepEqual(repeat.tank, ordinary.tank)
const ticket = step(repeat, 'permit')
assert.equal(ticket.l.cash, step(ordinary, 'permit').l.cash)
const old = structuredClone(bay)
delete old.campMemory
assert(W.validSave(old))
deny(old, 'camp', 'repeat')
const damaged = structuredClone(bay)
required(damaged.campMemory)[0].moves = [0]
assert(!W.validSave(damaged))
const newLayout = structuredClone(bay)
required(newLayout.campMemory)[0].site = 0
assert(W.validSave(newLayout))
deny(newLayout, 'camp', 'repeat')

console.log('熟路驾驶、过街与泊车保留时间、油耗、票据与新路况；拒绝和旧档通过。')

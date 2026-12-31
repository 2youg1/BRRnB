import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { command } from './hawker-service.ts'
const { Pantry, Provisions, Stalls, Supply } = runtime

const { W, Slot } = runtime

const start = W.step(W.create(2030), 'leave').s
function basket(z: number, full: boolean) {
  const s = structuredClone(start)
  s.loc = z
  s.t += W.D
  s.t = W.D + Stalls.local(s).start * 60 + 60
  s.lastRest = s.t - 4 * W.H
  s.lastMeal = s.t - 2 * W.H
  Supply.tick(s)
  Pantry.add(s, 51)
  for (const id of full ? ['f03', 'v79'] : ['f01', 'n07']) Provisions.receive(s, required(Provisions.item(id)), 1)
  assert.equal(Provisions.capacity(s) - Provisions.payload(s), full ? 416 : 417)
  assert(W.validSave(s))
  return s
}
for (let z = 0; z < 24; z++) {
  const full = basket(z, true)
  const before = structuredClone(full)
  const id = Stalls.local(full).id
  assert.match(Stalls.menu(full).half[3], /腾出 1 克/)
  const refused = W.step(full, ...command(full, 'half', id))
  assert.match(required(refused.error), /腾出 1 克/)
  assert.equal(refused.s, full)
  assert.deepEqual(refused.events, [])
  assert.deepEqual(full, before)
  const room = basket(z, false)
  const [, cost, minutes, reason] = Stalls.menu(room).half
  assert(!reason)
  let active = room
  for (const turn of ['order', 'sleeve', 'wrap', 'collect']) {
    const args = command(active, 'half', id)
    assert.equal(args[1], turn)
    const result = W.step(active, ...args)
    assert.ifError(result.error)
    active = required(Slot.decode(Slot.exportText(result.s)))
    assert(active)
    assert.equal(active.l.cash, room.l.cash - 100 * cost)
  }
  assert(!active.hawkerShift)
  assert.equal(active.meals, room.meals + 1)
  assert.equal(active.t, room.t + minutes * 60)
  assert.equal(Provisions.payload(active), Provisions.capacity(active))
  assert.match(Stalls.menu(active).half[3], /腾出 417 克/)
}
console.log('24 处摊车 · 差一克拒收货款，刚好一盒可撕封、捆扎、读档和交接')

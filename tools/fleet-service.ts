import type { WorldState } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { through } from './follow-route.ts'
import type { Step } from './service'
import { transact } from './motors-service.ts'
const { W, Slot, Garage, Motorpool } = runtime
function ride(s: WorldState, z: number, next: Step) {
  return s.loc === z ? s : through(next, next(s, 'travel', z))
}

export default function exchange(s: WorldState, id: string, next: Step) {
  const signed = next(s, 'garage', 'contact', id)
  const appointment = Garage.appointment(signed)
  assert(appointment)
  const there = ride(signed, appointment.where, next)
  const checked = transact(there, 'check', id, next)
  const quoted = next(checked, 'garage', 'review', 'buy-' + id)
  const after = transact(quoted, 'buy', id, next)
  assert.equal(Motorpool.current(after), id)
  return after
}

if (import.meta.main) {
  const next: Step = (s, ...cmd) => {
    const r = W.step(s, ...cmd)
    assert(!r.error, JSON.stringify(cmd) + ' ' + r.error)
    const saved = Slot.read(JSON.stringify(r.s)).state
    assert(saved)
    return saved
  }
  const home = next(W.create(2030), 'leave')
  const replace = (s: WorldState, id: string) => ride(exchange(s, id, next), 0, next)
  const m02 = replace(home, 'm02')
  const m13 = replace(m02, 'm13')
  const m17 = replace(m02, 'm17')
  const dock = ride(exchange(home, 'm17', next), 6, next)
  process.stdout.write(JSON.stringify({ home, m02, m13, m17, dock }))
}

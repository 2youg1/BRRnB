import type { WorldCommand, WorldState } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import exchange from './fleet-service.ts'
import type { Step } from './service'
const { W, Slot, Ledger } = runtime
export default function electric(s: WorldState, next: Step) {
  assert(Ledger.post(s.l, 'audit', '验车备用金', 1000000, s.t))
  return exchange(s, 'm02', next)
}

if (import.meta.main) {
  function action(s: WorldState, ...cmd: WorldCommand) {
    const r = W.step(s, ...cmd)
    assert.ifError(r.error)
    const state = Slot.read(JSON.stringify(r.s)).state
    assert(state)
    return state
  }
  const s = action(W.create(2030, 'start', false, { savings: 3000, months: 0 }), 'leave')
  process.stdout.write(JSON.stringify(electric(s, action)))
}

import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { type Step, required } from './service.ts'
import { runtime } from './game.ts'
const { Grocer, Pickup, Platform } = runtime
const ticket = (s: State, q: Parameters<typeof Platform.ticket>[1]) => Platform.ticket(s, q, Pickup.plate(s.loc))
const meal = (s: State, items: Record<string, number>, express = false) =>
  ticket(s, Platform.basket(s, items, express))
const mart = (s: State, items: Record<string, number>, express = false, coupon = false) =>
  ticket(s, Grocer.basket(s, 'online', items, coupon, express))
function command(s: State, id = 1): Command {
  const q = required(Platform.orders(s).find((o) => o.id === id))
  const go = (a: string, b: string | number = id): Command => ['pickup', a, String(b)]
  if (!s.pickupShift) return go('open', id + '.' + q.slot)
  if (s.pickupShift.stage === 'open') return go('pull')
  if (q.checked === undefined) return go('tear')
  if (Pickup.covered(q)) return go('lift')
  return q.checked === q.lines.length ? go('sign') : go('pack', id + '.' + q.lines[q.checked].id)
}
function visit(s: State, step: Step, id = 1) {
  for (let n = 0; n < 30; n++) {
    s = step(s, ...command(s, id))
    if (s.mode !== 'city' || !s.pickupShift) return s
  }
  throw new Error('自提柜未能收尾')
}
export { ticket, meal, mart, command, visit }

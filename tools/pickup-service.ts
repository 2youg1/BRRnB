import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { type TryStep, required } from './service.ts'
import { runtime } from './game.ts'
const { Grocer, Pickup, Platform } = runtime
type Cart = ReturnType<typeof Platform.basket> | ReturnType<typeof Grocer.basket>
function ticket(s: State, q: Cart) {
  if (!('delivery' in q)) throw Error(q.reason || '没有送达信息')
  return Platform.ticket(s, q, Pickup.plate(s.loc))
}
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
function visit(s: State, step: TryStep, id = 1) {
  for (let n = 0; n < 30; n++) {
    const next = step(s, ...command(s, id))
    if (!next) return next
    s = next
    if (s.mode !== 'city' || !s.pickupShift) return s
  }
  throw new Error('自提柜未能收尾')
}
export { ticket, meal, mart, command, visit }

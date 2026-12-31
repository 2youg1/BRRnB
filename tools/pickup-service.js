'use strict'
const { runtime } = require('./game.ts')
const { Grocer, Pickup, Platform } = runtime
const ticket = (s, q) => Platform.ticket(s, q, Pickup.plate(s.loc))
const meal = (s, items, express = false) => ticket(s, Platform.basket(s, items, express))
const mart = (s, items, express = false, coupon = false) =>
  ticket(s, Grocer.basket(s, 'online', items, coupon, express))
function command(s, id = 1) {
  const q = Platform.orders(s).find((o) => o.id === id)
  const go = (a, b = id) => ['pickup', a, String(b)]
  if (!s.pickupShift) return go('open', id + '.' + q.slot)
  if (s.pickupShift.stage === 'open') return go('pull')
  if (q.checked === undefined) return go('tear')
  if (Pickup.covered(q)) return go('lift')
  return q.checked === q.lines.length ? go('sign') : go('pack', id + '.' + q.lines[q.checked].id)
}
function visit(s, step, id = 1) {
  for (let n = 0; n < 30; n++) {
    s = step(s, ...command(s, id))
    if (!s || s.mode !== 'city' || !s.pickupShift) return s
  }
  throw new Error('自提柜未能收尾')
}
module.exports = { ticket, meal, mart, command, visit }

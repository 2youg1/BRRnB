import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { type TryStep, playVisit } from './service.ts'
import * as produce from './produce-service.ts'
import { runtime } from './game.ts'
const { Retail, W } = runtime
function handles(_s: State, ...[cmd, a, b]: Command) {
  return (
    (cmd === 'buy' && b !== 'online') ||
    (cmd === 'grocer' && ['shop', 'mart'].includes(a)) ||
    (cmd === 'pantry' && ['box', 'bag'].includes(a))
  )
}
function plan(...[cmd, a, b]: Command): { store: string; items: Record<string, number>; coupon?: boolean } {
  return cmd === 'grocer'
    ? { store: a, ...b }
    : { store: 'depot', items: { [cmd === 'buy' ? a : a === 'bag' ? 'coldbag' : 'drybox']: 1 } }
}
const go = (a: string, b: string | number = ''): Command => ['retail', a, String(b)]
function command(s: State, order: ReturnType<typeof plan>): Command {
  const p = s.retailShift
  if (!p) return go('door', order.store)
  if (p.stage === 'door') return go('take', 'wheel')
  if (p.stage === 'receipt') return go('leave')
  if (p.stage === 'queue') {
    const lane = Retail.queues(s).findIndex((l) => l.delay === 0)
    return go('join', lane)
  }
  if (p.stage === 'till') {
    if (order.coupon && !p.coupon) return go('coupon')
    if (Retail.full(p)) return go('pay', Retail.quote(s).total)
    if (p.held < 0) {
      const pending = p.items
        .map((l, i) => ({ i, ...Retail.classify(l.id) }))
        .filter((v) => Retail.packed(p, v.i) < 0)
      return go('lift', (pending.find((v) => v.heavy) || pending[0]).i)
    }
    const line = p.items[p.held]
    if (p.read) return go('bag', Retail.classify(line.id).cold ? 1 : 0)
    if (Retail.reverse(line) !== p.flip) return go('turn')
    return go('scan')
  }
  const id = Object.keys(order.items).find((k) => order.items[k] > (p.items.find((l) => l.id === k)?.qty || 0))
  if (!id) return go('queue')
  const rack = Retail.rackOf(s, id)
  if (p.stage === 'floor') return go('go', rack)
  if (p.rack !== rack) return go('back')
  return go('pick', id)
}
function visit(s: State, step: TryStep, ...args: Command) {
  const order = plan(...args)
  for (let i = 0; i < 200; i++) {
    const action = command(s, order)
    const after = step(s, ...action)
    if (!after) return after
    s = after
    if (s.mode !== 'city' || !s.retailShift || (s.retailShift.stage === 'door' && action[1] !== 'door')) return s
  }
  throw Error('门店购物未能收尾')
}
function play(s: State, ...args: Command) {
  if (produce.handles(s, ...args)) return produce.play(s, ...args)
  if (!handles(s, ...args) || s.retailShift) return W.step(s, ...args)
  return playVisit((step) => visit(s, step, ...args))
}
export { handles, plan, command, play, visit }

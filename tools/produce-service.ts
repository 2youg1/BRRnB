import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { type TryStep, playVisit, required } from './service.ts'
import { runtime } from './game.ts'
const { Produce, Provisions, W } = runtime

const handles = (_s: State, ...[cmd, a]: Command) =>
  (cmd === 'grocer' && a === 'market') || (cmd === 'pantry' && a === 'buy')
function plan(...[cmd, , b]: Command) {
  if (cmd === 'grocer') return { key: 'market', ...b }
  if (cmd !== 'pantry' || b == null) throw Error('请选择食材')
  return { key: String(b), items: {}, coupon: false }
}
const go = (a: string, b: string | number = ''): Command => ['produce', a, String(b)]
function command(s: State, order: ReturnType<typeof plan>): Command {
  const p = s.produceShift
  if (!p) return go('enter', order.key)
  if (p.stage === 'paid') return go('leave')
  if (p.stage === 'pack') {
    if (p.side && !p.lines.length) return go('side', order.key)
    if (p.held >= 0) {
      const i = p.side ? 0 : Number(Produce.wet(required(Provisions.item(p.lines[p.held].id))))
      if (Produce.fit(p, p.held, i) && !p.lined[i]) return go('line', i)
      return go('bag', i)
    }
    const pending = p.lines.map((l, i) => ({ l, i })).filter(({ i }) => Produce.packed(p, i) === -1)
    if (pending.length) {
      const first =
        pending.find(({ l }) => Produce.bulk(l) && !Produce.fragile(required(Provisions.item(l.id)))) ||
        pending[0]
      return go('hold', first.i)
    }
    const tie = p.bags.findIndex((b, i) => b.length && !p.tied[i])
    if (tie >= 0) return go('tie', tie)
    if (order.coupon && !p.coupon) return go('coupon')
    return go('pay', Produce.quote(s).total)
  }
  if (p.stage === 'beam') {
    const b = required(p.beam)
    const m = Produce.beam(s)
    if (b.qty !== order.items[b.id]) return go('qty', b.qty + 1)
    if (b.sample < 0) return go('pick', 0)
    if (!(b.turned & (1 << b.sample))) return go('flip')
    if (required(m.item).mark && b.sample < 2) return go('pick', b.sample + 1)
    if (!b.tared) return go('zero')
    if (!b.pan) return go('pan')
    if (b.poise !== m.position) return go('slide', m.position)
    if (m.balance) return go(m.balance > 0 ? 'less' : 'more')
    return go('tag')
  }
  const id = Object.keys(order.items).find((k) => !p.lines.some((v) => v.id === k))
  if (!id) return go('pack')
  const rack = Produce.find(s, id)
  if (p.stage === 'lane') return go('stall', rack)
  return p.rack === rack ? go('lot', id) : go('back')
}
function visit(s: State, step: TryStep, ...args: Command) {
  const order = plan(...args)
  for (let i = 0; i < 630; i++) {
    const input = command(s, order)
    const after = step(s, ...input)
    if (!after) return after
    s = after
    if (
      s.mode !== 'city' ||
      !s.produceShift ||
      (!s.produceShift.side && s.produceShift.stage !== 'paid' && !Produce.shop(s)?.open && input[1] !== 'enter')
    )
      return s
  }
  throw Error('市场里没能收好菜篮')
}
function play(s: State, ...args: Command) {
  if (!handles(s, ...args) || s.produceShift) return W.step(s, ...args)
  return playVisit((step) => visit(s, step, ...args))
}
export { handles, plan, command, play, visit }

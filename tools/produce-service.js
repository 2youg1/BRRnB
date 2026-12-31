'use strict'
const { runtime } = require('./game.ts')
const { Produce, Provisions, W } = runtime

const handles = (_s, cmd, a) => (cmd === 'grocer' && a === 'market') || (cmd === 'pantry' && a === 'buy')
const plan = (cmd, _a, b) => (cmd === 'grocer' ? { key: 'market', ...b } : { key: b })
const go = (a, b = '') => ['produce', a, String(b)]
function command(s, order) {
  const p = s.produceShift
  if (!p) return go('enter', order.key)
  if (p.stage === 'paid') return go('leave')
  if (p.stage === 'pack') {
    if (p.side && !p.lines.length) return go('side', order.key)
    if (p.held >= 0) {
      const i = p.side ? 0 : Number(Produce.wet(Provisions.item(p.lines[p.held].id)))
      if (Produce.fit(p, p.held, i) && !p.lined[i]) return go('line', i)
      return go('bag', i)
    }
    const pending = p.lines.map((l, i) => ({ l, i })).filter(({ i }) => Produce.packed(p, i) === -1)
    if (pending.length) {
      const first =
        pending.find(({ l }) => Produce.bulk(l) && !Produce.fragile(Provisions.item(l.id))) || pending[0]
      return go('hold', first.i)
    }
    const tie = p.bags.findIndex((b, i) => b.length && !p.tied[i])
    if (tie >= 0) return go('tie', tie)
    if (order.coupon && !p.coupon) return go('coupon')
    return go('pay', Produce.quote(s).total)
  }
  if (p.stage === 'beam') {
    const b = p.beam
    const m = Produce.beam(s)
    if (b.qty !== order.items[b.id]) return go('qty', b.qty + 1)
    if (b.sample < 0) return go('pick', 0)
    if (!(b.turned & (1 << b.sample))) return go('flip')
    if (m.item.mark && b.sample < 2) return go('pick', b.sample + 1)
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
function visit(s, step, ...args) {
  const order = plan(...args)
  for (let i = 0; i < 630; i++) {
    const input = command(s, order)
    s = step(s, ...input)
    if (
      !s ||
      s.mode !== 'city' ||
      !s.produceShift ||
      (!s.produceShift.side && s.produceShift.stage !== 'paid' && !Produce.shop(s).open && input[1] !== 'enter')
    )
      return s
  }
  throw Error('市场里没能收好菜篮')
}
function play(s, ...args) {
  if (!handles(s, ...args) || s.produceShift) return W.step(s, ...args)
  const events = []
  let result
  visit(
    s,
    (before, ...input) => {
      result = W.step(before, ...input)
      events.push(...result.events)
      return result.error ? null : result.s
    },
    ...args
  )
  return { ...result, events }
}
module.exports = { handles, plan, command, play, visit }

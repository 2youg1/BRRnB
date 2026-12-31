'use strict'
const { runtime } = require('./game.ts')
const { PowerBay, W } = runtime

function handles(s, k, a) {
  return (
    !s.retrofitShift &&
    ((k === 'energy' && a === 'cabin') ||
      (k === 'air' && a === 'fit') ||
      (k === 'retrofit' && !['night', 'off', 'auto', 'pick'].includes(a)))
  )
}
function open(k, a) {
  return k === 'retrofit' ? ['retrofit', 'pick', a] : [k, a]
}
function path(s, p) {
  const size = PowerBay.wiring(s, p).columns
  if (p.cable.length === size) return p.cable
  for (const row of [1, 0, 2]) {
    if (PowerBay.route(s, p, row)) continue
    const option = path(s, { ...p, cable: p.cable + row })
    if (option) return option
  }
}
function command(s, rail = 'wall') {
  const P = PowerBay,
    p = s.retrofitShift
  const input = (name, value) => (value === undefined ? ['retrofit', name] : ['retrofit', name, String(value)])
  switch (P.stage(s)) {
    case 'measure':
      return input('tape', P.length(s))
    case 'stock': {
      const q = P.stock(s, p)
      return input('take', q.options.indexOf(q.value))
    }
    case 'mount':
      return input('place', p.a === 'cell' ? rail : P.site(s, p)[0])
    case 'lift':
      return input('jack', P.span(s, p))
    case 'slip':
      return input(p.checked ? 'sign' : 'check')
    case 'bolt':
      return input('ratchet', p.bolt > P.span(s, p) + P.tol(p) ? 0 : P.span(s, p))
    case 'seal':
      return p.marks.length === 2
        ? input('roll')
        : input(
            'press',
            P.marks(s, p).find((i) => !p.marks.includes(i))
          )
    case 'probe':
      return input('brush', P.wiring(s, p).pad)
    case 'wire': {
      const route = path(s, p)
      return route ? input('clip', route[p.cable.length]) : input('undo')
    }
    case 'dial': {
      const n = P.wiring(s, p).set
      return p.trip ? input('reset') : p.dial === n ? input('test') : input('turn', n)
    }
    case 'flow':
      return input('feed', Math.ceil((p.due - p.sent) / P.spacing(p.a)))
    case 'receipt':
      return input('leave')
    default:
      throw Error('改装工单没有下一步')
  }
}
function play(s, ...args) {
  if (!handles(s, ...args)) return W.step(s, ...args)
  let result = W.step(s, ...open(...args))
  const events = [...result.events]
  for (let i = 0; !result.error && result.s.mode === 'city' && result.s.retrofitShift; i++) {
    if (i > 36) throw Error('工坊还没交车')
    result = W.step(result.s, ...command(result.s))
    events.push(...result.events)
  }
  return { ...result, events }
}
module.exports = { handles, open, command, play }

import type { WorldCommand, WorldState } from '../src/core'
import { runtime } from './game.ts'
const { W, PowerBay } = runtime
export function handles(s: WorldState, ...[k, a]: WorldCommand) {
  return (
    !s.retrofitShift &&
    ((k === 'energy' && a === 'cabin') ||
      (k === 'air' && a === 'fit') ||
      (k === 'retrofit' && !['night', 'off', 'auto', 'pick'].includes(a)))
  )
}
export function open(...[k, a]: WorldCommand): WorldCommand {
  if (k === 'retrofit') return ['retrofit', 'pick', a]
  if (k === 'air') return ['air', a]
  if (k === 'energy') return ['energy', a]
  throw Error('改装工单没有入口')
}
function path(s: WorldState, p: NonNullable<WorldState['retrofitShift']>): string | undefined {
  const size = PowerBay.wiring(s, p).columns
  if (p.cable.length === size) return p.cable
  for (const row of [1, 0, 2]) {
    if (PowerBay.route(s, p, row)) continue
    const option = path(s, { ...p, cable: p.cable + row })
    if (option) return option
  }
}
export function command(s: WorldState, rail = 'wall'): WorldCommand {
  const P = PowerBay,
    p = s.retrofitShift
  if (!p) throw Error('没有改装工单')
  const input = (name: string, value?: number | string): WorldCommand =>
    value === undefined ? ['retrofit', name] : ['retrofit', name, String(value)]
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
            P.marks(s, p).find((i) => !p.marks.includes(String(i)))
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
      if (p.due === undefined) throw Error('没有应付余额')
      return input('feed', Math.ceil((p.due - p.sent) / P.spacing(p.a)))
    case 'receipt':
      return input('leave')
    default:
      throw Error('改装工单没有下一步')
  }
}
export function play(s: WorldState, ...args: WorldCommand) {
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

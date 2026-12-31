import type { WorldCommand, WorldEvent, WorldState, StepResult } from '../src/core'
import { runtime } from './game.ts'
const { W, Mobile } = runtime
export const handles = (_s: WorldState, ...[cmd, a]: WorldCommand) =>
  cmd === 'charge' ||
  cmd === 'replace' ||
  (cmd === 'wallet' && a === 'boost') ||
  (cmd === 'cabin' && a === 'repair')
const go = (a: string, b: string | number = ''): WorldCommand => ['mobile', a, String(b)]
export function command(s: WorldState, ...[cmd, a]: WorldCommand | []): WorldCommand {
  const p = s.mobileShift
  if (!p)
    return go(
      'door',
      cmd === 'replace'
        ? 'cell'
        : cmd === 'cabin'
          ? 'port'
          : typeof a === 'number' || typeof a === 'string'
            ? a
            : ''
    )
  switch (p.phase) {
    case 'intake':
      return go('hand')
    case 'bench':
    case 'verify':
      return go('probe', Mobile.fixture(s).cable)
    case 'read':
      return go('sign', p.plan + '-' + Mobile.quote(s).fee)
    case 'open':
      return go('recover')
    case 'fit':
      return go('part', Mobile.fixture(s).part)
    case 'rack':
      return go(
        'pull',
        Mobile.rack(s).findIndex((v) => v.kind === 'out')
      )
    case 'wire':
      return go('wire', Mobile.fixture(s).cable)
    case 'offer':
      return go('pay', Mobile.quote(s).fee)
    case 'timing':
      if (!p.bill) throw Error('充电柜没有账单')
      return go('stop', p.bill.minutes)
    case 'reel':
      return go('reel')
    case 'guide':
      return go(
        'slot',
        Mobile.rack(s).findIndex((v) => v.kind === 'empty')
      )
    case 'seat':
      return go('seat', p.slot)
    case 'done':
      return go('leave')
    default:
      throw Error('充电柜没有下一步')
  }
}
export function play(s: WorldState, ...args: WorldCommand): StepResult {
  if (!handles(s, ...args) || s.mobileShift) return W.step(s, ...args)
  const events: WorldEvent[] = []
  for (let count = 0; count < 12; count++) {
    const r = W.step(s, ...command(s, ...args))
    if (r.error !== undefined) {
      if (!s.mobileShift || Mobile.sealed(s.mobileShift)) return r
      const out = W.step(s, 'mobile', 'leave')
      if (out.error) throw Error(out.error)
      return { ...r, s: out.s }
    }
    events.push(...r.events)
    if (r.s.mode !== 'city' || !r.s.mobileShift) return { ...r, events }
    s = r.s
  }
  throw Error('手机还没收好')
}

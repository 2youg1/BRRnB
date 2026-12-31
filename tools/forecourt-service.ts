import type { WorldCommand, WorldState } from '../src/core'
import type { Step } from './service'
import { runtime } from './game.ts'
import * as mobile from './mobile-service.ts'
import * as bay from './power-bay-service.ts'
const { W, Forecourt } = runtime
export function command(s: WorldState): WorldCommand {
  const p = Forecourt.board(s)
  const go = (key: string, v: string | number = ''): WorldCommand => ['forecourt', key, String(v)]
  switch (p.phase) {
    case 'sort':
      return go('sort', p.sorted[p.picked].bin)
    case 'yard':
      return go(
        'bay',
        p.bays.findIndex((_, i) => Forecourt.goodBay(p, i))
      )
    case 'wrong':
      return go('back')
    case 'align':
      return go('roll', -p.offset)
    case 'frozen':
      return go('wipe', p.turn)
    case 'latch':
      return go('latch', p.turn)
    case 'flap':
      return go('open')
    case 'rack':
      return go('pick', p.nozzle)
    case 'aim':
      return go(p.held === p.nozzle ? 'insert' : 'replace')
    case 'terminal':
      return p.auth
        ? go('seal')
        : go('hold', p.mode === 'meter' ? Math.min(p.fee, Math.floor(s.l.cash / 100)) : p.fee)
    case 'flow':
      return go('flow', Forecourt.limit(p) + '.100')
    case 'trip':
      return go('reset')
    case 'slip':
      return go('read', p.serial)
    case 'unlock':
      return go('unplug')
    case 'hang':
      return go('hang', p.held)
    case 'close':
      return go('close')
    case 'exit':
      return go('leave')
    default:
      throw Error('补给站没有下一步')
  }
}
export function finish(s: WorldState, next: Step) {
  for (let i = 0; s.mode === 'city' && s.forecourtShift; i++) {
    if (i > 400) throw Error('补给站未结束')
    s = next(s, ...command(s))
  }
  return s
}
export function step(s: WorldState, ...args: WorldCommand) {
  if (mobile.handles(s, ...args)) return mobile.play(s, ...args)
  if (bay.handles(s, ...args)) return bay.play(s, ...args)
  let r = W.step(s, ...args)
  if (r.error || !r.s.forecourtShift || args[0] === 'forecourt') return r
  const events = [...r.events]
  for (let i = 0; r.s.forecourtShift && r.s.mode === 'city'; i++) {
    if (i > 400) throw Error('补给站未结束')
    r = W.step(r.s, ...command(r.s))
    if (r.error) return r
    events.push(...r.events)
  }
  return { ...r, events }
}

import type { WorldState as State, WorldEvent, WorldCommand as Command } from '../src/core'
import { type TryStep, required } from './service.ts'
import { runtime } from './game.ts'
const { Haven, W, Winter } = runtime
function handles(s: State, ...[cmd, a, b]: Command) {
  return (
    (cmd === 'winter' && (a === 'register' || a === 'release' || (a === 'rent' && b === 'berth'))) ||
    (cmd === 'sleep' && ['quilt', 'refuge', 'berth'].includes(a)) ||
    (cmd === 'room' && !!Haven.own(s))
  )
}
function visit(start: State, next: TryStep, ...[cmd, a, b]: Command) {
  if (cmd !== 'winter' && cmd !== 'sleep' && cmd !== 'room') return false
  let s = start
  const take = (k: string, v: string | number = '') => {
    if (s.mode !== 'city') return false
    const step = next(s, 'haven', k, v)
    if (!step) return false
    s = step
    return true
  }
  const run = () => {
    if (cmd === 'winter' && a === 'rent' && Winter.held(s)) return false
    const kind = cmd === 'room' ? Haven.own(s)?.kind : a === 'quilt' || a === 'rent' ? 'berth' : a
    if (!take('enter') || !take('queue', kind ?? '')) return false
    if (required(s.havenShift).stage === 'queue') {
      const q = Haven.ticket(s)
      if (!take('lane', q.lane) || !take('stamp', q.room)) return false
      if (kind === 'release') return take('cut')
      if (!take('pay', Haven.invoice(s).fee)) return false
    }
    if (cmd === 'winter') return true
    if (cmd === 'room') return take('timer', a ?? '') && take('sit')
    const bed = required(Haven.cot(s))
    if (!bed.rolled && !take('spread')) return false
    if (!bed.plugged && !take('blind', bed.gap)) return false
    if ((a === 'quilt') !== required(s.havenShift).patch && !take('patch')) return false
    if (required(s.havenShift).alarm !== (b ?? 0) && !take('alarm', b ?? 0)) return false
    return take('lights')
  }
  const done = run()
  if (s.havenShift && !take('leave')) return false
  return done
}
function play(s: State, ...args: Command) {
  if (!handles(s, ...args)) return W.step(s, ...args)
  let state = s,
    error: string | undefined
  const events: WorldEvent[] = []
  const done = visit(
    s,
    (old, ...input) => {
      const r = W.step(old, ...input)
      if (r.error) {
        error = r.error
        return
      }
      events.push(...r.events)
      state = r.s
      return state
    },
    ...args
  )
  return done ? { s: state, events } : { s, error: error || '办不了这张回执。', events: [] }
}
export { handles, visit, play }

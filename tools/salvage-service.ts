import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { type Step, required } from './service.ts'
import { runtime } from './game.ts'
const { Salvage, W } = runtime
const go = (a: string, b: string | number = ''): Command => ['salvage', a, String(b)]
function command(s: State, action: string, ref: string) {
  const v = s.salvageShift
  if (!v) return go('fetch', ref)
  if (v.receipt !== undefined || (action === 'inspect' && v.checked)) return go('back')
  if (!v.unpacked) return go('unpack')
  const q = required(Salvage.find(s, ref))
  const m = Salvage.marks(s, q)
  if (!v.pinned) {
    const next = m.parts.findIndex((_, i) => !(v.pan & (1 << i)))
    if (next >= 0) return go('part', next)
    if (v.tick !== m.total) return go('slide', m.total)
    return go('pin')
  }
  if (!v.slip) {
    if (v.clean !== 7) {
      if (v.face !== m.face) return go('flip')
      return go('wipe', [0, 1, 2].filter((i) => !(v.clean & (1 << i))).join(''))
    }
    if (action === 'inspect' || action === 'repair') return go('ticket', action)
    return go('bid', 'key' in q ? q.asking : q.offer)
  }
  if (v.slip === 'repair' && v.fix !== 7) {
    const i = [0, 1, 2].find((i) => !(v.fix & (1 << i)))
    return go('mend', String(i) + Salvage.coupling(m, required(i)))
  }
  if (!v.seal) return go('seal', Salvage.bill(s).net)
  if (!v.money) return go('money', Salvage.bill(s).net)
  return go('give', v.ref)
}
function step(s: State, ...args: Command) {
  const r = W.step(s, ...args)
  if (r.error) throw Error(JSON.stringify(args) + ' ' + r.error)
  return r.s
}
function visit(s: State, action: string, ref: string, run: Step = step) {
  for (let i = 0; i < 25; i++) {
    const cmd = command(s, action, ref)
    s = run(s, ...cmd)
    if (!s || !s.salvageShift) return s
  }
  throw Error('秤台还没收')
}
export { command, visit }

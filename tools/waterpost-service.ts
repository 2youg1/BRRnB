import type { WorldState as State, WorldCommand as Command } from '../src/core'
import { required } from './service.ts'
import { runtime } from './game.ts'
const { Hydration, Purse, W, Waterpost } = runtime
const row = (key: string, value: string | number = ''): Command => ['waterpost', key, value]
function command(s: State): Command | null {
  const p = s.waterpostShift
  if (!p) return null
  if (p.stage === 'gate') {
    if (!p.hook) return row('hook', Waterpost.free(s, p, 'A') ? 'A' : 'B')
    if (!p.fare) return row('fare', Purse.paperPart(s, 200) === 200 ? 'paper' : 'mobile')
    return row('push')
  }
  if (p.stage === 'wash') {
    if (!p.hands) return row('hands', 'w')
    if (p.hands === 's') return row('hands', 'w')
    if (p.hands === 'w') return row('hands', 'd')
  }
  if (p.stage === 'tap') {
    if (!p.tap) return row('place', 'warm')
    if (p.spill) return row('wipe')
    if (p.kind === 'water' && Hydration.gate(s, Waterpost.capacity(p))) {
      if (p.ml) return row('serve')
      return row('pour', Hydration.gate(s, 110) ? '5' : '110')
    }
    if (p.ml < Waterpost.capacity(p)) return row('pour', '110')
    return row('serve')
  }
  return row('leave')
}
function play(s: State, ...args: Command) {
  let r = W.step(s, ...args)
  if (r.error || !r.s.waterpostShift || !['care', 'ration'].includes(args[0])) return r
  const events = [...r.events]
  for (let i = 0; i < 12 && r.s.waterpostShift; i++) {
    r = W.step(r.s, ...required(command(r.s)))
    if (r.error) throw Error(r.error)
    events.push(...r.events)
  }
  if (r.s.waterpostShift) throw Error('没有走出亭子')
  return { ...r, events }
}
export { command, play }

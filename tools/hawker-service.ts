import type { WorldState as State, WorldEvent, WorldCommand as Command } from '../src/core'
import { required } from './service.ts'
import { runtime } from './game.ts'
const { Hawker, Stalls, W } = runtime
const handles = (_s: State, ...[cmd]: Command) => cmd === 'stall'
const go = (a: string, b: string | number = ''): Command => ['hawker', a, String(b)]
function command(s: State, kind: string, id?: string | number | null) {
  const p = s.hawkerShift
  if (!p) {
    const price =
      kind === 'hot' || kind === 'half' || kind === 'cup' || kind === 'flask'
        ? Stalls.menu(s)[kind][1]
        : undefined
    return go('order', [kind, id, price].join('.'))
  }
  if (p.kind === 'wok') return cook(s)
  if (p.kind === 'half') {
    if (!p.open) return go('sleeve')
    if (!p.wrap) return go('wrap', 'knot')
  } else if (p.kind === 'hot') {
    if (!p.ladle) return go('ladle', 'middle')
  } else {
    const m = Hawker.brew(p)
    if (p.kind === 'cup' && !p.seated) return go('seat')
    if (!m.juice) return go('press', 2 * m.n)
    if (m.left) return go('water', m.left)
  }
  return go('collect')
}
function cook(s: State, burn = false) {
  const r = Hawker.replay(s)
  const g = required(Hawker.need(r))
  const { pan, box, fire } = r
  if (box) {
    if (box.herb !== g.herb) return go('herb')
    if (box.sticks !== g.sticks) return go('sticks')
    return go('hand', g.i)
  }
  if (!pan.count) return go('nest')
  if (!pan.greens) return go('greens')
  if (r.wind && !r.flap) return go('flap')
  if (pan.brown === 8) return fire ? go('fire', 0) : go('scrape')
  if (burn && !r.misses) return fire !== 3 ? go('fire', 3) : go('flip', 'high')
  if (pan.brown > 4 && !g.crisp) return go('splash')
  if (pan.soy < g.soy) return go('soy')
  if (pan.brown < (g.crisp ? 5 : 3)) return fire !== 3 ? go('fire', 3) : go('flip', 'low')
  return fire ? go('fire', 0) : go('box')
}
function play(s: State, ...args: Command) {
  if (args[0] !== 'stall' || s.hawkerShift) return W.step(s, ...args)
  let result
  const events: WorldEvent[] = []
  for (let i = 0; i < 12; i++) {
    result = W.step(s, ...command(s, args[1], args[2]))
    s = result.s
    events.push(...result.events)
    if (result.error || !s.hawkerShift || s.mode !== 'city') return { ...result, events }
  }
  throw Error('摊上还有东西没拿。')
}
export { handles, play, command, cook }

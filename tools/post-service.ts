import type { WorldState as State, WorldEvent, WorldCommand as Command } from '../src/core'
import { runtime } from './game.ts'
const { Post, W } = runtime
const handles = (_s: State, ...[cmd, a]: Command) => cmd === 'dispatch' && ['book', 'mail', 'audit'].includes(a)
function command(s: State, ...[cmd, a, b]: Command): Command {
  if (cmd !== 'dispatch') throw Error('邮局只受理邮政业务')
  const p = s.postShift
  if (!p) return ['post', 'pick', a === 'mail' ? a : a + '-' + (b ?? '')]
  if (p.stage === 'read') return ['post', 'queue']
  if (p.stage === 'signed') return ['post', 'tear']
  if (p.stage === 'stub' || p.stage === 'closed') return ['post', 'leave']
  const q = Post.form(s)
  if (q.kind === 'mail' && !p.lift) return ['post', 'lift']
  if (!Post.match(s, q, p.choice))
    return ['post', 'piece', String(Post.pieces(s, q).findIndex((_, i) => Post.match(s, q, i)))]
  if (Post.wheel(q)[p.day] !== q.stamp) return ['post', 'wheel', String(Post.wheel(q).indexOf(q.stamp))]
  return ['post', 'stamp', Post.spot(q).join(',')]
}
function play(s: State, ...args: Command) {
  if (!handles(s, ...args)) return W.step(s, ...args)
  const events: WorldEvent[] = []
  for (let i = 0; i < 12; i++) {
    const r = W.step(s, ...command(s, ...args))
    events.push(...r.events)
    if (r.error || r.s.mode !== 'city' || !r.s.postShift) return { ...r, events }
    s = r.s
  }
  throw Error('还没拿到存根')
}
export { handles, command, play }

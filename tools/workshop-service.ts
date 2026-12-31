import type { WorldState as State } from '../src/core'
import { runtime } from './game.ts'
const { Workshop } = runtime
export default function workshop(s: State): [string, string?] {
  const p = s.workshopShift
  if (!p) return ['inspect']
  if (!('phase' in p)) throw Error('正在处理维修工单')
  const q = Workshop.order(s)
  const steps: Record<typeof p.phase, [string, string?]> = {
    arrived: ['inspect'],
    sight: ['trace', String(q.slot)],
    review: ['strike', String(q.extra)],
    quote: ['authorize'],
    opened: ['install', String(q.size)],
    installed: ['secure', String(q.slot)],
    repaired: [q.owner ? 'push' : 'verify'],
    snag: ['correct', String(1 - q.slot)],
    pushed: ['verify'],
    checked: ['collect'],
  }
  return steps[p.phase]
}

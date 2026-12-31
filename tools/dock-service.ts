import type { WorldCommand, WorldState } from '../src/core'
import type { Step } from './service'
import { runtime } from './game.ts'
const { Dock } = runtime
export function command(s: WorldState): WorldCommand {
  const p = Dock.board(s)
  const { load } = p.plan
  const rank = (k: number) => load.findIndex((b) => b.rank === k)
  switch (Dock.stage(p)) {
    case 'mat':
      return p.damp ? ['dock', 'wipe', String(p.plan.stain)] : ['dock', 'mat']
    case 'scrape':
      return ['dock', 'scrape', String(p.plan.stain)]
    case 'gate':
      return ['dock', 'open']
    case 'jam':
      return ['dock', 'nudge', String(p.jam)]
    case 'stack': {
      const i = p.tops.indexOf(false)
      return ['dock', 'stack', i + '.' + load.findIndex((b) => b.lid === i)]
    }
    case 'push': {
      const n = p.boxes.filter(Boolean).length
      const r = p.plan.cages[n]
      return ['dock', 'push', [rank(load.length - n - 1), r.x, r.y, Number(r.w === 4)].join('.')]
    }
    case 'tie': {
      const t = p.teeth.findIndex((a, i) => a === -1 && p.bands[i] !== -1)
      if (p.ratchet && t >= 0) return ['dock', 'cinch', t + '.' + Dock.tension(p, t)]
      const i = p.bands.indexOf(-1)
      return ['dock', 'tie', i + '.' + load[i].ring]
    }
    case 'land': {
      const i = rank(p.landed)
      return ['dock', p.bands[i] >= 0 ? 'free' : 'land', String(i)]
    }
    default:
      return ['dock', Dock.stage(p)]
  }
}

export function finish(s: WorldState, step: Step) {
  for (let i = 0; s.dockShift; i++) {
    if (i > 22) throw Error('Unfinished dockwork')
    s = step(s, ...command(s))
  }
  return s
}

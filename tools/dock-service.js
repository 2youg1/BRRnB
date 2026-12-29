'use strict'

function command(s) {
  const p = Dock.board(s)
  const { load } = p.plan
  const rank = (k) => load.findIndex((b) => b.rank === k)
  switch (Dock.stage(p)) {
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

function finish(s, step) {
  for (let i = 0; s.dockShift; i++) {
    if (i > 22) throw Error('Unfinished dockwork')
    s = step(s, ...command(s))
  }
  return s
}

module.exports = { command, finish }

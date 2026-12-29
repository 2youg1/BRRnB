'use strict'

function command(s) {
  const u = s.transitShift
  const T = globalThis.Transit
  switch (u.phase) {
    case 'street': {
      const c = T.crossing(s)
      const n = c.far ? c.direct : c.lanes.findIndex((l) => !l.issue)
      return ['transit', 'step', n + '-' + u.serial]
    }
    case 'stop': {
      const q = T.service(s)
      return [
        'transit',
        q.wrong ? 'cross' : q.closed ? (q.special ? 'line' : 'wait') : 'hail',
        ...(q.closed && q.special ? ['1'] : []),
      ]
    }
    case 'reader':
      return ['transit', 'tap']
    case 'ride':
      return u.cursor === T.stops(s).length - 1 && !u.bell
        ? ['transit', 'bell']
        : ['transit', 'roll', String(u.serial)]
    case 'doors':
      return ['transit', 'out']
    case 'lost':
      return ['transit', 'foot']
    default:
      throw Error('找不到回站的路')
  }
}
function play(s, ...args) {
  const events = []
  for (let i = 0; i < 45; i++) {
    const r = W.step(s, ...args)
    events.push(...r.events)
    if (r.error || !r.s.transitShift || r.s.mode !== 'city') return { ...r, events }
    s = r.s
    args = command(s)
  }
  throw Error('还没到站')
}
module.exports = { command, play }

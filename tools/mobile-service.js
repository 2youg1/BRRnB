'use strict'
const { runtime } = require('./game.ts')
const { Mobile, W } = runtime
const handles = (_s, cmd, a) =>
  cmd === 'charge' ||
  cmd === 'replace' ||
  (cmd === 'wallet' && a === 'boost') ||
  (cmd === 'cabin' && a === 'repair')
const go = (a, b = '') => ['mobile', a, String(b)]
function command(s, cmd, a) {
  const p = s.mobileShift
  if (!p) return go('door', cmd === 'replace' ? 'cell' : cmd === 'cabin' ? 'port' : a)
  switch (p.phase) {
    case 'intake':
      return go('hand')
    case 'bench':
    case 'verify':
      return go('probe', Mobile.fixture(s).cable)
    case 'read':
      return go('sign', p.plan + '-' + Mobile.quote(s).fee)
    case 'open':
      return go('recover')
    case 'fit':
      return go('part', Mobile.fixture(s).part)
    case 'rack':
      return go(
        'pull',
        Mobile.rack(s).findIndex((v) => v.kind === 'out')
      )
    case 'wire':
      return go('wire', Mobile.fixture(s).cable)
    case 'offer':
      return go('pay', Mobile.quote(s).fee)
    case 'timing':
      return go('stop', p.bill.minutes)
    case 'reel':
      return go('reel')
    case 'guide':
      return go(
        'slot',
        Mobile.rack(s).findIndex((v) => v.kind === 'empty')
      )
    case 'seat':
      return go('seat', p.slot)
    case 'done':
      return go('leave')
    default:
      throw Error('充电柜没有下一步')
  }
}
function play(s, ...args) {
  if (!handles(s, ...args) || s.mobileShift) return W.step(s, ...args)
  const events = []
  for (let count = 0; count < 12; count++) {
    const r = W.step(s, ...command(s, ...args))
    if (r.error) {
      if (!s.mobileShift || Mobile.sealed(s.mobileShift)) return r
      const out = W.step(s, 'mobile', 'leave')
      if (out.error) throw Error(out.error)
      return { ...r, s: out.s }
    }
    events.push(...r.events)
    if (r.s.mode !== 'city' || !r.s.mobileShift) return { ...r, events }
    s = r.s
  }
  throw Error('手机还没收好')
}
module.exports = { handles, command, play }

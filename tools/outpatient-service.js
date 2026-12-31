'use strict'
const { runtime } = require('./game.ts')
const { Outpatient, W } = runtime
function handles(_s, cmd, a) {
  return (
    (cmd === 'checkup' && ['visit', 'take', 'lab', 'review', 'fill', 'burn'].includes(a)) ||
    (cmd === 'rhinitis' && a === 'visit')
  )
}
const action = (a, b = '') => ['outpatient', a, String(b)]
function command(s) {
  const p = s.outpatientShift
  if (p.stage === 'form') return action('ticket', p.kind)
  if (p.stage === 'queue') {
    if (!p.paper) {
      const card = Outpatient.papers(s).find((l) => Outpatient.needed(s).includes(l.key))
      return action('pin', card.key)
    }
    return action('door', Outpatient.call(s).slot)
  }
  if (p.stage === 'counter') return action('pay', s.tender || 'mobile')
  if (p.stage === 'receipt') return action('collect')
  if (Outpatient.ready(s)) return action('give')
  if (p.kind === 'fill') {
    const packages = Outpatient.parcels(s)
    for (const [i, parcel] of packages.entries()) {
      if (!(p.turned & (1 << i))) return action('reverse', i)
      if (!(p.packed & (1 << i)) && !parcel.damaged && parcel.tag === Outpatient.call(s).code)
        return action('pack', i)
    }
  }
  if (Outpatient.numbered(p)) {
    const strip = Outpatient.strip(s)
    if (strip.cells[p.mark] !== strip.tag) return action('mark', strip.cells.indexOf(strip.tag))
    if (p.kind === 'nose') return action('memory', 'wind')
    if (p.kind === 'burn') return action('unwrap')
    return action('length', Outpatient.count(s))
  }
  return action('mark', Outpatient.topics(s)[0].key)
}
function play(s, ...args) {
  if (!handles(s, ...args) || s.outpatientShift) return W.step(s, ...args)
  const events = []
  for (let i = 0; i < 22; i++) {
    const r = W.step(s, ...(i ? command(s) : args))
    events.push(...r.events)
    if (r.error || !r.s.outpatientShift) return { ...r, events }
    s = r.s
  }
  throw Error('单据没有交完。')
}
module.exports = { play, handles, command }

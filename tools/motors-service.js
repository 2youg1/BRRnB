'use strict'
const assert = require('node:assert/strict')
function run(s, ...args) {
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, args.join(' ') + ' ' + r.error)
  return r.s
}
function transact(s, a, b, next = run) {
  const go = (cmd, id = '') => {
    s = next(s, 'motors', cmd, id)
  }
  const seek = (key) => go('light', Motors.spots[key].join('.'))
  const photo = (key) => go('photo', Motors.frames[key].join('.'))
  const exit = () => {
    if (s.motorsShift) go('leave')
    return s
  }
  if (a === 'repay' || a === 'contact' || a === 'review' || a === 'back' || a === 'arrears')
    return next(s, 'garage', a, b)
  if (a === 'cancel') {
    go('cancel')
    go('peel', 'card')
    return s
  }
  if (a === 'list') {
    go('list')
    photo('side')
    photo('dash')
    go('post', 'dash')
    return s
  }
  if (b) {
    if (['check', 'inspect'].includes(a) && Motors.vehicle(s, b).checked === 2) return next(s, 'garage', a, b)
    go('meet', b)
    const { p, key, plate, details } = Motors.detail(s, b)
    seek('plate')
    go('match', String(key))
    if (['check', 'papers', 'inspect'].includes(a)) {
      if (!p.checked && !Motors.depot(s, b).paper) go('ticket', plate)
      if (a === 'papers') return exit()
      for (const k of Motors.fields) {
        seek(k)
        go('mark', String(+details[k][3]))
      }
      go('borrow')
      go('brake')
      go('turn', '1')
      go('turn', '2')
      go('listen', String(+details.motor[3]))
      for (const [lane, pedal] of Motors.courses(s, b)) {
        go('steer', String(lane))
        go('pedal', pedal)
      }
      go('return')
      if (s.motorsShift && (p.claim - p.actual >= 10 || !Motorpool.is(b))) {
        const issue = [...Motors.fields, 'motor'].find((k) => details[k][3])
        if (issue) go('point', issue)
        go('point', 'report')
        go('bid', '990')
        const v = Motors.depot(s, b)
        if (v.counter) go('bid', String(v.counter / 100))
      }
      return exit()
    }
  } else go(a)
  go('review', a)
  const u = s.motorsShift
  for (const [i, [, box]] of Motors.parcels(s, u).entries()) go('sort', i + '.' + Motors.bins.indexOf(box))
  go('sign', u.order)
  return s
}
function hand(s, a, b) {
  const paper = run(s, 'garage', 'review', a + (b ? '-' + b : ''))
  return transact(paper, a, b)
}
function unit(s, a, b, api) {
  return transact(s, a, b, (current, cmd, op, id) => {
    if (cmd === 'garage') Garage.act(current, cmd, op, id, api)
    else Motors.act(current, op, id, api)
    return current
  })
}
module.exports = { transact, hand, unit }

'use strict'
const { runtime } = require('./game.ts')
const { Laundry, W } = runtime

function next(s) {
  const order = s.laundryShift
  const start = { ...s, t: order.at }
  const m = Laundry.machine(s, order)
  const key = m.key
  const step = m.stage
  if (step === 'bag') return [step, Laundry.dark(start, key)]
  if (step === 'rub') {
    const r = m.grit.find((k) => !k.tool && k.left) || m.grit.find((k) => k.left)
    return [step, '' + r.tool + m.grit.indexOf(r) + r.dir]
  }
  if (step === 'load')
    return [
      step,
      key === 'uniform' ? Laundry.length(start) : m.balance ? Laundry.balance(start, key).fits[0] : '',
    ]
  if (step === 'wash') return [step, [m.wash, m.temp, Laundry.dose(m, m.temp)].join('.')]
  if (step === 'spin') return [step, ((m.spin.heavy + 3) % 6) + '.' + m.spin.limit]
  if (step === 'dry') return [step, m.dry + '.' + (m.wet[0] > m.wet[1] ? 'l' : m.wet[0] === m.wet[1] ? 'm' : 'r')]
  if (step === 'lint') return [step, m.lint]
  if (step === 'collect') return [step, m.number]
  return [step]
}
module.exports = function service(s, key) {
  const events = []
  let result = W.step(s, 'laundry', 'use', key)
  events.push(...result.events)
  while (!result.error && result.s.mode === 'city' && result.s.laundryShift) {
    s = result.s
    result = W.step(s, 'laundry', ...next(s))
    events.push(...result.events)
  }
  return { ...result, events }
}
module.exports.next = next

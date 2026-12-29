'use strict'

module.exports = function service(s, key) {
  const events = []
  const steps = [
    ['use', key],
    ['bag', Laundry.dark(s, key)],
    ['load', key === 'uniform' ? Laundry.length(s) : Laundry.balance(s, key).fits[0]],
    ['coin'],
    ...(key === 'van' ? [['wash', 'heavy']] : []),
    ...(key === 'uniform' ? [['wash', 'plain']] : []),
    ['dry', 'low'],
    ['collect'],
  ]
  let result
  for (const args of steps) {
    result = W.step(s, 'laundry', ...args)
    events.push(...result.events)
    if (result.error || result.s.mode !== 'city') break
    s = result.s
  }
  return { ...result, events }
}

'use strict'

module.exports = function complete(s, ...args) {
  let result = require('./follow-route.js')(s, ...args)
  const events = [...result.events]
  let left = 30
  while (!result.error && result.s.mode === 'city' && result.s.bench && --left) {
    const task = result.s.bench.task
    const reply = task.items.findIndex((_, i) => Tasks.grade(task, i).ok)
    result = W.step(result.s, 'task', reply)
    events.push(...result.events)
  }
  if (!left) throw Error('Work did not terminate')
  return { ...result, events }
}

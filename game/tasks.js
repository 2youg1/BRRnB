;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  if (!globalThis.WorldSeed) require('./seeds.js')
  const { createTasks } = require('../src/tasks.ts')
  globalThis.Tasks = createTasks(globalThis)
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Tasks
})()

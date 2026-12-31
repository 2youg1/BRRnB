;(() => {
  'use strict'
  const { createLogbook } = require('../src/logbook.ts')
  globalThis.Logbook = createLogbook(globalThis)
})()

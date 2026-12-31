;(() => {
  'use strict'
  const { createStalls } = require('../src/stalls.ts')
  globalThis.Stalls = createStalls(globalThis)
})()

;(() => {
  'use strict'
  const { createHawker } = require('../src/hawker.ts')
  globalThis.Hawker = createHawker(globalThis)
})()

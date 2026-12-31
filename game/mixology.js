;(() => {
  'use strict'
  const { createMixology } = require('../src/mixology.ts')
  globalThis.Mixology = createMixology(globalThis)
})()

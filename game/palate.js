;(() => {
  'use strict'
  if (!globalThis.Ingredients) require('./ingredients.js')
  const { createPalate } = require('../src/palate.ts')
  globalThis.Palate = createPalate(globalThis)
})()

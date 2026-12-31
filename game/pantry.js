;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  if (!globalThis.WorldSeed) require('./seeds.js')
  if (!globalThis.Metabolism) require('./metabolism.js')
  const { createPantry } = require('../src/pantry.ts')
  globalThis.Pantry = createPantry(globalThis)
})()

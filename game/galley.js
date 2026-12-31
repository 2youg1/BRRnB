;(() => {
  'use strict'
  const { createGalley } = require('../src/galley.ts')
  globalThis.Galley = createGalley(globalThis)
})()

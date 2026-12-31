;(() => {
  'use strict'
  const { createRetailArt } = require('../src/retail-art.ts')
  globalThis.RetailArt = createRetailArt(globalThis)
})()

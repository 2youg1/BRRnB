;(() => {
  'use strict'
  const { createSalvageArt } = require('../src/salvage-art.ts')
  globalThis.SalvageArt = createSalvageArt(globalThis)
})()

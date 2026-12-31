;(() => {
  'use strict'
  const { createSalvage } = require('../src/salvage.ts')
  globalThis.Salvage = createSalvage(globalThis)
})()

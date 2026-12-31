;(() => {
  'use strict'
  if (!globalThis.Pickup) require('./pickup.js')
  const { createPlatform } = require('../src/platform.ts')
  globalThis.Platform = createPlatform(globalThis)
})()

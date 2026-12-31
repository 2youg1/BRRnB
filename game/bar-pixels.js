;(() => {
  'use strict'
  const { createBarPixels } = require('../src/bar-pixels.ts')
  globalThis.BarPixels = createBarPixels(globalThis)
})()

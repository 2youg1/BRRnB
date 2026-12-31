;(() => {
  'use strict'
  const { createStoveArt } = require('../src/stove-art.ts')
  globalThis.StoveArt = createStoveArt(globalThis)
})()

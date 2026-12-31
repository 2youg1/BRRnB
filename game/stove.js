;(() => {
  'use strict'
  const { createStove } = require('../src/stove.ts')
  globalThis.Stove = createStove(globalThis)
})()

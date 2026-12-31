;(() => {
  'use strict'
  const { createResale } = require('../src/resale.ts')
  globalThis.Resale = createResale(globalThis)
})()

;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createAisle } = require('../src/aisle.ts')
  globalThis.Aisle = createAisle(globalThis)
})()

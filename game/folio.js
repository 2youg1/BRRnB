;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createFolio } = require('../src/folio.ts')
  globalThis.Folio = createFolio(globalThis)
})()

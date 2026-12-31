;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createRibbon } = require('../src/ribbon.ts')
  globalThis.Ribbon = createRibbon(globalThis)
})()

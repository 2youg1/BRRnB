;(() => {
  'use strict'
  const { createRetail } = require('../src/retail.ts')
  globalThis.Retail = createRetail(globalThis)
})()

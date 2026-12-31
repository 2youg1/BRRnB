;(() => {
  'use strict'
  const { createProduce } = require('../src/produce.ts')
  globalThis.Produce = createProduce(globalThis)
})()

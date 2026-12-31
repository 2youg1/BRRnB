;(() => {
  'use strict'
  const { createProduceArt } = require('../src/produce-art.ts')
  globalThis.ProduceArt = createProduceArt(globalThis)
})()

;(() => {
  'use strict'
  if (!globalThis.WorldSeed) require('./seeds.js')
  const { createAcademy } = require('../src/academy.ts')
  globalThis.Academy = createAcademy(globalThis)
})()

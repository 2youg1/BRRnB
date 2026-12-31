;(() => {
  'use strict'
  if (!globalThis.WorldSeed) require('./seeds.js')
  const { Eviction } = require('../src/eviction.ts')
  globalThis.Eviction = Eviction
})()

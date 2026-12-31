;(() => {
  'use strict'
  const { Hydration } = require('../src/hydration.ts')
  globalThis.Hydration = Hydration
  module.exports = globalThis.Hydration
})()

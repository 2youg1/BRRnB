;(() => {
  'use strict'
  if (!globalThis.Disruption) require('./disruption.js')
  if (!globalThis.Districts) require('./districts.js')
  const { createSupply } = require('../src/supply.ts')
  globalThis.Supply = createSupply(globalThis)
})()

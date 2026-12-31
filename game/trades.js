;(() => {
  'use strict'
  if (!globalThis.Incidents) require('./incidents.js')
  if (!globalThis.DistrictTrades) require('./district-trades.js')
  const { createTrades } = require('../src/trades.ts')
  globalThis.Trades = createTrades(globalThis)
})()

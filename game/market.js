;(() => {
  'use strict'
  const { createMarket } = require('../src/market.ts')
  globalThis.Market = createMarket(globalThis)
})()

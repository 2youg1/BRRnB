;(() => {
  'use strict'
  const { createTeller } = require('../src/teller.ts')
  globalThis.Teller = createTeller({
    get W() {
      return W
    },
    get WorldSeed() {
      return WorldSeed
    },
    get Ledger() {
      return Ledger
    },
    get Purse() {
      return Purse
    },
    get Garage() {
      return Garage
    },
    get Solvency() {
      return Solvency
    },
    get Benefits() {
      return Benefits
    },
  })
})()

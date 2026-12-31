;(() => {
  'use strict'
  const { createInsight } = require('../src/insight.ts')
  globalThis.Insight = createInsight({
    get W() {
      return W
    },
    get Climate() {
      return Climate
    },
    get Winter() {
      return Winter
    },
    get Dispatch() {
      return Dispatch
    },
    get Trades() {
      return Trades
    },
    get Supply() {
      return Supply
    },
    get Ledger() {
      return Ledger
    },
    get Garage() {
      return Garage
    },
    get Solvency() {
      return Solvency
    },
    get Pantry() {
      return Pantry
    },
    get Frost() {
      return Frost
    },
    get Nightmail() {
      return Nightmail
    },
  })
})()

;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createBenefits } = require('../src/benefits.ts')
  globalThis.Benefits = createBenefits({
    htmlText: (seed) => htmlText(seed),
    get Ledger() {
      return globalThis.Ledger
    },
    get Purse() {
      return globalThis.Purse
    },
    get Frost() {
      return globalThis.Frost
    },
    get W() {
      return globalThis.W
    },
    get Power() {
      return globalThis.Power
    },
    get Complications() {
      return globalThis.Complications
    },
    get Disruption() {
      return globalThis.Disruption
    },
    get Exposure() {
      return globalThis.Exposure
    },
    get Bench() {
      return globalThis.Bench
    },
  })
})()

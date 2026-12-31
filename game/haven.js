;(() => {
  'use strict'

  const { createHaven } = require('../src/haven.ts')
  globalThis.Haven = createHaven({
    get W() {
      return globalThis.W
    },
    get Winter() {
      return globalThis.Winter
    },
    get Disruption() {
      return globalThis.Disruption
    },
    get Repose() {
      return globalThis.Repose
    },
    get Frost() {
      return globalThis.Frost
    },
    get Benefits() {
      return globalThis.Benefits
    },
    get Purse() {
      return globalThis.Purse
    },
    get Complications() {
      return globalThis.Complications
    },
    get Exposure() {
      return globalThis.Exposure
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
    get Retail() {
      return globalThis.Retail
    },
    get Waterpost() {
      return globalThis.Waterpost
    },
  })
})()

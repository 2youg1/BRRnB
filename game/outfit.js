;(() => {
  'use strict'

  const { createOutfit } = require('../src/outfit.ts')
  globalThis.Outfit = createOutfit({
    get Provisions() {
      return globalThis.Provisions
    },
    get Garage() {
      return globalThis.Garage
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get Power() {
      return globalThis.Power
    },
    get Charging() {
      return globalThis.Charging
    },
    get W() {
      return globalThis.W
    },
    get Disruption() {
      return globalThis.Disruption
    },
    get Ledger() {
      return globalThis.Ledger
    },
    get Cargo() {
      return globalThis.Cargo
    },
  })
})()

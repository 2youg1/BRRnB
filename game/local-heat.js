;(() => {
  'use strict'

  const { createLocalHeat } = require('../src/local-heat.ts')
  globalThis.LocalHeat = createLocalHeat({
    get Grocer() {
      return globalThis.Grocer
    },
    get Disruption() {
      return globalThis.Disruption
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get Purse() {
      return globalThis.Purse
    },
    get Clinic() {
      return globalThis.Clinic
    },
    get Provisions() {
      return globalThis.Provisions
    },
    get Garage() {
      return globalThis.Garage
    },
  })
})()

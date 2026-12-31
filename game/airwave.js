;(() => {
  'use strict'
  const { createAirwave } = require('../src/airwave.ts')
  globalThis.Airwave = createAirwave({
    get W() {
      return W
    },
    get WorldSeed() {
      return WorldSeed
    },
    get Nightmail() {
      return Nightmail
    },
    get Haven() {
      return Haven
    },
    get Parking() {
      return Parking
    },
    get Garage() {
      return Garage
    },
    get Energy() {
      return Energy
    },
    get Disruption() {
      return Disruption
    },
    get Ledger() {
      return Ledger
    },
    get Shangnanze() {
      return Shangnanze
    },
    get Lottery() {
      return Lottery
    },
  })
})()

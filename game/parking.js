;(() => {
  'use strict'

  const { createParking } = require('../src/parking-rules.ts')
  globalThis.Parking = createParking({
    seedAt: (...args) => W.seedAt(...args),
    zone: (z) => W.zones[z][0],
    get Garage() {
      return globalThis.Garage
    },
    get Shangnanze() {
      return globalThis.Shangnanze
    },
    get Pressures() {
      return globalThis.Pressures
    },
    get Market() {
      return globalThis.Market
    },
    get Winter() {
      return globalThis.Winter
    },
    get Energy() {
      return globalThis.Energy
    },
    get Venues() {
      return globalThis.Venues
    },
    get CabinAir() {
      return globalThis.CabinAir
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
    get Purse() {
      return globalThis.Purse
    },
    get Motorpool() {
      return globalThis.Motorpool
    },
    get Logbook() {
      return globalThis.Logbook
    },
  })
})()

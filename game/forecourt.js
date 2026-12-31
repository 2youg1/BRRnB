;(() => {
  'use strict'
  const { createForecourt } = require('../src/forecourt.ts')
  globalThis.Forecourt = createForecourt({
    get Energy() {
      return Energy
    },
    get CabinAir() {
      return CabinAir
    },
    get WorldSeed() {
      return WorldSeed
    },
    get W() {
      return W
    },
    get Vendor() {
      return Vendor
    },
    get Supply() {
      return Supply
    },
    get Purse() {
      return Purse
    },
    get Parking() {
      return Parking
    },
    get Physiology() {
      return Physiology
    },
    get Journey() {
      return Journey
    },
    get Frost() {
      return Frost
    },
    get Metabolism() {
      return Metabolism
    },
  })
})()

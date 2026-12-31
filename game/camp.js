;(() => {
  'use strict'

  const { createCamp } = require('../src/camp.ts')
  globalThis.Camp = createCamp({
    stream: (...args) => WorldSeed.stream(...args),
    get Garage() {
      return globalThis.Garage
    },
    get W() {
      return globalThis.W
    },
    get Parking() {
      return globalThis.Parking
    },
    get Energy() {
      return globalThis.Energy
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
    get HousePower() {
      return globalThis.HousePower
    },
    get CabinAir() {
      return globalThis.CabinAir
    },
    get Retrofit() {
      return globalThis.Retrofit
    },
    get Repose() {
      return globalThis.Repose
    },
    get Purse() {
      return globalThis.Purse
    },
    get PowerBay() {
      return globalThis.PowerBay
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get Fabrics() {
      return globalThis.Fabrics
    },
  })
})()

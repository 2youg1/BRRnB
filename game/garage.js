;(() => {
  'use strict'
  if (!globalThis.WorldSeed) require('./seeds.js')
  if (!globalThis.Cargo) require('./cargo.js')
  if (!globalThis.Moisture) require('./moisture.js')
  if (!globalThis.Ledger) require('./ledger.js')
  if (!globalThis.Resale) require('./resale.js')
  if (!globalThis.Motorpool) require('./motorpool.js')
  const { createGarage } = require('../src/garage.ts')
  globalThis.Garage = createGarage({
    get WorldSeed() {
      return WorldSeed
    },
    get W() {
      return W
    },
    get Parking() {
      return Parking
    },
    get Ledger() {
      return Ledger
    },
    get Resale() {
      return Resale
    },
    get Moisture() {
      return Moisture
    },
    get Motors() {
      return globalThis.Motors
    },
    get Energy() {
      return globalThis.Energy
    },
    get Retrofit() {
      return globalThis.Retrofit
    },
    get Solvency() {
      return globalThis.Solvency
    },
    get HousePower() {
      return globalThis.HousePower
    },
    M: globalThis.Motorpool,
  })
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Garage
})()

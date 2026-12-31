;(() => {
  'use strict'
  const { createCharging } = require('../src/charging.ts')
  globalThis.Charging = createCharging({
    get Power() {
      return Power
    },
    get CabinAir() {
      return CabinAir
    },
    get Provisions() {
      return Provisions
    },
    get Moisture() {
      return Moisture
    },
    get Garage() {
      return Garage
    },
    get Pressures() {
      return Pressures
    },
    get Ledger() {
      return Ledger
    },
    get Purse() {
      return Purse
    },
    get W() {
      return W
    },
  })
})()

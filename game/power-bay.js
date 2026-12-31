;(() => {
  'use strict'
  const { createPowerBay } = require('../src/power-bay.ts')
  globalThis.PowerBay = createPowerBay({
    model: (s) => Garage.model(s),
    stream: (...args) => WorldSeed.stream(...args),
    delay: (s) => Ledger.network(s).delay,
    get power() {
      return HousePower
    },
    get retrofit() {
      return Retrofit
    },
    get air() {
      return CabinAir
    },
    get energy() {
      return Energy
    },
  })
})()

;(() => {
  'use strict'
  const { createPowerBayArt } = require('../src/power-bay-art.ts')
  globalThis.PowerBayArt = createPowerBayArt({
    get WorkshopArt() {
      return WorkshopArt
    },
    get Garage() {
      return Garage
    },
    get CabinAir() {
      return CabinAir
    },
    get PowerBayTools() {
      return PowerBayTools
    },
  })
})()

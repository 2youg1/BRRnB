;(() => {
  'use strict'
  const { createPowerBayTools } = require('../src/power-bay-tools.ts')
  globalThis.PowerBayTools = createPowerBayTools({
    get PowerBay() {
      return PowerBay
    },
    get PowerBayArt() {
      return PowerBayArt
    },
    get PowerBayBench() {
      return PowerBayBench
    },
    get WorkshopArt() {
      return WorkshopArt
    },
    get Garage() {
      return Garage
    },
  })
})()

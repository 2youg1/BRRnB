;(() => {
  'use strict'
  const { createProjection } = require('../src/projection.ts')
  globalThis.Projection = createProjection({
    get Garage() {
      return Garage
    },
    get Moisture() {
      return Moisture
    },
    get CabinAir() {
      return CabinAir
    },
  })
})()

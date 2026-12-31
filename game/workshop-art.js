;(() => {
  'use strict'
  const { createWorkshopArt } = require('../src/workshop-art.ts')
  globalThis.WorkshopArt = createWorkshopArt({
    get Motorpool() {
      return Motorpool
    },
    get Garage() {
      return Garage
    },
  })
})()

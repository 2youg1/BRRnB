;(() => {
  'use strict'
  const { createWorkshopBay } = require('../src/workshop-bay.ts')
  globalThis.WorkshopBay = createWorkshopBay({
    get Workshop() {
      return Workshop
    },
    get WorkshopArt() {
      return WorkshopArt
    },
    get W() {
      return W
    },
  })
})()

;(() => {
  'use strict'
  const { createWorkshopRoom } = require('../src/workshop-room.ts')
  globalThis.WorkshopRoom = createWorkshopRoom({
    get Workshop() {
      return Workshop
    },
    get WorkshopArt() {
      return WorkshopArt
    },
    get WorkshopBay() {
      return globalThis.WorkshopBay
    },
    get W() {
      return W
    },
    get Garage() {
      return Garage
    },
    get Faces() {
      return Faces
    },
    get Foreman() {
      return Foreman
    },
    get htmlText() {
      return htmlText
    },
  })
})()

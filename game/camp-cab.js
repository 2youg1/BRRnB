;(() => {
  'use strict'

  const { createCampCab } = require('../src/camp-cab.ts')
  globalThis.CampCab = createCampCab({
    get W() {
      return globalThis.W
    },
    get Camp() {
      return globalThis.Camp
    },
    get CampArt() {
      return globalThis.CampArt
    },
    get Parking() {
      return globalThis.Parking
    },
    get Moisture() {
      return globalThis.Moisture
    },
  })
})()

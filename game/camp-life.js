;(() => {
  'use strict'

  const { createCampLife } = require('../src/camp-life.ts')
  globalThis.CampLife = createCampLife({
    get W() {
      return globalThis.W
    },
    get Camp() {
      return globalThis.Camp
    },
    get CampArt() {
      return globalThis.CampArt
    },
    get CampCab() {
      return globalThis.CampCab
    },
    get CampSteer() {
      return globalThis.CampSteer
    },
    get Motorpool() {
      return globalThis.Motorpool
    },
  })
})()

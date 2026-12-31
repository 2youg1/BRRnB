;(() => {
  'use strict'

  const { createCampSteer } = require('../src/camp-steer.ts')
  globalThis.CampSteer = createCampSteer({
    get W() {
      return globalThis.W
    },
    get Camp() {
      return globalThis.Camp
    },
    get CampArt() {
      return globalThis.CampArt
    },
    get Motorpool() {
      return globalThis.Motorpool
    },
  })
})()

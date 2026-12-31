;(() => {
  'use strict'

  const { createCampRoom } = require('../src/camp-room.ts')
  globalThis.CampRoom = createCampRoom({
    get Camp() {
      return globalThis.Camp
    },
    get CampArt() {
      return globalThis.CampArt
    },
    get CampLife() {
      return globalThis.CampLife
    },
    get W() {
      return globalThis.W
    },
    get Energy() {
      return globalThis.Energy
    },
    get Retrofit() {
      return globalThis.Retrofit
    },
    get Fabrics() {
      return globalThis.Fabrics
    },
    get Parking() {
      return globalThis.Parking
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get Repose() {
      return globalThis.Repose
    },
    get CabinAir() {
      return globalThis.CabinAir
    },
    get Cargo() {
      return globalThis.Cargo
    },
  })
})()

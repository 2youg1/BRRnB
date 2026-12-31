;(() => {
  'use strict'
  const { createPowerBayRoom } = require('../src/power-bay-room.ts')
  globalThis.PowerBayRoom = createPowerBayRoom({
    get PowerBay() {
      return PowerBay
    },
    get PowerBayArt() {
      return PowerBayArt
    },
    get PowerBayTools() {
      return PowerBayTools
    },
    get HousePower() {
      return HousePower
    },
    get Retrofit() {
      return Retrofit
    },
    get Energy() {
      return Energy
    },
    get Motorpool() {
      return Motorpool
    },
    get CabinAir() {
      return CabinAir
    },
    get W() {
      return W
    },
  })
})()

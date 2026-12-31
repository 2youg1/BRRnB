;(() => {
  'use strict'
  const { createDriving } = require('../src/driving.ts')
  globalThis.Driving = createDriving({
    get W() {
      return W
    },
    get WorldSeed() {
      return WorldSeed
    },
    get Garage() {
      return Garage
    },
    get Energy() {
      return Energy
    },
    get Moisture() {
      return Moisture
    },
    get Metabolism() {
      return Metabolism
    },
    network: (storm) => Shangnanze.network(W.zones, storm),
    itinerary: (map, from, to) => Shangnanze.itinerary(map, from, to),
  })
})()

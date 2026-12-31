;(() => {
  'use strict'
  const { createTransit } = require('../src/transit.ts')
  globalThis.Transit = createTransit({
    get W() {
      return W
    },
    get Shangnanze() {
      return Shangnanze
    },
    get WorldSeed() {
      return WorldSeed
    },
    get Pressures() {
      return Pressures
    },
    get Streetside() {
      return Streetside
    },
    get Garage() {
      return Garage
    },
    get Parking() {
      return Parking
    },
    get Frost() {
      return Frost
    },
    get Hydration() {
      return Hydration
    },
    get Metabolism() {
      return Metabolism
    },
    network: (storm) => Shangnanze.network(W.zones, storm),
  })
})()

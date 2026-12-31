;(() => {
  'use strict'

  const { createHavenArt } = require('../src/haven-art.ts')
  globalThis.HavenArt = createHavenArt({
    get Haven() {
      return globalThis.Haven
    },
    get W() {
      return globalThis.W
    },
    get AtlasArt() {
      return globalThis.AtlasArt
    },
    get Winter() {
      return globalThis.Winter
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
    get Repose() {
      return globalThis.Repose
    },
    get Frost() {
      return globalThis.Frost
    },
  })
})()

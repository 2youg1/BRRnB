;(() => {
  'use strict'

  const { createHavenRoom } = require('../src/haven-room.ts')
  globalThis.HavenRoom = createHavenRoom({
    htmlText: (v) => htmlText(v),
    get HavenArt() {
      return globalThis.HavenArt
    },
    get Haven() {
      return globalThis.Haven
    },
    get W() {
      return globalThis.W
    },
    get Winter() {
      return globalThis.Winter
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
    get Frost() {
      return globalThis.Frost
    },
    get Hydration() {
      return globalThis.Hydration
    },
  })
})()

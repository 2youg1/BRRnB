;(() => {
  'use strict'
  const { createAirwaveArt } = require('../src/airwave-art.ts')
  globalThis.AirwaveArt = createAirwaveArt({
    get W() {
      return W
    },
    get WorldSeed() {
      return WorldSeed
    },
    get Expressions() {
      return Expressions
    },
  })
})()

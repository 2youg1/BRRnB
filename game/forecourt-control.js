;(() => {
  'use strict'
  const { createForecourtControl } = require('../src/forecourt-control.ts')
  globalThis.ForecourtControl = createForecourtControl({
    get Forecourt() {
      return Forecourt
    },
    get ForecourtArt() {
      return ForecourtArt
    },
    get Energy() {
      return Energy
    },
    get WorldSeed() {
      return WorldSeed
    },
  })
})()

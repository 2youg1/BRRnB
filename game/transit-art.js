;(() => {
  'use strict'
  const { createTransitArt } = require('../src/transit-art.ts')
  globalThis.TransitArt = createTransitArt({
    get Transit() {
      return Transit
    },
  })
})()

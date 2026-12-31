;(() => {
  'use strict'
  const { createMasthead } = require('../src/masthead.ts')
  globalThis.Masthead = createMasthead({
    get W() {
      return W
    },
    get Garage() {
      return Garage
    },
    get Motorpool() {
      return Motorpool
    },
  })
})()

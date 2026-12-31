;(() => {
  'use strict'
  const { createSolvency } = require('../src/solvency.ts')
  globalThis.Solvency = createSolvency({
    get W() {
      return W
    },
    get Parking() {
      return Parking
    },
    get Garage() {
      return Garage
    },
    get Benefits() {
      return Benefits
    },
    get Inn() {
      return Inn
    },
    get Motors() {
      return Motors
    },
    get Forecourt() {
      return Forecourt
    },
    get Coda() {
      return Coda
    },
  })
})()

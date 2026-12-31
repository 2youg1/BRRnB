;(() => {
  'use strict'
  const { createWorkshop } = require('../src/workshop.ts')
  globalThis.Workshop = createWorkshop({
    get W() {
      return W
    },
    get WorldSeed() {
      return WorldSeed
    },
    get Parking() {
      return Parking
    },
    get Garage() {
      return Garage
    },
    get Metabolism() {
      return Metabolism
    },
    get Workload() {
      return Workload
    },
    get Stories() {
      return Stories
    },
  })
})()

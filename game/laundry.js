;(() => {
  'use strict'

  const { createLaundry } = require('../src/laundry.ts')
  globalThis.Laundry = createLaundry({
    stream: (...args) => WorldSeed.stream(...args),
    get W() {
      return globalThis.W
    },
    get Fabrics() {
      return globalThis.Fabrics
    },
    get Dispatch() {
      return globalThis.Dispatch
    },
    get Commute() {
      return globalThis.Commute
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
    get Workload() {
      return globalThis.Workload
    },
  })
})()

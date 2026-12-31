;(() => {
  'use strict'
  const { createCommute } = require('../src/commute.ts')
  globalThis.Commute = createCommute({
    get Garage() {
      return Garage
    },
    get Pressures() {
      return Pressures
    },
    get Dispatch() {
      return Dispatch
    },
    get Disruption() {
      return Disruption
    },
    street: (z) => W.zones[z][0],
  })
})()

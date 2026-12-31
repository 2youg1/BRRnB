;(() => {
  'use strict'
  const { createDisruption } = require('../src/disruption.ts')
  globalThis.Disruption = createDisruption({
    get W() {
      return W
    },
    network: (storm) => Shangnanze.network(W.zones, storm),
  })
})()

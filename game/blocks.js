;(() => {
  'use strict'
  if (!globalThis.Admission) require('./admission.js')
  const { createBlocks } = require('../src/blocks.ts')
  globalThis.Blocks = createBlocks({
    storm: (s) => W.forecast(s).storm,
    connected: (s) => Charging.connected(s),
    canCharge: (s) => Moisture.canCharge(s),
    transfer: (...args) => Power.transfer(...args),
    get Benefits() {
      return Benefits
    },
    get Admission() {
      return Admission
    },
  })
})()

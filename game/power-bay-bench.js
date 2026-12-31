;(() => {
  'use strict'
  const { createPowerBayBench } = require('../src/power-bay-bench-view.ts')
  globalThis.PowerBayBench = createPowerBayBench({
    get PowerBayArt() {
      return PowerBayArt
    },
  })
})()

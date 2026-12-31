;(() => {
  'use strict'

  const { createLaundryBench } = require('../src/laundry-bench.ts')
  globalThis.LaundryBench = createLaundryBench({
    get Laundry() {
      return globalThis.Laundry
    },
  })
})()

;(() => {
  'use strict'

  const { createWaterpostArt } = require('../src/waterpost-art.ts')
  globalThis.WaterpostArt = createWaterpostArt({
    get Waterpost() {
      return globalThis.Waterpost
    },
    get Purse() {
      return globalThis.Purse
    },
  })
})()

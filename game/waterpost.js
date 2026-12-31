;(() => {
  'use strict'

  const { createWaterpost } = require('../src/waterpost.ts')
  globalThis.Waterpost = createWaterpost({
    get W() {
      return globalThis.W
    },
    get Exposure() {
      return globalThis.Exposure
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
    get Provisions() {
      return globalThis.Provisions
    },
    get Purse() {
      return globalThis.Purse
    },
    get Winter() {
      return globalThis.Winter
    },
    get Resale() {
      return globalThis.Resale
    },
    get Complications() {
      return globalThis.Complications
    },
    get Haven() {
      return globalThis.Haven
    },
  })
})()

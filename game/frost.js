;(() => {
  'use strict'

  const { createFrost } = require('../src/frost.ts')
  globalThis.Frost = createFrost({
    get W() {
      return globalThis.W
    },
    get Physiology() {
      return globalThis.Physiology
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
    get Outfit() {
      return globalThis.Outfit
    },
    get Winter() {
      return globalThis.Winter
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
    get Fabrics() {
      return globalThis.Fabrics
    },
    get Conditioning() {
      return globalThis.Conditioning
    },
    get Benefits() {
      return globalThis.Benefits
    },
    get Admission() {
      return globalThis.Admission
    },
  })
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Frost
})()

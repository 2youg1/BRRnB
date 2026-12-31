;(() => {
  'use strict'
  if (!globalThis.Hydration) require('./hydration.js')
  const { createPhysiology } = require('../src/physiology.ts')
  globalThis.Physiology = createPhysiology({
    hand: (s) => Frost.hand(s),
    get Metabolism() {
      return globalThis.Metabolism
    },
    get Rhinitis() {
      return globalThis.Rhinitis
    },
    get Habits() {
      return globalThis.Habits
    },
    get Palate() {
      return globalThis.Palate
    },
    get Conditioning() {
      return globalThis.Conditioning
    },
    get Outfit() {
      return globalThis.Outfit
    },
    get Provisions() {
      return globalThis.Provisions
    },
    get Pantry() {
      return globalThis.Pantry
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get Admission() {
      return globalThis.Admission
    },
  })
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Physiology
})()

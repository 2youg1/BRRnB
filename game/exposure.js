;(() => {
  'use strict'
  if (!globalThis.Frost) require('./frost.js')
  if (!globalThis.Hydration) require('./hydration.js')
  const { createExposure } = require('../src/exposure.ts')
  globalThis.Exposure = createExposure({
    weather: (s) => W.weather(s),
    zoneCount: () => globalThis.W?.zones?.length || 24,
    zone: (z) => W.zones[z][0],
    get Winter() {
      return globalThis.Winter
    },
    get Physiology() {
      return globalThis.Physiology
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get Fabrics() {
      return globalThis.Fabrics
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
    get Frost() {
      return globalThis.Frost
    },
    get Waterpost() {
      return globalThis.Waterpost
    },
    get Admission() {
      return globalThis.Admission
    },
    get Benefits() {
      return globalThis.Benefits
    },
    get Purse() {
      return globalThis.Purse
    },
    get Supply() {
      return globalThis.Supply
    },
    get Pantry() {
      return globalThis.Pantry
    },
  })
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Exposure
})()

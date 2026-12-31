;(() => {
  'use strict'

  const { createInn } = require('../src/inn.ts')
  globalThis.Inn = createInn({
    stream: (...args) => WorldSeed.stream(...args),
    get Winter() {
      return globalThis.Winter
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get Charging() {
      return globalThis.Charging
    },
    get Power() {
      return globalThis.Power
    },
    get Purse() {
      return globalThis.Purse
    },
    get Shangnanze() {
      return globalThis.Shangnanze
    },
    get Repose() {
      return globalThis.Repose
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
  })
})()

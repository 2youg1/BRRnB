;(() => {
  'use strict'

  const { createFoley } = require('../src/foley.ts')
  globalThis.Foley = createFoley({
    get AudioContext() {
      return globalThis.AudioContext || globalThis.webkitAudioContext
    },
    get Rhinitis() {
      return globalThis.Rhinitis
    },
    get Coda() {
      return globalThis.Coda
    },
    get Platform() {
      return globalThis.Platform
    },
    get Bath() {
      return globalThis.Bath
    },
    get Mixology() {
      return globalThis.Mixology
    },
    get Galley() {
      return globalThis.Galley
    },
    get Camp() {
      return globalThis.Camp
    },
    get Laundry() {
      return globalThis.Laundry
    },
    get Driving() {
      return globalThis.Driving
    },
    get Motorpool() {
      return globalThis.Motorpool
    },
    get Motors() {
      return globalThis.Motors
    },
  })
})()

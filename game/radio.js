;(() => {
  'use strict'

  const { createRadio } = require('../src/radio.ts')
  globalThis.Radio = createRadio({
    get AudioContext() {
      return globalThis.AudioContext || globalThis.webkitAudioContext
    },
    get Airwave() {
      return globalThis.Airwave
    },
    get Driving() {
      return globalThis.Driving
    },
    get W() {
      return globalThis.W
    },
    get Pantry() {
      return globalThis.Pantry
    },
    get Winter() {
      return globalThis.Winter
    },
    get Frost() {
      return globalThis.Frost
    },
    get Rhinitis() {
      return globalThis.Rhinitis
    },
    get Dispatch() {
      return globalThis.Dispatch
    },
    get Coda() {
      return globalThis.Coda
    },
    get Foley() {
      return globalThis.Foley
    },
  })
})()

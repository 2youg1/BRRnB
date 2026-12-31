;(() => {
  'use strict'

  const { createBath } = require('../src/bath.ts')
  globalThis.Bath = createBath({
    stream: (...args) => WorldSeed.stream(...args),
    get Shangnanze() {
      return globalThis.Shangnanze
    },
    get W() {
      return globalThis.W
    },
    get Winter() {
      return globalThis.Winter
    },
    get Pressures() {
      return globalThis.Pressures
    },
    get Dispatch() {
      return globalThis.Dispatch
    },
  })
})()

;(() => {
  'use strict'
  const { createNightmail } = require('../src/nightmail.ts')
  globalThis.Nightmail = createNightmail({
    get W() {
      return W
    },
    get WorldSeed() {
      return WorldSeed
    },
    get Faces() {
      return globalThis.Faces
    },
  })
})()

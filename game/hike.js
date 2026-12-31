;(() => {
  'use strict'

  const { createHike } = require('../src/hike.ts')
  globalThis.Hike = createHike({
    get W() {
      return globalThis.W
    },
    get Faces() {
      return globalThis.Faces
    },
    get Shangnanze() {
      return globalThis.Shangnanze
    },
    get Frost() {
      return globalThis.Frost
    },
    get Exposure() {
      return globalThis.Exposure
    },
    get Streetside() {
      return globalThis.Streetside
    },
  })
})()

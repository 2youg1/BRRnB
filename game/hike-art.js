;(() => {
  'use strict'

  const { createHikeArt } = require('../src/hike-art.ts')
  globalThis.HikeArt = createHikeArt({
    get Hike() {
      return globalThis.Hike
    },
  })
})()

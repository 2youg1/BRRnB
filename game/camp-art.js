;(() => {
  'use strict'

  const { createCampArt } = require('../src/camp-art.ts')
  globalThis.CampArt = createCampArt({
    get W() {
      return globalThis.W
    },
    get Camp() {
      return globalThis.Camp
    },
  })
})()

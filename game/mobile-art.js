;(() => {
  'use strict'
  const { createMobileArt } = require('../src/mobile-art.ts')
  globalThis.MobileArt = createMobileArt({
    get W() {
      return W
    },
  })
})()

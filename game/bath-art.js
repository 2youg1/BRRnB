;(() => {
  'use strict'

  const { createBathArt } = require('../src/bath-art.ts')
  globalThis.BathArt = createBathArt({
    get Bath() {
      return globalThis.Bath
    },
    get W() {
      return globalThis.W
    },
  })
})()

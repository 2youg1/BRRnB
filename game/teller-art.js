;(() => {
  'use strict'
  const { createTellerArt } = require('../src/teller-art.ts')
  globalThis.TellerArt = createTellerArt({
    get W() {
      return W
    },
  })
})()

;(() => {
  'use strict'
  const { createForecourtArt } = require('../src/forecourt-art.ts')
  globalThis.ForecourtArt = createForecourtArt({
    get Motorpool() {
      return Motorpool
    },
  })
})()

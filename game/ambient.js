;(() => {
  'use strict'
  const { createAmbient } = require('../src/ambient.ts')
  globalThis.animateCity = createAmbient({
    get Masthead() {
      return globalThis.Masthead
    },
    get Coda() {
      return globalThis.Coda
    },
    get Atlas() {
      return globalThis.Atlas
    },
  })
})()

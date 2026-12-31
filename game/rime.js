;(() => {
  'use strict'
  const { createRime } = require('../src/rime.ts')
  globalThis.Rime = createRime({
    get Frost() {
      return Frost
    },
  })
})()

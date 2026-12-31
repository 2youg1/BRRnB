;(() => {
  'use strict'

  const { createComplications } = require('../src/complications.ts')
  globalThis.Complications = createComplications({
    get Conditioning() {
      return globalThis.Conditioning
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
  })
})()

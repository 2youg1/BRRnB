;(() => {
  'use strict'

  const { createDockArt } = require('../src/dock-art.ts')
  globalThis.DockArt = createDockArt({
    get W() {
      return globalThis.W
    },
    get Motorpool() {
      return globalThis.Motorpool
    },
  })
})()

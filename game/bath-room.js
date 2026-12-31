;(() => {
  'use strict'

  const { createBathRoom } = require('../src/bath-room.ts')
  globalThis.BathRoom = createBathRoom({
    htmlText: (t) => htmlText(t),
    get Bath() {
      return globalThis.Bath
    },
    get BathArt() {
      return globalThis.BathArt
    },
    get W() {
      return globalThis.W
    },
  })
})()

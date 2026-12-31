;(() => {
  'use strict'
  const { createGalleyRoom } = require('../src/galley-room.ts')
  globalThis.GalleyRoom = createGalleyRoom(globalThis)
})()

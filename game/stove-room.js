;(() => {
  'use strict'
  const { createStoveRoom } = require('../src/stove-room.ts')
  globalThis.StoveRoom = createStoveRoom(globalThis)
})()

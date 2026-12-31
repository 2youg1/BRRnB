;(() => {
  'use strict'
  const { createHawkerRoom } = require('../src/hawker-room.ts')
  globalThis.HawkerRoom = createHawkerRoom(globalThis)
})()

;(() => {
  'use strict'
  const { createPickupRoom } = require('../src/pickup-room.ts')
  globalThis.PickupRoom = createPickupRoom(globalThis)
})()

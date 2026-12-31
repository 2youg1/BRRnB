;(() => {
  'use strict'
  const { createSalvageRoom } = require('../src/salvage-room.ts')
  globalThis.SalvageRoom = createSalvageRoom(globalThis)
})()

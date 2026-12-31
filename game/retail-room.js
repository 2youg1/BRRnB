;(() => {
  'use strict'
  const { createRetailRoom } = require('../src/retail-room.ts')
  globalThis.RetailRoom = createRetailRoom(globalThis)
})()

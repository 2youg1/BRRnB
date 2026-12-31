;(() => {
  'use strict'
  const { createBarRoom } = require('../src/bar-room.ts')
  globalThis.BarRoom = createBarRoom(globalThis)
})()

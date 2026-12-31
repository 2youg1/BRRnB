;(() => {
  'use strict'
  const { createProduceRoom } = require('../src/produce-room.ts')
  globalThis.ProduceRoom = createProduceRoom(globalThis)
})()

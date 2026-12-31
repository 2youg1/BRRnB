;(() => {
  'use strict'

  const { createHikeRoom } = require('../src/hike-room.ts')
  globalThis.HikeRoom = createHikeRoom({
    get Hike() {
      return globalThis.Hike
    },
    get HikeArt() {
      return globalThis.HikeArt
    },
    get Exposure() {
      return globalThis.Exposure
    },
  })
})()

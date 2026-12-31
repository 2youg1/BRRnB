;(() => {
  'use strict'

  const { createWaterpostRoom } = require('../src/waterpost-room.ts')
  globalThis.WaterpostRoom = createWaterpostRoom({
    get Waterpost() {
      return globalThis.Waterpost
    },
    get WaterpostArt() {
      return globalThis.WaterpostArt
    },
    get W() {
      return globalThis.W
    },
    get Purse() {
      return globalThis.Purse
    },
  })
})()

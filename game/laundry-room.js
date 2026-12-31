;(() => {
  'use strict'

  const { createLaundryRoom } = require('../src/laundry-room.ts')
  globalThis.LaundryRoom = createLaundryRoom({
    get Laundry() {
      return globalThis.Laundry
    },
    get LaundryBench() {
      return globalThis.LaundryBench
    },
    get W() {
      return globalThis.W
    },
    get Commute() {
      return globalThis.Commute
    },
    get Fabrics() {
      return globalThis.Fabrics
    },
  })
})()

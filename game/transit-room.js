;(() => {
  'use strict'
  const { createTransitRoom } = require('../src/transit-room.ts')
  globalThis.TransitRoom = createTransitRoom({
    get Transit() {
      return Transit
    },
    get TransitArt() {
      return TransitArt
    },
    get W() {
      return W
    },
    get Frost() {
      return Frost
    },
    get Purse() {
      return Purse
    },
    get Shangnanze() {
      return Shangnanze
    },
    get htmlText() {
      return htmlText
    },
  })
})()

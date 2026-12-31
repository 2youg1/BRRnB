;(() => {
  'use strict'

  const { createInnRoom } = require('../src/inn-room.ts')
  globalThis.InnRoom = createInnRoom({
    htmlText: (v) => htmlText(v),
    get Inn() {
      return globalThis.Inn
    },
    get InnArt() {
      return globalThis.InnArt
    },
    get W() {
      return globalThis.W
    },
    get Repose() {
      return globalThis.Repose
    },
    get StreetCat() {
      return globalThis.StreetCat
    },
    get Shangnanze() {
      return globalThis.Shangnanze
    },
    get Winter() {
      return globalThis.Winter
    },
    get Purse() {
      return globalThis.Purse
    },
    get Parking() {
      return globalThis.Parking
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
    get Habits() {
      return globalThis.Habits
    },
  })
})()

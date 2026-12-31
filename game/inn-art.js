;(() => {
  'use strict'

  const { createInnArt } = require('../src/inn-art.ts')
  globalThis.InnArt = createInnArt({
    get Inn() {
      return globalThis.Inn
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
  })
})()

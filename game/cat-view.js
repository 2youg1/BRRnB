;(() => {
  'use strict'
  if (!globalThis.StreetCat) require('./street-cat.js')
  const { createCatView } = require('../src/cat-view.ts')
  globalThis.CatView = createCatView({
    Icon: (key) => Icon(key),
    get StreetCat() {
      return globalThis.StreetCat
    },
    get W() {
      return globalThis.W
    },
    get Grocer() {
      return globalThis.Grocer
    },
    get Aisle() {
      return globalThis.Aisle
    },
    get Provisions() {
      return globalThis.Provisions
    },
  })
})()

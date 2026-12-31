;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createAvenue } = require('../src/avenue.ts')
  globalThis.Avenue = createAvenue({
    get W() {
      return globalThis.W
    },
    get StreetCat() {
      return globalThis.StreetCat
    },
    get Lottery() {
      return globalThis.Lottery
    },
    get htmlText() {
      return htmlText
    },
  })
})()

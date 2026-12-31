;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createAtlas } = require('../src/atlas.ts')
  globalThis.Atlas = createAtlas({
    get W() {
      return W
    },
    get Winter() {
      return Winter
    },
    get Dispatch() {
      return Dispatch
    },
    get Garage() {
      return Garage
    },
    get Places() {
      return Places
    },
    get Supply() {
      return Supply
    },
    get Trades() {
      return Trades
    },
    get Lottery() {
      return globalThis.Lottery
    },
    get Faces() {
      return Faces
    },
    get Parking() {
      return Parking
    },
    get Icon() {
      return Icon
    },
    get htmlText() {
      return htmlText
    },
  })
})()

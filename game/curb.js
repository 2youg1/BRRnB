;(() => {
  'use strict'
  const { createCurb } = require('../src/curb.ts')
  globalThis.Curb = createCurb({
    get W() {
      return W
    },
    get Garage() {
      return Garage
    },
    get Winter() {
      return Winter
    },
    get Frost() {
      return Frost
    },
    get StreetCat() {
      return StreetCat
    },
    get RoadArt() {
      return RoadArt
    },
    get Galley() {
      return Galley
    },
    get Parking() {
      return Parking
    },
    get CatView() {
      return CatView
    },
    get htmlText() {
      return htmlText
    },
  })
})()

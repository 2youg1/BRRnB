;(() => {
  'use strict'
  if (!globalThis.Film) require('./film.js')
  if (!globalThis.htmlText) require('./plain-text.js')
  if (!globalThis.WorldSeed) require('./seeds.js')
  const { createRoadArt } = require('../src/road-art.ts')
  globalThis.RoadArt = createRoadArt({
    get W() {
      return globalThis.W
    },
    get Cockpit() {
      return Cockpit
    },
    get Motorpool() {
      return Motorpool
    },
    get Garage() {
      return Garage
    },
    get Cargo() {
      return Cargo
    },
    get htmlText() {
      return htmlText
    },
  })
})()

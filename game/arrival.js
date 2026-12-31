;(() => {
  'use strict'
  const { createArrival } = require('../src/arrival.ts')
  globalThis.Arrival = createArrival({
    get AIAccount() {
      return AIAccount
    },
    get AskDesk() {
      return AskDesk
    },
    get RoadArt() {
      return RoadArt
    },
    get Eviction() {
      return Eviction
    },
    get Icon() {
      return Icon
    },
    get W() {
      return W
    },
  })
})()

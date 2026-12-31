;(() => {
  'use strict'
  const { createMobile } = require('../src/mobile.ts')
  globalThis.Mobile = createMobile({
    get W() {
      return W
    },
    get WorldSeed() {
      return WorldSeed
    },
    get Charging() {
      return Charging
    },
    get Purse() {
      return Purse
    },
    get Moisture() {
      return Moisture
    },
    get Power() {
      return Power
    },
    get Driving() {
      return Driving
    },
  })
})()

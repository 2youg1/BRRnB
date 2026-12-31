;(() => {
  'use strict'
  const { createMobileMotion } = require('../src/mobile-motion.ts')
  globalThis.MobileMotion = createMobileMotion({
    get MobileArt() {
      return MobileArt
    },
    get Mobile() {
      return Mobile
    },
    get Moisture() {
      return Moisture
    },
    get Charging() {
      return Charging
    },
  })
})()

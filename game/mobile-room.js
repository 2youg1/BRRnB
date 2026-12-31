;(() => {
  'use strict'
  const { createMobileRoom } = require('../src/mobile-room.ts')
  globalThis.MobileRoom = createMobileRoom({
    get MobileArt() {
      return MobileArt
    },
    get MobileMotion() {
      return MobileMotion
    },
    get Mobile() {
      return Mobile
    },
    get Power() {
      return Power
    },
    get Charging() {
      return Charging
    },
    get Garage() {
      return Garage
    },
    get Purse() {
      return Purse
    },
    get W() {
      return W
    },
    get Moisture() {
      return Moisture
    },
  })
})()

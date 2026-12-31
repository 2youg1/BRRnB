;(() => {
  'use strict'
  const { createForecourtRoom } = require('../src/forecourt-room.ts')
  globalThis.ForecourtRoom = createForecourtRoom({
    get Forecourt() {
      return Forecourt
    },
    get ForecourtControl() {
      return ForecourtControl
    },
    get W() {
      return W
    },
    get Garage() {
      return Garage
    },
    get Motorpool() {
      return Motorpool
    },
    get Energy() {
      return Energy
    },
    get Vendor() {
      return Vendor
    },
    get Metabolism() {
      return Metabolism
    },
    get Habits() {
      return Habits
    },
  })
})()

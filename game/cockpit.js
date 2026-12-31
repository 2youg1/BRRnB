;(() => {
  'use strict'
  const { createCockpit } = require('../src/cockpit.ts')
  globalThis.Cockpit = createCockpit({
    get W() {
      return W
    },
    get Driving() {
      return Driving
    },
    get Motorpool() {
      return Motorpool
    },
    get Garage() {
      return Garage
    },
    get Airwave() {
      return Airwave
    },
    get DriveArt() {
      return DriveArt
    },
    get Frost() {
      return Frost
    },
    get Exposure() {
      return Exposure
    },
    get Bench() {
      return Bench
    },
    get Radio() {
      return Radio
    },
    get htmlText() {
      return htmlText
    },
  })
})()

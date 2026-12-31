;(() => {
  'use strict'
  if (!globalThis.TestTrack) require('./test-track.js')
  const { createMotors } = require('../src/motors.ts')
  globalThis.Motors = createMotors({
    get Garage() {
      return Garage
    },
    get Motorpool() {
      return Motorpool
    },
    get Parking() {
      return Parking
    },
    get WorldSeed() {
      return WorldSeed
    },
    get W() {
      return W
    },
    get Metabolism() {
      return Metabolism
    },
    get Frost() {
      return Frost
    },
    get Solvency() {
      return Solvency
    },
  })
})()

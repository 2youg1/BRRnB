;(() => {
  'use strict'
  const { createMotorsCab } = require('../src/motors-cab.ts')
  globalThis.MotorsCab = createMotorsCab({
    get Motors() {
      return Motors
    },
    get Motorpool() {
      return Motorpool
    },
    get MotorsRoad() {
      return MotorsRoad
    },
  })
})()

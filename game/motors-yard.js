;(() => {
  'use strict'
  const { createMotorsYard } = require('../src/motors-yard.ts')
  globalThis.MotorsYard = createMotorsYard({
    get Motors() {
      return Motors
    },
    get Motorpool() {
      return Motorpool
    },
    get Garage() {
      return Garage
    },
    get W() {
      return W
    },
    get Foreman() {
      return Foreman
    },
  })
})()

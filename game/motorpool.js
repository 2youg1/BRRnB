;(() => {
  'use strict'
  const { createMotorpool } = require('../src/motorpool.ts')
  globalThis.Motorpool = createMotorpool({
    get W() {
      return W
    },
    get Resale() {
      return Resale
    },
    get Motors() {
      return globalThis.Motors
    },
    get Garage() {
      return globalThis.Garage
    },
    meter: (car) => globalThis.Energy?.status?.(car),
  })
})()

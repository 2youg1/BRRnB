;(() => {
  'use strict'
  const { createEnergy } = require('../src/energy.ts')
  globalThis.Energy = createEnergy({
    get W() {
      return W
    },
    get Disruption() {
      return Disruption
    },
    get Motorpool() {
      return Motorpool
    },
    get Garage() {
      return Garage
    },
    get CabinAir() {
      return CabinAir
    },
    get Frost() {
      return Frost
    },
    get Metabolism() {
      return Metabolism
    },
    get Forecourt() {
      return Forecourt
    },
    get PowerBay() {
      return PowerBay
    },
    moveIssue: (s) => globalThis.Metabolism?.moveIssue(s),
    view(s, ui) {
      if (!globalThis.ForecourtRoom) require('./forecourt-room.js')
      return ForecourtRoom.entrance(s, ui)
    },
  })
})()

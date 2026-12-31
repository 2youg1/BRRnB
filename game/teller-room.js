;(() => {
  'use strict'
  const { createTellerRoom } = require('../src/teller-room.ts')
  globalThis.TellerRoom = createTellerRoom({
    get TellerArt() {
      return TellerArt
    },
    get Teller() {
      return Teller
    },
    get Ledger() {
      return Ledger
    },
    get Garage() {
      return Garage
    },
    get Purse() {
      return Purse
    },
    get Solvency() {
      return Solvency
    },
    get Benefits() {
      return Benefits
    },
    get Charging() {
      return Charging
    },
    get W() {
      return W
    },
    get htmlText() {
      return htmlText
    },
  })
})()

;(() => {
  'use strict'
  const { createPurse } = require('../src/purse.ts')
  globalThis.Purse = createPurse({
    get W() {
      return W
    },
    get Ledger() {
      return Ledger
    },
    get Power() {
      return Power
    },
    get Charging() {
      return Charging
    },
    get Moisture() {
      return Moisture
    },
    get Admission() {
      return Admission
    },
  })
})()

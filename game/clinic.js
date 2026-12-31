;(() => {
  'use strict'

  const { createClinic } = require('../src/clinic.ts')
  globalThis.Clinic = createClinic({
    get W() {
      return globalThis.W
    },
    get Conditioning() {
      return globalThis.Conditioning
    },
    get Complications() {
      return globalThis.Complications
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
    get Benefits() {
      return globalThis.Benefits
    },
    get Purse() {
      return globalThis.Purse
    },
    get Outpatient() {
      return globalThis.Outpatient
    },
  })
})()

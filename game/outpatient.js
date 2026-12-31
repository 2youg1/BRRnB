;(() => {
  'use strict'

  const { createOutpatient } = require('../src/outpatient.ts')
  globalThis.Outpatient = createOutpatient({
    get W() {
      return globalThis.W
    },
    get Conditioning() {
      return globalThis.Conditioning
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
    get Clinic() {
      return globalThis.Clinic
    },
    get Rhinitis() {
      return globalThis.Rhinitis
    },
  })
})()

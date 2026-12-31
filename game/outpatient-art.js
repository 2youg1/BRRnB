;(() => {
  'use strict'

  const { createOutpatientArt } = require('../src/outpatient-art.ts')
  globalThis.OutpatientArt = createOutpatientArt({
    get Outpatient() {
      return globalThis.Outpatient
    },
    get Clinic() {
      return globalThis.Clinic
    },
    get Conditioning() {
      return globalThis.Conditioning
    },
    get Rhinitis() {
      return globalThis.Rhinitis
    },
    get Purse() {
      return globalThis.Purse
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
  })
})()

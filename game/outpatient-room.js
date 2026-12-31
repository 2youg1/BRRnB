;(() => {
  'use strict'

  const { createOutpatientRoom } = require('../src/outpatient-room.ts')
  globalThis.OutpatientRoom = createOutpatientRoom({
    htmlText: (v) => htmlText(v),
    get Outpatient() {
      return globalThis.Outpatient
    },
    get OutpatientArt() {
      return globalThis.OutpatientArt
    },
    get Clinic() {
      return globalThis.Clinic
    },
    get Benefits() {
      return globalThis.Benefits
    },
    get Rhinitis() {
      return globalThis.Rhinitis
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
    get Purse() {
      return globalThis.Purse
    },
    get W() {
      return globalThis.W
    },
  })
})()

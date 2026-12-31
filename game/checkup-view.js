;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createCheckupView } = require('../src/checkup-view.ts')
  globalThis.CheckupView = createCheckupView({
    htmlText: (v) => htmlText(v),
    get W() {
      return globalThis.W
    },
    get Clinic() {
      return globalThis.Clinic
    },
    get Conditioning() {
      return globalThis.Conditioning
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
  })
})()

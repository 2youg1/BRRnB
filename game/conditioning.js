;(() => {
  'use strict'
  const { createConditioning } = require('../src/conditioning.ts')
  globalThis.Conditioning = createConditioning({
    seedAt: (...args) => W.seedAt(...args),
    active: (...args) => Clinic.active(...args),
    treat: (s, api) => globalThis.Complications?.treat(s, api),
  })
})()

;(() => {
  'use strict'
  if (!globalThis.Conditioning) require('./conditioning.js')
  if (!globalThis.Hydration) require('./hydration.js')
  if (!globalThis.Palate) require('./palate.js')
  const { createMetabolism } = require('../src/metabolism.ts')
  globalThis.Metabolism = createMetabolism({
    Conditioning,
    Palate,
    seedAt: (...args) => W.seedAt(...args),
    get Habits() {
      return Habits
    },
    get Provisions() {
      return globalThis.Provisions
    },
  })
  if (!globalThis.Habits) require('./habits.js')
})()

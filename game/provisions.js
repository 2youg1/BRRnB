;(() => {
  'use strict'
  if (!globalThis.Sections) require('./sections.js')
  if (!globalThis.Metabolism) require('./metabolism.js')
  if (!globalThis.FoodLabels) require('./food-labels.js')
  if (!globalThis.Outfit) require('./outfit.js')
  const { createProvisions } = require('../src/provisions.ts')
  globalThis.Provisions = createProvisions(globalThis)
})()

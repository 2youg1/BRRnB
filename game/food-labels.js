;(() => {
  'use strict'
  const { label } = require('../src/food-labels.ts')
  globalThis.FoodLabels = Object.freeze({ label })
})()

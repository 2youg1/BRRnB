;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createMealChart } = require('../src/mealchart.ts')
  globalThis.MealChart = createMealChart(globalThis)
})()

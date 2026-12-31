;(() => {
  'use strict'
  const { createIngredients } = require('../src/ingredients.ts')
  globalThis.Ingredients = createIngredients(globalThis)
})()

;(() => {
  'use strict'
  const { createKitchen } = require('../src/kitchen.ts')
  globalThis.Kitchen = createKitchen(globalThis)
})()

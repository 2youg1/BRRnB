;(() => {
  'use strict'
  const { createVendor } = require('../src/vendor.ts')
  globalThis.Vendor = createVendor(globalThis)
})()

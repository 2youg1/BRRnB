;(() => {
  'use strict'
  const { createFabrics } = require('../src/fabrics.ts')
  globalThis.Fabrics = createFabrics({
    shopKeys: (s) => W.shopKeys(s),
    shop: (s, id) => Supply.shop(s, id),
    zoneName: (zone) => W.zones[zone][0],
    meter: (s) => Moisture.meter(s),
  })
})()

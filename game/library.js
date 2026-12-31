;(() => {
  'use strict'
  const { createSources } = require('../src/sources.ts')
  const { createLibrary } = require('../src/library.ts')
  const counter = createSources({
    weather: (s) => W.weather(s),
    tired: (s) => Physiology.tired(s),
    canCharge: (s) => Moisture.canCharge(s),
    seedAt: (...args) => W.seedAt(...args),
  })
  globalThis.Sources = counter
  globalThis.Library = createLibrary(
    {
      here: (s, z) => Blocks.here(s, z),
      plan: (s, z, floor) => Blocks.plan(s, z, floor),
      draft: (s, id) => Study.draft(s, id),
      margin: (s, id, row) => Study.margin(s, id, row),
    },
    counter
  )
})()

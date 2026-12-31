;(() => {
  'use strict'
  const { createClimate } = require('../src/climate.ts')
  globalThis.Climate = createClimate({
    weather: (s, t, z) => W.weather(s, t, z),
    outlook: (s, tier) => W.outlook(s, tier),
    publicSpell: (s) => Winter.publicSpell(s),
  })
})()

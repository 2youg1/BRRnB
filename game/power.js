;(() => {
  'use strict'
  const { createPower } = require('../src/power.ts')
  globalThis.Power = createPower({
    get moisture() {
      return globalThis.Moisture
    },
    live: (s, seconds) => Charging.live(s, seconds),
    outside: (s) => W.temperature(s),
  })
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Power
})()

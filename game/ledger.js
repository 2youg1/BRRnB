;(() => {
  'use strict'
  const { createLedger } = require('../src/ledger.ts')
  globalThis.Ledger = createLedger({ grid: (s, z) => globalThis.Disruption?.grid?.(s, z) })
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Ledger
})()

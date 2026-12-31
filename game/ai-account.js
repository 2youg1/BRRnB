;(() => {
  'use strict'
  const { createAIAccount } = require('../src/ai-account.ts')
  globalThis.AIAccount = createAIAccount({
    get W() {
      return W
    },
    get Ledger() {
      return Ledger
    },
    get Venues() {
      return Venues
    },
  })
})()

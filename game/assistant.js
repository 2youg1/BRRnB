;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createAskDesk } = require('../src/assistant.ts')
  globalThis.AskDesk = createAskDesk({
    get W() {
      return W
    },
    get AIAccount() {
      return AIAccount
    },
    get Answers() {
      return Answers
    },
    get Provisions() {
      return Provisions
    },
    get Rhinitis() {
      return Rhinitis
    },
    get Places() {
      return Places
    },
    get Expressions() {
      return globalThis.Expressions
    },
    get Ledger() {
      return Ledger
    },
    get Aisle() {
      return globalThis.Aisle
    },
    get Library() {
      return Library
    },
    htmlText: (text) => htmlText(text),
  })
})()

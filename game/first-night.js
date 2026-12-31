;(() => {
  'use strict'
  const { createFirstNight } = require('../src/first-night.ts')
  globalThis.FirstNight = createFirstNight({
    get Metabolism() {
      return Metabolism
    },
    get Grocer() {
      return Grocer
    },
    get Trades() {
      return Trades
    },
    get Provisions() {
      return Provisions
    },
    get AIAccount() {
      return AIAccount
    },
    get W() {
      return W
    },
    get Aisle() {
      return Aisle
    },
    get Cargo() {
      return Cargo
    },
    get AskDesk() {
      return AskDesk
    },
  })
})()

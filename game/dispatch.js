;(() => {
  'use strict'
  const { createDispatch } = require('../src/dispatch.ts')
  globalThis.Dispatch = createDispatch({
    get W() {
      return W
    },
    get Trades() {
      return Trades
    },
    get Benefits() {
      return Benefits
    },
    get Post() {
      return Post
    },
    get Pressures() {
      return Pressures
    },
    get Workload() {
      return Workload
    },
    get Market() {
      return Market
    },
    get Ledger() {
      return Ledger
    },
    get Commute() {
      return globalThis.Commute
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
  })
})()

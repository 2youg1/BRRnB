;(() => {
  'use strict'
  const { createWorkdesk } = require('../src/workdesk.ts')
  globalThis.Workdesk = createWorkdesk({
    get W() {
      return W
    },
    get Shangnanze() {
      return Shangnanze
    },
    get Garage() {
      return Garage
    },
    get Trades() {
      return Trades
    },
    get Dispatch() {
      return Dispatch
    },
    get Admission() {
      return Admission
    },
    get Exposure() {
      return Exposure
    },
    get Bench() {
      return Bench
    },
    get Blocks() {
      return Blocks
    },
    get Journey() {
      return Journey
    },
    get Academy() {
      return Academy
    },
    get Vendor() {
      return Vendor
    },
    get Grocer() {
      return Grocer
    },
    get Venues() {
      return Venues
    },
    get Habits() {
      return Habits
    },
    get Commute() {
      return globalThis.Commute
    },
    htmlText: (text) => htmlText(text),
  })
})()

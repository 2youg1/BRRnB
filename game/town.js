;(() => {
  'use strict'
  const { createTown } = require('../src/town.ts')
  globalThis.Town = createTown({
    get W() {
      return W
    },
    get Blocks() {
      return Blocks
    },
    get Avenue() {
      return Avenue
    },
    get TowerArt() {
      return globalThis.TowerArt
    },
    get Faces() {
      return Faces
    },
    get Library() {
      return Library
    },
    get Dispatch() {
      return Dispatch
    },
    get Trades() {
      return Trades
    },
    get Academy() {
      return Academy
    },
    get Bench() {
      return Bench
    },
    get Commute() {
      return globalThis.Commute
    },
  })
})()

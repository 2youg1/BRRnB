;(() => {
  'use strict'

  const { createDockRoom } = require('../src/dock-room.ts')
  globalThis.DockRoom = createDockRoom({
    htmlText: (v) => htmlText(v),
    get Dock() {
      return globalThis.Dock
    },
    get DockArt() {
      return globalThis.DockArt
    },
    get W() {
      return globalThis.W
    },
    get Exposure() {
      return globalThis.Exposure
    },
    get Admission() {
      return globalThis.Admission
    },
    get Motorpool() {
      return globalThis.Motorpool
    },
    get Bench() {
      return globalThis.Bench
    },
    get Cargo() {
      return globalThis.Cargo
    },
  })
})()

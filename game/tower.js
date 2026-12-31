;(() => {
  'use strict'
  const { createTowerArt } = require('../src/tower.ts')
  globalThis.TowerArt = createTowerArt({
    get Blocks() {
      return Blocks
    },
    get W() {
      return W
    },
  })
})()

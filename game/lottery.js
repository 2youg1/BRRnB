;(() => {
  'use strict'
  const { createLottery } = require('../src/lottery.ts')
  globalThis.Lottery = createLottery(globalThis)
})()

;(() => {
  'use strict'
  const { createLotteryRoom } = require('../src/lottery-room.ts')
  globalThis.LotteryRoom = createLotteryRoom(globalThis)
})()

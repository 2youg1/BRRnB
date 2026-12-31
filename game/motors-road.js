;(() => {
  'use strict'
  const { createMotorsRoad } = require('../src/motors-road.ts')
  globalThis.MotorsRoad = createMotorsRoad({
    get Motors() {
      return Motors
    },
  })
})()

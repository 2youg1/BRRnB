;(() => {
  'use strict'

  const { createDriveArt } = require('../src/drive-art.ts')
  globalThis.DriveArt = createDriveArt({
    get MotorsRoad() {
      return globalThis.MotorsRoad
    },
    get Motorpool() {
      return globalThis.Motorpool
    },
  })
})()

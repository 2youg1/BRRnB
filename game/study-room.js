;(() => {
  'use strict'

  const { createStudyRoom } = require('../src/study-room.ts')
  globalThis.StudyRoom = createStudyRoom({
    get Study() {
      return globalThis.Study
    },
    get StudyArt() {
      return globalThis.StudyArt
    },
    get Blocks() {
      return globalThis.Blocks
    },
    get Purse() {
      return globalThis.Purse
    },
  })
})()

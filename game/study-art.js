;(() => {
  'use strict'

  const { createStudyArt } = require('../src/study-art.ts')
  globalThis.StudyArt = createStudyArt({
    get W() {
      return globalThis.W
    },
  })
})()

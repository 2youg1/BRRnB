;(() => {
  'use strict'
  const { createStudy } = require('../src/study.ts')
  globalThis.Study = createStudy({
    get Blocks() {
      return Blocks
    },
    get Library() {
      return Library
    },
    visitPlan: (s, z, site) => W.visitPlan(s, z, site),
    zoneName: (z) => W.zones[z][0],
  })
})()

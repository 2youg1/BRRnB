;(() => {
  'use strict'
  const { createGridline } = require('../src/gridline.ts')
  globalThis.Gridline = createGridline({
    get W() {
      return W
    },
    get Icon() {
      return Icon
    },
    get Disruption() {
      return Disruption
    },
    get Library() {
      return Library
    },
  })
})()

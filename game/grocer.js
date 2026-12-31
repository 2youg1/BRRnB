;(() => {
  'use strict'
  const { createGrocer } = require('../src/grocer.ts')
  globalThis.Grocer = createGrocer(globalThis)
})()

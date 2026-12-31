;(() => {
  'use strict'
  const { createDesk } = require('../src/desk.ts')
  globalThis.Desk = createDesk(globalThis)
})()

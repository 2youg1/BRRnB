;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  if (!globalThis.CatView) require('./cat-view.js')
  if (!globalThis.Avenue) require('./avenue.js')
  const { createKitbag } = require('../src/kitbag.ts')
  globalThis.Kitbag = createKitbag(globalThis)
})()

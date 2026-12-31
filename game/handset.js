;(() => {
  'use strict'
  if (!globalThis.Film) require('./film.js')
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createHandset } = require('../src/handset.ts')
  globalThis.Handset = createHandset(globalThis)
})()

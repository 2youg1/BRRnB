;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  const { createConsoleDeck } = require('../src/console-deck.ts')
  globalThis.ConsoleDeck = createConsoleDeck(globalThis)
})()

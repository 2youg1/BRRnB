;(() => {
  'use strict'
  const { createGalleyArt } = require('../src/galley-art.ts')
  globalThis.GalleyArt = createGalleyArt(globalThis)
})()

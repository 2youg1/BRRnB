;(() => {
  'use strict'
  if (!globalThis.Shangnanze) require('./city.js')
  if (!globalThis.Blocks) require('./blocks.js')
  const { createFaces } = require('../src/people.ts')
  globalThis.Echoes = require('../src/residents/echoes.ts').Echoes
  globalThis.Faces = createFaces({
    streets: Shangnanze.streets,
    zoneName: (z) => W.zones[z][0],
    door: (s, p) => Blocks.door(s, p),
    gift: (s) => Pantry.add(s, 1, 'gift'),
  })
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Faces
})()

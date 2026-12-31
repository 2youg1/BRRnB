const { createPressures } = require('../src/pressures.ts')
globalThis.Pressures = createPressures((s) => W.instrument(s, 'info'))

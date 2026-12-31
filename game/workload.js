;(() => {
  'use strict'
  const { createWorkload } = require('../src/workload.ts')
  globalThis.Workload = createWorkload({
    strain: (s) => globalThis.Metabolism?.strain?.(s) ?? 0,
    effects: (s) => globalThis.Outfit?.effects(s),
  })
})()

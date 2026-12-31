;(() => {
  'use strict'
  const { createBench } = require('../src/bench.ts')
  globalThis.Bench = createBench(globalThis)
})()

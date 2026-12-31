;(() => {
  'use strict'
  const { Thermal } = require('../src/thermal.ts')
  globalThis.Thermal = Thermal
  module.exports = globalThis.Thermal
})()

;(() => {
  'use strict'

  const { createAdmission } = require('../src/admission.ts')
  globalThis.Admission = createAdmission({
    get Blocks() {
      return globalThis.Blocks
    },
    get Streetside() {
      return globalThis.Streetside
    },
    get Provisions() {
      return globalThis.Provisions
    },
    get Shangnanze() {
      return globalThis.Shangnanze
    },
    get W() {
      return globalThis.W
    },
    get Bench() {
      return globalThis.Bench
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
    get Garage() {
      return globalThis.Garage
    },
    get Dispatch() {
      return globalThis.Dispatch
    },
    get Supply() {
      return globalThis.Supply
    },
    get Exposure() {
      return globalThis.Exposure
    },
    get Physiology() {
      return globalThis.Physiology
    },
  })
})()

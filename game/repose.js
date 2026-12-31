;(() => {
  'use strict'

  const { createRepose } = require('../src/repose.ts')
  globalThis.Repose = createRepose({
    stream: (...args) => WorldSeed.stream(...args),
    get W() {
      return globalThis.W
    },
    get Physiology() {
      return globalThis.Physiology
    },
    get Frost() {
      return globalThis.Frost
    },
    get LocalHeat() {
      return globalThis.LocalHeat
    },
    get Climate() {
      return globalThis.Climate
    },
    get Parking() {
      return globalThis.Parking
    },
    get Camp() {
      return globalThis.Camp
    },
    get CabinAir() {
      return globalThis.CabinAir
    },
    get Exposure() {
      return globalThis.Exposure
    },
    get Moisture() {
      return globalThis.Moisture
    },
    get Retrofit() {
      return globalThis.Retrofit
    },
    get Outfit() {
      return globalThis.Outfit
    },
    get Garage() {
      return globalThis.Garage
    },
    get Conditioning() {
      return globalThis.Conditioning
    },
    get Metabolism() {
      return globalThis.Metabolism
    },
    get Palate() {
      return globalThis.Palate
    },
    get Benefits() {
      return globalThis.Benefits
    },
    get Inn() {
      return globalThis.Inn
    },
    get Winter() {
      return globalThis.Winter
    },
    get Energy() {
      return globalThis.Energy
    },
  })
})()

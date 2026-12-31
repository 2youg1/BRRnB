;(() => {
  'use strict'
  if (!globalThis.Places) require('./places.js')
  const { createAnswers } = require('../src/answers.ts')
  globalThis.Answers = createAnswers({
    get W() {
      return W
    },
    get Provisions() {
      return Provisions
    },
    get Benefits() {
      return globalThis.Benefits
    },
    get Metabolism() {
      return Metabolism
    },
    get Grocer() {
      return Grocer
    },
    get Pantry() {
      return Pantry
    },
    get Library() {
      return Library
    },
    get Resale() {
      return Resale
    },
    get Kitchen() {
      return Kitchen
    },
    get Winter() {
      return Winter
    },
    get Inn() {
      return Inn
    },
    get Ledger() {
      return Ledger
    },
    get Moisture() {
      return Moisture
    },
    get Charging() {
      return Charging
    },
    get Platform() {
      return Platform
    },
    get Rhinitis() {
      return Rhinitis
    },
    get Clinic() {
      return Clinic
    },
    get Conditioning() {
      return Conditioning
    },
    get Repose() {
      return Repose
    },
    get Places() {
      return Places
    },
    get Frost() {
      return Frost
    },
    get Fabrics() {
      return Fabrics
    },
    get LocalHeat() {
      return LocalHeat
    },
    get CabinAir() {
      return CabinAir
    },
    get Garage() {
      return Garage
    },
    get Dispatch() {
      return Dispatch
    },
    get Energy() {
      return globalThis.Energy
    },
  })
})()

;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  if (!globalThis.Driving) require('./driving.js')
  const { createJourney } = require('../src/journey.ts')
  globalThis.Journey = createJourney({
    get Driving() {
      return Driving
    },
    get WorldSeed() {
      return WorldSeed
    },
    get W() {
      return W
    },
    get Energy() {
      return Energy
    },
    get Forecourt() {
      return Forecourt
    },
    get CabinAir() {
      return CabinAir
    },
    get Frost() {
      return Frost
    },
    get Garage() {
      return Garage
    },
    get Benefits() {
      return Benefits
    },
    get LocalHeat() {
      return LocalHeat
    },
    get Workload() {
      return Workload
    },
    get Metabolism() {
      return Metabolism
    },
    get Hydration() {
      return Hydration
    },
    get Repose() {
      return Repose
    },
    get Transit() {
      return Transit
    },
    get Exposure() {
      return Exposure
    },
    get Parking() {
      return Parking
    },
    get Bench() {
      return Bench
    },
    get AtlasArt() {
      return AtlasArt
    },
    get Atlas() {
      return Atlas
    },
    get RoadArt() {
      return RoadArt
    },
    get Admission() {
      return Admission
    },
    get TransitRoom() {
      return TransitRoom
    },
    get Dispatch() {
      return Dispatch
    },
    get Cockpit() {
      return Cockpit
    },
    get Curb() {
      return Curb
    },
    network: (storm) => Shangnanze.network(W.zones, storm),
    escape: (text) => htmlText(text),
  })
})()

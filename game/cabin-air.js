;(() => {
  'use strict'
  const { createCabinAir } = require('../src/cabin-air.ts')
  globalThis.CabinAir = createCabinAir({
    get world() {
      return W
    },
    get moisture() {
      return Moisture
    },
    loading: (s, zone, at) => Parking.loading(s, zone, at),
    grid: (s, zone, day) => Disruption.grid(s, zone, day),
    notes: (s) => Purse.notes(s),
    chargeable: (s) => Purse.chargeable(s),
    retrofitTick: (s) => Retrofit.tick(s),
    relocate: (s) => Energy.relocation(s),
    reposition: (s, trip) => Energy.reposition(s, trip),
    start: (s, api) => PowerBay.start(s, 'fan', api, 'air'),
  })
})()

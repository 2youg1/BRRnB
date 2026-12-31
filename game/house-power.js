;(() => {
  'use strict'
  const { createHousePower } = require('../src/house-power.ts')
  globalThis.HousePower = createHousePower({
    windows: (s) => Winter.windows(s),
    grid: (s, z, d) => Disruption.grid(s, z, d),
    freight: (s, z, d) => Disruption.freight(s, z, d),
    links: (z) => Disruption.links(z),
    roads: (z) => Shangnanze.network(W.zones, false)[z],
    roadMinutes: (s, z) => W.road(s, s.loc, z).min,
    stationDelay: (s, z) => Ledger.network(s, z).delay,
    zoneName: (z) => W.zones[z]?.[0],
    seedAt: (seed, index, name) => W.seedAt(seed, index, name),
    low: (s, day) => W.forecast(s, day).low,
    model: (s) => Garage.model(s),
    owned: (s) => Garage.owned(s),
    reset: (s) => CabinAir.reset(s),
    post: (...args) => Ledger.post(...args),
  })
})()

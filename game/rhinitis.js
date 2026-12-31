;(() => {
  'use strict'
  if (!globalThis.Clinic) require('./clinic.js')
  const { createRhinitis } = require('../src/rhinitis.ts')
  globalThis.Rhinitis = createRhinitis({
    seedAt: (...args) => W.seedAt(...args),
    weather: (s) => W.weather(s),
    read: (s, id) => Library.has(s, id),
    indoors: (s) => Venues.active(s),
    site: (s, z) => Clinic.site(s, z),
    sites: (s) => Clinic.sites(s),
    visit: (s, k, api) => Outpatient.open(s, k, api),
    reason: (s) => Benefits.reason(s),
    photo: (...args) => Expressions.photo(...args),
    zone: (z) => W.zones[z][0],
    icon: (id) => Icon(id),
  })
})()

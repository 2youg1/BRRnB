;(() => {
  'use strict'

  const { createPlaces } = require('../src/places.ts')
  globalThis.Places = createPlaces({
    get W() {
      return globalThis.W
    },
    get Grocer() {
      return globalThis.Grocer
    },
    get Post() {
      return globalThis.Post
    },
    get Salvage() {
      return globalThis.Salvage
    },
    get Habits() {
      return globalThis.Habits
    },
    get Shangnanze() {
      return globalThis.Shangnanze
    },
    get Winter() {
      return globalThis.Winter
    },
    get Clinic() {
      return globalThis.Clinic
    },
    get StreetCat() {
      return globalThis.StreetCat
    },
    get Venues() {
      return globalThis.Venues
    },
    get AIAccount() {
      return globalThis.AIAccount
    },
  })
})()

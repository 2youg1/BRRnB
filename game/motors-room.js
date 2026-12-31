;(() => {
  'use strict'
  const { createMotorsRoom } = require('../src/motors-room.ts')
  globalThis.MotorsRoom = createMotorsRoom({
    get Motors() {
      return Motors
    },
    get MotorsYard() {
      return MotorsYard
    },
    get MotorsCab() {
      return MotorsCab
    },
    get Garage() {
      return Garage
    },
    get Motorpool() {
      return Motorpool
    },
    get W() {
      return W
    },
    get Foreman() {
      return Foreman
    },
    get HousePower() {
      return HousePower
    },
    get htmlText() {
      return htmlText
    },
  })
})()

;(() => {
  'use strict'
  const { createAirwaveRoom } = require('../src/airwave-room.ts')
  globalThis.AirwaveRoom = createAirwaveRoom({
    get Airwave() {
      return Airwave
    },
    get AirwaveArt() {
      return AirwaveArt
    },
    get Nightmail() {
      return Nightmail
    },
    get W() {
      return W
    },
    get Radio() {
      return Radio
    },
    get htmlText() {
      return htmlText
    },
  })
})()

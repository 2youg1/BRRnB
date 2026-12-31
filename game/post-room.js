;(() => {
  'use strict'
  const { createPostRoom } = require('../src/post-room.ts')
  globalThis.PostRoom = createPostRoom({
    get Post() {
      return Post
    },
    get PostArt() {
      return PostArt
    },
    get W() {
      return W
    },
    get Dispatch() {
      return Dispatch
    },
    get Transit() {
      return Transit
    },
    get Purse() {
      return Purse
    },
    get Benefits() {
      return Benefits
    },
    get htmlText() {
      return htmlText
    },
  })
})()

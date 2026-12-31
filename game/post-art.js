;(() => {
  'use strict'
  const { createPostArt } = require('../src/post-art.ts')
  globalThis.PostArt = createPostArt({
    get W() {
      return W
    },
    get Post() {
      return Post
    },
    get Trades() {
      return Trades
    },
  })
})()

;(() => {
  'use strict'
  const { createPost } = require('../src/post.ts')
  globalThis.Post = createPost({
    get W() {
      return W
    },
    get Dispatch() {
      return Dispatch
    },
  })
})()

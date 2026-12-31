;(() => {
  'use strict'
  const { createCheckout } = require('../src/checkout.ts')
  globalThis.Checkout = createCheckout({
    get W() {
      return W
    },
  })
})()

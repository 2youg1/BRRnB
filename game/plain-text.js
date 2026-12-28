;(() => {
  'use strict'
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  globalThis.htmlText = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => entities[c])
})()

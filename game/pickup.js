;(() => {
  'use strict'
  const { createPickup } = require('../src/pickup.ts')
  const rules = createPickup(globalThis)
  function link(s, ui) {
    if (rules.working(s)) return ''
    const orders = rules.local(s)
    const ready = orders.filter((q) => q.due <= s.t)
    const status = ready.length ? ready.length + ' 单待取' : orders.length ? '配送中' : '全天'
    return ui.row(
      'nav:pickup',
      '街角自提柜',
      Platform.position(s.loc) + ' ' + rules.plate(s.loc) + ' 号',
      status,
      'pin'
    )
  }
  globalThis.Pickup = Object.freeze({ ...rules, link })
})()

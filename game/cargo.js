;(() => {
  'use strict'

  const { interior, plan } = require('../src/cargo-space.ts')
  const { survey, truck } = require('../src/vehicle.ts')
  const { vehicleSlot } = require('../src/cargo.ts')
  const manifest = (s) => (s.dockShift ? Dock.board(s) : s.loaded && s.job?.count ? Dock.manifest(s) : null)
  const inspect = (s) => survey(s, Garage.model(s), manifest(s))
  const rig = (s, board = manifest(s), weather = W.weather(s)) => {
    const paint = Motorpool.paintwork(s)
    return truck(
      s,
      paint,
      { night: !W.daylight(s), snow: weather.sky.includes('雪') },
      board,
      Motorpool.badgeNumber(s),
      Motorpool.emblem(paint.style),
      globalThis.Film?.profile(W.minute(s), Film.load()) ?? { amount: 0, blend: 0, frost: 0 },
      CabinAir.motor(s)
    )
  }
  function own(s) {
    if (Garage.model(s) === 'none') return '<p class="note">车已交割。寄存物品随下次提车取回。</p>'
    return vehicleSlot(inspect(s))
  }

  globalThis.Cargo = { interior, plan, own, inspect, rig }
})()

;(() => {
  'use strict'
  const { createRetrofit, heaterModes } = require('../src/retrofit.ts')
  const model = (s) => globalThis.Garage?.model(s) ?? s.garage?.type ?? 'thin'
  const rules = createRetrofit({
    power: HousePower,
    model,
    temperature: (s) => W.weather(s).temp,
    network: (s) => Ledger.network(s),
    get air() {
      return CabinAir
    },
    get moisture() {
      return Moisture
    },
  })
  function link(s, ui) {
    const r = s.retrofit
    const q = HousePower.status(s)
    const pct = q.live && q.capacity ? Math.floor((r?.power / q.capacity) * 100) + '%' : '未供电'
    const speed = r?.installed.unit
      ? heaterModes[r.mode] + ' · ' + pct
      : r
        ? Object.keys(r.installed).length + ' 件已装'
        : '隔热、驻车电暖'
    const headline = q.order
      ? W.when(q.order.ready) + ' 到货'
      : q.pack?.until
        ? W.when(q.pack.until) + ' 到期'
        : speed
    return model(s) === 'none' && !q.order && !q.deposit
      ? ''
      : ui.row('nav:retrofit', '驻车改造', headline, '车间', 'tool')
  }
  function view(s, ui) {
    if (!globalThis.PowerBayRoom) require('./power-bay-room.js')
    return PowerBayRoom.view(s, ui)[1]
  }
  globalThis.Retrofit = Object.freeze({ ...rules, link, view })
})()

;(() => {
  'use strict'
  if (!globalThis.Mixology) require('./mixology.js')
  if (!globalThis.Workshop) require('./workshop.js')
  const rooms = new Map([
    ['bar', { rules: Mixology, view: () => BarRoom, skin: 'tavern', stop: '先把围裙交回去。' }],
    ['workshop', { rules: Workshop, view: () => WorkshopRoom, skin: 'workshop', stop: '手里的工具还没收。' }],
  ])
  const keys = [...rooms.keys()]
  const get = (key) => rooms.get(key)
  const active = (s) => keys.find((key) => s?.[key + 'Shift'])
  function valid(s) {
    let count = 0
    for (const [key, room] of rooms) {
      if (s[key + 'Shift'] !== undefined && ++count > 1) return false
      if (!room.rules.valid(s)) return false
    }
    return true
  }
  function clear(s) {
    for (const key of keys) delete s[key + 'Shift']
  }
  const locations = [
    {
      id: 'workshop',
      zone: 0,
      site: 1,
      icon: 'tool',
      job: '修车',
      desc: '验车报价 · 工位招工',
      start: 7,
      finish: 19,
    },
    { id: 'workshop', zone: 6, site: 1, icon: 'tool', desc: '验车报价 · 尾门检修', start: 6, finish: 16 },
  ]
  function site(zone, i) {
    return locations.find((r) => r.zone === zone && r.site === i)
  }
  function hours(s, r) {
    return W.hm(r.start * 60) + '–' + W.hm(r.finish * 60)
  }
  globalThis.Venues = Object.freeze({ get, active, valid, clear, site, locations, hours })
})()

;(() => {
  'use strict'

  const { createDock } = require('../src/dock.ts')
  globalThis.Dock = createDock({
    space: require('./cargo-space.js'),
    stream: (seed, channel, id, to) => WorldSeed.stream(seed, channel, id, to),
    vehicle: (s) => Garage.model(s),
    plate: (s) => Motorpool.current(s),
    weather: (s, at, zone) => W.weather(s, at, zone),
    zone: (index) => W.zones[index][0],
    bedName: (bed) => W.beds[bed],
    delay: (s) => W.delay(s, 'move'),
    drawerDelay: (minutes) => Stories.drawer.some((story) => story[2] === minutes),
    lift: (s) => Physiology.lift(s, 1),
    water: (s, api) => Exposure.act(s, 'care', 'water', null, api),
    retire: (s, note) => Bench.retire(s, note),
  })
})()

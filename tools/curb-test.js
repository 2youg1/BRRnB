'use strict'
const assert = require('node:assert/strict')
for (const part of ['cargo', 'power', 'ledger', 'incidents', 'city', 'world', 'atlas-art', 'atlas', 'road-art'])
  require('../game/' + part + '.js')
const { W, Atlas, RoadArt } = globalThis

function tags(s, from, to) {
  const weather = W.weather(s, s.t, to)
  const stops = Atlas.itinerary(s, from, to)
  const points = Atlas.route(s, from, to)
  const film = RoadArt.film(s, {
    from,
    to,
    stops,
    points,
    stage: 'arrive',
    bus: true,
    part: 1,
    was: 0,
    weather,
    wasWeather: weather,
  })
  const chart = film.split('class="ra-scene ra-chart"')[1].split('class="ra-lead"')[0]
  const nodes = [...chart.matchAll(/<g transform="translate\((\d+) (\d+)\) scale\(1\)">(.*?)<\/g>/g)]
  assert.equal(nodes.length, stops.length)
  const labels = [[373, 66, 397, 103]]
  for (const i of [0, nodes.length - 1]) {
    const [, x, y, body] = nodes[i]
    const tag = W.zones[stops[i]][0]
    const text = body.match(/<text x="(-?\d+)" y="(-?\d+)".*?>(.*?)<\/text>/)
    assert.equal(text[3], tag)
    const cx = +x + Number(text[1]),
      top = +y + Number(text[2]) - 13,
      half = 6 * tag.length + 7
    const left = cx - half,
      right = cx + half,
      bottom = top + 17
    const reason = [from, to, tag, left, top, right, bottom].join(' ')
    assert.ok(left >= 0 && top >= 0 && right <= 400 && bottom <= 174, reason)
    for (const [l, t, r, b] of labels) assert.ok(left > r || right < l || top > b || bottom < t, reason)
    for (const [n, [, px, py]] of nodes.entries()) {
      const margin = n === 0 || n === nodes.length - 1 ? 9 : 4
      assert.ok(
        +px + margin < left || +px - margin > right || +py + margin < top || +py - margin > bottom,
        reason
      )
    }
    labels.push([left, top, right, bottom])
  }
}
let n = 0
for (const s of [W.create(2030, 'easy'), W.create(2030, 'ice')]) {
  for (const from of W.zones.keys())
    for (const to of W.zones.keys())
      if (from !== to) {
        tags(s, from, to)
        n++
      }
}
console.log('街口路线', n, '次，首尾地名未遮挡指北针、途经站和车辆。')

import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { WorldState } from '../src/core'

const { W } = runtime
const { Atlas, RoadArt } = runtime

function tags(s: WorldState, from: number, to: number) {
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
    high: false,
    condition: '',
    started: s.t,
    was: 0,
    weather,
    wasWeather: weather,
  })
  const [wide, upright] = film.split('class="ra-scene ra-chart"')[1].split('<template>')
  check(wide, from, to, stops, false)
  check(upright, from, to, stops, true)
}
function check(view: string, from: number, to: number, stops: readonly number[], portrait: boolean) {
  const chart = view.split('class="ra-lead"')[0]
  const [, w, h] = required(chart.match(/viewBox="0 0 (\d+) (\d+)"/))
  assert.equal(+w, portrait ? 216 : 400)
  assert(portrait ? +h >= 158 && +h <= 258 : +h === 174)
  const nodes = [...chart.matchAll(/<g transform="translate\((\d+) (\d+)\) scale\(1\)">(.*?)<\/g>/g)]
  assert.equal(nodes.length, stops.length)
  const trace = required(chart.match(/<path d="M([L,\d]+)" fill="none"/))[1]
    .split('L')
    .map((s) => s.split(',').map(Number))
  const labels = [portrait ? [189, 2, 213, 39] : [373, 66, 397, 103]]
  for (const i of [0, nodes.length - 1]) {
    const [, x, y, body] = nodes[i]
    const tag = W.zones[stops[i]][0]
    const text = required(body.match(/<text x="(-?\d+)" y="(-?\d+)".*?>(.*?)<\/text>/))
    assert.equal(text[3], tag)
    const cx = +x + Number(text[1]),
      top = +y + Number(text[2]) - 13,
      half = 6 * tag.length + 7
    const left = cx - half,
      right = cx + half,
      bottom = top + 17
    const reason = [from, to, tag, left, top, right, bottom].join(' ')
    assert.ok(left >= 0 && top >= 0 && right <= +w && bottom <= +h, reason)
    for (const [l, t, r, b] of labels) assert.ok(left > r || right < l || top > b || bottom < t, reason)
    for (const [n, [, px, py]] of nodes.entries()) {
      const margin = n === 0 || n === nodes.length - 1 ? 9 : 4
      assert.ok(
        +px + margin < left || +px - margin > right || +py + margin < top || +py - margin > bottom,
        reason
      )
    }
    for (let j = 1; j < trace.length; j++) {
      const [x0, y0] = trace[j - 1],
        [x1, y1] = trace[j]
      const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0))
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n,
          y = y0 + ((y1 - y0) * k) / n
        assert.ok(x + 4 < left || x - 4 > right || y + 4 < top || y - 4 > bottom, reason)
      }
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
console.log('街口路线', n, '次，横屏和竖屏的首尾地名未遮挡指北针、途经站和车辆。')

import { required, jsonCopy } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { WorldState } from '../src/core'

const { Frost } = runtime

const { W } = runtime
const { D, H, weather, outlook, forecast } = W
const fields = [
  'temp',
  'feel',
  'wind',
  'degrees',
  'gust',
  'rh',
  'pressure',
  'trend',
  'uv',
  'dew',
  'precip',
  'visibility',
  'elevation',
  'stationPressure',
  'cloud',
] as const
const winter = W.create(2030, 'ice')
const spot = (day: number, hour: number, loc: number) => weather(winter, (day - 1) * D + hour * H, loc)
const stats = { points: 0, seams: 0, wetDays: 0, forecasts: 0 }

function verifyPoint(p: ReturnType<typeof weather>, f: ReturnType<typeof forecast>, t: number) {
  assert.equal(p.at, t)
  for (const key of ['sky', 'storm', 'low', 'high'] as const) assert.equal(p[key], f[key])
  for (const key of fields) assert.ok(Number.isFinite(p[key]), key)
  assert.match(p.dir, /^[东西南北]{1,2}风$/)
  assert.ok(p.degrees >= 0 && p.degrees < 360)
  assert.ok(p.gust >= p.wind && p.wind >= 0)
  assert.ok(p.elevation >= 0 && p.stationPressure <= p.pressure && p.stationPressure > 900 && p.pressure < 1100)
  assert.ok(p.feel <= p.temp && p.dew <= p.temp)
  assert.ok(p.rh > 0 && p.rh <= 100 && p.cloud >= 0 && p.cloud <= 100)
  assert.ok(p.uv >= 0 && p.visibility > 0 && p.precip >= 0)
  assert.ok(p.shelter && p.regime)
  const h = (t % D) / H
  if (h <= 5 || h >= 19) assert.equal(p.uv, 0)
  if (h === 12) assert.ok(p.uv > 0)
  if (f.sky === '晴' || f.sky === '多云') assert.equal(p.precip, 0)
  stats.points++
}

function winterGrid(s: WorldState) {
  const before = structuredClone(s)
  const shelters = new Set()
  for (let zone = 0; zone < W.zones.length; zone++) {
    const history: number[] = []
    for (let d = 1; d <= 100; d++) {
      const daily = forecast(s, d)
      let total = 0
      for (let h = 0; h < 24; h++) {
        const t = (d - 1) * D + h * H
        const p = weather(s, t, zone)
        verifyPoint(p, daily, t)
        if (t >= 3 * H) assert.ok(Math.abs(p.trend - (p.pressure - required(history.at(-3)))) < 1e-8)
        if (d > 1 && h === 0) {
          const prior = weather(s, t - 1, zone)
          for (const key of [
            'temp',
            'pressure',
            'wind',
            'gust',
            'dew',
            'precip',
            'visibility',
            'feel',
          ] as const) {
            assert.ok(
              Math.abs(prior[key] - p[key]) <= 0.101,
              [s.seed, zone, d, key, prior[key], p[key]].join(' ')
            )
          }
          stats.seams++
        }
        history.push(p.pressure)
        shelters.add(p.shelter)
        total += p.precip
      }
      if (daily.sky === '小雪' || daily.storm) {
        assert.ok(total > 0)
        stats.wetDays++
      } else assert.equal(total, 0)
    }
  }
  assert.equal(shelters.size, W.zones.length)
  assert.deepEqual(s, before)
}

function forecastGrid(s: WorldState) {
  const before = structuredClone(s)
  assert.deepEqual(outlook(s, 0), [])
  const standard = outlook(s, 1)
  const extended = outlook(s, 2)
  for (const [points, step, days] of [
    [standard, 6 * H, 1],
    [extended, 3 * H, 3],
  ] as const) {
    const end = Math.min(W.end, (W.day(s) + days) * D)
    const first = s.t - (s.t % step) + step
    const expected = Array.from({ length: Math.max(0, (end - first) / step) }, (_, i) => first + i * step)
    assert.equal(points.length, expected.length)
    points.forEach((p, i) => {
      assert.equal(p.at, expected[i])
      assert.ok(p.at > s.t && p.at < end)
      assert.equal(p.issued, s.t - (s.t % (6 * H)))
      assert.ok(p.issued <= s.t && p.issued < p.at)
      assert.ok(p.sky && p.dir && p.shelter && p.regime)
      assert.deepEqual(Object.keys(p).sort(), ['at', 'dir', 'issued', 'ranges', 'regime', 'shelter', 'sky'])
      assert.equal(Object.keys(p.ranges).length, 10)
      for (const [low, high] of Object.values(p.ranges))
        assert.ok(Number.isFinite(low) && Number.isFinite(high) && low <= high)
      for (const index of [0, 1]) {
        assert.ok(p.ranges.feel[index] <= p.ranges.temp[index])
        assert.ok(p.ranges.dew[index] <= p.ranges.temp[index])
        assert.ok(p.ranges.gust[index] >= p.ranges.wind[index])
      }
      assert.ok(p.ranges.temp[0] < p.ranges.temp[1])
      assert.ok(p.ranges.rh[0] > 0 && p.ranges.rh[1] <= 100)
      assert.ok(p.ranges.wind[0] >= 0 && p.ranges.precip[0] >= 0 && p.ranges.visibility[0] > 0)
      if (p.at % D === 0) assert.deepEqual(p.ranges.uv, [0, 0])
      stats.forecasts++
    })
  }
  for (const p of standard)
    assert.deepEqual(
      p,
      extended.find((q) => q.at === p.at)
    )
  assert.deepEqual(s, before)
}

function coldestHour(s: WorldState) {
  const coldest = forecast(s).coldest
  const day = (coldest - 1) * D
  assert.equal(forecast(s, coldest).low, -47)
  for (const offset of [-1, 1]) assert.ok(forecast(s, coldest + offset).low <= -38)
  const peak = day + 2 * H
  const orchard = weather(s, peak, 21)
  assert.equal(orchard.temp, -50)
  assert.ok(orchard.feel < orchard.temp)
  for (let t = peak; t < peak + H; t += 60) assert.equal(weather(s, t, 21).temp, -50)
  assert.equal(weather(s, peak + H - 1, 21).temp, -50)
  for (const t of [peak - 1, peak + H]) assert.equal(weather(s, t, 21).temp, -49.9)
  for (let zone = 0; zone < W.zones.length; zone++) {
    if (zone === 21) continue
    const min = weather(s, peak, zone).temp
    assert.ok(min > -50 && min < -44)
  }
  const start = { ...s, mode: 'city' as const, t: peak, loc: 21, lastMeal: peak, lastRest: peak }
  const work = { ...start, t: peak + H, labor: 'outside' }
  const coat = { ...work, items: { jacket: true, gloves: true } }
  const indoor = { ...start, t: peak + H, labor: 'inside' }
  Frost.advance(work, W, H)
  Frost.advance(coat, W, H)
  Frost.advance(indoor, W, H)
  assert.ok(Frost.level(work) >= 3 && required(work.frost).bite > 0 && Frost.canShelter(work))
  assert.ok(
    Frost.level(coat) >= 3 &&
      required(coat.frost).load < required(work.frost).load &&
      required(coat.frost).bite < required(work.frost).bite
  )
  assert.ok(!work.failure && !indoor.failure && !required(indoor.frost).load && !required(indoor.frost).bite)
}

assert.equal(W.zones.length, 24)
for (const s of [W.create(7), W.create(2030), winter]) winterGrid(s)
for (let seed = 2030; seed < 2041; seed++) coldestHour(W.create(seed))
for (const t of [0, 6 * H, 6 * H + 49, 23 * H + 3599, 50 * D, 63 * D + 14 * H, 97 * D, 99 * D, W.end - 1, W.end])
  forecastGrid({ ...winter, t })
assert.deepEqual(weather(winter, -1), weather(winter, 0))
assert.deepEqual(weather(winter, W.end), weather(winter, W.end - 1))
assert.deepEqual(weather(winter), weather(jsonCopy(winter)))
assert.equal(weather(winter).temp, W.temperature(winter))
assert.equal(spot(1, 1, 2).regime, '低处起雾')
assert.ok(spot(1, 1, 2).visibility < spot(1, 1, 7).visibility)
assert.ok(spot(5, 2, 9).temp < spot(5, 2, 3).temp)
assert.ok(spot(5, 2, 7).wind > spot(5, 2, 2).wind)
assert.ok(spot(5, 12, 3).uv > spot(23, 12, 7).uv)
const snow = spot(23, 12, 7)
assert.equal(snow.sky, '小雪')
assert.ok(snow.precip > 0 && snow.trend < 0 && snow.visibility < spot(23, 0, 7).visibility)
const [ahead, peak, behind, clearing] = [14, 16, 18, 20].map((h) => spot(65, h, 7))
assert.ok(peak.storm && peak.high === -27 && peak.low === -43)
assert.ok(ahead.trend < 0 && behind.trend > 0 && clearing.pressure > peak.pressure)
assert.ok(peak.precip > ahead.precip && peak.visibility < clearing.visibility)
assert.ok(behind.wind > ahead.wind && behind.gust > 20 && behind.dir === '北风')
assert.ok(behind.feel < spot(65, 18, 2).feel && behind.temp > spot(65, 18, 9).temp)
assert.notEqual(spot(65, 18, 2).pressure, behind.pressure)
console.log('climate: verified', stats)

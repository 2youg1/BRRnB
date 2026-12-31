import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
const { Climate } = runtime

const { W, Slot } = runtime
const { D, H } = W
const city = W.step(W.create(2030, 'easy'), 'leave').s
const noon = 63 * D + 12 * H
const winter = { ...city, t: noon }
const published = W.outlook(winter, 2)
assert.equal(published.length, 27)
assert.ok(published.every((p) => p.issued === noon && p.at % (3 * H) === 0))
assert.ok(published.every((p) => !('temp' in p) && !('low' in p) && !('high' in p) && !('storm' in p)))
assert.ok(published.every((p) => p.ranges.temp[0] < p.ranges.temp[1]))
assert.deepEqual(W.outlook(winter, 2), published)
assert.deepEqual(W.outlook({ ...winter, t: noon + 3 * H }, 2), published.slice(1))
assert.deepEqual(W.outlook({ ...winter, t: noon + 6 * H - 1 }, 2), published.slice(1))
const next = W.outlook({ ...winter, t: noon + 6 * H }, 2)
assert.ok(next.every((p) => p.issued === noon + 6 * H))
assert.ok(next.some((point, i) => point.ranges.temp[0] !== published[i + 2].ranges.temp[0]))
for (let loc = 0; loc < W.zones.length; loc++) {
  const changed = W.outlook({ ...winter, loc }, 2)
  assert.deepEqual(
    changed.map((p) => p.at),
    published.map((p) => p.at)
  )
  assert.ok(changed.every((p) => p.issued === noon))
}
assert.notDeepEqual(W.outlook({ ...winter, loc: 21 }, 2)[0].ranges, published[0].ranges)
assert.deepEqual(W.outlook(winter, 2), published)

const original = Slot.exportText(city)
const reports = W.outlook(city, 2)
const eleven = W.step(city, 'wait', 60).s
const midday = W.step(eleven, 'wait', 60).s
assert.equal(eleven.t, 11 * H)
assert.equal(midday.t, 12 * H)
assert.deepEqual(W.outlook(eleven, 2), reports)
assert.deepEqual(W.outlook(required(Slot.decode(Slot.exportText(eleven))), 2), reports)
assert.equal(W.outlook(midday, 2)[0].issued, 12 * H)
assert.equal(Slot.exportText(city), original)

const observedAt: number[] = []
const station = (at: number) => {
  observedAt.push(at)
  assert.ok(at <= 6 * H)
  const p = W.weather(city, at)
  for (const field of ['high', 'low', 'storm', 'sky'])
    Object.defineProperty(p, field, {
      get() {
        throw new Error('Reading the hidden daily outcome ' + field)
      },
    })
  return p
}
const same = Climate.report(city, station)
assert.deepEqual(observedAt, [6 * H, 3 * H])
assert.deepEqual(same.points(city.t, 2), reports)
const other = { ...city, seed: 13 }
assert.notDeepEqual(W.weather(city, 2 * D), W.weather(other, 2 * D))
assert.deepEqual(Climate.report(other, station).points(other.t, 2), reports)
const cooler = Climate.report(city, (at) => {
  const p = station(at)
  return Object.assign(p, { temp: p.temp - 5 })
})
assert.ok(cooler.estimate(12 * H).ranges.temp[0] < same.estimate(12 * H).ranges.temp[0])

const weather = W.weather
try {
  W.weather = (s, when = s.t, zone) => {
    assert.ok(when <= s.t, 'A weather report looked up a future observation')
    return weather(s, when, zone)
  }
  for (const tier of [1, 2, 3]) {
    const s = { ...city, subs: { info: { tier, until: city.t + 7 * D } } }
    const overview = Climate.days(s, tier, weather(s))
    assert.equal(overview.days.length, tier === 3 ? 4 : 1)
    assert.equal(overview.issued, tier === 3 ? 6 * H : undefined)
    assert.deepEqual(overview.days[0], Climate.days(s, 1, weather(s)).days[0])
    const results = W.intel(s, 'info').filter((p) => p.series)
    assert.deepEqual(
      results.map((r) => required(r.series).length),
      [[], [7], [14, 7]][tier - 1]
    )
    if (tier === 1) continue
    const first = results[0]
    assert.ok(first.series != null)
    assert.equal(first.series[0].value, W.weather(city, 3 * H).temp)
    assert.equal(first.series[0].range, undefined)
    assert.match(first.detail, /06:00 发布/)
    for (const [i, point] of required(first.series).entries()) {
      if (!i) continue
      assert.deepEqual(point.range, same.estimate(i * D + 3 * H).ranges.temp)
      assert.ok(point.range[0] <= point.value && point.value <= point.range[1])
    }
    if (tier === 3) assert.deepEqual(required(results[1].series)[1].range, same.estimate(D + 8 * H).ranges.feel)
  }
  const ending = { ...city, t: W.end - 1 }
  assert.equal(Climate.days(ending, 3, weather(ending)).days.length, 1)
  const subscribed = { ...winter, subs: { info: { tier: 3, until: noon + 7 * D } } }
  assert.ok(W.intel(subscribed, 'info').some((p) => p.title.startsWith('供热切换')))
  assert.match(Climate.warning(winter.loc, true).range, /至/)
} finally {
  W.weather = weather
}

function sample(lead: number) {
  let count = 0
  let misses = 0
  let error = 0
  let width = 0
  for (const seed of [19, 2050, 8981]) {
    for (const loc of [1, 3, 8, 21]) {
      const s = { ...W.create(seed), loc, t: 0 }
      for (s.t = 12 * H; s.t + lead < W.end; s.t += D) {
        const at = s.t + lead
        const [low, high] = Climate.report(s).estimate(at).ranges.temp
        const actual = W.weather(s, at).temp
        count++
        error += Math.abs((low + high) / 2 - actual)
        width += high - low
        if (actual < low || actual > high) misses++
      }
    }
  }
  return { hours: lead / H, count, misses, error: error / count, width: width / count }
}

const [near, day, far] = [3 * H, D, 3 * D].map(sample)
assert.ok(near.error > 0 && near.error < day.error && day.error < far.error)
assert.ok(near.width < day.width && day.width < far.width)
for (const row of [near, day, far]) {
  assert.ok(row.misses / row.count < 0.3)
  assert.ok(row.width < 13)
}
assert.ok(far.misses > 0)
console.log('Weather · published estimates, station history, archive, tiers and held-out temperature samples', {
  near,
  day,
  far,
})

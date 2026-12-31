import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'

const { Atlas, AtlasArt, Dispatch, Faces, Parking, Shangnanze, Supply, Trades, Winter } = runtime

const { W } = runtime

const A = AtlasArt,
  C = Shangnanze
const fresh = () => W.step(W.create(2030), 'leave').s
const normal = fresh(),
  ice = W.create(2030, 'ice')
assert.equal(W.forecast(normal).storm, false)
assert.equal(W.forecast(ice).storm, true)
assert.equal(A.places.length, W.zones.length)
assert.equal(new Set(A.places.map((p) => p.join(','))).size, W.zones.length)
const line = (a: readonly number[], b: readonly number[]) => a.join(',') + ' ' + b.join(',')
const edges = new Set()
for (const path of A.roads)
  for (let i = 1; i < path.length; i++) {
    edges.add(line(path[i - 1], path[i]))
    edges.add(line(path[i], path[i - 1]))
  }
let count = 0
for (const s of [normal, ice]) {
  const snapshot = JSON.stringify(s)
  const graph = C.network(W.zones, W.forecast(s).storm)
  for (const i of W.zones.keys())
    for (const j of W.zones.keys()) {
      const trip = Atlas.itinerary(s, i, j)
      const legs = trip.slice(1).map((end, k) => graph[trip[k]][end])
      const base = graph[i][j]
      assert.equal(trip[0], i)
      assert.equal(trip.at(-1), j)
      assert.equal(new Set(trip).size, trip.length)
      assert.equal(legs.map((r) => r.via).join(' › '), base.via)
      assert.equal(
        legs.reduce((n, r) => n + r.min, 0),
        base.min
      )
      assert.equal(
        legs.reduce((n, r) => n + r.fee, 0),
        base.fee
      )
      assert.equal(
        legs.some((r) => r.bridge),
        base.bridge
      )
      const path = Atlas.route(s, i, j)
      assert.deepEqual(path[0], A.places[i])
      assert.deepEqual(path.at(-1), A.places[j])
      for (const [k, [x, y]] of path.entries()) {
        assert.ok(x > 0 && x < A.width && y > 0 && y < A.height)
        if (k) assert.ok(edges.has(line(path[k - 1], path[k])))
      }
      count++
    }
  assert.equal(JSON.stringify(s), snapshot)
}

for (const model of ['thin', 'long', 'insulated', 'none'])
  for (const tier of [0, 1, 2, 3])
    for (const charge of [0, 1000]) {
      const s = fresh()
      Reflect.set(s, 'garage', { type: model })
      s.p.charge = charge
      s.subs.jobs = { tier, until: s.t + W.D }
      const before = JSON.stringify(s)
      const entries = W.zones.map((_, n) => Atlas.detail(s, n))
      for (const d of entries) {
        const local = d.n === s.loc,
          visible = local || (tier >= 2 && W.power(s).usable > 0)
        assert.deepEqual(d.r, W.road(s, s.loc, d.n))
        assert.equal(d.r.bus === true, model === 'none' && !local)
        assert.ok(d.arrival.endsWith(W.clock(s.t + d.r.min * 60)))
        assert.ok(d.job && d.station)
        assert.equal(d.job, Trades.all[d.n].name)
        if (local) {
          const j = Trades.plan(s, d.n)
          assert.equal(d.price, Trades.amount(j))
          if (j.listing.open) assert.ok(d.parts.includes(String(j.listing.remaining)))
        } else if (visible) {
          const q = required(Dispatch.published(s, d.n))
          assert.equal(d.price, q.market.price)
          assert.equal(d.parts, q.label)
          assert.ok(d.notice.includes(q.mark))
          assert.doesNotMatch(d.notice, /余 [0-9]+ 班/)
        } else {
          assert.equal(d.price, null)
          assert.equal(d.parts, '')
          assert.equal(d.notice, '')
        }
        assert.deepEqual(d.winter, W.winter(s, d.n))
        assert.equal(d.parking, Parking.nightRate({ ...s, loc: d.n }))
        if (d.mealIndex < 0) assert.equal(d.cost, W.bowlPrice(s))
        else {
          const meal = required(W.visitPlan(s, d.n, d.mealIndex))
          assert.ok(meal.meal)
          assert.equal(meal.fee, d.cost)
          assert.equal(meal.title, d.meal)
        }
      }
      const ids = Array.from(Atlas.directory(s).matchAll(/data-go="nav:area:(\d+)"/g), (m) => +m[1])
      const eta = entries.map((d) => d.r.min)
      assert.deepEqual(
        ids,
        Array.from(eta.keys()).sort((i, j) => eta[i] - eta[j] || i - j)
      )
      assert.equal(JSON.stringify(s), before)
    }

const crowded = fresh()
Reflect.set(
  crowded,
  'pressureTable',
  ['overnight', 'lanes'].map((key) => ({ key, at: 0, until: W.end }))
)
const regular = Atlas.detail(normal, 2)
const changed = Atlas.detail(crowded, 2)
assert.ok(regular.r.min > 30)
assert.equal(changed.r.min, regular.r.min + 14)
assert.equal(changed.r.fee, regular.r.fee + 3)
assert.equal(changed.parking, regular.parking + 7)
assert.equal(changed.values[3], '¥' + changed.parking)
const receipt = fresh()
assert.equal(Atlas.detail(receipt, 8).night, '¥' + Winter.quote(receipt, 'berth', 0, 8).rate + '/24 小时')
assert.deepEqual(
  W.zones.map((_, n) => n).filter((n) => Atlas.detail(receipt, n).winter.room),
  [2, 7, 8, 10, 14, 19]
)
Reflect.set(receipt, 'berth', { zone: 2, ready: receipt.t + 8 * W.D, at: receipt.t })
assert.equal(Atlas.detail(receipt, 2).shelter, '已登记')
receipt.t += 8 * W.D
assert.equal(Atlas.detail(receipt, 2).shelter, '已启用')
Reflect.set(receipt, 'reports', { 1: { until: 100 } })
assert.equal(Atlas.detail(receipt, 1).parts, '')
receipt.subs.jobs = { tier: 2, until: W.end }
assert.equal(Atlas.detail(receipt, 1).parts, required(Dispatch.published(receipt, 1)).label)
assert.equal(Atlas.detail({ ...receipt, loc: 1 }, 1).parts, '暂停录用')
receipt.p.charge = 0
assert.equal(Atlas.detail(receipt, 1).parts, '')

const night = fresh()
night.t = 23 * W.H + 59 * 60
assert.match(Atlas.detail(night, 1).arrival, /^次日 /)
assert.equal(Atlas.detail(night, 0).mealIndex, -1)
const id = Faces.all.findIndex((p) => p.kind === 'errand')
Reflect.set(night, 'parcel', { id })
assert.ok(Atlas.view(night).includes('data-camera="target"'))
Reflect.set(night, 'job', { from: 3, to: 7 })
for (const loaded of [true, false]) {
  night.loaded = loaded
  const goal = loaded ? 7 : 3
  const view = Atlas.view(night)
  assert.match(view, new RegExp('class="pin target" data-zone="' + goal + '"'))
  assert.deepEqual(Atlas.detail(night, goal).r, W.road(night, night.loc, goal, loaded))
}
console.log(
  'Atlas · ' +
    count +
    ' paths, 32 vehicle / subscription / battery combinations, 24 destinations, meal windows, day rollover and targets verified'
)

const winter = fresh()
const { peak } = Winter.windows(winter)
winter.p.charge = winter.p.capacity
const states = new Set()
const nextDay = new Set()
for (const d of [peak - 4, peak, peak + 1, peak + 4])
  for (const hour of [7, 10, 12, 15, 21, 23]) {
    winter.t = (d - 1) * W.D + hour * W.H
    for (const n of W.zones.keys()) {
      const local = Atlas.detail(winter, n)
      const pro = { ...winter, subs: { shop: { tier: 3, until: W.end } } }
      const preview = Atlas.detail(pro, n)
      const at = { ...winter, t: winter.t + preview.r.min * 60, loc: n }
      const rollover = W.day(at) !== d
      const q = Winter.kitchen(at, n)
      if (rollover) {
        for (const card of [local, preview]) {
          assert.match(card.arrival, /^次日 /)
          assert.equal(card.meal, '次日看告示')
          assert.equal(card.values[2], '待贴')
          assert.equal(card.mealIndex, -1)
          assert.equal(card.cost, null)
          assert.doesNotMatch(card.tip, /今天|停火|封冻|限时|已兑|\d/)
        }
        nextDay.add(q.locked ? 'locked' : q.open ? 'open' : 'limited')
      }
      const data = rollover ? Atlas.detail({ ...at, subs: pro.subs }, n) : preview
      if (q.open) {
        const stall = Shangnanze.roles[n].indexOf('meal')
        const menu = stall < 0 ? null : W.visitPlan(at, n, stall)
        assert.equal(data.cost, menu?.open ? menu.fee : W.bowlPrice(at, n))
        if (q.limited) assert.match(data.values[2], /^限¥/)
        states.add('open')
      } else {
        assert.doesNotMatch(data.meal, /汤面/)
        assert.equal(data.tip, q.reason)
        if (!rollover && n !== winter.loc) assert.equal(local.meal, '到店查货')
        if (data.cost !== null) {
          assert.equal(data.meal, '两份便当')
          assert.equal(Shangnanze.roles[n][data.mealIndex], 'shop')
          assert.equal(data.cost, Supply.shop(at, 'meals').price)
          states.add('boxed')
        } else states.add('empty')
        if (q.locked) states.add('locked')
      }
    }
  }
winter.t = (peak - 3) * W.D + 12 * W.H
winter.soupStubs = { [winter.loc]: W.day(winter) }
assert.match(Atlas.detail(winter, winter.loc).tip, /已兑/)
required(winter.supply).bins.fill(0)
assert.equal(Atlas.detail(winter, winter.loc).meal, '暂无餐食')
assert.equal(states.size, 4)
assert.deepEqual([...nextDay].sort(), ['limited', 'locked', 'open'])
const eve = { ...normal, t: (peak - 1) * W.D - 600 }
assert.equal(Winter.kitchen(eve, 2).locked, false)
assert.equal(Winter.kitchen(eve, 2, peak).locked, true)
const cutoff = (peak - 1) * W.D - Atlas.detail(eve, 2).r.min * 60
assert.match(Atlas.detail({ ...eve, t: cutoff - 60 }, 2).tip, /限时开火/)
assert.equal(Atlas.detail({ ...eve, t: cutoff }, 2).values[2], '待贴')
assert.match(Atlas.detail({ ...eve, t: (peak - 1) * W.D }, 2).tip, /管线封冻/)
console.log(
  'Atlas · 576 winter menus, blocked pipelines, redeemed vouchers, meal times and empty shelves verified'
)

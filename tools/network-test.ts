import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import * as forecourtService from './forecourt-service.ts'
import { jsonCopy as copy, required } from './service.ts'

const { W } = runtime
const { Energy, Ledger, Purse, Retrofit, Disruption, HousePower, Supply } = runtime
const start = () => W.step(W.create(2030), 'leave').s
function step(s: State, ...cmd: WorldCommand) {
  const next = forecourtService.step(s, ...cmd)
  assert.equal(next.error, undefined, [JSON.stringify(cmd), next.error].join(' '))
  assert.ok(W.validSave(copy(next.s)))
  return next.s
}
function mock(override = {}) {
  Object.assign(runtime, {
    Disruption: {
      ...Disruption,
      grid: (...args) =>
        args[2] !== undefined
          ? Disruption.grid(...args)
          : { ...Disruption.grid(...args), power: 1, signal: 1, fuel: 1, ...override },
    } satisfies typeof Disruption,
  })
}
try {
  const base = start()
  const zero = Ledger.network(base)
  assert.deepEqual(zero, { extra: 0, limit: Infinity, delay: 0, fee: 0, text: '', station: '' })
  const road = W.road(base, 0, 1)
  const fee = W.chargeFee(base, 100)
  const min = W.chargingTime(base, 100)
  assert.equal(fee, 3)
  assert.equal(min, 7)
  const charge = step(base, 'charge', '100')
  assert.equal(charge.t - base.t, min * 60)
  assert.equal(base.l.cash - charge.l.cash, 100 * fee)
  const order = step(step(base, 'retrofit', 'cell'), 'retrofit', 'order-new')
  order.t = order.lastMeal = order.lastRest = required(HousePower.status(order).order).ready
  Supply.tick(order)
  const shop = step(order, 'retrofit', 'collect')
  required(shop.retrofit).power = 0
  const previous = Retrofit.offer(shop, 'charge')
  for (const [signal, extra, limit] of [
    [0.75, 0, Infinity],
    [0.65, 2, Infinity],
    [0.56, 5, 12000],
    [0.55, 8, 6000],
  ] as const) {
    mock({ signal })
    const s = start()
    const net = Ledger.network(s)
    assert.equal(net.extra, extra)
    assert.equal(net.limit, limit)
    assert.equal(net.fee, 0)
    const before = copy(s)
    if (limit !== Infinity) {
      assert.throws(() => Purse.tender(s, limit + 1, true), /单笔限/)
      assert.deepEqual(copy(s), before)
    }
    assert.equal(Purse.tender(s, Math.min(limit, 12000), true).channel, 'mobile')
    assert.equal(before.p.charge - s.p.charge, 9 + extra)
    assert.equal(Purse.tender(s, 25000, false).channel, 'mobile')
    assert.equal(Purse.tender(s, 25000, true, true).channel, 'mobile')
    assert.equal(before.p.charge - s.p.charge, 3 * (9 + extra))
    const paper = start()
    paper.p.charge = 0
    const paid = step(paper, 'charge', '80')
    assert.equal(W.chargeFee(paper, 80), 6)
    assert.equal(required(paper.l.notes) - required(paid.l.notes), 600)
    assert.equal(paid.t - paper.t, (49 + net.delay) * 60)
    assert.ok(paid.p.charge > 0)
    const backup = step(paper, 'wallet', 'boost')
    assert.equal(backup.t - paper.t, 900)
    assert.equal(paper.l.cash - backup.l.cash, 300)
    assert.equal(paper.l.notes, backup.l.notes)
    assert.equal(Purse.chargeable(backup), true)
  }
  for (const [power, feeExtra, delay] of [
    [0.75, 0, 0],
    [0.55, 0, 6],
    [0.38, 1, 15],
    [0.36, 2, 30],
  ] as const) {
    mock({ power })
    const net = Ledger.network(base)
    assert.equal(net.fee, feeExtra)
    assert.equal(net.delay, delay)
    assert.equal(W.chargeFee(base, 100), fee + feeExtra)
    const charging: number = min + delay + Number(delay > 0)
    assert.equal(W.chargingTime(base, 100), charging)
    const after = step(base, 'charge', '100')
    assert.equal(after.t - base.t, 60 * charging)
    assert.equal(base.l.cash - after.l.cash, 100 * (fee + feeExtra))
    const q = Retrofit.offer(shop, 'charge')
    assert(previous != null)
    assert(q != null)
    assert.equal(q.fee, previous.fee + feeExtra)
    assert.equal(q.min, previous.min + delay)
    const dock = step(shop, 'retrofit', 'charge')
    assert.equal(shop.l.cash - dock.l.cash, q.fee * 100)
    assert.equal(dock.t - shop.t, q.min * 60)
    assert.equal(required(dock.retrofit).power, 1800)
  }
  mock({ signal: 0.51, power: 0.32 })
  assert.equal(W.chargingTime(base, 100), min + 38 + 2)
  assert.equal(Ledger.network(base).limit, 6000)
  const low = step(base, 'energy', 'fill', 'small')
  required(low.tank).raw = 100
  mock()
  const clear = W.road(low, 0, 1)
  const price = required(Energy.status(low)).price
  for (const [fuel, delay, frac] of [
    [0.75, 0, 0],
    [0.55, 4, 0.08],
    [0.38, 11, 0.18],
    [0.3, 22, 0.32],
  ] as const) {
    mock({ fuel })
    const stocked = W.road(base, 0, 1)
    assert.equal(stocked.fee, road.fee)
    assert.equal(stocked.min, road.min)
    assert.equal(required(stocked.energy).purchase, 0)
    const route = W.road(low, 0, 1)
    assert(route.energy != null)
    assert.equal(route.energy.price, Math.round(price * (100 + 100 * frac)) / 100)
    assert.equal(route.fee, Math.ceil((route.energy.price * route.energy.add) / 1000))
    assert.equal(route.min, clear.min + delay)
    assert.ok(W.road(low, 0, 1, true).fee >= route.fee)
    assert.equal(W.road(low, 0, 1, true).min, route.min)
    assert.equal(W.road(base, 0, 0).fee, 0)
    const bus: State = { ...base, garage: { ...runtime.Garage.ensure({ ...base }), type: 'none' } }
    assert.equal(W.road(bus, 0, 1).min, road.min + 20)
    assert.equal(Energy.status(bus), null)
    const transit = step(low, 'travel', '1')
    const arrived = through(step, transit)
    assert.equal(arrived.loc, 1)
    assert.equal(arrived.t - low.t, route.min * 60)
    assert.equal(low.l.cash - arrived.l.cash, route.fee * 100)
    assert.match(required(arrived.l.entries.at(-1)).label, /临时加油/)
  }
} finally {
  Object.assign(runtime, { Disruption })
}
const city = start()
let signal = 0,
  electric = 0,
  fuel = 0
for (let d = 62; d <= 72; d++) {
  city.t = (d - 1) * W.D + 10 * W.H
  for (let z = 0; z < W.zones.length; z++) {
    const net = Ledger.network(city, z)
    if (net.extra) signal++
    if (net.fee || net.delay) electric++
    if (required(Energy.status(city, z)).queue) fuel++
  }
}
assert.ok(signal > 0 && electric > 0 && fuel > 0)
console.log(
  '弱网、零电、纸钞、应急柜、电力轮供、驻车电、油量、补给和排队、货运与公交复核通过。2030 年冬季 D62–72 街区日触发量',
  { signal, electric, fuel }
)

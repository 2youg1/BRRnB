import { required } from './service.ts'
import { jsonCopy as clone } from './service.ts'
import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import * as useTransitService from './transit-service.ts'
import * as useDockService from './dock-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Blocks, Streetside, Supply, Tasks } = runtime

const { W } = runtime
function step(s: State, ...args: Command) {
  const r = args[0] === 'walk' ? useTransitService.play(s, ...args) : W.step(s, ...args)
  assert.equal(r.error, undefined, args.map((v) => (typeof v === 'object' ? JSON.stringify(v) : v)).join(' '))
  assert.ok(W.validSave(clone(r.s)))
  return clone(r.s)
}
const initial = step(W.create(2030), 'leave')
function total(s: State) {
  const p = s.supply
  const onTruck = s.loaded && required(s.job).type === 'supply' ? required(s.job).qty : 0
  return (
    required(p).bins.reduce((a, b) => a + b, 0) +
    required(p).transit.reduce((a, r) => a + r.qty, 0) +
    required(onTruck) +
    required(p).waste +
    required(p).sold +
    required(p).consumed -
    required(p).output
  )
}
const original = total(initial)
assert.equal(required(initial.supply).bins.length, W.zones.length * 5)
assert.equal(W.zones.length, 24)
const broken = clone(initial)
required(broken.supply).bins.pop()
assert.equal(W.validSave(broken), false)
const issue = W.orders(initial).find((j) => j.type === 'supply')
assert.ok(issue)
const stock = (s: State, z: number) => Supply.quote(s, issue.key, 30, z)
const bridge = step(initial, 'travel', issue.from)
assert.equal(required(bridge.journey).to, issue.from)
assert.equal(bridge.loc, initial.loc)
assert.ok(W.step(bridge, 'travel', 2).error)
assert.equal(through(step, bridge, true).loc, initial.loc)
const stop = step(bridge, 'drive', 'stop')
assert.equal(stop.t - bridge.t, 30 * 60)
assert.ok(W.step(stop, 'drive', 'stop').error)
const dock = through(step, stop)
assert.equal(dock.loc, issue.from)
assert.equal(dock.t, initial.t + (W.road(initial, initial.loc, issue.from).min + 30) * 60)
let s = step(step(dock, 'reserve', issue.id), 'load')
assert.equal(stock(s, issue.from).stock, stock(dock, issue.from).stock - issue.qty)
assert.equal(total(s), original)
assert.equal(s.l.cash, dock.l.cash - issue.cost * 100)
s = useDockService.finish(s, step)
s = step(s, 'deliver')
assert.ok(s.bench)
while (s.bench) {
  s = through(step, s)
  const task = required(s.bench).task
  s = step(
    s,
    'task',
    task.items.findIndex((_, i) => required(Tasks.grade(task, i)).ok)
  )
  assert.equal(total(s), original)
}
s = useDockService.finish(s, step)
assert.equal(s.loc, issue.to)
assert.equal(required(s.supply).delivered, issue.qty)
assert.equal(stock(s, issue.to).stock, stock(dock, issue.to).stock + issue.qty)
assert.ok(stock(s, issue.to).price < stock(dock, issue.to).price)
assert.equal(s.l.cash, dock.l.cash + (issue.gross - issue.cost) * 100)
assert.ok(!s.loaded && !s.workZone && !s.journey && !s.job)
assert.ok(W.step(s, 'deliver').error)
for (let d = 2; d <= 100; d++) {
  const day = { ...s, t: (d - 1) * W.D }
  Supply.tick(day)
  assert.equal(total(day), original)
  assert.ok(Supply.valid(day))
}
console.log(
  'Integrated: saved mid-route, turned back, stopped, delivered actual freight, repriced, conserved 120 stocks for 100 days.'
)
for (const channel of ['body', 'info']) {
  let user = clone(initial)
  const plans = W.plans[channel]
  for (const item of plans) {
    user = step(user, 'subscribe', channel, item.tier)
    assert.equal(initial.l.cash - user.l.cash, item.price * 100)
    assert.equal(user.subs[channel].until, initial.t + 7 * W.D)
    assert.equal(W.instrument(user, channel), item.tier)
    if (item.tier < 3) assert.equal(W.project(user, channel), null)
    else {
      const before = clone(user)
      const data = required(W.project(user, channel))
      assert.deepEqual(user, before)
      if (channel === 'body') {
        assert.ok(Array.isArray(data))
        assert.equal(required(data.at(-1)).t, user.t)
      } else {
        assert.ok(!Array.isArray(data))
        assert.ok(data.inside && data.outside)
      }
      user.p.charge = 0
      assert.equal(W.project(user, channel), null)
    }
  }
}
console.log('Instruments: both price ladders, unchanged expiry, current readings and power loss passed.')

const deep = W.create(2030, 'ice')
const heated = step(deep, 'care', 'warm')
const lastInside = step(heated, 'wait', 60)
assert.equal(lastInside.t, required(heated.inside).until)
assert.equal(lastInside.inside, null)
assert.equal(required(required(lastInside.heatLog).at(-1)).place, '室内')
assert.ok(W.phoneTemp(lastInside) >= W.phoneTemp(heated))
const backOutside = step(lastInside, 'wait', 30)
assert.equal(backOutside.t, lastInside.t + 30 * 60)
assert.ok(W.phoneTemp(deep) < W.phoneTemp(heated) && W.phoneTemp(heated) > W.phoneTemp(backOutside))
assert.ok(W.power(deep).locked > 0 && W.power(heated).locked === 0 && W.power(backOutside).locked > 0)
assert.ok(deep.p.charge > heated.p.charge && heated.p.charge > backOutside.p.charge)
let timed = 0,
  allDay = 0
for (const [z, building] of Object.entries(Blocks.hubs)) {
  const loc = Number(z)
  for (const [floor, f] of building.floors.entries()) {
    const time = (f.finish === 24 ? 17 : f.finish - 1) * W.H + 15 * 60
    const inBuilding = {
      ...clone(initial),
      loc,
      t: time,
      lastMeal: time,
      lastRest: time,
      inside: { zone: loc, floor },
    }
    const limit = Streetside.closing(inBuilding)
    if (limit === Infinity) {
      allDay++
      const waited = step(inBuilding, 'wait', 60)
      assert.ok(waited.inside)
    } else {
      timed++
      if (f.finish === 24) continue
      const waited = step(inBuilding, 'wait', 60)
      assert.equal(waited.t, f.finish * W.H)
      assert.equal(waited.inside, null)
    }
  }
}
assert.equal(timed, 27)
assert.equal(allDay, 13)
for (let loc = 0; loc < 24; loc++) {
  const seen = new Set()
  for (const [hour, route, duration] of [
    [10, '', 45],
    [19, '', 45],
    [10, 'porch', 25],
  ] as const) {
    const before = { ...clone(initial), loc, t: hour * W.H, lastMeal: hour * W.H }
    const out = step(before, 'walk', route)
    assert.equal(out.t - before.t, duration * 60)
    const description = required(out.history.findLast((row) => row.title.startsWith('出门走走'))).text
    assert.ok(description && !description.includes('undefined'))
    seen.add(description)
    assert.ok(W.step(out, 'walk', 'porch').error)
  }
  assert.equal(seen.size, 3)
}
console.log('Streetside: 72 encounters, 40 floor schedules, entry and exit temperatures passed.')

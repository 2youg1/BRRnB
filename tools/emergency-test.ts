import { required } from './service.ts'
import { rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as useTransitService from './transit-service.ts'
import * as useCampDriver from './camp-driver.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Tasks } = runtime

const { W, Slot } = runtime
const { Parking, Garage, Solvency } = runtime
const { H, D } = W

function car(hour: number, savings = 0, loc = 0) {
  const s = W.step(W.create(2030, 'start', false, { savings, months: 0 }), 'leave').s
  s.t = hour * H
  s.loc = loc
  s.tank = { id: 'thin-0', raw: 0, last: -1, prime: 0 }
  if (hour < 18) required(s.physio).pressure = 80
  assert.ok(Slot.decode(JSON.stringify(s)))
  return s
}
function step(s: State, ...cmd: Command) {
  const before = JSON.stringify(s)
  const r = cmd[0] === 'travel' ? useTransitService.play(s, ...cmd) : useCampDriver.play(s, ...cmd)
  assert.ifError(r.error)
  assert.equal(JSON.stringify(s), before)
  const out = Slot.read(JSON.stringify(r.s))
  assert.ok(out.state, out.reason)
  return out.state
}
function reject(s: State, ...cmd: unknown[]) {
  const before = JSON.stringify(s)
  const r = rawStep(s, ...cmd)
  assert.ok(r.error, JSON.stringify(cmd))
  assert.equal(r.s, s)
  assert.equal(JSON.stringify(r.s), before)
}

for (const kind of ['stranded', 'lot']) reject(car(23, 100), 'sleep', kind, 540)
const full = car(23)
delete full.tank
reject(full, 'sleep', 'stranded')
assert.ok(required(step(full, 'sleep', 'lot', 180).parking).hold)
for (const loc of [0, 2]) {
  const before = car(24, 0, loc)
  reject(before, 'sleep', 'park', 540)
  reject(before, 'sleep', 'rough', 540)
  const wake = step(before, 'sleep', 'stranded', 90)
  assert.equal(wake.t, D + (loc === 0 ? 7 : 8) * H)
  assert.equal(required(wake.dream).reason, 'patrol')
  assert.equal(required(wake.tank).raw, 0)
  assert.equal(Parking.due(wake), 0)
  const noon = car(13, 0, loc)
  for (const kind of ['stranded', 'rough']) {
    const s = structuredClone(noon)
    if (kind === 'rough') delete s.tank
    const plan = sleepPlan(s, kind, 0, 480)
    if (plan.parking.yard) continue
    assert.ok(plan.parking.unregistered)
    assert.ok(plan.parking.forceWake != null && plan.parking.forceWake > s.t)
    for (const text of [plan.notice, plan.parking.text]) {
      assert.ok(!text.includes(W.clock(plan.parking.forceWake)))
      assert.doesNotMatch(text, /一定叫醒|闹钟不生效|最晚|清场叫醒/)
    }
  }
  const day = step(noon, 'sleep', 'stranded', 90)
  assert.ok(day.t - noon.t >= 2 * H && day.t - noon.t <= 3 * H)
  assert.equal(required(day.dream).reason, 'patrol')
  assert.deepEqual(step(noon, 'sleep', 'stranded', 540), day)
}
const night = car(23)
night.lastMeal = night.t
const hold = step(night, 'sleep', 'lot', 360)
const due = required(sleepPlan(night, 'lot', 0, 360).parking.due)
assert.equal(Parking.due(hold), due)
assert.equal(Solvency.position(hold).parking, due)
assert.equal(Garage.model(hold), 'none')
for (const action of [
  ['reclaim'],
  ['sleep', 'park'],
  ['sleep', 'lot'],
  ['energy', 'fill'],
  ['garage', 'sell'],
  ['move', 'bed', 'roll'],
])
  reject(hold, ...action)
for (const patch of [
  { amount: -10 },
  { amount: 0 },
  { amount: String(due) },
  { amount: due + 1 },
  { at: hold.t + 60 },
]) {
  const bad = structuredClone(hold)
  Object.assign(required(required(bad.parking).hold), patch)
  assert.equal(Slot.decode(JSON.stringify(bad)), null)
}
const route = W.road(hold, 0, 1)
assert.ok(route.walk && !route.fee)
const away = step(hold, 'travel', '1')
assert.equal(away.t, hold.t + route.min * 60)
assert.equal(away.loc, 1)
assert.equal(required(away.parking).zone, 0)
assert.equal(away.journey, undefined)
assert.equal(away.l.cash, hold.l.cash)
reject(away, 'reclaim')
const orders = W.orders(away)
assert.ok(orders.every((job) => !job.count))
const local = required(orders.find((job) => job.type === 'local'))
const badge = step(step(away, 'reserve', local.id), 'load')
assert.ok(badge.loaded)
const freight = structuredClone(badge)
required(freight.job).count = 1
assert.equal(Parking.valid(freight), false)
let worked = step(badge, 'deliver')
while (worked.bench) {
  const task = worked.bench.task
  const answer = task.items.findIndex((_, i) => required(Tasks.grade(task, i)).ok)
  worked = step(worked, 'task', answer)
}
assert.equal(worked.l.cash, local.gross * 100)
reject(worked, 'reclaim')
const back = step(worked, 'travel', '0')
assert.equal(back.l.cash, worked.l.cash)
const paid = step(back, 'reclaim')
assert.equal(paid.l.cash, worked.l.cash - due)
assert.equal(paid.t, back.t + 300)
assert.equal(Garage.model(paid), 'thin')
assert.equal(Parking.due(paid), 0)
assert.equal(required(paid.tank).raw, 0)
assert.ok(!W.road(paid, 0, 1).walk)
reject(paid, 'reclaim')
console.log('街边清场、无油留宿、欠费留车、步行往返与一次性补缴通过')

function sleepPlan(...args: Parameters<typeof W.sleepPlan>) {
  const plan = W.sleepPlan(...args)
  assert.ok('kind' in plan, plan.issue)
  return plan
}

'use strict'
const assert = require('node:assert/strict')
for (const file of ['cargo', 'power', 'ledger', 'incidents', 'world', 'slot']) require('../game/' + file + '.js')
const { W, Parking, Garage, Solvency, Slot } = globalThis
const { H, D } = W

function car(hour, savings = 0, loc = 0) {
  const s = W.step(W.create(2030, 'start', false, { savings, months: 0 }), 'leave').s
  s.t = hour * H
  s.loc = loc
  s.tank = { id: 'thin-0', raw: 0, last: -1, prime: 0 }
  if (hour < 18) s.physio.pressure = 80
  assert.ok(Slot.decode(JSON.stringify(s)))
  return s
}
function step(s, ...cmd) {
  const before = JSON.stringify(s)
  const r =
    cmd[0] === 'travel'
      ? require('./transit-service.js').play(s, ...cmd)
      : require('./camp-driver.js').play(s, ...cmd)
  assert.ifError(r.error)
  assert.equal(JSON.stringify(s), before)
  const out = Slot.read(JSON.stringify(r.s))
  assert.ok(out.state, out.reason)
  return out.state
}
function reject(s, ...cmd) {
  const before = JSON.stringify(s)
  const r = W.step(s, ...cmd)
  assert.ok(r.error, cmd.join(' '))
  assert.equal(r.s, s)
  assert.equal(JSON.stringify(r.s), before)
}

for (const kind of ['stranded', 'lot']) reject(car(23, 100), 'sleep', kind, 540)
const full = car(23)
delete full.tank
reject(full, 'sleep', 'stranded')
assert.ok(step(full, 'sleep', 'lot', 180).parking.hold)
for (const loc of [0, 2]) {
  const before = car(24, 0, loc)
  reject(before, 'sleep', 'park', 540)
  reject(before, 'sleep', 'rough', 540)
  const wake = step(before, 'sleep', 'stranded', 90)
  assert.equal(wake.t, D + (loc === 0 ? 7 : 8) * H)
  assert.equal(wake.dream.reason, 'patrol')
  assert.equal(wake.tank.raw, 0)
  assert.equal(Parking.due(wake), 0)
  const noon = car(13, 0, loc)
  for (const kind of ['stranded', 'rough']) {
    const s = structuredClone(noon)
    if (kind === 'rough') delete s.tank
    const plan = W.sleepPlan(s, kind, 0, 480)
    if (plan.parking.yard) continue
    assert.ok(plan.parking.unregistered)
    assert.ok(plan.parking.forceWake > s.t)
    for (const text of [plan.notice, plan.parking.text]) {
      assert.ok(!text.includes(W.clock(plan.parking.forceWake)))
      assert.doesNotMatch(text, /一定叫醒|闹钟不生效|最晚|清场叫醒/)
    }
  }
  const day = step(noon, 'sleep', 'stranded', 90)
  assert.ok(day.t - noon.t >= 2 * H && day.t - noon.t <= 3 * H)
  assert.equal(day.dream.reason, 'patrol')
  assert.deepEqual(step(noon, 'sleep', 'stranded', 540), day)
}
const night = car(23)
night.lastMeal = night.t
const hold = step(night, 'sleep', 'lot', 360)
const due = W.sleepPlan(night, 'lot', 0, 360).parking.due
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
  Object.assign(bad.parking.hold, patch)
  assert.equal(Slot.decode(JSON.stringify(bad)), null)
}
const route = W.road(hold, 0, 1)
assert.ok(route.walk && !route.fee)
const away = step(hold, 'travel', '1')
assert.equal(away.t, hold.t + route.min * 60)
assert.equal(away.loc, 1)
assert.equal(away.parking.zone, 0)
assert.equal(away.journey, undefined)
assert.equal(away.l.cash, hold.l.cash)
reject(away, 'reclaim')
const orders = W.orders(away)
assert.ok(orders.every((job) => !job.count))
const local = orders.find((job) => job.type === 'local')
const badge = step(step(away, 'reserve', local.id), 'load')
assert.ok(badge.loaded)
const freight = structuredClone(badge)
freight.job.count = 1
assert.equal(Parking.valid(freight), false)
let worked = step(badge, 'deliver')
while (worked.bench) {
  const task = worked.bench.task
  const answer = task.items.findIndex((_, i) => Tasks.grade(task, i).ok)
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
assert.equal(paid.tank.raw, 0)
assert.ok(!W.road(paid, 0, 1).walk)
reject(paid, 'reclaim')
console.log('街边清场、无油留宿、欠费留车、步行往返与一次性补缴通过')

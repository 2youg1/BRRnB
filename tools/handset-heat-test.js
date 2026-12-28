'use strict'
const assert = require('node:assert/strict')
for (const n of ['power', 'cargo', 'ledger', 'incidents', 'world']) require('../game/' + n + '.js')
function step(s, ...args) {
  const r = W.step(s, ...args)
  assert.ifError(r.error || undefined)
  assert.ok(W.validSave(r.s))
  return r.s
}
let s = W.begin(2030, 'ice')
const start = Exposure.series(s)
assert.equal(start.last, null)
assert.equal(start.rows.length, 1)
let exposed = structuredClone(s)
for (let hour = 0; hour < 6; hour++) exposed = step(exposed, 'wait', 60)
assert.equal(exposed.ending, 'frost')
assert.equal(exposed.t - exposed.heatLog.at(-1).t, 30 * 60)
assert.equal(Exposure.series(exposed).last, W.when(exposed.heatLog.at(-1).t))
assert.equal(Exposure.series(exposed).rows.at(-1).t, exposed.t)
const until = s.t + 8 * W.H
while (s.t < until) {
  const before = JSON.stringify(s)
  const after = s.t === s.started + 3 * W.H ? step(s, 'care', 'shelter') : step(s, 'wait', 60)
  assert.equal(after.mode, 'city')
  assert.equal(JSON.stringify(s), before)
  s = after
  const q = s.heatLog.at(-1)
  assert.equal(q.t, s.t)
  assert.equal(q.temp, W.weather(s).temp)
  assert.equal(q.feel, W.weather(s).feel)
  assert.equal(q.debt, Math.round(100 * (1 - s.thermalReserve)))
  assert.equal(q.intake, Math.round(100 * Metabolism.thermal(s)))
  assert.equal(s.heatLog.length, Math.min((s.t - s.started) / W.H, 7))
}
assert.equal(s.t, until)
assert.equal(s.heatLog.filter((row) => row.place === '室内').length, 2)
assert.ok(s.heatLog.at(-1).debt > s.heatLog[0].debt)
assert.equal(Exposure.series(s).rows.length, 7)
const old = structuredClone(s)
delete old.heatLog
assert.ok(W.validSave(old))
assert.equal(Exposure.series(old).rows.length, 1)
assert.equal(Exposure.series(step(old, 'wait', 30)).last, null)
const list = s.heatLog
for (const bad of [
  null,
  {},
  [null],
  list.concat(list[0]),
  list.slice().reverse(),
  ...[
    { debt: -1 },
    { thirst: NaN },
    { intake: 301 },
    { place: '伪造地点' },
    { temp: Infinity },
    { t: s.t + 3600 },
    { t: s.t - 1 },
    { z: 24 },
  ].map((diff) => [{ ...list[0], ...diff }]),
]) {
  assert.equal(Exposure.valid({ ...s, heatLog: bad }), false)
  assert.equal(W.validSave({ ...s, heatLog: bad }), false)
}
const half = step(s, 'wait', 30)
assert.equal(Exposure.series(half).rows.at(-1).t, half.t)
assert.equal(Exposure.series(half).last, W.when(s.t))
assert.deepEqual(Exposure.series(half), Exposure.series(W.restore(JSON.parse(JSON.stringify(half)))))
s = W.begin(2030, 'easy')
for (const args of [
  ['opening', 'skip'],
  ['take', 'tool'],
  ['leave'],
  ['opening', 'skip'],
  ['subscribe', 'body', 2],
  ['wait', 180],
])
  s = step(s, ...args)
assert.equal(W.project(s, 'body'), null)
s = step(s, 'subscribe', 'body', 3)
const before = JSON.stringify(s)
const curves = W.project(s, 'body')
for (const side of ['outside', 'inside', 'rest']) {
  const a = curves[side].samples
  assert.equal(a[0].at, W.clock(s.t))
  for (const [k, v] of Object.entries(Exposure.indicators(s))) {
    assert.equal(a[0][k], v)
    assert.ok(a.every((q) => Number.isInteger(q[k]) && q[k] >= 0 && q[k] <= 100))
  }
}
assert.equal(before, JSON.stringify(s))
s = step(s, 'subscribe', 'info', 2)
assert.equal(W.project(s, 'info'), null)
s = step(s, 'subscribe', 'info', 3)
const parked = structuredClone(s)
const view = W.project(s, 'info')
for (const type of ['open', 'shut']) {
  const q = view[type]
  assert.equal(q.at, W.clock(parked.t + 8 * W.H))
  assert.equal(typeof q.cold, 'boolean')
  assert.ok(Number.isInteger(q.water) && Number.isInteger(q.wet))
  assert.equal(q.reason, undefined)
  assert.equal(q.wake, undefined)
}
assert.deepEqual(parked, s)
assert.deepEqual(W.project(W.restore(structuredClone(s)), 'info'), view)
assert.equal(W.project({ ...s, p: { ...s.p, charge: 0 } }, 'info'), null)
const forecast = Projection.view(s, 'info', { note: (x) => x, line: (a, b) => a + b, label: (x) => x })
assert.match(forecast, /按当前铺法试睡八小时/)
assert.match(forecast, /水 \/ 霜（克）/)
assert.ok(forecast.includes(globalThis.Moisture.dryName(view.open.wet)))
assert.doesNotMatch(forecast, /\d+ (?:点|\/ 100)/)
console.log('Seven observations, cold archive, three body projections and two window projections passed.')

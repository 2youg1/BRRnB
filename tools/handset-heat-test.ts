import { required } from './service.ts'
import { jsonCopy, restored } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { CabinAir, Exposure, Metabolism, Moisture, Projection } = runtime

const { W } = runtime
function step(s: State, ...args: Command) {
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
assert.equal(exposed.t - required(required(exposed.heatLog).at(-1)).t, 30 * 60)
assert.equal(Exposure.series(exposed).last, W.when(required(required(exposed.heatLog).at(-1)).t))
assert.equal(required(Exposure.series(exposed).rows.at(-1)).t, exposed.t)
const until = s.t + 8 * W.H
while (s.t < until) {
  const before = JSON.stringify(s)
  const after = s.t === s.started + 3 * W.H ? step(s, 'care', 'shelter') : step(s, 'wait', 60)
  assert.equal(after.mode, 'city')
  assert.equal(JSON.stringify(s), before)
  s = after
  const q = required(required(s.heatLog).at(-1))
  assert.equal(q.t, s.t)
  assert.equal(q.temp, W.weather(s).temp)
  assert.equal(q.feel, W.weather(s).feel)
  assert.equal(q.debt, Math.round(100 * (1 - s.thermalReserve)))
  assert.equal(q.intake, Math.round(100 * Metabolism.thermal(s)))
  assert.equal(required(s.heatLog).length, Math.min((s.t - s.started) / W.H, 7))
}
assert.equal(s.t, until)
assert.equal(required(s.heatLog).filter((row) => row.place === '室内').length, 2)
assert.ok(required(required(s.heatLog).at(-1)).debt > required(s.heatLog)[0].debt)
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
  required(list).concat(required(list)[0]),
  required(list).slice().reverse(),
  ...[
    { debt: -1 },
    { thirst: NaN },
    { intake: 301 },
    { place: '伪造地点' },
    { temp: Infinity },
    { t: s.t + 3600 },
    { t: s.t - 1 },
    { z: 24 },
  ].map((diff) => [{ ...required(list)[0], ...diff }]),
]) {
  assert.equal(Exposure.valid(Object.assign({ ...s }, { heatLog: bad })), false)
  assert.equal(W.validSave({ ...s, heatLog: bad }), false)
}
const half = step(s, 'wait', 30)
assert.equal(required(Exposure.series(half).rows.at(-1)).t, half.t)
assert.equal(Exposure.series(half).last, W.when(s.t))
assert.deepEqual(Exposure.series(half), Exposure.series(restored(jsonCopy(half))))
s = W.begin(2030, 'easy')
for (const args of [
  ['opening', 'skip'],
  ['take', 'tool'],
  ['leave'],
  ['opening', 'skip'],
  ['subscribe', 'body', 2],
  ['wait', 180],
] as const)
  s = step(s, ...args)
assert.equal(W.project(s, 'body'), null)
s = step(s, 'subscribe', 'body', 3)
const before = JSON.stringify(s)
const log = required(W.project(s, 'body'))
assert.deepEqual(
  log.map((r) => r.t),
  Exposure.series(s).rows.map((r) => r.t)
)
assert.ok(log.length >= 3)
const grades = ['fatigue', 'sleepy', 'chill', 'wet', 'debt', 'thirst', 'intake', 'load'] as const
for (const entry of log) {
  assert.ok(entry.t <= s.t && entry.at === W.when(entry.t))
  for (const k of grades)
    assert.ok(Number.isInteger(entry[k]) && required(entry[k]) >= 0 && required(entry[k]) <= 4)
  assert.deepEqual(Object.keys(entry), ['t', 'at', 'zone', 'place', 'temp', 'feel', ...grades])
}
assert.equal(before, JSON.stringify(s))
const later = step(s, 'wait', 30)
const history = required(W.project(later, 'body'))
assert.equal(required(history.at(-1)).t, later.t)
assert.equal(required(history.at(-2)).t, required(later.physio).at)
const gauges = W.measurements(later, 3)
for (const [label, field] of [
  ['疲劳', 'fatigue'],
  ['困意', 'sleepy'],
  ['日间受寒', 'chill'],
] as const) {
  const gauge = required(gauges.find((row) => row.name === label))
  assert.equal(required(history.at(-1))[field], gauge.level)
  assert.equal(required(history.at(-2))[field], required(gauge.history).at(-1))
}
const legacy = structuredClone(later)
delete legacy.physio
const partial = required(W.project(legacy, 'body'))
assert.ok(
  partial
    .slice(0, -1)
    .every((row) => row.fatigue === undefined && row.sleepy === undefined && row.chill === undefined)
)
assert.equal(required(partial.at(-1)).t, later.t)
delete legacy.heatLog
assert.equal(required(W.project(legacy, 'body')).length, 1)
assert.deepEqual(W.project(restored(structuredClone(s)), 'body'), log)
s = step(s, 'subscribe', 'info', 2)
assert.equal(W.project(s, 'info'), null)
s = step(s, 'subscribe', 'info', 3)
const parked = structuredClone(s)
const view = required(W.project(s, 'info'))
const weather = W.weather(s)
assert.deepEqual(Object.keys(view), ['at', 'outside', 'inside', 'window', 'vent', 'notice'])
assert.equal(view.at, W.clock(s.t))
assert.equal(view.window, Moisture.meter(s).window)
assert.equal(view.vent, required(s.cabin).vent)
for (const [q, temperature, rh] of [
  [view.outside, weather.temp, weather.rh],
  [view.inside, +required(s.cabin).temp.toFixed(1), Math.round(Moisture.humidity(required(s.cabin)))],
] as const) {
  assert.deepEqual(q, { temperature, rh, vapor: ((Moisture.density(temperature) * rh) / 100).toFixed(1) })
}
assert.deepEqual(parked, s)
assert.deepEqual(W.project(restored(structuredClone(s)), 'info'), view)
for (const change of [
  { cabin: undefined },
  { garage: { type: 'none' } },
  { parking: { ...s.parking, hold: true } },
  { inside: { zone: s.loc } },
  { parking: { ...s.parking, zone: s.loc + 1 } },
  { workZone: 0 },
  { journey: {} },
  { bench: {} },
])
  assert.equal(W.project(Object.assign({ ...s }, change), 'info'), null)
for (const name of ['info', 'body']) {
  assert.equal(W.project({ ...s, p: { ...s.p, charge: 0 } }, name), null)
  assert.equal(W.project({ ...s, mode: 'end' }, name), null)
  const blocked = () => assert.fail('查看记录不应读取未来结算或复制世界')
  const guarded = Object.defineProperty({ ...s }, 'schedule', { enumerable: true, get: blocked })
  assert.deepEqual(W.project(guarded, name), name === 'info' ? view : log)
}
const frosted = structuredClone(s)
required(frosted.cabin).temp = -43
required(frosted.cabin).vapor = Moisture.density(-43) / 2
assert.ok(W.validSave(frosted))
assert.deepEqual(required(W.project(frosted, 'info')).inside, { temperature: -43, rh: 50, vapor: '0.04' })
const alarm = { ...s, cabinAir: { ...s.cabinAir, load: 140 } }
assert.ok(W.validSave(alarm))
assert.ok(Projection.view(W.project(alarm, 'info')).includes(CabinAir.warning(alarm)))
assert.match(CabinAir.warning(alarm), /离车/)
const report = Projection.view(view)
assert.equal(Projection.view(null), '')
assert.match(report, /后视镜温湿表/)
assert.ok(report.includes(view.window))
assert.doesNotMatch(report, /试睡|推演|中断|冻醒|撑不住|建议/)
console.log('Recorded observations, missing samples, local air readings and phone power gates passed.')

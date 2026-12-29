'use strict'
const assert = require('node:assert/strict')
for (const file of ['cargo', 'power', 'ledger', 'incidents', 'world']) require('../game/' + file + '.js')
const { W, Physiology, Moisture, Ledger } = globalThis

function night(day, minute = 1200, seed = 2030) {
  const s = W.create(seed)
  const t = (day - 1) * W.D + minute * 60
  Object.assign(s, { t, loc: 2, mode: 'city', bed: 'bag', lastMeal: t, lastRest: t - 14 * W.H, schedule: [] })
  Supply.tick(s)
  return s
}

function sleep(s, minutes, kind = 'park') {
  assert.ok(W.validSave(s))
  const before = structuredClone(s)
  const r = require('./camp-driver.js').play(s, 'sleep', kind, minutes)
  assert.equal(r.error, undefined)
  assert.deepEqual(s, before)
  assert.ok(W.validSave(r.s))
  assert.equal(r.s.sleepCycle, undefined)
  assert.equal(r.s.restored, undefined)
  return r.s
}

function tired(seed) {
  const s = night(1, 1200, seed)
  Physiology.tick(s)
  s.physio.reserve = 45
  return s
}
const rested = night(1)
const tiredNight = tired(2030)
assert.ok(W.sleepPlan(tiredNight, 'park').late < W.sleepPlan(rested, 'park').late)
assert.ok(W.sleepPlan({ ...tiredNight, blue: 6 }, 'park').late > W.sleepPlan(tiredNight, 'park').late)
const complete = sleep(tiredNight, 90)
const cut = sleep(tired(2034), 90)
assert.equal(complete.dream.minutes, 90)
assert.equal(cut.dream.minutes, 90)
assert.ok(cut.blue > complete.blue)
assert.ok(cut.physio.reserve > tiredNight.physio.reserve)
assert.ok(cut.physio.reserve < complete.physio.reserve)
assert.ok(cut.physio.pressure > complete.physio.pressure)
assert.ok(Physiology.fatigue(cut).fatigue > Physiology.fatigue(complete).fatigue)
const clear = sleep({ ...tiredNight, blue: 2 })
const broken = sleep({ ...tiredNight, blue: 2, bed: 'upright' })
assert.equal(clear.dream.reason, 'natural')
assert.equal(clear.dream.minutes, broken.dream.minutes)
assert.ok(clear.physio.reserve > broken.physio.reserve)
assert.ok(clear.blue < broken.blue)
assert.deepEqual(sleep(W.restore(JSON.parse(JSON.stringify(tiredNight))), 90).dream, complete.dream)
assert.ok(W.validSave(W.restore(JSON.parse(JSON.stringify(cut)))))
assert.equal(W.validSave({ ...cut, sleepCycle: {} }), false)
assert.equal(W.step(rested, 'sleep', 'park', 89).s, rested)

function dampNight(day, bedding) {
  const s = night(day)
  s.cabin = Moisture.initial(W.weather(s))
  s.cabin.bedding = bedding
  return sleep(s, 480)
}
const dry = dampNight(47, 0)
const wet = dampNight(47, 90)
assert.equal(dry.dream.reason, 'alarm')
assert.equal(wet.dream.reason, 'cold')
assert.ok(wet.dream.minutes > 90 && wet.dream.minutes < dry.dream.minutes)
assert.ok(wet.cabin.water > 0 && wet.thermalReserve < 1)
assert.ok(wet.blue > dry.blue)
assert.match(wet.history.at(-1).text, /潮.*冻醒/)
assert.equal(dampNight(1, 90).dream.reason, 'alarm')
assert.equal(dampNight(60, 0).dream.reason, 'cold')

function stranded(minute) {
  const s = night(2, minute)
  assert.ok(Ledger.post(s.l, 'cash', '支出', -s.l.cash, s.t, -s.l.notes, 'mix'))
  s.tank = { id: 'thin-0', raw: 0, prime: 0, last: -1 }
  return s
}
const street = stranded(235)
const patrol = sleep(street, 90, 'stranded')
assert.equal(patrol.t, W.sleepPlan(street, 'stranded').parking.forceWake)
assert.equal(patrol.dream.reason, 'patrol')
assert.ok(patrol.dream.minutes > 90)
assert.deepEqual(sleep(street, 540, 'stranded'), patrol)
assert.deepEqual(sleep(street, undefined, 'stranded'), patrol)
const knock = sleep(stranded(475), 90, 'stranded')
assert.equal(knock.dream.reason, 'patrol')
assert.equal(knock.dream.minutes, 0)
assert.match(knock.history.at(-1).text, /值守人员/)
const lot = sleep(street, 90, 'lot')
assert.equal(lot.dream.reason, 'alarm')
assert.equal(lot.parking.hold.amount, W.sleepPlan(street, 'lot', 0, 90).parking.due)
console.log('睡眠周期、心情与疲劳、湿冷中断、巡查与留车、存档重放通过')

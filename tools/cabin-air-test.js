'use strict'
const { runtime } = require('./game.ts')
const { Cargo } = runtime
const { transact } = require('./motors-service.ts')
const assert = require('node:assert/strict')
const { W } = runtime
const { CabinAir: Air, HousePower, Retrofit, Moisture, Supply, Energy, Parking, Garage } = runtime
const { D, H } = W
const actionResult = require('./follow-route.ts').default
const clone = (s) => JSON.parse(JSON.stringify(s))
const action = (s, id) => Air.panel(s).actions.find((row) => row.go === 'air:' + id)
const metric = (s, name) => Air.panel(s).metrics.find((row) => row.name === name).value
const stored = (s) => s.retrofit.power * 18000 + s.cabinAir.credit
function step(s, ...cmd) {
  const before = clone(s)
  const out = actionResult(s, ...cmd)
  const text = [...cmd, W.when(s.t), out.error, out.s.failure].join(' ')
  assert.equal(out.error, undefined, text)
  assert.ok(!out.s.failure, text)
  assert.deepEqual(clone(s), before, text)
  assert.ok(W.validSave(clone(out.s)), text)
  assert.deepEqual(W.restore(clone(out.s)), clone(out.s), text)
  assert.deepEqual(clone(actionResult(W.restore(before), ...cmd).s), clone(out.s), text)
  return out.s
}
function refuse(s, ...cmd) {
  const before = clone(s)
  const result = W.step(s, ...cmd)
  assert.ok(result.error, cmd.join('/'))
  assert.doesNotMatch(result.error, /undefined|not a function|cannot read/i)
  assert.deepEqual(result.events, [])
  assert.equal(result.s, s)
  assert.deepEqual(clone(s), before)
}
function calendar(s, day, hour, loc) {
  const v = clone(s)
  for (let d = v.supply.day + 1; d <= day; d++) {
    v.t = (d - 1) * D + hour * H
    Supply.tick(v)
  }
  v.t = (day - 1) * D + hour * H
  Object.assign(v, { loc, lastMeal: v.t, lastRest: v.t - 14 * H, schedule: [] })
  assert.ok(W.validSave(v))
  return v
}
function elapsed(s, seconds, api = W) {
  s.t += seconds
  Air.advance(s, seconds, api)
}
const begin = step(W.create(2030, 'easy'), 'leave')
const legacy = clone(begin)
delete legacy.cabinAir
assert.ok(W.validSave(legacy))
const recreated = step(legacy, 'air', 'vent')
assert.ok(recreated.cabin.vent && recreated.cabinAir.at === recreated.t)
assert.equal(recreated.t - legacy.t, 5 * 60)
assert.deepEqual(clone(recreated), clone(step(legacy, 'cabin', 'vent')))
assert.equal(metric(legacy, 'CO'), '无探头')
assert.equal(metric(legacy, 'CO₂'), '无探头')
assert.doesNotMatch(Air.panel(legacy).notice, /预测|预计|呼吸会|睡眠易受影响|换气能/)
refuse(begin, 'air', 'fit')
refuse(begin, 'air', 'high')
refuse(begin, 'air', 'vent', 'extra')
refuse(begin, 'air', 'toString')
const socket = step(begin, 'retrofit', 'cell')
const broke = clone(socket)
broke.l.cash = 0
assert.match(action(broke, 'fit').reason, /余额不足/)
refuse(broke, 'air', 'fit')
refuse({ ...socket, loc: 3 }, 'air', 'fit')
refuse({ ...socket, t: 19 * H }, 'air', 'fit')
const offer = action(socket, 'fit')
const fitted = step(socket, 'air', 'fit')
const ticket = fitted.l.entries.find((e) => e.airKit)
assert.equal(offer.value, '¥' + -ticket.amount / 100)
assert.equal(ticket.amount, -15800)
assert.equal(fitted.t - socket.t, 45 * 60)
assert.equal(fitted.l.cash - socket.l.cash, ticket.amount)
assert.equal(fitted.cabinAir.fan, 'auto')
assert.equal(metric(fitted, 'CO₂'), '无供电')
assert.equal(Air.panel(fitted).spinning, false)
refuse(fitted, 'air', 'fit')
refuse(fitted, 'air', 'low')
const changedLabel = clone(fitted)
changedLabel.l.entries.find((e) => e.airKit).label = '汽车排风工单'
assert.ok(Air.valid(changedLabel))
for (const patch of [
  (s) => delete s.cabinAir,
  (s) => delete s.l.entries.find((e) => e.airKit).airKit,
  (s) => s.l.entries.find((e) => e.airKit).airKit.lot++,
  (s) => (s.l.entries.find((e) => e.airKit).airKit.zone = 1),
  (s) => s.l.entries.push({ ...ticket }),
  (s) => (s.cabinAir.fan = 'none'),
  (s) => (s.cabinAir.fan = 'jet'),
  (s) => (s.cabinAir.at = s.t + 5),
  (s) => (s.cabinAir.co2 = NaN),
  (s) => (s.cabinAir.co = -1),
  (s) => (s.cabinAir.cell = -100),
  (s) => (s.cabinAir.ice = 110),
  (s) => (s.cabinAir.credit = 1),
  (s) => (s.cabinAir.filter = 1),
  (s) => (s.cabinAir.zone = 5),
  (s) => (s.cabinAir.warning = s.t + 2 * D),
  (s) => (s.airWake = '报警'),
  (s) => (s.airCharging = true),
  (s) => (s.airTow = true),
  (s) => (s.tailgateOpen = true),
]) {
  const v = clone(fitted)
  patch(v)
  assert.equal(Air.valid(v), false, String(patch))
  assert.equal(W.validSave(v), false, String(patch))
}
const sold = transact(step(fitted, 'garage', 'review', 'sell'), 'sell', undefined, step)
assert.equal(Garage.model(sold), 'none')
assert.equal(sold.cabinAir, undefined)
assert.equal(Air.panel(sold), null)
refuse(sold, 'air', 'vent')
const order = step(fitted, 'retrofit', 'order-rent')
const delivery = HousePower.status(order).order
const pickup = calendar(order, Math.floor(delivery.ready / D) + 1, (delivery.ready % D) / H, delivery.zone)
const ready = step(pickup, 'retrofit', 'collect')
assert.equal(ready.retrofit.power, 1260)
assert.equal(Air.panel(ready).supply, '70% 可用')
assert.equal(metric(ready, '可用电量'), '6.30 kWh')
assert.equal(metric(ready, 'CO₂'), '420 ppm')
assert.equal(metric(ready, 'CO'), '低于量程')
{
  const { wiring } = require('../src/cabin/spans.ts')
  const { Provisions } = runtime
  let box = clone(fitted)
  for (const id of ['d17', 'd92', 'd100']) Provisions.receive(box, Provisions.item(id), 1)
  for (const [t, f, u, v] of [
    ['cell', 'F', 43, 3],
    ['fan', 'L', 26, 23],
    ['inlet', 'L', 42, 5],
    ['vent', 'L', 37, 27],
  ])
    box = step(box, 'fitout', { _tag: 'Install', t, f, u, v, z: 0, turn: 0 })
  assert.equal(metric(box, 'CO'), '无供电')
  box = step(box, 'fitout', { _tag: 'Wire', circuit: 'motor', ...wiring('motor') })
  box = step(box, 'air', 'high')
  assert.match(Air.panel(box).notice, /摸不到风/)
  assert.equal(Air.fan(box), 0)
  assert.equal(Cargo.rig(box).motor, 12)
  assert.match(Retrofit.plan(box, 'hotel', 30).text, /排风面板仍通电/)
  box = step(box, 'fitout', { _tag: 'Wire', circuit: 'duct', ...wiring('duct') })
  assert.equal(metric(box, '排风电源'), '储能箱')
  assert.equal(metric(box, 'CO₂'), '420 ppm')
  assert.equal(Air.fan(box), 12)
  const vented = step(box, 'air', 'vent')
  assert.equal(box.provisions.cells - vented.provisions.cells, 1)
  assert.equal(vented.portableRemainder, box.portableRemainder)
  const warning = Air.copy(box)
  warning.cabinAir.co = 35
  warning.parked = true
  elapsed(warning, 1)
  assert.match(warning.airWake, /报警/)
  const dry = { ...clone(ready), fitout: box.fitout, provisions: { ...box.provisions, cells: 0 } }
  assert.ok(Air.reserve(dry) > 0)
  assert.equal(metric(dry, 'CO₂'), '无供电')
  assert.equal(Cargo.rig(dry).motor, 0)
  assert.equal(Retrofit.plan(dry, 'hotel', 30).text, '')
  assert.match(action(dry, 'high').reason, /储能箱/)
  refuse(dry, 'air', 'high')
  dry.cabinAir.co = 35
  assert.match(Air.warning(dry), /残留/)
}
const high = step(ready, 'air', 'high')
const low = step(ready, 'air', 'low')
const off = step(ready, 'air', 'off')
assert.equal(Air.panel(high).spinning, true)
assert.equal(Air.panel(off).spinning, false)
const [boost, gentle, idle] = [high, low, off].map((x, i) => {
  const before = clone(x)
  const forecast = Retrofit.plan(x, 'day', 180)
  assert.deepEqual(clone(x), before)
  const s = step(x, 'shelter', 'plain')
  assert.equal(s.t - x.t, 3 * H)
  assert.equal(stored(x) - stored(s), [12, 4, 1][i] * (s.t - x.t))
  assert.equal(forecast.draw, x.retrofit.power - s.retrofit.power)
  assert.equal(s.cabinAir.co, 0)
  assert.equal(s.cabinAir.load, 0)
  assert.equal(s.retrofit.lint, 0)
  return s
})
assert.ok(boost.cabinAir.co2 < gentle.cabinAir.co2 && gentle.cabinAir.co2 < idle.cabinAir.co2)
assert.ok(idle.cabin.temp > gentle.cabin.temp && gentle.cabin.temp > boost.cabin.temp)
assert.ok(idle.cabin.water > boost.cabin.water)
assert.ok(Air.fitness({ ...idle, parked: true }) < Air.fitness({ ...boost, parked: true }))
assert.equal(Air.fitness(idle), 1)
const door = step(high, 'air', 'vent')
assert.equal(stored(high) - stored(door), 12 * 300)
const once = clone(door)
Air.advance(once, 300)
assert.deepEqual(once, clone(door))
const partial = Air.copy(high)
const full = Air.copy(high)
for (const seconds of [30, 55, 5, 180, 30, 490, 234, 176, 185, 200, 650]) elapsed(partial, seconds)
elapsed(full, partial.t - high.t)
assert.equal(stored(partial), stored(full))
assert.equal(full.cabinAir.co2, 420)
assert.equal(full.cabinAir.co, 0)
assert.equal(stored(high) - stored(full), 12 * (full.t - high.t))
assert.equal(high.cabinAir.credit, 0)
const hotel = { ...high, loc: 2 }
const boarded = step(hotel, 'sleep', 'hotel', 180)
assert.equal(W.sleepPlan(hotel, 'hotel', 0, 180).draw, high.retrofit.power - boarded.retrofit.power)
assert.equal(boarded.cabinAir.co2, 420)
assert.equal(boarded.cabinAir.co, 0)
assert.equal(stored(high) - stored(boarded), 12 * (boarded.t - high.t))
const coldAir = { weather: () => ({ temp: -32, rh: 91, wind: 1, uv: 0, precip: 0 }) }
const icy = Air.copy(high)
icy.parked = true
icy.cabin = Moisture.initial(coldAir.weather())
elapsed(icy, 14 * H, coldAir)
assert.equal(icy.cabinAir.ice, 100)
assert.match(icy.airWake, /冻堵/)
assert.equal(Air.panel(icy).spinning, false)
assert.equal(metric(icy, 'CO₂'), '过冷')
assert.equal(metric(icy, 'CO'), '过冷')
assert.equal(Air.fan(icy), 1)
delete icy.parked
delete icy.airWake
const cleared = step(icy, 'air', 'clear')
assert.equal(cleared.cabinAir.ice, 0)
assert.equal(cleared.t - icy.t, 15 * 60)
assert.equal(Air.panel(cleared).spinning, true)
const fog = Air.copy(ready)
fog.cabin = Moisture.initial({ temp: 2, rh: 97 })
assert.equal(metric(fog, 'CO'), '凝露')
assert.equal(Air.fan({ ...fog, parked: true }), 4)
assert.equal(Air.fan(fog), 1)
const fullBank = step(high, 'retrofit', 'charge')
for (const [cell, frac] of [
  [20, 1],
  [0, 0.8],
  [-20, 0.5],
  [-21, 0],
]) {
  const v = Air.copy(fullBank)
  v.cabinAir.cell = cell
  assert.equal(Air.reserve(v), 9 * 3600000 * frac)
  assert.equal(v.retrofit.power, 1800)
}
const frozen = Air.copy(fullBank)
frozen.cabinAir.cell = -25
assert.equal(metric(frozen, 'CO'), '无供电')
assert.equal(Air.panel(frozen).spinning, false)
const quote = Retrofit.offer(frozen, 'charge')
assert.equal(quote.reason, '')
assert.equal(HousePower.preheat(frozen).min, 45)
assert.match(quote.detail, /回温 45/)
const thaw = step(frozen, 'retrofit', 'charge')
assert.equal(thaw.t - frozen.t, quote.min * 60)
assert.equal(frozen.l.cash - thaw.l.cash, quote.fee * 100)
assert.equal(Air.reserve(thaw), 9 * 3600000)
assert.equal(Air.panel(thaw).spinning, true)
const expiry = HousePower.status(high).pack.until
const near = calendar(high, Math.floor(expiry / D) + 1, ((expiry % D) - 300) / H, 0)
const expired = step(near, 'air', 'vent')
assert.equal(expired.t, expiry)
assert.equal(stored(near) - stored(expired), 12 * 300)
assert.equal(Air.reserve(expired), 0)
assert.equal(Air.panel(expired).spinning, false)
assert.equal(metric(expired, 'CO₂'), '无供电')
const after = step(expired, 'air', 'vent')
assert.equal(stored(expired), stored(after))
const returned = step(after, 'retrofit', 'return')
assert.equal(returned.retrofit.power, 0)
assert.equal(returned.cabinAir.credit, 0)
assert.equal(returned.cabinAir.fan, 'high')
assert.equal(Air.panel(returned).spinning, false)
const skinned = Air.copy(high)
skinned.cabinAir.co = 35
assert.equal(metric(skinned, 'CO'), '35 ppm')
assert.equal(Air.panel(skinned).level, 2)
assert.match(Air.cookIssue(skinned), /报警/)
const ordinary = calendar(begin, 3, 20, 5)
assert.equal(Air.site(ordinary).source, 8)
assert.equal(Air.cookIssue(ordinary), '')
assert.match(Air.warning(ordinary), /柴油/)
const light = Air.copy(ordinary)
light.parked = true
elapsed(light, 2 * H)
assert.ok(light.cabinAir.co > 0 && light.cabinAir.co < 8)
assert.equal(light.airWake, undefined)
assert.equal(Air.cookIssue(light), '')
assert.equal(Air.driveIssue(light), '')
let prepared = begin
for (const piece of ['floor', 'seal', 'pane', 'liner', 'cell', 'unit', 'order-new'])
  prepared = step(prepared, 'retrofit', piece)
const delivery2 = HousePower.status(prepared).order
prepared = calendar(prepared, 1 + Math.floor(delivery2.ready / D), (delivery2.ready % D) / H, delivery2.zone)
prepared = step(step(prepared, 'retrofit', 'collect'), 'retrofit', 'charge')
const yard = calendar(prepared, 70, 18, 5)
Object.assign(yard, {
  items: { jacket: true, gloves: true, scarf: true },
  bed: 'mat',
  attire: 'quilted',
  gear: { mesh: true, cloth: true },
  heat: 0,
})
const manifest = Parking.loading(yard)
assert.ok(manifest.routes >= 17 && manifest.end - manifest.start > 8 * H)
assert.ok(Air.site(yard).high && !Air.site(yard).active)
assert.equal(Air.site(yard).source, 0)
assert.match(Air.warning(yard, 480), /燃气叉车/)
assert.equal(Air.cookIssue(yard), '')
assert.equal(action(yard, 'away').value, '15 分')
assert.equal(metric(yard, 'CO'), '无探头')
const forecast = W.sleepPlan(yard, 'park', 0, 480)
assert.match(forecast.notice, /停用/)
assert.match(forecast.interruption, /敲窗/)
const moved = step(yard, 'air', 'away')
assert.equal(moved.t - yard.t, 15 * 60)
assert.equal(Energy.status(yard).raw - Energy.status(moved).raw, Energy.relocation(yard).used)
assert.equal(moved.cabinAir.away, manifest.end)
assert.equal(Air.warning(moved, 480), '')
refuse(moved, 'air', 'away')
const empty = clone(yard)
empty.tank = { ...moved.tank, raw: 0 }
assert.ok(W.validSave(empty))
assert.equal(Energy.relocation(empty).blocked, true)
const aided = step(empty, 'air', 'away')
assert.equal(aided.t - empty.t, 45 * 60)
assert.equal(Energy.status(aided).raw, 0)
assert.equal(aided.cabinAir.away, manifest.end)
const slept = step(moved, 'sleep', 'park', 480)
assert.equal(slept.cabinAir.co, 0)
assert.equal(slept.cabinAir.load, 0)
assert.equal(slept.dream.minutes, 480)
assert.ok(slept.cabinAir.co2 > 420)
assert.ok(slept.retrofit.power < moved.retrofit.power)
const alarm = step(yard, 'sleep', 'park', 480)
assert.equal(alarm.t, manifest.start + 900)
assert.equal(alarm.dream.reason, 'air')
assert.equal(alarm.airWake, undefined)
assert.equal(alarm.retrofit.power, yard.retrofit.power - forecast.draw)
assert.ok(alarm.cabinAir.co > 0 && alarm.cabinAir.load > 0)
assert.equal(Air.panel(alarm).level, 2)
assert.match(Air.cookIssue(alarm), /排风故障/)
assert.equal(action(alarm, 'away').value, '45 分')
const helped = step(alarm, 'air', 'away')
assert.equal(helped.t - alarm.t, 45 * 60)
assert.equal(helped.cabinAir.away, manifest.end)
assert.ok(helped.cabinAir.co < alarm.cabinAir.co)
assert.ok(helped.cabinAir.load > 0 && helped.cabinAir.load < alarm.cabinAir.load)
assert.equal(Air.cookIssue(helped), '')
refuse(helped, 'air', 'away')
const abandoned = Air.copy(yard)
elapsed(abandoned, manifest.end - yard.t)
assert.equal(abandoned.cabinAir.load, 0)
assert.ok(abandoned.cabinAir.co > 100)
assert.equal(Air.site(abandoned).source, 0)
assert.match(Air.cookIssue(abandoned), /残留/)
const ill = Air.copy(alarm)
ill.recline = true
elapsed(ill, 2 * H)
delete ill.recline
assert.match(Air.driveIssue(ill), /停止驾驶/)
assert.match(Air.cookIssue(ill), /头痛/)
refuse(ill, 'travel', 0)
assert.equal(Energy.relocation(ill).blocked, true)
assert.match(Energy.relocation(ill).text, /头痛/)
const unsafe = W.sleepPlan(alarm, 'park', 0, 480)
assert.ok(unsafe.airRisk)
const ignored = require('./camp-driver.ts').play(alarm, 'sleep', 'park', 480)
assert.equal(ignored.error, undefined)
assert.equal(ignored.s.mode, 'end')
assert.equal(ignored.s.ending, 'air')
assert.ok(ignored.s.t > alarm.t + H)
assert.ok(W.validSave(clone(ignored.s)))
assert.deepEqual(W.restore(clone(ignored.s)), clone(ignored.s))
const open = step(alarm, 'air', 'vent')
assert.match(Air.cookIssue(open), /故障/)
const stillUnsafe = require('./camp-driver.ts').play(open, 'sleep', 'park', 480)
assert.equal(stillUnsafe.s.ending, 'air')
console.log('车内气体与冷凝、排风和结霜、充放电、交车旧档、空车与住宿、货棚预告和离场对照通过')

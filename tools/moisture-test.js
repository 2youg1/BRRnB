'use strict'

const assert = require('node:assert/strict')
for (const name of ['cargo', 'power', 'ledger', 'incidents', 'city', 'fabrics', 'moisture', 'world'])
  require('../game/' + name + '.js')
const { W, Fabrics, Moisture: M } = globalThis
const { D, H } = W
const copy = (s) => JSON.parse(JSON.stringify(s))
const ui = {
  row: (id, a, b, c) => [id, a, b, c].join(' '),
  line: (a, b) => a + b,
  note: (x) => x,
  label: (x) => x,
}
const notes = (s, title, text) => s.history.push({ at: s.t, title, text })
const api = { ...W, note: notes }
function sample(day = 60, h = 18, loc = 2) {
  const s = { ...W.create(2030, 'ice'), t: (day - 1) * D + h * H, loc, door: 0, bed: 'mat', odor: 0, gear: {} }
  delete s.cabin
  M.ensure(s, W)
  return s
}
function step(s, ...args) {
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, args.join(' ') + String(r.error))
  assert.ok(M.valid(r.s))
  return r.s
}
function reject(s, ...args) {
  const old = structuredClone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error)
  assert.doesNotMatch(r.error, /undefined|not a function|Cannot read/)
  assert.deepEqual(s, old)
  assert.deepEqual(r.s, old)
}
function hour(s, service = api) {
  s.t += H
  M.tick(s, service)
  assert.ok(M.valid(s))
}
function week(vent, mesh = false, lodging = 'park', bed = 'mat') {
  const s = sample()
  s.bed = bed
  s.cabin.vent = vent
  s.gear.mesh = mesh
  for (let h = 0; h < 156; h++) {
    const hourEnding = (s.t / H + 1) % 24
    s.asleep = hourEnding <= 6 || hourEnding > 22
    s.lodging = s.asleep ? lodging : undefined
    hour(s)
  }
  return s
}

const old = W.create(2030, 'ice')
delete old.cabin
const original = structuredClone(old)
assert.ok(M.valid(old) && M.canCharge(old))
assert.equal(M.warmth(old), 0)
assert.match(M.view(old, ui), /cabin:vent/)
assert.doesNotMatch(M.view(old, ui), /露点|正往窗上凝|容易积潮|晴天干得快/)
assert.deepEqual(old, original)
const raw = sample()
for (const [key, v] of Object.entries({
  at: raw.t + H,
  temp: NaN,
  glass: 100,
  vapor: -1,
  water: 221,
  trim: Infinity,
  bedding: 105,
  port: -1,
  vent: 1,
  blocked: 'yes',
  fault: 2,
  wind: -1,
})) {
  const s = copy(raw)
  s.cabin[key] = v
  assert.equal(M.valid(s), false, key)
}
for (const [bed, n] of Object.entries({ bag: 6, mat: 12, flat: 9, folded: 0, upright: 0, roll: 0, removed: 0 })) {
  const s = { ...raw, bed }
  assert.equal(M.warmth(s), n)
}
assert.equal(M.coat(raw), 0)
raw.items.jacket = true
assert.equal(M.coat(raw), 5)
raw.physio = { wet: 75 }
assert.ok(M.coat(raw) < 5)
Fabrics.buy(raw, 'shell')
assert.equal(raw.physio.wet, 0)
assert.ok(M.sorption(raw).uptake < 1)
Fabrics.change(raw, 'jacket')
assert.equal(raw.physio.wet, 75)
const closed = week(false)
const vent = week(true)
const mesh = week(false, true)
const hotel = week(false, false, 'hotel')
const bag = week(false, false, 'park', 'bag')
assert.ok(closed.cabin.water > vent.cabin.water && closed.cabin.temp > vent.cabin.temp)
assert.ok(closed.cabin.trim > vent.cabin.trim && closed.cabin.water > hotel.cabin.water)
assert.ok(closed.cabin.bedding > mesh.cabin.bedding && closed.cabin.bedding > bag.cabin.bedding)
assert.ok(M.warmth(closed) < M.warmth(vent) && M.penalty(vent) > 0 && M.penalty(vent) <= 3)
assert.equal(M.penalty(closed), 0)
const warm = sample()
warm.asleep = true
warm.lodging = 'heat'
const park = copy(warm)
park.lodging = 'park'
const drive = copy(warm)
drive.asleep = false
drive.labor = 'drive'
const hired = copy(drive)
drive.transit = true
for (let i = 0; i < 6; i++) for (const s of [warm, park, drive, hired]) hour(s)
assert.deepEqual(warm.cabin, park.cabin)
assert.ok(drive.cabin.temp > warm.cabin.temp && drive.cabin.temp > hired.cabin.temp)
assert.equal(hired.cabinAir.co2, 420)
assert.equal(drive.cabinAir.co, 0)
assert.ok(drive.cabin.water < park.cabin.water)
const replay = copy(park)
M.tick(park, api)
assert.deepEqual(park, replay)
hour(park)
hour(replay)
assert.deepEqual(park, replay)
const heavy = { ...api, weather: (s) => ({ ...W.weather(s), precip: 1.8 }) }
const labor = sample()
labor.labor = 'outside'
const sealed = copy(labor)
sealed.gear.pouch = true
const leaky = copy(labor)
leaky.door = 4
for (let i = 0; i < 4; i++) for (const s of [labor, sealed, leaky]) hour(s, heavy)
const passive = copy(labor)
assert.ok(!M.canCharge(passive) && !passive.cabin.fault)
for (let i = 0; i < 4; i++) for (const s of [labor, sealed, leaky]) hour(s, heavy)
assert.ok(!M.canCharge(labor) && labor.cabin.fault && M.canCharge(sealed))
assert.ok(leaky.cabin.trim > labor.cabin.trim)
const titles = labor.history.map((e) => e.title)
assert.ok(titles.indexOf('口袋里潮了') >= 0)
assert.ok(titles.indexOf('充电口受潮') > titles.indexOf('口袋里潮了'))
assert.ok(titles.indexOf('接口自检失败') > titles.indexOf('充电口受潮'))
passive.labor = 'inside'
for (let i = 0; i < 12; i++) hour(passive)
assert.ok(M.canCharge(passive))
let city = step(W.create(2030), 'leave')
assert.ok(city.cabin && W.validSave(city))
reject(city, 'cabin', 'bogus')
reject(city, 'cabin', 'wipe')
reject(city, 'cabin', 'dry')
const on = step(city, 'cabin', 'vent')
assert.ok(on.cabin.vent)
assert.equal(on.t - city.t, 5 * 60)
city = step(on, 'cabin', 'vent')
city.cabin.water = 100
city.cabin.trim = 35
const wiped = step(city, 'cabin', 'wipe')
Fabrics.buy(city, 'cloth')
const cloth = step(city, 'cabin', 'wipe')
assert.ok(cloth.t < wiped.t && cloth.cabin.water < wiped.cabin.water && cloth.cabin.trim < wiped.cabin.trim)
Fabrics.buy(city, 'mat')
city.cabin.bedding = 70
city.loc = 2
const sunny = step(city, 'cabin', 'air')
assert.ok(sunny.cabin.bedding < 70)
const dry = step(city, 'cabin', 'dry')
assert.equal(dry.cabin.bedding, 0)
assert.equal(city.l.cash - dry.l.cash, 2200)
reject({ ...city, t: 20 * H }, 'cabin', 'air')
reject({ ...city, loaded: true }, 'cabin', 'air')
const storm = W.create(2030, 'ice')
M.ensure(storm, W).bedding = 50
reject(storm, 'cabin', 'dry')
city.cabin.port = 90
city.cabin.fault = true
city.cabin.blocked = true
city.p.charge = 0
reject(city, 'charge', 100)
reject(city, 'cabin', 'repair')
assert.match(M.view(city, ui), /cabin:port/)
const fixed = step({ ...city, loc: 3 }, 'cabin', 'repair')
assert.ok(M.canCharge(fixed))
assert.equal(city.l.cash - fixed.l.cash, 2800)
const broke = copy(city)
broke.l.cash = 0
const safe = step(broke, 'cabin', 'port')
assert.ok(M.canCharge(safe))
assert.equal(safe.l.cash, 0)
assert.equal(safe.p.charge, 0)
assert.ok(step(fixed, 'charge', 100).p.charge > 0)
assert.equal(W.validSave({ ...city, cabin: { ...city.cabin, water: -1 } }), false)
console.table(
  [closed, vent, mesh, bag, hotel].map((s, i) => ({
    scenario: ['closed', 'vent', 'mesh', 'bag', 'hotel'][i],
    water: s.cabin.water.toFixed(1),
    trim: s.cabin.trim.toFixed(1),
    bedding: s.cabin.bedding.toFixed(1),
    warmth: M.warmth(s),
    draft: M.penalty(s),
  }))
)
console.log('moisture: hourly replay, fabric response, maintenance, charge safety and recovery passed')

function weatherSweep() {
  const baseline = sample()
  let checks = 0
  for (const temp of [-50, -30, -20, -12, -5, 0, 5, 10, 20, 35])
    for (const wind of [0, 4, 11])
      for (const rh of [15, 65, 90])
        for (const vent of [true, false])
          for (const watts of [0, 375])
            for (const motor of [0, 4, 12])
              for (const type of ['thin', 'long', 'insulated']) {
                const w = { temp, wind, rh, uv: 0, precip: 0 }
                const s = { ...baseline, garage: { type }, asleep: true, lodging: 'park' }
                const run = (seconds) => {
                  const c = M.initial(w)
                  c.vent = vent
                  s.cabin = c
                  for (let t = 0; t < 8 * H; t += seconds)
                    M.exchangeAir(s, c, w, M.conditions(s, c, w, watts, motor), seconds)
                  assert.ok(M.valid(s))
                  return c
                }
                const one = run(60),
                  quarter = run(900)
                assert.ok(Math.abs(one.water - quarter.water) < 5)
                assert.ok(Math.abs(one.temp - quarter.temp) < 0.1)
                assert.ok(Math.abs(M.humidity(one) - M.humidity(quarter)) < 0.5)
                checks++
              }
  console.log('车厢水汽及热量复核', checks, '组工况，一分钟与十五分钟步进均通过')
}
weatherSweep()

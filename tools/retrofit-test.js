'use strict'
const assert = require('node:assert/strict')
for (const k of ['cargo', 'power', 'ledger', 'incidents', 'world']) require('../game/' + k + '.js')
const { W, Winter, Pantry, Power, Garage, Retrofit, Frost, HousePower, Supply, Parking } = globalThis
const { D, H } = W
const copy = (v) => JSON.parse(JSON.stringify(v))
const ui = Object.fromEntries(
  ['label', 'line', 'note', 'row', 'travel', 'primary'].map((k) => [k, (...v) => v.join('|')])
)
const pieces = ['floor', 'seal', 'pane', 'liner', 'cell', 'unit']
function go(s, ...cmd) {
  const next = W.step(s, ...cmd)
  const detail = [W.when(s.t), ...cmd, next.error, next.s.failure].join(' ')
  assert.equal(next.error, undefined, detail)
  assert.ok(!next.s.failure, detail)
  assert.ok(W.validSave(copy(next.s)), detail)
  assert.deepEqual(W.restore(copy(next.s)), copy(next.s), detail)
  return next.s
}
function reject(s, ...cmd) {
  const result = W.step(s, ...cmd)
  assert.ok(result.error, cmd.join(' '))
  assert.equal(result.s, s)
}
function installed(seed) {
  let s = go(W.create(seed, 'easy'), 'leave')
  const initial = s.l.cash
  const start = s.t
  reject(s, 'retrofit', 'unit')
  reject(s, 'retrofit', 'charge')
  reject(s, 'retrofit', 'not-a-part')
  reject({ ...s, loc: 3 }, 'retrofit', 'floor')
  reject({ ...s, t: 19 * H }, 'retrofit', 'cell')
  assert.ok(Retrofit.view(s, ui).includes('retrofit:floor'))
  s.door = 4
  for (const k of pieces) {
    const q = Retrofit.offer(s, k)
    const before = copy(s)
    s = go(s, 'retrofit', k)
    assert.equal(s.l.cash, before.l.cash - q.fee * 100)
    assert.equal(s.t, before.t + q.min * 60)
    assert.ok(s.retrofit.installed[k])
    reject(s, 'retrofit', k)
  }
  assert.equal(initial - s.l.cash, 60700)
  assert.equal(s.t - start, 400 * 60)
  assert.equal(s.door, 0)
  assert.equal(s.retrofit.power, 0)
  assert.equal(HousePower.capacity(s), 0)
  reject(s, 'retrofit', 'charge')
  const q = Retrofit.offer(s, 'order-new')
  s = go(s, 'retrofit', 'order-new')
  assert.equal(HousePower.status(s).order.ready, q.ready)
  s.lastMeal = s.lastRest = s.t = q.ready
  Supply.tick(s)
  s = go(s, 'retrofit', 'collect')
  assert.equal(s.retrofit.power, 1260)
  assert.equal(initial - s.l.cash, (607 + q.total) * 100)
  s = go(s, 'retrofit', 'charge')
  assert.equal(s.retrofit.power, 1800)
  assert.equal(s.retrofit.mode, 'night')
  assert.equal(Retrofit.plan(s, 'day', 180).draw, 0)
  assert.ok(Retrofit.view(s, ui).includes('retrofit:auto'))
  assert.ok(Retrofit.link(s, ui).includes('nav:retrofit'))
  reject(s, 'retrofit', 'charge')
  reject(s, 'retrofit', 'service')
  return s
}
function stocked(raw, night, z = 5) {
  const s = copy(raw)
  Object.assign(s, {
    items: { jacket: true, gloves: true, scarf: true },
    bed: 'mat',
    attire: 'quilted',
    gear: { mesh: true, cloth: true },
    loc: z,
    heat: 9,
    t: (night - 1) * D + 18 * H,
  })
  s.lastMeal = s.lastRest = s.t
  Pantry.add(s, 16)
  Power.replace(s.p)
  assert.ok(W.validSave(copy(s)))
  return s
}
function guards(raw) {
  const unsigned = go(raw, 'garage', 'review', 'sell')
  assert.match(Garage.view(unsigned, ui), /驻车余电/)
  const sold = go(unsigned, 'garage', 'sell')
  assert.equal(Garage.model(sold), 'none')
  assert.equal(sold.retrofit, undefined)
  assert.equal(Retrofit.link(sold, ui), '')
  reject(sold, 'retrofit', 'floor')
  for (const data of [
    { power: -1 },
    { power: 1801 },
    { mode: 'gas' },
    { mode: ['night'] },
    { lot: 1 },
    { lint: 2881 },
    { ice: 0.2 },
    { at: 99 },
    { installed: { unit: true } },
    { installed: { cell: true, cheat: true } },
  ]) {
    const s = copy(raw)
    Object.assign(s.retrofit, data)
    assert.equal(W.validSave(s), false)
  }
  const peak = stocked(raw, Winter.windows(raw).peak - 1)
  const plan = W.sleepPlan(peak, 'heat')
  assert.equal(plan.peril, false)
  assert.equal(plan.cold, false)
  assert.equal(W.sleepPlan(peak, 'park').peril, true)
  for (const patch of [
    { door: 3 },
    { door: 4 },
    { heat: 0 },
    { bed: 'upright' },
    { empty: 32 },
    { chill: 60 },
    { odor: 1 },
    { physio: { ...peak.physio, debt: 83 } },
    { cabin: { ...peak.cabin, bedding: 31 } },
    { cabin: { ...peak.cabin, trim: 60 } },
    { cabin: { ...peak.cabin, vent: true } },
  ]) {
    const missed = W.sleepPlan({ ...peak, ...patch }, 'heat')
    assert.equal(missed.peril, true, JSON.stringify(patch))
    assert.ok(missed.comfort < plan.comfort)
  }
  for (const part of pieces) {
    const v = copy(peak)
    delete v.retrofit.installed[part]
    if (part === 'cell') delete v.retrofit.installed.unit
    assert.equal(W.sleepPlan(v, 'heat').peril, true, part)
  }
  for (const fault of [{ power: plan.draw - 1 }, { mode: 'off' }, { lint: 2880 }, { ice: 4 }]) {
    const v = copy(peak)
    Object.assign(v.retrofit, fault)
    assert.equal(Retrofit.plan(v, 'heat', 720).draw, 0)
    assert.equal(W.sleepPlan(v, 'heat').peril, true)
  }
  const expected = (s, mins) => {
    let weighted = 0
    for (let at = s.t; at < s.t + mins * 60;) {
      const to = Math.min((Math.floor(at / H) + 1) * H, s.t + mins * 60)
      const t = W.weather(s, (at + to) / 2).temp
      weighted += (to - at) * (t <= -40 ? 125 : t < -25 ? 110 : 100)
      at = to
    }
    return Math.ceil(weighted / 6000)
  }
  assert.equal(Retrofit.plan(peak, 'heat', 720).draw, expected(peak, 720))
  const delayed = copy(peak)
  delayed.parking.delay = 90
  const long = W.sleepPlan(delayed, 'heat')
  assert.ok(long.late >= 90)
  assert.equal(long.draw, expected(delayed, long.estimate))
  assert.ok(long.draw > plan.draw)
  const low = copy(delayed)
  low.retrofit.power = long.draw - 1
  const stop = W.sleepPlan(low, 'heat')
  assert.equal(stop.draw, 0)
  assert.ok(stop.peril)
  assert.match(stop.notice, /余电不足/)
  const exact = copy(delayed)
  exact.retrofit.power = long.draw
  const discharged = go(exact, 'sleep', 'heat')
  const used = expected(exact, (discharged.t - exact.t) / 60)
  assert.equal(discharged.retrofit.power, long.draw - used)
  assert.equal(discharged.retrofit.lint, used)
  assert.ok(discharged.t - exact.t <= long.estimate * 60)
  if (discharged.retrofit.power) assert.equal(discharged.dream.reason, 'noise')
  const auto = go(raw, 'retrofit', 'auto')
  const copyAuto = copy(auto)
  const min = W.shelter(auto).min
  const quote = Retrofit.plan(auto, 'day', min)
  const sheltered = go(auto, 'shelter', 'plain')
  assert.equal(sheltered.retrofit.power, 1800 - quote.draw)
  assert.equal(sheltered.retrofit.lint, quote.draw)
  assert.equal(sheltered.heaterRun, undefined)
  assert.equal(sheltered.heat, auto.heat)
  assert.deepEqual(copy(auto), copyAuto)
  reject({ ...sheltered, loc: 1 }, 'retrofit', 'charge')
  const topped = go(sheltered, 'retrofit', 'charge')
  assert.equal(topped.retrofit.power, 1800)
  assert.equal(topped.retrofit.lint, quote.draw)
  const paused = stocked(auto, Winter.windows(raw).peak)
  paused.t -= 12 * H
  assert.ok(W.temperature(paused) <= -40)
  const load = Retrofit.plan(paused, 'day', 180, true)
  assert.ok(load.bonus > Retrofit.plan(paused, 'day', 180, false).bonus)
  const orig = copy(paused)
  Retrofit.enter(paused, 'day', 180, true)
  assert.ok(Retrofit.air(paused) > 0)
  assert.equal(W.validSave(paused), false)
  paused.t += 30 * 60
  Retrofit.enter(paused, 'day', 150, true)
  Retrofit.finish(paused)
  Retrofit.finish(paused)
  assert.equal(paused.retrofit.power, orig.retrofit.power - Retrofit.plan(orig, 'day', 30, true).draw)
  assert.equal(Retrofit.air(paused), 0)
  for (const k of ['berth', 'hotel', 'refuge', 'doze']) {
    Retrofit.enter(paused, k, 720)
    assert.equal(paused.heaterRun, undefined)
  }
  const iced = copy(auto)
  Object.assign(iced.cabin, { glass: -10, water: 160 })
  const notes = []
  for (let n = 0; n < 4; n++) {
    iced.t = Math.floor(auto.t / D) * D + (17 + n) * H
    for (let i = 0; i < 2; i++) Retrofit.tick(iced, { note: (s, title) => notes.push(title) })
    assert.equal(iced.retrofit.ice, n + 1)
  }
  assert.deepEqual(notes, ['窗槽积霜', '暖器保护'])
  assert.equal(Retrofit.plan(iced, 'heat', 720).draw, 0)
  const dry = go(iced, 'retrofit', 'service')
  assert.equal(dry.retrofit.ice + dry.retrofit.lint + dry.cabin.water, 0)
  assert.equal(dry.retrofit.power, iced.retrofit.power)
}
function run(raw, z) {
  const { first, last } = Winter.windows(raw)
  let s = stocked(raw, first - 1, z)
  const entries = s.l.entries.length
  const nights = []
  const stock = s.heat
  let bought = 0
  while (W.day(s) < last) {
    const kind = W.sleepPlan(s, 'park').cold ? 'heat' : 'park'
    assert.equal(W.day(s), first - 1 + nights.length)
    if (kind === 'heat' && s.heat < 2 && W.shopKeys(s).includes('heat')) {
      const before = s
      s = go(s, 'buy', 'heat')
      assert.equal(s.heat, before.heat + 3)
      assert.equal(s.l.cash, before.l.cash - W.localPrice(before, 'heat') * 100)
      bought += 3
    }
    const q = W.sleepPlan(s, kind)
    assert.ok(q.fallen && !q.issue && !q.parkingIssue)
    assert.ok(!q.cold && !q.peril, W.when(s.t) + ' ' + q.text)
    const before = s.retrofit.power
    const quote = Retrofit.plan(s, kind, q.wake + q.late)
    assert.equal(quote.draw, q.draw)
    assert.ok(quote.draw > 0)
    assert.ok(quote.air > 0)
    const start = s
    s = go(s, 'sleep', kind)
    const used = Retrofit.plan(start, kind, (s.t - start.t) / 60)
    assert.equal(s.retrofit.power, before - used.draw)
    assert.ok(used.draw <= quote.draw)
    assert.equal(s.heaterRun, undefined)
    assert.equal(Frost.level(s), 0)
    assert.equal(s.l.cash, start.l.cash - q.fee * 100)
    assert.equal(s.nights, start.nights + 1)
    if (W.day(s) === W.day(start)) {
      assert.equal(s.dream.reason, 'noise')
      continue
    }
    nights.push(q.comfort)
    if (W.day(s) === last) break
    s = go(s, 'eat', 'meals')
    if (s.cabin.water > 10) s = go(s, 'cabin', 'wipe')
    if (s.retrofit.mode !== 'auto') s = go(s, 'retrofit', 'auto')
    if (s.retrofit.power < 1650) s = go(s, 'retrofit', 'charge')
    if (s.retrofit.ice >= 2 || s.retrofit.lint >= 2200) s = go(s, 'retrofit', 'service')
    if (W.power(s).usable < 700) s = go(s, 'charge', '100')
    while (W.minute(s) < 18 * 60) {
      if (s.cabin.water > 10) s = go(s, 'cabin', 'wipe')
      if (W.daylight(s) && Parking.canBuy(s)) s = go(s, 'permit')
      const before = s
      const pack = !W.shelter(s).safe && !(s.packUntil > s.t) && W.shelter(s, true).safe
      s = go(s, 'shelter', pack ? 'heat' : 'plain')
      assert.equal(s.l.cash, before.l.cash - W.shelter(before, pack).fee * 100)
    }
    if (s.cabin.water > 30) s = go(s, 'cabin', 'wipe')
    if (s.retrofit.power < 900) s = go(s, 'retrofit', 'charge')
    if (s.retrofit.ice >= 2 || s.retrofit.lint >= 2300) s = go(s, 'retrofit', 'service')
    s = go(s, 'eat', 'meals')
  }
  assert.equal(nights.length, 9)
  assert.equal(s.meals, 0)
  assert.ok(s.heat >= 0 && s.heat <= 4)
  assert.equal(s.mode, 'city')
  assert.ok(!s.berth)
  const paid = s.l.entries.slice(entries).reduce((a, e) => {
    a[e.label] = (a[e.label] || 0) - e.amount / 100
    return a
  }, {})
  const packs = stock + bought - s.heat
  const total =
    raw.l.entries.filter((r) => r.amount < 0).reduce((n, r) => n - r.amount / 100, 0) +
    Math.ceil((packs - bought) / 3) * 72 +
    Object.values(paid).reduce((a, n) => a + n, 0)
  console.log(s.seed, W.zones[z][0], { nights, packs, paid, total })
}
const raw = installed(2030)
guards(raw)
run(raw, 5)
run(raw, 0)
run(installed(0), 5)
console.log('驻车改造、换车、寒潮九夜、受潮与安全停机、按实际耗时结算通过')

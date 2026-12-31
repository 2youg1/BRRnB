import { required } from './service.ts'
import { restored as restoreSave, sleepPlan } from './service.ts'
import { runtime } from './game.ts'
import { transact } from './motors-service.ts'
import { repair } from './play-service.ts'
import assert from 'node:assert/strict'
import * as campDriver from './camp-driver.ts'
import * as retailService from './retail-service.ts'
import { jsonCopy as copy } from './service.ts'
import { rawStep } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { Hydration, PowerBayRoom } = runtime
const { W } = runtime
const { Winter, Pantry, Power, Garage, Retrofit, Frost, HousePower, Supply, Parking, CabinAir } = runtime
const { D, H } = W
const join = (...words: (string | number | undefined)[]) => words.join('|')
const ui = { row: join, label: join, line: join, note: join, travel: join, primary: join, fee: join, act: join }
const pieces = ['floor', 'seal', 'pane', 'liner', 'cell', 'unit'] as const
function go(s: State, ...cmd: Command) {
  const next = campDriver.play(s, ...cmd)
  const detail = JSON.stringify([W.when(s.t), ...cmd, next.error, next.s.failure])
  assert.equal(next.error, undefined, detail)
  assert.ok(!next.s.failure, detail)
  assert.ok(W.validSave(copy(next.s)), detail)
  assert.deepEqual(restoreSave(copy(next.s)), copy(next.s), detail)
  return next.s
}
function reject(s: State, ...cmd: unknown[]) {
  const result = rawStep(s, ...cmd)
  assert.ok(result.error, JSON.stringify(cmd))
  assert.equal(result.s, s)
}
function installed(seed: number) {
  let s = go(W.create(seed, 'easy'), 'leave')
  const initial = s.l.cash
  const start = s.t
  reject(s, 'retrofit', 'unit')
  reject(s, 'retrofit', 'charge')
  reject(s, 'retrofit', 'not-a-part')
  reject({ ...s, loc: 3 }, 'retrofit', 'floor')
  reject({ ...s, t: 19 * H }, 'retrofit', 'cell')
  assert.ok(PowerBayRoom.menu(s, 'trim').some((item) => item.go === 'retrofit:pick:floor'))
  s.door = 4
  for (const k of pieces) {
    const q = Retrofit.offer(s, k)
    const before = copy(s)
    s = go(s, 'retrofit', k)
    assert.ok(q != null)
    assert.equal(s.l.cash, before.l.cash - q.fee * 100)
    assert.equal(s.t, before.t + q.min * 60)
    assert.ok(s.retrofit != null)
    assert.ok(s.retrofit.installed[k])
    reject(s, 'retrofit', k)
  }
  assert.equal(initial - s.l.cash, 60700)
  assert.equal(s.t - start, 400 * 60)
  assert.equal(s.door, 4)
  s = repair(s)
  assert.equal(s.door, 0)
  assert.ok(s.retrofit != null)
  assert.equal(required(s.retrofit).power, 0)
  assert.equal(HousePower.capacity(s), 0)
  reject(s, 'retrofit', 'charge')
  const q = Retrofit.offer(s, 'order-new')
  s = go(s, 'retrofit', 'order-new')
  assert.ok(q != null && 'ready' in q)
  assert.equal(required(HousePower.status(s).order).ready, q.ready)
  s.lastMeal = s.lastRest = s.t = q.ready
  Supply.tick(s)
  s = go(s, 'retrofit', 'collect')
  assert.equal(required(s.retrofit).power, 1260)
  assert.equal(initial - s.l.cash, (607 + 95 + q.total) * 100)
  s = go(s, 'retrofit', 'charge')
  assert.equal(required(s.retrofit).power, 1800)
  assert.equal(required(s.retrofit).mode, 'night')
  assert.equal(Retrofit.plan(s, 'day', 180).draw, 0)
  assert.ok(PowerBayRoom.menu(s, 'state').some((item) => item.go === 'retrofit:auto'))
  assert.ok(Retrofit.link(s, ui).includes('nav:retrofit'))
  reject(s, 'retrofit', 'charge')
  reject(s, 'retrofit', 'service')
  return s
}
function stocked(raw: State, night: number, z = 5) {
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
  s.lastMeal = s.t
  s.lastRest = s.t - 14 * H
  Pantry.add(s, 16)
  Power.replace(s.p)
  assert.ok(W.validSave(copy(s)))
  return s
}
function guards(raw: State) {
  const unsigned = go(raw, 'garage', 'review', 'sell')
  assert.match(Garage.view(unsigned, ui), /驻车余电/)
  const sold = transact(unsigned, 'sell', undefined, go)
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
    Object.assign(required(s.retrofit), data)
    assert.equal(W.validSave(s), false)
  }
  const peak = stocked(raw, Winter.windows(raw).peak - 1)
  const sleep = (s: State) => sleepPlan(s, 'park', 0, 480)
  const plan = sleep(peak)
  assert.ok(plan.fallen && !plan.peril && !plan.cold && plan.draw > 0)
  const noPatch = { ...peak, heat: 0 }
  assert.deepEqual(sleep(noPatch), plan)
  const normal = go(noPatch, 'sleep', 'park', 480)
  assert.ok(normal.dream != null)
  assert.equal(normal.dream.minutes, 480)
  assert.equal(normal.heat, 0)
  assert.ok(peak.retrofit != null)
  assert.ok(normal.retrofit != null)
  assert.equal(peak.retrofit.power - normal.retrofit.power, plan.draw)
  assert.equal(normal.retrofit.lint, plan.draw)
  assert.deepEqual(Retrofit.plan(peak, 'heat', 480, true), Retrofit.plan(peak, 'park', 480, false))
  reject(noPatch, 'sleep', 'heat', 480)
  reject(noPatch, 'buy', 'heat')
  const restocked = retailService.visit(noPatch, go, 'buy', 'heat')
  assert.ok(restocked != null)
  assert(!restocked.retailShift)
  assert.equal(restocked.heat, 3)
  assert.equal(restocked.l.cash, noPatch.l.cash - W.localPrice(noPatch, 'heat') * 100)
  const skin = go(peak, 'sleep', 'heat', 480)
  assert.equal(skin.heat, peak.heat - 1)
  assert.ok(skin.dream != null)
  assert.equal(skin.dream.minutes, 480)
  for (const patch of [
    { door: 3 },
    { door: 4 },
    { bed: 'upright' },
    { empty: 32 },
    { odor: 1 },
    { cabin: { ...peak.cabin, bedding: 31 } },
    { cabin: { ...peak.cabin, trim: 60 } },
    { cabin: { ...peak.cabin, vent: true } },
  ]) {
    const missed = sleep(Object.assign({ ...peak }, patch))
    assert.ok(missed.comfort < plan.comfort, JSON.stringify(patch))
    if (patch.bed) assert.ok(missed.peril)
  }
  for (const patch of [{ chill: 60 }, { physio: { ...peak.physio, debt: 83 } }]) {
    const v = Object.assign({ ...peak }, patch)
    assert.equal(Retrofit.plan(v, 'park', 480).draw, Retrofit.plan(peak, 'park', 480).draw)
    assert.equal(CabinAir.comfort(v), CabinAir.comfort(peak))
  }
  for (const part of pieces) {
    const v = copy(peak)
    assert.ok(v.retrofit != null)
    delete v.retrofit.installed[part]
    if (part === 'cell') delete required(v.retrofit).installed.unit
    const q = sleep(v)
    assert.ok(q.comfort < plan.comfort, part)
    assert.equal(q.draw > 0, !!v.retrofit.installed.unit)
    if (!q.draw) assert.ok(q.peril)
  }
  for (const fault of [{ power: 0 }, { mode: 'off' }, { lint: 2880 }, { ice: 4 }]) {
    const v = copy(peak)
    Object.assign(required(v.retrofit), fault)
    const q = sleep(v)
    assert.equal(q.draw, 0)
    assert.ok(q.peril)
    const failed = campDriver.play(v, 'sleep', 'park', 480)
    assert.equal(failed.error, undefined)
    assert.equal(failed.s.ending, 'frost')
    assert.ok(failed.s.retrofit != null)
    assert.ok(v.retrofit != null)
    assert.equal(failed.s.retrofit.power, v.retrofit.power)
    assert.ok(W.validSave(failed.s))
  }
  const expected = (s: State, mins: number) => {
    let joules = -(s.cabinAir?.credit || 0)
    for (let at = s.t; at < s.t + mins * 60;) {
      const slot = Math.floor(at / 900)
      const to = Math.min((slot + 1) * 900, s.t + mins * 60)
      const t = W.weather(s, slot * 900 + 450).temp
      joules += (to - at) * (t <= -40 ? 375 : t < -25 ? 330 : 300)
      at = to
    }
    return Math.ceil(joules / 18000)
  }
  assert.equal(Retrofit.plan(peak, 'park', 720).draw, expected(peak, 720))
  const delayed = copy(peak)
  assert.ok(delayed.parking != null)
  delayed.parking.delay = 90
  const long = sleep(delayed)
  assert.ok(long.late >= 90 && long.draw > plan.draw)
  assert.equal(long.draw, expected(delayed, long.estimate))
  for (const power of [plan.draw - 1, plan.draw]) {
    const v = copy(peak)
    assert.ok(v.retrofit != null)
    v.retrofit.power = power
    const q = sleep(v)
    assert.ok(q.draw > 0 && q.draw < power && !q.peril && q.interruption)
    const meter = Retrofit.plan(v, 'park', q.estimate, false, { late: q.late, heat: !!q.heat })
    assert.ok(meter.shortfall != null)
    assert.match(meter.shortfall, /预计.*停热.*余电不足/)
    assert.doesNotMatch(
      meter.text + q.notice + Retrofit.view(v),
      /预计.*停热|预计耗电|睡到自然醒|届时余电|最近的驻车电桩/
    )
    const actual = go(v, 'sleep', 'park', 480)
    assert.ok(actual.dream != null)
    assert.equal(actual.dream.reason, 'air')
    assert.ok(actual.dream.minutes > 0 && required(actual.dream).minutes < 480)
    assert.ok(meter.shortfall.includes(W.when(actual.t)))
    assert.ok(actual.retrofit != null)
    assert.equal(
      power - actual.retrofit.power,
      Retrofit.plan(v, 'park', q.estimate, false, { late: q.late, heat: !!q.heat }).draw
    )
    assert.equal(actual.retrofit.lint, power - actual.retrofit.power)
    assert.equal(CabinAir.reserve(actual), 0)
    assert.ok(actual.retrofit.power > 0)
    assert.equal(power - actual.retrofit.power, q.draw)
    const stopped = sleep(actual)
    assert.ok(stopped.cold && stopped.draw === 0)
    assert.match(stopped.notice, /余电不足/)
    const warmed = go(actual, 'retrofit', 'charge')
    assert.equal(CabinAir.reserve(warmed), 1800 * 18000)
  }
  const worn = copy(peak)
  assert.ok(worn.retrofit != null)
  worn.retrofit.lint = 2878
  const interrupted = go(worn, 'sleep', 'park', 480)
  assert.ok(interrupted.dream != null)
  assert.equal(interrupted.dream.reason, 'air')
  assert.ok(interrupted.retrofit != null)
  assert.equal(interrupted.retrofit.lint, 2880)
  assert.equal(worn.retrofit.power - interrupted.retrofit.power, 2)
  const auto = go(raw, 'retrofit', 'auto')
  const copyAuto = copy(auto)
  const min = W.shelter(auto).min
  const quote = Retrofit.plan(auto, 'day', min)
  const sheltered = go(auto, 'shelter', 'plain')
  assert.ok(sheltered.retrofit != null)
  assert.equal(sheltered.retrofit.power, 1800 - quote.draw)
  assert.equal(sheltered.retrofit.lint, quote.draw)
  assert.equal('heaterRun' in sheltered ? sheltered.heaterRun : undefined, undefined)
  assert.equal(sheltered.heat, auto.heat)
  assert.deepEqual(copy(auto), copyAuto)
  reject({ ...sheltered, loc: 1 }, 'retrofit', 'charge')
  const topped = go(sheltered, 'retrofit', 'charge')
  assert.ok(topped.retrofit != null)
  assert.equal(topped.retrofit.power, 1800)
  assert.equal(topped.retrofit.lint, quote.draw)
  const paused = stocked(auto, Winter.windows(raw).peak)
  paused.t -= 12 * H
  assert.ok(W.temperature(paused) <= -40)
  const load = Retrofit.plan(paused, 'day', 180, true)
  assert.deepEqual(load, Retrofit.plan(paused, 'day', 180, false))
  const orig = copy(paused)
  Retrofit.enter(paused, 'day', 180)
  assert.ok(Retrofit.air(paused) > 0)
  assert.equal(W.validSave(paused), false)
  paused.t += 30 * 60
  Retrofit.enter(paused, 'day', 150)
  Retrofit.finish(paused)
  Retrofit.finish(paused)
  assert.ok(paused.retrofit != null)
  assert.ok(orig.retrofit != null)
  assert.equal(paused.retrofit.power, orig.retrofit.power - Retrofit.plan(orig, 'day', 30, true).draw)
  assert.equal(Retrofit.air(paused), 0)
  for (const k of ['berth', 'hotel', 'refuge', 'doze']) {
    Retrofit.enter(paused, k, 720)
    assert.equal('heaterRun' in paused ? paused.heaterRun : undefined, undefined)
  }
  const iced = copy(auto)
  Object.assign(required(iced.cabin), { glass: -10, water: 160, frost: 160 })
  const drips = copy(iced)
  assert.ok(drips.cabin != null)
  drips.cabin.frost = 0
  drips.t = Math.floor(auto.t / D) * D + 17 * H
  Retrofit.tick(drips, { note: () => assert.fail('liquid alone should not block the intake') })
  assert.ok(drips.retrofit != null)
  assert.equal(drips.retrofit.ice, 0)
  const notes: string[] = []
  for (let n = 0; n < 4; n++) {
    iced.t = Math.floor(auto.t / D) * D + (17 + n) * H
    for (let i = 0; i < 2; i++) Retrofit.tick(iced, { note: (s, title) => notes.push(title) })
    assert.ok(iced.retrofit != null)
    assert.equal(iced.retrofit.ice, n + 1)
  }
  assert.deepEqual(notes, ['窗槽积霜', '暖器保护'])
  assert.equal(Retrofit.plan(iced, 'heat', 720).draw, 0)
  const dry = go(iced, 'retrofit', 'service')
  assert.ok(dry.retrofit != null)
  assert.ok(dry.cabin != null)
  assert.ok(dry.cabin.frost != null)
  assert.equal(dry.retrofit.ice + dry.retrofit.lint + dry.cabin.water + dry.cabin.frost, 0)
  assert.ok(iced.retrofit != null)
  assert.equal(dry.retrofit.power, iced.retrofit.power)
}
function run(raw: State, z: number) {
  const { first, last } = Winter.windows(raw)
  let s = stocked(raw, first - 1, z)
  const entries = s.l.entries.length
  const nights = []
  s.heat = 0
  let slept = 0,
    noise = 0
  while (W.day(s) < last) {
    const kind = 'park'
    if (CabinAir.site(s).high) s = go(s, 'air', 'away')
    if (CabinAir.reserve(s) < 375 * 10 * 3600) s = go(s, 'retrofit', 'charge')
    if (Hydration.sensation(s)) s = go(s, 'care', 'toilet')
    assert.equal(W.day(s), first - 1 + nights.length)
    const q = sleepPlan(s, kind, 0, 480)

    assert.ok(q.fallen && !q.issue && !q.parkingIssue)
    assert.ok(!q.cold && !q.peril, W.when(s.t) + ' ' + q.notice)
    assert.ok(s.retrofit != null)
    const before = required(s.retrofit).power
    const quote = Retrofit.plan(s, kind, q.wake + q.late, false, { late: q.late, heat: !!q.heat })
    assert.equal(quote.draw, q.draw)
    assert.ok(quote.draw > 0)
    assert.ok(quote.air > 0)
    const start = s
    s = go(s, 'sleep', kind, 480)

    const used = Retrofit.plan(start, kind, (s.t - start.t) / 60, false, { late: q.late, heat: !!q.heat })
    assert.ok(s.dream != null)
    slept += required(s.dream).minutes
    if (required(s.dream).reason === 'noise') noise++
    assert.equal(required(s.retrofit).power, before - used.draw)
    assert.ok(used.draw <= quote.draw)
    assert.equal('heaterRun' in s ? s.heaterRun : undefined, undefined)
    assert.equal(Frost.level(s), 0)
    assert.equal(s.l.cash, start.l.cash - q.fee * 100)
    assert.equal(s.nights, start.nights + 1)
    while (W.day(s) === W.day(start)) {
      assert.ok(s.dream != null)
      assert.equal(s.dream.reason, 'noise')
      const again = sleepPlan(s, 'park', 0, 180)
      assert.ok(!again.cold && again.fallen)
      const previous = s
      s = go(s, 'sleep', 'park', 180)
      slept += required(s.dream).minutes
      assert.ok(previous.retrofit != null)
      assert.ok(s.retrofit != null)
      assert.equal(
        previous.retrofit.power - required(s.retrofit).power,
        Retrofit.plan(previous, kind, (s.t - previous.t) / 60, false, { late: again.late, heat: !!again.heat })
          .draw
      )
      if (required(s.dream).reason !== 'noise' && W.day(s) === W.day(start)) s = go(s, 'shelter', 'plain')
    }
    nights.push(q.comfort)
    if (W.day(s) === last) break
    s = go(s, 'eat', 'meals')
    if (required(s.cabin).water > 10) s = go(s, 'cabin', 'wipe')
    if (required(s.retrofit).mode !== 'auto') s = go(s, 'retrofit', 'auto')
    if (required(s.retrofit).power < 1650) s = go(s, 'retrofit', 'charge')
    if (required(s.retrofit).ice >= 2 || required(s.retrofit).lint >= 2200) s = go(s, 'retrofit', 'service')
    if (W.power(s).usable < 700) s = go(s, 'charge', '100')
    while (W.minute(s) < 18 * 60) {
      if (required(s.cabin).water > 10) s = go(s, 'cabin', 'wipe')
      if (W.daylight(s) && Parking.canBuy(s)) s = go(s, 'permit')
      const before = s
      s = go(s, 'shelter', 'plain')
      assert.equal(s.l.cash, before.l.cash - W.shelter(before).fee * 100)
    }
    if (required(s.cabin).water > 30) s = go(s, 'cabin', 'wipe')

    if (required(s.retrofit).ice >= 2 || required(s.retrofit).lint >= 2000) s = go(s, 'retrofit', 'service')
    s = go(s, 'eat', 'meals')
  }
  assert.equal(nights.length, 9)
  assert.equal(s.meals, 0)
  assert.equal(s.heat, 0)
  assert.ok(slept >= nights.length * 6 * 60)
  assert.equal(s.mode, 'city')
  assert.ok(!s.berth)
  const paid = s.l.entries.slice(entries).reduce<Record<string, number>>((a, e) => {
    a[e.label] = (a[e.label] || 0) - e.amount / 100
    return a
  }, {})
  const total =
    raw.l.entries.filter((r) => r.amount < 0).reduce((n, r) => n - r.amount / 100, 0) +
    Object.values(paid).reduce((a, n) => a + n, 0)
  console.log(s.seed, W.zones[z][0], { nights, slept, noise, paid, total })
  return noise
}
const raw = installed(2030)
guards(raw)
const noise = run(raw, 5) + run(raw, 0)
assert.ok(noise > 0)
for (const seed of [0, 17, 701]) run(installed(seed), 5)
console.log('驻车改造、换车、寒潮九夜、受潮、停机叫醒、低温失败与按时耗电通过')

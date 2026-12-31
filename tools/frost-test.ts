import { required } from './service.ts'
import { jsonCopy as copy } from './service.ts'
import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import ride from './follow-route.ts'
import * as useCampDriver from './camp-driver.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Bench, Ledger, LocalHeat, Parking, Physiology, Repose, Supply, Tasks, Winter } = runtime

const Exposure = runtime.Exposure
const { W } = runtime
const { Frost: F } = runtime
const H = 3600
const winter = { temp: -26, feel: -39, rh: 72, precip: 0, gust: 10 }
const peak = { temp: -50, feel: -64, rh: 54, precip: 0, gust: 11 }
const damp = { temp: 2, feel: -5, rh: 98, precip: 1.5, gust: 10 }
const mild = { temp: 14, feel: 14, rh: 52, precip: 0, gust: 1 }
const ui = {
  row: (id: string, ...t: (string | undefined)[]) => [id, ...t].join(' '),
  note: (t: string) => t,
  label: (t: string) => t,
}
const fresh = (labor = 'outside') => ({ ...W.create(2030, 'ice'), labor })
const conditions = W.weather(W.create())
const api = (w: typeof winter) => ({
  temperature: () => w.temp,
  weather: () => ({ ...conditions, ...w }),
  note: (s: State, title: string, text: string) => s.history.push({ at: s.t, title, text }),
})
const almost = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, [a, b].join(' / '))

function advance(s: State & { freezing?: boolean }, mins: number, w: typeof winter, turn = true) {
  const services = api(w)
  const end = s.t + mins * 60
  if (turn) F.turn(s)
  while (s.t < end && !s.failure) {
    const begin = s.t
    s.t = Math.min(end, (Math.floor(s.t / H) + 1) * H)
    F.advance(s, services, s.t - begin)
    assert.ok(F.valid(s))
    const saved = structuredClone(s.frost)
    F.advance(s, services, s.t - begin)
    if (s.t % H === 0) Exposure.tick(s, services)
    assert.deepEqual(s.frost, saved)
  }
  return s
}

function controls() {
  const s = fresh()
  const before = structuredClone(s)
  assert.equal(F.valid(s), true)
  assert.equal(F.banner(s, ui), '')
  assert.ok(!F.canShelter(s) && !Exposure.view(s, ui).includes('care:shelter'))
  assert.equal(F.alert(s), '')
  assert.equal(F.condition(s).length, 3)
  assert.equal(F.risk(s, api(peak), 'outside'), 4)
  assert.equal(F.risk(s, api(peak), 'inside'), 0)
  assert.ok(F.risk(s, api(peak), 'drive') < F.risk(s, api(peak), 'outside'))
  assert.match(F.notice(s, api(peak), 'outside'), /砂纸/)
  assert.equal(F.notice(s, api(peak), 'inside'), '')
  assert.deepEqual(s, before)
  const partial = advance(s, 15, winter)
  const repeated = advance(partial, 15, winter)
  const half = advance(fresh(), 30, winter)
  almost(required(repeated.frost).load, required(half.frost).load)
  almost(required(repeated.frost).numb, required(half.frost).numb)
  assert.ok(required(half.frost).load > 0)
  const invalid = {
    at: half.t + 1,
    load: 101,
    bite: -1,
    residual: -1,
    numb: null,
    pernio: Infinity,
    seen: 1,
    damp: '0',
    flare: half.t,
  }
  for (const [k, v] of Object.entries(invalid))
    assert.equal(F.valid({ ...half, frost: { ...required(half.frost), [k]: v } }), false, k)
  assert.equal(F.valid(Object.assign({ ...half }, { frost: null })), false)
  assert.deepEqual(advance(copy(half), 30, winter), advance(half, 30, winter))
}

function compare() {
  const sample = (mode: string, w: typeof winter, patch = {}) => advance(Object.assign(fresh(mode), patch), 60, w)
  const bare = sample('outside', winter)
  const drive = sample('drive', winter)
  const office = sample('inside', peak)
  const street = sample('street', winter)
  const foot = sample('street', winter, { garage: { type: 'none' } })
  const awake = sample('outside', winter, { inside: { zone: 4 } })
  const gloved = sample('outside', winter, { items: { gloves: true } })
  const dry = sample('outside', winter, { items: { jacket: true }, attire: 'down' })
  const wet = copy(dry)
  Physiology.tick(wet, api(winter))
  required(wet.physio).wet = 85
  const again = advance(wet, 60, winter)
  const hungry = sample('outside', winter, { empty: 30 })
  const spent = sample('outside', winter, { thermalReserve: 0.08 })
  const debt = fresh()
  Physiology.tick(debt, api(winter))
  required(debt.physio).debt = 70
  const tired = advance(debt, 60, winter)
  const lowest = sample('outside', peak)
  assert.equal(required(office.frost).load, 0)
  assert.ok(
    required(bare.frost).load > required(foot.frost).load &&
      required(foot.frost).load === required(street.frost).load &&
      required(street.frost).load > required(drive.frost).load
  )
  assert.ok(required(lowest.frost).load > required(bare.frost).load * 3)
  assert.ok(required(bare.frost).load > required(dry.frost).load)
  assert.ok(required(again.frost).load - required(dry.frost).load > required(dry.frost).load)
  assert.ok(required(hungry.frost).load > required(bare.frost).load)
  assert.ok(required(spent.frost).load > required(bare.frost).load)
  assert.ok(required(tired.frost).load > required(bare.frost).load && required(tired.physio).reserve < 96)
  assert.equal(required(awake.frost).load, required(bare.frost).load)
  assert.ok(
    required(gloved.frost).numb < required(bare.frost).numb && required(gloved.chill) < required(bare.chill)
  )
  assert.ok(required(lowest.frost).bite > 0)
  assert.equal(required(sample('outside', mild).frost).load, 0)
  const car = sample('drive', peak, { cabin: { temp: 13 } })
  assert.ok(required(car.frost).load < required(sample('drive', peak, { cabin: { temp: -44 } }).frost).load)
  const rows = { office, drive, street, foot, dry, gloved, bare, lowest }
  console.table(
    Object.entries(rows).map(([caseName, x]) => ({
      caseName,
      load: +required(x.frost).load.toFixed(1),
      numb: +required(x.frost).numb.toFixed(1),
      injury: +required(x.frost).bite.toFixed(1),
    }))
  )
}

function acute() {
  const s = advance(fresh(), 85, peak)
  assert.equal(F.level(s), 4)
  assert.equal(s.failure, '')
  assert.match(F.alert(s), /没了实感/)
  assert.match(F.banner(s, ui), /care:shelter/)
  assert.match(Exposure.view(s, ui), /care:shelter/)
  assert.ok(required(s.frost).bite > 0 && !required(s.frost).seen && !required(s.frost).pernio)
  assert.match(F.condition(s)[1].reading, /冻伤/)
  assert.match(F.alert(s), /像是冻伤|疑似冻伤/)
  assert.doesNotMatch(F.alert(s), /估算|\d+\s*\//)
  assert.deepEqual(
    F.condition(s).map((row) => row.score),
    [required(s.frost).load, required(s.frost).bite, required(s.frost).damp]
  )
  for (const row of F.condition(s)) assert.ok(!('value' in row))
  const fatal = advance(copy(s), 5, peak)
  assert.match(fatal.failure, /寒意/)
  const short = advance({ ...copy(s), labor: 'inside' }, 35, peak)
  assert.ok(required(short.frost).load < required(s.frost).load && F.level(short) >= 3)
  assert.ok(!short.failure && required(short.frost).bite && !required(short.frost).seen)
  const safe = advance({ ...copy(s), warming: 'shelter' }, 120, peak)
  F.shelter(safe)
  assert.ok(!safe.failure && required(safe.frost).seen && required(safe.frost).bite > 0)
  assert.ok(F.level(safe) < 2)
  assert.equal(required(safe.frost).numb, 0)
  assert.match(F.summary(safe), /恢复中/)
  const healing = advance({ ...copy(safe), labor: 'inside', warming: false }, 12 * 60, peak)
  const relapse = advance({ ...copy(healing), labor: 'outside' }, 45, peak)
  assert.equal(required(relapse.frost).seen, false)
  assert.ok(required(relapse.frost).bite > required(healing.frost).bite)
  delete safe.warming
  safe.labor = 'inside'
  advance(safe, 7 * 24 * 60, peak)
  assert.equal(required(safe.frost).bite, 0)
  assert.equal(F.level(safe), 0)
  const coldBed = advance({ ...copy(s), asleep: true, freezing: true, cold: 2 }, 10 * 60, winter)
  const hotel = advance({ ...copy(s), asleep: true, freezing: false, lodging: 'hotel' }, 10 * 60, peak)
  assert.ok(required(coldBed.frost).load > required(hotel.frost).load && !coldBed.failure && !hotel.failure)
  const unsafe = advance({ ...copy(s), asleep: true, freezing: true, cold: 2 }, 60, peak)
  assert.match(unsafe.failure, /没能醒来/)
}

function chronic() {
  const s = fresh()
  Physiology.tick(s, api(winter))
  required(s.physio).wet = 80
  const gloved = copy(s)
  gloved.items.gloves = true
  advance(s, 180, damp)
  advance(gloved, 180, damp)
  assert.ok(required(s.frost).flare > s.t && !required(s.frost).pernio && !required(s.frost).bite)
  assert.ok(!required(gloved.frost).flare)
  assert.match(F.condition(s)[2].reading, /潮冷/)
  assert.doesNotMatch(F.summary(s), /冻疮|红斑|肿痛/)
  assert.doesNotMatch(F.condition(s)[2].detail, /小时|钟头|红斑/)
  const indoors = advance({ ...copy(s), labor: 'inside' }, 179, damp)
  assert.equal(required(indoors.frost).pernio, 0)
  advance(indoors, 1, damp)
  assert.ok(required(indoors.frost).pernio)
  assert.ok(!F.canShelter(indoors))
  assert.match(F.alert(indoors), /冻疮/)
  const worse = advance({ ...copy(indoors), labor: 'outside' }, 360, damp)
  assert.ok(required(worse.frost).pernio > required(indoors.frost).pernio && required(worse.frost).bite === 0)
  assert.ok(F.hand(worse) > F.hand(indoors))
  const dry = copy(indoors)
  required(dry.physio).wet = 0
  advance(dry, 24 * 60, mild)
  advance(indoors, 24 * 60, mild)
  assert.ok(required(indoors.frost).pernio > required(dry.frost).pernio && required(dry.frost).pernio > 0)
  advance(dry, 6 * 24 * 60, mild)
  assert.equal(required(dry.frost).pernio, 0)
}

function step(s: State, ...args: Command) {
  const result = useCampDriver.play(s, ...args)
  assert.equal(result.error, undefined, JSON.stringify(args))
  assert.ok(W.validSave(copy(result.s)))
  return result.s
}

function city() {
  const legacy = W.create(2030, 'ice')
  assert.ok(W.validSave(legacy))
  const street = step(legacy, 'wait', 30)
  assert.equal(required(street.frost).at, street.t)
  assert.ok(required(street.frost).load > 0)
  assert.equal(W.validSave({ ...street, frost: { ...street.frost, load: 101 } }), false)
  const cold = advance(fresh(), 85, peak)
  delete cold.labor
  cold.l.cash = 0
  cold.l.notes = 0
  const restored = copy(cold)
  assert.ok(W.validSave(restored))
  const fatal = step(restored, 'wait', 30)
  assert.equal(fatal.mode, 'end')
  assert.match(fatal.failure, /寒意/)
  const warm = step(restored, 'care', 'warm')
  const safe = step(restored, 'care', 'shelter')
  assert.equal(safe.mode, 'city')
  assert.equal(safe.t - restored.t, F.shelterTime * 60)
  assert.equal(safe.l.cash, 0)
  assert.equal(safe.chill, 0)
  assert.ok(required(safe.frost).seen && required(safe.frost).bite && !required(warm.frost).seen)
  assert.ok(!F.canShelter(safe))
  assert.ok(W.step(safe, 'care', 'shelter').error)
  assert.ok(W.step(legacy, 'care', 'shelter').error)
  assert.ok(required(warm.frost).load > required(safe.frost).load)
  assert.deepEqual(step(copy(restored), 'care', 'shelter'), safe)
  const shift = step({ ...legacy, loc: 6 }, 'clockin', 6)
  assert.equal(Bench.environment(required(shift.bench)), 'outside')
  const answer = required(shift.bench).task.items.findIndex(
    (_, i) => required(Tasks.grade(required(shift.bench).task, i)).ok
  )
  const worked = step(shift, 'task', answer)
  assert.ok(required(worked.frost).load > required(street.frost).load)
  const paused = step(worked, 'care', 'warm')
  assert.ok(required(paused.frost).load < required(worked.frost).load)
  assert.deepEqual(paused.bench, worked.bench)
  assert.equal(paused.workMinutes, worked.workMinutes)
  const exposed = advance({ ...copy(shift), labor: 'outside' }, 85, peak)
  delete exposed.labor
  const rescue = step(copy(exposed), 'care', 'shelter')
  assert.deepEqual(rescue.bench, shift.bench)
  assert.equal(rescue.workMinutes, shift.workMinutes)
  assert.ok(required(rescue.frost).seen && !F.canShelter(rescue))
  const stocked: State = {
    ...legacy,
    meals: 14,
    heat: 14,
    bed: 'mat',
    door: 0,
    odor: 0,
    items: { ...legacy.items, jacket: true },
  }
  assert.ok(Ledger.post(stocked.l, 'saved', '积蓄', 990000, stocked.t))
  function prepare(s: State) {
    let rest = step(s, 'eat', 'meals')
    if (!rest.localHeat?.liner) rest = step(rest, 'heatkit', 'liner', 'on')
    if (Parking.canBuy(rest)) rest = step(rest, 'permit')
    while (W.daylight(rest) && rest.mode === 'city')
      rest = step(rest, 'shelter', !W.shelter(rest).safe && !LocalHeat.patchIssue(rest) ? 'heat' : 'plain')
    rest = step(rest, 'eat', 'meals')
    if (W.power(rest).usable < 480) rest = step(rest, 'charge', 100)
    assert.equal(LocalHeat.wound(rest), null)
    return rest
  }
  const parked = prepare(stocked)
  assert.ok(sleepPlan(parked, 'heat').peril)
  const lost = step(parked, 'sleep', 'heat')
  assert.equal(lost.mode, 'end')
  assert.match(lost.failure, /没能醒来/)
  let rest = through(step, step(stocked, 'travel', 8))
  for (let i = 0; i < 7; i++) {
    const ready = prepare(rest)
    const plan = sleepPlan(ready, 'berth')
    rest = step(ready, 'sleep', 'berth')
    if (!plan.fallen) {
      assert.equal(required(rest.dream).reason, 'insomnia')
      assert.equal(rest.nights, i)
      assert.equal(rest.t - ready.t, plan.late * 60)
      rest = step(rest, 'sleep', 'berth')
    }
    assert.equal(rest.nights, i + 1)
  }
  assert.equal(rest.nights, 7)
  assert.equal(rest.mode, 'city')
  assert.equal(rest.workDays.length, 0)
  assert.equal(F.level(rest), 0)
}

function lateNights() {
  let s = W.begin(2030, 'start', { savings: 3000, months: 2 })
  s = step(step(step(s, 'opening', 'skip'), 'leave'), 'opening', 'skip')
  for (const minute of [60, 61, 300, 359]) {
    const t = (Winter.windows(s).peak - 1) * W.D + minute * 60
    const night = { ...copy(s), t, loc: 5, lastMeal: t, lastRest: t, schedule: [] }
    Supply.tick(night)
    const plan = sleepPlan(night, 'park')
    assert.ok(plan.peril)
    assert.equal(plan.wake, Repose.drive(night).wish)
    assert.ok(plan.cold && plan.comfort < -17)
    const lost = step(night, 'sleep', 'park')
    if (lost.mode === 'end') {
      assert.equal(lost.ending, 'frost')
      assert.match(lost.failure, /没能醒来/)
    } else {
      assert.equal(required(lost.dream).reason, 'noise')
      assert.ok(required(lost.dream).minutes < plan.wake && required(lost.frost).load > 0)
    }
    assert.ok(lost.t - night.t <= (plan.wake + plan.late) * 60)
  }
}

function districts() {
  const readings = new Set()
  for (let loc = 0; loc < W.zones.length; loc++) {
    const s = { ...fresh(), loc }
    const work = F.risk(s, W, 'outside')
    assert.ok(Number.isInteger(work) && work >= 0 && work <= 4)
    const indoor = { ...s, labor: 'inside' }
    for (const x of [s, indoor]) {
      x.t += H
      F.advance(x, W, H)
      assert.ok(F.valid(x))
    }
    assert.equal(required(indoor.frost).load, 0)
    assert.ok(required(s.frost).load > required(indoor.frost).load)
    readings.add(required(s.frost).load)
  }
  assert.ok(readings.size > 1)
  console.log('district weather coverage', W.zones.length, 'districts,', readings.size, 'distinct exposures')
}

function road() {
  const city = W.create(2030, 'ice')
  const start = step(city, 'travel', 21)
  assert.ok(start.journey && start.loc === city.loc)
  const arrived = through(step, copy(start))
  const full = ride(city, 'travel', 21)
  assert.equal(full.error, undefined)
  assert.deepEqual(full.s, arrived)
  assert.ok(!arrived.journey && arrived.loc === 21)
  assert.equal(arrived.travelMinutes, W.road(city, city.loc, 21).min)
  assert.ok(W.step(start, 'care', 'shelter').error)
  const prior = advance(fresh(), 60, peak)
  delete prior.labor
  const cold = step(prior, 'travel', 5)
  assert.ok(F.canShelter(cold) && cold.journey)
  const aided = step(copy(cold), 'care', 'shelter')
  assert.deepEqual(aided.journey, cold.journey)
  assert.equal(aided.travelMinutes, cold.travelMinutes)
  assert.ok(!F.canShelter(aided) && required(aided.frost).load < required(cold.frost).load)
  assert.equal(through(step, aided).loc, 5)
}

lateNights()
controls()
compare()
acute()
chronic()
districts()
city()
road()
console.log(
  'frost: protection, peak cold, cumulative exposure, delayed skin effects, shelter, save/reload, shifts and heated rest passed'
)

function sleepPlan(...args: Parameters<typeof W.sleepPlan>) {
  const plan = W.sleepPlan(...args)
  assert.ok('kind' in plan, plan.issue)
  return plan
}

import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import * as campDriver from './camp-driver.ts'
import { restored as restoreState, jsonCopy as copy, required, sleepPlan } from './service.ts'

const { Repose, Supply } = runtime

const { W } = runtime
const { Parking: P, Shangnanze: C, Energy } = runtime
const { D, H } = W
const districts = C.parking.length
const api = {
  assert: (ok: unknown, text: string) => assert.ok(ok, text),
  note: (s: State, title: string, text: string) => s.history.push({ at: s.t, title, text }),
  forecast: () => ({ storm: false }),
  pay(s: State, label: string, cost: number) {
    assert.ok(s.l.cash >= cost * 100, '余额不足')
    s.l.cash -= cost * 100
    s.l.entries.push({ id: 'test/' + s.l.entries.length, kind: 'cash', label, amount: -cost * 100, at: s.t })
  },
  advance(s: State, min: number) {
    const end = s.t + min * 60
    while (s.t < end) {
      s.t = Math.min(end, (Math.floor(s.t / H) + 1) * H)
      P.tick(s, api)
    }
  },
}
const ui = {
  label: (s: string) => s,
  line: (a: string, b: string) => a + b,
  fee: (x: number) => '¥' + x,
  note: (s: string) => s,
  row: (key: string, title: string, desc: string, tag: string) => [key, title, desc, tag].join(' '),
}
function state(loc = 5, t = 10 * H) {
  const s = W.create(2030)
  Object.assign(s, { loc, t, mode: 'city', chill: 0 })
  P.arrive(s, null, api)
  return s
}
function advance(s: State, minutes: number) {
  api.advance(s, minutes)
  assert.equal(P.valid(s), true)
}
function transfer(s: State, z: number) {
  const from = s.loc
  s.loc = z
  P.arrive(s, from, api)
  assert.ok(P.valid(s))
}

function ticket() {
  for (let z = 0; z < districts; z++) {
    const s = state(z)
    const original = copy(s)
    for (const k of ['park', 'heat', 'doze']) {
      const p = P.plan(s, k)
      assert.equal(p.fee, C.parking[z])
      assert.ok(p.fee > 0 && !p.loss && !p.broken && p.quality === 1 && p.late === 0)
    }
    assert.equal(P.plan(s, 'hotel').fee, 0)
    assert.equal(sleepPlan(s, 'hotel').fee, C.rooms[z] || 0)
    assert.match(P.view(s, ui), /permit/)
    assert.match(P.summary(s), /无登记偷停.*10 分结账/)
    assert.deepEqual(s, original)
    const cash = s.l.cash
    P.buy(s, api)
    assert.equal(s.t, original.t + 300)
    assert.equal(s.l.cash, cash - Math.ceil(C.parking[z] * 0.45) * 100)
    assert.doesNotMatch(P.view(s, ui), /permit/)
    assert.throws(() => P.buy(s, api), /还有效/)
    transfer(s, (z + 1) % districts)
    s.transit = true
    advance(s, 1)
    delete s.transit
    transfer(s, z)
    assert.match(P.summary(s), /日票/)
    advance(s, 11 * 60)
    assert(s.parking != null)
    assert.equal(s.parking.delay, 0)
    advance(s, 54)
    assert.ok(s.parking.delay > 0)
    assert.match(P.view(s, ui), /permit/)
  }
}
function receipts() {
  const s = state(3)
  const base = C.parking[3]
  P.pass(s, 'online', 500)
  P.pass(s, 'gloves', 0)
  assert.equal(P.plan(s, 'park').fee, base)
  P.pass(s, 'meals', 32)
  assert.equal(P.plan(s, 'heat').fee, base - 3)
  P.pass(s, 'meals', 32)
  P.pass(s, 'hot', 14)
  assert.equal(P.plan(s, 'heat').fee, base - 3)
  advance(s, 180)
  assert.equal(required(s.parking).moves, 0)
  transfer(s, 5)
  assert.equal(P.plan(s, 'park').fee, C.parking[5])
  P.pass(s, 'liner', 70)
  transfer(s, 3)
  assert.equal(P.plan(s, 'park').fee, base - 3)
  P.pass(s, 'duvet', 445)
  assert.equal(P.plan(s, 'park').fee, base - Math.floor(base / 4))
  const expired = copy(s)
  advance(expired, 720)
  assert.equal(P.plan(expired, 'park').fee, base)
  const cash = s.l.cash
  P.enter(s, 'park', api)
  assert.equal(s.l.cash, cash)
  assert.equal(P.plan(s, 'park').fee, base)
  transfer(s, 5)
  assert.equal(P.plan(s, 'park').fee, 9)
  const poor = state()
  poor.l.cash = 0
  const before = copy(poor)
  assert.throws(() => P.buy(poor, api), /余额不足/)
  assert.deepEqual(poor, before)
}
function patrol() {
  const s = state(10)
  const charged = copy(s)
  advance(charged, 10)
  assert(charged.parking != null)
  assert.equal(charged.parking.delay, 0)
  P.pass(charged, 'meals', 32)
  advance(charged, 30)
  assert.equal(charged.parking.delay, 0)
  const expired = copy(s)
  advance(expired, 11)
  assert.ok(required(expired.parking).delay > 0)
  transfer(s, 5)
  assert.doesNotMatch(P.summary(s), /结账/)
  transfer(s, 10)
  assert.doesNotMatch(P.summary(s), /结账/)
  const cash = s.l.cash
  advance(s, 1)
  assert(s.parking != null)
  assert.equal(s.parking.moves, 1)
  assert.equal(s.parking.delay, 45)
  assert.equal(s.chill, 14)
  assert.equal(s.l.cash, cash)
  assert.equal(P.plan(s, 'park').late, 45)
  const now = copy(s)
  P.tick(s, api)
  assert.deepEqual(s, now)
  for (const flags of [{ asleep: true }, { transit: true }, { labor: 'drive' }]) {
    const sheltered = { ...copy(s), ...flags }
    advance(sheltered, 180)
    assert.equal(required(sheltered.parking).moves, 1)
  }
  for (const flags of [
    { loaded: true },
    { inside: { zone: 10, floor: 1 }, reading: true },
    { shift: { zone: 10 } },
    { bench: { job: { kind: 'trade' } } },
  ]) {
    const unattended = Object.assign(copy(s), flags)
    advance(unattended, 180)
    assert.ok(required(unattended.parking).delay > 45)
  }
  for (const kind of ['trade', 'local', 'academy']) {
    const working = state(10)
    working.labor = 'inside'
    Object.assign(working, { bench: { job: { kind } } })
    advance(working, 120)
    assert(working.parking != null)
    assert.equal(working.parking.delay, 0)
    assert.ok(working.history.some((x) => x.title === '当班临时车位'))
    assert.match(P.summary(working), /雇主/)
    delete working.labor
    working.reading = true
    advance(working, 20)
    assert.ok(working.parking.delay > 0)
  }
  const long = copy(s),
    split = copy(s)
  advance(long, 300)
  for (let i = 0; i < 10; i++) advance(split, 30)
  assert.deepEqual(split.parking, long.parking)
  assert.equal(required(long.parking).delay, 90)
  transfer(long, 5)
  assert.equal(P.plan(long, 'heat').late, 90)
  P.enter(long, 'heat', api)
  assert.equal(P.plan(long, 'heat').late, 0)
}
function roads() {
  const outcomes = new Set()
  const observed = [new Set(), new Set()]
  const cases: Record<string, [number, number]> = { move: [20, 8], tow: [45, 14], quiet: [5, 0], yard: [8, 0] }
  for (let z = 0; z < 24; z++)
    for (let d = 0; d < 12; d++) {
      const enRoute = state((z + 1) % districts, d * D + 8 * H)
      const arrival = enRoute.t + 2 * H
      const before = copy(enRoute)
      const report = P.scout(enRoute, z, arrival)
      assert.match(report.text, /挂牌夜泊/)
      assert.equal(report.high, false)
      assert.doesNotMatch(report.text, /警车|巡查|劝离|移车板|无主空地|挪车|寒意/)
      assert.equal(P.scout(enRoute, enRoute.loc, arrival).high, false)
      assert.equal(P.scout({ ...enRoute, transit: true }, z).high, false)
      assert.deepEqual(enRoute, before)
      if (z >= districts) continue
      enRoute.transit = true
      advance(enRoute, 120)
      delete enRoute.transit
      transfer(enRoute, z)
      const here = P.scout(enRoute, z)
      assert.notEqual(here.text, report.text)
      assert.equal(here.high, here.text.includes('巡查车'))
      assert.equal(here.high, P.view(enRoute, ui).includes('lb-patrol'))
      assert.doesNotMatch(here.text, /会被|寒意|预计|再巡|取车|绕行|移车板|\d+ 分钟/)
      assert.ok(P.view(enRoute, ui).includes(here.text))
      enRoute.l.cash = 0
      assert.ok(P.canStealth(enRoute))
      const replay = copy(enRoute)
      P.act(enRoute, 'stealth', api)
      P.act(replay, 'stealth', api)
      assert.deepEqual(replay, enRoute)
      assert(enRoute.parking != null)
      const id = enRoute.parking.position
      const [min, cold] = cases[id]
      outcomes.add(id)
      observed[Number(here.high)].add(id)
      assert.ok(required(enRoute.history.at(-1)).text.includes('已用 ' + min + ' 分钟'))
      assert.equal(enRoute.t, arrival + min * 60)
      assert.equal(enRoute.chill, cold)
      assert.equal(enRoute.l.cash, 0)
      assert.equal(enRoute.parking.delay, 0)
      assert.ok(!P.canStealth(enRoute))
      assert.throws(() => P.act(enRoute, 'stealth', api), /巡查/)
      assert.ok(P.valid(enRoute))
    }
  assert.deepEqual(outcomes, new Set(Object.keys(cases)))
  for (const seen of observed) assert.ok(seen.has('quiet') && seen.has('move') && seen.has('tow'))
  const paid = state()
  P.buy(paid, api)
  assert.ok(!P.canStealth(paid))
  assert.match(P.scout(paid, 5).text, /已登记/)
  assert.throws(() => P.act(paid, 'stealth', api), /登记/)
}
function nights() {
  const modes = new Set()
  let vacant
  for (let z = 0; z < districts; z++)
    for (let d = 0; d < 26; d++) {
      const s = state(z, d * D + 21 * H)
      s.l.cash = 0
      const before = copy(s)
      const r = P.plan(s, 'rough')
      assert.deepEqual(P.plan(copy(s), 'rough'), r)
      assert.deepEqual(s, before)
      assert.ok(r.fee === 0 && r.broken && r.quality >= 0.15 && r.quality < 1)
      assert.ok(r.late >= 0 && r.loss >= 0 && r.loss <= 4)
      const type = r.yard ? 'vacant' : r.patrols ? 'patrol' : 'empty'
      modes.add(type)
      if (type === 'vacant') vacant = copy(s)
      const html = P.view(s, ui)
      assert.ok(html.includes('不登记留宿') && !html.includes('睡眠折算') && !html.includes('预计挪车'))
      P.enter(s, 'rough', api)
      s.t += D
      const again = P.plan(s, 'rough')
      assert.ok(required(again.patrols) >= 1)
      assert.ok(again.quality < r.quality)
      assert.equal(s.l.cash, 0)
      assert.equal(P.valid(s), true)
    }
  assert.equal(modes.size, 3)
  const s = vacant
  for (let i = 0; i < 10; i++) {
    P.enter(required(s), 'rough', api)
    required(s).t += D
    transfer(required(s), (required(s).loc + 1) % districts)
  }
  const tough = P.plan(required(s), 'rough')
  assert.ok(required(tough.patrols) >= 3 && tough.quality <= 0.15 && tough.loss === 4)
  const paid = P.plan(required(s), 'heat')
  assert.equal(paid.quality, 1)
  assert.equal(paid.loss, 0)
  required(s).t += 7 * D
  assert.ok(P.plan(required(s), 'rough').quality > tough.quality)
}
function movement() {
  const dry = (s: State) => ({ ...copy(s), tank: { id: 'thin-0', raw: 0, last: -1, prime: 0 } })
  const spots = Array.from({ length: 24 }, (_, z) => state(z))
  const base = spots.find((s) => {
    const v = copy(s)
    P.act(v, 'stealth', api)
    return required(v.parking).position === 'move'
  })
  assert.ok(base)
  const before = copy(base)
  const cost = Energy.relocation(before)
  const meter = Energy.status(before)
  assert.equal(cost.km, 0.5)
  assert(meter != null)
  assert.equal(cost.used, meter.start + Math.ceil(meter.rate / 2))
  const manual = copy(base)
  P.act(manual, 'stealth', api)
  assert.equal(required(manual.tank).raw, meter.raw - cost.used)
  assert.equal(required(manual.garage).distance, 0.5)
  assert.equal(manual.l.cash, base.l.cash)
  const automatic = copy(base)
  const due = Energy.relocation({ ...automatic, t: automatic.t + H })
  advance(automatic, 60)
  assert.equal(required(automatic.parking).position, 'move')
  assert.equal(required(automatic.tank).raw, meter.raw - due.used)
  assert(automatic.garage != null)
  assert.equal(automatic.garage.distance, 0.5)
  assert.equal(automatic.l.cash, base.l.cash)
  P.tick(automatic, api)
  assert.equal(automatic.garage.distance, 0.5)
  const low = dry(base)
  assert.throws(() => P.act(low, 'stealth', api), /挪车/)
  advance(low, 60)
  assert.equal(required(low.parking).position, 'impound')
  assert.equal(required(low.parking).delay, 45)
  assert.equal(low.chill, 14)
  assert.equal(low.tank.raw, 0)
  assert.equal(low.garage?.distance || 0, 0)
  assert.equal(low.l.cash, base.l.cash)
  assert.ok(required(low.history.at(-1)).text.includes('余油不够'))
  const heldCost = P.plan(low, 'park')
  assert.equal(heldCost.storage, P.dayRate(low))
  assert.equal(heldCost.fee, P.dayRate(low) + P.nightRate(low))
  assert.equal(P.canStealth(low), false)
  assert.match(required(P.plan(low, 'rough').issue), /保管点/)
  assert.ok(P.impounded(low))
  const custody = copy(low)
  P.pass(custody, '热汤面', 12)
  advance(custody, 180)
  assert.ok(P.impounded(custody))
  assert.equal(required(custody.parking).delay, 45)
  assert.equal(custody.history.length, low.history.length)
  assert.equal(custody.l.cash, low.l.cash)
  P.buy(custody, api)
  assert.ok(!P.impounded(custody))
  assert.equal(custody.l.cash, low.l.cash - P.dayRate(low) * 100)
  assert.equal(P.plan(custody, 'park').storage, undefined)
  const refuel = copy(low)
  refuel.tank.raw = 4000
  assert.ok(!P.impounded(refuel))
  const exact = dry(base)
  exact.tank.raw = due.used
  advance(exact, 60)
  assert.equal(exact.tank.raw, 0)
  assert.equal(required(exact.garage).distance, 0.5)
  assert.equal(required(exact.parking).position, 'move')
  const guarded = spots.map((s) => ({ ...copy(s), t: 21 * H })).find((s) => P.plan(s, 'rough').patrols)
  const overnight = copy(guarded)
  const plan = P.plan(required(overnight), 'rough')
  assert(plan.movement != null)
  assert.equal(plan.movement.count, 1)
  P.enter(required(overnight), 'rough', api)
  assert.equal(required(Energy.status(required(overnight))).raw, plan.movement.from)
  assert.equal(required(overnight).garage?.distance || 0, 0)
  Energy.reposition(required(overnight), plan.movement)
  P.wake(required(overnight), 'rough', api, 'relocate')
  assert(overnight != null)
  assert.equal(required(overnight.tank).raw, plan.movement.from - plan.movement.used)
  assert.equal(required(overnight.garage).distance, 0.5)
  assert.equal(required(overnight.parking).next, overnight.t + H)
  const stranded = dry(required(guarded))
  const fallback = P.plan(stranded, 'rough')
  assert.ok(required(fallback.movement).blocked)
  assert.match(required(fallback.issue), /挪车/)
  assert.match(sleepPlan(stranded, 'rough').parkingIssue, /挪车/)
  assert.throws(() => P.enter(stranded, 'rough', api), /挪车/)
  assert.match(required(W.step(stranded, 'sleep', 'rough').error), /挪车/)
  assert.equal(stranded.tank.raw, 0)
  assert.equal(stranded.garage?.distance || 0, 0)
  assert.deepEqual(before, base)
}
function saves() {
  const s = state()
  P.enter(s, 'rough', api)
  assert.equal(P.valid(copy(s)), true)
  assert.equal(P.valid({ ...s, parking: undefined }), true)
  const mutations: ((p: NonNullable<State['parking']>) => void)[] = [
    (p) => p.history.push({ zone: 24, at: 0 }),
    (p) => (p.at = s.t + 1),
    (p) => (p.local[0].permit = 3 * D),
    (p) => (p.local[4].credit = 100),
    (p) => p.local.pop(),
    (p) => (p.delay = 91),
    (p) => Object.assign(p, { position: 'invalid' }),
    (p) => (p.moves = -1),
    (p) => Object.assign(p, { type: 'invalid' }),
    (p) => (p.tick = 148),
  ]
  for (const mutate of mutations) {
    const q = copy(s)
    mutate(required(q.parking))
    assert.ok(!P.valid(q))
  }
  s.garage = { ...runtime.Garage.ensure({ ...s }), type: 'none', lot: 0 }
  const sold = copy(s)
  assert.equal(P.view(s, ui), '')
  assert.equal(P.summary(s), '')
  assert.equal(P.plan(s, 'park').fee, 0)
  assert.throws(() => P.buy(s, api))
  P.enter(s, 'rough', api)
  P.arrive(s, 0, api)
  P.pass(s, 'hot', 14)
  P.tick(s, api)
  assert.deepEqual(s, sold)
  transfer(s, 8)
  assert.equal(P.plan(s, 'hotel').fee, 0)
  assert.equal(sleepPlan(s, 'hotel').fee, C.rooms[8])
  s.garage = { ...runtime.Garage.ensure({ ...s }), type: 'long', lot: 1 }
  P.arrive(s, 8, api)
  assert.equal(required(s.parking).history.length, 0)
  assert.ok(P.valid(s))
}
ticket()
receipts()
patrol()
roads()
nights()
movement()
saves()
console.log(
  'Parking checked across ' +
    districts +
    ' districts, ' +
    districts * 26 +
    ' nights and ' +
    24 * 12 +
    ' route previews, receipts, transit, patrols and vehicle handovers.'
)
function act(s: State, ...cmd: WorldCommand) {
  const before = copy(s)
  const r = campDriver.play(s, ...cmd)
  assert.equal(r.error, undefined, JSON.stringify(cmd) + ' ' + r.error)
  assert.deepEqual(before, copy(s))
  assert.ok(W.validSave(copy(r.s)), JSON.stringify(cmd))
  assert.deepEqual(copy(campDriver.play(restoreState(before), ...cmd).s), copy(r.s))
  return r.s
}
function fixture(seed: number) {
  let s = W.begin(seed, 'start', { savings: 3000, months: 2 })
  for (const cmd of [['opening', 'skip'], ['leave'], ['opening', 'skip'], ['travel', 5]] as const)
    s = act(s, ...cmd)
  s = through(act, s)
  s.t = 21 * H
  s.lastMeal = s.t
  s.lastRest = 0
  return s
}
function clocks() {
  const s = state(0, 6 * H)
  P.buy(s, api)
  assert.equal(required(s.parking).local[0].permit, 18 * H)
  assert.equal(P.plan(s, 'park', 715).fee, 0)
  assert.ok(P.plan(s, 'park', 716).fee > 0)
  assert.equal(P.shelter(s, 716).minutes, 715)
  assert.ok(!P.shelter(s, 716).covered)
  const late = state(0, 17 * H)
  P.buy(late, api)
  assert.equal(P.plan(late, 'park', 55).fee, 0)
  assert.ok(P.plan(late, 'park', 56).fee > 0)
  const short = state(0, 6 * H)
  short.pressureTable = [{ key: 'permits', at: 0, until: D, permanent: false }]
  P.buy(short, api)
  assert.equal(required(short.parking).local[0].permit, 14 * H)
  assert.equal(P.plan(short, 'park', 475).fee, 0)
  assert.ok(P.plan(short, 'park', 476).fee > 0)
  const original = fixture(21)
  const ticket = sleepPlan(original, 'park', 0, 540)
  const paid = act(original, 'sleep', 'park', 540)
  assert.equal(required(paid.dream).reason, 'noise')
  assert.equal(paid.l.cash, original.l.cash - ticket.fee * 100)
  const line = paid.l.entries
    .slice()
    .reverse()
    .find((r) => r.restBay)
  assert(line?.restBay)
  assert.equal(line.restBay.until, original.t + ticket.estimate * 60)
  assert.equal(P.plan(paid, 'heat', (line.restBay.until - paid.t) / 60).fee, 0)
  assert.ok(P.plan(paid, 'heat', (line.restBay.until - paid.t) / 60 + 1).fee > 0)
  const back = act(paid, 'sleep', 'park', 90)
  assert.equal(back.l.cash, paid.l.cash)
  assert.equal(back.l.entries.filter((r) => r.restBay).length, 1)
  for (const patch of [{ zone: 24 }, { lot: 5 }, { until: line.at + D + 1 }]) {
    const bad = copy(back)
    Object.assign(required(bad.l.entries.find((r) => r.restBay)?.restBay), patch)
    assert.ok(!W.validSave(bad))
  }
  const legacy = copy(back)
  delete required(legacy.l.entries.find((r) => r.restBay)).restBay
  assert.ok(W.validSave(legacy))
  const parked = fixture(2)
  const interrupted = act(parked, 'sleep', 'rough', 540)
  assert.equal(required(interrupted.dream).reason, 'relocate')
  assert.equal(required(interrupted.parking).next, interrupted.t + H)
  assert.equal(required(interrupted.garage?.distance) - required(parked.garage?.distance), 0.5)
  assert.equal(
    required(Energy.status(parked)).raw - required(Energy.status(interrupted)).raw,
    Energy.relocation({ ...parked, t: interrupted.t - Repose.moveMinutes * 60 }).used
  )
  const quiet = fixture(1)
  const noise = act(quiet, 'sleep', 'rough', 540)
  assert.equal(required(noise.dream).reason, 'noise')
  assert.equal(required(noise.parking).next, noise.t)
  assert.equal(required(Energy.status(quiet)).raw, required(Energy.status(noise)).raw)
}
function freight() {
  const s = fixture(0)
  const schedule = P.loading(s)
  assert.ok(schedule.active && schedule.extra)
  assert.equal(P.loading(s, 5, schedule.start - 60).active, false)
  assert.equal(P.loading(s, 5, schedule.start).active, true)
  assert.equal(P.loading(s, 5, schedule.end).active, false)
  const earlier = { ...s, t: 12 * H }
  assert.match(P.view(earlier, ui), /装卸班|夜间装卸/)
  assert.match(P.view(earlier, ui), /张运单.*组货/)
  assert.doesNotMatch(P.view(earlier, ui), /另看|路耗约|夜泊约/)
  assert.equal(P.plan(earlier, 'park', 180).fee, C.parking[5])
  const frozen = P.plan(s, 'park', 450)
  assert.equal(frozen.fee, C.parking[5] + schedule.extra)
  assert.equal(P.plan({ ...s, l: { ...s.l, cash: 0 } }, 'park', 450).fee, frozen.fee)
  const worker = Object.assign({ ...s }, { punches: [{ zone: 5, at: s.t, job: 'local' }] })
  assert.equal(P.plan(worker, 'park', 450).fee, C.parking[5])
  assert.equal(P.plan(Object.assign({ ...s }, { punches: [{ zone: 13, at: s.t }] }), 'park', 450).fee, frozen.fee)
  assert.ok(!P.loading({ ...s, supply: { ...required(s.supply), transit: [] } }).active)
  assert.ok(!P.plan(s, 'rough').yard)
  for (let z = 0; z < 24; z++) if (![5, 13, 17].includes(z)) assert.ok(!P.loading(s, z).active)
  const after = copy(s)
  after.t = D
  P.tick(after, api)
  Supply.tick(after)
  assert.deepEqual(P.loading(after), schedule)
  assert.ok(P.valid(after))
  required(after.parking?.manifest).loads.pop()
  assert.ok(!P.valid(after))
}
clocks()
freight()
console.log('日票边界、休息收据、提前醒来与实际挪车、装卸排班与凭证通过')

function curbPrivacy() {
  const visits = new Map<string, number>()
  let checks = 0
  for (const hour of [9, 21])
    for (let d = 0; d < 8; d++)
      for (let z = 0; z < districts; z++) {
        const sample = state(z, d * D + hour * H)
        const movement = Energy.relocation(sample)
        const meter = (raw: number) => ({ ...copy(sample), tank: { id: 'thin-0', raw, prime: 0, last: -1 } })
        const low = meter(movement.used - 1)
        const exact = meter(movement.used)
        const posted = P.scout(sample, z)
        const future = P.scout(sample, z, sample.t + 3 * H)
        const remote = P.scout(sample, (z + 1) % districts)
        for (const r of [
          future,
          remote,
          P.scout({ ...sample, transit: true }, z),
          P.scout(Object.assign({ ...sample }, { journey: { to: z } }), z),
        ]) {
          assert.equal(r.high, false)
          assert.equal(r.blocked, undefined)
          assert.match(r.text, /挂牌夜泊/)
          assert.doesNotMatch(r.text, /警车|移车板|劝离|巡查|寒意|找位|半公里/)
        }
        if (hour === 21) assert.equal(posted.high, false)
        assert.equal(P.canStealth(low), false)
        assert.equal(P.scout(low, z).blocked, true)
        assert.equal(P.scout(low, z).high, posted.high)
        const denied = P.plan(low, 'rough')
        assert.ok(denied.issue && required(denied.movement).blocked)
        assert.equal(denied.patrols, 0)
        assert.equal(denied.search, 0)
        assert.doesNotMatch(P.view(low, ui), /stealth|预计挪车|寒意 \+|会被劝离/)
        const backup = copy(low)
        assert.throws(() => P.act(low, 'stealth', api), /半公里/)
        assert.throws(() => P.enter(low, 'rough', api), /半公里/)
        assert.deepEqual(copy(low), backup)
        assert.ok(P.canStealth(exact))
        assert.deepEqual(P.scout(exact, z), posted)
        assert.match(P.view(exact, ui), /stealth/)
        const night = P.plan(exact, 'rough')
        assert.equal(required(night.movement).count, 1)
        assert.ok(!night.issue)
        const nearby = copy(exact)
        nearby.empty = 34
        nearby.meals = 0
        nearby.thirst = 70
        nearby.lastMeal = 0
        nearby.l.cash = 0
        nearby.p.charge = 0
        assert.equal(P.canStealth(nearby), true)
        assert.deepEqual(P.scout(nearby, z), posted)
        assert.deepEqual(P.plan(nearby, 'rough'), night)
        const parked = copy(exact)
        P.enter(parked, 'rough', api)
        assert.equal(required(Energy.status(parked)).raw, night.yard ? 0 : movement.used)
        P.act(exact, 'stealth', api)
        const outcome = required(exact.parking).position
        assert.equal(required(Energy.status(exact)).raw, ['yard', 'move'].includes(outcome) ? 0 : movement.used)
        assert.doesNotMatch(P.summary(exact), /再巡|巡查时刻/)
        const key = hour + '-' + outcome
        visits.set(key, (visits.get(key) || 0) + 1)
        checks++
      }
  for (const hour of [9, 21])
    for (const id of ['yard', 'move', 'quiet', 'tow']) assert.ok(visits.has(hour + '-' + id))
  const street = state(1, 21 * H)
  const kinds = new Set()
  let visible
  for (let seed = 1; seed <= 60; seed++) {
    const s = { ...street, seed }
    const plan = P.plan(s, 'rough')
    assert.ok(!plan.yard)
    kinds.add(!!plan.patrols)
    const frame = {
      name: plan.name,
      text: plan.text,
      late: plan.late,
      search: plan.search,
      loss: plan.loss,
      quality: plan.quality,
      issue: plan.issue,
      scout: P.scout(s, s.loc),
    }
    if (visible) assert.deepEqual(frame, visible)
    else visible = frame
  }
  assert.equal(kinds.size, 2)
  console.log('停车现场与远程信息隔离、昼夜半公里余量边界', checks, '组，夜间巡查对照', 60, '组')
}
curbPrivacy()

function parkedCommands() {
  const results = new Set(),
    wakes = new Set()
  for (const seed of [0, 2, 6, 7]) {
    const current = fixture(seed)
    const reserve = Energy.relocation(current).used
    const low = copy(current)
    required(low.tank).raw = reserve - 1
    assert.ok(W.validSave(low))
    const before = copy(low)
    for (const cmd of [['stealth'], ['sleep', 'rough', 180]] as const) {
      const r = W.step(low, ...cmd)
      assert.match(required(r.error), /半公里/)
      assert.equal(r.s, low)
      assert.deepEqual(copy(low), before)
    }
    const exact = copy(current)
    required(exact.tank).raw = reserve
    const after = act(exact, 'stealth')
    results.add(required(after.parking).position)
    const moved = ['move', 'yard'].includes(required(after.parking).position)
    assert.equal(required(after.tank).raw, moved ? 0 : reserve)
    const slept = act(exact, 'sleep', 'rough', 180)
    wakes.add(required(slept.dream).reason)
    assert.notEqual(required(slept.dream).reason, 'alarm')
    assert.deepEqual(slept, act(exact, 'sleep', 'rough', 540))
    const covered = copy(exact)
    P.pass(covered, '街边消费', 50)
    const timed = act(covered, 'sleep', 'rough', 180)
    wakes.add(required(timed.dream).reason)
    if (required(timed.dream).reason === 'alarm') assert.equal(required(timed.tank).raw, reserve)
  }
  assert.deepEqual(results, new Set(['quiet', 'move', 'tow', 'yard']))
  assert.ok(wakes.has('alarm') && wakes.has('relocate'))
}
parkedCommands()

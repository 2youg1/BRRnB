import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as post from './post-service.ts'
import * as haven from './shelter-service.ts'
import * as teller from './teller-service.ts'
import * as StudyService from './study-service.ts'
import * as OutpatientService from './outpatient-service.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { required, rawStep, restored as restoreState, jsonCopy } from './service.ts'

const { Dispatch, Frost, Library, Market, Rhinitis, Winter } = runtime

const { W } = runtime
const { Benefits: B, Ledger, Supply, Purse } = runtime
const { H, D } = W
const dates = [28, 59, 90].map((n) => n * D)
const clone = jsonCopy
const bills = (s: WorldState) => s.l.entries.filter((r) => r.id.startsWith('city/'))

const play = (s: WorldState, ...args: WorldCommand) =>
  (post.handles(s, ...args) ? post : haven.handles(s, ...args) ? haven : teller).play(s, ...args)
function step(s: WorldState, ...cmd: WorldCommand) {
  const old = clone(s),
    result = play(s, ...cmd)
  const msg = [s.loc, W.when(s.t), JSON.stringify(cmd), result.error || result.s.failure].join(' ')
  assert.equal(result.error, undefined, msg)
  assert.equal(result.s.failure, '', msg)
  assert.ok(B.valid(result.s) && W.validSave(clone(result.s)), msg)
  assert.deepEqual(clone(s), old)
  assert.deepEqual(clone(play(restoreState(old), ...cmd).s), clone(result.s), msg)
  return result.s
}
function refuse(s: WorldState, cmd: string, key?: string | number, arg?: unknown, pattern?: RegExp) {
  const before = clone(s)
  const r = rawStep(s, cmd, key, arg)
  assert.ok(r.error, cmd + ' ' + key)
  assert.doesNotMatch(r.error, /undefined|not a function|cannot read/i)
  if (pattern) assert.match(r.error, pattern)
  assert.deepEqual(clone(s), before)
  assert.deepEqual(clone(r.s), before)
  assert.deepEqual(r.events, [])
}
const civic = (s: WorldState, key: string) => step(s, 'civic', key)
const blocked = (s: WorldState, cmd: string, key: string | number, a?: string | number) =>
  refuse(s, cmd, key, a, /专项扣除/)
const templates = new Map<number, WorldState>()
function at(t = dates[0] + 10 * H, loc = 0, savings = 6000) {
  if (!templates.has(savings))
    templates.set(savings, step(W.create(2030, 'start', false, { savings, months: 0 }), 'leave'))
  const s = clone(required(templates.get(savings)))
  Object.assign(s, { t, loc, lastMeal: t, lastRest: t, schedule: [], pressureTable: [] })
  Supply.tick(s)
  return s
}
function opening() {
  assert.deepEqual(B.setup(), { savings: 3000, months: 2 })
  const normal = W.begin(2030)
  assert.equal(normal.l.cash, 300000)
  const settled = step(normal, 'opening', 'skip')
  assert.equal(settled.l.cash, 1000000)
  assert.deepEqual(
    settled.l.entries.filter((r) => r.id === 'office').map((r) => r.amount),
    [700000]
  )
  assert.ok(W.validSave(settled))
  assert.equal(B.salary, 4000)
  assert.equal(B.takeHome, 3000)
  assert.equal(B.monthly, 1000)
  assert.equal(B.savingsText('99999'), '9999')
  assert.equal(B.savingsText('４１a２５６'), '4125')
  assert.equal(B.savingsText(''), '')
  assert.throws(() => W.begin(2030, 'start', { savings: 10000 }))
  const injected = W.begin(2030, 'start', { savings: 9999, months: 3 })
  required(injected.civic).savings = 10000
  const contribution = required(injected.l.entries.find((e) => e.id === 'savings'))
  Reflect.set(contribution, 'amount', contribution.amount + 100)
  injected.l.cash += 100
  assert.equal(W.validSave(injected), false)
  delete injected.civic
  assert.equal(W.validSave(injected), false)
  const amounts = [0, 4000, 7000, 10000]
  for (const savings of [0, 3000, 7456, 9999]) {
    for (const [months, bonus] of amounts.entries()) {
      const options = { savings, months }
      const s = W.begin(2030, 'start', options)
      assert.equal(s.l.cash, savings * 100)
      assert.equal(Purse.notes(s), Math.min(100, savings) * 100)
      const office = step(s, 'opening', 'skip')
      assert.equal(office.l.cash, (savings + bonus) * 100)
      assert.equal(office.l.entries.filter((x) => x.id === 'office').length, 1)
      const city = step(step(office, 'leave'), 'opening', 'skip')
      assert.equal(city.l.cash, office.l.cash)
      assert.equal(city.mode, 'city')
      assert.equal(B.status(city).balance, 0)
      assert.deepEqual(
        B.status(city).rows.map((x) => x.t),
        dates
      )
      refuse(city, 'opening', 'skip')
    }
  }
  for (const q of [
    { savings: -1 },
    { savings: 1.1 },
    { savings: 10000 },
    { savings: 99999 },
    { savings: 100000 },
    { savings: '9' },
    { months: -1 },
    { months: 4 },
    { months: 1.2 },
  ])
    assert.throws(() => Reflect.apply(B.setup, undefined, [q]))
  const ice = W.create(2030, 'ice')
  assert.deepEqual(
    B.status(ice).rows.map((x) => x.t),
    dates.slice(-1)
  )
  const legacy = at(dates[1] + H)
  delete legacy.civic
  const restored = restoreState(legacy)
  assert.equal(B.status(restored).balance, 0)
  assert.equal(B.status(restored).next, dates[2])
  assert.ok(W.validSave(restored))
}
function midnight() {
  const initial = at(dates[0] - 32 * 60)
  refuse(initial, 'civic', 'desk')
  refuse(initial, 'teller', 'number', 'civic', /都齐了/)
  refuse(initial, 'civic', 'online')
  const auto = civic(initial, 'auto')
  refuse(auto, 'civic', 'auto')
  assert.equal(auto.l.cash, initial.l.cash)
  const paid = step(auto, 'wait', 30)
  assert.equal(paid.t, dates[0])
  assert.equal(paid.l.cash, initial.l.cash - 100000)
  assert.equal(paid.l.notes, initial.l.notes)
  assert.equal(bills(paid).length, 1)
  assert.equal(bills(paid)[0].channel, 'card')
  assert.equal(bills(paid)[0].at, paid.t)
  assert.ok(B.eligible(paid))
  const snap = clone(paid)
  B.tick(paid, { note: () => assert.fail(), settle: () => assert.fail() })
  assert.deepEqual(clone(paid), snap)
  refuse(paid, 'civic', 'online')
  const manual = civic(auto, 'manual')
  const overdue = step(manual, 'wait', 30)
  assert.equal(overdue.l.cash, initial.l.cash)
  assert.equal(B.status(overdue).balance, 1000)
  assert.ok(!B.eligible(overdue))
  blocked(overdue, 'civic', 'call')
  refuse(overdue, 'civic', 'auto')
  const short = civic(at(dates[0] - 32 * 60, 0, 1000), 'auto')
  const failed = step(short, 'wait', 30)
  assert.equal(bills(failed).length, 0)
  assert.equal(B.status(failed).balance, 1000)
  refuse(failed, 'civic', 'online', null, /电子余额/)
  const mixed = civic(failed, 'desk')
  assert.equal(mixed.l.cash, 0)
  assert.equal(mixed.l.notes, 0)
  assert.equal(bills(mixed)[0].channel, 'mix')
  assert.ok(B.eligible(mixed))
  const funded = civic(at(dates[0] - 32 * 60, 0, 200), 'auto')
  assert.ok(Ledger.earn(funded.l, 'late-wage', '刚到的工资', 90000, dates[0]))
  const cleared = step(funded, 'wait', 30)
  assert.equal(cleared.l.cash, 10000)
  assert.ok(B.eligible(cleared))
  const late = at(dates[2] + 10 * H)
  assert.equal(B.status(late).balance, 3000)
  let restored = late
  for (const [i, due] of dates.entries()) {
    restored = civic(restored, 'online')
    const rows = bills(restored)
    assert.equal(rows.length, i + 1)
    assert.equal(rows[i].id, 'city/' + due)
    assert.equal(rows[i].amount, -100000)
    assert.equal(B.status(restored).balance, (2 - i) * 1000)
    assert.equal(B.eligible(restored), i === 2)
    if (i < 2) blocked(restored, 'civic', 'call')
  }
  refuse(restored, 'civic', 'desk')
  refuse(restored, 'teller', 'number', 'civic', /都齐了/)
  refuse(restored, 'civic', 'auto')
  assert.equal(restored.l.cash, late.l.cash - 300000)
  assert.ok(B.status(restored).rows.every((e) => e.paid && e.open))
}
function counters() {
  for (let z = 0; z < W.zones.length; z++) {
    const s = at(dates[0] + 10 * H, z)
    blocked(s, 'care', 'aid')
    blocked(s, 'care', 'shelter')
    blocked(s, 'civic', 'call')
    blocked(s, 'winter', 'register')
    const night = { ...s, t: dates[0] + 19 * H }
    for (const bed of ['berth', 'quilt', 'refuge']) blocked(night, 'sleep', bed)
    const online = civic(s, 'online'),
      desk = civic(s, 'desk')
    assert.equal(online.t - s.t, 120)
    assert.equal(desk.t - s.t, (Purse.cashpoint(s).time + 5) * 60)
    for (const paid of [online, desk]) {
      assert.equal(s.l.cash - paid.l.cash, 100000)
      assert.equal(bills(paid).length, 1)
      assert.equal(B.reason(paid), '')
    }
    const ask = civic(online, 'call')
    assert.ok(required(ask.civic?.last).text.includes(W.zones[z][0]))
    assert.ok(ask.p.charge < online.p.charge)
    assert.equal(ask.l.cash, online.l.cash)
    refuse(ask, 'civic', 'call', null, /路况/)
    const dest = (z + 1) % W.zones.length
    assert.equal(
      Market.freight(online, z, dest, 200, true).gross - Market.freight(s, z, dest, 200, true).gross,
      36
    )
    if (Dispatch.desk(s)) {
      const unsubsidized = step(s, 'dispatch', 'mail'),
        subsidized = step(online, 'dispatch', 'mail')
      assert.equal(s.l.cash - unsubsidized.l.cash, 5700)
      assert.equal(online.l.cash - subsidized.l.cash, 3500)
    }
    if ([2, 7, 8, 10, 14, 19].includes(z)) {
      required(online.access).addressUntil = 40
      const quote = Winter.status(online)
      assert.equal(quote.reason, '')
      const signed = step(online, 'winter', 'register')
      assert.equal(required(signed.berth).zone, z)
      assert.equal(online.l.cash - signed.l.cash, quote.price * 100)
    }
  }
}
function service() {
  const unpaid = at(undefined, 8)
  blocked(unpaid, 'visit', 8, 0)
  for (const floor of [2, 4]) blocked(unpaid, 'floor', floor)
  const paid = civic(unpaid, 'online')
  assert.ok(required(W.visitPlan(paid, 8, 0)).open)
  const seated = step(paid, 'floor', 4)
  const inquiry = civic(seated, 'call')
  assert.deepEqual(inquiry.inside, seated.inside)
  const read = StudyService.visit(inquiry, step, 'n05')
  assert.ok(Library.has(read, 'n05'))
  const cold = at()
  required(cold.frost).load = 64
  required(cold.frost).at = cold.t
  blocked(cold, 'civic', 'call')
  blocked(cold, 'care', 'shelter')
  const clinic = step(cold, 'care', 'clinic')
  assert.equal(cold.l.cash - clinic.l.cash, 18600)
  assert.ok(required(clinic.frost).load < required(cold.frost).load)
  const covered = civic(cold, 'online')
  const sheltered = step(covered, 'care', 'shelter')
  assert.equal(sheltered.l.cash, covered.l.cash)
  assert.ok(required(sheltered.frost).load < required(covered.frost).load)
  for (const z of [9, 19]) {
    const patient = at(undefined, z)
    Rhinitis.tick(patient, { weather: W.weather, note() {} })
    blocked(patient, 'rhinitis', 'visit')
    const ok = civic(patient, 'online')
    let seen = step(ok, 'rhinitis', 'visit')
    while (seen.outpatientShift) seen = step(seen, ...OutpatientService.command(seen))
    assert.equal(ok.l.cash - seen.l.cash, (z === 9 ? 46 : 68) * 100)
  }
  const hungry = at(undefined, 0, 1000)
  hungry.lastMeal = hungry.t - 25 * H
  blocked(hungry, 'care', 'aid')
  const broke = civic(hungry, 'desk')
  assert.equal(broke.l.cash, 0)
  const helped = step(broke, 'care', 'aid')
  assert.equal(helped.l.cash, 0)
  assert.ok(helped.lastMeal > broke.lastMeal)
  const wave = at(64 * D + 19 * H)
  assert.ok(!Winter.emergency(wave).open)
  const open = civic(civic(wave, 'desk'), 'desk')
  assert.ok(Winter.emergency(open).open)
}
function calls() {
  const s = at(D + 10 * H)
  s.p.charge = 0
  refuse(s, 'civic', 'call', null, /电量/)
  refuse(s, 'civic', 'auto', null, /电量/)
  const normal = civic(at(D + 10 * H), 'call')
  const waiting = clone(normal)
  waiting.t += 30 * 60 - 60
  refuse(waiting, 'civic', 'call', null, /路况/)
  waiting.t += 60
  assert.equal(civic(waiting, 'call').t, waiting.t + 180)
  assert.equal(civic({ ...normal, loc: 2 }, 'call').t, normal.t + 180)
  const emergency = clone(normal)
  emergency.schedule = [{ key: '2-van', type: 'van', variant: 0, major: false, at: D, until: 2 * D }]
  const cleared = civic(emergency, 'call')
  assert.deepEqual(cleared.cleared, ['2-van'])
  assert.equal(cleared.t - emergency.t, 25 * 60)
  required(emergency.frost).load = 68
  required(emergency.frost).at = emergency.t
  const rescued = civic(emergency, 'call')
  assert.ok(required(rescued.frost).load < required(emergency.frost).load)
  assert.deepEqual(rescued.cleared, [])
  assert.equal(rescued.t - emergency.t, (Frost.shelterTime + 12) * 60)
  const towed = clone(normal)
  Object.assign(required(towed.parking), { position: 'tow', delay: 90, next: towed.t + H, scan: towed.t + H })
  const found = civic(towed, 'call')
  assert.equal(required(found.parking).delay, 65)
  refuse(found, 'civic', 'call', null, /路况/)
  const same = clone(found)
  same.t += 30 * 60
  assert.ok(!B.incident(same).tow)
  required(same.parking).scan += H
  assert.ok(B.incident(same).tow)
  const ui = { act: (id: string) => id, row: (id: string) => id, line: String, note: String, label: String }
  assert.doesNotMatch(B.view(found, ui), /civic:call/)
  assert.match(B.view(emergency, ui), /civic:call/)
}
function integrity() {
  const s = civic(at(), 'online')
  for (const invalid of [
    { settled: 2 },
    { since: s.t },
    { months: 2 },
    { savings: 500 },
    { auto: 3 },
    { last: { text: '', at: s.t, zone: 99 } },
    { tow: 'bad' },
  ]) {
    assert.ok(!Reflect.apply(B.valid, undefined, [{ ...s, civic: { ...s.civic, ...invalid } }]))
  }
  for (const invalid of [
    { at: 0 },
    { id: 'city/24' },
    { amount: 0 },
    { kind: 'income' },
    { label: '错误账期' },
  ]) {
    const bad = clone(s)
    Object.assign(bills(bad)[0], invalid)
    assert.ok(!B.valid(bad))
  }
}
opening()
midnight()
counters()
service()
calls()
integrity()
console.log(
  'Benefits: opening, all three bills, payment channels, 24 districts, restored permissions, calls and replay passed.'
)

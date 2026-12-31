import { required } from './service.ts'
import { jsonCopy as clone, rawStep } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as useCampDriver from './camp-driver.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Benefits, StreetCat } = runtime

const { W, Slot } = runtime
const { Ledger, Inn, Winter, Hydration, Venues, Solvency, Shangnanze, Parking } = runtime
const { H, D } = W
const read = (s: State) => Slot.read(JSON.stringify(s)).state
function ready(seed = 2030, loc = 2, hour = 22) {
  const s = W.step(W.create(seed), 'leave').s
  s.loc = loc
  s.t = hour * H
  s.lastRest = Math.max(0, s.t - 14 * H)
  s.lastMeal = s.t
  s.schedule = []
  s.p.charge = 523
  Object.assign(required(s.physio), { pressure: 82, reserve: 45 })
  Parking.arrive(s, null)
  assert.ok(W.validSave(s))
  return s
}
function act(s: State, ...args: Command) {
  const before = structuredClone(s)
  const result = W.step(s, ...args)
  const text = JSON.stringify([s.loc, W.when(s.t), ...args, result.error, result.s.failure])
  assert.equal(result.error, undefined, text)
  assert.deepEqual(s, before, text)
  const loaded = read(result.s)
  assert.ok(loaded, 'restore ' + text)
  assert.deepEqual(loaded, clone(result.s), text)
  assert.deepEqual(clone(W.step(required(read(before)), ...args).s), loaded, 'replay ' + text)
  return loaded
}
function reject(s: State, ...args: unknown[]) {
  const before = structuredClone(s)
  const result = rawStep(s, ...args)
  assert.ok(result.error, JSON.stringify(args))
  assert.doesNotMatch(result.error, /undefined|not a function|cannot read/i)
  assert.equal(result.s, s)
  assert.deepEqual(result.events, [])
  assert.deepEqual(before, s)
}
function move(s: State, ...args: [string, (string | number)?]) {
  const page = Inn.spot(args[0])
  if (page && s.innShift?.stage === 'room' && s.innShift.page !== page) s = act(s, 'inn', 'page', page)
  return act(s, 'inn', ...args)
}
const stop = (s: State, ...args: unknown[]) => reject(s, 'inn', ...args)
const steps = (s: State, ...actions: string[]) =>
  actions.reduce((state, action) => {
    const [key, value] = action.split(':')
    return value === undefined ? move(state, key) : move(state, key, value)
  }, s)
function choose(s: State, side: number) {
  return steps(s, 'bell', 'look:' + side, 'listen', 'flip')
}
function checkin(s: State, side = 1) {
  return move(choose(s, side), 'sign', Inn.profile(s, side, s.t).num)
}
function enter(s: State) {
  return move(s, 'door', Inn.profileHere(s).num)
}
function prepare(s: State, pillow = 'wall') {
  const p = Inn.profileHere(s)
  s = move(s, 'inspect')
  for (const i of [0, 1])
    if (required(s.innRoom).ends[i] !== p.marks[i]) s = move(s, 'tuck', i + '.' + p.marks[i])
  return move(s, 'pillow', pillow)
}
function sleep(s: State, alarm: number | string = 480) {
  return steps(s, 'page:lamp', 'alarm:' + alarm, 'lights')
}
const ledger = (s: State) => s.l.entries.filter((row) => row.stay || row.innOut || row.label === '房卡押金')
function desk() {
  const s = ready()
  for (const [key, fee] of Object.entries(Shangnanze.rooms)) {
    const loc = +key
    const site = required(Venues.site(loc, Shangnanze.roles[loc].indexOf('hotel')))
    assert.equal(site.id, 'inn')
    assert.ok(Venues.hours(s, site).includes('¥' + fee))
    const d = { ...s, loc }
    assert.equal(new Set([0, 1, 2].map((i) => Inn.profile(d, i).num)).size, 3)
  }
  for (const cmd of [
    ['winter', 'rent', 'hotel'],
    ['sleep', 'hotel', 90],
    ['sleep', 'hotel'],
    ['room', 30],
    ['inn', 'sign', '214'],
    ['inn', 'lights'],
  ])
    reject(s, ...cmd)
  stop(ready(2030, 1), 'bell')
  stop({ ...s, loaded: true }, 'bell')
  stop(s, 'bell', 75)
  const lobby = move(s, 'bell')
  stop(lobby, 'sign', '214')
  stop(lobby, 'look', 3)
  stop(lobby, 'flip')
  reject(lobby, 'camp', 'park')
  reject(lobby, 'mark', 'site2-2')
  reject(lobby, 'travel', 8)
  const glance = move(lobby, 'look', 1)
  stop(glance, 'sign', 214)
  const slip = steps(glance, 'listen', 'flip')
  stop(slip, 'sign', 207)
  const other = move(slip, 'look', 0)
  assert.ok(other.innShift && 'read' in other.innShift)
  assert.equal(other.innShift.read, false)
  const hall = move(slip, 'sign', '214')
  assert.equal(hall.t, s.t)
  assert.equal(hall.l.cash, s.l.cash - 17200)
  assert.equal(Solvency.position(hall).liquid, Solvency.position(s).liquid - 15200)
  assert.equal(required(Winter.current(hall)).until, s.t + D)
  assert.equal(required(Winter.current(hall)).paid, 152)
  assert.equal(sleepPlan(hall, 'park').fee, 0)
  assert.equal(ledger(hall).length, 2)
  stop(hall, 'door', 207)
  stop(hall, 'lights')
  stop(hall, 'sign', 214)
  stop(hall, 'renew')
  const door = enter(hall)
  for (const cmd of [
    ['winter', 'rent', 'hotel'],
    ['sleep', 'hotel', 90],
    ['room', 60],
    ['camp', 'stranded'],
    ['wait', 60],
    ['care', 'water'],
  ])
    reject(door, ...cmd)
  stop(door, 'tuck', '0.3')
  stop(door, 'pillow', 'wall')
  stop(door, 'lights')
  const sheet = move(door, 'inspect')
  stop(sheet, 'tuck', '0.5')
  stop(sheet, 'tuck', '__proto__')
  stop(sheet, 'pillow', 'window')
  const snag = move(sheet, 'tuck', '0.2')
  assert.equal(snag.t, sheet.t + 60)
  assert.ok(!Inn.aligned(snag))
  const bed = prepare(snag)
  stop(bed, 'alarm', 'at9999')
  stop(bed, 'alarm', 'at721')
  stop(bed, 'lights')
  const away = move(bed, 'leave')
  assert.equal(required(Winter.current(away)).id, required(bed.innRoom).id)
  assert.equal(away.workMinutes, s.workMinutes)
  assert.equal(away.lastRest, s.lastRest)
  reject(away, 'sleep', 'hotel')
  reject(away, 'room', 60)
  const back = enter(move(away, 'bell'))
  assert.deepEqual(back.innRoom, bed.innRoom)
  const out = steps(back, 'hall', 'counter', 'return:214')
  assert.equal(Winter.current(out), null)
  assert.equal(out.l.cash, s.l.cash - 15200)
  assert.equal(out.l.notes, s.l.notes)
  assert.equal(sleepPlan(out, 'park').fee, sleepPlan(s, 'park').fee)
  assert.deepEqual(
    ledger(out).map((x) => x.amount),
    [-2000, -15200, 2000]
  )
  stop(out, 'return')
  stop(out, 'door', 214)
  const again = checkin(move(out, 'leave'), 0)
  assert.equal(required(Winter.held(again)).start, out.t)
  assert.equal(ledger(again).length, 5)
  return hall
}
function billTests(hall: State) {
  type Corruption = (state: State, rows: ReturnType<typeof ledger>) => unknown
  const bad = (s: State, edit: Corruption) => {
    const invalid = clone(s)
    edit(invalid, ledger(invalid))
    assert.equal(read(invalid), null, String(edit))
  }
  for (const edit of [
    (s: State) => delete s.innRoom,
    (s: State) => required(s.innRoom).until++,
    (s: State) => Object.assign(required(s.innRoom), { side: 0 }),
    (s: State) => Object.assign(required(s.innRoom), { zone: 8 }),
    (s: State) => Object.assign(required(s.innRoom), { ticket: '' }),
    (s: State) => Object.assign(required(s.innRoom), { id: 'missing' }),
    (s: State) => Object.assign(required(s.innRoom), { pillow: 'window' }),
    (s: State) => Object.assign(required(s.innRoom), { ends: [2, 5] }),
    (s: State) => Object.assign(required(s.innRoom), { plug: 0 }),
    (s: State) => Object.assign(required(s.innRoom), { alarm: { at: s.t + D } }),
    (s: State) => Object.assign(required(s.innRoom), { cup: 125 }),
    (s: State) => Object.assign(required(s.innRoom), { rejected: 7 }),
    (s: State) => Object.assign(required(s.innRoom), { hush: s.t + 3 }),
    (s: State) => Object.assign(required(s.innShift), { side: 2 }),
    (s: State) => Object.assign(required(s.innShift), { stage: 'bed' }),
    (s: State) => Object.assign(s, { campShift: {} }),
    (_, rows) => Object.assign(rows[0], { label: '房费' }),
    (_, rows) => Object.assign(rows[0], { id: 'key/bad' }),
    (_, rows) => (required(rows[1].inn).ticket = 'key/void'),
    (_, rows) => Object.assign(required(rows[1].stay), { start: required(rows[1].stay).start + 1 }),
    (s: State, rows) => {
      Object.assign(rows[0], { amount: rows[0].amount + 1 })
      s.l.cash++
    },
  ] satisfies Corruption[])
    bad(hall, edit)
  const out = steps(hall, 'counter', 'return:214')
  bad(out, (s: State, rows) => {
    Object.assign(rows[2], { amount: rows[2].amount + 100 })
    s.l.cash += 100
  })
  bad(out, (_, rows) => (rows[2].innOut = 'wrong'))
  bad(out, (_, rows) => Object.assign(rows[2], { label: '多领一回' }))
  const legacy = move(checkin(ready(), 2), 'leave')
  delete legacy.innRoom
  delete ledger(legacy)[0].inn
  const old = read(legacy)
  assert.ok(old)
  const visitor = enter(move(old, 'bell'))
  assert.ok(required(visitor.innRoom).legacy)
  assert.equal(visitor.l.cash, old.l.cash)
  const done = steps(visitor, 'hall', 'counter', 'return:301')
  assert.equal(done.l.cash, old.l.cash)
  assert.equal(Winter.current(done), null)
}
function economy() {
  for (const [money, notes, method] of [
    [17200, 0, 'mobile'],
    [17200, 8700, 'paper'],
    [17200, 17000, 'mix'],
    [17200, 17200, 'paper'],
  ] as const) {
    const s = ready()
    const diff = money - s.l.cash
    assert.ok(Ledger.post(s.l, 'groceries', '出门带的钱', diff, s.t, notes - required(s.l.notes)))
    if (method === 'mix' || notes === money) s.tender = 'paper'
    const paid = checkin(s)
    const key = ledger(paid)[0]
    assert.equal(key.channel, method)
    assert.equal(paid.l.cash, 0)
    assert.equal(paid.l.notes, 0)
    const out = steps(paid, 'counter', 'return:214')
    assert.equal(out.l.cash, 2000)
    assert.equal(out.l.notes, -required(key.notes) || 0)
    assert.equal(required(out.l.entries.at(-1)).channel, key.channel)
  }
  const tight = ready()
  assert.ok(Ledger.post(tight.l, 'rent', '仅够房费', 15200 - tight.l.cash, tight.t))
  stop(choose(tight, 1), 'sign', 214)
  const cheap = checkin(tight, 2)
  assert.equal(cheap.l.cash, 0)
  assert.equal(required(Winter.held(cheap)).paid, 152)
  assert.equal(ledger(cheap).length, 1)
  const dark = ready()
  dark.p.charge = 0
  stop(choose(dark, 0), 'sign', 207)
  assert.ok(Ledger.post(dark.l, 'paper', '出门带的钱', 0, dark.t, 15200 - required(dark.l.notes)))
  stop(choose(dark, 1), 'sign', 214)
  const cash = checkin(dark, 2)
  assert.equal(cash.l.notes, 0)
  assert.equal(cash.p.charge, 0)
  assert.equal(cash.l.cash, dark.l.cash - 15200)
  const frozen = W.step(W.create(2030, 'start', false, { savings: 700, months: 0 }), 'leave').s
  frozen.loc = 8
  frozen.t = required(Benefits.status(frozen).next)
  Solvency.assess(frozen, { note() {} })
  assert.ok(Solvency.freeze(frozen))
  const order = checkin(frozen, 2)
  assert.ok(Solvency.freeze(order))
  assert.equal(order.l.cash, 58800)
  assert.equal(order.l.debt, 0)
}
function sound() {
  const s = ready()
  const front = prepare(enter(checkin(s, 0)), 'window')
  const p = Inn.profileHere(front)
  const noisy = sleep(front, 540)
  assert.equal(required(noisy.dream).reason, 'noise')
  assert.equal(noisy.t, D + p.min * 60)
  const sealed = required(front.innRoom).sealed ? front : move(front, 'seal')
  const quiet = sleep(move(sealed, 'curtain'), 540)
  assert.ok(required(quiet.dream).minutes > required(noisy.dream).minutes)
  const tv = prepare(enter(checkin(s)))
  const wake = sleep(tv, 540)
  assert.equal(required(wake.dream).reason, 'noise')
  assert.equal(wake.t, Inn.profileHere(tv).show * 60)
  const quietTV = sleep(steps(tv, 'receiver', 'call'), 540)
  assert.equal(required(quietTV.dream).minutes, 540)
  const otherSide = sleep(move(tv, 'pillow', 'window'), 'at365')
  assert.equal(required(otherSide.dream).reason, 'alarm')
  assert.equal(otherSide.t, D + 365 * 60)
  assert.equal(required(otherSide.innRoom).alarm, null)
  assert.ok(required(otherSide.dream).minutes < (otherSide.t - tv.t) / 60)
  assert.ok(wake.innRoom)
}
function supplies() {
  const bed = prepare(enter(checkin(ready())))
  stop(bed, 'plug', '0')
  const wall = move(bed, 'probe', 1)
  stop(wall, 'plug', '1')
  const power = steps(wall, 'probe:0', 'plug:0')
  const left = move(power, 'leave')
  assert.equal(required(left.innRoom).plug, -1)
  const charged = move(power, 'sit', 30)
  assert.ok(charged.p.charge > power.p.charge + 400)
  assert.equal(charged.lastRest, power.lastRest)
  assert.equal(charged.workMinutes, power.workMinutes)
  const dry = steps(bed, 'tap:8')
  stop(dry, 'wash')
  const shower = steps(dry, 'tap:5', 'wash')
  assert.ok(shower.warmUntil > shower.t)
  assert.equal(shower.t, bed.t + 600)
  stop(shower, 'wash')
  stop(bed, 'drink')
  const cup = move(bed, 'pour', 250)
  stop(cup, 'pour', '125')
  assert.equal(required(cup.innRoom).cup, 250)
  const drink = move(cup, 'drink')
  assert.equal(Hydration.intake(drink), 250)
  assert.equal(required(drink.innRoom).jug, 250)
  assert.ok(required(drink.hydration).pending > required(bed.hydration).pending)
  const warmer = move(bed, 'valve', 2)
  assert.ok(Inn.ambient(warmer).temp > Inn.ambient(bed).temp)
  const damp = prepare(enter(checkin(ready(2030, 14), 2)))
  assert.ok(Inn.ambient(damp).broken)
  const { wet, fold } = Inn.profileHere(damp)
  stop(damp, 'linen')
  stop(damp, 'linen', 3)
  const first = move(damp, 'linen', wet)
  assert.ok(!required(first.innRoom).linen)
  assert.equal(required(first.innRoom).rejected, 1 << wet)
  stop(first, 'linen', wet)
  const second = move(first, 'linen', 3 - fold - wet)
  assert.ok(Inn.ambient(second).broken)
  const clean = move(second, 'linen', fold)
  assert.equal(clean.t, damp.t + 9 * 60)
  assert.equal(required(clean.innRoom).pillow, '')
  stop(clean, 'linen', fold)
  assert.ok(!Inn.ambient(clean).broken)
  assert.ok(sleepPlan(clean, 'hotel').quality > sleepPlan(damp, 'hotel').quality)
  assert.ok(Inn.ambient(move(clean, 'wool')).comfort > Inn.ambient(clean).comfort)
}
function night() {
  const s = ready(31)
  required(s.hydration).urge = 100
  Object.assign(required(s.metabolism), { dose: 85, drinkAt: s.t, ban: s.t + D })
  const room = prepare(enter(checkin(s, 2)))
  assert.equal(required(room.hydration).urge, 100)
  const plain = sleep(room)
  const wet = steps(room, 'pour:250', 'drink')
  assert.equal(required(wet.metabolism).waterAt, wet.t)
  const drank = sleep(wet)
  assert.equal(required(drank.dream).reason, 'urge')
  assert.ok(drank.innShift && 'page' in drank.innShift)
  assert.equal(drank.innShift.page, 'sink')
  assert.equal(required(plain.metabolism).dose, 85 - (plain.t - s.t) / H)
  const dose = Math.max(0, 85 - (drank.t - s.t + 14 * 60 * required(drank.dream).minutes) / H)
  assert.ok(Math.abs(required(drank.metabolism).dose - dose) < 1e-7)
  assert.ok(Hydration.urge(drank) >= 75)
  const free = move(drank, 'toilet')
  assert.equal(Hydration.urge(free), 0)
  assert.equal(free.l.cash, drank.l.cash)
  assert.equal(free.workMinutes, s.workMinutes)
  const slept = sleep(free, 360)
  assert.equal(required(slept.metabolism).dose, 0)
  assert.equal(slept.l.cash, drank.l.cash)
}
function expiry() {
  const paid = checkin(ready(2030, 8, 16))
  const limit = required(paid.innRoom).until
  const evening = { ...paid, t: limit - 8 * H }
  const cost = Winter.quote(evening, 'hotel', 1440)
  const renewed = steps(evening, 'counter', 'renew')
  assert.equal(required(renewed.innRoom).until, limit + D)
  assert.equal(renewed.l.cash, paid.l.cash - cost.fee * 100)
  assert.equal(required(renewed.innRoom).ticket, required(paid.innRoom).ticket)
  stop(renewed, 'renew')
  const near = { ...renewed, t: limit + D - 15 * 60 }
  const kicked = move(enter(near), 'sit', 30)
  assert.equal(kicked.t, limit + D)
  assert.equal(required(kicked.innShift).stage, 'receipt')
  assert.equal(kicked.l.cash, near.l.cash + 2000)
  assert.equal(ledger(kicked).filter((x) => x.innOut).length, 1)
  assert.equal(Winter.current(kicked), null)
  stop(kicked, 'return')
  const late = move(paid, 'leave')
  late.loc = 2
  late.t = limit - 11 * 60
  assert.ok(!Winter.current(late))
  const away = act(late, 'wait', 30)
  assert.equal(required(ledger(away).at(-1)).at, limit)
  assert.equal(away.l.cash, late.l.cash + 2000)
  assert.equal(away.innRoom, undefined)
  const close = ready()
  close.t = W.end - 2400
  close.lastRest = close.t - 14 * H
  close.lastMeal = close.t
  const spring = move(enter(checkin(close)), 'sit', 60)
  assert.equal(spring.t, W.end)
  assert.equal(spring.mode, 'end')
  assert.equal(spring.innRoom, undefined)
  assert.equal(required(ledger(spring).at(-1)).amount, 2000)
}
function locked() {
  const low = ready(2030, 2, 10)
  low.tank = { id: 'thin-0', raw: 0, last: -1, prime: 0 }
  required(low.parking).position = 'impound'
  required(low.parking).delay = 45
  assert.ok(Parking.impounded(low))
  assert.ok(read(low))
  const room = prepare(enter(checkin(low, 2)))
  const night = sleep(room, 90)
  assert.ok(Parking.impounded(night))
  const outside = move(night, 'leave')
  assert.ok(Parking.canBuy(outside))
  assert.ok(!Parking.shelter(outside, 15).covered)
  assert.ok(Parking.scout(outside, 2).blocked)
  reject(outside, 'permit')
  const booth = act(outside, 'camp', 'permit')
  const recovered = act(act(booth, 'camp', 'stay'), 'permit')
  assert.equal(recovered.l.cash, outside.l.cash - Parking.dayRate(outside) * 100)
  assert.ok(!Parking.impounded(recovered))
  assert.equal(Parking.plan(recovered, 'park').fee, 0)
  assert.equal(required(Winter.current(recovered)).until, low.t + D)
  assert.ok(Parking.shelter(recovered, 15).covered)
  const adHoc = steps(recovered, 'bell', 'counter', 'return:301', 'leave')
  assert.ok(!Parking.canBuy(adHoc))
  assert.ok(required(adHoc.parking).local[2].permit > adHoc.t)
  const later = steps({ ...night, t: low.t + 13 * H }, 'hall', 'counter', 'renew')
  assert.equal(required(Winter.current(later)).until, low.t + 2 * D)
  assert.equal(later.l.cash, night.l.cash - required(Winter.current(later)).paid * 100)
  assert.ok(Parking.impounded(later))
  assert.equal(Parking.plan(later, 'park').storage, Parking.dayRate(later))
  const settled = steps(later, 'counter', 'return:301', 'leave')
  assert.ok(Parking.impounded(settled))
  assert.equal(required(settled.parking).delay, 45)
  assert.equal(required(night.parking).delay, 45)
  assert.match(Parking.summary(night), /保管点/)
  assert.equal(Parking.plan(night, 'park').storage, Parking.dayRate(night))
  const out = steps(night, 'hall', 'counter', 'return:301', 'leave')
  assert.ok(Parking.impounded(out))
  assert.equal(required(out.tank).raw, 0)
  assert.equal(out.l.cash, low.l.cash - 15200)
  const earned = ready(2030, 2, 10)
  Parking.pass(earned, '旅途用品', 62)
  const receipt = structuredClone(required(earned.parking).local[2])
  const napped = sleep(prepare(enter(checkin(earned, 1))), 90)
  const paid = steps(napped, 'hall', 'counter', 'return:214', 'leave')
  assert.deepEqual(required(paid.parking).local[2], receipt)
  assert.ok(Parking.shelter(paid, 15).covered)
  const coupon = move(napped, 'leave')
  Parking.pass(coupon, '退房前用餐', 95)
  const grace = coupon.t + 6 * H
  const retainedCoupon = steps(coupon, 'bell', 'counter', 'return:214', 'leave')
  assert.equal(required(retainedCoupon.parking).local[2].grace, grace)
  assert.equal(required(retainedCoupon.parking).next, grace)
  const renewed = steps({ ...napped, t: earned.t + 13 * H }, 'hall', 'counter', 'renew')
  assert.ok(required(renewed.innRoom).ticket)
  assert.equal(required(Winter.current(renewed)).until, earned.t + 2 * D)
  const fresh = ready(2030, 2, 23)
  fresh.tank = { id: 'thin-0', raw: 0, last: -1, prime: 0 }
  assert.ok(Ledger.post(fresh.l, 'short', '花光积蓄', -fresh.l.cash, fresh.t, -required(fresh.l.notes)))
  const result = useCampDriver.play(fresh, 'sleep', 'lot', 360)
  assert.ifError(result.error)
  const lot = result.s
  const due = Parking.due(lot)
  assert.ok(due > 0)
  assert.ok(Ledger.post(lot.l, 'advance', '借款', 65000, lot.t, 65000))
  const retained = steps(enter(checkin(lot, 2)), 'sit:30', 'hall', 'counter', 'return:301', 'leave')
  assert.equal(Parking.due(retained), due)
  assert.equal(Solvency.position(retained).parking, due)
  assert.equal(retained.l.cash, lot.l.cash - Winter.quote(lot, 'hotel').fee * 100)
}
function extras() {
  const spare = ready()
  assert.ok(Ledger.post(spare.l, 'short', '差一分钱', 15199 - spare.l.cash, spare.t))
  stop(choose(spare, 2), 'sign', 301)
  const top = enter(checkin(ready(), 2))
  reject(top, 'inn', 'lights')
  reject(top, 'inn', 'alarm', '480')
  reject(top, 'inn', 'plug', '0')
  const p = Inn.profileHere(top)
  const shut = move(top, 'seal')
  const wrong = move(shut, 'strip', (p.leak + 1) % 4)
  assert.ok(Inn.draft(wrong))
  assert.equal(Inn.ambient(wrong).temp, Inn.ambient(shut).temp)
  const taped = move(wrong, 'strip', p.leak)
  assert.equal(taped.t, shut.t + 120)
  assert.ok(!Inn.draft(taped))
  assert.ok(Inn.ambient(taped).temp > Inn.ambient(wrong).temp)
  assert.ok(required(Inn.noise(taped, taped.t)).scale < required(Inn.noise(wrong, wrong.t)).scale)
  const stamped = move(taped, 'stamp')
  assert.equal(Inn.souvenirs(stamped).length, 1)
  assert.equal(required(stamped.innRoom).stamp, stamped.t)
  stop(stamped, 'stamp')
  const wet = clone(stamped)
  required(wet.innRoom).stamp++
  assert.equal(read(wet), null)
  const old = steps(stamped, 'hall', 'counter', 'return:301', 'leave')
  assert.equal(Inn.souvenirs(old).length, 1)
  const cutoff = { ...stamped, t: required(stamped.innRoom).until - 60 }
  stop(move(cutoff, 'page', 'glass'), 'strip', (p.leak + 1) % 4)
  const cold = ready(2030, 8, 64 * 24 + 4)
  const held = checkin(cold, 2)
  const late = { ...held, t: held.t + 17 * H }
  const quote = Inn.offer(late)
  assert.equal(quote.low, -47)
  const renewal = steps(late, 'counter', 'renew')
  assert.equal(renewal.l.cash, late.l.cash - quote.fee * 100)
  assert.ok(quote.fee > required(Winter.current(held)).paid)
  const road = ready(2030, 2, 10)
  const storm = Array.from({ length: 98 }, (_, i) => ({ ...road, t: i * D + 10 * H })).find(
    (s) => W.forecast(s).storm
  )
  assert.ok(storm)
  stop(choose(storm, 2), 'sign', 301)
  const owner = ready(2030, 2, 58)
  owner.lastRest = owner.t
  Object.assign(required(owner.physio), { pressure: 16, reserve: 95 })
  const cat = act(owner, 'cat', 'adopt')
  const cozy = prepare(enter(checkin(cat, 2)))
  assert.ok(StreetCat.home(cozy))
  const blanket = move(cozy, 'wool')
  const clean = move(blanket, 'leave')
  const customer = act(clean, 'laundry', 'take', 'sock')
  reject(customer, 'inn', 'bell')
  assert.deepEqual(customer.innRoom, clean.innRoom)
  const finish = act(customer, 'laundry', 'quit')
  const back = enter(move(finish, 'bell'))
  assert.equal(back.l.cash, clean.l.cash)
  assert.equal(required(back.innRoom).wool, true)
  assert.equal(required(back.innRoom).id, required(clean.innRoom).id)
  assert.equal(required(back.innRoom).pillow, 'wall')
}
locked()
extras()
billTests(desk())
economy()
sound()
supplies()
night()
expiry()
console.log('十间旅店的房卡、押金、续住、铺床、充电、热水、夜醒、退房和旧档回放通过。')

function sleepPlan(...args: Parameters<typeof W.sleepPlan>) {
  const plan = W.sleepPlan(...args)
  assert.ok('kind' in plan, plan.issue)
  return plan
}

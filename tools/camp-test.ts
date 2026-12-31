import type { CampShift } from '../src/camp'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { mirrorReadings, guideRails } from '../src/parking.ts'
import { play, gesture } from './camp-driver.ts'
import FollowRoute from './follow-route.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { sleepPlan, required, rawStep, jsonCopy } from './service.ts'

const { CabinAir, Power, Supply } = runtime

const { W, Slot } = runtime

const { Camp, Parking, Moisture, Energy, Garage, Metabolism } = runtime
const json = jsonCopy
function night(seed = 2030, loc = 2, day = 1, hour = 22) {
  const s = W.step(W.create(seed), 'leave').s
  const t = (day - 1) * W.D + hour * W.H
  Object.assign(s, {
    mode: 'city' as const,
    loc,
    t,
    bed: 'bag',
    lastMeal: t,
    lastRest: t - 15 * W.H,
    schedule: [],
  })
  Supply.tick(s)
  Parking.arrive(s, null)
  return s
}
function step(s: WorldState, ...args: WorldCommand) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' ' + r.error)
  assert.deepEqual(s, before)
  assert.ok(r.s.t >= s.t && W.validSave(r.s), JSON.stringify(args))
  return r.s
}
function deny(s: WorldState, ...args: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.equal(r.s, s)
  assert.deepEqual(before, s)
  assert.deepEqual(r.events, [])
}
function saved(s: WorldState) {
  const copy = Slot.read(JSON.stringify(s)).state
  assert.deepEqual(copy, json(s))
  return copy
}
function choice(s: WorldState, type: string) {
  return required(Camp.layout(s).bays.find((b) => b.type === type)).id
}
function steer(s: WorldState, kind = 'park', type = 'open', minutes = 480) {
  const order = step(s, 'camp', kind, minutes)
  return step(order, 'camp', 'choose', choice(order, type))
}
function finish(s: WorldState) {
  for (let i = 0; i < 18; i++) {
    const keys = gesture(s, 'park')
    if (!keys) return s
    s = step(s, ...keys)
  }
  throw Error('Cannot line up')
}
function envelope() {
  const signatures = new Set()
  const options = new Set()
  let count = 0
  for (const type of ['thin', 'long', 'insulated'] as const) {
    const s = night()
    Reflect.set(s, 'garage', { ...s.garage, type })
    for (let i = 0; i < 100; i++) {
      const c: CampShift = {
        at: s.t,
        zone: i % 24,
        lot: 0,
        spot: -1,
        minutes: 480,
        wiped: 0,
        shade: false,
        stage: 'drive',
        heard: false,
        rest: '',
        head: '',
        site: i * W.D + 20 * W.H,
        kind: i % 2 ? 'park' : 'rough',
        moves: [],
        steer: 0,
      }
      s.loc = i % 24
      const l = Camp.layout(s, c)
      signatures.add(l.bays.map((b) => b.type).join('/'))
      assert.equal(l.bays.length, 5)
      assert.ok(l.bays.filter((b) => !b.issue).length >= 3)
      for (const b of l.bays) {
        if (b.issue) continue
        options.add(b.sign * b.turn)
        c.spot = b.id
        c.moves = []
        const first = Camp.track(s, c)
        assert.ok(first.issue)
        assert.ok(Math.min(first.left, first.right) > 4)
        if (b.type === 'wall') {
          assert.ok(first.mark > 16)
          assert.equal(mirrorReadings(first).text, '车尾还没到青线。')
        }
        const rails = guideRails(first, first.car, c.steer)
        const corners = Camp.corners(first, first.car)
        assert.equal(rails[0].length, 17)
        assert.deepEqual(rails[0][0], corners[3])
        assert.deepEqual(rails[1][0], corners[2])
        assert.equal(Reflect.get(first, 'warning'), undefined)
        for (let j = 0; j < b.ticks + b.lead; j++) {
          c.moves.push(j >= b.lead && j < b.lead + b.turn ? 3 - b.sign * 2 : 3)
          const q = Camp.track(s, c)
          assert.ok(!q.bump, [type, i, b.type, j, b.width, q.bump].join(' '))
          if (j === b.ticks + b.lead - 1) {
            assert.equal(q.issue, '')
            assert.equal(Math.round(q.back), 37)
            const readings = mirrorReadings(q)
            assert.equal(readings.heading, '近乎平行')
            assert.equal(readings.rear, '约半米')
            assert.deepEqual(mirrorReadings(Object.assign({ ...q }, { issue: '不同的准入结果' })), readings)
            assert.equal(guideRails(q, q.car, 0)[0].length, rails[0].length)
            assert.ok(Math.abs(q.car.a) < 1e-6)
          }
        }
        count++
      }
    }
  }
  assert.equal(options.size, 6)
  assert.ok(signatures.size > 50)
  assert.ok(count > 900)
}
envelope()
const base = night()
for (const cmd of [
  ['sleep', 'park', 480],
  ['sleep', 'heat'],
  ['sleep', 'lot'],
  ['sleep', 'stranded'],
  ['sleep', 'rough'],
  ['permit'],
  ['stealth'],
  ['shelter', 'plain'],
  ['camp', 'brake'],
  ['camp', 'stranded'],
  ['camp', 'lot'],
])
  deny(base, ...cmd)
const poor = { ...base, l: { ...base.l, cash: 0, notes: 0 } }
deny(poor, 'camp', 'park', 480)
deny(poor, 'camp', 'plain')
deny(poor, 'camp', 'permit')
deny({ ...base, heat: 0 }, 'camp', 'heat', 480)
deny({ ...base, heat: 0 }, 'camp', 'warm')
const exact = sleepPlan(base, 'park', 0, 480).fee * 100
const coins = { ...base, l: { ...base.l, cash: exact, notes: exact }, p: { ...base.p, charge: 0 } }
deny({ ...coins, l: { ...coins.l, notes: exact - 1 } }, 'camp', 'park', 480)
const allowed = step(coins, 'camp', 'park', 480)
assert.deepEqual(allowed.l, coins.l)
assert.deepEqual(allowed.p, coins.p)
const withUsage = structuredClone(base)
assert(Power.spend(withUsage, 'wallet', 9, W.phoneTemp(withUsage)))
const preview = step(withUsage, 'camp', 'park', 480)
assert.deepEqual(preview.p, withUsage.p)
assert.deepEqual(preview.phoneUse, withUsage.phoneUse)
const gate = step(base, 'camp', 'park', 480)
for (const cmd of [
  ['camp', 'choose', choice(gate, 'lock')],
  ['camp', 'choose', -1],
  ['camp', 'choose', null],
  ['camp', 'stay'],
  ['camp', 'brake'],
  ['camp', 'bed', 'spread'],
  ['sleep', 'park', 480],
  ['travel', 4],
  ['permit'],
  ['wait', 180],
  ['mark', '1:1'],
])
  deny(gate, ...cmd)
assert.deepEqual(step(gate, 'camp', 'leave'), base)
let beam
for (let i = 0; i < 70 && !beam; i++) {
  const entrance = W.step(night(i), 'camp', 'park').s
  if (required(Camp.layout(entrance).bays.find((b) => b.type === 'beam')).issue) beam = entrance
}
deny(required(beam), 'camp', 'choose', choice(required(beam), 'beam'))
const alley = steer(base)
deny(alley, 'camp', 'steer', '1.5')
deny(alley, 'camp', 'roll', 'slam')
deny(alley, 'camp', 'brake')
let hit = alley
for (let i = 0; i < 12 && !Camp.track(hit).bump; i++) hit = step(hit, 'camp', 'roll', 'back')
assert.ok(Camp.track(hit).bump)
assert.ok(hit.t > base.t)
assert.ok(hit.l.cash === base.l.cash)
const repair = step(saved(hit), 'camp', 'roll', 'pull')
assert.ok(!Camp.track(repair).bump)
const retry = step(repair, 'camp', 'again')
assert.equal(retry.t, repair.t + 120)
assert.equal(required(retry.campShift).stage, 'choose')
const slot = step(alley, ...required(gesture(alley, 'park')))
const halfway = step(slot, 'camp', 'roll', 'back')
const cabin = finish(halfway)
assert.deepEqual(finish(saved(halfway)), cabin)
assert.ok(required(cabin.campShift).rest && required(cabin.campShift).head)
assert.equal(cabin.t, base.t)
assert.equal(cabin.l.cash, base.l.cash)
for (const field of [
  { spot: 8 },
  { moves: [1, 3] },
  { moves: [0] },
  { minutes: 500 },
  { rest: '' },
  { wiped: 8 },
  { stage: 'slip' },
  { lot: 99 },
  { site: W.end },
  { head: 'left' },
])
  assert.ok(!W.validSave({ ...cabin, campShift: { ...cabin.campShift, ...field } }))
deny(cabin, 'sleep', 'rough', 480)
deny(cabin, 'sleep', 'park', 540)
deny(cabin, 'permit')
for (const kind of ['park', 'rough']) {
  const stopped = kind === 'park' ? cabin : finish(steer(base, kind))
  const exited = saved(step(stopped, 'camp', 'leave'))
  assert.equal(exited.campBay?.spot, required(stopped.campShift).spot, '离开页面后实际泊位应保留')
  assert.equal(exited.t, stopped.t)
  assert.equal(exited.l.cash, stopped.l.cash)
  const reopened = step(exited, 'camp', kind, 480)
  assert.equal(Camp.current(reopened)?.spot, required(stopped.campShift).spot)
  deny(reopened, 'camp', 'choose', choice(reopened, 'bus'))
  assert.deepEqual(step(reopened, 'camp', 'leave'), exited)
  const stayed = step(saved(reopened), 'camp', 'stay')
  assert.equal(Camp.bay(stayed).type, 'open')
  assert.deepEqual(step(stayed, 'camp', 'leave'), exited)
  const across = step(exited, 'camp', kind === 'park' ? 'rough' : 'park', 480)
  assert.equal(Camp.current(across), null)
  assert.deepEqual(step(saved(across), 'camp', 'leave'), exited)
  deny(across, 'camp', 'choose', choice(across, 'lock'))
  const changed = step(saved(across), 'camp', 'choose', choice(across, 'open'))
  assert.equal(changed.t - stopped.t, 300, '进出街边前后也要挪车')
  assert.equal(
    required(Energy.status(stopped)).raw - required(Energy.status(changed)).raw,
    Energy.relocation(stopped).used
  )
  assert.equal(changed.campBay, undefined)
  const turned = step(saved(changed), 'camp', 'leave')
  assert.equal(turned.t, changed.t)
  assert.equal(turned.campBay, undefined)
  const moved = step(saved(stayed), 'camp', 'again')
  const direct = step(stopped, 'camp', 'again')
  assert.equal(moved.t, direct.t)
  assert.equal(moved.t - stopped.t, 5 * 60)
  assert.equal(required(Energy.status(moved)).raw, required(Energy.status(direct)).raw)
  assert.equal(
    required(Energy.status(stopped)).raw - required(Energy.status(moved)).raw,
    Energy.relocation(stopped).used
  )
  assert.equal(moved.campBay, undefined)
  assert.equal(required(step(moved, 'camp', 'choose', choice(moved, 'bus')).campShift).stage, 'drive')
}
assert.equal(step(halfway, 'camp', 'leave').t, halfway.t + 120)
assert.equal(step(alley, 'camp', 'leave').t, alley.t)
const paid = step(saved(cabin), 'sleep', 'park', 480)
assert.equal(paid.l.entries.filter((e) => e.restBay).length, 1)
assert.equal(base.l.cash - paid.l.cash, 100 * sleepPlan(base, 'park', 0, 480).fee)
assert.ok(!paid.campShift && paid.campBay)
deny(paid, 'sleep', 'park', 480)
const again = step(saved(paid), 'camp', 'park', 90)
assert.ok(Camp.current(again))
deny(again, 'camp', 'choose', choice(again, 'open'))
const second = step(again, 'camp', 'stay')
deny(second, 'sleep', 'park', 90)
deny(second, 'camp', 'head', 'front')
const somewhere = step(second, 'camp', 'again')
assert.equal(somewhere.t, second.t + 300)
assert.equal(
  required(Energy.status(somewhere)).raw,
  required(Energy.status(second)).raw - Energy.relocation(second).used
)
assert.ok(!somewhere.campBay)
const travel = step(paid, 'travel', 3)
deny(travel, 'drive', 'on')
const arrived = FollowRoute.through(step, saved(travel))
assert.equal(arrived.loc, 3)
assert.ok(!arrived.campBay && !arrived.journey)
const day = night(2030, 2, 1, 16)
const slip = finish(steer(day, 'permit', 'open', 0))
const ticket = step(saved(slip), 'permit')
assert.equal(day.l.cash - ticket.l.cash, Parking.dayRate(day) * 100)
assert.equal(ticket.t - day.t, 300)
deny(ticket, 'permit')
deny(ticket, 'camp', 'permit')
const hand = step(saved(slip), 'camp', 'leave')
assert.equal(hand.l.cash, day.l.cash)
assert.equal(required(hand.campBay).spot, required(slip.campShift).spot)
const payLater = step(saved(hand), 'camp', 'permit')
deny(payLater, 'camp', 'choose', choice(payLater, 'bus'))
const settled = step(step(payLater, 'camp', 'stay'), 'permit')
assert.deepEqual(settled.l, ticket.l)
assert.equal(settled.t, ticket.t)
const fee = play(base, 'shelter', 'plain').s
assert.equal(fee.l.entries.filter((e) => e.restBay).length, 1)
const drunk = night()
Object.assign(required(drunk.metabolism), { dose: 85, ban: drunk.t + W.D, drinkAt: drunk.t })
assert.ok(Metabolism.intoxicated(drunk))
const idle = step(drunk, 'camp', 'park')
deny(idle, 'camp', 'choose', choice(idle, 'open'))
deny(drunk, 'camp', 'rough')
deny(drunk, 'camp', 'stealth')
const seated = step(idle, 'camp', 'stay')
deny(seated, 'camp', 'again')
deny(seated, 'camp', 'roll', 'back')
assert.ok(!W.validSave({ ...seated, campShift: { ...seated.campShift, stationary: false } }))
const sleep = step(finish(saved(seated)), 'sleep', 'park')
assert.deepEqual(sleep.tank, drunk.tank)
assert.equal(Garage.model(sleep), Garage.model(drunk))
const cold = night()
cold.items.curtain = true
cold.gear = { cloth: true }
cold.curtain = { hung: false, damp: 1 }
cold.bed = 'roll'
cold.cabin = { ...Moisture.initial(W.weather(cold)), water: 130, frost: 112 }
let prep = steer(cold, 'park', 'bus')
while (required(prep.campShift).stage === 'drive') prep = step(prep, ...required(gesture(prep, 'park')))
deny(prep, 'camp', 'bed', 'spread')
const laid = step(prep, 'camp', 'bed', 'lay')
assert.equal(laid.bed, 'bag')
assert.equal(laid.t, prep.t + 600)
const hung = step(laid, 'camp', 'drape')
assert.ok(required(hung.curtain).hung)
assert.equal(hung.t, laid.t + 600)
const wipe = step(saved(hung), 'camp', 'wipe', 0)
assert.ok(required(wipe.cabin).water < required(hung.cabin).water)
deny(wipe, 'camp', 'wipe', 0)
deny(wipe, 'camp', 'wipe', 3)
const clean = step(step(wipe, 'camp', 'wipe', 1), 'camp', 'wipe', 2)
assert.equal(clean.t, hung.t + 300)
assert.equal(required(clean.cabin).water, 0)
assert.ok(!required(clean.cabin).vent)
const air = step(clean, 'camp', 'vent')
assert.ok(required(air.cabin).vent)
const front = step(air, 'camp', 'head', 'front')
const rear = step(front, 'camp', 'head', 'rear')
assert.ok(required(Camp.effect(front, front.t)).warmth < required(Camp.effect(rear, rear.t)).warmth)
const l = Camp.layout(rear)
const bus = step(rear, 'sleep', 'park', 480)
assert.equal(required(bus.dream).reason, 'noise')
assert.equal(bus.t, l.depart)
assert.ok(bus.history.some((r) => r.text.includes(l.bus[2])))
const dawn = night(2030, 2, 2, 5.25)
const window = finish(steer(dawn, 'park', 'bus'))
assert.equal(Camp.layout(window).gone, false)
const empty = step(window, 'camp', 'vent')
assert.ok(Camp.layout(empty).gone)
assert.ok(empty.history.some((e) => e.title === '班车出发'))
assert.equal(required(Camp.effect(empty, empty.t)).noise, 1)
const wall = finish(steer(base, 'park', 'wall'))
assert.ok(required(Camp.effect(wall, wall.t)).warmth > 0)
assert.ok(required(Camp.effect(wall, wall.t)).noise < required(Camp.effect(cabin, cabin.t)).noise)
const shaded = step(cabin, 'camp', 'shade')
assert.equal(required(Camp.effect(shaded, cabin.t)).noise, required(Camp.effect(cabin, cabin.t)).noise)
assert.equal(sleepPlan(shaded, 'park').quality, sleepPlan(cabin, 'park').quality)
const yard = night(2030, 5, 1, 19)
for (let day = 1; day < 70; day++) {
  yard.t += W.D
  Supply.tick(yard)
}
Parking.arrive(yard, null)
yard.lastMeal = yard.t
yard.lastRest = yard.t - 15 * W.H
assert.ok(CabinAir.site(yard).high && CabinAir.site(yard).active)
const emergency = step(finish(steer(yard)), 'camp', 'vent')
assert.ok(
  !emergency.campShift && Reflect.get(emergency, 'airWake') === undefined && required(emergency.cabinAir).load > 0
)
assert.ok(emergency.history.some((e) => e.title === '货棚警报'))
const end = night(2030, 2, 100, 23)
end.t = W.end - 60
end.items.curtain = true
end.curtain = { hung: false, damp: 0 }
const out = step(finish(steer(end)), 'camp', 'drape')
assert.equal(out.t, W.end)
assert.equal(out.mode, 'end')
assert.ok(!out.campShift)
console.log('倒车轨迹与限高、碰线纠偏、日票与换位、寝具与通风、班车叫醒、禁酒挪车、存档与冬末通过')

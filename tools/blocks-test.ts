import { runtime } from './game.ts'
import { dine } from './play-service.ts'
import assert from 'node:assert/strict'
import PlayWork from './play-work.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { required, restored as restoreState, jsonCopy } from './service.ts'

const { W } = runtime
const { Blocks, Trades, Shangnanze } = runtime
const restore = jsonCopy
const zones = Object.keys(Blocks.hubs).map(Number)

function act(s: WorldState, ...args: WorldCommand) {
  const result = PlayWork(s, ...args)
  assert.equal(result.error, undefined, [W.when(s.t), s.loc, JSON.stringify(args), result.error].join(' '))
  assert.equal(result.s.failure, '')
  const instant = args[0] === 'reserve' || (args[0] === 'load' && !required(s.job).count)
  assert.ok(result.s.t >= s.t && result.s.t <= W.end)
  if (!instant) assert.ok(result.s.t > s.t)
  assert.ok(result.s.l.cash >= 0)
  return result.s
}

function denied(s: unknown, ...args: unknown[]) {
  const old = structuredClone(s)
  const result = Reflect.apply(PlayWork, undefined, [s, ...args]) as ReturnType<typeof PlayWork>
  assert.ok(result.error, 'unreported refusal or unexpected success: ' + JSON.stringify(args))
  assert.doesNotMatch(result.error, /undefined|Cannot read|not a function/)
  assert.deepEqual(result.events, [])
  assert.deepEqual(result.s, old)
  assert.deepEqual(s, old)
}

const start = act(W.create(), 'leave')
function at(zone: number, hour: number, day = 4) {
  const t = (day - 1) * W.D + hour * W.H
  return restoreState({
    ...restore(start),
    t,
    civic: undefined,
    loc: zone,
    schedule: [],
    lastMeal: t - W.H,
    lastRest: t,
    workDays: [1, 2],
    items: { tool: true, jacket: true, gloves: true },
  })
}

function ready(job: (typeof Trades.all)[number]) {
  const { zone } = job
  let s = at(zone, job.start)
  if (Blocks.hubs[zone]) {
    assert.equal(Blocks.hubs[zone].site, job.site)
    denied(s, 'clockin', zone)
    s = act(s, 'floor', '0')
    assert.equal(Blocks.here(s, zone), 0)
  }
  if (job.need === 'badge') {
    denied(s, 'clockin', zone)
    const trained = act(s, 'badge')
    assert.equal(trained.l.cash, s.l.cash - 2800)
    assert.equal(trained.t, s.t + 55 * 60)
    assert.equal(trained.badge, true)
    denied(trained, 'badge')
    s = restore(trained)
  }
  return s
}

function professions() {
  assert.equal(Trades.all.length, 24)
  assert.equal(new Set(Trades.all.map((j) => j.name)).size, 24)
  for (const [zone, job] of Trades.all.entries()) {
    assert.equal(job.zone, zone)
    if (zone >= 12) assert.equal(job.site, 0)
    assert.ok(Shangnanze.streets[zone][job.site])
    const s = ready(job)
    const plan = Trades.plan(s, zone)
    assert.equal(plan.reason, '')
    assert.ok(plan.allowed)
    if (job.need) {
      const locked = restore(s)
      if (job.need === 'badge') delete locked.badge
      else if (job.need === 'experience') locked.workDays = [1]
      else delete locked.items[job.need]
      assert.ok(!Trades.plan(locked, zone).allowed)
      denied(locked, 'clockin', zone)
    }
    const opening = 3 * W.D + job.start * W.H
    assert.equal(Trades.plan({ ...s, t: opening }, zone).reason, '')
    denied({ ...s, t: opening - 60 }, 'clockin', zone)
    denied({ ...s, t: 3 * W.D + job.finish * W.H }, 'clockin', zone)
    denied({ ...s, job: { id: 'hold' } }, 'clockin', zone)
    denied({ ...s, loaded: true }, 'clockin', zone)
    denied(s, 'clockout', 0)
    const shifted = act(s, 'clockin', `${zone}`)
    assert.equal(required(shifted.shift).zone, zone)
    assert.equal(shifted.t, s.t + plan.first * 60)
    assert.equal(shifted.workMinutes - s.workMinutes, plan.first)
    assert.equal(shifted.l.cash, s.l.cash)
    assert.equal(required(shifted.trail.at(-1)).kind, 'work')
    for (const args of [
      ['clockin', zone],
      ['travel', (zone + 1) % W.zones.length],
      ['floor', 1],
      ['badge'],
      ['wait', 60],
      ['galley', 'order', 'soup'],
      ['sleep', 'rough'],
      ['walk'],
      ['clockout', 2],
      ['clockout', -1],
    ])
      denied(shifted, ...args)
    const [safe, rush] = Trades.options(shifted)
    assert.ok(safe.min > rush.min && safe.risk < rush.risk && safe.gross < rush.gross && safe.load < rush.load)
    for (const [index, option] of [safe, rush].entries()) {
      const paid = act(shifted, 'clockout', index)
      assert.deepEqual(act(restore(shifted), 'clockout', `${index}`), paid)
      assert.equal(paid.shift, null)
      assert.equal(paid.punches.length, 1)
      const receipt = paid.punches[0]
      assert.ok(!receipt.academy)
      const gross = option.gross - (receipt.hit ? option.loss : 0)
      const minutes = plan.first + option.min + (receipt.hit ? option.late : 0)
      assert.deepEqual(receipt, { zone, day: 4, at: paid.t, pick: index, gross, hit: receipt.hit })
      assert.equal(paid.workMinutes - s.workMinutes, minutes)
      assert.equal(paid.t - s.t, minutes * 60)
      assert.equal(paid.effort, option.load + (receipt.hit ? 30 : 0))
      assert.deepEqual(paid.workDays, [1, 2, 4])
      assert.equal(paid.l.cash - s.l.cash, job.delay ? 0 : gross * 100)
      assert.equal(W.bills(paid), job.delay ? gross * 100 : 0)
      denied(paid, 'clockout', index)
      denied(paid, 'clockin', zone)
      if (job.delay) {
        const due = (W.day(paid) - 1 + job.delay) * W.D + 8 * W.H
        assert.equal(paid.l.pending[0].due, due)
        let settled = restore(paid)
        for (let turn = 0; settled.t < due && turn < 48; turn++) {
          const left = (due - settled.t) / 60
          if (required(settled.thirst) > 55) settled = act(settled, 'care', 'water')
          else if (settled.t - settled.lastMeal >= 9 * W.H) settled = dine(settled)
          else if (W.minute(settled) >= 1200 && left > 240) settled = act(settled, 'sleep', 'park', 480)
          else settled = act(settled, 'wait', [180, 60, 30].find((n) => n <= left) || 30)
        }
        assert.equal(W.bills(settled), 0)
        const payments = settled.l.entries.filter((e) => e.label === job.name)
        assert.equal(payments.length, 1)
        assert.equal(payments[0].at, due)
        assert.equal(payments[0].amount, gross * 100)
      }
    }
  }
  console.log('Professions: 24 shifts, both choices, save and reload, immediate and deferred settlement.')
}

function risk() {
  for (const job of Trades.all) {
    const zone = job.zone
    const s = ready(job)
    const base = Trades.plan(s, zone)
    const tense = Trades.plan({ ...s, rest: -1, strain: 200 }, zone)
    assert.ok(tense.pressure && tense.risk > base.risk)
    const frozen = at(zone, job.start, 65)
    assert.equal(W.forecast(frozen).storm, false)
    const storm = { ...frozen, scenario: 'ice' as const }
    assert.equal(W.forecast(storm).storm, true)
    const diff = Trades.plan(storm, zone).risk - Trades.plan(frozen, zone).risk
    assert.equal(diff, [1, 6, 9, 13, 17, 18, 21].includes(zone) ? 12 : 0)
    const seasoned = at(zone, job.start, 20)
    for (const [count, level] of [
      [2, 0],
      [3, 1],
      [6, 2],
      [9, 3],
      [12, 3],
    ] as const) {
      const punches = Array.from({ length: count }, (_, i) => ({ zone, day: i + 1, at: i * W.D + 10 * W.H }))
      const plan = Trades.plan(Object.assign({ ...seasoned }, { punches }), zone)
      assert.equal(plan.level, level)
      assert.equal(plan.bonusPay, level * 6)
      assert.equal(plan.risk, base.risk - level * 2)
    }
    const seen = new Set()
    for (let seed = 1; seed <= 1600 && seen.size < 3; seed++) {
      const signed = act({ ...s, seed }, 'clockin', zone)
      const outcomes = Trades.options(signed).map((option, pick) => {
        const result = act(signed, 'clockout', pick)
        const receipt = required(result.punches.at(-1))
        assert.ok(!receipt.academy)
        const { hit, gross } = receipt
        assert.equal(gross, option.gross - (hit ? option.loss : 0))
        assert.equal(result.t - signed.t, (option.min + (hit ? option.late : 0)) * 60)
        assert.ok(required(result.history.at(-1)).text.includes(hit ? job.bad : job.good))
        return Number(hit)
      })
      seen.add(outcomes.join(''))
    }
    assert.deepEqual(seen, new Set(['00', '01', '11']), job.name)
  }
  console.log('Risk: same-seed pairs cover safe, rush-only loss, and both losing for every job.')
}

function buildings() {
  assert.equal(zones.length, 8)
  for (const zone of zones) {
    const hub = Blocks.hubs[zone]
    assert.equal(hub.floors.length, 5)
    assert.equal(hub.floors[0].kind, 'job')
    for (const floor of hub.floors) {
      const id = floor.id
      const open = Math.max(11, floor.start)
      const s = at(zone, open)
      s.docks = { [zone]: s.t + W.D }
      s.items.curtain = true
      s.curtain = { hung: false, damp: 3 }
      denied(s, 'tenant', id)
      denied({ ...s, loaded: true }, 'floor', id)
      const plan = Blocks.plan(s, zone, id)
      assert.equal(plan.reason, '')
      assert.equal(plan.limit, '')
      const entered = act(s, 'floor', `${id}`)
      assert.equal(entered.t - s.t, plan.travel * 60)
      assert.equal(Blocks.here(entered, zone), id)
      assert.equal(Blocks.here(entered, (zone + 1) % W.zones.length), -1)
      denied(entered, 'floor', id)
      if (floor.start > 0) denied({ ...s, t: 3 * W.D + floor.start * W.H - 60 }, 'floor', id)
      denied({ ...s, t: 3 * W.D + floor.finish * W.H - 60 }, 'floor', id)
      if (floor.kind === 'job') {
        denied(entered, 'tenant', id)
        continue
      }
      const inside = restore(entered)
      const desk = act(inside, 'tenant', `${id}`)
      assert.equal(desk.t, inside.t + floor.min * 60)
      assert.equal(desk.l.cash, inside.l.cash - floor.fee * 100)
      assert.equal(desk.warmUntil, desk.t + W.H / 2)
      assert.equal(required(desk.stubs)[zone + '-' + id], W.day(inside))
      if (plan.food) assert.deepEqual(desk.eaten.at(-1), { label: floor.text, at: desk.t })
      if (floor.kind === 'desk') {
        assert.equal(desk.p.charge, desk.p.capacity)
        assert.ok(desk.p.capacity < inside.p.capacity)
      }
      if (floor.kind === 'dry') {
        assert.equal(required(desk.curtain).damp, 0)
        denied({ ...inside, curtain: { hung: false, damp: 0 } }, 'tenant', id)
      }
      denied(restore(desk), 'tenant', id)
      if (floor.fee) denied({ ...inside, l: { ...inside.l, cash: 0 } }, 'tenant', id)
      const beforeClose = { ...inside, t: 3 * W.D + floor.finish * W.H - 60 }
      denied(beforeClose, 'tenant', id)
      const departed = act(inside, 'travel', (zone + 1) % W.zones.length)
      assert.equal(Blocks.here(departed, zone), -1)
    }
  }
  console.log('Buildings: 40 floors, tenant access, service effects, time limits and one-use tickets.')
}

function access() {
  const zone = 3
  const employed = act(act(ready(Trades.all[zone]), 'clockin', zone), 'clockout', 0)
  const open = Blocks.plan(employed, zone, 2)
  assert.equal(open.access, true)
  assert.equal(open.travel, 5)
  const serving = act(employed, 'floor', 2)
  assert.equal(required(act(serving, 'tenant', 2).eaten.at(-1)).label, open.text)
  denied({ ...employed, t: employed.t + W.D }, 'floor', 2)
  const stranger = at(3, 14)
  denied(stranger, 'floor', 2)
  denied({ ...stranger, docks: { 5: stranger.t + W.D } }, 'floor', 2)
  const upstairs = act(stranger, 'floor', 4, 'stairs')
  const stairs = Blocks.plan(stranger, 3, 4, true)
  assert.equal(upstairs.effort, stairs.strain)
  assert.ok(upstairs.effort > 0)
  assert.equal(upstairs.t - stranger.t, stairs.travel * 60)
  assert.equal(Blocks.plan(at(3, 12), 3, 4).travel, 18)
  assert.equal(Blocks.plan(stranger, 3, 4).travel, 6)
  const winter = at(8, 10, 65)
  const calm = act(winter, 'floor', 2)
  const charged = act(calm, 'tenant', 2)
  assert.equal(charged.p.charge, charged.p.capacity)
  const storm = act({ ...winter, scenario: 'ice' as const }, 'floor', 2)
  assert.equal(storm.t - winter.t, 18 * 60)
  assert.match(Blocks.plan(storm, 8, 2).limit, /满座/)
  denied(storm, 'tenant', 2)
  const peak = act(at(8, 12), 'floor', 2)
  denied(peak, 'tenant', 2)
  denied(at(10, 10), 'badge')
  denied(act(at(10, 10), 'floor', 1), 'badge')
  denied(act(at(4, 10), 'floor', 0), 'badge')
  console.log('Access: staff, stairs, peak demand, freezing rain, airport training.')
}

function freight() {
  const origin = act(start, 'travel', 2)
  const job = required(W.orders(origin).find((j) => j.type === 'clean'))
  assert.equal(job.to, 3)
  const held = act(origin, 'reserve', job.id)
  const loaded = act(held, 'load')
  const paid = act(restore(loaded), 'deliver')
  assert.equal(paid.loc, job.to)
  assert.equal(required(paid.docks)[3], paid.t + W.D)
  assert.equal(required(paid.docks)[2], undefined)
  assert.ok(paid.history.some((e) => e.title === '卸货回单'))
  const counterfactual = { ...paid, docks: {} }
  denied(counterfactual, 'floor', 2)
  const door = Blocks.plan(paid, 3, 2)
  assert.equal(door.fromDock, true)
  assert.equal(door.service, true)
  assert.equal(door.travel, 5)
  const lunch = act(act(restore(paid), 'floor', 2), 'tenant', 2)
  assert.equal(lunch.l.cash, paid.l.cash - door.fee * 100)
  assert.equal(required(lunch.eaten.at(-1)).label, door.text)
  assert.equal(lunch.t, paid.t + (5 + door.min) * 60)
  denied({ ...paid, t: required(paid.docks)[3] }, 'floor', 2)
  const transfer = act(paid, 'travel', 8)
  denied(transfer, 'floor', 3)
  const other = act(start, 'travel', 4)
  const shift = required(W.orders(other).find((j) => j.type === 'local'))
  const local = act(act(act(other, 'reserve', shift.id), 'load'), 'deliver')
  assert.equal(local.docks?.[4], undefined)
  const cargo = required(W.orders(start).find((j) => j.type === 'lock' && !j.pro))
  const delivery = act(act(act(start, 'reserve', cargo.id), 'load'), 'deliver')
  assert.equal(delivery.loc, 4)
  let late = delivery
  while (W.minute(late) < 23 * 60) late = act(late, 'wait', 30)
  const kitchen = act(late, 'floor', 4)
  assert.match(Blocks.plan({ ...kitchen, docks: {} }, 4, 4).limit, /卖完/)
  denied({ ...kitchen, docks: {} }, 'tenant', 4)
  assert.equal(act(kitchen, 'tenant', 4).lastMeal, kitchen.t + 20 * 60)
  console.log('Freight: two deliveries unlock staff meals and a late kitchen. Local shifts create no dock slip.')
}

function boundaries() {
  const final = at(3, 19, 100)
  const last = act(final, 'floor', 0)
  denied(last, 'clockin', 3)
  denied({ ...start, mode: 'end' }, 'clockin', 0)
  denied(W.create(), 'clockin', 0)
  const shift = act(start, 'clockin', 0)
  const done = act(shift, 'clockout', 0)
  const other = act(act(done, 'travel', 4), 'floor', 0)
  denied(other, 'clockin', 4)
  const stool = act(at(1, 11), 'floor', 1)
  for (const value of ['01', '1.0', '+1', '0x1', true, [1]]) {
    const result = Reflect.apply(PlayWork, undefined, [stool, 'tenant', value]) as ReturnType<typeof PlayWork>
    if (!result.error) {
      assert.equal(required(result.s.stubs)['1-1'], W.day(stool))
      denied(result.s, 'tenant', value)
      denied(result.s, 'tenant', 1)
    }
  }
  for (const value of [null, false, '', -1, W.zones.length, 0.25]) {
    denied(at(3, 11), 'floor', value)
    denied(start, 'clockin', value)
    denied(shift, 'clockout', value)
  }
  denied(start, 'clockin', 5)
  denied(start, 'floor', 0)
  console.log('Boundaries: wrong locations, invalid inputs, duplicate punches, season end and repeat tickets.')
}

professions()
risk()
buildings()
access()
freight()
boundaries()
console.log('Block and trade checks passed.')

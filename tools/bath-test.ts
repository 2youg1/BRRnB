import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { visit, command, handles } from './bath-service.ts'
import * as MotorsService from './motors-service.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { rawStep, required, jsonCopy } from './service.ts'

const { Garage, Places } = runtime

const { W, Slot } = runtime
const { Ledger, Venues, Shangnanze, Parking, Hydration, Bath: B } = runtime

const clone = jsonCopy
const round = (s: unknown) => Slot.read(JSON.stringify(s)).state
function ready(loc = 2, hour = 11, day = 1, seed = 2030) {
  const s = W.step(W.create(seed), 'leave').s
  const t = (day - 1) * W.D + hour * W.H
  Object.assign(s, {
    loc,
    t,
    lastRest: t - 8 * W.H,
    lastMeal: t - 3 * W.H,
    strain: 132,
    schedule: [],
    access: { soil: 3 },
  })
  required(s.hydration).urge = 47
  Parking.arrive(s, null)
  assert.ok(W.validSave(s), [loc, hour, day, seed].join('/'))
  return s
}
function step(s: WorldState, ...args: WorldCommand) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  const label = [W.when(s.t), s.loc, JSON.stringify(args), r.error, r.s.failure].join(' ')
  assert.equal(r.error, undefined, label)
  assert.deepEqual(s, before, label)
  assert.ok(W.validSave(r.s), label)
  const restored = round(r.s)
  assert.ok(restored, label)
  assert.deepEqual(restored, clone(r.s), label)
  assert.deepEqual(clone(W.step(required(round(before)), ...args).s), restored, label)
  return restored
}
function refuse(s: WorldState, ...args: unknown[]) {
  const before = structuredClone(s),
    r = rawStep(s, ...args)
  assert.ok(r.error, JSON.stringify(args))
  assert.doesNotMatch(r.error, /undefined|cannot read|function/i)
  assert.equal(r.s, s)
  assert.deepEqual(s, before)
  assert.deepEqual(r.events, [])
  return r.error
}
const move = (s: WorldState, ...actions: string[]) =>
  actions.reduce((v, a) => {
    const [cmd, arg] = a.split(':')
    return arg === undefined ? step(v, 'bath', cmd) : step(v, 'bath', cmd, arg)
  }, s)
const deny = (s: WorldState, a: string) => refuse(s, 'bath', ...a.split(':'))
const next = (s: WorldState) => step(s, ...command(s))
const until = (s: WorldState, stage: string) => {
  for (let i = 0; i < 25 && s.bathShift && B.current(s).stage !== stage; i++) s = next(s)
  assert.equal(B.current(s).stage, stage)
  return s
}
const paid = (s: WorldState) => next(next(s))
const receipt = (s: WorldState) => s.l.entries.filter((e) => e.label === required(B.profile(s)).plan.name)
function check() {
  const locations = Shangnanze.roles.flatMap((r, z) => (r.includes('bath') ? [z] : []))
  assert.deepEqual(locations, [2, 14, 19])
  for (const z of locations) {
    const s = ready(z)
    const q = required(B.profile(s)),
      site = B.site(z)
    const target = 'site' + site + '-' + z
    assert.equal(required(Places.get(target)).go, 'nav:bath')
    assert.deepEqual(required(Places.directions(s, q.sign)).places, [target])
    assert.equal(required(Venues.site(z, site)).id, 'bath')
    assert.ok(Venues.hours(s, required(Venues.site(z, site))).includes('¥22'))
    assert.ok(handles(s, 'visit', z, site))
    refuse(s, 'visit', z, site)
    deny({ ...s, loaded: true }, 'tag:0')
    deny(s, 'tag:' + q.blocked)
    deny(s, 'tag:9')
    for (const a of ['punch:1', 'boots:0', 'wet', 'sweep:0.10', 'dip', 'hang', 'return:0', 'leave']) deny(s, a)
    for (const h of [7.99, 23]) assert.match(deny({ ...s, t: Math.round(h * W.H) }, 'tag:0'), /开门|收票/)
    const tag = next(s)
    assert.equal(Venues.active(tag), 'bath')
    assert.deepEqual(tag.l, s.l)
    assert.equal(tag.t, s.t)
    deny(tag, 'punch:' + q.blocked)
    deny(tag, 'wet')
    assert.equal(move(tag, 'leave').bathShift, undefined)
    const shoes = next(tag)
    assert.equal(shoes.t - s.t, 4 * 60)
    assert.equal(receipt(shoes).length, 1)
    assert.equal(shoes.l.cash, s.l.cash - 2200)
    for (const cmd of [
      ['visit', z, site],
      ['mark', 'site' + site + '-' + z],
      ['wait', 30],
      ['travel', 1],
      ['inn', 'bell'],
      ['laundry', 'use', 'van'],
      ['care', 'toilet'],
      ['wear', 'blue'],
      ['load'],
    ])
      refuse(shoes, ...cmd)
    for (const cmd of [
      'punch:' + required(shoes.bathShift).tag,
      'tag:1',
      'leave',
      'boots:' + q.blocked,
      'sweep:0.10',
      'return:0',
      'borrow:8',
    ])
      deny(shoes, cmd)
    const jet = next(shoes)
    for (const cmd of [
      'wet',
      'heat:-1',
      'valve:0',
      'valve:5',
      'head:3',
      'head:01',
      'scoop',
      'sweep:0.10',
      'dip',
      'fan',
      'hang',
    ])
      deny(jet, cmd)
    const quit = move(jet, 'leave:forfeit')
    assert.equal(quit.breakDay, undefined)
    assert.equal(required(quit.access).soil, required(s.access).soil)
    assert.equal(quit.l.cash, shoes.l.cash)
    assert.equal(quit.t, s.t + 600)
    const end = required(visit(s, step))
    assert.equal(end.l.cash, shoes.l.cash)
    assert.equal(end.t, s.t + 65 * 60)
    assert.equal(required(end.access).soil, 0)
    assert.equal(required(end.access).cleanUntil, end.t + 48 * W.H)
    assert.equal(end.breakDay, 1)
    assert.equal(end.relax, q.plan.rest)
    assert.equal(end.warmUntil, end.t + W.H)
    assert.equal(end.strain, s.strain - q.plan.rest)
    assert.equal(end.workMinutes, s.workMinutes)
    assert.ok(Hydration.urge(end) >= 47)
    assert.equal(receipt(end).length, 1)
    assert.equal(Venues.active(end), undefined)
    assert.match(deny(end, 'tag:0'), /歇过/)
    deny(end, 'return:' + required(shoes.bathShift).tag)
    refuse(end, 'visit', z, site)
  }
}
function edges() {
  const s = ready()
  deny({ ...s, loc: 0 }, 'tag:0')
  const q = required(B.profile(s))
  const i = [0, 1, 2].find((a) => a !== q.blocked)
  const tender = (c: number, paper = 0) => {
    const t = ready()
    t.phoneOff = true
    assert.ok(Ledger.post(t.l, 'pocket', '提前置办', c - t.l.cash, t.t, paper - required(t.l.notes)))
    return move(t, 'tag:' + i)
  }
  deny(tender(2199, 2199), 'punch:' + i)
  deny(tender(2200, 2199), 'punch:' + i)
  const cash = next(tender(2200, 2200))
  assert.equal(cash.l.cash, 0)
  assert.equal(cash.l.notes, 0)
  assert.equal(receipt(cash)[0].channel, 'paper')
  const finished = required(visit(cash, step))
  assert.equal(finished.breakDay, 1)
  const late = ready(2, 23 - 1 / 60)
  const night = required(visit(late, step))
  assert.equal(night.t, late.t + 65 * 60)
  assert.equal(night.breakDay, 2)
  assert.equal(receipt(night)[0].at, late.t)
  assert.match(deny(ready(2, 22.99, 100), 'tag:0'), /冬天/)
  assert.equal(required(visit(ready(14, 22, 100), step)).breakDay, 100)
  for (const [loc, seed, d, fee, min] of [
    [2, 1, 59, 22, 70],
    [19, 1, 61, 29, 79],
    [19, 29, 69, 29, 93],
  ] as const) {
    const a = ready(loc, 12, d, seed),
      p = required(B.profile(a)).plan
    assert.deepEqual([p.fee, p.min], [fee, min])
    if (p.reason) {
      assert.match(deny(a, 'tag:1'), /水压/)
      refuse(a, 'visit', loc, B.site(loc))
      continue
    }
    const done = required(visit(a, step))
    assert.equal(done.t, a.t + p.min * 60)
    assert.equal(done.l.cash, a.l.cash - p.fee * 100)
  }
  const jet = next(paid(s))
  for (const patch of [
    { at: s.t + 1 },
    { id: '' },
    { id: 'wrong' },
    { heavy: 1 },
    { zone: 19 },
    { steps: [] },
    { steps: [['wet', '']] },
    {
      steps: [
        ['boots', String(i)],
        ['heat', '11'],
      ],
    },
    {
      steps: [
        ['boots', String(i)],
        ['heat', '6'],
        ['heat', '7'],
      ],
    },
  ]) {
    const bad = clone(jet)
    Object.assign(required(bad.bathShift), patch)
    assert.equal(round(bad), null)
  }
  assert.equal(round({ ...jet, innShift: { stage: 'desk' } }), null)
  assert.equal(round({ ...jet, loc: 19 }), null)
  let many = jet
  for (let i = 0; i < 60; i++) many = W.step(many, 'bath', 'heat', String(i % 11)).s
  assert.equal(required(many.bathShift).steps.length, 2)
  assert.ok(round(many))
}
function active(s: WorldState) {
  const m = B.current(s)
  assert.ok('tag' in m)
  return m
}
function hands() {
  const s = ready(2, 12, 60, 2),
    q = required(B.profile(s))
  assert.equal(q.repair, true)
  const shared = q.heads.indexOf(1)
  const shoes = move(paid(s), 'borrow')
  deny(shoes, 'borrow')
  const trial = move(next(shoes), 'head:' + shared, 'valve:3')
  const n = Array.from({ length: 11 }, (_, i) => i).find((heat) => B.warm(B.flow(q, { ...active(trial), heat })))
  deny(trial, 'float:' + shared)
  const wet = move(trial, 'heat:' + n, 'float:' + shared, 'wet')
  assert.ok(B.flow(q, active(wet)).low)
  assert.match(deny(wet, 'sweep:0.10'), /咚/)
  let back = move(wet, 'head:' + q.heads.indexOf(0), 'valve:2')
  if (!B.warm(B.flow(q, active(back)))) back = next(back)
  const left = move(back, 'sweep:1.1')
  deny(left, 'sweep:1.1')
  const towel = move(left, 'sweep:9.9', 'left:0', 'right:0')
  deny(towel, 'hang')
  const rack = move(towel, 'right:6', 'hang')
  deny(rack, 'dress:' + q.blocked)
  const done = required(visit(rack, step))
  assert.equal(done.breakDay, 60)
  assert.ok(done.history.some((e) => e.text === '手腕终于没那么沉了。' + q.mark))
  assert.ok(required(B.profile(done)).prior)
  const hot = ready(14, 10)
  const pan = until(next(hot), 'pan')
  const wrong = move(pan, 'heat:0', 'scoop')
  assert.equal(B.current(wrong).stage, 'spill')
  deny(wrong, 'scoop')
  const again = move(wrong, 'dump')
  assert.equal(B.current(again).stage, 'pan')
  assert.equal(required(visit(again, step)).t, hot.t + 65 * 60)
  const pool = until(next(ready(19)), 'pool')
  deny(pool, 'dip')
  const deep = move(pool, 'red:4', 'blue:4')
  assert.match(deny(deep, 'dip'), /漫/)
  const dry = until(deep, 'rack')
  assert.ok(required(B.profile(dry)).damp(required(dry.bathShift).tag))
  assert.match(deny(dry, 'dress:' + required(dry.bathShift).tag), /风口/)
  const aired = move(dry, 'fan')
  deny(aired, 'fan')
  assert.equal(required(required(visit(aired, step)).access).soil, 0)
}
function cold() {
  const from = W.step(W.create(2030, 'start', false, { savings: 680, months: 0 }), 'leave').s
  const foot = MotorsService.transact(from, 'sell')
  Object.assign(foot, { loc: 2, t: 12 * W.H })
  Parking.arrive(foot, null)
  assert.equal(Garage.model(foot), 'none')
  assert.ok(W.validSave(foot))
  const dressed = required(visit(foot, step))
  assert.equal(Garage.model(dressed), 'none')
  assert.equal(dressed.breakDay, 1)
  const controls = active(next(ready()))
  const volumes = new Set<number>()
  let entries = 0
  for (const seed of [1, 29, 2030]) {
    const state = ready(2, 11, 1, seed)
    for (let day = 1; day <= 100; day++)
      for (const loc of [2, 14, 19])
        for (const h of [10, 18]) {
          const t = (day - 1) * W.D + h * W.H
          const q = required(B.profile({ ...state, t, loc }))
          volumes.add(q.u.water)
          if (!q.plan.open) continue
          const task = { ...controls, stage: 'jet', valve: q.rush && !q.repair ? 3 : 2, head: q.heads.indexOf(0) }
          const gears = Array.from({ length: 11 }, (_, heat) => ({ ...task, heat }))
          const where = [seed, loc, day, h].join('/')
          assert.ok(
            gears.some((m) => B.warm(B.flow(q, m))),
            where
          )
          if (q.pan)
            assert.ok(
              gears.some((m) => B.grade(B.basin(q, { ...m, stage: 'pan' })) === '温和'),
              where
            )
          if (q.pool) {
            const gates = [1, 2, 3, 4]
            assert.ok(
              gates.some((red) =>
                gates.some(
                  (blue) =>
                    red + blue >= 3 &&
                    red + blue <= 5 &&
                    B.grade(B.spring(q, { ...controls, red, blue })) === '温和'
                )
              ),
              where
            )
          }
          entries++
        }
  }
  assert.ok(entries > 1500)
  assert.ok(volumes.has(0) && volumes.has(1) && volumes.has(2) && volumes.has(3))
  console.log('整冬三家早晚时段 1800 组，' + entries + ' 组开门，均有可用水温与水压')
}
check()
edges()
hands()
cold()
console.log('三处浴场的付票、衣柜、管线冷热、鸭章、冲淋与兑水、温泉、干衣、跨日、打断和逐步读档通过')

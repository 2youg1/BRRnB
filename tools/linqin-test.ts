import { required } from './service.ts'
import { jsonCopy, rawStep, restored } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { contactStage, missedCall, scheduleCall } from '../src/freight-call.ts'
import * as station from './pickup-service.ts'
import { play } from './camp-driver.ts'
import * as useTransitService from './transit-service.ts'
import * as useMobileService from './mobile-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { W, Slot } = runtime

const { Power, Linqin, Platform } = runtime
const { H, D } = W
const restore = (s: State) => restored(jsonCopy(s))
function step(s: State, ...args: Command) {
  const result = args[0] === 'walk' ? useTransitService.play(s, ...args) : useMobileService.play(s, ...args)
  assert.equal(result.error, undefined, JSON.stringify(args) + ' ' + result.error)
  assert.ok(W.validSave(restore(result.s)), JSON.stringify(args) + ' invalid after ' + W.clock(s.t))
  return result.s
}
function refuse(s: State, ...args: unknown[]) {
  const before = structuredClone(s)
  const result = rawStep(s, ...args)
  assert.ok(result.error, JSON.stringify(args))
  assert.deepEqual(result.s, before)
  assert.deepEqual(s, before)
}
const spent = (s: State, key: string) => Power.report(s).apps.find((r) => r.id === key)?.amount ?? 0
const charge = (s: State, n: number) => ({ ...s, p: { ...s.p, charge: n } })
const city = step(step(W.create(2030), 'take', 'jacket'), 'leave')
const subscribed = step(step(city, 'subscribe', 'shop', 1), 'subscribe', 'fun', 1)
const store = step({ ...subscribed, t: 18 * H }, 'open', 'shop')

const ready = charge(step(store, 'platform', 'takeout', station.meal(store, { t01: 1 })), 732)
const opened = step(ready, 'open', 'fun')
assert.equal(opened.p.charge, 700)
assert.equal(W.power(opened).health, 20)
assert.equal(spent(opened, 'fun') - spent(ready, 'fun'), 32)
assert.equal(spent(opened, 'shop'), 10 + 32 + 28)
assert.equal(spent(opened, 'wallet'), 9 * 3)
const first = step(opened, 'stream', 'next')
const comments = step(first, 'stream', 'next')
const ending = step(comments, 'stream', 'next')
assert.deepEqual(
  [first, comments, ending].map((s) => W.clock(s.t)),
  ['18:07', '18:22', '19:02']
)
assert.equal(ending.p.charge, 100)
assert.ok(required(ending.physio).eyes > required(opened.physio).eyes)
assert.match(Linqin.peek(ending).title, /还有一层盖子/)
assert.deepEqual(ending, step(restore(comments), 'stream', 'next'))
assert.equal(Power.report(ending).fg, H)
assert.equal(spent(ending, 'fun') - spent(opened, 'fun'), 585)
assert.equal(spent(ending, 'idle') - spent(opened, 'idle'), 15)
assert.equal(Power.report(ending).total - Power.report(opened).total, 600)
assert.equal(ending.played, city.played)
const cold = required(station.visit(ending, step))
assert.ok(!Platform.food(cold)[0].hot)
assert.equal(required(cold.history.at(-2)).title, '走神')
const timed = step(comments, 'stream', 'due', 1)
assert.equal(timed.t, required(ready.platform).orders[0].due)
assert.equal(timed.p.charge, 350)
assert.equal(step(timed, 'stream', 'next').t, ending.t)
const hot = required(station.visit(timed, step))
assert.equal(W.clock(hot.t), '18:40')
assert.equal(Platform.food(hot)[0].hot, true)
assert.equal(step(ready, 'openStream', 'due', 1).p.charge, timed.p.charge)
refuse(ready, 'openStream', 'due', 98)
refuse(ready, 'stream', 'at', ready.t)
refuse(ready, 'stream', 'at', ready.t + D + 60)
refuse(city, 'stream', 'next')
const stopped = step(ending, 'stream', 'next')
assert.equal(stopped.t - ending.t, 600)
assert.equal(stopped.p.charge, 0)
assert.equal(stopped.streaming, undefined)
refuse(stopped, 'stream', 'next')
const lastSeconds = step(charge(opened, 5.1), 'stream', 'next')
assert.equal(lastSeconds.t - opened.t, 31)
assert.equal(lastSeconds.p.charge, 0)
assert.equal(Power.report(lastSeconds).fg, 31)
const darkWalk = step(restore(lastSeconds), 'walk', 'turn')
assert.equal(darkWalk.t, lastSeconds.t + 900)
assert.ok(step(darkWalk, 'wallet', 'boost').p.charge > 0)
const expired = step(
  { ...opened, subs: { ...opened.subs, fun: { tier: 1, until: opened.t + 120 } } },
  'stream',
  'next'
)
assert.equal(expired.t - opened.t, 120)
refuse(expired, 'stream', 'next')
const pocket = step(opened, 'walk', 'block')
assert.equal(spent(pocket, 'fun'), spent(opened, 'fun'))
assert.equal(pocket.p.charge, opened.p.charge - 7.5)
assert.ok(required(pocket.physio).reserve < required(opened.physio).reserve)
assert.equal(Linqin.peek(step(first, 'walk', 'block')).stage, 0)
const off = step(ready, 'handset', 'off')
assert.equal(off.t - ready.t, 180)
assert.equal(W.power(off).usable, 0)
assert.equal(W.instrument(off, 'shop'), 0)
assert.equal(off.phoneOff, true)
for (const action of [
  ['handset', 'off'],
  ['open', 'fun'],
  ['openStream', 'due', 1],
  ['dispatch', 'call', 2],
  ['civic', 'call'],
  ['platform', 'takeout', { items: { t01: 1 } }],
  ['wallet', 'mobile'],
])
  refuse(off, ...action)
const street = step(restore(off), 'walk', 'far')
assert.equal(street.t - off.t, H)
assert.equal(street.p.charge, ready.p.charge)
assert.deepEqual(street.phoneUse, ready.phoneUse)
assert.equal(required(street.platform).orders[0].arrived, undefined)
assert.ok(required(street.physio).reserve < required(off.physio).reserve)
const boot = step(street, 'handset', 'on')
assert.equal(boot.t - street.t, 300)
assert.equal(required(boot.platform).orders[0].arrived, true)
assert.equal(boot.p.charge, ready.p.charge)
assert.equal(step(boot, 'walk', 'turn').p.charge, boot.p.charge - 3.75)
refuse(boot, 'handset', 'on')
refuse(charge(off, 0), 'handset', 'on')
const topUp = step(charge(off, 100), 'wallet', 'boost')
assert.ok(topUp.phoneOff && topUp.p.charge > 100)
assert.deepEqual(topUp.phoneUse, off.phoneUse)
const jobs = step(city, 'subscribe', 'jobs', 1)
const id = '1:local:all'
const booked = step(jobs, 'reserve', id, 'remote')
assert.equal(required(booked.job).callAt, booked.t + 15 * 60)
assert.equal(required(booked.job).replyBy, booked.t + 45 * 60)
refuse(booked, 'replyJob')
assert.equal(required(step(booked, 'load').job).replyBy, undefined)
const active = step(booked, 'walk', 'turn')
assert.equal(required(active.job).callAt, undefined)
assert.equal(spent(active, 'call'), 5)
assert.equal(contactStage(booked), 'scheduled')
assert.equal(missedCall(booked, W.power(booked).usable), null)
for (const extra of [0, 1, 2, 1801, 3600]) {
  const slip: Pick<NonNullable<State['job']>, 'deadline' | 'callAt' | 'replyBy'> = { deadline: 17 * 60 + extra }
  Reflect.apply(scheduleCall, null, [slip, 0])
  if (!extra) assert.deepEqual(slip, { deadline: 17 * 60 })
  else {
    assert.equal(slip.callAt, 900)
    assert.equal(slip.replyBy, Math.min(900 + extra, 2700))
  }
}

let sleeper = W.create(2030, 'easy')
for (const args of [
  ['leave'],
  ['subscribe', 'jobs', 1],
  ...Array<Command>(5).fill(['wait', 180]),
  ['sleep', 'park', 90],
  ['reserve', '2:fish:1', 'remote'],
  ['sleep', 'park', 90],
] satisfies Command[]) {
  const result = play(sleeper, ...args)
  assert.equal(result.error, undefined)
  sleeper = result.s
}
assert.deepEqual(sleeper.missedJobs, ['2:fish:1'])
assert.equal(sleeper.job, null)
assert.equal(spent(sleeper, 'call'), 0)
assert.equal(required(sleeper.history.at(-1)).title, '跑一趟 · 未接来电')
const faint = step(charge(booked, 6), 'walk', 'turn')
assert.equal(spent(faint, 'call'), 0)
assert.equal(contactStage(faint), 'missed')
refuse(faint, 'replyJob')
assert.ok(active.history.some((q) => q.title === '货主来电'))
const unavailable = step(booked, 'handset', 'off')
const missed = step(unavailable, 'walk', 'turn')
const rebootAt = (seconds: number) =>
  step({ ...missed, t: required(required(booked.job).replyBy) - 300 - seconds }, 'handset', 'on')
assert.equal(rebootAt(0).job, null)
assert.equal(required(step(rebootAt(1), 'replyJob').job).id, id)
assert.equal(
  missed.history.some((q) => q.title === '货主来电'),
  false
)
refuse(missed, 'replyJob')
refuse(missed, 'load')
const returned = step(restore(missed), 'handset', 'on')
assert.equal(required(returned.history.at(-1)).title, '未接来电')
assert.equal(missedCall(missed, W.power(missed).usable), null)
assert.deepEqual(missedCall(returned, W.power(returned).usable), {
  time: required(booked.job).callAt,
  name: required(booked.job).name,
})
assert.ok(!required(returned.history.at(-1)).text.includes(W.clock(required(required(returned.job).replyBy))))
refuse(returned, 'load')
const called = step(returned, 'replyJob')
assert.equal(called.t - returned.t, 120)
assert.equal(spent(called, 'call'), 5)
assert.equal(required(called.job).replyBy, undefined)
refuse(called, 'replyJob')
assert.ok(step(called, 'load').loaded)
const lost = step(unavailable, 'walk', 'far')
assert.deepEqual(lost.job, booked.job)
assert.equal(contactStage(lost), 'released')
assert.equal(missedCall(lost, W.power(lost).usable), null)
assert.deepEqual(Slot.read(Slot.exportText(lost)).state, jsonCopy(lost))
refuse(lost, 'load')
refuse(lost, 'replyJob')
assert.equal(W.validSave({ ...lost, missedCall: undefined }), false)
assert.equal(W.validSave({ ...lost, missedJobs: [] }), false)
const forgotten = step(lost, 'cancel')
assert.ok(!W.orders(forgotten).some((j) => j.id === id))
refuse(forgotten, 'reserve', id, 'local')
assert.deepEqual(lost.done, jobs.done)
assert.equal(lost.missedCall, required(booked.job).callAt)
assert.ok(!W.orders(lost).some((j) => j.id === id))
assert.ok(!lost.history.some((q) => q.title.includes('未接来电')))
const late = step(restore(lost), 'handset', 'on')
assert.equal(late.job, null)
assert.match(required(late.history.at(-1)).text, /另找司机/)
refuse(late, 'replyJob')
refuse(late, 'reserve', id, 'remote')
const local = step(step(jobs, 'handset', 'off'), 'reserve', id, 'local')
assert.equal(required(step(local, 'walk', 'far').job).id, id)
assert.equal(contactStage(step(charge(booked, 1), 'walk', 'far')), 'released')
const midnight = step({ ...opened, t: D - 300, warmUntil: D + H }, 'stream', 'at', D + 300)
assert.equal(Power.report(midnight).fg, 300)
assert.equal(Power.report(midnight, true).fg, 600)
assert.equal(Power.report(midnight).total, 50)
const week = Power.report(midnight, true, 'fun')
assert.equal(week.series.length, 2)
assert.equal(week.series[1].value, 48.75)
assert.ok(Math.abs(week.apps.reduce((n, q) => n + q.percent, 0) - 100) < 0.0001)
const battery = { ...W.create(), t: 0, p: Power.create() }
Reflect.deleteProperty(battery, 'phoneUse')
for (let t = 0; t < 8 * 24; t++) {
  battery.t = t * H
  assert.ok(Power.spend(battery, 'bank', 1, 20))
}
assert.equal(Power.report(battery, true).total, 168)
assert.equal(Power.report(battery).total, 24)
assert.equal(required(required(battery.phoneUse).hours).length, 168)
const nextDay = (s: State, n: number) => {
  const t = 10 * H + D * n
  return { ...charge(s, 900), t, warmUntil: t + 2 * H, lastMeal: t, lastRest: t }
}
const dayOne = step(subscribed, 'openStream', 'at', 11 * H)
const dayTwo = step(nextDay(dayOne, 1), 'openStream', 'at', D + 11 * H)
const dayThree = step(nextDay(dayTwo, 2), 'open', 'fun')
assert.match(Linqin.peek(dayThree).text, /拇指/)
assert.equal(step(dayThree, 'stream', 'next').t - dayThree.t, 1200)
assert.equal(step(dayThree, 'stream', 'at', dayThree.t + 120).t - dayThree.t, 120)
assert.equal(Linqin.peek(nextDay(dayTwo, 3)).pause, 300)
const registering = step({ ...step(subscribed, 'subscribe', 'jobs', 1), loc: 3 }, 'reserve', '1:move:3', 'remote')
assert.equal(required(Linqin.targets(registering).find((q) => q.key === 'job')).at, 14 * H)
const justBefore = { ...registering, t: 13 * H + 50 * 60, job: { ...required(registering.job) } }
delete justBefore.job.callAt
delete justBefore.job.replyBy
assert.equal(step(justBefore, 'openStream', 'job', 0).t, 14 * H)
const legacy = restore(subscribed)
delete legacy.phoneUse
assert.ok(W.validSave(legacy))
assert.equal(Power.report(legacy, true).total, 0)
assert.equal(required(step(legacy, 'open', 'fun').phoneUse).since, legacy.t)
assert.equal(W.validSave({ ...opened, phoneOff: 'on' }), false)
assert.equal(W.validSave({ ...opened, streaming: true }), false)
assert.equal(W.validSave({ ...ending, linqin: { ...ending.linqin, seconds: -1 } }), false)
assert.equal(W.validSave({ ...booked, job: { ...booked.job, replyBy: booked.t } }), false)
const corrupt = restore(opened)
required(corrupt.phoneUse).hours[0].spent.unknown = 1
assert.equal(W.validSave(corrupt), false)
console.log('林檎连播、取餐时刻、按秒断电、街头往返、关机回电与七日用电记录通过')

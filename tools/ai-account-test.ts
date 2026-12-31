import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import * as CampDriver from './camp-driver.ts'
import type { WorldState, WorldCommand } from '../src/core'
import { required, rawStep, jsonCopy } from './service.ts'

const { W } = runtime
const { AIAccount: A, Power, Disruption } = runtime
const { H, D } = W
const copy = jsonCopy
const city = (seed = 2030) => act(W.create(seed), 'leave')
const begin = (seed = 2030, k = 'm') => act(city(seed), 'aiPlan', k)
const api: Parameters<typeof A.use>[3] = {
  pay: () => assert.fail('不应扣款'),
  seedAt: W.seedAt,
  note: (s: WorldState, title: string, text: string) => s.history.push({ at: s.t, title, text }),
  assert: (condition: unknown, reason: string) => assert.ok(condition, reason),
  advance: (s: WorldState, m: number) => {
    s.t += m * 60
  },
  energy: (s: WorldState, n: number) => assert.ok(Power.use(s.p, n, W.phoneTemp(s))),
  pleasant: (s: WorldState) => {
    s.brightAt = s.t
    s.blue = Math.max(0, s.blue - 3)
  },
}
function act(s: WorldState, ...cmd: WorldCommand) {
  const before = copy(s)
  const r = CampDriver.play(s, ...cmd)
  assert.equal(r.error, undefined, [JSON.stringify(cmd), r.error].join(' '))
  assert.deepEqual(before, copy(s))
  assert.ok(W.validSave(copy(r.s)), JSON.stringify(cmd))
  assert.deepEqual(W.restore(copy(r.s)), copy(r.s))
  return r.s
}
function reject(s: WorldState, ...cmd: unknown[]) {
  const before = copy(s)
  const r = rawStep(s, ...cmd)
  assert.ok(r.error, JSON.stringify(cmd))
  assert.doesNotMatch(r.error, /Cannot read|undefined|is not a function/)
  assert.equal(r.s, s)
  assert.deepEqual(before, copy(s))
}
function prices() {
  const start = city()
  assert.ok(A.valid(start))
  assert.ok(A.quote(start, 'm', false).reason)
  for (const key of ['__proto__', 'x', 'C', undefined, ['c']]) reject(start, 'aiPlan', key)
  for (const [k, name, price] of [
    ['c', 'CloseSI', 199],
    ['m', 'Misanthropic', 159],
  ] as const) {
    const s = act(start, 'aiPlan', k)
    const q = A.status(s, k)
    assert.ok(q.active)
    assert.equal(q.price, price)
    assert.equal(q.name, name)
    assert.equal(q.used, 0)
    assert.equal(q.until, start.t + 30 * D)
    assert.equal(s.l.notes, start.l.notes)
    assert.equal(start.l.cash - s.l.cash, price * 100)
    assert.equal(start.p.charge - s.p.charge, 19)
    reject(s, 'aiPlan', k)
    const expiry = { ...s, t: q.until }
    assert.ok(A.status({ ...expiry, t: expiry.t - 1 }, k).active)
    assert.ok(!A.status(expiry, k).active)
    assert.ok(A.quote(expiry, k, true).reason)
    const bought = act(expiry, 'aiPlan', k)
    assert.equal(A.status(bought, k).until, q.until + 30 * D)
    assert.equal(required(bought.l.entries.at(-1)).amount, -price * 100)
    assert.equal(A.status({ ...start, t: 99 * D }, k).overhang, 29 * D)
    for (const patch of [
      { until: 0 },
      { last: s.t },
      { uses: 1 },
      { chats: 1 },
      { banned: true },
      { at: s.t + 1, until: s.t + 1 + 30 * D },
    ]) {
      const v = copy(s)
      Object.assign(required(v.aiAccount?.[k]), patch)
      assert.equal(W.validSave(v), false)
    }
    assert.equal(A.valid({ ...s, l: start.l }), false)
  }
  for (const aiAccount of [null, [], {}, 'word', { checked: 1 }, { x: {} }])
    assert.equal(A.valid(Object.assign({ ...start }, { aiAccount })), false)
  const blocked = copy(start)
  Reflect.set(blocked.l, 'bill', { arrears: 20 })
  assert.match(A.status(blocked, 'c').reason, /欠费/)
  Reflect.set(blocked.l, 'bill', null)
  blocked.p.charge = 18
  reject(blocked, 'aiPlan', 'c')
  blocked.p.charge = 200
  blocked.l.notes = blocked.l.cash
  reject(blocked, 'aiPlan', 'm')
}
function requests() {
  const s = act(begin(), 'aiPlan', 'c')
  s.blue = 6
  let total = 0
  for (const [k, chat, serial, benefit] of [
    ['m', false, 1, 0],
    ['m', true, 2, 30],
    ['c', true, 1, 8],
    ['m', true, 3, 0],
    ['c', false, 2, 0],
  ] as const) {
    const old = copy(s)
    const q = A.quote(s, k, chat)
    assert.deepEqual(A.quote(s, k, chat), q)
    assert.deepEqual(copy(s), old)
    const receipt = A.use(s, k, chat, api)
    assert.equal(receipt.serial, serial)
    assert.equal(receipt.benefit, benefit)
    assert.ok(q.minutes >= (chat ? 12 : 3) && q.minutes <= (chat ? 24 : 5))
    assert.equal(s.p.charge, old.p.charge - q.energy)
    assert.equal(s.t, old.t + q.minutes * 60)
    total += benefit
    assert.equal(s.relax, total)
    assert.equal(s.blue, total ? 3 : 6)
    assert.ok(required(s.physio).eyes > required(old.physio).eyes)
    assert.equal(A.status(s, k).used, serial)
    assert.ok(A.valid(copy(s)))
  }
  assert.equal(A.status(s, 'c').kin, 3)
  assert.equal(A.status({ ...s, t: D + 5 * H }, 'm').used, 3)
  assert.equal(A.status({ ...s, t: D + 6 * H }, 'm').used, 0)
  assert.equal(A.quote({ ...s, t: D + 6 * H }, 'm', true).benefit, 30)
  const poor = copy(s)
  poor.p.charge = 1
  assert.match(A.quote(poor, 'm', true).reason, /电量/)
  assert.throws(() => A.use(poor, 'm', true, api), /电量/)
  assert.equal(poor.p.charge, 1)
  const unpaid = copy(s)
  Reflect.set(unpaid.l, 'bill', { arrears: 200 })
  assert.match(A.quote(unpaid, 'm', true).reason, /欠费/)
  const old = A.quote(s, 'm', false)
  try {
    Reflect.set(runtime, 'Disruption', {
      ...Disruption,
      grid: (...args: Parameters<typeof Disruption.grid>) => ({
        ...Disruption.grid(...args),
        signal: 0.53,
        power: 0.9,
      }),
    })
    assert.match(A.status(city(), 'm').reason, /60/)
    reject(city(), 'aiPlan', 'm')
    const weak = A.quote(s, 'm', false)
    assert.equal(weak.reason, '')
    assert.ok(weak.energy > old.energy)
  } finally {
    Reflect.set(runtime, 'Disruption', Disruption)
  }
}
function review() {
  const source = begin(0)
  const start = 20 * H
  const awake = D + 6 * H
  let draws = 0
  const inspect = {
    ...api,
    seedAt: () => {
      draws++
      return 0
    },
  }
  const idle = copy(source)
  idle.t = awake
  assert.equal(A.night(idle, start, inspect), false)
  assert.equal(draws, 0)
  const trial = copy(source)
  A.use(trial, 'm', false, api)
  A.use(trial, 'm', true, api)
  A.use(trial, 'm', false, api)
  trial.t = 18 * H
  assert.equal(A.night(trial, 12 * H, inspect), false)
  assert.equal(draws, 0)
  const tomorrow = copy(trial)
  tomorrow.t += 2 * D
  assert.equal(A.night(tomorrow, D + start, inspect), false)
  assert.equal(draws, 0)
  trial.t = awake
  const spared = copy(trial)
  assert.equal(
    A.night(spared, start, {
      ...inspect,
      seedAt: () => {
        draws++
        return 4294967295
      },
    }),
    false
  )
  assert.equal(A.night(spared, start, inspect), false)
  assert.equal(draws, 1)
  assert.equal(A.night(trial, start, inspect), true)
  assert.equal(A.night(trial, start, inspect), false)
  assert.equal(draws, 2)
  assert.equal(A.status(trial, 'm').active, false)
  assert.equal(A.status(trial, 'm').banned, true)
  assert.equal(A.status(trial, 'm').until, awake)
  assert.match(A.quote(trial, 'm', true).reason, /封/)
  assert.ok(A.valid(copy(trial)))
  const submitted = act(trial, 'aiAppeal', trial.t)
  assert.equal(required(submitted.aiAccount?.mail?.at(-1)).sent, trial.t)
  reject(submitted, 'aiAppeal', trial.t)
  const renewed = act(trial, 'aiPlan', 'm')
  assert.ok(!A.status(renewed, 'm').banned)
  assert.equal(renewed.l.cash, trial.l.cash - 15900)
  assert.equal(A.status(renewed, 'm').until, awake + 30 * D)
  assert.equal(A.night(renewed, start, inspect), false)
  const midnight = copy(source)
  midnight.t = D + H
  A.use(midnight, 'm', false, api)
  midnight.t = awake
  assert.equal(A.night(midnight, D + 2 * H, inspect), true)
  const c = begin(0, 'c')
  A.use(c, 'c', false, api)
  c.t = awake
  assert.equal(A.night(c, start, inspect), false)
  assert.ok(A.status(c, 'c').active)
  const used = copy(source)
  A.use(used, 'm', false, api)
  used.t = 20 * H
  const settle = (s: WorldState) => {
    while (s.t < awake) s = act(s, 'wait', 30)
    return s
  }
  const actual = settle(act(used, 'sleep', 'park'))
  assert.ok(A.status(actual, 'm').banned)
  const replay = settle(act(copy(used), 'sleep', 'park'))
  assert.deepEqual(copy(actual.aiAccount), copy(replay.aiAccount))
  const untouched = settle(act({ ...source, t: 20 * H }, 'sleep', 'park'))
  assert.ok(A.status(settle(copy(used)), 'm').banned)
  assert.ok(A.status(untouched, 'm').active)
  let bans = 0
  const base = { ...used, t: awake }
  for (let seed = 0; seed < 100000; seed++) {
    const v = { ...base, seed, aiAccount: { m: { ...required(base.aiAccount?.m) } }, history: [] }
    if (A.night(v, start, api)) bans++
  }
  assert.ok(bans >= 4600 && bans <= 5400, String(bans))
  console.log('十万组第一夜种子，M 实用后封号次数', bans)
}
function appeals() {
  const start = act(act(act(W.begin(2030), 'opening', 'skip'), 'leave'), 'opening', 'skip')
  const ban = start.t
  reject(start, 'aiAppeal', ban - 1)
  reject({ ...start, phoneOff: true }, 'aiAppeal', ban)
  const old = copy(start)
  delete required(old.aiAccount).mail
  assert.ok(W.validSave(old))
  const sent = act(start, 'aiAppeal', ban)
  assert.deepEqual(act(old, 'aiAppeal', ban), sent)
  assert.deepEqual(sent.l, start.l)
  reject(sent, 'aiAppeal', ban)
  const due = sent.t + 12 * H
  assert.equal(A.replyAt(A.mail(sent)[0]), due)
  const before = act({ ...sent, t: due - 30 * 60 - 1 }, 'wait', 30)
  assert.equal(before.t, due - 1)
  assert.ok(!A.mail(before)[0].delivered)
  const reply = act({ ...sent, t: due - 30 * 60 }, 'wait', 30)
  assert.equal(reply.t, due)
  assert.equal(A.mail(reply)[0].delivered, true)
  assert.ok(A.status(reply, 'm').banned)
  reject(reply, 'aiAppeal', ban)
  const receipts = (s: WorldState) => s.history.filter((e) => e.title === '邮件 · Misanthropic')
  assert.equal(receipts(act(reply, 'wait', 30)).length, 1)
  const off = act({ ...sent, t: due - 60 }, 'handset', 'off')
  assert.equal(receipts(off).length, 0)
  const on = act(off, 'handset', 'on')
  assert.equal(receipts(on).length, 1)
  assert.equal(A.replyAt(A.mail(on)[0]), due)
  const paid = act(sent, 'aiPlan', 'm')
  reject(paid, 'aiAppeal', ban)
  const over = act({ ...paid, t: due - 60 }, 'wait', 30)
  assert.equal(receipts(over).length, 1)
  assert.ok(A.status(over, 'm').active)
  const late = act({ ...start, t: 23 * H }, 'aiAppeal', ban)
  assert.equal(A.replyAt(A.mail(late)[0]), D + 11 * H)
  const after = act({ ...late, t: D + 11 * H - 60 }, 'wait', 30)
  assert.equal(receipts(after).length, 1)
  for (const mail of [
    [],
    [{ at: ban - 1 }],
    [{ at: ban, sent: ban + 1 }],
    [{ at: ban, sent: ban, delivered: true }],
    [{ at: ban, text: 'x' }],
  ]) {
    assert.ok(!W.validSave({ ...start, aiAccount: { ...start.aiAccount, mail } }))
  }
}
appeals()
prices()
requests()
review()
console.log('问津月费、续期、账单与弱网、跨平台闲聊、过夜封禁和存读档均通过')

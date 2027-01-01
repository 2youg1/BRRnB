import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import { act } from '../src/ui-kit.ts'
import assert from 'node:assert/strict'
import { jsonCopy as clone, rawStep, required } from './service.ts'

const { AIAccount } = runtime

const { W } = runtime
function play(s: State, ...action: WorldCommand) {
  const r = W.step(s, ...action)
  assert.equal(r.error, undefined, JSON.stringify(action) + ' ' + r.error)
  const copy = W.restore(clone(r.s))
  assert.ok(W.validSave(copy), JSON.stringify(action))
  assert.deepEqual(clone(copy), clone(r.s))
  return r.s
}
function deny(s: State, ...action: unknown[]) {
  const before = structuredClone(s)
  const r = rawStep(s, ...action)
  assert.ok(r.error, JSON.stringify(action))
  assert.deepEqual(s, before)
  assert.deepEqual(r.s, before)
  assert.deepEqual(r.events, [])
  return r.error
}
function same(s: State, t: State) {
  const value = ({ trail: ignored, ...rest }: State) => clone(rest)
  assert.deepEqual(value(s), value(t))
}
function chapter(s: State, pages: Record<string, string>) {
  const prev = []
  for (const [key, time] of Object.entries(pages)) {
    assert.equal(s.prologue, key)
    assert.equal(W.clock(s.t), time)
    assert.equal(s.mode, 'office')
    assert.ok(!W.coworkers(s).length)
    if (key === 'call' || key === 'reply') {
      assert.equal(AIAccount.status(s, 'm').banned, key === 'reply')
      assert.equal(AIAccount.status(s, 'm').active, key === 'call')
      assert.ok(!W.validSave({ ...s, aiAccount: undefined }))
      if (key === 'call') deny(s, 'aiAppeal', s.t)
      else {
        const sent = play(s, 'aiAppeal', s.t)
        assert.equal(sent.prologue, 'reply')
        assert.equal(sent.t, s.t)
        assert(sent.aiAccount != null)
        assert.deepEqual(sent.aiAccount.mail, [{ at: s.t, sent: s.t }])
        deny(sent, 'aiAppeal', s.t)
        const arrived = play(sent, 'opening', 'reply')
        assert.deepEqual(required(arrived.aiAccount).mail, sent.aiAccount.mail)
        assert.equal(arrived.l.cash, s.l.cash)
      }
    }
    const settled = pages === out
    assert.equal(s.l.cash, settled ? 1000000 : 300000)
    assert.deepEqual(
      s.l.entries.filter((e) => e.id === 'office').map((e) => e.amount),
      settled ? [700000] : []
    )
    deny(s, 'take', 'cup')
    deny(s, 'leave')
    deny(s, 'opening', 'bad')
    prev.push(s)
    s = play(s, 'opening', key)
  }
  for (const page of prev) same(s, play(page, 'opening', 'skip'))
  return s
}

const intro = {
  morning: '08:03',
  commute: '08:05',
  meeting: '08:25',
  agenda: '08:42',
  roster: '08:50',
  result: '08:55',
}
const out = { kick: '10:00', return: '10:02', door: '10:22', locked: '10:23', call: '10:24', reply: '10:25' }
const first = W.begin()
assert.ok(AIAccount.status(first, 'c').active && AIAccount.status(first, 'm').active)
assert.equal(AIAccount.countdown(first), '15:57:00')
const desk = chapter(first, intro)
assert.equal(W.clock(desk.t), '09:00')
assert.equal(W.officeLeft(desk), 60)
assert.equal(desk.travelMinutes, 20)
assert.equal(desk.l.notes, 10000)
assert.equal(desk.l.cash, 1000000)
assert.deepEqual([required(desk.civic).savings, required(desk.civic).months], [3000, 2])
assert.equal(desk.l.entries.filter((e) => e.id === 'office').length, 1)
deny(desk, 'opening', 'skip')
deny(desk, 'take', 'constructor')
assert.ok(!W.validSave({ ...desk, t: desk.t - 60 }))
assert.ok(!W.validSave({ ...desk, items: { bag: true } }))
assert.ok(!W.validSave({ ...desk, prologue: 'morning' }))
const period = Object.values(W.offices).reduce((n, x) => n + x[2], 0)
assert.ok(period >= 180 && period <= 300)
const checked = new Set()
for (const [key, [name, , minutes]] of Object.entries(W.offices)) {
  const packed = play(desk, 'take', key)
  assert.equal(W.officeLeft(packed), 60 - minutes)
  assert.equal(packed.items[key], true)
  assert.equal(Object.keys(packed.items).length, 1)
  assert.equal(deny(packed, 'take', key), name + '已经装好了。')
  const sealed = play(packed, 'leave')
  assert.equal(sealed.prologue, 'kick')
  const car = play(sealed, 'opening', 'skip')
  deny(car, 'take', key)
  deny(car, 'opening', 'skip')
  assert.equal(W.clock(car.t), '10:25')
  assert.equal(car.l.cash, key === 'coin' ? 1000500 : 1000000)
  assert.equal(car.l.entries.filter((e) => e.id === 'office').length, 1)
  assert.equal(car.travelMinutes, 40)
  assert.equal(car.mode, 'city')
  if (['mesh', 'cloth', 'pouch'].includes(key)) assert.equal(required(car.gear)[key], true)
  else if (key === 'slip') assert.equal(required(car.access).addressUntil, 35)
  else if (key === 'coin') {
    assert.equal(car.l.notes, 10500)
    assert.ok(!car.items[key])
  } else if (key === 'meals') assert.equal(car.meals, 2)
  else if (key === 'liner') assert.equal(car.liner, true)
  else if (key === 'heat') assert.equal(car.heat, 2)
  else assert.equal(car.items[key], true)
  if (key === 'flask') assert.equal(required(car.flask).sips, 1)
  if (key === 'curtain') assert.ok(car.curtain)
  if (key === 'food') assert.match(runtime.FirstNight.view(car, 'guide:3', { act }).body, /外袋选「吃面包」/)
  if (key === 'flask') assert.match(runtime.FirstNight.view(car, 'guide:3', { act }).body, /拧开保温壶/)
  if (key === 'heat') assert.match(runtime.FirstNight.view(car, 'guide:7', { act }).body, /泊位 · 自备暖贴/)
  checked.add(key)
}
assert.equal(checked.size, 20)
let lastTrip = play(W.begin(2030), 'opening', 'skip')
for (const key of ['bag', 'jacket', 'cup', 'food', 'coin']) lastTrip = play(lastTrip, 'take', key)
assert.equal(W.officeLeft(lastTrip), 4)
assert.match(
  runtime.Desk.view(lastTrip, { act }, () => ''),
  /来不及再搬了/
)
assert.match(runtime.Desk.drawer(lastTrip, { act }, 'desk')[1], /来不及再搬了/)
let full = desk
for (const key of ['bag', 'tool', 'cup', 'food']) full = play(full, 'take', key)
assert.equal(W.officeLeft(full), 0)
assert.match(deny(full, 'take', 'coin'), /十点就封门/)
assert.equal(deny(full, 'take', 'food'), '红豆面包已经装好了。')
const city = chapter(play(full, 'leave'), out)
assert.equal(city.history.filter((e) => e.title === '三号公寓').length, 1)
assert.equal(city.t, 625 * 60)
const carried = AIAccount.status(city, 'c')
assert.ok(carried.active && !AIAccount.status(city, 'm').active)
assert.equal(carried.until, W.D)
assert.equal(AIAccount.countdown(city), '13:35:00')
assert.equal(AIAccount.countdown({ ...city, t: W.D - 1 }), '00:00:01')
assert.equal(AIAccount.countdown({ ...city, t: W.D }), '')
assert(city.aiAccount != null)
assert(city.aiAccount.m != null)
assert.ok(city.aiAccount.m.banned)
assert.equal(city.aiAccount.m.until, city.t)
deny(city, 'ask', 'm', { text: '你好' })
const newM = play(city, 'aiPlan', 'm')
assert.ok(AIAccount.status(newM, 'm').active)
assert.equal(newM.l.cash, city.l.cash - 15900)
assert.ok(!W.validSave({ ...city, aiAccount: { ...city.aiAccount, m: required(first.aiAccount).m } }))
assert.equal(city.l.cash, full.l.cash)
deny(city, 'aiPlan', 'c')
const expired = { ...city, t: carried.until }
assert.ok(AIAccount.status({ ...city, t: carried.until - 1 }, 'c').active)
assert.ok(!AIAccount.status(expired, 'c').active)
deny(expired, 'ask', 'c', { text: '你好' })
const renewed = play(expired, 'aiPlan', 'c')
assert.equal(renewed.l.cash, city.l.cash - 19900)
assert(renewed.aiAccount != null)
assert(renewed.aiAccount.c != null)
assert.equal(renewed.aiAccount.c.until, expired.t + 30 * W.D)
assert.equal(renewed.aiAccount.c.carried, undefined)
for (const changes of [{ until: carried.until + 1 }, { at: city.t - 60 }, { banned: true }, { carried: false }])
  assert.ok(!W.validSave({ ...city, aiAccount: { ...city.aiAccount, c: { ...city.aiAccount.c, ...changes } } }))
assert.ok(!W.validSave({ ...city, aiAccount: { m: city.aiAccount.c } }))
const ice = W.begin(2030, 'ice')
assert.equal(ice.aiAccount, undefined)
assert.ok(!W.validSave({ ...ice, aiAccount: city.aiAccount }))
assert.equal(city.items.food, true)
deny(city, 'photo')
deny(desk, 'take', 'photo')
const priorDesk = clone(desk)
delete priorDesk.aiAccount
assert.ok(W.validSave(priorDesk))
const resumed = play(play(priorDesk, 'leave'), 'opening', 'skip')
assert.ok(required(resumed.aiAccount?.m).banned && AIAccount.status(resumed, 'c').active)
const retired = W.restore({ ...clone(desk), items: { photo: true }, t: desk.t + 240 })
assert.ok(W.validSave(retired))
assert.ok(!Object.keys(retired.items).length)
const older = play(retired, 'take', 'food')
assert.equal(W.officeLeft(older), 52)
assert.equal(play(older, 'leave').l.cash, 1000000)
const next = play(city, 'eat', 'food')
assert.equal(next.t - city.t, 900)
assert.ok(!next.items.food)

const lists = new Set(),
  firsts = new Set(),
  sizes = new Set()
let contested = 0,
  redirected = 0,
  precise = 0
for (let seed = 0; seed < 512; seed++) {
  const s = { ...desk, seed }
  const initial = W.coworkers(s)
  assert.deepEqual(W.coworkers(clone(s)), initial)
  assert.equal(new Set(initial.map((p) => p.id)).size, initial.length)
  assert.equal(new Set(initial.map((p) => p.key)).size, initial.length)
  assert.ok(initial.length >= 4 && initial.length <= 6)
  assert.ok(
    initial.every((p, i) => p.left > 0 && p.left < 60 && !p.taken && (!i || initial[i - 1].left < p.left))
  )
  assert.ok(initial.every((p) => ['box', 'locker', 'tools'].includes(p.group)))
  lists.add(initial.map((p) => [p.key, p.left, p.id]).join('|'))
  firsts.add(initial[0].key)
  sizes.add(initial.length)
  const lead = initial[0]
  const reserve = W.step(s, 'take', lead.key)
  assert.ok(!reserve.error)
  const diverted = W.coworkers(reserve.s)
  assert.equal(diverted[0].id, lead.id)
  assert.notEqual(diverted[0].key, lead.key)
  redirected++
  const slower = W.step(s, 'take', 'bank').s
  const actual = W.coworkers(slower)
  assert.equal(actual[0].taken, true)
  assert.equal(actual[0].key, lead.key)
  assert.equal(actual[0].left, lead.left - W.offices.bank[2])
  const late = W.step(slower, 'take', lead.key)
  assert.ok(late.error?.includes(lead.name))
  assert.equal(late.s, slower)
  assert.deepEqual(late.events, [])
  contested++
  if (seed < 30) {
    const own = play(slower, 'take', 'heat')
    for (const p of actual.filter((p) => p.taken)) {
      const after = W.coworkers(own).find((r) => r.id === p.id)
      assert(after != null)
      assert.equal(after.key, p.key)
      assert.ok(after.taken)
    }
    const fake = clone(slower)
    fake.items[lead.key] = true
    const office = Object.entries(W.offices).find(([key]) => key === lead.key)
    assert(office)
    fake.t += office[1][2] * 60
    assert.ok(!W.validSave(fake))
  }
  const costed = Object.entries(W.offices).find(([k, entry]) => entry[2] === lead.left && k !== lead.key)?.[0]
  if (costed) {
    const tie = W.step(s, 'take', costed).s
    assert.ok(W.coworkers(tie)[0].taken)
    assert.equal(W.coworkers(tie)[0].left, 0)
    assert.ok(W.step(tie, 'take', lead.key).error)
    precise++
  }
}
assert.equal(firsts.size, 12)
assert.equal(sizes.size, 3)
assert.ok(lists.size > 500 && precise > 100)
const legacy = {
  ...W.create(2031),
  started: 34200,
  t: 35820,
  items: { tool: true, jacket: true, gloves: true },
  locker: 'rear',
}
const old = W.restore(clone(legacy))
assert.ok(W.validSave(old))
assert.deepEqual(W.restore(clone(old)), old)
const sealedOld = play(old, 'leave')
assert.equal(sealedOld.prologue, 'kick')
assert.equal(sealedOld.l.cash, old.l.cash)
assert.deepEqual(sealedOld.items, legacy.items)
console.log(
  checked.size +
    ' items, ' +
    period +
    ' minutes of packing, ' +
    lists.size +
    ' removal orders, ' +
    contested +
    ' contested, ' +
    redirected +
    ' redirected, ' +
    precise +
    ' ties. Legacy progress and skipped scenes agree.'
)

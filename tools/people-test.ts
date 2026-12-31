import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import followRoute from './follow-route.ts'
import { jsonCopy, required, rawStep } from './service.ts'

const { Ledger, Lottery } = runtime

const { W } = runtime
const { Faces, Blocks, Echoes, Shangnanze: city } = runtime
const { all, person } = Faces
const long = all.filter((p) => p.kind === 'long')
const shorts = all.filter((p) => p.kind === 'short')
const tasks = all.filter((p) => p.kind === 'errand')
const start = () => {
  const s = followRoute(W.create(), 'leave').s
  s.schedule = []
  s.items = { cup: true, gloves: true, tool: true }
  return s
}

function act(s: State, ...args: WorldCommand) {
  const r = followRoute(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify([W.when(s.t), s.loc, ...args, r.error]))
  assert.equal(r.s.failure, '')
  return r.s
}

function denied(s: State, ...args: unknown[]) {
  const old = structuredClone(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error, 'unexpected success ' + JSON.stringify(args))
  assert.deepEqual(r.s, old)
  assert.deepEqual(s, old)
  assert.deepEqual(r.events, [])
}

type Face = (typeof all)[number]
function visit(s: State, p: Face, d = 2) {
  const t = (d - 1) * W.D + p.start * W.H
  const at: State = { ...s, t, loc: p.zone, lastMeal: t, lastRest: t, inside: null }
  const floor = Blocks.floor(p)
  if (floor) at.inside = { zone: p.zone, floor: floor.id }
  return at
}

function catalog() {
  assert.deepEqual([long.length, shorts.length, tasks.length], [15, 86, 43])
  assert.equal(new Set(all.map((p) => p.name)).size, 144)
  const repair = all.find((p) => p.name === '丁师傅')
  assert(repair != null)
  assert.equal(repair.zone, Lottery.zone)
  assert.equal(repair.site, Lottery.site)
  assert.equal(Object.keys(Echoes).length, long.length)
  assert.equal(new Set(Object.values(Echoes)).size, 15)
  assert.equal(new Set(long.map((p) => p.relay.to)).size, 15)
  assert.equal(new Set(long.map((p) => required(p.chapters.at(-1)).choices[0].keepsake)).size, 15)
  assert.equal(new Set(tasks.map((p) => p.parcel)).size, 43)
  assert.equal(new Set(shorts.map((p) => p.zone + '-' + p.site)).size, 86)
  assert.equal(new Set(shorts.map((p) => p.title)).size, 86)
  assert.equal(new Set(tasks.map((p) => p.title)).size, 43)
  assert.ok(!JSON.stringify([all, Echoes]).includes('三号公寓'))
  for (const [i, p] of all.entries()) {
    assert.equal(i, p.id)
    assert.ok(city.streets[p.zone][p.site] && p.name && p.role)
    assert.ok(p.start >= 0 && p.start < p.finish && p.finish <= 24)
    if (i < 12) assert.equal(p.zone, i)
    else if (i < 84) assert.equal(p.zone * 6 + p.site, i - 12)
    else if (i < 120)
      assert.ok(p.kind === 'errand' && p.to !== p.zone && city.streets[p.to][p.stop] && p.min > 0 && p.pay > 0)
    else {
      assert.ok(['short', 'long', 'errand'].includes(p.kind))
      assert.equal(p.zone, 12 + Math.floor((i - 120) / 2))
      assert.equal(p.site, i % 2)
    }
    if (p.kind === 'errand') assert.ok(p.to !== p.zone && city.streets[p.to][p.stop] && p.min > 0 && p.pay > 0)
    const s = visit(start(), p)
    const who = person(s, p.id)
    assert(who != null)
    assert.equal(who.reason, '', p.name + ' ' + who.reason)
    assert.equal(who.chapter, 0)
    assert.equal(who.open, true)
    assert(who.scene != null)
    assert.ok(who.scene.choices.length >= 2)
    assert.ok(who.scene.body && who.scene.title)
    assert.equal(required(person({ ...s, t: s.t - 60 }, p.id)).open, false)
    assert.equal(required(person({ ...s, t: s.t + (p.finish - p.start) * W.H }, p.id)).open, false)
    assert.equal(required(person({ ...s, t: s.t + (p.finish - p.start) * W.H - 60 }, p.id)).open, true)
    assert.ok(required(person({ ...s, loc: (p.zone + 1) % W.zones.length }, p.id)).reason)
  }
  for (let z = 0; z < 12; z++) assert.equal(tasks.filter((p) => p.zone === z).length, 3)
}

function choose(s: State, p: Face, k: number) {
  const { scene, chapter, reason } = required(person(s, p.id))
  assert(scene)
  assert.equal(reason, '', p.name + ' ' + reason)
  const c = scene.choices[k]
  assert.ok(c.label && c.reply && Number.isInteger(c.min) && c.min >= 0)
  const next = act(s, 'meet', `${p.id}`, `${k}`)
  assert.equal(next.t - s.t, c.min * 60)
  assert.equal(next.l.cash, s.l.cash - (c.cost || 0) * 100)
  const entry = required(next.faces)[p.id][chapter]
  assert.equal(entry.index, k)
  assert.equal(entry.at, next.t)
  assert.equal(entry.reply, c.reply)
  if (c.effect === 'meal') assert.equal(next.meals, s.meals + 1)
  if (c.effect === 'work') assert.equal(next.effort, s.effort + c.min)
  if (c.effect === 'warm') assert.ok(next.warmUntil >= next.t + W.H)
  if (c.effect === 'rest') assert.ok(next.relax >= 30)
  return next
}

function chapters() {
  for (const p of long) {
    assert.equal(p.place, city.streets[p.zone][p.site])
    assert.equal(p.chapters.length, 4)
    assert.equal(p.chapters[0].days, 0)
    assert.ok(p.chapters.reduce((n, c) => n + c.days, 0) >= 14)
    assert.ok(p.relay.reply && p.id !== p.relay.to && Echoes[p.id])
    let d = 2
    let s = visit(start(), p, d)
    for (const [i, c] of p.chapters.entries()) {
      assert.equal(c.choices.length, i === 3 ? 2 : 3)
      assert.ok(!required(c.choices.at(-1)).cost && !required(c.choices.at(-1)).needs)
      if (i) {
        assert.equal(new Set(c.body).size, 3)
        assert.equal(required(person(s, p.id)).next, d + c.days)
        d += c.days
        denied(visit(s, p, d - 1), 'meet', p.id, 0)
        s = visit(s, p, d)
      }
      for (const [k, answer] of c.choices.entries()) {
        if (answer.needs) denied({ ...s, items: {} }, 'meet', p.id, k)
        if (answer.cost) denied({ ...s, l: Ledger.create() }, 'meet', p.id, k)
        const branch = choose(s, p, k)
        const who = person(branch, p.id)
        if (i < 3) {
          assert(who != null)
          assert.equal(required(who.scene).body, p.chapters[i + 1].body[k])
          assert.ok(who.reason)
        } else {
          assert.equal(required(who).scene, null)
          assert.equal(required(who).keepsake, answer.keepsake || '')
          denied(branch, 'meet', p.id, 0)
          if (!answer.keepsake) denied(branch, 'pass', p.id)
        }
      }
      s = choose(s, p, 0)
    }
    denied(s, 'pass', p.id)
    const recipient = all[p.relay.to]
    assert(recipient.kind === 'long')
    const at = visit(jsonCopy(s), recipient, d + 1)
    assert.deepEqual(required(person(at, recipient.id)).relays, [p.id])
    if (Blocks.floor(recipient)) denied({ ...at, inside: null }, 'pass', p.id)
    denied({ ...at, loaded: true }, 'pass', p.id)
    denied({ ...at, t: at.t + (recipient.finish - recipient.start) * W.H }, 'pass', p.id)
    for (const completed of [false, true]) {
      const state = structuredClone(at)
      if (completed)
        required(state.faces)[recipient.id] = recipient.chapters.map((c, i) => ({
          index: 1,
          at: i * W.D,
          reply: c.choices[1].reply,
        }))
      const after = act(state, 'pass', `${p.id}`)
      assert.equal(after.sent[p.id], at.t + 600)
      assert.equal(required(after.history.at(-1)).text, p.relay.reply)
      assert.equal(required(person(after, p.id)).keepsake, '')
      assert.deepEqual(required(person(after, recipient.id)).relays, [])
      assert.deepEqual(required(after.faces)[recipient.id], required(state.faces)[recipient.id])
      denied(after, 'pass', p.id)
    }
  }
}

function encounters() {
  for (const p of shorts) {
    const s = visit(start(), p)
    assert.equal(p.choices.length, 2)
    assert.ok(!p.choices[1].cost)
    for (const i of [0, 1]) {
      const next = choose(s, p, i)
      assert.equal(required(person(next, p.id)).scene, null)
      denied(next, 'meet', p.id, 1 - i)
    }
  }
}

function errands() {
  for (const p of tasks) {
    const s = visit(start(), p)
    const no = choose(s, p, 1)
    assert.equal(no.t - s.t, 180)
    assert.equal(required(no.faces)[p.id][0].status, 'declined')
    assert.ok(!no.parcel)
    denied(no, 'meet', p.id, 0)
    denied(no, 'drop', p.id)
    const yes = choose(s, p, 0)
    const end = yes.t + 3 * W.D
    assert.equal(yes.t - s.t, 600)
    assert.deepEqual(yes.parcel, { id: p.id, until: end })
    assert.equal(required(yes.faces)[p.id][0].status, 'carrying')
    denied(yes, 'drop', p.id)
    const ready = {
      ...yes,
      inside: null,
      loc: p.to,
      t: end - p.min * 60,
      lastMeal: end - W.H,
      lastRest: end - W.H,
    }
    denied({ ...ready, loaded: true }, 'drop', p.id)
    denied({ ...ready, t: ready.t + 60 }, 'drop', p.id)
    const next = act(ready, 'drop', `${p.id}`)
    assert.equal(next.t, end)
    assert.equal(next.workMinutes, p.min)
    assert.deepEqual(next.workDays, [])
    assert.equal(next.parcel, null)
    assert.equal(required(next.faces)[p.id][0].status, 'done')
    assert.equal(next.l.cash, s.l.cash + p.pay * 100)
    assert.equal(required(next.l.entries.at(-1)).kind, 'wage')
    assert.equal(next.l.pending.length, 0)
    assert.equal(required(next.history.at(-1)).text, p.reply)
    denied(next, 'drop', p.id)
    const expired = act({ ...ready, t: end - 600 }, 'wait', 30)
    assert.equal(expired.parcel, null)
    assert.equal(required(expired.faces)[p.id][0].status, 'expired')
    assert.equal(expired.l.cash, s.l.cash)
    denied(expired, 'drop', p.id)
  }
  const [one, two] = tasks
  const first = choose(visit(start(), one), one, 0)
  const together = visit(first, two, 3)
  denied(together, 'meet', two.id, 0)
  const no = choose(together, two, 1)
  assert.deepEqual(no.parcel, first.parcel)
  const trip = act(first, 'travel', one.to)
  const early = act(trip, 'drop', one.id)
  assert.equal(early.l.cash, trip.l.cash + one.pay * 100)
  const paid = structuredClone(trip)
  assert.ok(Ledger.borrow(paid.l, 'test', 10000, paid.t))
  const repaid = act(paid, 'drop', one.id)
  assert.equal(repaid.l.cash, paid.l.cash + one.pay * 75)
  assert.equal(repaid.l.debt, paid.l.debt - one.pay * 25)
}

function doors() {
  for (const p of all) {
    const f = Blocks.floor(p)
    if (!f) continue
    const outside = { ...visit(start(), p), inside: null }
    assert.equal(Blocks.hubs[p.zone].site, p.site)
    assert.ok(required(person(outside, p.id)).reason.includes(f.name))
    denied(outside, 'meet', p.id, 1)
    const arrived = act(outside, 'floor', f.id)
    assert.equal(Blocks.here(arrived, p.zone), f.id)
    choose(arrived, p, 1)
  }
}

function outer() {
  const load = (s: State) => {
    const copy = jsonCopy(s)
    assert.ok(W.validSave(copy))
    return copy
  }
  const source = act(W.create(2030, 'easy'), 'leave')
  const previous = {
    ...source,
    faces: { 0: [{ at: source.t, index: 1, reply: '旧档的谈话' }] },
    sent: { 11: source.t },
  }
  assert.deepEqual(person(load(previous), 0), person(previous, 0))
  assert.equal(Echoes[11].includes('模型窗'), true)
  for (const p of all.slice(120)) {
    if (p.kind === 'short') continue
    let s = act(source, 'travel', p.zone)
    if (W.minute(s) < p.start * 60) s = act(s, 'wait', 180)
    const legacy = load({ ...s, faces: { [p.id]: [{ at: s.t, index: 1, reply: '上次见面的回答' }] } })
    const resumed = person(legacy, p.id)
    if (p.kind === 'long') {
      assert(resumed != null)
      assert.equal(required(resumed.scene).body, p.chapters[1].body[1])
      assert.equal(
        p.chapters.reduce((n, c) => n + c.days, 0),
        16
      )
    } else {
      assert.equal(required(resumed).scene, null)
      denied(legacy, 'drop', p.id)
      denied(legacy, 'meet', p.id, 0)
    }
    s = load(choose(s, p, 0))
    if (p.kind === 'errand') {
      const there = load(act(s, 'travel', p.to))
      const done = load(act(there, 'drop', p.id))
      assert.equal(required(done.faces)[p.id][0].status, 'done')
      assert.equal(done.l.cash, there.l.cash + p.pay * 100)
      denied(done, 'drop', p.id)
    }
  }
}

function safeguards() {
  const s = visit(start(), long[0])
  for (const id of [-1, all.length, 1.2, undefined, null, '', NaN]) {
    denied(s, 'meet', id, 1)
    denied(s, 'meet', 0, id)
  }
  denied({ ...s, loaded: true }, 'meet', 0, 1)
  denied({ ...s, loc: 1 }, 'meet', 0, 1)
  const p = all.find((p) => p.kind === 'errand' && p.finish === 24)
  assert(p)
  denied({ ...visit(s, p), t: W.end - 60 }, 'meet', p.id, 0)
  const old = structuredClone(s)
  for (const p of all) person(s, p.id)
  assert.deepEqual(s, old)
}

catalog()
chapters()
encounters()
doors()
errands()
outer()
safeguards()
console.log('144 residents, 60 chapters, 15 gifts, 86 encounters and 43 errands passed.')

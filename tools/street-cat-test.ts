import { required } from './service.ts'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import { through } from './follow-route.ts'
import * as retailService from './retail-service.ts'
import { rawStep } from './service.ts'
import type { WorldState as State, WorldCommand as Command } from '../src/core'
const { CatStories, Places } = runtime
const { W, Slot } = runtime
const { StreetCat: Cat, Provisions: P, Grocer } = runtime
const { H, D } = W
const copy = structuredClone
const template = W.step(W.create(2030), 'leave').s
function at(t = 58 * H, loc = 0): State {
  return { ...copy(template), t, loc, lastMeal: t, lastRest: t, schedule: [], pressureTable: [] }
}
function saved(s: State) {
  const r = Slot.read(Slot.exportText(s, true))
  assert.ok(r.state, r.reason)
  assert.deepEqual(r.state.cat, s.cat)
  return r.state
}
function go(s: State, ...args: Command) {
  const before = copy(s)
  const r = retailService.play(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ': ' + r.error)
  assert.deepEqual(s, before)
  assert.ok(W.validSave(r.s), JSON.stringify(r.s.cat))
  return r.s
}
function refuse(s: State, ...args: unknown[]) {
  const before = copy(s)
  const r = rawStep(s, ...args)
  assert.ok(r.error)
  assert.doesNotMatch(r.error, /TypeError|Cannot |undefined|not a function/)
  assert.deepEqual(r.events, [])
  assert.equal(r.s, s)
  assert.deepEqual(s, before)
}
function home(s: State) {
  assert.ok(Cat.home(s))
  return s
}
const adopt = (s = at()) => home(go(s, 'cat', 'adopt'))
function sighting() {
  const tending = go(at(2 * D - 120, 2), 'bar', 'take')
  assert.equal(Cat.street(tending), -1)
  assert.equal(tending.cat, undefined)
  const off = go(saved(tending), 'bar', 'quit')
  assert.ok(off.cat != null)
  assert.equal(off.cat.at, off.t)
  assert.equal(Cat.street(off), 2)
  const before = at(2 * D - 60)
  assert.equal(Cat.street(before), -1)
  refuse(before, 'cat', 'adopt')
  const day3 = go(before, 'wait', 30)
  assert.ok(day3.cat != null)
  assert.equal(day3.cat.zone, 0)
  assert.equal(Cat.street(saved(day3)), 0)
  const onRoad = go(day3, 'travel', 2)
  refuse(onRoad, 'cat', 'adopt')
  refuse(onRoad, 'drive', 'on')
  const away = through(go, onRoad)
  assert.equal(away.loc, 2)
  assert.equal(Cat.street(away), 0)
  refuse(away, 'cat', 'adopt')
  const again = through(go, go(away, 'travel', 0))
  assert.equal(again.loc, 0)
  assert.equal(required(adopt(again).cat).zone, 0)
  const old = saved(at(3 * D + 8 * H, 4))
  assert.equal(old.cat, undefined)
  assert.equal(Cat.street(old), 4)
  const declined = saved(go(old, 'cat', 'decline'))
  assert.ok(declined.cat != null)
  assert.equal(declined.cat.phase, 'declined')
  assert.equal(declined.l.cash, old.l.cash)
  assert.equal(declined.t - old.t, 5 * 60)
  refuse(declined, 'cat', 'adopt')
  assert.equal(required(saved(adopt(at(4 * D - 60))).cat).phase, 'home')
  const missed = go(at(4 * D - 60), 'wait', 30)
  refuse(missed, 'cat', 'adopt')
  for (const s of [at(4 * D), W.create(2030, 'ice')]) {
    assert.equal(Cat.street(s), -1)
    refuse(s, 'cat', 'adopt')
  }
  const cat = saved(adopt(old))
  refuse(cat, 'cat', 'adopt')
  refuse(cat, 'cat', 'decline')
  for (const key of [null, 'constructor', '__proto__', ['blink'], 'reply2', 'right']) refuse(cat, 'cat', key)
  for (const entry of [
    { phase: 'else' },
    { zone: -1 },
    { health: 90 },
    { warmth: -1 },
    { trust: 101 },
    { peak: 1 },
    { chill: 11 },
    { fed: cat.t + 1 },
    { visited: 0 },
    { choices: [0, 1] },
    { goals: 1 },
    { phase: 'dead', ended: cat.t },
    { phase: 'gone', ended: cat.t },
  ]) {
    const bad = { ...cat, cat: { ...cat.cat, ...entry } }
    assert.equal(W.validSave(bad), false)
  }
}
function food() {
  const s = adopt()
  refuse(s, 'cat', 'feed')
  refuse(s, 'cat', 'can')
  refuse(s, 'cat', 'vet')
  refuse(s, 'cat', 'blink')
  for (const [id, action] of [
    ['d89', 'feed'],
    ['d90', 'can'],
  ]) {
    assert.ok(Grocer.quote(s, 'shop', id)?.stock)
    const items = { [id]: 1 }
    const q = Grocer.basket(s, 'shop', items)
    const bought = saved(go(s, 'grocer', 'shop', { items }))
    assert.equal(s.l.cash - bought.l.cash, q.total * 100)
    assert.equal(P.qty(bought, id), 1)
    refuse(bought, 'ration', id, 'eat')
    const fed = saved(go(bought, 'cat', action))
    assert.equal(fed.t - bought.t, 8 * 60)
    assert.equal(P.qty(fed, id), 0)
    assert.equal(fed.lastMeal, bought.lastMeal)
    assert.ok(!Cat.hungry(home(fed)))
    P.receive(fed, required(P.item(id)), 1)
    refuse(fed, 'cat', action)
  }
}
function hospital() {
  const places = Places.directions(at(), '附近的宠物医院在哪里？')
  assert.ok(places != null)
  assert.ok(places.places != null)
  assert.deepEqual(places.places.sort(), ['vet-2', 'vet-4'])
  const opening = adopt(at(2 * D + 8 * H - 20 * 60, 2))
  const poor = copy(opening)
  poor.l.cash = 9599
  refuse(poor, 'cat', 'vet')
  refuse(adopt(at(2 * D + 8 * H - 21 * 60, 2)), 'cat', 'vet')
  const late = adopt(at(2 * D + 19 * H - 5 * 60, 2))
  refuse({ ...late, t: late.t + 1 }, 'cat', 'vet')
  const done = saved(go(late, 'cat', 'vet'))
  assert.equal(done.t, 2 * D + 20 * H)
  assert.ok(Cat.home(done))
  assert.ok(done.cat.treated && done.cat.health > late.cat.health)
  assert.equal(required(done.l.entries.find((e) => e.label.includes('清创'))).amount, -9600)
  const night = adopt(at(3 * D + H, 4))
  assert.ok(Cat.home(night))
  night.cat.health = 0
  const treated = saved(go(night, 'cat', 'vet'))
  assert.ok(Cat.home(treated))
  assert.ok(treated.cat.health > 0)
  assert.equal(treated.t - night.t, H)
  assert.equal(required(treated.l.entries.find((e) => e.label.includes('急诊'))).amount, -20800)
  assert.equal(required(Cat.vet(treated)).price, 80)
  const review = go(treated, 'cat', 'vet')
  assert.ok(Cat.home(review))
  assert.ok(review.cat.health > treated.cat.health)
  review.cat.health = 99
  refuse(review, 'cat', 'vet')
}
function friendship() {
  const s = adopt()
  P.receive(s, required(P.item('d89')), 1)
  const fed = go(s, 'cat', 'feed')
  assert.ok(Cat.home(fed))
  fed.blue = 6
  const angry = go(fed, 'cat', 'chin')
  assert.ok(Cat.home(angry) && Cat.hissing(angry) && angry.cat.trust < fed.cat.trust)
  refuse(angry, 'cat', 'blink')
  const signal = required(Cat.signal(fed).id)
  const happy = go(fed, 'cat', signal)
  assert.ok(Cat.home(happy) && happy.blue < fed.blue && happy.cat.trust > fed.cat.trust)
  assert.equal(happy.brightAt, happy.t)
  assert.deepEqual(go(saved(fed), 'cat', signal).cat, happy.cat)
  const rested = go(happy, 'wait', 360)
  assert.ok(Cat.signal(home(rested)).id)
  const start = go(fed, 'cat', 'reply0')
  refuse(start, 'cat', 'reply1')
  assert.deepEqual(home(saved(start)).cat.choices, [0])
  const stories = new Set()
  for (const key of ['reply0', 'reply1']) {
    let state: State = adopt(at(58 * H, 2))
    state = go(state, 'cat', 'vet')
    const dates = [1, 2, 3, 4, 6, 8, 11, 15, 20, 26, 33, 42, 54, 67, 82]
    assert.equal(dates.length, CatStories.count)
    for (const [i, day] of dates.entries()) {
      const t = (day + 1) * D + 12 * H
      if (i && day > dates[i - 1] + 1) assert.equal(Cat.episode({ ...state, t: t - D }), null)
      Object.assign(state, { t, lastMeal: t, lastRest: t })
      Object.assign(required(state.cat), { warmth: 65, trust: 95, peak: 95, fed: t })
      const scene = Cat.episode(state)
      assert.ok(scene != null)
      stories.add(scene.title)
      if (i === 5) assert.equal(required(scene).body.includes('苹果箱'), key === 'reply0')
      const result = saved(go(state, 'cat', key))
      assert.equal(required(result.history.at(-1)).text, scene.choices[Number(key.at(-1))].reply)
      assert.equal(Cat.episode(result), null)
      state = result
    }
    const match = Cat.match(state)
    for (let i = 0; i < 3; i++) {
      const scored = saved(go(state, 'cat', ['left', 'middle', 'right'][i]))
      assert.ok(Cat.home(scored))
      assert.equal(scored.cat.matches, 1)
      assert.ok(match != null)
      assert.equal(scored.cat.goals, Number(i === match.target))
      refuse(scored, 'cat', 'left')
    }
    assert.ok(Cat.home(state))
    state.cat.matches = 3
    state.cat.matchAt = state.t - D
    const lanes = ['左', '中', '右']
    const tease = new Set()
    for (let i = 0; i < 12; i++) {
      state.t += D
      assert.ok(Cat.home(state))
      state.cat.fed = state.t
      const shot = Cat.match(state)
      assert.ok(shot != null)
      const tail = lanes.indexOf(required(shot.hint.match(/尾巴横在(.)路/))[1])
      const moved = shot.hint.includes('尾巴也')
      tease.add(moved)
      assert.equal(shot.target === tail, moved)
    }
    assert.equal(tease.size, 2)
  }
  assert.equal(stories.size, 15)
}
function hunger() {
  const s = adopt()
  const waiting = saved(go(s, 'wait', 360))
  assert.ok(Cat.restless(waiting))
  assert.ok(s.cat != null)
  assert.equal(Cat.deadline(waiting), s.cat.adopted + 12 * H)
  const late = { ...waiting, t: Cat.deadline(waiting) - 60 }
  const gone = saved(go(late, 'wait', 30))
  assert.ok(gone.cat != null)
  assert.equal(gone.cat.phase, 'gone')
  assert.equal(gone.cat.ended, late.t + 60)
  assert.ok(gone.blue > waiting.blue)
  refuse(gone, 'cat', 'adopt')
  refuse(gone, 'cat', 'nest')
  P.receive(late, required(P.item('d89')), 1)
  const fed = saved(go(late, 'cat', 'feed'))
  assert.ok(Cat.home(fed))
  assert.equal(Cat.deadline(fed), late.t + 36 * H)
  const next = { ...fed, t: Cat.deadline(fed) - 60, lastRest: fed.t, lastMeal: fed.t }
  assert.equal(required(go(next, 'wait', 30).cat).phase, 'gone')
  assert.deepEqual(go(waiting, 'wait', 360).cat, go(go(waiting, 'wait', 180), 'wait', 180).cat)
}
function frost() {
  const s = adopt()
  const t = 1503 * H + 1200
  Object.assign(s, { t, lastMeal: t, lastRest: t, warmUntil: t + 12 * H, items: { jacket: true } })
  Object.assign(s.cat, { fed: t, health: 84, treated: true, warmth: 8 })
  refuse(s, 'cat', 'heat')
  const cold = saved(go(s, 'wait', 180))
  assert.ok(Cat.home(cold))
  assert.ok(cold.cat.chill === 3 && cold.cat.health < s.cat.health)
  const admitted = saved(go({ ...cold, loc: 4 }, 'cat', 'vet'))
  assert.ok(Cat.home(admitted))
  assert.equal(admitted.cat.chill, 0)
  assert.equal(required(admitted.l.entries.find((e) => e.label.includes('急诊'))).amount, -20800)
  const dead = saved(go(cold, 'wait', 180))
  assert.ok(dead.cat != null)
  assert.equal(dead.cat.phase, 'dead')
  assert.equal(dead.cat.ended, 1509 * H)
  assert.deepEqual(go(s, 'wait', 360).cat, dead.cat)
  refuse(dead, 'cat', 'vet')
  refuse(dead, 'cat', 'nest')
  const warmer = go(cold, 'cat', 'nest')
  assert.ok(Cat.home(warmer))
  assert.equal(warmer.cat.chill, 0)
  assert.ok(Cat.home(go(warmer, 'wait', 180)))
  refuse(warmer, 'cat', 'nest')
  cold.heat = 1
  const pad = go(cold, 'cat', 'heat')
  assert.equal(pad.heat, 0)
  assert.ok(Cat.home(go(pad, 'wait', 180)))
  assert.ok(Cat.heated(home(pad)))
  refuse(pad, 'cat', 'heat')
}
sighting()
food()
hospital()
friendship()
hunger()
frost()
console.log(
  'Street cat · adoption, rescue, stores, clinics, trust, 15 stories, paper ball, starvation, cold and restored outcomes passed'
)

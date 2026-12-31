import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import assert from 'node:assert/strict'
import ride from './follow-route.ts'
import * as retailService from './retail-service.ts'
import { jsonCopy as copy, required } from './service.ts'

const { Metabolism, Moisture } = runtime

const { W } = runtime
const { Pantry: P, Supply } = runtime
const { D, H } = W
const ui = {
  row: (id: string, ...cells: string[]) => id + cells.join(' '),
  line: (a: string, b: string) => a + b,
  note: (x: string) => x,
  label: (x: string) => x,
}
const api = { ...W, note: (s: State, title: string, text: string) => s.history.push({ at: s.t, title, text }) }
function setup() {
  const s = { ...W.create(2030, 'ice'), loc: 5, meals: 0, started: 0 }
  delete s.pantry
  return s
}

function step(s: State, ...args: WorldCommand) {
  const r = retailService.play(s, ...args)
  assert.equal(r.error, undefined, JSON.stringify(args) + ' · ' + r.error)
  assert.ok(P.valid(r.s))
  return r.s
}
function denied(s: State, ...args: WorldCommand) {
  const before = structuredClone(s)
  const r = W.step(s, ...args)
  assert.ok(r.error)
  assert.doesNotMatch(r.error, /not a function|undefined|Cannot read/)
  assert.deepEqual(s, before)
  assert.deepEqual(r.s, before)
}

function expiry() {
  const legacy = { ...setup(), meals: 14 }
  const before = structuredClone(legacy)
  assert.equal(P.countAt(legacy, legacy.t + 7 * D), 14)
  assert.ok(P.valid(legacy))
  assert.match(P.summary(legacy), /14 份/)
  P.view(legacy, ui)
  assert.deepEqual(legacy, before)
  const s = setup()
  const first = P.add(s, 2)
  assert.equal(first.printed - s.t, 9 * D)
  s.loc = 1
  s.t += H
  const short = P.add(s, 2)
  assert.ok([1, 2, 3].includes((short.until - s.t) / D))
  const remote = P.add(s, 2, 'online')
  assert.equal(remote.printed - s.t, 9 * D)
  const states = new Set()
  for (let i = 0; i < 3; i++) {
    const port = { ...setup(), loc: 1, t: i * D }
    const note = P.tag(port)
    const days = P.add(port, 2).printed / D - i
    assert.ok(note.includes(String(days)))
    states.add(days)
  }
  assert.equal(states.size, 3)
  assert.ok(P.consume(s))
  assert.ok(P.valid(s))
  s.eaten.push({ at: s.t, label: '便当' })
  P.meal(s, '便当')
  assert.equal(required(s.eaten.at(-1)).batch, short.id)
  assert.equal(s.meals, 5)
  assert.equal(required(s.pantry).lots[0].qty, 1)
  assert.ok(P.valid(s))
  const malformed = copy(s)
  required(malformed.pantry).lots[1].id = short.id
  assert.equal(P.valid(malformed), false)
  for (const [key, value] of Object.entries({
    until: s.t - 1,
    printed: short.printed + 1,
    qty: 0,
    key: 'toString',
    born: s.t + 1,
  })) {
    const bad = copy(s)
    Object.assign(required(bad.pantry).lots[0], { [key]: value })
    assert.equal(P.valid(bad), false, key)
  }
  assert.equal(P.valid({ ...s, meals: 6 }), false)
  assert.equal(P.valid({ ...s, pantry: { ...required(s.pantry), served: { at: s.t, id: 9999 } } }), false)
  s.t = short.until - 8 * H
  P.tick(s, api)
  const same = structuredClone(s)
  P.tick(s, api)
  assert.deepEqual(s, same)
  assert.equal(s.history.filter((e) => e.title === '食袋里的日期').length, 1)
  s.t = short.until
  P.expire(s, api)
  assert.equal(s.meals, 4)
  assert(s.pantry != null)
  assert.equal(s.pantry.waste, 1)
  assert.equal(s.pantry.lots[0].id, first.id)
  assert.ok(P.valid(s))
  s.t = remote.printed
  assert.equal(P.consume(s), false)
  P.expire(s, api)
  assert.equal(s.meals, 0)
  assert.equal(s.pantry.waste, 5)
  assert.ok(P.valid(s))
}

function batches() {
  const s = setup()
  let acquired = 0,
    opened = 0,
    lastId = 0
  for (let h = 0; h < 30 * 24; h++) {
    if (h % 19 === 0 || h % 47 === 0) {
      s.loc = h % 19 === 0 ? 1 : 5
      const n = h % 19 === 0 ? 3 : 2
      const lot = P.add(s, n)
      assert.equal(lot.id, ++lastId)
      acquired += n
    }
    if (h % 11 === 0 && s.meals) {
      const due = Math.min(...required(s.pantry).lots.map((x) => x.until))
      const expected = Math.min(
        ...required(s.pantry)
          .lots.filter((x) => x.until === due)
          .map((x) => x.id)
      )
      assert.ok(P.consume(s))
      s.eaten.push({ at: s.t, label: '便当' })
      P.meal(s, '便当')
      assert.equal(required(s.eaten.at(-1)).batch, expected)
      opened++
    }
    const prediction = P.countAt(s, s.t + H)
    const frozen = copy(s)
    for (const x of [s, frozen]) {
      x.t += H
      Moisture.tick(x, api)
      P.tick(x, api)
    }
    assert.ok(s.meals >= prediction)
    assert.deepEqual(s.pantry, frozen.pantry)
    assert(s.pantry != null)
    assert.equal(opened + s.meals + s.pantry.waste, acquired)
    assert.ok(P.valid(s))
  }
  assert.ok(required(s.pantry).waste > 0 && opened > 0 && lastId > 30)
}

function storage(mode: string) {
  const s = setup()
  P.add(s, 14)
  if (mode.includes('walk')) runtime.Garage.ensure(s).type = 'none'
  required(s.pantry).bag = mode.includes('bag')
  required(s.pantry).box = mode.includes('box')
  const prediction = P.countAt(s, s.t + 7 * D)
  for (let n = 0; n < 168; n++) {
    s.t += H
    Moisture.tick(s, api)
    P.tick(s, api)
    assert.ok(P.valid(s))
  }
  assert.ok(s.meals >= prediction)
  const last = required(s.pantry).lots[0]
  return {
    mode,
    remaining: s.meals,
    waste: required(s.pantry).waste,
    left: last ? Math.round((last.until - s.t) / 60) : 0,
  }
}

function meals(schedule: (d: number, h: number) => string | null | undefined) {
  const s = setup()
  s.t = s.started = 0
  s.blue = 1
  const log = []
  for (let n = 1; n <= 14 * 24; n++) {
    s.t = n * H
    const day = Math.floor(n / 24)
    const hour = n % 24
    Metabolism.advance(s, H)
    const label = schedule(day, hour)
    if (label) {
      Metabolism.ingest(s, label)
      s.eaten.push({ at: s.t, label })
      P.meal(s, label)
    }
    P.tick(s, api)
    if (hour === 6) log.push({ strain: required(s.pantry).strain, blue: s.blue, recovery: P.recovery(s) })
  }
  const health = P.nutrition(s)
  assert.equal(P.valid(s), true)
  return { health, log, blue: s.blue }
}

function nutrition() {
  const menu: Record<number, string> = { 8: '便当', 12: '热汤面', 18: '蒸蛋与茄子饭' }
  const balanced = (_d: number, h: number) => menu[h]
  const plain = (_d: number, h: number) => ([8, 12, 18].includes(h) ? '热汤面' : null)
  const enough = meals(balanced)
  const repeat = meals(plain)
  const change = meals((d, h) => (d < 7 ? plain(d, h) : balanced(d, h)))
  assert.deepEqual(enough.health.seen, [5, 5, 5])
  assert.deepEqual(repeat.health.missing, ['鱼肉蛋豆', '蔬菜水果'])
  const same = meals((d, h) => ([8, 12, 18].includes(h) ? '咖喱鸡排饭' : null))
  assert.ok(same.health.plain && same.blue > enough.blue)
  assert.ok(!repeat.health.plain && repeat.blue > enough.blue)
  assert.equal(repeat.log[1].strain, 0)
  assert.ok(required(repeat.log.at(-1)).recovery < required(enough.log.at(-1)).recovery)
  assert.ok(required(repeat.log.at(-1)).recovery >= 0.84)
  assert.equal(required(change.log.at(-1)).strain, 0)
  assert.equal(change.blue, enough.blue)
  assert.equal(required(meals(() => null).log.at(-1)).strain, 0)
}

function shop() {
  let s = step(W.create(2030), 'leave')
  const trip = ride(s, 'travel', 5)
  assert.equal(trip.error, undefined)
  s = trip.s
  assert.equal(s.loc, 5)
  assert.ok(!s.journey)
  const original = structuredClone(s)
  assert.match(P.counter(s, ui), /pantry:buy:egg/)
  assert.deepEqual(s, original)
  denied(s, 'pantry', 'buy', 'meal')
  denied(s, 'pantry', 'eat', 'egg')
  const quoted = Supply.quote(s, 'egg', 4),
    cash = s.l.cash
  s = step(s, 'pantry', 'buy', 'egg')
  assert.equal(s.l.cash, cash - quoted.price * 100)
  assert.equal(Supply.quote(s, 'egg', 4).stock, quoted.stock - 1)
  assert.ok(W.validSave(copy(s)))
  denied(s, 'pantry', 'plate', 'egg')
  s = step(s, 'buy', 'meals')
  assert.equal(s.meals, 2)
  assert.match(P.view(s, ui), /pantry:plate:egg/)
  const previous = s.t
  s = step(s, 'pantry', 'plate', 'egg')
  assert.equal(s.t - previous, 15 * 60)
  assert.equal(s.meals, 1)
  assert.equal(required(s.eaten.at(-1)).label, '便当')
  assert.ok(required(required(s.eaten.at(-1)).batch) > 0)
  assert(s.pantry != null)
  assert.ok(required(s.pantry.snacks.at(-1)).batch > 0)
  assert.equal(s.pantry.lots.length, 1)
  denied(s, 'pantry', 'plate', 'egg')
  s = step(s, 'pantry', 'buy', 'fruit')
  const last = s.lastMeal
  s = step(s, 'pantry', 'eat', 'fruit')
  assert.equal(s.lastMeal, last)
  assert.equal(s.meals, 1)
  assert.equal(P.nutrition(s).seen[2], 1)
  s = step(s, 'care', 'meal')
  assert.equal(s.meals, 0)
  assert.ok(required(required(s.eaten.at(-1)).batch) > 0)
  s = step(s, 'pantry', 'bag')
  s = step(s, 'pantry', 'box')
  denied(s, 'pantry', 'bag')
  denied(s, 'pantry', 'box')
  assert.ok(required(s.pantry).bag && required(s.pantry).box)
  const empty = copy(s)
  const amount = Supply.quote(empty, 'fruit', 5).stock
  if (amount) Supply.remove(empty, 'fruit', empty.loc, amount)
  denied(empty, 'pantry', 'buy', 'fruit')
  denied({ ...s, l: { ...s.l, cash: 0 } }, 'pantry', 'buy', 'veg')
  s = step(s, 'pantry', 'buy', 'veg')
  assert(s.pantry != null)
  const soon = s.pantry.lots.find((x) => x.key === 'veg')
  required(soon).until = s.t + 120
  s = step(s, 'wait', 30)
  assert.equal(required(s.pantry).waste, 1)
  assert.ok(W.validSave(copy(s)))
  denied(s, 'pantry', 'eat', 'veg')
}

expiry()
batches()
nutrition()
const stores = ['van', 'bag', 'box', 'bag+box', 'walk', 'walk+bag'].map(storage)
assert.equal(stores[0].remaining, 14)
assert.ok(stores[1].left > stores[0].left && stores[2].left > stores[0].left)
assert.ok(stores[3].left > stores[1].left)
assert.equal(stores[4].waste, 14)
console.table(stores)
shop()
console.log('pantry: expiry, storage, food groups, recovery, supply and consumption passed')

import { required, jsonCopy as clone } from './service.ts'
import { runtime } from './game.ts'
import { dine } from './play-service.ts'
import assert from 'node:assert/strict'
import complete from './play-work.ts'
import * as useWaterpostService from './waterpost-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Bench, Frost, Hydration, Ledger, Metabolism, Supply, Tasks } = runtime

const Exposure = runtime.Exposure

const { W } = runtime
const H = 3600
function fresh() {
  const sample: Pick<
    State,
    | 'mode'
    | 't'
    | 'lastMeal'
    | 'lastRest'
    | 'empty'
    | 'cold'
    | 'rest'
    | 'heat'
    | 'meals'
    | 'items'
    | 'history'
    | 'failure'
    | 'eaten'
  > & { l: Pick<State['l'], 'cash'> } = {
    mode: 'city',
    t: 0,
    l: { cash: 900 },
    lastMeal: 0,
    lastRest: 0,
    empty: 0,
    cold: 1,
    rest: -1,
    heat: 2,
    meals: 0,
    items: {},
    history: [],
    eaten: [],
    failure: '',
  }
  return sample as State
}
const api = {
  temperature: () => -20,
  forecast: () => ({ storm: true }),
  note: (s: State, title: string, text: string) => s.history.push({ at: s.t, title, text }),
  pleasant: (s: State) => {
    s.brightAt = s.t
  },
  assert: (ok: unknown, reason: string) => assert.ok(ok, reason),
  pay: (s: State, title: string, cost: number) => {
    assert.ok(s.l.cash >= 100 * cost)
    s.l.cash -= 100 * cost
  },
  eat: (s: State, label: string) => {
    Metabolism.ingest(s, label)
    Reflect.set(s.eaten, s.eaten.length, label)
  },
  advance: (s: State, min: number) => {
    const target = s.t + min * 60
    while (s.t < target) {
      const start = s.t
      s.t = Math.min(target, (Math.floor(s.t / H) + 1) * H)
      Metabolism.advance(s, s.t - start)
      Exposure.tick(s, api)
    }
  },
}
const care = (s: State, option: string) => assert.equal(Exposure.act(s, 'care', option, null, api), true)
const ui = {
  note: (t: string) => t,
  label: (t: string) => t,
  row: (id: string, t: string, detail?: string, fee?: string) => [id, t, detail, fee].join(' '),
}

assert.equal(Exposure, runtime.Exposure)
assert.equal(Exposure.warning(fresh()), '')
const outdoor = Object.assign(fresh(), { labor: 'outside', inside: { zone: 1, floor: 0 } })
const sheltered = { ...fresh(), labor: 'inside' }
const driver = { ...fresh(), labor: 'drive' }
const coat = { ...clone(outdoor), items: { jacket: true } }
const waiting = fresh()
for (const s of [outdoor, sheltered, driver, coat, waiting]) api.advance(s, 6 * 60)
assert.ok(
  required(outdoor.thirst) > required(sheltered.thirst) &&
    required(sheltered.thirst) > required(driver.thirst) &&
    required(driver.thirst) > required(waiting.thirst)
)
assert.ok(
  required(outdoor.hydration).gap > required(sheltered.hydration).gap &&
    required(sheltered.hydration).gap > required(driver.hydration).gap &&
    required(driver.hydration).gap > required(waiting.hydration).gap
)
assert.ok(
  required(outdoor.chill) > required(coat.chill) &&
    required(coat.chill) > required(waiting.chill) &&
    required(waiting.chill) > required(driver.chill)
)
assert.equal(required(sheltered.chill), 0)
assert.match(Exposure.warning(outdoor), /冷/)
assert.equal(Exposure.warning(coat), '')
assert.match(Exposure.status(coat), /冷/)
const split = Object.assign(fresh(), { labor: 'outside', inside: { zone: 1, floor: 0 } })
for (let i = 0; i < 24; i++) api.advance(split, 15)
Exposure.tick(split, api)
assert.deepEqual(split, outdoor)
const unchanged = clone(split)
Exposure.tick(split, api)
Metabolism.advance(split, H)
assert.deepEqual(split, unchanged)
const room = Object.assign(fresh(), { inside: { zone: 1, floor: 0 }, chill: 90 })
api.advance(room, 60)
assert.ok(!Exposure.warning(room) && room.chill < 90)
const sleeper = { ...fresh(), asleep: true, chill: 90 }
api.advance(sleeper, 600)
assert.equal(sleeper.chill, 0)
assert.equal(sleeper.cold, 1)
assert.equal(sleeper.heat, 2)
assert.deepEqual(sleeper.history, [])
const extended = clone(outdoor)
api.advance(extended, 5 * 60)
assert.match(extended.failure, /寒意/)
assert.match(Exposure.warning(extended), /嗓子干/)
assert.ok(required(extended.thirst) <= 100 && required(extended.chill) <= 100)
const dryShift = { ...clone(outdoor), thirst: 100 }
assert.ok(!dryShift.failure && !Frost.canShelter(dryShift))
const replay = clone(dryShift)
for (const s of [dryShift, replay]) {
  care(s, 'water')
  care(s, 'warm')
  assert.equal(Exposure.warning(s), '')
  assert.equal(s.t, 6 * H + 45 * 60)
  assert.equal(s.labor, 'outside')
  assert.equal(s.cold, 1)
  assert.equal(s.l.cash, 900)
}
assert.deepEqual(dryShift, replay)
const pause = Object.assign(fresh(), {
  t: 30 * H,
  thirst: 100,
  chill: 100,
  l: { cash: 0 },
  items: { cup: true },
  shift: { zone: 0 },
})
const before = clone(pause)
assert.match(Exposure.status(pause), /饿.*冷.*嗓子干.*眼皮/)
assert.doesNotMatch(Exposure.warning(pause), /眼皮/)
assert.match(Exposure.view(pause, ui), /care:aid/)
assert.deepEqual(pause, before)
assert.equal(Reflect.apply(Exposure.act, null, [pause, 'wait', null, null, api]), false)
assert.throws(() => care(pause, 'meal'))
assert.throws(() => care(pause, 'bread'))
assert.throws(() => care(pause, 'snack'))
assert.throws(() => care(pause, 'other'))
assert.deepEqual(pause, before)
care(pause, 'aid')
assert.throws(() => care(pause, 'aid'))
assert.deepEqual(pause.eaten, ['红豆面包'])
assert.ok(pause.thirst > 65 && pause.thirst < 80)
assert.equal(required(Metabolism.chart(pause).at(-1)).water, 330 + required(Metabolism.profile('红豆面包')).water)
care(pause, 'warm')
care(pause, 'rest')
assert.equal(Exposure.warning(pause), '')
assert.equal(pause.t, 30 * H + 140 * 60)
assert.equal(pause.lastRest, 0)
assert.equal(pause.rest, -1)
assert.deepEqual(pause.shift, { zone: 0 })
api.advance(pause, 6 * 60)
assert.match(Exposure.status(pause), /眼皮/)
const supplies = { ...fresh(), meals: 1, items: { food: true, cup: true }, thirst: 90 }
care(supplies, 'water')
assert.equal(supplies.t, 5 * 60)
for (const option of ['bread', 'meal', 'snack']) {
  assert.ok(Exposure.view(supplies, ui).includes('care:' + option))
  care(supplies, option)
  assert.throws(() => care(supplies, option))
}
assert.equal(supplies.l.cash, 0)
assert.equal(supplies.meals, 0)
assert.equal(supplies.items.food, undefined)
assert.deepEqual(supplies.eaten, ['红豆面包', '便当', '红豆面包'])

function refill() {
  const s = {
    ...fresh(),
    thirst: 92,
    items: { cup: true, flask: true },
    flask: { sips: 2, filled: 0, apple: true },
  }
  assert.match(Exposure.view(s, ui), /330 mL/)
  assert.match(Exposure.view(s, ui), /275 mL/)
  care(s, 'water')
  care(s, 'sip')
  assert.equal(s.flask.sips, 1)
  assert.equal(s.brightAt, s.t)
  assert.equal(required(Metabolism.chart(s).at(-1)).water, 605)
  care(s, 'water')
  const before = clone(s)
  assert.match(Exposure.view(s, ui), /缓一阵/)
  for (const action of ['water', 'sip']) {
    assert.throws(() => care(s, action), /缓一阵/)
    assert.deepEqual(s, before)
  }
  api.advance(s, 60)
  care(s, 'sip')
  assert.equal(s.flask.sips, 0)
  assert.equal(required(Metabolism.chart(s).at(-1)).water, 1210)
  assert.ok(Hydration.valid(s))
}
refill()

function climate() {
  const counts = [0, 0, 0]
  for (const seed of [2030, 7, 21, 2024, 12345, 3100, 3101, 3102, 3103, 3104]) {
    for (let day = 0; day < 100; day++) {
      const t = day * W.D + 6 * H
      for (const [i, role] of ['outside', 'outside', 'inside'].entries()) {
        const s = { ...fresh(), t, seed, lastMeal: t, lastRest: t, labor: role, items: { jacket: i === 1 } }
        for (let k = 0; k < 6; k++) {
          s.t += H
          Exposure.tick(s, W)
          if (Exposure.warning(s) || Frost.canShelter(s)) break
        }
        if (Exposure.warning(s) || Frost.canShelter(s)) counts[i]++
        assert.equal(s.failure, '')
      }
    }
  }
  assert.ok(counts[0] > counts[1] && counts[2] === 0)
  console.log(
    '1000 six-hour shifts per setting. Stops after exposure outside, outside with coat, indoors:',
    counts
  )
}
climate()
console.log('Care, indoor recovery, labor, zero-cash fallback, sleep and split-time replay passed.')

function integrated() {
  const step = (state: State, ...args: Command) => {
    const result = useWaterpostService.play(state, ...args)
    assert.equal(result.error, undefined, JSON.stringify([W.when(state.t), ...args, result.error]))
    assert.equal(result.s.failure, '')
    return result.s
  }
  const city = step(W.create(2030), 'leave')
  const elapsed = step(city, 'wait', 180)
  const split = step(step(step(clone(city), 'wait', 60), 'wait', 60), 'wait', 60)
  assert.ok(
    required(elapsed.thirst) >= required(city.thirst) + 15 &&
      required(elapsed.thirst) < required(city.thirst) + 15.01
  )
  assert.equal(split.thirst, elapsed.thirst)
  assert.equal(split.chill, elapsed.chill)
  const snack = step(elapsed, 'care', 'snack')
  const bin = Supply.quote(elapsed, 'meals', 9)
  assert.equal(snack.l.cash, elapsed.l.cash - bin.price * 100)
  assert.equal(Supply.quote(snack, 'meals', 9).stock, bin.stock - 1)
  assert.equal(snack.t, elapsed.t + 20 * 60)
  assert.equal(required(snack.eaten.at(-1)).label, '红豆面包')
  assert.ok(
    required(snack.thirst) > required(elapsed.thirst) - 4 && required(snack.thirst) < required(elapsed.thirst)
  )
  const thirsty = { ...city, thirst: 100 }
  const ate = dine(thirsty)
  assert.ok(required(ate.thirst) > 70 && required(ate.thirst) < 90)
  const hungry = { ...clone(city), thirst: 99, chill: 100, lastMeal: city.t - 24 * H, lastRest: city.t - 30 * H }
  assert.ok(
    Ledger.post(hungry.l, 'empty-pocket', '日常开销', -hungry.l.cash, hungry.t, -required(hungry.l.notes), 'mix')
  )
  const relieved = step(step(step(hungry, 'care', 'aid'), 'care', 'warm'), 'care', 'rest')
  assert.equal(relieved.l.cash, 0)
  assert.equal(relieved.t, hungry.t + 140 * 60)
  assert.equal(Exposure.warning(relieved), '')
  const noMore = W.step(relieved, 'care', 'aid')
  assert.ok(noMore.error)
  assert.deepEqual(noMore.s, relieved)
  const lock = required(W.orders(thirsty).find((j) => j.type === 'lock' && !j.pro))
  const reserved = step(thirsty, 'reserve', lock.id)
  const locked = W.step(reserved, 'load')
  assert.match(required(locked.error), /嗓子干/)
  assert.deepEqual(locked.s, reserved)
  const loaded = step(step(reserved, 'care', 'water'), 'load')
  assert.equal(loaded.l.cash, reserved.l.cash - lock.cost * 100)
  assert.equal(loaded.loaded, true)
  const answer = (s: State) =>
    required(s.bench).task.items.findIndex((_, i) => required(Tasks.grade(required(s.bench).task, i)).ok)
  const recover = (state: State, reason: RegExp, option: string, minutes: number) => {
    const before = structuredClone(state)
    assert.match(Exposure.warning(state), reason)
    const stopped = W.step(state, 'task', answer(state))
    assert.match(required(stopped.error), reason)
    assert.deepEqual(stopped.events, [])
    assert.deepEqual(stopped.s, before)
    assert.deepEqual(state, before)
    const paused = step(clone(state), 'care', option)
    assert.equal(paused.t, state.t + minutes * 60)
    assert.equal(paused.workMinutes, state.workMinutes)
    assert.deepEqual(paused.bench, clone(state.bench))
    assert.deepEqual(paused.shift, clone(state.shift))
    assert.equal(Exposure.warning(paused), '')
    const result = complete(paused, 'task', answer(paused))
    assert.equal(result.error, undefined)
    assert.equal(result.s.bench, null)
    return result.s
  }
  const first = step({ ...city, thirst: 70 }, 'clockin', 0)
  assert.equal(first.t, city.t)
  const half = step(first, 'task', answer(first))
  assert.equal(half.bench, null)
  assert.equal(half.workMinutes, 120)
  assert.equal(Exposure.warning(half), '')
  const second = step(half, 'clockout', 0)
  const dry = step(second, 'task', answer(second))
  assert.equal(required(dry.bench).step, 1)
  const retired = step(dry, 'retire')
  assert.equal(retired.bench, null)
  assert.equal(retired.shift, null)
  assert.equal(retired.l.cash, city.l.cash)
  assert.equal(retired.workDays.length, 0)
  const paid = recover(dry, /嗓子干/, 'water', 10)
  assert.equal(paid.shift, null)
  assert.equal(paid.punches.length, 1)
  assert.equal(paid.l.cash, city.l.cash + paid.punches[0].gross * 100)
  assert.equal(paid.t - city.t, (paid.workMinutes + 10) * 60)
  const duplicate = W.step(paid, 'task', 0)
  assert.ok(duplicate.error)
  assert.equal(duplicate.s.l.cash, paid.l.cash)
  const ice = { ...W.create(2030, 'ice'), loc: 6, chill: 80 }
  const outside = step(ice, 'clockin', 6)
  assert.equal(Bench.environment(required(outside.bench)), 'outside')
  const cold = step(outside, 'task', answer(outside))
  const safe = recover(cold, /冷/, 'warm', 35)
  const finish = step(safe, 'clockout', 0)
  const critical = step(finish, 'task', answer(finish))
  assert.ok(Frost.canShelter(critical))
  assert.match(Frost.alert(critical), /打晃|没了实感/)
  const abandoned = complete(clone(critical), 'task', answer(critical))
  assert.match(required(abandoned.error), /手指冷/)
  assert.deepEqual(abandoned.s, critical)
  assert.ok(critical.bench)
  assert.equal(W.bills(abandoned.s), W.bills(ice))
  const sheltered = step(clone(critical), 'care', 'shelter')
  assert.deepEqual(sheltered.bench, critical.bench)
  assert.equal(sheltered.workMinutes, critical.workMinutes)
  assert.ok(!Frost.canShelter(sheltered))
  const delivery = complete(sheltered, 'task', answer(sheltered))
  assert.equal(delivery.error, undefined)
  assert.ok(W.bills(delivery.s) > W.bills(ice))
  assert.equal(delivery.s.t - ice.t, (delivery.s.workMinutes + 35 + Frost.shelterTime) * 60)
  const pack = recover({ ...first, lastMeal: first.t - 24 * H, meals: 1 }, /饿/, 'meal', 15)
  assert.equal(pack.meals, 0)
  const sleepy = { ...first, lastRest: first.t - 30 * H }
  assert.match(Exposure.status(sleepy), /眼皮/)
  assert.equal(Exposure.warning(sleepy), '')
  const awake = step(sleepy, 'task', answer(sleepy))
  assert.equal(awake.lastRest, first.t - 30 * H)
  console.log(
    'World integration passed for all work warnings, mid-shift recovery, immediate and deferred pay, and retirement.'
  )
}
integrated()

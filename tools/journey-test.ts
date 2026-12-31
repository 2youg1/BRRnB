import { required } from './service.ts'
import { jsonCopy, restored } from './service.ts'
import { runtime } from './game.ts'
import { transact } from './motors-service.ts'
import { through } from './follow-route.ts'
import assert from 'node:assert/strict'
import * as useForecourtService from './forecourt-service.ts'
import * as useDockService from './dock-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { W } = runtime
const { Journey, Atlas, AtlasArt, Tasks } = runtime
const join = (...args: (number | string | undefined)[]) => args.join(' ')
const ui = { line: join, row: join, fee: join, note: join, primary: join, act: join }
function next(old: State, ...args: Command) {
  const result = useForecourtService.step(old, ...args)
  assert.equal(
    result.error,
    undefined,
    args.map((v) => (typeof v === 'object' ? JSON.stringify(v) : v)).join(' ') + ' ' + result.error
  )
  const { s } = result
  const before = structuredClone(s)
  Journey.prepare(old, s, args)
  assert.deepEqual(s, before)
  return s
}
function render(s: State, key: 'view' | 'curb' | 'loaded' | 'freight') {
  const before = structuredClone(s)
  const html = Journey[key](s, ui)
  assert.deepEqual(s, before)
  assert.equal(html, Journey[key](s, ui))
  assert.doesNotMatch(html, /NaN|undefined|Infinity/)
  assert.match(html, s.transitShift ? /class="ts-scene ts-stop".+canvas/ : /class="ra-film"/)
  return html
}
const start = next(W.create(2030, 'easy'), 'leave')
const ice = W.create(2030, 'ice')
for (const base of [start, ice]) {
  for (const i of W.zones.keys())
    for (const j of W.zones.keys()) {
      const line = Atlas.route(base, i, j)
      assert.deepEqual(line[0], AtlasArt.places[i])
      assert.deepEqual(line.at(-1), AtlasArt.places[j])
    }
  for (const z of W.zones.keys()) {
    if (z === base.loc) continue
    const moving = next(base, 'travel', z)
    const view = render(moving, 'view')
    assert.match(view, /dc-pullout/)
    assert.match(view, /ra-chart/)
    assert.doesNotMatch(view, /drive:on/)
    assert.match(view, /drive:lmirror/)
    assert.ok(W.step(moving, 'drive', 'on').error)

    assert.ok(view.includes(W.zones[z][0]))
    if (W.forecast(base).storm) assert.match(view, /dc-rain/)
    const saved = jsonCopy(moving)
    assert.ok(W.validSave(saved))
    const restored = render(saved, 'view')
    assert.doesNotMatch(restored, /dc-pullout/)
    const arrived = through(next, moving)
    const r = W.road(base, base.loc, z)
    assert.equal(arrived.loc, z)
    assert.equal(arrived.t, base.t + r.min * 60)
    assert.equal(arrived.l.cash, base.l.cash - r.fee * 100)
    assert.match(render(arrived, 'curb'), /ra-arrive/)
    assert.deepEqual(through(next, saved), arrived)
  }
}
const trip = next(start, 'travel', 9)
function roadside() {
  const j = trip.journey
  const arrival = trip.t + required(j).left * 60
  const scout = runtime.Parking.scout(trip, required(j).to, arrival)
  assert.ok(scout.text)
  const visible = render(trip, 'view')
  assert.ok(visible.includes(required(j).via) && visible.includes(scout.text))
  assert.ok(visible.includes(W.clock(arrival) + ' 到'))
  assert.doesNotMatch(visible, /体感\s*-?\d/)
  try {
    Object.assign(runtime, {
      W: {
        ...W,
        weather(s: State, at: number, z: number) {
          assert.ok(at !== arrival || z !== required(j).to, '途中不读取抵达时的目的地气象')
          return W.weather(s, at, z)
        },
      },
    })
    assert.equal(render(trip, 'view'), visible)
  } finally {
    Object.assign(runtime, { W })
  }
  const stuck = structuredClone(trip)
  required(stuck.frost).load = 61
  stuck.packUntil = stuck.t + 13 * 60
  assert.ok(W.validSave(stuck))
  const shoulder = render(stuck, 'view')
  assert.match(shoulder, /手脚僵得不听使唤/)
  assert.match(shoulder, /drive:park 靠边等一阵 .*暖具还热着.*30 分钟/)
  assert.doesNotMatch(shoulder, /drive:on|drive:heat|分钟后取暖包用尽|13 分钟/)
  assert.equal(render({ ...stuck, packUntil: stuck.t + 17 * 60 }, 'view'), shoulder)
  assert.ok(W.step(stuck, 'drive', 'on').error)
  const waited = next(stuck, 'drive', 'park')
  assert.equal(waited.t, stuck.t + 30 * 60)
  assert.ok(required(waited.packUntil) <= waited.t)
  assert.ok(W.validSave(waited))
  assert.deepEqual(next(restored(jsonCopy(stuck)), 'drive', 'park'), waited)
}
roadside()
const due = structuredClone(start)
assert.ok(runtime.Ledger.earn(due.l, 'road-transfer', '复检工资', 25850, trip.t + 60))
const onTime = through(next, next(due, 'travel', 9))
assert.match(render(onTime, 'curb'), /途中 · 复检工资.+\+¥258\.50/)
assert.doesNotMatch(render(through(next, trip), 'curb'), /ra-ledger/)
const rest = next(trip, 'drive', 'stop')
assert.equal(rest.t - trip.t, 1800)
assert.match(render(rest, 'view'), /ra-rest/)
assert.doesNotMatch(render(rest, 'view'), /drive:stop/)
assert.ok(W.step(rest, 'drive', 'stop').error)
const back = through(next, rest, true)
assert.equal(back.loc, start.loc)
assert.match(render(back, 'curb'), /已折返/)
const sold = transact(next(start, 'garage', 'review', 'sell'), 'sell', undefined, next)
const bus = next(sold, 'travel', 2)
assert.match(render(bus, 'view'), /公交站/)
assert.doesNotMatch(render(bus, 'view'), /方向盘摸着冰凉|体感\s*-?\d/)
assert.doesNotMatch(render(bus, 'view'), /货厢/)
assert.ok(W.step(bus, 'drive', 'on').error)
assert.doesNotMatch(render(through(next, bus), 'curb'), /货厢/)
const job = required(W.orders(start).find((j) => j.count && j.from === start.loc && !j.pro))
const loaded = useDockService.finish(next(next(start, 'reserve', job.id), 'load'), next)
const cargo = new RegExp('已装' + job.count + '笼')
assert.match(render(loaded, 'loaded'), /ra-load/)
assert.match(render(loaded, 'loaded'), cargo)
let work = next(loaded, 'deliver')
while (work.bench) {
  const { step, task } = work.bench
  const film = render(work, 'freight')
  assert.equal(film.includes('dc-pullout'), step === 0)
  assert.match(film, cargo)
  work = through(next, work)
  work = next(
    work,
    'task',
    task.items.findIndex((_, i) => required(Tasks.grade(task, i)).ok)
  )
}
work = useDockService.finish(work, next)
assert.equal(work.loc, job.to)
assert.equal(work.loaded, false)
assert.match(render(work, 'curb'), /ra-unload/)
assert.match(render(work, 'curb'), /已装0笼/)
assert.equal(work.t - loaded.t, W.haulMinutes(loaded, job) * 60)
assert.equal(Journey.loaded(work), '')
assert.equal(Journey.freight(work), '')
console.log('行程画面校验通过。覆盖 24 区路网、常规和冻雨天气、歇脚折返、公交、装货接单、分段送货与签收。')

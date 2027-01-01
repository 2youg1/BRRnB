import type { WorldState as State, WorldCommand } from '../src/core'
import { runtime } from './game.ts'
import { dine } from './play-service.ts'
import assert from 'node:assert/strict'
import { jsonCopy as copy, required, restored } from './service.ts'

const { Metabolism, Palate, Tasks } = runtime

const P = runtime.Physiology
const H = 3600
function fresh(): State {
  const s: State = {
    ...runtime.W.create(2030),
    t: 6 * H,
    mode: 'city',
    lastRest: 6 * H,
    rest: 1,
    lastMeal: 6 * H,
    history: [],
    blue: 0,
    thirst: 0,
    empty: 0,
    chill: 0,
    cold: 0,
    strain: 0,
    items: {},
    l: runtime.Ledger.create(0),
  }
  Reflect.deleteProperty(s, 'failure')
  return s
}

const winter = {
  ...runtime.W.weather(runtime.W.create(2030)),
  temp: -10,
  feel: -15,
  wind: 4,
  gust: 6,
  rh: 65,
  precip: 0,
  visibility: 10,
  sky: '多云',
}
const rain = {
  ...winter,
  temp: -18,
  feel: -26,
  wind: 11,
  gust: 18,
  rh: 95,
  precip: 2,
  visibility: 0.8,
  sky: '冻雨',
}
function fixture(w = winter) {
  const api = {
    weather: () => w,
    tired: () => assert.fail('整点更新不可递归查询疲劳'),
    pay: () => assert.fail('不应额外扣款'),
    note: (s: State, title: string, text: string) => s.history.push({ at: s.t, title, text }),
    assert: (ok: unknown, text: string) => assert.ok(ok, text),
    advance(s: State, minutes: number) {
      const end = s.t + minutes * 60
      while (s.t < end) {
        s.t = Math.min(end, (Math.floor(s.t / H) + 1) * H)
        P.tick(s, api)
      }
    },
  }
  return api
}
const api = fixture()
const severe = fixture(rain)
function run(s: State, hours: number, asleep = false, labor: string | null = null, env = api) {
  s.asleep = asleep
  if (labor) s.labor = labor
  else delete s.labor
  for (let i = 0; i < hours; i++) {
    env.advance(s, 60)
    if (asleep) s.lastRest = s.t
    if (!asleep && s.t - s.lastMeal >= 6 * H) s.lastMeal = s.t
    assert.ok(P.valid(s))
  }
  delete s.labor
  delete s.asleep
  return s
}

const start = fresh()
const original = copy(start)
for (const [tier, count] of [7, 7, 17, 17].entries()) {
  const rows = P.observe(start, tier, api)
  assert.equal(rows.length, count)
  assert.equal(new Set(rows.map((r) => r.name)).size, count)
  for (const row of rows) {
    assert.ok(Number.isInteger(row.level) && row.level >= 0 && row.level <= 4)
    assert.ok(row.reading.length && row.detail.length)
    assert.ok(!('value' in row))
    if (tier < 2) assert.ok(!('score' in row))
    else if (row.name === '饥饿') assert.match(row.detail, /距上顿饭 \d+\.\d 小时/)
    else assert.ok(Number.isFinite(row.score))
  }
  assert.equal(P.environment(start, tier, api).length, [2, 2, 5, 5][tier])
  assert.equal(P.environment(start, tier, severe).length, 5)
  const fog = P.environment(start, tier, fixture({ ...winter, rh: 100, precip: 0 }))
  const damp = fog.find((r) => r.name === '街面潮湿')
  assert(damp != null)
  assert.equal(damp.level, 4)
  assert.doesNotMatch(damp.reading + damp.detail, /雨雪不断|雨雪还在落/)
}
assert.equal(P.valid(start), true)
assert.ok(!P.tired(start) && !P.exhausted(start))
assert.deepEqual(start, original)
const partial = fresh()
api.advance(partial, 30)
assert.ok(!copy(partial).physio)
api.advance(partial, 30)
assert.deepEqual(partial, run(fresh(), 1))
const unchanged = copy(partial)
P.tick(partial, api)
assert.deepEqual(partial, unchanged)
assert.equal(P.valid({ ...partial, physio: { ...required(partial.physio), debt: 200 } }), false)
assert.equal(
  P.valid({ ...partial, physio: { ...required(partial.physio), sleep: Array<number>(25).fill(1) } }),
  false
)
assert.equal(P.valid({ ...partial, physio: { ...required(partial.physio), frames: ['error'] } }), false)

const awake = run(fresh(), 8)
assert(awake.physio != null)
const first = awake.physio.pressure
run(awake, 8)
assert.ok(awake.physio.pressure - first < first - 12)
assert.ok(Math.abs(awake.physio.pressure - (100 - 88 * Math.exp(-16 / 18.2))) < 1e-8)
const bedtime = awake.physio.pressure
run(awake, 8, true)
assert.ok(Math.abs(awake.physio.pressure - bedtime * Math.exp(-8 / 4.2)) < 1e-8)
const early = P.fatigue({ ...awake, t: 28 * H })
const late = P.fatigue({ ...awake, t: 40 * H })
assert.equal(early.pressure, late.pressure)
assert.ok(early.sleepy > late.sleepy)

const brief = run(fresh(), 18, false, 'inside')
const load = P.fatigue(brief)
P.care(brief, 'tend', 'stretch', null, api)
const masked = P.fatigue(brief)
assert.ok(masked.mask > load.mask && masked.sleepy < load.sleepy)
for (const key of ['pressure', 'fatigue', 'reserve', 'debt'] as const) assert.equal(masked[key], load[key])
assert.ok(P.tired(brief) && P.workDelay(brief) > 0)
run(brief, 3)
assert.ok(P.fatigue(brief).mask < masked.mask / 3)
const beforeBreak = P.fatigue(brief)
brief.pauseUntil = brief.t + 6 * H
assert.ok(P.fatigue(brief).sleepy < beforeBreak.sleepy)
assert.equal(P.fatigue(brief).debt, beforeBreak.debt)

const outdoor = run(fresh(), 8, false, 'outside', severe)
const covered = run({ ...fresh(), inside: { zone: 1, floor: 0 } }, 8, false, null, severe)
const driver = run(fresh(), 8, false, 'drive', severe)
const asleep = run(fresh(), 8, true, null, severe)
for (const s of [covered, driver, asleep]) assert.equal(required(s.physio).wet, 0)
assert.ok(required(outdoor.physio).wet >= 85 && P.sleepDelay(outdoor) > 0)
assert(driver.physio != null)
assert.ok(driver.physio.stiff > required(covered.physio).stiff)
assert.ok(driver.physio.eyes > required(run(fresh(), 8, false, 'drive').physio).eyes)
assert.match(P.environment(covered, 0, severe)[0].detail, /室内/)
const stormRows = P.observe(outdoor, 2, severe)
assert.ok(stormRows.some((r) => r.detail.includes('六小时前加重')))
for (const row of stormRows)
  assert.deepEqual(
    row.history,
    required(outdoor.physio).frames.map((x) => +x[P.observe(start, 2, api).findIndex((r) => r.name === row.name)])
  )
for (const tier of [0, 1]) assert.ok(!P.observe(outdoor, tier, severe).some((row) => 'history' in row))
assert.ok(P.observe(outdoor, 0, severe).some((r) => r.name === '衣物潮湿' && r.level === 4))
const all = { ...outdoor, blue: 8, empty: 42, cold: 4, strain: 360, thirst: 94, chill: 95, lastMeal: 0 }
for (const key of ['drift', 'debt', 'repeat', 'eyes', 'quiet', 'grit', 'stiff'])
  Object.assign(required(all.physio), { [key]: 95 })
for (const row of P.observe(all, 2, severe).filter((r) => r.level >= 3)) {
  for (const tier of [0, 1])
    assert.ok(P.observe(all, tier, severe).some((r) => r.name === row.name && r.level === row.level))
}
function access(s: State, env: typeof api) {
  const old = copy(s)
  const advice =
    /互助餐|可以|试试|会加重|至少|货运估计|露天工位|下一班|下一觉|补足睡眠|接水|看一眼风向|提神|供暖|门厅里能|天亮前/
  for (const tier of [0, 1, 2, 3]) {
    const body = P.observe(s, tier, env)
    const street = P.environment(s, tier, env)
    const rows = body.concat(street)
    assert.ok(rows.every((r) => r.reading && r.detail && !/undefined|NaN/.test(r.reading + r.detail)))
    if (tier < 3) for (const row of rows) assert.doesNotMatch(row.reading + row.detail, advice, row.name)
    if (tier < 2) {
      for (const row of rows) {
        assert.ok(!('value' in row) && !('history' in row))
        assert.doesNotMatch(row.reading + row.detail, /\d|趋势|六小时前|再熬|再挨冻/)
      }
    } else {
      assert.ok(street.every((r) => r.value))
      for (const r of body) {
        assert.ok(!('value' in r))
        if (r.name === '饥饿') assert.match(r.detail, /距上顿饭 \d+\.\d 小时/)
        else assert.ok(Number.isFinite(r.score))
      }
      assert.ok(body.every((r) => Array.isArray(r.history)))
    }
  }
  assert.deepEqual(copy(s), old)
}
access(start, api)
access(all, severe)
access(covered, severe)
assert.notEqual(
  required(P.observe(start, 0, api).find((r) => r.name === '饥饿')).detail,
  required(P.observe(all, 0, severe).find((r) => r.name === '饥饿')).detail
)
assert.match(required(P.observe(all, 3, severe).find((r) => r.name === '疲劳')).detail, /货运估计/)
assert.match(required(P.environment(all, 3, severe).find((r) => r.name === '阵风')).detail, /工位/)
assert.match(required(P.environment(all, 2, severe).find((r) => r.name === '阵风')?.value), /18 米/)
assert.doesNotMatch(
  P.observe(start, 3, api)
    .map((r) => r.detail)
    .join(''),
  /互助餐|货运估计|下一班/
)
const saved = copy(all)
const ui = P.buttons(all, {
  row: (id: string, name: string, effect: string, cost: string) => id + name + effect + cost,
})
assert.equal((ui.match(/tend:/g) || []).length, 5)
for (const [id, key, min] of [
  ['dry', 'wet', 35],
  ['rinse', 'grit', 15],
  ['stretch', 'stiff', 15],
  ['look', 'eyes', 10],
  ['talk', 'quiet', 20],
] as const) {
  const trial = Object.assign(copy(all), { labor: 'outside', shift: { zone: 1 }, bench: { step: 1 } })
  assert.match(ui, new RegExp('tend:' + id))
  assert.ok(P.care(trial, 'tend', id, null, api))
  assert.ok(required(trial.physio)[key] < required(saved.physio)[key])
  assert.equal(trial.labor, 'outside')
  assert.equal(trial.t - all.t, min * 60)
  assert.equal(trial.l.cash, 0)
  assert.deepEqual(trial.bench, { step: 1 })
}
assert.throws(() => P.care(all, 'tend', 'unknown', null, api))
assert.equal(Reflect.apply(P.care, P, [all, 'wait', null, null, api]), false)
assert.deepEqual(saved, all)
assert.deepEqual(run(all, 8, true), run(saved, 8, true))

const menu = fresh()
for (let i = 0; i < 18; i++) {
  Metabolism.ingest(menu, '便当')
  menu.t += 8 * H
  Metabolism.advance(menu, 8 * H)
}
assert.ok(Palate.level(menu) > 70)
Metabolism.ingest(menu, '热汤面')
assert.ok(Palate.level(menu) > 60)
menu.t += 4 * 24 * H
Metabolism.advance(menu, 4 * 24 * H)
assert.ok(Palate.level(menu) < 40)
const contact = run(fresh(), 80)
assert(contact.physio != null)
const quiet = contact.physio.quiet
contact.trail = [
  { kind: 'meet', start: contact.t, from: contact.loc, to: contact.loc, label: '', end: contact.t + 600 },
]
run(contact, 1)
assert.ok(contact.physio.quiet < quiet * 0.5)

const one = (x: number) => +x.toFixed(1)
function measures(s: State) {
  const f = P.fatigue(s)
  return {
    困意: one(f.sleepy),
    疲劳: one(f.fatigue),
    积欠: one(f.debt),
    余力: one(f.reserve),
    作息错位: one(required(s.physio).drift),
  }
}
function schedule(nights: number[]) {
  const s = fresh()
  let work = 0,
    sleep = 0
  const report = []
  for (let d = 1; d <= 10; d++) {
    if (nights.includes(d - 1)) {
      run(s, 5, true)
      sleep += 5
      if (d === 8) report.push({ 时点: '补觉五小时', ...measures(s) })
      run(s, 11)
    } else run(s, 16)
    if (nights.includes(d)) {
      run(s, 8, false, 'inside')
      work += 8
    } else {
      run(s, 8, true)
      sleep += 8
    }
    if (d >= 7) report.push({ 时点: d === 7 ? '末班签退' : '恢复第' + (d - 7) + '晚', ...measures(s) })
    assert.equal(P.exhausted(s), false)
  }
  assert.equal(work, 24)
  assert.equal(sleep, 71)
  return report
}
const cluster = schedule([5, 6, 7])
const spread = schedule([3, 5, 7])
assert.ok(cluster[0].疲劳 > spread[0].疲劳 && cluster[0].积欠 > spread[0].积欠)
for (const rows of [cluster, spread]) {
  assert.ok(rows[1].困意 < rows[0].困意 && rows[1].积欠 > 0)
  assert.ok(rows[4].积欠 < rows[2].积欠 && rows[4].积欠 > 0)
}

const debts = [8, 6, 4].map((hours) => {
  const s = fresh()
  for (let d = 0; d < 14; d++) {
    run(s, 24 - hours)
    run(s, hours, true)
  }
  return one(required(s.physio).debt)
})
assert.ok(debts[0] < debts[1] && debts[1] < debts[2])
const emergency = fresh()
let previousRisk = 0
const hits: number[] = []
for (let hour = 1; hour <= 64; hour++) {
  run(emergency, 1)
  const risk = P.collapseRisk(emergency)
  if (hour <= 24) assert.equal(risk, 0)
  if (hour >= 32) assert.ok(risk > previousRisk)
  if (P.exhausted(emergency)) hits.push(hour)
  assert.equal(P.exhausted(copy(emergency)), P.exhausted(emergency))
  previousRisk = risk
}
assert.ok(hits.length > 0 && hits[0] < 64 && !hits.includes(64))
assert.ok(emergency.history.some((e) => e.title === '断了片刻'))
assert.ok(emergency.history.some((e) => e.title === '胸口一阵乱跳'))
assert.ok(emergency.history.some((e) => e.title === '好几晚没歇够'))
const boosted = copy(emergency)
required(boosted.physio).boost = 100
boosted.pauseUntil = boosted.t + 6 * H
assert.equal(P.collapseRisk(boosted), previousRisk)
assert.equal(P.collapseRisk({ ...emergency, asleep: true }), 0)
assert.ok(P.collapseRisk(run(copy(emergency), 2, true)) < previousRisk)
const rescued = run(copy(emergency), 10, true)
assert.ok(P.collapseRisk(rescued) === 0 && required(rescued.physio).debt > 0)
assert.equal(emergency.failure, undefined)
const broken = fresh()
for (let d = 0; d < 10; d++) {
  run(broken, 21)
  run(broken, 3, true)
}
run(broken, 17)
assert.ok(P.collapseRisk(broken) > 0)
assert.ok(P.collapseRisk({ ...broken, seed: 5 }) === P.collapseRisk(broken))
const sleepless = run(fresh(), hits[0] - 2)
const before = runtime.W.step(runtime.W.create(2030), 'leave').s
Object.assign(before, {
  t: sleepless.t,
  physio: sleepless.physio,
  lastRest: sleepless.lastRest,
  lastMeal: sleepless.lastMeal,
})
assert.ok(runtime.W.validSave(before))
const fatal = runtime.W.step(before, 'wait', 180)
const shorter = runtime.W.step(before, 'wait', 60)
assert.equal(shorter.s.mode, 'city')
const again = runtime.W.step(restored(copy(shorter.s)), 'wait', 180)
for (const result of [fatal, again]) {
  assert.equal(result.error, undefined)
  assert.equal(result.s.t, before.t + 2 * H)
  assert.equal(result.s.mode, 'end')
  assert.equal(result.s.ending, 'fatigue')
  assert.ok(runtime.W.validSave(copy(result.s)))
  assert.match(required(result.s.failure), /缺觉.*猝死/)
  assert.equal(result.events.at(-1)?.title, '换班')
}
console.log('连续夜班', cluster)
console.log('隔日夜班', spread)
console.log('连续十四晚各睡 8、6、4 小时后的积欠', debts)
console.log('身体量表、环境、趋势、非线性恢复与动作验证通过')

if (process.argv.includes('--integrated')) {
  const { W } = runtime
  let s = W.create(2030)
  const act = (...args: WorldCommand) => {
    const step = W.step(s, ...args)
    assert.equal(step.error, undefined)
    s = step.s
    assert.ok(W.validSave(copy(s)))
  }
  assert.ok(W.validSave(s))
  act('take', 'bag')
  act('leave')
  s = dine(s)
  assert.equal(required(Metabolism.chart(s).at(-1)).labels.at(-1), '热汤面')
  assert.ok(!('repeat' in required(s.physio)))
  assert.equal(W.condition(s, 2).length, 17)
  assert.equal(W.environment(s, 2).length, 5)
  act('clockin', 0)
  const task = copy(s.bench)
  for (const id of ['dry', 'look', 'rinse', 'talk', 'stretch']) act('tend', id)
  assert.deepEqual(s.bench, task)
  assert.ok(!s.warming)
  const loaded = copy(s)
  const finishTasks = () => {
    while (s.bench) {
      const task = s.bench.task
      act(
        'task',
        task.items.findIndex((_, i) => required(Tasks.grade(task, i)).ok)
      )
    }
  }
  const proceed = () => {
    finishTasks()
    act('clockout', 0)
    finishTasks()
    return copy(s)
  }
  const result = proceed()
  s = loaded
  assert.deepEqual(proceed(), result)
  assert.equal(result.punches.length, 1)
  assert.ok(required(result.physio).frames.length >= 5)
  assert.ok(!W.validSave({ ...s, physio: { ...s.physio, reserve: -1 } }))
  console.log('逐时推进、当班恢复、存档校验与重放通过')
}

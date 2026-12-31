import { required } from './service.ts'
import { jsonCopy as clone, rawStep, restored } from './service.ts'
import { isWorldCommand } from '../src/core.ts'
import { runtime } from './game.ts'
import * as stove from './stove-service.ts'
import * as produce from './produce-service.ts'
import assert from 'node:assert/strict'
import * as station from './pickup-service.ts'
import type { WorldState as State } from '../src/core'
import type { WorldCommand as Command } from '../src/core'
const { Aisle, Stove, Supply } = runtime

const { W } = runtime
const { Pantry: P, Provisions: I, Kitchen: K, Platform: T, Answers: A } = runtime
const at = (d = 1, h = 10) => {
  const s = W.step(W.create(2030), 'leave').s
  s.loc = 0
  s.schedule = []
  s.pressureTable = []
  s.t = (d - 1) * W.D + h * W.H
  s.lastRest = s.lastMeal = s.t
  s.subs.shop = { tier: 2, until: s.t + W.D }
  Supply.tick(s)
  return s
}
function act(s: State, ...op: Command) {
  const prev = clone(s)
  const service = produce.handles(s, ...op) ? produce : stove
  const q = service.play(s, ...op)
  assert.deepEqual(clone(s), prev)
  assert.equal(q.error, undefined, JSON.stringify(op) + ' ' + q.error)
  assert.equal(q.s.failure, '')
  assert.ok(W.validSave(clone(q.s)), JSON.stringify(op))
  const prior = restored(clone(prev))
  assert.deepEqual(clone(service.play(prior, ...op).s), clone(q.s))
  return restored(clone(q.s))
}
function blocked(s: State, ...op: unknown[]) {
  if (isWorldCommand(op) && stove.handles(s, ...op)) blocked(s, ...stove.first(s, ...op))
  const prev = clone(s)
  const q = rawStep(s, ...op)
  assert.ok(q.error, JSON.stringify(op))
  assert.doesNotMatch(q.error, /Cannot read|undefined|not a function/)
  assert.deepEqual(q.events, [])
  assert.deepEqual(clone(s), prev)
  assert.deepEqual(clone(q.s), prev)
}
const wait = (s: State, n = 60) => act(s, 'wait', n)
const lot = (s: State, id: string) => required(s.pantry).lots.find((row) => row.key === id)
const ask = (s: State, q: string, id = '') => A.answer(s, 'm', id, q, []).text
const pour = (s: State) => act(s, 'ration', 'v03', 'eat')
function bottles() {
  const s = at()
  I.receive(s, required(I.item('v03')), 2)
  const opened = pour(s)
  const v = required(lot(opened, 'v03'))
  assert.equal(I.payload(opened), 2500)
  assert.equal(v.opened, s.t)
  assert.equal(v.until, s.t + W.D)
  assert.equal(v.left, 1000)
  const sealed = required(required(opened.pantry).lots.find((row) => row !== v))
  assert.ok(sealed.id !== v.id && sealed.qty === 1 && sealed.left === undefined && sealed.opened === undefined)
  assert.equal(sealed.printed, v.printed)
  assert.equal(sealed.until, required(lot(s, 'v03')).until)
  assert.match(ask(opened, '能放多久', 'v03'), /1000 mL.*未开/)
  const next = pour(wait(opened))
  assert.ok(required(lot(next, 'v03')).until <= v.until)
  assert.equal(required(lot(next, 'v03')).opened, v.opened)
  assert.equal(required(lot(next, 'v03')).left, 500)
  assert.equal(I.payload(next), 2000)
  for (const patch of [
    { opened: opened.t + 1 },
    { left: 125 },
    { qty: 2 },
    { opened: -1 },
    { until: v.until + 1 },
    { frost: -5 },
    { warm: 0.3 },
  ]) {
    const bad = clone(opened)
    Object.assign(required(lot(bad, 'v03')), patch)
    assert.ok(!W.validSave(bad))
  }
  const end = clone(next)
  end.t = required(lot(end, 'v03')).until
  P.expire(end)
  assert.equal(I.payload(end), 1500)
  assert.equal(required(lot(end, 'v03')).id, sealed.id)
  assert.equal(required(end.pantry).waste, 1)
  const older = clone(s)
  required(lot(older, 'v03')).left = 1000
  assert.ok(W.validSave(older))
  const migrated = pour(older)
  assert.equal(I.payload(migrated), 2000)
  assert.equal(required(lot(migrated, 'v03')).qty, 1)
}
function pack() {
  let labels = 0
  for (const x of I.all) {
    const print = I.packageFacts(x)
    if (!print) continue
    labels++
    assert.equal(print.grams, x.grams)
    const rows = Object.fromEntries(print.rows.map(([name, value]) => [name, value] as const))
    assert.equal(rows['钠'], required(x.nutrients).salt + ' mg')
    assert.equal(rows['饱和脂肪'], required(x.nutrients).saturatedFat + ' g')
    assert.equal(rows['能量'], Math.round(required(x.nutrients).kcal * 4.184) + ' kJ')
    assert.doesNotMatch(JSON.stringify(rows), /游离糖|总糖|添加糖|undefined|NaN/)
  }
  assert.ok(labels > 400)
  for (const id of ['d01', 'f20']) assert.equal(I.packageFacts(required(I.item(id))), null)
  const s = at()
  s.subs = {}
  const text = ask(s, '火鸡面糖分和钠')
  assert.match(text, /包装摘录.*1670 mg.*不能当作总糖/)
  assert.doesNotMatch(text, /千卡|游离糖 [0-9]/)
  s.subs.body = { tier: 2, until: s.t + W.D }
  assert.match(ask(s, '火鸡面营养'), /千卡/)
  return labels
}
function cook(s: State) {
  return act(s, 'kitchen', 'start', 'bench-f13')
}
function sightings() {
  const ui = {
    act: (id: string, title: string) => id + title,
    label: String,
    note: String,
    line: (label: string, text: string) => label + text,
    row: (id: string, title: string) => id + title,
  }
  const fresh = W.step(W.create(2030), 'leave').s
  const bought = act(fresh, 'grocer', 'market', { items: { f13: 1, f30: 1 } })
  const s = wait(wait(wait(wait(bought))))
  const v = required(lot(s, 'f13'))
  assert.equal(W.instrument(s, 'body'), 0)
  assert.equal(W.instrument(s, 'shop'), 0)
  assert.equal(Object.keys(s.pages || {}).length, 0)
  assert.ok(v.printed > v.until)
  const dates = (state: State) => [
    Stove.lots(state).map(Stove.label).join(' '),
    Aisle.bag(state),
    ask(state, '豆腐能放多久？'),
    ask(state, '我有什么快过期了？'),
  ]
  const pages = dates(s)
  for (const text of pages) assert.ok(!text.includes(W.when(v.until)))
  for (const i of [0, 2, 3]) assert.ok(pages[i].includes('标至 ' + W.when(v.printed)))
  assert.deepEqual(Stove.lots(s), [...Stove.lots(s)].sort(P.byLabel))
  assert.match(pages[0], /老豆腐 · 第 [0-9]+ 批/)
  assert.doesNotMatch(pages[0], /更顶饿|辣度|余温省/)
  assert.match(pages[1], /标期余/)
  const altered = clone(s)
  required(lot(altered, 'f30')).until = v.until - 3600
  required(altered.pantry).lots.sort((a, b) => a.until - b.until)
  assert.ok(W.validSave(altered))
  assert.deepEqual(dates(altered), pages)
  const paid = act(s, 'aiPlan', 'm')
  const asked = act(paid, 'ask', 'm', { text: '全脂牛奶开封后能放几天？' })
  const reply = required(required(required(asked.chats).m).at(-1))
  assert.ok(!reply.chat)
  assert.match(reply.answer, /一次喝完.*冷藏/)
  assert.doesNotMatch(reply.answer, /调料盒|干燥剂|45 天/)
  const eaten = act(cook(bought), 'kitchen', 'eat', '1')
  assert.match(P.view(eaten, ui), /最近吃过老豆腐/)
  for (const tier of [0, 1, 2, 3]) {
    const check = clone(eaten)
    if (tier) check.subs.body = { tier, until: check.t + W.D }
    const text = P.view(check, ui)
    assert.match(text, /老豆腐/)
    assert.equal(text.includes('天吃过'), tier >= 2)
    assert.equal(text.includes('知身 · 近五天估算'), tier >= 2)
  }
}
function kitchen() {
  const s = at()
  I.receive(s, required(I.item('f13')), 1)
  const now = cook(s)
  const fresh = K.boxes(now)[0]
  assert.ok(fresh.hot && !fresh.reheat)
  blocked(now, 'kitchen', 'reheat', '1')
  const cooled = wait(now)
  const cold = K.boxes(cooled)[0]
  assert.equal(cold.hot, false)
  assert.deepEqual(
    [required(cold.reheat).min, required(cold.reheat).fee, required(cold.reheat).reason],
    [7, 2, '']
  )
  assert.ok(!required(act(cooled, 'kitchen', 'eat', '1').kitchen).boxes.length)
  blocked({ ...cooled, loc: 1 }, 'kitchen', 'reheat', '1')
  const grid = runtime.Disruption
  try {
    for (const key of ['fuel', 'power', 'water']) {
      Object.assign(runtime, { Disruption: { ...grid, grid: (x: State) => ({ ...grid.grid(x), [key]: 0 }) } })
      assert.match(required(K.boxes(cooled)[0].reheat).reason, /燃料|水电/)
      blocked(cooled, 'kitchen', 'reheat', '1')
    }
  } finally {
    Object.assign(runtime, { Disruption: grid })
  }
  const warm = act(cooled, 'kitchen', 'reheat', '1')
  const reheated = K.boxes(warm)[0]
  assert.equal(warm.t, cooled.t + 7 * 60)
  assert.equal(warm.l.cash, cooled.l.cash - 200)
  assert.equal(reheated.reheated, warm.t)
  const receipt = required(warm.history.findLast((e) => e.title === '共享灶 · 饭盒回热'))
  assert.match(receipt.text, /已回热/)
  assert.ok(!receipt.text.includes(W.when(reheated.expires)))
  const answer = ask(warm, '饭盒回热后还能放多久？')
  assert.ok(answer.includes('出锅 ' + W.when(fresh.at)) && !answer.includes(W.when(reheated.expires)))
  assert.match(answer, /冷藏.*不能靠回热/)
  assert.ok(reheated.hot && reheated.expires <= cold.expires && reheated.hotUntil <= reheated.expires)
  assert.ok(fresh.entry.taste > reheated.entry.taste && reheated.entry.taste > cold.entry.taste)
  assert.deepEqual(fresh.entry.nutrients, reheated.entry.nutrients)
  blocked(warm, 'kitchen', 'reheat', '1')
  const again = wait(warm, 30)
  assert.ok(!K.boxes(again)[0].hot)
  blocked(again, 'kitchen', 'reheat', '1')
  assert.match(ask(again, '饭盒怎么回热'), /已.*回热过/)
  const soon = clone(cooled)
  required(soon.kitchen).boxes[0].expires = soon.t + 7 * 60
  blocked(soon, 'kitchen', 'reheat', '1')
  const close = clone(s)
  required(lot(close, 'f13')).until = s.t + K.plan(s, 'bench', ['f13']).min * 60 + 120
  required(lot(close, 'f13')).frost = W.H
  const boxed = cook(close)
  assert.equal(required(boxed.kitchen).boxes[0].expires, required(lot(close, 'f13')).until)
  assert.equal(required(boxed.kitchen).boxes[0].frost, W.H)
  assert.equal(required(wait(boxed, 30).kitchen).boxes.length, 0)
  return now
}

const book = (s: State, items: Record<string, number>, express = false) =>
  act(s, 'platform', 'takeout', station.meal(s, items, express))
const ready = (s: State) => act(s, 'platform', 'wait', 1)
const get = (s: State) => required(station.visit(s, act))
type History = { frost?: number; warm?: number }
const first = (s: State): ReturnType<typeof T.food>[number] & History => T.food(s)[0]
function delivery() {
  const s = at()
  const sku = T.meals(s)[6].id
  const items = { [sku]: 2 }
  const paid = book(s, items)
  assert.equal(T.food(paid).length, 0)
  assert.match(ask(paid, '外卖能回热吗'), /还没签收/)
  blocked(paid, 'platform', 'reheat', 1)
  blocked(paid, 'platform', 'collect', 1)
  const arrived = ready(paid)
  assert.equal(T.food(arrived).length, 0)
  blocked(arrived, 'platform', 'reheat', 1)
  blocked(arrived, 'platform', 'eat', 1)
  const normal = required(get(arrived))
  const fast = get(ready(book(s, items, true)))
  const expedited = first(fast)
  assert.ok(expedited.hot && !expedited.reheat)
  blocked(fast, 'platform', 'reheat', expedited.id)
  const cold = first(normal)
  assert.equal(cold.at, required(paid.platform).orders[0].placed)
  assert.equal(cold.arrived, normal.t)
  const detail = ask(normal, '外卖能放多久？')
  assert.ok(detail.includes('下单 ' + W.when(cold.at)) && !detail.includes(W.when(cold.expires)))
  assert.match(detail, /整批回热 2 份.*¥4.*10 分钟/)
  assert.match(ask(normal, '食袋里有什么？'), /下单/)
  assert.equal(cold.expires, required(paid.platform).orders[0].expires)
  assert.ok(!cold.hot && cold.reheat && !cold.reheat.reason)
  assert.deepEqual([cold.reheat.min, cold.reheat.fee], [10, 4])
  const warm = act(normal, 'platform', 'reheat', cold.id)
  const hot = first(warm)
  assert.equal(warm.l.cash, normal.l.cash - 400)
  assert.equal(warm.t, normal.t + 600)
  assert.equal(hot.reheated, warm.t)
  assert.equal(hot.qty, 2)
  assert.ok(hot.hot && hot.expires <= cold.expires && hot.entry.taste > cold.entry.taste)
  assert.deepEqual(cold.entry.nutrients, hot.entry.nutrients)
  assert.match(ask(warm, '外卖回热'), /已.*回热过/)
  blocked(warm, 'platform', 'reheat', hot.id)
  const one = act(warm, 'platform', 'eat', hot.id)
  assert.equal(first(one).qty, 1)
  assert.equal(first(one).reheated, hot.reheated)
  const again = wait(one, 30)
  assert.ok(!first(again).hot)
  blocked(again, 'platform', 'reheat', hot.id)
  const grouped = wait(normal)
  const separate = wait(wait(normal, 30), 30)
  assert.deepEqual(required(grouped.platform).food, required(separate.platform).food)
  const combo = get(ready(book(s, { t01: 1, t03: 1 })))
  const side = T.food(combo).find((r) => r.sku === 't03')
  assert.ok(side && !side.reheat)
  assert.match(ask(combo, '外卖茶叶蛋回热？'), /茶叶蛋.*不收回热/)
  blocked(combo, 'platform', 'reheat', side.id)
  for (const patch of [
    { warm: -1 },
    { frost: 102 * W.D },
    { arrived: s.t - 1 },
    { reheated: warm.t + 1 },
    { hotUntil: hot.reheated + 1201 },
    { expires: required(hot.at) + 6 * W.H + 1 },
  ]) {
    const bad = clone(warm)
    Object.assign(required(bad.platform).food[0], patch)
    assert.ok(!W.validSave(bad))
  }
  const missed = wait(arrived, 360)
  assert.equal(T.orders(missed).length, 0)
  blocked(missed, 'platform', 'collect', 1)
  const winter = at(42, 12)
  const order = book(winter, { [sku]: 1 })
  const onTime = ready(order)
  const late = get(wait(onTime))
  const prompt = get(onTime)
  const swift = get(ready(book(winter, { [sku]: 1 }, true)))
  const a = first(prompt),
    b = first(late),
    c = first(swift)
  assert.ok(required(a.frost) > (c.frost || 0) && required(b.frost) > required(a.frost))
  assert.ok(a.expires === b.expires && a.at === b.at && required(a.arrived) < required(b.arrived))
  assert.ok(c.hot && !a.hot && !b.hot)
  assert.match(b.condition, /冷处/)
  assert.ok(a.entry.taste > b.entry.taste)
  assert.deepEqual(a.entry.nutrients, b.entry.nutrients)
  console.log(
    'Winter takeout',
    sku,
    'day 42, standard / express / held 60 min, elapsed seconds / cold exposure / taste',
    [a, c, b].map((r) => [required(r.arrived) - required(r.at), r.frost || 0, r.entry.taste])
  )
  return normal
}
function cart() {
  const s = at(42, 12)
  const send = (express: boolean) => act(s, 'grocer', 'online', station.mart(s, { f13: 1, d06: 4 }, express))
  const pending = ready(send(false))
  assert.equal(I.qty(pending, 'f13'), 0)
  const prompt = get(pending)
  const late = required(get(wait(pending)))
  const regular = required(lot(prompt, 'f13'))
  const held = required(lot(late, 'f13'))
  const fast = required(lot(get(ready(send(true))), 'f13'))
  assert.ok(required(held.frost) > required(regular.frost) && required(regular.frost) > required(fast.frost))
  assert.equal(held.arrived, late.t)
  assert.equal(held.born, s.t)
  assert.equal(held.until, regular.until)
  assert.equal(held.printed, fast.printed)
  assert.ok(
    required(K.plan(late, 'bench', ['f13']).entry).taste < required(K.plan(prompt, 'bench', ['f13']).entry).taste
  )
  const box = K.boxes(cook(late))[0]
  assert.equal(box.frost, held.frost)
  assert.ok(box.expires <= held.until)
}
function age(src: State, temp: number, guard = false, ice = false) {
  const s = clone(src)
  const p = P.ensure(s)
  p.bag = guard
  if (ice) Object.assign(s, { outfit: { until: { d86: s.t + 8 * W.H } } })
  const api = { weather: () => ({ temp, rh: 50 }), note() {} }
  for (let h = 0; h < 2; h++) {
    s.cabin = { ...required(s.cabin), temp, vapor: 0, water: 0, trim: 0 }
    s.t = (Math.floor(s.t / W.H) + 1) * W.H
    P.tick(s, api)
    const prior = clone(s)
    P.tick(s, api)
    assert.deepEqual(clone(s), prior)
    K.tick(s, api)
    T.tick(s, api)
    assert.ok(P.valid(s) && K.valid(s) && T.valid(s))
  }
  return s
}
function climate(home: State, takeout: State) {
  const s = at()
  I.receive(s, required(I.item('f13')), 1)
  type Row = History & {
    expires: number
    entry?: { taste: number; nutrients: unknown }
    name?: string
    key?: string
  }
  for (const [src, getRow] of [
    [home, (v) => K.boxes(v)[0]],
    [takeout, first],
    [
      s,
      (v) => {
        const row = required(lot(v, 'f13'))
        return { ...row, expires: row.until }
      },
    ],
  ] satisfies [State, (v: State) => Row][]) {
    const until = 'expires'
    const cool: Row = getRow(age(src, 4))
    const frozen: Row = getRow(age(src, -25))
    const warm: Row = getRow(age(src, 24))
    const cover = getRow(age(src, 24, true))
    const ice = getRow(age(src, 24, true, true))
    assert.ok(required(frozen.frost) > 0 && required(warm.warm) > 0)
    assert.equal(frozen[until], cool[until])
    assert.ok(warm[until] < cover[until] && cover[until] < ice[until] && ice[until] <= cool[until])
    assert.ok(required(warm.warm) > required(cover.warm) && required(cover.warm) > required(ice.warm))
    if (cool.entry) {
      assert.ok(cool.entry.taste > required(frozen.entry).taste)
      assert.deepEqual(required(frozen.entry).nutrients, required(warm.entry).nutrients)
    } else {
      assert.ok(P.season(required(I.item('f13')), frozen).taste < required(I.item('f13')).taste)
    }
    console.log(
      'Expiry loss in minutes',
      cool.key || cool.name,
      'mild / deep cold / warm / bag / bag+ice',
      [cool, frozen, warm, cover, ice].map((v) => (cool[until] - v[until]) / 60)
    )
  }
}
sightings()
bottles()
cart()
climate(kitchen(), delivery())
console.log(
  'Food storage: package excerpts',
  pack(),
  'split containers, cool and warm holding, counter reheating, replays and blocking passed.'
)

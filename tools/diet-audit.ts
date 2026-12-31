import assert from 'node:assert/strict'
import type { WorldCommand, WorldState as State } from '../src/core'
import type { GrocerApi, ShelfItem } from '../src/grocer'
import type { Nutrients } from '../src/nutrition'
import { runtime } from './game.ts'
import * as retail from './retail-service.ts'
import * as stove from './stove-service.ts'

type Day = { slots: string[][] }
type Menu = Day & { name: string; backup?: string }
type Basket = Day & { ids: string[]; price: number }
type Counts = Record<string, number>
type CookReport = {
  outlays: number
  minutes: number
  plates: string[]
  reason: string
  equipment?: number
  food?: number
  cells?: number
  wet?: number
}

const { Hydration, Kitchen, Ledger, Shangnanze } = runtime
const { W } = runtime
const { Grocer: G, Provisions: P, Metabolism: M, Supply, Pantry, Physiology, Workload, Winter } = runtime
const { H, D } = W
const seed = Number(process.argv.find((v) => /^\d+$/.test(v)) || 2030)
const round = (n: number) => Math.round(n * 100) / 100
const total = <T>(rows: readonly T[], read: (item: T) => number) => rows.reduce((sum, x) => sum + read(x), 0)
const base = W.step(W.create(seed), 'leave').s
const peak = W.forecast(base).coldest
const zone = 19
const api = { weather: W.weather, note: () => {}, diet: M.diet }
function start(day = 1) {
  const s: State = {
    ...structuredClone(base),
    t: 0,
    loc: zone,
    started: 0,
    lastRest: 0,
    lastMeal: 0,
    meals: 0,
    items: { cup: true },
    eaten: [],
    thirst: 0,
    empty: 0,
    blue: 0,
    rest: 0,
  }
  for (const key of [
    'metabolism',
    'physio',
    'supply',
    'pantry',
    'cabin',
    'workload',
    'grocer',
    'provisions',
  ] as const)
    delete s[key]
  s.l = Ledger.create(5000000)
  for (let d = 1; d <= day; d++) {
    s.t = (d - 1) * D
    Supply.tick(s)
  }
  s.t += 7 * H
  return s
}
const old: Record<string, string> = { meal: '便当', hot: '热汤面', canteen: '鸡蛋盖饭' }
function product(id: string) {
  const entry = P.item(id)
  assert(entry, '未登记的货品 ' + id)
  return entry
}
function nutrient(id: string) {
  const data = old[id] ? M.profile(old[id]) : product(id).nutrients
  assert(data, '缺少营养信息 ' + id)
  return data
}
function counts(ids: string[]) {
  const items: Counts = {}
  for (const id of ids) items[id] = (items[id] ?? 0) + 1
  return items
}
const pick = (name: string, ...slots: string[]): Menu => ({ name, slots: slots.map((r) => r.split(' ')) })
const pieces = (menu: Menu) => menu.slots.flatMap((slot) => slot.flatMap((key) => key.split('+')))
const profile = (menu: Menu) => {
  const ids = pieces(menu)
  const values = { kcal: 0, protein: 0, fat: 0, fiber: 0, vitamin: 0, salt: 0 }
  const fields = ['kcal', 'protein', 'fat', 'fiber', 'vitamin', 'salt'] as const
  for (const k of ids) {
    const n = nutrient(k)
    for (const key of fields) values[key] += n[key]
  }
  for (const key of fields) values[key] = round(values[key])
  return { ...values, grams: total(ids, (k) => (old[k] ? (k === 'meal' ? 417 : 0) : product(k).grams)) }
}
const qualifies = (kcal: number, carbs: number) => kcal >= 350 && (carbs >= 30 || kcal >= 455)
function split(ids: string[]) {
  const portions: string[][] = [[], [], []]
  const kcal = [0, 0, 0],
    carbs = [0, 0, 0]
  for (const k of ids.slice().sort((a, b) => nutrient(b).kcal - nutrient(a).kcal)) {
    const i = kcal.indexOf(Math.min(...kcal))
    portions[i].push(k)
    kcal[i] += nutrient(k).kcal
    carbs[i] += nutrient(k).carbs
  }
  return portions.every((_, i) => qualifies(kcal[i], carbs[i])) ? portions : null
}
function optimize(s: State) {
  const stock = G.list(s, 'mart').filter(
    (v): v is ShelfItem & { nutrients: Nutrients } =>
      !!v.stock &&
      'nutrients' in v &&
      v.nutrients !== null &&
      !v.kitchen &&
      !v.steep &&
      ['food', 'meal', 'snack'].includes(v.kind) &&
      v.group !== '饮料' &&
      v.price <= 12
  )
  const ranked = (key: keyof Nutrients, n: number) =>
    stock
      .slice()
      .sort((a, b) => b.nutrients[key] / b.price - a.nutrients[key] / a.price)
      .slice(0, n)
  const shortlist = [
    ...new Set([...ranked('kcal', 15), ...ranked('protein', 5), ...ranked('vitamin', 4), ...ranked('fiber', 4)]),
  ].sort((a, b) => b.nutrients.kcal / b.price - a.nutrients.kcal / a.price)
  const ids: string[] = []
  const caps = { kcal: 0, protein: 0, vitamin: 0, fiber: 0, fat: 0 }
  const potential: (typeof caps)[] = []
  for (let i = shortlist.length - 1; i >= 0; i--) {
    const { nutrients } = shortlist[i]
    for (const key of ['kcal', 'protein', 'vitamin', 'fiber', 'fat'] as const)
      caps[key] = Math.max(caps[key], nutrients[key])
    potential[i] = { ...caps }
  }
  let count = 0,
    finalists = 0
  let best: Basket | null = null
  function visit(
    i: number,
    cost: number,
    kcal: number,
    protein: number,
    fat: number,
    fiber: number,
    vitamin: number,
    salt: number,
    groups: number
  ) {
    if (kcal > 2100 || fat > 90 || protein > 113 || fiber > 36 || salt > 2940 || cost > (best?.price ?? Infinity))
      return
    if (kcal >= 1900 && protein >= 54 && fat >= 38 && fiber >= 19 && vitamin >= 75 && groups === 7) {
      const slots = split(ids)
      if (!slots) return
      const items = counts(ids)
      if (G.basket(s, 'mart', items).reason) return
      finalists++
      if (!best || cost < best.price || (cost === best.price && ids.length < best.ids.length))
        best = { ids: ids.slice(), slots, price: cost }
      return
    }
    const remain = 7 - ids.length
    const max = potential[i]
    if (
      !remain ||
      !max ||
      kcal + remain * max.kcal < 1900 ||
      protein + remain * max.protein < 54 ||
      vitamin + remain * max.vitamin < 75 ||
      fiber + remain * max.fiber < 19 ||
      fat + remain * max.fat < 38 ||
      (best && cost + ((1900 - kcal) * shortlist[i].price) / shortlist[i].nutrients.kcal > best.price + 1e-7)
    )
      return
    for (let j = i; j < shortlist.length; j++) {
      const q = shortlist[j],
        n = q.nutrients
      if (ids.at(-1) === q.id && (q.stock === 1 || ids.at(-2) === q.id)) continue
      ids.push(q.id)
      count++
      visit(
        j,
        cost + q.price,
        kcal + n.kcal,
        protein + n.protein,
        fat + n.fat,
        fiber + n.fiber,
        vitamin + n.vitamin,
        salt + n.salt,
        groups | n.groups
      )
      ids.pop()
    }
  }
  function result(candidate: Basket | null) {
    return candidate && { day: W.day(s), shortlist: shortlist.map((it) => it.id), count, finalists, ...candidate }
  }
  visit(0, 0, 0, 0, 0, 0, 0, 0, 0)
  return result(best)
}
const winner = optimize(start(12))
assert.ok(winner)
const menus: Menu[] = [
  pick('旧便当', 'meal', 'meal', 'meal'),
  pick('杯加饭', 'meal', 'hot', 'meal'),
  pick('汽水', 'v16 v16 v16', 'v16 v16 v16', 'v16 v16'),
  pick('酱菜盒', 'b19', 'b19 b19', 'b19'),
  pick('饼干', 's01 s01', 's01 s01', 's01'),
  pick('豆干鸡胸', 's15 f25', 'f01 f09 f14', 's41 s37'),
  pick('混合干粮', 's01 s26', 's37 s41', 's15 f20'),
  { name: '搜索低价', slots: winner.slots },
  pick('火鸡面加片', 'n01 d44', 'n01 n01', 'n01'),
  pick('两面加干粮', 'n01 s37', 'n05 s41', 's01 f25'),
  pick('挂面加粉', 'f97+f48 f32', 'f97+f43', 'f97+f43'),
  pick('电锅配饭', 's01', 'f48+f97', 'f48+f43 f20'),
  pick('西山食堂', 'canteen', 'canteen', 'canteen'),
  pick('干粮红椒', 's01 s01', 's37 f14', 's41 f20'),
  pick('耐存杂粮', 's01 s48', 's37 f14', 's41 s01'),
  pick('热汤面', 'hot', 'hot', 'hot'),
  { ...pick('红豆配果', 's01 s01', 's37 s59', 's41 f20'), backup: 's48' },
]
function serving(s: State, code: string) {
  if (old[code]) return { label: old[code], portion: null, nutrients: nutrient(code) }
  const ids = code.split('+')
  if (ids.length > 1) {
    const dish = Kitchen.blend(ids, 'van')
    const { taste, grams, nutrients } = P.portion(s, { ...product(dish.id), ...dish })
    return {
      label: dish.name,
      portion: { ...dish, taste, grams, nutrients, water: P.powderWater(dish) },
      nutrients: dish.nutrients,
    }
  }
  const entry = product(code)
  assert(entry.nutrients)
  const portion = entry.steep
    ? Kitchen.blend([code], 'tap')
    : { ...P.portion(s, entry), water: P.powderWater(entry) }
  assert(portion.nutrients)
  return { label: entry.name, portion: { ...portion, nutrients: portion.nutrients }, nutrients: entry.nutrients }
}
function body(menu: Day | (Day | null)[], days = 14, manual = false) {
  const s = start()
  s.t = 0
  s.warming = true
  let pain = 0,
    slots = 0,
    delay = 0,
    taps = 0,
    refused = 0,
    hungry = 0,
    work = 0,
    fatigue = 0,
    maxEmpty = 0,
    first = 0,
    busy = 0
  for (let i = 0; i < 24 * days; i++) {
    const h = i % 24,
      d = Math.floor(i / 24)
    s.asleep = h >= 22 || h < 6
    s.labor =
      [0, 1, 3, 5].includes(d % 7) && ((h >= 9 && h < 12) || (h >= 14 && h < 17))
        ? manual
          ? 'outside'
          : 'inside'
        : ''
    if (h === 6) s.lastRest = s.t
    const slot = [8, 12, 18].indexOf(h)
    if (slot >= 0)
      for (const code of Array.isArray(menu) ? menu[d]?.slots[slot] || [] : menu.slots[slot]) {
        const { label, portion, nutrients } = serving(s, code)
        if (M.gate(s, portion ?? { kind: 'meal', nutrients })) {
          refused++
          continue
        }
        const full = M.ingest(s, label, { entry: portion })
        if (full) slots++
        s.eaten.push({ at: s.t, label, full, groups: nutrients.groups })
      }
    if (!s.asleep && (s.thirst ?? 0) >= 55 && !Hydration.gate(s, 330)) {
      taps++
      M.sip(s, 330)
    }
    s.t += H
    if (s.labor) Workload.log(s, 60, 'workMinutes')
    M.advance(s, H, s.labor ? 'workMinutes' : '', api)
    Hydration.tick(s)
    Physiology.tick(s, api)
    Workload.tick(s, api)
    Pantry.tick(s, api)
    M.hunger(s)
    if (s.empty >= 48 && !first) first = d + 1
    if (s.t - s.lastMeal >= 24 * H) hungry++
    maxEmpty = Math.max(maxEmpty, s.empty)
    if (M.view(s).crampEnd > s.t && s.t >= M.view(s).crampAt) pain++
    if (s.labor) {
      work++
      delay += M.slower(s)
      fatigue += Physiology.fatigue(s).fatigue
      busy += M.strain(s)
    }
  }
  assert.ok(M.valid(s) && Physiology.valid(s))
  const chart = M.chart(s)
  return {
    intake: Math.round(total(chart, (x) => x.kcal) / chart.length),
    burn: Math.round(total(chart, (x) => x.burn) / chart.length),
    slots,
    taps,
    refused,
    pain,
    hungry,
    maxEmpty,
    first,
    fatigue: round(fatigue / work),
    strain: round(busy / work),
    slow: round(delay / work),
    reserve: Math.round(M.view(s).bank),
    risks: M.observe(s)
      .filter((r) => r.level >= 2)
      .map((r) => r.name),
  }
}
const store = (menu: Menu) => (menu.slots.flat().some((code) => code.includes('+')) ? 'market' : 'mart')
function registered(menu: Menu) {
  const s = start(12)
  const items = counts(pieces(menu).filter((id) => !old[id]))
  if (!Object.keys(items).length) return null
  const cart = G.basket(s, store(menu), items)
  if (cart.reason) return cart.reason
  const real = retail.play(s, 'grocer', store(menu), { items, coupon: false })
  assert.ok(!real.error, real.error)
  assert.equal(s.l.cash - real.s.l.cash, cart.total * 100)
  for (const [k, n] of Object.entries(items)) assert.equal(P.qty(real.s, k), n)
  return cart.total
}
function checkout(charge: GrocerApi['counter'], advance: GrocerApi['advance']): GrocerApi {
  return {
    note: api.note,
    eat: () => assert.fail('现场结账没有配送餐'),
    energy: () => assert.fail('现场结账不消耗手机电量'),
    counter: charge,
    pay: charge,
    advance,
    receive: P.receive,
  }
}
function eatingMinutes(item: ReturnType<typeof product>) {
  if (item.steep) return 12
  if (item.kind === 'drink') return 4
  if (item.kind === 'meal') return 15
  return item.grams > 150 ? 10 : 6
}
function trial(menu: Menu, startDay: number, days: number, cover: number, limit = false) {
  const s = start(startDay)
  const byItem = counts(pieces(menu))
  if (byItem.canteen) s.loc = 8
  const ids = Object.keys(byItem).filter((k) => !old[k])
  const actual: Day[] = []
  const desk = () => {
    const plan = W.visitPlan(s, 8, Shangnanze.roles[8].indexOf('meal'))
    assert(plan, '未找到西山食堂的餐单')
    return plan
  }
  let sales = 0,
    minutes = 0,
    entries = 0,
    grams = 0,
    lost = 0,
    unfed = 0,
    noWater = 0,
    discounts = 0,
    servings = 0,
    stove = 0
  let sticker = 0
  const passing: number[] = []
  let serial = 0
  function charge(s: State, title: string, amount: number) {
    assert.ok(Ledger.post(s.l, 'd' + ++serial, title, -amount * 100, s.t))
    sales += amount
  }
  function until(to: number) {
    assert.ok(s.t <= to)
    while (s.t < to) {
      s.t = Math.min(to, (Math.floor(s.t / H) + 1) * H)
      if (s.t % H === 0) {
        Pantry.tick(s, api)
        Supply.tick(s)
      }
    }
  }
  function advance(s: State, min: number) {
    minutes += min
    until(s.t + min * 60)
  }
  const billing = checkout(charge, advance)
  const have = (k: string) => (k === 'meal' ? s.meals : P.qty(s, k))
  for (let d = startDay; d < startDay + days; d++) {
    const time = (d - 1) * D
    until(time + 7 * H)
    const before = lost + unfed
    const log: Day = { slots: [[], [], []] }
    actual.push(log)
    const items: Counts = {}
    const span = Math.min(cover, startDay + days - d)
    for (const key of ids) {
      const q = G.quote(s, store(menu), key)
      assert.ok(q, key + ' not listed')
      sticker += q.price * byItem[key]
      const cap = limit ? Math.max(1, Math.floor((q.days || 40) * 0.78)) : span
      const n =
        limit && have(key) >= byItem[key] ? 0 : Math.min(q.stock, Math.min(span, cap) * byItem[key] - have(key))
      if (n > 0) items[key] = n
    }
    if (menu.backup) {
      const key = menu.backup
      const q = G.quote(s, store(menu), key)
      assert(q, key + ' not listed')
      const extra = Math.min(3, startDay + days - d) - have(key)
      if (extra > 0 && q.stock) items[key] = Math.min(extra, q.stock)
    }
    if (byItem.meal) sticker += (W.localPrice(s, 'meals') / 2) * byItem.meal
    if (byItem.canteen) sticker += desk().fee * byItem.canteen
    if (byItem.hot) sticker += W.bowlPrice(s) * byItem.hot
    while (byItem.meal && s.meals < span * byItem.meal) {
      const q = Supply.shop(s, 'meals')
      if (!q.stock) break
      charge(s, '旧便当', q.price)
      Supply.remove(s, 'meals', s.loc, 1, 'sold')
      advance(s, 10)
      Pantry.add(s, 2, 'local')
    }
    while (Object.keys(items).length) {
      const batch: Counts = {}
      let left = 24
      for (const id of Object.keys(items)) {
        const qty = Math.min(items[id], left)
        batch[id] = qty
        items[id] -= qty
        if (!items[id]) delete items[id]
        left -= qty
        if (!left) break
      }
      const cart = G.basket(s, store(menu), batch)
      assert.equal(cart.reason, '', menu.name + ' ' + cart.reason)
      const coupon = !!cart.coupon && cart.subtotal >= 30
      if (coupon && cart.coupon) discounts += cart.coupon.value
      G.act(s, 'grocer', store(menu), { items: batch, coupon }, billing)
      entries++
    }
    grams = Math.max(grams, P.payload(s))
    for (const [i, slot] of menu.slots.entries()) {
      until(Math.max(s.t, time + [8, 12, 18][i] * H))
      for (const planned of slot) {
        const code = menu.backup && planned === 'f20' && !have('f20') ? menu.backup : planned
        if (code === 'hot' || code === 'canteen') {
          const entry =
            code === 'canteen'
              ? desk()
              : {
                  ...Winter.kitchen(s),
                  fee: W.bowlPrice(s),
                  min: W.delay(s, 'eat', 'hot') + W.extra(s, 'kitchen') + 15,
                }
          if (!entry.open) {
            unfed++
            continue
          }
          Winter.serve(s)
          charge(s, old[code], entry.fee)
          advance(s, entry.min)
          log.slots[i].push(code)
          servings++
          continue
        }
        const ks = code.split('+')
        const demand = counts(ks)
        if (Object.entries(demand).some(([k, v]) => have(k) < v)) {
          lost++
          continue
        }
        const cooking = ks.length > 1
        const item = code === 'meal' || cooking ? null : product(code)
        if (item?.steep && !G.draw(s)) {
          unfed++
          noWater++
          continue
        }
        for (const k of ks) assert.ok(k === 'meal' ? Pantry.consume(s) : P.take(s, k))
        if (code === 'meal') Pantry.meal(s, '便当')
        log.slots[i].push(code)
        if (cooking) stove++
        advance(s, item ? eatingMinutes(item) : cooking ? 35 : 15)
        servings++
      }
    }
    if (lost + unfed === before) passing.push(d)
    assert.ok(
      Supply.valid(s) && G.valid(s) && Pantry.valid(s),
      [menu.name, d, Supply.valid(s), G.valid(s), Pantry.valid(s)].join(' ')
    )
  }
  const fuel = Math.ceil(Math.max(0, stove - 6) / 6) * 9
  const kit = stove ? product('d13').price + product('d17').price : 0
  const food = round((sales + fuel) / days)
  const bodyFromStock = days === 100 ? body(actual, days) : null
  const outdoor = days === 100 ? body(actual, days, true) : null
  return {
    days,
    bodyFromStock,
    outdoor,
    bill: round(sticker / days),
    food,
    kit,
    fuel,
    visits: entries,
    minutes: round(minutes / days),
    discounts,
    peakGrams: grams,
    expired: s.pantry?.waste || 0,
    lost,
    unfed,
    noWater,
    servings,
    complete: passing.length,
  }
}
const result = menus.map((menu) => ({
  name: menu.name,
  slots: menu.slots,
  composition: profile(menu),
  witness: registered(menu),
  body: body(menu),
  early: trial(menu, 12, 14, 1),
  reserve: trial(menu, 12, 14, 3),
  middle: trial(menu, 42, 7, 3),
  cold: trial(menu, peak - 4, 9, 3),
}))
function flexible() {
  const s = start(),
    season: ReturnType<typeof optimize>[] = [],
    globalUse: Counts = {}
  let cost = 0,
    minutes = 0,
    missing = 0,
    serial = 0,
    highest = 0,
    lowest = Infinity
  const charge = (s: State, title: string, amount: number) => {
    assert.ok(Ledger.post(s.l, 'menu' + ++serial, title, -amount * 100, s.t))
    cost += amount
  }
  const billing = checkout(charge, (s, min) => {
    minutes += min
    s.t += min * 60
  })
  for (let d = 1; d <= 100; d++) {
    s.t = (d - 1) * D + 7 * H
    Supply.tick(s)
    const q = optimize(s)
    season.push(q)
    if (!q) {
      missing++
      continue
    }
    highest = Math.max(q.price, highest)
    lowest = Math.min(q.price, lowest)
    const items = counts(q.ids)
    minutes += total(q.ids, (k) => eatingMinutes(product(k)))
    for (const k of q.ids) {
      globalUse[k] = (globalUse[k] || 0) + 1
    }
    G.act(s, 'grocer', 'mart', { items, coupon: !!G.coupon(s) && q.price >= 30 }, billing)
    for (const k of q.ids) assert.ok(P.take(s, k))
    assert.ok(Supply.valid(s) && G.valid(s))
  }
  const n = season.length - missing
  return {
    days: n,
    cost: round(cost / n),
    minutes: round(minutes / n),
    highest,
    lowest,
    gaps: season.flatMap((q, i) => (q ? [] : [i + 1])),
    common: Object.entries(globalUse)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10),
    body: body(season, 100),
  }
}
const long = process.argv.includes('--season')
  ? {
      flexible: flexible(),
      repeat: [0, 4, 7, 12, 13, 14, 15, 16].map((i) => ({
        name: menus[i].name,
        body: body(menus[i], 100),
        trial: trial(menus[i], 1, 100, 3),
        shelf: trial(menus[i], 1, 100, 6, true),
      })),
    }
  : null
function cooking() {
  let s = start(12)
  s.lastRest = s.lastMeal = s.t
  const q: CookReport = { outlays: 0, minutes: 0, plates: [], reason: '' }
  const commit = (...args: WorldCommand) => {
    const result = (stove.handles(s, ...args) ? stove : retail).play(s, ...args)
    if (result.error || result.s.failure) {
      q.reason = result.error || result.s.failure
      return false
    }
    if (args[0] !== 'wait') q.minutes += (result.s.t - s.t) / 60
    q.outlays += (s.l.cash - result.s.l.cash) / 100
    s = result.s
    return true
  }
  if (!commit('grocer', 'mart', { items: { d13: 1, d17: 1 } })) return q
  q.equipment = q.outlays
  if (!commit('grocer', 'market', { items: { f97: 3, f48: 1, f43: 2, f32: 1 } })) return q
  q.food = q.outlays - q.equipment
  for (const [i, ids] of [
    ['f97', 'f48'],
    ['f97', 'f43'],
    ['f97', 'f43'],
  ].entries()) {
    if (i > 0 && (!commit('wait', 180) || !commit('wait', 60))) return q
    if (!commit('kitchen', 'start', 'van-' + ids.join('-'))) return q
    const box = Kitchen.boxes(s)[0]
    if (!box) {
      q.reason = '本次未能出锅。'
      return q
    }
    if (!commit('kitchen', 'eat', String(box.id))) return q
    q.plates.push(box.name)
    if (i === 0 && !commit('ration', 'f32', 'eat')) return q
  }
  if (!commit('kitchen', 'wash')) return q
  assert(s.provisions && s.cabin)
  q.cells = s.provisions.cells
  q.wet = round(s.cabin.water)
  return q
}
const summary = { seed, zone, peak, catalog: P.all.length, winner, result, long, cooking: cooking() }
if (process.argv.includes('--json')) console.log(JSON.stringify(summary))
else {
  console.log({ seed, zone, peak, catalog: P.all.length, winner, long, cooking: summary.cooking })
  console.table(
    result.map(({ name, composition: c, body: b, early: a, reserve: r, middle: m, cold: w }) => ({
      name,
      kcal: c.kcal,
      fatigue: b.fatigue,
      strain: b.strain,
      slow: b.slow,
      empty: b.first,
      cost: a.bill,
      cover: a.complete,
      stock: r.complete,
      spent: r.food,
      kit: r.kit,
      time: r.minutes,
      waste: r.expired,
      middle: m.bill,
      cold: w.bill,
      supplied: w.complete,
    }))
  )
}

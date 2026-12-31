import { H, D, when } from './calendar.ts'
import { assertRule, reject } from './rejection.ts'
import {
  isSide,
  isPantry,
  sides as sideKeys,
  type PantryState,
  type FoodBox,
  type StoreState,
  type StoreUi,
  type Lot,
  type Good,
} from './grocer-state.ts'
import type { Order } from './platform-state'
import type { SeedApi, WorldState } from './state'
import type { createSupply } from './supply'
type State = Omit<StoreState, 'eaten' | 'kitchen'> & {
  eaten: { at: number; label: string; groups?: number; full?: boolean; batch?: number }[]
  kitchen?: { boxes: FoodBox[] }
}
type Weather = { temp: number; rh: number }
type Trace = { warm?: number; frost?: number; blemish?: string; reheated?: number }
type Services = {
  W: { instrument(s: State, k: string): number; weather(s: State, t: number, zone: number): Weather }
  WorldSeed: SeedApi
  Garage: { model(s: State): string }
  Outfit: { effects(s: State): { ice: number; wrap: number } }
  Moisture: { humidity(c: NonNullable<WorldState['cabin']>): number }
  Provisions: {
    item(k: string): Good | null
    payload(s: State): number
    mass(k: string): number
    capacity(s: State): number
    packed(s: State, id: string): boolean
  }
  Metabolism: {
    profile(label: string): { groups: number }
    ingest(s: State, label: string, opts: { side: boolean }): void
  }
  Supply: Pick<ReturnType<typeof createSupply>, 'quote'>
  Palate: { level(s: State): number }
  htmlText(label: string): string
}
type Note = { note(s: State, title: string, message: string): void }
type Api = Note & {
  counter?(this: void, s: State, name: string, price: number): void
  pay(this: void, s: State, name: string, price: number): void
  purchase(s: State, id: string, qty: number, name: string, price: number): void
  advance(s: State, min: number): void
  eat(s: State, label: string): void
}
type Entry = { name: string; days: number; group?: string; kind?: string }
export function createPantry(services: Services) {
  const pick = {
    meal: { name: '封装便当', days: 9, groups: services.Metabolism.profile('便当').groups },
    veg: { name: '海带萝卜拌菜', days: 2, groups: services.Metabolism.profile('海带萝卜拌菜').groups, price: 6 },
    egg: { name: '茶叶蛋', days: 2, groups: services.Metabolism.profile('茶叶蛋').groups, price: 4 },
    fruit: { name: '小苹果', days: 4, groups: services.Metabolism.profile('小苹果').groups, price: 5 },
  }
  const gear = {
    bag: { name: '隔热袋', price: 48, desc: '随身带，减轻冷热变化对包装的影响。' },
    box: { name: '干燥箱', price: 86, desc: '固定在车上，挡住窗边的潮气。无车时收起。' },
  }

  const groupNames = ['谷薯主食', '鱼肉蛋豆', '蔬菜水果']
  const type = (key: string): Entry | null =>
    key === 'meal' || isSide(key) ? pick[key] : services.Provisions?.item(key)
  const hasVan = (s: State) => services.Garage?.model(s) !== 'none'
  const bounded = (n: number) => Math.max(0, Math.min(1, n))
  const whole = (n: number) => Number.isSafeInteger(n) && n >= 0
  const order = (a: Lot, b: Lot) => a.until - b.until || a.id - b.id
  const byLabel = (a: Lot, b: Lot) =>
    (a.printed || Infinity) - (b.printed || Infinity) || String(a.id).localeCompare(String(b.id))
  const shortLife = (s: State, t = s.t) =>
    1 + (((services.WorldSeed.at(s.seed, 17 * Math.floor(t / D), 'pantry.days') % 3) + 3) % 3)
  const expiry = (lot: Lot) => when(lot.printed)
  const stock = (p: PantryState, key: string, t: number) =>
    p.lots.reduce((n, x) => n + (x.key === key && x.until > t ? x.qty : 0), 0)

  function receive(p: PantryState, t: number, key: string, qty: number, days: number) {
    const until = t + days * D
    const lot: Lot = { id: ++p.serial, key, qty, born: t, printed: until, until, warned: false }
    p.lots.push(lot)
    p.lots.sort(order)
    return lot
  }

  function initial(s: State) {
    const p: PantryState = {
      serial: 0,
      at: -1,
      lots: [],
      snacks: [],
      waste: 0,
      bag: false,
      box: false,
      strain: 0,
    }
    if (s.meals > 0) receive(p, s.t, 'meal', s.meals, pick.meal.days)
    return p
  }

  const state = (s: State) => s.pantry || initial(s)
  function ensure(s: State) {
    const p = (s.pantry ||= initial(s))
    if (!p.serial && s.meals > 0) receive(p, s.t, 'meal', s.meals, pick.meal.days)
    return p
  }

  function tag(s: State, channel = 'local') {
    return channel === 'local' && s.loc === 1
      ? '渔港临期批 · 余 ' + shortLife(s, s.t + 600) + ' 天'
      : '封装应急饭 · 标期 9 天'
  }

  function excess(s: State, key: string, n: number) {
    const p = services.Provisions
    return p ? Math.max(0, p.payload(s) + p.mass(key) * n - p.capacity(s)) : 0
  }
  function checkMass(s: State, key: string, n: number) {
    if (excess(s, key, n)) reject('食袋已经装不下了。')
  }
  function add(s: State, count: number, channel = 'local') {
    if (!whole(count) || count < 1) reject('份数不对。')
    if (channel !== 'office') checkMass(s, 'meal', count)
    const p = ensure(s)
    const days = channel === 'local' && s.loc === 1 ? shortLife(s) : pick.meal.days
    const lot = receive(p, s.t, 'meal', count, days)
    s.meals = stock(p, 'meal', s.t)
    return lot
  }

  function take(p: PantryState, key: string, t: number, batch?: number) {
    const i = p.lots.findIndex((x) => x.key === key && x.until > t && (batch === undefined || batch === x.id))
    if (i < 0) return null
    const lot = p.lots[i]
    if (--lot.qty === 0) p.lots.splice(i, 1)
    else delete lot.left
    return lot.id
  }

  function consume(s: State) {
    const p = ensure(s)
    const id = take(p, 'meal', s.t)
    s.meals = stock(p, 'meal', s.t)
    if (id === null) return false
    p.served = { at: s.t, id }
    return true
  }

  function meal(s: State, label: string) {
    const p = ensure(s)
    const entry = s.eaten.at(-1)
    if (label === '便当' && entry?.label === label && entry.at === s.t && p.served?.at === s.t)
      entry.batch = p.served.id
    delete p.served
  }

  function openBottle(s: State, lot: Lot, left: 500 | 1000) {
    const p = ensure(s)
    if (lot.qty > 1) {
      const sealed = { ...lot, id: ++p.serial, qty: lot.qty - 1 }
      delete sealed.left
      delete sealed.opened
      p.lots.push(sealed)
      lot.qty = 1
    }
    lot.left = left
    lot.opened ??= s.t
    lot.until = Math.min(lot.until, lot.opened + D)
    p.lots.sort(order)
  }

  function trace(rows: readonly Trace[]) {
    return {
      warm: Math.max(0, ...rows.map((r) => r.warm || 0)),
      frost: Math.max(0, ...rows.map((r) => r.frost || 0)),
    }
  }

  function mark(row: Trace, seconds: number, temp: number, cover = 1, ice = 1) {
    if (!(seconds > 0)) return 0
    const heat = Math.round(seconds * bounded((temp - 6) / 16) * cover * ice)
    const cold = Math.round(seconds * bounded((-temp - 3) / 18) * cover)
    if (heat) row.warm = (row.warm || 0) + heat
    if (cold) row.frost = (row.frost || 0) + cold
    return heat
  }

  function handling(
    s: State,
    row: Lot | FoodBox,
    v: Pick<Order, 'kind' | 'placed' | 'due' | 'from' | 'zone' | 'express'>
  ) {
    row.arrived = s.t
    const meal = !('key' in row)
    if (!meal && !sensitive(type(row.key))) return
    const start = v.placed + (meal ? 8 : 12) * 60
    const mid = Math.floor((start + v.due) / 2)
    const cover = v.express ? 0.31 : 0.58
    const track = (a: number, b: number, zone: number, wrap: number) => {
      for (let t = a; t < b;) {
        const end = Math.min(b, (Math.floor(t / H) + 1) * H)
        mark(row, end - t, services.W.weather(s, Math.floor((end + t) / 2), zone).temp, wrap)
        t = end
      }
    }
    const cool = meal ? Math.max(start, row.hotUntil) : start
    track(cool, mid, v.from, cover)
    track(Math.max(mid, cool), v.due, v.zone, cover)
    track(Math.max(v.due, cool), s.t, v.zone, 1)
  }

  function sensitive(entry?: Entry | null) {
    return (
      !!entry &&
      entry.group !== '冷冻' &&
      (entry.days <= 3 || ['叶菜瓜果', '生鲜', '水果', '冷柜', '熟食'].includes(entry.group ?? ''))
    )
  }

  function change(row?: Trace) {
    const cold = row?.frost || 0,
      hot = row?.warm || 0
    const strength = (cold + hot * 0.72) / H
    return Math.round(14 * (1 - Math.exp(-strength / 5)))
  }

  function condition(row?: Trace | null) {
    return [
      row?.blemish,
      (row?.frost ?? 0) >= 900 ? '像在冷处放过' : null,
      (row?.warm ?? 0) >= 900 ? '像在暖处放过' : null,
      row?.reheated != null ? '已回热' : null,
    ]
      .filter(Boolean)
      .join(' · ')
  }
  function season<T extends { taste: number }>(entry: T, row?: Trace | null): T {
    const n = change(row ?? undefined) + (row?.blemish ? 5 : 0)
    return n && entry.taste ? { ...entry, taste: Math.max(1, entry.taste - n) } : entry
  }

  function climate(s: State, p: PantryState, w: Weather) {
    const temp = hasVan(s) ? (s.cabin?.temp ?? w.temp) : w.temp
    const cover = p.bag ? 0.5 : 1
    const ice = services.Outfit?.effects(s)?.ice ?? 1
    return { temp, cover, ice }
  }
  function ageBox(s: State, row: FoodBox, room: ReturnType<typeof climate>) {
    if (row.expires <= s.t) return
    const from = Math.max(s.t - H, row.arrived ?? row.at ?? 0)
    const held = Math.max(0, Math.min(s.t, row.hotUntil) - Math.max(from, row.reheated ?? from))
    const elapsed = s.t - from - held
    const heat = mark(row, elapsed, room.temp, room.cover, room.ice)
    row.expires -= 60 * Math.round((0.8 * heat) / 60)
    row.hotUntil = Math.min(row.hotUntil, row.expires)
  }

  function validTrace(row: Trace) {
    return [row.warm, row.frost].every((n) => n === undefined || (whole(n) && n <= 101 * D))
  }
  function validBox(row: FoodBox, t: number) {
    if (!validTrace(row)) return false
    if (row.arrived !== undefined && (!whole(row.arrived) || row.arrived > t || row.arrived < (row.at ?? 0)))
      return false
    if (
      row.reheated !== undefined &&
      (!whole(row.reheated) ||
        row.reheated > t ||
        row.reheated < (row.arrived ?? row.at ?? 0) ||
        row.hotUntil < row.reheated ||
        row.hotUntil > row.reheated + 20 * 60)
    )
      return false
    return true
  }

  function loss(s: State, p: PantryState, w: Weather, perishable = false) {
    const vehicle = hasVan(s)
    const c = vehicle ? s.cabin : null
    const temp = c?.temp ?? w.temp
    const rh = c ? services.Moisture.humidity(c) : w.rh
    const heat = bounded((perishable ? temp - 12 : Math.max(-temp - 10, temp - 12)) / 18)
    const damp = bounded((rh - 78) / 28 + (c?.trim || 0) / 160 + (c?.water || 0) / 600)
    return (
      0.09 * heat * (p.bag ? 0.28 : 1) +
      0.09 * damp * (p.box && vehicle ? 0.15 : 1) +
      (vehicle ? 0 : p.bag ? 0.13 : 0.27)
    )
  }

  function stockLoss(s: State, p: PantryState, lot: Lot, w: Weather, base: number) {
    const kind = type(lot.key)
    if (!kind?.kind) return base
    const temp = hasVan(s) ? (s.cabin?.temp ?? w.temp) : w.temp
    const loose = temp > 6 ? Math.min(3, (temp - 6) / 5) : 0
    const gear = services.Outfit?.effects(s)
    if (kind.group === '冷冻') return base + bounded((temp + 8) / 12) * 1.4 * (p.bag ? 0.5 : 1) * (gear?.ice ?? 1)
    if (lot.opened !== undefined) return loose * 0.25 * (p.bag ? 0.5 : 1)
    if (sensitive(kind))
      return base + (kind.days === 1 ? 1.2 : 0.42) * loose * (p.bag ? 0.5 : 1) * (temp > 6 ? (gear?.ice ?? 1) : 1)
    return (
      base *
      Math.min(services.Provisions?.packed(s, 'd29') ? 0.36 : 1, gear?.wrap ?? 1) *
      (kind.days > 14 ? 0.24 : 0.69) *
      (s.provisions?.goods?.d20?.qty ? 0.25 : 1)
    )
  }

  function countAt(s: State, t = s.t) {
    const p = state(s)
    const hours = Math.max(0, Math.floor(t / H) - Math.floor(s.t / H))
    const maxLoss =
      0.09 * (p.bag ? 0.28 : 1) + 0.09 * (p.box && hasVan(s) ? 0.15 : 1) + (hasVan(s) ? 0 : p.bag ? 0.13 : 0.27)
    return stock(p, 'meal', t + hours * Math.ceil(maxLoss * 60) * 60)
  }

  function expire(s: State, api?: Note) {
    if (!s.pantry && !s.meals) return
    const p = ensure(s)
    if (p.served && p.served.at < s.t) delete p.served
    const removed: string[] = []
    p.lots = p.lots.filter((lot) => {
      if (lot.until > s.t) return true
      p.waste += lot.qty
      const reason = lot.printed <= s.t ? '已过标期' : lot.opened != null ? '开过封' : '存放情况拿不准'
      removed.push((type(lot.key)?.name ?? lot.key) + ' × ' + lot.qty + '（' + reason + '）')
      return false
    })
    s.meals = stock(p, 'meal', s.t)
    if (removed.length) api?.note?.(s, '清出食袋', removed.join('、') + '。这批没再留。')
  }

  function nutrition(s: State) {
    const from = s.t - 5 * D
    const days = [0, 0, 0, 0, 0]
    const meals = new Set()
    for (let i = s.eaten.length - 1; i >= 0 && s.eaten[i].at > from; i--) {
      const meal = s.eaten[i]
      const d = Math.floor((s.t - meal.at) / D)
      if (d < 0 || d >= 5) continue
      days[d] |= meal.groups ?? services.Metabolism.profile(meal.label)?.groups ?? 0
      if (meal.full !== false) meals.add(d)
    }
    for (const snack of s.pantry?.snacks || []) {
      if (snack.at <= from || snack.at > s.t) continue
      days[Math.floor((s.t - snack.at) / D)] |= pick[snack.key].groups
    }
    const seen = groupNames.map((_, i) => days.filter((mask) => mask & (1 << i)).length)
    const ready = meals.size >= 3 && s.t - (s.started ?? 0) >= 3 * D
    const missing = ready ? groupNames.filter((_, i) => seen[i] < Math.min(meals.size - 1, i === 0 ? 3 : 2)) : []
    const plain = ready && services.Palate.level(s) > 58
    const message = !ready
      ? '先记下这几顿。'
      : missing.length
        ? '这几天少见' + missing.join('、') + '。'
        : plain
          ? '好几天都是同一个味道，惦记起别的菜了。'
          : '几样饭菜换着吃，今天也有点盼头。'
    return { days: meals.size, seen, missing, plain, ready, message }
  }

  const recovery = (s: State) => 1 - 0.04 * Math.max(0, (s.pantry?.strain || 0) - 1)

  function tick(s: State, api: Note & { weather(s: State): Weather }) {
    if (s.t % H !== 0 || s.pantry?.at === s.t) return
    const p = ensure(s)
    p.at = s.t
    const boxes = [...(s.kitchen?.boxes || []), ...(s.platform?.food || [])]
    if (p.lots.length || boxes.length) {
      const w = api.weather(s)
      const room = climate(s, p, w)
      for (const box of boxes) ageBox(s, box, room)
      if (p.lots.length) {
        const rate = loss(s, p, w)
        const perishable = loss(s, p, w, true)
        for (const lot of p.lots) {
          const seconds = Math.min(H, s.t - (lot.opened ?? lot.arrived ?? lot.born))
          const kind = type(lot.key)
          const fragile = sensitive(kind)
          if (fragile) mark(lot, seconds, room.temp, room.cover, room.ice)
          lot.until -=
            60 *
            Math.round(
              (stockLoss(s, p, lot, w, fragile || kind?.group === '冷冻' ? perishable : rate) * seconds) / 60
            )
        }
        p.lots.sort(order)
        expire(s, api)
        const due = p.lots
          .filter((x) => !x.warned && x.printed <= s.t + 12 * H)
          .sort((a, b) => a.printed - b.printed)
        for (const lot of due) lot.warned = true
        if (due.length)
          api.note(
            s,
            '食袋里的日期',
            due.map((x) => (type(x.key)?.name ?? x.key) + ' × ' + x.qty).join('、') +
              '。包装上最早的日期是 ' +
              expiry(due[0]) +
              '。'
          )
      }
    }
    p.snacks = p.snacks.filter((x) => x.at > s.t - 5 * D)
    if (s.t % D !== 6 * H) return
    const n = nutrition(s)
    const old = p.strain
    const narrow = n.ready && (n.plain || n.missing.length > 0)
    p.strain = narrow ? Math.min(5, old + 1) : Math.max(0, old - 2)
    if (!old && p.strain) api.note(s, '饭菜记事', '拉开食袋，想起这几天吃的那几样。')
    if (n.plain && p.strain >= 4 && Math.floor(s.t / D) % 3 === 0) s.blue = Math.min(8, (s.blue || 0) + 1)
    if (p.strain >= 3 && old < 3) {
      s.blue = Math.min(8, (s.blue || 0) + 1)
      api.note(s, n.plain ? '又是这个味道' : '早起', '胳膊搭在椅背上，半天也提不起劲。')
    }
    if (old >= 3 && p.strain < 3 && n.ready) {
      s.blue = Math.max(0, (s.blue || 0) - 1)
      api.note(s, '早起', '收拾东西的时候，心情松快了些。')
    }
  }

  function sell(s: State, cmd: string, a: string, b: string, api: Api, spent = 0) {
    assertRule(cmd === 'pantry', '没找到这个摊位。')
    const p = ensure(s)
    expire(s, api)
    if (a === 'bag' || a === 'box') {
      const item = gear[a]
      assertRule(!p[a], '已经备好了。')
      assertRule(a !== 'box' || hasVan(s), '干燥箱要固定在车上。')
      const pay = api.counter || api.pay
      pay(s, item.name, item.price)
      api.advance(s, 10)
      p[a] = true
      api.note(s, item.name, item.desc + '旧包装的期限不会变长。')
      return
    }
    assertRule(isSide(b), '这里没有这种配菜。')
    const item = pick[b]
    if (a === 'buy') {
      checkMass(s, b, 1)
      api.purchase(s, b, 1, item.name, item.price)
      api.advance(s, 10 - spent)
      if (s.failure) return
      const lot = receive(p, s.t, b, 1, item.days)
      api.note(s, '打包 · ' + item.name, '第 ' + lot.id + ' 批，印着 ' + expiry(lot) + '。')
      return
    }
    assertRule(a === 'eat' || a === 'plate', '没有这份餐。')
    const plate = a === 'plate'
    assertRule(stock(p, b, s.t) > 0, '这份配菜已经不在食袋里了。')
    if (plate) {
      assertRule(consume(s), '没有可吃的便当。')
      api.eat(s, '便当')
    }
    services.Metabolism.ingest(s, item.name, { side: true })
    const batch = take(p, b, s.t)
    assertRule(batch !== null, '这份配菜已经不在食袋里了。')
    p.snacks.push({ at: s.t, key: b, batch })
    api.advance(s, plate ? 15 : 5)
    api.note(
      s,
      '吃过了',
      plate ? '打开一份便当，配着' + item.name + '吃完。' : '吃了一份' + item.name + '，正饭还得另算。'
    )
  }

  function summary(s: State) {
    const p = state(s)
    const first = p.lots.filter((x) => x.until > s.t).sort((a, b) => a.printed - b.printed)[0]
    if (!first) return '食袋空着。'
    const sides = p.lots.reduce((n, l) => n + (l.key !== 'meal' && l.until > s.t ? l.qty : 0), 0)
    return '便当 ' + stock(p, 'meal', s.t) + ' 份，其他 ' + sides + ' 份。最早标期 ' + expiry(first) + '。'
  }

  function recent(
    s: State,
    p: PantryState,
    label: StoreUi['label'],
    line: StoreUi['line'],
    note: StoreUi['note']
  ) {
    const entries = s.eaten
      .slice(-3)
      .concat(p.snacks.slice(-3).map((x) => ({ at: x.at, label: pick[x.key].name })))
    const dishes = entries
      .filter((e) => e.at > s.t - 5 * D && e.at <= s.t)
      .sort((a, b) => a.at - b.at)
      .slice(-3)
      .map((e) => services.htmlText(e.label))
    const memory = dishes.length ? label('记得最近吃过') + note(dishes.join('、')) : ''
    if (services.W.instrument(s, 'body') < 2) return memory
    const n = nutrition(s)
    return (
      memory +
      label('知身 · 近五天估算') +
      groupNames.map((name, i) => line(name, n.seen[i] + ' 天吃过')).join('') +
      note(n.message)
    )
  }
  function view(s: State, { label, line, note, row }: StoreUi) {
    const p = state(s)
    const live = p.lots.filter((x) => x.until > s.t).sort(byLabel)
    const counts = sideKeys.filter((key) => stock(p, key, s.t))
    const meals = stock(p, 'meal', s.t)
    const protectedBy = [p.bag && '隔热袋', p.box && hasVan(s) && '干燥箱'].filter(Boolean)
    const source = hasVan(s) ? '放在车里' : '随身携带，路上颠簸'
    const table = live
      .filter((lot) => Object.hasOwn(pick, lot.key))
      .map((lot) =>
        line(
          '第 ' + lot.id + ' 批 · ' + (type(lot.key)?.name ?? lot.key) + ' × ' + lot.qty,
          '标至 ' +
            expiry(lot) +
            (lot.opened != null ? ' · 已开封' : '') +
            (condition(lot) ? ' · ' + condition(lot) : '')
        )
      )
      .join('')
    return (
      label('食袋') +
      note(
        source +
          '。' +
          (protectedBy.length ? '已用' + protectedBy.join('、') + '。' : '') +
          '所列日期照包装抄录。'
      ) +
      (table || (live.length ? '' : note('没有存粮。'))) +
      (p.waste ? line('累计清出', p.waste + ' 份') : '') +
      (meals ? row('eat:meals', '打开便当', '应急米饭配豆干', '15 分钟') : '') +
      counts
        .map(
          (k) =>
            row('pantry:eat:' + k, '吃' + pick[k].name, '加餐，不能顶一顿正饭', '5 分钟') +
            (meals ? row('pantry:plate:' + k, '便当配' + pick[k].name, '各取一份', '15 分钟') : '')
        )
        .join('') +
      recent(s, p, label, line, note) +
      (p.strain >= 3 ? note('这阵子休息后也不大有精神。') : '')
    )
  }

  function counter(s: State, { row, line, label, note }: StoreUi) {
    const p = state(s)
    return (
      label('加菜 · 即食小份') +
      sideKeys
        .map((key) => {
          const item = pick[key]
          const q = services.Supply.quote(s, key, item.price)
          return q.stock > 0
            ? row(
                'pantry:buy:' + key,
                item.name,
                q.origin + ' · 余 ' + q.stock + ' 份 · 标期 ' + item.days + ' 天 · 10 分钟',
                '¥' + q.price
              )
            : line(item.name, '今日售罄')
        })
        .join('') +
      Object.entries(gear)
        .filter(([key]) => (key === 'bag' || key === 'box') && !p[key] && (key !== 'box' || hasVan(s)))
        .map(([key, x]) => row('pantry:' + key, x.name, x.desc + ' 10 分钟', '¥' + x.price))
        .join('') +
      note('买好收入食袋，可以单吃或配便当。')
    )
  }

  function valid(s: State) {
    const p = s.pantry
    if (!whole(s.meals)) return false
    if (p === undefined) return true
    if (!isPantry(p)) return false
    if (p.at !== -1 && (!whole(p.at) || p.at > s.t || p.at % H)) return false
    const ids = new Set<number>()
    let last: Lot | undefined
    for (const lot of p.lots) {
      const product = type(lot.key)
      if (
        !product?.days ||
        lot.id > p.serial ||
        ids.has(lot.id) ||
        lot.born > s.t ||
        lot.until <= s.t ||
        lot.printed < lot.until ||
        (last && order(last, lot) > 0) ||
        !validTrace(lot)
      )
        return false

      if (lot.arrived !== undefined && (lot.arrived < lot.born || lot.arrived > s.t)) return false
      if (
        lot.opened !== undefined &&
        (lot.opened < (lot.arrived ?? lot.born) ||
          lot.opened > s.t ||
          lot.qty !== 1 ||
          !lot.left ||
          lot.until > lot.opened + D)
      )
        return false
      if (lot.left !== undefined && lot.key !== 'v03') return false
      const days = (lot.printed - lot.born) / D
      if (lot.red !== undefined) {
        const q = services.Provisions?.item(lot.key)
        if (days !== 1 || !q || q.days < 2 || q.days > 7 || lot.qty !== 1) return false
      } else if (days !== product.days && !(lot.key === 'meal' && [1, 2, 3].includes(days))) return false
      ids.add(lot.id)
      last = lot
    }
    if (p.served && (p.served.id > p.serial || p.served.at !== s.t)) return false
    return stock(p, 'meal', s.t) === s.meals && p.snacks.every((x) => x.at <= s.t && x.batch <= p.serial)
  }

  return {
    gear,
    pick,
    openBottle,
    trace,
    handling,
    condition,
    byLabel,
    season,
    validTrace,
    validBox,
    ensure,
    stock,
    receive,
    take,
    excess,
    add,
    consume,
    countAt,
    expire,
    tick,
    meal,
    nutrition,
    recovery,
    sell,
    valid,
    view,
    counter,
    tag,
    summary,
  }
}

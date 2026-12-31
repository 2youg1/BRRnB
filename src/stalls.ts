import * as Schema from 'effect/Schema'
import type { DeepMutable } from 'effect/Types'
import { D, day as dayOf, minute, hm } from './calendar.ts'
import { boxed } from './luggage.ts'
import { assertRule as assert } from './rejection.ts'
import { natural, positive, type StoreServices } from './grocer-state.ts'
import type { Nutrients } from './nutrition'
import type { State as StoreState } from './kitchen-state'
import type { createPantry } from './pantry'
import type { createSupply } from './supply'
const stalls = Schema.Struct({
  day: positive,
  sales: Schema.Record(Schema.String, Schema.Tuple([natural, natural, natural])),
})
const kind = Schema.Literals(['hot', 'half', 'cup', 'flask'])
const isKind = Schema.is(kind)
const isStalls = Schema.is(stalls)
type Kind = typeof kind.Type
const serving = Schema.Struct({
  kind,
  id: Schema.String,
  price: positive,
  txn: Schema.String,
  at: natural,
  juice: Schema.optional(natural),
  hot: Schema.optional(natural),
  seated: Schema.optional(Schema.Literal(true)),
  open: Schema.optional(Schema.Literal(true)),
  wrap: Schema.optional(Schema.Literals(['fold', 'knot'])),
  ladle: Schema.optional(Schema.Literals(['middle', 'rim'])),
})
export const isServing = Schema.is(serving)
export type GuestOrder = DeepMutable<typeof serving.Type>
export type HawkerShift = GuestOrder | { kind: 'wok'; steps: string[] }
export type StallsState = DeepMutable<typeof stalls.Type>
export type StallWorld = Omit<StoreState, 'hawkerShift'> & {
  stalls?: StallsState
  hawkerShift?: HawkerShift
  flask?: { pulp?: number }
}
type State = StallWorld
type Recipe = Record<string, number>
type Meal = [string, Recipe, number, string]
type Stop = [number, string, number, number, string, number]
type Menu = Record<Kind, [string, number, number, string, Recipe]>
type Api = {
  advance(s: State, minutes: number): void
  note(s: State, name: string, message: string): void
  counter(s: State, name: string, price: number): void
}
type Services = Pick<StoreServices, 'Shangnanze' | 'Market'> & {
  W: StoreServices['W'] & {
    road(s: State, from: number, to: number): { min: number; fee: number; energy?: { total: number } }
  }
  Winter: {
    kitchen(
      s: State,
      z: number,
      d: number
    ): { start: number; finish: number; locked: boolean; limited: boolean; claimed: boolean; price: number }
    serve(s: State): void
  }
  Metabolism: {
    profile(food: string): Nutrients | null
    flaskWater: number
    gate(s: State, q: { kind: 'meal'; nutrients: Nutrients }): string
  }
  Hydration: { gate(s: State, ml: number): string }
  Pantry: ReturnType<typeof createPantry>
  Supply: ReturnType<typeof createSupply>
}
export function createStalls(services: Services) {
  const dishes: Meal[] = [
    ['鸡蛋焖饭', { meals: 1, egg: 1 }, 16, '蛋黄埋在饭底，摊主递过一把短柄勺。'],
    ['海带豆干烩饭', { meals: 1, veg: 1 }, 20, '汤汁沿着饭粒渗下去，吃到最后一勺还有海带。'],
    ['萝卜蛋花汤', { veg: 1, egg: 1 }, 12, '勺子一动，蛋花从萝卜底下浮上来。'],
    ['双蛋煎饭', { meals: 1, egg: 2 }, 22, '两个蛋，一个煎脆，一个拌在饭里。'],
    ['海带萝卜汤', { veg: 1 }, 9, '锅底只剩细丝，汤却是滚的。'],
    ['苹果杂粮粥', { meals: 1, fruit: 1 }, 14, '苹果煮得发透，铁勺磕在碗边。'],
  ]
  const routes: [string, number[], Stop[]][] = [
    [
      '夜班白汽',
      [0, 3, 1],
      [
        [6, '船坞北门', 355, 90, '焊工早班', 0],
        [0, '精工厂侧门', 630, 100, '机台轮休', 1],
        [18, '干船坞坡下', 930, 105, '短工签退', 0],
        [12, '雪线站候车层', 1150, 100, '末班晚点', 1],
      ],
    ],
    [
      '海边小灶',
      [1, 4, 2],
      [
        [1, '水产厅后门', 305, 100, '早市开秤', 0],
        [13, '筒仓廊下', 555, 95, '卸粮交班', 1],
        [7, '防波堤背面', 745, 85, '午船靠岸', 0],
        [19, '疗养院车棚', 1015, 80, '护工换班', 1],
      ],
    ],
    [
      '旧报纸',
      [2, 0, 5],
      [
        [14, '红砖巷口', 395, 85, '菜摊开张', 0],
        [2, '布草行雨檐', 660, 100, '早工散班', 1],
        [8, '校车站西侧', 980, 105, '晚课之前', 1],
        [20, '装订所门前', 1250, 80, '夜校散课', 0],
      ],
    ],
    [
      '一刻钟',
      [5, 2, 4],
      [
        [21, '苹果棚门口', 330, 85, '早市分筐', 0],
        [9, '公交总站', 600, 100, '末批早班', 1],
        [3, '商厦西门', 880, 95, '餐厅换岗', 1],
        [15, '打印店外廊', 1190, 110, '写字楼熄灯', 1],
      ],
    ],
    [
      '等一班车',
      [3, 0, 2],
      [
        [16, '长途客车棚', 390, 115, '首班发车', 1],
        [4, '东站候车层', 695, 110, '午车晚点', 1],
        [10, '空港快线出口', 995, 105, '机务交接', 1],
        [22, '冷库风幕外', 1230, 105, '冷链夜班', 0],
      ],
    ],
    [
      '南环二灶',
      [1, 3, 5],
      [
        [17, '调机站岗亭', 350, 100, '调车点名', 1],
        [5, '城南货场车棚', 650, 115, '司机换班', 1],
        [11, '中试车间后门', 960, 100, '白班下线', 0],
        [23, '展馆卸货坡', 1225, 110, '撤场点数', 0],
      ],
    ],
  ]
  const map = new Map<number, number>()
  routes.forEach(([, , stops], i) => stops.forEach(([z]) => map.set(z, i)))
  const stamp = (day: number, z: number) => String(100 * day + z)
  const keyNames: Record<string, string> = { meals: '米饭', egg: '鸡蛋', veg: '海带萝卜', fruit: '苹果' }
  const number = (n: number) => Number.isSafeInteger(n) && n >= 0
  const round = (n: number) => Math.ceil(n / 5) * 5
  const ticket = (s: State, z: number, d: number) =>
    dayOf(s) === d && s.stalls?.day === d ? s.stalls.sales[z] || [0, 0, 0] : [0, 0, 0]
  function route(s: State, index: number, d: number) {
    const [name, menu, stops] = routes[index]
    const forecast = services.W.forecast(s, d)
    const network = services.Shangnanze.network(services.W.zones, forecast.storm)
    let last = 0
    return stops.map(([z, spot, time, duration, shift, covered], i) => {
      const id = stamp(d, z)
      const rnd = services.W.seedAt(s.seed, 936141 + d * 197 + z, 'stalls.stock', d, z)
      const market = services.Market.signal(s, z, d)
      const run = i ? network[stops[i - 1][0]][z].min + 15 : 0
      const delayed = [4, 12, 16].includes(z)
      const extra = delayed ? (forecast.storm ? 35 : (rnd % 5) * 5) : market.rate > 0 ? 10 : 0
      const first = Math.max(round(last + run), time + extra + 5 * (((rnd >>> 5) % 7) - 3))
      const finish = Math.min(1425, first + duration + ((rnd >>> 11) % 4) * 5)
      last = finish
      const dish = menu[(rnd >>> 16) % menu.length]
      const [food, recipe, minutes, text] = dishes[dish]
      const gate = services.Winter.kitchen(s, z, d)
      const start = Math.max(first, gate.start * 60)
      const end = Math.min(finish, gate.finish * 60)
      const closed =
        !covered && forecast.storm
          ? '冻雨，没支篷。'
          : gate.locked
            ? '这条街今天停火。'
            : start + minutes > end
              ? '供热时段错开了。'
              : ''
      const count = 3 + ((rnd >>> 21) % 4)
      return {
        id,
        z,
        spot,
        d,
        name,
        food,
        recipe,
        minutes,
        text,
        shift,
        covered,
        extra,
        closed,
        start: closed ? first : start,
        end: closed ? finish : end,
        count,
        limited: gate.limited,
        claimed: gate.claimed,
        surcharge: gate.price,
      }
    })
  }
  type Point = ReturnType<typeof route>[number]
  function quote(s: State, point: Point) {
    const { z, d, start, end, closed, recipe, minutes, count } = point
    const today = dayOf(s)
    const distance = s.loc === z ? { min: 0, fee: 0 } : services.W.road(s, s.loc, z)
    const now = today === d ? minute(s) : 0
    const eta = now + (today === d ? distance.min : 0)
    const [hot, take, pour] = ticket(s, z, d)
    const half = (hot * (recipe.meals || 0) + take) % 2
    const source = { ...s, loc: z }
    const stock: Record<string, number> = {}
    const unit: Record<string, number> = {}
    for (const k of ['meals', 'egg', 'veg', 'fruit'] as const) {
      const q =
        k === 'meals'
          ? services.Supply.shop(source, k)
          : services.Supply.quote(s, k, services.Pantry.pick[k].price, z)
      unit[k] = k === 'meals' ? q.price / 2 : q.price
      stock[k] = k === 'meals' ? q.stock * 2 + half : q.stock
    }
    const needed = Object.entries(recipe)
    const cost = needed.reduce((sum, [k, n]) => sum + n * unit[k], 0)
    const portions = Math.min(count - hot, ...needed.map(([k, n]) => Math.floor(stock[k] / n)))
    const discount = !!(s.items.cup || (s.items.flask && !boxed(s, 'flask')))
    const price = Math.max(7, Math.round(cost * 0.75) + 2) + (discount ? 0 : 2) + point.surcharge
    const paused = closed || (!point.claimed ? '' : '今天的热食票用过了。')
    const timing = (t: number) =>
      d !== today || now < start ? '还没到站。' : now >= end ? '已收摊。' : now + t > end ? '来不及做完了。' : ''
    const missing = needed.find(([k, n]) => stock[k] < n)
    const shortage = hot >= count ? '这一锅卖完了。' : missing ? '缺' + keyNames[missing[0]] + '。' : ''
    const reason = paused || timing(minutes) || shortage
    const left = Math.min(2 - take, stock.meals)
    const over = services.Pantry.excess(s, 'meal', 1)
    const packReason =
      closed ||
      timing(5) ||
      (take >= 2 ? '拆卖限两盒。' : !left ? '本地便当已售空。' : '') ||
      (over ? '食袋装不下这盒便当，还得腾出 ' + Math.ceil(over) + ' 克。' : '')
    const flaskReason =
      paused ||
      timing(8) ||
      (boxed(s, 'flask')
        ? '保温壶扣在周转箱里。'
        : !s.items.flask
          ? '得自带保温壶。'
          : s.flask?.sips
            ? '先喝完壶里的水。'
            : pour
              ? '今天续过壶了。'
              : !stock.fruit
                ? '苹果用完了。'
                : '')
    const cupReason =
      paused ||
      timing(5) ||
      (pour ? '今天调过苹果水了。' : !stock.fruit ? '苹果用完了。' : '') ||
      services.Hydration.gate(s, services.Metabolism.flaskWater)
    const reachable = d >= today && !paused && !shortage && Math.max(start, eta) + minutes <= end
    return {
      ...point,
      reason,
      price,
      discount,
      stock: portions,
      open: !reason,
      reachable,
      eta,
      min: distance.min,
      fee: distance.energy?.total ?? distance.fee,
      half,
      take,
      left,
      packReason,
      unitPrice: Math.ceil(unit.meals) + 2,
      flaskReason,
      cupReason,
      cupPrice: unit.fruit + 1 + point.surcharge,
      pourPrice: unit.fruit + 2 + point.surcharge,
    }
  }
  const locate = (s: State, z: number, d: number) => {
    const i = map.get(z)
    if (i !== undefined) return route(s, i, d).find((p) => p.z === z)
  }
  const local = (s: State) => {
    const p = locate(s, s.loc, dayOf(s))
    assert(p, '摊车不经这条街。')
    return quote(s, p)
  }
  function board(s: State, d = dayOf(s)) {
    if (!number(d) || d < 1 || d > 100) return []
    return routes
      .flatMap((_, i) => route(s, i, d))
      .map((p) => quote(s, p))
      .sort((a, b) => a.start - b.start || a.z - b.z)
  }
  function next(s: State, d?: number) {
    return board(s, d)
      .filter((p) => p.reachable)
      .sort((a, b) => {
        const cost = (p: ReturnType<typeof quote>) => Math.max(p.eta, p.start) + p.min * 0.6 + p.fee
        return cost(a) - cost(b)
      })
  }
  function hint(s: State, d = dayOf(s)) {
    const p = next(s, d)[0]
    return p
      ? services.W.zones[p.z][0] + ' · ' + p.spot + '，' + hm(p.start) + '–' + hm(p.end) + '，' + p.food + '。'
      : ''
  }
  function valid(s: State) {
    const v = s.stalls
    if (v === undefined) return true
    if (!isStalls(v) || v.day > dayOf(s) || !Object.keys(v.sales).length) return false
    return Object.entries(v.sales).every(([key, a]) => {
      const z = Number(key)
      if (String(z) !== key) return false
      const [hot, take, pour] = a
      const p = locate(s, z, v.day)
      if (!p) return false
      if (p.closed || (!hot && !take && !pour) || hot > p.count || take > 2 || pour > 1) return false
      if (p.limited && (hot + pour > 1 || (hot + pour && v.day === dayOf(s) && !p.claimed))) return false
      const day = (v.day - 1) * D
      const sales = s.l.entries.filter(
        (e) => e.at >= day + p.start * 60 && e.at < day + p.end * 60 && e.amount < 0
      )
      return [p.food, '拆售便当', '热苹果水'].every(
        (name, i) =>
          sales.filter(
            (e) => e.label === p.name + ' · ' + name || (i === 2 && e.label === p.name + ' · 纸杯苹果水')
          ).length === a[i]
      )
    })
  }
  const lantern =
    '<svg class="s-lamp" viewBox="0 0 18 30" shape-rendering="crispEdges" aria-hidden="true">' +
    '<path fill="#1a1321" d="M8 0h2v5h4v2h2v3h1v10h-2v2h-2v2H5v-2H3v-2H1V10h1V7h2V5h4Z"/>' +
    '<path fill="#bc4630" d="M5 7h8v2h2v10h-2v2H5v-2H3V9h2zM7 24h4v2h-1v4H8v-4H7z"/>' +
    '<path fill="#f9803e" d="M4 9h9v10H4z"/><path fill="#ffd078" d="M6 8h5v12H6zM4 12h9v1H4zm0 4h9v1H4zM6 5h5v1H6zm0 17h5v1H6z"/>' +
    '<path fill="#fff3c7" d="M6 10h2v5H6zM6 16h2v2H6z"/></svg>'
  const preview = (s: State) =>
    s.items.book || services.W.instrument(s, 'shop') >= 3 || services.W.instrument(s, 'info') >= 3
  const range = (p: Point) => hm(p.start) + '–' + hm(p.end)
  const schedule = (s: State, p: Point) =>
    minute(s) < p.start ? '开摊 ' + hm(p.start) : minute(s) >= p.end ? '已收摊' : '收摊 ' + hm(p.end)
  function link(s: State, { act }: { act(this: void, id: string, label: string, style: string): string }) {
    if (s.mode !== 'city' || s.loaded || s.journey || s.shift || s.bench) return ''
    const q = local(s)
    const selling = q.open || !q.packReason || !q.flaskReason || !q.cupReason
    const guide = preview(s)
    if (!selling && !guide && (q.closed || q.start > minute(s) + 90 || minute(s) >= q.start)) return ''
    const offer = q.open
      ? q.food
      : !q.packReason
        ? '单盒便当'
        : !q.flaskReason || !q.cupReason
          ? '热苹果水'
          : guide
            ? '出摊表'
            : '快到了'
    return act(
      'nav:stalls',
      lantern +
        '<span><b>交班小摊</b><small>' +
        q.spot +
        ' · ' +
        (q.closed ? '停摆' : schedule(s, q)) +
        '</small></span>' +
        '<strong>' +
        offer +
        '</strong>',
      's-hawker' + (selling ? ' trading' : '')
    )
  }
  function menu(s: State, p = local(s)): Menu {
    const meal = services.Metabolism.profile(p.food)
    const appetite = meal ? services.Metabolism.gate(s, { kind: 'meal', nutrients: meal }) : '今天没备这道菜。'
    return {
      hot: [p.food, p.price, p.minutes, p.reason || appetite, p.recipe],
      half: ['拆售便当', p.unitPrice, 5, p.packReason, { meals: 1 }],
      cup: ['纸杯苹果水', p.cupPrice, 5, p.cupReason, { fruit: 1 }],
      flask: ['热苹果水', p.pourPrice, 8, p.flaskReason, { fruit: 1 }],
    }
  }
  function order(s: State, kind: string, code: string, api: Api) {
    const p = local(s)
    const { z } = p
    const options = menu(s, p)
    assert(isKind(kind), '摊上没有这道菜。')
    const [name, price, minutes, reason, goods] = options[kind]
    assert(code === p.id + '.' + price, '车次或价钱有变，请重看价签。')
    assert(!reason, reason)
    assert((s.t % D) + minutes * 60 <= p.end * 60, '来不及做完了。')
    s.inside = null
    if (kind !== 'half') services.Winter.serve(s)
    api.counter(s, p.name + ' · ' + name, price)
    const receipt = s.l.entries.at(-1)
    assert(receipt, '还没拿到小票。')
    s.hawkerShift = { kind, id: p.id, at: s.t, price, txn: receipt.id }
    for (const [k, n] of Object.entries(goods)) {
      const qty = k === 'meals' ? Math.ceil((n - p.half) / 2) : n
      if (qty) services.Supply.remove(s, k, z, qty, 'sold')
    }
    if (s.stalls?.day !== p.d) s.stalls = { day: p.d, sales: {} }
    const counts = (s.stalls.sales[z] ??= [0, 0, 0])
    counts[kind === 'hot' ? 0 : kind === 'half' ? 1 : 2]++
    api.note(s, p.name + ' · 收款', name + ' ¥' + price + '，小票压在碗底。')
    api.advance(s, minutes - 2)
  }
  return Object.freeze({ board, local, hint, link, menu, order, valid, range, next, preview })
}

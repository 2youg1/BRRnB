import { day, minute as minuteOfDay, H, D, end } from './calendar.ts'
import { assertRule as assert } from './rejection.ts'
import {
  isSupplyKey,
  isGrocer,
  type StoreServices,
  type StoreState as State,
  type Good,
  type Bundle,
  type GrocerState,
  type Lot,
  type PantryState,
} from './grocer-state.ts'
import type { createPlatform } from './platform'
import type { createSupply } from './supply'
type Platform = ReturnType<typeof createPlatform>
type Supply = ReturnType<typeof createSupply>
type Channel = {
  id: string
  name: string
  hours: string
  min: number
  fee: number
  text: string
  start: number
  finish: number
  open: boolean
  reason: string
}
type Lane = [RegExp, number[], number[]]
type Water = [number, number]
type Terms = { spent: number; marked: Record<string, boolean>; cuts?: Record<string, number> }
export type ShelfItem = (Good | ReturnType<Platform['home']>[number]) & {
  stock: number
  zone: number
  price: number
  origin: string
  key: string
  category: string
  reason: string
  limit: number
  hint: string
  split?: string
  pack?: number
  lot?: string
}
type Ticket = Parameters<Platform['book']>[3]
export type GrocerApi = Parameters<Platform['book']>[2] & {
  counter(s: State, name: string, total: number): void
  advance(s: State, min: number, kind: 'handling' | 'errand'): void
  receive(s: State, item: Good, qty: number, id: string): void
}
type Services = StoreServices & {
  W: { power(s: State): { usable: number }; digital(s: State): number }
  Supply: Supply
  Platform: Platform
  Provisions: {
    item(id: string): Good | null
    all: readonly Good[]
    canReceive(s: State, lines: { id: string; qty: number }[]): string
  }
  Retail: { markdown(s: State, item: ShelfItem): number }
  Ledger: { network(s: State): { extra: number } }
  Pantry: {
    ensure(s: State): PantryState
    receive(p: PantryState, t: number, id: string, qty: number, days: number): Lot
  }
}
export function createGrocer(services: Services) {
  const shops = [
    '精工厂东门小铺',
    '栈桥杂货亭',
    '里巷便利店',
    '蓝线便利店',
    '东站夜窗',
    '司机驿站小卖部',
    '船用物资库小窗',
    '防波堤小铺',
    '青年公寓小卖部',
    '公交总站小窗',
    '机场便利店',
    '创客商店',
    '月台便利店',
    '港区供销社',
    '红砖烟杂铺',
    '地下商街小铺',
    '客运小卖部',
    '值班补给站',
    '海工杂货',
    '白塔小铺',
    '旧书供销部',
    '农资商店',
    '封签商店',
    '会务仓卖',
  ]
  const markets: Record<number, string> = {
    0: '北岸早市',
    1: '海鲜批发厅',
    2: '里巷菜场',
    4: '东站小菜厅',
    5: '铁路货站早市',
    6: '船坞北门市集',
    7: '渔排菜场',
    8: '西山早市',
    9: '山麓菜场',
    13: '散货码头早市',
    14: '红砖菜场',
    16: '北口早市',
    18: '修造厂集市',
    19: '退潮早市',
    20: '教工菜场',
    21: '果蔬交易棚',
    22: '冷链鲜货厅',
  }
  const marts: Record<number, string> = {
    0: '北岸工联超市',
    2: '沿河社区超市',
    3: '新湾百货食品馆',
    4: '站前百货超市',
    5: '城南仓储超市',
    8: '校园超市',
    9: '松岭商场',
    10: '航站生活馆',
    11: '园区生鲜超市',
    12: '雪线食品馆',
    13: '港区粮油超市',
    14: '红砖里超市',
    15: '地下商街超市',
    16: '环城超市',
    17: '编组站职工超市',
    19: '白塔生活馆',
    20: '师范街超市',
    22: '空港仓储超市',
    23: '会展生活馆',
  }
  const roundClock = [4, 5, 10, 12, 16, 17, 22]
  const packs: Record<string, number> = { meals: 2, heat: 3 }
  const quota: Record<string, [string, number, number, number]> = {
    meals: ['便当', 8, 2, 2],
    heat: ['暖贴', 9, 3, 3],
    egg: ['冷藏副食', 8, 4, 2],
    veg: ['蔬菜', 10, 4, 2],
    fruit: ['水果', 8, 4, 2],
    food: ['粮油调味', 10, 6, 4],
    noodle: ['泡面', 10, 6, 4],
    snack: ['零食', 12, 8, 5],
    drink: ['饮品', 8, 5, 3],
    supp: ['补充品', 2, 1, 1],
    daily: ['日用', 8, 5, 3],
  }
  const sources: Record<string, number[]> = {
    drink: [5, 8, 13, 17],
    supp: [8, 19],
    noodle: [13, 5, 12, 17],
    food: [13, 17, 21, 5],
    snack: [8, 13, 20, 5],
    daily: [0, 12, 17, 23],
  }
  const natural = (n: number) => Number.isSafeInteger(n) && n >= 0
  const plain = (v: unknown) =>
    v !== null &&
    typeof v === 'object' &&
    !Array.isArray(v) &&
    (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)
  const category = (item: Good) =>
    item.id === 'f32' || (item.kind === 'daily' && (/补剂|补充/.test(item.group) || item.nutrients))
      ? 'supp'
      : item.supply ||
        (item.kind === 'meal'
          ? 'meals'
          : item.kind === 'snack' && ['饮料', '冲泡'].includes(item.group)
            ? 'drink'
            : item.kind)
  const voucherText = '货款满 ¥60 领券，三天一次。五天内满 ¥30 抵 ¥6，抵扣单不再发券。'
  const coupon = (s: State) => (s.grocer?.coupon && s.grocer.coupon.until > s.t ? { ...s.grocer.coupon } : null)
  const today = (s: State): GrocerState =>
    s.grocer?.day === day(s)
      ? s.grocer
      : {
          day: day(s),
          sold: {},
          opened: {},
          used: {},
          water: s.grocer?.water || {},
          coupon: coupon(s),
          nextCoupon: s.grocer?.nextCoupon || 0,
        }
  const wave = (f: { low: number }) => (f.low <= -43 ? 2 : f.low <= -36 ? 1 : 0)
  const goods = () => services.Provisions.all
  const labelHour = (h: number) => String(h).padStart(2, '0') + ':00'
  const localKey = (z: number | string, id: string) => z + '/' + id
  const bundles = (s: State, k: Bundle) =>
    Math.floor(
      Math.max(0, Number(quota[k][1 + services.Supply.deliveryLevel(s)]) - (today(s).used[k] || 0)) / packs[k]
    )
  function reserve(s: State, k: Bundle, n: number) {
    const p = (s.grocer = today(s))
    p.used[k] = (p.used[k] || 0) + n * packs[k]
  }

  const threshold = 6
  const waterHours = 6
  const cups = 3
  const waterText = '本区便利店、超市实付合计每 ¥6 一杯。每笔留 6 小时，最多三杯。'
  const tickets = (s: State, z: number): Water[] =>
    s.grocer?.water?.[z]?.filter((r) => r[0] > s.t).map((r): Water => [r[0], r[1]]) || []
  const sum = (rows: Water[]) => rows.reduce((n, v) => n + v[1], 0)
  function spend(rows: Water[], n: number) {
    while (n > 0 && rows.length) {
      const qty = Math.min(rows[0][1], n)
      rows[0][1] -= qty
      n -= qty
      if (!rows[0][1]) rows.shift()
    }
  }
  function credit(s: State, total: number) {
    const book = ((s.grocer ??= today(s)).water ??= {})
    const rows = tickets(s, s.loc)
    rows.push([s.t + waterHours * H, total])
    spend(rows, sum(rows) - cups * threshold)
    book[s.loc] = rows
  }
  function water(s: State, z = s.loc) {
    const name = shops[z]
    const rows = tickets(s, z),
      paid = sum(rows),
      uses = Math.floor(paid / threshold)
    const need = uses >= cups ? 0 : threshold - (paid % threshold)
    const until = rows[0]?.[0] || 0
    const time = minuteOfDay(s),
      open = roundClock.includes(z) || (time >= 360 && time < 1380)
    const reason =
      s.loc !== z
        ? '要在开票街区接水。'
        : !open
          ? '水炉随店打烊，06:00 开。'
          : !uses
            ? '本区再消费 ¥' + need + ' 可接一杯。'
            : ''
    return { name, threshold, need, paid, until, uses, reason, text: waterText }
  }
  function draw(s: State) {
    if (!s.grocer?.water || water(s).reason) return false
    const rows = tickets(s, s.loc)
    spend(rows, threshold)
    s.grocer.water[s.loc] = rows
    return true
  }

  const stores = (z: number) => ({ shop: shops[z], market: markets[z], mart: marts[z] })
  function channels(s: State) {
    const z = s.loc,
      f = services.W.forecast(s),
      cold = wave(f)
    const night = roundClock.includes(z)
    const outage = Math.max(services.Disruption.freight(s, z).level, services.Disruption.freight(s, 5).level)
    const link = services.Shangnanze.network(services.W.zones, f.storm)[5][z]
    const transit =
      (f.storm ? 15 : 0) +
      Math.max(cold * 10, outage * 20) +
      (link.min > 45 && (cold || services.Pressures.has(s, 'relay')) ? 10 : 0)
    const ready = services.Platform.access(s)
    const rows: Channel[] = []
    function shelf(
      id: string,
      name: string,
      start: number,
      end: number,
      min: number,
      text: string,
      fee = 0,
      reason = ''
    ) {
      if (!name) return
      const t = minuteOfDay(s)
      const hours = start === 0 && end === 24 ? '全天' : labelHour(start) + '–' + labelHour(end)
      if (t < start * 60 || t >= end * 60) reason = '营业时间 ' + hours
      rows.push({ id, name, hours, min, fee, text, start, finish: end, open: !reason, reason })
    }
    shelf('shop', shops[z], night ? 0 : 6, night ? 24 : 23, 7, '取货快，散件略贵。')
    shelf(
      'market',
      markets[z],
      5,
      z === 1 ? 16 : 14,
      15 + (services.Pressures.has(s, 'weigh') ? 10 : 0),
      '鲜货按市价，收市前一小时菜果折价。'
    )
    shelf(
      'mart',
      marts[z],
      7,
      22,
      18,
      z === 3 ? '新湾大卖场，18 点后有少量临期饭。' : '便当和日用货架齐，按区调品。'
    )
    shelf(
      'online',
      '邻里购',
      0,
      24,
      33 + Math.max(link.min, 12) + transit,
      '货款满 ¥100 起送。' +
        (outage
          ? '支线改道，配送限量。'
          : cold
            ? '严寒限送，便当与暖贴按日限量。'
            : '城南仓配货，按体积重量计价。'),
      12,
      ready
    )
    return rows
  }

  const assortment: Record<string, Record<Good['kind'], number>> = {
    shop: { meal: 43, food: 19, snack: 65, daily: 39, noodle: 47, drink: 65 },
    market: { meal: 13, food: 72, snack: 28, daily: 30, noodle: 22, drink: 34 },
    mart: { meal: 72, food: 73, snack: 65, daily: 72, noodle: 71, drink: 66 },
    online: { meal: 80, food: 77, snack: 76, daily: 95, noodle: 80, drink: 78 },
  }
  const catalogEnd: Record<string, number> = { b: 32, f: 100, s: 76, d: 44, n: 32, v: 48 }
  const added = (item: Good) => Number(item.id.slice(1)) > catalogEnd[item.id[0]]
  function code(item: { id: string }) {
    const n = Number(item.id.slice(1)),
      kind = 'bfsdnv'.indexOf(item.id[0])
    return n < 128 ? kind * 128 + n : 768 + (kind - 1) * 96 + n - 128
  }
  const lanes: Record<string, Lane> = {
    fish: [/鲜鱼|海鲜|鱼虾|贝类|海味|水产|海货/, [1, 6, 7, 18], [1, 6, 18, 22]],
    staple: [/谷薯|杂粮|干面|米面|干粮|调味|香辛料|袋装|罐头/, [5, 13, 14, 17, 21], [13, 17, 5, 21]],
    cold: [/冷冻|冷柜|乳品|奶酪|生鲜|冷藏|熟食/, [1, 4, 10, 19, 22], [1, 22, 5, 17]],
    produce: [/果汁|蔬|瓜果|水果|果干|蜂蜜/, [8, 9, 19, 20, 21], [21, 9, 20, 8]],
    express: [/杯面|冲泡|早餐|干拌|功能饮|即饮|白水|汽水|汤面/, [4, 5, 10, 12, 16, 17, 22], [5, 12, 13, 17]],
    cafe: [/咖啡|奶茶|糕|甜点|轻食|饼干|坚果|茶|糖果/, [3, 8, 11, 15, 20, 23], [8, 11, 20, 23]],
    gear: [/保暖|衣着|出行|厨具|容器|防潮|应急|五金|车用/, [0, 5, 6, 12, 17, 18, 22], [0, 5, 18, 17]],
    home: [/护理|洗|清洁|家务|收纳|素食|家常/, [2, 8, 9, 14, 19, 20], [2, 8, 14, 19]],
  }
  const buyers = new WeakMap<Good, Lane | null>()
  function profile(item: Good) {
    if (buyers.has(item)) return buyers.get(item)
    const { id } = item
    const lane = /^f(12[7-9]|13[0-4])$|^s14[457]$/.test(id)
      ? lanes.fish
      : /^s(11[4-9]|12[0-6])$|^v(79|8[0-4])$/.test(id)
        ? lanes.cold
        : /^d(4[5-9]|5[0-6]|7[3-9]|8[0-8])$/.test(id)
          ? lanes.gear
          : /^d(5[7-9]|6[0-9]|7[0-2])$/.test(id)
            ? lanes.home
            : Object.values(lanes).find(([re]) => re.test(item.group)) || null
    buyers.set(item, lane)
    return lane
  }
  function listed(item: Good, channel: string, z: number) {
    const { kind, id, supply } = item
    if (id === 'd89' || id === 'd90') return id === 'd89' || channel !== 'market'
    const web = channel === 'online',
      counter = channel === 'shop',
      market = channel === 'market'
    if (/^f(49|5[0-6])$/.test(id)) return market
    if (/^s(69|7[0-2])$/.test(id)) return counter
    if (/^v4[5-8]$/.test(id)) return web
    if (item.kind === 'daily' && category(item) === 'supp')
      return web || (channel === 'mart' && [8, 19].includes(z))
    if (id === 'b32') return channel === 'mart'
    if (item.group === '五金' && (web || channel === 'mart')) return true
    if (item.group === '五金' && id !== 'd76') return false
    if (added(item)) {
      if (/散装|活鲜/.test(item.group) || /^f(129|130|132|141|143)$/.test(id)) return market
      if (['b64', 's118', 's119'].includes(id)) return counter && roundClock.includes(z)
      if (['d78', 'd79'].includes(id)) return web || (channel === 'mart' && [0, 5, 12, 13, 17, 22].includes(z))
      if (['d80', 'd81', 'd82', 'd83'].includes(id))
        return web || (!market && [0, 3, 4, 5, 6, 10, 12, 16, 17, 18, 22].includes(z))
      if (['d59', 'd60'].includes(id) && (counter || channel === 'mart') && [2, 4, 7, 8, 10, 14, 19].includes(z))
        return true
      if (['s125', 's126'].includes(id)) return channel === 'mart' && [3, 8, 11, 15, 19, 20].includes(z)
      if (/关东煮|热柜/.test(item.group)) return counter
      if (/临期/.test(item.group)) return channel === 'mart'
      if (market && /厨具|电子|充电/.test(item.group)) return false
    }
    if (market && ['veg', 'egg', 'fruit'].includes(supply)) return true
    if (market && /^d1[3-8]$/.test(id)) return false
    if (!market && ['d06', 's18', 'n01', 'n02', 'v01', 'b19'].includes(id)) return true
    if (channel === 'mart' && ['b01', 'b02', 'b03', 'f11', 'f17', 'f26', 'f42', 'f48'].includes(id)) return true
    if ((web || (channel === 'mart' && [0, 5, 11, 13, 17, 22].includes(z))) && /^d1[3-7]$/.test(id)) return true
    if (
      !market &&
      [1, 6, 7, 18].includes(z) &&
      ['b04', 'b05', 'b12', 's08', 's56', 's63', 'n06', 'n16'].includes(id)
    )
      return true
    if (
      !market &&
      [8, 19, 20].includes(z) &&
      ['b07', 'b08', 'b17', 's74', 's75', 'v06', 'v25', 'v31', 'v32'].includes(id)
    )
      return true
    if (!market && z === 3 && ['b01', 'b15', 'b17', 'b30'].includes(id)) return true
    const local = web ? 5 : z
    const district = added(item) && !web && profile(item)?.[1].includes(local) ? 18 : 0
    const boost =
      roundClock.includes(local) && ['meal', 'drink'].includes(kind) ? 10 : channel === 'mart' && z === 3 ? 14 : 0
    const pick = (code(item) * 37 + local * 31 + Object.keys(assortment).indexOf(channel) * 19) % 101
    return pick < assortment[channel][kind] + boost + district
  }

  function shopfront(s: State, id: string, filter?: ReadonlySet<string>) {
    const row = channels(s).find((v) => v.id === id)
    if (!row) return null
    const online = id === 'online',
      zone = online ? 5 : s.loc
    const f = services.W.forecast(s),
      cold = online ? services.Supply.deliveryLevel(s) : wave(f)
    const shock = services.Disruption.freight(s, zone)
    const final = online ? services.Disruption.freight(s, s.loc) : shock
    const essentials = services.Disruption.grid(s, zone).essentials
    const hit = Math.max(shock.level, final.level)
    const pressure = Math.max(0, 0.72 - essentials)
    const stress = Math.max(
      pressure * 0.7,
      shock.level === 2 ? 0.78 : shock.level ? 0.31 : shock.recovering ? 0.08 : 0,
      online ? final.level * 0.19 : 0
    )
    const activity = services.Market.signal(s, zone)
    const signal = services.Market.signal(s, s.loc)
    const market = id === 'market'
    const clearing = market && minuteOfDay(s) >= (s.loc === 1 ? 15 : 13) * 60
    const record = today(s)
    const drawLot = (n: number) =>
      services.W.seedAt(s.seed, 970000 + record.day * 24576 + zone * 1024 + n, 'shop.lot', record.day, zone, n)
    const lines: ShelfItem[] = []
    const minute = minuteOfDay(s)
    const scheduled = new Map<string, ReturnType<Supply['shop']>>()
    const poolPrices = new Map<string, ReturnType<Supply['quote']>>()
    const network = services.Shangnanze.network(services.W.zones, f.storm)
    const inventory = filter ? [...filter].map((key) => services.Provisions.item(key)) : goods()
    if (online && filter && [...filter].some(services.Platform.bulky))
      lines.push(...services.Platform.home(s).filter((x) => filter.has(x.id)))
    for (const item of inventory) {
      if (!item || !listed(item, id, s.loc)) continue
      const rank = code(item)
      const group = category(item),
        shared = isSupplyKey(group),
        pack = packs[group] || 1
      const key = localKey(zone, item.id)
      const split = localKey(online ? 'web' : zone, group)
      const opened = record.opened[split] || 0
      const bought = record.sold[key] || 0
      const token = group + '/' + item.price
      if (shared && !poolPrices.has(token))
        poolPrices.set(token, services.Supply.quote(s, group, item.price * pack, zone))
      const pool = poolPrices.get(token)
      const base = item.price
      const newLine = added(item)
      const buyer = newLine ? profile(item) : null
      const warehouse = buyer?.[2] || sources[group]
      const source = shared ? zone : warehouse[rank % warehouse.length]
      const origin = pool ? pool.origin : source === zone ? '本区仓发货' : services.W.zones[source][0]
      const local = shared ? origin === '当地出厂' : zone === source
      const fresh = ['fruit', 'veg', 'egg'].includes(group)
      const short = newLine && ((item.days > 0 && item.days <= 3) || buyer === lanes.cold)
      const bulky = newLine && item.grams >= 500
      const far = newLine && !shared && network[source][zone].min > 45
      const preferred = !!buyer?.[1].includes(zone)
      const r = drawLot(rank)
      const target =
        (item.kind === 'daily' ? 3 : 5) + (r % 5) + (local ? 3 : preferred ? 2 : 0) - Number(short || bulky)
      const exposure = fresh || group === 'meals' || short
      const missed =
        !shared &&
        !local &&
        ((f.storm && r % (far ? 5 : 7) === 0) || (shock.level === 2 && r % (short ? 3 : 4) === 0))
      const reduced = Math.max(
        !local && (exposure || group === 'heat') ? cold : 0,
        shared ? 0 : Math.round(target * pressure * 0.7),
        !local ? hit : 0,
        far && bulky && f.storm ? 2 : 0
      )
      const inbound = missed ? 0 : Math.max(1, target - reduced)
      const demand = Math.max(
        0,
        Math.floor(1 + ((r >>> 8) % 4) + activity.rate / 20 + (f.storm ? 1 : 0) + (group === 'heat' ? cold : 0))
      )
      const lunch = item.kind === 'meal' || item.kind === 'snack' || item.kind === 'drink'
      const footfall =
        Number(minute >= (lunch ? 690 : 780) && r % 3 !== 0) + Number(minute >= 1020 && r % 2 === 0)
      const clearance = item.id === 'b32' || (newLine && /临期/.test(item.group))
      const cap = clearance ? 1 : group === 'supp' ? 2 : item.id === 'n01' || item.id === 'b19' ? 2 + (r % 2) : 12
      const left = clearance ? (minute >= 1080 ? 1 : 0) : inbound - demand - footfall
      const shelf = Math.max(0, Math.min(cap, left) - bought)
      const rate = id === 'shop' ? 1.15 : market ? (fresh ? (clearing ? 0.77 : 0.9) : 1) : online ? 1.06 : 1.03
      const handling = far && (short || bulky) ? 0.08 : preferred && !shared && base >= 8 ? -0.045 : 0
      const demandPrice = 1 + signal.rate / 500 + Math.min(0.12, bought * 0.035) + handling
      const transport = Math.max(
        local ? 0 : (f.storm ? 0.07 : 0) + (shared ? 0 : cold * 0.05),
        pool ? Math.max(0, final.level * 0.19 - (pool.surge ?? 0)) : stress
      )
      const posted = (item.id === 'n01' || item.id === 'n02') && !f.storm && !cold && !hit && essentials >= 0.65
      const price = posted
        ? base
        : Math.max(
            Math.ceil(base * (clearing && fresh ? 0.74 : 0.85)),
            Math.round((pool ? pool.price / pack : base) * rate * (demandPrice + transport))
          )
      const [name, ...allow] = quota[group]
      const used = record.used[group] || 0
      let limit = online ? Math.max(0, allow[cold] - used) : 24
      let sharedStock = pool ? pool.stock * pack + opened : 24
      let reason = clearance && minute < 1080 ? '18:00 贴临期签' : ''
      if (online && cold && pack > 1) {
        const q = scheduled.get(group) ?? services.Supply.shop(s, group, true)
        scheduled.set(group, q)
        sharedStock = q.stock * pack + opened
        if (!sharedStock) reason = q.reason || '余货只供门市'
      }
      limit = Math.min(limit, sharedStock)
      const stock = Math.min(shelf, limit)
      if (!reason && !stock)
        reason =
          online && used >= allow[cold]
            ? name + '今日限额已用'
            : !sharedStock
              ? '本批售罄'
              : missed
                ? '补货车未到'
                : '本店今天已售完'
      const hint = []
      if (online) {
        hint.push(name + '今天还可订 ' + limit + ' 件')
        const deal = services.Platform.deal(s, { ...item, price, stock })
        if (deal && Math.min(limit, stock) >= deal.qty) hint.push('每 ' + deal.qty + ' 件省 ¥' + deal.off)
      }
      if (clearing && fresh) hint.push('收市价')
      if (handling > 0) hint.push(short ? '跨区保鲜' : '大件调拨')
      else if (handling < 0) hint.push('本区常备')
      if (hit) hint.push('支线' + (hit === 2 ? '停发' : '减班'))
      if (clearance) hint.push('傍晚只上架一盒')
      if (opened) hint.push('拆包余 ' + opened + ' 件')
      const eta =
        pool && (!online || services.W.instrument(s, 'shop') >= 3) ? services.Supply.arrival(s, pool) : ''
      if (eta) hint.push(eta)
      lines.push({
        ...item,
        base,
        price,
        stock,
        origin,
        reason,
        limit,
        zone,
        hint: hint.join(' · '),
        category: group,
        key,
        split,
        pack,
        lot: record.day + '-' + zone + '-' + item.id,
      })
    }
    return { row, lines, online }
  }
  const list = (s: State, id: string) => shopfront(s, id)?.lines || []
  const quote = (s: State, id: string, key: string) => shopfront(s, id, new Set([key]))?.lines[0] || null

  function basket(
    s: State,
    id: string,
    items: Ticket['items'] = {},
    useCoupon = false,
    express = false,
    retail?: Terms
  ) {
    const cart = {
      lines: Array<ShelfItem & { qty: number; amount: number }>(),
      subtotal: 0,
      count: 0,
      fee: 0,
      min: 0,
      discount: 0,
      total: 0,
      reason: '',
      coupon: coupon(s),
    }
    const fail = (reason: string) => ({ ...cart, reason })
    if (!plain(items) || typeof useCoupon !== 'boolean') return fail('请重新核对购物篮。')
    const front = shopfront(s, id, new Set(Object.keys(items)))
    if (!front) return fail('本区没有这处柜台。')
    const { row, lines, online } = front
    cart.min = row.min
    cart.fee = row.fee
    const totals: Record<string, number> = {}
    for (const [key, qty] of Object.entries(items)) {
      const q = lines.find((item) => item.id === key)
      if (!q || !natural(qty) || !qty || qty > 24) return fail('请核对品名与数量。')
      const red = retail?.marked[key]
      const special = red ? services.Retail.markdown(s, q) : 0
      if (red && !special) cart.reason ||= q.name + '的红签已过，请放回原架。'
      const cut = id === 'market' ? retail?.cuts?.[key] || 0 : 0
      if (cut >= q.price * qty) cart.reason ||= '这批调过价，拿回来重新称吧。'
      const amount = q.price * qty - (special ? q.price - special : 0) - cut
      cart.count += qty
      cart.subtotal += amount
      cart.lines.push({ ...q, qty, amount })
      const group = q.category
      totals[group] = (totals[group] || 0) + qty
      if (qty > q.stock) cart.reason ||= q.name + ' · ' + (q.reason || '只剩 ' + q.stock + ' 件')
      if (totals[group] > q.limit)
        cart.reason ||= (group === 'bedding' ? '寝具' : quota[group][0]) + '合计只能取 ' + q.limit + ' 件。'
    }
    if (!cart.count) return fail(row.reason || '购物篮还是空的。')
    if (cart.count > 24) return fail('一篮最多 24 件。')
    if (!online) cart.min += Math.max(0, cart.lines.length - 1) * 2
    if (retail) cart.min -= retail.spent
    if (useCoupon) {
      if (!cart.coupon) cart.reason ||= '没有可用的购物券。'
      else if (cart.subtotal < cart.coupon.threshold)
        cart.reason ||= '货款满 ¥' + cart.coupon.threshold + ' 才能抵用。'
      else cart.discount = cart.coupon.value
    }
    if (online) {
      const delivery = services.Platform.parcel(s, 'mart', cart, express)
      return { ...cart, ...delivery, delivery }
    }
    cart.total = cart.subtotal + cart.fee - cart.discount
    cart.reason ||= row.reason
    if (!online && row.finish !== 24 && minuteOfDay(s) + cart.min > row.finish * 60)
      cart.reason ||= '结完账要过打烊时间，少挑几样吧。'
    if (s.t + cart.min * 60 > end) cart.reason ||= '来不及在冬季结束前取货。'
    cart.reason ||= services.Provisions.canReceive(s, cart.lines)
    if (s.l.cash < cart.total * 100) cart.reason ||= '余额不足，交易未完成。'
    const network = services.Ledger.network(s)
    if (!online && services.W.power(s).usable < 9 + network.extra && (s.l.notes || 0) < cart.total * 100)
      cart.reason ||= '现金不够，手机电量也不足。'
    return cart
  }

  function act(s: State, cmd: string, id: string, request: Ticket, api: GrocerApi, retail?: Terms) {
    if (cmd !== 'grocer') return false
    assert(plain(request) && plain(request.items), '请重新核对购物篮。')
    services.Supply.tick(s)
    const q = basket(s, id, request.items, request.coupon, request.express, retail)
    assert(!q.reason, q.reason)
    const p = (s.grocer = today(s))
    const online = id === 'online'
    const row = channels(s).find((v) => v.id === id)
    assert(row, '本区没有这处柜台。')
    if (!online) api.counter(s, row.name, q.total)
    const totals: Record<string, number> = {}
    for (const line of q.lines) {
      const { key, category: k, qty } = line
      p.sold[key] = (p.sold[key] || 0) + qty
      if (retail?.marked[line.id]) (p.marked ??= {})[key] = true
      if (isSupplyKey(k)) totals[k] = (totals[k] || 0) + qty
    }
    for (const [k, qty] of Object.entries(totals)) {
      const line = q.lines.find((v) => v.category === k)
      assert(line?.split, '请核对品名与数量。')
      const { zone, split } = line
      const pack = packs[k] || 1
      const need = qty - (p.opened[split] || 0)
      const n = Math.ceil(need / pack)
      if (n > 0) services.Supply.remove(s, k, zone, n, 'sold', online && pack > 1 ? 'basket' : false)
      const loose = n * pack - need
      if (loose) p.opened[split] = loose
      else delete p.opened[split]
    }
    if (online)
      for (const line of q.lines)
        if (line.category !== 'bedding') p.used[line.category] = (p.used[line.category] || 0) + line.qty
    if ('delivery' in q ? q.voucher : q.discount) p.coupon = null
    if ('delivery' in q) services.Platform.book(s, q, api, request)
    else {
      const warm = s.warming
      s.warming = true
      api.advance(s, q.min, q.lines.some((r) => r.qty >= 4 || r.grams * r.qty >= 2500) ? 'handling' : 'errand')
      if (warm === undefined) delete s.warming
      else s.warming = warm
      if (!s.failure)
        for (const line of q.lines) {
          const marked = retail?.marked[line.id]
          if (marked) services.Pantry.receive(services.Pantry.ensure(s), s.t, line.id, 1, 1).red = true
          const fresh = line.qty - Number(!!marked)
          if (fresh) {
            const entry = services.Provisions.item(line.id)
            if (!entry) throw Error('商品已离架 ' + line.id)
            api.receive(s, entry, fresh, id)
          }
        }
    }
    if (s.failure) return true
    const tap = id === 'shop' || id === 'mart'
    if (tap) credit(s, q.subtotal - q.discount)
    const issue = !q.discount && q.subtotal >= 60 && !coupon(s) && s.t >= (p.nextCoupon || 0)
    if (issue) {
      p.coupon = { value: 6, threshold: 30, until: s.t + 5 * D }
      p.nextCoupon = s.t + 3 * D
    }
    if (online) {
      if (issue) api.note(s, '邻里购 · 购物券', '领到满 ¥30 抵 ¥6 的券，五天有效。')
      return true
    }
    api.note(
      s,
      row.name + ' · 小票',
      q.count +
        ' 件 ¥' +
        q.subtotal +
        (q.fee ? '，配送 ¥' + q.fee : '') +
        (q.discount ? '，抵 ¥' + q.discount : '') +
        '，实付 ¥' +
        q.total +
        '。' +
        (issue ? '领到满 ¥30 抵 ¥6 的券，五天有效。' : '') +
        (tap ? ' 本区热水余 ' + water(s).uses + ' 杯。' : '')
    )
    return true
  }

  const zoneCode = (z: string) => /^(0|[1-9][0-9]?)$/.test(z) && +z < shops.length
  function valid(s: State) {
    const p = s.grocer
    if (p === undefined) return true
    if (!isGrocer(p) || ![p, p.sold, p.used, p.opened].every(plain) || p.day > day(s)) return false
    if (p.nextCoupon !== undefined && p.nextCoupon > s.t + 3 * D) return false
    if (p.coupon && (!plain(p.coupon) || p.coupon.until > s.t + 5 * D)) return false
    if (p.water !== undefined) {
      if (!plain(p.water)) return false
      for (const [z, rows] of Object.entries(p.water)) {
        if (!zoneCode(z) || sum(rows) > threshold * cups) return false
        if (rows.some(([until], i) => until > s.t + waterHours * H || (i > 0 && rows[i - 1][0] > until)))
          return false
      }
    }
    for (const [k, n] of Object.entries(p.used)) if (!Object.hasOwn(quota, k) || n > quota[k][1]) return false
    for (const [k, n] of Object.entries(p.opened)) {
      const [z, id, ...rest] = k.split('/')
      if (rest.length || (z !== 'web' && !zoneCode(z)) || !Object.hasOwn(packs, id) || n >= packs[id])
        return false
    }
    if (p.marked !== undefined && (!plain(p.marked) || !Object.keys(p.marked).every((k) => p.sold[k] > 0)))
      return false
    for (const [k, n] of Object.entries(p.sold)) {
      const [z, id, ...rest] = k.split('/')
      if (
        rest.length ||
        !zoneCode(z) ||
        (!services.Provisions.item(id) && !(z === '5' && services.Platform.bulky(id) && n === 1)) ||
        n > 24
      )
        return false
    }
    return true
  }
  return Object.freeze({
    stores,
    channels,
    list,
    quote,
    basket,
    bundles,
    reserve,
    stockCode: code,
    coupon,
    voucherText,
    water,
    draw,
    act,
    valid,
  })
}

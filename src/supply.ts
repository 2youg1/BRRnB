import { day, H, D, date } from './calendar.ts'
import { reject } from './rejection.ts'
import {
  isBundle,
  isSupply,
  isSupplyKey,
  type Bundle,
  type StoreServices,
  type StoreState,
  type StoreUi,
  type SupplyKey,
  type SupplyState,
} from './grocer-state.ts'
type Shipment = SupplyState['transit'][number]
type SupplyJob = {
  id: string
  name: string
  priority: number
  key: SupplyKey
  from: number
  to: number
  qty: number
}
type State = StoreState & { job?: { type?: string; qty?: number; gross?: number } | null }
type Quote = {
  stock: number
  price: number
  origin: string
  surge?: number
  next?: Shipment
  target?: number
  reason?: string
  zone?: number
}
type Services = StoreServices & {
  W: {
    shop: Record<string, [string, number, ...unknown[]]>
    shopKeys(s: State): string[]
    orders(s: State): { type: string; from: number; to: number; qty?: number; gross: number; name: string }[]
  }
  Districts: { all: readonly unknown[] }
  Grocer: { reserve(s: State, k: Bundle, n: number): void; bundles(s: State, k: Bundle): number }
  Pantry: { pick: Record<string, { price: number }> }
}
export function createSupply(services: Services) {
  const freight = (s: State, z: number, d?: number) => services.Disruption.freight(s, z, d)
  const goods: Record<SupplyKey, [string, number[], number, number, number]> = {
    meals: ['封装便当', [1, 5, 13, 17], 20, 8, 8],
    heat: ['取暖包', [0, 5, 12, 18], 9, 3, 0],
    veg: ['海带萝卜', [1, 9, 18, 21], 11, 6, 3],
    egg: ['茶叶蛋', [5, 9, 13, 16], 13, 6, 4],
    fruit: ['苹果', [9, 8, 20, 21], 10, 5, 6],
  }

  const count = services.Districts.all.length + 12
  const keys = Object.keys(goods).filter(isSupplyKey)
  const id = (key: SupplyKey, z: number) => keys.indexOf(key) * count + z
  const initial = (): SupplyState => ({
    day: 0,
    bins: keys.flatMap((k) =>
      Array.from({ length: count }, (_, z) => goods[k][2] * (goods[k][1].includes(z) ? 3 : 1))
    ),
    transit: [],
    waste: 0,
    sold: 0,
    output: 0,
    consumed: 0,
    delivered: 0,
  })
  const stored = (s: State) => s.supply || initial()
  const source = (k: SupplyKey, z: number) => goods[k][1].includes(z)
  const limit = (k: SupplyKey, z: number) => goods[k][2] * (source(k, z) ? 3 : 1)
  const coldGoods: Partial<Record<SupplyKey, number[]>> = {
    meals: [0.74, 0.31, 0.18, 0.32],
    heat: [0.66, 0.23, 0.12, 0.2],
    veg: [0.7, 0.27, 0.08, 0.14],
  }
  const cold = (f: { low: number }) => (f.low <= -43 ? 2 : f.low <= -36 ? 1 : 0)
  function replenish(s: State, p: SupplyState, d: number) {
    const f = services.W.forecast(s, d)
    const level = cold(f)
    delete p.online
    delete p.limited
    const stops = services.W.zones.map((_, z) => freight(s, z, d))
    const plants = services.W.zones.map((_, z) => services.Disruption.grid(s, z, d))
    const preorders = services.Pressures?.has(s, 'preorders')
    const cracked = services.Pressures?.has(s, 'cracked')
    const relay = services.Pressures?.has(s, 'relay')
    const left = []
    for (const r of p.transit) {
      if (r.due > d) left.push(r)
      else p.bins[id(r.key, r.to)] += r.qty
    }
    p.transit = left
    for (const k of keys) {
      const [, origins, , demand, life] = goods[k]
      const wave = level && coldGoods[k]
      const rate = wave ? wave[level - 1] : 1
      const rush = wave ? wave[level + 1] : 0
      const output = services.Pressures?.has(s, 'catering') && ['veg', 'fruit'].includes(k) ? 0.5 : 1
      for (let z = 0; z < count; z++) {
        const i = id(k, z),
          rand = services.W.seedAt(s.seed, 51420 + d * 163 + i, 'supply.lot', d, i)
        const pulse = services.Market.signal(s, z, d)
        const freeze = k === 'heat' ? Math.max(0, -f.low - 8) * 0.044 : 0
        const disruption = stops[z].level
        const queue = disruption * (k === 'meals' || k === 'heat' ? 0.19 : 0.08)
        const use = Math.ceil(demand * (0.55 + (rand % 110) / 100 + pulse.rate / 100 + freeze + rush + queue))
        const out = Math.min(p.bins[i], use)
        p.bins[i] -= out
        p.consumed += out
        const broken = cracked && k === 'egg' && !source(k, z) ? 1 : 0
        const expired = life ? Math.min(p.bins[i], Math.floor(p.bins[i] / (life * 2)) + broken) : 0
        p.bins[i] -= expired
        p.waste += expired
        if (source(k, z)) {
          const available = Math.min(rate, 1 - disruption * 0.15, 0.4 + 0.6 * plants[z].industry)
          const make = Math.max(
            0,
            Math.min(
              limit(k, z) - p.bins[i],
              Math.round(demand * output * available * (f.storm ? 5 : 9) * (1 + ((rand >>> 8) % 46) / 100))
            )
          )
          p.output += make
          p.bins[i] += make
        }
      }
      const first = services.W.seedAt(s.seed, d + 4277, 'supply.truck') % count
      for (let step = 0; step < count; step++) {
        const z = (first + step) % count
        if (source(k, z) || stops[z].level === 2) continue
        const booked = p.transit.filter((r) => r.key === k && r.to === z).reduce((n, r) => n + r.qty, 0)
        const gap = limit(k, z) - p.bins[id(k, z)] - booked
        if (gap < 1) continue
        const from = origins.reduce((a, b) => (p.bins[id(k, a)] > p.bins[id(k, b)] ? a : b))
        const keep = demand * (k === 'meals' && preorders ? 4 : 2)
        const slow = Math.max(stops[z].level, stops[from].level)
        const qty = Math.min(
          gap,
          slow ? demand : gap,
          level ? demand * (3 - level) : gap,
          Math.max(0, p.bins[id(k, from)] - keep)
        )
        if (!qty) continue
        p.bins[id(k, from)] -= qty
        const route = services.Shangnanze.network(services.W.zones, f.storm)[from][z]
        const due =
          d +
          1 +
          slow +
          Number(level === 2 || ((level === 1 || f.storm) && (route.bridge || route.min > 40))) +
          (k === 'heat' && services.Pressures?.has(s, 'coldchain') ? 1 : 0) +
          Number(!!relay && ['veg', 'fruit', 'egg'].includes(k) && route.min > 45)
        p.transit.push({ key: k, from, to: z, qty, due })
      }
    }
    p.day = d
  }
  function tick(s: State) {
    if (!s.supply) {
      s.supply = initial()
      s.supply.day = day(s) - 1
    }
    if (s.supply.day < day(s)) replenish(s, s.supply, day(s))
    return s.supply
  }
  function quote(s: State, k: string, base: number, z = s.loc): Quote {
    if (!isSupplyKey(k)) return { price: base, stock: Infinity, origin: '' }
    const p = stored(s),
      [, origins] = goods[k],
      stock = p.bins[id(k, z)]
    const target = limit(k, z)
    const scarcity = Math.min(0.45, Math.max(-0.12, (0.55 - stock / target) * 0.55))
    const next = p.transit.filter((r) => r.key === k && r.to === z).sort((a, b) => a.due - b.due)[0]
    const origin = source(k, z) ? '当地出厂' : services.W.zones[next?.from ?? origins[0]][0]
    const markup =
      k === 'heat' && services.Pressures?.has(s, 'coldchain')
        ? 0.25
        : ['veg', 'fruit'].includes(k) && services.Pressures?.has(s, 'catering')
          ? 0.4
          : 0
    const rent = k === 'meals' && [4, 10, 12, 16].includes(z) && services.Pressures?.has(s, 'kiosk') ? 3 : 0
    const local = freight(s, z)
    const key = k === 'heat' || k === 'meals'
    const goodsFlow = services.Disruption.grid(s, z).essentials
    const spike =
      local.level === 2 ? (key ? 0.86 : 0.68) : local.level ? (key ? 0.32 : 0.24) : local.recovering ? 0.08 : 0
    const surge = Math.max(spike, Math.round(Math.max(0, 0.67 - goodsFlow) * 50) / 100)
    const price = rent + Math.max(1, Math.round(base * (1 + (source(k, z) ? 0 : scarcity) + markup + surge)))
    return { stock, price, origin, next, target, surge }
  }
  const deliveryLevel = (s: State) =>
    Math.max(cold(services.W.forecast(s)), freight(s, s.loc).level, freight(s, 5).level)
  function remove(s: State, k: string, z: number, n: number, field?: 'sold', online: boolean | 'basket' = false) {
    const p = tick(s)
    if (!isSupplyKey(k)) reject('没有这批货。')
    if (!Number.isInteger(n) || n <= 0 || p.bins[id(k, z)] < n)
      reject('这批已经卖完。换个店，或看看下一车什么时候到。')
    if (online && isBundle(k)) {
      const q = shop(s, k, true)
      if (z !== q.zone || n > q.stock) reject(q.reason || '网购数量超过今日限额。')
      if (deliveryLevel(s)) {
        const key = cold(services.W.forecast(s)) ? 'online' : 'limited'
        ;(p[key] ||= []).push(k)
      }
      if (online !== 'basket') services.Grocer.reserve(s, k, n)
    }
    p.bins[id(k, z)] -= n
    if (field) p[field] += n
  }
  function shop(s: State, k: string, online = false): Partial<Quote> & Pick<Quote, 'price' | 'stock'> {
    const base = k === 'meals' && s.loc === 1 && !online ? 22 : services.W.shop[k][1]
    if (!isSupplyKey(k)) return { stock: Infinity, price: base }
    const zone = online ? 5 : s.loc
    const r = quote(s, k, base, zone)
    const premium = services.W.forecast(s).storm && !online ? 12 : 0
    if (online && isBundle(k)) {
      const level = deliveryLevel(s)
      const used = level && (cold(services.W.forecast(s)) ? stored(s).online : stored(s).limited)?.includes(k)
      const reserve = level === 2 ? goods[k][3] : level
      const remaining = services.Grocer.bundles(s, k)
      const reason =
        used || !remaining ? '今日整组限额已用' : !r.stock ? '售罄' : r.stock <= reserve ? '余货只供门市' : ''
      const lastMile = Math.ceil(base * Math.max(0, freight(s, s.loc).level * 0.19 - (r.surge ?? 0)))
      return { ...r, stock: reason ? 0 : Math.min(r.stock, remaining), reason, price: r.price + lastMile, zone }
    }
    return { ...r, price: r.price + premium, zone }
  }
  const expected = (r: Shipment) => (r.due > 100 ? '冬末后到货' : '预计 ' + date((r.due - 1) * D).md + ' 到')
  const arrival = (s: State, q: Pick<Quote, 'next'>) =>
    q.next && services.W.instrument(s, 'shop') >= 2 ? expected(q.next) : ''
  const line = (s: State, k: string, online = false) => {
    const q = shop(s, k, online)
    if (!Number.isFinite(q.stock)) return ''
    const eta = online && services.W.instrument(s, 'shop') < 3 ? '' : arrival(s, q)
    return [q.origin, q.reason || (online ? '可订 ' : '余 ') + q.stock + ' 组', eta].filter(Boolean).join(' · ')
  }
  function assignment(s: State) {
    const p = stored(s),
      d = day(s)
    let best: SupplyJob | undefined
    for (const k of keys) {
      const [name, origins, , demand] = goods[k]
      for (let z = 0; z < count; z++) {
        const stock = p.bins[id(k, z)]
        if (source(k, z) || stock >= goods[k][2] * 0.58) continue
        if ((k === 'meals' || k === 'heat') && !services.W.shopKeys({ ...s, loc: z }).includes(k)) continue
        for (const from of origins) {
          if (p.bins[id(k, from)] < demand * 2) continue
          const priority =
            1 -
            stock / limit(k, z) +
            (services.W.seedAt(
              s.seed,
              9600 + d * 201 + id(k, z) + from * 67,
              'supply.substitute',
              d,
              id(k, z),
              from
            ) %
              30) /
              100
          const key = d + ':supply:' + from
          if (!s.done.includes(key) && (!best || priority > best.priority))
            best = { id: key, name: name + '补货', key: k, from, to: z, qty: demand, priority }
        }
      }
    }
    if (!best) return null
    const scale = services.Pressures?.has(s, 'weigh')
    const hold = Math.max(freight(s, best.to).level, freight(s, best.from).level) * 25
    const gross = 130 + Math.round(best.priority * 48)
    return {
      ...best,
      gross,
      cost: 35,
      type: 'supply',
      count: 2,
      open: 6,
      close: 17,
      deadline: (d - 1) * D + 17 * H,
      desc:
        goods[best.key][0] +
        ' · 从批发库发出 ' +
        best.qty +
        ' 组。到货后柜台可以重新摆货。' +
        (scale ? '复秤多占 35 分钟。' : '') +
        (hold ? '临时改道多 ' + hold + ' 分钟。' : ''),
      duration: (scale ? 165 : 130) + hold,
      delay: 0,
      pro: false,
    }
  }
  function dispatch(s: State, j: SupplyJob & { type: string }) {
    if (j.type === 'supply') remove(s, j.key, j.from, j.qty)
  }
  function putBack(s: State, j: SupplyJob & { type: string }) {
    if (j.type === 'supply' && s.supply) s.supply.bins[id(j.key, j.from)] += j.qty
  }
  function receive(
    s: State,
    j: SupplyJob & { type: string },
    note: (s: State, title: string, body: string) => void
  ) {
    if (j.type !== 'supply' || !s.supply) return
    const p = s.supply
    p.bins[id(j.key, j.to)] += j.qty
    p.delivered += j.qty
    note(
      s,
      '网点到货',
      services.W.zones[j.to][0] + '收下了 ' + j.qty + ' 组' + goods[j.key][0] + '，重新挂了价签。'
    )
  }
  function valid(s: State) {
    const p = s.supply
    if (p === undefined) return true
    return (
      isSupply(p) &&
      p.day <= day(s) &&
      p.bins.length === keys.length * count &&
      p.transit.length < 3 * count * keys.length &&
      p.transit.every((r) => r.from < count && r.to < count)
    )
  }
  function view(s: State, { line: pair, note, label, row }: StoreUi) {
    const tier = services.W.instrument(s, 'shop')
    const held = s.job?.type === 'supply'
    const j = held
      ? s.job
      : services.W.orders(s).find(
          (v) => v.type === 'supply' && (v.from === s.loc || services.W.instrument(s, 'jobs') >= 1)
        )
    const level = cold(services.W.forecast(s))
    const message =
      level === 2
        ? '封冻。菜厂和暖包厂只开了几条线，补给车难按原班次到。'
        : level
          ? '工厂减班。过桥和跑远路的补给车可能要多等一天。'
          : ''
    const district = freight(s, s.loc)
    const alert = district.reason + district.lead
    const warehouse = s.loc !== 5 && (tier >= 2 || services.W.instrument(s, 'info') >= 2) ? freight(s, 5) : null
    const depot = warehouse && warehouse.reason + warehouse.lead
    const grid = services.Disruption.grid(s)
    const intro =
      label(services.W.zones[s.loc][0] + '　进货簿') +
      (grid.essentials < 0.75
        ? note(grid.industry < 0.75 ? '厂里减产，日用品补得慢。' : '日用品到货偏少。')
        : '') +
      (alert ? note(alert + (district.level ? ' 柜台临时调价，自己接单送来的货照收。' : '')) : '') +
      (depot ? note('城南网仓 · ' + depot) : '') +
      note(
        message
          ? message + '便当和暖包线上各限一组，余货留给柜台。'
          : '早市按现货改价。' + (tier >= 2 ? '车次看发货联，遇到冻雨可能绕路。' : '柜台只记本区现货。')
      )
    const shelf = keys
      .filter((k) => !services.W.shop[k] || services.W.shopKeys(s).includes(k))
      .map((k) => {
        const q = quote(s, k, 1)
        const text = q.stock ? '余 ' + q.stock + ' 组' + (q.surge ? ' · 涨价' : '') : '售罄'
        return pair(
          goods[k][0] + '　' + text,
          arrival(s, q) || (tier >= 2 ? q.origin : source(k, s.loc) ? '本区出厂' : '外区来货')
        )
      })
      .join('')
    const ledger = stored(s)
    const related = ledger.transit.filter((r) => r.from === s.loc || r.to === s.loc)
    const list = (rows: Shipment[]) =>
      rows
        .slice()
        .sort((a, b) => a.due - b.due || a.to - b.to)
        .map((r) =>
          pair(
            services.W.zones[r.from][0] + ' → ' + services.W.zones[r.to][0],
            goods[r.key][0] + ' × ' + r.qty + ' · ' + expected(r)
          )
        )
        .join('')
    const job = j
      ? label(held ? '手中运单' : '补货招车') +
        row(
          held ? 'nav:job' : 'nav:area:' + j.from,
          j.name,
          services.W.zones[j.from][0] + ' → ' + services.W.zones[j.to][0] + ' · ' + j.qty + ' 组',
          '¥' + j.gross,
          'box'
        )
      : ''
    return (
      intro +
      shelf +
      job +
      label('已送到 ' + ledger.delivered + ' 组') +
      (tier >= 2 ? label('本站在途 · ' + related.length) + list(related) : '') +
      (tier >= 3
        ? '<details class="freight"><summary>其他线路　' +
          (ledger.transit.length - related.length) +
          '</summary>' +
          list(ledger.transit.filter((r) => !related.includes(r))) +
          '</details>'
        : '')
    )
  }
  function local(s: State, k: SupplyKey, z = s.loc) {
    const state = { ...s, loc: z }
    const retail = !!services.W.shop[k]
    const q = retail ? shop(state, k) : quote(s, k, services.Pantry.pick[k].price, z)
    return { ...q, name: goods[k][0], soldHere: !retail || services.W.shopKeys(state).includes(k) }
  }
  return {
    tick,
    quote,
    shop,
    line,
    arrival,
    valid,
    assignment,
    dispatch,
    putBack,
    receive,
    remove,
    view,
    keys,
    local,
    deliveryLevel,
  }
}

import { day, end, H, minute, when } from './calendar.ts'
import type { Lot, PantryState } from './grocer-state'
import type { Nutrients } from './nutrition'
import type { WorldCommand } from './commands'
import { label, plate, remaining, slots } from './pickup.ts'
import {
  beds,
  bulky,
  dimensions,
  expiry,
  receipt,
  record,
  source,
  split,
  validContents,
  validTicket,
  variant,
  volume,
  weight,
  type PackedLine,
  type Product,
} from './platform-order.ts'
import { isPlatform, menuId, type MealBox, type Order, type PlatformState } from './platform-state.ts'
import { assertRule, reject } from './rejection.ts'
import type { WorldState as State, SeedApi } from './state'

type Choice = Extract<WorldCommand, ['platform', ...unknown[]]>[2]
type Ticket = Extract<Choice, object>
type Sale = Product & { price: number; stock: number }
type Cart = {
  lines: readonly (Sale & { qty: number; from?: number })[]
  subtotal: number
  discount: number
  reason: string
}
type Manifest = Omit<Order, 'reason' | 'lines'> & { name: string; lines: PackedLine[]; seconds: number }
type Zones = readonly (readonly [string, ...unknown[]])[]
type MealEntry = Product & {
  hot: boolean
  kind: 'meal' | 'snack'
  taste: number
  nutrients: Nutrients
}
type Services = {
  W: {
    zones: Zones
    seedAt: SeedApi['at']
    level(s: State, app: 'shop'): number
    power(s: State): { usable: number }
    forecast(s: State): { low: number; storm: boolean }
    temperature(s: State): number
    digital(s: State): number
  }
  Shangnanze: {
    streets: readonly string[][]
    roles: readonly string[][]
    stalls: readonly [string, number][]
    network(zones: Zones, storm: boolean): readonly { min: number }[][]
  }
  Blocks?: { hubs: Record<number, { name: string }> }
  Garage: { model(s: State): string }
  Fabrics: {
    catalog: Record<string, readonly [string, number, ...unknown[]]>
    owns(s: State, id: string): boolean
    buy(s: State, id: string): string
  }
  Disruption: { freight(s: State, zone: number): { level: number } }
  Pressures: { has(s: State, key: 'relay'): boolean }
  Grocer: { stockCode(line: Sale): number }
  Ledger: { network(s: State): { limit: number; extra: number; delay: number } }
  Winter: {
    kitchen(
      s: State,
      z: number
    ): { start: number; finish: number; price: number; limited: boolean; reason: string }
    serve(s: State): void
  }
  Supply: {
    quote(s: State, group: string, base: number, zone: number): { price: number; stock: number }
    remove(s: State, group: string, zone: number, qty: number, reason: 'sold'): void
    tick(s: State): void
  }
  Provisions: {
    item(id: string): Product | null
    canReceive(s: State, lines: readonly { id: string; qty: number }[]): string
    capacity(s: State): number
    payload(s: State): number
  }
  Pantry: {
    ensure(s: State): PantryState
    receive(p: PantryState, born: number, key: string, qty: number, days: number): Lot
    handling(s: State, row: MealBox | Lot, order: Manifest): void
    season(entry: MealEntry, row: MealBox): MealEntry
    condition(row: MealBox): string
    validBox(row: MealBox, t: number): boolean
  }
  Kitchen: {
    reheatPlan(s: State, row: MealBox): { fee: number; min: number; reason: string; name: string } | null
  }
  Metabolism: {
    profile(name: string): Nutrients | null
    gate(s: State, entry: MealEntry): string
  }
}
export type ReceiptApi = {
  note(s: State, title: string, text: string): void
  advance(s: State, minutes: number, kind?: 'handling'): void
  receive(s: State, item: Product, qty: number, channel: 'online'): void
}
type Api = ReceiptApi & {
  pay(s: State, label: string, amount: number, online: boolean): void
  energy(s: State, amount: number, app: 'shop'): void
  eat(s: State, name: string, food: { entry: MealEntry }): void
}
const state = (s: State): PlatformState => (s.platform ??= { serial: 0, orders: [], food: [] })
const pending = (s: State) => s.platform?.orders ?? []
const stored = (s: State) => s.platform?.food ?? []
const plain = (v: unknown): v is object =>
  !!v &&
  !Array.isArray(v) &&
  typeof v === 'object' &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)

export function createPlatform(services: Services) {
  const position = (z: number) =>
    services.W.zones[z][0] +
    ' · ' +
    (services.Blocks?.hubs[z]?.name || services.Shangnanze.streets[z][0]) +
    '门外'
  const store = (z: number) =>
    services.Shangnanze.streets[z][services.Shangnanze.roles[z].indexOf('meal')] ||
    services.W.zones[z][0] + '街坊饭铺'
  const mealInfo = (id: string) => {
    const i = variant(id)
    const [name, price] = services.Shangnanze.stalls[source(id)]
    return {
      id,
      name: [name, '炒面', '海带萝卜拌菜', '茶叶蛋', '小苹果'][i],
      base: [price, 20, 6, 4, 5][i],
      grams: [415, 385, 135, 65, 176][i],
      litres: [1.1, 1, 0.45, 0.18, 0.26][i],
      group: i < 2 ? '热饭' : '小菜',
      supply: ['', '', 'veg', 'egg', 'fruit'][i],
    }
  }
  const bedding = (id: string) => ({
    id,
    name: services.Fabrics.catalog[id][0],
    grams: beds[id][0],
    litres: beds[id][1],
  })
  function item(kind: Order['kind'], id: string): Product | null {
    if (kind === 'meal') return menuId(id) ? mealInfo(id) : null
    return bulky(id) ? bedding(id) : services.Provisions.item(id)
  }

  function contents(v: Order) {
    const lines: (PackedLine & { amount: number })[] = []
    for (const { id, qty, price } of v.lines) {
      const product = item(v.kind, id)
      if (!product) return null
      lines.push({ ...product, price, qty, amount: qty * price })
    }
    return lines
  }
  function packed(v: Order) {
    const lines = contents(v)
    if (!lines) throw new Error('订单商品缺失 ' + v.id)
    return lines
  }
  function home(s: State) {
    const freight = services.Disruption.freight(s, 5)
    return Object.keys(beds).map((id, i) => {
      const sold = s.grocer?.day === day(s) ? s.grocer.sold['5/' + id] || 0 : 0
      const lot = services.W.seedAt(s.seed, 892000 + day(s) * 8 + i, 'delivery.offer')
      const available = lot % 9 > Math.max(0, freight.level * 2 - 1) && !sold
      const price = services.Fabrics.catalog[id][1]
      const reason =
        services.Garage.model(s) === 'none'
          ? '要有车才能收这件寝具。'
          : s.loaded
            ? '先卸货再换铺盖。'
            : services.Fabrics.owns(s, id)
              ? '已有这件寝具。'
              : pending(s).some((v) => v.lines.some((l) => l.id === id))
                ? '还有一件同款没签收。'
                : !available
                  ? '本仓今日无货。'
                  : ''
      return {
        ...bedding(id),
        kind: 'daily',
        group: '寝具',
        price,
        base: price,
        days: 0,
        limit: 1,
        zone: 5,
        category: 'bedding',
        key: '5/' + id,
        stock: reason ? 0 : 1,
        reason,
        detail: '自提柜取件，签收后替换当前铺盖。',
        origin: services.W.zones[5][0],
        hint: '每单一件，旧铺盖不退钱。',
      }
    })
  }
  const left = (s: State, z: number) => (s.platform?.halves?.[z] === day(s) ? 1 : 0)
  function meals(s: State) {
    const ties = services.Shangnanze.network(services.W.zones, services.W.forecast(s).storm)[s.loc]
    const nearest = services.W.zones
      .map((_, i) => i)
      .sort((a, b) => ties[a].min - ties[b].min || a - b)
      .slice(0, 4)
    return nearest.flatMap((z) => {
      const kitchen = services.Winter.kitchen(s, z)
      const hours = z === 10 || [4, 5, 12, 16, 17, 22].includes(z) ? [0, 24] : [6, 20]
      const start = Math.max(hours[0], kitchen.start),
        end = Math.min(hours[1], kitchen.finish)
      const t = minute(s)
      const shut =
        kitchen.reason ||
        (t < start * 60 || t + 8 > end * 60 ? '接单 ' + start + ' 时至 ' + end + ' 时，收火前留 8 分钟。' : '')
      const q = services.Supply.quote(s, 'meals', 32, z)
      return [0, 1, 2, 3, 4].map((i) => {
        const line = mealInfo('t' + z + i)
        const side = line.supply ? services.Supply.quote(s, line.supply, line.base, z) : null
        const price = side ? side.price : line.base + kitchen.price
        const stock = shut
          ? 0
          : side
            ? Math.min(4, side.stock)
            : Math.min(q.stock * 2 + left(s, z), kitchen.limited ? 1 : 6)
        return {
          ...line,
          from: z,
          store: store(z),
          minimum: 18,
          price,
          stock,
          reason: shut || (!stock ? '这道今天售完了。' : ''),
          minutes: ties[z].min || 12,
        }
      })
    })
  }
  const payload = (s: State) =>
    stored(s).reduce((n, r) => n + (s.t < r.expires ? mealInfo(r.sku).grams * r.qty : 0), 0)
  function receiveIssue(s: State, kind: Order['kind'], lines: readonly PackedLine[]) {
    if (kind === 'meal')
      return services.Provisions.payload(s) + weight(lines) > services.Provisions.capacity(s)
        ? '食袋装不下，先腾一点位置。'
        : ''
    const bed = lines.find((row) => bulky(row.id))
    if (bed) {
      if (s.loaded) return '先卸货再收寝具。'
      if (services.Garage.model(s) === 'none' || s.parking?.hold) return '车不在身边，寝具放不下。'
      if (services.Fabrics.owns(s, bed.id)) return '已有这件寝具。'
    }
    return services.Provisions.canReceive(
      s,
      lines.filter((row) => !bulky(row.id))
    )
  }
  function access(s: State) {
    if (!services.W.level(s, 'shop')) return '先开通邻里购。'
    if (s.l.bill?.arrears) return '上期账单还没补扣。'
    if (services.W.power(s).usable < 37 + services.Ledger.network(s).extra) return '电量不足以接单付款。'
    if (pending(s).length >= 3) return '还有三单没取，先签收一单。'
    return ''
  }
  const needed = (s: State, line: Sale) =>
    services.W.seedAt(s.seed, 385000 + day(s) * 1024 + services.Grocer.stockCode(line), 'delivery.cost') % 3 === 0
      ? 3
      : 4
  function deal(s: State, line: Sale) {
    if (bulky(line.id) || line.kind === 'daily' || line.group === '临期' || line.stock === 0) return null
    const n = needed(s, line)
    return { qty: n, off: Math.max(1, Math.floor(line.price * n * 0.085)) }
  }
  function parcel(s: State, kind: Order['kind'], cart: Cart, express = false) {
    const meal = kind === 'meal',
      zone = s.loc,
      from = meal ? cart.lines[0].from : 5
    assertRule(from !== undefined, '请重新核对餐牌。')
    const f = services.W.forecast(s)
    const link = services.Shangnanze.network(services.W.zones, f.storm)[from][zone]
    const minutes = link.min || 12
    const network = services.Ledger.network(s)
    const level = Math.max(services.Disruption.freight(s, from).level, services.Disruption.freight(s, zone).level)
    const { grams, litres, large, handling } = dimensions(kind, cart.lines)
    const delay =
      (f.storm ? 10 : 0) +
      level * 12 +
      network.delay +
      (f.low <= -36 ? 10 : 0) +
      (services.Pressures.has(s, 'relay') ? 10 : 0)
    const detour = express ? 0 : meal ? 16 : 20
    const transit = minutes + delay + detour + Math.floor(handling / 3)
    const min = (meal ? 8 : 12) + transit
    const storeName = meal ? store(from) : '城南仓'
    const address = position(zone)
    const due = s.t + min * 60
    const expires = expiry(kind, cart.lines, s.t, due)
    const limit = Math.round(37 - Math.max(0, -services.W.temperature(s) - 5) * 0.38 + (express ? 8 : 0))
    const hotUntil = meal ? s.t + (8 + limit) * 60 : 0
    const hot = meal && hotUntil > due + handling * 60
    const pack = meal ? 0 : Math.max(0, Math.ceil(litres / 28) + 1 - (services.W.level(s, 'shop') >= 2 ? 2 : 0))
    let bundle = 0
    const savings = []
    if (!meal)
      for (const line of cart.lines) {
        const q = deal(s, line)
        if (q && line.qty >= q.qty) {
          const off = Math.floor(line.qty / q.qty) * q.off
          bundle += off
          savings.push(line.name + '每 ' + q.qty + ' 件省 ¥' + q.off)
        }
      }
    const voucher = cart.discount || 0
    const money = split({
      kind,
      subtotal: cart.subtotal,
      minutes,
      grams,
      litres,
      express,
      pack,
      discount: voucher + bundle,
    })
    const minimum = meal ? 18 : 100
    let reason = cart.reason || access(s)
    if (typeof express !== 'boolean') reason = '请选择配送方式。'
    if (cart.subtotal < minimum)
      reason ||= '货款满 ¥' + minimum + ' 起送，还差 ¥' + (minimum - cart.subtotal) + '。'
    reason ||= receiveIssue(s, kind, cart.lines)
    if (!reason && pending(s).length) {
      const boxes = [...pending(s).flatMap(packed), ...cart.lines]
      const dry = new Map<string, number>()
      let food = 0
      for (const row of boxes) {
        if (bulky(row.id)) continue
        if (menuId(row.id) || row.days) food += row.grams * row.qty
        else dry.set(row.id, (dry.get(row.id) || 0) + row.qty)
      }
      const mismatch = services.Provisions.canReceive(
        s,
        [...dry].map(([id, qty]) => ({ id, qty }))
      )
      if (mismatch) reason = '算上未取包裹，' + mismatch
      if (!reason && food && services.Provisions.payload(s) + food > services.Provisions.capacity(s))
        reason = '加上待取餐食，食袋位置不够。'
    }
    if (!reason && due + handling * 60 > end) reason = '赶不上冬季结束前签收。'
    if (!reason && due + handling * 60 >= expires) reason = '路上太久，站点清退前赶不上取件。'
    if (!reason && money.total * 100 > network.limit)
      reason = '本区信号弱，线上单笔限 ¥' + network.limit / 100 + '。换个街区再试。'
    if (!reason && money.total * 100 > services.W.digital(s)) reason = '电子余额不足。'
    return {
      ...money,
      kind,
      store: storeName,
      from,
      zone,
      address,
      minimum,
      grams,
      litres,
      large,
      min,
      minutes,
      handling,
      delay,
      detour,
      due,
      expires,
      express,
      hotUntil,
      hot,
      heat: meal ? (express ? '单独保温袋' : '拼单配送') : '',
      bundle,
      voucher,
      offer: savings.join(' · '),
      reason,
    }
  }
  function basket(s: State, items: Ticket['items'] = {}, express = false) {
    const lines: (ReturnType<typeof meals>[number] & { qty: number; amount: number })[] = []
    const cart = { lines, count: 0, subtotal: 0, fee: 0, discount: 0, total: 0, min: 0, reason: '' }
    const fail = (reason: string) => ({ ...cart, reason })
    if (!plain(items) || !Object.keys(items).length) return fail('先选一道菜。')
    const menu = meals(s)
    let mains = 0
    for (const [id, qty] of Object.entries(items)) {
      const line = menu.find((l) => l.id === id)
      if (!line || !Number.isSafeInteger(qty) || qty < 1 || qty > 8) return fail('请重新核对餐牌。')
      if (cart.lines.length && line.from !== cart.lines[0].from) return fail('不同店的餐要分开下单。')
      if (!line.supply) mains += qty
      const amount = line.price * qty
      cart.lines.push({ ...line, qty, amount })
      cart.count += qty
      cart.subtotal += amount
      if (qty > line.stock) cart.reason ||= line.reason || line.name + '只剩 ' + line.stock + ' 份。'
    }
    const z = cart.lines[0].from
    if (cart.count > 8) cart.reason ||= '一单最多八份。'
    if (mains > (menu.find((row) => row.from === z)?.stock ?? 0)) cart.reason ||= '这一带热饭余量不够。'
    if (!mains) cart.reason ||= '小菜随主食配送。'
    const delivery = parcel(s, 'meal', cart, express)
    return { ...cart, ...delivery, delivery }
  }
  type Quote = ReturnType<typeof parcel> & { lines: Order['lines']; delivery: ReturnType<typeof parcel> }
  function stamp(s: State, q: Quote) {
    return JSON.stringify([
      s.t,
      s.loc,
      s.platform?.serial || 0,
      q.kind,
      q.express,
      q.due,
      q.total,
      q.voucher,
      q.lines.map((v) => [v.id, v.qty, v.price]),
    ])
  }
  function ticket(s: State, q: Quote, plate: string): Ticket {
    const items = Object.fromEntries(q.lines.map((l) => [l.id, l.qty]))
    return { items, express: q.express, coupon: !!q.voucher, plate, stamp: stamp(s, q) }
  }
  function book(s: State, q: Quote, api: Api, request: Ticket) {
    assertRule(request.plate === plate(s.loc), '门牌不对。请照蓝牌填两位号码。')
    assertRule(request.stamp === stamp(s, q), '这张报价已过，请重新核对配送单。')
    const p = state(s)
    const lines = q.lines.map(({ id, price, qty }) => ({ id, price, qty }))
    const v = q.delivery
    const id = ++p.serial
    const order: Order = { id, placed: s.t, lines, ...v, reason: '', plate: request.plate }
    api.energy(s, 28, 'shop')
    api.pay(s, receipt(order), v.total, true)
    p.orders.push(order)
    reserveSlots(s)
    api.advance(s, 2)
    api.note(
      s,
      order.store + ' · 已接单',
      '货款 ¥' +
        v.subtotal +
        '，运费 ¥' +
        v.fee +
        (v.pack ? '，包装 ¥' + v.pack : '') +
        (v.discount ? '，抵 ¥' + v.discount : '') +
        '。实付 ¥' +
        v.total +
        '，约 ' +
        when(v.due) +
        ' 到' +
        v.address +
        order.plate +
        ' 号自提柜。'
    )
  }
  function locker(s: State) {
    const assigned = slots(s, pending(s), services.W.seedAt)
    return (id: number) => {
      const slot = assigned.get(id)
      if (slot === undefined) throw new Error('缺少自提柜号 ' + id)
      return slot
    }
  }
  function orders(s: State) {
    const assigned = locker(s)
    return pending(s).map((v) => {
      const lines = packed(v)
      const items = Object.fromEntries(lines.map((l) => [l.id, l.qty]))
      const ready = v.due <= s.t
      const meal = v.kind === 'meal'
      const status = ready ? '已到站' : '配送中'
      const action = ready ? 'collect' : 'wait'
      const seconds = remaining(v)
      const hot = meal && Math.max(s.t, v.due) + seconds < v.hotUntil
      const heat = meal ? (v.express ? '单独保温袋' : '拼单配送') : ''
      const label = ready ? '去自提柜' : '打发时间'
      const wait = Math.max(0, Math.ceil((v.due - s.t) / 60))
      const reason =
        s.loc !== v.zone
          ? '要回到' + v.address + '签收。'
          : !ready
            ? ''
            : s.t + seconds > end
              ? '来不及在冬季结束前搬走。'
              : s.t + seconds >= v.expires
                ? '来不及签收，站点即将清退。'
                : receiveIssue(s, v.kind, lines)
      return {
        ...v,
        plate: plate(v.zone),
        slot: assigned(v.id),
        seconds,
        status,
        action,
        hot,
        heat,
        label,
        wait,
        reason,
        lines,
        items,
        pending: true,
        name: lines[0].name + (lines.length > 1 ? '等' : ''),
      }
    })
  }
  function food(s: State) {
    return stored(s)
      .filter((r) => s.t < r.expires)
      .map((r) => {
        const q = mealInfo(r.sku)
        const main = variant(r.sku) < 2
        const hot = main && s.t < r.hotUntil
        const min = main ? 15 : 5
        const nutrients = services.Metabolism.profile(q.name)
        assertRule(nutrients, '餐牌对不上，请再确认一遍。')
        const entry = services.Pantry.season(
          {
            ...q,
            nutrients,
            hot,
            kind: main ? 'meal' : 'snack',
            taste: main ? (hot ? (r.reheated != null ? 78 : 86) : 58) : 68,
          },
          r
        )
        const condition = services.Pantry.condition(r)
        const reheat = main ? services.Kitchen.reheatPlan(s, r) : null
        const reason = s.t + min * 60 > end ? '来不及吃完。' : services.Metabolism.gate(s, entry)
        return {
          ...r,
          name: q.name,
          grams: q.grams,
          hot,
          condition,
          reheat,
          heat: main ? (hot ? '热乎' : '凉了') : '小菜',
          entry,
          min,
          reason,
        }
      })
  }
  function arrival(old: State, s: State) {
    return pending(s).find((q) => q.arrived && !pending(old).some((v) => v.id === q.id && v.arrived))
  }
  function notice(s: State, q: Order) {
    const slot = q.slot ?? locker(s)(q.id)
    return q.address + plate(q.zone) + ' 号 · ' + label(slot) + ' 柜，' + when(q.expires) + ' 前取。'
  }
  function reserveSlots(s: State) {
    const orders = pending(s)
    if (!orders.some((q) => q.slot === undefined)) return
    const assigned = locker(s)
    for (const q of orders) q.slot ??= assigned(q.id)
  }
  function tick(s: State, api: Pick<Api, 'note'>) {
    const p = s.platform
    if (!p) return
    reserveSlots(s)
    for (const order of p.orders) {
      if (s.t >= order.expires) {
        if (!s.phoneOff) api.note(s, '取件逾时', '第 ' + order.id + ' 单已清退，小票过期，不退款。')
      } else if (s.t >= order.due && !order.arrived && services.W.power(s).usable) {
        order.arrived = true
        api.note(s, '第 ' + order.id + ' 单到了', notice(s, order))
      }
    }
    p.orders = p.orders.filter((v) => s.t < v.expires)
    const old = p.food.filter((r) => s.t >= r.expires)
    if (old.length)
      api.note(s, '餐盒过期', old.map((r) => mealInfo(r.sku).name + ' × ' + r.qty).join('、') + '。')
    p.food = p.food.filter((v) => s.t < v.expires)
  }
  function drop(s: State, v: Manifest, api: Pick<Api, 'note'>) {
    reserveSlots(s)
    state(s).orders = pending(s).filter((q) => q.id !== v.id)
    api.note(s, record(v, '弃取'), v.store + ' · ' + v.name + '，实付 ¥' + v.total + '，不退款。')
  }
  function collect(s: State, v: Manifest, api: ReceiptApi) {
    const p = s.platform
    assertRule(p, '这张小票已经结清了。')
    api.advance(s, v.seconds / 60, 'handling')
    if (s.failure) return
    const bed = v.lines.find((line) => bulky(line.id))
    let issue = receiveIssue(s, v.kind, v.lines)
    if (!issue && bed) issue = services.Fabrics.buy(s, bed.id)
    if (issue) {
      api.note(s, record(v, '放回柜中'), issue)
      return
    }
    p.orders = p.orders.filter((q) => q.id !== v.id)
    for (const line of v.lines) {
      if (line === bed) continue
      if (v.kind === 'meal') {
        const row = {
          id: ++p.serial,
          sku: line.id,
          qty: line.qty,
          at: v.placed,
          hotUntil: v.hotUntil,
          expires: v.expires,
        }
        services.Pantry.handling(s, row, v)
        p.food.push(row)
      } else if (line.days) {
        const lot = services.Pantry.receive(services.Pantry.ensure(s), v.placed, line.id, line.qty, line.days)
        services.Pantry.handling(s, lot, v)
      } else api.receive(s, line, line.qty, 'online')
    }
    api.note(
      s,
      record(v, '签收'),
      v.lines.map((l) => l.name + ' × ' + l.qty).join('、') +
        (v.kind === 'meal' ? (v.hotUntil > s.t ? '。盒底还热着。' : '。隔着袋子摸了摸，已经凉了。') : '。')
    )
  }
  function act(s: State, cmd: string, a: string, b: Choice, api: Api) {
    if (cmd !== 'platform') return false
    if (a === 'takeout') {
      assertRule(plain(b) && plain(b.items), '请核对餐单。')
      services.Supply.tick(s)
      const q = basket(s, b.items, b.express)
      assertRule('delivery' in q && !q.reason, q.reason)
      const z = q.from
      const kitchen = { ...s, loc: z }
      services.Winter.serve(kitchen)
      if (kitchen.soupStubs) s.soupStubs = kitchen.soupStubs
      const mains = q.lines.filter((l) => !l.supply).reduce((n, l) => n + l.qty, 0)
      const need = mains - left(s, z)
      if (need > 0) services.Supply.remove(s, 'meals', z, Math.ceil(need / 2), 'sold')
      const halves: Record<string, number> = (state(s).halves ??= {})
      if (need % 2) halves[z] = day(s)
      else delete halves[z]
      for (const line of q.lines) if (line.supply) services.Supply.remove(s, line.supply, z, line.qty, 'sold')
      book(s, q, api, b)
      return true
    }
    assertRule(typeof b === 'number' || typeof b === 'string', '请核对小票号码。')
    if (a === 'reheat') {
      const row = stored(s).find((v) => String(v.id) === String(b))
      assertRule(row && variant(row.sku) < 2, '这里只能回热外卖主食。')
      reject('把饭盒带到共享灶，打开蒸格。')
    }
    if (a === 'eat') {
      const r = food(s).find((r) => r.id === Number(b))
      assertRule(r, '餐盒已经不在手上了。')
      assertRule(!r.reason, r.reason)
      const p = s.platform
      const row = p?.food.find((v) => v.id === r.id)
      assertRule(p && row, '餐盒已经不在手上了。')
      if (!--row.qty) p.food = p.food.filter((v) => v.id !== r.id)
      api.eat(s, r.name, { entry: r.entry })
      api.advance(s, r.min)
      if (!s.failure) {
        api.note(
          s,
          r.name,
          r.hot
            ? '掀开盖，水汽一下子糊住了眼睛。'
            : r.heat === '凉了'
              ? '饭菜凉了，筷子挑开凝在一起的油。'
              : '小盒搁在膝头，几口吃完了。'
        )
      }
    } else {
      const v = orders(s).find((v) => v.id === Number(b))
      assertRule(v, '这张小票已经结清了。')
      if (a === 'drop') {
        assertRule(services.W.power(s).usable, '手机没亮。可以去街边自提柜办弃取。')
        drop(s, v, api)
        return true
      }
      assertRule(a === 'wait', '到自提柜开门，点清实物再签收。')
      assertRule(v.action === 'wait', '已经到了。')
      assertRule(!v.reason, v.reason)
      api.advance(s, v.wait)
    }
    return true
  }

  function valid(s: State) {
    const p = s.platform
    if (p === undefined) return true
    if (!isPlatform(p)) return false
    for (const [z, d] of Object.entries(p.halves ?? {})) {
      if (!Number.isInteger(+z) || +z < 0 || +z > 23 || String(+z) !== z || d > day(s)) return false
    }
    const ids = new Set<number>()
    for (const r of [...p.orders, ...p.food]) {
      if (r.id > p.serial || ids.has(r.id)) return false
      ids.add(r.id)
    }
    for (const r of p.food) {
      if (!services.Pantry.validBox(r, s.t) || r.hotUntil > r.expires || r.expires <= s.t) return false
      if (r.at !== undefined && (r.at > s.t || r.arrived === undefined)) return false
      if (r.expires > (r.at ?? s.t) + 6 * H || (r.reheated !== undefined && variant(r.sku) >= 2)) return false
    }
    const taken = new Set<string>()
    for (const r of p.orders) {
      if (!validTicket(s, r, taken)) return false
      if (r.address !== position(r.zone) || r.store !== (r.kind === 'meal' ? store(r.from) : '城南仓'))
        return false
      const lines = contents(r)
      if (!lines || !validContents(r, lines)) return false
    }
    return true
  }
  return Object.freeze({
    ticket,
    position,
    notice,
    arrival,
    collect,
    drop,
    split,
    home,
    meals,
    basket,
    orders,
    food,
    payload,
    access,
    bulky,
    deal,
    volume,
    parcel,
    book,
    act,
    tick,
    valid,
  })
}

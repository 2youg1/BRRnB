import { article, panel, piece, rollLimit, rollSpace, wallPlan } from './bedding.ts'
import { checkClearance } from './fitout.ts'
import * as Schema from 'effect/Schema'
import type { DeepMutable } from 'effect/Types'
import { assertRule as assert } from './rejection.ts'
import { minute as minuteOfDay, end, day as today } from './calendar.ts'
import { natural, positive } from './grocer-state.ts'
import type { Provisions, State as KitchenState } from './kitchen-state'
import type { createGrocer, ShelfItem, GrocerApi } from './grocer'
import type { createPantry } from './pantry'
import type { createSupply } from './supply'
import type { SeedApi } from './state'
type Pantry = ReturnType<typeof createPantry>
type Api = GrocerApi &
  Parameters<Pantry['sell']>[4] & {
    indoors(s: State, minutes: number): void
    index(value: string): number
  }
type Services = {
  Shangnanze: { streets: readonly (readonly string[])[]; roles: readonly (readonly string[])[] }
  Fabrics: {
    buyLinen(s: State, ids: readonly string[]): string
    catalog: object
    tag(id: string): string
    buy(s: State, id: string, qty?: number): string
  }
  Garage: { model(s: State): string }
  Sections: {
    departments: readonly string[]
    section(item: string | { id: string }): { department: string; aisle: string } | undefined
  }
  W: {
    shop: Record<string, [string, number, string, number | string]>
    shopKeys(s: State): string[]
    owned(s: State, key: string): boolean
    bedName(s: State): string
    forecast(s: State): { storm: boolean; low: number }
    power(s: State): { usable: number }
  }
  Ledger: { network(s: State): { extra: number } }
  Grocer: ReturnType<typeof createGrocer>
  Provisions: Provisions
  Pantry: Pantry
  Supply: ReturnType<typeof createSupply>
  WorldSeed: SeedApi
}

const money = Schema.Number.check(
  Schema.makeFilter(
    (n: number) => n > 0 && Number.isSafeInteger(Math.round(n * 100)) && Math.round(n * 100) / 100 === n
  )
)
const session = Schema.Struct({
  store: Schema.String,
  zone: natural,
  rack: Schema.Int,
  stage: Schema.Literals(['door', 'floor', 'rack', 'queue', 'till', 'receipt']),
  handle: Schema.Literals(['', 'hand', 'wheel']),
  read: Schema.Boolean,
  flip: Schema.Boolean,
  coupon: Schema.Boolean,
  held: Schema.Int,
  items: Schema.Array(Schema.Struct({ id: Schema.String, qty: positive, red: Schema.Boolean })).check(
    Schema.isMaxLength(24)
  ),
  bags: Schema.Array(Schema.Array(natural)).check(Schema.isBetweenLength(2, 2)),
  slip: Schema.optional(
    Schema.Struct({
      paid: money,
      discount: natural,
      lines: Schema.Array(Schema.Tuple([Schema.String, positive, money])),
    })
  ),
})
const isShift = Schema.is(session)
export type RetailShift = DeepMutable<typeof session.Type>
type State = KitchenState & { retailShift?: RetailShift }
type Line = RetailShift['items'][number]
const active = (s: State) => {
  const p = s.retailShift
  assert(p, '先到店里。')
  return p
}
export function createRetail(services: Services) {
  const stores = ['shop', 'mart', 'depot']
  const hand = 6
  const cart = 24
  const local = (id: string) => stores.includes(id)
  const limit = (p: RetailShift) => (p.handle === 'hand' ? hand : cart)
  const count = (p: RetailShift) => p.items.reduce((n, line) => n + (panel(line.id) ? 1 : line.qty), 0)
  const pocket = (id: string) => (id === 'coldbag' ? 'bag' : id === 'drybox' ? 'box' : '')
  const goods = (s: State) => services.W.shopKeys(s).concat('coldbag', 'drybox')
  const store = (s: State, id = s.retailShift?.store) =>
    id === 'depot'
      ? {
          id,
          name:
            services.Shangnanze.streets[s.loc][services.Shangnanze.roles[s.loc].indexOf('shop')] || '街坊门市',
          min: 10,
          hours: '全天',
          open: true,
          finish: 24,
          reason: '',
        }
      : services.Grocer.channels(s).find((v) => v.id === id)
  function depot(s: State, id: string) {
    if (!goods(s).includes(id)) return null
    const gear = pocket(id)
    const parcel = gear ? services.Pantry.gear[gear] : undefined
    const [name, , field, value] = parcel ? ([parcel.name, 0, gear, 1] as const) : services.W.shop[id]
    const units = typeof value === 'number' ? value : 1
    const q = parcel ? { price: parcel.price, stock: 1, origin: '门市部' } : services.Supply.shop(s, id)
    const bed = field === 'bed'
    const vehicle = bed || field === 'panel' || ['liner', 'tool', 'curtain', 'drybox'].includes(id)
    let reason = (gear ? s.pantry?.[gear] : services.W.owned(s, id)) ? '已经备好了。' : ''
    if (id === 'drybox' && services.Garage.model(s) === 'none') reason = '干燥箱要固定在车上。'
    if (vehicle && s.loaded) reason = '先卸货，车里才能腾出空位。'
    if (vehicle && s.parking?.hold) reason = '车还在停车场，先补缴取车。'
    if (!q.stock) reason = '这批已经卖完了。'
    const layer = panel(id)
    const lining = layer && wallPlan(s, layer)
    if (layer && !rollSpace(s, layer)) reason = '这卷材料装不下了。'
    const detail =
      (layer && lining ? layer.label + ' · ' + lining.detail : '') ||
      parcel?.desc ||
      (id === 'meals' ? services.Pantry.tag(s) : services.Fabrics.tag(id)) ||
      {
        tool: '装有棘轮和扳手，提回车尾。',
        liner: '给货厢添一道防水层。',
        gloves: '加厚掌心，握得住铁把手。',
        curtain: '按车窗量。带回去再挂。',
        heat: '和零卖的暖贴放在一起。',
      }[id]
    const textile = article(id)
    const old = textile && article('cm' in textile ? s.linen?.[textile.slot] : s.wallPad?.[textile.slot])
    const warning = lining
      ? '先领料，回车再贴。' + (lining.old && lining.old.id !== id ? '满贴时拆下' + lining.old.name + '。' : '')
      : old
        ? '拆下回收' + old.name
        : bed && s.bed !== 'removed' && (!textile || !s.linen)
          ? '回收原有的' + services.W.bedName(s)
          : field === 'coat'
            ? '当场换上，收好旧衣'
            : ''
    return {
      name,
      id,
      lining,
      reason,
      price: q.price,
      stock: reason
        ? 0
        : Math.min(q.stock, layer ? rollSpace(s, layer) : ['meals', 'heat'].includes(id) ? cart : 1),
      field,
      units,
      detail,
      warning,
      gear,
      bed,
      vehicle,
      kind: 'bundle',
      origin: q.origin || '门市部',
      grams: id === 'meals' ? services.Provisions.mass('meal') * 2 : id === 'heat' ? 180 : 0,
    }
  }
  const product = (s: State, id: string, shop = active(s).store) =>
    shop === 'depot' ? depot(s, id) : services.Grocer.quote(s, shop, id)
  type Product = ShelfItem | NonNullable<ReturnType<typeof depot>>
  const catalogs = new Map<string, { name: string; ids: string[] }[]>()
  function shelves(s: State, shop = active(s).store) {
    if (shop === 'depot') return [{ name: '门市提货', ids: goods(s) }]
    const key = s.loc + '/' + shop
    const cached = catalogs.get(key)
    if (cached) return cached
    const map = new Map<string, string[]>(services.Sections.departments.map((name) => [name, []]))
    for (const item of services.Grocer.list(s, shop)) {
      const section = services.Sections.section(item)
      if (section) map.get(section.department)?.push(item.id)
    }
    const front = ['v01', 's18', 'v03', 'n01', 'n02', 'b19', 'd06', 'd89', 'd90', 'b32']
    const sort = (id: string) => (front.includes(id) ? front.indexOf(id) : 100)
    const racks = [...map]
      .filter(([, ids]) => ids.length)
      .map(([name, ids]) => ({
        name,
        ids: ids.sort(
          (a, b) =>
            sort(a) - sort(b) ||
            (services.Sections.section(a)?.aisle ?? '').localeCompare(
              services.Sections.section(b)?.aisle ?? '',
              'zh-CN',
              {
                sensitivity: 'base',
              }
            )
        ),
      }))
    catalogs.set(key, racks)
    return racks
  }
  const rackOf = (s: State, id: string) => shelves(s).findIndex((r) => r.ids.includes(id))
  function markdown(s: State, q: Product | null) {
    if (!q || !('days' in q) || !q.days || q.days < 2 || q.days > 7 || q.stock < 2 || q.price < 2) return 0
    if (s.grocer?.day === today(s) && s.grocer.marked?.[q.key]) return 0
    if (q.kind !== 'meal' && (services.Grocer.stockCode(q) + s.loc + today(s)) % 3) return 0
    return Math.max(1, Math.floor(q.price * 0.78))
  }
  const cost = (s: State, q: Product, red: boolean) => (red ? markdown(s, q) : q.price)
  function packed(p: RetailShift, i: number) {
    return p.bags.findIndex((b) => b.includes(i))
  }
  function classify(id: string) {
    const q = services.Provisions.item(id)
    const dept = services.Sections.section(id)?.department
    const cold = dept === '速冻' || /冷冻|冷柜|鲜鱼|冷藏/.test(q?.group || '')
    const soft =
      !cold &&
      (dept === '面包熟食' ||
        /蛋|西红柿|草莓|豆腐|桃子/.test(q?.name || '') ||
        q?.kind === 'meal' ||
        id === 'meals')
    const heavy =
      !soft &&
      (article(id)?.slot === 'mattress' ||
        (q?.grams || 0) >= 400 ||
        ['tool', 'drybox', 'flat', 'mat', 'felt'].includes(id))
    return { cold, soft, heavy }
  }
  function fit(p: RetailShift, index: number, bag: number) {
    const { cold, soft, heavy } = classify(p.items[index].id)
    if (cold && !bag) return '冷货放右边的保冷袋。'
    const prior = p.bags[bag].map((i) => classify(p.items[i].id))
    if (prior.some((v) => v.soft) && heavy) return '底下的软货会压扁。先提出来，重的垫底。'
    if ((soft && prior.some((v) => v.cold)) || (cold && prior.some((v) => v.soft)))
      return '结霜的和软食分开放，免得沾水。'
    return ''
  }
  function reverse(line: Line) {
    return (
      line.red ||
      line.id === 'b32' ||
      classify(line.id).cold ||
      ['drybox', 'flat', 'mat', 'felt'].includes(line.id)
    )
  }
  function queues(s: State) {
    const rush = [7, 8, 12, 17, 18].includes(Math.floor(minuteOfDay(s) / 60)) || services.W.forecast(s).storm
    const draw = services.WorldSeed.stream(
      s.seed,
      'retail.lanes',
      s.loc,
      today(s),
      Math.floor(minuteOfDay(s) / 20),
      active(s).store
    )
    const lanes = [0, 1].map((_, i) => {
      const customers = Array.from({ length: draw(3) + Number(rush) }, () => 1 + draw(i ? 5 : 9))
      const loose = customers.reduce((sum, n) => sum + n, 0)
      return { customers, delay: 0, mins: 1 + customers.length + Math.floor(loose / 5) }
    })
    const fast = Math.min(...lanes.map((l) => l.mins))
    for (const lane of lanes) lane.delay = lane.mins - fast
    return lanes
  }
  function request(p: RetailShift) {
    const items: Record<string, number> = {},
      marked: Record<string, boolean> = {}
    for (const line of p.items) {
      items[line.id] = (items[line.id] || 0) + line.qty
      if (line.red) marked[line.id] = true
    }
    return { items, coupon: p.coupon, marked }
  }
  const credit = (p: RetailShift) => (p.handle ? 1 : 0) + (p.stage === 'till' ? 1 : 0)
  function capacity(s: State, items: { id: string }[]) {
    const pantry = { ...(s.pantry ?? services.Pantry.ensure({ ...s })) }
    for (const { id } of items) {
      if (id === 'd03' || id === 'coldbag') pantry.bag = true
      if (id === 'd04' || id === 'drybox') pantry.box = true
    }
    return services.Provisions.capacity({ ...s, pantry })
  }
  function quote(s: State, p = active(s)) {
    const req = request(p)
    if (p.store !== 'depot') {
      return services.Grocer.basket(s, p.store, req.items, p.coupon, false, {
        marked: req.marked,
        spent: credit(p),
      })
    }
    return depotQuote(s, p)
  }
  function depotQuote(s: State, p: RetailShift) {
    const lines = p.items.map(({ id, qty }) => {
      const item = depot(s, id)
      assert(item, '柜台没有这件货。')
      return { ...item, qty, amount: (Math.round(item.price * 100) * qty) / 100 }
    })
    const cents = lines.reduce((sum, q) => sum + Math.round(q.amount * 100), 0)
    const total = cents / 100
    const min = 10 + 2 * Math.max(0, lines.length - 1) - credit(p)
    let reason = ''
    const picked = new Set<string>()
    for (const q of lines) {
      if (q.reason || q.qty > q.stock) reason ||= q.reason || '柜台只剩 ' + q.stock + ' 件。'
      if (q.bed) {
        const key = article(q.id)?.slot
        for (const slot of key ? [key] : ['quilt', 'mattress']) {
          if (picked.has(slot)) reason ||= key ? '同一处只能选一件，先放回多拿的那件。' : '车里只放得下一张床。'
          picked.add(slot)
        }
      }
      if (q.id === 'heat') reason ||= services.Provisions.canReceive(s, [{ id: 'd06', qty: q.qty * 3 }])
      if (q.id === 'meals' && services.Provisions.payload(s) + q.grams * q.qty > capacity(s, lines))
        reason ||= '食袋装不下了。'
    }
    if (!lines.length) reason = '购物篮还是空的。'
    if (s.t + min * 60 > end) reason ||= '冬季结束前来不及取货。'
    if (s.l.cash < cents) reason ||= '余额不足，交易未完成。'
    if (services.W.power(s).usable < 9 + services.Ledger.network(s).extra && (s.l.notes || 0) < cents)
      reason ||= '现金不够，手机电量也不足。'
    return { lines, total, subtotal: total, min, reason, count: count(p), discount: 0 }
  }
  function deliver(s: State, q: ReturnType<typeof depotQuote>, api: Api) {
    api.counter(s, q.lines.length === 1 ? q.lines[0].name : (store(s)?.name ?? '街坊门市'), q.total)
    for (const row of q.lines)
      if (['heat', 'meals'].includes(row.id)) services.Supply.remove(s, row.id, s.loc, row.qty, 'sold')
    const hasCar = services.Garage.model(s) !== 'none'
    if (hasCar && q.lines.some((l) => l.vehicle)) api.advance(s, q.min)
    else api.indoors(s, q.min)
    if (s.failure) return
    for (const { gear } of q.lines) if (gear === 'bag' || gear === 'box') services.Pantry.ensure(s)[gear] = true
    const linen = q.lines.map(({ id }) => id).filter((id) => piece(id))
    if (linen.length) {
      const problem = services.Fabrics.buyLinen(s, linen)
      assert(!problem, problem)
    }
    for (const { id, gear, field, qty, units, name, vehicle } of q.lines) {
      if (Object.hasOwn(services.Fabrics.catalog, id)) {
        if (!piece(id)) {
          const problem = services.Fabrics.buy(s, id, qty)
          assert(!problem, problem)
        }
      } else if (id === 'liner') s.liner = true
      else if (field === 'meals') services.Pantry.add(s, qty * units, 'local')
      else if (field === 'heat') s.heat += qty * units
      else if (!gear) s.items[field] = true
      if (id === 'tool') {
        s.locker = 'rear'
        checkClearance(s)
      }
      api.note(
        s,
        '取货单',
        name +
          (field === 'panel'
            ? ' × ' + qty + ' ㎡，已收在车上。到车窗与寝具里看用料。'
            : (qty > 1 ? ' × ' + qty : '') + (hasCar && vehicle ? '已送到车上。' : '已收好。'))
      )
    }
  }
  function base(s: State, id: string): RetailShift {
    return {
      store: id,
      zone: s.loc,
      stage: 'door',
      handle: '',
      rack: -1,
      items: [],
      bags: [[], []],
      held: -1,
      read: false,
      flip: false,
      coupon: false,
    }
  }
  function resetTill(p: RetailShift) {
    p.bags = [[], []]
    p.held = -1
    p.read = p.flip = false
  }
  const full = (p: RetailShift) => p.bags[0].length + p.bags[1].length === p.items.length && p.items.length > 0
  function move(s: State, min: number, api: Api) {
    const d = today(s)
    api.indoors(s, min)
    const p = active(s)
    if (!services.Grocer.coupon(s)) p.coupon = false
    if (!store(s)?.open || (p.items.length && today(s) !== d)) {
      Object.assign(p, base(s, p.store))
      api.note(s, '交班盘点', '这篮留在柜台，钱还没付。')
    }
  }
  function act(s: State, a: string, b: string, api: Api) {
    const p = s.retailShift

    if (a === 'door') {
      assert(!p && local(b) && store(s, b), '这儿没有那家店。')
      s.retailShift = base(s, b)
      return
    }
    assert(p && p.zone === s.loc, '先到店里。')
    if (a === 'leave') {
      assert(!p.items.length || p.stage === 'receipt' || b === 'return', '还有没付款的货。先交还整篮。')
      delete s.retailShift
      return
    }
    assert(p.stage !== 'receipt', '小票已经打出来了。')
    const shop = store(s)
    assert(shop?.open, shop?.reason)
    const i = api.index(b)
    if (a === 'take') {
      assert(p.stage === 'door' && (b === 'hand' || b === 'wheel'), '只用一只篮。')
      p.handle = b
      p.stage = p.store === 'depot' ? 'rack' : 'floor'
      if (p.stage === 'rack') p.rack = 0
      move(s, 1, api)
      return
    }
    assert(p.handle, '先取一只篮。')
    if (a === 'back') {
      assert(['rack', 'queue', 'till'].includes(p.stage), '已经在过道上。')
      resetTill(p)
      p.stage = p.store === 'depot' ? 'rack' : 'floor'
      return
    }
    if (a === 'coupon') {
      assert(p.stage === 'till', '到收银台再递券。')
      assert(p.store !== 'depot' && services.Grocer.coupon(s), '没有可用的购物券。')
      p.coupon = !p.coupon
      return
    }
    if (a === 'queue') {
      assert(['floor', 'rack'].includes(p.stage) && p.items.length, '购物篮还是空的。')
      p.stage = 'queue'
      return
    }
    if (a === 'join') {
      assert(p.stage === 'queue' && (i === 0 || i === 1), '先去收银处。')
      const lane = queues(s)[i]
      p.stage = 'till'
      move(s, 1 + lane.delay, api)
      return
    }
    if (p.stage === 'till') {
      if (a === 'lift') {
        assert(i >= 0 && i < p.items.length && packed(p, i) === -1 && !p.read, '手里这件还没装袋。')
        p.held = i === p.held ? -1 : i
        p.flip = false
        return
      }
      if (a === 'aside') {
        assert(p.held >= 0 && p.read, '手里还没有扫过的货。')
        p.held = -1
        p.read = p.flip = false
        return
      }
      if (a === 'unpack') {
        assert(i >= 0 && i <= 1 && p.bags[i].length && p.held < 0, '手要先空出来。')
        p.held = p.bags[i].pop() ?? -1
        p.flip = reverse(p.items[p.held])
        p.read = true
        return
      }
      if (a === 'turn') {
        assert(p.held >= 0 && !p.read, '先拿起一件。')
        p.flip = !p.flip
        return
      }
      if (a === 'scan') {
        assert(p.held >= 0 && !p.read, '先拿没扫过的货。')
        assert(reverse(p.items[p.held]) === p.flip, '只照到了配料表。翻过来找条码。')
        p.read = true
        return
      }
      if (a === 'bag') {
        assert(p.read && (i === 0 || i === 1), '还没听见滴声。先扫条码。')
        const reason = fit(p, p.held, i)
        assert(!reason, reason)
        p.bags[i].push(p.held)
        p.held = -1
        p.read = p.flip = false
        return
      }
      if (a === 'pay') {
        assert(full(p), '带上还有货没扫或没装袋。')
        const q = quote(s)
        assert(!q.reason, q.reason)
        assert(String(b) === String(q.total), '金额有变，先对一下收银屏。')
        if (!('fee' in q)) deliver(s, q, api)
        else {
          const req = request(p)
          services.Grocer.act(s, 'grocer', p.store, req, api, { spent: credit(p), marked: req.marked })
        }
        if (s.mode === 'city') {
          p.stage = 'receipt'
          p.slip = {
            paid: q.total,
            discount: q.discount,
            lines: q.lines.map(({ id, qty, amount }) => [id, qty, amount]),
          }
        }
        return
      }
      assert(false, '先把收银台的篮子拿回来。')
    }
    if (a === 'drop') {
      assert(i >= 0 && i < p.items.length, '没找到这件货。')
      if (!--p.items[i].qty) p.items.splice(i, 1)
      if (!p.items.length) {
        p.coupon = false
        if (p.stage === 'queue') p.stage = p.store === 'depot' ? 'rack' : 'floor'
      }
      return
    }
    if (a === 'swap') {
      assert(p.handle === 'hand' && p.stage !== 'queue', '推车已经在手边。')
      p.handle = 'wheel'
      move(s, 1, api)
      return
    }
    if (a === 'go') {
      assert(p.stage === 'floor' && shelves(s)[i], '摊头上找不到这排货。')
      const detour = p.rack >= 0 && !p.items.some((line) => rackOf(s, line.id) === p.rack)
      p.stage = 'rack'
      p.rack = i
      if (detour) move(s, 1, api)
      return
    }
    assert(
      p.stage === 'rack' &&
        ['pick', 'red', 'cut'].includes(a) &&
        typeof b === 'string' &&
        rackOf(s, b) === p.rack,
      '先把篮子推到这排货架。'
    )
    const q = product(s, b)
    const red = a === 'red'
    const line = p.items.find((v) => v.id === b && v.red === red)
    const selected = p.items.filter((v) => v.id === b).reduce((sum, v) => sum + v.qty, 0)
    const lining = q && 'lining' in q && q.lining
    assert(
      count(p) < limit(p) || (lining && line),
      p.handle === 'hand' ? '手篮满了，换辆推车吧。' : '一车最多 24 件。'
    )
    if (a === 'cut') assert(lining && lining.shortage > selected, '只补齐同款墙材的缺口。')
    const qty = a === 'cut' && lining ? lining.shortage - selected : 1
    assert(
      q && q.stock >= selected + qty,
      q?.reason || (lining ? '一卷最多裁 ' + rollLimit + ' ㎡。' : '这一格空了。')
    )
    if (red) assert(markdown(s, q) && !line, '红签那一件已经取走了。')
    if (line) line.qty += qty
    else p.items.push({ id: b, red, qty })
  }
  function valid(s: State) {
    const p = s.retailShift
    if (p === undefined) return true
    if (
      !isShift(p) ||
      s.mode !== 'city' ||
      s.loc !== p.zone ||
      s.journey ||
      s.shift ||
      s.cooking ||
      s.bench ||
      s.vendor?.shift ||
      !local(p.store) ||
      !store(s, p.store) ||
      (p.stage === 'door' ? p.handle !== '' : !['hand', 'wheel'].includes(p.handle)) ||
      p.rack < -1 ||
      p.rack >= shelves(s).length ||
      (p.store === 'depot' && (p.coupon || p.stage === 'floor')) ||
      p.held < -1 ||
      p.held >= p.items.length ||
      (p.held === -1 && (p.read || p.flip)) ||
      (p.stage !== 'till' && p.held !== -1)
    )
      return false
    if (
      !p.items.every(
        (v) =>
          rackOf(s, v.id) !== -1 &&
          (!panel(v.id) || (p.store === 'depot' && v.qty <= rollLimit)) &&
          (!v.red ||
            (v.qty === 1 &&
              p.store !== 'depot' &&
              (services.Provisions.item(v.id)?.days || 0) >= 2 &&
              (services.Provisions.item(v.id)?.days || 0) <= 7))
      )
    )
      return false
    if (new Set(p.items.map((l) => l.id + '/' + l.red)).size !== p.items.length || count(p) > limit(p))
      return false
    const placed = p.bags.flat()
    if (
      (placed.length && !['till', 'receipt'].includes(p.stage)) ||
      new Set(placed).size !== placed.length ||
      !placed.every((i) => Number.isInteger(i) && i >= 0 && i < p.items.length && i !== p.held)
    )
      return false
    for (let b = 0; b < 2; b++)
      if (
        p.bags[b].some((i, j) =>
          fit({ ...p, bags: p.bags.map((bag, k) => (k === b ? bag.slice(0, j) : bag)) }, i, b)
        )
      )
        return false
    if (p.stage === 'door' && (p.items.length || p.rack !== -1 || p.coupon)) return false
    if (p.rack === -1 && (p.items.length || p.stage === 'rack')) return false
    if (['queue', 'till', 'receipt'].includes(p.stage) && !p.items.length) return false
    if (p.stage !== 'receipt') return p.slip === undefined && (!p.read || reverse(p.items[p.held]) === p.flip)
    const q = p.slip
    const { items } = request(p)
    return (
      !!q &&
      full(p) &&
      q.discount === (p.coupon ? 6 : 0) &&
      q.lines.length === Object.keys(items).length &&
      new Set(q.lines.map((v) => v?.[0])).size === q.lines.length &&
      q.lines.every(([id, qty, paid]) => {
        const item = article(id)
        return items[id] === qty && (!item || paid === (Math.round(item.price * 100) * qty) / 100)
      }) &&
      q.lines.reduce((n, line) => n + Math.round(line[2] * 100), 0) ===
        Math.round(q.paid * 100) + q.discount * 100
    )
  }
  return Object.freeze({
    store,
    local,
    product,
    shelves,
    rackOf,
    markdown,
    cost,
    capacity,
    quote,
    queues,
    fit,
    packed,
    classify,
    reverse,
    count,
    limit,
    full,
    act,
    valid,
  })
}

import * as Schema from 'effect/Schema'
import type { DeepMutable } from 'effect/Types'
import { assertRule as assert } from './rejection.ts'
import { D, H, minute as minuteOfDay, end, day as today } from './calendar.ts'
import { natural, positive, isSide, sides } from './grocer-state.ts'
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
  W: { forecast(s: State): { storm: boolean; low: number }; power(s: State): { usable: number } }
  Ledger: { network(s: State): { extra: number } }
  Grocer: ReturnType<typeof createGrocer>
  Provisions: Provisions
  Pantry: Pantry
  Supply: ReturnType<typeof createSupply>
  WorldSeed: SeedApi
}

const line = { id: Schema.String, qty: positive, at: natural, cut: natural, sample: Schema.Int }
const beam = Schema.Struct({
  ...line,
  poise: natural,
  turned: natural,
  tries: natural,
  trim: Schema.Int,
  tared: Schema.Boolean,
  pan: Schema.Boolean,
})
const flags = Schema.Array(Schema.Boolean).check(Schema.isBetweenLength(2, 2))
const session = Schema.Struct({
  zone: natural,
  side: Schema.Boolean,
  coupon: Schema.Boolean,
  point: Schema.String,
  stage: Schema.Literals(['lane', 'stall', 'pack', 'beam', 'paid']),
  at: natural,
  rack: Schema.Int,
  lines: Schema.Array(Schema.Struct(line)).check(Schema.isMaxLength(24)),
  beam: Schema.NullOr(beam),
  held: Schema.Int,
  lined: flags,
  tied: flags,
  bags: Schema.Array(Schema.Array(natural)).check(Schema.isBetweenLength(2, 2)),
  slip: Schema.optional(
    Schema.Struct({
      paid: positive,
      discount: natural,
      rows: Schema.Array(Schema.Tuple([Schema.String, positive, positive])),
    })
  ),
})
const isShift = Schema.is(session)
type Shift = DeepMutable<typeof session.Type>
export type ProduceShift = Shift
type State = KitchenState & { produceShift?: Shift }
type Line = Shift['lines'][number]
type Item = { name: string; group?: string; category?: string; kind?: string; days?: number }
type Goods = Item & { id: string; grams: number; stock: number; price: number; reason: string }
const active = (s: State) => {
  const p = s.produceShift
  assert(p, '先走进市场。')
  return p
}
const scale = (s: State) => {
  const b = active(s).beam
  assert(b, '先选一份菜。')
  return b
}
export function createProduce(services: Services) {
  const names = ['青蔬', '鲜鱼肉档', '鲜果', '米面干货', '熟食冷柜', '日杂茶水']
  const sellers = ['田婶', '老鳗', '阿柚', '何师傅', '乔姐', '陶伯', '秦姨']
  const local = (s: State) => services.Grocer.channels(s).find((q) => q.id === 'market')
  const shop = (s: State) =>
    s.produceShift?.side
      ? { name: '巷口小菜', open: true, hours: '全天', min: 10, finish: 24, reason: '' }
      : local(s)
  const fresh = (q?: Item) => ['fruit', 'veg'].includes(q?.category || '') || q?.group === '生鲜'
  const wet = (q: Item) => /生鲜|冷冻|活鲜/.test(q.group || '') && !q.name.includes('蛋')
  const fragile = (q: Item) => /蛋|豆腐|桃|莓|番茄|葡萄|水饺|甜椒|蕉|菜|软包/.test(q.name)
  const stall = (q: ShelfItem) =>
    q.category === 'veg'
      ? 0
      : wet(q)
        ? 1
        : q.category === 'fruit'
          ? 2
          : q.kind === 'daily' || q.kind === 'drink'
            ? 5
            : q.kind === 'noodle' || q.category === 'food'
              ? 3
              : 4
  const shelves = new Map<number, string[][]>()
  function racks(s: State) {
    const cached = shelves.get(s.loc)
    if (cached) return cached
    const rows: string[][] = names.map(() => [])
    for (const q of services.Grocer.list(s, 'market')) rows[stall(q)].push(q.id)
    shelves.set(s.loc, rows)
    return rows
  }
  const find = (s: State, id: string) => racks(s).findIndex((r) => r.includes(id))
  const goods = (s: State, id: string) => {
    if (!isSide(id)) {
      const row = services.Grocer.quote(s, 'market', id)
      assert(row, '摊上没有这个。')
      return row
    }
    const v = services.Pantry.pick[id]
    const q = services.Supply.quote(s, id, v.price)
    return { ...v, ...q, id, grams: services.Provisions.mass(id), reason: q.stock ? '' : '这份已经卖完了。' }
  }
  const pieces = (p: Shift) => p.lines.reduce((n, l) => n + l.qty, 0)
  const closing = (s: State, t = s.t) => minuteOfDay({ t }) >= (s.loc === 1 ? 900 : 780)
  function bundle(s: State, q: Goods, i: number, at = scale(s).at) {
    const minute = minuteOfDay({ t: at })
    const rng = services.WorldSeed.stream(
      s.seed,
      'produce.bulk',
      s.loc,
      today({ t: at }),
      q.id,
      Math.floor(minute / 180)
    )
    const late = closing(s, at)
    const frost = services.W.forecast(s).storm || services.W.forecast(s).low < -22
    const worn = (i + rng(3)) % 3
    const loose = fresh(q)
    const damaged = worn === 0 || (worn === 1 && loose && (late || frost))
    const mark = damaged
      ? loose
        ? worn === 1 && frost
          ? '霜斑'
          : wet(q)
            ? '冰水多'
            : '压伤'
        : q.days && q.days <= 7
          ? '盒角瘪'
          : '外皮皱'
      : ''
    const drift = [-2, -1, 1, 2][(rng(4) + i) % 4]
    return { mark, delta: loose ? drift : 0, loose, late }
  }
  function beam(s: State, step = scale(s).poise) {
    const b = scale(s)
    const q = goods(s, b.id)
    const item = b.sample >= 0 ? bundle(s, q, b.sample) : null
    const want = q.grams * b.qty
    const tick = Math.max(1, Math.floor(q.grams / 24))
    const position = 9 + ((services.Grocer.stockCode(q) + s.loc + b.qty + today(s)) % 7)
    const paper = tick * (wet(q) ? 4 : 2)
    const net = b.pan ? want + ((item?.delta || 0) + b.trim) * tick : 0
    const gross = net + (b.tared ? 0 : paper)
    return read({ q, item, want, net, gross, tick, paper, position, loaded: b.pan && b.tared }, step)
  }
  function read(
    {
      q,
      item,
      want,
      net,
      gross,
      tick,
      paper,
      position,
      loaded,
    }: {
      q: Goods
      item: ReturnType<typeof bundle> | null
      want: number
      net: number
      gross: number
      tick: number
      paper: number
      position: number
      loaded: boolean
    },
    step: number
  ) {
    const set = step === 0 ? 0 : Math.max(1, want + (step - position) * tick)
    const balance = gross - set
    return {
      loaded,
      q,
      item,
      want,
      net,
      gross,
      tick,
      paper,
      position,
      set,
      balance,
      ready: loaded && net === want && step === position,
    }
  }
  function bundleSize(s: State, q: Goods, at: number) {
    const day = today({ t: at })
    const v = services.WorldSeed.stream(s.seed, 'produce.vendor', s.loc, day, q.id)
    return services.W.forecast(s).storm ? 4 : v(2) + 2
  }
  function margin(s: State, q: Goods, b: Line) {
    const lot = bundle(s, q, b.sample, b.at)
    const freshMark = lot.loose && lot.mark
    const soft = lot.late && lot.loose
    const plentiful = b.qty >= bundleSize(s, q, b.at)
    const slack = Number(!!freshMark) + Number(soft) + Number(plentiful)
    return Math.min(3, slack)
  }
  const countBags = (p: Shift) => p.bags.reduce((n, b) => n + b.length, 0)
  const packed = (p: Shift, i: number) => p.bags.findIndex((b) => b.includes(i))
  const done = (p: Shift) =>
    p.lines.length > 0 && countBags(p) === p.lines.length && p.bags.every((b, i) => !b.length || p.tied[i])
  const item = (id: string) => {
    const q = isSide(id) ? services.Pantry.pick[id] : services.Provisions.item(id)
    assert(q, '摊上没有这个。')
    return q
  }
  const bulk = (v: Pick<Line, 'id' | 'qty'>) => services.Provisions.mass(v.id) * v.qty >= 270
  function fit(p: Shift, index: number, i: number) {
    const l = p.lines[index]
    const q = item(l.id)
    const other = p.bags[i].map((k) => item(p.lines[k].id))
    if (p.tied[i]) return '口已经扎住了，先松绳。'
    if (!p.lined[i] && other.some((v) => wet(v) !== wet(q))) return '这袋要串水，换个袋子或垫层油纸。'
    if (!p.lined[i] && bulk(l) && other.some(fragile)) return '底下有软货，先把它提出来。'
    return ''
  }
  function bags(p: Shift) {
    p.bags = [[], []]
    p.tied = [false, false]
    p.lined = [false, false]
    p.held = -1
  }
  function start(s: State, key: string) {
    const side = isSide(key)
    const p: Shift = {
      bags: [],
      held: -1,
      tied: [],
      lined: [],
      zone: s.loc,
      side,
      point: side ? key : '',
      stage: side ? 'pack' : 'lane',
      at: s.t,
      rack: side ? 6 : -1,
      beam: null,
      lines: [],
      coupon: false,
    }
    bags(p)
    return p
  }
  function pass(s: State, minutes: number, api: Api) {
    const p = active(s)
    if (p.side) api.advance(s, minutes)
    else api.indoors(s, minutes)
    if (s.mode !== 'city') return
    if (!services.Grocer.coupon(s)) p.coupon = false
    if (!shop(s)?.open) {
      Object.assign(p, start(s, 'market'))
      api.note(s, '铁门落了', '没扎完的东西留在摊上，没付钱。')
    }
  }
  function order(s: State) {
    const p = active(s)
    const items: Record<string, number> = {},
      cuts: Record<string, number> = {}
    for (const l of p.lines) {
      items[l.id] = l.qty
      cuts[l.id] = l.cut
    }
    const spent = Math.min(Math.floor((s.t - p.at) / 60), p.side ? 1 : 3 + p.lines.length * 2)
    return { items, coupon: p.coupon, terms: { marked: {}, spent, cuts } }
  }
  function quote(s: State) {
    const p = active(s)
    const { items, coupon, terms } = order(s)
    if (!p.side) {
      const cart = services.Grocer.basket(s, 'market', items, coupon, false, terms)
      if ((s.t % D) + cart.min * 60 > (shop(s)?.finish ?? 0) * H)
        cart.reason ||= '结完账要过打烊时间，少挑几样吧。'
      return cart
    }
    const id = p.lines[0]?.id
    const q = goods(s, id || p.point)
    const total = q.price
    const min = 10 - terms.spent
    let reason = !id ? '还没挑配菜。' : q.reason
    if (services.Provisions.payload(s) + q.grams > services.Provisions.capacity(s))
      reason ||= '食袋已经装不下了。'
    if (s.l.cash < total * 100) reason ||= '余额不足，交易未完成。'
    if (services.W.power(s).usable < 9 + services.Ledger.network(s).extra && (s.l.notes || 0) < total * 100)
      reason ||= '现金不够，手机电量也不足。'
    if (s.t + min * 60 > end) reason ||= '入春前来不及取货。'
    return {
      lines: id ? [{ ...q, qty: 1, amount: total }] : [],
      total,
      subtotal: total,
      count: Number(!!id),
      reason,
      min,
      discount: 0,
    }
  }
  function settle(s: State, amount: number, api: Api) {
    const p = active(s)
    assert(done(p), '有东西还没包好，收紧袋口的绳子。')
    services.Supply.tick(s)
    const q = quote(s)
    assert(!q.reason, q.reason)
    assert(q.total === amount, '对一下小票，价钱有变。')
    const serial = s.pantry?.serial || 0
    const orderAtTill = order(s)
    const marks = p.lines.map((l) => (p.side ? '' : bundle(s, goods(s, l.id), l.sample, l.at).mark))
    if (p.side) services.Pantry.sell(s, 'pantry', 'buy', p.lines[0].id, api, orderAtTill.terms.spent)
    else services.Grocer.act(s, 'grocer', 'market', orderAtTill, api, orderAtTill.terms)
    if (s.mode !== 'city') return
    for (const lot of s.pantry?.lots || []) {
      if (lot.id <= serial) continue
      const i = p.lines.findIndex((l) => l.id === lot.key)
      const mark = marks[i]
      if (
        (mark === '冰水多' || mark === '压伤' || mark === '霜斑') &&
        fresh(q.lines.find((l) => l.id === lot.key))
      ) {
        lot.blemish = mark
        lot.until -= Math.min(12 * H, Math.floor((lot.until - lot.born) / 3))
        if (mark === '霜斑') lot.frost = (lot.frost || 0) + H
      }
    }
    s.pantry?.lots.sort((a, b) => a.until - b.until || a.id - b.id)
    p.stage = 'paid'
    p.slip = { paid: q.total, discount: q.discount, rows: q.lines.map((l) => [l.id, l.qty, l.amount]) }
  }
  function weigh(s: State, a: string, i: number, api: Api) {
    const p = active(s)
    const k = scale(s)

    const m = beam(s)
    const q = m.q
    if (a === 'qty') {
      assert(i > 0 && i <= q.stock && i + pieces(p) <= 24, '筐里不够，或一篮已满。')
      assert(Math.abs(i - k.qty) === 1, '一回拆一捆。')
      assert(!k.pan, '把秤上的东西拿回来再拆捆。')
      k.qty = i
      k.trim = k.cut = 0
    } else if (a === 'pick') {
      assert(i >= 0 && i < 3 && !k.pan, '先从秤盘里取回来。')
      if (i !== k.sample) k.cut = k.trim = 0
      k.sample = i
    } else if (a === 'flip') {
      assert(k.sample >= 0 && !k.pan, '拿在手里才能翻。')
      k.turned ^= 1 << k.sample
    } else if (a === 'zero') {
      assert(!k.pan, '先把菜取下来，空盘去皮。')
      assert(!k.tared, '空盘已经归零。')
      k.tared = true
    } else if (a === 'pan') {
      assert(k.sample >= 0, '先从筐里掂一份。')
      k.pan = !k.pan
    } else if (a === 'slide') {
      assert(i >= 0 && i <= 20, '秤砣不能推出秤杆。')
      k.poise = i
    } else if (a === 'more' || a === 'less') {
      assert(k.pan && m.item?.loose, '散货上了秤再添减。')
      const trim = k.trim + (a === 'more' ? 1 : -1)
      assert(Math.abs(trim) <= 4, '这把拆到底了，换一把试试。')
      k.trim = trim
    } else if (a === 'bid') {
      assert(k.sample >= 0, '拿一把给我看，照这把谈。')
      assert(i > 0 && i <= 3 && i < q.price * k.qty, '这价连筐都得送给你了。')
      assert(k.tries < 2 && !k.cut, '说好了，按刚才那个价。')
      const missed = m.item?.mark && m.item?.loose && !(k.turned & (1 << k.sample))
      const give = margin(s, q, k) - Number(!!missed)
      if (i <= give) k.cut = i
      k.tries++
      pass(s, 1, api)
    } else if (a === 'tag') {
      assert(k.tared, '还带着皮重呢，先空盘归零。')
      assert(k.pan, '把这把放到秤盘上。')
      assert(k.poise === m.position, '把秤砣挪到要买的分量。')
      assert(m.ready, m.balance > 0 ? '盘子沉了，分一点回去。' : '翘起来了，再添一点。')
      assert(q.stock >= k.qty, q.reason || '筐里不够了，少拿些。')
      p.lines.push({ id: k.id, qty: k.qty, sample: k.sample, at: k.at, cut: k.cut })
      p.beam = null
      p.stage = 'stall'
      pass(s, 1, api)
    } else assert(false, '先称好这份。')
  }
  function pack(s: State, a: string, b: string, i: number, api: Api) {
    const p = active(s)

    const bag = i === 0 || (!p.side && i === 1)
    if (a === 'side') {
      assert(p.side && isSide(b) && !countBags(p), '先把纸包里的拿出来。')
      const q = goods(s, b)
      assert(q.stock > 0, q.reason)
      p.lines = [{ id: b, qty: 1, sample: 0, at: s.t, cut: 0 }]
      p.held = 0
      p.point = b
    } else if (a === 'hold') {
      assert(!p.side && p.lines[i] && packed(p, i) < 0, '这份已经入袋。')
      p.held = p.held === i ? -1 : i
    } else if (a === 'bag') {
      assert(bag && p.held >= 0, '先拿起一份。')
      const reason = fit(p, p.held, i)
      assert(!reason, reason)
      p.bags[i].push(p.held)
      p.held = -1
    } else if (a === 'lift') {
      assert(bag && p.bags[i].length && p.held === -1 && !p.tied[i], '先松绑，手里得空着。')
      p.held = p.bags[i].pop() ?? -1
    } else if (a === 'line') {
      assert(!p.side && bag && !p.lined[i] && !p.tied[i], '已经隔了油纸。')
      p.lined[i] = true
      pass(s, 1, api)
    } else if (a === 'tie' || a === 'undo') {
      assert(bag && p.bags[i].length && p.tied[i] === (a === 'undo'), '袋口还没拢好。')
      p.tied[i] = a === 'tie'
      if (p.tied[i]) pass(s, 1, api)
    } else if (a === 'drop') {
      assert(p.held >= 0, '拿出要退的东西。')
      const index = p.held
      p.lines.splice(index, 1)
      p.held = -1
      p.bags = p.bags.map((arr) => arr.map((v) => (v > index ? v - 1 : v)))
      if (!p.lines.length && !p.side) {
        p.stage = 'stall'
        p.coupon = false
        bags(p)
      }
    } else if (a === 'coupon') {
      assert(!p.side && services.Grocer.coupon(s), '手上没券了。')
      p.coupon = !p.coupon
    } else if (a === 'pay') settle(s, i, api)
    else assert(false, '先收好纸包。')
  }
  function act(s: State, a: string, b: string, api: Api) {
    const p = s.produceShift
    if (a === 'enter') {
      assert(!p && ((b === 'market' && local(s)) || isSide(b)), '这里没有这个摊。')
      s.produceShift = start(s, b)
      return
    }
    assert(p && p.zone === s.loc, '先走进市场。')
    if (a === 'leave') {
      assert((!p.lines.length && !p.beam) || p.stage === 'paid' || b === 'return', '先把没付钱的放回去。')
      delete s.produceShift
      return
    }
    assert(p.stage !== 'paid', '钱已经付过了，收好小票。')
    assert(shop(s)?.open, shop(s)?.reason)
    const i = api.index(b)
    if (a === 'back') {
      assert(!p.side && p.stage !== 'lane', '已经站在巷口了。')
      if (p.stage === 'pack') bags(p)
      p.stage = p.stage === 'stall' || p.rack < 0 ? 'lane' : 'stall'
      p.beam = null
      return
    }
    if (p.stage === 'pack') return pack(s, a, b, i, api)
    if (p.stage === 'beam') return weigh(s, a, i, api)
    if (a === 'pack') {
      assert(p.lines.length, '篮子里还是空的。')
      p.stage = 'pack'
    } else if (a === 'stall') {
      assert(p.stage === 'lane' && racks(s)[i], '先走到过道。')
      const first = p.rack < 0
      p.rack = i
      p.stage = 'stall'
      if (first) pass(s, 1, api)
    } else if (a === 'lot') {
      assert(p.stage === 'stall' && find(s, b) === p.rack, '摊上没有这个。')
      assert(pieces(p) < 24, '一篮最多二十四件。')
      assert(!p.lines.some((v) => v.id === b), '这份在篮子里了。想换分量，先提出来退回。')
      const q = goods(s, b)
      assert(q.stock > 0, q.reason)
      p.beam = {
        id: b,
        at: s.t,
        qty: 1,
        sample: -1,
        turned: 0,
        tared: false,
        pan: false,
        poise: 0,
        trim: 0,
        tries: 0,
        cut: 0,
      }
      p.stage = 'beam'
    } else assert(false, '先挑个摊位。')
  }
  const integer = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max
  function valid(s: State) {
    const p = s.produceShift
    if (p === undefined) return true
    if (
      !isShift(p) ||
      s.mode !== 'city' ||
      p.zone !== s.loc ||
      s.journey ||
      s.shift ||
      s.bench ||
      s.vendor?.shift ||
      s.cooking ||
      !integer(p.at, 0, s.t) ||
      !shop(s) ||
      !p.bags.every((a, i) => a.length <= p.lines.length && (a.length || !p.tied[i])) ||
      !integer(p.held, -1, p.lines.length - 1)
    )
      return false
    if (!p.side && (today({ t: p.at }) !== today(s) || (!shop(s)?.open && !['lane', 'paid'].includes(p.stage))))
      return false
    if (p.side) {
      if (
        !isSide(p.point) ||
        p.rack !== 6 ||
        p.coupon ||
        p.lines.length > 1 ||
        (p.lines.length && !p.bags[0].length && p.held !== 0) ||
        p.bags[1].length ||
        p.lined.some(Boolean) ||
        !['pack', 'paid'].includes(p.stage)
      )
        return false
    } else if (
      p.point !== '' ||
      !integer(p.rack, -1, 5) ||
      (p.rack < 0 && (p.stage !== 'lane' || p.lines.length)) ||
      (['pack', 'paid'].includes(p.stage) && !p.lines.length)
    )
      return false
    const check = (l: Line, scale: boolean) => {
      if (
        !l ||
        !integer(l.qty, 1, 24) ||
        !integer(l.sample, scale ? -1 : 0, 2) ||
        !integer(l.at, p.at, s.t) ||
        !integer(l.cut, 0, 3)
      )
        return false
      if (p.side) return !scale && l.id === p.point && l.qty === 1 && l.cut === 0 && l.sample === 0
      if (find(s, l.id) < 0 || today({ t: l.at }) !== today({ t: p.at })) return false
      const q = goods(s, l.id)
      return q && (!l.cut || (l.sample >= 0 && l.cut <= margin(s, q, l)))
    }
    if (
      !p.lines.every((l) => check(l, false)) ||
      new Set(p.lines.map((l) => l.id)).size !== p.lines.length ||
      pieces(p) > 24
    )
      return false
    const b = p.beam
    if (p.stage === 'beam') {
      if (
        !b ||
        !check(b, true) ||
        find(s, b.id) !== p.rack ||
        p.lines.some((l) => l.id === b.id) ||
        pieces(p) + b.qty > 24 ||
        !integer(b.poise, 0, 20) ||
        !integer(b.turned, 0, 7) ||
        !integer(b.tries, 0, 2) ||
        !integer(b.trim, -4, 4) ||
        (b.cut && !b.tries) ||
        (b.sample < 0 && (b.turned || b.pan || b.trim || b.tries)) ||
        (!fresh(goods(s, b.id)) && b.trim)
      )
        return false
    } else if (b !== null) return false
    const tray = p.bags.flat()
    if (!['pack', 'paid'].includes(p.stage) && (tray.length || p.held >= 0 || p.lined.some(Boolean))) return false
    if (
      new Set(tray).size !== tray.length ||
      tray.some((i) => !integer(i, 0, p.lines.length - 1) || p.held === i)
    )
      return false
    for (let i = 0; i < 2; i++)
      if (
        p.bags[i].some((v, j) =>
          fit(
            { ...p, tied: [false, false], bags: p.bags.map((bag, k) => (k === i ? bag.slice(0, j) : bag)) },
            v,
            i
          )
        )
      )
        return false
    if (p.stage !== 'paid') return p.slip === undefined && (!p.coupon || Boolean(services.Grocer.coupon(s)))
    const r = p.slip
    return (
      done(p) &&
      !!r &&
      integer(r.paid, 1, 1000000) &&
      r.discount === (p.coupon ? 6 : 0) &&
      r.rows.length === p.lines.length &&
      r.rows.every((v, i) => v[0] === p.lines[i].id && v[1] === p.lines[i].qty && integer(v[2], 1, 1000000)) &&
      r.rows.reduce((n, v) => n + v[2], 0) === r.paid + r.discount
    )
  }
  return Object.freeze({
    act,
    valid,
    goods,
    shop,
    sides,
    racks,
    find,
    names,
    sellers,
    closing,
    bundle,
    beam,
    read,
    bundleSize,
    fit,
    fragile,
    bulk,
    wet,
    packed,
    done,
    pieces,
    quote,
  })
}

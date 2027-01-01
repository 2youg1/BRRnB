import { art, svg, rails } from './aisle-art.ts'
import { closest, element } from './room-elements.ts'
import { D, H, clock as clockAt, when, end as winterEnd } from './calendar.ts'
import type { WorldState as State } from './state'
import type { createProvisions } from './provisions'
import type { createPlatform } from './platform'
import type { createGrocer, ShelfItem } from './grocer'
import type { createKitchen } from './kitchen'
import type { createPickup } from './pickup'
import type { Good } from './grocer-state'
type Provisions = ReturnType<typeof createProvisions>
type Platform = ReturnType<typeof createPlatform>
type Grocer = ReturnType<typeof createGrocer>
type Bag = ReturnType<Provisions['bag']>[number]
type Meal = ReturnType<Platform['meals']>[number]
type Home = ReturnType<Platform['home']>[number]
type Delivery = NonNullable<ReturnType<typeof delivery>>
type Order = ReturnType<Platform['orders']>[number]
type Item = (ShelfItem | Home | Bag | Meal) & {
  base?: number
  days?: number
  kind?: string
  category?: string
  limit?: number
  from?: number
  litres?: number
  stock?: number
  printed?: number
  qty?: number
  detail?: string
  origin?: string
  hint?: string
  reason?: string
  steep?: boolean
  lot?: string
  supply?: string
}
type Cart = ReturnType<Platform['basket']> | ReturnType<Grocer['basket']>
type Receipt = { items: Record<string, number>; total: number; count: number }
type Group = { name: string; id: string; parent: string; items: Set<string>; sample: Item; racks: Group[] }
type Cached = { rows: Element[]; shown: Item[]; limit: number }
type Store = {
  s: State
  bag: boolean
  list: Item[]
  channel: string
  shop?: Pick<
    ReturnType<Grocer['channels']>[number],
    'name' | 'open' | 'hours' | 'min' | 'reason' | 'text'
  > | null
  kind: string
  tier: number
  takeout: boolean
  items: Record<string, number>
  coupon: boolean
  express: boolean
  plate: string
  panel: string
  sort: string
  scroll: number
  query: string
  group: string
  byId: Map<string, Item>
  browsing: boolean
  department: number
  limit: number
  venue?: number
  receipt?: Receipt
  cart?: Cart
  departments: Group[]
  choices: Map<string, Group>
  search: Map<string, string>
  shown: Item[]
  last?: string
  held: Record<string, number>
}
type Label = { id: number | string; printed?: number }
type Services = {
  Platform: Platform
  Provisions: Provisions
  Grocer: Grocer
  Pickup: ReturnType<typeof createPickup>
  Kitchen: ReturnType<typeof createKitchen>
  Pantry: { byLabel(this: void, a: Label, b: Label): number }
  Outfit: { unique(id: string): boolean }
  Habits: { degree(item: Good): number }
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    instrument(s: State, app: string): number
    power(s: State): { usable: number }
    digital(s: State): number
  }
  Icon(id: string): string
  htmlText(s: string): string
}
function requireItem(store: Store, id: string) {
  const q = store.byId.get(id)
  if (!q) throw new Error('清单里没有这件。')
  return q
}
function cartOf(store: Store) {
  if (!store.cart) throw new Error('这里没有购物篮。')
  return store.cart
}
const delivery = (cart?: Cart) => (cart && 'delivery' in cart ? cart.delivery : undefined)
const isMeal = (q: Item): q is Meal => 'minimum' in q
const isFood = (q: { id: string }): q is Good => 'nutrients' in q
export function createAisle(services: Services) {
  const fieldValue = (root: HTMLElement, key: string) => {
    const input = element(root, key)
    if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement))
      throw new Error('找不到输入栏。')
    return input
  }
  const kinds = { meal: '便当', food: '食材', noodle: '泡面', snack: '零食', drink: '饮品', daily: '日用' }
  const imageOf = (item: Parameters<typeof art>[0]) => art(item, true)
  const trolley = svg(
    'al-trolley',
    '32 28',
    '<path fill="#142535" d="M1 8h30v6h-2v7H4v-7H1z"/><path fill="#d75a39" d="M4 11h24v9H4z"/><path fill="#ff8861" d="M1 8h30v5H1zM4 13h22v2H4z"/><path fill="#ffd99b" d="M2 8h28v2H2z"/><path fill="#5a3540" d="M7 15h2v4H7zM11 15h2v4h-2zM15 15h2v4h-2zM19 15h2v4h-2zM23 15h2v4h-2z"/><path fill="#89b5c6" d="M6 8h2V6h2V4h2V2h3v2h-2v2h-2v2H9v3H6zM17 2h3v2h2v2h2v2h2v3h-3V8h-2V6h-2V4h-2z"/><path fill="#fafff7" d="M6 8h2v2H6zM23 8h2v2h-2zM10 4h2v2h-2zM19 4h2v2h-2z"/>'
  )
  const shopmark = svg(
    'al-logo',
    '42 36',
    '<path fill="#122237" d="M1 12h40v6H1zM4 17h34v16H4z"/><path fill="#c06335" d="M6 17h30v14H6z"/><path fill="#ffc477" d="M7 19h28v10H7z"/><path fill="#194359" d="M9 20h12v7H9zM24 20h9v11h-9z"/><path fill="#92d5ce" d="M10 21h4v5h-4zM26 21h5v5h-5z"/><path fill="#fff5cc" d="M11 21h2v2h-2zM27 21h2v2h-2z"/><path fill="#ff6646" d="M5 6h32v3H5zM3 9h36v3H3zM1 12h40v4H1z"/><path fill="#fff0bb" d="M10 6h4v5h-1v5H7v-4h2V9h1zM19 6h4v6h1v4h-6v-4h1zM28 6h4v3h1v3h2v4h-6v-5h-1z"/><path fill="#e4f9ff" d="M4 5h21V3h6v1h7v3H4zM2 31h11v-2h5v3h22v2H2z"/>'
  )
  const heatmark = svg(
    'al-heat',
    '25 24',
    '<path fill="currentColor" d="M3 10h15v2h4v7h-5v3H5v-2H3zm15 4v3h2v-3zM6 2h2v3H6v3H4V5h2zm5 0h2v3h-2v3H9V5h2zm5 0h2v3h-2v3h-2V5h2z" fill-rule="evenodd"/>'
  )
  const button = (action: string, body: string, cls = '', attrs = '') =>
    '<button type="button" data-al="' + action + '" class="' + cls + '" ' + attrs + '>' + body + '</button>'
  const nav = (go: string, body: string, cls = '', disabled = false) =>
    '<button type="button" data-go="' +
    go +
    '" class="' +
    cls +
    '"' +
    (disabled ? ' disabled' : '') +
    '>' +
    body +
    '</button>'
  const getItem = (store: Store, id: string) => store.byId.get(id)
  const batchSize = 42
  const shelfCache = new WeakMap<HTMLElement, Map<string, Cached>>()
  const shelfKey = (store: Store) =>
    store.browsing ? '' : JSON.stringify([store.query, store.kind, store.sort, store.group])
  function directory(list: Item[]) {
    const departments: Group[] = []
    const choices = new Map<string, Group>()
    const search = new Map<string, string>()
    for (const item of list) {
      const labels =
        item.category === 'bedding'
          ? { department: '车居工具', aisle: '寝具' }
          : services.Provisions.section(item)
      if (!labels) continue
      search.set(
        item.id,
        [item.name, item.group, item.id, item.detail, labels.department, labels.aisle].join(' ').toLowerCase()
      )
      let dept = departments.find((d) => d.name === labels.department)
      const push = (name: string, id: string, parent: string) => {
        const group: Group = { name, id, parent, items: new Set(), sample: item, racks: [] }
        choices.set(id, group)
        return group
      }
      if (!dept) {
        const id = String(departments.length)
        dept = push(labels.department, id, id)
        dept.racks = []
        departments.push(dept)
      }
      let rack = dept.racks.find((a) => a.name === labels.aisle)
      if (!rack) {
        rack = push(labels.aisle, dept.id + '.' + dept.racks.length, dept.id)
        dept.racks.push(rack)
      }
      for (const group of [dept, rack]) {
        if (!group.sample.stock && item.stock) group.sample = item
        group.items.add(item.id)
      }
    }
    return { departments, choices, search }
  }
  function directoryView(store: Store) {
    const { departments, department } = store
    const picked = departments[department]
    const picks = departments
      .map((group, i) =>
        button(
          'dept:' + i,
          imageOf(group.sample) + '<span>' + group.name + '</span>',
          'al-dept',
          'aria-pressed="' + (i === department) + '"'
        )
      )
      .join('')
    return (
      '<div class="al-index"><div class="al-departments" role="group" aria-label="选择部门">' +
      picks +
      '</div>' +
      aisles(picked) +
      '</div>'
    )
  }
  function aisles(dept: Group) {
    const all = button(
      'pick:' + dept.id,
      '<b>' + dept.name + '</b><span>全部 ' + dept.items.size + ' 款 ' + services.Icon('arrow') + '</span>',
      'al-dept-all'
    )
    const racks = dept.racks
      .map((rack) =>
        button(
          'pick:' + rack.id,
          imageOf(rack.sample) + '<span>' + rack.name + '</span><small>' + rack.items.size + ' 款</small>',
          'al-rack-pick'
        )
      )
      .join('')
    return '<div class="al-aisles">' + all + '<div>' + racks + '</div></div>'
  }
  const mealIcon = (id: string) => art({ id })
  const ordersOf = (s: State) => services.Platform?.orders(s) || []
  const zoneName = (z: number) => services.W.zones[z]?.[0] || ''
  const priceLabel = (n: number) => '¥' + Number(n.toFixed(2))
  const capacityLabel = (q: { grams: number; litres: number }) =>
    (q.grams < 1000 ? q.grams + ' g' : Number((q.grams / 1000).toFixed(2)) + ' kg') +
    ' · ' +
    Number(q.litres.toFixed(2)) +
    ' L'
  function orderTimes(s: State, at?: number) {
    if (at === undefined) return '未记时'
    return Math.floor(at / D) === Math.floor(s.t / D) ? clockAt(at) : when(at)
  }
  const truck = svg(
    'al-runner',
    '56 36',
    '<path fill="#14243a" d="M1 25h5v-3h12v4h10v-8h8V6h18v23H17v4h-3v2H8v-2H5v-4H1zm34 0h13v8h-3v2h-7v-2h-3z"/>' +
      '<path fill="#627687" d="M7 26h8v6H7zm31 0h8v6h-8z"/><path fill="#e7eeec" d="M10 27h3v4h-3zm31 0h3v4h-3z"/>' +
      '<path fill="#df4938" d="M16 12h6v10h8v-3h14v6H34v3H18v-5H4v-3h11z"/><path fill="#ffad50" d="M4 21h14v2H4zm15-9h3v9h-3zm18-5h16v14H37z"/>' +
      '<path fill="#ffedaf" d="M38 8h14v3H38zM2 16h5v4H2zm40-2h6v3h-6z"/><path fill="#161e30" d="M22 2h9v2h2v7h-2v3h4v8H24V11h-2v-1h-2V4h2zM11 9h9v3h-9z"/>' +
      '<path fill="#41c6bf" d="M24 2h6v2h2v3H18V5h3V3h3zm2 11h7v3h1v4h-9v-5h-7v-2z"/>' +
      '<path fill="#ffcea1" d="M22 8h7v3h-5v-1h-2zM15 13h4v2h-4z"/><path fill="#bcfff2" d="M22 4h4v1h-4zm5 10h4v1h-4zM12 9h2v1h-2z"/>'
  )
  function links(s: State) {
    const orders = ordersOf(s)
    const near = zoneName(s.loc)
    const count = orders.length
    const active = orders.filter((o) => o.action === 'collect').length
    const label = active ? active + ' 单待取' : count ? count + ' 单在路上' : '暂无配送'
    const preview = orders.find((o) => o.action === 'collect') || orders[0]
    const hint = preview ? preview.address + ' · ' + orderTimes(s, preview.due) : near + ' · 到站自取'
    return (
      '<div class="al-hub">' +
      nav('nav:aisle:online', trolley + '<b>逛超市</b><span>¥100 起送</span>', 'al-app-mart') +
      nav(
        'nav:aisle:takeout',
        imageOf({ id: 't' + s.loc + '0' }) + '<b>叫外卖</b><span>同店凑单</span>',
        'al-app-meal'
      ) +
      nav(
        'nav:aisle:orders',
        truck + '<span><b>配送单　' + label + '</b><small>' + hint + '</small></span>' + services.Icon('arrow'),
        'al-app-orders'
      ) +
      '</div>'
    )
  }
  function route(q: Order, s: State) {
    const length = Math.max(1, q.due - q.placed)
    const position = Math.max(0.01, Math.min(1, (s.t - q.placed) / length))
    const city = Array.from({ length: 15 }, (_, i) => {
      const x = 20 * i,
        y = 7 + ((i * 11 + q.zone * 13) % 19)
      const w = 12 + (i % 3) * 2
      return rails(x, y, w, 35 - y)
    }).join('')
    const skyline = svg(
      'al-destination',
      '300 40',
      '<path fill="#305066" d="' +
        city +
        '"/><path fill="#ffbe53" d="M4 24h3v2H4zm19-2h5v2h-5zm62 6h7v3h-7zm44-5h4v3h-4zm79 7h4v2h-4zm62-7h3v2h-3z"/><path fill="#508798" d="M0 35h300v2H0z"/>'
    )
    return (
      '<div class="al-transit" style="--position:' +
      Math.round(position * 100) +
      '%">' +
      skyline +
      '<div><i>' +
      truck +
      '</i></div><span>' +
      services.Icon('street') +
      '</span><span>' +
      services.Icon('pin') +
      '</span></div>'
    )
  }
  function numbers(q: Order | Delivery, s: State) {
    const row = (k: string, v: string) => '<div><span>' + k + '</span><b>' + v + '</b></div>'
    const cut = (k: string, n: number) => (n ? row(k, '−' + priceLabel(n)) : '')
    const discounts =
      'bundle' in q && q.bundle + q.voucher === q.discount
        ? cut('打包优惠', q.bundle) + cut('购物券', q.voucher)
        : cut('优惠', q.discount)
    const current = 'status' in q && q.status === '已到站'
    return (
      '<div class="al-totals">' +
      row('货款', priceLabel(q.subtotal)) +
      (q.pack ? row('包装', priceLabel(q.pack)) : '') +
      row(q.express ? '专送' : '配送费', priceLabel(q.fee)) +
      discounts +
      row('实付', priceLabel(q.total)) +
      '</div><div class="al-address">' +
      services.Icon('pin') +
      '<span><b>' +
      q.address +
      services.Pickup.plate(q.zone) +
      ' 号自提柜' +
      '</b><small>' +
      orderTimes(s, q.due) +
      (current ? ' 已送达' : ' 送达') +
      ' · ' +
      orderTimes(s, q.expires) +
      ' 前取</small><small>逾期清退，不退款。</small></span></div>'
    )
  }
  function deliveries(s: State) {
    const orders = ordersOf(s)
    const head =
      '<header class="al-post"><span><b>街角取件</b><small>' +
      zoneName(s.loc) +
      '　' +
      clockAt(s.t) +
      '</small></span>' +
      truck +
      '</header>'
    const cards = orders
      .map((q) => {
        const items = q.lines.map((it) => '<span>' + imageOf(it) + it.name + ' × ' + it.qty + '</span>').join('')
        const destination =
          q.zone === s.loc
            ? ''
            : nav('nav:area:' + q.zone, '前往' + zoneName(q.zone) + services.Icon('arrow'), 'al-direction')
        const ready = q.action === 'collect'
        const ctl =
          '<div class="al-station">' +
          nav('platform:drop:' + q.id, '弃取', 'al-drop') +
          (destination ||
            nav(
              ready ? 'nav:pickup:' + q.id : 'nav:time',
              '<b>' + q.label + '</b>' + services.Icon('arrow'),
              'al-collect'
            )) +
          '</div>'
        const meta = [q.express ? '专送' : '普通', capacityLabel(q), q.heat].filter(Boolean).join(' · ')
        return (
          '<article class="al-order-card' +
          (ready ? ' al-pick-ready' : '') +
          '"><div class="al-storeline"><b>' +
          (q.store || q.name) +
          '</b><span>' +
          q.status +
          (ready ? ' · ' + services.Pickup.label(q.slot) + ' 柜' : '') +
          '</span></div>' +
          '<small>' +
          meta +
          '</small>' +
          route(q, s) +
          '<div class="al-countdown"><span>' +
          (ready ? '余 ' + hours(s, q.expires) + ' 取件' : '约 ' + hours(s, q.due) + ' 送达') +
          '</span><small>取件 ' +
          Math.ceil(q.seconds / 60) +
          ' 分钟</small></div>' +
          '<div class="al-paper">' +
          numbers(q, s) +
          '<div class="al-packed">' +
          items +
          '</div></div>' +
          (q.reason ? '<p class="al-hold">' + q.reason + '</p>' : '') +
          ctl +
          '</article>'
        )
      })
      .join('')
    const blank =
      '<div class="al-no-orders">' + truck + '<b>街角自提柜还是空的</b><small>新订单会出现在这里。</small></div>'
    const links =
      nav('nav:aisle:takeout', '叫外卖' + services.Icon('food'), '') +
      nav('nav:aisle:online', '逛超市' + trolley, '') +
      nav('nav:vendor:courier', '送外卖' + services.Icon('phone'), '') +
      nav('nav:vendor:freight', '送货' + services.Icon('truck'), '')
    return (
      '<div class="al-deliveries">' +
      head +
      '<div class="al-route-list">' +
      (cards || blank) +
      '</div><div class="al-switches">' +
      links +
      '</div></div>'
    )
  }
  function boxes(s: State) {
    const food = services.Platform?.food(s) || []
    const orders = ordersOf(s)
    const items = food
      .map((q) => {
        const id = typeof q.entry === 'string' ? q.entry : q.entry?.id
        const picture = id && id.startsWith('t') ? imageOf({ id }) : heatmark
        const info = [q.heat, q.condition, (q.qty > 1 ? '每份 ' : '') + weight(q), '下单 ' + orderTimes(s, q.at)]
          .filter(Boolean)
          .join(' · ')
        const v = q.reheat
        const heat = !v
          ? ''
          : nav(
              'nav:kitchen:p' + q.id,
              v.name + '<small>¥' + v.fee + ' · ' + v.min + ' 分钟</small>',
              'al-reheat',
              !!v.reason
            )
        const why = v ? '<small>' + (v.reason || '回热一次，原期限不延长。') + '</small>' : ''
        return (
          '<div><span>' +
          picture +
          '</span><div><b>' +
          q.name +
          ' × ' +
          q.qty +
          '</b><small>' +
          info +
          '</small>' +
          (q.reason ? '<small>' + q.reason + '</small>' : '') +
          why +
          '</div>' +
          '<aside class="al-box-actions">' +
          nav('platform:eat:' + q.id, '吃一份<small>' + q.min + ' 分钟</small>', 'al-taste', !!q.reason) +
          heat +
          '</aside></div>'
        )
      })
      .join('')
    const pending =
      services.W.power(s).usable && orders.length
        ? nav(
            'nav:aisle:orders',
            truck +
              '<span>' +
              orders.length +
              ' 笔配送 · 已到 ' +
              orders.filter((q) => q.action === 'collect').length +
              ' 单</span>' +
              services.Icon('arrow'),
            'al-pending'
          )
        : ''
    return pending + (items ? '<div class="al-lunchbox">' + items + '</div>' : '')
  }
  const expressOffer = (store: Store, express: boolean) => {
    const alt = store.express === express ? store.cart : quote(store, express)
    const d = delivery(alt)
    if (!d) return ''
    const range = (express ? 2 : 5) * 60
    const start = d.due - range
    const end = Math.min(d.due + range, winterEnd)
    const prefix = (t: number) => (Math.floor(store.s.t / D) < Math.floor(t / D) ? '次日' : '')
    return button(
      'send:' + (express ? '1' : '0'),
      '<b>' +
        (express ? '专送' : '普通') +
        ' · ' +
        priceLabel(d.fee) +
        '</b><small>' +
        prefix(start) +
        clockAt(start) +
        '–' +
        (prefix(start) ? '' : prefix(end)) +
        clockAt(end) +
        '</small>' +
        (d.kind === 'meal' ? '<small>' + d.heat + '</small>' : ''),
      'al-speed',
      'aria-pressed="' + (store.express === express) + '"'
    )
  }
  function destination(store: Store) {
    const q = delivery(store.cart)
    if (!q || store.panel !== 'cart') return ''
    const plate = services.Pickup.plate(q.zone)
    return (
      '<label class="al-plate"><span><small>' +
      q.address +
      '</small>' +
      '<b>自提柜　' +
      plate +
      ' 号</b></span><span>填门牌<input inputmode="numeric" aria-label="自提柜门牌" maxlength="2" autocomplete="off" placeholder="__" value="' +
      store.plate +
      '"></span></label>'
    )
  }
  function postage(store: Store) {
    const q = delivery(store.cart)
    if (!q) return ''
    const mode = '<div class="al-speeds">' + expressOffer(store, false) + expressOffer(store, true) + '</div>'
    const info = capacityLabel(q) + ' · 取件 ' + q.handling + ' 分钟' + (q.large ? ' · 大件柜' : ' · 街角自提柜')
    return (
      mode +
      '<small class="al-mass">' +
      info +
      '</small>' +
      (q.offer ? '<small class="al-discount">' + q.offer + '</small>' : '') +
      numbers(q, store.s)
    )
  }
  function menus(store: Store) {
    const meals = store.list.filter(isMeal)
    const heads = [...new Set(meals.map((item) => item.from))]
    return (
      '<div class="al-cafes" role="group" aria-label="附近店家">' +
      heads
        .map((z) => {
          const lead = meals.find((it) => it.from === z)
          if (!lead) return ''
          return button(
            'venue:' + z,
            imageOf(lead) + '<b>' + lead.store + '</b><small>' + zoneName(z) + '</small>',
            'al-cafe',
            'aria-pressed="' + (store.venue === z) + '"'
          )
        })
        .join('') +
      '</div>'
    )
  }
  function specials(store: Store) {
    tally(store)
    const active = store.list.filter(isMeal).filter((it) => it.from === store.venue)
    const lead = active[0]
    const other = cartOf(store).lines[0] && requireItem(store, cartOf(store).lines[0].id).from !== store.venue
    const note = other ? '本单已在另一家加菜，结账或清空后可换店。' : '同店满 ¥' + lead.minimum + ' 起送'
    return (
      '<div class="al-specials"><div class="al-chef"><span>' +
      lead.store +
      '</span><small>' +
      note +
      '</small></div>' +
      active
        .map((it) => {
          return (
            '<div class="al-course"><div>' +
            imageOf(it) +
            '</div><div><b>' +
            it.name +
            '</b><small>' +
            [it.group, weight(it), it.reason].filter(Boolean).join(' · ') +
            '</small><strong>¥' +
            it.price +
            '</strong></div>' +
            stepper(store, it) +
            '</div>'
          )
        })
        .join('') +
      '</div>'
    )
  }
  let current: Store | null = null,
    recent: Receipt | null = null
  function clear(purchased = false) {
    recent =
      purchased && current?.cart?.count
        ? { items: { ...current.items }, count: current.cart.count, total: current.cart.total }
        : null
    current = null
  }
  function basket() {
    const items = { ...current?.items }
    if (current?.cart && 'delivery' in current.cart)
      return services.Platform.ticket(current.s, current.cart, current.plate)
    return { items, coupon: !!current?.coupon }
  }
  function approval(): [string, string, string] {
    if (!current?.cart || !('delivery' in current.cart)) throw new Error('请先核对配送单。')
    const { cart: q, plate, s } = current
    return [
      (q.kind === 'meal' ? q.store : '城南仓') + ' · ' + q.count + ' 件',
      q.address +
        plate +
        ' 号自提柜，预计 ' +
        orderTimes(s, q.due) +
        ' 送达。' +
        (q.express ? '专送' : '配送') +
        ' ¥' +
        q.fee +
        '，' +
        orderTimes(s, q.expires) +
        ' 前取，逾期或弃取不退款。',
      '电子支付 ¥' + q.total,
    ]
  }
  const quote = (store: Store, express = store.express) =>
    store.takeout
      ? services.Platform.basket(store.s, store.items, express)
      : services.Grocer.basket(store.s, store.channel, store.items, store.coupon, express)
  function market(s: State, channel: string) {
    if (current?.channel === channel && s === current.s) return current
    const bag = channel === 'bag'
    const takeout = channel === 'takeout'
    const shop = bag
      ? null
      : takeout
        ? { name: '邻里外卖', open: true, id: 'takeout', min: 0, hours: '', reason: '', text: '' }
        : services.Grocer.channels(s).find((row) => row.id === channel)
    const list: Item[] = bag
      ? services.Provisions.bag(s).sort(services.Pantry.byLabel)
      : takeout
        ? services.Platform.meals(s)
        : services.Grocer.list(s, channel)
    if (channel === 'online' && services.Platform?.home) list.push(...services.Platform.home(s))
    const kind = bag
      ? 'all'
      : channel === 'market' && list.some((x) => x.kind === 'food')
        ? 'food'
        : list[0]?.kind || 'meal'
    const tier = Math.max(
      services.W.instrument(s, 'body'),
      channel === 'online' ? services.W.instrument(s, 'shop') : 0
    )
    const store: Store = {
      shown: [],
      held: {},
      s,
      bag,
      list,
      channel,
      shop,
      kind,
      tier,
      takeout,
      items: {},
      coupon: false,
      express: false,
      plate: '',
      panel: '',
      sort: 'shelf',
      scroll: 0,
      query: '',
      group: '',
      byId: new Map(list.map((item) => [item.id, item])),
      ...(takeout
        ? {
            departments: [],
            choices: new Map<string, Group>(),
            search: new Map<string, string>(),
            venue: (list.find((row) => row.stock) || list[0])?.from,
          }
        : directory(list)),
      browsing: false,
      department: 0,
      limit: batchSize,
    }
    if (bag && recent) store.receipt = recent
    recent = null
    if (!bag) store.cart = quote(store)
    current = store
    return store
  }
  const hours = (s: State, t: number) => {
    const h = Math.floor((t - s.t) / H)
    return h < 1
      ? Math.max(1, Math.floor((t - s.t) / 60)) + ' 分钟'
      : h < 48
        ? h + ' 小时'
        : Math.floor(h / 24) + ' 天'
  }
  const weight = (item: { grams: number }) => (item.grams < 1000 ? item.grams + ' g' : item.grams / 1000 + ' kg')
  const sale = (item: Item) => item.base !== undefined && item.price < item.base
  const online = (store: { channel?: string; takeout?: boolean }) => store.channel === 'online' || store.takeout
  const local = (store: Store) => ['shop', 'mart'].includes(store.channel)
  const amount = (s: State, web?: boolean) => '¥' + Math.floor((web ? services.W.digital(s) : s.l.cash) / 100)
  function sign(store: Store) {
    const { s, shop, bag, list } = store
    const name = shop?.name ?? '我的食袋'
    const right = bag
      ? (services.Provisions.payload(s) / 1000).toFixed(1) +
        ' / ' +
        services.Provisions.capacity(s) / 1000 +
        ' kg'
      : (online(store) ? '电子余额 ' : '可用 ') + amount(s, online(store))
    const dry = bag && list.some((it) => it.steep)
    const floor = bag
      ? dry
        ? '本区热水票 ' + services.Grocer.water(s).uses + ' 杯'
        : '包装标期在货签上'
      : store.takeout
        ? zoneName(s.loc) + ' · 小菜随主食'
        : shop?.open
          ? shop.hours + ' · ' + (online(store) ? '¥100 起送' : clockAt(s.t))
          : (shop?.reason ?? '')
    const brand =
      '<div class="al-brand">' +
      (bag ? imageOf({ id: 'd03' }) : store.takeout ? imageOf({ id: 't' + s.loc + '0' }) : shopmark) +
      '<div><strong>' +
      name +
      '</strong><small>' +
      floor +
      '</small></div></div>'
    const door = online(store)
      ? nav('nav:aisle:orders', truck + '<span>配送单</span>', 'al-door')
      : nav('nav:kitchen', heatmark + '<span>开伙</span>', 'al-door')
    return (
      '<div class="al-sign">' + brand + '<div class="al-money"><span>' + right + '</span>' + door + '</div></div>'
    )
  }
  function tabs(store: Store) {
    const { list, kind, bag } = store
    const groups = bag ? { all: '全部', ...kinds } : kinds
    const catalog = button(
      'catalog',
      services.Icon('list') + '<span>分类</span>',
      'al-tab al-directory',
      'aria-pressed="' + store.browsing + '"'
    )
    const buttons = Object.entries(groups)
      .map(([id, name]) => {
        const count = list.filter((it) => id === 'all' || it.kind === id).length
        if (bag && !count) return ''
        return button(
          'tab:' + id,
          '<span>' + name + '</span><small>' + count + '</small>',
          'al-tab',
          'aria-pressed="' +
            (!store.browsing && !store.group && !store.query && kind === id) +
            '" ' +
            (count ? '' : 'disabled')
        )
      })
      .join('')
    return '<div class="al-tabs" role="group" aria-label="货架分类">' + catalog + buttons + '</div>'
  }
  function rail(store: Store) {
    const { bag, departments, sort, group, query } = store
    const choices = bag
      ? [
          ['shelf', '按标期'],
          ['qty', '数量多'],
        ]
      : [
          ['shelf', '默认'],
          ['price', '低价'],
          ['long', '耐放'],
          ['stock', '余量多'],
          ['sale', '降价多'],
        ]
    const option = (id: string, text: string, active: boolean) =>
      '<option value="' + id + '"' + (active ? ' selected' : '') + '>' + text + '</option>'
    const tags =
      '<select class="al-groups" aria-label="按部门或货架选购">' +
      option('', '货架', !group) +
      departments
        .map(
          (d) =>
            '<optgroup label="' +
            d.name +
            '">' +
            option(d.id, d.name, d.id === group) +
            d.racks.map((a) => option(a.id, a.name, a.id === group)).join('') +
            '</optgroup>'
        )
        .join('') +
      '</select>'
    const filters =
      '<select class="al-sorts" aria-label="排列顺序">' +
      choices.map(([id, text]) => option(id, text, sort === id)).join('') +
      '</select>'
    const source = services.htmlText(query)
    const hint = bag ? '搜食袋' : '搜全店'
    const field =
      '<input type="search" value="' +
      source +
      '" placeholder="' +
      hint +
      '" aria-label="' +
      hint +
      '商品" enterkeyhint="search" maxlength="32" autocomplete="off" spellcheck="false">'
    return (
      '<div class="al-rail"><label class="al-search">' +
      svg(
        'al-lens',
        '16 16',
        '<path fill="currentColor" fill-rule="evenodd" d="M3 1h6v2h2v6H9v2H3V9H1V3h2zM3 3v6h6V3zm6 8h2V9h2v2h2v4h-2v-2h-2v-2z"/>'
      ) +
      field +
      '</label>' +
      tags +
      filters +
      '</div>'
    )
  }
  function available(store: Store, item: Item, qty: number) {
    if (store.takeout && isMeal(item)) {
      const lead = cartOf(store).lines[0]
      return (
        qty < item.stock &&
        cartOf(store).count < 8 &&
        (!lead || requireItem(store, lead.id).from === item.from) &&
        (!!item.supply ||
          cartOf(store)
            .lines.filter((it) => !('supply' in it) || !it.supply)
            .reduce((n, it) => n + it.qty, 0) < item.stock)
      )
    }
    return (
      !!store.shop?.open &&
      item.stock !== undefined &&
      item.limit !== undefined &&
      item.category !== undefined &&
      qty < item.stock &&
      cartOf(store).count < 24 &&
      store.held[item.category] < item.limit
    )
  }
  function tally(store: Store) {
    store.held = {}
    for (const it of store.list)
      if (it.category !== undefined)
        store.held[it.category] = (store.held[it.category] || 0) + (store.items[it.id] || 0)
  }
  function plus(store: Store, item: Item, qty: number) {
    const ok = available(store, item, qty)
    return button(
      'add:' + item.id,
      '+',
      'al-add',
      'aria-label="加一件' + item.name + '"' + (ok ? '' : ' disabled')
    )
  }
  function stepper(store: Store, item: Item) {
    const qty = store.items[item.id] || 0
    return (
      '<span class="al-step">' +
      button(
        'sub:' + item.id,
        '−',
        'al-remove',
        'aria-label="减一件' + item.name + '"' + (!qty ? ' disabled' : '')
      ) +
      '<b>' +
      qty +
      '</b>' +
      plus(store, item, qty) +
      '</span>'
    )
  }
  function slot(store: Store, it: Item, i: number) {
    const { s, bag } = store
    const qty = bag ? (it.qty ?? 0) : store.items[it.id] || 0
    const expiry = bag && it.printed
    const fresh = expiry
      ? '标期余 ' + hours(s, expiry)
      : it.days
        ? '标 ' + it.days + ' 天'
        : services.Provisions.packed(s, it.id)
          ? '使用中'
          : ''
    const status = bag
      ? fresh
      : !it.stock
        ? it.reason?.startsWith('18:00')
          ? '晚六点'
          : '售罄'
        : it.hint?.includes('收市价')
          ? '收市价'
          : it.stock < 3
            ? '余 ' + it.stock + ' 件'
            : sale(it)
              ? '省 ¥' + ((it.base ?? it.price) - it.price)
              : ''
    const tag = bag ? '× ' + qty : '<i>¥</i>' + it.price
    const add = bag ? '' : plus(store, it, qty)
    const target = 'item:' + it.id
    const selected = store.panel === it.id
    const sticker =
      (status
        ? '<span class="al-sticker' +
          ((expiry && expiry - s.t < D) || (!bag && (it.stock ?? 0) < 3) ? ' al-urgent' : '') +
          '">' +
          status +
          '</span>'
        : '') + (qty && !bag ? '<b class="al-owned">' + qty + '</b>' : '')
    const label =
      '<span class="al-face">' +
      imageOf(it) +
      sticker +
      '</span><span class="al-tag"><b>' +
      it.name +
      '</b><span>' +
      tag +
      '</span>' +
      (bag ? '<small>' + it.group + '</small>' : '') +
      '</span>'
    const spoken =
      it.name + '，' + (bag ? qty + ' 件' : it.price + ' 元') + (status ? '，' + status : '') + '，查看包装'
    return (
      '<div class="al-slot' +
      (!bag && !it.stock ? ' al-gone' : '') +
      (selected ? ' al-focus' : '') +
      (store.receipt?.items[it.id] ? ' al-new' : '') +
      '" style="--j:' +
      Math.min(i, 10) +
      '">' +
      button(target, label, 'al-label', 'aria-label="' + spoken + '" aria-pressed="' + selected + '"') +
      add +
      '</div>'
    )
  }
  const moreBtn = ({ shown, limit }: Store) =>
    shown.length > limit
      ? button(
          'more',
          '再看 ' + Math.min(shown.length - limit, batchSize) + ' 款　·　共 ' + shown.length + ' 款',
          'al-more'
        )
      : ''
  function shelves(store: Store) {
    if (store.browsing) return directoryView(store)
    const { bag, sort, kind, query, group, limit } = store
    const scope = store.choices.get(group)
    const needle = query.toLowerCase()
    const words = needle.split(/\s+/)
    const list = store.list.filter((it) => {
      if (!query) return scope ? scope.items.has(it.id) : kind === 'all' || it.kind === kind
      const content = store.search.get(it.id) ?? ''
      return words.every((word) => content.includes(word))
    })
    store.shown = list
    if (!list.length)
      return (
        '<div class="al-empty al-no-match">' +
        trolley +
        '<b>没找到这一样</b><small>换个关键词，或看看其他货架。</small></div>'
      )
    const rank = (it: Item) => (it.name.toLowerCase().includes(needle) ? 0 : 1)
    list.sort((a, b) => {
      if (bag) return (sort === 'qty' && (b.qty ?? 0) - (a.qty ?? 0)) || services.Pantry.byLabel(a, b)
      const out = Number(!a.stock) - Number(!b.stock)
      return (
        out ||
        (sort === 'price'
          ? a.price - b.price
          : sort === 'long'
            ? (b.days ?? 0) - (a.days ?? 0)
            : sort === 'stock'
              ? (b.stock ?? 0) - (a.stock ?? 0)
              : sort === 'sale'
                ? (b.base ?? b.price) - b.price - (a.base ?? a.price) + a.price
                : query
                  ? rank(a) - rank(b)
                  : 0)
      )
    })
    tally(store)
    const dept = scope ? store.departments[Number(scope.parent)] : null
    const trail =
      scope && dept
        ? button(
            'catalog',
            services.Icon('back') + dept.name + (scope === dept ? '' : '　/　' + scope.name),
            'al-trail'
          )
        : '全店搜索'
    const header =
      scope || query
        ? '<div class="al-results">' +
          (bag && query ? '食袋搜索' : trail) +
          '<span>' +
          list.length +
          ' 款</span></div>'
        : ''
    return (
      header +
      '<div class="al-shelves">' +
      list
        .slice(0, limit)
        .map((item, i) => slot(store, item, i))
        .join('') +
      '</div>' +
      moreBtn(store)
    )
  }
  function packageInfo(item: Good) {
    const print = services.Provisions.packageFacts(item)
    if (!print) return ''
    const rows = print.rows
      .map(([name, value]) => '<div><span>' + name + '</span><b>' + value + '</b></div>')
      .join('')
    return (
      '<div class="al-print-facts"><div><strong>包装摘录</strong><span>整份 ' +
      print.grams +
      ' g</span></div>' +
      rows +
      '</div>'
    )
  }
  function calories(
    store: { s: State; tier: number; channel?: string; takeout?: boolean },
    item: Good | { id: string }
  ) {
    if (!isFood(item)) return ''
    const n = item.nutrients
    if (!n) return ''
    const tip = services.Provisions.tip(store.s, item)
    const tier = store.tier
    const metrics = [
      ['carbs', '碳水', 'g'],
      ['protein', '蛋白质', 'g'],
      ['fat', '脂肪', 'g'],
      ['freeSugar', '游离糖', 'g'],
      ['saturatedFat', '饱和脂肪', 'g'],
      ['salt', '钠', 'mg'],
      ['potassium', '钾', 'mg'],
      ['iron', '铁', 'mg'],
      ['fiber', '纤维', 'g'],
      ['vitamin', '维 C', 'mg'],
      ['water', '自身水分', 'mL'],
    ] as const
    const extra = [
      item.caffeine ? '咖啡因 ' + item.caffeine + ' mg' : '',
      item.alcohol ? services.Habits.degree(item) + '° · 酒精 ' + item.alcohol + ' g' : '',
      '游离糖不等于总糖',
    ].filter(Boolean)
    const table =
      tier >= 2
        ? '<div class="al-nutrients"><div><span>每份估算</span><b>' +
          n.kcal +
          ' 千卡</b></div>' +
          metrics
            .map(([id, name, unit]) => '<span>' + name + '<b>' + n[id] + ' ' + unit + '</b></span>')
            .join('') +
          '<small>' +
          extra.join(' · ') +
          '</small></div>'
        : '<small class="al-meter-lock">' +
          (online(store) ? '邻里购或知身' : '知身') +
          ' Pro 可看配方估算和游离糖</small>'
    return packageInfo(item) + table + (tip ? '<p class="al-tip">' + tip + '</p>' : '')
  }
  function stamp(item: Item, bag: boolean) {
    if (!isFood(item) || !item.nutrients) return ''
    const parts = []
    if (bag && 'batch' in item && item.batch) {
      parts.push('第 ' + item.batch + ' 批' + (item.condition ? ' · ' + item.condition : ''))
      if (item.opened != null)
        parts.push(
          when(item.opened) + ' 开瓶' + ((item.qty ?? 0) > 1 ? ' · 另有 ' + (item.qty - 1) + ' 瓶未开' : '')
        )
    }
    if (item.id === 'v03') parts.push('每次倒 500 mL，开瓶时记下时间')
    const added = isFood(item) ? services.Provisions.powderWater(item) : 0
    if (added) parts.push('另兑水 ' + added + ' mL')
    else if (isFood(item) && item.steep && !item.kitchen)
      parts.push('冲泡后留水约 ' + services.Kitchen.blend([item.id], 'tap').water + ' mL')
    if (item.days && item.days <= 3) parts.push('短保品')
    return parts.length
      ? '<div class="al-keep">' + parts.map((t) => '<small>' + t + '</small>').join('') + '</div>'
      : ''
  }
  function detail(store: Store, item: Item) {
    const { bag } = store
    const freshness =
      bag && item.printed
        ? '标至 ' + when(item.printed)
        : item.days
          ? '标期 ' + item.days + ' 天'
          : item.category === 'bedding'
            ? item.litres + ' L · 整单限一件'
            : '日用品'
    const head =
      '<div class="al-scan">' +
      imageOf(item) +
      '<div><small>' +
      item.group +
      ' · ' +
      weight(item) +
      '</small><strong>' +
      item.name +
      '</strong><small>' +
      freshness +
      '</small></div></div>'
    const limit =
      !bag && item.stock && !available(store, item, store.items[item.id] || 0)
        ? cartOf(store).count >= 24
          ? '一篮装满 24 件'
          : item.category !== undefined && item.limit !== undefined && store.held[item.category] >= item.limit
            ? '同类余量已在篮中'
            : store.shop?.reason || '余货已在篮中'
        : ''
    const source = bag
      ? ''
      : item.reason
        ? '<p class="al-tip">' + item.reason + '</p>'
        : '<p class="al-origin">' +
          item.origin +
          ' · 余 ' +
          item.stock +
          ' 件' +
          (item.hint ? '<br>' + item.hint : '') +
          (limit ? '<br>' + limit : '') +
          '</p>'
    const actions =
      bag && 'actions' in item
        ? item.actions
            .map(
              (a) =>
                '<div>' +
                nav(
                  a.go,
                  '<b>' +
                    a.title +
                    '</b><span>' +
                    (a.cost ? '¥' + a.cost + ' · ' : '') +
                    (a.minutes
                      ? ('dark' in a && a.dark ? '最长 ' : '') + a.minutes + ' 分钟'
                      : services.Icon('arrow')) +
                    '</span>',
                  'al-use',
                  !!a.reason
                ) +
                (a.reason ? '<small class="al-disabled">' + a.reason + '</small>' : '') +
                '</div>'
            )
            .join('')
        : '<div class="al-price"><b>¥' +
          item.price +
          (sale(item) ? ' <del>¥' + item.base + '</del>' : '') +
          '</b>' +
          stepper(store, item) +
          '</div>'
    const prep = item.steep ? '需热水' : isFood(item) && item.kitchen ? '需开伙' : ''
    const stickers = [
      item.group === '五金' ? (services.Outfit.unique(item.id) ? '只备一件' : '可分批备货') : '',
      item.group === '五金' && services.Provisions.qty(store.s, item.id)
        ? '已有 ' + services.Provisions.qty(store.s, item.id) + ' 件'
        : '',
      prep,
      isFood(item) && item.alcohol ? '含酒精' : '',
      isFood(item) && item.caffeine ? '含咖啡因' : '',
      isFood(item) && item.spicy ? '辣味' : '',
    ].filter(Boolean)
    const flags = stickers.length
      ? '<div class="al-flags">' + stickers.map((flag) => '<span>' + flag + '</span>').join('') + '</div>'
      : ''
    const barcode = item.lot
      ? '<div class="al-batch"><i aria-hidden="true"></i><small>批号 ' + item.lot + '</small></div>'
      : ''
    const ask = bag
      ? nav('nav:assistant:' + item.id, '<span>问问助手</span>' + services.Icon('arrow'), 'al-ask')
      : ''
    return (
      head +
      flags +
      '<p class="al-ingredients">' +
      item.detail +
      '</p>' +
      stamp(item, bag) +
      source +
      actions +
      ask +
      calories(store, item) +
      (item.steep ? water(store) : '') +
      barcode
    )
  }
  function water(store: Store) {
    const tap = services.Grocer.water(store.s)
    const credits = Array.from(
      { length: 3 },
      (_, i) => '<i class="' + (tap.uses > i ? 'al-ready' : '') + '">' + heatmark + '</i>'
    ).join('')
    return (
      '<div class="al-water"><div><b>本区热水</b>' +
      credits +
      '</div><p>' +
      tap.text +
      '</p>' +
      (tap.until ? '<small>首笔到期 ' + when(tap.until) + '</small>' : '') +
      (tap.reason
        ? '<small>' + tap.reason + '</small>'
        : '<small>' + tap.name + ' · 可接 ' + tap.uses + ' 杯</small>') +
      '</div>'
    )
  }
  function ticket(store: Store) {
    const { cart, coupon, shop } = store
    if (!cart || !shop) return ''
    const voucher = 'coupon' in cart ? cart.coupon : null
    const offer = voucher
      ? button(
          'coupon',
          '<span>满 ¥' +
            voucher.threshold +
            ' 抵 ¥' +
            voucher.value +
            '<small>' +
            when(voucher.until) +
            ' 前</small></span><b>' +
            (coupon ? '已抵用' : cart.subtotal < voucher.threshold ? '未满额' : '用券') +
            '</b>',
          'al-coupon',
          'aria-pressed="' + coupon + '" ' + (cart.subtotal < voucher.threshold ? 'disabled' : '')
        )
      : ''
    const line = (label: string, value: string) => '<div><span>' + label + '</span><b>' + value + '</b></div>'
    const rows = cart.lines
      .map((it) => {
        const text = imageOf(it) + '<span>' + it.name + '<small>¥' + it.price + ' × ' + it.qty + '</small></span>'
        const name = store.takeout
          ? '<span class="al-row-label">' + text + '</span>'
          : button('item:' + it.id, text, 'al-row-label')
        return '<div class="al-order">' + name + stepper(store, requireItem(store, it.id)) + '</div>'
      })
      .join('')
    const empty =
      '<div class="al-empty">' + trolley + '<b>还没挑东西</b><small>点包装看配料，点 ＋ 放进篮子</small></div>'
    const total = delivery(cart)
      ? postage(store)
      : cart.count
        ? '<div class="al-totals">' +
          line('货款 · ' + cart.count + ' 件', '¥' + cart.subtotal) +
          (online(store) ? line('配送费', '¥' + cart.fee) : '') +
          (cart.discount ? line('购物券', '−¥' + cart.discount) : '') +
          line('合计 · ' + cart.min + ' 分钟', '¥' + cart.total) +
          '</div>'
        : ''
    if (store.takeout)
      return (
        destination(store) +
        total +
        '<div class="al-lines">' +
        (rows ||
          '<div class="al-empty">' + truck + '<b>从一份主食开始</b><small>同一家店最多打包八份。</small></div>') +
        '</div>'
      )
    const description = shop.open ? shop.text : (shop?.reason ?? '')
    const bill = '<p class="al-policy">' + services.Grocer.voucherText + '</p>'
    return (
      destination(store) +
      (delivery(cart) ? total : '') +
      '<div class="al-lines">' +
      (rows || empty) +
      '</div>' +
      offer +
      (delivery(cart) ? '' : total) +
      bill +
      '<p class="al-policy">' +
      description +
      '</p>' +
      (local(store) ? water(store) : '')
    )
  }
  function aside(store: Store) {
    const item = getItem(store, store.panel)
    const key = !item && !store.bag ? '购物篮' : item ? '包装详情' : '存放顺序'
    const close = button('return', services.Icon('close'), 'al-dismiss', 'aria-label="回到货架"')
    const reset = !item && store.cart?.count ? button('empty', '清空', 'al-emptycart') : ''
    const heading = '<div class="al-rule"><strong>' + key + '</strong>' + reset + close + '</div>'
    const intro =
      '<p class="al-ingredients">食袋里的日期抄自包装。开过的瓶子另记时间，饭盒上记着出锅或下单时刻。</p>'
    return (
      heading +
      '<div class="al-receipt">' +
      (item ? detail(store, item) : store.bag ? intro + water(store) : ticket(store)) +
      '</div>'
    )
  }
  function counter(store: Store) {
    const { cart, channel, shop, bag } = store
    if (bag)
      return (
        nav('nav:kitchen', heatmark + '开伙 · 烧水', 'al-cook') +
        nav('nav:aisle:shop', trolley + '去便利店', 'al-cook')
      )
    if (!cart || !shop) return ''
    const badge = cart.count ? '<strong>¥' + cart.total + '</strong>' : '<strong>购物篮</strong>'
    const note = cart.count
      ? cart.count + (store.takeout ? ' 份' : ' 件') + ' · ' + cart.min + ' 分钟'
      : store.takeout
        ? '同店 ¥18 起送'
        : online(store)
          ? '¥100 起送'
          : '结账约 ' + shop.min + ' 分钟'
    const wrong = delivery(cart) && store.panel === 'cart' && store.plate !== services.Pickup.plate(store.s.loc)
    const message =
      (cart.count ? cart.reason : shop.reason) ||
      (wrong && store.plate.length === 2 ? '门牌对不上，请照蓝牌填。' : '')
    const alert = message ? '<small class="al-warning" role="status">' + message + '</small>' : ''
    const preview = button(
      store.panel === 'cart' ? 'return' : 'cart',
      trolley + '<span>' + badge + '<small>' + note + '</small></span>',
      'al-preview'
    )
    const review = online(store) && store.panel !== 'cart'
    const pay = review
      ? button('cart', '看配送' + services.Icon('arrow'), 'al-pay', cart.count ? '' : 'disabled')
      : nav(
          store.takeout ? 'platform:takeout' : 'grocer:' + channel,
          (wrong ? '先填门牌' : online(store) ? '确认下单' : '去结账') + services.Icon('arrow'),
          'al-pay',
          !!cart.reason || !!wrong
        )
    return alert + preview + pay
  }
  function render(store: Store) {
    if (!store.bag && !store.shop) return '<p class="note">本区没有这处柜台。</p>'
    const root =
      '<section class="al-store al-' +
      store.channel +
      (store.panel ? ' al-previewing' : '') +
      '" aria-label="' +
      (store.shop?.name || '我的食袋') +
      '">'
    const direct = store.receipt
      ? Object.entries(store.receipt.items)
          .filter(([k]) => !getItem(store, k))
          .map(([k, n]) => services.Provisions.item(k)?.name + ' × ' + n)
          .join('、')
      : ''
    const news = direct ? '<div class="al-stowed">已收妥　' + direct + '</div>' : ''
    const receipt = store.receipt
      ? '<div class="al-slip" role="status">已结账　' +
        store.receipt.count +
        ' 件 · ¥' +
        store.receipt.total +
        '</div>'
      : ''
    if (!store.list.length)
      return (
        root +
        sign(store) +
        receipt +
        news +
        '<div class="al-bare">' +
        nav('nav:aisle:shop', trolley + '去便利店', 'al-cook') +
        '</div></section>'
      )
    const body =
      '<div class="al-stock">' +
      (store.takeout ? menus(store) : tabs(store) + rail(store)) +
      '<div class="al-rack">' +
      (store.takeout ? specials(store) : shelves(store)) +
      '</div></div>'
    store.last = shelfKey(store)
    const info = '<aside class="al-detail">' + aside(store) + '</aside>'
    return (
      root +
      sign(store) +
      news +
      receipt +
      '<div class="al-stage">' +
      body +
      info +
      '</div><div class="al-counter">' +
      counter(store) +
      '</div></section>'
    )
  }
  function adjust(store: Store, item: Item, delta: number) {
    const qty = (store.items[item.id] || 0) + delta
    if (qty > 0) store.items[item.id] = qty
    else delete store.items[item.id]
    store.cart = quote(store)
    if (
      store.coupon &&
      'coupon' in store.cart &&
      store.cart.coupon &&
      store.cart.coupon.threshold > store.cart.subtotal
    ) {
      store.coupon = false
      store.cart = quote(store)
    }
  }
  function chooseShelf(store: Store, rack: HTMLElement) {
    const key = shelfKey(store)
    let recent = shelfCache.get(rack)
    if (!recent) {
      recent = new Map<string, Cached>()
      shelfCache.set(rack, recent)
    }
    if (store.last && store.shown) {
      const selected = rack.querySelector<HTMLElement>('.al-focus')
      if (selected) {
        selected.classList.remove('al-focus')
        element(selected, '.al-label').setAttribute('aria-pressed', 'false')
      }
      recent.set(store.last, { rows: [...rack.children], shown: store.shown, limit: store.limit })
      if (recent.size > 5) {
        const key = recent.keys().next().value
        if (key !== undefined) recent.delete(key)
      }
    }
    const saved = recent.get(key)
    store.last = key
    if (saved) {
      rack.replaceChildren(...saved.rows)
      store.shown = saved.shown
      store.limit = saved.limit
      recent.delete(key)
    } else {
      store.limit = batchSize
      rack.innerHTML = shelves(store)
    }
  }
  function markTabs(root: HTMLElement, store: Store) {
    const key = store.browsing ? 'catalog' : store.query || store.group ? '' : 'tab:' + store.kind
    const old = root.querySelector<HTMLElement>('.al-tab[aria-pressed=true]')
    if (old?.dataset.al === key) return
    old?.setAttribute('aria-pressed', 'false')
    if (key)
      root.querySelector<HTMLElement>('.al-tab[data-al="' + key + '"]')?.setAttribute('aria-pressed', 'true')
  }
  function markSlot(store: Store, rack: HTMLElement, id: string) {
    shelfCache.delete(rack)
    tally(store)
    for (const add of rack.querySelectorAll<HTMLButtonElement>('.al-slot>.al-add')) {
      if (!add.dataset.al || !add.parentElement) continue
      const key = add.dataset.al.slice(4)
      const qty = store.items[key] || 0
      const active = available(store, requireItem(store, key), qty)
      if (add.disabled === active) add.disabled = !active
      if (id && key !== id) continue
      const face = element(add.parentElement, '.al-face')
      const badge = face.querySelector<HTMLElement>('.al-owned')
      if (!qty) badge?.remove()
      else if (badge) badge.textContent = String(qty)
      else face.insertAdjacentHTML('beforeend', '<b class="al-owned">' + qty + '</b>')
    }
  }
  const quiet = () =>
    document.body.classList.contains('still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  function popArt(root: HTMLElement, item: Item, from: DOMRect) {
    if (quiet()) return
    const end = root.querySelector<HTMLElement>('.al-trolley')?.getBoundingClientRect()
    if (!end) return
    const rect = root.getBoundingClientRect()
    const fly = document.createElement('div')
    fly.className = 'al-fly'
    fly.innerHTML = imageOf(item)
    root.appendChild(fly)
    const move = (x: number, y: number, z: number) =>
      'translate(' + (x - rect.left - 24) + 'px,' + (y - rect.top - 22) + 'px) scale(' + z + ')'
    const x = from.x + from.width / 2,
      y = from.y + from.height / 2
    fly
      .animate(
        [
          { transform: move(x, y, 1) },
          { transform: move((x + end.x) * 0.5, y - 22, 1.18), offset: 0.28 },
          { transform: move(end.x + 17, end.y + 15, 0.45), opacity: 0.8 },
        ],
        { duration: 320, easing: 'cubic-bezier(.26,.63,.4,1)' }
      )
      .finished.then(
        () => fly.remove(),
        () => fly.remove()
      )
  }
  function activate(root: HTMLElement, b: HTMLElement | null) {
    const store = current
    if (!store || !b?.dataset.al) return
    const [action, id] = b.dataset.al.split(':')
    const origin =
      action === 'add' &&
      !quiet() &&
      (b
        .closest<HTMLElement>('.al-order,.al-slot,.al-course,.al-receipt')
        ?.querySelector<HTMLElement>('.al-print') ||
        b)
    const pos = origin && origin.getBoundingClientRect()
    const item = getItem(store, id)
    const rack = element(root, '.al-rack')
    const asideNode = element(root, '.al-detail')
    const inside = !!b.closest<HTMLElement>('.al-detail')
    const oldPanel = store.panel
    const choice = ['tab', 'catalog', 'pick'].includes(action)
    const change = action === 'add' || action === 'sub'
    let focus = b.dataset.al
    if (action === 'venue') {
      store.venue = +id
      for (const item of root.querySelectorAll<HTMLElement>('.al-cafe'))
        item.setAttribute('aria-pressed', String(item === b))
      rack.innerHTML = specials(store)
      rack.scrollTop = 0
      if (!quiet())
        rack.animate(
          [
            { opacity: 0.7, transform: 'translateY(4px)' },
            { opacity: 1, transform: 'translateY(0px)' },
          ],
          { duration: 165 }
        )
      return
    } else if (action === 'more') {
      const prior = store.limit
      store.limit += batchSize
      const results = element(rack, '.al-shelves')
      const added = store.shown
        .slice(prior, store.limit)
        .map((it, i) => slot(store, it, prior + i))
        .join('')
      results.insertAdjacentHTML('beforeend', added)
      b.outerHTML = moreBtn(store)
      const first = results.children[prior]
      first?.scrollIntoView({ block: 'nearest' })
      first?.querySelector<HTMLElement>('.al-label')?.focus({ preventScroll: true })
      return
    } else if (action === 'dept') {
      store.department = +id
      for (const hit of rack.querySelectorAll<HTMLElement>('.al-dept'))
        hit.setAttribute('aria-pressed', String(hit === b))
      element(rack, '.al-aisles').outerHTML = aisles(store.departments[store.department])
      return
    } else if (choice) {
      if (action === 'tab') {
        store.kind = id
        store.group = ''
        store.query = ''
        store.browsing = false
      } else if (action === 'catalog') {
        store.browsing = !store.browsing
        if (store.browsing) {
          const group = store.choices.get(store.group)
          store.department = group
            ? +group.parent
            : Math.max(
                0,
                store.departments.findIndex((d) => d.sample.kind === store.kind)
              )
          store.query = ''
        }
      } else if (action === 'pick') {
        store.group = id
        store.query = ''
        store.browsing = false
      }
      store.panel = ''
      store.scroll = 0
    } else if (action === 'return') {
      focus = oldPanel === 'cart' ? 'cart' : 'item:' + oldPanel
      store.panel = ''
    } else if (action === 'cart') {
      store.panel = 'cart'
    } else if (action === 'item') {
      store.panel = id
    } else if (action === 'coupon') {
      store.coupon = !store.coupon
      store.cart = quote(store)
    } else if (action === 'send') {
      store.express = id === '1'
      store.cart = quote(store)
    } else if (action === 'empty') {
      store.items = {}
      store.coupon = false
      store.cart = quote(store)
      focus = 'cart'
    } else if (change && item) {
      adjust(store, item, action === 'add' ? 1 : -1)
    } else return
    if (!choice && rack.clientHeight) store.scroll = rack.scrollTop
    const top = oldPanel === store.panel ? element(asideNode, '.al-receipt').scrollTop : 0
    const visible = !!asideNode.clientWidth
    const moved = oldPanel !== store.panel
    const changed = change || action === 'empty' || action === 'coupon' || action === 'send'
    root.classList.toggle('al-previewing', !!store.panel)
    const q = (k: string) => root.querySelector<HTMLElement>(k)
    if (choice) {
      markTabs(root, store)
      fieldValue(root, '.al-search input').value = store.query
      fieldValue(root, '.al-groups').value = store.group
      chooseShelf(store, rack)
      if (action === 'pick' || (action === 'catalog' && !store.browsing))
        focus = rack.querySelector<HTMLElement>('.al-label')?.dataset.al || 'catalog'
      if (action === 'catalog' && store.browsing) {
        focus = 'dept:' + store.department
        rack.querySelector<HTMLElement>('.al-dept[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
      }
      if (!quiet())
        rack.animate(
          [
            { opacity: 0.7, transform: 'translateY(5px)' },
            { opacity: 1, transform: 'translateY(0px)' },
          ],
          { duration: 175 }
        )
    } else if (change || action === 'empty') {
      if (store.takeout) rack.innerHTML = specials(store)
      else markSlot(store, rack, id)
    } else if (moved) {
      for (const value of [oldPanel, store.panel]) {
        if (!value) continue
        const label = rack.querySelector<HTMLElement>('[data-al="item:' + value + '"]')
        label?.setAttribute('aria-pressed', String(value === store.panel))
        label?.parentElement?.classList.toggle('al-focus', value === store.panel)
      }
    }
    if (moved || (changed && (visible || store.panel))) {
      asideNode.innerHTML = aside(store)
      delete asideNode.dataset.pending
    } else if (changed) asideNode.dataset.pending = '1'
    if (changed || moved) element(root, '.al-counter').innerHTML = counter(store)
    if (moved || choice) rack.scrollTop = store.scroll
    if (top) element(root, '.al-receipt').scrollTop = top
    const detailView = !rack.clientWidth && store.panel
    const area = inside && change ? asideNode : root
    const target = area.querySelector<HTMLElement>('[data-al="' + focus + '"]:not(:disabled)')
    if ((oldPanel !== store.panel && detailView) || !target || !target.offsetWidth) {
      const fallback =
        detailView || (inside && change)
          ? asideNode.querySelector<HTMLElement>('.al-dismiss')
          : q('.al-tab[aria-pressed=true],.al-cafe[aria-pressed=true]') || q('.al-preview')
      fallback?.focus({ preventScroll: true })
    } else target.focus({ preventScroll: true })
    if (moved && !quiet())
      element(root, '.al-receipt').animate(
        [
          { opacity: 0.75, translate: '0 5px' },
          { opacity: 1, translate: '0' },
        ],
        { duration: 165 }
      )
    if (pos && item) popArt(root, item, pos)
  }
  if (typeof document !== 'undefined') {
    window.addEventListener('resize', () => {
      const panel = document.querySelector<HTMLElement>('.al-detail[data-pending]')
      if (!current || !panel?.clientWidth) return
      panel.innerHTML = aside(current)
      delete panel.dataset.pending
    })
    document.addEventListener('input', (event) => {
      const field = event.target
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) return
      const root = field.closest<HTMLElement>('.al-store')
      if (
        current &&
        root &&
        !root.closest<HTMLElement>('[inert]') &&
        field.matches('.al-plate input') &&
        !(event instanceof InputEvent && event.isComposing)
      ) {
        current.plate = field.value = field.value
          .normalize('NFKC')
          .replace(/[^0-9]/g, '')
          .slice(0, 2)
        element(root, '.al-counter').innerHTML = counter(current)
        return
      }
      if (
        !current ||
        !root ||
        root.closest<HTMLElement>('[inert]') ||
        !field.matches('.al-rail input,.al-rail select') ||
        event.isComposing
      )
        return
      const hadPanel = !!current.panel
      if (field.matches('input')) {
        if (!hadPanel && !current.browsing && !current.group && current.query === field.value.trim()) return
        current.query = field.value.trim()
        current.group = ''
        fieldValue(root, '.al-groups').value = ''
      } else if (field.matches('.al-groups')) {
        current.group = field.value
        current.query = ''
        fieldValue(root, '.al-search input').value = ''
      } else current.sort = field.value
      current.browsing = false
      current.panel = ''
      current.scroll = 0
      root.classList.remove('al-previewing')
      markTabs(root, current)
      const rack = element(root, '.al-rack')
      chooseShelf(current, rack)
      rack.scrollTop = 0
      if (hadPanel) {
        element(root, '.al-detail').innerHTML = aside(current)
        element(root, '.al-counter').innerHTML = counter(current)
      }
    })
    document.addEventListener('compositionend', (event) => {
      if (event.target instanceof HTMLElement && event.target.matches('.al-search input,.al-plate input'))
        event.target.dispatchEvent(new Event('input', { bubbles: true }))
    })
    document.addEventListener('click', (event) => {
      const b = closest(event.target, '[data-al]:not(:disabled)')
      const root = b?.closest<HTMLElement>('.al-store')
      if (root && !root.closest<HTMLElement>('[inert]')) activate(root, b)
    })
    document.addEventListener(
      'keydown',
      (event) => {
        if (!current || event.altKey || event.metaKey || event.ctrlKey) return
        if (!(event.target instanceof HTMLElement)) return
        const root = document.querySelector<HTMLElement>('.al-store')
        if (!root || root.closest<HTMLElement>('[inert]')) return
        if (event.isComposing || event.keyCode === 229) {
          event.stopImmediatePropagation()
          return
        }
        if (event.target.matches('.al-plate input')) {
          if (event.key === 'Enter') {
            event.preventDefault()
            root.querySelector<HTMLElement>('.al-pay:not(:disabled)')?.focus()
          }
          return
        }
        if (event.target.matches('.al-search input')) {
          if (event.key === 'Escape' && event.target instanceof HTMLInputElement && event.target.value) {
            event.stopImmediatePropagation()
            return
          }
          if (event.key === 'Enter' || event.key === 'ArrowDown') {
            event.preventDefault()
            root.querySelector<HTMLElement>('.al-label')?.focus()
          }
          return
        }
        if (event.key === 'Escape' && current.panel) {
          event.stopImmediatePropagation()
          event.preventDefault()
          activate(root, root.querySelector<HTMLElement>('.al-dismiss'))
          return
        }
        if (event.key === 'Escape' && current.browsing) {
          event.stopImmediatePropagation()
          event.preventDefault()
          activate(root, root.querySelector<HTMLElement>('.al-directory'))
          return
        }
        if (event.target.closest<HTMLElement>('.al-dept') && event.key.startsWith('Arrow')) {
          const currentButton = event.target.closest<HTMLElement>('.al-dept')
          if (!currentButton) return
          const up = event.key === 'ArrowUp'
          const target =
            event.key === 'ArrowRight'
              ? root.querySelector<HTMLElement>('.al-dept-all')
              : event.key === 'ArrowLeft'
                ? null
                : up
                  ? currentButton.previousElementSibling
                  : currentButton.nextElementSibling
          if (!(target instanceof HTMLElement)) return
          event.preventDefault()
          if (target.matches('.al-dept')) activate(root, target)
          target.focus()
          return
        }
        const b = event.target.closest<HTMLElement>('.al-label,.al-tab')
        if (!b || !event.key.startsWith('Arrow')) return
        const group = b.matches('.al-label') ? '.al-label' : '.al-tab'
        const buttons = [...root.querySelectorAll<HTMLElement>(group + ':not(:disabled)')]
        const across =
          group === '.al-label'
            ? getComputedStyle(b.closest<HTMLElement>('.al-shelves') ?? root).gridTemplateColumns.split(' ')
                .length
            : 1
        const offset = { ArrowUp: -across, ArrowDown: across, ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (offset === undefined) return
        const target = buttons[buttons.indexOf(b) + offset]
        if (!(target instanceof HTMLElement)) return
        event.preventDefault()
        target.focus()
      },
      true
    )
  }
  const view = (s: State, _ui: unknown, channel = 'shop') =>
    channel === 'orders' ? deliveries(s) : render(market(s, channel))
  const bag = (s: State) => boxes(s) + render(market(s, 'bag'))
  const facts = (s: State, item: Good | { id: string }) =>
    calories({ s, tier: services.W.instrument(s, 'body') }, item)
  return Object.freeze({ art, view, bag, basket, approval, clear, dish: mealIcon, links, facts })
}

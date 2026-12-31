import { article, panel, wallPrice, swatch } from './bedding.ts'
import { quiltArt } from './quilt-art.ts'
import { mattressArt } from './mattress-art.ts'
import { wallpaperArt } from './wallpaper-art.ts'
import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { listener, closest, element, type Send } from './room-elements.ts'
import { clock, minute, when } from './calendar.ts'
import type { createRetailArt, Mode } from './retail-art'
import type { createRetail, RetailShift } from './retail'
import type { WorldEvent } from './state'
import type { Good } from './grocer-state'
type Rules = ReturnType<typeof createRetail>
type Base = Parameters<Rules['store']>[0]
type State = Base & { retailShift: RetailShift }
type Product = NonNullable<ReturnType<Rules['product']>> & {
  group?: string
  days?: number
  lot?: string
  hint?: string
  warning?: string
}
type Layer = 'index' | 'return' | 'inspect' | 'basket' | ''
type Motion = { x: number; y: number; id: string; i: string }
type Drag = {
  el: HTMLElement
  x: number
  y: number
  prevX: number
  prevY: number
  id: number
  ghost?: HTMLElement
  scanned?: boolean
}
type Services = Pick<Parameters<typeof createRetail>[0], 'Provisions' | 'Garage' | 'Grocer'> & {
  Purse: { paperPart(s: State, total: number): number }
  Retail: Rules
  RetailArt: ReturnType<typeof createRetailArt>
  htmlText(this: void, s: string): string
  W: { weather(s: State): { sky: string; temp: number }; zones: readonly (readonly [string, ...unknown[]])[] }
  Outfit: { unique(id: string): boolean }
  Aisle: { art(item: Good, small: boolean): string }
  Sections: {
    section(id: string): { department: string; aisle: string } | undefined
    departments: readonly string[]
  }
}
export function createRetailRoom(services: Services) {
  const R = services.Retail,
    txt = services.htmlText
  function store(s: State) {
    const sh = R.store(s)
    if (!sh) throw new Error('这里没有商店。')
    return sh
  }
  function product(s: State, id: string): Product {
    const q = R.product(s, id)
    if (!q) throw new Error('货架上没有这件。')
    return q
  }
  const cash = (n: number) => '¥' + Number((n / 100).toFixed(2))
  const button = (id: string, body: string, cls: string, attrs = '') =>
    '<button type="button" class="rt-hit ' +
    cls +
    '" data-go="retail' +
    id +
    '" ' +
    attrs +
    '>' +
    body +
    '</button>'
  const mini = (text: string | number | undefined) => '<small>' + text + '</small>'
  const sub = (text: string) => '<span>' + text + '</span>'
  const ticket = (text: string, tail = '') =>
    '<span class="rt-tag">' + text + (tail ? mini(tail) : '') + '</span>'
  const readout = (text: string) => '<div class="rt-say" role="status">' + text + '</div>'
  const samples = new Map<string, string>()
  const art = (id: string) => {
    const textile = article(id)
    if (textile) {
      let img = samples.get(id)
      if (!img) {
        const image =
          'mm' in textile
            ? wallpaperArt(textile)
            : textile.slot === 'quilt'
              ? quiltArt(textile)
              : mattressArt(textile)
        img =
          '<img class="rt-textile" alt="" src="data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(image) +
          '">'
        samples.set(id, img)
      }
      return img
    }
    const item = services.Provisions.item(id)
    return item
      ? services.Aisle.art(item, true)
      : '<canvas aria-hidden="true" data-goods="' + id + '" width="36" height="32"></canvas>'
  }
  let room: { s: State; mode: Mode | 'index' | 'return' },
    off: (() => void) | null,
    overlay: Layer,
    focus: string,
    anchor: string,
    page: number,
    glance: number,
    query: string,
    action: string,
    speech: string,
    street: HTMLImageElement,
    going: boolean,
    pinned: string,
    motion: Motion | null
  function pause() {
    off?.()
    off = null
    going = false
  }
  function enter() {
    pause()
    page = glance = 0
    overlay = focus = anchor = query = action = speech = pinned = ''
    motion = null
  }
  const title = (s: State) => store(s).name
  function talk(s: State) {
    const shift = s.retailShift
    const q = services.Grocer.water(s)
    const time = minute(s)
    const lines = [
      shift.store === 'depot'
        ? '“被子和垫子分开挑。墙贴一平起裁，同款攒够了再往车上贴。”'
        : time > 1040
          ? '“临期签贴歪了没事，扫出来才作数。”'
          : q.uses
            ? '“热水还够接 ' + q.uses + ' 杯。隔壁水炉还开着。”'
            : '“留好小票，攒够六块，接杯热水。”',
      '“红篮不收押金。上周有人拿来当雪橇，滑到站前才想起来还。”',
      '“收银机读不懂配料表，得把黑条翻给它看。”',
      '“最右边那辆车总往左跑。你看，自己都不好意思，躲到后面去了。”',
      '“昨晚有人挑了半天手套，两只都是左手。今天还剩两只右手的。”',
    ]
    return lines[glance++ % lines.length]
  }
  function select(s: State, a: string, b = '') {
    action = a
    speech = ''
    if (a === 'resize' && s.retailShift.stage === 'rack') {
      const id = overlay === 'inspect' ? focus : anchor
      const index = display(s).blocks.findIndex((block) => block.ids.includes(id))
      if (index >= 0) page = index
    }
    if (a === 'chat') speech = talk(s)
    if (a === 'basket') overlay = overlay ? '' : 'basket'
    if (a === 'close') overlay = ''
    if (a === 'leave') overlay = 'return'
    if (a === 'look') {
      focus = b
      overlay = 'inspect'
    }
    if (a === 'pin') {
      pinned = focus === pinned ? '' : focus
      speech = pinned ? '记下' + product(s, pinned).name + '的价了。再拿一件比比。' : '抹去铅笔记号。'
      overlay = ''
    }
    if (a === 'index') overlay = overlay ? '' : 'index'
    if (a === 'turn') {
      page = Math.max(0, Number(b))
      overlay = ''
    }
    if (a === 'search') {
      query = document.querySelector<HTMLInputElement>('.rt-find input')?.value.trim().slice(0, 20) || ''
      if (query && !find(s).length) speech = '“' + txt(query) + '？手边这张货架单上没有。”'
    }
    if (a === 'clear') query = ''
    if (a === 'tip') {
      const kind = s.retailShift.store
      const q = services.Grocer.water(s)
      speech =
        kind === 'mart'
          ? services.Grocer.voucherText
          : kind === 'shop'
            ? q.text + '　还可接 ' + q.uses + ' 杯。'
            : '“挑墙贴看每平的价，量好车厢就知道得裁多少。隔音棉贴里层，保暖毯盖上面。”'
    }
  }
  function after(_old: Base, s: State, args: WorldCommand, events: readonly WorldEvent[]) {
    action = roomText(args[1])
    const input = roomText(args[2])
    motion = null
    const old = _old.retailShift
    if (old) {
      const selector = {
        cut: '.rt-open',
        pick: '.rt-open, .rt-goods[data-id="' + input + '"]',
        red: '.rt-open, .rt-goods[data-id="' + input + '"]',
        lift: '.rt-load[data-i="' + input + '"]',
        bag: '.rt-held',
        unpack: '.rt-bag[data-i="' + input + '"]',
        aside: '.rt-held',
      }[action]
      const source = selector && document.querySelector<HTMLElement>(selector)
      if (source) {
        const rect = source.getBoundingClientRect()
        const id =
          source.dataset.id || old.items[old.held]?.id || s.retailShift?.items[s.retailShift.held]?.id || input
        motion = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id, i: input }
      }
    }
    overlay = speech = ''
    if (action === 'go') {
      const rack = R.shelves(s)[s.retailShift.rack]
      const match = rack?.ids.find((id) => matches(id, query))
      page = match ? Math.floor(rack.ids.indexOf(match) / size()) : 0
    }
    if (['pick', 'red'].includes(action)) {
      const q = product(s, input)
      speech = (action === 'red' ? '红签 · ' : '') + q.name + ' 落进篮子　¥' + R.cost(s, q, action === 'red')
    }
    const material = panel(input)
    if (material && ['pick', 'cut'].includes(action)) {
      const qty = s.retailShift.items.find((l) => l.id === input)?.qty ?? 0
      speech = material.name + ' · 篮里共 ' + qty + ' ㎡　' + money(wallPrice(material, qty))
    }
    if (action === 'swap' && s.retailShift?.handle) overlay = 'basket'
    if (action === 'drop' && s.retailShift?.items.length) overlay = 'basket'
    if (action === 'turn')
      speech =
        R.reverse(s.retailShift.items[s.retailShift.held]) === s.retailShift.flip
          ? '条码在这面。'
          : '翻到了配料表。'
    if (action === 'scan') speech = '滴　' + product(s, s.retailShift.items[s.retailShift.held].id).name
    const switchOver = events.find((e) => e.title === '交班盘点')
    if (switchOver) speech = switchOver.text
  }
  function door(s: State) {
    const sh = store(s)
    const label = sh.id === 'depot' ? '街坊门市' : sh.id === 'mart' ? '百货食品馆' : '便利商店'
    const reason = sh.open ? '营业中 · ' + sh.hours : sh.reason
    const prop = { shop: '看热水炉', mart: '看购物券', depot: '看工具样品' }[sh.id]
    return (
      '<div class="rt-board"><span>✦ ' +
      label +
      ' ✦</span><b>' +
      txt(sh.name) +
      '</b>' +
      mini(reason) +
      '</div>' +
      (sh.open
        ? button('view:chat', '', 'rt-clerk', 'aria-label="问店员"') +
          button('view:tip', mini(prop), 'rt-extra', 'data-draw="extra" aria-label="' + prop + '"') +
          button(':take:hand', '<i data-draw="hand"></i>' + ticket('提手篮', '六件以内'), 'rt-grab rt-hand') +
          button(
            ':take:wheel',
            '<i data-draw="wheel"></i>' + ticket('推辆车', '最多二十四件'),
            'rt-grab rt-wheel'
          ) +
          readout(
            speech ||
              (sh.id === 'depot'
                ? '“门市的货在柜子上。挑好来这边扫。”'
                : sh.id === 'mart' && minute(s) >= 1080
                  ? '“晚班的红签刚贴好。日子短，价钱也低。”'
                  : '“外面冷，把门带上。篮子随便拿。”')
          )
        : readout(speech || '卷帘门拉到底了。' + reason)) +
      button(':leave', '← 出门', 'rt-out')
    )
  }
  const matches = (id: string, term: string) => {
    if (!term) return false
    const q = services.Provisions.item(id)
    if (!q) return false
    return [
      q.name,
      q.group,
      q.id,
      q.group === '五金' ? q.detail : '',
      services.Sections.section(id)?.aisle ?? '',
      services.Sections.section(id)?.department ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(term.toLowerCase())
  }
  const find = (s: State) => R.shelves(s).filter((r) => r.ids.some((id) => matches(id, query)))
  const available = (s: State, id: string) =>
    product(s, id).stock - s.retailShift.items.filter((l) => l.id === id).reduce((n, l) => n + l.qty, 0)
  const front = (s: State, q: Product) =>
    R.markdown(s, q) && !s.retailShift.items.some((l) => l.id === q.id && l.red)
  const count = (n: number, unit: string) => Number((n / 1000).toFixed(3)) + ' ' + unit
  const money = (n: number) => '¥' + (Number.isInteger(n) ? n : n.toFixed(2))
  const liquid = (q: Product) => q.kind === 'drink' || q.id === 's18'
  const unit = (q: Product, price = q.price) => {
    if (panel(q.id)) return '每平米'
    if (!q.grams || q.kind === 'bundle' || q.kind === 'daily') return ''
    return money((price * 100) / q.grams) + '/100' + (liquid(q) ? 'mL' : 'g')
  }
  function describe(item: Product, n: number) {
    if ('units' in item && item.id === 'heat') return '取暖包 ' + item.units * n + ' 片（' + n + ' 组）'
    if ('units' in item && item.id === 'meals') return '便当 ' + item.units * n + ' 份（' + n + ' 组）'
    return item.name + ' × ' + n + (panel(item.id) ? ' ㎡' : '')
  }
  function footer(s: State) {
    const p = s.retailShift,
      n = R.count(p),
      v = n ? R.quote(s) : null
    const back = p.stage === 'floor' || (p.store === 'depot' && p.stage === 'rack')
    return (
      '<div class="rt-foot">' +
      button(back ? (n ? 'view:leave' : ':leave') : ':back', back ? '← 出店' : '← 过道', 'rt-path') +
      button(
        'view:basket',
        '<i class="rt-bin">' +
          p.items
            .slice(-3)
            .map((l) => art(l.id))
            .join('') +
          '</i>' +
          sub(
            (p.handle === 'hand' ? '手篮' : '推车') +
              '　' +
              n +
              '/' +
              R.limit(p) +
              mini(v ? '合计 ' + money(v.total) : '空着')
          ),
        'rt-cart' + (p.handle === 'wheel' ? ' rt-steel' : ''),
        'data-target="basket"'
      ) +
      button(':queue', '收银台 →' + (v ? mini('约 ' + v.min + ' 分钟') : ''), 'rt-lane', n ? '' : 'disabled') +
      '</div>'
    )
  }
  const pushing = (p: RetailShift) =>
    '<i class="rt-actor' +
    (p.handle === 'hand' ? ' rt-toting' : '') +
    '"><canvas width="72" height="52" aria-hidden="true"></canvas>' +
    '<i class="rt-parcel">' +
    p.items
      .slice(-3)
      .map((l) => art(l.id))
      .join('') +
    '</i></i>'
  const grip = '<canvas class="rt-grip" aria-hidden="true" width="88" height="64"></canvas>'
  const sticker = '<i class="rt-mini-tag">红签　余 1 天</i>'
  function floor(s: State) {
    const racks = R.shelves(s)
    const p = s.retailShift
    const results = find(s)
    const order =
      p.store === 'mart'
        ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]
        : [9, 5, 0, 6, 7, 1, 2, 3, 8, 4, 14, 10, 11, 12, 13]
    const here = p.rack >= 0 ? racks[p.rack] : null
    const prompt =
      query && results.length
        ? '“' + txt(query) + '” 在 ' + results.map((r) => r.name).join('、')
        : here
          ? '从' + here.name + '架旁推出来了。'
          : '拖篮子走，或点想逛的货架。'
    return (
      '<div class="rt-find"><input maxlength="20" autocomplete="off" placeholder="找水、面、猫粮…" aria-label="货架索引" value="' +
      txt(query) +
      '">' +
      button('view:search', '查货', 'rt-search') +
      (query ? button('view:clear', '清空', 'rt-search rt-clear') : '') +
      '</div>' +
      '<div class="rt-floor">' +
      racks
        .map((r, i) => {
          const hit = results.includes(r)
          const type = services.Sections.departments.indexOf(r.name)
          const lane = order.indexOf(type)
          return button(
            ':go:' + i,
            '<i data-draw="shelf" data-i="' + type + '" data-order="' + lane + '"></i>' + '<b>' + r.name + '</b>',
            'rt-island' +
              (hit ? ' rt-lit' : '') +
              (p.rack === i ? ' rt-here' : '') +
              ([2, 3, 8, 9].includes(type) ? ' rt-freezer' : ''),
            'data-target="aisle" style="order:' + lane + '"'
          )
        })
        .join('') +
      '</div>' +
      pushing(p) +
      readout(speech || prompt) +
      footer(s)
    )
  }
  const slim = () => innerWidth < 600
  const cols = () => (slim() ? 2 : innerWidth >= 1040 ? 5 : 4)
  const rows = () => (slim() && innerHeight >= 680 ? 3 : 2)
  const size = () => cols() * rows()
  function label(q: Product, s: State) {
    const left = available(s, q.id)
    const red = front(s, q)
    const stocked = left > 0
    const sample = article(q.id)
    const spec = sample
      ? 'mm' in sample
        ? sample.mm + ' mm'
        : sample.fill
          ? sample.fill.replaceAll(' ', '') + ' g'
          : sample.cm + ' cm'
      : ''
    const cap = stocked ? money(q.price) + (sample && 'mm' in sample ? '/㎡' : '') : '已空'
    const item = art(q.id)
    const id = q.id
    const match = q.kind !== 'bundle' && matches(id, query)
    return button(
      'view:look:' + id,
      '<i class="rt-pack">' +
        (stocked
          ? sample
            ? item
            : (left > 2 ? item : '') + (left > 1 ? item : '') + item
          : '<span class="rt-sold">' + (q.reason || '货在篮里') + '</span>') +
        (stocked && (red || q.id === 'b32')
          ? '<em class="rt-red">' + (red ? '红签 ¥' + R.markdown(s, q) : '临期') + '</em>'
          : '') +
        '</i><span class="rt-price"><b>' +
        q.name +
        '</b><strong>' +
        cap +
        '</strong>' +
        mini(spec || unit(q) || (q.kind === 'bundle' ? '门市价' : q.group)) +
        '</span>',
      'rt-goods' + (match ? ' rt-match' : ''),
      'data-drag="' + (red ? 'red' : 'pick') + '" data-id="' + id + '"'
    )
  }
  const departments = { goods: '日用', quilt: '被子', mattress: '床垫', sound: '隔音棉', warm: '保暖毯' }
  function display(s: State) {
    const p = s.retailShift
    const r = R.shelves(s)[p.rack]
    const blocks: { name: string; ids: string[] }[] = []
    const shortcuts = new Map<string, number>()
    const split = p.store === 'depot' && r.ids.some((id) => article(id))
    const ids = split ? [...r.ids].sort((a, b) => Number(!!article(a)) - Number(!!article(b))) : r.ids
    const count = new Map<string, number>()
    if (split)
      for (const id of ids) {
        const item = article(id)
        if (item) count.set(item.slot, (count.get(item.slot) ?? 0) + 1)
      }
    for (const id of ids) {
      const slot = article(id)?.slot
      const n = slot ? count.get(slot) : 0
      const cap = n && slim() ? Math.ceil(n / Math.ceil(n / size())) : size()
      const name = split ? departments[article(id)?.slot ?? 'goods'] : r.name
      const last = blocks.at(-1)
      if (!last || last.name !== name || last.ids.length >= cap) {
        if (split && !shortcuts.has(name)) shortcuts.set(name, blocks.length)
        blocks.push({ name, ids: [id] })
      } else last.ids.push(id)
    }
    return { blocks, shortcuts }
  }
  function rack(s: State) {
    const p = s.retailShift
    const { blocks, shortcuts } = display(s)
    const pages = blocks.length
    page = Math.min(pages - 1, page)
    const r = blocks[page]
    anchor = r.ids.includes(focus) ? focus : r.ids[0]
    const items = r.ids.map((id) => product(s, id))
    const special = !!article(r.ids[0])
    const columns = special ? Math.ceil(items.length / Math.ceil(items.length / cols())) : cols()
    const levels = special ? Math.ceil(r.ids.length / columns) : rows()
    const tabs = shortcuts.size
      ? '<div class="rt-sections">' +
        [...shortcuts]
          .map(([name, k]) =>
            button('view:turn:' + k, name, 'rt-dept', 'aria-pressed="' + (name === r.name) + '"')
          )
          .join('') +
        '</div>'
      : ''
    const hint = panel(r.ids[0])
      ? '点样品按车配料，直接拖进篮子每次裁 1 ㎡。'
      : p.store === 'depot'
        ? '点开看样品，或拖进篮子。'
        : '点包装看标期，或直接拖到篮里。'
    return (
      '<div class="rt-rail' +
      (tabs ? ' rt-catalog' : '') +
      '">' +
      button('view:turn:' + ((page + pages - 1) % pages), '◀', 'rt-arrow', pages === 1 ? 'disabled' : '') +
      button('view:index', r.name + '　' + (page + 1) + '/' + pages + mini('货架索引 ▾'), 'rt-heading') +
      button('view:turn:' + ((page + 1) % pages), '▶', 'rt-arrow', pages === 1 ? 'disabled' : '') +
      tabs +
      '</div>' +
      '<div class="rt-shelves" data-draw="display" data-rows="' +
      levels +
      '" data-lip="' +
      (slim() ? 52 : 50) +
      '" style="--rt-columns:' +
      columns +
      ';--rt-rows:' +
      levels +
      '">' +
      items.map((q) => label(q, s)).join('') +
      '</div>' +
      readout(speech || hint) +
      footer(s)
    )
  }
  function index(s: State) {
    const p = s.retailShift,
      r = R.shelves(s)[p.rack]
    const keys = new Map<string, number>()
    for (const [i, block] of display(s).blocks.entries())
      for (const id of block.ids) {
        const item = article(id)
        const name =
          p.store === 'depot'
            ? (item
                ? { quilt: '被芯', mattress: '床垫', sound: '隔音棉', warm: '保暖毯' }[item.slot] + ' · '
                : '') + product(s, id).name
            : (services.Sections.section(id)?.aisle ?? '')
        if (!keys.has(name)) keys.set(name, i)
      }
    return (
      '<div class="rt-stocklist"><b>' +
      r.name +
      '　货架索引</b>' +
      [...keys]
        .map(([name, k]) => button('view:turn:' + k, sub(name) + sub(k + 1 + ' 架 →'), 'rt-ruled'))
        .join('') +
      '</div>' +
      button('view:close', '← 返回', 'rt-out')
    )
  }
  function inspect(s: State) {
    const q = product(s, focus)
    const stock = available(s, q.id)
    const sample = article(q.id)
    const layer = panel(q.id)
    const lining = 'lining' in q ? q.lining : undefined
    const selected = s.retailShift.items.find((l) => l.id === q.id)?.qty ?? 0
    const needed = lining ? Math.max(0, lining.shortage - selected) : 0
    const measure =
      layer && lining
        ? '<div class="rt-yardage">' +
          sub('同款余料 ' + lining.held + ' ㎡　篮里 ' + selected + ' ㎡') +
          sub(needed ? '还需 ' + needed + ' ㎡　' + money(wallPrice(layer, needed)) : '已够贴满四壁') +
          '</div>'
        : ''
    const red = stock && front(s, q)
    const facts = 'nutrients' in q ? services.Provisions.packageFacts(q) : null
    const sale = q.id === 'b32' || /临期/.test(q.group ?? '')
    const age = q.days ? '标期 ' + q.days + ' 天' : ''
    const line = services.Provisions.item(q.id) ? (services.Sections.section(q.id)?.aisle ?? '') : '门市'
    const amount = q.grams ? q.grams + (liquid(q) ? ' mL' : ' g') : ''
    const tool = q.group === '五金' ? (services.Outfit.unique(q.id) ? '只备一件' : '可分批备货') : ''
    const data = [amount, age, unit(q), tool].filter(Boolean).join(' · ')
    const other = pinned && pinned !== focus && product(s, pinned)
    const facing = red ? '红签 ¥' + R.markdown(s, q) + '　余 1 天　' + unit(q, R.markdown(s, q)) : ''
    const compare = other
      ? '<div class="rt-compare">' +
        art(other.id) +
        sub(
          '上件　' +
            other.name +
            '　¥' +
            other.price +
            mini((panel(other.id) ? '/㎡' : unit(other)) + (article(other.id) ? ' · ' + other.detail : '')) +
            (front(s, other)
              ? mini('红签 ¥' + R.markdown(s, other) + '　' + unit(other, R.markdown(s, other)))
              : '')
        ) +
        '</div>'
      : ''
    const status =
      stock > 0 ? (layer ? '1 ㎡ 起裁，同款卷在一起' : '剩 ' + stock + ' 件') : q.reason || '架上空了。'
    return (
      '<div class="rt-sample' +
      (sample ? ' rt-textile-view' : '') +
      '">' +
      '<div class="rt-open">' +
      (sample ? '' : grip) +
      art(q.id) +
      (red ? sticker : '') +
      (sample ? '' : '<i class="rt-code"></i>') +
      '</div>' +
      '<div class="rt-paper"><b>' +
      q.name +
      '　¥' +
      q.price +
      (layer ? '/㎡' : '') +
      '</b>' +
      (facing ? '<strong>' + facing + '</strong>' : '') +
      sub(q.detail || line) +
      (layer ? sub(swatch[layer.id]) : '') +
      (layer ? measure : sub(data)) +
      sub((q.origin || line) + ' · ' + status) +
      (q.lot ? mini('批号 ' + q.lot + (red ? ' · 红签前排' : '') + (q.hint ? '　' + q.hint : '')) : '') +
      (q.warning ? sub(q.warning) : '') +
      compare +
      button('view:pin', pinned === focus ? '擦掉记号' : '记下价签比一比', 'rt-pin') +
      (facts
        ? '<details><summary>包装营养表</summary>' +
          facts.rows.map(([k, v]) => sub(k + '　' + v)).join('') +
          '</details>'
        : '') +
      '</div></div><div class="rt-choices">' +
      button('view:close', '放回', 'rt-path') +
      (red
        ? button(':red:' + q.id, '拿红签 ¥' + R.markdown(s, q) + mini('余 1 天 · 仅此一份'), 'rt-special')
        : '') +
      button(
        ':pick:' + q.id,
        layer
          ? '裁 1 ㎡' + mini(money(q.price))
          : (red ? '拿后排' : '放入篮') + ' ¥' + q.price + mini(sale ? '临期' : q.days ? age : '门市取货'),
        'rt-lane',
        stock > 0 ? '' : 'disabled'
      ) +
      (layer && needed && stock >= needed
        ? button(':cut:' + q.id, '补齐 ' + needed + ' ㎡' + mini(money(wallPrice(layer, needed))), 'rt-special')
        : '') +
      '</div>'
    )
  }
  function basket(s: State, leaving = false) {
    const p = s.retailShift,
      q = R.quote(s)
    const weight = p.items.reduce((n, l) => {
      const item = product(s, l.id)
      return n + (item.days || l.id === 'meals' ? item.grams * l.qty : 0)
    }, services.Provisions.payload(s))
    const bundles = p.store === 'depot'
    const warning = [...new Set(q.lines.map((l) => ('warning' in l ? l.warning : '')).filter(Boolean))].join('，')
    const capacity = R.capacity(s, p.items)
    const extra = capacity - services.Provisions.capacity(s)
    const note =
      q.reason ||
      warning ||
      (bundles && !extra && !p.items.some((l) => l.id === 'meals')
        ? q.lines.some((l) => l.id === 'tool')
          ? services.Garage.model(s) === 'none'
            ? '工具箱先随身收着。'
            : '工具箱收进车尾，装车前记得挪位。'
          : '门市提货按组计价。'
        : '食袋预计 ' +
          count(weight, 'kg') +
          '　' +
          (extra ? '添好器具可装 ' : '现可装 ') +
          count(capacity, 'kg'))
    return (
      '<div class="rt-check"><b>' +
      (p.handle === 'hand' ? '手篮' : '推车') +
      '　' +
      R.count(p) +
      ' 件　' +
      money(q.total) +
      '</b>' +
      mini(leaving ? '交还整篮，不扣款。' : '点一件放回原架。') +
      '</div>' +
      '<div class="rt-laid' +
      (p.items.length <= 2 ? ' rt-few' : '') +
      '" data-draw="haul">' +
      p.items
        .map((l, i) => {
          const item = product(s, l.id)
          return button(
            ':drop:' + i,
            art(l.id) +
              (l.red ? sticker : '') +
              ticket(
                (l.red ? '红签 ' : '') + describe(item, l.qty),
                money(R.cost(s, item, l.red) * l.qty) + (panel(l.id) ? '　退 1 ㎡' : '　放回')
              ),
            'rt-piece',
            'data-id="' + l.id + '"'
          )
        })
        .join('') +
      '</div>' +
      readout(speech || note) +
      '<div class="rt-choices">' +
      button('view:close', '← 拎回来', 'rt-path') +
      (leaving
        ? button(':leave:return', '交还整篮出店', 'rt-special')
        : (p.handle === 'hand' && p.stage !== 'queue' ? button(':swap', '换推车', 'rt-path') : '') +
          (p.stage !== 'queue' && q.count ? button(':queue', '去收银台', 'rt-lane') : '')) +
      '</div>'
    )
  }
  function queue(s: State) {
    const q = R.quote(s)
    return (
      pushing(s.retailShift) +
      '<div class="rt-lines">' +
      R.queues(s)
        .map((lane, i) => {
          const n = lane.customers.reduce((n, v) => n + v, 0)
          const busy = lane.customers.length ? lane.customers.length + '人 ' + n + '件' : '空台'
          const label = slim() ? i + 1 + '号　' : (i ? '二号台' : '一号台') + ' · '
          const shoppers = lane.customers
            .map(
              (v, j) =>
                '<canvas class="rt-customer" width="164" height="48" data-rank="' +
                j +
                '" data-n="' +
                v +
                '" style="top:' +
                (15 + j * 22) +
                '%"></canvas>'
            )
            .join('')
          return button(
            ':join:' + i,
            '<i data-draw="line" data-i="' +
              i +
              '">' +
              shoppers +
              '</i>' +
              ticket(label + busy, '预计 ' + (q.min + lane.delay) + (slim() ? ' 分钟' : ' 分钟取货')),
            'rt-line'
          )
        })
        .join('') +
      '</div>' +
      readout(speech || q.reason || '排在小件后头，能早一点轮到。') +
      '<div class="rt-choices">' +
      button(':back', '← 回卖场', 'rt-path') +
      button('view:basket', '理一理　¥' + q.total, 'rt-path') +
      '</div>'
    )
  }
  const hidden = (p: RetailShift) => p.held >= 0 && R.reverse(p.items[p.held]) !== p.flip
  function till(s: State) {
    const p = s.retailShift,
      q = R.quote(s)
    const done = R.full(p)
    const pick = p.items[p.held]
    const item = pick && product(s, pick.id)
    const line = (l: RetailShift['items'][number]) =>
      (Math.round(100 * R.cost(s, product(s, l.id), l.red)) * l.qty) / 100
    const sum = p.items.reduce(
      (n, l, i) => n + (R.packed(p, i) >= 0 || (p.held === i && p.read) ? line(l) : 0),
      0
    )
    const tender = services.Purse.paperPart(s, Math.round(q.total * 100))
    const moneyOnHand = tender === Math.round(q.total * 100) ? '交现钞' : tender ? '现金和扫码' : '出示付款码'
    const pack = pick && R.classify(pick.id)
    const warn = [...new Set(q.lines.map((l) => ('warning' in l ? l.warning : '')).filter(Boolean))].join('，')
    const prompt = done
      ? q.reason || warn || '核对实付。' + moneyOnHand + '。'
      : !pick
        ? '拿起一件，条码扫过红线。'
        : p.read
          ? pack.cold
            ? '结着霜，放进右边保冷袋。'
            : pack.soft
              ? '怕压，放左边纸袋上层。'
              : '重的垫底，点袋口装进去。'
          : hidden(p)
            ? '看不见条码，翻个面。'
            : '条码朝下，扫过红线。'
    const belt = p.items
      .map((l, i) => {
        if (R.packed(p, i) >= 0 || p.held === i) return ''
        const q = product(s, l.id)
        return button(
          ':lift:' + i,
          art(l.id) + (l.red ? sticker : '') + '<span>' + (l.red ? '红签 ' : '') + describe(q, l.qty) + '</span>',
          'rt-load',
          'data-drag="lift" data-i="' + i + '" data-id="' + l.id + '"'
        )
      })
      .join('')
    const pos =
      '<div class="rt-pos" data-draw="pos">' +
      sub(
        done
          ? '应收　¥' + q.subtotal + (q.discount ? '　抵 ¥' + q.discount : '')
          : item
            ? describe(item, pick.qty) + '　¥' + line(pick)
            : '待扫 ' + p.items.filter((l, i) => R.packed(p, i) < 0).length + ' 笔'
      ) +
      '<b>' +
      (done ? '实付 ¥' + q.total : '已扫 ' + money(sum)) +
      '</b></div>'
    const coupon =
      p.store === 'depot'
        ? ''
        : 'coupon' in q && q.coupon
          ? button(':coupon', p.coupon ? '撤掉券' : '抵 ¥6', 'rt-coupon' + (p.coupon ? ' rt-used' : ' '))
          : ''
    const goods = pick
      ? button(
          p.read ? ':aside' : ':turn',
          grip +
            art(item.id) +
            (pick.red ? sticker : '') +
            (hidden(p) ? '<em>配料表</em>' : '<i class="rt-code"></i>') +
            ticket(p.read ? '撤扫放回' : '翻面'),
          'rt-held',
          'data-drag="hold" data-id="' + item.id + '"'
        )
      : ''
    const scanner = button(
      ':scan',
      '<span>' + (p.read ? '✓ 已读' : '扫条码') + '</span>',
      'rt-glass',
      'data-draw="glass" data-target="scan"'
    )
    const bags = [0, 1]
      .map((i) => {
        const filled = p.bags[i]
        return button(
          (pick ? ':bag:' : ':unpack:') + i,
          '<i data-draw="bag" data-i="' +
            i +
            '">' +
            filled
              .slice(-3)
              .map((k) => art(p.items[k].id))
              .join('') +
            '</i>' +
            ticket(
              (i ? '保冷袋' : '纸袋') + ' · ' + filled.length,
              !pick && filled.length ? '提出来' : i ? '冷货' : '常温'
            ),
          'rt-bag',
          'data-target="bag" data-i="' + i + '"'
        )
      })
      .join('')
    const pay = done
      ? button(
          ':pay:' + q.total,
          '<i class="' +
            (tender === Math.round(q.total * 100) ? 'rt-wallet' : 'rt-phone') +
            '"><em></em></i>' +
            ticket(moneyOnHand, '付 ' + money(q.total)),
          'rt-pay',
          'data-drag="pay" data-total="' + q.total + '"'
        )
      : ''
    return (
      pos +
      coupon +
      '<div class="rt-belt" data-draw="belt">' +
      belt +
      '</div>' +
      goods +
      scanner +
      '<div class="rt-bags">' +
      bags +
      '</div>' +
      pay +
      button(':back', '← 退队', 'rt-out') +
      readout(action === 'scan' && speech ? speech + '　' + prompt : speech || prompt)
    )
  }
  function receipt(s: State) {
    const p = s.retailShift,
      slip = p.slip
    if (!slip) throw new Error('缺少购物小票。')
    const q = services.Grocer.water(s)
    const coupon = services.Grocer.coupon(s)
    const packed = p.bags
      .map((bag, i) =>
        bag.length
          ? '<i class="rt-ready" data-draw="ready" data-i="' +
            i +
            '">' +
            bag
              .slice(-3)
              .map((index) => art(p.items[index].id))
              .join('') +
            '</i>'
          : ''
      )
      .join('')
    const cat = s.cat && p.items.some((l) => ['d89', 'd90'].includes(l.id))
    return (
      packed +
      '<div class="rt-slip"><b>' +
      title(s) +
      '</b>' +
      mini(when(s.t) + '　收银联') +
      slip.lines
        .map(([id, qty, c]) => '<div>' + sub(describe(product(s, id), qty)) + sub(money(c)) + '</div>')
        .join('') +
      (slip.discount ? '<div>购物券' + sub('抵 ¥' + slip.discount) + '</div>' : '') +
      '<strong>已付　' +
      money(slip.paid) +
      '</strong>' +
      (p.store === 'depot'
        ? mini('已提货')
        : mini('本区热水 ' + q.uses + ' 杯' + (q.need ? ' · 再买 ¥' + q.need + ' 攒一杯' : '')) +
          (coupon ? mini('满 ¥30 抵 ¥6　至 ' + when(coupon.until)) : '') +
          mini('每笔热水留 6 小时。')) +
      '<i class="rt-code"></i></div>' +
      '<div class="rt-choices">' +
      button(':leave', '提袋出店', 'rt-lane') +
      (p.store === 'depot'
        ? p.items.some((l) => panel(l.id))
          ? button(':leave:cabin', '回车看用料', 'rt-path')
          : p.items.some((l) => article(l.id))
            ? button(':leave:cargo', '回车看铺位', 'rt-path')
            : ''
        : button(cat ? ':leave:cat' : ':leave:pantry', cat ? '回猫窝' : '查看食袋', 'rt-path')) +
      '</div>'
    )
  }
  function view(s: State): VenuePage {
    const p = s.retailShift
    const mode = overlay || p.stage
    room = { s, mode }
    const location = services.W.zones[s.loc][0]
    const weather = services.W.weather(s)
    const text = (mode === 'door' ? location : title(s)) + '　' + clock(s.t)
    const info =
      '<div class="rt-clock"><b>' +
      txt(text) +
      '</b>' +
      sub(weather.sky + ' ' + weather.temp + '°C　' + cash(s.l.cash)) +
      '</div>'
    const body = {
      door,
      floor,
      rack,
      queue,
      till,
      receipt,
      inspect,
      index,
      basket,
      return: (v: State) => basket(v, true),
    }[mode](s)
    return [
      title(s),
      '<div class="rt-room rt-mode-' +
        mode +
        '" data-action="' +
        action +
        '"><canvas class="rt-art" aria-hidden="true"></canvas>' +
        info +
        body +
        '</div>',
    ]
  }
  function mount(_same: boolean, still: boolean, _tick: VenueClock, invoke: Send) {
    pause()
    const node = document.querySelector<HTMLElement>('.rt-room')
    if (!node) return
    const root = node
    const { s, mode } = room
    const p = s.retailShift
    const ctl = new AbortController()
    const { signal } = ctl,
      on = listener(signal)
    const source = 'art/streets' + Math.floor(s.loc / 4) + '.png'
    if (street?.getAttribute('src') !== source) {
      street = new Image()
      street.src = source
    }
    const redraw = () =>
      services.RetailArt.paint(root, s, mode === 'return' || mode === 'index' ? 'basket' : mode, street)
    redraw()
    if (!street.complete) on(street, 'load', redraw)
    for (const c of root.querySelectorAll<HTMLCanvasElement>('[data-goods]'))
      services.RetailArt.tool(c, c.dataset.goods ?? '')
    const here = root.querySelector('.rt-here')
    if (here) {
      const player = element(root, '.rt-actor')
      const at = here.getBoundingClientRect()
      player.style.left = Math.max(0, at.left - player.offsetWidth * 0.32) + 'px'
      player.style.top = at.bottom - player.offsetHeight * 0.55 + 'px'
    }
    let drag: Drag | null = null,
      move: Animation | undefined
    const queueMoves: Animation[] = []
    function join(el: HTMLElement) {
      if (going) return
      const route = el.dataset.go
      if (!route) return
      if (still) {
        invoke(route)
        return
      }
      const runner = element(root, '.rt-actor')
      const start = runner.getBoundingClientRect()
      const to = el.getBoundingClientRect()
      const people = [...el.querySelectorAll('.rt-customer')]
      const total = 260 + people.length * 108
      const dx = to.left + to.width * 0.6 - start.x,
        dy = to.top + to.height * 0.3 - start.y
      const x = Math.round(dx) + 'px '
      going = true
      for (const [j, el] of people.entries()) {
        queueMoves.push(
          el.animate(
            [
              { translate: '0 0', opacity: 1 },
              { translate: '0 ' + -j * 91 + '%', opacity: 1 },
              { translate: '-12% ' + (-j * 91 - 38) + '%', opacity: 0 },
            ],
            { duration: 170 + 110 * j, easing: 'steps(9,end)', fill: 'forwards' }
          )
        )
      }
      move = runner.animate(
        [{ translate: '0 0' }, { translate: x + '0' }, { translate: x + Math.round(dy) + 'px' }],
        {
          duration: total,
          easing: 'steps(14,end)',
          fill: 'forwards',
        }
      )
      move.onfinish = () => {
        if (root.isConnected && going) invoke(route)
      }
    }
    const stop = () => {
      drag?.ghost?.remove()
      root.querySelector('.rt-over')?.classList.remove('rt-over')
      drag = null
      move?.cancel()
      for (const m of queueMoves) m.cancel()
      going = false
    }
    off = () => {
      ctl.abort()
      stop()
    }
    for (const event of ['blur', 'pagehide']) window.addEventListener(event, stop, { signal })
    for (const event of ['visibilitychange', 'freeze']) document.addEventListener(event, stop, { signal })
    window.addEventListener(
      'resize',
      () => {
        stop()
        invoke('retailview:resize')
      },
      { signal }
    )
    const box = root.querySelector<HTMLInputElement>('.rt-find input')
    if (box)
      on(box, 'keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault()
          invoke('retailview:search')
        }
      })
    function slide(el: HTMLElement) {
      if (going) return
      const route = el.dataset.go
      if (!route) return
      if (still) {
        invoke(route)
        return
      }
      const runner = element(root, '.rt-actor')
      const from = runner.getBoundingClientRect()
      const to = el.getBoundingClientRect()
      const x = from.left,
        y = from.top
      const xx = to.left + to.width * 0.5 - from.width * 0.5
      const yy = to.bottom - from.height * 0.46
      const aisle = (x < xx ? to.left : to.right) - from.width * 0.5
      going = true
      const frame = (a: number, b: number) => ({
        translate: Math.round(a - x) + 'px ' + Math.round(b - y) + 'px',
      })
      move = runner.animate([frame(x, y), frame(aisle, y), frame(aisle, yy), frame(xx, yy)], {
        duration: Math.min(510, 175 + Math.hypot(xx - x, yy - y) * 0.42),
        easing: 'steps(20,end)',
        fill: 'forwards',
      })
      move.onfinish = () => {
        if (root.isConnected && going) invoke(route)
      }
    }
    let swallow = false
    on(
      root,
      'click',
      (e) => {
        const el = closest(e.target, 'button')
        if (swallow && e.detail) {
          swallow = false
          e.preventDefault()
          e.stopPropagation()
          return
        }
        if (el?.dataset.target === 'aisle' || el?.matches('.rt-line') || going) {
          e.preventDefault()
          e.stopPropagation()
          if (!going && el) {
            if (el.matches('.rt-line')) join(el)
            else slide(el)
          }
        }
      },
      true
    )
    const target = (x: number, y: number) =>
      document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-target]')
    on(root, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || going) return
      swallow = false
      const el = closest(e.target, '[data-drag],.rt-cart')
      if (!el) return
      drag = { el, x: e.clientX, y: e.clientY, prevX: e.clientX, prevY: e.clientY, id: e.pointerId }
    })
    on(root, 'pointermove', (e) => {
      const d = drag
      if (!d || d.id !== e.pointerId) return
      if (!d.ghost) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return
        d.el.setPointerCapture(e.pointerId)
        d.ghost = document.createElement('i')
        d.ghost.className = 'rt-carry'
        const id = d.el.dataset.id
        d.ghost.innerHTML = id
          ? art(id)
          : d.el.dataset.drag === 'pay'
            ? '<b>¥' + d.el.dataset.total + '</b>'
            : element(d.el, '.rt-bin').outerHTML
        root.append(d.ghost)
        for (const c of d.ghost.querySelectorAll('canvas'))
          services.RetailArt.tool(c, id || c.dataset.goods || '')
        swallow = true
      }
      const x = e.clientX,
        y = e.clientY
      d.ghost.style.transform = 'translate(' + (x - 47) + 'px,' + (y - 60) + 'px)'
      const over = target(x, y)
      const glass = root.querySelector<HTMLElement>('.rt-glass')
      if (glass) {
        const b = glass.getBoundingClientRect()
        const n = Math.max(1, Math.ceil(Math.hypot(d.prevX - x, d.prevY - y) / 12))
        for (let i = 1; i <= n; i++) {
          const u = d.prevX + ((x - d.prevX) * i) / n,
            v = d.prevY + ((y - d.prevY) * i) / n
          if (u >= b.left && u <= b.right && v >= b.top && v <= b.bottom) d.scanned = true
        }
        if (d.scanned) d.ghost.classList.add('rt-ping')
      }
      d.prevX = x
      d.prevY = y
      root.querySelector('.rt-over')?.classList.remove('rt-over')
      over?.classList.add('rt-over')
    })
    on(root, 'pointerup', (e) => {
      const d = drag
      if (!d || e.pointerId !== d.id) return
      const moved = !!d.ghost,
        over = target(e.clientX, e.clientY)
      stop()
      if (!moved || !over) return
      if (!d.el.dataset.go) return
      const a = d.el.dataset.drag
      const b = over.dataset.target
      if (!a && b === 'aisle') return slide(over)
      if ((a === 'pick' || a === 'red') && b === 'basket') return invoke('retail:' + a + ':' + d.el.dataset.id)
      if (a === 'pay' && b === 'scan') return invoke(d.el.dataset.go)
      if ((a === 'lift' || a === 'hold') && (b === 'bag' || b === 'scan')) {
        const l = a === 'lift' ? p.items[Number(d.el.dataset.i)] : p.items[p.held]
        if (a === 'lift') {
          if (p.held !== -1) return
          invoke(d.el.dataset.go)
        }
        if (!p.read && d.scanned) {
          invoke('retail:scan')
          if (R.reverse(l) !== p.flip) return
        }
        if (b === 'bag') invoke('retail:bag:' + over.dataset.i)
      }
    })
    on(root, 'pointercancel', stop)
    on(root, 'keydown', (e) => {
      if (!(e.target instanceof HTMLElement)) return
      const list = [...root.querySelectorAll<HTMLElement>('button:not(:disabled)')]
      if (e.key === 'Escape' || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input')) return
      if ((e.key === 'PageDown' || e.key === 'PageUp') && mode === 'rack') {
        e.preventDefault()
        root.querySelectorAll<HTMLElement>('.rt-arrow')[e.key === 'PageUp' ? 0 : 1]?.click()
        return
      }
      const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
      if (!dir) return
      e.preventDefault()
      const r = e.target.getBoundingClientRect(),
        x = r.left + r.width / 2,
        y = r.top + r.height / 2
      const other = list
        .map((el) => {
          const b = el.getBoundingClientRect()
          const ax = b.left + b.width / 2 - x,
            ay = b.top + b.height / 2 - y
          return {
            el,
            length: Math.hypot(ax, ay) + Math.abs(dir[1] * ax + dir[0] * ay) * 2,
            forward: ax * dir[0] + ay * dir[1],
          }
        })
        .filter((o) => o.forward > 1)
        .sort((a, b) => a.length - b.length)[0]
      other?.el.focus()
    })
    if (!still && motion) {
      const dest = root.querySelector(
        {
          pick: '.rt-cart',
          red: '.rt-cart',
          lift: '.rt-held',
          bag: '.rt-bag[data-i="' + motion.i + '"] i',
          unpack: '.rt-held',
          aside: '.rt-load[data-id="' + motion.id + '"]',
        }[action] ?? '.rt-cart'
      )
      if (dest) {
        const ghost = document.createElement('i')
        ghost.className = 'rt-carry'
        ghost.innerHTML = art(motion.id)
        root.append(ghost)
        for (const el of ghost.querySelectorAll<HTMLCanvasElement>('[data-goods]'))
          services.RetailArt.tool(el, el.dataset.goods ?? '')
        const box = dest.getBoundingClientRect()
        const x = box.left + box.width / 2,
          y = box.top + box.height * (action === 'bag' ? 0.18 : 0.45)
        const at = (x: number, y: number, scale: number) => ({
          translate: Math.round(x - 47) + 'px ' + Math.round(y - 48) + 'px',
          scale: String(scale),
        })
        ghost.animate(
          [at(motion.x, motion.y, 1.2), at((motion.x + x) / 2, (motion.y + y) / 2 - 32, 1.55), at(x, y, 0.77)],
          { duration: 230, easing: 'steps(12,end)' }
        ).onfinish = () => ghost.remove()
      }
      motion = null
    }
    if (!still && action === 'turn') {
      root
        .querySelector<HTMLElement>('.rt-held')
        ?.animate([{ scale: '-1 1' }, { scale: '0.05 1' }, { scale: '1 1' }], {
          duration: 210,
          easing: 'steps(9,end)',
        })
    }
    if (!still && action === 'scan') {
      const held = root.querySelector<HTMLElement>('.rt-held'),
        glass = root.querySelector<HTMLElement>('.rt-glass')
      if (held && glass) {
        const dy = glass.offsetTop + glass.offsetHeight * 0.5 - held.offsetTop - held.offsetHeight * 0.5
        held.animate([{ translate: '0 0' }, { translate: '0 ' + dy + 'px' }, { translate: '0 0' }], {
          duration: 235,
          easing: 'steps(10,end)',
        })
      }
    }
    if (!still && ['red', 'cut', 'pick', 'take', 'scan', 'bag', 'pay', 'door'].includes(action)) {
      const el = root.querySelector(
        action === 'pay'
          ? '.rt-slip'
          : action === 'scan'
            ? '.rt-glass'
            : action === 'bag'
              ? '.rt-bags'
              : '.rt-bin'
      )
      el?.animate([{ translate: '0 -8px' }, { translate: '0 4px' }, { translate: '0 0' }], {
        duration: 240,
        easing: 'steps(6,end)',
      })
    }
  }
  return Object.freeze({ view, mount, pause, enter, after, select, confirm: () => null })
}

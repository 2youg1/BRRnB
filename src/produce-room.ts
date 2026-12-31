import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { day, when, clock as clockAt } from './calendar.ts'
import { listener, closest, element, type Send } from './room-elements.ts'
import type { createProduceArt } from './produce-art'
import type { createProduce, ProduceShift } from './produce'
import type { SeedApi, WorldEvent } from './state'
import type { Provisions } from './kitchen-state'
import type { createGrocer } from './grocer'
import type { createPantry } from './pantry'
import { isSide } from './grocer-state.ts'
type Rules = ReturnType<typeof createProduce>
type State = Parameters<Rules['shop']>[0] & { produceShift: ProduceShift }
type Reading = ReturnType<Rules['beam']>
type Goods = Reading['q'] & { hint?: string; origin?: string; detail?: string }
type Beam = NonNullable<ProduceShift['beam']>
type Quote = ReturnType<Rules['quote']>
type Drag = {
  el: HTMLElement
  id: number
  x: number
  y: number
  kind: string
  pos: number
  grip: number
  ghost?: HTMLDivElement
}
type Art = ReturnType<typeof createProduceArt>
type Services = {
  Produce: Rules
  ProduceArt: Art
  Provisions: Provisions
  Pantry: ReturnType<typeof createPantry>
  Grocer: ReturnType<typeof createGrocer>
  Sections: { section(id: string): { aisle: string } | undefined }
  Aisle: { art(q: { id: string }, small: boolean): string; facts(s: State, q: Goods): string }
  W: { weather(s: State): { temp: number; sky: string }; forecast(s: State): { storm: boolean } }
  htmlText(this: void, v: string): string
  WorldSeed: SeedApi
}
function scaleBeam(p: ProduceShift) {
  if (!p.beam) throw new Error('先选一份菜。')
  return p.beam
}
export function createProduceRoom(services: Services) {
  const P = services.Produce,
    t = services.htmlText
  const market = (s: State) => {
    const shop = P.shop(s)
    if (!shop) throw new Error('这里没有菜场。')
    return shop
  }
  const product = (id: string) => {
    const q = services.Provisions.item(id)
    if (!q) throw new Error('摊上没有这个。')
    return q
  }
  function sideName(id: string) {
    return isSide(id) ? services.Pantry.pick[id].name : undefined
  }
  const small = (v: string | number | undefined) => '<small>' + v + '</small>'
  const sign = (v: string | number, c = '') => '<span class="pm-tag ' + c + '">' + v + '</span>'
  const btn = (key: string, text: string, cls: string, attr = '') =>
    '<button type="button" data-go="produce' +
    key +
    '" class="pm-hit ' +
    cls +
    '" ' +
    attr +
    '>' +
    text +
    '</button>'
  const ink = (k: string, i = 0) => 'data-ink="' + k + '" data-i="' + i + '"'
  const carry = (id: string) => ' data-drag="' + id + '"'
  const target = (id: string) => ' data-drop="' + id + '"'
  const art = (q: { id: string }) => services.ProduceArt.garden(q) || services.Aisle.art(q, true)
  const sideIcon = (id: string) => ({ egg: 'f11', fruit: 'f162', veg: 'f188' })[id] || id
  const imageOf = (id: string) => art(product(sideIcon(id)))
  function offer() {
    const k = scaleBeam(s.produceShift)
    const { q, item } = P.beam(s)
    if (!item) return '“翻过来看。压了的挑出来，我在单子上让一块。”'
    if (k.cut) return '“谈好少收 ¥' + k.cut + '，按这份拿。换了得另算。”'
    const qty = P.bundleSize(s, q, k.at)
    const line = []
    if (item.loose && item.mark && k.turned & (1 << k.sample))
      line.push(item.mark === '冰水多' ? '这点冰水算一块' : '这点伤算一块')
    if (item.loose && item.late) line.push('赶收市再让一块')
    if (q.stock >= qty) line.push(qty + ' 份一捆，整捆再少一块')
    return line.length ? '“' + line.join('。') + '。”' : '“手上这几份刚好够卖。你翻翻背面。”'
  }
  const narrow = () => innerWidth < 690
  const short = () => innerHeight < 510
  const depth = () => (narrow() ? 4 : innerWidth < 930 ? 6 : 8)
  const wide = () => (innerWidth >= 870 ? 3 : innerWidth >= 550 ? 2 : 1)
  let s: State,
    off: (() => void) | null,
    street: HTMLImageElement,
    action: string,
    talk: string,
    spot: number,
    panel: string,
    aisle: number,
    offset: number,
    query: string,
    filter: string,
    sort: string,
    round: number,
    tried: boolean,
    lastBag: number
  function pause() {
    off?.()
    off = null
  }
  function enter(state: State) {
    pause()
    const p = state.produceShift
    aisle = p.rack >= 0 ? p.rack : 0
    spot = offset = round = 0
    talk = panel = action = query = filter = sort = ''
    tried = false
  }
  function stock(s: State, rack = s.produceShift.rack) {
    const ids = P.racks(s)[rack]
    const group = (id: string) => services.Sections.section(id)?.aisle ?? ''
    const groups = [...new Set(ids.map(group))]
    const visible = ids.filter((id) => (!filter || group(id) === filter) && (!query || matches(id, query)))
    const list = visible.map((id) => P.goods(s, id))
    if (sort === 'price') list.sort((a, b) => a.price - b.price)
    if (sort === 'stock') list.sort((a, b) => b.stock - a.stock)
    if (sort === 'days') list.sort((a, b) => (b.days ?? 0) - (a.days ?? 0))
    return { groups, list }
  }
  const matches = (id: string, str: string) =>
    [product(id).name, services.Sections.section(id)?.aisle ?? '', id].some((v) => v.includes(str))
  const lookup = (s: State) => P.racks(s).findIndex((row) => row.some((id) => matches(id, query)))
  const stamp = (p: ProduceShift) => (p.rack >= 0 ? P.sellers[p.rack] : '')
  function tale() {
    const p = s.produceShift
    const sold = p.side
      ? 0
      : P.racks(s)[p.rack].some((id) => s.grocer?.day === day(s) && s.grocer?.sold[s.loc + '/' + id])
    const beat = services.W.forecast(s).storm
      ? '桥面打滑，车上抖下来的冰比鱼还重。'
      : P.closing(s)
        ? '要收市了，果蔬牌价刚描过。'
        : '开市拉的第一车，绳结还冻着呢。'
    const stories = [
      ['葱根儿舍得切？说好去个零头，喏，这截给我留着。', '西头的白菜摞三层，底下的要翻过来挑。'],
      ['别拿我这张旧报纸包毛袜。腥味进了毛线，猫能送你一路。', '底下全是冰碴，布袋里先垫油纸。'],
      ['我拿核桃垫过秤脚，今天可算找着那颗了。', '有斑的不藏，翻出来给我看，能给你算便宜点。'],
      ['挂面搁上头。昨天有个小伙儿背回去一袋面渣。', '这儿还收粮票。垫桌脚正好。'],
      ['这笼的热气糊住眼镜，拿成了两盒甜的。', '要压坏了，谁也认不出来是份豆腐。'],
      ['今天袜子摆在茶叶罐旁边，离鱼摊远点。', '我这儿最轻的是一包纸，最沉的是一提水。'],
      ['用纸裹好。上回那颗茶叶蛋，一路滚到了公交总站。', '有二两萝卜就拌二两，没多放盐。'],
    ][p.rack]
    return [
      sold ? '又回来啦。刚才那筐空了一块，别找错了。' : stories[0],
      stories[1],
      p.side ? '收摊也留一盏灯，夜里有人来配饭。' : beat,
    ][round++ % 3]
  }
  function select(_s: State, a: string, b = '') {
    action = a
    talk = ''
    tried = a === 'return'
    if (a === 'neighbor') talk = neighbor()
    if (a === 'turn') {
      aisle = (+b + P.names.length) % P.names.length
    }
    if (a === 'page') offset = Math.max(0, Number(b))
    if (a === 'parcel') spot = Math.max(0, Number(b))
    if (a === 'say') {
      if (s.produceShift.beam && round % 2 === 0) {
        talk = offer()
        round++
      } else talk = tale()
    }
    if (a === 'price') {
      panel = panel === 'price' ? '' : 'price'
      if (panel) talk = offer()
    }
    if (a === 'find') {
      const input = document.querySelector<HTMLInputElement>('.pm-lookup input')
      if (!input) return
      query = input.value.trim().slice(0, 24)
      filter = ''
      offset = 0
      const i = lookup(s)
      if (i >= 0) {
        aisle = i
        talk = query ? '“' + P.names[i] + '那儿有，顺着牌子找。”' : ''
      } else talk = '“没听说今天有人带这个来。”'
    }
    if (a === 'all') {
      query = filter = sort = ''
      panel = ''
      offset = 0
    }
    if (a === 'filter') {
      filter = document.querySelector<HTMLSelectElement>('.pm-groups')?.value ?? ''
      sort = document.querySelector<HTMLSelectElement>('.pm-sorts')?.value ?? ''
      offset = 0
    }
    if (a === 'facts') panel = panel === 'facts' ? '' : 'facts'
  }
  function after(old: State, state: State, args: WorldCommand, events: readonly WorldEvent[]) {
    const p = state.produceShift
    if (!p) return
    const a = roomText(args[1])
    action = a
    talk = panel = ''
    tried = false
    if (p.stage === 'lane') {
      if (a === 'back') aisle = p.rack < 0 ? 0 : Math.floor(p.rack / wide()) * wide()
      talk = events.find((v) => v.title === '铁门落了')?.text || ''
      return
    }
    if (a === 'lot' || a === 'stall') round = 0
    if (a === 'stall' && p.rack >= 0) {
      filter = sort = ''
      if (!P.racks(state)[p.rack].some((id) => matches(id, query))) query = ''
      offset = 0
    }
    if (a === 'pack') spot = 0
    if (['bag', 'tie', 'undo'].includes(a)) lastBag = Number(args[2])
    if (a === 'bid' && p.beam) {
      const b = p.beam
      talk = b.cut
        ? '“成，给你少算 ¥' + b.cut + '。换货就得重谈了。”'
        : b.id === 'f38' || b.id === 'f53'
          ? '“去掉零头？行，这截葱根留给我。”'
          : b.tries === 1
            ? '“这么砍，我得连秤也给你搭上。再说个价。”'
            : '“后面还排着人，这筐就照牌价了。”'
    }
    if (a === 'tag')
      talk =
        scaleBeam(old.produceShift).qty +
        ' 份' +
        P.goods(state, scaleBeam(old.produceShift).id).name +
        '，过了秤，戳子盖在篮里。'
    if (a === 'line') talk = '油纸折成两层，水没渗过去。'
    if (a === 'tie' && p.stage === 'pack')
      talk = (P.done(p) && P.quote(state).reason) || '绳子勒进了褶里，提起来没松。'
    if (a === 'drop') talk = '“没要的我给你搁回去。”'
    if (a === 'coupon') talk = p.coupon ? '满 ¥30 抵 ¥6，这单不再领券。' : '把券放回了口袋。'
    if (a === 'bag') {
      const i = Number(args[2])
      const q = P.goods(state, p.lines[p.bags[i][p.bags[i].length - 1]].id)
      talk =
        q.name +
        (p.lined[i] ? '落在油纸上，折角卡住了。' : P.wet(q) ? '底下有水珠，贴着袋口慢慢往下淌。' : '安稳落了底。')
    }
    if (a === 'coupon' && P.done(p) && P.quote(state).reason) talk = P.quote(state).reason
  }
  function reject(error: string) {
    const line = document.querySelector('.pm-say')
    if (!line) return false
    line.textContent = error
    line.classList.add('pm-error')
    return true
  }
  const say = (v: string) => '<div role="status" class="pm-say">' + (talk ? t(talk) : v) + '</div>'
  function clock() {
    const w = services.W.weather(s)
    return (
      '<div class="pm-clock"><b>' +
      market(s).name +
      '</b>　' +
      clockAt(s.t) +
      '　' +
      w.sky +
      ' ' +
      w.temp +
      '°C <span>　¥' +
      Number((s.l.cash / 100).toFixed(2)) +
      '</span></div>'
    )
  }
  function exit() {
    const p = s.produceShift
    return btn(
      !p.lines.length ? ':leave' : tried ? ':leave:return' : 'view:return',
      sign(tried ? '全部退回' : '← 出口'),
      'pm-exit'
    )
  }
  function basket() {
    const n = P.pieces(s.produceShift)
    return btn(':pack', sign('装袋' + (n ? ' · ' + n : ''), 'pm-dark'), 'pm-cart', ink('basket') + target('cart'))
  }
  const nav = (v: string) => btn(':back', sign('← ' + v), 'pm-prev')
  const seller = () =>
    btn('view:say', sign(stamp(s.produceShift) + ' · 问问', 'pm-dark'), 'pm-person', ink('vendor'))
  function windowLot(id: number) {
    const ids = P.racks(s)[id]
    const featured = ids.filter((v) => matches(v, query))
    const slot = services.WorldSeed.at(s.seed, day(s), 'produce.window', s.loc, id)
    const best = featured.length ? featured[slot % featured.length] : ids[0]
    return { q: P.goods(s, best), match: query && featured.length }
  }
  function neighbor() {
    const { q } = windowLot(aisle)
    const j = round++ % 3
    if (!j) {
      if (P.closing(s)) return '“再不进摊，卷闸门一落，整篮都得留下。”'
      if (services.W.forecast(s).storm) return '“前头的货车还卡着呢。翻过来，当心霜斑。”'
      if (!q.stock) return '“' + q.name + '卖完了。瞧瞧旁边那筐。”'
      const size = P.bundleSize(s, q, s.t)
      if (q.stock >= size) return '“' + q.name + '拿 ' + size + ' 份，试着叫' + P.sellers[aisle] + '少算一块。”'
      return '“' + q.name + '就剩 ' + q.stock + ' 份，可别挑太久。”'
    }
    if (j === 1)
      return [
        '“我就要两根葱。上回老田抹零，给我抹掉两撮根。”',
        '“别学我，鱼和米带一路，回家就有现成的鱼粥。”',
        '“桃搁底下？我昨儿就是这么得了瓶桃酱。”',
        '“大米先入袋，再把软货搁上头。”',
        '“挑盒角，拎起来就漏的，别往兜里放。”',
        '“瞧我这双湿袜子。跟鱼挤了一路。”',
      ][aisle]
    return day(s) % 2 ? '“蓝袋我专留给鱼。没空袋，就拿油纸隔一层。”' : '“要是赶车，巷口买颗茶叶蛋就好。”'
  }
  function lane() {
    const shop = market(s),
      open = shop.open
    const n = wide()
    let text = ''
    for (let i = 0; i < n; i++) {
      const id = (aisle + i) % 6
      const { q, match } = windowLot(id)
      const tag = q.stock ? q.name + ' ¥' + q.price : q.reason
      text += btn(
        ':stall:' + id,
        '<span class="pm-flag">' + P.names[id] + '</span>' + sign(open ? tag : '已收市'),
        'pm-stand' + (open && P.closing(s) && [0, 2].includes(id) ? ' pm-last' : '') + (match ? ' pm-match' : ''),
        ink('stand', id)
      )
    }
    const note = open
      ? P.closing(s)
        ? '收市价 · 菜果牌子已换'
        : narrow()
          ? shop.hours + '　临收市清筐'
          : '开市 ' + shop.hours + '　最后一小时，菜果清筐'
      : '铁门落了 · 开市 ' + shop.hours
    const seek =
      '<div class="pm-lookup"><input type="search" aria-label="打听货名" maxlength="24" placeholder="打听货名" value="' +
      t(query) +
      '">' +
      btn('view:find', '打听', 'pm-ask') +
      '</div>'
    return (
      '<div class="pm-stands">' +
      text +
      '</div>' +
      (open
        ? btn('view:neighbor', sign('搭话', 'pm-dark'), 'pm-neighbor', ink('neighbor', (day(s) + s.loc) % 6))
        : '') +
      say(tried ? '手里这篮还没付钱，交还整篮才能走。' : note) +
      '<div class="pm-road">' +
      btn('view:turn:' + (aisle - 1), '‹ ' + P.names[(aisle + 5) % 6], 'pm-board', ink('slat')) +
      seek +
      btn('view:turn:' + (aisle + 1), P.names[(aisle + n) % 6] + ' ›', 'pm-board', ink('slat')) +
      '</div>' +
      exit() +
      basket()
    )
  }
  function rail(rows: number, from: number, count: number, mode: string) {
    if (rows <= count) return ''
    const dest = (i: number) => 'view:' + mode + ':' + i
    const first = from ? Math.max(0, from - count) : Math.floor((rows - 1) / count) * count
    const last = from + count >= rows ? 0 : from + count
    return (
      '<div class="pm-pager">' +
      btn(dest(first), '‹', 'pm-turn', 'aria-label="往左"') +
      '<span>' +
      Math.ceil((from + 1) / count) +
      ' / ' +
      Math.ceil(rows / count) +
      '</span>' +
      btn(dest(last), '›', 'pm-turn', 'aria-label="往右"') +
      '</div>'
    )
  }
  function stall() {
    const p = s.produceShift
    const { list, groups } = stock(s)
    const count = depth()
    if (offset >= list.length) offset = 0
    const option = (val: string, name: string, chosen: string) =>
      '<option value="' + t(val) + '"' + (chosen === val ? ' selected' : '') + '>' + t(name) + '</option>'
    const sortList = [
      ['', '筐序'],
      ['price', '价低'],
      ['stock', '余量'],
      ['days', '标期'],
    ]
    const sortBar =
      '<div class="pm-rack"><b>' +
      P.names[p.rack] +
      '</b><select class="pm-groups" aria-label="看哪一筐">' +
      option('', '全摊', filter) +
      groups.map((v) => option(v, v, filter)).join('') +
      '</select><select class="pm-sorts" aria-label="按哪样挑">' +
      sortList.map(([v, label]) => option(v, label, sort)).join('') +
      '</select>' +
      (query ? btn('view:all', '× ' + t(query), 'pm-query') : '') +
      '</div>'
    const crates = list
      .slice(offset, offset + count)
      .map((q) => {
        const taken = p.lines.some((v) => v.id === q.id)
        return btn(
          ':lot:' + q.id,
          '<i class="pm-stock">' +
            (q.stock ? '余 ' + q.stock : '售完') +
            '</i>' +
            '<i class="pm-bunch">' +
            (q.stock ? art(q) + (q.stock > 1 ? art(q) : '') + (q.stock > 2 ? art(q) : '') : '') +
            '</i>' +
            sign(q.name + ' <b>' + (taken ? '在篮里' : q.stock ? '¥' + q.price : '—') + '</b>'),
          'pm-bin' + (taken ? ' pm-picked' : ''),
          ink('crate') + ' data-id="' + q.id + '"'
        )
      })
      .join('')
    const hint =
      P.closing(s) && [0, 2].includes(p.rack)
        ? '“红纸是收市价，再过一会儿就撤棚了。”'
        : '“挑一筐，上秤前可以翻个面。”'
    return (
      seller() +
      nav('回过道') +
      sortBar +
      say(hint) +
      '<div class="pm-grid" style="--cols:' +
      count / 2 +
      '">' +
      crates +
      '</div>' +
      rail(list.length, offset, count, 'page') +
      basket()
    )
  }
  const blemish = (mark: string) =>
    '<i class="pm-bruise' + (mark === '霜斑' ? ' pm-frost' : mark === '冰水多' ? ' pm-wet' : '') + '"></i>'
  const reveal: Record<string, string> = {
    压伤: '背面有一块压伤。',
    霜斑: '背面结了霜斑。',
    冰水多: '翻过来，冰水直往下滴。',
    盒角瘪: '底下的盒角瘪了。',
    外皮皱: '封皮皱了。',
  }
  function specimen(q: Goods, k: Beam, j: number) {
    const lot = P.bundle(s, q, j)
    const flipped = k.turned & (1 << j)
    const damaged = !!(flipped && lot.mark)
    const qty = !lot.loose ? '封装' : lot.delta > 0 ? '大份' : '小份'
    const selected = k.sample === j
    const hidden = selected && k.pan
    const label = hidden
      ? '盘里'
      : damaged
        ? lot.mark
        : selected
          ? flipped
            ? '背面好'
            : '翻面'
          : flipped
            ? '平整'
            : qty
    const pic =
      '<i class="pm-sample-pic' +
      (flipped ? ' pm-flipped' : '') +
      '" style="--load:' +
      (1 + lot.delta * 0.078) +
      '">' +
      art(q) +
      (damaged ? blemish(lot.mark) : '') +
      '</i>'
    return btn(
      hidden ? ':pan' : selected ? ':flip' : ':pick:' + j,
      (hidden ? '' : pic) + sign(label, damaged ? 'pm-red' : 'pm-dark'),
      'pm-pick' + (selected ? ' pm-picked' : ''),
      ink('tray', j) + carry('pick') + target('pick')
    )
  }
  function bidLine(b: Beam, q: Goods) {
    if (panel === 'price') {
      return (
        '<div class="pm-haggle">' +
        [1, 2, 3]
          .map((i) => btn(':bid:' + i, sign('少 ¥' + i), 'pm-coin', i >= q.price * b.qty ? 'disabled' : ''))
          .join('') +
        btn('view:price', sign('算了', 'pm-dark'), 'pm-never') +
        '</div>'
      )
    }
    if (panel === 'facts') {
      return (
        '<div class="pm-sheet">' +
        btn('view:facts', '收签 ↑', 'pm-close') +
        '<div class="pm-facts" tabindex="0"><b>' +
        q.name +
        '　' +
        q.grams +
        'g</b>' +
        small([q.origin, q.days ? '标期 ' + q.days + ' 天' : q.group, q.hint].filter(Boolean).join(' · ')) +
        small(q.detail || q.group) +
        services.Aisle.facts(s, q) +
        '</div></div>'
      )
    }
    return (
      '<div class="pm-order">' +
      btn(
        'view:facts',
        '<b>' +
          q.name +
          '　¥' +
          q.price +
          '</b>' +
          small(q.grams + (short() ? 'g　余 ' : 'g / 份 · 余 ') + q.stock + '　看签'),
        'pm-label'
      ) +
      '<div class="pm-amount">' +
      btn(':qty:' + (b.qty - 1), '−', 'pm-knob', 'aria-label="减一份"') +
      '<b>' +
      b.qty +
      ' 份</b>' +
      btn(':qty:' + (b.qty + 1), '+', 'pm-knob', 'aria-label="加一份"') +
      '</div>' +
      btn(
        'view:price',
        sign(b.cut ? '让 ¥' + b.cut : b.tries >= 2 ? '照牌价' : '讲价', b.cut ? 'pm-red' : ''),
        'pm-deal',
        b.cut || b.tries >= 2 ? 'disabled' : ''
      ) +
      '</div>'
    )
  }
  function result(m: Reading, b: Beam) {
    if (!b.tared && b.pan) return '“纸也算进去了。先把货提起来，空盘去皮。”'
    if (b.sample < 0 || !m.item)
      return b.tared ? '“红线是要买的分量。挑好就放进盘里。”' : '“空盘按下指针去皮。挑一份，按着往秤盘里放。”'
    if (!b.pan) {
      const back = b.turned & (1 << b.sample)
      return back
        ? m.item.mark
          ? reveal[m.item.mark] + (m.item.loose ? '“这份搁不久，好商量。”' : '“封口还完整。”')
          : '背面平整，没摸到伤。'
        : (m.item.loose ? (m.item.delta > 0 ? '有点坠手。' : '比看着轻。') : '封口没破。') +
            '“再摸一下能翻面。' +
            (b.tared ? '放盘里试试。' : '空盘先去皮。') +
            '”'
    }
    if (m.ready) return '“正好！盖个戳，给你放篮里。”'
    if (b.poise !== m.position) return '“挪秤砣，对准红线上的 ' + m.want + 'g。”'
    return m.balance > 0 ? '“盘子沉了，拣点回筐里。”' : '“这头翘了，再添一点。”'
  }
  function scale() {
    const p = s.produceShift,
      b = scaleBeam(p),
      m = P.beam(s),
      q = m.q
    const arrow = m.balance > 0 ? '沉' : m.balance < 0 ? '轻' : '平'
    const perc = (i: number) => 'style="left:' + 5 * i + '%"'
    const pan = btn(
      ':pan',
      '<div class="pm-load"><canvas></canvas>' +
        (b.pan
          ? '<i class="pm-on-scale" style="--load:' +
            (1 + ((m.item?.delta ?? 0) + b.trim) * 0.052) +
            '">' +
            art(q).repeat(Math.min(3, b.qty)) +
            (b.turned & (1 << b.sample) && m.item?.mark ? blemish(m.item.mark) : '') +
            '</i>'
          : '') +
        '</div>' +
        sign(b.pan ? '拿起' : '放上秤', 'pm-dark'),
      'pm-pan',
      ink('pan') + carry('pan') + target('pan')
    )
    const dial = btn(
      ':zero',
      '<canvas></canvas><b>' + arrow + '</b>',
      'pm-dial',
      'aria-label="拨针去皮"' + carry('dial')
    )
    const zero = btn(
      ':zero',
      sign(b.tared ? '已归零' : '去皮 ' + m.paper + 'g', 'pm-dark'),
      'pm-zero',
      'aria-pressed="' + b.tared + '"' + carry('dial')
    )
    const bar =
      '<div class="pm-rail"><div class="pm-scale-track" ' +
      ink('rack') +
      '></div><i class="pm-goal" ' +
      perc(m.position) +
      '><b>' +
      m.want +
      'g</b></i>' +
      '<button type="button" class="pm-hit pm-slide" data-go="produce:slide:' +
      Math.min(20, b.poise + 1) +
      '" role="slider" aria-label="挪秤砣" aria-valuemin="0" aria-valuemax="20" aria-valuenow="' +
      b.poise +
      '" aria-valuetext="' +
      m.set +
      ' 克" data-drag="slide">' +
      '<i class="pm-weight"  ' +
      perc(b.poise) +
      '></i></button><span class="pm-read">' +
      m.set +
      'g</span></div>'
    const correct =
      '<div class="pm-trim">' +
      (P.bundle(s, q, 0).loose
        ? btn(
            ':less',
            sign('减 ' + m.tick + 'g', 'pm-dark'),
            'pm-chute',
            ink('chute', 0) + target('less') + carry('less')
          ) + btn(':more', sign('添 ' + m.tick + 'g', 'pm-dark'), 'pm-chute', ink('chute', 1) + carry('more'))
        : sign('整件 · 不拆')) +
      '</div>'
    return (
      seller() +
      nav('换一筐') +
      bidLine(b, q) +
      say(result(m, b)) +
      '<div class="pm-machine">' +
      pan +
      dial +
      zero +
      bar +
      '</div>' +
      '<div class="pm-work">' +
      [0, 1, 2].map((i) => specimen(q, b, i)).join('') +
      correct +
      btn(
        ':tag',
        sign('盖戳入篮', m.ready ? 'pm-red' : 'pm-dark'),
        'pm-mark',
        ink('stamp') + carry('tag') + target('tag')
      ) +
      '</div>'
    )
  }
  function parcel(i: number) {
    const p = s.produceShift
    const full = p.bags[i].length
    const name = p.side ? '纸包' : i ? '蓝袋' : '布袋'
    const use = full && p.held === -1 ? 'lift' : 'bag'
    const line = full ? p.lines[p.bags[i][p.bags[i].length - 1]] : null
    const top = line ? '<i class="pm-lip' + (p.tied[i] ? ' pm-seal' : '') + '">' + imageOf(line.id) + '</i>' : ''
    const paper = p.lined[i] ? '<i class="pm-grease">油纸</i>' : ''
    const action = p.tied[i] ? 'undo' : use
    return (
      '<div class="pm-wrap">' +
      btn(
        ':' + action + ':' + i,
        top +
          paper +
          sign(
            name +
              (full ? ' ×' + full : '') +
              (p.tied[i] ? ' 松绑' : p.held !== -1 ? ' 放入' : full ? ' 提起' : ''),
            'pm-dark'
          ),
        'pm-bag',
        ink('sack', i) + target('bag') + (full ? carry('bag') : '')
      ) +
      (full && !p.tied[i]
        ? btn(':tie:' + i, sign('拉绳扎口'), 'pm-cord', carry('tie') + ' data-i="' + i + '"' + target('bag'))
        : '') +
      (!p.side && !p.lined[i] && !p.tied[i] && !P.done(p)
        ? btn(':line:' + i, '垫油纸', 'pm-liner', carry('liner'))
        : '') +
      '</div>'
    )
  }
  function side() {
    const p = s.produceShift
    return (
      '<div class="pm-side">' +
      P.sides
        .map((id, i) => {
          const q = P.goods(s, id)
          return btn(
            ':side:' + id,
            sign(q.name + small(q.stock ? '¥' + q.price + ' · 余 ' + q.stock : q.reason)),
            'pm-dish' + (p.point === id ? ' pm-picked' : ''),
            ink('side', i) + carry('side')
          )
        })
        .join('') +
      '</div>'
    )
  }
  function invoice(q: Quote) {
    const p = s.produceShift
    const parts = q.lines.map((v, i) => {
      const bag = P.packed(p, i)
      const text = p.side ? '油纸包' : bag ? '蓝袋' : '布袋'
      return '<div><span>' + text + '　' + v.name + ' ×' + v.qty + '</span><b>¥' + v.amount + '</b></div>'
    })
    return (
      '<div class="pm-sum" tabindex="0"><strong>过秤单</strong>' +
      parts.join('') +
      (q.discount ? small('购物券 抵 ¥' + q.discount) : '') +
      small(
        '食袋余量 ' +
          Number(((services.Provisions.capacity(s) - services.Provisions.payload(s)) / 1000).toFixed(2)) +
          ' kg　货重 ' +
          q.lines.reduce((n, l) => n + l.grams * l.qty, 0) +
          'g'
      ) +
      '</div>'
    )
  }
  function parcels() {
    const p = s.produceShift
    const waiting = p.lines.map((l, i) => ({ ...l, i })).filter((l) => P.packed(p, l.i) === -1)
    const count = narrow() ? 2 : 4
    if (spot >= waiting.length) spot = 0
    const tray = waiting
      .slice(spot, spot + count)
      .map((l) => {
        const q = P.goods(s, l.id)
        return btn(
          ':hold:' + l.i,
          art(q) + sign(q.name + ' ×' + l.qty),
          'pm-piece' + (p.held === l.i ? ' pm-picked' : ''),
          ink('tray', l.i) + carry('hold')
        )
      })
      .join('')
    return '<div class="pm-waiting">' + tray + rail(waiting.length, spot, count, 'parcel') + '</div>'
  }
  function till(q: Quote) {
    const p = s.produceShift
    const cut = p.lines.reduce((n, l) => n + l.cut, 0)
    const ticket =
      !p.side && services.Grocer.coupon(s)
        ? btn(':coupon', sign(p.coupon ? '撤券' : '满30抵6', 'pm-red'), 'pm-ticket')
        : ''
    const label =
      (p.side ? (p.lines[0] ? P.goods(s, p.point).name : '巷口小菜') : q.count + ' 件') +
      (ticket ? ' ' : '　') +
      (p.lines.length ? '¥' + q.total : '即食')
    return (
      '<div class="pm-price"><div class="pm-cost"><b>' +
      label +
      '</b>' +
      ticket +
      '</div>' +
      small(
        [
          cut ? '已让 ¥' + cut : '',
          q.discount ? '用券 ¥' + q.discount : '',
          p.lines.length
            ? (narrow() && (cut || q.discount) ? '取货 ' : '结账取货 ') + q.min + ' 分钟'
            : '茶叶蛋 · 拌菜 · 水果',
        ]
          .filter(Boolean)
          .map((v) => '<span>' + v + '</span>')
          .join(' ')
      ) +
      '</div>'
    )
  }
  function pack() {
    const p = s.produceShift
    const q = P.quote(s)
    const done = P.done(p)
    const msg = done
      ? q.reason || '“对好数，钱交到我手里就行。”'
      : tried
        ? '“不要了？退回整包就好。”'
        : p.held >= 0
          ? '“拿稳。放进袋口，或搁回托盘。”'
          : p.side
            ? '“挑一份包上，系好线就不洒了。”'
            : '“沉的先放，鱼单包，怕串水就垫油纸。”'
    return (
      seller() +
      till(q) +
      (p.side ? exit() : nav('再挑挑')) +
      say(msg) +
      (p.lines.length && p.lines.every((l, i) => P.packed(p, i) >= 0)
        ? invoice(q)
        : p.side
          ? side()
          : parcels()) +
      '<div class="pm-bags">' +
      parcel(0) +
      (p.side ? '' : parcel(1)) +
      '</div>' +
      (p.held >= 0 ? btn(':drop', sign('退回摊上'), 'pm-drop', target('drop')) : '') +
      (done
        ? btn(':pay:' + q.total, sign('付 ¥' + q.total, 'pm-dark'), 'pm-pay', ink('purse') + carry('pay'))
        : '')
    )
  }
  function receipt() {
    const p = s.produceShift
    const q = p.slip
    if (!q) throw new Error('缺少收据。')
    const rows = q.rows
      .map(([id, n, paid], i) => {
        const lot = s.pantry?.lots.find((l) => l.key === id && l.born === s.t)
        return (
          '<div><span>' +
          P.goods(s, id).name +
          ' ×' +
          n +
          (p.lines[i].cut ? ' 让¥' + p.lines[i].cut : '') +
          '</span><b>¥' +
          paid +
          '</b></div>' +
          (lot ? small((lot.blemish ? lot.blemish + ' · ' : '') + '标至 ' + when(lot.printed)) : '')
        )
      })
      .join('')
    return (
      '<i class="pm-hand" ' +
      ink('vendor') +
      '></i><div class="pm-receipt"><b>' +
      market(s).name +
      '</b>' +
      small(when(s.t)) +
      '<div class="pm-list" tabindex="0">' +
      rows +
      '</div>' +
      (q.discount ? small('抵用 ¥' + q.discount) : '') +
      '<strong>实付　¥' +
      q.paid +
      '</strong>' +
      (services.Grocer.coupon(s) ? small('购物券 · 满 ¥30 抵 ¥6') : '') +
      '<i>已收</i></div>' +
      '<div class="pm-done">' +
      btn(':leave:pantry', sign('提走 · 看食袋'), 'pm-take', ink('basket')) +
      btn(':leave', sign('回街口 →'), 'pm-home') +
      '</div>'
    )
  }
  function view(state: State): VenuePage {
    s = state
    const p = s.produceShift
    const stage = p.stage
    return [
      market(s).name,
      '<div class="pm-room pm-' +
        stage +
        (p.side ? ' pm-side-shop' : '') +
        (narrow() ? ' pm-narrow' : '') +
        (short() ? ' pm-short' : '') +
        '"><canvas class="pm-scene"></canvas><canvas class="pm-air"></canvas>' +
        clock() +
        { lane, stall, beam: scale, pack, paid: receipt }[stage]() +
        '</div>',
    ]
  }
  function mount(same: boolean, still: boolean, _clock: VenueClock, invoke: Send) {
    pause()
    const node = document.querySelector<HTMLElement>('.pm-room')
    if (!node) return
    const root = node
    still = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const state = s,
      p = state.produceShift
    const controller = new AbortController()
    const { signal } = controller
    const on = listener(signal)
    const src = 'art/streets' + Math.floor(s.loc / 4) + '.png'
    if (street?.getAttribute('src') !== src) {
      street = new Image()
      street.src = src
    }
    let env: ReturnType<Art['paint']>,
      frame = 0,
      interval: ReturnType<typeof setInterval> | undefined,
      swing = 0,
      drag: Drag | null = null,
      swallow = false
    const base = p.beam ? P.beam(state) : null
    const scales = base ? Array.from({ length: 21 }, (_, i) => P.read(base, i)) : null
    const needle = (pos: number, tilt?: number) => {
      if (!scales) return
      const m = scales[pos]
      const diff = tilt ?? m.balance / m.tick
      const load = element(root, '.pm-load')
      const dial = root.querySelector<HTMLElement>('.pm-dial')
      if (!load || !dial) return
      services.ProduceArt.dial(root, env, diff)
      load.style.translate = '0 ' + Math.round(Math.atan(diff * 0.3) * 5) + 'px'
      element(dial, 'b').textContent = diff > 0 ? '沉' : diff < 0 ? '轻' : '平'
    }
    const paint = () => {
      env = services.ProduceArt.paint(root, state, street)
      if (scales) needle(scaleBeam(p).poise)
      services.ProduceArt.weather(root, frame, env)
    }
    paint()
    if (!street.complete) on(street, 'load', paint)
    if (!still)
      interval = setInterval(() => {
        if (document.hidden || !root.isConnected) return
        services.ProduceArt.weather(root, ++frame, env)
      }, 128)
    const send = (a: string, b: string | number = '') => invoke('produce:' + a + ':' + b)
    const pop = (el: Element | null | undefined, frames: Keyframe[], duration = 230) => {
      if (!still) el?.animate(frames, { duration, easing: 'steps(7,end)' })
    }
    if (same && ['stall', 'lot', 'back', 'pack', 'pay'].includes(action))
      pop(root, [{ opacity: 0.72 }, { opacity: 1 }], 165)
    if (['pan', 'more', 'less', 'zero', 'slide'].includes(action)) {
      if (!still && base) {
        const force = action === 'less' || action === 'zero' || (action === 'pan' && !scaleBeam(p).pan) ? -1 : 1
        const kick = force * (action === 'pan' ? 0.32 : action === 'slide' ? 0.11 : 0.17)
        const at = performance.now()
        const bounce = (now: number) => {
          const t = Math.min(1, Math.max(0, (now - at) / 300))
          const offset = kick * Math.sin(t * 13) * (1 - t) ** 2
          services.ProduceArt.dial(root, env, base.balance / base.tick, offset)
          if (t < 1) swing = requestAnimationFrame(bounce)
        }
        swing = requestAnimationFrame(bounce)
        const load = element(root, '.pm-load')
        pop(load, [
          { translate: '0 ' + force * -4 + 'px' },
          { translate: '0 ' + force * 6 + 'px' },
          { translate: '0 ' + force * -2 + 'px' },
          { translate: load.style.translate },
        ])
      }
      if (action === 'zero') pop(root.querySelector('.pm-zero'), [{ translate: '0 4px' }, { translate: '0 0' }])
      if (action === 'more' || action === 'less') {
        const r = element(root, '.pm-pan').getBoundingClientRect()
        const o = element(root, '.pm-chute[data-i="' + Number(action === 'more') + '"]').getBoundingClientRect()
        const crumb = document.createElement('i')
        crumb.className = 'pm-speck'
        if (!still) root.append(crumb)
        const arc = [
          { left: o.x + o.width / 2 + 'px', top: o.y + o.height / 2 + 'px' },
          { left: (o.x + r.x) / 2 + 'px', top: r.y - 35 + 'px' },
          { left: r.x + r.width / 2 + 'px', top: r.y + r.height * 0.28 + 'px' },
        ]
        pop(crumb, action === 'more' ? arc : arc.reverse(), 275)
        crumb.getAnimations()[0]?.finished.then(
          () => crumb.remove(),
          () => {}
        )
      }
    }
    if (action === 'say' || action === 'neighbor')
      pop(root.querySelector('.pm-say'), [{ translate: '-50% 8px' }, { translate: '-50% 0' }], 150)
    if (action === 'pick')
      pop(root.querySelector('.pm-picked .pm-sample-pic'), [
        { translate: '0' },
        { translate: '0 -14px' },
        { translate: '0 1px' },
        { translate: '0 -7px' },
      ])
    if (action === 'tag')
      pop(root.querySelector('.pm-cart'), [
        { translate: '0 -12px' },
        { translate: '0 3px' },
        { translate: '0 0' },
      ])
    if (action === 'flip')
      pop(root.querySelector('.pm-picked .pm-sample-pic'), [{ scale: '-.8 1' }, { scale: '1 1' }])
    if (action === 'tie' || action === 'bag' || action === 'undo') {
      const knot = action === 'tie'
      const i = lastBag
      const wrap = root.querySelector('.pm-bag[data-i="' + i + '"]')
      pop(
        wrap?.querySelector('.pm-lip'),
        knot
          ? [
              { translate: '-42% -50%', scale: 1.4 },
              { translate: '0 7px', scale: 0.9 },
              { translate: '0', scale: 1 },
            ]
          : [
              { translate: '0 -43%', rotate: '-11deg' },
              { translate: '0 9px', rotate: '7deg' },
              { translate: '0', rotate: '0deg' },
            ]
      )
      pop(wrap?.closest('.pm-wrap')?.querySelector('.pm-cord'), [
        { scale: '.3 1' },
        { scale: '1.08 1' },
        { scale: '1 1' },
      ])
    }
    if (action === 'pay')
      pop(root.querySelector('.pm-receipt'), [{ translate: '0 -32px' }, { translate: '0 0' }], 360)
    if (action === 'turn' || action === 'page') {
      pop(root.querySelector('.pm-scene'), [{ translate: '14px 0' }, { translate: '0' }])
      pop(root.querySelector('.pm-stands,.pm-grid'), [{ translate: '14px 0' }, { translate: '0' }])
    }
    for (const el of root.querySelectorAll('select')) on(el, 'change', () => invoke('produceview:filter'))
    function stop() {
      if (drag) {
        drag.ghost?.remove()
        drag.el.classList.remove('pm-held')
        if (drag.kind === 'dial') needle(scaleBeam(p).poise)
        if (drag.kind === 'tie') drag.el.style.removeProperty('--pull')
        if (drag.kind === 'slide' && scales) {
          const k = scaleBeam(p)
          element(root, '.pm-weight').style.left = k.poise * 5 + '%'
          element(root, '.pm-read').textContent = scales[k.poise].set + 'g'
          needle(k.poise)
        }
      }
      root.querySelector('.pm-over')?.classList.remove('pm-over')
      drag = null
    }
    off = () => {
      stop()
      controller.abort()
      clearInterval(interval)
      cancelAnimationFrame(swing)
    }
    const cancel = () => {
      if (drag) swallow = true
      stop()
    }
    for (const a of ['blur', 'pagehide'] as const) window.addEventListener(a, cancel, { signal })
    for (const a of ['visibilitychange', 'freeze']) document.addEventListener(a, cancel, { signal })
    window.addEventListener(
      'resize',
      () => {
        cancel()
        invoke('produceview:resize')
      },
      { signal }
    )
    on(root, 'pointercancel', cancel)
    on(
      root,
      'click',
      (e) => {
        if (swallow && e.detail) {
          e.preventDefault()
          e.stopPropagation()
          swallow = false
        }
      },
      true
    )
    function slide(d: Drag, x: number) {
      if (!scales) return
      const r = d.el.getBoundingClientRect()
      x -= d.grip
      d.pos = Math.max(0, Math.min(20, Math.round((20 * (x - r.left)) / r.width)))
      const target = scales[0].position
      if (Math.abs((20 * (x - r.left)) / r.width - target) < 0.65) d.pos = target
      element(root, '.pm-weight').style.left = d.pos * 5 + '%'
      element(root, '.pm-read').textContent = scales[d.pos].set + 'g'
      needle(d.pos)
    }
    on(root, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return
      swallow = false
      const el = closest(e.target, '[data-drag]')
      if (!el) return
      if (base) {
        cancelAnimationFrame(swing)
        for (const animation of element(root, '.pm-load').getAnimations()) animation.cancel()
        needle(scaleBeam(p).poise)
      }
      drag = { id: e.pointerId, el, x: e.clientX, y: e.clientY, kind: el.dataset.drag ?? '', pos: 0, grip: 0 }
      if (drag.kind === 'slide' && scales) {
        const weight = element(el, '.pm-weight').getBoundingClientRect()
        drag.grip = closest(e.target, '.pm-weight') ? e.clientX - weight.left - weight.width / 2 : 0
        el.setPointerCapture(e.pointerId)
        swallow = true
        slide(drag, e.clientX)
      }
    })
    const under = (e: PointerEvent) =>
      document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-drop]')
    on(root, 'pointermove', (e) => {
      const d = drag
      if (!d || e.pointerId !== d.id) return
      const { clientX: x, clientY: y } = e
      if (d.kind === 'slide') return slide(d, x)
      if (d.kind === 'dial') {
        d.el.setPointerCapture(e.pointerId)
        swallow = true
        return needle(scaleBeam(p).poise, (x - d.x) / 8)
      }
      if (d.kind === 'tie')
        d.el.style.setProperty('--pull', String(Math.max(0.55, 1 - (Math.abs(x - d.x) / d.el.offsetWidth) * 0.8)))
      if (!d.ghost) {
        if (Math.hypot(x - d.x, y - d.y) < 7) return
        d.el.setPointerCapture(e.pointerId)
        swallow = true
        d.ghost = document.createElement('div')
        d.ghost.className = 'pm-ghost'
        const pic = d.el.querySelector('img')
        if (pic) d.ghost.append(pic.cloneNode())
        else if (d.kind === 'side') d.ghost.innerHTML = imageOf((d.el.dataset.go ?? '').split(':')[2])
        else if (scales && ['more', 'less'].includes(d.kind)) d.ghost.innerHTML = art(scales[0].q)
        else if (d.kind === 'tie') d.ghost.classList.add('pm-knot')
        else
          d.ghost.textContent =
            {
              pay: '¥',
              more: '添',
              tie: '绳',
              tag: '戳',
              side: sideName((d.el.dataset.go ?? '').split(':')[2]),
            }[d.kind] || '秤盘'
        root.append(d.ghost)
        d.el.classList.add('pm-held')
      }
      d.ghost.style.transform = 'translate(' + Math.round(x - 32) + 'px,' + Math.round(y - 58) + 'px)'
      root.querySelector('.pm-over')?.classList.remove('pm-over')
      under(e)?.classList.add('pm-over')
    })
    on(root, 'pointerup', (e) => {
      const d = drag
      if (!d || e.pointerId !== d.id) return
      const dest = under(e),
        drop = dest?.dataset.drop
      const rect = d.el.getBoundingClientRect()
      const inside = e.clientX >= 0 && e.clientX < innerWidth && e.clientY >= 0 && e.clientY < innerHeight
      stop()
      if (!inside) return
      if (d.kind === 'slide') {
        if (
          e.clientY > rect.top - 17 &&
          e.clientY < rect.bottom + 17 &&
          e.clientX > rect.left - 9 &&
          e.clientX < rect.right + 9
        )
          send('slide', d.pos)
        return
      }
      if (d.kind === 'dial' && swallow) {
        if (Math.abs(e.clientX - d.x) < rect.width && Math.abs(e.clientY - d.y) < rect.height) return send('zero')
        return
      }
      if (!d.ghost) return
      const [, a, b] = (d.el.dataset.go ?? '').split(':')
      if (
        d.kind === 'tie' &&
        Math.abs(e.clientX - d.x) > rect.width * 0.38 &&
        Math.abs(e.clientY - d.y) < rect.height
      )
        return send('tie', b)
      if (d.kind === 'pay' && document.elementFromPoint(e.clientX, e.clientY)?.closest('.pm-person,.pm-price'))
        return send('pay', b)
      if (d.kind === 'hold' && drop === 'drop' && Number(b) === p.held) return send('drop')
      if (d.kind === 'pick') {
        const i = Number(d.el.dataset.i)
        const k = scaleBeam(p)
        if (k.pan) return
        if (drop === 'pan' || (drop === 'pick' && Math.abs(e.clientX - d.x) > rect.width * 0.35)) {
          if (i !== k.sample) send('pick', i)
          send(drop === 'pan' ? 'pan' : 'flip')
        }
      } else if (d.kind === 'pan' && scaleBeam(p).pan) {
        if (drop === 'pick') send('pan')
        if (drop === 'less') send('less')
        if (drop === 'tag') send('tag')
      } else if (['more', 'less'].includes(d.kind) && drop === 'pan') send(d.kind)
      else if (d.kind === 'liner' && drop === 'bag') send('line', dest?.dataset.i)
      else if (
        d.kind === 'bag' &&
        a === 'undo' &&
        Math.abs(e.clientX - d.x) > rect.width * 0.28 &&
        Math.abs(e.clientY - d.y) < rect.height * 0.52
      )
        send('undo', b)
      else if (d.kind === 'bag' && a === 'lift') {
        if (drop === 'bag' && dest?.dataset.i !== b) {
          send('lift', b)
          if (s.produceShift?.held >= 0) send('bag', dest?.dataset.i)
        } else if (document.elementFromPoint(e.clientX, e.clientY)?.closest('.pm-side,.pm-waiting,.pm-sum'))
          send('lift', b)
      } else if (d.kind === 'tag' && drop === 'pan') send('tag')
      else if (['side', 'hold'].includes(d.kind) && drop === 'bag') {
        if (a === 'side' && p.bags[0].length) return
        if (a === 'side' || Number(b) !== p.held) send(a, b)
        if (
          s.produceShift?.held === (a === 'side' ? 0 : Number(b)) &&
          s.produceShift.lines[s.produceShift.held].id === (a === 'side' ? b : p.lines[Number(b)].id)
        )
          send('bag', dest?.dataset.i)
      }
    })
    on(root, 'keydown', (e) => {
      if (!(e.target instanceof HTMLElement)) return
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        return
      }
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing ||
        e.target.matches('select,.pm-facts,.pm-list,.pm-sum')
      )
        return
      if (e.target.matches('input')) {
        if (e.key === 'Enter') {
          e.preventDefault()
          invoke('produceview:find')
        }
        return
      }
      if (['PageUp', 'PageDown'].includes(e.key)) {
        e.preventDefault()
        root.querySelectorAll<HTMLElement>('.pm-board,.pm-turn')[e.key === 'PageUp' ? 0 : 1]?.click()
        return
      }
      const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
      if (!dir) return
      e.preventDefault()
      if (e.target.matches('.pm-slide') && dir[0]) {
        send('slide', Math.max(0, Math.min(20, scaleBeam(p).poise + dir[0])))
        document.querySelector<HTMLElement>('.pm-slide')?.focus()
        return
      }
      const r = e.target.getBoundingClientRect()
      const near = [...root.querySelectorAll<HTMLElement>('button:not(:disabled),select,input')]
        .map((el) => {
          const b = el.getBoundingClientRect()
          const dx = b.x + b.width / 2 - r.x - r.width / 2,
            dy = b.y + b.height / 2 - r.y - r.height / 2
          return {
            el,
            ok: dx * dir[0] + dy * dir[1] > 1,
            score: Math.hypot(dx, dy) + Math.abs(dir[1] * dx + dir[0] * dy) * 1.6,
          }
        })
        .filter((v) => v.ok)
        .sort((a, b) => a.score - b.score)
      near[0]?.el.focus()
    })
  }
  return Object.freeze({
    view,
    enter,
    pause,
    mount,
    after,
    reject,
    select,
    confirm: () => null,
  })
}

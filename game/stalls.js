;(() => {
  'use strict'

  const dishes = [
    ['鸡蛋焖饭', { meals: 1, egg: 1 }, 16, '蛋黄埋在饭底，摊主递过一把短柄勺。'],
    ['海带豆干烩饭', { meals: 1, veg: 1 }, 20, '汤汁沿着饭粒渗下去，吃到最后一勺还有海带。'],
    ['萝卜蛋花汤', { veg: 1, egg: 1 }, 12, '勺子一动，蛋花从萝卜底下浮上来。'],
    ['双蛋煎饭', { meals: 1, egg: 2 }, 22, '两个蛋，一个煎脆，一个拌在饭里。'],
    ['海带萝卜汤', { veg: 1 }, 9, '锅底只剩细丝，汤却是滚的。'],
    ['苹果杂粮粥', { meals: 1, fruit: 1 }, 14, '苹果煮得发透，铁勺磕在碗边。'],
  ]
  const routes = [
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
  const map = new Map()
  routes.forEach(([, , stops], i) => stops.forEach(([z]) => map.set(z, i)))
  const stamp = (day, z) => String(100 * day + z)
  const keyNames = { meals: '米饭', egg: '鸡蛋', veg: '海带萝卜', fruit: '苹果' }
  const number = (n) => Number.isSafeInteger(n) && n >= 0
  const round = (n) => Math.ceil(n / 5) * 5
  const ticket = (s, z, d) => (W.day(s) === d && s.stalls?.day === d ? s.stalls.sales[z] || [0, 0, 0] : [0, 0, 0])
  function route(s, index, d) {
    const [name, menu, stops] = routes[index]
    const forecast = W.forecast(s, d)
    const network = Shangnanze.network(W.zones, forecast.storm)
    let last = 0
    return stops.map(([z, spot, time, duration, shift, covered], i) => {
      const id = stamp(d, z)
      const rnd = W.seedAt(s.seed, 936141 + d * 197 + z, 'stalls.stock', d, z)
      const market = Market.signal(s, z, d)
      const run = i ? network[stops[i - 1][0]][z].min + 15 : 0
      const delayed = [4, 12, 16].includes(z)
      const extra = delayed ? (forecast.storm ? 35 : (rnd % 5) * 5) : market.rate > 0 ? 10 : 0
      const first = Math.max(round(last + run), time + extra + 5 * (((rnd >>> 5) % 7) - 3))
      const finish = Math.min(1425, first + duration + ((rnd >>> 11) % 4) * 5)
      last = finish
      const dish = menu[(rnd >>> 16) % menu.length]
      const [food, recipe, minutes, text] = dishes[dish]
      const gate = Winter.kitchen(s, z, d)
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
  function quote(s, point) {
    const { z, d, start, end, closed, recipe, minutes, count } = point
    const today = W.day(s)
    const distance = s.loc === z ? { min: 0, fee: 0 } : W.road(s, s.loc, z)
    const now = today === d ? W.minute(s) : 0
    const eta = now + (today === d ? distance.min : 0)
    const [hot, take, pour] = ticket(s, z, d)
    const half = (hot * (recipe.meals || 0) + take) % 2
    const source = { ...s, loc: z }
    const stock = {}
    const unit = {}
    for (const k of Object.keys(keyNames)) {
      const q = k === 'meals' ? Supply.shop(source, k) : Supply.quote(s, k, Pantry.pick[k].price, z)
      unit[k] = k === 'meals' ? q.price / 2 : q.price
      stock[k] = k === 'meals' ? q.stock * 2 + half : q.stock
    }
    const needed = Object.entries(recipe)
    const cost = needed.reduce((sum, [k, n]) => sum + n * unit[k], 0)
    const portions = Math.min(count - hot, ...needed.map(([k, n]) => Math.floor(stock[k] / n)))
    const discount = !!(s.items.cup || s.items.flask)
    const price = Math.max(7, Math.round(cost * 0.75) + 2) + (discount ? 0 : 2) + point.surcharge
    const paused = closed || (!point.claimed ? '' : '今天的热食票用过了。')
    const timing = (t) =>
      d !== today || now < start ? '还没到站。' : now >= end ? '已收摊。' : now + t > end ? '来不及做完了。' : ''
    const missing = needed.find(([k, n]) => stock[k] < n)
    const shortage = hot >= count ? '这一锅卖完了。' : missing ? '缺' + keyNames[missing[0]] + '。' : ''
    const reason = paused || timing(minutes) || shortage
    const left = Math.min(2 - take, stock.meals)
    const packReason = closed || timing(5) || (take >= 2 ? '拆卖限两盒。' : !left ? '本地便当已售空。' : '')
    const flaskReason =
      paused ||
      timing(8) ||
      (!s.items.flask
        ? '得自带保温壶。'
        : s.flask?.sips
          ? '先喝完壶里的水。'
          : pour
            ? '今天续过壶了。'
            : !stock.fruit
              ? '苹果用完了。'
              : '')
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
      pourPrice: unit.fruit + 2 + point.surcharge,
    }
  }
  const local = (s) =>
    quote(
      s,
      route(s, map.get(s.loc), W.day(s)).find((p) => p.z === s.loc)
    )
  function board(s, d = W.day(s)) {
    if (!number(d) || d < 1 || d > 100) return []
    return routes
      .flatMap((_, i) => route(s, i, d))
      .map((p) => quote(s, p))
      .sort((a, b) => a.start - b.start || a.z - b.z)
  }
  function next(s, d) {
    return board(s, d)
      .filter((p) => p.reachable)
      .sort((a, b) => {
        const cost = (p) => Math.max(p.eta, p.start) + p.min * 0.6 + p.fee
        return cost(a) - cost(b)
      })
  }
  function hint(s, d = W.day(s)) {
    const p = next(s, d)[0]
    return p
      ? W.zones[p.z][0] + ' · ' + p.spot + '，' + W.hm(p.start) + '–' + W.hm(p.end) + '，' + p.food + '。'
      : ''
  }
  function valid(s) {
    const v = s.stalls
    if (v === undefined) return true
    if (
      !v ||
      !number(v.day) ||
      !v.day ||
      v.day > W.day(s) ||
      !v.sales ||
      typeof v.sales !== 'object' ||
      Array.isArray(v.sales) ||
      !Object.keys(v.sales).length
    )
      return false
    return Object.entries(v.sales).every(([key, a]) => {
      const z = Number(key)
      if (String(z) !== key || !map.has(z) || !Array.isArray(a) || a.length !== 3 || !a.every(number))
        return false
      const [hot, take, pour] = a
      const p = route(s, map.get(z), v.day).find((p) => p.z === z)
      if (p.closed || (!hot && !take && !pour) || hot > p.count || take > 2 || pour > 1) return false
      if (p.limited && (hot + pour > 1 || (hot + pour && v.day === W.day(s) && !p.claimed))) return false
      const day = (v.day - 1) * W.D
      const sales = s.l.entries.filter(
        (e) => e.at >= day + p.start * 60 && e.at < day + p.end * 60 && e.amount < 0
      )
      return [p.food, '拆售便当', '热苹果水'].every(
        (name, i) => sales.filter((e) => e.label === p.name + ' · ' + name).length === a[i]
      )
    })
  }
  function act(s, a, b, api) {
    const { assert, counter, advance, note, eat } = api
    assert(s.mode === 'city' && !s.loaded && !s.shift && !s.bench && !s.journey, '先把手上的事办完。')
    const p = local(s)
    const { z } = p
    assert(
      ['hot', 'half', 'flask'].includes(a) && (b === p.id || (number(b) && String(b) === p.id)),
      '这辆车已经换站了。'
    )
    const pack = a === 'half',
      drink = a === 'flask'
    const reason = pack ? p.packReason : drink ? p.flaskReason : p.reason
    assert(!reason, reason)
    const item = pack ? '拆售便当' : drink ? '热苹果水' : p.food
    const minutes = pack ? 5 : drink ? 8 : p.minutes
    const cost = pack ? p.unitPrice : drink ? p.pourPrice : p.price
    const goods = pack ? { meals: 1 } : drink ? { fruit: 1 } : p.recipe
    s.inside = null
    if (!pack) Winter.serve(s)
    counter(s, p.name + ' · ' + item, cost)
    for (const [k, n] of Object.entries(goods)) {
      const qty = k === 'meals' ? Math.ceil((n - p.half) / 2) : n
      if (qty) Supply.remove(s, k, z, qty, 'sold')
    }
    if (s.stalls?.day !== p.d) s.stalls = { day: p.d, sales: {} }
    const counts = (s.stalls.sales[z] ??= [0, 0, 0])
    counts[pack ? 1 : drink ? 2 : 0]++
    advance(s, minutes)
    if (s.failure || s.mode !== 'city') return
    if (pack) Pantry.add(s, 1, 'local')
    else if (drink) s.flask = { sips: 2, filled: s.t, apple: true }
    else eat(s, p.food)
    note(
      s,
      p.name + ' · ' + item,
      pack
        ? '撕掉外层纸套，里面两盒都有独立封口。' + Pantry.tag(s) + '。'
        : drink
          ? '拧紧壶盖。外套口袋里多了一点温度。'
          : p.text
    )
  }
  const lantern =
    '<svg class="s-lamp" viewBox="0 0 18 30" shape-rendering="crispEdges" aria-hidden="true">' +
    '<path fill="#1a1321" d="M8 0h2v5h4v2h2v3h1v10h-2v2h-2v2H5v-2H3v-2H1V10h1V7h2V5h4Z"/>' +
    '<path fill="#bc4630" d="M5 7h8v2h2v10h-2v2H5v-2H3V9h2zM7 24h4v2h-1v4H8v-4H7z"/>' +
    '<path fill="#f9803e" d="M4 9h9v10H4z"/><path fill="#ffd078" d="M6 8h5v12H6zM4 12h9v1H4zm0 4h9v1H4zM6 5h5v1H6zm0 17h5v1H6z"/>' +
    '<path fill="#fff3c7" d="M6 10h2v5H6zM6 16h2v2H6z"/></svg>'
  const r = (x, y, w, h, c) => '<path fill="' + c + '" d="M' + x + ' ' + y + 'h' + w + 'v' + h + 'H' + x + 'z"/>'
  const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  function cart(p) {
    const navy = '#101829',
      steel = '#647f91',
      paper = '#ffebbf',
      red = '#c04a34',
      amber = '#ffb44b'
    const glass = many(
      9,
      (i) =>
        r(4 + i * 14, 12 - ((i * 5) % 11), 13, 39, '#203347') +
        many(4, (j) =>
          r(
            6 + i * 14 + (j % 2) * 5,
            13 - ((i * 5) % 11) + Math.floor(j / 2) * 6,
            3,
            4,
            (i + j * 3) % 5 ? '#344e61' : '#b88b62'
          )
        )
    )
    const wheel = (x) =>
      r(x + 2, 47, 8, 12, navy) +
      r(x, 49, 12, 8, navy) +
      r(x + 2, 50, 8, 6, steel) +
      r(x + 4, 51, 4, 4, navy) +
      r(x + 3, 50, 4, 1, paper)
    const steam = many(
      3,
      (i) =>
        '<g class="s-steam" style="--delay:-' +
        i * 0.61 +
        's">' +
        r(86 + i * 4, 28 - i, 2, 5, paper) +
        r(87 + i * 4, 25 - i, 2, 3, paper) +
        '</g>'
    )
    const food = p.recipe.fruit ? '#d44d38' : p.recipe.veg ? '#4d8966' : '#e99238'
    const art =
      r(0, 0, 132, 64, '#355064') +
      glass +
      r(0, 36, 132, 1, '#93acbe') +
      r(0, 42, 132, 22, '#4d6371') +
      r(0, 53, 132, 11, '#8095a1') +
      r(12, 54, 109, 4, '#384b59') +
      r(0, 60, 46, 1, '#c9dfdf') +
      r(85, 61, 42, 1, '#adc9d7') +
      r(11, 28, 8, 13, navy) +
      r(15, 20, 10, 25, navy) +
      r(20, 15, 33, 37, navy) +
      r(26, 9, 82, 43, navy) +
      r(22, 17, 25, 32, '#c17c3f') +
      r(15, 31, 12, 17, '#b76d3a') +
      r(17, 23, 4, 22, amber) +
      r(21, 19, 22, 27, '#ffb955') +
      r(24, 18, 17, 15, navy) +
      r(26, 20, 13, 11, '#346580') +
      r(27, 21, 4, 8, '#679caa') +
      r(35, 21, 3, 2, '#91bfca') +
      r(15, 36, 5, 5, paper) +
      r(36, 34, 6, 2, '#8e4432') +
      r(22, 41, 19, 3, red) +
      r(14, 45, 9, 3, navy) +
      r(47, 15, 59, 33, red) +
      r(48, 14, 57, 23, '#86392a') +
      r(50, 16, 53, 19, '#ffc472') +
      many(3, (i) => r(51 + i * 18, 19, 15, 12, amber) + r(52 + i * 18, 20, 10, 3, '#ffdd91')) +
      r(52, 30, 12, 4, navy) +
      r(54, 28, 5, 3, paper) +
      r(60, 26, 3, 6, food) +
      r(69, 19, 10, 10, navy) +
      r(67, 17, 13, 6, paper) +
      r(66, 20, 15, 2, red) +
      r(72, 23, 7, 5, '#b36b46') +
      r(73, 23, 6, 4, '#e9ac70') +
      r(77, 24, 1, 2, navy) +
      r(68, 28, 11, 7, '#266674') +
      r(69, 29, 3, 6, paper) +
      r(77, 30, 4, 3, '#598e95') +
      r(80, 31, 5, 2, '#b36b46') +
      r(82, 23, 2, 10, navy) +
      r(85, 28, 16, 7, navy) +
      r(86, 29, 14, 5, steel) +
      r(87, 30, 3, 4, paper) +
      r(84, 27, 18, 2, navy) +
      r(85, 27, 16, 1, paper) +
      r(46, 35, 62, 3, paper) +
      r(49, 38, 56, 2, '#7f2f32') +
      r(50, 42, 25, 2, amber) +
      r(50, 45, 13, 1, '#ef8e4b') +
      r(79, 41, 24, 4, '#9d3028') +
      many(6, (i) => r(80 + i * 4, 42, 2, 2, paper)) +
      wheel(23) +
      wheel(87) +
      r(27, 6, 84, 7, navy) +
      r(29, 7, 80, 2, '#d8e6ee') +
      r(29, 9, 80, 2, '#879aa8') +
      many(
        10,
        (i) =>
          r(45 + 6 * i, 12, 6, 5, i % 2 ? '#b64038' : paper) + r(46 + 6 * i, 17, 4, 1, i % 2 ? red : '#dfa071')
      ) +
      r(112, 31, 12, 23, navy) +
      r(113, 32, 10, 19, red) +
      r(114, 33, 8, 17, paper) +
      r(116, 35, 4, 2, red) +
      r(117, 37, 2, 4, red) +
      r(115, 42, 6, 2, red) +
      r(116, 46, 4, 2, navy) +
      steam +
      many(20, (i) => r((i * 41) % 132, (i * 31) % 54, 1, 1, '#eaf5f8'))
    return (
      '<svg class="s-van" viewBox="0 0 132 64" aria-hidden="true" shape-rendering="crispEdges">' + art + '</svg>'
    )
  }
  const preview = (s) => s.items.book || W.instrument(s, 'shop') >= 3 || W.instrument(s, 'info') >= 3
  const range = (p) => W.hm(p.start) + '–' + W.hm(p.end)
  const schedule = (s, p) =>
    W.minute(s) < p.start ? '开摊 ' + W.hm(p.start) : W.minute(s) >= p.end ? '已收摊' : '收摊 ' + W.hm(p.end)
  function link(s, { act }) {
    if (s.mode !== 'city' || s.loaded || s.journey || s.shift || s.bench) return ''
    const q = local(s)
    const selling = q.open || !q.packReason || !q.flaskReason
    const guide = preview(s)
    if (!selling && !guide && (q.closed || q.start > W.minute(s) + 90 || W.minute(s) >= q.start)) return ''
    const offer = q.open
      ? q.food
      : !q.packReason
        ? '单盒便当'
        : !q.flaskReason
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
  function view(s, { row, note, label, fee }) {
    const q = local(s)
    const selling = q.open || !q.packReason || !q.flaskReason
    const title =
      '<div class="s-street' +
      (selling ? ' trading' : '') +
      '">' +
      cart(q) +
      '<div class="s-marquee">' +
      lantern +
      '<b>' +
      q.name +
      '</b><small>' +
      q.shift +
      '</small></div></div>'
    const now = '<div class="s-place"><b>' + q.spot + '</b><span>' + range(q) + '</span></div>'
    const extra = q.limited ? ' · 热食共用一票' : ''
    const plate = q.open
      ? row(
          'stall:hot:' + q.id,
          q.food,
          q.minutes + ' 分 · 余 ' + q.stock + ' 碗' + (q.discount ? ' · 省餐具 ¥2' : '') + extra,
          fee(q.price),
          'cup'
        )
      : note(q.food + '　' + q.reason)
    const pack = q.packReason
      ? ''
      : row(
          'stall:half:' + q.id,
          '拆售一盒便当',
          '5 分钟 · ' + Pantry.tag(s) + ' · 余 ' + q.left + ' 盒',
          fee(q.unitPrice),
          'food'
        )
    const pour = q.flaskReason
      ? ''
      : row('stall:flask:' + q.id, '保温壶续热苹果水', '8 分钟 · 两杯' + extra, fee(q.pourPrice), 'cup')
    const suggestions = preview(s)
      ? next(s, W.day(s))
          .filter((p) => p.z !== s.loc)
          .slice(0, 2)
      : []
    const board = suggestions.length
      ? label(s.items.book ? '年鉴夹页 · 交班去处' : '附近还赶得上') +
        suggestions
          .map((p) =>
            row(
              'nav:area:' + p.z,
              W.zones[p.z][0] + ' · ' + p.food,
              range(p) + ' · 路上 ' + p.min + ' 分，路耗 ' + fee(p.fee),
              fee(p.price),
              'pin'
            )
          )
          .join('')
      : ''
    return '<section class="s-stalls">' + title + now + plate + pack + pour + board + '</section>'
  }
  globalThis.Stalls = Object.freeze({ board, local, hint, link, view, act, valid })
})()

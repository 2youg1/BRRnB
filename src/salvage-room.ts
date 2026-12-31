import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import { canvas, element, closest, type Send } from './room-elements.ts'
import { clock } from './calendar.ts'
import type { createSalvageArt } from './salvage-art'
import type { createSalvage } from './salvage'
import type { createResale } from './resale'
import type { Provisions } from './kitchen-state'
import type { State as BaseState, Trade, SalvageShift } from './resale-state'
import type { WorldEvent } from './state'
type State = BaseState & { history: WorldEvent[] }
type Rules = ReturnType<typeof createSalvage>
type Item = NonNullable<ReturnType<Rules['find']>>
type Box = [number, number, number, number]
type Hit = { id: string; cmd: string; title: string; b: Box; to: string }
type Rows = (string | [string, string?, number?])[]
type Held = {
  x: number
  y: number
  xx: number
  yy: number
  ptr: number
  obj: Hit
  moved: boolean
  patches: Set<number>
  collected: Set<number>
  value?: number
  target?: Hit
}
type Props = {
  scaleDial?: { x: number; y: number; k: number; offset: number }
  rail?: {
    x: number
    y: number
    width: number
    low: number
    high: number
    value: number
    price: boolean
    quote: ReturnType<Rules['prices']> | null
  }
  bag?: Box
  arrivals?: { id: string; ax: number; ay: number; size: number; damage: number }[]
  dirt?: { i: number; slot: Box }[]
  steady?: boolean
  unit: number
  snow: boolean
}
type Services = {
  Salvage: Rules
  SalvageArt: ReturnType<typeof createSalvageArt>
  Resale: ReturnType<typeof createResale>
  Provisions: Provisions
  htmlText(v: string): string
  W: { weather(s: State): { temp: number; sky: string; precip: number } }
}
const trade = (v?: SalvageShift) => (v?.receipt === undefined ? v : undefined)
export function createSalvageRoom(services: Services) {
  const R = services.Salvage,
    A = services.SalvageArt
  type Frame = ReturnType<typeof setup>
  function find(s: State, v?: SalvageShift) {
    const ref = trade(v)?.ref
    const q = ref && R.find(s, ref)
    if (!q) throw new Error('货架上找不到这件。')
    return q
  }
  function item(id: string) {
    const q = services.Provisions.item(id)
    if (!q) throw new Error('物品不在清单上。')
    return q
  }
  const ink = '#152035',
    cream = '#fff2c8',
    gold = '#ffd276',
    red = '#8a2826',
    mint = '#96f7d5',
    brown = '#683730',
    blue = '#88b8cb'
  const { min, max, round, abs, sin } = Math
  const cash = (n: number) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  const box = (x: number, y: number, w: number, h: number): Box => [x - w / 2, y - h / 2, w, h]
  const get = (k: string) => element(document, '.sl-' + k)
  const who = (s: State) => (s.loc === 4 ? '冯叔' : '纪姨')
  const wear = (q: { id: string; condition?: number } | null | undefined) =>
    q?.condition === undefined ? 0 : q.condition < 36 ? 3 : q.condition < 61 ? 2 : q.condition < 80 ? 1 : 0
  const offers = (s: State) => services.Resale.offers(s).filter((q) => q.zone === s.loc)
  const bounds = (n: number, b: number) => ((n % b) + b) % b
  const goods = (s: State, i = 0) => R.mine(s)[bounds(i, R.mine(s).length)]
  const speech = [
    '它是收来的，没标价。有回去倒水，它叫卖了两声。',
    '有个小伙要买这只鸭子。掏出一张纸，问能不能拿鹅换。',
    '走慢点。它刚会跟着秤砣点头。',
  ]
  let world: State,
    dispose: (() => void) | null,
    routeRef = '',
    offerIndex = 0,
    myIndex = 0,
    reply = '',
    last = '',
    count = 0,
    ask = 0,
    thread = -1,
    arrival = 0
  function pause() {
    dispose?.()
    dispose = null
  }
  function route(ref: string) {
    routeRef = ref
  }
  function enter(s: State) {
    pause()
    const rows = offers(s)
    const ref = routeRef || trade(s.salvageShift)?.ref || s.resale?.focus
    offerIndex = max(
      0,
      rows.findIndex((q) => q.key === ref)
    )
    myIndex = max(
      0,
      R.mine(s).findIndex((q) => q.id === ref)
    )
    routeRef = reply = last = ''
    ask = count = arrival = 0
    thread = -1
  }
  function view(s: State): VenuePage {
    world = s
    const v = s.salvageShift,
      w = services.W.weather(s)
    const close = v
      ? '<button class="sl-away" data-go="salvage:back">' + (v.receipt ? '再逛逛' : '收回物品') + '</button>'
      : '<button class="sl-away" data-go="nav:resale">全市挂牌</button>'
    return [
      R.title(s.loc),
      '<div class="sl-room"><canvas class="sl-scene" aria-hidden="true"></canvas><canvas class="sl-host" aria-hidden="true"></canvas><canvas class="sl-stage" aria-hidden="true"></canvas><canvas class="sl-fx" aria-hidden="true"></canvas><div class="sl-field"></div><div class="sl-head"><b>' +
        (s.loc === 4 ? '东站 · 夜秤' : '红砖里 · 旧货摊') +
        '</b>　' +
        clock(s.t) +
        '　' +
        w.sky +
        ' ' +
        w.temp +
        '℃　' +
        cash(s.l.cash) +
        '</div>' +
        close +
        '<output class="sl-say" aria-live="polite"></output></div>',
    ]
  }
  function select(s: State, a: string, b?: string) {
    last = a
    reply = ''
    if (a === 'rack') offerIndex += Number(b)
    if (a === 'lot') offerIndex = Number(b)
    if (a === 'lot' || a === 'rack' || a === 'seller') {
      const rows = offers(s)
      const q = rows[bounds(offerIndex, rows.length)]
      if (q)
        reply =
          a === 'seller'
            ? q.name + '　' + item(q.id).detail
            : q.vendor.name + '　' + q.story + '　' + (q.checked ? services.Resale.surface(q) : q.vendor.note)
    }
    if (a === 'pack') myIndex += Number(b)
    if (a === 'pocket') myIndex = Number(b)
    if (a === 'pocket' || a === 'pack') {
      const q = goods(s, myIndex)
      if (q)
        reply =
          q.reason ||
          (!('repair' in q)
            ? '扳手和钳子撞在一起，瓶底的油还剩半寸。'
            : q.name + ' · ' + services.Resale.surface(q) + '。' + item(q.id).detail)
    }
    if (a === 'ask') ask = Number(b)
    if (a === 'thread') thread = Number(b)
    if (a === 'duck') reply = who(s) + '　' + speech[count++ % speech.length]
    if (a === 'weigh') reply = who(s) + '　这鸭子我称了八年，秤准不准看它就行。'
    if (a === 'clerk' || a === 'previous') {
      const v = s.salvageShift
      const previous = s.resale?.shelves?.[s.loc]
      reply =
        who(s) +
        '　' +
        (v && a !== 'previous'
          ? clue(s)
          : previous
            ? previous.id === 'tool'
              ? '你那箱子刚摆上，鸭子就盯着那点机油了。'
              : '你那件' + item(previous.id).name + '还在。有人问能不能拿把椅子换。'
            : s.loc === 4
              ? '我弟跑夜车。为了接他那趟，工具箱几点来我都收。'
              : '墙上那口钟慢了五分钟。我给它拨快五分钟，它又慢五分钟。')
    }
    if (a === 'empty') reply = '包里没有能卖的旧物。锅碗、手套和旧电器都收。'
    if (a === 'cloth') reply = '把布拖过脏污，也可以点着锈斑擦。印记有时藏在背面。'
    if (a === 'pencil') reply = '顺着边看。把红铅笔挪到断痕上，或点断掉的地方。'
    if (a === 'paper')
      reply = trade(s.salvageShift)?.money
        ? '接货的包已经打开了，把东西交过去才结账。'
        : trade(s.salvageShift)?.seal
          ? '对好品名和钱数，放到铜盘里。'
          : '对好品名和钱数，印章在旁边。'
    if (a === 'stock') reply = '卷帘门上只挂了空钩。这批没人来这边摆。'
    if (a === 'stand') reply = '一杆秤，两头看。拨游砣，让表针回到中线。'
    if (a === 'anchor') reply = '先拿住左边的断头，再接到右侧同纹的孔眼。'
  }
  function after(old: State, s: State, args: WorldCommand) {
    const cmd = args[0],
      a = roomText(args[1])
    arrival = ['part', 'scoop'].includes(a)
      ? (trade(s.salvageShift)?.pan ?? 0) ^ (trade(old.salvageShift)?.pan ?? 0)
      : 0
    last = a
    reply = ''
    thread = -1
    if (cmd === 'resale') {
      reply = s.history.at(-1)?.text || ''
      return
    }
    const v = s.salvageShift
    if (!v) {
      ask = 0
      if (!old.salvageShift?.receipt)
        reply =
          trade(old.salvageShift)?.ref === 'tool'
            ? '扳手躺回原来的油印里。搭扣合上，咔。'
            : '货和钱各归各，已经验过的条也留着。'
      return
    }
    if (v.receipt !== undefined) return
    if (a === 'fetch') ask = 0
    if (a === 'pin') reply = who(s) + (v.clean === 7 ? '　认得这件，验货条还在。' : '　压平了。') + clue(s)
    if (a === 'circle') reply = who(s) + '　这道磕得不浅。往下还吧，看看我敢不敢点头。'
    if (a === 'bid' && v.bargain) reply = counter(s, v)
    if (a === 'wipe' && v.clean === 7)
      reply = who(s) + '　' + (v.ref === 'tool' ? '老厂的印，扳手和钳子是一套。整箱九十。' : clue(s))
    if (a === 'give') {
      ask = 0
      if (!v.receipt) {
        const q = find(s, v)
        reply = ('defect' in q && q.defect ? '验出' + q.defect + '。' : who(s) + '　条开好了。') + clue(s)
      }
    }
  }
  function reject(message: string) {
    const say = document.querySelector('.sl-say')
    if (!say) return false
    say.textContent = message
    say.classList.add('sl-error')
    if (!document.body.classList.contains('still'))
      say.animate(
        [
          { transform: 'translate(-50%,0)' },
          { transform: 'translate(-50%,-4px)' },
          { transform: 'translate(-50%,0)' },
        ],
        { duration: 210 }
      )
    return true
  }
  function counter(s: State, v: Trade) {
    const q = find(s, v)
    const { limit, buy } = R.prices(q, v)
    return (
      who(s) +
      '　' +
      (buy
        ? '卖家说，最低 ¥' +
          limit +
          '。' +
          (R.claimable(q) && !v.proof
            ? '找出磨断的边，我再跟他说。'
            : 'checked' in q && q.checked
              ? '这话我听得真切。'
              : '有验货条，差得多再谈。')
        : '我最多出 ¥' + limit + '。' + (v.clean === 7 ? '扣一成，剩下的你拿。' : '能看清牌子再加。'))
    )
  }
  function clue(s: State) {
    const v = s.salvageShift
    if (!v)
      return s.loc === 4
        ? '左边翻寄卖牌，右边翻自己的包。夜秤整箱收工具，白天也接修补。'
        : '八点开摊，六点散。寄卖牌在左边，带来的旧物放右边。'
    if (v.receipt !== undefined)
      return v.slip === 'tool'
        ? '九张十元收好了。工具箱提走后，空着的位置还留了一圈机油。'
        : v.slip === 'buy'
          ? '货已经收进包里。下回再用，留心磨损。'
          : v.slip === 'repair'
            ? '收好修补条。同一件只能修这一次。'
            : '一成手续费在单子上。净款收好，货留在摊上。'
    const q = find(s, v)
    const m = R.marks(s, q)
    if (!v.unpacked) return '解开搭扣。东西全摊开，少一件就得重新点。'
    if (!v.pinned) {
      if (v.pan !== m.all)
        return m.parts.length > 1
          ? '点件上秤，也能沿包横扫，一把拢到秤盘上。'
          : '把包里的东西放到秤盘上，拿错了就从秤盘上取回。'
      if (R.balanced(m, v)) return '表针回中了，压下秤闩留底。'
      return v.tick < m.total
        ? '秤盘沉。把下面的游砣往右推，让表针回到正中。'
        : '砣太远，往左收一点，表针回中就好。'
    }
    if (v.slip) {
      if (v.slip === 'repair' && v.fix !== 7) return '两边断口各有印。把同纹的线头接起来，别绞在一起。'
      if (!v.seal) return '金额、品名和去向都写在联上。认了就盖章。'
      if (!v.money) return '钱先放在铜盘里，交东西时再一起结清。'
      return v.slip === 'inspect'
        ? '把货交给师傅，收验货条时扣费。'
        : v.slip === 'repair'
          ? '递件复核，取回时扣修补费。'
          : v.slip === 'buy'
            ? '把寄卖货收进自己的包，货款同时交给卖家。'
            : '把东西交到摊主手边，钱才收进兜里。'
    }
    if (v.bargain) return counter(s, v)
    if (v.clean !== 7) {
      if (v.face !== m.face) return '这面没有印。把东西翻个面，看看背后。'
      return m.fabric ? '沿着缝线擦开洗标。' : '拿油布擦开锈迹，找找出厂号。'
    }
    if ('key' in q && !q.checked)
      return q.required ? '验过才能交货。验货费和货款分开。' : '这件可以不验。拆封不退，拿不准就先验一回。'
    if (R.claimable(q) && !v.proof)
      return v.face === m.face
        ? '用红笔圈出磨断的边，才好还价。着急也能照原价拿。'
        : '翻回有印那面，看看有没有磨断的边。'
    if (q.id === 'tool') return '这套齐了。工具连箱交出，手机排线坏了得请人修。'
    return 'key' in q
      ? v.proof
        ? '拨动开价杆往下还，留意摊主的脸色。'
        : '实测跟自报差得不多。看准再递价。'
      : q.offer
        ? '拨动开价杆向上谈。卖掉就交货，想留着可以问问收不收修。'
        : '这件不收。能补就补，不能补就收好。'
  }
  function setup(root: HTMLElement, s: State) {
    const width = root.clientWidth,
      height = root.clientHeight
    const narrow = width / height < 1.17
    const scale = narrow ? min(width / 356, height / 630) : min(width / 704, height / 406)
    const w = round(width / scale),
      h = round(height / scale)
    const large = document.body.classList.contains('large')
    const sz = max(14, min(24, scale * 10.3)) * (large ? 1.14 : 1)
    root.style.setProperty('--sl-text', min(width < 480 ? 16 : 24, sz) + 'px')
    const scene = CampPixel.create(canvas(document, '.sl-scene'), 342 + s.loc, w, h)
    const host = CampPixel.create(canvas(document, '.sl-host'), 138, w, h)
    const p = CampPixel.create(canvas(document, '.sl-stage'), 1846, w, h)
    const fx = CampPixel.create(canvas(document, '.sl-fx'), 781, w, h)
    const v = s.salvageShift,
      east = s.loc === 4
    const desk = round(h * (v ? (narrow ? 0.3 : 0.355) : narrow ? 0.407 : 0.54))
    const footer = h - max(27, (narrow ? 70 : height < 450 ? 46 : 39) / scale)
    const keeper = {
      x: w * (narrow ? 0.626 : 0.57),
      y: desk - 4,
      k: min((desk - 25) / 105, w * (narrow ? 0.00296 : 0.00236)),
      east,
    }
    const prev = s.resale?.shelves?.[s.loc]
    const field = get('field'),
      hits: Hit[] = []
    let html = ''
    function style([x, y, b, d]: Box) {
      return (
        'left:' +
        (100 * x) / w +
        '%;top:' +
        (100 * y) / h +
        '%;width:' +
        (100 * b) / w +
        '%;height:' +
        (100 * d) / h +
        '%;'
      )
    }
    function text(x: number, y: number, b: number, d: number, value: string | number, c = cream, k = 1, id = '') {
      if (value == null || value === '') return
      const letters = [...String(value)].reduce((n, ch) => n + (ch.charCodeAt(0) < 128 ? 0.54 : 1), 0)
      const size = min(sz * k, d * scale * 0.97, (scale * (b - 2)) / letters)
      html +=
        '<span class="sl-word ' +
        (id ? 'sl-' + id : '') +
        '" style="' +
        style(box(x, y, b, d)) +
        'font-size:' +
        size +
        'px;color:' +
        c +
        '">' +
        services.htmlText(String(value)) +
        '</span>'
    }
    function hit(id: string, go: string, title: string, b: Box, to = '') {
      const cmd = go.startsWith('@')
        ? 'salvageview:' + go.slice(1)
        : go.startsWith('/')
          ? go.slice(1)
          : 'salvage:' + go
      hits.push({ id, cmd, title, b, to })
      html +=
        '<button class="sl-object" style="' +
        style(b) +
        '" aria-label="' +
        services.htmlText(title) +
        '" data-sl="' +
        id +
        '" data-go="' +
        cmd +
        '"' +
        (to ? ' data-drag="' + to + '"' : '') +
        '></button>'
    }
    function tag(x: number, y: number, b: number, d: number, label: string, light = true) {
      A.sheet(p, x - b / 2, y - d / 2, b, d, light ? 'plain' : 'black')
      text(x, y, b - 3, d - 2, label, light ? ink : cream)
    }
    function button(
      id: string,
      go: string,
      label: string,
      b: Box,
      tone: 'teal' | 'red' | 'blue' | 'brass' = 'teal',
      title = ''
    ) {
      const [x, y, bw, bh] = b
      const colors = (
        {
          red: ['#a84030', '#ffa45d', '#5a2430'],
          teal: ['#1c6764', '#79bba3', '#153143'],
          blue: ['#33526b', '#90b6c9', '#142d42'],
          brass: ['#d49b50', '#ffe7a0', '#6e3829'],
        } as const
      )[tone]
      A.panel(p, x, y, bw, bh, colors[0], colors[1], colors[2])
      text(x + bw / 2, y + bh / 2, bw - 5, bh - 3, label, tone === 'brass' ? ink : cream, 1.08)
      hit(id, go, title || label, b)
    }
    function lines([x, y, b, d]: Box, rows: Rows, color = ink) {
      const step = d / rows.length
      rows.forEach((r, i) => {
        const [value, c, k] = Array.isArray(r) ? r : [r]
        text(x + b / 2, y + (i + 0.5) * step, b, step * 0.94, value, c || color, k || 1)
      })
    }
    const props: Props = { unit: 0, snow: false }
    const racks = v ? [] : offers(s),
      offer = bounds(offerIndex, racks.length)
    const duck: { x: number; y: number; k: number; perch?: boolean } = {
      x: w * 0.3,
      y: desk + 1,
      k: min((desk - 28) / 67, narrow ? 1.05 : 1.48),
    }
    const ctx = {
      ...props,
      host,
      racks,
      offer,
      chunk: Math.floor(offer / (narrow ? 2 : 4)),
      duck,
      s,
      v,
      w,
      h,
      n: narrow,
      narrow,
      scale,
      p,
      fx,
      hits,
      desk,
      footer,
      keeper,
      prev,
      text,
      hit,
      button,
      tag,
      lines,
    }
    A.store(scene, s, ctx)
    if (v && !narrow) duck.x = w * 0.299

    hit(
      'clerk',
      '@clerk',
      '和' + who(s) + '说话',
      box(keeper.x, keeper.y - keeper.k * 51, keeper.k * 88, keeper.k * 100)
    )
    if (!narrow) {
      const x = w * 0.392,
        y = desk * 0.507,
        b = w * 0.197,
        d = min(53, desk * 0.3)
      for (const dx of [-0.37, 0.37]) p.line(x + dx * b, 0, x + dx * b, y - d * 0.33, ink, 2, 3)
      A.sheet(p, x - b / 2, y - d / 2, b, d, 'black')
      lines(
        [x - b / 2 + 3, y - d / 2 + 2, b - 6, d - 4],
        [
          [east ? '站 前 夜 秤' : '红 砖 旧 物', gold, 1.22],
          east ? '工具全天 · 旧物 08–18' : '收货 · 修补 08–18',
        ],
        cream
      )
    }
    if (!v) lobby(ctx)
    else if (v.receipt || v.slip) contract(ctx)
    else if (!v.pinned) weigh(ctx)
    else bench(ctx)
    hit('duck', '@duck', '拨拨发条鸭', box(duck.x, duck.y - 18 * duck.k, 44 * duck.k, 38 * duck.k))
    field.innerHTML = html
    get('say').textContent = reply || clue(s)
    return ctx
  }
  function lobby(g: Frame) {
    const { s, w, h, n, p, hit, desk, footer, tag, button, text, lines } = g
    const rows = offers(s),
      q = rows[bounds(offerIndex, rows.length)]
    const own = goods(s, myIndex),
      items = R.mine(s)
    const base = n ? desk + h * 0.13 : desk + (footer - desk) * 0.75
    const k = n ? min(w * 0.00175, (base - desk + 41) / 146) : min(w * 0.0017, (base - desk + 53) / 146)
    const sx = w * (n ? 0.51 : 0.5)
    A.scale(p, sx, base, k)
    if (count % 2) Object.assign(g.duck, { x: sx, y: base - k * 144, k: min(g.duck.k, k * 1.47), perch: true })
    g.scaleDial = { x: sx, y: base, k, offset: (count % 2) * 4 }
    hit('weigh', '@weigh', '摸摸老秤', box(sx, base - k * 69, 179 * k, 145 * k))
    const y = n ? base + 18 : desk + 12,
      span = footer - y
    if (!n) {
      tag(sx, base + 16, w * 0.195, 20, who(s) + '的公平秤', false)
      text(sx, base + 35, w * 0.28, 17, '回收扣一成 · 整箱另计', gold, 0.92)
    } else {
      tag(w * 0.17, desk + 32, w * 0.3, 25, '寄卖挂牌', false)
      tag(w * 0.838, desk + 32, w * 0.3, 25, '收货修补', false)
      text(w * 0.838, desk + 61, w * 0.29, 24, '08–18 时', cream)
    }
    const bx = n ? w * 0.255 : w * 0.178,
      bw = n ? w * 0.455 : w * 0.288
    const ox = n ? w * 0.752 : w * 0.825,
      ow = n ? w * 0.421 : w * 0.259
    const arrows = (x: number, b: number, left: boolean, len: number, index: number) => {
      const z = left ? 'rack' : 'pack'
      const band = min(30, span * 0.173)
      const mid = footer - band * 0.5
      const a = b * (n ? 0.218 : 0.167)
      if (len > 1) {
        for (const d of [-1, 1])
          button(
            z + d,
            '@' + z + ':' + d,
            d < 0 ? '◀' : '▶',
            box(x + (d * (b - a)) / 2, mid, a, band),
            'blue',
            (d < 0 ? '上一件' : '下一件') + (left ? '寄卖' : '自己的旧物')
          )
      }
      text(
        x,
        mid,
        b - 2 * a - 2,
        band - 3,
        (left ? '寄卖 ' : '我的 ') + (len ? bounds(index, len) + 1 + ' / ' + len : '空'),
        cream
      )
    }
    const by = y + span * 0.25
    A.sheet(p, bx - bw / 2, y - 1, bw, span * 0.53, 'tag')
    const pic = min(bw * (n ? 0.55 : 0.48), span * 0.63)
    if (q) {
      A.product(p, q.id, bx - bw * 0.246, by, pic, 0, wear(q))
      lines(
        [bx - bw * 0.02, y + 2, bw * 0.5, span * 0.49],
        [
          [q.name, ink, 1.14],
          [q.gone ? '已售' : '挂牌 ¥' + q.asking, red, 1.1],
          q.checked ? '实测 ' + q.condition : '自报 ' + q.shown / 10 + ' 成',
          q.start + '–' + q.finish + ' 时',
        ],
        ink
      )
      text(
        bx,
        by + span * 0.346,
        bw,
        span * 0.143,
        q.vendor.name + (q.contacted ? ' · ' + q.where : ' · 信用 ' + q.vendor.score),
        cream
      )
      const go = q.contacted ? 'fetch:' + q.key : '/resale:contact:' + q.key
      const reason = q.reason || (q.contacted ? R.startIssue(s, q) : services.Resale.contact(s, q).reason)
      const label = q.contacted ? '取货上秤' : '联系 ' + services.Resale.contact(s, q).min + ' 分'
      button(
        'call',
        go,
        reason ? (q.gone ? '已售' : '问摊主') : label,
        box(bx, y + span * 0.733, bw * 0.93, span * 0.15),
        q.contacted ? 'teal' : 'red'
      )
      hit('seller', '@seller', '看看' + q.name + '的挂牌', [bx - bw * 0.5, y, bw, span * 0.625])
    } else {
      text(bx, by, bw, 27, '今天没寄卖', ink)
      hit('stock', '@stock', '看看空架子', box(bx, by, bw, span * 0.52))
    }
    arrows(bx, bw, true, rows.length, offerIndex)
    const bagh = span * 0.522
    A.rucksack(p, ox - ow * 0.5, y, ow, bagh, true, own?.id === 'tool')
    if (own) {
      const many = items.length > 1
      const primary = many ? ow * 0.41 : ow
      A.product(p, own.id, ox, y + bagh * 0.41, min(primary * (many ? 1.32 : 0.85), bagh * 1.19), 0, wear(own))
      if (many)
        for (const d of [-1, 1]) {
          if (d === -1 && items.length === 2) continue
          const index = bounds(myIndex + d, items.length)
          const item = items[index]
          const u = ox + ow * d * 0.337
          A.product(p, item.id, u, y + bagh * 0.456, min(ow * 0.275, bagh * 0.83), 0, wear(item))
          A.panel(p, u - ow * 0.105, y + bagh * 0.58, ow * 0.21, bagh * 0.18, '#82452c', '#bb885c', ink)
          p.line(u - ow * 0.093, y + bagh * 0.65, u + ow * 0.083, y + bagh * 0.65, cream, 1, 2)
          hit(
            'pocket' + d,
            '@pocket:' + index,
            '翻看' + item.name,
            box(u, y + bagh * 0.45, ow * 0.255, bagh * 0.72)
          )
        }
      const what = own.id === 'tool' ? '整箱 ¥90' : own.offer ? '挂 ¥' + own.offer : own.service ? '不收' : '可修'
      tag(ox, y + bagh, ow * 0.885, span * 0.14, own.name + ' · ' + what)
      hit(
        'own',
        'fetch:' + own.id,
        '取出' + own.name,
        [ox - primary * 0.5, y, primary, bagh + span * 0.1],
        'weigh'
      )
      button('fetch', 'fetch:' + own.id, '开包点件', box(ox, y + span * 0.733, ow * 0.94, span * 0.15))
    } else {
      text(ox, y + bagh * 0.5, ow - 22, 33, '空包', gold, 1.22)
      text(ox, y + span * 0.71, ow, span * 0.15, '收锅碗、冬衣、电器', cream)
      hit('empty', '@empty', '翻翻空包', [ox - ow * 0.5, y, ow, bagh])
    }
    arrows(ox, ow, false, items.length, myIndex)
  }
  function rail(g: Frame, price: boolean, q: Item, m: ReturnType<Rules['marks']>) {
    const { w, tag, p, n, v, hit, button, text, footer } = g
    if (!v || v.receipt !== undefined) return
    const offer = price ? R.prices(q, v) : null
    const low = offer ? offer.low : 0,
      high = offer ? offer.high : 25
    const t = offer ? ask || v.bargain || offer.tag : v.tick
    const x = w * (n ? 0.106 : 0.071),
      width = w * (n ? 0.79 : 0.627)
    const y = footer - (n ? 65 : 32)
    const step = high - low
    const by = n ? footer - 18 : y
    const bx = w * (n ? 0.745 : 0.871)
    const bw = w * (n ? 0.456 : 0.202),
      bh = n ? 35 : 36
    if (!price || q.id !== 'tool') {
      A.rail(p, x, y, width, step)
      for (const d of [-1, 1]) {
        const i = max(low, min(high, t + d))
        const b = box(x + (d < 0 ? -20 : width + 20), y, n ? 25 : 27, n ? 34 : 29)
        button(
          d === 1 ? 'up' : 'down',
          (price ? '@ask:' : 'slide:') + i,
          d === 1 ? '+' : '−',
          b,
          'blue',
          d === 1 ? '右拨一格' : '左拨一格'
        )
      }
      hit('rail', '@stand', price ? '开价滑杆，左右键调价' : '游砣，左右键调节', [x, y - 17, width, 34], 'rail')
      g.rail = { x, y, width, low, high, value: t, price, quote: offer }
      const label = price ? '开价 ¥' + t : '游砣 ' + t * m.unit + ' g'
      text(
        n ? w * 0.255 : x + width * 0.5,
        n ? by : y + 24,
        n ? w * 0.454 : 155,
        n ? 31 : 16,
        label,
        gold,
        n ? 1.1 : 1.04,
        'read'
      )
      if (!n) {
        text(x + 15, y + 22, 65, 17, price ? '¥' + low : '0 g', cream, 0.93)
        text(x + width - 22, y + 22, 68, 17, price ? '¥' + high : high * m.unit + ' g', cream, 0.93)
      }
    } else {
      tag(n ? w * 0.25 : w * 0.35, by, n ? w * 0.445 : w * 0.44, bh, '整箱净收 ¥90')
    }
    const action = price ? (q.id === 'tool' ? '整箱开条' : '递价 ¥' + t) : '压秤闩'
    button('pin', price ? 'bid:' + t : 'pin', action, box(bx, by, bw, bh), price ? 'red' : 'brass')
  }
  function weigh(g: Frame) {
    const { p, w, n, s, v, hit, desk, footer, tag, text, lines } = g
    if (!v || v.receipt !== undefined) return
    const q = find(s, v),
      m = R.marks(s, q)
    const y0 = desk + 9,
      bottom = footer - (n ? 96 : 65),
      h = bottom - y0
    const tall = n && h > 180
    const left = w * (n ? 0.27 : 0.235),
      bw = w * (n ? 0.465 : 0.37)
    const base = bottom - 6,
      x = w * (n ? 0.751 : 0.715)
    const k = min(w * (n ? 0.00245 : 0.00241), (base - desk - (n ? 41 : 23)) / 148)
    const oh = min(h * 0.73, bw * (tall ? 0.72 : 0.56))
    const oy = y0 + h * 0.45 - oh * 0.5
    A.rucksack(p, left - bw * 0.5, oy, bw, oh, v.unpacked, q.id === 'tool')
    g.bag = [left - bw * 0.5, oy, bw, oh]
    const offset = R.load(m, v) - v.tick
    A.scale(p, x, base, k)
    g.scaleDial = { x, y: base, k, offset }
    hit('tray', '@stand', '黄铜秤盘', box(x, base - k * 124, 179 * k, 34 * k))
    if (!v.unpacked) {
      hit('unpack', 'unpack', '解开搭扣', [left - bw * 0.5, oy, bw, oh], 'down')
      tag(left, oy + oh * 0.8, bw * 0.67, min(oh * 0.32, 24), '解开搭扣')
    } else {
      g.arrivals = []
      const partWidth = (bw - 16) / m.parts.length
      m.parts.forEach(([id, name], i) => {
        const inPan = v.pan & (1 << i)
        const zoom = min(oh * 0.95, partWidth * 0.97)
        const px = left + partWidth * (i - (m.parts.length - 1) * 0.5)
        const ax = x + min((161 * k) / m.parts.length, 78 * k) * (i - (m.parts.length - 1) * 0.5)
        const size = min(zoom, (149 * k) / m.parts.length, 78 * k)
        const ay =
          base - 141 * k - size * (['pliers', 'wrench', 'd33', 'stick', 'spoon'].includes(id) ? 0.134 : 0.232)
        if (inPan) {
          A.shadow(p, ax, base - k * 143, size * 0.44, 2)
          if ((last === 'part' || last === 'scoop') && arrival & (1 << i))
            g.arrivals?.push({ id, ax, ay, size, damage: wear(q) })
          else A.product(p, id, ax, ay, size, 0, wear(q))
          hit('take' + i, 'take:' + i, '拿回' + name, box(ax, ay, size, max(31, size * 0.72)), 'bag')
        } else {
          A.product(p, id, px, oy + oh * 0.39, zoom, 0, wear(q))
          hit('part' + i, 'part:' + i, '上秤 · ' + name, box(px, oy + oh * 0.47, partWidth, oh * 0.92), 'tray')
        }
        text(px, oy + oh * 0.75, partWidth - 2, oh * 0.206, inPan ? '已称' : name, inPan ? blue : cream)
      })
      A.rod(p, x - 91 * k, base - 143 * k, k * 182, 5)
      if (R.balanced(m, v)) g.steady = true
    }
    text(left, oy + oh + 13, bw + 12, 22, q.name + ' · ' + m.parts.length + ' 件', cream)
    if (n) {
      tag(x, y0 + 16, w * 0.425, 28, v.unpacked ? '一格 ' + m.unit + ' 克' : '秤盘', false)
      if (h > 188) text(left, y0 + 12, bw, 20, 'key' in q ? q.vendor.name : who(s) + ' 验收', gold)
    } else {
      const info = 'key' in q ? q.vendor.name + ' · ' + q.where : q.id === 'tool' ? '工具整套回收' : '修补或转卖'
      lines([left - bw * 0.5, oy + oh + 21, bw, max(16, bottom - oy - oh - 20)], [[info, gold, 0.88]])
    }
    rail(g, false, q, m)
  }
  function pencil(p: Pixels, x: number, y: number, w: number) {
    p.placed(x, y, w / 55, () => {
      p.line(-12, 13, 13, -13, ink, 9)
      p.line(-12, 13, 13, -13, red, 7)
      p.line(-14, 12, 10, -12, '#f97153', 3)
      p.line(9, -14, 13, -10, cream, 2)
      p.shape([-18, 19, -14, 10, -9, 15], gold)
      p.rect(-18, 17, 3, 3, red)
    })
  }
  function bench(g: Frame) {
    const { s, w, p, n, v, desk, footer, text, hit, lines, button, tag } = g
    if (!v || v.receipt !== undefined) return
    const q = find(s, v),
      m = R.marks(s, q)
    const top = desk + 10,
      h = footer - top - (n ? 92 : 59)
    const x = n ? 10 : w * 0.023
    const width = n ? w - 20 : w * 0.482,
      hh = n ? h * 0.528 : h
    const cx = x + width * 0.478,
      cy = top + hh * 0.467
    const size = min(width * 0.75, hh * 1.057)
    A.felt(p, x, top, width, hh)
    A.shadow(p, cx, cy + size * 0.32, size * 0.44, 8)
    A.product(p, q.id, cx, cy, size, v.face, wear(q))
    const expose = v.face === m.face && v.clean === 7 && R.claimable(q)
    if (v.face !== m.face || (v.clean === 7 && (!expose || v.proof)))
      hit('flip', 'flip', '翻面', box(cx, cy, size, size * 0.75))
    const cw = min(width * 0.184, 66)
    const a = x + cw * 0.67
    const b = top + hh * 0.47
    if (expose) {
      pencil(p, a, b, cw)
      text(a, b + cw * 0.417, cw + 5, 18, v.proof ? '已标记' : '红铅笔', gold)
      if (!v.proof) hit('pencil', '@pencil', '拿红笔圈断痕', box(a, b, cw, cw * 0.92), 'fault')
    } else if (v.clean !== 7) {
      A.product(p, 'd74', a, b, cw)
      text(a, b + cw * 0.417, cw + 5, 18, '油布', gold)
      hit('cloth', '@cloth', '拿油布擦印记', box(a, b, cw, cw * 0.92), 'grit')
    } else {
      text(a, b - 11, cw + 5, 18, m.fabric ? '洗标' : '厂印', gold)
      text(a, b + 10, cw + 5, 18, m.code, cream)
    }
    const flipX = x + width - cw * 0.67
    button('reverse', 'flip', '翻面', box(flipX, b, cw, min(31, hh * 0.36)), 'brass')
    text(
      cx,
      top + hh * 0.855,
      width * 0.72,
      hh * 0.208,
      (v.face ? '背面' : '正面') + ' · ' + m.grams + ' g',
      cream
    )
    if (expose) {
      const side = min(size * 0.245, 49)
      for (let i = 0; i < 3; i++) {
        const xx = cx + side * (i - 1),
          yy = cy + size * 0.038
        const broken = i === m.spot
        const edge = m.fabric ? '#c99767' : '#76a6bb'
        p.placed(xx, yy, side / 43, () => {
          p.rect(-22, -6, 44, 14, ink)
          p.rect(-22, -4, 44, 10, edge)
          p.rect(-22, -4, 44, 2, cream)
          if (m.fabric) for (let j = -18; j <= 18; j += 9) p.line(j, 4, j + 3, -3, brown, 2)
          else p.rect(-22, 3, 44, 2, '#37455d')
          if (broken) {
            p.shape([-10, -8, -3, -11, 0, -7, 9, -10, 5, -2, 9, 5, 3, 9, -9, 8, -5, 2], ink)
            p.path([-8, -6, -3, -1, -6, 5, -2, 9], '#f99439', 2)
            p.path([8, -7, 3, 1, 9, 5], cream, 2)
            for (const [u, d] of [
              [1, -13],
              [-7, 12],
              [11, -10],
            ] as const)
              p.rect(u, d, 3, 2, '#f89441')
            if (v.proof) {
              p.path([-3, -17, -16, -11, -18, 4, -9, 15, 5, 15, 18, 6, 14, -9, 5, -16, -9, -13], red, 5)
              p.path([-3, -17, -16, -11, -18, 4, -9, 15, 5, 15, 18, 6, 14, -9, 5, -16, -9, -13], '#ff7552', 2)
            }
          }
        })
        if (!v.proof)
          hit(
            'fault' + i,
            'circle:' + i,
            '圈出' + ['左', '中', '右'][i] + '段 · ' + (broken ? '裂口' : '浅痕'),
            box(xx, yy, side, side)
          )
      }
    } else if (v.face === m.face) {
      const side = min(size * 0.26, 42),
        plateW = side * 3
      const yy = cy
      A.panel(
        p,
        cx - plateW / 2,
        yy - side * 0.48,
        plateW,
        side,
        m.fabric ? '#d9c798' : '#bb9066',
        '#f6dc96',
        '#643f37',
        2
      )
      g.dirt = []
      for (let i = 0; i < 3; i++) {
        const xx = cx + side * (i - 1)
        const slot = box(xx, yy, side * 0.997, side)
        if (v.clean & (1 << i)) {
          text(xx, yy, side - 1, side * 0.78, [m.code[0], m.code.slice(1, 3), m.code[3]][i], brown, 1.33)
          if (i === 0 || i === 2) A.stud(p, xx + (i === 0 ? -1 : 1) * side * 0.366, yy - side * 0.31)
        } else {
          const colors = m.fabric
            ? ['#65523d', '#624d43', '#45333b', '#a67a51']
            : ['#9e3f2a', '#792b24', '#4b2630', '#c36534']
          for (let j = 0; j < 46; j++) {
            const dx = p.rand(round(side * 0.81)) - side * 0.4,
              dy = p.rand(round(side * 0.64)) - side * 0.33
            p.ellipse(xx + dx, yy + dy, p.rand(5) + 2, p.rand(4) + 2, p.pick(colors))
          }
          p.patch(
            xx - side * 0.43,
            yy - side * 0.4,
            side * 0.8,
            side * 0.8,
            ['#efaa4b', '#3d2228', '#d07945'],
            39,
            2,
            2
          )
          hit(
            'grit' + i,
            'wipe:' + i,
            '擦掉' + ['左', '中', '右'][i] + (m.fabric ? '侧灰尘' : '侧锈斑'),
            slot,
            'grit'
          )
          g.dirt.push({ i, slot })
        }
      }
    }
    const bx = n ? 10 : w * 0.532,
      bw = n ? w - 20 : w * 0.443,
      by = n ? top + hh + 8 : top,
      bh = n ? h - hh - 10 : h
    A.sheet(p, bx, by, bw, bh, 'black')
    const content: Rows =
      !('key' in q) && !('repair' in q)
        ? [
            ['车用工具箱 · 三件齐全', gold, 1.17],
            '扳手、钳子、机油',
            v.clean === 7 ? '出厂号 ' + m.code + ' · 印记吻合' : '厂印待核',
            '交出工具和箱子 · 不能取回',
          ]
        : 'key' in q
          ? [
              [q.name + '　挂牌 ¥' + q.asking, gold, 1.12],
              q.vendor.name + ' · 新品 ¥' + q.retail,
              q.checked
                ? '自报 ' + q.shown + '　实测 ' + q.condition
                : '自报 ' + q.shown / 10 + ' 成 · ' + q.where,
              q.checked ? services.Resale.report(q) : q.story,
              q.checked
                ? [q.defect || services.Resale.surface(q), q.defect ? '#ffae76' : mint]
                : q.required
                  ? '先验再买'
                  : '可不验 · 拆封不退',
            ]
          : [
              [q.name + '　回收上限 ¥' + q.offer, gold, 1.12],
              services.Resale.surface(q),
              services.Resale.report(q),
              q.service || '接修一次',
            ]
    if (v.bargain) content[content.length - 1] = ['摊主还价 ¥' + R.prices(q, v).limit, '#ffac76']
    const action = 'key' in q ? (q.checked ? '' : 'inspect') : !q.service ? 'repair' : ''
    const bh2 = action ? max(n ? 29 : 22, bh * 0.212) : 0
    lines([bx + 6, by + 3, bw - 12, bh - 7 - bh2], content, cream)
    if (action) {
      const fee = 'fee' in q ? q.fee : 'repair' in q ? q.repair : 0
      const label =
        (action === 'inspect' ? '拓印验货 ' : '修补 ') + '¥' + fee + ' · 还需 ' + R.left(v, action) + ' 分'
      button(
        'ticket',
        'ticket:' + action,
        label,
        box(bx + bw / 2, by + bh - bh2 * 0.5 - 3, bw * 0.94, bh2 - 2),
        'teal'
      )
    }
    if ('key' in q ? q.required && !q.checked : !q.offer) {
      tag(w * 0.5, footer - 29, w * 0.58, 31, 'key' in q ? '寄卖人要求先验货' : '只接修补，不回收', false)
    } else rail(g, true, q, m)
  }
  function mend(g: Frame, q: Item, x: number, y: number, width: number, height: number) {
    const { s, p, v, hit, text } = g
    if (!v || v.receipt !== undefined) return
    const m = R.marks(s, q)
    A.felt(p, x, y, width, height)
    const left = x + width * 0.164,
      right = x + width * 0.836
    A.product(p, q.id, x + width * 0.5, y + height * 0.53, min(height * 1.03, width * 0.59), 0, wear(q))
    text(x + width * 0.5, y + height * 0.104, width - 5, height * 0.17, m.fabric ? '补缝对线' : '配件对口', gold)
    const row = (i: number) => y + height * (i * 0.262 + 0.291)
    const d = min(width * 0.21, height * 0.234)
    for (let i = 0; i < 3; i++) {
      const j = R.coupling(m, i)
      const joined = v.fix & (1 << i)
      const c = ['#d3613f', '#62c7b0', '#ddb563'][i]
      if (joined) {
        p.line(left, row(i), right, row(j), ink, 5)
        p.line(left, row(i), right, row(j), c, 3)
      }
      for (const [x0, y0] of [
        [left, row(i)],
        [right, row(j)],
      ] as const) {
        A.panel(p, x0 - d * 0.5, y0 - d * 0.5, d, d, thread === i && x0 === left ? cream : ink, c, c)
        text(x0, y0, d * 0.9, d * 0.87, ['山', '川', '日'][i], thread === i && x0 === left ? red : c, 1.32)
        if (!joined) {
          const start = x0 === left
          hit(
            (start ? 'from' : 'to') + (start ? i : j),
            start ? '@thread:' + i : thread < 0 ? '@anchor' : 'mend:' + thread + j,
            (start ? '拿起' : '接上') + ['山', '川', '日'][i] + '纹',
            box(x0, y0, d, d),
            start ? 'to' : ''
          )
        }
      }
    }
  }
  function contract(g: Frame) {
    const { s, w, n, v, p, hit, text, button, lines, desk, footer } = g
    if (!v || !v.slip) return
    const paid = v.receipt !== undefined
    const q = paid ? { id: v.id, name: v.id === 'tool' ? '车用工具箱' : item(v.id).name } : find(s, v)
    const bill = R.bill(s)
    const label = {
      tool: '整箱回收',
      sell: '旧物回收',
      repair: '修补取件',
      buy: '寄卖交接',
      inspect: '验货委托',
    }[v.slip]
    const fixing = !paid && v.slip === 'repair' && v.fix !== 7
    const x = n ? 11 : w * 0.047,
      y = desk + 12,
      width = n ? w - 22 : w * 0.417
    const avail = footer - y
    const height = n ? avail * 0.486 : avail - 5
    const xx = n ? x : w * 0.5,
      yy = n ? y + height + 10 : y
    const bw = n ? width : w * 0.462,
      bh = n ? avail - height - 12 : height
    A.sheet(p, x, y, width, height, 'plain')
    for (let b = y + 6; b < y + height - 2; b += 7) {
      p.rect(x - 1, b, 3, 2, brown)
      p.rect(x + width - 3, b, 3, 2, brown)
    }
    const seal = paid || v.seal
    const data: Rows = [
      [label + '　' + (paid ? '客户联' : '核对联'), red, 1.18],
      [q.name + '　× 1', ink, 1.1],
      v.slip === 'sell'
        ? '成交 ¥' + v.price + '　手续费 ' + cash(bill.fee)
        : v.slip === 'tool'
          ? '箱、扳手、钳子、油 · 全部交出'
          : v.slip === 'inspect'
            ? '只付验货费，不含货款'
            : v.slip === 'repair'
              ? '每件只修一次'
              : q.id === 'd17'
                ? '储能箱空电交接'
                : paid
                  ? '已交付'
                  : 'checked' in q && q.checked
                    ? '凭验货条交接'
                    : '未验货 · 拆封不退',
      [(bill.receive ? '净收 ' : '实付 ') + cash(bill.net), red, 1.24],
      paid
        ? '已结清 · ' + clock(v.at)
        : bill.receive
          ? '交货即收现钞'
          : (bill.paper ? '现金 ' + cash(bill.paper) + ' ' : '') + (bill.scan ? '扫码 ' + cash(bill.scan) : ''),
      paid
        ? '账单已入册'
        : (v.slip === 'sell' && ['d17', 'd83'].includes(q.id) ? '电量一并交出' : '交件生效') +
          ' · 还需 ' +
          R.left(v, v.slip) +
          ' 分',
    ]
    lines([x + 7, y + 3, width - 15, height * 0.727], data)
    const sig = box(x + width * 0.71, y + height * 0.85, width * 0.49, height * 0.201)
    p.line(x + 11, y + height * 0.717, x + width - 12, y + height * 0.717, brown, 1, 3)
    if (seal) {
      A.panel(p, sig[0], sig[1], sig[2], sig[3], '#edba86', red, red)
      text(
        x + width * 0.71,
        y + height * 0.85,
        width * 0.46,
        height * 0.18,
        paid ? '钱货两清' : '享平 · 已核',
        red,
        1.13
      )
    } else {
      text(x + width * 0.71, y + height * 0.85, width * 0.46, height * 0.18, '盖章处', red, 1.15)
      hit('seal', '@paper', '交接联盖章处', sig)
    }
    if (!paid)
      button(
        'undo',
        'undo',
        '撤单',
        box(x + width * 0.222, y + height * 0.85, width * 0.32, height * 0.187),
        'blue'
      )
    if (fixing) return mend(g, find(s, v), xx, yy, bw, bh)
    const mid = xx + bw * 0.5
    if (paid) {
      A.rucksack(p, xx + bw * 0.101, yy + bh * 0.057, bw * 0.8, bh * 0.63, true, false)
      if (bill.receive) A.notes(p, mid, yy + bh * 0.395, min(124, bw * 0.5, bh * 0.91), v.slip === 'tool' ? 9 : 4)
      else A.product(p, q.id, mid, yy + bh * 0.33, min(bw * 0.764, bh * 0.84), 0, wear(R.find(s, q.id)))
      button('leave', 'leave', '收好离摊', box(mid, yy + bh * 0.861, bw * 0.65, bh * 0.224), 'teal')
      return
    }
    const ax = xx + bw * 0.29,
      dx = xx + bw * 0.756
    A.felt(p, xx, yy, bw, bh)
    const size = min(bh * 0.6, bw * 0.416)
    const baseline = yy + bh * 0.379
    if (v.money) {
      A.rucksack(p, ax - bw * 0.187, baseline - bh * 0.193, bw * 0.374, bh * 0.419, true, bill.receive)
      text(ax, baseline, bw * 0.33, bh * 0.24, bill.receive ? '摊主' : v.slip === 'buy' ? '我的包' : '师傅', gold)
      hit('handover', '@paper', '交货处', box(ax, baseline, bw * 0.38, bh * 0.52))
      A.product(p, q.id, dx, baseline, size, 0, wear(q))
      hit(
        'give',
        'give:' + v.ref,
        '交件结清 ' + cash(bill.net),
        box(dx, baseline, bw * 0.43, bh * 0.55),
        'handover'
      )
      text(dx, yy + bh * 0.702, bw * 0.462, bh * 0.15, '← 交件结清', gold, 1.1)
      A.notes(p, ax, yy + bh * 0.749, bw * 0.188, v.slip === 'tool' ? 9 : 2, !!bill.scan)
      text(mid, yy + bh * 0.886, bw * 0.91, bh * 0.177, '待交接 ' + cash(bill.net), cream)
    } else if (seal) {
      const sizeMoney = bill.scan ? min(bw * 0.212, bh * 0.4) : min(bw * 0.347, bh * 0.8)
      A.notes(p, ax, baseline, sizeMoney, v.slip === 'tool' ? 9 : 3, !!bill.scan)
      hit(
        'money',
        'money:' + bill.net,
        '钱放铜盘 ' + cash(bill.net),
        box(ax, baseline, bw * 0.418, bh * 0.54),
        'till'
      )
      for (const [f, c] of [
        [1, ink],
        [0.945, '#c18850'],
        [0.87, '#f3d788'],
        [0.8, '#68412e'],
        [0.73, '#985d38'],
      ] as const)
        p.ellipse(dx, baseline, bw * 0.183 * f, bh * 0.17 * f, c)
      text(dx, baseline, bw * 0.23, bh * 0.19, '铜盘', cream)
      hit('till', '@paper', '放钱的铜盘', box(dx, baseline, bw * 0.391, bh * 0.49))
      text(
        ax,
        yy + bh * 0.697,
        bw * 0.47,
        bh * 0.18,
        (bill.receive ? '点收 ' : bill.scan ? (bill.paper ? '合付 ' : '亮码 ') : '付现 ') + cash(bill.net),
        gold
      )
      text(mid, yy + bh * 0.876, bw * 0.9, bh * 0.17, '放盘暂存 · 交货时记账', cream)
    } else {
      A.product(p, q.id, ax, baseline, size, 0, wear(q))
      text(ax, yy + bh * 0.773, bw * 0.484, bh * 0.18, q.name, cream)
      A.stamp(p, dx, baseline, min(bw * 0.0064, bh * 0.009))
      text(dx, yy + bh * 0.773, bw * 0.36, bh * 0.18, '落章', gold, 1.18)
      hit(
        'stamp',
        'seal:' + bill.net,
        '核对盖章 ' + cash(bill.net),
        box(dx, yy + bh * 0.467, bw * 0.375, bh * 0.782),
        'seal'
      )
    }
  }
  function mount(same: boolean, still: boolean, _clock: VenueClock, fire: Send) {
    pause()
    const node = document.querySelector<HTMLElement>('.sl-room')
    if (!node) return
    const root = node
    const scope = new AbortController(),
      { signal } = scope
    const s = world
    const motion = !still && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const began = performance.now()
    let g: Frame,
      lastSize = '',
      held: Held | null = null,
      skip = false,
      frame = 0,
      lastDraw = -100,
      look = 0
    const elem = (id: string) => root.querySelector<HTMLElement>('[data-sl="' + id + '"]')
    const point = (e: PointerEvent) => {
      const b = root.getBoundingClientRect()
      return [((e.clientX - b.left) / b.width) * g.w, ((e.clientY - b.top) / b.height) * g.h]
    }
    function paint() {
      if (!g || !root.isConnected || signal.aborted) return
      const { w, h, fx, host, scaleDial, duck, rail: r, v } = g
      const t = motion ? performance.now() - began : 0
      let mood = trade(v)?.bargain
        ? 'sour'
        : last === 'duck' || v?.receipt || g.steady || last === 'lot'
          ? 'happy'
          : ''
      if (r?.price && r.quote && (held?.obj.to === 'rail' || last === 'ask')) {
        const proposed = held?.value ?? r.value
        const { limit, buy } = r.quote
        mood = (buy ? proposed < limit : proposed > limit) ? 'sour' : proposed === limit ? 'happy' : ''
      }
      host.ctx.clearRect(0, 0, w, h)
      fx.ctx.clearRect(0, 0, w, h)
      if (g.snow) {
        for (let i = 0; i < 48; i++) {
          const x = w * 0.26 + ((i * 41 + sin(i + t / 452) * 4) % (w * 0.45))
          const y = ((t * (0.016 + (i % 4) * 0.004) + i * 32) % (g.desk * 0.76)) + g.desk * 0.07
          fx.rect(x, y, 1 + (i % 2), 1 + (i % 2), '#f6ffffbb')
        }
      }
      A.owner(host, g, t, mood, look, reply !== '' && t < 1100)
      const hop = motion && last === 'duck' && t < 280 ? sin((t / 280) * Math.PI) * 17 : 0
      A.duck(duck.perch ? fx : host, duck.x, duck.y - hop, duck.k, t, last === 'duck' || held?.obj.to === 'rail')
      const value = held?.value ?? r?.value ?? 0
      if (scaleDial) {
        const { x, y, k, offset } = scaleDial
        const wobble =
          motion && t < 650 && ['part', 'take', 'scoop', 'slide', 'duck'].includes(last)
            ? Math.exp(-t / 215) * sin(t / 41) * 4
            : 0
        const diff = offset + (r ? r.value - value : 0)
        A.needle(fx, x, y, k, diff + wobble)
        if (g.arrivals?.length) {
          const lift = motion && t < 460 ? abs(Math.cos(t / 54)) * Math.exp(-t / 120) * 13 : 0
          for (const { id, ax, ay, size, damage } of g.arrivals) A.product(fx, id, ax, ay - lift, size, 0, damage)
          A.rod(fx, x - 91 * k, y - 143 * k, k * 182, 5)
        }
      }
      if (r) {
        const pos = r.x + (r.width * (value - r.low)) / (r.high - r.low)
        A.poise(fx, pos, r.y, r.price)
        if (held?.obj.to === 'rail') {
          get('read').textContent = r.price ? '开价 ¥' + value : '游砣 ' + value * g.unit + ' g'
        }
      }
      if (!held?.moved) return
      const { obj: o, xx: x, yy: y } = held
      if (o.to === 'rail') return
      if (o.to === 'grit') {
        for (const part of g.dirt || []) if (held.patches.has(part.i)) fx.rect(...part.slot, '#ffdf937d')
        A.product(fx, 'd74', x, y, 49)
        return
      }
      if (o.to === 'tray' && held.collected.size > 1) {
        const m = R.marks(s, find(s, v))
        const { collected } = held
        Array.from(collected).forEach((i, j) =>
          A.product(fx, m.parts[i][0], x + (j - 0.5 * (collected.size - 1)) * 39, y - 6, 53)
        )
        return
      }
      if (o.to === 'fault') return pencil(fx, x + 15, y - 15, 55)
      if (o.to === 'to') {
        fx.line(held.x, held.y, x, y, gold, 3)
        return
      }
      if (o.to === 'down') {
        fx.line(held.x, held.y, x, y, gold, 3)
        A.stud(fx, x, y)
        return
      }
      const id = o.id.startsWith('lot')
        ? g.racks[Number(o.cmd.split(':')[2])].id
        : o.id === 'give'
          ? find(s, v).id
          : o.id === 'own'
            ? goods(s, myIndex)?.id
            : o.id.startsWith('part') || o.id.startsWith('take')
              ? R.marks(s, find(s, v)).parts[Number(o.id.at(-1))][0]
              : ''
      if (id) {
        A.shadow(fx, x, y + 21, 29)
        A.product(fx, id, x, y - 4, 74)
      } else if (o.id === 'stamp') A.stamp(fx, x, y - 12, 1.24)
      else if (o.id === 'money') A.notes(fx, x, y, 55, v?.slip === 'tool' ? 9 : 3, !!R.bill(s).scan)
    }
    function idle() {
      if (!g) return
      if (held) skip = true
      held = null
      root.querySelectorAll('.sl-drag,.sl-aim').forEach((el) => el.classList.remove('sl-drag', 'sl-aim'))
      if (g.rail)
        get('read').textContent = g.rail.price ? '开价 ¥' + g.rail.value : '游砣 ' + g.rail.value * g.unit + ' g'
      paint()
    }
    function render(force = false) {
      const k = root.clientWidth + 'x' + root.clientHeight
      if (signal.aborted || !root.isConnected || !root.clientWidth || (!force && k === lastSize)) return
      const focus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.sl : undefined
      lastSize = k
      idle()
      g = setup(root, s)
      if (g.rail && !g.rail.price) g.unit = R.marks(s, find(s, g.v)).unit
      g.snow = services.W.weather(s).precip > 0
      paint()
      if (focus) elem(focus)?.focus({ preventScroll: true })
    }
    function animate(t: number) {
      if (signal.aborted || !root.isConnected) return
      if (!document.hidden && !root.closest('[inert]') && t - lastDraw >= 66) {
        lastDraw = t
        paint()
      }
      frame = requestAnimationFrame(animate)
    }
    function update(e: PointerEvent) {
      if (!g || root.closest('[inert]')) return
      const [x, y] = point(e)
      if (motion) look = round(max(-2, min(2, ((x - g.keeper.x) / g.w) * 6)))
      if (!held || held.ptr !== e.pointerId) return
      const { obj: o } = held
      const oldX = held.xx,
        oldY = held.yy
      held.xx = x
      held.yy = y
      if (o.to === 'rail' && g.rail) {
        const r = g.rail
        held.value = max(r.low, min(r.high, round(r.low + ((x - r.x) * (r.high - r.low)) / r.width)))
        held.moved = true
      }
      if (o.to === 'grit' || o.to === 'tray') {
        const steps = max(1, round(Math.hypot(x - oldX, y - oldY) / 6))
        for (let i = 0; i <= steps; i++) {
          const ox = oldX + ((x - oldX) * i) / steps,
            oy = oldY + ((y - oldY) * i) / steps
          if (o.to === 'tray') {
            for (const {
              id,
              b: [a, b, dx, dy],
            } of g.hits) {
              if (
                /^part\d$/.test(id) &&
                ox > a + dx * 0.22 &&
                ox < a + dx * 0.78 &&
                oy > b + dy * 0.18 &&
                oy < b + dy * 0.82
              )
                held.collected.add(Number(id.at(-1)))
            }
            continue
          }
          for (const {
            i: index,
            slot: [a, b, dx, dy],
          } of g.dirt || []) {
            if (ox > a - 2 && ox < a + dx + 2 && oy > b - 6 && oy < b + dy + 6) held.patches.add(index)
          }
        }
      }
      if (!held.moved && Math.hypot(x - held.x, y - held.y) * g.scale < 6) return
      held.moved = true
      const target = g.hits.find(({ id, b: [a, b, dx, dy] }) => {
        if (o.to === 'to' ? !/^to\d$/.test(id) : o.to === 'fault' ? !/^fault\d$/.test(id) : id !== o.to)
          return false
        if (o.to === 'tray') return x > a - 12 && x < a + dx + 12 && y > b - 69 && y < b + dy + 14
        if (o.to === 'fault') return x >= a && x < a + dx && y > b - 10 && y < b + dy + 10
        return x > a - 6 && x < a + dx + 6 && y > b - 8 && y < b + dy + 8
      })
      if (held.target !== target) {
        if (held.target) elem(held.target.id)?.classList.remove('sl-aim')
        if (target) elem(target.id)?.classList.add('sl-aim')
        held.target = target
      }
      paint()
    }
    function start(e: PointerEvent) {
      const source = closest(e.target, '[data-sl]')
      if (!source || !e.isPrimary || e.button !== 0 || held) return
      skip = false
      const obj = g.hits.find((o) => o.id === source.dataset.sl)
      if (!obj?.to) return
      const [x, y] = point(e)
      held = {
        x,
        y,
        xx: x,
        yy: y,
        ptr: e.pointerId,
        obj,
        moved: false,
        patches: new Set(),
        collected: new Set(obj.to === 'tray' ? [Number(obj.id.at(-1))] : []),
      }
      source.setPointerCapture(e.pointerId)
      source.classList.add('sl-drag')
      update(e)
    }
    function finish(e: PointerEvent) {
      if (!held || held.ptr !== e.pointerId) return
      update(e)
      const { moved, obj: o, value, target, patches, collected, xx: x, yy: y } = held
      idle()
      skip = moved
      if (!moved || x < 0 || y < 0 || x >= g.w || y >= g.h) return
      if (o.to === 'rail' && g.rail) {
        if (abs(y - g.rail.y) > 45 || value === g.rail.value) return
        fire(g.rail.price ? 'salvageview:ask:' + value : 'salvage:slide:' + value)
      } else if (o.to === 'grit' && patches.size) fire('salvage:wipe:' + Array.from(patches).join(''))
      else if (o.to === 'fault' && target) fire(target.cmd)
      else if (o.to === 'tray' && target && collected.size > 1)
        fire('salvage:scoop:' + Array.from(collected).join(''))
      else if (o.to === 'to' && target) fire('salvage:mend:' + o.id.at(-1) + target.id.at(-1))
      else if (
        o.to === 'bag' &&
        g.bag &&
        x >= g.bag[0] - 4 &&
        y >= g.bag[1] - 4 &&
        x <= g.bag[0] + g.bag[2] + 4 &&
        y <= g.bag[1] + g.bag[3] + 4
      )
        fire(o.cmd)
      else if ((o.to === 'down' && y > o.b[1] + o.b[3] * 0.5) || target) fire(o.cmd)
      else reject(o.to === 'grit' ? '布上没沾到锈。翻到有印的那面。' : '没放稳，东西还在原处。')
    }
    function keys(e: KeyboardEvent) {
      if (!g?.rail || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || held || root.closest('[inert]'))
        return
      const r = g.rail
      const tick = e.shiftKey ? 5 : 1
      const next = {
        ArrowLeft: max(r.low, r.value - tick),
        ArrowRight: min(r.high, r.value + tick),
        Home: r.low,
        End: r.high,
      }[e.key]
      if (next === undefined) return
      e.preventDefault()
      if (next < r.low || next > r.high || next === r.value) return
      fire((r.price ? 'salvageview:ask:' : 'salvage:slide:') + next)
      elem('rail')?.focus({ preventScroll: true })
    }
    render()
    const image = CampPixel.image(s.loc)
    if (!image.naturalWidth) image.addEventListener('load', () => render(true), { once: true, signal })
    const resize = new ResizeObserver(() => render())
    resize.observe(root)
    root.addEventListener('pointerdown', start, { signal })
    root.addEventListener('pointermove', update, { signal })
    root.addEventListener('pointerup', finish, { signal })
    root.addEventListener('pointercancel', idle, { signal })
    root.addEventListener('lostpointercapture', idle, { signal })
    root.addEventListener(
      'click',
      (e) => {
        if (e.detail && skip) {
          e.preventDefault()
          e.stopImmediatePropagation()
          skip = false
        }
      },
      { capture: true, signal }
    )
    for (const key of ['blur', 'pagehide']) window.addEventListener(key, idle, { signal })
    for (const key of ['visibilitychange', 'freeze']) document.addEventListener(key, idle, { signal })
    document.addEventListener('keydown', keys, { signal })
    if (motion) {
      frame = requestAnimationFrame(animate)
      if (same && ['fetch', 'pin', 'flip', 'give', 'seal', 'unpack'].includes(last))
        get('stage').animate([{ opacity: 0.76 }, { opacity: 1 }], { duration: 160, easing: 'steps(6)' })
    }
    dispose = () => {
      scope.abort()
      resize.disconnect()
      cancelAnimationFrame(frame)
      held = null
    }
  }
  return Object.freeze({
    view,
    route,
    enter,
    select,
    after,
    reject,
    pause,
    mount,
    confirm: () => null,
  })
}

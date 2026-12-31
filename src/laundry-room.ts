import type { VenuePage, VenueClock } from './venue-views'
import type { WorldCommand } from './commands'
import * as time from './calendar.ts'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import { canvas, element, closest, type Send } from './room-elements.ts'
import { LaundryArt as A } from './laundry-art.ts'
import type { BenchApi } from './laundry-bench'
import type { LaundryApi, LaundryShift, LaundryMachine } from './laundry'
import type { FabricsApi } from './fabrics'
import type { WorldEvent } from './state'
import type { Weather } from './climate'
type State = Parameters<LaundryApi['ticket']>[0]
type Shop = LaundryApi['shops'][number]
type Ticket = NonNullable<ReturnType<LaundryApi['ticket']>>
type Stub = Ticket & { at: number; shop: Shop }
type Job = ReturnType<LaundryApi['replay']>
type Ui = {
  act: (id: string, text: string, cls: string, more: string) => string
  cash: (cents: number) => string
}
type Tools = {
  drip?: boolean
  picks: number[]
  brush: number
  measure: string
  dial: number
  heat: number
  soap: number
  speed: number
  dryer: string
  held: boolean
  lift: boolean
  ask: string
  slip?: number
  tag?: number
  touch?: number
}
type Last = { job: Job; q: Ticket | null; m: LaundryMachine | null; action: string; value: string }
type Animate = (p: Pixels, time: number, dt: number) => void
export type Grid = { x: number; y: number; size: number; cell: number; mid: number; cy: number }
export type Drag = {
  id: number
  el: HTMLElement
  key: string
  x: number
  y: number
  x0: number
  y0: number
  dx: number
  dy: number
  moved?: boolean
  rubs?: string
}
export type Scene = {
  s: State
  ui: Ui
  site: { name: string; keeper: string }
  order?: LaundryShift
  q: Ticket | null
  job: Job
  m: LaundryMachine | null
  home: boolean
  role: number
  shop?: Shop
  east: boolean
  weather: Weather
  day: boolean
  dusk: boolean
  closed: string
  tools: Tools
  motion: string
  last: Last | null
  compact?: boolean
}
export type Frame = Scene & {
  p: Pixels
  w: number
  h: number
  top: number
  base: number
  compact: boolean
  u: number
  pad: number
  dh: number
  note: (x: number, y: number, width: number, text: string, cls?: string) => void
  hot: (
    id: string,
    x: number,
    y: number,
    width: number,
    height: number,
    text?: string,
    label?: string,
    cls?: string,
    disabled?: boolean,
    more?: string
  ) => void
  tell: (msg: string, cls?: string) => void
  live: (fn: Animate) => void
  drag: Drag | null
  over: HTMLElement | null
  paint?: (t: number, dt: number) => void
  socks?: { width: number; count: number }
  net?: number[]
  origin?: number
  grid?: Grid
  mat?: { x: number; y: number; rw: number; rh: number }
  drum?: { cx: number; cy: number; r: number; hole: number }
  heat?: (x: number) => number
  soap?: (x: number) => number
}
type Dependencies = {
  Laundry: LaundryApi
  LaundryBench: BenchApi
  Commute: { quick(s: State): { name: string } }
  Fabrics: Pick<FabricsApi, 'coat'>
  W: {
    weather(s: State): Weather
    forecast(s: State): { washClosed: boolean }
    zones: readonly (readonly [string, ...unknown[]])[]
  }
}
export function createLaundryRoom(deps: Dependencies) {
  const { Laundry, LaundryBench } = deps
  const { shops, labels, jobs, programs } = Laundry
  const talk: Record<number, string[]> = {
    11: [
      '昨儿有人问快洗能不能再快点。我说可以，以后吃面先卷袖子。',
      '纸屑得干着粘。上个月有人的报销单，跟袖子抱得比谁都紧。',
      '绳上那只袜子？去年冬天来占座的。早班车都换三趟了，它还在。',
      '快洗联只管早班签到。给整件工装盖章，还得去旁边量衣长。',
    ],
    2: [
      '被单挂出去能看见河。要是看不见，八成是楼上那家也洗了。',
      '墙上两道横线？一道算水，一道算手。我写的那道，老板娘不认。',
      '门口的灯两秒一闪。有人说像在求救。我说对，昨天又丢了一只袜子。',
      '别拿手里的票去隔壁点酒。上次有人照着票，硬调出一杯柔顺剂。',
    ],
    4: [
      '柜台钟跟东站对过表。慢两分钟的是烘干机，谁劝也没用。',
      '夜车到站，旧床单先下车，换了新的再走。它们比我去的地方多。',
      '昨儿有个人拿取衣号去排检票。好在他那趟车也晚点。',
      '窗外卖鱼的灯牌，鱼尾亮起来，先来取烘好的。抢修那天大家都盯着看。',
    ],
  }
  const remote = { name: '劳务洗衣代收点', keeper: '值班员' }
  const park = { name: '南湾早班洗护', keeper: '陈师傅' }
  const shopAt = (s: State) => shops[s.loc] || (s.loc === 11 ? park : remote)
  const { ink, metal, white, sun } = A
  const self = (s: State) => s.laundryShift?.job === 'self'
  const state = (s: State) => (s.laundryShift?.job === 'self' ? Laundry.machine(s, s.laundryShift) : null)
  const local = 'laundryview:'
  const cmd = 'laundry:'
  const money = (q: { fee: number }) => (q.fee ? '¥' + q.fee : '洗衣券')
  const short = { sock: '配袜', iron: '熨平', fold: '叠被' }
  const remoteTalk = [
    '夜里也收。最后一趟车叫早班还是末班？夜班表上两样都印着。',
    '袖夹别夹在饭票上。上回老胡朝食堂跑，一路还纳闷怎么这么香。',
    '再摸摸口袋。上次有人把钥匙一起送走，跟我在这儿坐到天亮。',
    '哪排柜门关不严？最下头。叠再好也架不住手在里面。',
  ]
  const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
  let scene: Scene,
    stop: (() => void) | null,
    page: string,
    position: number,
    item: string,
    line: number,
    tip: string,
    motion: string,
    last: Last | null,
    tools: Tools,
    entered: number,
    lastFocus: string
  function reset() {
    tools = {
      picks: [],
      brush: -1,
      measure: '',
      dial: 0,
      heat: 20,
      soap: 0,
      speed: 800,
      dryer: 'low',
      held: false,
      lift: false,
      ask: '',
    }
  }
  function enter() {
    page = 'home'
    reset()
    last = null
    motion = tip = lastFocus = item = ''
    position = line = 0
    entered = performance.now()
  }
  function speech(v: Frame) {
    const { s, site, shop } = v
    if (v.closed) return tip || v.closed
    if (tip) return tip
    if (page === 'chat') return site.keeper + '　' + (talk[s.loc] || remoteTalk)[line % 4]
    if (!shop)
      return (
        site.keeper +
        '　' +
        (s.loc === 11 ? '袖口用快洗筐，整件挂在衣架上。' : '整件外套挂上来，量过衣长再开机。')
      )
    const bill = jobs.map((k) => Laundry.paid(s, k)).filter((v) => !!v)
    return (
      site.keeper +
      '　' +
      (bill.length
        ? '今天交了 ' + bill.length + ' 件，一共 ¥' + bill.reduce((n, r) => n + r.amount / 100, 0) + '。'
        : s.odor
          ? '垫布入筐。想接短工？拿织物或熨斗。'
          : v.east
            ? '筐给旅客，短工看袜子、熨斗和被单。'
            : '自助用筐。短工看桌上三件。')
    )
  }
  function board(v: Frame) {
    const { p, w, top, base, compact: c, s, hot, live, shop } = v
    const mid = w * 0.51
    v.tell(speech(v), v.closed ? 'lw-error' : '')
    const dh = base - top
    if (v.closed) {
      const cy = top * 0.72
      A.paper(p, mid - w * 0.26, cy - 27, w * 0.52, 54)
      v.note(
        mid,
        cy,
        w * 0.5,
        s.loc === 4 && deps.W.forecast(s).washClosed ? '水 管 抢 修' : '今 日 歇 业',
        'lw-writing lw-title'
      )
      A.duck(p, mid, top + dh * 0.33, Math.min(65, w * 0.15))
      return
    }
    const px = w * (v.east ? (c ? 0.267 : 0.365) : c ? 0.755 : 0.655),
      py = top - (c ? 13 : 10)
    const duckW = Math.max(26, Math.min(50, w * 0.068))
    live((b, t, dt) => {
      const jump = motion === 'duck' && dt < 0.6 ? Math.sin((dt / 0.6) * Math.PI) * 9 : 0
      A.duck(b, px, py - jump, duckW)
      if (jump)
        for (let j = 0; j < 4; j++) {
          const dx = px - 7 - 13 * j * dt,
            dy = py - 45 * dt - j * 4
          A.circle(b, dx, dy, 2 + j, '#d8fff287')
          b.rect(dx - 1, dy - 1, 2, 1, white)
        }
    })
    hot(
      local + 'chat',
      mid,
      top * 0.72,
      w * (c ? 0.31 : 0.2),
      top * 0.52,
      '',
      v.site.keeper + ' · 聊聊',
      'lw-person'
    )
    hot(local + 'duck', px, py, duckW + 11, duckW + 12, '', '捏捏小黄鸭', 'lw-person')
    if (shop) {
      const x = w * (c ? 0.906 : 0.877),
        y = top - (c ? 17 : 9),
        width = Math.min(105, w * 0.145),
        height = width * 0.56
      A.board(p, x - width / 2, y - height * 0.45, width, height, '#632e32')
      p.rect(x - width * 0.42, y - height * 0.42, 3, height * 0.93, '#dd9262')
      p.rect(x + width * 0.33, y - height * 0.45, 3, height * 0.98, '#e3a567')
      p.line(x - width * 0.31, y + height * 0.28, x + width * 0.26, y + height * 0.28, sun)
      hot(local + 'book', x, y, Math.max(48, width), Math.max(45, height), '失物夹', '翻失物夹', 'lw-gilded')
    }
    const size = Math.min(dh * 1.35, w * (c ? 0.39 : 0.263))
    const bx = w * (c ? 0.244 : 0.17),
      by = c ? top + dh * (shop ? 0.47 : 0.694) : base - 20
    A.basket(p, bx, by - 4, size, true, v.east ? 4 : 0)
    const available = Laundry.services(s)
    const first = available[0]
    hot(
      local + 'counter',
      bx,
      by - size * 0.32,
      size + 7,
      size * 0.64,
      shop ? '自助洗护' : v.s.loc === 11 ? '袖口快洗' : '送洗外套',
      '看看洗衣筐',
      'lw-anchor lw-primary'
    )
    if (!c && first) v.note(bx, by + 10, size, first.name + '　' + money(first), 'lw-plain')
    hot(
      local + 'counter',
      w * (v.east ? 0.856 : 0.157),
      top * 0.611,
      w * (v.east ? 0.245 : 0.294),
      top * 0.324,
      '',
      shop ? '打开自助筒' : '取周转筐',
      'lw-person'
    )
    if (!shop) {
      const x = w * 0.72,
        sz = Math.min(w * (c ? 0.369 : 0.24), dh * 0.93)
      const height = sz * 1.022
      const uniform = available.find((k) => k.key === 'uniform')
      A.coat(p, x, by - height * 0.544, sz * 0.85, 6, 'uniform')
      hot(
        local + 'counter:uniform',
        x,
        by - height * 0.5,
        w * 0.36,
        height,
        uniform ? '量衣长' : '已洗好',
        '送洗劳务外套',
        'lw-anchor',
        !uniform
      )
      if (c && first) v.note(bx, by + 16, w * 0.413, money(first), 'lw-plain')
      if (uniform) v.note(x, by + (c ? 16 : 10), w * 0.421, uniform.min + ' 分钟', 'lw-plain')
      return
    }
    for (let i = 0; i < 3; i++) {
      const job = jobs[i],
        q = Laundry.ticket(s, job),
        paid = Laundry.paid(s, job)
      if (!q) continue
      const x = w * (c ? [0.74, 0.265, 0.735][i] : [0.43, 0.647, 0.866][i])
      const bottom = c ? (i ? base - 5 : by) : base - 19
      const span = Math.min((c ? dh * 0.55 : dh) * 0.96, w * (c ? 0.34 : 0.177))
      const y = bottom - span * 0.48
      if (paid) A.parcel(p, x, y + span * 0.24, span * 0.85, 6)
      else if (job === 'iron') {
        p.path(
          [
            x + span * 0.37,
            y,
            x + span * 0.39,
            y - span * 0.18,
            x + span * 0.18,
            y - span * 0.28,
            x + span * 0.28,
            y - span * 0.34,
            x + span * 0.44,
            y - span * 0.29,
          ],
          ink,
          3
        )
        A.fabric(p, x - span * 0.43, y + span * 0.12, span * 0.84, span * 0.18, 0)
        live((b, t) => A.iron(b, x, y, span * 0.83, t))
      } else if (q.job === 'sock') {
        const cy = y - span * 0.36
        p.line(x - span * 0.43, cy, x + span * 0.43, cy, ink, 3)
        p.line(x - span * 0.43, cy, x + span * 0.43, cy, metal[3])
        for (const side of [-1, 1]) {
          const xx = x + side * span * 0.223
          A.sock(p, xx, y - span * 0.075, span * 0.421, side < 0 ? q.top[0] : q.bottom[1])
          A.board(p, xx + span * 0.04, cy - 3, 5, 9, '#e7934d', 1)
        }
      } else {
        A.linen(p, x, y + span * 0.255, span * 0.94, 2, 3)
        A.quilt(p, x, y, span * 0.42, span * 0.44, q.number)
      }
      hot(
        local + 'job:' + job,
        x,
        bottom - span * 0.447,
        span * 1.08,
        span * 0.894,
        (c ? short[job] : labels[job]) + (paid ? '　已交' : '　¥' + q.wage),
        q.name + ' · ' + short[job],
        'lw-anchor' + (paid ? ' lw-settled' : '')
      )
      if (!c) v.note(x, bottom + 10, span * 1.3, q.guest, 'lw-plain')
    }
  }
  function sample(v: Frame, key: string, x: number, y: number, size: number) {
    const { p, m, s } = v
    if (key === 'van') {
      A.fabric(p, x - size * 0.52, y - size * 0.29, size * 1.04, size * 0.68, 0)
      for (let j = 0; j < 4; j++) {
        const a = x - size * 0.41 + j * size * 0.27
        p.ellipse(a, y - size * 0.28, size * 0.13, size * 0.14, ink)
        p.ellipse(a, y - size * 0.28, size * 0.115, size * 0.12, A.paints[0][3])
        p.ellipse(a, y - size * 0.28, size * 0.068, size * 0.07, ink)
        p.ellipse(a, y - size * 0.28, size * 0.042, size * 0.046, '#53777b')
        p.rect(a - 3, y - size * 0.18, 5, size * 0.54, A.paints[0][1])
      }
    } else if (['bed', 'curtain'].includes(key)) A.linen(p, x, y + size * 0.36, size, key === 'bed' ? 3 : 4, 4)
    else if (key === 'iron') A.iron(p, x, y, size)
    else if (key === 'fold' && v.q) A.quilt(p, x, y, size, size * 0.81, v.q.number)
    else if (key === 'sock' && v.q?.job === 'sock')
      for (const i of [-1, 1]) A.sock(p, x + i * size * 0.234, y, size * 0.463, v.q.top[i + 1])
    else if (key === 'duck') A.duck(p, x, y, size * 0.83)
    else
      A.coat(
        p,
        x,
        y,
        size * 0.815,
        key === 'uniform' ? 6 : 4,
        m ? m.key : key === 'worn' ? deps.Fabrics.coat(s).id : key
      )
  }
  function archive(s: State) {
    const tags = new Map<string, Stub>()
    for (const r of s.l.entries) {
      if (r.kind !== 'wage' || !/^laundry\/[24]\/\d+\/(iron|fold|sock)$/.test(r.id)) continue
      const [, loc, , job] = r.id.split('/')
      const q = Laundry.ticket({ ...s, t: r.at, loc: +loc }, job)
      if (q) tags.set(q.lost, { ...q, at: r.at, shop: shops[+loc] })
    }
    return [...tags.values()].reverse()
  }
  function quote(v: Frame) {
    const { p, w, top, base, compact: c, s, hot, note, q } = v
    const book = page === 'book',
      job = page === 'job'
    const stubs = book ? archive(s) : []
    const choices = book || job ? [] : Laundry.services(s)
    const sizeOfList = book ? stubs.length : job ? 1 : choices.length
    const i = item
      ? Math.max(
          0,
          choices.findIndex((k) => k.key === item)
        )
      : Math.min(sizeOfList - 1, position)
    const selected = choices[i],
      stub = stubs[i]
    const duration = selected?.min
    if (job && !q) return
    const why = book
      ? ''
      : job
        ? Laundry.issue(s, q)
        : selected
          ? Laundry.serviceIssue(s, selected)
          : '外套刚洗过，今天不用取筐。'
    const dh = base - top
    const x = w * (c ? 0.5 : 0.285),
      y = top + dh * (c ? 0.208 : 0.48)
    const size = Math.min(w * (c ? 0.48 : 0.32), dh * (c ? 0.36 : 0.82))
    if (book) {
      v.q = stub ?? null
      A.board(p, w * 0.04, top + 9, w * 0.92, dh - 15, '#6e3432')
      if (!c) A.paper(p, w * 0.055, top + 22, w * 0.43, dh - 40)
    }
    sample(v, job && q ? q.job : book ? stub?.job || 'duck' : selected?.key || 'duck', x, y, size)
    const px = w * (c ? 0.5 : 0.73),
      py = top + dh * (c ? 0.625 : 0.425)
    const pw = Math.min(w * (c ? 0.89 : 0.42), 317),
      ph = dh * (c ? 0.36 : 0.47)
    let title, detail, subtitle
    if (book) {
      title = stub?.lost || '第零页 · 一只不会游泳的鸭子'
      subtitle = stub ? stub.shop.name + '　' + stub.guest : '认领人写着“洗衣机”'
      detail = stub?.tale || '它刚上岸，嘴里吐的全是泡。交件时从袋子里翻到的零碎，记在后面。'
      v.tell(
        stub ? time.when(stub.at) + '　' + String(i + 1) + ' / ' + sizeOfList : '交件后，记得翻翻这本失物夹。'
      )
    } else if (job && q) {
      const paid = Laundry.paid(s, q.job)
      title = q.name + '　' + (paid ? '已结 ¥' + paid.amount / 100 : '工钱 ¥' + q.wage)
      detail = q.guest + '　' + q.request
      subtitle = '最快 ' + q.min + ' 分钟　一次过检另加 ¥2'
      v.tell(why || '登记 5 分钟，交件 4 分钟。' + time.clock(Laundry.closing(s)) + ' 前交完才结。')
    } else {
      title = selected ? selected.name + '　' + money(selected) : '交接柜空着'
      detail = selected?.condition || '取件夹放回去了。'
      subtitle = selected
        ? '最快 ' +
          duration +
          ' 分钟' +
          (selected.queue ? '　含排队 ' + selected.queue + ' 分钟' : '　取筐用 1 分钟')
        : ''
      if (selected?.wash) detail += '　' + [selected.wash, selected.dry].map((k) => programs[k ?? '']).join('、')
      v.tell(
        why ||
          (selected?.wash === 'fine'
            ? '自己喷净多用 4 分钟，少付 ¥4。'
            : selected?.key === 'cuff'
              ? '06:30 开机，08:10 收最后一件。'
              : v.shop
                ? '潮帘、湿寝具和有味的厢垫都收。'
                : '整件送洗，领回后管两天。')
      )
    }
    A.paper(p, px - pw / 2, py - ph / 2, pw, ph)
    note(
      px,
      py,
      pw * 0.94,
      '<b>' + title + '</b><span>' + subtitle + '</span><span>' + detail + '</span>',
      'lw-writing lw-copy'
    )
    if (sizeOfList > 1)
      for (const d of [-1, 1]) {
        const xx = x + d * (c ? w * 0.39 : w * 0.202)
        hot(
          local + 'turnpage:' + ((i + sizeOfList + d) % sizeOfList),
          xx,
          y,
          44 * v.u,
          46 * v.u,
          d < 0 ? '◀' : '▶',
          book ? '翻页' + d : '换衣物' + d,
          'lw-brass'
        )
      }
    if (!book && !why && (selected || q))
      hot(
        cmd + (job && q ? 'take:' + q.job : 'use:' + selected.key),
        px,
        base - 28 * v.u,
        Math.min(pw * 0.68, w * 0.61),
        42 * v.u,
        job ? '领布夹 · 开工' : '取' + (selected.key === 'cuff' ? '袖夹' : '洗衣筐') + ' · 1 分钟',
        '',
        'lw-key'
      )
    if (!book && sizeOfList > 1) note(x, top + dh * (c ? 0.127 : 0.92), 90, i + 1 + ' / ' + sizeOfList, 'lw-tag')
  }
  function view(s: State, ui: Ui): VenuePage {
    const site = shopAt(s)
    const order = s.laundryShift
    const q = order
      ? self(s)
        ? null
        : Laundry.ticket(s, order.job)
      : page === 'job'
        ? Laundry.ticket(s, item)
        : null
    const job = q && order ? Laundry.replay(order, q) : null
    const m = state(s)
    const hour = (s.t / time.H) % 24
    const home = !order && ['home', 'chat'].includes(page)
    const role = q ? 3 + ((q.number + jobs.indexOf(q.job)) % 5) : s.loc === 2 ? 0 : s.loc === 4 ? 1 : 2
    scene = {
      s,
      ui,
      site,
      order,
      q,
      job,
      m,
      home,
      role,
      shop: shops[s.loc],
      east: s.loc === 4,
      weather: deps.W.weather(s),
      day: hour >= 7 && hour < 16,
      dusk: hour >= 16 && hour < 18,
      closed: Laundry.gate(s),
      tools,
      motion,
      last,
    }
    return [
      site.name,
      '<div class="lw-room' +
        (scene.closed ? ' lw-shut' : '') +
        '"><canvas aria-hidden="true"></canvas><div class="lw-objects"></div></div>',
    ]
  }
  function select(s: State, a: string, b: string) {
    motion = a
    tip = ''
    last = null
    if (['home', 'counter', 'job', 'book'].includes(a)) {
      page = a
      position = 0
      item = b || ''
    } else if (a === 'chat') {
      if (page === a) line = (line + 1) % 4
      page = 'chat'
    } else if (a === 'turnpage') {
      position = +b
      item = ''
    } else if (a === 'number') {
      tools.tag = ((tools.tag ?? -1) + 1) % (scene.compact ? 2 : 5)
      tip =
        '到站夹　0' +
        (5 + tools.tag) +
        ' 号，' +
        [
          '早班列车的被单。',
          '写着行李，到手是枕头。',
          '乘务袜，怕少一只。',
          '一整个车厢的窗帘。',
          '梁师傅自己的围巾。',
        ][tools.tag]
    } else if (a === 'wring') {
      tools.drip = !tools.drip
      tip = tools.drip ? '水珠打在搪瓷盆里。小宁把袜子又拧了一圈。' : '小宁　“嘘，楼下以为水表又漏了。”'
    } else if (a === 'slip') {
      tools.slip = ((tools.slip ?? -1) + 1) % 3
      tip = [
        '迟取　桥下舞队晚到半小时，昨晚谁把拍子拉长了？',
        '补扣　河堤那条方巾别用铁扣，沾水生锈。',
        '找袜　别找了，钻进晾衣绳下面那个盆了。',
      ][tools.slip]
    } else if (a === 'duck') {
      tip = line % 2 ? '鸭子没响。后面那台烘干机替它叫了一声。' : '捏出最后一颗泡。肚皮上写着“请勿脱水”。'
      line++
    } else LaundryBench.choose(scene, a, b)
  }
  function after(old: State, s: State, [k, a, input]: WorldCommand, events: readonly WorldEvent[]) {
    if (k !== 'laundry') return
    const b = String(input ?? '')
    last = { job: scene.job, q: scene.q, m: scene.m, action: a, value: b }
    motion = a
    tip = ''
    reset()
    const m = state(s)
    if (m && m.tags && m.stage === 'wash' && m.heat) {
      tools.heat = m.heat
      tools.soap = m.soap ?? 0
      tools.dial = ['fine', 'plain', 'heavy'].indexOf(m.wash ?? '')
    }
    if (m && m.tags && m.stage === 'spin' && m.spin.speed) tools.speed = m.spin.speed
    if (m?.stage === 'lint' || (m?.stage === 'dry' && (a === 'dry' || a === 'lint'))) tools.dryer = m.dry ?? 'low'
    if (!s.laundryShift && old.laundryShift) {
      const q = !self(old) && Laundry.ticket(old, old.laundryShift.job)
      const e = events.find((r) =>
        [
          '洗衣小票',
          '交还布夹',
          '放回洗衣筐',
          a === 'stamp' ? deps.Commute.quick(old).name : '',
          q ? '取件 · ' + q.name : '',
        ].includes(r.title)
      )
      page = 'home'
      if (e) tip = (a === 'finish' && q ? q.guest : e.title) + '　' + e.text
    }
    if (a === 'rub' || a === 'scrub') tools.brush = +b[0]
  }
  function compose(data: Scene, room: HTMLElement) {
    const { s, m, order, site, home, ui, job, q } = data
    const box = room.getBoundingClientRect()
    const c = box.width < 474 || box.width < box.height * 1.09
    const u = c ? clamp(442 / box.width, 0.72, 1) : clamp(756 / box.width, 0.43, 1)
    const w = Math.round(box.width * u),
      h = Math.round(box.height * u)
    const pad = Math.round(44 * u),
      big = document.documentElement.classList.contains('large')
    const top = Math.round(h * (home ? (c ? 0.43 : 0.57) : c ? 0.251 : 0.269))
    const base = h - Math.round((c ? (big ? 70 : 62) : 45) * u)
    const buffer = document.createElement('canvas')
    const p = CampPixel.create(buffer, s.loc * 427 + 6178, w, h)
    let html = ''
    const place = (x: number, y: number, width: number, height?: number) =>
      'style="left:' +
      (100 * x) / w +
      '%;top:' +
      (100 * y) / h +
      '%;width:' +
      (100 * width) / w +
      '%;' +
      (height ? 'height:' + (100 * height) / h + '%;' : '') +
      '"'
    const note = (x: number, y: number, width: number, text: string, cls = 'lw-tag') => {
      html += '<div class="lw-note ' + cls + '" ' + place(x, y, width) + '>' + text + '</div>'
    }
    const hot = (
      id: string,
      x: number,
      y: number,
      width: number,
      height: number,
      text = '',
      label = '',
      cls = '',
      disabled = false,
      more = ''
    ) => {
      html += ui.act(
        id,
        text ? '<span>' + text + '</span>' : '',
        'lw-hot ' + cls,
        place(x, y, width, height) +
          ' aria-label="' +
          (label || text) +
          '" ' +
          (disabled ? 'disabled ' : '') +
          more
      )
    }
    const frames: Animate[] = []
    let footer = ''
    const tell = (msg: string, cls = '') => {
      footer = '<div class="lw-talk ' + cls + '" role="status">' + msg + '</div>'
    }
    const live = (fn: Animate) => frames.push(fn)
    const v: Frame = Object.assign(data, {
      p,
      w,
      h,
      top,
      base,
      compact: c,
      u,
      pad,
      dh: base - top,
      note,
      hot,
      tell,
      live,
      drag: null,
      over: null,
    })
    A.hall(v)
    const weather = v.weather
    const detail = weather.sky + ' ' + weather.temp + '°C'
    const rate = v.shop
      ? time.hm(v.shop.start * 60) + '–' + time.hm(v.shop.finish * 60)
      : s.loc === 11
        ? '06:30–08:10 快洗'
        : '全天代收'
    html +=
      '<div class="lw-clock"><b>' +
      site.name +
      '</b> <time>' +
      time.clock(s.t) +
      '</time> <span>' +
      detail +
      '</span>' +
      (c ? '' : ' <span>' + deps.W.zones[s.loc][0] + '　' + rate + '</span>') +
      '</div>'
    if (!c)
      html +=
        '<div class="lw-wallet">' +
        (m
          ? m.name + '　' + (m.paid ? '已付 ' : '') + money(m)
          : job && q
            ? q.name + '　' + (job.rework ? '返工' : '一次过检另加 ¥2')
            : '余额　' + ui.cash(s.l.cash)) +
        '</div>'
    if (home) board(v)
    else if (!order) {
      quote(v)
      hot(local + 'home', w - pad * 2.3, pad * 0.77, pad * 1.51, pad, '柜台', '回到柜台', 'lw-back')
    } else {
      LaundryBench.draw(v)
      const quitting = tools.ask === 'quit',
        asking = tools.ask
      if (asking) {
        html = '<div inert>' + html + '</div>'
        const msg = quitting
          ? m
            ? m.paid
              ? '原件取回，已付的' + money(m) + '不退。'
              : '还没有投币，衣物取回。'
            : '交还布夹，这件不结工钱。'
          : '重铺 3 分钟，这件算返工。'
        tell(msg)
        hot(
          cmd + asking,
          w * 0.36,
          h - pad * 0.513,
          pad * 3,
          pad * 0.8,
          quitting ? '确认交还' : '确认重铺',
          '',
          'lw-key lw-warning'
        )
        hot(local + 'ask:', w * 0.72, h - pad * 0.513, pad * 1.6, pad * 0.8, '继续', '', 'lw-key')
        footer = footer.replace('lw-talk', 'lw-talk lw-question')
      }
      if (!asking)
        hot(
          local + 'ask:quit',
          w - pad * 2.3,
          pad * 0.77,
          pad * 1.51,
          pad,
          m ? '还筐' : '交还',
          '中止交还',
          'lw-back'
        )
    }
    element(room, '.lw-objects').innerHTML = html + footer
    const front = CampPixel.create(canvas(room, 'canvas'), 1203, w, h)
    v.paint = (t, dt) => {
      front.ctx.drawImage(buffer, 0, 0)
      for (const fn of frames) fn(front, t, dt)
      LaundryBench.pointer(v, front)
    }
    return v
  }
  function pause() {
    stop?.()
    stop = null
  }
  function mount(same: boolean, still: boolean, unused: VenueClock, act: Send) {
    pause()
    const container = document.querySelector<HTMLElement>('.lw-room')
    if (!container) return
    const room = container
    let v: Frame
    const muted = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    const started = performance.now()
    let frame = 0,
      previous = -1,
      dirty = true,
      block = false,
      asleep = false
    const draw = (now = performance.now()) => {
      if (!room.isConnected) return pause()
      if (dirty) {
        v = compose(scene, room)
        dirty = false
      }
      previous = now
      v.paint?.(muted ? 0 : (now - entered) / 1000, muted ? 9 : (now - started) / 1000)
    }
    const loop = (now: number) => {
      if (!room.isConnected) return pause()
      if (!asleep && (dirty || (!muted && now - previous > 38))) draw(now)
      if (!muted) frame = requestAnimationFrame(loop)
    }
    const clean = new AbortController()
    const listen = <K extends keyof HTMLElementEventMap>(
      where: HTMLElement,
      name: K,
      fn: (e: HTMLElementEventMap[K]) => void
    ) => where.addEventListener(name, fn, { signal: clean.signal })
    const button = (e: Event) => closest(e.target, 'button.lw-hot:not(:disabled)')
    const pos = (e: PointerEvent) => {
      const r = room.getBoundingClientRect()
      return [((e.clientX - r.left) * v.w) / r.width, ((e.clientY - r.top) * v.h) / r.height]
    }
    const clear = () => {
      room.querySelector('.lw-grabbed')?.classList.remove('lw-grabbed')
      room.querySelector('.lw-over')?.classList.remove('lw-over')
      v.drag = v.over = null
    }
    const suspend = () => {
      asleep = true
      if (v.drag) block = true
      clear()
      draw()
    }
    const wake = () => {
      asleep = false
      draw()
    }
    const over = (el: HTMLElement | null) => {
      room.querySelector('.lw-over')?.classList.remove('lw-over')
      if (el) el.classList.add('lw-over')
      room.querySelector('.lw-glide')?.classList.remove('lw-glide')
      if (v.origin !== undefined && el?.dataset.tile !== undefined) {
        const i = +el.dataset.tile
        if (i !== v.origin && (i % 4 === v.origin % 4 || Math.floor(i / 4) === Math.floor(v.origin / 4)))
          el.classList.add('lw-glide')
      }
      v.over = el
    }
    const from = (e: PointerEvent) =>
      document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('button.lw-hot:not(:disabled)') ??
      null
    const observer = new ResizeObserver(() => {
      const b = room.getBoundingClientRect()
      if (Math.abs(b.width * v.u - v.w) > 1 || Math.abs(b.height * v.u - v.h) > 1) {
        clear()
        dirty = true
        draw()
      }
    })
    observer.observe(room)
    stop = () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      clean.abort()
    }
    window.addEventListener('blur', suspend, { signal: clean.signal })
    window.addEventListener('focus', wake, { signal: clean.signal })
    window.addEventListener('pagehide', suspend, { signal: clean.signal })
    window.addEventListener('pageshow', wake, { signal: clean.signal })
    document.addEventListener('visibilitychange', () => (document.hidden ? suspend() : wake()), {
      signal: clean.signal,
    })
    document.addEventListener('freeze', suspend, { signal: clean.signal })
    document.addEventListener('resume', wake, { signal: clean.signal })
    listen(room, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || v.drag) return
      block = asleep = false
      const el = button(e)
      if (!el) return
      el.setPointerCapture(e.pointerId)
      const [x, y] = pos(e)
      v.drag = { id: e.pointerId, el, key: el.dataset.go ?? '', x, y, x0: x, y0: y, dx: 0, dy: 0 }
      el.classList.add('lw-grabbed')
      draw()
    })
    listen(room, 'pointermove', (e) => {
      if (!e.isPrimary || asleep) return
      const d = v.drag
      const el = from(e)
      if (d?.id === e.pointerId) {
        ;[d.x, d.y] = pos(e)
        d.dx = d.x - d.x0
        d.dy = d.y - d.y0
        if (!d.moved && Math.max(Math.abs(d.dx), Math.abs(d.dy)) >= 7 * v.u) {
          d.moved = true
          room.setPointerCapture(e.pointerId)
        }
        if (d.moved) LaundryBench.move(v, d)
      }
      if (d || el !== v.over) {
        over(el)
        draw()
      }
    })
    listen(room, 'pointerleave', () => {
      if (!v.drag) {
        over(null)
        draw()
      }
    })
    listen(room, 'pointercancel', (e) => {
      if (e.pointerId === v.drag?.id) {
        block = true
        clear()
        draw()
      }
    })
    listen(room, 'pointerup', (e) => {
      const d = v.drag
      if (d?.id !== e.pointerId) return
      const [x, y] = pos(e)
      const inside = x >= 0 && x < v.w && y >= 0 && y < v.h
      const target = from(e)
      clear()
      if (!d.moved && d.el.dataset.slide && inside && target === d.el) {
        e.preventDefault()
        block = true
        const key = d.el.dataset.slide
        if ((key === 'heat' || key === 'soap') && v[key]) act(local + key + ':' + v[key](x))
        return
      }
      if (!d.moved) {
        block = !inside || d.el !== target
        draw()
        return
      }
      e.preventDefault()
      block = true
      if (!inside) {
        draw()
        return
      }
      const action = LaundryBench.drop(v, d, target)
      if (action) act(action)
      else draw()
    })
    listen(room, 'click', (e) => {
      if (block && e.detail) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
      const el = button(e)
      if (el && !e.detail) lastFocus = el.dataset.go ?? ''
    })
    listen(room, 'focusin', (e) => {
      const el = button(e)
      if (el && el.matches(':focus-visible')) {
        over(button(e))
        draw()
      }
    })
    listen(room, 'keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
      if (e.repeat && ['Enter', ' '].includes(e.key)) {
        e.preventDefault()
        return
      }
      const el = button(e)
      if (!el) return
      if (!e.key.startsWith('Arrow')) return
      e.preventDefault()
      const x = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      const y = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
      const action = LaundryBench.keys(v, el, x, y)
      if (action) {
        lastFocus = el.dataset.go ?? ''
        act(action)
        return
      }
      const rect = el.getBoundingClientRect()
      const candidates = []
      for (const n of room.querySelectorAll<HTMLElement>('button.lw-hot:not(:disabled)')) {
        const r = n.getBoundingClientRect()
        const a = r.left + r.width / 2 - rect.left - rect.width / 2,
          b = r.top + r.height / 2 - rect.top - rect.height / 2
        if (a * x + b * y < 3) continue
        candidates.push({ el: n, dist: Math.hypot(a, b) + Math.abs(a * y - b * x) * 2 })
      }
      candidates.sort((a, b) => a.dist - b.dist)[0]?.el.focus()
    })
    draw()
    const art = CampPixel.image(scene.s.loc)
    if (!art.naturalWidth)
      listen(art, 'load', () => {
        dirty = true
        draw()
      })
    if (document.fonts.status === 'loading')
      void document.fonts.ready.then(() => {
        if (room.isConnected) {
          dirty = true
          draw()
        }
      })
    if (!muted) {
      frame = requestAnimationFrame(loop)
      if (!same) room.classList.add('lw-arrive')
      if (
        [
          'take',
          'use',
          'home',
          'counter',
          'job',
          'book',
          'collect',
          'finish',
          'coin',
          'load',
          'bag',
          'stamp',
        ].includes(motion)
      )
        room.classList.add('lw-pull')
    }
    const restore = lastFocus
    lastFocus = ''
    if (restore)
      queueMicrotask(() => {
        if (!room.isConnected) return
        const sel = LaundryBench.focus(v)
        const next =
          (sel && room.querySelector<HTMLElement>(sel)) ||
          Array.from(room.querySelectorAll<HTMLElement>('button.lw-hot:not(:disabled)')).find(
            (el) => el.dataset.go === restore
          ) ||
          room.querySelector<HTMLElement>('button.lw-hot:not(:disabled)')
        next?.focus({ preventScroll: true })
      })
  }
  return Object.freeze({ enter, select, view, after, mount, pause, confirm: () => null })
}

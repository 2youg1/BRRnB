import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { listener, closest, element, type Send, type Box } from './room-elements.ts'
import { context2d } from './camp-pixel.ts'
import { day, minute, clock as clockAt } from './calendar.ts'
import { HawkerArt } from './hawker-art.ts'
import type { createHawker } from './hawker'
import type { createVendor } from './vendor'
import type { createStalls, GuestOrder } from './stalls'
import type { createPantry } from './pantry'
import type { WorldEvent } from './state'
type Hawker = ReturnType<typeof createHawker>
type Vendor = ReturnType<typeof createVendor>
type State = Parameters<Hawker['replay']>[0] & Parameters<Vendor['offer']>[0]
type Weather = {
  degrees: number
  wind: number
  precip: number
  temp: number
  sky: string
  storm: boolean
  dir: string
  feel: number
}
type Services = {
  Hawker: Hawker
  Vendor: Vendor
  Stalls: ReturnType<typeof createStalls>
  Pantry: ReturnType<typeof createPantry>
  htmlText(this: void, text: string): string
  W: {
    level(s: State, key: string): number
    weather(s: State): Weather
    zones: readonly (readonly [string, ...unknown[]])[]
  }
}
type SpotStyle = {
  drag?: string
  tag?: string
  role?: string
  aria?: string
  chosen?: boolean
  muted?: boolean
  gone?: boolean
  number?: number
}
type Spot = Box &
  SpotStyle & {
    id: string
    art: string
    label: string
    action: string
    role: string
    picture?: HTMLCanvasElement
    bounds?: [number, number, number, number]
    face?: { size: number; y: number; drink?: boolean }
  }
type Row = [string, string, string, string, SpotStyle?]
type Grip = {
  id: number
  el: HTMLElement
  type: string
  o: Spot
  x: number
  y: number
  pull: number
  quantity: number
  seen?: boolean
  ghost?: HTMLCanvasElement
  dest?: string
  pointer?: [number, number]
}
type Food = Pick<GuestOrder, 'hot' | 'juice' | 'seated' | 'open' | 'wrap' | 'ladle'> & {
  kind: string
  at?: number
}
type Effects = { grip?: Grip | null; burner?: Box; scorch?: boolean; info?: string }
export type HawkerFrame = ReturnType<typeof model>
type Frame = HawkerFrame
const choices = ['hot', 'half', 'cup', 'flask'] as const
const chosen = (k: string): k is GuestOrder['kind'] => choices.some((v) => v === k)
const pct = (n: number, d: number) => (n * 100) / d + '%'
export function createHawkerRoom(services: Services) {
  const H = services.Hawker
  const key = 'hawker'
  const t = services.htmlText
  const cash = (n: number) => '¥' + n
  const go = (a: string, b: string | number = '') => key + ':' + a + (b !== '' ? ':' + b : '')
  const see = (a: string, b: string | number = '') => key + 'view:' + a + (b !== '' ? ':' + b : '')
  const names = { hot: '锅里', half: '便当', cup: '纸杯', flask: '保温壶' }
  const pics = { hot: 'pot', half: 'lunch', cup: 'cup', flask: 'flask' }
  let launch: string | null,
    mode: string,
    focus: string,
    quit: boolean,
    speech: string,
    reason: string,
    motion: string,
    done: string,
    guest: number,
    off: (() => void) | null,
    v: Frame,
    entry: boolean,
    turn: number
  function pause() {
    off?.()
    off = null
  }
  function door(k: string) {
    launch = k === 'vendor:noodles' ? 'hire' : 'front'
  }
  function enter(s: State) {
    pause()
    mode = s.hawkerShift?.kind === 'wok' || (!s.hawkerShift && launch === 'hire') ? 'hire' : 'front'
    launch = null
    focus = speech = reason = motion = done = ''
    turn = 0
    quit = false
    guest = -1
    entry = true
  }
  function after(before: State, s: State, args: WorldCommand, events: readonly WorldEvent[]) {
    const a = roomText(args[1]),
      b = args[2]
    reason = speech = ''
    motion = a
    quit = false
    entry = false
    if (a === 'card') {
      focus = ''
      speech = '灶牌盖了章。料钱先垫，回单上再结。'
    }
    if (a === 'order' || a === 'start' || a === 'pantry') {
      focus = done = ''
      guest = -1
      entry = true
    }
    if (a === 'collect' || a === 'leave' || a === 'quit' || (a === 'hand' && !s.hawkerShift)) {
      done = a === 'leave' ? 'discard' : (before.hawkerShift?.kind ?? '')
      focus = ''
      speech =
        events
          .slice()
          .reverse()
          .find(
            (e) =>
              e.title === '交班小摊' ||
              e.title === '转给下一位' ||
              e.title.startsWith('签收 · ') ||
              e.title.startsWith(services.Stalls.local(before).name + ' · ')
          )?.text || ''
      mode = done === 'wok' ? 'hire' : 'front'
      entry = true
    } else if (a === 'hand') {
      guest = -1
      speech =
        events
          .slice()
          .reverse()
          .find((e) => e.title === '灶边帮工')?.text ||
        events.find((e) => e.title.startsWith('街角炒面 ·'))?.text ||
        ''
    } else if (a === 'flip' && events.find((e) => e.title === '灶边帮工'))
      reason = '油烟冲到棚上了，帮工分去 ¥2。关火，把焦壳铲掉。'
    if (a === 'cider' || a === 'release' || a === 'offer') {
      guest = -1
      entry = true
    }
    if (a === 'offer') speech = events.find((e) => e.title.includes('寄放的果浆'))?.text || ''
    if (a === 'fire' && b === '0') speech = ''
  }
  function reject(message: string) {
    const el = document.querySelector('.hw-line')
    if (!el) return false
    reason = message
    el.classList.add('hw-error')
    el.textContent = message
    if (!document.body.classList.contains('still') && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      el.animate([{ marginLeft: '-4px' }, { marginLeft: '4px' }, { marginLeft: '0' }], {
        duration: 170,
        easing: 'steps(3)',
      })
    return true
  }
  function select(s: State, a: string, b = '') {
    reason = speech = motion = ''
    entry = false
    if (a === 'ask') {
      const q = services.Stalls.local(s)
      speech = [
        q.shift + '那会儿最忙。热饭要等 ' + q.minutes + ' 分钟。' + (q.discount ? '带了家伙，少收两块。' : ''),
        q.covered ? '这截廊顶不漏雪。背风站着，别挡送货的小车。' : '棉手套缝了两次，还是这锅盖烫得快。',
        '保温壶两杯。只喝一杯就拿纸杯，苹果是同一筐里的。',
        '玻璃上写的“明日休息”，昨天写的。该擦了。',
      ][turn++ % 4]
    }
    if (a === 'pick') {
      focus = b
      done = ''
      entry = true
    }
    if (a === 'hire' || a === 'front') {
      mode = a
      focus = done = ''
      entry = true
    }
    if (a === 'route') {
      mode = mode === 'route' ? 'front' : 'route'
      focus = done = ''
      entry = true
    }
    if (a === 'quote') focus = b
    if (a === 'cancel') focus = done = ''
    if (a === 'quit') quit = !quit
    if (a === 'guest') guest = Number(b)
  }
  function cart(m: Frame) {
    const { w, q, narrow, hire, open, s, spot, truck, text, short, p } = m
    const { x, y, a } = truck
    const sign = hire ? '街角炒面' : q.name
    const title = 'font-size:' + Math.max(m.font, Math.floor(18 * a * m.scale)) + 'px'
    text('hw-name', x + 292 * a, y + 37 * a, '<span style="' + title + '">' + sign + '</span>')
    if (!p) {
      const ribbon = narrow ? Math.max(42, 63 * a) : 74 * a
      if (open || hire || done)
        spot('owner', '', x + 293 * a, y + 114 * a, 86 * a, 101 * a, '', see('ask'), {
          aria: '问问摊主',
          role: 'seller',
        })
      if (!focus && !done) {
        const xx = x + (narrow ? 456 : 500) * a
        spot(
          'apron',
          'apron',
          xx,
          y + 116 * a,
          ribbon * 1.28,
          ribbon,
          hire ? '买点热食' : '炒面短工',
          see(hire ? 'front' : 'hire'),
          { tag: 'brass' }
        )
        if (!hire && services.Stalls.preview(s)) {
          spot(
            'guide',
            'board',
            x + (narrow ? 128 : 111) * a,
            y + 120 * a,
            ribbon * 1.29,
            ribbon,
            mode === 'route' ? '回到摊前' : '出摊表',
            see('route'),
            { tag: 'brass' }
          )
        }
      }
    }
    if (!hire) {
      const hours = q.closed ? '停摆' : services.Stalls.range(q)
      text('hw-stop', w * 0.5, y + (narrow ? 193 : 190) * a, q.spot + '　' + hours)
      if (!short && !narrow)
        text(
          'hw-wind',
          w * 0.5,
          y + 214 * a,
          q.shift + (q.limited ? ' · 热食共用一票' : q.covered ? ' · 廊下' : ' · 露天')
        )
    } else {
      const vendor = services.Vendor.offer(s, 'noodles')
      if (!vendor) return
      const wait = vendor.t
      const txt = done ? s.vendor?.book.at(-1) : null
      text(
        'hw-stop',
        w / 2,
        y + 190 * a,
        txt
          ? (txt.drop ? '已交回灶牌' : '签收 ' + txt.q.n + ' 盒　' + cash(txt.amount)) +
              '　预付 ' +
              cash(txt.q.fee)
          : '邻里购　' + (vendor.paid ? '已备案' : '未备案') + '　07:00–21:00'
      )
      if (!narrow && !short)
        text(
          'hw-wind',
          w / 2,
          y + 215 * a,
          '准时 ' + wait.clean + ' 批　复核 ' + wait.errors + ' 批　' + (vendor.rated ? '优先派单' : '普通派单')
        )
    }
  }
  function row(m: Frame, list: Row[], two = false) {
    const { w, yard, h, narrow, spot, pad, short } = m
    const n = list.length
    const grid = narrow && (two || n >= 4)
    const cols = grid ? 2 : n
    const band = h - yard - (narrow ? 3.6 : short ? 2.3 : 2.6) * pad
    const step = band / (grid ? 2 : 1)
    const area = Math.min(w * 0.984, step * (grid ? 4.1 : 1.91) * cols)
    const size = area / cols
    list.forEach(([id, art, label, action, props], i) => {
      const height = Math.min(step - (grid ? 1.9 : 2.25) * pad, size * 0.78)
      const x = (w - area) / 2 + size * (0.5 + (i % cols)),
        y = yard + step * Math.floor(i / cols) + step * 0.5 - pad * (grid ? 0.72 : 0.67)
      spot(id, art, x, y, Math.min(height * 1.36, size * 0.93), height, label, action, { tag: 'paper', ...props })
    })
  }
  function route(m: Frame) {
    const { s, w, text, yard, h } = m
    const options = services.Stalls.next(s, day(s))
      .filter((o) => o.z !== s.loc)
      .slice(0, 2)
    if (!options.length) text('hw-stop', w * 0.5, (yard + h) / 2, '今天没有还赶得上的摊车了。')
    else
      row(
        m,
        options.map((o) => [
          'route' + o.z,
          'ticket',
          m.narrow
            ? services.W.zones[o.z][0] + '<br>' + o.food + ' ' + cash(o.price) + '<br>' + services.Stalls.range(o)
            : services.W.zones[o.z][0] +
              ' · ' +
              o.food +
              '<br>' +
              services.Stalls.range(o) +
              '　' +
              cash(o.price),
          'nav:area:' + o.z,
          { aria: services.W.zones[o.z][0] + ' 路上 ' + o.min + ' 分钟 路耗 ' + cash(o.fee) },
        ])
      )
    m.info = options.map((o) => o.spot + ' 路上 ' + o.min + ' 分 ' + cash(o.fee)).join('　')
  }
  function corner(m: Frame) {
    const { s, q, open, menu, narrow } = m
    if (mode === 'route') return route(m)
    if (chosen(focus)) {
      const [name, price, minutes, issue] = menu[focus]
      const about =
        focus === 'half'
          ? '一盒 · ' + services.Pantry.tag(s)
          : focus === 'cup'
            ? '纸杯喝完 275 ml'
            : focus === 'flask'
              ? '装满两杯 550 ml'
              : q.discount
                ? '自带餐具少收 ¥2'
                : '餐具已算在内'
      row(m, [
        ['cancel', pics[focus], name + '<br>放回', see('cancel')],
        [
          'pay',
          issue ? 'board' : 'cash',
          (issue ? '暂不售' : '付 ' + cash(price)) + '<br>' + minutes + ' 分钟',
          issue ? see('cancel') : go('order', [focus, q.id, price].join('.')),
          { drag: 'cash' },
        ],
      ])
      m.info = issue || about + (q.limited && focus !== 'half' ? '。收热食票。' : '。钱递到窗口就开做。')
      return
    }
    if (done === 'discard') {
      row(m, [['receipt', 'ticket', '东西留在摊上<br>再看看', see('front')]])
      m.info = '摊主把纸票压回钱匣，空出手接下一单。'
      return
    }
    if (done) {
      row(m, [
        [
          'receipt',
          done === 'hot' ? 'bowl' : chosen(done) ? pics[done] : 'ticket',
          (done === 'flask'
            ? '两杯装好'
            : done === 'hot'
              ? '吃完了'
              : done === 'half'
                ? '放进食袋'
                : '杯底见了光') + '<br>再看看',
          see('front'),
        ],
      ])
      m.info = speech
      return
    }
    const items = choices
    row(
      m,
      items.map((k) => {
        const [name, price, minutes, issue] = menu[k]
        const count =
          k === 'hot'
            ? '余 ' + q.stock + ' 碗'
            : k === 'half'
              ? '余 ' + q.left + ' 盒'
              : k === 'cup'
                ? '275 ml'
                : '550 ml'
        const tag =
          k === 'hot' ? name : k === 'half' ? '便当拆售' : k === 'cup' ? '苹果水 · 纸杯' : '苹果水 · 自带壶'
        const extra = narrow ? cash(price) : cash(price) + '　' + count
        return [
          k,
          pics[k],
          tag +
            '<br>' +
            (issue
              ? open && k === 'flask' && s.flask?.sips
                ? '壶里有水'
                : open
                  ? '问摊主'
                  : cash(price)
              : extra),
          see('pick', k),
          { muted: !!issue, aria: tag + ' ' + extra + ' ' + minutes + ' 分钟 ' + issue },
        ]
      })
    )
    const brief = !open
      ? q.closed || q.reason
      : q.limited
        ? '热饭、苹果水共用一张热食票。'
        : q.discount
          ? '还带着老家伙啊。热饭给你省两块。'
          : q.take
            ? '还拿上回那一盒？纸套给你撕开。'
            : m.weather.feel < 0
              ? '杯子捂热了再喝。先看看锅里，底下还有脆的。'
              : '今天的苹果煮透了。喝一杯，还是把壶装满？'
    m.info = brief
  }
  function job(m: Frame) {
    const { s, narrow } = m
    if (done) {
      const last = s.vendor?.book.at(-1)
      if (!last) return
      row(m, [
        ['stub', 'ticket', last.drop ? '无结款' : '应结 ' + cash(last.amount), 'nav:vendor'],
        ['return', 'apron', '收好围裙', see('hire')],
      ])
      m.info = last.drop ? '费用和原料留在摊上，下一位接手。' : services.Vendor.caller(s, last.q)[1]
      return
    }
    const o = services.Vendor.offer(s, 'noodles', focus === 'pantry')
    if (!o) return
    const { q, sign, money, paid } = o
    const issue = paid ? o.reason : sign
    const cost = paid ? q.fee : o.price
    if (focus) {
      const who = focus === 'pantry' ? '带料 ' + q.own + ' 份' : paid ? '领料 ' + q.n + ' 份' : '本季备案'
      row(m, [
        ['cancel', 'ticket', who + '<br>先放回', see('cancel')],
        [
          'take',
          issue ? 'board' : 'apron',
          issue ? '再看看' : (paid ? '接单' : '登记') + '<br>付 ' + cash(cost),
          issue ? see('cancel') : 'vendor:' + focus + ':noodles',
        ],
      ])
      m.info =
        issue ||
        (paid
          ? '应结 ' + cash(money.gross) + '，约 ' + o.mins + ' 分。中途转单不退预付。'
          : '共享厨房备案 ' + cash(cost) + ' · ' + o.min + ' 分钟。本季只办一次。')
      return
    }
    if (!paid) {
      const app = services.W.level(s, 'shop')
      row(m, [
        ['card', 'ticket', '共享厨房备案<br>' + cash(o.price) + '　' + o.min + ' 分', see('quote', 'card')],
        ['job', 'board', app ? '接活台' : '打开邻里购', app ? 'nav:vendor' : 'app:shop'],
      ])
      m.info =
        sign ||
        '炒面 ' + q.n + ' 盒，灶租和料钱 ' + cash(q.fee) + '，应结 ' + cash(money.gross) + '。先办本季灶牌。'
    } else {
      const own = services.Vendor.offer(s, 'noodles', true)
      if (!own) return
      row(m, [
        ['start', 'nest', '档口领料<br>' + cash(q.fee) + '　' + o.mins + ' 分', see('quote', 'start')],
        [
          'pantry',
          'greens',
          '自带 ' + own.q.own + ' 份<br>' + cash(own.q.fee) + '　' + own.mins + ' 分',
          see('quote', 'pantry'),
        ],
      ])
      m.info =
        o.reason ||
        '炒面 ' +
          q.n +
          ' 盒，结 ' +
          cash(money.gross) +
          '，灶租 ' +
          cash(q.base) +
          '。' +
          (narrow ? '' : '可带面、圆白菜和酱油。')
    }
  }
  function paid(m: Frame) {
    const { p, q, w, h, pad, narrow, yard, m: mix, spot } = m
    if (!p) return
    if (p.kind === 'hot') {
      const middle = q.recipe.meals ? '锅心 · 软' : '汤底 · 稠'
      const rim = q.recipe.meals ? '锅边 · 脆' : '汤面 · 油香'
      if (p.ladle) {
        row(m, [['bowl', 'bowl', '趁热吃', go('collect')]])
        m.info = p.ladle === 'rim' ? '短柄勺垫在碗沿，别烫了手。' : '坐一下吧，我给你留个背风的位置。'
      } else {
        const span = Math.min(w * 0.6, (h - yard - 5.3 * pad) * 1.42)
        const x = w / 2 - span * 0.28
        const y = yard + (h - yard - 3.8 * pad) / 2
        spot('stew', 'pot', x, y, span, span * 0.75, '', '')
        for (const [id, offset, label] of [
          ['rim', -0.24, rim],
          ['middle', 0.21, middle],
        ] as const)
          spot(
            id,
            '',
            x + span * offset,
            y,
            span * 0.45,
            span * 0.74,
            narrow || m.short ? label.slice(0, 2) : label,
            go('ladle', id),
            { drag: id, tag: 'paper', aria: label }
          )
        spot('bowl', 'bowl', x + span * 0.793, y + span * 0.074, span * 0.6, span * 0.61, '接碗', go('collect'), {
          tag: 'paper',
        })
        m.info = q.recipe.meals
          ? '锅边一层锅巴，锅心还软。挑一勺盛到碗里。'
          : '汤面浮着油花，汤底还有菜。挑一勺盛到碗里。'
      }
    } else if (p.kind === 'half') {
      if (!p.open) {
        row(m, [['sleeve', 'lunch', '撕开纸套', go('sleeve'), { drag: 'sleeve' }]])
        m.info = q.half ? '分两盒卖，撕红纸条就行，别揭封口。' : '还剩一盒。封口那条别动，撕外面的红纸。'
      } else if (!p.wrap) {
        row(m, [
          ['fold', 'fold', '折报纸', go('wrap', 'fold'), { drag: 'fold' }],
          ['lunch', 'lunch', '封口朝上', go('collect')],
          ['knot', 'knot', '缠棉绳', go('wrap', 'knot'), { drag: 'knot' }],
        ])
        m.info = H.windy(m.s, p.at ?? m.s.t)
          ? '风从车底灌上来，手一松纸就跑。'
          : '报纸叠好能托着走，扎根棉绳好拎。'
      } else {
        row(m, [['lunch', 'lunch', '接过饭盒', go('collect')]])
        m.info = '封签还在。' + services.Pantry.tag(m.s) + '。'
      }
    } else {
      if (!mix) return
      const seat = p.kind === 'cup' && !p.seated && (m.r ? m.r.wind : H.windy(m.s, p.at ?? m.s.t))
      const ready = !mix.left && mix.juice
      const amount = Math.min(3 * mix.n - mix.juice, mix.left, mix.juice ? mix.n : 2 * mix.n)
      const center = seat
        ? '压进杯托'
        : ready
          ? m.r
            ? '递给' + H.rush(m.r).name
            : p.kind === 'cup'
              ? '捧杯喝'
              : '拧紧壶盖'
          : chosen(p.kind)
            ? names[p.kind]
            : ''
      const height = h - yard
      const y = yard + height * (m.work ? 0.394 : 0.324)
      const itemH = Math.min(height * (m.work ? 0.47 : 0.59), w * 0.266)
      spot(
        'press',
        'press',
        w * 0.18,
        y,
        w * 0.314,
        itemH,
        '压原汁' + (narrow ? '' : !mix.left ? '<br>到线' : !amount ? '<br>压尽' : '<br>' + amount * 25 + ' ml'),
        go('press', amount),
        { drag: 'press' }
      )
      spot(
        'water',
        'water',
        w * 0.82,
        y,
        w * 0.314,
        itemH,
        '兑热水' + (narrow ? '' : !mix.left ? '<br>到线' : '<br>' + mix.left * 25 + ' ml'),
        go('water', mix.left),
        { drag: 'water' }
      )
      spot(
        'drink',
        p.kind,
        w * 0.5,
        y,
        w * 0.29,
        itemH,
        center + '<br>' + mix.level * 25 + ' ml',
        seat ? go('seat') : go(m.work ? 'offer' : 'collect'),
        { tag: ready ? 'paper' : '', drag: 'drink' }
      )
      const dh = Math.max(44 / m.scale, 2.5 * pad)
      spot(
        'drain',
        '',
        w * 0.33,
        yard + height * 0.797,
        Math.min(w * 0.314, 10 * pad),
        dh,
        '回流 25 ml',
        go('drain', 1),
        { tag: 'valve' }
      )
      spot(
        'thin',
        '',
        w * 0.67,
        yard + height * 0.797,
        Math.min(w * 0.314, 10 * pad),
        dh,
        '冲淡一格',
        go('thin'),
        { tag: 'valve' }
      )
      m.info = seat
        ? '空杯在风里打转。压进杯托。'
        : !mix.level
          ? '拉低压杆多放原汁。轻按一下，再兑水到线。'
          : ready
            ? mix.taste + '。想改味道，回流一点换原汁。'
            : mix.taste + ' · ' + mix.juice * 25 + ' ml 原汁，离刻线还差 ' + mix.left * 25 + ' ml。'
    }
  }
  function cooking(m: Frame) {
    const { r, w, h, pad, narrow, short, yard, spot, text } = m
    if (!r) return
    const { pan, box, guests, served } = r
    const selected = r.glass ? H.rush(r) : guests[guest] && !served.includes(guest) ? guests[guest] : H.need(r)
    if (!selected || !m.s.vendor?.shift) return
    const top = short ? 23 : 42 / m.scale
    const step = (short ? w - 124 / m.scale : w * (narrow ? 0.975 : 0.82)) / guests.length
    const start = short ? 6 : (w - step * guests.length) / 2
    for (const g of guests) {
      const gone = served.includes(g.i)
      const chosen = selected === g
      const label = gone ? '已取' : (g.urgent && H.due(r) ? '赶车' : '') + g.name
      const label2 = box && !gone ? '递给' + g.name : label
      const x = start + (g.i + 0.5) * step
      spot(
        'guest' + g.i,
        '',
        x,
        (top + yard) / 2,
        step * 0.96,
        yard - top - 2,
        label2,
        gone
          ? ''
          : r.glass
            ? g.urgent && r.glass.kind !== 'ask'
              ? go('offer')
              : ''
            : box
              ? go('hand', g.i)
              : see('guest', g.i),
        {
          gone,
          chosen,
          number: g.id,
          role: 'person',
          tag: gone ? 'faded' : chosen ? 'paper' : '',
          aria: g.name + ' ' + g.summary + ' ' + (box ? '交餐' : '听单'),
        }
      )
    }
    const isBad = pan.brown >= 7
    const hot = r.fire && !isBad && pan.brown + H.strength(r, true) >= 7
    const stove =
      (pan.count ? pan.count + ' 份 · ' + H.styles[pan.brown] + '　' + H.sauce(pan.soy) : '空锅') +
      (r.wind && !r.flap ? ' · 风压火' : '')
    const order = (selected.urgent && H.due(r) ? '赶车 · ' : '') + selected.name + '　' + selected.request
    const speak = r.glass
      ? selected.name + '　' + selected.drinkLine
      : (narrow || short ? '' : selected.hello) + order
    const rail = short ? 1.72 * pad : Math.max(narrow ? 3.1 * pad : 2.2 * pad, 26)
    const startY = yard + rail
    if (r.glass) {
      text('hw-order', w * 0.5, yard + rail / 2, t(speak), w * 0.99)
      const mix = { ...m, yard: startY }
      if (r.glass.kind === 'ask') {
        row(mix, [
          ['cup', 'cup', '纸杯<br>275 ml', go('vessel', 'cup')],
          ['flask', 'flask', '客壶<br>550 ml', go('vessel', 'flask')],
        ])
        m.info = '客人自带了苹果浆。兑一杯用 3 分，装满壶用 5 分。'
      } else {
        paid(mix)
        m.info = mix.info
      }
      spot(
        'release',
        '',
        w * 0.5,
        startY + pad * (short ? 1.03 : 1.75),
        Math.min(w * 0.48, 12 * pad),
        Math.max((short ? 28 : 44) / m.scale, 2 * pad),
        short ? '回灶' : '退还果浆 · 回灶',
        go('release'),
        { tag: 'valve' }
      )
      return
    }
    m.scorch = !!hot
    const bottom = h - (narrow ? 3.65 : short ? 1.83 : 2.55) * pad
    const full = bottom - startY
    const side = narrow ? w * 0.234 : w * 0.235
    const cx = w * 0.5
    const span = w - side * 2
    m.burner = { x: cx, y: startY + full / 2, w: span, h: full }
    const sz = Math.max((short ? 33 : 41) / m.scale, Math.min(3.1 * pad, full * 0.23))
    const x1 = side / 2,
      x2 = w - x1
    const wy = full - sz - pad * 1.8
    const offset = Math.min(span * 0.25, sz * 1.8)
    text('hw-order', cx, yard + rail / 2, t(speak), w * 0.99)
    if (!narrow && !short)
      text(
        'hw-glance',
        w * 0.5,
        15 / m.scale + pad * 0.57,
        '应结 ' +
          cash(services.Vendor.receipt(m.s.vendor.shift.q).gross - (r.past + r.misses) * 2) +
          '　已交 ' +
          served.length +
          ' / ' +
          r.q.n
      )
    text('hw-flavor' + (isBad || hot ? ' smoke' : ''), cx, startY + pad * 1.18, t(stove), span * 0.95)
    spot('wok', 'wok', cx, startY + pad * 1.92 + wy * 0.5, span * 0.97, wy, '', go('flip', 'low'), {
      drag: 'wok',
      aria: '轻颠锅 ' + stove,
    })
    const hY = startY + pad * 1.92 + wy * 0.5 + Math.min(wy, span * 0.626) * 0.351
    spot(
      'handle',
      '',
      cx - Math.min(span * 0.328, wy * 0.512),
      hY,
      Math.min(span * 0.45, offset * 1.7),
      Math.max(42 / m.scale, wy * 0.28),
      '扬锅',
      go('flip', 'high'),
      { drag: 'wok', aria: '拉起锅柄 大翻锅' }
    )
    if (isBad)
      spot(
        'scrape',
        'scrape',
        cx + span * 0.22,
        hY,
        span * 0.28,
        Math.max(44 / m.scale, wy * 0.32),
        '铲焦',
        go('scrape'),
        { tag: 'brass' }
      )
    const widthFire = Math.min(span * 0.245, Math.max(44 / m.scale, 5 * pad))
    for (let i = 0; i < 4; i++)
      spot(
        'fire' + i,
        '',
        cx + (i - 1.5) * widthFire,
        bottom - sz * 0.5,
        widthFire,
        sz,
        ['关', '小', '中', '旺'][i],
        go('fire', i),
        { number: i, role: 'fire', drag: 'fire', chosen: r.fire === i }
      )
    const offer = H.canOffer(r)
    const l = full / (narrow ? (offer ? 6 : 5) : 3)
    const prep = (id: string, label: string, a: string, index: number) => {
      const left = narrow || index % 2 === 0
      const x = narrow ? x1 : side * (left ? 0.26 : 0.74)
      const ww = narrow || (index === 4 && !offer) ? side * 0.96 : side * 0.49
      const y = startY + l * ((narrow ? index : Math.floor(index / 2)) + 0.44)
      spot(
        id,
        id,
        index === 4 && !offer ? x1 : x,
        y,
        ww,
        l * 0.84,
        label,
        go(a),
        id === 'press' ? { tag: 'brass' } : { drag: id }
      )
    }
    prep('nest', '下面', 'nest', 0)
    prep('greens', '下菜', 'greens', 1)
    prep('soy', '淋酱', 'soy', 2)
    prep('splash', '点水', 'splash', 3)
    prep('flap', r.flap ? '撤挡板' : '挡风', 'flap', 4)
    if (offer) prep('press', '寄存果浆', 'cider', 5)
    spot(
      'box',
      'box',
      x2,
      startY + full * 0.21,
      side * 0.96,
      full * 0.39,
      box ? H.sauce(box.soy) + ' · ' + H.styles[box.brown] : '倾锅装盒',
      box ? go('back') : go('box'),
      { drag: 'box', aria: box ? '倒回锅中 ' + H.styles[box.brown] + ' ' + H.sauce(box.soy) : '倾锅装盒' }
    )
    const toolH = full * 0.225
    spot(
      'herb',
      'herb',
      x2,
      startY + full * 0.59,
      side * 0.81,
      toolH,
      box?.herb ? '夹走葱' : '撒葱',
      go('herb'),
      { drag: 'herb' }
    )
    spot(
      'sticks',
      'sticks',
      x2,
      startY + full * 0.852,
      side * 0.81,
      toolH,
      box ? H.pairs(box.sticks) : '筷子',
      go('sticks'),
      { drag: 'sticks' }
    )
    m.info = box
      ? H.problem(box, selected) || '递给' + selected.name + '。点纸盒能倒回锅里。'
      : !pan.count
        ? !served.length
          ? offer
            ? r.fire
              ? '灶上亮着火，先炒赶车那份。关火能帮兑苹果水。'
              : '先炒赶车那份，或帮兑果浆，能多等一盒。'
            : r.refill
              ? '客人捂着苹果水，愿意多等一盒。'
              : '面和菜都下锅，两份能合炒。'
          : '案上还剩 ' + (r.q.n - r.loaded) + ' 份面。'
        : !pan.greens
          ? '面饼在锅里，抓一把圆白菜。'
          : isBad
            ? '压住焦边，关火再铲。'
            : hot
              ? pan.brown + H.strength(r) >= 7
                ? '锅底快干了，再颠就冒烟。关火再装盒。'
                : '火苗窜上来了。轻颠还行，扬锅会冒烟。'
              : !r.fire && pan.brown < 3
                ? '拧火。锅心轻颠，拉柄扬锅。'
                : pan.brown < 3
                  ? '轻颠炒松，扬锅收干。两份面吃火。'
                  : !pan.soy
                    ? '还没淋酱。薄酱一勺，浓酱两勺。'
                    : pan.brown >= 5
                      ? '关火装盒。点水会焖软，也会冲掉一层酱。'
                      : '要脆边就再颠，想装盒先关火。'
  }
  function tag(m: Frame, o: Spot) {
    const xy =
      'left:' +
      pct(o.x - o.w / 2, m.w) +
      ';top:' +
      pct(o.y - o.h / 2, m.h) +
      ';width:' +
      pct(o.w, m.w) +
      ';height:' +
      pct(o.h, m.h)
    const cls = ['hw-object', o.tag || '', o.chosen ? 'chosen' : '', o.muted ? 'muted' : ''].join(' ')
    const attrs =
      ' data-spot="' +
      o.id +
      '" data-role="' +
      o.role +
      '" style="' +
      xy +
      '" class="' +
      cls +
      '"' +
      (o.aria ? ' aria-label="' + t(o.aria) + '"' : '') +
      (o.drag ? ' data-grip="' + o.drag + '"' : '')
    const label = o.label ? '<span>' + o.label + '</span>' : ''
    return o.action
      ? '<button type="button" data-go="' + o.action + '"' + attrs + '>' + label + '</button>'
      : '<div' + attrs + '>' + label + '</div>'
  }
  function view(s: State): VenuePage {
    v = model(services, s, mode, motion, done, speech)
    const { p, q, hire, work, w, h, narrow, weather, notes, items, font } = v
    if (work) cooking(v)
    else {
      cart(v)
      if (hire) job(v)
      else if (p) paid(v)
      else corner(v)
    }
    const location = hire ? '街角炒面' : narrow || v.short ? q.name : services.W.zones[s.loc][0] + ' · ' + q.name
    const label =
      narrow || v.short
        ? weather.temp + '°'
        : weather.sky + ' ' + weather.temp + '°C　' + weather.dir + ' ' + weather.wind + ' m/s'
    const hud =
      '<div class="hw-meta"><b>' +
      location +
      '</b> <time>' +
      clockAt(s.t) +
      '</time> ' +
      label +
      (narrow || v.short ? '' : '　' + cash(s.l.cash / 100)) +
      '</div>'
    const exit = p
      ? '<button class="hw-return" data-go="' +
        see('quit') +
        '">' +
        (quit ? '继续' : work ? '交班' : '放下') +
        '</button>'
      : ''
    const quitText = work ? '转给下一位，灶租和原料不退，本单没有工钱。' : '剩下的留给摊主，钱不退。'
    const words = quit ? quitText : reason || speech || v.info || ''
    const note =
      '<div class="hw-line' +
      (reason ? ' hw-error' : '') +
      '" role="status">' +
      t(words) +
      (quit
        ? '<button class="hw-give" data-go="' +
          (work ? go('quit', 'return') : go('leave', 'discard')) +
          '">' +
          (work ? '交还灶牌' : '留下离开') +
          '</button>'
        : '') +
      '</div>'
    const cls =
      'hw-world' +
      (entry ? ' hw-enter' : '') +
      (work && !v.r?.glass ? ' hw-work' : '') +
      (narrow ? ' hw-narrow' : '') +
      (v.short ? ' hw-short' : '')
    const size = '--hw-font:' + font + 'px;--hw-scale:' + w / h
    return [
      location,
      '<section class="' +
        cls +
        '" style="' +
        size +
        '"><canvas class="hw-scene" aria-hidden="true"></canvas><canvas class="hw-life" aria-hidden="true"></canvas>' +
        notes.join('') +
        items.map((o) => tag(v, o)).join('') +
        hud +
        exit +
        note +
        '</section>',
    ]
  }
  function mount(same: boolean, still: boolean, _tick: VenueClock, send: Send) {
    pause()
    const root = document.querySelector<HTMLElement>('.hw-world')
    if (!root) return
    const current = v
    const controller = new AbortController()
    const { signal } = controller,
      on = listener(signal)
    const painter = HawkerArt.paint(root, v, still || matchMedia('(prefers-reduced-motion: reduce)').matches)
    const by = (id: string) => root.querySelector<HTMLElement>('[data-spot="' + id + '"]')
    const find = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-spot]')
    const pick = (id?: string) => v.items.find((o) => o.id === id)
    let grip: Grip | null = null,
      swallow = false
    const msg = element(root, '.hw-line')
    const words = msg.textContent
    const write = (line: string) => {
      if (!quit) msg.textContent = line
    }
    const reset = () => {
      if (!grip) return
      grip.ghost?.remove()
      grip.el.classList.remove('hw-held')
      root.querySelector('.hw-hover')?.classList.remove('hw-hover')
      if (grip.seen) write(words)
      grip = null
      current.grip = null
      swallow = true
      painter.refresh()
    }
    off = () => {
      reset()
      controller.abort()
      painter.stop()
    }
    for (const type of ['blur', 'pagehide']) window.addEventListener(type, reset, { signal })
    for (const type of ['freeze', 'visibilitychange']) document.addEventListener(type, reset, { signal })
    window.addEventListener(
      'resize',
      () => {
        reset()
        send(see('resize'))
      },
      { signal }
    )
    on(root, 'pointercancel', reset)
    on(
      root,
      'click',
      (e) => {
        if (e.detail && swallow) {
          e.preventDefault()
          e.stopPropagation()
          swallow = false
        }
      },
      true
    )
    on(root, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return
      swallow = false
      const el = closest(e.target, '[data-grip]')
      if (!el || quit) return
      const type = el.dataset.grip
      const o = pick(el.dataset.spot)
      if (!type || !o) return
      grip = { quantity: 0, id: e.pointerId, el, type, o, x: e.clientX, y: e.clientY, pull: 0 }
      el.setPointerCapture(e.pointerId)
    })
    const preview = (e: PointerEvent) => {
      const d = grip
      if (!d || d.id !== e.pointerId) return
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y
      if (!d.seen && Math.hypot(dx, dy) < 7) return
      d.seen = true
      d.el.classList.add('hw-held')
      const target = find(e.clientX, e.clientY)
      const aim = target?.dataset.spot
      root.querySelector('.hw-hover')?.classList.remove('hw-hover')
      d.dest = aim
      if (target && target !== d.el) target.classList.add('hw-hover')
      v.grip = d
      d.pull = Math.max(0, Math.min(1, -dy / Math.max(44, d.el.offsetHeight * 0.47)))
      if (d.type === 'press' || d.type === 'water') {
        const m = v.m
        if (!m) return
        const max = d.type === 'press' ? Math.min(m.left, 3 * m.n - m.juice) : m.left
        d.quantity = Math.min(
          max,
          Math.max(1, Math.round((max * Math.abs(dy)) / Math.max(62, d.el.offsetHeight * 0.46)))
        )
        write((d.type === 'press' ? '苹果原汁' : '热水') + ' ' + d.quantity * 25 + ' ml　松手落杯')
        painter.refresh()
      } else if (d.type === 'rim' || d.type === 'middle') {
        d.pointer = [e.clientX / v.scale, e.clientY / v.scale]
        painter.refresh()
      } else if (d.type === 'wok') {
        write(aim === 'box' ? '斜过锅沿装一盒' : d.pull > 0.6 ? '扬锅' : '轻颠')
        painter.refresh()
      } else if (d.type === 'fire') {
        if (target?.dataset.role === 'fire') write('灶阀　' + target.textContent)
      } else if (d.o.picture) {
        if (!d.ghost) {
          const el = document.createElement('canvas')
          const pic = d.o.picture
          el.width = pic.width
          el.height = pic.height
          context2d(el).drawImage(pic, 0, 0)
          el.className = 'hw-ghost'
          el.style.width = Math.min(127, d.el.offsetWidth) + 'px'
          root.append(el)
          d.ghost = el
        }
        d.ghost.style.left = e.clientX + 'px'
        d.ghost.style.top = e.clientY + 'px'
        d.ghost.style.rotate = Math.max(-13, Math.min(13, dx * 0.09)) + 'deg'
      }
    }
    on(root, 'pointermove', preview)
    on(root, 'pointerup', (e) => {
      if (!grip || grip.id !== e.pointerId) return
      preview(e)
      const d = grip
      if (!d.seen) {
        grip = null
        return
      }
      reset()
      if (e.clientX < 0 || e.clientY < 0 || e.clientX >= innerWidth || e.clientY >= innerHeight) return
      const hit = d.dest
      const target = pick(hit)
      const type = d.type
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y
      if (type === 'fire' && target?.role === 'fire') return send(target.action)
      if (type === 'wok') {
        if (hit === 'box') return send(go('box'))
        if (
          hit === 'wok' ||
          hit === 'handle' ||
          (dy < 0 && Math.abs(dx) < d.el.offsetWidth && dy > -innerHeight * 0.37)
        )
          return send(go('flip', d.pull > 0.6 ? 'high' : 'low'))
      }
      if (
        (type === 'press' || type === 'water') &&
        (hit === type ||
          hit === 'drink' ||
          (Math.abs(dx) < d.el.offsetWidth * 0.47 && Math.abs(dy) < d.el.offsetHeight))
      )
        return send(go(type, d.quantity))
      if (type === 'drink' && v.r?.glass && target?.role === 'person' && target.action) return send(target.action)
      if (type === 'box' && v.r?.box) {
        if (target?.role === 'person' && target.action) return send(target.action)
        if (hit === 'wok') return send(go('back'))
      }
      if (
        (['nest', 'soy', 'greens', 'splash', 'flap'].includes(type) && hit === 'wok') ||
        (['herb', 'sticks'].includes(type) && hit === 'box') ||
        (type === 'cash' && hit === 'owner') ||
        (type === 'sleeve' && Math.abs(dx) > 34 && Math.abs(dy) < d.el.offsetHeight) ||
        (['knot', 'fold'].includes(type) && hit === 'lunch') ||
        (['rim', 'middle'].includes(type) && hit === 'bowl') ||
        (type === 'drink' && hit === 'drink' && Math.abs(dx) > 22)
      )
        return send(d.o.action)
    })
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          !root.isConnected ||
          e.repeat ||
          e.metaKey ||
          e.altKey ||
          e.ctrlKey ||
          e.isComposing ||
          e.defaultPrevented
        )
          return
        const el = closest(e.target, '.hw-object')
        if (e.key === 'Escape' && grip) {
          e.preventDefault()
          reset()
          return
        }
        const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
        if (el && dir) {
          e.preventDefault()
          if (['press', 'water'].includes(el.dataset.grip ?? '') && dir[1]) {
            const action = dir[1] < 0 ? go(el.dataset.grip ?? '', 1) : go('drain', 1)
            send(action)
            document.querySelector<HTMLElement>('[data-spot="' + el.dataset.spot + '"]')?.focus()
            return
          }
          const a = pick(el.dataset.spot)
          if (!a) return
          const next = v.items.filter((o) => o.action && (o.x - a.x) * dir[0] + (o.y - a.y) * dir[1] > 1)
          const dist = (o: Spot) =>
            Math.hypot(o.x - a.x, o.y - a.y) + 1.5 * Math.abs((o.x - a.x) * dir[1] + (o.y - a.y) * dir[0])
          const near = next.sort((l, r) => dist(l) - dist(r))[0]
          if (near) by(near.id)?.focus()
          return
        }
        if (quit || !v.work || v.r?.glass) return
        const id = {
          1: 'fire1',
          2: 'fire2',
          3: 'fire3',
          0: 'fire0',
          q: 'nest',
          w: 'greens',
          e: 'soy',
          r: 'splash',
          f: 'flap',
          a: 'wok',
          s: 'handle',
          d: 'box',
          z: 'herb',
          x: 'sticks',
          c: 'scrape',
        }[e.key.toLowerCase()]
        if (id && by(id)) {
          e.preventDefault()
          by(id)?.click()
        }
      },
      { capture: true, signal }
    )
  }
  return Object.freeze({
    view,
    enter,
    pause,
    mount,
    select,
    door,
    after,
    reject,
    confirm: () => null,
  })
}
function model(services: Services, s: State, mode: string, motion: string, done: string, speech: string) {
  const H = services.Hawker
  const scale = Math.max(1, Math.min(2.5, Math.min(innerWidth / 552, innerHeight / 420)))
  const w = Math.round(innerWidth / scale),
    h = Math.round(innerHeight / scale)
  const short = innerHeight < 470 && innerWidth >= 500
  const narrow = !short && (innerWidth < 670 || innerWidth < innerHeight * 0.97)
  const big = document.body.classList.contains('large')
  const font = Math.round(
    (short
      ? 12.6
      : narrow
        ? Math.max(13, Math.min(16, innerWidth / 24))
        : Math.max(14, Math.min(21, innerWidth / 76))) * (big ? 1.15 : 1)
  )
  const shift = s.hawkerShift
  const q = services.Stalls.local(s)
  const work = shift?.kind === 'wok'
  const hire = work || mode === 'hire'
  const day = minute(s) >= 390 && minute(s) < 1020
  const weather = services.W.weather(s)
  const open = !q.closed && minute(s) >= q.start && minute(s) < q.end
  const menu = services.Stalls.menu(s, q)
  const r = work ? H.replay(s) : null
  const p: Food | undefined = r?.glass || shift
  const m = p && H.drink(p.kind) ? H.brew(p) : null
  const yard = Math.round(h * (work ? (short ? 0.275 : narrow ? 0.292 : 0.321) : narrow ? 0.432 : 0.565))
  const a = Math.min((w - 4) / (narrow ? 504 : 625), (yard - (narrow ? 45 / scale : 8)) / 233)
  const truck = { x: Math.round(w / 2 - 292 * a), y: Math.round(yard - 231 * a), a }
  const items: Spot[] = []
  const notes: string[] = []
  const spot = (
    id: string,
    art: string,
    x: number,
    y: number,
    b: number,
    c: number,
    label: string,
    action: string,
    more: SpotStyle = {}
  ) => {
    items.push({ id, art, x, y, w: b, h: c, label, action, role: id, ...more })
  }
  const text = (cls: string, x: number, y: number, body: string, width?: number) =>
    notes.push(
      '<div class="hw-word ' +
        cls +
        '" style="left:' +
        pct(x, w) +
        ';top:' +
        pct(y, h) +
        (width ? ';width:' + pct(width, w) : '') +
        '">' +
        body +
        '</div>'
    )
  const effects: Effects = {}
  return {
    ...effects,
    s,
    w,
    h,
    scale,
    narrow,
    short,
    big,
    font,
    p,
    q,
    work,
    hire,
    day,
    weather,
    open,
    menu,
    r,
    m,
    yard,
    truck,
    items,
    notes,
    spot,
    text,
    motion,
    done,
    talk: !!speech,
    pad: font / scale,
  }
}

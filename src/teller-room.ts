import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import { required } from './garage-state.ts'
import { canvas as findCanvas, element } from './room-elements.ts'
import type { Send } from './room-elements'
import type { TellerArtApi } from './teller-art'
import type { LedgerApi } from './ledger'
import type { GarageApi } from './garage'
import type { PurseApi } from './purse'
import type { SolvencyApi } from './solvency'
import { context2d } from './camp-pixel.ts'
import { D, clock, date as calendarDate } from './calendar.ts'
import type { TellerShift, TellerApi } from './teller'
import type { GarageState } from './garage-state'
type State = Parameters<TellerApi['open']>[0] & GarageState & { borrowedPower?: unknown }
type Rect = [number, number, number, number]
type Hit = { id: string; go: string; title: string; box: Rect; to: string; key: string }
type Held = {
  o: Hit
  x: number
  y: number
  src: HTMLElement
  ptr: number
  moved: boolean
  trace: number[]
  letters: { x: number; y: number; text: string; color: string; size: number }[]
  target?: Hit
}
type Active = Extract<TellerShift, { tray: number[] }>
type Dependencies = {
  TellerArt: TellerArtApi
  Teller: TellerApi
  Ledger: LedgerApi
  Garage: GarageApi
  Purse: PurseApi
  Solvency: SolvencyApi
  W: {
    zones: readonly (readonly [string, ...unknown[]])[]
    weather(s: State): { sky: string; temp: number }
    bills(s: State): number
  }
  Charging: { deposit: number }
  Benefits: {
    monthly: number
    counterTime(s: State): number
    status(s: State): { next?: number; auto: boolean; balance: number }
  }
  htmlText: (value: string) => string
}

export function createTellerRoom(deps: Dependencies) {
  const A = deps.TellerArt,
    R = deps.Teller
  const labels: Record<string, string> = R.labels
  const cream = '#fff1cb',
    mint = '#8cf9cb',
    gold = '#ffce79',
    ink = '#19233a',
    red = '#96372f',
    teal = '#195457',
    dim = '#88b3c2'
  const { min, max, round } = Math
  const cash = (n: number) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  const date = (t: number) => calendarDate(t).md
  const compact = (t: number) => date(t) + ' ' + clock(t)
  const act = (name: string) => 'teller:' + name
  const bcenter = (x: number, y: number, w: number, h: number) => [x - w / 2, y - h / 2, w, h] satisfies Rect
  let current: State,
    release: (() => void) | null,
    reply = '',
    last = '',
    page = 0,
    motion: string,
    pecks = 0
  function pause() {
    release?.()
    release = null
  }
  function enter() {
    pause()
    reply = last = ''
    page = pecks = 0
  }
  function view(s: State): VenuePage {
    current = s
    const v = s.tellerShift,
      weather = deps.W.weather(s)
    const title = s.loc === 3 ? '泽行总行' : deps.Purse.cashpoint(s).fee ? '泽行代办' : '泽行自助'
    const stop = v && !R.done(v)
    return [
      title,
      '<div class="ze-room"><canvas class="ze-scene" aria-hidden="true"></canvas><div class="ze-hot"></div><canvas class="ze-fx" aria-hidden="true"></canvas><div class="ze-hud"><b>' +
        deps.W.zones[s.loc][0] +
        ' · ' +
        title +
        '</b>　' +
        clock(s.t) +
        '　' +
        weather.sky +
        ' ' +
        weather.temp +
        '℃</div>' +
        (stop
          ? '<button class="ze-away" data-go="teller:cancel">' +
            (R.machine(v) && v.stage !== 'slot' ? '撤单退卡' : '撤单') +
            '</button>'
          : '') +
        '<output class="ze-say" aria-live="polite"></output></div>',
    ]
  }
  function select(s: State, a: string, b: string) {
    last = a
    if (a === 'send') {
      reply = '联单拿好了。往上递进黑色单口。'
      return
    }
    if (a === 'book') {
      page = +b
      reply = ''
      return
    }
    const old = [...s.l.entries].reverse().find((r) => r.channel === 'card' && r.pieces)
    const sayings = [
      '铜雀低头一叩。底下的章倒着刻了两个字，已核。',
      '叩，叩。它嘴里的硬币和桌面焊在了一起。',
      old
        ? '它守着上一张回单，' + date(old.at) + '的' + old.label + '。'
        : '玻璃背后贴着一张旧纸条，铜雀全年无休。',
      '小陆　再敲下去，我还得给它算加班。',
    ]
    reply =
      a === 'bird'
        ? sayings[pecks++ % sayings.length]
        : a === 'ticket'
          ? '号纸背面印着招待所的留言。靠窗那间，一早就听见卖豆浆的。'
          : a === 'time'
            ? '新湾总行　周转柜 09–17 时，自助机和代收窗全天。'
            : a === 'clerk'
              ? ['小陆　票别塞到玻璃缝里。那一摞是去年的。', '老陶　我这盆发财树，一年只长了一片叶子。'][
                  Number(b)
                ]
              : a === 'loan'
                ? R.issue(s, 'loan') || '周转柜今天正常叫号。'
                : a === 'cover'
                  ? '请先把纸联对准日期和金额。'
                  : '取号纸的齿印有点浅。'
  }
  const teller = (s: State) => (R.number(s).window === 1 ? '小陆' : '老陶')
  function after(old: State, s: State, args: WorldCommand) {
    page = 0
    reply = ''
    last = roomText(args[1])
    motion = roomText(args[2])
    if (args[1] === 'tear' && !s.tellerShift) reply = '小陆　客户联夹好啦。下回在存折里翻。'
    if (args[1] === 'take') reply = '卡塞回了内袋。回单还烫手。'
    if (args[1] === 'cancel') reply = '单子作废，卡和钞票都收回来了。'
    if (args[1] === 'split') reply = '整张换开了。小票在右边。'
    if (args[1] === 'flatten') reply = '折角压平了，再送一次。'
    if (args[1] === 'match')
      reply =
        s.tellerShift?.kind === 'loan' ? '小陆　核准了。两联叠齐，一次签清。' : '小陆　对上了，核对付款来源。'
    reply = reply.replace('小陆', teller(old))
  }
  function reject(text: string) {
    const el = document.querySelector('.ze-say')
    if (!el) return false
    el.classList.add('ze-warn')
    el.textContent = text
    if (!document.body.classList.contains('still'))
      el.animate([{ marginLeft: '-4px' }, { marginLeft: '3px' }, { marginLeft: '0' }], { duration: 175 })
    return true
  }
  function explain(s: State) {
    const v = s.tellerShift
    if (page) return '存折只登已经发生的事。角上有下一页。'
    if (!v)
      return R.open(s)
        ? '小陆　取号纸在左边，存取现金走右边自助机。'
        : s.loc === 3
          ? '卷帘落下来了。存取现金和专项代收照常。'
          : '自助机认银行卡，不用亮付款码。'
    if (v.stage === 'ticket') return R.number(s).id + ' 号，请把号码纸递到叫号的窗口。'
    if (v.stage === 'desk') {
      if (!v.amount) return '小陆　要借多少？在借据上圈一个数。'
      if (!v.matched) return '小陆　夹上跟存折日期、金额一样的那张联。'
      const c = R.count(s, v)
      const why = R.authorize(s, v)
      if (why) return why
      if (c.picked !== c.target) return '点清现金送进钞盘。大票能换开。'
      if (c.online && !v.scanned)
        return v.kind === 'bill' ? '小陆　把卡贴到读卡器上。' : '小陆　付款码朝上放到扫描器。递单时才扣款。'
      return '小陆　核对好了就拿笔签字，签完再递单。'
    }
    return {
      signed: '小陆　铜雀是核对章，压在两联的骑缝上。',
      sealed: '小陆　把双联单递过来就入账。要改，抽回去重写。',
      slot: '卡面向上，芯片一头先送进去。',
      key: v.kind === 'atm' ? '先选存款或取款。' : '按键输入整元金额，核实后按确认。',
      sort: v.kind === 'draw' ? '点选要出的面额。钞槽里的票可撤回。' : '从钱包点钞，换开整票。点钞槽可退回。',
      crease: '验钞口吐出一张。用手指把右上角的折痕压平。',
      verify:
        v.kind === 'draw'
          ? '核对金额和手续费，按出钞，抽出后记账。'
          : '核对金额和手续费，确认入账。也可以退回重数。',
      cash: '从右数几张，捏住那张往下抽。取完记账。',
      stub: '回单出来了。沿齿口撕下客户联。',
      card: '别落下银行卡。',
    }[v.stage]
  }
  function create(root: HTMLElement, s: State) {
    const a = root.clientWidth,
      b = root.clientHeight
    const narrow = a / b < 1.17
    const scale = narrow ? min(a / 326, b / 566) : min(a / 700, b / 396)
    const w = round(a / scale),
      h = round(b / scale)
    const large = document.body.classList.contains('large')
    const size = max(14, min(23, scale * 10.9)) * (large ? 1.16 : 1)
    root.style.setProperty('--ze-text', min(size, a < 535 ? (large ? 16 : 14) : 24) + 'px')
    const p = CampPixel.create(findCanvas(root, '.ze-scene'), 1743 + s.loc, w, h)
    const fx = CampPixel.create(findCanvas(root, '.ze-fx'), 1743, w, h)
    const top = max(29, 59 / scale),
      floor = h - max(28, (narrow ? 55 : 42) / scale)
    const hot = element(root, '.ze-hot')
    const objects: Hit[] = []
    const bases = new Map<string, { carry: Rect; reveal: (p: Pixels) => void }>()
    function beneath(id: string, box: Rect, carry = box, extra = 3) {
      const [x, y, dx, dy] = box
      const left = Math.floor(x) - extra
      const top = Math.floor(y) - extra
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(dx) + extra * 2 + 2
      canvas.height = Math.ceil(dy) + extra * 2 + 2
      const ctx = context2d(canvas)
      ctx.drawImage(p.ctx.canvas, -left, -top)
      bases.set(id, { carry, reveal: (f) => f.ctx.drawImage(canvas, left, top) })
    }
    const style = ([x, y, dx, dy]: Rect) =>
      'left:' +
      (x / w) * 100 +
      '%;top:' +
      (y / h) * 100 +
      '%;width:' +
      (dx / w) * 100 +
      '%;height:' +
      (dy / h) * 100 +
      '%;'
    let html = ''
    function word(
      x: number,
      y: number,
      dx: number,
      dy: number,
      value: string | number,
      color = cream,
      factor = 1
    ) {
      if (!value) return
      const letters = [...String(value)].reduce((q, ch) => q + (ch.charCodeAt(0) < 128 ? 0.54 : 1), 0)
      const font = min(size * factor, dy * scale * 0.97, ((dx - 1) * scale) / letters)
      html +=
        '<span aria-hidden="true" class="ze-letter" style="' +
        style(bcenter(x, y, dx, dy)) +
        'font-size:' +
        font +
        'px;color:' +
        color +
        '">' +
        deps.htmlText(String(value)) +
        '</span>'
    }
    function hit(id: string, cmd: string, title: string, box: Rect, to = '', key = '') {
      const go = cmd.startsWith('@') ? 'tellerview:' + cmd.slice(1) : act(cmd)
      objects.push({ id, go, title, box, to, key })
      html +=
        '<button class="ze-object" aria-label="' +
        deps.htmlText(title) +
        '" data-go="' +
        go +
        '" data-ze="' +
        id +
        '"' +
        (to ? ' data-to="' + to + '"' : '') +
        (key ? ' aria-keyshortcuts="' + key + '"' : '') +
        ' style="' +
        style(box) +
        '"></button>'
    }
    function key(id: string, cmd: string, title: string, box: Rect, kind = 'green', shortcut = '') {
      const [x, y, dx, dy] = box
      const colors: Record<string, [string, string, string]> = {
        green: ['#216558', '#9dddd0', '#124046'],
        blue: ['#324966', '#87a9ba', '#142940'],
        red: ['#a64137', '#ffa66b', '#56283b'],
        gold: ['#e6ab58', '#fff2a2', '#8b5033'],
        light: ['#c0c5b6', '#fff6d4', '#586976'],
      }
      const pal = colors[kind]
      A.edge(p, x, y, dx, dy, ...pal)
      word(x + dx / 2, y + dy / 2, dx - 4, dy - 4, title, ['gold', 'light'].includes(kind) ? ink : cream, 1.1)
      hit(id, cmd, title, box, '', shortcut)
    }
    function tag(x: number, y: number, dx: number, dy: number, text: string, color = gold) {
      p.rect(x - dx / 2, y - dy / 2, dx, dy, '#091324eb')
      word(x, y, dx - 4, dy - 3, text, color)
    }
    function lines(box: Rect, rows: Line[], defaultColor = cream) {
      const [x, y, dx, dy] = box
      const dh = dy / rows.length
      rows.forEach((u, i) => {
        const [line, color, scale1] = Array.isArray(u) ? u : [u]
        word(x + dx / 2, y + (i + 0.5) * dh, dx - 4, dh * 0.97, line, color || defaultColor, scale1 || 1)
      })
    }
    return {
      s,
      v: s.tellerShift,
      p,
      fx,
      w,
      h,
      scale,
      narrow,
      top,
      floor,
      objects,
      beneath,
      bases,
      word,
      hit,
      tag,
      key,
      lines,
      finish: () => {
        hot.innerHTML = html
      },
    }
  }
  type Model = ReturnType<typeof create>
  type Desk = Model & { v: TellerShift }
  type Live = Model & { v: Active }
  type Line = string | [string, string, number?]
  function lobby(m: Model) {
    const { s, v, p, w, h, narrow: n, top, floor, word, hit, tag, lines } = m
    const open = R.open(s),
      q = R.number(s),
      gate = deps.Purse.cashpoint(s)
    const table = h * 0.708,
      glass = n ? h * 0.367 : h * 0.49
    A.city(p, s, glass + 11)
    const side = n ? w * 0.055 : w * 0.239,
      span = w - 2 * side
    const by = top + (n ? 31 : 57)
    const height = glass - by
    const header = n ? top : top - 8
    const track = n ? 24 : 31
    A.edge(p, side - 7, header, span + 14, track, '#164752', '#77aeae', '#0b2839')
    for (let i = 0; i < 4; i++)
      p.rect(side + span * 0.05 + i * span * 0.25, header + track - 4, span * 0.16, 1, '#ddae65')
    A.logo(p, side + span * 0.111, header + track * 0.45, n ? 0.62 : 0.86)
    word(
      w * 0.515,
      header + track * 0.46,
      span * 0.67,
      track * 0.76,
      s.loc === 3 ? '泽 行　新 湾 总 行' : gate.fee ? '泽 行　特 约 代 办' : '泽 行　自 助 网 点',
      cream,
      1.63
    )
    for (let i = 0; i < 2; i++) {
      const x = side + (i * span) / 2,
        dx = span / 2 - 4,
        cx = x + dx / 2
      const active = v && q.window === i + 1
      const off = !open && (!deps.Benefits.status(s).balance || !active)
      A.counter(p, x, by, dx, height, off, !!i, !!active)
      const y = n ? by - 7 : by - 20
      A.screen(p, x + 3, y, dx - 5, 17, true)
      const id = active ? q.id : off ? '暂停' : v ? 'A' + (q.n - 1) : '空闲'
      word(cx, y + 8, dx - 9, 15, '0' + (i + 1) + ' 窗　' + id, active ? gold : mint, 1.12)
      if (off)
        word(cx, by + height * 0.475, dx * 0.64, height * 0.22, s.loc === 3 ? '09 – 17' : '新湾柜面', cream, 1.07)
      if (v || !off)
        hit(
          'window' + (i + 1),
          v ? 'window:' + (i + 1) : '@clerk:' + i,
          '0' + (i + 1) + ' 窗 ' + id,
          [x, y, dx, glass + 17 - y],
          '',
          String(i + 1)
        )
    }
    if (!n) {
      A.lamp(p, w * 0.21, 40)
      A.lamp(p, w * 0.79, 40)
      A.plant(p, w * 0.263, table - 3, 1.16)
      A.plant(p, w * 0.727, table - 3, 0.87)
      const y = table - 35
      for (const d of [-1, 1]) {
        const x = w * (0.5 + d * 0.155)
        A.shadow(p, x, table - 3, 17, 4)
        A.chrome(p, x - 4, y - 6, 9, 41, true)
        p.ellipse(x, y - 10, 7, 7, ink)
        p.ellipse(x, y - 11, 6, 6, '#ad6c38')
        p.ellipse(x - 1, y - 13, 3, 2, gold)
        A.chrome(p, x - 13, table - 7, 26, 5)
      }
      const rope = []
      for (let j = 0; j <= 38; j++)
        rope.push(w * (0.345 + (0.31 * j) / 38), y - 3 + Math.sin((Math.PI * j) / 38) * 19)
      p.path(rope, '#411e2e', 6)
      p.path(rope, '#b33e37', 4)
      p.path(rope, '#e16545', 1)
    }
    const dy = n ? h * 0.438 : h * 0.331,
      dx = n ? w * 0.041 : w * 0.035
    const dw = n ? w * 0.443 : w * 0.19,
      dh = table - dy - 9
    const dc = dx + dw / 2
    A.dispenser(p, dx, dy, dw, dh)
    word(dc, dy + 7 + dh * 0.1, dw * 0.75, dh * 0.18, v ? '请 持 号' : '取 号', cream, 1.43)
    const choices = [
      [s.l.debt ? 'pay' : 'loan', s.l.debt ? '结清' : '周转款'],
      ...(s.l.bill?.arrears ? [['bill', '补扣']] : []),
      ['civic', '专项代收'],
    ]
    if (v) {
      lines([dx + 8, dy + dh * 0.33, dw - 16, dh * 0.34], [[q.id, gold, 1.4], labels[v.kind]], mint)
    } else {
      const rows = choices.length,
        row = (dh * 0.37) / rows
      for (const [i, [id, label]] of choices.entries()) {
        const y = dy + dh * 0.316 + i * row
        const ok = !R.issue(s, id)
        if (i > 0) p.rect(dx + dw * 0.12, y, dw * 0.76, 1, '#508387')
        word(
          dc,
          y + row * 0.5,
          dw * 0.75,
          row - 1,
          '▸ ' + label + (id === 'loan' || id === 'pay' ? (open ? ' 09–17' : ' 休') : ' '),
          ok ? mint : dim
        )
        hit(
          'number' + id,
          'number:' + id,
          '取号 · ' + labels[id],
          [dx + 4, y, dw - 8, row],
          '',
          id === 'loan' || id === 'pay' ? 'q' : id === 'civic' ? 'c' : 'b'
        )
      }
      A.slip(p, dc - dw * 0.19, dy + dh * 0.834, dw * 0.38, dh * 0.162)
      for (let j = 0; j < 7; j++)
        p.rect(dc - dw * 0.136 + j * dw * 0.035, dy + dh * 0.88, 1 + (j % 3), dh * 0.058, ink)
      hit('paper', 'number:' + (s.l.debt ? 'pay' : 'loan'), '取周转柜号码纸', [
        dx + 6,
        dy + dh * 0.73,
        dw - 12,
        dh * 0.26,
      ])
    }
    const ax = n ? w * 0.535 : w * 0.757,
      ay = n ? h * 0.428 : h * 0.19,
      aw = n ? w * 0.428 : w * 0.209,
      ah = table - ay - 9
    A.atm(p, ax, ay, aw, ah, n)
    word(ax + aw * 0.5, ay + ah * 0.164, aw * 0.9, ah * 0.145, 'ATM　存取现', cream, 1.35)
    lines(
      [ax + aw * 0.12, ay + ah * (n ? 0.321 : 0.302), aw * 0.59, ah * (n ? 0.18 : 0.225)],
      [
        [gate.fee ? '代办 ¥3' : '免手续费', mint],
        [gate.time + ' 分钟', gold],
      ]
    )
    if (!v) hit('atm', 'number:atm', '自助柜员机 · 存取现金', [ax, ay, aw, ah], '', 'a')
    A.wood(p, table)
    const py = (table + floor) / 2
    if (v) {
      const tx = w * 0.33,
        tw = w * 0.34,
        th = (floor - table) * 0.87
      A.mat(p, tx - 10, py - th / 2 - 3, tw + 20, th + 9)
      m.beneath('ticket', [tx, py - th / 2, tw, th], undefined, 5)
      A.slip(p, tx, py - th / 2, tw, th)
      lines(
        [tx + 3, py - th * 0.43, tw - 6, th * 0.84],
        [
          [labels[v.kind], teal],
          [q.id, red, 1.6],
          ['递 号 ↑', ink],
        ],
        ink
      )
      hit('ticket', '@ticket', '拿起号码纸 ' + q.id, [tx, py - th / 2, tw, th], 'window1 window2', 't')
    } else {
      const tx = n ? w * 0.042 : w * 0.154,
        tw = n ? w * 0.62 : w * 0.405,
        th = (floor - table) * (n ? 0.75 : 0.854)
      A.book(p, tx, py - th / 2, tw, th)
      const vl = tx + tw * 0.25,
        vr = tx + tw * 0.75
      const h1 = th * 0.308
      for (const [x, label, money] of [
        [vl, '电子余额', deps.Purse.digital(s)],
        [vr, '随身现钞', deps.Purse.notes(s)],
      ] as const) {
        word(x, py - h1 * 0.665, tw * 0.45, h1, label, teal)
        word(x, py + h1 * 0.463, tw * 0.43, h1, cash(money), ink, 1.23)
      }
      tag(tx + tw * 0.5, py + th * 0.46, n ? 98 : 108, n ? 17 : 15, '翻存折 · 查账')
      hit('ledger', '@book:1', '翻开存折核对账款', [tx, py - th / 2, tw, th], '', 'l')
    }
    if (!n) {
      if (!v) {
        m.beneath('bankcard', [w * 0.615, py - 22, 81, 48])
        A.card(p, w * 0.615, py - 22, 81, 48)
        word(w * 0.673, py + 13, 68, 10, '泽行 · 0301', cream, 0.9)
        hit('bankcard', 'number:atm', '拿卡到自助机', [w * 0.615, py - 22, 81, 48], 'atm')
      } else {
        A.paper(p, w * 0.1, py - 20, w * 0.16, 46)
        lines([w * 0.1, py - 20, w * 0.16, 46], ['号纸背面', '老城招待所'], teal)
        hit('ad', '@ticket', '看号码纸背面', [w * 0.1, py - 20, w * 0.16, 46])
      }
    }
    const bx = w * (n ? 0.83 : 0.858),
      k = min((floor - table) / 55, n ? 1.47 : 1.58)
    A.bird(p, bx, py + 20 * k, k, pecks % 2 ? 3 : 0)
    hit('bird', '@bird', '铜雀印章', bcenter(bx, py, 52 * k, 44 * k), '', 'n')
  }
  function books(m: Model) {
    const { s, p, w, top, floor, narrow: n, hit, lines, key } = m
    A.wood(p, 0)
    A.mat(p, w * 0.023, top, w * 0.954, floor - top)
    const q = deps.Ledger.nextBill(s.l),
      g = deps.Garage.schedule(s).find((r) => r.left),
      c = deps.Benefits.status(s),
      hold = deps.Solvency.position(s)
    const left: Line[] =
      page === 1
        ? [
            ['泽行存折  •• 0301', teal, 1.37],
            '电子余额　' + cash(deps.Purse.digital(s)),
            '现钞　' + cash(deps.Purse.notes(s)),
            '可取　' + cash(max(0, deps.Ledger.withdrawable(s.l) - deps.Purse.cashpoint(s).fee * 100)),
            '待结工钱　' + cash(deps.W.bills(s)),
            s.l.pending.length ? '最近 ' + compact(s.l.pending[0].due) : '没有待结联',
            '住店押金　' + cash(hold.deposit),
            '共享宝押金　' + cash(s.borrowedPower ? deps.Charging.deposit * 100 : 0),
          ]
        : [
            ['已入账', teal, 1.33],
            ...s.l.entries
              .slice(-7)
              .map(
                (r) =>
                  date(r.at) +
                  '　' +
                  (r.amount < 0 ? '−' : r.amount > 0 ? '+' : '') +
                  cash(Math.abs(r.amount || r.notes || 0))
              ),
          ]
    const right: Line[] =
      page === 1
        ? [
            ['扣款簿', red, 1.37],
            '周转余欠　' + cash(s.l.debt),
            q ? compact(q.due) + '　' + cash(q.amount) : '没有周转账单',
            '车款余欠　' + cash(deps.Garage.debt(s)),
            g ? date(deps.Garage.due(s)) + ' 代扣 ' + cash(deps.Garage.arrears(s) || g.left) : '没有车款账单',
            '专项欠缴　' + cash(c.balance * 100),
            c.next
              ? date(c.next) + (c.auto ? ' 代扣 ' : ' 出账 ') + cash(deps.Benefits.monthly * 100)
              : '没有下期专项',
            deps.Solvency.freeze(s) ? ['清算复核中', red] : '泊位到期　' + cash(hold.parking),
          ]
        : [['摘要', red, 1.33], ...s.l.entries.slice(-7).map((r) => r.label.slice(0, 12))]
    const xx = w * 0.05,
      yy = top + 11,
      ww = w * 0.9,
      hh = floor - top - 64
    if (n) {
      A.paper(p, xx, yy, ww, hh)
      lines([xx + 6, yy + 3, ww - 12, hh * 0.49], left, ink)
      p.rect(xx + 4, yy + hh * 0.5, ww - 8, 1, red)
      lines([xx + 6, yy + hh * 0.5, ww - 12, hh * 0.48], right, ink)
    } else {
      A.book(p, xx, yy, ww, hh)
      for (const [i, list] of [left, right].entries()) {
        const x = xx + (i * ww) / 2 + 12
        for (let j = 1; j < 8; j++) p.rect(x, yy + 8 + (j * (hh - 20)) / 8, ww / 2 - 24, 1, '#33747449')
        lines([x, yy + 8, ww / 2 - 24, hh - 20], list, ink)
      }
    }
    key(
      'flip',
      '@book:' + (page === 1 ? 2 : 1),
      page === 1 ? '下页 · 流水' : '上页 · 余额',
      [xx, floor - 40, ww * 0.45, 31],
      'blue',
      'ArrowRight'
    )
    key('close', '@book:0', '合上存折', [xx + ww * 0.55, floor - 40, ww * 0.45, 31], 'gold', 'l')
    hit('fold', '@book:0', '合上存折', [xx, yy, ww, hh])
  }
  function rack(m: Live, box: Rect, atm: boolean) {
    const { s, v, p, word, hit, tag, key } = m
    const [x, y, w, h] = box
    const c = R.count(s, v),
      draw = v.kind === 'draw'
    const reserve = R.reserve(s, v)
    const n = c.usingCoins ? 5 : 4
    const dx = w / n
    const point = atm ? 'feed' : ''
    const hh = min(h * 0.3, dx * 0.496)
    for (let i = 0; i < n; i++) {
      const cx = x + dx * (i + 0.5)
      if (i === 4) {
        const coin = y + h * 0.626
        p.ellipse(cx, coin, round(dx * 0.26), round(dx * 0.26), ink)
        p.ellipse(cx, coin, round(dx * 0.23), round(dx * 0.23), gold)
        word(cx, coin, dx * 0.79, hh * 0.67, '零', ink)
        tag(cx, y + h * 0.3, dx * 0.95, h * 0.18, v.coins ? '已放' : cash(deps.Purse.notes(s) % 1000))
        hit('coins', 'coins', '零钱袋 ' + cash(deps.Purse.notes(s) % 1000), [cx - dx * 0.5, y + 5, dx, h - 10])
        continue
      }
      const du = dx * 0.868,
        amount = R.notes[i],
        label = String(amount / 100)
      const top = y + h * 0.148
      const left = reserve[i] - v.tray[i]
      const j = min(h * 0.252, hh)
      p.rect(cx - du / 2 - 2, top - j / 2 - 2, du + 4, j + 6, '#0c1d2d')
      if (v.tray[i]) {
        m.beneath('pull' + i, [cx - du / 2, top - j / 2, du, j], undefined, 5)
        A.wad(p, cx - du / 2, top - j / 2, du, j, i, min(v.tray[i], 3))
        word(cx - du * 0.185, top, du * 0.5, j * 0.7, label, ink, 1.08)
        tag(cx + du * 0.273, top, du * 0.405, j * 0.86, '×' + v.tray[i], cream)
        hit('pull' + i, 'pull:' + i, '取回一张 ' + label, [cx - dx * 0.49, y, dx * 0.98, h * 0.32], 'push' + i)
      } else {
        word(cx, top, du, j * 0.69, '—', '#567080')
        hit('pull' + i, 'push:' + i, '放一张 ' + label, [cx - dx * 0.49, y, dx * 0.98, h * 0.32])
      }
      const cy = y + h * 0.559
      if (left) {
        m.beneath('push' + i, [cx - du / 2, cy - hh / 2, du, hh], undefined, 5)
        A.wad(p, cx - du / 2, cy - hh / 2, du, hh, i, min(left, 3))
        word(cx - du * 0.184, cy, du * 0.48, hh * 0.74, label, ink, 1.16)
        if (!draw) tag(cx + du * 0.282, cy + hh * 0.21, du * 0.4, hh * 0.53, '×' + left, cream)
      } else {
        A.edge(p, cx - du / 2, cy - hh / 2, du, hh, '#304456', '#506671', '#112434')
        word(cx, cy, du, hh, label + ' 空', dim)
      }
      hit(
        'push' + i,
        'push:' + i,
        (draw ? '配钞 ' : '放入 ') + label + ' 元',
        [cx - dx * 0.49, y + h * 0.367, dx * 0.98, h * 0.396],
        point + ' pull' + i,
        String(i + 1)
      )
      if (!draw && left && i < 3)
        key('split' + i, 'split:' + i, '换开', [cx - du * 0.46, y + h * 0.795, du * 0.92, h * 0.193], 'blue')
    }
  }
  function stub(m: Desk, box: Rect) {
    const { s, v, p, lines, word, hit } = m
    const [x, y, w, h] = box,
      row = s.l.entries[required(v.entry)]
    A.slot(p, x - 9, y - 6, w + 18, 15)
    m.beneath('tear', box, box, 5)
    A.slip(p, x, y, w, h)
    const atm = R.machine(v)
    const form = atm
      ? [
          '手续费 ' + cash(-row.amount),
          required(row.pieces)
            .map((n, i) => (n ? R.notes[i] / 100 + '×' + n : ''))
            .filter(Boolean)
            .join('　'),
        ]
      : v.kind === 'loan'
        ? ['固定利息 ' + cash(required(s.l.contract).interest), '首期 ' + compact(deps.Ledger.firstBill(v.at))]
        : ['现钞 ' + cash(-(row.notes || 0)), '电子 ' + cash(v.amount + (row.notes || 0))]
    lines(
      [x + 5, y + 9, w - 10, h - 16],
      [
        ['泽行 •• 0301　客户联', teal, 1.2],
        compact(v.at),
        [labels[v.kind] + ' ' + cash(v.amount), red, 1.29],
        ...form,
        '现钞余额 ' + cash(deps.Purse.notes(s)),
        '电子余额 ' + cash(deps.Purse.digital(s)),
        ['撕下回单 ↓', teal],
      ],
      ink
    )
    const r = round(min(h * 0.113, w * 0.103))
    A.seal(p, x + w - r - 8, y + h - r - 8, r)
    word(x + w - r - 8, y + h - r - 8, r * 1.58, r, '讫', red, 1.3)
    hit('tear', 'tear', '撕下回单', [x, y, w, h], 'down', 't')
  }
  function counter(m: Desk) {
    const { s, v, p, w, h, narrow: n, top, floor, word, hit, lines, key, tag } = m
    const y = n ? top + 57 : h * 0.27
    A.city(p, s, y + 6)
    const dx = n ? w * 0.79 : w * 0.474
    A.counter(p, (w - dx) / 2, top * 0.68, dx, y - top * 0.68 - 7, false, R.number(s).window === 2, true)
    if (!n) {
      A.plant(p, w * 0.203, y, 0.95)
      A.plant(p, w * 0.8, y, 0.96)
      A.lamp(p, w * 0.36, 35)
      A.lamp(p, w * 0.63, 35)
    }
    A.wood(p, y + 4)
    A.mat(p, w * 0.023, y + 12, w * 0.954, floor - y - 13)
    const tray = bcenter(w * 0.5, y + 7, n ? 109 : 149, n ? 22 : 19)
    A.slot(p, ...tray)
    word(w * 0.5, y + 7, tray[2] * 0.73, tray[3] * 0.71, '递 单 口', mint)
    if (R.done(v)) {
      const width = n ? w * 0.72 : w * 0.32,
        hh = floor - y - 46
      stub(m, [(w - width) / 2, y + 32, width, hh])
      if (!n) {
        A.bird(p, w * 0.21, floor - 52, 2)
        A.pen(p, w * 0.724, y + 68, w * 0.086, 71)
      }
      return
    }
    const start = y + 25,
      span = floor - start - 11,
      ww = n ? w * 0.856 : w * 0.413
    const left = n ? (w - ww) / 2 : w * 0.064
    const lt = n ? span * (v.kind === 'loan' ? 0.481 : 0.445) : span
    const rx = n ? left : w * 0.524,
      ry = n ? start + lt + 7 : start,
      rh = n ? span - lt - 7 : span
    const cx = rx + ww / 2
    A.folder(p, left, start, ww, lt)
    A.form(p, rx, ry, ww, rh)
    const ear: Rect = [left + ww - 0.14 * ww, start, ww * 0.14, lt * 0.21]
    hit('passbook', '@book:1', '翻到账款页', ear, '', 'b')
    const loan = v.kind === 'loan',
      civic = v.kind === 'civic',
      bill = v.kind === 'bill'
    const amounts = deps.Ledger.amounts(s.l, s.t)
    const signed = ['signed', 'sealed'].includes(v.stage)
    const c = R.count(s, v)
    const t = v.amount ? R.term(s, v) : null
    const title: Line = [loan && n ? '周转借款　不能提现' : '泽行　' + labels[v.kind] + '　•• 0301', teal, 1.13]
    const first: Line = t
      ? [t.label + ' ' + date(t.at) + '　' + cash(t.amount), red, 1.15]
      : ['在借据上圈金额', red]
    const rest: Line[] = loan
      ? [
          ...(n
            ? ['本金 ' + cash(v.amount) + '　息 ' + cash(t?.fee || 0) + ' 不退']
            : [
                '电子入账 ' + cash(v.amount) + '　固定息 ' + cash(t?.fee || 0),
                '待结工钱 ' + cash(deps.W.bills(s)) + '　借款不能提现',
              ]),
          '工钱扣 25%　' + compact(s.t + 28 * D) + ' 起 40%',
          '每周 06:00 另扣　共用余欠',
          '欠付停网购和新订阅，次日重扣',
          ...(n ? [] : ['提前结清不退息']),
        ]
      : [
          '电子 ' + cash(deps.Purse.digital(s)) + '　现钞 ' + cash(deps.Purse.notes(s)),
          [labels[v.kind] + ' ' + cash(v.amount), red, 1.22],
          civic
            ? '代收用时 ' + deps.Benefits.counterTime(s) + ' 分钟'
            : bill
              ? '补齐欠付，余款按期扣'
              : '提前结清，固定利息不退',
          '现金 ' + cash(c.cash) + '　电子 ' + cash(c.online),
          '点钞 ' + cash(c.picked) + ' / ' + cash(c.target) + (c.change ? '　找 ' + cash(c.change) : ''),
        ]
    const tabs = loan ? min(n ? 31 : 33, lt * 0.196) : 0
    const rows = [title, first, ...rest]
    const rowHeight = (lt - tabs - 8) / rows.length
    for (let i = 1; i <= rows.length; i++)
      p.rect(left + 15, start + 3 + rowHeight * i, ww - 20, 1, i === 1 ? '#99322f77' : '#19545735')
    lines([left + 16, start + 3, ww - 23, lt - tabs - 8], rows, ink)
    if (loan) {
      for (const [i, a] of amounts.entries()) {
        const dx = (ww - 18) / amounts.length
        const box: Rect = [left + 9 + dx * i, start + lt - tabs - 4, dx - 5, tabs - 3]
        if (!signed) {
          const [x, y, w, h] = box
          const z = x + w * 0.513
          const mid = y + h * 0.5
          word(z, mid, w * 0.78, h * 0.68, cash(a), v.amount === a ? red : ink, 1.22)
          p.line(x + w * 0.185, y + h * 0.85, x + w * 0.84, y + h * 0.85, '#5f7278')
          if (v.amount === a) {
            const curve = []
            for (let j = 0; j <= 36; j++)
              curve.push(
                z + Math.cos(j * 0.196) * w * 0.393,
                mid + h * 0.436 * Math.sin(j * 0.196) + Math.cos(j * 0.196) * 2
              )
            p.path(curve, '#a43e30', 2)
          } else {
            p.rect(x + w * 0.082, mid - 3, 6, 6, '#876e5b')
            p.rect(x + w * 0.082 + 1, mid - 2, 4, 4, cream)
          }
          hit('amt' + i, 'amount:' + a / 100, '圈选本金 ' + cash(a), box, '', String(i + 1))
        } else if (a === v.amount)
          word(
            left + ww / 2,
            start + lt - tabs * 0.57,
            ww - 10,
            tabs * 0.78,
            '本金 ' + cash(a) + '　应还 ' + cash(a + required(t).fee),
            red,
            1.14
          )
      }
    }
    if (!v.matched) {
      if (t) {
        const dates = R.slips(s, v)
        const hh = rh * 0.509
        const dw = (ww - 22) / 3
        word(cx, ry + rh * 0.1, ww - 12, rh * 0.17, '挑同一笔账单联', teal, 1.21)
        for (const [i, r] of dates.entries()) {
          const x = rx + 13 + i * dw,
            sy = ry + rh * (i === 1 ? 0.175 : 0.208)
          m.beneath('match' + i, [x, sy, dw - 5, hh], undefined, 4)
          A.slip(p, x, sy, dw - 5, hh, ['white', 'cream', 'red'][i])
          lines(
            [x + 2, sy + 7, dw - 10, hh - 15],
            [[['甲联', '乙联', '丙联'][i], teal], date(r.at), [cash(r.amount), red]],
            ink
          )
          hit(
            'match' + i,
            'match:' + i,
            '核对 ' + date(r.at) + ' ' + cash(r.amount),
            [x, sy, dw - 5, hh],
            'receipt',
            ['j', 'k', 'l'][i]
          )
        }
        A.clip(p, rx + ww * 0.11, ry + rh * 0.801, ww * 0.78, rh * 0.163)
        word(cx, ry + rh * 0.875, ww - 22, rh * 0.098, '夹 账 单 联', teal, 1.03)
        hit('receipt', '@cover', '夹账单联', [rx + 8, ry + rh * 0.798, ww - 17, rh * 0.153])
      } else {
        const arr = deps.Solvency.position(s),
          q = deps.Ledger.quote(s.l, s.t),
          due = deps.Benefits.status(s)
        lines(
          [rx + 14, ry + 6, ww - 28, rh - 13],
          [
            ['核 额 联', teal, 1.33],
            '已核可借 ' + cash(q.available),
            '电子 ' + cash(deps.Purse.digital(s)) + '　现钞 ' + cash(deps.Purse.notes(s)),
            '车款本金占额 ' + cash(s.l.vehiclePrincipal || 0),
            '待结工钱 ' + cash(deps.W.bills(s)) + '　押金 ' + cash(arr.deposit),
            due.next ? '专项 ' + date(due.next) + '　' + cash(deps.Benefits.monthly * 100) : '没有下期专项',
            ['取一档本金核对分期', red],
          ],
          ink
        )
      }
      return
    }
    const ready = c.picked === c.target && (!c.online || v.scanned) && !R.authorize(s, v)
    if (signed) {
      const sealed = v.stage === 'sealed'
      const tx = rx + ww * 0.064,
        ty = ry + rh * 0.05,
        tw = ww * 0.87,
        th = rh * 0.567
      A.underleaf(p, tx, ty, tw, th)
      if (sealed) m.beneath('paper', [tx, ty, tw, th], undefined, 5)
      A.slip(p, tx, ty, tw, th, 'white')
      p.line(tx + 4, ty + th * 0.625, tx + tw - 4, ty + th * 0.625, '#a44d47', 1, 2)
      lines(
        [tx + 4, ty + 6, tw - (n ? tw * 0.166 : 8), th * 0.553 - 5],
        [[labels[v.kind] + '　' + cash(v.amount), red, 1.17], first],
        ink
      )
      A.autograph(p, tx + tw * 0.117, ty + th * 0.64, min(0.98, th * 0.008))
      word(tx + tw * 0.547, ty + th * 0.799, tw * 0.312, th * 0.206, loan ? '本人签收' : '同意扣款', ink)
      const x = tx + tw * 0.858,
        sy = ty + th * 0.625,
        r = round(min(tw * 0.107, th * 0.17))
      if (sealed) {
        A.seal(p, x, sy, r)
        word(x, sy, r * 1.61, r * 1.2, '已核', red, 1.13)
        hit('paper', '@send', '拿起双联单', [tx, ty, tw, th], 'slot', 'u')
        hit('slot', 'lodge', '递单入账', tray)
        hit('lodge', 'lodge', '递单入账', [rx + ww * 0.302, ry + rh * 0.7, ww * 0.342, rh * 0.202])
      } else {
        const d = r + 3
        for (const j of [-d, d]) {
          p.line(x + j, sy - d, x + j, sy + d, '#ab6958', 1, 2)
          p.line(x - d, sy + j, x + d, sy + j, '#ab6958', 1, 2)
        }
        word(x, sy, r * 1.76, r * 1.4, '核印', red)
        hit('stampPad', 'stamp', '盖双联核对章', bcenter(x, sy, d * 2, d * 2))
      }
      const padY = ry + rh * 0.81
      const stampX = rx + ww * 0.797
      const stampY = padY + rh * 0.113
      const zoom = rh * 0.00554
      A.inkpad(p, stampX, stampY, zoom)
      m.beneath('stamp', [stampX - 32 * zoom, stampY - 45 * zoom, 62 * zoom, 52 * zoom])
      A.bird(p, stampX, stampY - zoom, zoom, sealed ? 3 : 0)
      if (!sealed)
        hit('stamp', 'stamp', '拿起铜雀核对章', bcenter(stampX, padY, ww * 0.291, rh * 0.28), 'stampPad', 'g')
      const bx = rx + ww * 0.063,
        by = ry + rh * 0.717
      A.paper(p, bx, by, ww * 0.205, rh * 0.194, 'red')
      word(bx + ww * 0.101, by + rh * 0.094, ww * 0.18, rh * 0.13, '改写', red)
      hit('amend', 'amend', '取回改写', [bx, by, ww * 0.205, rh * 0.194], '', 'e')
      word(rx + ww * 0.478, padY, ww * 0.352, rh * 0.145, sealed ? '↑ 递单入账' : '盖核对章 ↗', teal, 1.06)
      return
    }
    if (!loan && !ready) {
      if (!bill)
        key(
          'method',
          'method',
          v.method === 'paper' ? '现金优先 ⇄' : '扫码优先 ⇄',
          [rx + 7, ry + 5, ww * 0.396, min(31, rh * 0.169)],
          'blue',
          'm'
        )
      if (c.online)
        word(
          rx + ww * 0.706,
          ry + rh * 0.104,
          ww * 0.54,
          rh * 0.145,
          (bill ? '刷卡 ' : '亮码 ') + cash(c.online),
          teal,
          1.1
        )
      if (c.picked !== c.target) {
        rack({ ...m, v }, [rx + 9, ry + rh * 0.234, ww - 18, rh * 0.715], false)
        return
      }
      const slot = bcenter(cx, ry + rh * 0.35, ww * 0.572, rh * 0.17)
      A.slot(p, ...slot)
      word(cx, ry + rh * 0.35, ww * 0.456, rh * 0.143, bill ? '感应区' : '扫码器', mint)
      hit('reader', 'scan', bill ? '读银行卡' : '扫描付款码', slot, '', 's')
      if (bill) {
        const box = bcenter(cx, ry + rh * 0.695, min(ww * 0.62, rh * 0.61), rh * 0.39)
        m.beneath('scanCard', box)
        A.card(p, ...box)
        hit('scanCard', 'scan', '贴卡补扣', box, 'reader')
      } else {
        const box = bcenter(cx, ry + rh * 0.706, rh * 0.311, rh * 0.478)
        m.beneath('scanPhone', box)
        A.edge(p, ...box, '#32384f', '#71859a', '#1a1c2b')
        p.rect(box[0] + 4, box[1] + 7, box[2] - 9, box[3] - 15, cream)
        for (let i = 0; i < 39; i++)
          p.rect(box[0] + 6 + p.rand(round(box[2] - 15)), box[1] + 10 + p.rand(round(box[3] - 25)), 4, 4, ink)
        hit('scanPhone', 'scan', '放上付款码', box, 'reader')
      }
      return
    }
    lines(
      [rx + 9, ry + 5, ww - 18, rh * 0.37],
      [
        [required(t).label + ' ' + date(required(t).at) + '　' + cash(required(t).amount), teal, 1.08],
        [loan ? '应还本息 ' + cash(v.amount + required(t).fee) : '本次扣款 ' + cash(v.amount), red, 1.26],
        ['核对无误后签字', ink],
      ]
    )
    p.line(rx + 12, ry + rh * 0.434, rx + ww - 12, ry + rh * 0.434, '#316b6688', 1, 2)
    const pen = bcenter(rx + ww * 0.233, ry + rh * 0.673, ww * 0.292, rh * 0.26)
    const slot = bcenter(rx + ww * 0.678, ry + rh * 0.673, ww * 0.445, rh * 0.26)
    A.cradle(p, ...pen)
    m.beneath('pen', pen, pen, 9)
    A.tether(p, pen[0] + 3, pen[1] + 8, pen[0] + pen[2] - 4, pen[1] + 4)
    A.pen(p, ...pen)
    A.slip(p, slot[0] - 4, slot[1] - 12, slot[2] + 8, slot[3] + 14)
    p.rect(slot[0], slot[1], slot[2], slot[3] - 5, '#f8e3b0')
    p.line(slot[0], slot[1] + slot[3], slot[0] + slot[2], slot[1] + slot[3], red)
    word(rx + ww * 0.678, ry + rh * 0.673, slot[2], slot[3] * 0.68, '签　名', red)
    hit('pen', 'sign', '拿笔签名', pen, 'sign', 's')
    hit('sign', 'sign', '签名', slot)
    if (!loan && !bill) {
      hit('method', 'method', '重选付款方式', [rx + 8, ry + rh * 0.82, ww - 16, rh * 0.15])
      tag(cx, ry + rh * 0.904, ww * 0.6, rh * 0.128, '重选付款方式')
    }
  }
  function machine(m: Desk) {
    const { s, v, p, w, h, narrow: n, top, floor, word, hit, lines, key } = m
    const gate = deps.Purse.cashpoint(s),
      stage = v.stage,
      draw = v.kind === 'draw'
    const name = labels[v.kind] || '自助柜员机'
    const amt = v.amount || Number('digits' in v ? v.digits : undefined) * 100
    A.city(p, s, h * 0.74)
    if (!n) {
      A.lamp(p, w * 0.09, 42)
      A.lamp(p, w * 0.91, 42)
      A.plant(p, w * 0.09, h * 0.82, 1.43)
      A.plant(p, w * 0.91, h * 0.82, 1.43)
    }
    const cw = w * (n ? 0.936 : 0.722),
      x = (w - cw) / 2,
      y = top + 4
    A.cabinet(p, x, y, cw, h - y - 2)
    const span = floor - y
    const bezel: Rect = [x + 12, y + 13, cw - 24, span * (n ? 0.294 : 0.288)]
    const [sx, sy, sw, sh] = bezel
    A.screen(p, ...bezel)
    const display: Line[] =
      stage === 'slot'
        ? [
            ['泽行  ·  24 小时自助', mint, 1.23],
            gate.name + '　' + gate.time + ' 分钟',
            gate.fee ? '每笔手续费 ¥3' : '本机存取免手续费',
          ]
        : [
            [name + '　•• 0301　' + (gate.fee ? '代办 ¥3' : '免手续费') + '　' + gate.time + ' 分钟', mint, 1.07],
            '电子 ' + cash(deps.Purse.digital(s)) + '　现钞 ' + cash(deps.Purse.notes(s)),
            '可取 ' +
              cash(max(0, deps.Ledger.withdrawable(s.l) - gate.fee * 100)) +
              (s.l.bill?.arrears ? '　有欠付' : ''),
          ]
    if (stage === 'cash') {
      const fan = R.fan(v)
      const shown = fan.visible.reduce((n, i) => n + R.notes[i], 0)
      display[2] =
        '夹口 ' +
        fan.visible.length +
        ' 张 ' +
        cash(shown) +
        (fan.count > fan.visible.length
          ? '　机内 ' + (fan.count - fan.visible.length) + ' 张 ' + cash(fan.left - shown)
          : '　最后一叠')
    }
    const text =
      stage === 'key'
        ? v.kind === 'atm'
          ? '存 / 取　20　50　100　300 元'
          : name + ' ¥' + (v.digits || '___') + '　整元'
        : stage === 'sort'
          ? '目标 ' + cash(v.amount) + '　钞槽 ' + cash(R.total(v.tray))
          : stage === 'crease'
            ? '退回　票角折叠'
            : stage === 'slot'
              ? '请插入银行卡'
              : stage === 'card'
                ? '请取卡'
                : stage === 'stub'
                  ? '已记账　' + cash(v.amount)
                  : stage === 'cash'
                    ? '出钞 ' + cash(amt) + '　已点 ' + cash(amt - R.fan(v).left)
                    : name + ' ' + cash(amt) + '　待核对'
    lines([sx + 6, sy + 2, sw - 12, sh - 4], [...display, [text, gold, 1.32]])
    const y1 = sy + sh + 13,
      h1 = floor - y1 - 1
    const dx = sw * 0.94,
      left = sx + sw * 0.03
    A.edge(p, x + 8, y1 - 3, cw - 16, h1 + 15, '#364758', '#788ea1', '#172538')
    if (!n && ['slot', 'card', 'verify', 'stub', 'cash', 'crease'].includes(stage)) {
      for (const k of [-1, 1]) {
        const x = w * 0.5 + k * sw * 0.434
        if (stage === 'slot' || stage === 'card' || stage === 'stub') {
          A.speaker(p, x, y1 + h1 * 0.31, 0.91)
          for (let j = 0; j < 7; j++) {
            p.rect(x - 15, y1 + h1 * 0.57 + j * 4, 30, 3, '#1a2635')
            p.rect(x - 14, y1 + h1 * 0.57 + j * 4 + 2, 28, 1, '#577187')
          }
        }
      }
    }
    if (stage === 'stub') {
      const ww = dx * (n ? 0.76 : 0.52)
      stub(m, [w * 0.5 - ww / 2, y1 + 11, ww, h1 - 15])
      return
    }
    if (stage === 'slot' || stage === 'card') {
      const ww = min(h1 * 0.76, dx * 0.61),
        hh = ww * 0.592
      const cx = w * 0.5
      const slot = bcenter(cx, y1 + h1 * 0.219, ww + 25, min(h1 * 0.233, 39))
      const card = bcenter(cx, stage === 'slot' ? y1 + h1 * 0.665 : y1 + h1 * 0.302 + hh * 0.31, ww, hh)
      A.slot(p, ...slot)
      word(
        cx,
        slot[1] + slot[3] * 0.48,
        slot[2] * 0.82,
        slot[3] * 0.57,
        stage === 'slot' ? '↑　插 卡　↑' : '',
        mint,
        1.4
      )
      m.beneath('card', card)
      A.card(p, ...card)
      const topCard = card[1]
      word(cx, topCard + hh * 0.716, ww * 0.81, hh * 0.216, '泽行　•• 0301', cream, 1.2)
      hit(
        'card',
        stage === 'slot' ? 'insert' : 'take',
        stage === 'slot' ? '插入泽行卡' : '取回银行卡',
        card,
        stage === 'slot' ? 'slot' : 'down',
        'i'
      )
      if (stage === 'slot') hit('slot', 'insert', '插卡口', slot)
      return
    }
    if (stage === 'key') {
      const hk = h1 * 0.19
      for (const [i, mode] of ['draw', 'deposit'].entries()) {
        key(
          mode,
          'mode:' + mode,
          mode === 'draw' ? '取现' : '存现',
          [left + dx * i * 0.51, y1 + 4, dx * 0.49 - 2, hk - 2],
          v.kind === mode ? 'gold' : 'green',
          i ? 'p' : 'd'
        )
      }
      const row = h1 * 0.18
      word(w * 0.5, y1 + h1 * 0.269, dx * 0.945, h1 * 0.118, '单笔　20 / 50 / 100 / 300 元', gold)
      const dw = dx / 4
      for (const [i, k] of ['1', '2', '3', 'erase', '4', '5', '6', '0', '7', '8', '9', 'enter'].entries()) {
        const name = k === 'enter' ? '确认' : k === 'erase' ? '退格' : k
        const op = k === 'enter' || k === 'erase' ? k : 'digit:' + k
        key(
          'key' + k,
          op,
          name,
          [left + (i % 4) * dw, y1 + h1 * 0.349 + Math.floor(i / 4) * h1 * 0.211, dw - 4, row],
          k === 'erase' ? 'red' : k === 'enter' ? 'green' : 'light',
          k === 'erase' ? 'Backspace' : k === 'enter' ? 'Enter' : k
        )
      }
      return
    }
    if (stage === 'sort') {
      const rackBox: Rect = [left, y1 + h1 * 0.303, dx, h1 * 0.674]
      const slot = bcenter(left + dx * 0.503, y1 + h1 * 0.146, dx * 0.47, h1 * 0.177)
      A.slot(p, ...slot)
      word(
        w * 0.5,
        slot[1] + slot[3] * 0.47,
        slot[2] * 0.82,
        slot[3] * 0.64,
        draw ? '核对配钞' : '送入验钞',
        mint,
        1.19
      )
      hit('feed', 'feed', draw ? '核对配钞' : '送入验钞', slot, '', 'f')
      key('edit', 'edit', '改金额', [left, y1 + h1 * 0.06, dx * 0.229, h1 * 0.17], 'red', 'e')
      word(left + dx * 0.88, y1 + h1 * 0.14, dx * 0.228, h1 * 0.13, '↓ 钞槽', gold)
      rack({ ...m, v }, rackBox, true)
      if (draw) word(w * 0.5, y1 + h1 * 0.901, dx - 7, h1 * 0.162, '可自选大小票　·　点上排撤回', cream)
      return
    }
    if (stage === 'verify') {
      const list = v.tray.map((n, i) => (n ? R.notes[i] / 100 + ' 元 × ' + n : '')).filter(Boolean)
      const ww = dx * 0.866
      A.paper(p, w * 0.5 - ww / 2, y1 + h1 * 0.054, ww, h1 * 0.61)
      lines(
        [w * 0.5 - ww / 2 + 5, y1 + h1 * 0.066, ww - 10, h1 * 0.57],
        [
          [name + ' ' + cash(amt) + '　手续费 ' + cash(gate.fee * 100), red, 1.15],
          list.slice(0, 2).join('　'),
          ...(list.length > 2 ? [list.slice(2).join('　')] : []),
          ['电子余额将为 ' + cash(deps.Purse.digital(s) + (draw ? -amt : amt) - gate.fee * 100), teal],
        ],
        ink
      )
      key('edit', 'edit', '退回重数', [left, y1 + h1 * 0.73, dx * 0.425, h1 * 0.205], 'red', 'e')
      key(
        'verify',
        draw ? 'release' : 'book',
        draw ? '按下出钞' : '确认入账',
        [left + dx * 0.455, y1 + h1 * 0.73, dx * 0.543, h1 * 0.205],
        'green'
      )
      return
    }
    if (R.done(v)) return
    const bent = stage === 'crease'
    const fan = bent ? { count: 1, left: 0, visible: [v.tray.findIndex((n) => n)] } : R.fan(v)
    const len = fan.visible.length
    const ww = min((dx / (1 + 0.241 * (len - 1))) * 0.968, h1 * 1.15)
    const offset = min(ww * 0.41, ((dx - ww) / max(1, len - 1)) * 0.94)
    const spanW = ww + offset * (len - 1)
    const slot = bcenter(w * 0.5, y1 + h1 * 0.171, spanW + 14, h1 * 0.211)
    A.slot(p, ...slot)
    if (!bent && fan.count > len) {
      for (let i = min(6, fan.count - len); i; i--) {
        const x0 = (w - spanW) / 2 + 1
        p.rect(x0, y1 + h1 * 0.184 - i * 2.3, spanW - 2, 2, '#a79b79')
        p.rect(x0, y1 + h1 * 0.184 - i * 2.3, spanW - 2, 1, '#efdfab')
      }
    }
    const btop = y1 + h1 * 0.184
    for (let i = len - 1; i >= 0; i--) {
      const bill = fan.visible[i]
      const x = (w + spanW) / 2 - ww - i * offset
      const by = btop + (len - 1 - i) * h1 * 0.026
      const box: Rect = [x, by, ww, ww * 0.443]
      if (!bent) m.beneath('cash' + i, [x, by, ww + i * offset, ww * 0.443 + i * h1 * 0.026])
      A.wad(p, ...box, bill, 1, bent)
      const head = i ? offset : ww * 0.449
      word(
        x + head * 0.51,
        by + ww * 0.2,
        head * 0.86,
        ww * 0.156,
        String(R.notes[bill] / 100),
        ink,
        i ? 1.26 : 2.55
      )
      if (!i && !bent) word(x + ww * 0.245, by + ww * 0.323, ww * 0.39, ww * 0.075, '上南泽', red, 0.93)
      if (bent) {
        hit('crease', 'flatten', '压平折角', box, 'rub', 'r')
      } else {
        const touch: Rect = [x, by, i ? offset : ww, ww * 0.443]
        hit('cash' + i, 'cash:' + (i + 1), '抽取 ' + (i + 1) + ' 张', touch, 'down', i ? String(i + 1) : 'c')
      }
    }
    word(
      w * 0.5,
      y1 + h1 * 0.9,
      dx - 6,
      h1 * 0.133,
      bent ? '右上折角　→　抹平' : '剩 ' + fan.count + ' 张　' + cash(fan.left) + '　↓ 取钞',
      gold,
      1.12
    )
  }
  function mount(same: boolean, still: boolean, _clock: VenueClock, fire: Send) {
    pause()
    const nodeRoot = document.querySelector<HTMLElement>('.ze-room')
    if (!nodeRoot) return
    const root = nodeRoot
    const controller = new AbortController()
    const { signal } = controller
    const s = current
    let m: Model,
      held: Held | null,
      lastSize = '',
      skip = false
    const on = !still && !matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0,
      blink: { index: number; timer: ReturnType<typeof setTimeout> }
    function rest() {
      if (!on || held || page || document.hidden || signal.aborted) return
      const q = m.v
      if ((!q || q.stage === 'ticket') && R.open(s)) {
        const glass = m.h * (m.narrow ? 0.367 : 0.49)
        const height = glass - m.top - (m.narrow ? 31 : 57)
        const left = m.w * (m.narrow ? 0.055 : 0.239)
        const span = m.w - 2 * left
        const dx = span / 2 - 4
        const zoom = min(height / 79, dx / 89)
        const clerk = (blink?.index || 0) % 2
        const right = !!clerk
        const x = left + (clerk * span) / 2 + dx * 0.49
        const y = glass - (right ? 40 : 36) * zoom
        for (const i of [-1, 1]) {
          const center = x + i * 10 * zoom
          m.fx.rect(center - 4 * zoom, y - 1 * zoom, 8 * zoom, 5 * zoom, right ? '#edaf78' : '#ffd59d')
          m.fx.line(center - 4 * zoom, y + zoom, center + 3 * zoom, y + zoom, ink, 2)
        }
        const index = clerk + 1
        blink = {
          index,
          timer: setTimeout(() => {
            m.fx.ctx.clearRect(0, 0, m.w, m.h)
            if (!held) blink.timer = setTimeout(rest, 2700 + clerk * 1900)
          }, 120),
        }
      }
    }
    function animate() {
      const lookup = (id: string) => m.objects.find((o) => o.id === id)?.box
      const paper = lookup('paper')
      const receipt = lookup('tear')
      const card = lookup('card')
      const a = lookup('cash0') || lookup('crease')
      const pen = lookup('sign')
      const pad = lookup('stampPad')
      const start = performance.now()
      function tick(time: number) {
        if (held || signal.aborted) return
        const z = min(1, (time - start) / 280)
        const y = 1 - z
        const f = m.fx
        f.ctx.clearRect(0, 0, m.w, m.h)
        if (z >= 1) return
        if (last === 'stamp' && paper) {
          m.bases.get('stamp')?.reveal(f)
          const [x, top, w, h] = paper
          const dy = Math.abs(z - 0.44)
          const dx = x + w * 0.858
          const base = top + h * 0.625 - 62 * dy * dy
          A.bird(f, dx, base, 1.14, dy < 0.1 ? 4 : 0)
          A.hand(f, dx + 1, base - 27, 1.46, true)
        } else if (last === 'sign' && pad) {
          const [x, top, , h] = pad
          const tx = x - 116 + min(1, z * 1.5) * 77,
            ty = top + h * 0.91 + Math.sin(z * 35) * 5
          A.pen(f, tx, ty - 54, 66, 51)
          A.hand(f, tx + 22, ty - 21, 1.16, true)
        } else if (last === 'insert' || last === 'match' || last === 'window') {
          const x = last === 'insert' ? m.w * 0.5 : pen ? pen[0] : m.w * 0.5
          const h = m.h * (last === 'insert' ? 0.415 : 0.71)
          const top = h + y * y * 65
          if (last === 'insert') {
            A.card(f, x - 49, top, 98, 58)
            f.label(x, top + 42, '•• 0301', 11, cream)
          }
          A.hand(f, x + 17 + y * 12, top + 41, 1.37)
        } else if (
          (last === 'feed' || last === 'release' || last === 'cash' || last === 'tear') &&
          (a || card || receipt)
        ) {
          const [x, top, w, h] = required(a || card || receipt)
          const v = last === 'cash' || last === 'tear' ? z : y
          A.hand(f, x + w * 0.58, top + h * 0.78 + v * 71, 1.36)
        } else if (['push', 'pull', 'split'].includes(last)) {
          const o = lookup('push' + motion)
          if (o) {
            const [x, top, w, h] = o
            A.hand(f, x + w * 0.34, top + h * 0.23 + (last === 'pull' ? z - 0.5 : 0.5 - z) * h, 1.05)
          }
        } else return
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }
    const idle = () => {
      cancelAnimationFrame(frame)
      clearTimeout(blink?.timer)
      if (!m) return
      m.fx.ctx.clearRect(0, 0, m.w, m.h)
      held = null
      root
        .querySelectorAll<HTMLElement>('.ze-held,.ze-hover')
        .forEach((el) => el.classList.remove('ze-held', 'ze-hover'))
    }
    function paint(force = false) {
      const k = root.clientWidth + 'x' + root.clientHeight
      if (signal.aborted || !root.isConnected || !root.clientWidth || (!force && k === lastSize)) return
      const focus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.ze : undefined
      lastSize = k
      idle()
      m = create(root, s)
      if (page) books(m)
      else if (!m.v || m.v.stage === 'ticket') lobby(m)
      else if (R.machine(m.v)) machine({ ...m, v: m.v })
      else counter({ ...m, v: m.v })
      m.finish()
      element(root, '.ze-say').textContent =
        reply || (s.tellerShift ? explain(s).replace('小陆', teller(s)) : explain(s))
      if (focus) root.querySelector<HTMLElement>('[data-ze="' + focus + '"]')?.focus({ preventScroll: true })
    }
    paint()
    const image = CampPixel.image(s.loc)
    if (!image.naturalWidth) image.addEventListener('load', () => paint(true), { signal, once: true })
    const resize = new ResizeObserver(() => paint())
    resize.observe(root)
    function point(e: PointerEvent) {
      const box = root.getBoundingClientRect()
      return [((e.clientX - box.left) * m.w) / box.width, ((e.clientY - box.top) * m.h) / box.height]
    }
    function locate(x: number, y: number, list: string[]) {
      return m.objects.find((o) => {
        const [a, b, dx, dy] = o.box
        return list.includes(o.id) && x >= a - 7 && x <= a + dx + 7 && y >= b - 7 && y <= b + dy + 7
      })
    }
    function drag(e: PointerEvent) {
      const src = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-ze]') : null
      if (!src || !e.isPrimary || e.button !== 0 || held) return
      const o = m.objects.find((r) => r.id === src.dataset.ze)
      if (!o?.to) return
      const [x, y] = point(e)
      idle()
      const base = root.getBoundingClientRect()
      const letters = Array.from(root.querySelectorAll<HTMLElement>('.ze-letter'), (el) => {
        const r = el.getBoundingClientRect()
        return {
          x: (r.x + r.width / 2 - base.x) / m.scale,
          y: (r.y + r.height / 2 - base.y) / m.scale,
          text: el.textContent ?? '',
          color: el.style.color,
          size: round(parseFloat(el.style.fontSize) / m.scale),
        }
      })
      held = { o, x, y, src, ptr: e.pointerId, moved: false, trace: [], letters }
      src.setPointerCapture(e.pointerId)
      src.classList.add('ze-held')
    }
    function move(e: PointerEvent) {
      if (!held || held.ptr !== e.pointerId) return
      const [x, y] = point(e)
      const { o } = held
      const dx = x - held.x,
        dy = y - held.y
      if (!held.moved && Math.hypot(dx, dy) * m.scale < 5) return
      held.moved = true
      const base = m.bases.get(o.id)
      const [x0, y0, w, h] = base?.carry || o.box
      const target = locate(x, y, o.to.split(' '))
      held.target = target
      const { ctx } = m.fx
      ctx.clearRect(0, 0, m.w, m.h)
      for (const t of root.querySelectorAll<HTMLElement>('[data-ze]'))
        t.classList.toggle('ze-hover', target?.id === t.dataset.ze)
      base?.reveal(m.fx)
      if (o.to === 'rub') {
        m.fx.line(held.x, held.y, x, y, '#fcf9cca6', 7)
        A.hand(m.fx, x, y, 1.18)
      } else if (o.id === 'pen') {
        A.tether(m.fx, x0 + 3, y0 + 8, x + 69, y - 54)
        A.pen(m.fx, x, y - 57, 74, 56)
        A.hand(m.fx, x + 22, y - 22, 1.12, true)
        if (target) {
          held.trace.push(x, y)
          m.fx.path(held.trace, '#264697', 2)
        }
      } else if (o.id === 'stamp') {
        A.bird(m.fx, x, y, 1.21, target ? 3 : 0)
        A.hand(m.fx, x + 8, y - 26, 1.33, true)
      } else {
        const tx = x0 + (o.to === 'down' ? 0 : dx),
          ty = y0 + dy
        const bill = o.id.startsWith('cash')
        const lift = (box: Rect, shiftX: number, shiftY: number) => {
          const [xx, yy, ww, hh] = box
          const lx = round(xx + shiftX),
            ly = round(yy + shiftY)
          ctx.drawImage(m.p.ctx.canvas, round(xx), round(yy), round(ww), round(hh), lx, ly, round(ww), round(hh))
        }
        const moveX = tx - x0,
          moveY = ty - y0
        m.fx.rect(tx + 4, ty + 6, w, h, '#1216266c')
        if (bill) {
          const first = Number(o.id.slice(4))
          for (let i = first; i >= 0; i--) {
            const [a, b] = required(m.bases.get('cash' + i)).carry
            const [, , width, height] = required(m.bases.get('cash0')).carry
            lift([a, b, width, height], moveX, moveY)
          }
        } else lift([x0, y0, w, h], moveX, moveY)
        for (const item of held.letters) {
          if (item.x >= x0 && item.x < x0 + w && item.y >= y0 && item.y < y0 + h)
            m.fx.label(item.x + moveX, item.y + moveY, item.text, item.size, item.color)
        }
        A.hand(m.fx, x + (bill ? 15 : 0), y + (bill ? 11 : 5), 1.05)
      }
    }
    function end(e: PointerEvent) {
      if (!held || held.ptr !== e.pointerId) return
      move(e)
      const { o, moved, x, y, target } = held
      const [xx, yy] = point(e)
      idle()
      if (!moved) return
      skip = true
      const inside = xx >= 0 && yy >= 0 && xx < m.w && yy < m.h
      if (!inside) return
      if (o.to === 'down' ? yy - y > 9 : o.to === 'rub' ? Math.hypot(xx - x, yy - y) > 13 : !!target) {
        fire(['ticket', 'paper'].includes(o.id) ? required(target).go : o.go)
      } else reject(o.id === 'ticket' ? '把号纸递到亮着号码的窗口。' : '没放稳，东西还在原处。')
    }
    function click(e: MouseEvent) {
      if (!skip || e.detail === 0) return
      e.preventDefault()
      e.stopImmediatePropagation()
      skip = false
    }
    root.addEventListener(
      'pointerdown',
      (e) => {
        skip = false
        drag(e)
      },
      { signal }
    )
    root.addEventListener('pointermove', move, { signal })
    root.addEventListener('pointerup', end, { signal })
    root.addEventListener('pointercancel', idle, { signal })
    root.addEventListener('lostpointercapture', idle, { signal })
    root.addEventListener('click', click, { capture: true, signal })
    const cancel = () => {
      skip = true
      idle()
    }
    for (const name of ['blur', 'pagehide']) window.addEventListener(name, cancel, { signal })
    for (const name of ['freeze', 'visibilitychange']) document.addEventListener(name, cancel, { signal })
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || held || root.closest('[inert]')) return
        const o = m.objects.find((r) => r.key && r.key.toLowerCase() === e.key.toLowerCase())
        if (
          !o ||
          (e.key === 'Enter' &&
            e.target instanceof Element &&
            e.target.closest('button') &&
            e.target.matches(':focus-visible'))
        )
          return
        e.preventDefault()
        if (!e.repeat) fire(o.go)
      },
      { signal }
    )
    if (on) blink = { index: 0, timer: setTimeout(rest, 2600) }
    if (on && same && last) {
      animate()
      const el = findCanvas(root, '.ze-scene')
      if (['window', 'number', 'book', 'tear', 'take', 'cancel'].includes(last))
        el.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: 160, easing: 'steps(6)' })
    }
    release = () => {
      controller.abort()
      resize.disconnect()
      idle()
    }
  }
  return Object.freeze({ view, enter, mount, after, pause, reject, select, confirm: () => null })
}
export type TellerRoomApi = ReturnType<typeof createTellerRoom>

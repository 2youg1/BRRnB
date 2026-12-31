import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import { canvas, element, closest, type Send } from './room-elements.ts'
import { LotteryArt as A } from './lottery-art.ts'
import { D, day, minute, clock } from './calendar.ts'
import type { createLottery } from './lottery'
type Lottery = ReturnType<typeof createLottery>
type State = Parameters<Lottery['book']>[0]
type Method = Parameters<Lottery['method']>[2]
type Point = [number, number]
type Box = [number, number, number, number]
type Button = { id: string; action: string; label: string; box: Box; grab: string }
type Drag = Button & {
  x: number
  y: number
  pid: number
  from: Point
  points: Point[] | null
  moved: boolean
  mask?: number[]
  to?: string
  left?: boolean
}
type Services = {
  Lottery: Lottery
  htmlText(v: string): string
  Purse: { digital(s: State): number; notes(s: State): number; chargeable(s: State): boolean }
  W: { weather(s: State): { temp: number; sky: string } }
}
export function createLotteryRoom(services: Services) {
  const R = services.Lottery
  type Frame = ReturnType<typeof create> & {
    machine?: Point
    bird?: [number, number, number]
    mug?: Point
    slot?: Point
    paper?: Box
    foil?: Box
    ready?: boolean
    paid?: number
    snow?: boolean
  }
  const { min, max, abs, round, floor, sin } = Math
  const ink = '#252134',
    cream = '#fff1c8',
    rust = '#913029',
    gold = '#ffd07e',
    mint = '#8af7c8',
    teal = '#145359'
  const center = (x: number, y: number, w: number, h: number): Box => [x - w / 2, y - h / 2, w, h]
  const cash = (cents: number) => '¥' + (cents / 100).toFixed(cents % 100 ? 2 : 0)
  const act = (a: string) => 'lottery:' + a,
    look = (a: string) => 'lotteryview:' + a
  const printable = (s: State, i: number) => R.code(s, i, s.lottery?.tickets.length ?? 0)
  const recipes = [
    ['锅巴蛋汤', '冷饭压成饼，煎到吱吱响。', '开水冲进去，淋一圈蛋。', '汤上桌了。锅巴还在锅上。'],
    ['葱油拌面', '葱白先下，葱绿后下。', '熄火加酱油，拌进热面。', '写到这儿，下一班车也走了。'],
    ['站前糖藕', '糯米泡软，塞进藕眼。', '小火慢煮，起锅撒桂花。', '砂锅借给旧货摊，还没还。'],
    ['半夜馄饨', '肉末拌葱姜，折个小元宝。', '滚水浮起，碗里垫紫菜。', '给门口扫雪的人多盛两只。'],
    ['萝卜丝饼', '萝卜挤水，再加面粉。', '两面煎黄，趁热装纸袋。', '隔壁收音机能换三袋。'],
    ['白菜豆腐', '白菜帮先煸，添半碗水。', '冻豆腐吸汤，叶子最后摆。', '醋在蓝瓶，红瓶是墨。'],
  ]
  const recipe = (s: State) => recipes[(day(s) + (s.lottery?.tickets.length || 0)) % recipes.length]
  let current: State,
    release: (() => void) | null = null,
    trouble: (() => void) | null = null,
    reply = '',
    last = '',
    mode = '',
    held: Method | '' = '',
    lit = false,
    page = 0,
    bird = 0,
    point: Point = [2, 9],
    still = false
  function pause() {
    release?.()
    trouble = release = null
  }
  function enter() {
    pause()
    reply = last = mode = held = ''
    lit = false
    page = bird = 0
    point = [2, 9]
  }
  function view(s: State): VenuePage {
    current = s
    const v = s.lotteryShift,
      w = services.W.weather(s)
    return [
      '旧市彩票站',
      '<div class="lo-room"><canvas class="lo-scene" aria-hidden="true"></canvas><div class="lo-hot"></div><canvas class="lo-fx" aria-hidden="true"></canvas><div class="lo-hud"><b>东站 · 旧市</b>　' +
        clock(s.t) +
        '　' +
        w.sky +
        ' ' +
        w.temp +
        '℃</div>' +
        (v && v.stage !== 'stub'
          ? '<button class="lo-away" data-go="lottery:leave">' +
            (v.stage === 'choose' ? '退票号' : '夹票走') +
            '</button>'
          : '') +
        '<output aria-live="polite"></output></div>',
    ]
  }
  function after(old: State, s: State, args: WorldCommand) {
    last = roomText(args[1])
    reply = mode = held = ''
    if (last === 'mark' && s.lottery?.open?.mark !== -1) reply = '林姨　票号朝上，递到我跟前的验票口。'
    if (last === 'change') reply = '十元找零收好。把出票口的纸往下抽。'
    if (last === 'spread' || last === 'unclip') {
      point = [2, 9]
      lit = false
    }
  }
  function reject(message: string) {
    const el = document.querySelector('.lo-room output')
    if (!el) return false
    el.textContent = message
    el.classList.add('lo-warn')
    trouble?.()
    if (!still)
      el.animate([{ marginLeft: '-5px' }, { marginLeft: '4px' }, { marginLeft: '0' }], { duration: 180 })
    return true
  }
  function select(s: State, a: string, b: string) {
    reply = ''
    last = a
    if (a === 'hold') {
      if (b === 'mobile' || b === 'paper' || b === 'twenty') held = held === b ? '' : b
      return
    }
    if (a === 'book') {
      mode = 'book'
      page = +b || 0
    } else if (a === 'copy') {
      mode = 'copy'
    } else if (a === 'lamp') {
      lit = !lit
      reply =
        s.lotteryShift?.stage === 'table'
          ? lit
            ? '林姨　迎着灯看，票角那只麻雀戴了站长帽。'
            : '灯灭了，鸟也下班了。'
          : lit
            ? '灯一灭，麻雀就打起了瞌睡。'
            : '林姨　这灯还是隔壁老许修的。'
    } else if (a === 'turn') {
      mode = mode ? '' : 'back'
    } else if (a === 'old') mode = 'recipe'
    else if (a === 'close') mode = ''
    else if (a === 'ticket') reply = '捏住印着车站的那头，往验票口递。'
    else if (a === 'desk') reply = '拿硬币或钥匙，在银粉上横着刮。'
    else if (a === 'pen')
      reply =
        s.lottery?.open && R.numbers(s).ready
          ? '拖着铅笔圈出同号。没有，就在空票上打勾。'
          : '银粉还没刮透，先放下笔。'
    else if (a === 'cash')
      reply = '现钞 ' + cash(services.Purse.notes(s)) + '　电子余额 ' + cash(services.Purse.digital(s))
    else if (a === 'reader')
      reply = s.lotteryShift ? '林姨　先拿好钱或手机，再递到收款口。' : '先看票价，按铜键挑号。'
    else if (a === 'bird') {
      reply = [
        '林姨　它原是候鸟。暖气管修好以后，改常住了。',
        '那只麻雀拿走一粒米，留下了一片银粉。',
        '林姨　小站长，今天东站的车准点吗？',
        '它冲着挂钟叫了两声，又把脑袋缩回围巾里。',
      ][bird++ % 4]
    } else if (a === 'clerk') {
      reply = R.closed(s)
        ? '玻璃上贴着纸条，早九点开窗。'
        : minute(s) > 1110
          ? '林姨　这班车走，我也收工了。票夹好，明天还能验。'
          : /雪/.test(services.W.weather(s).sky)
            ? '林姨　刚扫过门前的雪，鞋跟别打滑。'
            : s.lottery?.open
              ? '林姨　这票上头印着号。底下三个，有一样的就圈。'
              : '林姨　号码随你挑，票册按顺序出。老账在红本上。'
    }
  }
  function guide(s: State) {
    const v = s.lotteryShift,
      q = s.lottery?.open
    if (mode === 'copy') return '林姨　柜台留的这联到关窗就收进库房了。'
    if (mode === 'book') return '本子上留着最近十二张。更早的凭证在钱包里。'
    if (mode === 'recipe') return '林姨　以前有人在窗边等车，老在票背上抄菜谱。'
    if (mode === 'back') return '蓝章边上有张小字条，背着灯也看得见。'
    if (v?.stage === 'stub') return '林姨　我盖过章了。把齿口下面那联撕下来。'
    if (v?.stage === 'feed' && q)
      return q.change ? '林姨　找你十元，先把钱收好。' : '攥住出票口的下沿，往桌面拉开。'
    if (v?.stage === 'table' && q) {
      if (q.mark >= 0) return '把圈好的票递给林姨。改主意了，重圈一处。'
      if (R.numbers(s).ready) return '林姨　圈出跟票号一样的数。没对上就勾空票。'
      if (!q.tool) return '林姨　挑样趁手的，顺着三格银粉横刮。'
      return q.tool === 'coin'
        ? '硬币往横里带。键盘用方向键挪，空格刮。'
        : '钥匙的齿窄，适合补刮。方向键挪，空格刮。'
    }
    if (q) return R.closed(s) ? '窗帘落下了。夹里的票明天九点还能验。' : '衣袋里夹着票，拿出来摊在桌上。'
    if (v?.stage === 'choose') {
      const price = R.cost(v.slot)
      if (held) {
        const m = R.method(s, price, held)
        if (m.reason) return m.reason
        const how = m.change
          ? '递 ¥20 找 ¥10'
          : m.paper && m.digital
            ? '现金 ' + cash(m.paper) + '，扫码 ' + cash(m.digital)
            : m.paper
              ? '现金'
              : '扫码'
        return how + ' · 交到收款口付 ¥' + price + '，共 9 分钟。'
      }
      return '选了 ' + R.code(s, v.slot) + ' 号。把钱或手机递到收款口，付 ¥' + price + '。'
    }
    return R.available(s) || '林姨　按铜键挑个票号。票只当消遣，久买要亏。'
  }
  function create(root: HTMLElement, s: State) {
    const width = root.clientWidth,
      height = root.clientHeight,
      compact = width / height < 1.21
    const scale = compact ? min(width / 328, height / 587) : min(width / 710, height / 398)
    const w = round(width / scale),
      h = round(height / scale),
      mid = round(w / 2)
    const big = document.body.classList.contains('large')
    const font = min(
      compact && width < 490 ? (big ? 17 : 15) : big ? 26 : 22,
      max(big ? 17 : 14, scale * (big ? 12.1 : 10.5))
    )
    root.style.setProperty('--lo-size', font + 'px')
    const p = CampPixel.create(canvas(root, '.lo-scene'), 4692, w, h)
    const fx = CampPixel.create(canvas(root, '.lo-fx'), 103, w, h)
    const hot = element(root, '.lo-hot')
    const v = s.lotteryShift,
      q = s.lottery?.open
    const work = mode || v?.stage === 'table' || v?.stage === 'stub'
    const base = round(compact ? (work ? h * 0.294 : h * 0.3) : work ? 135 + (h - 398) * 0.62 : h * 0.545)
    const cx = mid + (compact ? 68 : 178)
    const closed = R.closed(s) && v?.stage !== 'stub'
    const objects = new Map<string, Button>()
    const d = { p, fx, w, h, mid, compact, scale, font, work, cx, base, closed, s, v, q, objects }
    const style = ([x, y, a, b]: Box) =>
      'left:' +
      (x / w) * 100 +
      '%;top:' +
      (y / h) * 100 +
      '%;width:' +
      (a / w) * 100 +
      '%;height:' +
      (b / h) * 100 +
      '%;'
    let html = ''
    function word(x: number, y: number, a: number, b: number, text: string | number, color = cream, factor = 1) {
      const length = [...String(text)].reduce((k, ch) => k + (ch.charCodeAt(0) < 128 ? 0.55 : 1), 0)
      const size = min(font * factor, b * scale * 0.98, ((a - 1) * scale) / length)
      html +=
        '<span aria-hidden="true" class="lo-word" style="' +
        style(center(x, y, a, b)) +
        'font-size:' +
        size +
        'px;color:' +
        color +
        '">' +
        services.htmlText(String(text)) +
        '</span>'
    }
    function hit(id: string, action: string, label: string, box: Box, grab = '') {
      const attr = grab ? ' data-grab="' + grab + '"' : ''
      objects.set(id, { id, action, box, grab, label })
      html +=
        '<button type="button" class="lo-hit" data-lo="' +
        id +
        '" data-go="' +
        action +
        '" aria-label="' +
        services.htmlText(label) +
        '" style="' +
        style(box) +
        '"' +
        attr +
        '></button>'
    }
    function tag(x: number, y: number, a: number, b: number, text: string, color = cream) {
      p.rect(x - a / 2, y - b / 2, a, b, '#110f20e3')
      word(x, y, a - 3, b - 2, text, color)
    }
    return Object.assign(d, {
      word,
      hit,
      tag,
      finish: () => {
        hot.innerHTML = html
      },
    })
  }
  function windowView(d: Frame) {
    const { p, base, compact: n, cx, mid, s, closed, work, hit, word } = d
    A.street(p, s, d)
    A.wood(p, base)
    if (!closed) {
      hit('clerk', look('clerk'), '找林姨说话', center(cx, base - 46, n ? 92 : 109, n ? 82 : 96))
    } else {
      A.paper(p, cx - 48, base - 71, 96, 46)
      word(cx, base - 57, 88, 18, '收 窗', rust, 1.4)
      word(cx, base - 38, 88, 15, '09–19 时', ink)
    }
    if (!work) {
      const x = mid + (n ? -151 : 79),
        y = base + (n ? -113 : -180),
        a = n ? 134 : 203
      A.frame(p, x, y, a, 66)
      p.rect(x + 4, y + 4, a - 8, 58, '#203b3b')
      p.patch(x + 5, y + 5, a - 10, 56, ['#8abe9d21', '#1019233c'], 330, 3)
      const z = x + a / 2
      A.pin(p, x + 8, y + 8)
      A.pin(p, x + a - 9, y + 8)
      word(z, y + 16, a - 14, 16, '开窗 09:00–19:00', cream, 1.04)
      word(z, y + 33, a - 14, 17, '每张 9 分钟', gold, 1.13)
      word(z, y + 50, a - 14, 16, '最高兑付 ¥500', cream, 1.07)
    }
    if (!n) {
      const x = work ? mid + 275 : mid + 279,
        y = base - 1
      A.mug(p, x, y, 1)
      d.mug = [x, y - 31]
    }
    const bx = mid + (n ? (work ? -22 : -110) : work ? -66 : 92)
    const by = base - 1
    d.bird = [bx, by, 1]
    hit('bird', look('bird'), '碰一碰小站长', center(bx, by - 14, 44, 35))
  }
  function machine(d: Frame) {
    const { p, base, compact: n, mid: c, h, s, v, q, closed, word, hit, tag } = d
    const x = c - (n ? 155 : 236),
      y = base + (n ? 9 : -146)
    const chosen = v?.stage === 'choose' ? v.slot : v?.stage === 'feed' && q ? q.slot : -1
    const feed = v?.stage === 'feed'
    const active = v?.stage === 'choose'
    const next = (s.lottery?.tickets.length || 0) + (feed ? 0 : 1)
    A.machine(p, x, y, chosen, closed)
    d.machine = [x, y]
    word(x + 155, y + 15, 130, 20, '旧 市 彩 票 站', cream, 1.52)
    for (let j = 0; j < 2; j++) {
      const a = x + 8 + j * 149,
        price = j ? 20 : 10
      word(a + 72, y + 47, 126, 17, R.name(price) + '　¥' + price, cream, 1.21)
      word(a + 72, y + 101, 126, 19, '均兑 ¥' + R.mean[price] + ' · 亏 ¥' + (price - R.mean[price]), ink, 1)
      for (let i = 0; i < 3; i++) {
        const slot = j * 3 + i,
          u = a + 24 + i * 47,
          z = chosen === slot
        const code = R.code(s, slot, next)
        word(u, y + 139 + (z ? 3 : 0), 34, 19, code, z ? rust : ink, 1.36)
        if (!feed && !q)
          hit(
            'choose' + slot,
            act('choose:' + slot),
            R.name(price) + ' ¥' + price + '，' + code + ' 号',
            center(u, y + 139, 44, 36)
          )
      }
    }
    const status = feed
      ? '已出票 · 往下抽'
      : q
        ? '有票待验'
        : active
          ? R.code(s, chosen) + ' 号 · 应付 ¥' + R.cost(chosen)
          : R.available(s)
            ? '已停售'
            : '选 票 号'
    word(x + 103, y + 176, 156, 14, status, mint, 1.04)
    const reader: Box = [x + 197, y + 161, 96, 36]
    word(x + 257, y + 178, 60, 15, held ? '付款 ¥' + R.cost(chosen) : '收款口', held ? gold : cream)
    if (!feed && !q)
      hit(
        'reader',
        held ? act('pay:' + held) : look('reader'),
        held ? '确认交款 ¥' + R.cost(chosen) : '收款口',
        reader
      )
    if (feed && q) {
      const a = x + 39,
        b = y + 186
      A.paper(p, a, b, 129, 61)
      p.rect(a + 2, b + 2, 125, 17, q.slot < 3 ? rust : teal)
      word(a + 65, b + 11, 122, 15, R.name(R.cost(q.slot)) + ' ' + printable(s, q.slot) + ' 号')
      A.print(p, a + 2, b + 19, 125, 25, R.cost(q.slot))
      word(a + 64, b + 52, 120, 15, '↓ 抽出票', ink)
      hit('spread', act('spread'), '从出票口抽出票摊开', [a, b, 129, 61], 'spread')
      if (q.change) {
        A.note(p, x + 248, y + 215, true)
        tag(x + 248, y + 248, 90, 19, '收找零 ¥10', gold)
        hit('change', act('change'), '收回找零十元', center(x + 248, y + 225, 85, 62))
      }
      return
    }
    const y0 = h - (n ? 112 : 77)
    if (!active || !n) {
      const bx = c - (n ? 102 : 275)
      A.journal(p, bx - 42, y0 - 33, 84, 65)
      word(bx + 4, y0 - 8, 66, 18, '票根簿', gold, 1.2)
      word(bx + 4, y0 + 14, 66, 16, (s.lottery?.tickets.length || 0) + ' 张')
      hit('book', look('book:0'), '翻看票根簿', center(bx, y0, 86, 68))
      const tx = c - (n ? 0 : 159)
      A.paper(p, tx - 42, y0 - 26, 84, 52)
      A.print(p, tx - 39, y0 - 23, 78, 25, 10)
      word(tx, y0 + 14, 74, 15, '翻张旧票', rust)
      hit('old', look('old'), '翻开旧票背面的手写字', center(tx, y0, 84, 55))
      if (q) {
        const cx = c + (n ? 103 : 173)
        A.journal(p, cx - 45, y0 - 29, 90, 60)
        A.paper(p, cx - 32, y0 - 38, 68, 50)
        A.barcode(p, cx - 26, y0 - 31, 56, 12, q.slot)
        word(cx, y0 - 6, 60, 17, printable(s, q.slot) + ' 号', ink)
        tag(cx, y0 + 22, 83, 19, '取夹票', gold)
        hit('unclip', act('unclip'), '取出未验的票', center(cx, y0, 90, 76), 'spread')
      } else if (!active) {
        const tx = c + (n ? 107 : 144)
        A.pad(p, tx - 46, y0 - 30, 92, 57)
        A.note(p, tx - 8, y0 - 6, true, 0.82)
        A.note(p, tx + 10, y0 + 4, false, 0.87)
        tag(tx, y0 + 30, 90, 18, '随身 ' + cash(s.l.cash))
        hit('wallet', look('cash'), '查看付款方式', center(tx, y0, 94, 64))
        if (!n) {
          A.lamp(p, c + 264, y0 + 20, 1, !closed && !lit)
          hit('lamp', look('lamp'), '窗边的老台灯', center(c + 263, y0 - 12, 80, 80))
        }
      }
    }
    if (active) {
      const price = R.cost(v.slot),
        cx = c + (n ? 0 : 164)
      const kinds: Method[] = price === 10 ? ['paper', 'twenty', 'mobile'] : ['paper', 'mobile']
      A.pad(p, cx - 151, y0 - 45, 302, 95)
      kinds.forEach((id, i) => {
        const a = cx + (i - (kinds.length - 1) / 2) * (kinds.length === 3 ? 96 : 137)
        const b = y0 - (held === id ? 10 : 3)
        if (id === 'mobile') A.phone(p, a, b - 7, services.Purse.chargeable(s), 0.83)
        else A.note(p, a, b - 7, id === 'paper' && price === 10)
        const m = R.method(s, price, id)
        const label = m.reason
          ? id === 'twenty'
            ? '缺整钞'
            : id === 'mobile'
              ? services.Purse.chargeable(s)
                ? '余额不足'
                : '未亮码'
              : '缺现钞'
          : id === 'twenty'
            ? '¥20 找 ¥10'
            : m.paper && m.digital
              ? (id === 'mobile' ? '扫码' : '现金') + '＋补差'
              : id === 'paper'
                ? '递 ¥' + price
                : '扫码 ¥' + price
        tag(a, y0 + 32, kinds.length === 3 ? 92 : 105, 21, label, held === id ? mint : cream)
        hit(id, look('hold:' + id), label + '，递到收款口付 ¥' + price, center(a, y0 - 1, 90, 89), 'money')
      })
    }
  }
  function returnSlot(d: Frame) {
    const { p, base, mid: c, compact: n, word, hit, v } = d
    const x = c + (n ? 69 : 178),
      y = base + 14
    A.frame(p, x - 62, y - 14, 124, 34, true)
    p.rect(x - 57, y - 9, 114, 23, '#263335')
    p.rect(x - 51, y + 7, 102, 5, '#0a1120')
    p.rect(x - 46, y + 12, 92, 1, '#c58248')
    const done = v?.stage === 'stub' || mode === 'copy'
    word(x, y - 1, 104, 15, done ? '已核 · 存根' : '↑ 递票验号', done ? gold : mint, 1.2)
    if (!done) hit('slot', act('claim'), '当面递票验号，核准后兑付', center(x, y + 3, 130, 41))
    d.slot = [x, y + 8]
    if (!n) A.stamp(p, x + 86, y + 16)
  }
  function bench(d: Frame) {
    const { p, mid: c, base, h, compact: n, word, hit, tag, s, q } = d
    const x = c - (n ? 151 : 177),
      y = base + (n ? 51 : 45),
      w = n ? 302 : 354
    const b = x + w
    if (!n) {
      A.crumbs(p, c + 237, base + 64, 11)
      A.crumbs(p, c - 222, base + 161, 5, 9)
    }
    if (!q) return
    const price = R.cost(q.slot)
    const color = price === 10 ? rust : teal
    const data = R.numbers(s)
    const lamp: [number, number, number] = [c - (n ? 101 : 258), base + (n ? 18 : 46), n ? 0.93 : 1.16]
    A.pad(p, x - 9, y - 10, w + 18, 201)
    A.lamp(p, ...lamp, lit)
    hit('lamp', look('lamp'), '拉灯链看防伪纹', center(lamp[0], lamp[1] - 32, n ? 86 : 110, n ? 75 : 97))
    tag(lamp[0], lamp[1] + 16, n ? 87 : 99, 18, lit ? '拉链关灯' : '照照票角', gold)
    returnSlot(d)
    A.paper(p, x, y, w, 180, lit ? '#fff4bd' : cream)
    d.paper = [x, y, w, 180]
    p.rect(x + 4, y + 4, w - 8, 24, color)
    word(x + 65, y + 16, 116, 20, R.name(price) + ' ¥' + price, cream, 1.34)
    word(b - 73, y + 16, 135, 19, '票号  ' + data.target, cream, 1.48)
    A.print(p, x + 4, y + 28, w - 8, 40, price, lit)
    if (lit) {
      p.halo(b - 24, y + 45, 90, '#fff24c93')
      A.sparrow(p, b - 37, y + 65, 1, 0, false)
      p.rect(b - 55, y + 28, 20, 7, '#25263f')
      p.rect(b - 60, y + 34, 26, 3, '#131226')
      p.rect(b - 47, y + 29, 4, 4, gold)
    }
    hit(
      'ticket',
      look('ticket'),
      '拿起票号 ' + data.target + ' 的票，拖到灯下或验票口',
      [x + 3, y + 3, w - 6, 65],
      'ticket'
    )
    const foil: Box = [x + 7, y + 75, w - 14, 54]
    d.foil = foil
    d.ready = data.ready
    paintFoil(d, p, q.mask, data.cells, false)
    if (!data.ready) hit('foil', look('desk'), '银粉横带，方向键移动，空格刮一小块', foil, 'rub')
    const z = foil[2] / 3
    data.cells.forEach((v, i) => {
      const u = foil[0] + (i + 0.5) * z
      if (v !== null) word(u, y + 102, z - 16, 32, v, ink, 2.4)
      if (q.mark === i) ring(p, u, y + 102, 31, 19)
      if (data.ready) hit('mark' + i, act('mark:' + i), '圈 ' + v, center(u, y + 102, z - 3, 54))
    })
    p.line(x + 4, y + 138, b - 4, y + 138, color, 1, 3)
    A.barcode(p, x + 10, y + 145, n ? 79 : 111, 13, s.lottery?.tickets.length ?? 0)
    word(x + (n ? 52 : 66), y + 169, n ? 97 : 119, 15, R.serial(s.lottery?.tickets.length ?? 0), ink, 0.93)
    p.rect(b - 185, y + 145, 85, 27, ink)
    p.rect(b - 184, y + 146, 83, 25, '#f3d79e')
    word(b - 143, y + 159, 80, 20, '□ 空票', ink, 1.13)
    if (q.mark === 3) ring(p, b - 143, y + 159, 35, 12)
    hit('mark3', act('mark:3'), '全部不同，勾空票', [b - 186, y + 139, 87, 40])
    p.rect(b - 88, y + 145, 75, 27, teal)
    word(b - 51, y + 158, 70, 18, '翻票背')
    hit('turn', look('turn'), '翻票背看存根', [b - 91, y + 139, 87, 40])
    const items = ['coin', 'key', 'pencil']
    items.forEach((id, i) => {
      const a = n ? c - 100 + i * 100 : i === 2 ? c + 254 : c - 254
      const b = n ? min(h - 106, y + 232) : i === 2 ? base + 117 : base + 112 + i * 74
      const name = ['硬币', '旧钥匙', '红铅笔'][i]
      const picked = data.ready ? i === 2 : q.tool === id
      if (picked) p.halo(a, b - 6, 42, '#ffc85d4e')
      p.ellipse(a, b + 3, 30, 6, '#160e2659')
      A.tool(p, a, b - (picked ? 11 : 6), id, 1)
      tag(a, b + 24, 81, 20, picked ? (i === 2 ? '圈同号' : '已拿' + name) : name, picked ? mint : cream)
      hit(id, i === 2 ? look('pen') : act('tool:' + id), name, center(a, b, 82, 64), i === 2 ? 'pen' : 'tool')
    })
    if (!n) {
      const u = c + 256,
        v = base + 189
      A.journal(p, u - 47, v - 24, 94, 48)
      word(u + 6, v, 74, 18, '票夹', gold, 1.1)
      hit('pocket', act('leave'), '把票放入票夹离开', center(u, v, 94, 52))
    }
  }
  function paintFoil(d: Frame, p: Pixels, mask: number[], cells: (number | null)[], preview: boolean) {
    if (!d.foil) return
    const [x, y, w, h] = d.foil
    const cw = w / 3
    for (let i = 0; i < 3; i++) {
      const a = x + i * cw
      p.rect(a + 1, y - 1, cw - 2, h + 2, '#726663')
      p.rect(a + 2, y, cw - 4, h, '#f2e7c6')
      p.patch(a + 2, y, cw - 4, h, ['#cb7c4120', '#fffddea3'], 65, 2)
    }
    A.foil(p, x, y, w, h, mask, lit)
    if (preview)
      cells.forEach((value, i) => {
        if (value !== null) p.label(x + (i + 0.5) * cw, y + h / 2, value, 24, ink)
      })
  }
  function ring(p: Pixels, x: number, y: number, a: number, b: number) {
    for (let i = 0; i <= 96; i++) {
      const t = i * 0.071
      p.rect(x + (a + sin(t * 3)) * Math.cos(t), y + (b + sin(t * 4)) * sin(t) - 2 * Math.cos(t), 2, 2, '#bc2b23')
    }
  }
  function stub(d: Frame) {
    const { p, base, mid: c, compact: n, s, word, hit } = d
    const { rows, count, spent, paid, net } = R.book(s)
    const q = rows[0]
    if (!q || q.paid === null || !s.lottery?.last) return
    const x = c - (n ? 141 : 161),
      y = base + 41,
      w = n ? 282 : 322
    returnSlot(d)
    d.paid = q.paid
    d.paper = [x, y, w, 185]
    A.paper(p, x, y, w, 185)
    p.rect(x + 4, y + 4, w - 8, 24, teal)
    word(c, y + 16, w - 12, 20, '东站旧市　·　' + R.serial(q.n), cream, 1.24)
    word(
      c,
      y + 44,
      w - 18,
      20,
      R.name(q.cost) + '　票号 ' + printable(s, s.lottery.last.slot) + '　' + clock(s.lottery.last.at),
      ink,
      1.18
    )
    word(c, y + 68, w - 18, 19, '票款 ¥' + q.cost + '　兑付 ¥' + q.paid, ink, 1.25)
    word(c, y + 92, w - 16, 20, '本张 ' + R.balance(q.net), rust, 1.23)
    p.line(x + 4, y + 109, x + w - 4, y + 109, rust, 1, 3)
    for (let i = 0; i < w; i += 6) p.rect(x + i, y + 109, 2, 1, '#7c6851')
    word(c, y + 125, w - 12, 17, count + ' 张　支出 ¥' + spent + '　兑付 ¥' + paid, ink, 1.03)
    word(c, y + 146, w - 12, 18, '合计 ' + net, rust, 1.2)
    A.barcode(p, x + 10, y + 162, 63, 14, q.n)
    word(c, y + 169, w - 141, 16, mode === 'copy' ? '放回存根' : '↓ 收好票根', teal, 1.08)
    ring(p, x + w - 32, y + 161, 22, 13)
    word(x + w - 32, y + 161, 39, 15, '已核', rust)
    if (mode === 'copy') hit('close', look('close'), '放回存根', [x, y + 110, w, 75])
    else hit('stub', act('leave'), '沿齿口收下票根，回到东站街区', [x, y + 110, w, 75], 'tear')
    const a = c + (n ? -81 : 243),
      b = n ? y + 231 : base + 118
    if (q.paid && mode !== 'copy') A.cashBundle(p, n ? c - 84 : a, n ? base + 16 : base + 68, q.paid)
    A.paper(p, a - 44, b - 21, 88, 44)
    A.print(p, a - 40, b - 18, 80, 19, q.cost)
    word(a, b + 11, 81, 15, '翻看小票', ink)
    hit('back', look('turn'), '翻开小票看留言', center(a, b, 94, 55))
    const u = n ? c + 78 : c - 235
    A.journal(p, u - 48, b - 27, 96, 54)
    word(u + 4, b, 75, 19, '票根簿', gold)
    hit('book', look('book:0'), '票根簿', center(u, b, 98, 58))
    if (!n) {
      A.lamp(p, u, base + 36, 0.9, true)
      A.tool(p, a, base + 182, 'pencil', 1)
    }
  }
  function paperView(d: Frame) {
    const { p, base, mid: c, compact: n, s, word, hit } = d
    const x = c - (n ? 151 : 188),
      y = base + (n ? 28 : 11),
      w = n ? 302 : 376,
      h = n ? 293 : 216
    const book = mode === 'book'
    A.journal(p, x - 4, y - 5, w + 8, h + 10)
    A.paper(p, x + 5, y, w - 5, h)
    const line = (j: number, value: string, color = ink, f = 1) =>
      word(c + 3, y + j * h, w - 24, h * 0.093, value, color, f)
    if (book) {
      const { rows, count, spent, paid, net } = R.book(s)
      line(0.08, '旧市票根簿　·　' + count + ' 张', rust, 1.3)
      line(0.19, '支出 ¥' + spent + '　兑付 ¥' + paid, ink, 1.11)
      line(0.29, net, teal, 1.18)
      const stamp = s.lottery?.last
      if (!page && !s.lotteryShift && stamp && !R.closed(s) && floor(stamp.at / D) === floor(s.t / D)) {
        const a = x + w - 50,
          b = y + h * 0.28
        p.rect(a - 32, b - 10, 64, 20, teal)
        word(a, b, 58, 17, '看存根')
        hit('copy', look('copy'), '看今天留在窗口的存根', center(a, b, 78, 43))
      }
      for (let i = 0; i < 4; i++) {
        const t = rows[page * 4 + i],
          b = y + h * (0.39 + i * 0.113)
        p.line(x + 18, b + h * 0.054, x + w - 15, b + h * 0.054, '#aa8c60', 1, 2)
        if (t)
          word(
            c + 2,
            b,
            w - 25,
            h * 0.09,
            R.serial(t.n) + '　¥' + t.cost + ' → ' + (t.paid === null ? '未验' : '¥' + t.paid),
            ink,
            1.06
          )
        else if (i === 0) word(c, b, w - 22, 15, '纸上只有一条折痕。', rust)
      }
      if (page > 0) {
        word(x + 49, y + h - 21, 73, 17, '← 新页', teal)
        hit('newer', look('book:' + (page - 1)), '往新页翻', [x + 11, y + h - 43, 78, 42])
      }
      if (rows.length > (page + 1) * 4) {
        word(x + w - 45, y + h - 21, 73, 17, '旧页 →', teal)
        hit('older', look('book:' + (page + 1)), '往旧页翻', [x + w - 83, y + h - 43, 78, 42])
      }
    } else {
      const old = mode === 'recipe'
      const r = recipe(s)
      A.clip(p, x + 23, y + 3)
      const a = s.lottery?.open?.slot ?? s.lottery?.last?.slot ?? 0
      line(0.08, old ? '上个等车的人　·　' + r[0] : '旧市站　·　背面留字', rust, 1.15)
      A.print(p, x + 13, y + 0.15 * h, w - 22, 0.19 * h, old ? 10 : R.cost(a), lit)
      line(0.43, old ? r[1] : '票角透光，麻雀头上戴站长帽。', ink, 1.04)
      line(0.56, old ? r[2] : '窗外旧货摊，修表配钥匙。', ink, 1.04)
      line(
        0.7,
        old
          ? r[3]
          : ['热汤面加醋，碗搁窗台。', '末班车一过，师傅就收摊。', '有人捡到一串钥匙，挂在灯下。'][day(s) % 3],
        teal
      )
      A.barcode(p, x + 18, y + h - 29, 64, 15, 192)
      ring(p, x + w - 43, y + h - 22, 24, 13)
      word(x + w - 42, y + h - 22, 42, 14, '东站', rust)
    }
    p.rect(c - 52, y + h - 34, 104, 27, teal)
    word(c, y + h - 21, 100, 22, book ? '合上本子' : '翻回来', cream, 1.08)
    hit('close', look('close'), book ? '合上本子' : '翻回正面', center(c, y + h - 22, 110, 44))
    if (!n) A.lamp(p, c - 266, base + 72, 1.14, true)
  }
  function inside(box: Box | undefined, x: number, y: number, margin = 0) {
    return (
      box &&
      x >= box[0] - margin &&
      x <= box[0] + box[2] + margin &&
      y >= box[1] - margin &&
      y <= box[1] + box[3] + margin
    )
  }
  function mount(same: boolean, reduced: boolean, _clock: VenueClock, fire: Send) {
    pause()
    const room = document.querySelector<HTMLElement>('.lo-room')
    if (!room || room.closest('[inert]')) return
    const root = room
    const controller = new AbortController()
    const { signal } = controller
    still = reduced || matchMedia('(prefers-reduced-motion: reduce)').matches
    const s = current,
      v = s.lotteryShift
    let d: Frame = create(root, s),
      drag: Drag | null = null,
      hover: Button | null | undefined = null,
      suppress = false,
      frame = 0,
      was = 0,
      peek = false,
      beat = 0,
      lookAt = 0,
      miss = false
    const start = performance.now()
    const obj = (id: string) => root.querySelector<HTMLElement>('[data-lo="' + id + '"]')
    const focus = (id: string) => obj(id)?.focus({ preventScroll: true })
    const valid = () => !signal.aborted && root.isConnected && !root.closest('[inert]')
    function draw(redraw = true) {
      drag = hover = null
      if (redraw) d = create(root, s)
      d.snow = /雪/.test(services.W.weather(s).sky)
      windowView(d)
      if (mode === 'copy') stub(d)
      else if (mode) paperView(d)
      else if (v?.stage === 'table') bench(d)
      else if (v?.stage === 'stub') stub(d)
      else machine(d)
      d.finish()
      element(root, 'output').textContent = reply || guide(s)
      paint()
    }
    function paint() {
      const { fx: p, base, cx, closed, bird: sp, w, q } = d
      p.ctx.clearRect(0, 0, d.w, d.h)
      const elapsed = performance.now() - start
      const talking = last === 'clerk' || last === 'bird'
      if (!closed) A.clerk(p, cx, base, 1, miss ? 'miss' : talking ? 'say' : last, beat, lookAt)
      const hop = !still && last === 'bird' && elapsed < 420 ? round(12 * sin((elapsed / 420) * Math.PI)) : 0
      if (sp) A.sparrow(p, sp[0], sp[1] - hop, sp[2], beat, last === 'bird' || (beat % 92 > 82 && !still))
      if (d.mug)
        for (let j = 0; j < 23; j += 2) {
          const [x, y] = d.mug
          p.rect(x + 3 * sin((j + beat) / 5), y - j, 3, 3, '#fff9db42')
          p.rect(x - 5 + 3 * sin((j - beat) / 5), y - 3 - j, 2, 2, '#fff9db30')
        }
      if (d.snow)
        for (let i = 0; i < 62; i++) {
          const x = (i * 163 + beat / 2) % w
          if (x > cx - 115 || (d.machine && x > d.machine[0] - 7)) continue
          p.rect(x, 30 + ((i * 37 + beat * ((i % 4) + 1)) % (base - 34)), 1 + (i % 2), 1 + (i % 2), '#fff8ea96')
        }
      if (held && d.machine) {
        const [x, y] = d.machine
        p.line(x + 200, y + 185, x + 288, y + 185, mint, 1)
        p.halo(x + 220, y + 180, 35, '#3aff974b')
      }
      if (d.foil && !d.ready && (peek || hover?.id === 'foil') && !drag) {
        if (!d.foil) return
        const [x, y, w, h] = d.foil
        const a = x + ((point[0] + 0.5) * w) / 96,
          b = y + ((point[1] + 0.5) * h) / 18
        if (q?.tool) A.tool(p, a, b - 13, q.tool, 0.72)
        p.line(a - 5, b, a + 5, b, rust, 2)
        p.line(a, b - 4, a, b + 4, rust, 2)
      }
      if (!still && !mode && !drag) {
        if (last === 'claim' && d.paper && elapsed < 360) {
          const [x, y, w] = d.paper
          const u = x + w - 33,
            t = y + 157 - abs(1 - elapsed / 165) * 66
          A.stamp(p, u, t)
          A.hands(p, u + 4, t - 36, 0.85, false)
        }
        if (last === 'pay' && d.machine && elapsed < 250) {
          const [x, y] = d.machine
          p.halo(x + 103, y + 185, 46, '#ffec9275')
          p.line(x + 39, y + 186, x + 166, y + 186, '#fff8aa', 2)
        }
      }
      if (!drag) return
      const { id, grab, x, y, points, mask } = drag
      if (points?.length && s.lottery && q && mask) {
        const cells = R.numbers({ ...s, lottery: { ...s.lottery, open: { ...q, mask } } }).cells
        paintFoil(d, p, mask, cells, true)
      }
      if (grab === 'rub' || grab === 'tool' || grab === 'pen') {
        const tool = grab === 'rub' ? q?.tool : id
        if (!tool) return
        const u = tool === 'coin' ? x : x + 21,
          t = y - (tool === 'coin' ? 12 : 14)
        A.tool(p, u, t, tool, 1)
        A.hands(p, u + 3, t - 8, 0.72, false)
        if (!still && points?.length)
          for (let j = 0; j < 12; j++) {
            const dx = ((j * 27 + beat * 7) % 39) - 19
            p.rect(x + dx, y + (((j * 17 + beat) % 25) - 13), 2, 1, j % 2 ? '#566276' : '#eeefdf')
          }
      } else if (grab === 'money') {
        if (id === 'mobile') A.phone(p, x, y, services.Purse.chargeable(s))
        else A.note(p, x, y, id === 'paper' && v?.stage === 'choose' && R.cost(v.slot) === 10)
        A.hands(p, x + 16, y + 2, 0.78, true)
      } else if (grab === 'ticket' || grab === 'spread' || grab === 'tear') {
        if (grab === 'ticket' && drag.to === 'lamp') p.halo(x, y, 94, '#fff6a5a3')
        A.paper(p, x - 49, y - 30, 98, 60)
        if (grab === 'tear') A.barcode(p, x - 43, y - 23, 83, 15, 2)
        else A.print(p, x - 45, y - 27, 90, 30, q ? R.cost(q.slot) : 10, drag.to === 'lamp' || lit)
        A.hands(p, x + 15, y + 6, 0.81, true)
      }
    }
    function tick(t: number) {
      if (!valid() || still) return
      if (t - was > 70 && !document.hidden) {
        was = t
        beat++
        paint()
      }
      frame = requestAnimationFrame(tick)
    }
    function loc(e: PointerEvent): Point {
      const box = root.getBoundingClientRect()
      return [(e.clientX - box.left) / d.scale, (e.clientY - box.top) / d.scale]
    }
    function target(e: Event) {
      return d.objects.get(closest(e.target, '[data-lo]')?.dataset.lo || '')
    }
    const clamp = (v: number, limit: number) => min(limit, max(0, v))
    function foilPoint(x: number, y: number): Point {
      if (!d.foil) return point
      const [a, b, w, h] = d.foil
      return [clamp(floor(((x - a) * 96) / w), 95), clamp(floor(((y - b) * 18) / h), 17)]
    }
    function update(e: PointerEvent) {
      if (!valid()) return
      const [x, y] = loc(e)
      lookAt = round(clamp((x - d.cx) / 102 + 2, 4) - 2)
      if (!drag) {
        if (e.pointerType === 'touch') return
        hover = target(e)
        peek = false
        if (hover?.id === 'foil') point = foilPoint(x, y)
        paint()
        return
      }
      if (e.pointerId !== drag.pid) return
      const { id, grab, from, points } = drag
      drag.x = x
      drag.y = y
      if (abs(x - from[0]) + abs(y - from[1]) > 4) drag.moved = true
      const dest =
        grab === 'money'
          ? ['reader']
          : grab === 'ticket'
            ? ['lamp', 'slot', 'clerk', 'pocket']
            : grab === 'pen'
              ? ['mark0', 'mark1', 'mark2', 'mark3']
              : grab === 'tool'
                ? ['foil']
                : []
      const to = dest.find((k) => inside(d.objects.get(k)?.box, x, y, 5))
      if (drag.to !== to) {
        if (drag.to) obj(drag.to)?.classList.remove('lo-target')
        if (to) obj(to)?.classList.add('lo-target')
        drag.to = to
      }
      if (points?.length && !inside(d.foil, x, y, 5)) drag.left = true
      if (d.q && points && !drag.left && inside(d.foil, x, y, 5)) {
        const pair = foilPoint(x, y)
        const prev = points.at(-1)
        if (!prev || prev[0] !== pair[0] || prev[1] !== pair[1]) {
          point = pair
          points.push(pair)
          if (points.length > 191)
            points.splice(0, points.length, ...points.filter((_, i) => i % 2 === 0 || i === 191))
          drag.mask = R.scrape(d.q.mask, grab === 'rub' ? d.q.tool : id, points)
        }
      }
      paint()
    }
    function begin(e: PointerEvent) {
      if (!valid() || drag || e.button !== 0 || !e.isPrimary) return
      suppress = false
      const o = target(e)
      if (!o?.grab) return
      if (o.grab === 'rub' && !d.q?.tool) return
      const el = obj(o.id)
      if (!el) return
      el.setPointerCapture(e.pointerId)
      const rub = (o.grab === 'rub' || o.grab === 'tool') && !d.ready
      drag = { ...o, pid: e.pointerId, from: loc(e), x: 0, y: 0, points: rub ? [] : null, moved: false }
      update(e)
    }
    function cancel() {
      if (drag) {
        if (drag.to) obj(drag.to)?.classList.remove('lo-target')
        suppress = true
        const { id, pid } = drag
        drag = null
        if (obj(id)?.hasPointerCapture(pid)) obj(id)?.releasePointerCapture(pid)
      }
      hover = null
      peek = false
      if (valid()) paint()
    }
    function end(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.pid || !valid()) return
      update(e)
      const { id, grab, moved, points, to, y, from, action, x } = drag
      const click = !moved && grab !== 'rub'
      cancel()
      if (click) {
        suppress = false
        return
      }
      e.preventDefault()
      if (points?.length) {
        if (grab === 'tool') fire(action)
        fire(act('rub:' + points.join(';')))
      } else if (grab === 'money' && to === 'reader') fire(act('pay:' + id))
      else if (grab === 'ticket' && to === 'lamp') fire(look('lamp'))
      else if (grab === 'ticket' && (to === 'slot' || to === 'clerk')) fire(act('claim'))
      else if (grab === 'ticket' && to === 'pocket') fire(act('leave'))
      else if (grab === 'pen' && to) {
        const action = d.objects.get(to)?.action
        if (action) fire(action)
      } else if ((grab === 'spread' || grab === 'tear') && y - from[1] > 15 && abs(x - from[0]) < 105 && y < d.h)
        fire(action)
      else
        reject(
          grab === 'money'
            ? '还没送进收款口，钱在手里。'
            : grab === 'spread' || grab === 'tear'
              ? '顺着齿口往下拉。'
              : '没碰到，东西放回原处。'
        )
    }
    function key(e: KeyboardEvent) {
      if (!valid() || e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return
      if (e.key === 'Escape' && drag) cancel()
      if (target(e)?.id !== 'foil' || !d.q?.tool || drag) return
      if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', ' ', 'Enter'].includes(e.key)) return
      e.preventDefault()
      const [x, y] = point
      point = [
        clamp(x + (e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0), 95),
        clamp(y + (e.key === 'ArrowDown' ? 4 : e.key === 'ArrowUp' ? -4 : 0), 17),
      ]
      peek = true
      if (e.key === ' ' || e.key === 'Enter') {
        point = [clamp(x + 10, 95), y]
        fire(act('rub:' + x + ',' + y + ';' + point.join(',')))
      } else paint()
    }
    draw(false)
    if (!still) {
      frame = requestAnimationFrame(tick)
      if (!same || ['spread', 'claim', 'unclip', 'turn', 'old', 'book'].includes(last))
        root.animate(
          [
            { transform: 'translateY(7px) scale(.988)', opacity: 0.7 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 180, easing: 'steps(6,end)' }
        )
    }
    const art = CampPixel.image(4)
    if (!art.naturalWidth)
      art.addEventListener(
        'load',
        () => {
          if (valid() && !drag) draw()
        },
        { signal, once: true }
      )
    const observer = new ResizeObserver(() => {
      if (valid() && (abs(d.w * d.scale - root.clientWidth) > 1 || abs(d.h * d.scale - root.clientHeight) > 1)) {
        cancel()
        draw()
      }
    })
    observer.observe(root)
    root.addEventListener('pointerdown', begin, { signal })
    root.addEventListener('pointermove', update, { signal })
    root.addEventListener('pointerup', end, { signal })
    root.addEventListener('pointercancel', cancel, { signal })
    root.addEventListener('lostpointercapture', cancel, { signal })
    root.addEventListener(
      'pointerleave',
      () => {
        if (!drag) {
          hover = null
          paint()
        }
      },
      { signal }
    )
    root.addEventListener('keydown', key, { signal })
    root.addEventListener(
      'click',
      (e) => {
        if (suppress && e.detail !== 0) {
          e.preventDefault()
          e.stopPropagation()
          suppress = false
        }
      },
      { capture: true, signal }
    )
    for (const event of ['blur', 'pagehide']) window.addEventListener(event, cancel, { signal })
    for (const event of ['freeze', 'visibilitychange']) document.addEventListener(event, cancel, { signal })
    release = () => {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
    const to = mode
      ? 'close'
      : last === 'choose'
        ? 'paper'
        : last === 'hold'
          ? 'reader'
          : v?.stage === 'feed'
            ? d.q?.change
              ? 'change'
              : 'spread'
            : v?.stage === 'table'
              ? d.ready
                ? (d.q?.mark ?? -1) >= 0
                  ? 'slot'
                  : 'mark0'
                : d.q?.tool
                  ? 'foil'
                  : 'coin'
              : v?.stage === 'stub'
                ? 'stub'
                : d.q
                  ? 'unclip'
                  : 'choose0'
    queueMicrotask(() => {
      if (valid() && same && !drag) focus(to)
    })
    trouble = () => {
      miss = true
      paint()
    }
  }
  return Object.freeze({
    view,
    enter,
    after,
    mount,
    pause,
    select,
    reject,
    confirm: () => null,
  })
}

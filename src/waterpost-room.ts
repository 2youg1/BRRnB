import { roomText, type VenuePage, type VenueClock } from './venue-views.ts'
import type { WorldCommand } from './commands'
import * as time from './calendar.ts'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import { element, type Send } from './room-elements.ts'
import { reachableFlask } from './luggage.ts'
import { Hydration } from './hydration.ts'
import type { WaterpostApi } from './waterpost'
import type { WaterpostArtApi, Frame, Model, State, Drag } from './waterpost-art'
import type { Weather } from './climate'
type Dependencies = {
  Waterpost: WaterpostApi
  WaterpostArt: WaterpostArtApi
  W: { zones: readonly (readonly [string, ...unknown[]])[]; weather(s: State): Weather }
  Purse: { notes(s: State): number; chargeable(s: State): boolean; digital(s: State): number }
}
export function createWaterpostRoom(deps: Dependencies) {
  const { Waterpost: R, WaterpostArt: A } = deps
  const local = [
    '厂里一响铃，连麻雀都知道该交班了。',
    '那只麻雀只认鱼摊，不认鱼。它等的是装鱼的饭盒。',
    '桥洞底下的萨克斯停了，小家伙准时来续第二场。',
    '对面写字楼还亮着三扇窗。老规矩，给他们留三个杯。',
    '东站的表快两分。赶车别看我墙上的，慢三分。',
    '货场那车盐没撒在路上，全粘司机靴底了。',
    '造船的师傅说我这两扇门，扛得住八级浪。',
    '灯塔一亮，玻璃里的两只麻雀就只剩一只了。',
    '昨天有人把书忘在架上，今天来了半个班续借。',
    '松岭来的风大，进来先把帽子按住。',
    '跑道上一闪，麻雀跟着把两只翅膀都打开了。',
    '园里来修感应器的，手伸了八回，愣没叫它认出来。',
    '雪板不往架上放。谁放谁给我修房顶。',
    '粮仓的卸货车一来，这位就请假。',
    '红砖墙上那串小脚印？有个小孩想把雪人扛进来暖暖。',
    '银行门口捡了一分钱。你瞧，它也有了自己的存折。',
    '末班车的司机过来续壶，这小家伙才肯下班。',
    '火车一编组，台上的杯子自己排好了队。',
    '修船厂送来个铜阀门。我把水嘴用旧了它还新着。',
    '疗养区那边有个爷爷，天天来跟它比赛吹口哨。',
    '师范街退休的老师来检查过。今天的“温”字没写反。',
    '果园今天装箱。这家伙起了个早，闻了一身苹果味。',
    '冷库那位师傅连手套都结霜，进来就攥着杯口。',
    '展馆夜里散场，最后走的是拎着一袋气球的保安。',
  ]
  const shortcuts: Record<string, string> = {
    bag: 'b',
    back: 'b',
    dial: 'i',
    A: '1',
    B: '2',
    mobile: 'm',
    paper: 'c',
    reader: 'f',
    push: 'g',
    clerk: 'k',
    bird: 'n',
    walk: 'x',
    leave: 'q',
    palms: 'b',
    soap: 's',
    wash: 'w',
    dry: 'd',
    cold: '1',
    warm: '2',
    cup: 'b',
    drain: 't',
    drip: 'l',
    rag: 'r',
    serve: 'h',
    switch: 'v',
  }
  const min = Math.min,
    max = Math.max,
    round = Math.round
  const dollars = (n: number) => '¥' + Number((n / 100).toFixed(2))
  let model: Model,
    stop: (() => void) | null,
    reply = '',
    nudge = '',
    held = '',
    visits = 0,
    chirps = 0,
    birth: number,
    keyboard = false,
    stamped: number,
    feedback: ((text: string, error: boolean) => void) | null
  function pause() {
    stop?.()
    stop = null
  }
  function enter() {
    pause()
    reply = nudge = held = ''
    visits = chirps = 0
    keyboard = false
    stamped = 0
    birth = performance.now()
  }
  function view(s: State): VenuePage {
    const p = s.waterpostShift
    if (!p) return ['街边小亭', '']
    const weather = deps.W.weather(s)
    const title = p.stage === 'gate' ? '街边公厕' : p.stage === 'wash' ? '洗手台' : '公共饮水点'
    const meter = R.pressure(s)
    model = { s, p, title, weather, nudge, held, meter, match: R.match(s, p, meter), quote: R.price(s, p.kind) }
    return [
      title,
      '<div class="wp-play"><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><div class="wp-parts"></div><div class="wp-line" role="status"></div></div>',
    ]
  }
  function cost(s: State, fare: string) {
    if (fare === 'mobile') {
      const code = min(deps.Purse.digital(s), 200)
      return '扫码' + dollars(code) + (code < 200 ? '，补现' + dollars(200 - code) : '')
    }
    return '投币 ¥2'
  }
  function say(m: Frame) {
    const { p, s } = m
    if (reply) return reply
    if (p.stage === 'gate') {
      if (p.hook && p.fare) return cost(s, p.fare) + '。推闸才扣钱。'
      if (p.hook) return '老冯　“零钱投进黄槽，手机也能扫。”'
      if (p.fare) return '老冯　“找个亮空灯的钩子，把包挂上。”'
      return (Hydration.urge(s) >= 75 ? '急了。' : '老冯　') + '包挂空位，零钱或付款码对准黄槽。'
    }
    if (p.stage === 'wash') {
      if (p.hands === 'd') return '手心暖烘烘的。拿好包。'
      if (p.hands === 'w') return '水珠往下滴，伸到烘手机底下。'
      if (p.hands === 's') return '掌心揉开泡沫，到水嘴下冲净。'
      return '小腹轻松了。伸手冲洗，再移到暖风下。'
    }
    if (p.stage === 'served') {
      if (p.kind === 'refill') return '盖拧紧了。两杯白开水，收好壶。'
      return (
        '喝了 ' +
        p.ml +
        ' mL，今天共 ' +
        round(Hydration.intake(s)) +
        ' mL。' +
        Hydration.sloshing(s) +
        (s.items.cup ? '杯子收好。' : '去左边冲净还杯。')
      )
    }
    if (p.spill) return '水漫出来了。拿红抹布擦一擦。'
    if (!p.tap)
      return (
        (m.meter.text ? m.meter.text + '。' : '老冯　') +
        (p.kind === 'refill' ? '壶放红嘴下。拧盖收两元。' : '把杯子放在水嘴下，左凉右温。')
      )
    if (!p.ml)
      return Hydration.gate(s, 330) && p.kind === 'water'
        ? '肚里还晃着水。左边小阀接一口。'
        : '按住阀柄接水，松手停。轻按一小段。'
    if (p.kind === 'water' && Hydration.gate(s, p.ml)) return '喝不下这么多。倒掉重接，左边有小阀。'
    if (m.match) return '敲敲铜管，麻雀也敲了两下。捧到手上喝。'
    if (p.ml === R.capacity(p))
      return p.kind === 'refill' ? '两杯到线。拿到手上，拧盖付两元。' : '齐到杯口了。递到手上喝。'
    if (p.kind === 'refill') return '还不到两杯，再添点开水。'
    const extra = R.temperature(s, p, m.meter) < m.meter.cosy ? '温' : '凉'
    return '捧起来就能喝。添点' + extra + '水试试老冯的刻度。'
  }
  function select(s: State, a: string, b: string) {
    const p = s.waterpostShift
    if (!p) return
    reply = ''
    nudge = a
    if (a === 'pick') {
      held = held === b ? '' : b
      if (held === 'bag') reply = '拎好背带。看哪只挂钩亮着空位灯。'
      if (held === 'back') reply = '把空杯放到左边的小水池，冲干净再还。'
      if (held === 'mobile')
        reply = R.payment(s, 'mobile')
          ? cost(s, 'mobile') + '。对准黄槽，推闸才扣。'
          : deps.Purse.chargeable(s)
            ? '账户没零钱，翻翻票夹。'
            : '手机打不亮，翻翻票夹。'
      if (held === 'paper')
        reply = R.payment(s, 'paper')
          ? '捏紧零钱，对准闸机黄槽。推闸才收钱。'
          : '零钱差 ' + dollars(200 - deps.Purse.notes(s)) + '。试试扫码。'
      if (held === 'cup') reply = p.ml ? '换到另一只水嘴，或递到手上。' : '杯口朝上，放到水嘴下。'
      if (held === 'palms') reply = '把双手伸到水嘴下。'
    } else if (a === 'slot') reply = '先拿零钱或手机，再放上来。'
    else if (a === 'dial') {
      const dial = model.meter
      reply =
        p.kind === 'refill'
          ? '开水嘴 ' + dial.hot + '℃，壶接到两杯就能拧盖。'
          : '老冯　“试试兑到 ' + (dial.cosy - 2) + ' 至 ' + (dial.cosy + 2) + '℃，看麻雀往哪儿跑。”'
    } else if (a === 'bird') {
      const bits = [
        model.match
          ? '麻雀敲了敲铜管，像是点了头。'
          : p.stage === 'wash'
            ? '它伸了伸脚趾，在烘手机上换了只脚。'
            : '它把帽子当巢了。老冯一个喷嚏，帽檐就多了一只爪。',
        '低头一看，少了颗扣子。抬头一看，找到了。',
        '老冯没敢动。灰头顶上还顶着一颗瓜子壳。',
      ]
      reply = bits[chirps++ % bits.length]
    } else if (a === 'clerk') {
      const before = s.history.filter((e) => ['街边公厕', '接杯水', '续满保温壶'].includes(e.title)).at(-1)
      const echoes =
        before && s.t - before.at < 3600
          ? before.text.includes('麻雀')
            ? '“刚才那杯调得好。听，麻雀又来敲铜管了。”'
            : '“又见面了。这回可别把东西落下。”'
          : time.minute(s) < 390 || time.minute(s) > 1210
            ? '“昨夜看见有辆车还亮着灯。我拿两只杯子敲了敲。”'
            : model.weather.temp < 0
              ? '“窗子冻住了。你看，小家伙把我的帽子当炉盖呢。”'
              : '“这两只眼睛盯紧了。杯架少一只，它先叫。”'
      reply =
        '老冯　' +
        [local[s.loc], echoes, model.meter.text || '“走的时候看一眼挂钩，钱包手机别落下。”'][visits++ % 3]
    }
  }
  function after(old: State, s: State, args: WorldCommand) {
    nudge = roomText(args[1])
    const hands = roomText(args[2])
    stamped = performance.now()
    held = reply = ''
    const p = s.waterpostShift
    if (!p) return
    if (nudge === 'fare' && p.fare && !p.hook) reply = cost(s, p.fare) + '。再把包挂到空位。'
    if (nudge === 'place' && old.waterpostShift?.tap && p.ml && !p.spill)
      reply = '换了只手，杯里还剩 ' + p.ml + ' mL。'
    if (nudge === 'hands' && p.hands === 'w' && (hands.includes('s') || old.waterpostShift?.hands === 's'))
      reply = '掌心还留着柚子香。移到暖风下烘干。'
    if (nudge === 'hands' && p.hands === 'd')
      reply =
        (old.waterpostShift?.hands === 's' || hands.includes('s') ? '指缝里还有一股柚子香。' : '手烘干了。') +
        '把包从钩上取下来。'
  }
  function reject(note: string) {
    if (!feedback) return false
    feedback(note, true)
    return true
  }
  function setup(el: HTMLElement, m: Frame) {
    const { g, p, s, weather, title } = m
    const {
      w,
      h,
      slim,
      desk,
      sign,
      middle,
      wall,
      top,
      elbow,
      hook,
      bag,
      phone,
      cash,
      clerk,
      soap,
      bowl,
      wind,
      rack,
      tap,
      gap,
      counter,
      valve,
      head,
    } = g
    const parts = element(el, '.wp-parts')
    parts.replaceChildren()
    m.hit = []
    const node = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => {
      const a = document.createElement(tag)
      a.className = 'wp-' + cls
      if (text) a.textContent = text
      parts.append(a)
      return a
    }
    const at = <T extends HTMLElement>(a: T, x: number, y: number, width?: number, height?: number) => {
      a.style.left = (x * 100) / w + '%'
      a.style.top = (y * 100) / h + '%'
      if (width) a.style.width = (width * 100) / w + '%'
      if (height) a.style.height = (height * 100) / h + '%'
      return a
    }
    const spot = (x: number, y: number, label: string, cls = 'print') => at(node('span', cls, label), x, y)
    const hit = (
      id: string,
      key: string,
      label: string,
      x: number,
      y: number,
      width: number,
      height: number,
      caption = '',
      tone = 'tag',
      shift = 0
    ) => {
      const a = at(node('button', 'hot'), x, y, width, height)
      const q = shortcuts[id]
      a.type = 'button'
      a.dataset.go = 'waterpost' + key
      a.dataset.prop = id
      a.ariaLabel = label + (q ? '，' + q.toUpperCase() : '')
      if (q) a.setAttribute('aria-keyshortcuts', q)
      if (held === id) a.classList.add('wp-grab')
      if (caption) {
        const text = document.createElement('span')
        text.className = 'wp-' + tone
        text.textContent = caption
        if (shift) text.style.top = 50 + (shift / height) * 100 + '%'
        a.append(text)
      }
      m.hit.push({ id, x, y, width, height, a })
      return a
    }
    const outer = node('div', 'where')
    for (const text of [
      deps.W.zones[s.loc][0] + (slim ? '' : ' · ' + title),
      time.clock(s.t),
      weather.sky + ' ' + weather.temp + '℃',
      dollars(s.l.cash),
    ]) {
      const textNode = document.createElement('span')
      textNode.textContent = text
      outer.append(textNode)
    }
    function walk(x: number, y: number, to: string) {
      hit(
        'walk',
        ':walk:' + to,
        to === 'toilet' ? '走到公厕' : '走到饮水点',
        x,
        y,
        slim ? 77 : 123,
        36,
        (to === 'toilet' ? '公厕' : '饮水') + ' →',
        'road'
      )
    }
    function friend(cx: number, cy: number, k: number) {
      hit('clerk', 'view:clerk', '问老冯', cx, cy - k * 53, max(43, 95 * k), max(44, 87 * k))
      hit(
        'bird',
        'view:bird',
        '看麻雀',
        m.match ? g.bird : cx + 5,
        m.match ? head - 24 : cy - k * 109 - 11,
        46,
        35
      )
    }
    if (p.stage === 'gate') {
      const workerScale = min((w - wall - 12) / 110, 1.35, (desk - sign - 85) / 111)
      const weight = p.kind === 'paper' ? '带纸' : '公厕'
      spot(middle, sign, weight + '　¥2　' + m.quote?.minutes + ' 分', 'sign')
      const by = desk + (slim ? 63 : 52)
      if (!p.hook)
        hit(
          'bag',
          'view:pick:bag',
          '拎起挎包',
          bag,
          by,
          slim ? 79 : 100,
          slim ? 78 : 89,
          p.kind === 'paper' ? '卷纸包' : '挎包',
          'tag',
          slim ? 35 : 37
        )
      for (const [id, i] of [
        ['A', -1],
        ['B', 1],
      ] as const) {
        const aim = middle + i * round(wall * 0.195),
          vacant = R.free(s, p, id),
          chosen = p.hook === id
        const line = id + ' ' + (vacant ? (chosen ? '已挂' : '空位') : '有人')
        const lamp = spot(aim, top + 18, line, vacant ? 'empty' : 'busy')
        lamp.dataset.door = id
        const low = desk - 20
        const a = hit(id, ':hook:' + id, line + '，挂钩', aim, (top + low) / 2, wall * 0.36, low - top)
        a.dataset.vacant = vacant ? 'yes' : 'no'
        if (vacant && !chosen) spot(aim, hook + 23, '挂包', 'tag')
      }
      for (const [id, x] of [
        ['paper', cash],
        ['mobile', phone],
      ] as const) {
        const paid = p.fare === id
        const title =
          id === 'mobile'
            ? deps.Purse.digital(s) < 200 && deps.Purse.digital(s) > 0
              ? '码＋现'
              : '付款码'
            : '零钱'
        const desc = id === 'mobile' ? dollars(deps.Purse.digital(s)) : dollars(deps.Purse.notes(s))
        hit(
          id,
          'view:pick:' + id,
          title + ' ' + desc,
          x,
          by,
          id === 'mobile' ? (slim ? 44 : 58) : slim ? 69 : 88,
          slim ? 70 : 81,
          paid ? '已备' : title,
          'tag',
          slim ? 35 : 37
        )
      }
      const method = ['paper', 'mobile'].includes(held) ? held : p.fare
      hit(
        'reader',
        method ? ':fare:' + method : 'view:slot',
        method ? '确认或取回两元' : '投币或扫码',
        elbow,
        desk - 37,
        71,
        47,
        p.fare ? (slim || g.short ? '待扣' : '¥2 待扣') : slim || g.unit < 1.36 ? '¥2' : '投币 / 扫码',
        'meter',
        -7
      )
      hit(
        'push',
        ':push',
        '推闸支付两元',
        elbow * 0.535,
        desk + 1,
        elbow * 0.7,
        slim ? 42 : 32,
        p.hook && p.fare ? '推闸 ¥2' : '推闸',
        'tag'
      )
      friend(clerk, desk - 57, workerScale)
      walk(clerk, desk - 31, 'water')
    } else if (p.stage === 'wash') {
      spot(round(w * 0.75), top - 2, p.hook + ' · 已付 ¥2', 'road')
      hit('soap', ':hands:s', '按皂液', soap, desk - 49, slim ? 65 : 86, 123, '皂液', 'tag', -5)
      hit('wash', ':hands:w', '在水嘴下冲洗', bowl, desk - 31, slim ? 73 : 117, 103, '冲洗', 'tag', 7)
      hit('dry', ':hands:d', '移到暖风下烘干', wind, desk - 51, slim ? 69 : 135, 141, '烘手', 'tag', -5)
      const palmX = { s: soap, w: bowl, d: wind }[p.hands]
      hit(
        'palms',
        'view:pick:palms',
        '伸出双手',
        palmX || w * 0.215,
        desk + (p.hands ? 7 : 57),
        slim ? 66 : 113,
        p.hands ? (slim ? 52 : 75) : 60,
        p.hands ? '' : '双手',
        'tag',
        15
      )
      hit('bird', 'view:bird', '看麻雀', wind - 6, desk - 144, 45, 40)
      hit('leave', ':leave', '取包，回街上', rack, desk - 52, slim ? 57 : 95, 92, '取包', 'tag', 36)
      if (p.hands === 'd')
        hit(
          'walk',
          ':walk:water',
          '拿包去饮水点',
          w * 0.784,
          desk + 65,
          slim ? 134 : 162,
          40,
          '取包去饮水点 →',
          'tag'
        )
    } else {
      const side = round(min(w * 0.29, 188)),
        left = tap - side,
        right = tap + side
      const bottle = p.kind === 'refill',
        done = p.stage === 'served',
        own = s.items.cup
      const cm = counter + (slim ? 33 : 23),
        k = min(g.short ? 1 : 1.2, (w - right - 10) / 115)
      const source = bottle ? '保温壶' : own ? '随身杯' : '借杯'
      const price = done ? round((s.t - p.at) / 60) : m.quote?.minutes
      const owed = done && !own && !bottle
      const span = slim ? ' ' : ' · '
      spot(
        tap,
        head + 15,
        (m.meter.delay >= 28 ? (slim ? '水车' : '临时水车') : slim ? '饮水' : '饮水点') +
          span +
          (bottle ? '¥2' : '免费') +
          span +
          price +
          '分',
        'road'
      )
      m.digits = spot(tap, valve - 48, '', 'meter')
      const other = round((left - 7) / 2)
      const dial = slim ? 103 : head + 52
      const mark = bottle ? m.meter.hot : m.meter.cosy
      const legend = bottle ? '开水' : slim ? '刻度' : '老冯的刻度'
      spot(other, dial - 9, legend, 'road')
      hit(
        'dial',
        'view:dial',
        legend + '，' + mark + '度',
        other,
        dial,
        max(46, left - 12),
        46,
        mark + '℃',
        'tag',
        10
      )
      if (!slim && !done)
        spot((right + w + 10) / 2, counter - 11, '今日 ' + round(Hydration.intake(s)) + ' mL', 'tag')
      friend((right + w + 10) / 2, counter - 73, k)
      if (!owed) walk((right + w + 10) / 2, counter - 42, 'toilet')
      else spot((right + w + 10) / 2, counter - 42, slim ? '借还' : '← 冲净还杯', 'road')
      if (!done) {
        const x = p.tap ? tap + (p.tap === 'warm' ? gap : -gap) : w * 0.112
        const y = p.tap ? counter - 17 : cm
        hit(
          'cup',
          'view:pick:cup',
          source + '，' + p.ml + ' 毫升',
          x,
          y,
          slim ? 63 : 92,
          67,
          source,
          'tag',
          slim ? 30 : 32
        )
        for (const [id, i] of [
          ['cold', -1],
          ['warm', 1],
        ] as const) {
          const label = i < 0 ? '凉水' : bottle ? '开水' : '温水'
          const a = hit(
            id,
            p.tap === id ? ':pour:110' : ':place:' + id,
            (p.tap === id ? '出' : '放到') + label + '口',
            tap + i * gap,
            valve + 3,
            slim ? 68 : 98,
            85,
            label,
            'tag',
            -30
          )
          a.dataset.valve = p.tap === id ? 'open' : 'move'
        }
        hit(
          'serve',
          ':serve',
          bottle ? '拧盖，付两元' : '捧到手上喝',
          w * 0.863,
          cm + 14,
          slim ? 79 : 116,
          73,
          bottle ? '拧盖 ¥2' : '喝水',
          'tag',
          slim ? 20 : 18
        )
        hit(
          'rag',
          ':wipe',
          '擦去洒出的水',
          tap,
          counter + (slim ? 57 : 39),
          slim ? 65 : 91,
          44,
          p.spill ? '擦水' : '',
          'tag'
        )
        if (p.tap && !bottle && !p.spill) {
          if (p.ml)
            hit('drain', ':drain', '倒掉杯里的水，重新接水', w * 0.112, cm, slim ? 55 : 83, 49, '倒掉', 'tag')
          hit('drip', ':pour:5', '小阀，接五毫升', w * 0.112, counter - 32, slim ? 52 : 78, 50, '小口', 'tag', 16)
        }
        if (bottle || (reachableFlask(s) && s.flask && !s.flask.sips)) {
          const label = bottle ? (slim ? '接杯' : '接杯水') : '续壶 ¥2'
          hit(
            'switch',
            ':walk:' + (bottle ? 'water' : 'refill'),
            label,
            other,
            g.swap,
            slim ? 62 : 91,
            62,
            label,
            'tag',
            19
          )
        }
      } else {
        spot(tap - gap, valve - 27, '凉水', 'tag')
        spot(tap + gap, valve - 27, bottle ? '开水' : '温水', 'tag')
        if (owed)
          hit(
            'back',
            'view:pick:back',
            '把空杯送回左边的水池',
            w * 0.86,
            cm,
            slim ? 77 : 109,
            74,
            '空杯',
            'tag',
            34
          )
        hit(
          'leave',
          ':leave',
          bottle ? '收壶，回街上' : own ? '收杯，回街上' : '洗净还杯，回街上',
          owed ? w * 0.112 : w * 0.86,
          cm + (bottle ? 10 : 0),
          slim ? (owed ? 64 : 87) : 120,
          90,
          bottle ? '收壶' : own ? '收杯' : slim ? '还杯' : '冲净还杯',
          'tag',
          slim ? 34 : 31
        )
      }
    }
    if (p.stage === 'gate' || p.stage === 'tap') {
      const leave = hit('leave', ':leave', '带好东西回街上', 0, 0, 0, 0, '出门', 'road')
      leave.classList.add('wp-door')
    }
  }
  function moveTarget(m: Frame, v: Drag) {
    const { g, p } = m
    const { wall, desk, top, elbow, tap, slim, counter } = g
    if (v.x < 0 || v.y < 0 || v.x > g.w || v.y > g.h) return ''
    const dd = v.start.y - v.y
    switch (v.id) {
      case 'bag':
        return v.x < wall && v.y < desk - 29 && v.y > top - 8 ? (v.x < wall / 2 ? 'A' : 'B') : ''
      case 'paper':
      case 'mobile':
        return Math.abs(v.x - elbow) < 49 && Math.abs(desk - 34 - v.y) < 40 ? 'reader' : ''
      case 'push':
        return dd > 12 ? 'push' : ''
      case 'back':
        return v.x < g.w * 0.24 && v.y > counter - 12 ? 'leave' : ''
      case 'cup':
        if (p.ml && v.x < g.w * 0.22 && v.y > counter - 8 && p.kind === 'water') return 'drain'
        if (v.x > g.w * 0.76 && v.y > counter - 40) return 'serve'
        if (v.x < tap - g.gap * 2 || v.x > tap + g.gap * 2 || v.y < g.valve - 36 || v.y > counter + 34) return ''
        return v.x < tap ? 'cold' : 'warm'
      case 'rag':
        return p.spill &&
          Math.abs(v.x - tap - (p.tap === 'warm' ? g.gap : -g.gap)) < (slim ? 49 : 66) &&
          Math.abs(counter + 17 - v.y) < (slim ? 49 : 46)
          ? 'rag'
          : ''
      case 'palms': {
        const target = v.x < g.w * 0.225 ? 's' : v.x < g.w * 0.52 ? 'w' : 'd'
        if (v.y > desk + 42 || v.y < desk - 139 || v.x > g.w * 0.8) return ''
        if (v.route.at(-1) !== target && v.route.length < 4) v.route += target
        return { s: 'soap', w: 'wash', d: 'dry' }[target]
      }
      default:
        return ''
    }
  }
  function release(m: Frame, v: Drag) {
    const { id } = v
    const aim = moveTarget(m, v)
    if (!aim) return ''
    if (id === 'back') return 'waterpost:leave'
    if (id === 'bag') return 'waterpost:hook:' + aim
    if (id === 'paper' || id === 'mobile') return 'waterpost:fare:' + id
    if (id === 'cup')
      return aim === 'drain' ? 'waterpost:drain' : aim === 'serve' ? 'waterpost:serve' : 'waterpost:place:' + aim
    if (id === 'rag') return 'waterpost:wipe'
    if (id === 'palms') return 'waterpost:hands:' + v.route
    if (id === 'push') return 'waterpost:push'
    return ''
  }
  function mount(same: boolean, still: boolean, _clock: VenueClock, dispatch: Send) {
    pause()
    const container = document.querySelector<HTMLElement>('.wp-play')
    if (!container) return
    const el = container
    const m: Frame = {
      ...model,
      g: A.geometry(el.clientWidth, el.clientHeight),
      hit: [],
      drag: null,
      preview: null,
      digits: null,
      elapsed: Infinity,
      effect: '',
      press: '',
    }
    const [back, front] = el.querySelectorAll('canvas')
    const line = element(el, '.wp-line')
    const controller = new AbortController(),
      signal = controller.signal
    const on = <K extends keyof HTMLElementEventMap>(
      target: HTMLElement,
      type: K,
      handler: (e: HTMLElementEventMap[K]) => void
    ) => target.addEventListener(type, handler, { signal })
    const reduced = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    let ctrl: Drag | null = null,
      last = 0,
      frame = 0,
      brush: Pixels,
      size: string,
      clicker: HTMLElement
    const time = () => (reduced ? 0 : performance.now() - birth)
    function words(text: string, error = false) {
      line.textContent = text
      line.classList.toggle('wp-error', error)
      if (error && !reduced)
        (clicker || line).animate(
          [{ translate: '0' }, { translate: '-4px' }, { translate: '3px' }, { translate: '0' }],
          { duration: 195, easing: 'steps(6,end)' }
        )
    }
    feedback = words
    function paint() {
      m.elapsed = stamped && !reduced ? performance.now() - stamped : Infinity
      m.effect = m.elapsed < 480 ? nudge : ''
      brush.ctx.clearRect(0, 0, m.g.w, m.g.h)
      A.foreground(brush, m, time())
      if (m.digits) {
        const b = m.preview || m.p
        const temp = R.temperature(m.s, b, m.meter)
        const done = b.stage === 'served'
        const read = done
          ? (b.kind === 'refill' ? '已装 ' : '已喝 ') + b.ml + ' mL'
          : (b.spill ? '溢水 ' : temp ? temp + '℃ ' : '') + b.ml + '/' + R.capacity(b) + ' mL'
        if (m.digits.textContent !== read) m.digits.textContent = read
        m.digits.classList.toggle('wp-good', R.match(m.s, b, m.meter))
        m.digits.classList.toggle('wp-over', b.spill)
      }
    }
    function cancel() {
      ctrl = null
      m.drag = m.preview = null
      m.press = ''
      for (const h of m.hit || []) h.a.classList.remove('wp-aim', 'wp-press')
      if (brush) paint()
    }
    function draw(force: boolean) {
      if (!el.isConnected) return
      const w = el.clientWidth,
        h = el.clientHeight
      if (!w || !h || (!force && size === w + ':' + h)) return
      size = w + ':' + h
      cancel()
      m.g = A.geometry(w, h)
      const pixels = CampPixel.create(back, 3255 + m.s.loc, m.g.w, m.g.h)
      brush = CampPixel.create(front, 429 + m.s.loc, m.g.w, m.g.h)
      A.background(pixels, m)
      el.style.setProperty('--wp-font', max(14, min(20, round(m.g.unit * 9))) + 'px')
      m.digits = null
      setup(el, m)
      paint()
    }
    function amount(press: Drag) {
      const heldFor = max(0, performance.now() - press.time - 230)
      return min(100 + R.capacity(m.p), 110 + round((heldFor * m.meter.pressure) / 5000) * 5)
    }
    function loop(now: number) {
      frame = 0
      if (!el.isConnected) return pause()
      if (document.hidden || !document.hasFocus()) {
        if (ctrl) cancel()
      } else if (ctrl?.running || (!reduced && now - last > 84)) {
        if (ctrl?.running) m.preview = R.pour(m.p, amount(ctrl))
        paint()
        last = now
      }
      if (!reduced || ctrl?.running) frame = requestAnimationFrame(loop)
    }
    const point = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      return { x: ((e.clientX - box.left) * m.g.w) / box.width, y: ((e.clientY - box.top) * m.g.h) / box.height }
    }
    function down(e: PointerEvent) {
      const q = (e.target instanceof Element ? e.target : null)?.closest('button')
      if (!q || ctrl || !e.isPrimary || e.button !== 0) return
      e.preventDefault()
      clicker = q
      keyboard = false
      el.classList.remove('wp-keys')
      const id = q.dataset.prop
      if (!id) return
      const start = point(e)
      ctrl = {
        id,
        a: q,
        start,
        ...start,
        pointer: e.pointerId,
        route: '',
        time: performance.now(),
        running: !m.p.spill && q.dataset.valve === 'open',
      }
      q.setPointerCapture(e.pointerId)
      q.classList.add('wp-press')
      m.press = id
      if (id === 'push') paint()
      if (ctrl.running) {
        m.preview = R.pour(m.p, 110)
        paint()
        if (!frame) frame = requestAnimationFrame(loop)
      }
    }
    function moving(e: PointerEvent) {
      const v = ctrl
      if (v?.pointer !== e.pointerId) return
      const pos = point(e)
      Object.assign(v, pos)
      if (Math.hypot(v.x - v.start.x, v.y - v.start.y) < 5 && !m.drag) return
      if (v.running) {
        if (Math.abs(v.x - v.start.x) > 65 || Math.abs(v.y - v.start.y) > 80) cancel()
        return
      }
      v.moved = true
      if (!['cup', 'back', 'bag', 'palms', 'paper', 'mobile', 'rag', 'push'].includes(v.id)) return
      m.drag = v
      const aim = moveTarget(m, v)
      for (const h of m.hit) h.a.classList.toggle('wp-aim', h.id === aim)
      paint()
    }
    function up(e: PointerEvent) {
      if (ctrl?.pointer !== e.pointerId) return
      moving(e)
      if (!ctrl) return
      const v = ctrl
      const command = v.running ? 'waterpost:pour:' + amount(ctrl) : v.moved ? release(m, v) : v.a.dataset.go
      cancel()
      if (command) dispatch(command)
      else words('手松开了，东西还在原处。')
    }
    function keys(e: KeyboardEvent) {
      if ((ctrl || e.repeat) && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.repeat || ctrl) return
      const hit = m.hit.find((q) => shortcuts[q.id] === e.key.toLowerCase())
      if (hit || e.key === 'Tab') {
        keyboard = true
        el.classList.add('wp-keys')
      }
      if (!hit) return
      e.preventDefault()
      clicker = hit.a
      hit.a.focus({ preventScroll: true })
      hit.a.click()
    }
    draw(true)
    if (keyboard) el.classList.add('wp-keys')
    words(say(m))
    const art = CampPixel.image(m.s.loc)
    if (!art.naturalWidth) on(art, 'load', () => draw(true))
    const observer = new ResizeObserver(() => draw(false))
    observer.observe(el)
    on(el, 'pointerdown', down)
    on(el, 'pointermove', moving)
    on(el, 'pointerup', up)
    on(el, 'pointercancel', cancel)
    on(el, 'lostpointercapture', cancel)
    on(el, 'click', (e) => {
      if (e.detail || ctrl) e.stopPropagation()
    })
    window.addEventListener('keydown', keys, { signal })
    const interrupt = () => {
      stamped = 0
      cancel()
    }
    window.addEventListener('blur', interrupt, { signal })
    window.addEventListener('pagehide', interrupt, { signal })
    document.addEventListener('visibilitychange', interrupt, { signal })
    document.addEventListener('freeze', interrupt, { signal })
    on(el, 'contextmenu', (e) => e.preventDefault())
    if (!reduced) {
      frame = requestAnimationFrame(loop)
      if (same && ['push', 'walk'].includes(nudge))
        el.animate(
          [
            { opacity: 0.08, scale: '1.05' },
            { opacity: 1, scale: '1' },
          ],
          { duration: 280, easing: 'steps(8,end)' }
        )
      if (nudge === 'hook' || nudge === 'fare' || nudge === 'wipe' || nudge === 'place')
        front.animate([{ translate: '0 -4px' }, { translate: '0 1px' }, { translate: '0' }], {
          duration: 120,
          easing: 'steps(4,end)',
        })
    }
    stop = () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      controller.abort()
      feedback = null
    }
  }
  return Object.freeze({
    enter,
    view,
    mount,
    pause,
    after,
    reject,
    select,
    confirm: () => null,
  })
}

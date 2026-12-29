;(() => {
  'use strict'
  const A = WaterpostArt,
    R = Waterpost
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
  const shortcuts = {
    bag: 'b',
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
  const dollars = (n) => '¥' + Number((n / 100).toFixed(2))
  let model,
    stop,
    reply = '',
    nudge = '',
    held = '',
    visits = 0,
    birth,
    feedback
  function pause() {
    stop?.()
    stop = null
  }
  function enter() {
    pause()
    reply = nudge = held = ''
    visits = 0
    birth = performance.now()
  }
  function view(s) {
    const p = s.waterpostShift
    if (!p) return ['街边小亭', '']
    const weather = W.weather(s)
    const title = p.stage === 'gate' ? '街边公厕' : p.stage === 'wash' ? '洗手台' : '公共饮水点'
    model = { s, p, title, weather, nudge, held, meter: R.pressure(s), quote: R.price(s, p.kind) }
    return [
      title,
      '<div class="wp-play"><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><div class="wp-parts"></div><div class="wp-line" role="status"></div></div>',
    ]
  }
  function say(m) {
    const { p, s } = m
    if (reply) return reply
    if (p.stage === 'gate') {
      if (p.hook && p.fare) return '闸杆松了。推过去，收两元。'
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
    if (p.stage === 'served')
      return p.kind === 'refill'
        ? '盖拧紧了。两杯白开水，够下一段路。'
        : '喝了 ' +
            p.ml +
            ' mL。今天共 ' +
            round(Hydration.intake(s)) +
            ' mL。' +
            (s.items.cup ? '杯子收好。' : '洗净还杯。')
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
    if (p.ml === R.capacity(p))
      return p.kind === 'refill' ? '两杯到线。拿到手上，拧盖付两元。' : '齐到杯口了。递到手上喝。'
    return p.kind === 'refill' ? '还不到两杯，再添点开水。' : '再接点，或递到手上喝。'
  }
  function select(s, a, b) {
    const p = s.waterpostShift
    reply = ''
    nudge = a
    if (a === 'pick') {
      held = held === b ? '' : b
      if (held === 'bag') reply = '拎好背带。看哪只挂钩亮着空位灯。'
      if (held === 'mobile') reply = '付款码对准闸机黄槽。推闸才扣钱。'
      if (held === 'paper') reply = '捏紧零钱，对准闸机黄槽。推闸才收钱。'
      if (held === 'cup') reply = p.ml ? '换到另一只水嘴，或递到手上。' : '杯口朝上，放到水嘴下。'
      if (held === 'palms') reply = '把双手伸到水嘴下。'
    } else if (a === 'slot') reply = '金属槽能投币，也认付款码。'
    else if (a === 'bird') {
      const bits = [
        '它把帽子当巢了。老冯一个喷嚏，帽檐就多了一只爪。',
        '低头一看，少了颗扣子。抬头一看，找到了。',
        '老冯没敢动。灰头顶上还顶着一颗瓜子壳。',
      ]
      reply = bits[visits++ % bits.length]
    } else if (a === 'clerk') {
      const before = s.history.filter((e) => ['街边公厕', '接杯水', '续满保温壶'].includes(e.title)).at(-1)
      const echoes =
        before && s.t - before.at < 3600
          ? '“又见面了。这回可别把东西落下。”'
          : W.minute(s) < 390 || W.minute(s) > 1210
            ? '“昨夜看见有辆车还亮着灯。我拿两只杯子敲了敲。”'
            : model.weather.temp < 0
              ? '“窗子冻住了。你看，小家伙把我的帽子当炉盖呢。”'
              : '“这两只眼睛盯紧了。杯架少一只，它先叫。”'
      reply =
        '老冯　' +
        [local[s.loc], echoes, model.meter.text || '“走的时候看一眼挂钩，钱包手机别落下。”'][visits++ % 3]
    }
  }
  function after(old, s, args) {
    nudge = args[1]
    held = reply = ''
    const p = s.waterpostShift
    if (!p) return
    if (nudge === 'fare' && p.fare && !p.hook) reply = '¥2 已备。再把包挂到空位。'
    if (nudge === 'place' && old.waterpostShift?.tap && p.ml && !p.spill)
      reply = '换了只手，杯里还剩 ' + p.ml + ' mL。'
    if (nudge === 'hands' && p.hands === 'd')
      reply = (old.waterpostShift.hands === 's' ? '指缝里还有一股柚子香。' : '手烘干了。') + '把包从钩上取下来。'
  }
  function reject(note) {
    if (!feedback) return false
    held = ''
    feedback(note, true)
    return true
  }
  function setup(el, m) {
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
    } = g
    const parts = el.querySelector('.wp-parts')
    parts.replaceChildren()
    m.hit = []
    const node = (tag, cls, text) => {
      const a = document.createElement(tag)
      a.className = 'wp-' + cls
      if (text) a.textContent = text
      parts.append(a)
      return a
    }
    const at = (a, x, y, width, height) => {
      a.style.left = (x * 100) / w + '%'
      a.style.top = (y * 100) / h + '%'
      if (width) a.style.width = (width * 100) / w + '%'
      if (height) a.style.height = (height * 100) / h + '%'
      return a
    }
    const spot = (x, y, label, cls = 'print') => at(node('span', cls, label), x, y)
    const hit = (id, key, label, x, y, width, height, caption = '', tone = 'tag', shift = 0) => {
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
      W.zones[s.loc][0] + (slim ? '' : ' · ' + title),
      W.clock(s.t),
      weather.sky + ' ' + weather.temp + '℃',
      dollars(s.l.cash),
    ]) {
      const textNode = document.createElement('span')
      textNode.textContent = text
      outer.append(textNode)
    }
    function walk(x, y, to) {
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
    function friend(cx, cy, k) {
      hit('clerk', 'view:clerk', '问老冯', cx, cy - k * 53, max(43, 95 * k), max(44, 87 * k))
      hit('bird', 'view:bird', '看麻雀', cx + 5, cy - k * 109 - 11, 46, 35)
    }
    if (p.stage === 'gate') {
      const workerScale = min((w - wall - 12) / 110, 1.35, (desk - sign - 85) / 111)
      const weight = p.kind === 'paper' ? '带纸' : '公厕'
      spot(middle, sign, weight + '　¥2　' + m.quote.minutes + ' 分', 'sign')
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
      ]) {
        const aim = middle + i * round(wall * 0.195),
          vacant = R.free(s, p, id),
          chosen = p.hook === id
        const line = id + ' ' + (vacant ? (chosen ? '已挂' : '空位') : '有人')
        const lamp = spot(aim, top + 18, line, vacant ? 'empty' : 'busy')
        lamp.dataset.door = id
        const low = desk - (i === 1 ? 63 : 20)
        const a = hit(id, ':hook:' + id, line + '，挂钩', aim, (top + low) / 2, wall * 0.36, low - top)
        a.dataset.vacant = vacant ? 'yes' : 'no'
        if (vacant && !chosen) spot(aim, hook + 23, '挂包', 'tag')
      }
      for (const [id, x] of [
        ['paper', cash],
        ['mobile', phone],
      ]) {
        const cashpart = min(Purse.notes(s), 200)
        const paid = p.fare === id
        const title = id === 'mobile' ? (Purse.digital(s) < 200 && cashpart ? '补码' : '付款码') : '零钱'
        const desc = id === 'mobile' ? dollars(Purse.digital(s)) : dollars(Purse.notes(s))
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
        p.fare ? '¥2 待扣' : slim ? '¥2' : '投币 / 扫码',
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
        27,
        p.hook && p.fare ? '推闸 ¥2' : '推闸',
        'tag'
      )
      friend(clerk, desk - 57, workerScale)
      walk(clerk, desk - 31, 'water')
    } else if (p.stage === 'wash') {
      spot(round(w * 0.75), top - 2, p.hook + ' · 已付 ¥2', 'road')
      hit(
        'palms',
        'view:pick:palms',
        '伸出双手',
        w * 0.23,
        desk + 57,
        slim ? 84 : 130,
        60,
        p.hands ? '' : '双手',
        'tag',
        15
      )
      hit('soap', ':hands:s', '按皂液', soap, desk - 49, slim ? 65 : 86, 123, '皂液', 'tag', -5)
      hit('wash', ':hands:w', '在水嘴下冲洗', bowl, desk - 31, slim ? 73 : 117, 103, '冲洗', 'tag', 7)
      hit('dry', ':hands:d', '移到暖风下烘干', wind, desk - 51, slim ? 69 : 135, 141, '烘手', 'tag', -5)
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
      const head = max(slim ? 72 : 42, valve - 127)
      const bottle = p.kind === 'refill',
        done = p.stage === 'served',
        own = s.items.cup
      const cm = counter + (slim ? 33 : 23),
        k = min(1.2, (w - right - 10) / 115)
      const source = bottle ? '保温壶' : own ? '随身杯' : '借杯'
      spot(
        tap,
        head + 15,
        (m.meter.delay >= 28 ? '临时水车' : '饮水点') + ' · ' + (bottle ? '¥2' : '免费'),
        'road'
      )
      m.digits = spot(tap, valve - 48, '', 'meter')
      const price = done ? round((s.t - p.at) / 60) : m.quote.minutes
      const other = round((left - 20) / 2)
      spot(other, slim ? 102 : head + 54, price + ' 分', 'tag')
      if (!slim) spot((right + w) / 2, counter - 102, '今日 ' + round(Hydration.intake(s)) + ' mL', 'tag')
      friend((right + w + 10) / 2, counter - 73, k)
      walk((right + w + 10) / 2, counter - 42, 'toilet')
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
        ]) {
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
        if (bottle || (s.flask && !s.flask.sips)) {
          const label = bottle ? '接杯水' : '续壶 ¥2'
          hit(
            'switch',
            ':walk:' + (bottle ? 'water' : 'refill'),
            label,
            other,
            slim ? 182 : head + 91,
            slim ? 63 : 91,
            42,
            label,
            'tag'
          )
        }
      } else {
        hit(
          'leave',
          ':leave',
          bottle ? '收壶，回街上' : own ? '收杯，回街上' : '洗净还杯，回街上',
          w * 0.86,
          cm,
          slim ? 87 : 120,
          90,
          bottle ? '收壶' : own ? '收杯' : '洗净还杯',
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
  function moveTarget(m, v) {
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
      case 'cup':
        if (p.ml && v.x < g.w * 0.22 && v.y > counter - 8 && p.kind === 'water') return 'drain'
        if (v.x > g.w * 0.76 && v.y > counter - 40) return 'serve'
        if (v.x < tap - g.gap * 2 || v.x > tap + g.gap * 2 || v.y < g.valve - 36 || v.y > counter + 34) return ''
        return v.x < tap ? 'cold' : 'warm'
      case 'rag':
        return p.spill && Math.abs(counter + 17 - v.y) < (slim ? 48 : 39) ? 'rag' : ''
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
  function release(m, v) {
    const { id } = v
    const aim = moveTarget(m, v)
    if (!aim) return ''
    if (id === 'bag') return 'waterpost:hook:' + aim
    if (id === 'paper' || id === 'mobile') return 'waterpost:fare:' + id
    if (id === 'cup')
      return aim === 'drain' ? 'waterpost:drain' : aim === 'serve' ? 'waterpost:serve' : 'waterpost:place:' + aim
    if (id === 'rag') return 'waterpost:wipe'
    if (id === 'palms') return 'waterpost:hands:' + v.route
    if (id === 'push') return 'waterpost:push'
    return ''
  }
  function mount(same, still, _clock, dispatch) {
    pause()
    const el = document.querySelector('.wp-play')
    if (!el) return
    const m = model
    const [back, front] = el.querySelectorAll('canvas')
    const line = el.querySelector('.wp-line')
    const controller = new AbortController(),
      signal = controller.signal
    const on = (target, type, handler) => target.addEventListener(type, handler, { signal })
    const reduced = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    let ctrl,
      last = 0,
      frame = 0,
      brush,
      size,
      clicker
    const time = () => (reduced ? 0 : performance.now() - birth)
    function words(text, error = false) {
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
      brush.ctx.clearRect(0, 0, m.g.w, m.g.h)
      A.foreground(brush, m, time())
      if (m.digits) {
        const b = m.preview || m.p
        const read =
          (b.spill ? '溢水 ' : b.warm > 0 ? R.temperature(m.s, b) + '℃　' : '') +
          b.ml +
          ' / ' +
          R.capacity(b) +
          ' mL'
        if (m.digits.textContent !== read) m.digits.textContent = read
      }
    }
    function cancel() {
      ctrl = null
      m.drag = m.preview = null
      for (const h of m.hit || []) h.a.classList.remove('wp-aim', 'wp-press')
      if (brush) paint()
    }
    function draw(force) {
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
    function amount() {
      const heldFor = max(0, performance.now() - ctrl.time - 230)
      return min(100 + R.capacity(m.p), 110 + round((heldFor * m.meter.pressure) / 5000) * 5)
    }
    function loop(now) {
      frame = 0
      if (!el.isConnected) return pause()
      if (document.hidden || !document.hasFocus()) cancel()
      else if (ctrl?.running || (!reduced && now - last > 84)) {
        if (ctrl?.running) m.preview = R.pour(m.p, amount())
        paint()
        last = now
      }
      if (!reduced || ctrl?.running) frame = requestAnimationFrame(loop)
    }
    const point = (e) => {
      const box = el.getBoundingClientRect()
      return { x: ((e.clientX - box.left) * m.g.w) / box.width, y: ((e.clientY - box.top) * m.g.h) / box.height }
    }
    function down(e) {
      const q = e.target.closest('button')
      if (!q || ctrl || !e.isPrimary || e.button !== 0) return
      e.preventDefault()
      clicker = q
      const id = q.dataset.prop
      const start = point(e)
      ctrl = {
        id,
        a: q,
        start,
        ...start,
        pointer: e.pointerId,
        route: '',
        time: performance.now(),
        running: q.dataset.valve === 'open',
      }
      q.setPointerCapture(e.pointerId)
      q.classList.add('wp-press')
      if (ctrl.running) {
        m.preview = R.pour(m.p, 110)
        paint()
        if (!frame) frame = requestAnimationFrame(loop)
      }
    }
    function moving(e) {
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
      if (!['cup', 'bag', 'palms', 'paper', 'mobile', 'rag', 'push'].includes(v.id)) return
      m.drag = v
      const aim = moveTarget(m, v)
      for (const h of m.hit) h.a.classList.toggle('wp-aim', h.id === aim)
      paint()
    }
    function up(e) {
      if (ctrl?.pointer !== e.pointerId) return
      moving(e)
      if (!ctrl) return
      const v = ctrl
      const command = v.running ? 'waterpost:pour:' + amount() : v.moved ? release(m, v) : v.a.dataset.go
      cancel()
      if (command) dispatch(command)
      else words('手松开了，东西还在原处。')
    }
    function keys(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.repeat || ctrl) return
      const hit = m.hit.find((q) => shortcuts[q.id] === e.key.toLowerCase())
      if (!hit) return
      e.preventDefault()
      clicker = hit.a
      hit.a.focus({ preventScroll: true })
      hit.a.click()
    }
    draw(true)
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
    on(window, 'keydown', keys)
    on(window, 'blur', cancel)
    on(window, 'pagehide', cancel)
    on(document, 'visibilitychange', cancel)
    on(document, 'freeze', cancel)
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
  globalThis.WaterpostRoom = Object.freeze({
    enter,
    view,
    mount,
    pause,
    after,
    reject,
    select,
    confirm: () => null,
  })
})()

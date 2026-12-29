;(() => {
  'use strict'
  const A = LaundryArt
  const { shops, labels, jobs, edges, cells, patterns, programs } = Laundry
  const talk = {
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
  const remote = { name: '劳务送洗 · 代收点', keeper: '值班员' }
  const park = { name: '南湾早班 · 洗护窗口', keeper: '陈师傅' }
  const shopAt = (s) => shops[s.loc] || (s.loc === 11 ? park : remote)
  const phases = { bag: '分色', load: '装筒', coin: '付费', wash: '洗涤', dry: '干衣', collect: '取件' }
  const quick = { probe: '探袖', coin: '付费', scrub: '擦洗', hang: '挂烘', stamp: '贴票' }
  const coord = (i) => '第' + (Math.floor(i / 4) + 1) + '行第' + ((i % 4) + 1) + '列'
  const toggled = (yes) => 'aria-pressed="' + yes + '"'
  const disabled = (yes) => (yes ? 'disabled' : '')
  const box = (name, body) => '<div class="lw-' + name + '">' + body + '</div>'
  const strips = (a, f) => a.map(f).join('')
  const buttons = (body) => box('buttons', body)
  const info = (body) => '<p class="lw-info" role="status">' + body + '</p>'
  const tag = (i) => '<b>' + i + '</b>'
  let page, sorted, picks, dial, measure, motion, entered, notice, line, index, seen, last, brush, reverse
  function enter() {
    page = 'counter'
    resetTools()
    line = index = 0
    entered = performance.now()
    notice = motion = last = null
    seen = false
  }
  function resetTools() {
    sorted = []
    picks = []
    dial = 0
    measure = ''
    brush = -1
    reverse = false
  }
  function speech(s) {
    const shop = shopAt(s)
    const closed = Laundry.gate(s)
    return (
      notice ||
      (closed
        ? ['门贴', closed]
        : [
            shop.keeper,
            talk[s.loc]?.[line] ||
              [
                '这里收劳务外套。量好衣长，拴上分色袋，回单别丢了。',
                '再摸摸口袋。上次有人把钥匙一起送走，跟我在这儿坐到天亮。',
                '夹子别在衣摆上。别学我，夹在饭票上，白跑了一趟食堂。',
                '夜里也收。最后一趟车叫早班还是末班？夜班表上两样都印着。',
              ][line],
          ])
    )
  }
  function scene(s, act, duty) {
    const shop = shops[s.loc]
    const closed = Laundry.gate(s)
    const hot = (key, desc) =>
      act('laundryview:' + key, '<span>' + desc + '</span>', 'lw-hot lw-at-' + key, 'aria-label="' + desc + '"')
    const spots =
      closed || duty
        ? ''
        : hot('duck', '捏捏小黄鸭') +
          hot('chat', '和店员聊聊') +
          hot('counter', shop ? '看看滚筒' : s.loc === 11 ? '看看风筒' : '看看周转柜') +
          (shop ? hot('book', '翻失物夹') : '')
    const stage = box(
      'stage' + (closed ? ' lw-shut' : ''),
      A.room(s, duty?.job === 'self' ? Laundry.machine(s, duty).fee : 0) +
        spots +
        '<div class="lw-shutter"><span>' +
        (closed ? (s.loc === 4 && W.forecast(s).washClosed ? '水 管 抢 修' : '今 日 歇 业') : shopAt(s).name) +
        '</span></div>'
    )
    const [who, text] = speech(s)
    const detail = duty
      ? ''
      : box(
          'speech',
          '<strong>' +
            who +
            '</strong><span aria-live="polite">' +
            text +
            '</span>' +
            (!closed ? act('laundryview:chat', '聊两句') : '')
        )
    return (
      stage +
      box(
        'clock',
        '<time>' +
          W.clock(s.t) +
          '</time><span>' +
          W.zones[s.loc][0] +
          '</span>' +
          (shop
            ? W.hm(shop.start * 60) + ' – ' + W.hm(shop.finish * 60)
            : s.loc === 11
              ? '快洗接件 06:30 – 08:10'
              : '全天代收')
      ) +
      detail
    )
  }
  const sample = (q) => (q.job === 'fold' ? A.blanket(q.number) : A.icon(q.job))
  function desk(s, act) {
    const list = Laundry.services(s)
    if (!list.length) return info('这件外套刚洗过，夹子上还留着道印。')
    const cards = strips(list, (r) => {
      const why = Laundry.serviceIssue(s, r)
      const sleeve = r.key === 'cuff'
      const expiry = sleeve && Commute.until(s)
      const body =
        A.icon(r.key) +
        '<span><b>' +
        r.name +
        '</b><small>' +
        r.condition +
        (sleeve ? '' : ' · ') +
        [r.wash, r.dry]
          .filter(Boolean)
          .map((k) => programs[k])
          .join('、') +
        '</small><small>' +
        (expiry
          ? '签到联有效至 ' + W.clock(expiry)
          : why || r.min + ' 分钟' + (r.queue ? ' · 含排队 ' + r.queue + ' 分钟' : '')) +
        '</small></span><strong>' +
        (r.fee ? '¥' + r.fee : '兑券') +
        '<small>' +
        (sleeve ? '取夹' : '取筐') +
        '</small></strong>'
      return act('laundry:use:' + r.key, body, 'lw-card', disabled(why))
    })
    return (
      box('cards', cards) +
      (shops[s.loc]
        ? info('潮帘、湿寝具和有味的垫布都收。取筐 1 分钟，装好再付。')
        : info(
            s.loc === 11
              ? '早班快洗，取夹 1 分钟。整件外套全天代收。'
              : '劳务合作店 · 只收外套。取筐 1 分钟，装好再付。'
          ))
    )
  }
  function board(s, act) {
    const done = jobs.map((key) => Laundry.paid(s, key)).filter(Boolean)
    return (
      box(
        'boards',
        strips(jobs, (key) => {
          const q = Laundry.ticket(s, key)
          const bill = Laundry.paid(s, key)
          const why = Laundry.issue(s, q)
          return box(
            'cardboard',
            sample(q) +
              '<div><strong>' +
              labels[key] +
              '</strong><b>' +
              q.name +
              '</b><small>' +
              q.guest +
              ' · 最快 ' +
              q.min +
              ' 分钟' +
              '</small></div>' +
              (bill
                ? tag('已交件 · ¥' + bill.amount / 100)
                : why
                  ? '<small>' + why + '</small>'
                  : act('laundry:take:' + key, '领件 · ¥' + q.wage, 'lw-main'))
          )
        })
      ) +
      info(
        '今日已交 ' +
          done.length +
          ' 件 · 应结 ¥' +
          done.reduce((n, b) => n + b.amount / 100, 0) +
          '。一次过检，每件另加 ¥2。'
      )
    )
  }
  function archive(s, act) {
    const tickets = new Map()
    for (const r of s.l.entries) {
      if (r.kind !== 'wage' || !/^laundry\/[24]\/\d+\/(iron|fold|sock)$/.test(r.id)) continue
      const [, loc, , job] = r.id.split('/')
      const q = Laundry.ticket({ ...s, t: r.at, loc: +loc }, job)
      tickets.set(q.lost, { ...q, at: r.at, shop: shops[loc] })
    }
    const list = [...tickets.values()]
    const record = list[index] || list[0]
    const pager = box(
      'pages',
      strips(list, (q, i) => act('laundryview:record:' + i, q.lost, '', toggled(q === record)))
    )
    return box(
      'archive',
      box(
        'paper',
        record
          ? sample(record) +
              tag(record.lost) +
              '<p>' +
              record.tale +
              '</p><small>' +
              record.guest +
              ' · ' +
              record.shop.name +
              ' · ' +
              W.when(record.at) +
              '</small>'
          : A.icon('duck') +
              tag('认领登记 · 第零页') +
              '<p>一只不会游泳的鸭子。认领人写了“洗衣机”。它刚上岸，嘴里吐的全是泡。</p><small>交件时从袋里翻到的零碎，记在后面。</small>'
      ) + pager
    )
  }
  function lobby(s, act) {
    const closed = Laundry.gate(s)
    const nav = shops[s.loc]
      ? box(
          'tabs',
          strips(
            [
              ['counter', '自助洗衣'],
              ['board', '逐件短工'],
              ['book', '失物夹'],
            ],
            ([key, title]) => act('laundryview:' + key, title, '', toggled(page === key))
          )
        )
      : ''
    return (
      nav + (page === 'book' ? archive(s, act) : closed ? '' : page === 'board' ? board(s, act) : desk(s, act))
    )
  }
  function clothesline(q, p, act) {
    const odd = q.swap.map((i) => patterns[i]).join('和')
    const row = strips(p.top, (n, i) => {
      const lower = p.bottom[i]
      const title = '第' + (i + 1) + '夹，上排' + patterns[n] + '，下排' + patterns[lower]
      return act(
        'laundry:clip:' + i,
        '<span>' +
          A.sock(n) +
          patterns[n] +
          '</span><b>夹</b><span class="lw-lower">' +
          A.sock(lower) +
          patterns[lower] +
          '</span>',
        'lw-pair',
        'aria-label="' + title + '"'
      )
    })
    const split = odd ? '客人要' + odd + '两两混搭，余下同花。' : '同花配一双。'
    return (
      info('横拉下绳，每格 1 分钟。对好再夹，每双 2 分钟。' + split) +
      box('line', row) +
      buttons(
        act('laundry:turn:l', '← 左拉', '', disabled(p.bottom.length < 2)) +
          tag(p.clips.length + ' / ' + q.top.length + ' 双') +
          act('laundry:turn:r', '右拉 →', '', disabled(p.bottom.length < 2))
      ) +
      box(
        'clips',
        strips(p.clips, ([n, k]) => '<span>' + A.sock(n) + A.sock(k) + '</span>')
      )
    )
  }
  function ironing(q, p, act) {
    const route = p.runs.flat()
    const at = route.at(-1)
    const grid = strips(cells, (i) => {
      const index = route.indexOf(i)
      const used = index !== -1
      const stud = q.studs.includes(i)
      const end = q.end === i
      const state = i === at ? '熨斗' : stud ? '绣扣' : used ? '已熨' : end ? '尾签' : '褶子'
      const trace = used
        ? strips(
            [route[index - 1], route[index + 1]].filter(Number.isInteger),
            (n) => '<i class="lw-path lw-' + { '-1': 'left', 1: 'right', '-4': 'up', 4: 'down' }[n - i] + '"></i>'
          )
        : ''
      const icon = i === at ? A.iron() : stud ? A.mark('button') : used ? '' : end ? tag('尾') : A.mark('wrinkle')
      const dx = ((last?.from % 4) - (i % 4)) * 100
      const dy = (Math.floor(last?.from / 4) - Math.floor(i / 4)) * 100
      const offset =
        i === at && last?.from !== undefined ? ' style="--lw-dx:' + dx + '%;--lw-dy:' + dy + '%"' : ''
      return act(
        i === at ? 'laundryview:lift' : 'laundry:press:' + i,
        trace + icon,
        'lw-tile' +
          (used ? ' lw-smooth' : '') +
          (i === at ? ' lw-here' : '') +
          (end ? ' lw-goal' : '') +
          (stud ? ' lw-stud' : ''),
        'aria-label="' + coord(i) + '，' + state + (i === at ? '，提起查看已熨路线' : '') + '" ' + offset
      )
    })
    return (
      info('沿横竖拖熨斗，或点落脚处。绕开扣子，每格只熨一遍，最后压“尾”。点熨斗可提起。') +
      box('grid lw-board' + (reverse ? ' lw-lift' : ''), grid) +
      box('meter', '已熨 ' + route.length + ' / ' + (16 - q.studs.length) + ' 格 · 每格 1 分钟')
    )
  }
  function folding(q, p, act) {
    const cloth = Laundry.quilt(p.folds)
    const grid = strips(cloth.layers, (stack, i) => {
      if (!stack.length) return '<span></span>'
      const faces = reverse ? [...stack].reverse() : stack
      const n = faces.at(-1)
      const j = q.print.findIndex((v) => v % 16 === n % 16)
      const flip = n ^ q.print[j]
      const hidden = faces
        .slice(0, -1)
        .map((v) => q.print.findIndex((k) => v % 16 === k % 16) + 1)
        .filter(Boolean)
      const cover = j < 0 ? A.mark('stitch') : A.blanket(q.number, j, flip) + tag(j + 1)
      const border = Object.entries({ l: -1, r: 1, u: -4, d: 4 })
        .filter(
          ([k, d]) => (k === 'l' && i % 4 === 0) || (k === 'r' && i % 4 === 3) || !cloth.layers[i + d]?.length
        )
        .map(([k]) => ' lw-rim-' + k)
        .join('')
      const under = hidden.length ? '<small>夹' + hidden.join('·') + '</small>' : ''
      const alt =
        coord(i) +
        (j < 0 ? '，素面' : '，角花' + (j + 1) + (flip & 16 ? '左右反向' : '') + (flip & 32 ? '上下反向' : '')) +
        (hidden.length ? '，夹着角花' + hidden.join('和') : '')
      return (
        '<span role="img" aria-label="' +
        alt +
        '" class="lw-fabric' +
        border +
        (last?.land?.includes(i) ? ' lw-roll' : '') +
        (j < 0 ? ' lw-blank' : '') +
        '">' +
        cover +
        under +
        '</span>'
      )
    })
    const control = (key, label) =>
      act(
        'laundry:fold:' + key,
        label,
        'lw-fold-' + key,
        disabled(reverse || (key === 'u' || key === 'd' ? !cloth.down : !cloth.across))
      )
    return (
      info('从布边向里划，或点箭头。叠成两排，露出 1、2 和 3、4，方向照样张。') +
      box(
        'sample',
        sample(q) +
          '<span>' +
          Laundry.motifs[q.number] +
          ' · 双面印花<br>' +
          (reverse
            ? '透光看底层'
            : p.folds.length
              ? '已翻 ' + p.folds.map((k) => edges[k]).join('、')
              : '每折 2 分钟') +
          '</span>' +
          (p.folds.length ? act('laundryview:lift', reverse ? '放回桌面' : '看底层', '', toggled(reverse)) : '')
      ) +
      box(
        'folding',
        control('u', '上 ↓') +
          control('l', '左 →') +
          box('grid lw-quilt' + (reverse ? ' lw-through' : ''), grid) +
          control('r', '← 右') +
          control('d', '↑ 下')
      )
    )
  }
  function work(s, act) {
    const order = s.laundryShift
    const q = Laundry.ticket(s, order.job)
    const p = Laundry.replay(order, q)
    const detail = box(
      'paper',
      sample(q) +
        tag(q.name) +
        '<p>' +
        q.guest +
        ' ' +
        q.request +
        '</p><small>应结 ¥' +
        q.wage +
        (p.rework ? ' · 返工' : ' · 一次过检另加 ¥2') +
        '</small>'
    )
    const remains = Laundry.closing(s) - s.t
    const clock =
      remains <= 20 * 60 ? '离打烊 ' + Math.floor(remains / 60) + ' 分钟' : '已忙 ' + p.elapsed + ' 分钟'
    const title = box('job', tag(labels[q.job]) + '<span>' + clock + '</span>')
    const result =
      box('bundle', q.job === 'fold' ? sample(q) : A.icon('collect')) +
      info(remains < 240 ? '只剩这几分钟，来不及包好结账了。' : '对上取衣号了，系根纸绳交件。') +
      buttons(act('laundry:finish', '包好交件 · 4 分钟', 'lw-main'))
    const bench = p.done ? result : { sock: clothesline, iron: ironing, fold: folding }[q.job](q, p, act)
    const undo =
      !p.done && (p.folds?.length || p.runs?.length > 1)
        ? act('laundry:undo', '退一步 · 1 分') + act('laundry:reset', '重新摊开')
        : ''
    const note = Workload.sensation(s)
    const tail = buttons(undo + act('laundry:quit', '交还布夹')) + (note ? info(note) : '')
    return [detail, title + bench + (p.error ? box('error', info(p.error)) : '') + tail]
  }
  function colorSort(s, m, act) {
    const ink = Laundry.dark({ ...s, t: s.laundryShift.at }, m.key)
    const items = strips(['靛蓝', '赤褐', '米白', '浅杏'], (_, i) => {
      const deep = ink.includes(i)
      const color = deep
        ? ['靛蓝', '赤褐'][ink.indexOf(i)]
        : ['米白', '浅杏'][i - [...ink].filter((k) => +k < i).length]
      return act(
        'laundryview:sort:' + i,
        '<i></i><span>' + color + '</span><small>' + (deep ? '深纹' : '浅纹') + '</small>',
        'lw-swatch lw-sw-' + color,
        toggled(sorted.includes(i))
      )
    })
    const choice = sorted.join('')
    const status =
      sorted.length !== 2
        ? '深网 ' + sorted.length + ' / 2'
        : choice === ink
          ? '深浅各两块，分好了。'
          : '浅纹压进了深网，点一下取出来。'
    return (
      info('从护布里挑出两块深纹，夹进深色网。余下的归浅色网。') +
      box('swatches', items) +
      box('sample', A.icon('bag') + tag(status)) +
      buttons(act('laundry:bag:' + choice, '分袋 · 2 分钟', 'lw-main', disabled(choice !== ink)))
    )
  }
  function nozzles(s, m, act) {
    const { marks, spray, left } = Laundry.prewash({ ...s, t: s.laundryShift.at }, m.key, picks)
    const grid = strips(cells, (i) => {
      const wet = spray.includes(i)
      const kind = picks.includes(i) ? 'spray' : left.includes(i) ? 'stain' : wet ? 'shimmer' : 'stitch'
      const state = picks.includes(i) ? '喷头' : left.includes(i) ? '污点' : wet ? '已覆盖' : '无污点'
      return act(
        'laundryview:spray:' + i,
        A.mark(kind) + (wet && marks.includes(i) ? tag('✓') : ''),
        'lw-tile' + (wet ? ' lw-smooth' : ''),
        toggled(picks.includes(i)) + ' aria-label="' + coord(i) + '，' + state + '"'
      )
    })
    const can = s.laundryShift.at + (m.min + 4) * 60 <= Laundry.closing(s)
    const offer =
      !left.length && !can
        ? '打烊前只够直接入筒。'
        : '喷头 ' + picks.length + ' / 3 · 还剩 ' + left.length + ' 处污点'
    const load =
      left.length || !can
        ? ''
        : act('laundry:load:' + picks.map((i) => i.toString(16)).join(''), '先喷再装 · 少付 ¥4', 'lw-main')
    return (
      info('每个喷头盖住本格和上下左右。点下放置，再点收回。自己喷净多用 4 分钟。') +
      box('grid lw-board', grid) +
      info(offer) +
      buttons(load + act('laundry:load', '直接装筒 · 2 分钟'))
    )
  }
  function tape(s, act) {
    const hem = Laundry.length(s)
    const rows = strips(['64', '66', '68', '70', '72', '74'], (n) => {
      const target = n === hem
      return act(
        'laundryview:tape:' + n,
        (target ? '<span>衣摆</span>' : '') + tag(n + ' cm'),
        'lw-tick' + (target ? ' lw-hem' : ''),
        toggled(measure === n)
      )
    })
    const note =
      measure === hem
        ? '夹子对齐衣摆，衣长 ' + hem + ' 厘米。'
        : !measure
          ? '照着衣摆，点软尺上的刻度夹取件夹。'
          : +measure > +hem
            ? '夹在衣摆下面了。'
            : '衣摆还在夹子下面。'
    return (
      info(note) +
      box(
        'tape',
        '<div class="lw-measuring" style="--lw-hem:' +
          (((+hem - 64) / 2) * 16.667 + 8.334) +
          '%">' +
          A.icon('uniform') +
          '</div>' +
          box('ruler', rows)
      ) +
      buttons(act('laundry:load:' + measure, '系签交件 · 2 分钟', 'lw-main', disabled(measure !== hem)))
    )
  }
  function drum(s, m, act) {
    const q = Laundry.balance({ ...s, t: s.laundryShift.at }, m.key, sorted)
    const choice = sorted.join('')
    const ready = q.fits.includes(choice)
    const slots = strips([0, 1, 2, 3, 4, 5], (i) => {
      const fixed = q.fixed === i
      const placed = sorted.includes(i)
      const label = fixed ? '锁定 ' + q.weight + ' 份' : placed ? '收回' : '放布'
      return act(
        'laundryview:slot:' + i,
        fixed ? tag('压' + q.weight) : placed ? A.icon(m.key) : tag('＋'),
        'lw-slot lw-slot-' + i,
        'aria-label="第' + (i + 1) + '槽，' + label + '" ' + toggled(placed) + ' ' + disabled(fixed)
      )
    })
    const tilt = (q.dy < 0 ? '上' : q.dy > 0 ? '下' : '') + (q.dx < 0 ? '左' : q.dx > 0 ? '右' : '')
    const pointer =
      '<span class="lw-needle" style="--lw-tilt:' + Math.atan2(q.dx * Math.sqrt(3), -q.dy) + 'rad"></span>'
    const gauge = box('dial' + (!tilt ? ' lw-level' : ''), tilt ? pointer : tag('平'))
    return (
      info('卡扣那格已压 ' + q.weight + ' 份。其余 ' + q.count + ' 份湿布分槽放，指针朝重的一边偏。') +
      box('drum', slots + gauge) +
      box(
        'meter',
        '未装 ' +
          (q.count - sorted.length) +
          ' 份 · ' +
          (ready ? '筒身平了，能锁门。' : tilt ? tilt + '边重，点布可收回。' : '还有布没装，试试分放在两侧。')
      ) +
      buttons(act('laundry:load:' + choice, '合上机门 · 2 分钟', 'lw-main', disabled(!ready)))
    )
  }
  function scrub(c, act) {
    const tools = strips(Laundry.tools, ([name, tool], i) =>
      act(
        'laundryview:brush:' + i,
        A.brush(i) + tag(tool) + '<small>' + name + '</small>',
        'lw-brush',
        toggled(brush === i) + ' ' + disabled(c.wiped.includes(i))
      )
    )
    const patches = strips([0, 1, 2, 3, 4, 5], (i) => {
      const k = c.marks.indexOf(i)
      const gone = c.wiped.includes(k)
      const label = k < 0 ? '' : gone ? '干净' : Laundry.tools[k][0]
      const mark = k < 0 ? A.mark('stitch') : gone ? A.mark('shimmer') : A.stain(k)
      return act(
        'laundry:scrub:' + brush + i,
        mark + '<small>' + label + '</small>',
        'lw-patch' + (gone ? ' lw-clean' : '') + (last?.wiped === i ? ' lw-wiped' : ''),
        'data-stain="' + i + '" ' + disabled(k < 0 || gone || brush < 0)
      )
    })
    return (
      info('拖工具到污点，或依次点工具和污点。纸屑要干着粘，之后再沾水。') +
      box('scrub', box('cuff', patches) + box('brushes', tools)) +
      box(
        'meter',
        (brush < 0 ? '台边' : Laundry.tools[brush][1]) + ' · 剩 ' + (3 - c.wiped.length) + ' 处，每处 1 分钟'
      )
    )
  }
  function clips(c, act) {
    const slots = strips([0, 1, 2, 3, 4], (i) => {
      const used = i === c.blocked
      const picked = sorted.includes(i)
      return act(
        'laundryview:peg:' + i,
        (used ? A.sock(7) : '<i></i>') + tag(i + 1),
        'lw-peg',
        toggled(picked) +
          ' ' +
          disabled(used) +
          ' aria-label="第' +
          (i + 1) +
          '夹，' +
          (used ? '有袜子' : picked ? '已挂' : '空着') +
          '"'
      )
    })
    const span = sorted.length === 2 ? sorted[1] - sorted[0] : 0
    const sleeve =
      '<div class="lw-drying" style="--lw-peg:' +
      Math.min(sorted[0] ?? 1, 4 - (span || c.width)) +
      ';--lw-gap:' +
      (span || c.width) +
      '">' +
      A.sleeve(c.side, false) +
      '</div>'
    return (
      info('袖宽 ' + c.width + ' 格。挑两只空夹抻开袖口，夹号相差 ' + c.width + '。') +
      box('hang', box('rope', slots) + sleeve) +
      box('meter', span ? '两夹相距 ' + span + ' 格' : '剩下那只袜子占着座，动不了。') +
      buttons(act('laundry:hang:' + sorted.join(''), '挂好开风 · 3 分钟', 'lw-main', disabled(span !== c.width)))
    )
  }
  function sleeve(m, act) {
    const c = m.sleeve
    const side = edges[c.side] + '袖'
    const detail = box(
      'paper',
      A.sleeve(c.side, m.stage !== 'stamp', c.number) +
        tag('南湾 · ' + c.number + ' 号') +
        '<p>' +
        m.condition +
        '</p><small>' +
        (m.paid ? '已付' : '报价') +
        ' ¥' +
        m.fee +
        ' · ' +
        m.min +
        ' 分钟</small>'
    )
    let panel
    if (m.stage === 'probe')
      panel =
        info('两只袖口里，哪边有油印？翻出来套在水槽上。') +
        box(
          'arms',
          strips(['l', 'r'], (k) =>
            act(
              'laundry:probe:' + k,
              A.sleeve(k, k === c.side) +
                tag('探' + edges[k] + '袖') +
                '<small>' +
                (k === c.side ? '有油印' : '干净') +
                '</small>',
              'lw-arm'
            )
          )
        ) +
        box('meter', '翻袖 1 分钟')
    else if (m.stage === 'coin')
      panel =
        box('sample', A.sleeve(c.side, true, c.number) + A.icon('coin')) +
        info(side + '口有纸屑、盐霜和油泥。' + c.number + ' 号机空着。') +
        buttons(act('laundry:coin', '付 ¥' + m.fee + ' · 投币', 'lw-main'))
    else if (m.stage === 'scrub') panel = scrub(c, act)
    else if (m.stage === 'hang') panel = clips(c, act)
    else
      panel =
        info('风停了。把和袖夹同号的小票贴到' + side + '上。') +
        box('stamp', A.sleeve(c.side, false, c.number)) +
        box(
          'stubs',
          strips(c.tags, (n) => act('laundry:stamp:' + n, tag(n + ' 号') + '<small>贴票</small>', 'lw-stub-key'))
        ) +
        box('meter', '贴票 1 分钟 · ' + W.clock(m.until) + ' 前现场签到有效')
    const cycle = box(
      'steps',
      strips(
        Object.keys(quick),
        (key) => '<span' + (key === m.stage ? ' aria-current="step"' : '') + '>' + quick[key] + '</span>'
      )
    )
    return [detail, cycle + panel + buttons(act('laundry:quit', m.paid ? '中止快洗' : '交还袖夹'))]
  }
  function equipment(s, m, act) {
    const remote = !shops[s.loc]
    const token = m.stage === 'coin'
    const taking = m.stage === 'collect'
    const loading = m.stage === 'load'
    const dry = m.stage === 'dry'
    const available = dry ? ['low', 'flat'] : ['heavy', 'fine', 'plain']
    const selected = available[dial % available.length]
    const desired = m[m.stage]
    const span = m.min - m.elapsed - 2
    const time = dry ? span : Math.floor(span * 0.56)
    const knob = buttons(
      act('laundryview:dial:l', '← 左旋') +
        '<strong>' +
        programs[selected] +
        '</strong>' +
        act('laundryview:dial:r', '右旋 →')
    )
    const go = act(
      'laundry:' + m.stage + ':' + selected,
      desired === selected ? '按下启动 · ' + time + ' 分钟' : '试按启动',
      'lw-main'
    )
    if (loading) return m.key === 'uniform' ? tape(s, act) : drum(s, m, act)
    const icon = taking ? A.icon('collect') : token ? A.icon('coin') : ''
    const gauge = desired
      ? act(
          'laundryview:dial:r',
          '<i></i>',
          'lw-knob',
          'aria-label="右旋程序盘，当前' +
            programs[selected] +
            '" style="--lw-angle:' +
            ((dial % available.length) * 360) / available.length +
            'deg"'
        )
      : ''
    const stage = box(
      'machine',
      A.machine(dry || taking, s.loc === 4, !token && !taking) + gauge + box('prop', icon)
    )
    if (token)
      return (
        stage +
        info(
          (remote ? '柜台核尺，撕下取件联。' : '取件号亮起来了。') +
            (m.queue ? '前头还要等 ' + m.queue + ' 分钟。' : '')
        ) +
        buttons(act('laundry:coin', m.fee ? '付 ¥' + m.fee + ' · 投币' : '把洗衣券塞进票口', 'lw-main'))
      )
    if (taking)
      return (
        stage +
        info('终了灯亮，门锁弹开。先摸摸压在最里面的角。') +
        buttons(act('laundry:collect', '领衣还筐 · 2 分钟', 'lw-main'))
      )
    return (
      stage +
      info((remote ? '回单上要打程序孔。' : '') + '洗护签写着“' + programs[desired] + '”。旋到对应档，按启动。') +
      knob +
      buttons(go)
    )
  }
  function service(s, act) {
    const order = s.laundryShift
    const m = Laundry.machine(s, order)
    if (m.sleeve) return sleeve(m, act)
    const cycle = strips(
      Object.keys(phases).filter((k) => k !== 'wash' || m.wash),
      (k) =>
        '<span' +
        (k === m.stage ? ' aria-current="step"' : '') +
        '>' +
        (k === 'load' && m.key === 'uniform' ? '夹尺' : phases[k]) +
        '</span>'
    )
    const receipt = box(
      'paper',
      A.icon(m.key) +
        tag(m.name) +
        '<p>' +
        [m.wash, m.dry]
          .filter(Boolean)
          .map((key) => programs[key])
          .join(' · ') +
        '</p><small>' +
        (m.paid ? '已付 ' : '报价 ') +
        (m.fee ? '¥' + m.fee : '洗衣券一张') +
        ' · ' +
        m.min +
        ' 分钟 · ' +
        W.when(order.at + m.min * 60) +
        ' 取件</small>'
    )
    const panel =
      m.stage === 'bag'
        ? colorSort(s, m, act)
        : m.stage === 'load' && m.wash === 'fine'
          ? nozzles(s, m, act)
          : equipment(s, m, act)
    return [receipt, box('steps', cycle) + panel + buttons(act('laundry:quit', m.paid ? '中止取回' : '还筐离开'))]
  }
  function view(s, ui) {
    const { act } = ui
    const duty = s.laundryShift
    const site = shopAt(s)
    const sceneBody = scene(s, act, duty)
    let body
    if (!duty) body = sceneBody + lobby(s, act)
    else {
      const [detail, station] = duty.job === 'self' ? service(s, act) : work(s, act)
      body = box('slip', sceneBody + detail) + box('station', station)
    }
    return [
      site.name,
      box('room' + (duty ? ' lw-duty' : '') + (s.loc === 4 ? ' lw-east' : s.loc === 11 ? ' lw-park' : ''), body),
    ]
  }
  function select(s, key, v) {
    if (key === 'lift') {
      reverse = !reverse
      motion = 'lift'
    }
    if (['counter', 'book', 'board'].includes(key)) {
      page = key
      motion = key
      notice = null
    }
    if (key === 'duck') {
      seen = !seen
      notice = [
        '橡皮鸭',
        seen ? '一捏，冒出最后一个泡。肚皮上用圆珠笔写着“请勿脱水”。' : '鸭子没响。后面那台烘干机替它叫了一声。',
      ]
      motion = 'duck'
    }
    if (key === 'chat') {
      line = (line + 1) % 4
      notice = null
      motion = 'chat'
    }
    if (key === 'record') {
      index = +v
      motion = 'record'
    }
    if (key === 'tape') {
      measure = v
      motion = 'tape'
    }
    if (key === 'brush') {
      brush = +v
      motion = key
    }
    if (['sort', 'spray', 'peg', 'slot'].includes(key)) {
      const choices = key === 'spray' ? picks : sorted
      const cap = key === 'spray' ? 3 : key === 'slot' ? Laundry.balance(s, s.laundryShift.key).count : 2
      if (choices.includes(+v)) choices.splice(choices.indexOf(+v), 1)
      else {
        if (choices.length === cap) choices.shift()
        choices.push(+v)
      }
      if (choices === sorted) choices.sort((a, b) => a - b)
      motion = key
    }
    if (key === 'dial') {
      dial = (dial + (v === 'l' ? 5 : 1)) % 6
      motion = 'dial'
    }
  }
  function confirm(s, a, b) {
    const self = s.laundryShift?.job === 'self'
    const machine = self && Laundry.machine(s, s.laundryShift)
    if (a === 'coin')
      return [
        '开机 · ' + machine.name,
        (machine.manual ? '含手工预洗。' : '') +
          '全程 ' +
          machine.min +
          ' 分钟，包含已用的 ' +
          machine.elapsed +
          ' 分钟。投入后中止不退。',
        machine.fee ? '支付 ¥' + machine.fee : '交出洗衣券',
      ]
    if (a === 'take') {
      const q = Laundry.ticket(s, b)
      return [
        '领件 · ' + q.name,
        '登记 5 分钟，包好交件 4 分钟，工钱 ¥' +
          q.wage +
          '，一次过检另加 ¥2。' +
          W.clock(Laundry.closing(s)) +
          ' 打烊。最快 ' +
          q.min +
          ' 分钟，交不出不结钱。',
        '领布夹',
      ]
    }
    if (a === 'quit')
      return [
        self ? (machine.sleeve ? '交还袖夹？' : '还筐离开？') : '交还布夹？',
        self
          ? (machine.paid
              ? '机器停转，取回原件。已付的' + (machine.fee ? ' ¥' + machine.fee : '洗衣券') + '不退。'
              : '取回衣物，还没有付款。') +
            (machine.sleeve ? '不贴签到联。' : '') +
            '用时 1 分钟。'
          : '交接 1 分钟。这件不结工钱。',
        '确认交还',
      ]
    if (a === 'reset') return ['重新摊开？', '重铺 3 分钟，算作返工。', '重新摊开']
    return null
  }
  function after(old, s, args, events) {
    const [cmd, a, v] = args
    if (cmd !== 'laundry') return
    motion = a
    last = {}
    notice = null
    resetTools()
    if (a === 'scrub') last.wiped = +v[1]
    const order = s.laundryShift
    if (order && order.job !== 'self') {
      const q = Laundry.ticket(s, order.job)
      const p = Laundry.replay(order, q)
      if (a === 'press') last.from = Laundry.replay(old.laundryShift, q).runs.flat().at(-1)
      if (a === 'fold') {
        const before = Laundry.quilt(p.folds.slice(0, -1)).layers
        const after = Laundry.quilt(p.folds).layers
        last.land = Laundry.cells.filter((i) => after[i].length > before[i].length)
      }
      if (p.error) motion = 'mistake'
      else if (p.done) motion = 'complete'
      else if (a === 'turn' || a === 'fold') motion = a + '-' + v[0]
    }
    if (!order) {
      if (!old.laundryShift) return
      const self = old.laundryShift.job === 'self'
      const q = !self && Laundry.ticket(old, old.laundryShift.job)
      const event = events.find(
        (e) =>
          e.title === '洗衣小票' ||
          (a === 'stamp' && e.title === Commute.quick(old).name) ||
          e.title === '放回洗衣筐' ||
          e.title === '交还布夹' ||
          e.title === '取件 · ' + q.name
      )
      if (event) notice = [a === 'finish' && q ? q.guest : event.title, event.text]
      page = self ? 'counter' : 'board'
    }
  }
  function drag(room, still) {
    const pad =
      room.querySelector('.lw-line, .lw-quilt, .lw-scrub') || room.querySelector('.lw-here')?.parentElement
    if (!pad) return
    const kind = pad.matches('.lw-line')
      ? 'turn'
      : pad.matches('.lw-quilt')
        ? 'fold'
        : pad.matches('.lw-scrub')
          ? 'scrub'
          : 'press'
    let start
    const dx = (e) => e.clientX - start.x
    const dy = (e) => e.clientY - start.y
    const target = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest('.lw-tile, .lw-patch')
    const turns = (x) =>
      Math.min(
        pad.childElementCount - 1,
        Math.max(1, Math.round(Math.abs(x) / pad.firstElementChild.offsetWidth))
      )
    const aim = (x, y) => (Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'l' : 'r') : y > 0 ? 'u' : 'd')
    const clear = () => {
      start?.tool?.classList.remove('lw-moving')
      pad.querySelector('.lw-over')?.classList.remove('lw-over')
      delete pad.dataset.edge
      start = null
      pad.style.removeProperty('--lw-drag')
      pad.style.removeProperty('--lw-ydrag')
    }
    pad.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary) return
      if (kind === 'press' && !e.target.closest('.lw-here')) return
      if (kind === 'fold' && !e.target.closest('.lw-fabric')) return
      const tool = e.target.closest('.lw-brush:not(:disabled)')
      if (kind === 'scrub' && !tool) return
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, tool }
    })
    pad.addEventListener('pointermove', (e) => {
      if (start?.id !== e.pointerId || Math.max(Math.abs(dx(e)), Math.abs(dy(e))) < 9) return
      pad.setPointerCapture(e.pointerId)
      if (kind === 'fold') {
        const edge = aim(dx(e), dy(e))
        if (!room.querySelector('.lw-fold-' + edge).disabled) pad.dataset.edge = edge
        else delete pad.dataset.edge
      }
      if (kind === 'scrub' || kind === 'press') {
        pad.querySelector('.lw-over')?.classList.remove('lw-over')
        target(e)?.classList.add('lw-over')
      }
      if (kind === 'scrub') {
        if (!still) {
          start.tool.classList.add('lw-moving')
          pad.style.setProperty('--lw-drag', dx(e) + 'px')
          pad.style.setProperty('--lw-ydrag', dy(e) + 'px')
        }
        return
      }
      if (!still && kind !== 'fold') {
        const shift = kind === 'press' || Math.abs(dx(e)) >= Math.abs(dy(e))
        const horizontal = kind === 'turn' || Math.abs(dx(e)) >= Math.abs(dy(e))
        const x = shift && horizontal ? dx(e) : 0
        const y = kind === 'press' && !horizontal ? dy(e) : 0
        const max = pad.clientWidth
        pad.style.setProperty('--lw-drag', Math.min(max, Math.max(-max, x)) + 'px')
        pad.style.setProperty('--lw-ydrag', Math.min(max, Math.max(-max, y)) + 'px')
      }
    })
    pad.addEventListener('pointercancel', clear)
    pad.addEventListener('pointerup', (e) => {
      if (start?.id !== e.pointerId) return
      const x = dx(e),
        y = dy(e)
      const horizontal = Math.abs(x) >= Math.abs(y)
      const tile = target(e)
      const tool = start.tool
      clear()
      if (Math.max(Math.abs(x), Math.abs(y)) < 18) return
      if (kind === 'press') {
        if (tile && pad.contains(tile) && !tile.matches('.lw-here')) tile.click()
        return
      }
      if (kind === 'scrub') {
        if (tile && pad.contains(tile)) {
          const n = tile.dataset.stain
          tool.click()
          document.querySelector('.lw-patch[data-stain="' + n + '"]')?.click()
        }
        return
      }
      if (kind === 'turn' && !horizontal) return
      const edge = kind === 'turn' ? (x > 0 ? 'r' : 'l') : aim(x, y)
      const button = room.querySelector('[data-go="laundry:' + kind + ':' + edge + '"]')
      if (kind === 'turn' && turns(x) > 1) button.dataset.go += turns(x)
      button.click()
    })
  }
  function trace(board) {
    const tiles = Array.from(board.querySelectorAll('.lw-tile'))
    const from = tiles.findIndex((t) => t.matches('.lw-here'))
    if (from < 0) return
    const clear = () => {
      for (const t of tiles) t.classList.remove('lw-glide', 'lw-collision')
    }
    const preview = (tile) => {
      clear()
      const to = tiles.indexOf(tile)
      if (to < 0 || to === from) return
      const horizontal = Math.floor(from / 4) === Math.floor(to / 4)
      if (!horizontal && to % 4 !== from % 4) return
      const stride = Math.sign(to - from) * (horizontal ? 1 : 4)
      for (let n = from + stride; ; n += stride) {
        const blocked = tiles[n].matches('.lw-stud, .lw-smooth')
        tiles[n].classList.add(blocked ? 'lw-collision' : 'lw-glide')
        if (blocked || n === to) break
      }
    }
    board.addEventListener('focusin', (e) => preview(e.target))
    board.addEventListener('focusout', clear)
    board.addEventListener('pointermove', (e) =>
      preview(document.elementFromPoint(e.clientX, e.clientY)?.closest('.lw-tile'))
    )
    board.addEventListener('pointerleave', clear)
    board.addEventListener('pointercancel', clear)
  }
  function arrows(room, e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key]
    if (!step || e.altKey || e.ctrlKey || e.metaKey) return
    const group = e.target.closest(
      '.lw-board, .lw-line, .lw-brushes, .lw-cuff, .lw-rope, .lw-drum, .lw-stubs, .lw-folding'
    )
    if (!group) return
    const buttons = [...group.querySelectorAll('button')]
    const current = buttons.indexOf(e.target)
    if (group.matches('.lw-folding')) {
      const key = { '-1': 'l', 1: 'r', '-4': 'u', 4: 'd' }[step]
      group.querySelector('.lw-fold-' + key)?.focus()
    } else if (group.matches('.lw-line')) {
      if (Math.abs(step) === 4) return
      room.querySelector('[data-go="laundry:turn:' + (step > 0 ? 'r' : 'l') + '"]')?.click()
    } else {
      const cols = group.matches('.lw-board') ? 4 : group.matches('.lw-cuff') ? 3 : buttons.length
      const stride = Math.abs(step) === 4 ? Math.sign(step) * cols : step
      let next = current + stride
      while (buttons[next]?.disabled) next += stride
      if (Math.abs(step) === 4 || Math.floor(current / cols) === Math.floor(next / cols)) buttons[next]?.focus()
    }
    e.preventDefault()
  }
  function mount(same, still) {
    const room = document.querySelector('.lw-room')
    if (!room) return
    const panel = room.closest('.scroll')
    const reduced = still || matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduced) {
      if (!same && !room.classList.contains('lw-duty')) room.classList.add('lw-arrive')
      if (motion) room.classList.add('lw-do-' + motion)
      if (same)
        for (const a of room.getAnimations({ subtree: true })) {
          if (a.effect.getTiming().iterations === Infinity) a.currentTime = performance.now() - entered
        }
    }
    drag(room, reduced)
    const board = room.querySelector('.lw-board')
    if (board) trace(board)
    room.addEventListener('keydown', (e) => arrows(room, e))
    const focus =
      motion === 'press'
        ? '.lw-here'
        : motion === 'brush'
          ? '.lw-patch:not(:disabled)'
          : motion === 'scrub'
            ? '.lw-brush:not(:disabled), .lw-peg:not(:disabled)'
            : ''
    if (focus)
      queueMicrotask(() => {
        if (room.isConnected && !room.closest('[inert]') && document.activeElement?.matches(':focus-visible'))
          room.querySelector(focus)?.focus({ preventScroll: true })
      })
    if (['collect', 'finish', 'quit', 'chat', 'duck', 'stamp'].includes(motion)) panel.scrollTop = 0
    if (
      ['take', 'use', 'bag', 'load', 'coin', 'wash', 'dry', 'complete', 'probe', 'scrub', 'hang'].includes(motion)
    )
      room.querySelector('.lw-station')?.scrollIntoView({ block: 'start' })
    motion = null
  }
  globalThis.LaundryRoom = Object.freeze({ enter, select, view, after, mount, confirm })
})()

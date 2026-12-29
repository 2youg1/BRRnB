;(() => {
  'use strict'
  const M = Workshop,
    A = WorkshopArt
  const talks = [
    '工单在夹子上，拿一张干一张。记得留出试车的工夫。',
    '昨天有人说车里有异响。我把广播关了，他说就是这个声。',
    '我这儿十号套筒比候鸟还准。冬天全飞走，开春从车底下钻出来。',
    '新来的把扭力扳手叫作“会说够了的扳手”。挺好，我也想要一把。',
    '扳手拿反了？别急，地球还在往这边转呢。',
    '午饭带了俩包子，给自己留了一个。另一个呢？也给自己留着。',
  ]
  const harbor = [
    '修船的台子正好空着。尾门也接，按这张价目表走。',
    '他们总说我修车快。见过船等潮水，才知道什么叫赶时间。',
    '吊车后面那条船首尾一样，开了一天才发现字朝岸上写反了。',
  ]
  const chatter = {
    bucket: [
      '桶在地上滚了半圈。空的。还真是红的。',
      '桶底写着“有异响先看我”。',
      '一张汽修发票掉出来。品名，异响消除器。数量，桶盖一只。',
    ],
    pump: ['气泵喘了两口气，表针稳住了。', '泵上贴着一张红纸，“打气可以，打听工资请去隔壁。”'],
    chess: ['棋盘上少了一匹黑马。一只汽水盖压着它的位置。', '汽水盖往前蹦了两格。有人拿它当炮使。'],
    brass: ['黄铜黑马比别的木棋重多了。往棋盘上一落，嗒。', '棋盒底下还压着个旧汽水盖，两面各画了只马耳朵。'],
    lift: ['液压杆抬高一截，车底下露出一排白色粉笔印。', '滴油盘里有一颗螺母。扳手架上也少了个十号。'],
  }
  const nightChatter = '老周的字条夹在扳手架上。早班按工单接车，八点我来。'
  const brass = (s) => s.faces?.[Faces.all.find((p) => p.parcel === '黄铜刻的黑马')?.id]?.[0]?.status === 'done'
  let page, chat, topic, count, speech, motion, slot, tool, opened, delta, pushed, kit
  function enter(s) {
    opened = performance.now()
    page = s.door || s.loc === 6 ? 'owner' : 'queue'
    chat = count = 0
    topic = ''
    tool = 'clip'
    pushed = false
    kit = false
    slot = ''
    speech = motion = delta = null
  }
  function talk(name, text, live = true) {
    return (
      '<div class="wk-talk"' +
      (live ? ' aria-live="polite"' : '') +
      '><b>' +
      name +
      '</b><span>' +
      text +
      '</span></div>'
    )
  }
  function scene(s, k, act, active) {
    const place = M.garage(s)
    const closed = !M.open(s) && !s.workshopShift && !speech
    const hot = (id, label) =>
      act('workshopview:' + id, '<span>' + label + '</span>', 'wk-hot wk-hot-' + id, 'aria-label="' + label + '"')
    const hand =
      active && !closed
        ? hot('pump', '碰气压表') +
          hot('bucket', '踢一脚红桶') +
          hot('lift', '看升降机') +
          hot('chat', s.loc === 0 && W.minute(s) < 480 ? '看早班条' : '问问师傅') +
          hot('chess', '看棋盘')
        : ''
    return (
      '<div class="wk-stage' +
      (closed ? ' wk-closed' : '') +
      '">' +
      A.room(s, k, brass(s)) +
      hand +
      '<div class="wk-shutter"><strong>' +
      place.name +
      '</strong><small>' +
      (closed ? '已落闸 · ' + place.hours : '进厂慢行') +
      '</small></div></div>'
    )
  }
  const clock = (s, extra = '') =>
    '<div class="wk-clock"><time>' +
    W.clock(s.t) +
    '</time><span>' +
    extra +
    '</span><span>' +
    M.garage(s).hours +
    '</span></div>'
  const main = (act, key, text, off = false) => act('workshop:' + key, text, 'wk-main', off ? 'disabled' : '')
  function queue(s, act, bills) {
    return (
      '<div class="wk-queue">' +
      M.ids
        .map((id, i) => {
          const q = M.ticket(s, id)
          const reason = M.issue(s, q)
          const bill = bills.find((b) => b.id === q.stamp)
          const bonus = M.again(s, q) ? ' · 返工单' : ' · 首验另 ¥3'
          const order =
            '<span class="wk-ticket-side">' +
            A.car(q.skin) +
            '<small>' +
            (bill ? '✓ 已交车' : q.guest) +
            '</small></span>' +
            '<span class="wk-order"><b>' +
            q.title +
            '<small>　' +
            q.car +
            '</small></b><span>“' +
            (bill ? q.reply : q.line) +
            '”</span>' +
            '<small>' +
            (bill
              ? '结算 ¥' + bill.amount / 100
              : reason || '约 ' + q.estimate + ' 分 · 交车 ¥' + q.wage + bonus) +
            '</small></span>'
          return act(
            'workshop:take:' + q.id,
            order,
            'wk-ticket' + (bill ? ' wk-billed' : ''),
            'aria-label="工单 ' +
              (i + 1) +
              '，' +
              q.car +
              '，' +
              q.title +
              '，' +
              (bill ? '已交车' : reason || '接单，工钱 ' + q.wage + ' 元' + bonus) +
              '"' +
              (reason ? ' disabled' : '')
          )
        })
        .join('') +
      '</div>'
    )
  }
  function records(s) {
    const bills = s.l.entries.filter((r) => r.kind === 'wage' && r.id.startsWith('workshop/'))
    const made = new Map()
    for (const b of bills) {
      const [, day, id] = b.id.split('/')
      const q = M.ticket({ ...s, t: (Number(day) - 1) * W.D }, id)
      if (q && b.label === '老周汽修 · ' + q.car) made.set(q.skin, { q, b })
    }
    const history = Array.from(made.values())
      .reverse()
      .map(
        ({ q, b }) =>
          '<div class="wk-stub">' +
          A.car(q.skin) +
          '<div><b>' +
          q.car +
          ' · ' +
          q.title +
          '</b><small>' +
          W.when(b.at) +
          '　¥' +
          b.amount / 100 +
          '</small><span>“' +
          q.reply +
          '”</span></div></div>'
      )
      .join('')
    return (
      '<div class="wk-log"><strong>旧单夹　' +
      made.size +
      ' 款车 · 共 ' +
      bills.length +
      ' 张</strong>' +
      (history ? '<div>' + history + '</div>' : '<p>夹子空着。老周拿一张过期的减价券试了试弹簧。</p>') +
      '</div>'
    )
  }
  function vehicle(s, act) {
    const place = M.garage(s)
    const reason = M.ownerIssue(s)
    const arrival = reason || (s.door >= 4 ? '尾门一推，锁扣又弹开了。' : '门扣有一道新磨痕。')
    return (
      '<section class="wk-visit"><div class="wk-stub">' +
      A.mine(s) +
      '<div><b>' +
      Garage.name(s) +
      ' · 尾门检修</b><span>' +
      arrival +
      '</span>' +
      '<small>验车免费 · 委托师傅整修 ¥' +
      place.price +
      ' · 全程 ' +
      place.total +
      ' 分钟</small></div></div>' +
      main(act, 'inspect', '交钥匙验车 · 5 分', !!reason) +
      '</section>'
    )
  }
  function lobby(s, act) {
    const place = M.garage(s)
    const bills = M.receipts(s)
    const active = M.open(s)
    const waiting = M.ids.map((id) => M.ticket(s, id)).find((q) => !bills.some((r) => r.id === q.stamp))
    const skin = speech?.skin ?? (page === 'owner' ? 16 : (waiting?.skin ?? 16))
    const speaker =
      speech?.name || (!active ? '门口告示' : s.loc === 0 && W.minute(s) < 480 ? '早班条' : place.shop)
    const text =
      speech?.text ||
      (!active
        ? '卷闸门上了锁，门边的接车牌写着 ' + place.hours + '。'
        : s.loc === 6
          ? harbor[chat % harbor.length]
          : W.minute(s) < 480
            ? nightChatter
            : talks[chat % talks.length])
    const tab = (key, title) => act('workshopview:' + key, title, '', 'aria-pressed="' + (page === key) + '"')
    const navigation =
      active && s.loc === 0
        ? '<div class="wk-tabs">' +
          tab('queue', '接单打工') +
          tab('owner', '修我的车') +
          tab('log', '旧单夹') +
          '<small>今日交车 ' +
          bills.length +
          ' 辆 · ¥' +
          bills.reduce((n, b) => n + b.amount, 0) / 100 +
          '</small></div>'
        : ''
    const panel = page === 'owner' ? vehicle(s, act) : page === 'log' ? records(s) : queue(s, act, bills)
    return (
      scene(s, skin, act, true) +
      clock(s, s.loc === 6 ? '港区维修' : '北岸工业园') +
      '<div class="wk-voice">' +
      talk(speaker, text) +
      (active ? act('workshopview:chat', s.loc === 0 && W.minute(s) < 480 ? '看字条' : '聊两句') : '') +
      '</div>' +
      navigation +
      (active ? panel : '')
    )
  }
  function service(s, act, p) {
    const place = M.garage(s)
    const quote = p.phase === 'quote',
      checked = p.phase === 'checked'
    const phase = quote ? 0 : checked ? 2 : 1
    const note = [
      p.door >= 4
        ? '锁舌蹭着下沿，推到底又弹回来了。合页得扶正，锁扣往里挪。'
        : '门扣边上有一线亮痕。现在还能关，合页该调了。要我动手吗？',
      pushed
        ? '听见了吧，就一声。别扳开关，握住把手往外拉一把。'
        : '合页扶正了，锁扣也上了白脂。门我留了条缝，你试试。',
      '咬住了吧？钥匙搁在回单上了。' +
        (s.loc === 6 ? '当心台阶，甲板有霜。' : '走的时候慢点，门口那桶我还没收。'),
    ][phase]
    const detail = [
      p.door >= 4 ? '尾门下沉，锁舌撞在槽外。' : '锁扣偏了，边上磨出一道亮线。',
      pushed
        ? '锁舌入槽，门边齐平。'
        : s.bed === 'removed'
          ? '门缝里露着一道空地板。'
          : '门缝里露着一角铺盖。师傅把沾油的手套摘了。',
      '试锁通过 · 等取车',
    ][phase]
    const totals = '共 ¥' + place.price + ' · 含验车 ' + place.total + ' 分钟'
    const progress =
      '<div class="wk-progress">' +
      ['扶正合页', '挪正锁扣', '补白脂']
        .map((name) => '<span>' + (quote ? '' : '✓ ') + name + '</span>')
        .join('') +
      '</div>'
    const art = A.tailgate(!quote && !checked && pushed ? 'pushed' : p.phase, {
      dock: s.loc === 6,
      owner: s,
      wear: p.door,
      bed: s.bed !== 'removed',
    })
    const gate =
      quote || checked
        ? '<div class="wk-tailgate">' + art + '</div>'
        : act(
            pushed ? 'workshop:verify' : 'workshopview:push',
            art + '<span>' + (pushed ? '握住把手往外拉 · 试锁 5 分' : '← 扶住右门，往里推合') + '</span>',
            'wk-tailgate ' + (pushed ? 'wk-pull' : 'wk-push')
          )
    const action = quote
      ? act('workshop:quit', '拿回钥匙') + main(act, 'authorize', '委托' + place.shop + ' · ¥' + place.price)
      : checked
        ? main(act, 'collect', '签收取车 · 5 分')
        : pushed
          ? ''
          : act('workshopview:watch', '回看整修')
    return (
      '<div class="wk-service">' +
      scene(s, 16, act, false) +
      clock(s, '已用 ' + (s.t - p.at) / 60 + ' 分钟') +
      '<div class="wk-voice">' +
      talk(place.shop, '“' + note + '”') +
      '</div><div class="wk-counter">' +
      gate +
      '<section class="wk-paper"><div><b>' +
      ['验车报价', '完工 · 待试锁', '验收回单'][phase] +
      '</b><span>' +
      (quote ? '未付款' : '✓ 已付款') +
      '</span></div>' +
      '<b>' +
      Garage.name(s) +
      ' · 尾门检修</b><p>' +
      detail +
      '</p>' +
      progress +
      '<small>' +
      totals +
      '</small><div class="wk-actions">' +
      action +
      '</div></section></div></div>'
    )
  }
  const calls = [
    {
      trade: '补胎师傅',
      start: '气才打进去，靠路牙的那只后胎又瘪了。',
      tool: '刷子蘸点肥皂水，气嘴根上立起一串小泡泡。',
      inspect: '接胎压表查漏',
      quote: '只剩 156 kPa。胎面倒好，气嘴老化漏气。换气嘴，照门框上的数补气。',
      work: ['拆旧气嘴', '压入新嘴', '充气保压'],
      fixed: '气嘴换了。气管拔掉了，你用表再量一遍。',
      verify: '表头扣紧气嘴',
      checked: '表针停在 230 kPa，过了几分钟也没往回走。',
    },
    {
      trade: '钣金师傅',
      start: '车一停就不响了。我在空厢里跺了一脚，底下有人回了一声。',
      tool: '把钢尺贴上去，尺背从压条底下穿了过去。',
      inspect: '抬起垫边量缝',
      quote: '弓起来六毫米。木板没坏，压条不能再用了。换直的，把两头重新紧固。',
      work: ['卸旧条', '压平板缝', '锁紧两端'],
      fixed: '新条贴着地板了。你试试往两头压，看中间还翘不翘。',
      verify: '交替按压两端',
      checked: '压左边，右边没翘。再踩一脚，车厢里只剩自己的脚步声。',
    },
    {
      trade: '汽车电工',
      start: '货笼已经卸光，磅房的小屏幕还算我捎着一袋米。',
      tool: '检修灯一照，插头上的卡爪缺了半截，里面还有绿锈。',
      inspect: '搭表读空载值',
      quote: '空着还报 18 公斤。线束是好的，旧接头进了水。重压接头，加一道密封。',
      work: ['拔旧接头', '重压端子', '扣紧防水套'],
      fixed: '接头卡住了。我把校验砝码放上了，你把它拿下来。',
      verify: '提起校验砝码',
      checked: '抬起 10 公斤砝码，显示从 10 kg 回到 0 kg，警示灯熄了。',
    },
  ]
  function roadside(s, act, p) {
    const done = !p
    const e = done ? speech.incident : M.roadside(s, p.key, p.at)
    const phase = done ? speech.phase : p.phase
    const item = calls[e.variant ?? 0]
    const paid = ['repaired', 'checked', 'collect'].includes(phase)
    const arrived = phase === 'arrived'
    const quote = phase === 'quote'
    const inspect = arrived || phase === 'repaired'
    const artwork = A.field(e.variant ?? 0, phase, kit)
    const note = done
      ? speech.text
      : arrived
        ? kit
          ? item.tool
          : item.start
        : quote
          ? item.quote
          : phase === 'checked'
            ? item.checked
            : item.fixed
    const source = done ? speech.name : arrived ? '车旁' : item.trade
    const button = inspect
      ? act(
          'workshop:' + (arrived ? 'inspect' : 'verify'),
          artwork + '<span>' + (arrived ? item.inspect : item.verify) + ' · 5 分</span>',
          'wk-tailgate wk-field'
        )
      : '<div class="wk-tailgate wk-field">' + artwork + '</div>'
    const head = done
      ? paid
        ? '签收回单'
        : '已撤单'
      : { arrived: '师傅到场', quote: '验车报价', repaired: '完工 · 等复检', checked: '复检通过' }[phase]
    const actions = done
      ? act('close', '收起回单', 'wk-main')
      : arrived
        ? act('workshop:quit', '收回钥匙') +
          (s.items.tool ? act('workshopview:kit', '用工具箱看看', '', 'aria-pressed="' + kit + '"') : '')
        : quote
          ? act('workshop:quit', '先不修') + main(act, 'authorize', '委托' + item.trade + ' · ¥' + e.price)
          : phase === 'repaired'
            ? act('workshopview:watch', '回看现场')
            : main(act, 'collect', '签收取车 · 5 分')
    const steps = item.work.map((part) => '<span>' + (paid ? '✓ ' : '') + part + '</span>').join('')
    return (
      '<div class="wk-service wk-road"><div class="wk-stage">' +
      A.road(s) +
      '</div>' +
      '<div class="wk-clock"><time>' +
      W.clock(s.t) +
      '</time><span>' +
      Garage.name(s) +
      '</span><span>' +
      W.zones[s.loc][0] +
      '</span></div><div class="wk-voice">' +
      talk(source, note) +
      '</div><div class="wk-counter">' +
      button +
      '<section class="wk-paper"><div><b>' +
      head +
      '</b><span>' +
      (paid ? '✓ 已付款' : '未付款') +
      '</span></div>' +
      '<b>' +
      e.title +
      '</b><p>' +
      e.remedy +
      '</p><div class="wk-progress">' +
      steps +
      '</div><small>工料共 ¥' +
      e.price +
      ' · 全程 ' +
      e.min +
      ' 分钟</small><div class="wk-actions">' +
      actions +
      '</div></section></div></div>'
    )
  }
  function choose(act, u, key, n, text, cls, off = false, label = '') {
    const marked = u.mark && u.mark[0] === key && u.mark[1] === n
    return act(
      'workshop:' + key + ':' + n,
      text,
      cls + (marked ? ' wk-mark' : '') + (slot === key + n ? ' wk-hit' : ''),
      (off ? 'disabled ' : '') + (label ? 'aria-label="' + label + '"' : '')
    )
  }
  const dim = (u) => !!u.fitted.length
  function grid(q, u, act) {
    const lamp = q.id === 'lamp'
    const parts = M.cells
      .map((cell, i) => {
        const wire = lamp && ['上', '右', '下', '左'].filter((_, bit) => u.tiles[i] & (1 << bit)).join('接')
        const label =
          cell +
          (lamp
            ? '瓷座，' + wire + (u.live[i] ? '，有电' : '，无电') + '，旋转'
            : '，' + (u.dents[i] ? '凹' : '平') + '，按吸盘')
        const source = lamp ? (u.input === i ? ' wk-input' : u.output === i ? ' wk-output' : '') : ''
        const icon = lamp ? A.wire(u.tiles[i], u.live[i]) : A.metal(u.dents[i], slot === 'press' + i)
        return choose(act, u, lamp ? 'turn' : 'press', i, icon, 'wk-cell' + source, dim(u), label)
      })
      .join('')
    return (
      '<div class="wk-grid ' +
      (lamp ? 'wk-wire' + (u.lit ? ' wk-lit' : '') : 'wk-metal') +
      '">' +
      parts +
      '</div>'
    )
  }
  function wheel(u, act) {
    const blocks = u.weights.reduce((n, b) => n + b, 0)
    const chips = M.directions
      .map((name, n) => {
        const off = dim(u) || (tool === 'clip' ? blocks === 5 : !u.weights[n])
        return choose(
          act,
          u,
          tool,
          n,
          '<b>' + ['→', '↘', '↙', '←', '↖', '↗'][n] + '</b><small>' + u.weights[n] * 5 + 'g</small>',
          'wk-weight wk-weight-' + n,
          off,
          name + '方，已夹 ' + u.weights[n] * 5 + ' 克，' + (tool === 'clip' ? '加一块' : '摘一块')
        )
      })
      .join('')
    const mode = (id, title) =>
      act('workshopview:' + id, title, '', 'aria-pressed="' + (tool === id) + '"' + (dim(u) ? ' disabled' : ''))
    return (
      '<div class="wk-wheel">' +
      A.balance(u) +
      chips +
      '</div><div class="wk-switch">' +
      mode('clip', '夹一块') +
      mode('pluck', '摘一块') +
      (blocks < 5 ? '<span class="wk-grab" aria-hidden="true">5 g</span>' : '') +
      '<small>盘中 ' +
      (5 - blocks) +
      ' 块</small></div>'
    )
  }
  function latch(u, act) {
    const nuts = u.loose
      .map((v, i) => {
        const name = i ? '右轨' : '左轨'
        const nut = choose(
          act,
          u,
          'nut',
          i,
          A.part('wheel', i, v) + (v ? '拧紧' : '松开') + name,
          'wk-nut',
          dim(u)
        )
        const slide = (j) =>
          choose(
            act,
            u,
            'rail',
            j,
            ['↖', '↘', '↗', '↙'][j],
            'wk-slide',
            dim(u) || !v || u.rails[i] === (j % 2 ? 3 : -3),
            M.slides[j]
          )
        return '<div>' + nut + '<div>' + slide(i * 2) + slide(i * 2 + 1) + '</div></div>'
      })
      .join('')
    return '<div class="wk-lock">' + A.latch(u) + '</div><div class="wk-nuts">' + nuts + '</div>'
  }
  function status(q, u) {
    if (u.error) return u.error
    if (u.mark) {
      const [key, n] = u.mark
      const what = {
        turn: M.cells[n] + '瓷座拧一格',
        press: '按' + M.cells[n],
        clip: '往' + M.directions[n] + '夹一块',
        pluck: '从' + M.directions[n] + '摘一块',
        nut: (u.loose?.[n] ? '拧紧' : '松开') + (n ? '右轨' : '左轨'),
        rail: M.slides[n],
      }
      return '粉笔圈 · ' + what[key]
    }
    if (u.fitted.length === q.parts.length) return '装复完毕，等试车。'
    if (u.fitted.length) return q.guide
    if (q.id === 'panel')
      return u.dents.some(Boolean)
        ? '灯纹断在' + M.cells.filter((_, i) => u.dents[i]).join('、') + '。'
        : '灯纹笔直。'
    if (q.id === 'lamp')
      return u.lit
        ? '试灯亮了。'
        : u.live.some(Boolean)
          ? M.check(q.id, u)
          : '电源在' + M.cells[u.input] + '，铜片还没接上。'
    if (q.id === 'wheel') {
      const x = u.x * 2 + u.y
      return x || u.y
        ? '偏重 · ' +
            (x < 0 ? '向左' : x > 0 ? '向右' : '') +
            (u.y < 0 ? '上' : u.y > 0 ? '下' : '') +
            '，离中心 ' +
            M.radius(u.x, u.y) +
            ' 格'
        : '红珠稳在十字心。'
    }
    const [a, b] = u.rails
    const find = (n, small, larger) => (n ? (n < 0 ? small : larger) + Math.abs(n) + ' 格 ' : '')
    return (
      (a || b ? '锁舌偏' + find(a - b, '左', '右') + find(a + b, '上', '下') + '。' : '锁舌已对中。') +
      (u.loose.some(Boolean) ? '螺母松着。' : '两侧已拧紧。')
    )
  }
  function tuning(q, u, act) {
    const g = q.gauge
    const options = g.ticks
      .map((tick, i) =>
        act(
          'workshop:dial:' + i,
          tick + '<small>' + g.unit + '</small>',
          'wk-notch',
          'aria-pressed="' + (u.dial === i) + '"' + (u.dial === i || dim(u) ? ' disabled' : '')
        )
      )
      .join('')
    return (
      '<div class="wk-instrument"><b>' +
      q.fastener +
      '</b><small>调档 1 分 · 装一件 1 分</small></div>' +
      '<div class="wk-tuning"><div class="wk-setting">' +
      A.assembly(q, u) +
      '</div><div><div class="wk-spec">铭牌 · ' +
      g.label +
      ' <b>' +
      g.ticks[g.set] +
      ' ' +
      g.unit +
      '</b></div><div class="wk-scale" role="group" aria-label="调' +
      q.fastener +
      '的档位">' +
      options +
      '</div></div></div>'
    )
  }
  function bench(q, u, act, fitting) {
    const apparatus = q.id === 'wheel' ? wheel(u, act) : q.id === 'latch' ? latch(u, act) : grid(q, u, act)
    const done = u.fitted.length === q.parts.length
    const on = !!u.fitted.length
    const help = act(
      'workshop:chalk',
      '请师傅画一笔 · 3 分',
      '',
      on || u.mark || !M.check(q.id, u) ? 'disabled' : ''
    )
    const reset = on
      ? act('workshop:unfit', '拆回台上 · 2 分')
      : act('workshop:reset', '复原 · 3 分', '', !u.adjusted ? 'disabled' : '')
    const parts = q.parts
      .map((part, i) => {
        const fitted = u.fitted.includes(i)
        return choose(
          act,
          u,
          'fit',
          i,
          A.part(q.id, i, fitted) + (fitted ? '✓ ' : '') + part,
          'wk-part',
          fitted || !u.adjusted || u.loose?.some(Boolean) || u.dial === null
        )
      })
      .join('')
    return (
      '<div class="wk-bench"><div class="wk-instrument"><b>' +
      q.kit +
      '</b><small>每次 2 分</small></div>' +
      apparatus +
      '<p class="wk-reading' +
      (u.error ? ' wk-error' : '') +
      '" role="status">' +
      status(q, u) +
      '</p>' +
      '<div class="wk-aux">' +
      help +
      reset +
      '</div></div><div class="wk-fit">' +
      tuning(q, u, act) +
      '<span>' +
      (u.dial === null ? '先照铭牌选档。' : '') +
      q.guide +
      '</span>' +
      (u.error && fitting
        ? '<p class="wk-fit-warning' + (u.dial !== q.gauge.set ? ' wk-bad-dial' : '') + '">' + u.error + '</p>'
        : '') +
      '<div class="wk-parts">' +
      parts +
      '</div>' +
      main(act, 'test', q.test + ' · 5 分', !done) +
      '</div>'
    )
  }
  function work(s, act, p) {
    const q = M.current(s),
      u = M.replay(p, q)
    const meter =
      '<div class="wk-pay"><span>' +
      q.car +
      '</span><b>工钱 ¥' +
      q.wage +
      (u.clean && !M.again(s, q) ? ' · 首验另 ¥3' : ' · 返工中') +
      '</b></div>'
    const quit =
      '<div class="wk-end"><span>' +
      (Workload.sensation(s) || '已忙 ' + u.minutes + ' 分钟') +
      '</span>' +
      act('workshop:quit', '交还工具') +
      '</div>'
    const stage = scene(s, q.skin, act, false) + clock(s, '19:00 落闸') + meter
    if (!u.diagnosed) {
      const found = u.examined.length === q.spots.length
      const read = q.spots
        .map(
          (name, i) =>
            '<div>' +
            A.sample(q, u, i) +
            '<b>' +
            name +
            '</b><span>' +
            (u.examined.includes(i) ? (i === q.fault ? q.faulty : q.normal) : '未测') +
            '</span></div>'
        )
        .join('')
      const spots = q.spots
        .map((name, i) =>
          choose(
            act,
            u,
            'probe',
            i,
            '<span>' + (u.examined.includes(i) ? (i === q.fault ? '！' : '✓') : '＋') + '</span>',
            'wk-point wk-point-' + i,
            u.examined.includes(i),
            q.instrument + '，' + name
          )
        )
        .join('')
      const art = A.inspect(q, u)
      const probe = found ? '' : '<span class="wk-probe" aria-hidden="true">' + A.tester(q.id) + '</span>'
      return (
        stage +
        '<div class="wk-voice">' +
        talk(q.guest, '“' + q.line + '”') +
        '</div><div class="wk-inspect">' +
        '<div class="wk-detector wk-detector-' +
        q.id +
        '">' +
        art +
        spots +
        '</div>' +
        '<div><div class="wk-instrument"><b>' +
        probe +
        q.instrument +
        '</b><small>每处 1 分</small></div><div class="wk-checks" role="status">' +
        read +
        '</div>' +
        main(
          act,
          'diagnose',
          found
            ? q.spots[q.fault] + ' · ' + q.detach + ' · 3 分'
            : u.examined.length
              ? '再测另一处，作个对照'
              : '先比对两处读数',
          !found
        ) +
        '</div></div>' +
        quit
      )
    }
    return (
      '<div class="wk-working"><div class="wk-jobhead">' +
      stage +
      '<div class="wk-manual"><b>' +
      q.spots[q.fault] +
      ' · ' +
      q.tool +
      '</b><p>' +
      q.intro +
      '</p><span>' +
      q.tip +
      '</span></div></div>' +
      bench(q, u, act, p.steps.at(-1)[0] === 'fit') +
      quit +
      '</div>'
    )
  }
  function view(s, { act }) {
    const p = s.workshopShift
    if (p?.id === 'roadside' || (!p && page === 'roadside'))
      return ['流动检修', '<div class="wk-room">' + roadside(s, act, p) + '</div>']
    const body = !p ? lobby(s, act) : p.id === 'owner' ? service(s, act, p) : work(s, act, p)
    return [M.garage(s).name, '<div class="wk-room">' + body + '</div>']
  }
  function select(s, a) {
    speech = null
    slot = ''
    if (a === 'clip' || a === 'pluck') tool = a
    if (a === 'push') {
      pushed = true
      motion = a
    }
    if (a === 'watch') motion = 'authorize'
    if (a === 'kit') {
      kit = !kit
      motion = 'kit'
    }
    if (['queue', 'owner', 'log'].includes(a)) {
      page = a
      motion = 'arrange'
    }
    if (a === 'chat') {
      chat++
      motion = 'wave'
    }
    if (a === 'chess' && brass(s)) a = 'brass'
    if (Object.hasOwn(chatter, a)) {
      count = topic === a ? count + 1 : 0
      topic = a
      speech = {
        name: { pump: '空压机', bucket: '红桶', lift: '升降机', chess: '棋盘', brass: '黑马' }[a],
        text: chatter[a][count % chatter[a].length],
      }
      motion = a
    }
  }
  function after(old, s, args, events) {
    if (args[0] !== 'workshop') return
    const [, a, b] = args,
      p = s.workshopShift
    motion = a
    pushed = false
    speech = null
    kit = false
    slot = a + (b ?? '')
    if (a === 'call' || old.workshopShift?.id === 'roadside') {
      if (!p && s.mode === 'city') {
        const order = old.workshopShift
        const last = events.find((e) => e.title.endsWith('流动检修单'))
        const incident = a === 'call' ? M.roadside(old, b) : M.roadside(old, order.key, order.at)
        page = 'roadside'
        speech = { name: last.title, text: last.text, phase: a, incident }
      }
      return
    }
    if (a === 'take' || a === 'reset') tool = 'clip'
    if (p) {
      if (p.id !== 'owner') {
        const u = M.replay(p, M.current(s))
        if (a === 'chalk' && ['clip', 'pluck'].includes(u.mark?.[0])) tool = u.mark[0]
        if (a === 'clip' || a === 'pluck' || a === 'rail') {
          const prev = M.replay(old.workshopShift, M.current(old))
          const point = (v) => {
            if (v.rails) return [9 * (v.rails[0] - v.rails[1]), 9 * (v.rails[0] + v.rails[1])]
            const scale = 57 / Math.max(5, M.radius(v.x, v.y))
            return [(v.x + v.y / 2) * scale, v.y * scale * 0.866]
          }
          const now = point(u)
          delta = point(prev).map((n, i) => n - now[i])
        }
        if (u.error && a !== 'chalk') motion = a === 'fit' ? 'slip' : 'fail'
      }
      return
    }
    const q = M.current(old)
    page = q ? 'queue' : 'owner'
    const last = events.find((e) => /^(交车 · |交还工位|撤下验车单|取回车钥匙)/.test(e.title))
    if (last)
      speech = {
        name: last.title,
        text: (q && a === 'test' && last.title.startsWith('交车') ? q.done : '') + last.text,
        skin: q?.skin ?? 16,
      }
  }
  function panelKeys(room) {
    const grid = room.querySelector('.wk-grid')
    if (!grid) return
    const cells = [...grid.querySelectorAll('button')]
    function shadow(index) {
      if (!grid.classList.contains('wk-metal')) return
      cells.forEach((el, i) =>
        el.classList.toggle(
          'wk-shadow',
          index >= 0 && Math.abs((i % 3) - (index % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(index / 3)) <= 1
        )
      )
    }
    cells.forEach((el, i) => {
      el.onpointerenter = () => {
        if (!el.disabled) shadow(i)
      }
      el.onpointerleave = () => shadow(-1)
      el.onfocus = () => shadow(i)
      el.onblur = () => shadow(-1)
      el.onkeydown = (e) => {
        const delta = { ArrowUp: -3, ArrowDown: 3, ArrowRight: 1, ArrowLeft: -1 }[e.key]
        if (!delta || e.altKey || e.metaKey || e.ctrlKey) return
        e.preventDefault()
        const to = i + delta
        if (cells[to] && Math.abs((to % 3) - (i % 3)) <= 1) cells[to].focus()
      }
    })
  }
  function manual(room) {
    const hook = room.querySelector('.wk-hook')
    const handle = hook || room.querySelector('.wk-grab, .wk-probe')
    if (!handle) return
    const probe = handle.matches('.wk-probe')
    handle.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      const ghost = hook ? null : handle.cloneNode(true)
      if (ghost) {
        ghost.classList.add('wk-drag')
        room.append(ghost)
      } else hook.classList.add('wk-dragging')
      let target
      function drag(event) {
        if (e.pointerId !== event.pointerId) return
        const x = event.clientX,
          y = event.clientY
        target?.classList.remove('wk-shadow')
        if (ghost) {
          ghost.style.left = x + 'px'
          ghost.style.top = y + 'px'
          target = document
            .elementFromPoint(x, y)
            ?.closest(probe ? '.wk-point:not(:disabled)' : '.wk-weight:not(:disabled)')
        } else {
          const dx = x - e.clientX,
            dy = y - e.clientY
          const i = dx < 0 ? (dy < 0 ? 0 : 3) : dy < 0 ? 2 : 1
          const next = room.querySelector('[data-go="workshop:rail:' + i + '"]:not(:disabled)')
          target = Math.min(Math.abs(dx), Math.abs(dy)) > 6 ? next : null
          hook.style.translate = target ? Math.sign(dx) * 8 + 'px ' + Math.sign(dy) * 8 + 'px' : ''
        }
        target?.classList.add('wk-shadow')
      }
      handle.setPointerCapture(e.pointerId)
      drag(e)
      handle.onpointermove = drag
      const end = (event) => {
        if (e.pointerId !== event.pointerId) return
        if (event.type === 'pointerup') drag(event)
        if (hook) {
          hook.style.translate = ''
          hook.classList.remove('wk-dragging')
        }
        ghost?.remove()
        target?.classList.remove('wk-shadow')
        handle.onpointermove = handle.onpointerup = handle.onlostpointercapture = handle.onpointercancel = null
        if (event.type === 'pointerup') target?.click()
      }
      handle.onpointerup = handle.onlostpointercapture = handle.onpointercancel = end
    }
  }
  function gateDrag(room) {
    const gate = room.querySelector('.wk-push')
    if (!gate) return
    const door = gate.querySelector('.wk-right-door')
    const lock = gate.querySelector('.wk-lock')
    gate.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return
      gate.setPointerCapture(e.pointerId)
      let travel = 0
      gate.onpointermove = (event) => {
        if (event.pointerId !== e.pointerId) return
        travel = e.clientX - event.clientX
        const move = Math.min(12, Math.max(0, travel / 3))
        door.style.scale = 0.83 + move / 71 + ' 1'
        lock.style.translate = -move + 'px 0'
      }
      const reset = (event) => {
        if (event.pointerId !== e.pointerId) return
        gate.onpointermove = gate.onpointerup = gate.onpointercancel = gate.onlostpointercapture = null
        door.style.scale = lock.style.translate = ''
        if (event.type === 'pointerup' && (travel < -5 || (travel > 5 && travel < 18))) {
          gate.onclick = (click) => {
            gate.onclick = null
            if (click.detail) click.stopPropagation()
          }
        }
      }
      gate.onpointerup = gate.onpointercancel = gate.onlostpointercapture = reset
    }
  }
  function focusNext(room, action) {
    const guide = {
      take: '.wk-point',
      probe: '.wk-inspect .wk-main:not(:disabled), .wk-point:not(:disabled)',
      diagnose: '.wk-bench button:not(:disabled)',
      chalk: '.wk-mark',
      dial: '.wk-part:not(:disabled),.wk-fit .wk-main:not(:disabled)',
      fit: '.wk-part:not(:disabled),.wk-fit .wk-main:not(:disabled)',
      inspect: '.wk-paper .wk-main',
      authorize: '.wk-push,button.wk-field',
      push: '.wk-pull',
      verify: '.wk-paper .wk-main',
      fail: '.wk-bench button:not(:disabled)',
      slip: room.querySelector('.wk-bad-dial') ? '.wk-notch:not(:disabled)' : '.wk-part:not(:disabled)',
    }
    const target = guide[action] && room.querySelector(guide[action])
    if (!target) return
    queueMicrotask(() => {
      if (!target.isConnected || target.closest('[inert]')) return
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: action === 'chalk' ? 'center' : 'nearest' })
      if (action === 'fail') room.querySelector('.wk-reading')?.scrollIntoView({ block: 'nearest' })
    })
  }
  function animateDelta(room) {
    if (!delta) return
    const sprite = room.querySelector('.wk-orb,.wk-hook')
    sprite?.animate([{ translate: delta[0] + 'px ' + delta[1] + 'px' }, { translate: '0 0' }], {
      duration: 255,
      easing: 'steps(7)',
    })
  }
  function mount(same, still) {
    const room = document.querySelector('.wk-room')
    if (!room) return
    panelKeys(room)
    manual(room)
    gateDrag(room)
    if (!still && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animateDelta(room)
      if (!same && !room.querySelector('.wk-working')) room.classList.add('wk-arrive')
      if (motion) room.classList.add('wk-do-' + motion)
      if (same)
        for (const a of room.getAnimations({ subtree: true })) {
          if (a.effect.getTiming().iterations === Infinity) a.currentTime = performance.now() - opened
        }
    }
    if (['take', 'diagnose', 'test', 'quit', 'authorize', 'inspect', 'verify', 'collect'].includes(motion)) {
      const scroller = room.closest('.scroll')
      if (scroller) scroller.scrollTop = 0
    }
    focusNext(room, motion)
    motion = delta = null
    slot = ''
  }
  function confirm(s, a, b) {
    const p = s.workshopShift
    if (a === 'call') {
      const e = M.roadside(s, b)
      return (
        e && [
          '联系流动师傅？',
          W.zones[s.loc][0] +
            ' · ' +
            e.title +
            '。等师傅 5 分钟，验车 5 分钟。整修含工料 ¥' +
            e.price +
            '，全程 ' +
            e.min +
            ' 分钟。报价后再决定。',
          '请师傅来',
        ]
      )
    }
    if (p?.id === 'roadside') {
      const e = M.roadside(s, p.key, p.at)
      if (a === 'authorize')
        return [
          e.remedy + '？',
          Garage.name(s) +
            ' · ' +
            W.zones[s.loc][0] +
            '。现在付 ¥' +
            e.price +
            '。现场整修 ' +
            (e.min - 20) +
            ' 分钟，复检和取车各 5 分钟。签单后不能撤回。',
          '支付 ¥' + e.price,
        ]
      if (a === 'quit') return ['撤下流动检修单？', '旧件留在车上，拿回钥匙用时 1 分钟，不收费。', '撤单']
      return null
    }
    const place = M.garage(s)
    if (a === 'take') {
      const q = M.ticket(s, b)
      if (!q) return null
      return [
        '接手' + q.car + '？',
        q.guest +
          '送来一辆车。上架 4 分钟，预计全程 ' +
          q.estimate +
          ' 分钟。验收后结 ¥' +
          q.wage +
          (M.again(s, q) ? '。这辆返过工，不再另发首验奖。' : '，首试通过另结 ¥3。') +
          '19:00 落闸，没交车不结钱。',
        '领工具',
      ]
    }
    if (a === 'inspect')
      return [
        '交钥匙验车？',
        place.name + '检查' + Garage.name(s) + '的尾门，免费验车 5 分钟。报价后由你决定是否委托整修。',
        '交钥匙',
      ]
    if (a === 'authorize')
      return [
        '委托' + place.shop + '修尾门？',
        Garage.name(s) +
          ' · ' +
          place.name +
          '现在收取 ¥' +
          place.price +
          '。整修 ' +
          (place.total - 15) +
          ' 分钟，试锁和取车各 5 分钟。签单后不能撤回。',
        '支付 ¥' + place.price,
      ]
    if (a === 'quit')
      return p?.id === 'owner'
        ? ['撤下验车单？', '不整修尾门，拿回钥匙用时 1 分钟。', '撤单']
        : ['交还工具？', '交接 1 分钟。没通过验收，这单没有工钱。', '收工']
    if (p && p.id !== 'owner' && a === 'test' && s.t + 300 > s.t - (s.t % W.D) + 19 * W.H)
      return ['马上落闸', '五分钟试车还没结束就得收工，这单不结钱。', '仍要试车']
    if (a === 'reset') return ['复原零件？', '拆回上架时的样子，用时 3 分钟。已记下的返工记录保留。', '复原']
    if (p && p.id !== 'owner' && s.t + M.duration(a) * 60 >= s.t - (s.t % W.D) + 19 * W.H && a !== 'test')
      return ['快落闸了', '做到十九点就得交工。没通过验收，这单没有工钱。', '继续']
    return null
  }
  globalThis.WorkshopRoom = Object.freeze({ enter, view, select, after, mount, confirm })
})()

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
  let current, motion, picked, tool, topic, count, message, kit, final, last, release, focus, actionAt, swing
  const command = (go) => (go.startsWith('@') ? 'workshopview:' + go.slice(1) : 'workshop:' + go)
  function enter() {
    Foreman.load()
    final = last = focus = swing = null
    motion = topic = picked = tool = message = ''
    count = 0
    kit = false
    actionAt = performance.now()
  }
  function select(s, a, b) {
    motion = a
    swing = null
    actionAt = performance.now()
    message = ''
    if (a === 'tool') tool = b
    if (a === 'ticket' || a === 'back') {
      picked = b ?? ''
      if (a === 'back' || picked === undefined) picked = ''
      final = null
      focus = picked ? 'take:' + picked : '@ticket:wheel'
    }
    if (a === 'kit') kit = !kit
    if (a === 'chess' && brass(s)) a = 'brass'
    count = topic === a ? count + 1 : 0
    topic = a
    if (Object.hasOwn(chatter, a)) message = chatter[a][count % chatter[a].length]
    if (a === 'tea') message = '搪瓷杯下藏着一颗十号套筒。茶叶都泡出六个角了。'
    if (a === 'chat') {
      const lines = s.loc === 6 ? harbor : talks
      message = lines[(count + 1) % lines.length]
    }
    if (a === 'tray') message = '磁铁吸住了退下来的螺丝。攒齐了再挪件。'
    if (a === 'log') {
      const logs = s.l.entries.filter((e) => e.kind === 'wage' && e.id.startsWith('workshop/')).reverse()
      const r = logs[count % logs.length]
      message = r
        ? '第 ' +
          W.day({ t: r.at }) +
          ' 天 ' +
          W.clock(r.at) +
          ' · ' +
          r.label +
          ' · 结清 ¥' +
          r.amount / 100 +
          '。'
        : '回单夹是空的。车主签收后，工钱和回单一块儿来。'
    }
    if (a === 'scale') message = '游标已经卡在这一档。'
    if (a === 'handle')
      message = current?.order ? '漆线没对上的那端还松着。' : '对准双三角的托点。升到白色记号，再打灯。'
  }
  function after(old, s, args, events) {
    if (args[0] !== 'workshop') return
    const [, a, b] = args
    actionAt = performance.now()
    last = a + (b?.split('.')[0] ?? '')
    motion = a
    const p = s.workshopShift
    picked = topic = message = ''
    kit = false
    if (!p) {
      const log = events.find((e) =>
        /^(交车 · |交还工位|撤下验车单|取回车钥匙|签收流动检修单|撤下流动检修单)/.test(e.title)
      )
      if (log)
        final = {
          title: log.title,
          text: log.text,
          skin: M.current(old)?.skin ?? 16,
          road: old.workshopShift?.id === 'roadside',
        }
      tool = ''
      focus = null
    } else {
      if (
        ['take', 'pad', 'lift', 'light', 'wipe', 'diagnose', 'part', 'seat', 'test', 'unfit', 'reset'].includes(a)
      )
        tool = ''
      const q = M.current(s)
      if (!q) return
      const u = M.replay(p, q)
      if (a === 'chalk' && u.mark) {
        const [op, i] = u.mark
        tool = M.toolFor(q, op, i)
        focus = op + ':' + i
      }
      if (a === 'probe' && u.examined.length === 2) tool = ''
      if (a === 'remove' && u.removed.length === q.strip.length) tool = ''
      if (a === 'test' && u.passed) focus = 'deliver'
      if (u.error) motion = 'slip'
    }
  }
  function shiftLine(q, u) {
    if (u.passed) return q.done + ' 钥匙交还给' + q.guest + '。'
    if (u.error) return u.error
    if (u.pad !== q.slot) return '车身下有两枚三角印，橡胶垫只托这块加强筋。'
    if (u.height !== q.height) return '支臂托稳了。立柱上两道白粉笔印，是今天的锁止高度。'
    if (!u.light) return '保险销入孔了。把检修灯挂在中间夹座。'
    if (!u.dry) return '轮拱还在往下淌泥水。用除冰布把测点擦干。'
    if (!u.diagnosed) {
      const lines = u.examined.map((i) => q.spots[i] + ' · ' + (q.fault === i ? q.faulty : q.normal))
      if (lines.length === 2) return lines.join('') + ' 用' + M.tools[q.opener] + '拆有毛病的那边。'
      return (lines[0] ?? '') + '用' + M.tools[q.tester] + q.instrument + '，两处对照。'
    }
    if (u.removed.length < q.strip.length)
      return {
        wheel: '用套筒交叉松四颗螺母。先松一颗，再松它对面的。',
        lamp: u.removed.length ? '起子先卸地线，再松压板。' : '保险还在，用绝缘钳拔下来再动地线。',
        panel: '用塑料撬片松开两侧饰条。别把板漆撬花了。',
        latch: '用套筒松开两侧压板，留着蓝油印找正。',
      }[q.id]
    if (u.part !== q.match) return '仓库送来三种' + q.spare + '，按旧件钢印挑一件。'
    if (u.seated) {
      if (u.fitted.length === q.parts.length) return q.parts.length + ' 处都复装了。' + q.test + '，听听动静。'
      const speed = q.gauge.ticks[u.dial]
      if (speed === undefined) return '看铭牌，调好' + q.fastener + '的刻度。'
      const name = q.id === 'panel' && !u.fitted.length ? '手套' : M.tools[q.finisher]
      return name + ' · ' + speed + ' ' + q.gauge.unit + '。' + q.guide
    }
    if (u.mark) return '白粉笔圈了个记号。' + (u.mark[0] === 'pluck' ? '用拔钳取下一块。' : q.tip)
    if (u.adjusted && !M.check(q.id, u))
      return q.id === 'panel' ? '灯纹接直了。拿起底板贴膜收尾。' : '看着顺了。把右手边那件装回去，再试车。'
    return q.id === 'latch' ? '扳手松两边，戴手套沿斜轨挪蓝印。对准黄框后锁紧。' : q.tip
  }
  function serviceLine(m) {
    const { p, shop, order: o, call } = m
    const owner = o.owner
    switch (p.phase) {
      case 'sight':
        return '门边夹了两张试纸。你指给我看，哪头蓝印浅？'
      case 'arrived':
        return kit ? call.tool : call.start + ' ' + call.inspect + '，我来测。'
      case 'review':
        return '尾门换垫、调合页和锁扣只收 ¥' + shop.price + '。哪行是复写纸蹭的？不放心我再核一遍。'
      case 'quote':
        if (o.extra >= 0) return '刚才串了行。这张核过了，尾门工料 ¥' + shop.price + '。你看清了再签。'
        return owner ? '隔垫磨薄了。换垫、调合页、对锁扣，工料合计 ¥' + shop.price + '。' : call.quote
      case 'opened':
        return '我拆下来了。你对一下旧件钢印，指给我看用哪件。'
      case 'installed':
        return '新件装上了。帮我照照哪边漆线还断着，我把它紧到位。'
      case 'repaired':
        return owner ? '合页扶正，锁扣也上了白脂。推右门，试试贴不贴。' : call.fixed
      case 'snag':
        return '门弹回来了。指一下哪头门封卷了边，我再返一下。'
      case 'pushed':
        return o.snag ? '卷边翻好了。现在回拉把手，看咬得紧不紧。' : '锁舌进槽。回拉把手，看咬得紧不紧。'
      case 'checked':
        return owner ? '拉不动，门缝也齐了。拿好钥匙。' : call.checked
    }
  }
  function model(s) {
    const p = s.workshopShift,
      q = M.current(s),
      u = q && M.replay(p, q)
    const order = p && !q ? M.order(s, p) : null
    const road = p?.id === 'roadside' || !!final?.road
    const incident = p && road ? M.roadside(s, p.key, p.at) : null
    const call = incident && {
      ...calls[incident.variant ?? 0],
      reading: ['230 kPa', '0 mm', '0 kg'][incident.variant ?? 0],
    }
    const chosen = u?.passed ? q : M.ticket(s, picked)
    const m = {
      s,
      own: A.fleet(s),
      p,
      q,
      u,
      road,
      order,
      incident,
      call,
      chosen,
      active: M.open(s),
      shop: M.garage(s),
      harbor: s.loc === 6,
      brass: brass(s),
      bills: M.receipts(s),
      weather: W.weather(s),
      final,
      kit,
      tool,
      topic,
      last,
    }
    const { shop, active } = m
    const name = q
      ? u.passed
        ? q.guest
        : q.guest + ' · ' + q.car
      : order
        ? (call?.trade ?? shop.shop)
        : chosen
          ? chosen.guest
          : (final?.title ?? (!active ? '落闸' : shop.shop))
    const text =
      message ||
      (u
        ? shiftLine(q, u)
        : order
          ? serviceLine(m)
          : final
            ? final.text
            : chosen
              ? M.issue(s, chosen) ||
                '“' +
                  chosen.line +
                  '” 约 ' +
                  chosen.estimate +
                  ' 分钟，验收 ¥' +
                  chosen.wage +
                  (M.again(s, chosen) ? '。' : '，首验另拿 ¥3。')
              : !active
                ? '卷闸门上了锁，门边的接车牌写着 ' + shop.hours + '。'
                : m.harbor
                  ? harbor[0]
                  : W.minute(s) < 480
                    ? nightChatter
                    : s.door
                      ? '自家车就把钥匙搁台上。想挣工钱，夹子上还有活。'
                      : '想挣工钱，翻翻夹子上的工单。接哪张，拿哪把钥匙。')
    return { ...m, name, text }
  }
  function view(s, { act }) {
    current = model(s)
    const { road, shop, p, q, name, text, weather, order } = current
    const title = road ? W.zones[s.loc][0] + ' · 流动检修' : shop.name
    const time = W.clock(s.t)
    const quit = q || ['quote', 'review', 'arrived', 'sight'].includes(p?.phase)
    const sky = weather.sky + ' ' + Math.round(weather.temp) + '℃'
    const ticker =
      '<div class="wk-clock"><b>' +
      title +
      '</b><time>' +
      time +
      '</time><span>' +
      sky +
      '</span><em>¥' +
      (s.l.cash / 100).toLocaleString('zh-CN') +
      '</em></div>'
    const end = quit ? act('workshop:quit', order ? '撤单' : '交工', 'wk-leave') : ''
    const line =
      '<div class="wk-speech" role="status"><b>' +
      htmlText(name) +
      '</b><span>' +
      htmlText(text) +
      '</span></div>'
    return [
      title,
      '<div class="wk-room"><canvas class="wk-view"></canvas><canvas class="wk-fx"></canvas><div class="wk-things"></div>' +
        ticker +
        end +
        line +
        '<div class="wk-tooltip" hidden></div></div>',
    ]
  }
  function value(s, a, b) {
    const q = M.current(s)
    return q && M.toolFor(q, a, Number(b)) ? b + '.' + tool : b
  }
  function paintFrame(p, fx, now, still, drag, hover) {
    const { m, w, h } = p
    const { ctx, rect, ellipse, halo, line } = fx
    const age = still ? 0 : (now - actionAt) / 1000
    const frame = Math.floor(age * 9)
    ctx.clearRect(0, 0, w, h)
    if (p.figure) {
      const { x, y, size } = p.figure
      const pose =
        m.p?.phase === 'review'
          ? 'sweat'
          : motion === 'tea'
            ? 'tea'
            : motion === 'bucket'
              ? 'shock'
              : motion === 'chess'
                ? 'wink'
                : motion === 'chat'
                  ? 'pitch'
                  : m.final
                    ? 'sold'
                    : m.chosen
                      ? 'bid'
                      : m.p?.phase === 'quote'
                        ? 'firm'
                        : m.p?.phase === 'checked'
                          ? 'calm'
                          : m.p
                            ? 'inspect'
                            : 'welcome'
      ctx.save()
      ctx.beginPath()
      const silhouette = [
        [7, 350],
        [8, 338],
        [30, 298],
        [49, 285],
        [99, 261],
        [131, 219],
        [135, 219],
        [128, 181],
        [109, 181],
        [98, 155],
        [100, 126],
        [108, 124],
        [94, 80],
        [96, 57],
        [119, 27],
        [140, 12],
        [206, 6],
        [237, 20],
        [253, 39],
        [258, 71],
        [252, 110],
        [264, 118],
        [265, 157],
        [250, 168],
        [249, 196],
        [271, 202],
        [307, 253],
        [332, 266],
        [355, 284],
        [355, 351],
        [349, 354],
        [8, 354],
      ]
      for (const [i, [u, v]] of silhouette.entries()) {
        const a = x + (u * size) / 362,
          b = y + (v * size) / 362
        if (!i) ctx.moveTo(a, b)
        else ctx.lineTo(a, b)
      }
      ctx.closePath()
      ctx.clip()
      Foreman.paint(ctx, x, y, size, Foreman.pose(pose, age))
      ctx.restore()
    }
    if (p.arm) {
      const { x, y, side, k, kind } = p.arm
      const swing = still ? 0 : age < 1.85 ? Math.round(Math.sin(frame * 1.5) * 5) : 0
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, w, p.ledge)
      ctx.clip()
      const sleeve = (u, v) => {
        ctx.save()
        ctx.translate(u, v)
        ctx.rotate(side === -1 ? -0.64 : 0.64)
        A.arm(fx, 0, 0, side, kind, Math.max(k, (p.ledge - v) / 101))
        ctx.restore()
      }
      const work = m.p.phase === 'opened' || m.p.phase === 'installed'
      if (work) {
        const pulling = m.p.phase === 'opened' ? 1 : -1
        const a = still ? 0.72 : Math.min(0.85, age / 1.42)
        const offset = pulling === 1 ? a : 1 - a
        const dx = x + side * offset * 47,
          dy = y + offset * 26
        A.sheet(fx, dx - 13, dy - 9, 25, 14, pulling === 1 ? '#83624d' : '#b5bab6')
        A.bolt(fx, dx, dy - 1, 5)
        sleeve(dx + swing, dy - swing)
      } else sleeve(x + swing, y - swing)
      ctx.restore()
    }
    if (p.steam) {
      const { x, y } = p.steam
      for (let i = 0; i < 3; i++) {
        const j = (frame + i * 9) % 27
        rect(x + Math.sin(j / 4) * 3, y - j, 2 + j / 6, 3, '#f7edd34e')
      }
    }
    if (m.weather.precip && !m.u?.diagnosed) {
      for (let i = 0; i < 37; i++) {
        const y = ((i * 43 + frame * 3) % Math.max(1, p.floor - 62)) + 58
        rect(w * 0.09 + ((i * 71 + frame) % Math.floor(0.47 * w)), y, 1, m.weather.temp > 1 ? 4 : 2, '#daf3ff8c')
      }
    }
    if (!still && swing && last && age < 0.7 && p.m.q && m.p.steps.length === swing.step) {
      const { x, y, op, hand } = swing
      const amount = Math.sin(Math.min(1, age / 0.62) * Math.PI)
      const flip = ['remove', 'pluck'].includes(op) ? -1 : 1
      const turn = motion === 'slip' ? -0.15 + amount * 0.42 : Math.min(1, age / 0.51) * 1.21
      const angle = flip * (-0.8 + turn)
      const scale = 1.18 + amount * 0.3
      ctx.save()
      ctx.globalAlpha = Math.min(1, (0.7 - age) * 8)
      const reach = ['socket', 'torque', 'driver'].includes(hand) ? 14 * scale : 6
      A.tool(fx, x - reach * Math.cos(angle), y - reach * Math.sin(angle), hand, scale, angle)
      if (motion === 'slip') {
        for (let i = -2; i < 2; i++) line(x + 14, y + 5 * i, x + 21 + amount * 7, y + i * 9, A.sun, 2)
      } else if (age > 0.33 && age < 0.49) halo(x, y, 29, '#ffdf8842')
      ctx.restore()
    }
    if (hover) {
      const { x, y, w: sw, h: sh } = hover
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const xx = x + a * sw * 0.46,
            yy = y + b * sh * 0.46
          line(xx, yy, xx - 5 * a, yy, A.white, 2)
          line(xx, yy, xx, yy - 5 * b, A.white, 2)
        }
    }
    if (drag?.moved) {
      const { x, y, start } = drag
      if (start.pick) {
        if (start.pick === 'torch') halo(x, y, 66, '#ffd67570')
        A.tool(fx, x, y, start.pick, 1.2, -0.53)
      } else if (start.source === 'rail') {
        ellipse(x, y, 10, 10, A.steel)
        ellipse(x, y, 6, 6, A.ice)
      } else {
        line(start.x, start.y, x, y, '#ffcd79b0', 2)
        ellipse(x, y, 7, 7, A.sun)
      }
    }
  }
  function pause() {
    release?.()
    release = null
  }
  function mount(same, quiet) {
    pause()
    const room = document.querySelector('.wk-room')
    if (!room) return
    const m = current
    const view = room.querySelector('.wk-view'),
      fxCanvas = room.querySelector('.wk-fx'),
      area = room.querySelector('.wk-things')
    const sub = room.querySelector('.wk-speech'),
      tip = room.querySelector('.wk-tooltip')
    const locked = !!room.closest('[inert]')
    const still = quiet || locked || matchMedia('(prefers-reduced-motion: reduce)').matches
    const abort = new AbortController(),
      opts = { signal: abort.signal }
    let p,
      fx,
      drag,
      hover,
      frame,
      prior = 0,
      blocked = false
    const find = (go) => p.hits.find((v) => v.go === go)
    const draw = () => paintFrame(p, fx, performance.now(), still, drag, hover)
    const ready = () => room.isConnected && !abort.signal.aborted
    const say = (text) => {
      const note = sub.querySelector('span')
      note.textContent = text
      sub.classList.toggle('wk-warn', text !== m.text)
    }
    function hoverOn(v) {
      hover = v
      tip.hidden = !v
      if (v) {
        tip.textContent = v.label
        const k = room.clientWidth / p.w
        tip.style.left =
          Math.max(5, Math.min(room.clientWidth - tip.offsetWidth - 5, v.x * k - tip.offsetWidth / 2)) + 'px'
        tip.style.top = Math.max(4, (v.y - v.h / 2) * k - tip.offsetHeight - 5) + 'px'
      }
      draw()
    }
    function paint() {
      if (!ready() || !view.clientWidth) return
      const remembered = document.activeElement?.detailKey
      drag = hover = null
      tip.hidden = true
      sub.querySelector('span').textContent = m.text
      p = globalThis.WorkshopBay.paint(view, m, sub)
      fx = CampPixel.create(fxCanvas, 142, p.w, p.h)
      area.replaceChildren()
      for (const v of p.hits) {
        const b = document.createElement('button')
        v.button = b
        b.detailKey = v.go
        b.type = 'button'
        b.className = 'wk-hit'
        b.setAttribute('aria-label', v.label)
        if (v.selected !== undefined) b.setAttribute('aria-pressed', String(v.selected))
        b.dataset.go = command(v.go)
        if (v.pick) b.dataset.tool = v.pick
        if (v.object) b.classList.add('wk-point')
        if (v.source) b.dataset.drag = v.source
        const left = Math.max(0, v.x - v.w / 2),
          top = Math.max(0, v.y - v.h / 2)
        Object.assign(b.style, {
          left: (100 * left) / p.w + '%',
          top: (100 * top) / p.h + '%',
          width: (100 * (Math.min(p.w, v.x + v.w / 2) - left)) / p.w + '%',
          height: (100 * (Math.min(p.h, v.y + v.h / 2) - top)) / p.h + '%',
        })
        area.append(b)
      }
      if (remembered) find(remembered)?.button.focus({ preventScroll: true })
      draw()
    }
    function loop(t) {
      if (!ready() || still) return
      if (!document.hidden && t - prior > 89) {
        prior = t
        draw()
      }
      frame = requestAnimationFrame(loop)
    }
    function stop() {
      if (drag) blocked = true
      drag = null
      hoverOn(null)
    }
    function at(e) {
      return find(e.target.closest('button')?.detailKey)
    }
    function position(e) {
      const r = area.getBoundingClientRect()
      return { x: ((e.clientX - r.x) * p.w) / r.width, y: ((e.clientY - r.y) * p.h) / r.height }
    }
    function over(x, y) {
      return p.hits
        .filter((v) => Math.abs(v.x - x) < v.w / 2 + 3 && Math.abs(v.y - y) < v.h / 2 + 3)
        .sort((a, b) => Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y))[0]
    }
    function accept(v, chosen = tool) {
      if (!v) return false
      const [act, b] = v.go.split(':')
      const req = m.q && v.object ? M.toolFor(m.q, act, Number(b)) : ''
      if (m.order) {
        const { slot, size, extra } = m.order
        const checks = {
          trace: [slot, '这头印得很实，看看另一头。'],
          strike: [extra, '这项确实要用。对一对车型栏和复写印。'],
          install: [size, '这件和旧件的尺寸不一样。比比钢印。'],
          secure: [slot, '这边漆线已连上了，看看另一边。'],
          correct: [1 - slot, '这边贴得紧，你再看看另一头。'],
        }
        const check = checks[act]
        if (check && b !== 'shop' && Number(b) !== check[0]) {
          say(check[1])
          return false
        }
      }
      if (req && req !== chosen) {
        say((chosen ? M.tools[chosen] + '不合用。' : '手里没工具。') + m.text)
        if (!still)
          v.button.animate([{ translate: '-3px 0' }, { translate: '4px 0' }, { translate: '0' }], {
            duration: 195,
          })
        return false
      }
      if (req) {
        tool = chosen
        swing = { x: v.x, y: v.y, op: act, hand: chosen, step: m.p.steps.length + 1 }
      }
      if (act === 'chalk' && !M.hint(m.q.id, m.u)) {
        say('师傅放下粉笔。“不用我画了，装回去试试。”')
        return false
      }
      if (act === 'inspect' && !m.p && M.ownerIssue(m.s)) {
        say(M.ownerIssue(m.s))
        return false
      }
      if (act === 'take' && M.issue(m.s, m.chosen)) {
        say(M.issue(m.s, m.chosen))
        return false
      }
      if (act === 'reset' && !m.u.adjusted) {
        say('还没动过，零件都在原来的位置。')
        return false
      }
      if (act === 'seat' && (!m.u.adjusted || m.u.loose?.some(Boolean))) {
        say(m.u.loose?.some(Boolean) ? '滑轨螺母还没锁紧。' : '还没调过，先看看测点。')
        return false
      }
      if (act === 'fit' && m.u.dial === null) {
        say('刻度还没有卡上。对照铭牌调好工具。')
        return false
      }
      if (act === 'rail' && !m.u.loose[Number(b) >> 1]) {
        say('螺母没松开。轨道卡着不动。')
        return false
      }
      if (act === 'clip' && m.u.weights.reduce((t, n) => t + n, 0) === 5) {
        say('钳子里没铅块了。用拔钳卸一块。')
        return false
      }
      return true
    }
    paint()
    if (!p) return
    if (!still) {
      frame = requestAnimationFrame(loop)
      if (
        !same ||
        ['take', 'diagnose', 'part', 'seat', 'unfit', 'inspect', 'ticket', 'deliver', 'lift'].includes(motion)
      ) {
        const anim = [
          { scale: '1.028', filter: 'brightness(.73)' },
          { scale: '1', filter: 'brightness(1)' },
        ]
        for (const canvas of [view, fxCanvas]) canvas.animate(anim, { duration: 234, easing: 'steps(7,end)' })
      }
    }
    let width = room.clientWidth,
      height = room.clientHeight
    const observer = new ResizeObserver(() => {
      if (width === room.clientWidth && height === room.clientHeight) return
      width = room.clientWidth
      height = room.clientHeight
      paint()
    })
    observer.observe(room)
    const district = CampPixel.image(m.s.loc)
    if (!district.complete) district.addEventListener('load', paint, { ...opts, once: true })
    Foreman.load().then(() => {
      if (ready()) draw()
    })
    if (document.fonts.status === 'loading') document.fonts.ready.then(paint)
    release = () => {
      abort.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
    if (locked) return
    if (focus) {
      const target = focus
      focus = null
      queueMicrotask(() => {
        if (ready()) find(target)?.button.focus({ preventScroll: true })
      })
    }
    window.addEventListener('blur', stop, opts)
    document.addEventListener('visibilitychange', stop, opts)
    area.addEventListener('focusin', (e) => {
      if (e.target.matches(':focus-visible')) hoverOn(at(e))
    })
    area.addEventListener('focusout', () => hoverOn(null))
    area.addEventListener('pointerleave', () => {
      if (!drag) hoverOn(null)
    })
    area.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag || !e.isPrimary) return
      blocked = false
      const start = at(e)
      if (!start) return
      const pos = position(e)
      drag = { start, id: e.pointerId, pos, ...pos }
      start.button.setPointerCapture(e.pointerId)
      hoverOn(start)
    })
    area.addEventListener('pointermove', (e) => {
      if (!drag) {
        const v = at(e)
        if (v !== hover) hoverOn(v)
        return
      }
      if (e.pointerId !== drag.id) return
      const { x, y } = position(e)
      if (Math.hypot(x - drag.pos.x, y - drag.pos.y) > 6) drag.moved = true
      drag.x = x
      drag.y = y
      hoverOn(over(x, y))
    })
    area.addEventListener('pointercancel', () => {
      blocked = true
      stop()
    })
    area.addEventListener('pointerup', (e) => {
      if (!drag || e.pointerId !== drag.id) return
      const { x, y } = position(e)
      const { start, pos, moved } = drag
      const dx = x - pos.x,
        dy = y - pos.y
      const distance = Math.hypot(dx, dy)
      stop()
      if (!moved && distance < 7) {
        blocked = false
        return
      }
      blocked = true
      if (x < 0 || y < 0 || x >= p.w || y >= p.h) return
      const to = over(x, y)
      let v
      if (start.pick && to?.object) {
        if (
          ['clip', 'pluck'].includes(start.pick) &&
          /^(clip|pluck):/.test(to.go) &&
          !to.go.startsWith(start.pick)
        ) {
          start.button.click()
          document
            .querySelector('.wk-things [data-go="workshop:' + start.pick + ':' + to.go.split(':')[1] + '"]')
            ?.click()
          return
        }
        v = to
      } else if (start.source === 'rail' && distance > 12)
        v = find('rail:' + ((dx * dy < 0 ? 2 : 0) + Number(dy > 0)))
      else if (start.source === 'push' && dx < -13 && Math.abs(dx) > Math.abs(dy)) v = start
      else if (start.source === 'verify' && (m.road ? distance > 12 : dx > 13 && Math.abs(dx) > Math.abs(dy)))
        v = start
      else if (start.source === 'part' && y < p.ledge && Math.abs(x - p.w / 2) < p.w * 0.4) v = start
      else if (start.source === 'seat' && y < p.ledge && Math.abs(x - p.w / 2) < p.w * 0.25) v = start
      else if (start.source && to?.go.startsWith(start.source + ':')) v = to
      else if (start.object && !start.source && to === start && distance > 6) v = start
      else if (/^(remove|fit|turn|nut|press):/.test(start.go) && distance < 86 && y < p.ledge) {
        if (start.go.startsWith('press:') ? dy < -8 : Math.abs(dx) > 10) v = start
      } else if (start.notch !== undefined && to?.notch !== undefined) v = to
      if (v && accept(v, start.pick || tool)) {
        v.button.focus({ preventScroll: true })
        v.button.click()
      }
    })
    area.addEventListener('click', (e) => {
      if ((blocked && e.detail) || !accept(at(e))) {
        e.preventDefault()
        e.stopPropagation()
      }
      blocked = false
    })
    area.addEventListener('keydown', (e) => {
      const a = at(e)
      if (!a || e.ctrlKey || e.altKey || e.metaKey) return
      if (e.repeat && [' ', 'Enter'].includes(e.key)) e.preventDefault()
      const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
      if (!Object.hasOwn(arrows, e.key)) return
      e.preventDefault()
      const [dx, dy] = arrows[e.key]
      const score = (b) => {
        const along = (b.x - a.x) * dx + (b.y - a.y) * dy,
          cross = Math.abs((b.y - a.y) * dx - (b.x - a.x) * dy)
        return along > 4 ? along + cross * 3 : Infinity
      }
      const next = p.hits.filter((v) => Number.isFinite(score(v))).sort((b, c) => score(b) - score(c))[0]
      next?.button.focus({ preventScroll: true })
    })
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
          '送来一辆车。接车 1 分钟，预计全程 ' +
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
    if (
      p &&
      p.id !== 'owner' &&
      a !== 'deliver' &&
      s.t + M.duration(a) * 60 >= s.t - (s.t % W.D) + 19 * W.H &&
      a !== 'test'
    )
      return ['快落闸了', '做到十九点就得交工。没通过验收，这单没有工钱。', '继续']
    return null
  }
  globalThis.WorkshopRoom = Object.freeze({ enter, view, select, after, mount, confirm, value, pause })
})()

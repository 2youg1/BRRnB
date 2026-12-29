;(() => {
  'use strict'
  const F = Forecourt,
    A = ForecourtArt
  const block = (cls, body, attr = '') => '<div class="fc-' + cls + '" ' + attr + '>' + body + '</div>'
  const txt = (p, n = p.goal) => F.volume(n, p.v)
  const cost = (p, n) => (p.swap ? 0 : Energy.priceOf(p.v, n))
  const hand = (p) => (p.v.ev ? '送电' : '加油')
  const side = (p) => p.side + '侧 · ' + F.labels[p.nozzle]
  const goal = (p) =>
    p.heat ? '接桩预热' : p.swap ? '分拣抵工' : p.route ? '出车联' : p.mode === 'meter' ? '按预算' : '定量'
  const visit = (p) =>
    p.route?.energy.stops > 1 ? '联供 ' + (p.visit + 1) + ' / ' + p.route.energy.stops + ' · ' : ''
  const serial = (p) => '机号 ' + p.serial
  const volume = (p, n) => Number(n / 1000).toFixed(3) + ' ' + p.v.unit
  const grade = (p) => F.pressure(p, F.limit(p))
  const arrival = (s, p) => (p.route ? W.zones[s.forecourtShift.to][0] : '')
  const booking = (s, p) =>
    p.service === 'load'
      ? s.job.cost
      : p.service === 'freight'
        ? (s.forecourtShift.booking?.q.base ?? Vendor.offer(s, 'freight').q.base)
        : 0
  const fallback = (p) =>
    p.heat ? '只预热，不往电池里充电。' : p.swap ? '抵工券不找现。' : '按表实收，零头向上收整元。'
  let scene, speech, gear, credit, ticks, action, inspect, abort
  function pause() {
    abort?.()
    abort = null
    ticks = 0
  }
  function enter() {
    pause()
    speech = ''
    gear = 0
    credit = null
    action = 'arrive'
    inspect = 0
  }
  const staff = [
    '“每回说只加一点，拇指都压挺实。”',
    '“三号机右边那把空着？嗯，专门挂扫把的。”',
    '“油枪不能牵着走。上回有人一开车，我们全站跟着跑。”',
    '“打印纸卷边就倒着卷。上班也是，得反过来歇一歇。”',
    '“零点换价。你问我怎么记？到点保温杯里的茶就凉了。”',
  ]
  const cats = [
    '猫只认站里那辆手推车。四个轮子，免挂号。',
    '值班表上最后一行写着“抓鼠”。一排梅花印，全是代签。',
    '猫在玻璃后面打了个哈欠，露出两颗小牙。',
  ]
  function select(s, key, value) {
    const p = scene
    action = ''
    speech = ''
    if (key === 'chat') speech = staff[(W.day(s) + s.loc + inspect++) % staff.length]
    if (key === 'cat') speech = cats[(s.loc + inspect++) % cats.length]
    if (key === 'sign')
      speech = p.v.ev ? '小字写着“充电时可凭联单进值班室等候”。' : '手写纸条上有一行重描过的字。熄火，别打电话。'
    if (key === 'van') speech = '仪表上的小三角朝' + p.side + '。盖板在那一边。'
    if (key === 'hint') speech = hint(p)
    if (key === 'gear') gear = +value
    if (key === 'edit') credit = Math.min(maxCredit(p), Math.max(1, credit + Number(value)))
    if (key === 'amount') credit = +value
    if (key === 'parcel') speech = '面单底下的红章盖着「' + F.depots[p.sorted[p.picked].bin] + '线」。'
  }
  function hint(p) {
    const ev = p.v.ev
    return {
      yard: '看车上小三角，停进同一侧有' + (ev ? '电桩' : '油机') + '的车位。没油电也有移车板。',
      wrong: '退到白线外，再看一眼机身标志和车身接口。',
      sort: '照面单上的地名分车，破损的箱角朝里。',
      flap: '找到车身上的小方盖，从凹槽那里掀开。',
      rack: '盖背写着' + F.labels[p.nozzle] + '。拖枪到接口，或先提枪，再点盖里的圆口。',
      aim: '握紧手里的' + F.labels[p.held] + '枪，对准车身圆口。不合适就放回去。',
      terminal: '看单价和容量。预授权是上限，挂枪离站时差额原路退回。',
      flow: ev
        ? '桩上的限流是眼下能用的最高档。按住送电键，接近满电时再看一眼。'
        : '压紧走得快。将满时先松手，改轻扣，油沫不容易顶枪。',
      trip: ev ? '复位后把电流调到桩上允许的档位。' : '等泡沫落下再轻扣。油箱满了就别再补枪。',
      slip: '把自己机号的小票取走，别拿隔壁的。',
      unlock: ev ? '电流已经归零。拇指按住解锁片，朝外拔。' : '松开扳机，提起枪口。',
      hang: '碰到枪托就挂上。托架和原来的枪同号。',
      close: '握住盖板往回扣，听到一声响再松手。',
      exit: '收好小票，再看一眼表。',
    }[p.phase]
  }
  function value(s, key, v) {
    if (key === 'flow') return gear + '.' + (ticks || 25)
    if (key === 'hold') return String(credit)
    return v
  }
  function confirm(s, key) {
    const p = scene
    if (key === 'hold' && !p.swap) {
      const extra =
        (p.toll ? '另锁路桥 ¥' + p.toll + '。' : '') + (booking(s, p) ? '另垫货款 ¥' + booking(s, p) + '。' : '')
      return [
        '机号 ' + p.serial + ' · ' + goal(p),
        '补给预授权 ¥' + credit + '。' + extra + fallback(p) + (p.route ? '退单只收留在车里的补给。' : ''),
        '锁定 ¥' + (credit + p.toll + booking(s, p)),
      ]
    }
    if (key === 'cancel' && p.swap && p.picked && p.picked < 4)
      return ['中途离岗？', '已经搬过的包裹不折现，抵工券交回值班室。', '离岗']
    if (key === 'stop' && p.route)
      return ['先停枪？', '不发车，路桥和货单垫款退回。留下车内实际加注的部分。', '停枪退单']
    if (key === 'park' && p.route && !p.stopped)
      return ['先不出车？', '按留在车内的实际补给量收款。其余联供、路桥和货单预付款原路退回。', '留在站里']
    if (key === 'leave' && p.service === 'travel' && !p.stopped && Metabolism.intoxicated(s))
      return [
        '酒后还要开车？',
        Habits.sensation(s) + '遮阳板上贴着一行字，喝酒不开车。',
        '仍然开往' + arrival(s, p),
      ]
    return null
  }
  function after(old, s, args) {
    action = args[1]
    speech = ''
    ticks = 0
    if (!s.forecourtShift) return
    const p = F.board(s)
    if (['hold', 'seal', 'reset'].includes(action)) gear = p.v.ev ? 0 : action === 'reset' ? 1 : 2
    if (p.phase === 'terminal') credit = null
    if (p.phase === 'flow' && p.v.ev && gear > F.limit(p)) gear = 0
  }
  const maxCredit = (p) => Math.ceil(p.fee / 10) * 10
  const target = (p) => Math.min(p.need, Math.floor((credit * 100000) / Math.round(p.v.price * 100)))
  const button = (act, key, text, cls = '', attrs = '') => act('forecourt:' + key, text, 'fc-' + cls, attrs)
  const look = (act, key, text, cls = '', attrs = '') => act('forecourtview:' + key, text, 'fc-' + cls, attrs)
  const note = (a, b = '') => block('note', '<b>' + a + '</b>' + (b ? '<span>' + b + '</span>' : ''))
  const main = (act, key, text) => button(act, key, text, 'main')
  function windowButtons(p, act) {
    return (
      look(act, 'chat', '', 'spot fc-face', 'aria-label="问值班员" title="值班员"') +
      (['yard', 'sort', 'wrong'].includes(p.phase)
        ? look(act, 'cat', '', 'spot fc-kitty', 'aria-label="看窗边的猫" title="窗边的猫"')
        : '') +
      look(act, 'sign', '', 'spot fc-board', 'aria-label="看站牌" title="站牌"')
    )
  }
  function yard(s, p, act) {
    const track = p.phase === 'sort'
    const choices = track
      ? F.depots
          .map((v, i) =>
            button(act, 'sort:' + i, '<b>' + v + '</b><span>线</span>', 'lane', 'data-fc-bin="' + i + '"')
          )
          .join('')
      : p.bays
          .map((b, i) =>
            button(
              act,
              'bay:' + i,
              '<b>0' + (i + 1) + '　' + (b.ev ? '电桩' : '油机') + '</b><span>' + b.side + '侧接枪</span>',
              'lane ' + (b.ev ? 'fc-teal' : 'fc-amber'),
              'data-fc-bay="' + i + '"' + (p.phase === 'wrong' ? ' disabled' : '')
            )
          )
          .join('')
    const stripes = block('lanes', choices)
    const art = block('scene fc-yard', (track ? A.sort(s, p) : A.yard(s, p)) + windowButtons(p, act))
    if (track) {
      const pack = p.sorted[p.picked]
      return (
        art +
        stripes +
        block(
          'cart',
          look(
            act,
            'parcel',
            A.bundle(p.picked) +
              '<span><b>' +
              pack.name +
              '</b>　尾号 ' +
              pack.code +
              '<br><strong>' +
              F.depots[pack.bin] +
              '线</strong></span>',
            'box',
            'data-fc-move="bin"'
          ) + note('面单分车 · ' + (p.picked + 1) + ' / 4', '推一车 20 分钟，整班抵 ' + txt(p) + '。')
        )
      )
    }
    if (p.phase === 'wrong')
      return art + block('cart', note('停错位了', p.reply) + main(act, 'back', '移车板退回 · 2 分'))
    const car = look(
      act,
      'van',
      A.van() +
        '<span><b>' +
        Garage.name(s) +
        '</b><strong>' +
        (p.side === '左' ? '◀ ' : '') +
        side(p) +
        (p.side === '右' ? ' ▶' : '') +
        '</strong></span>',
      'car',
      'data-fc-move="bay"'
    )
    const advice = p.route
      ? '开往' +
        arrival(s, p) +
        '，缺 ' +
        txt(p, p.need) +
        '。' +
        (p.route.energy.stops > 1 ? '沿途联供逐站接枪。' : '')
      : p.swap
        ? '把抵工券先握在手里。'
        : p.heat
          ? '预热联单不计入充电量。'
          : '车位旁的牌子标着接枪方向。'
    return art + stripes + block('cart', car + note(visit(p) + '把车拖进白线，也能点车位', advice))
  }
  function machine(s, p, act) {
    const state = p.phase
    const aim = state === 'aim',
      rack = state === 'rack',
      hang = state === 'hang'
    const tip = (key, text, cls, attr = '') =>
      button(act, key, '<span>' + text + '</span>', 'spot ' + cls, 'aria-label="' + text + '" ' + attr)
    const port =
      state === 'flap'
        ? tip('open', '掀开盖板', 'fc-port', 'data-fc-swipe="left"')
        : state === 'close'
          ? tip('close', '扣好盖板', 'fc-port', 'data-fc-swipe="right"')
          : aim || rack
            ? tip(
                'insert',
                aim ? '插入枪口' : F.labels[p.nozzle] + '口',
                'fc-port',
                'data-fc-port ' + (rack ? 'disabled' : '')
              )
            : state === 'unlock'
              ? tip('unplug', p.v.ev ? '解锁拔枪' : '提起油枪', 'fc-disconnect', 'data-fc-swipe="right"')
              : hang
                ? look(act, 'hint', '<span>握住枪柄</span>', 'spot fc-disconnect', 'data-fc-move="rack"')
                : ''
    const guns = !(rack || aim || hang)
      ? ''
      : p.guns
          .map((id, i) => {
            const picked = id === p.held
            const name = F.labels[id]
            return tip(
              hang ? 'hang:' + id : aim && picked ? 'replace' : 'pick:' + id,
              hang ? name + '托' : aim && picked ? '放回' : name,
              'fc-gun fc-g' + i,
              'data-fc-rack="' + id + '" ' + (rack ? 'data-fc-move="port"' : aim && !picked ? 'disabled' : '')
            )
          })
          .join('')
    const grip =
      !p.v.ev && state === 'flow'
        ? button(
            act,
            'flow:grip',
            '',
            'spot fc-grip-hit',
            'data-fc-squeeze aria-label="握住油枪扳机" title="握住扳机"'
          )
        : ''
    return block('scene fc-closeup', A.dock(s, p) + windowButtons(p, act) + port + guns + grip)
  }
  function terminal(s, p, act) {
    if (p.auth)
      return (
        note('联供凭条 · ' + serial(p), '本站 ' + txt(p, p.end - p.first) + '。沿用原预授权，不再扣款。') +
        main(act, 'seal', '读联供凭条')
      )
    if (p.swap) {
      credit = 0
      return (
        note('四枚分拣章 · 抵工券', txt(p) + (p.v.ev ? '，含预热。' : '，不找现。')) +
        main(act, 'hold', '把券送进打孔机')
      )
    }
    const adjustable = !p.route && !p.heat
    if (credit === null) credit = p.mode === 'meter' ? Math.min(p.fee, Math.floor(s.l.cash / 100), 10) : p.fee
    const total = credit + p.toll + booking(s, p)
    const funds = Math.floor(s.l.cash / 100)
    const controls = adjustable
      ? block(
          'scale',
          look(act, 'edit:-1', '−', 'step', 'aria-label="减少一元"' + (credit <= 1 ? ' disabled' : '')) +
            '<input aria-label="补给预授权金额" type="range" data-funds="' +
            funds +
            '" min="1" max="' +
            maxCredit(p) +
            '" value="' +
            credit +
            '">' +
            look(
              act,
              'edit:1',
              '＋',
              'step',
              'aria-label="增加一元"' + (credit === maxCredit(p) ? ' disabled' : '')
            ) +
            look(act, 'amount:' + p.fee, '按表', 'exact')
        )
      : ''
    const detail =
      (p.toll ? '路桥 ¥' + p.toll + ' · ' : '') +
      (booking(s, p) ? '货单垫款 ¥' + booking(s, p) + ' · ' : '') +
      '身上 ¥' +
      (s.l.cash / 100).toFixed(2) +
      '<span class="fc-short" data-cash="' +
      s.l.cash +
      '">' +
      (funds < total ? '　还差 ¥' + ((total * 100 - s.l.cash) / 100).toFixed(2) : '') +
      '</span>'
    const estimate =
      txt(p, target(p)) + ' × ¥' + p.v.price.toFixed(2) + ' ≈ ¥' + ((target(p) * p.v.price) / 1000).toFixed(2)
    return block(
      'terminal',
      block(
        'auth',
        note(goal(p) + ' · ' + estimate, fallback(p)) + block('cap', '预授权 <b>¥' + credit + '</b>')
      ) +
        controls +
        block(
          'pay',
          '<span>' +
            detail +
            '</span>' +
            button(act, 'hold', '核单 · ¥' + total, 'main', total > funds ? 'disabled' : '')
        )
    )
  }
  function status(p) {
    if (!p.v.ev) return p.vented ? '枪口有油沫 · 轻扣' : '快满时收一点力'
    const why = p.heat
      ? '接桩预热'
      : F.level(p) >= Math.ceil(p.v.full * 0.8)
        ? '高电量降流'
        : p.v.temp < 5
          ? '低温限流'
          : p.v.grade
            ? '站网限流'
            : '直流快充'
    return why + ' · 上限 ' + grade(p)
  }
  function gauge(p) {
    const level = (100 * F.level(p)) / p.v.full
    return block(
      'meter',
      block(
        'readout',
        '<span>' +
          serial(p) +
          ' · ' +
          (p.heat ? '预热用电' : p.route?.energy.stops > 1 ? '联供合计' : '本枪') +
          '</span><b class="fc-count">' +
          volume(p, p.amount) +
          '</b>'
      ) +
        block(
          'readout',
          '<span>' +
            (p.swap ? '抵工券' : '预授权 ¥' + p.cap) +
            '</span><b class="fc-spent">¥' +
            F.actual(p) +
            '</b>'
        ) +
        block(
          'battery',
          '<span>' +
            (p.v.ev ? '电池' : '油箱') +
            '　<b class="fc-percent">' +
            Math.floor(level) +
            '%</b></span><div><i style="width:' +
            level +
            '%"></i></div><span>' +
            txt(p, p.v.full) +
            '</span>'
        )
    )
  }
  function pump(p, act) {
    const ev = p.v.ev
    const lever = ev
      ? '<svg aria-hidden="true" viewBox="0 0 56 32"><rect x="1" y="2" width="54" height="29" rx="8" fill="#172e40"/><rect class="fc-key" x="5" y="3" width="46" height="22" rx="6" fill="#56d3bd"/><path d="M27 5h8l-6 7h7l-13 11 3-8h-6z" fill="#102d3c"/></svg>'
      : A.gun('p92')
    const buttons = [1, 2, ...(ev ? [3] : [])]
      .map((g) => look(act, 'gear:' + g, F.pressure(p, g), 'setting', 'aria-pressed="' + (g === gear) + '"'))
      .join('')
    const hold = button(
      act,
      'flow',
      lever + '<span>' + (ev && !gear ? '先选电流' : '按住' + hand(p)) + '</span>',
      'trigger',
      'aria-label="按住' + hand(p) + '"' + (!gear ? ' disabled' : '')
    )
    const control =
      p.phase === 'trip'
        ? note(ev ? '过流保护' : '跳枪了', p.reply) + main(act, 'reset', ev ? '断电复位' : '松开，等油沫落下')
        : block('switches', '<b>' + status(p) + '</b>' + block('gears', buttons)) + hold
    return gauge(p) + block('pump', control + (!p.swap ? button(act, 'stop', '停机出票', 'stop') : ''))
  }
  function slips(p, act) {
    const slips = [0, 1].map((i) => {
      const right = i === p.shelf
      const id = right ? p.serial : p.serial + 1
      const n = p.amount + (right ? 0 : 500)
      return button(
        act,
        'read:' + id,
        '<b>机号 ' +
          id +
          '</b><span>' +
          volume(p, n) +
          '</span><strong>实收 ¥' +
          (right ? F.actual(p) : F.actual(p) + 3) +
          '</strong><i></i>',
        'receipt',
        'data-fc-swipe="down"'
      )
    })
    return (
      gauge(p) +
      block(
        'slips',
        note('核对实收，取自己的联单', p.swap ? '抵工券 · 已核销' : '离站时退回差额。') +
          block('paper', slips.join(''))
      )
    )
  }
  function controls(s, p, act) {
    if (p.phase === 'terminal') return terminal(s, p, act)
    if (['flow', 'trip'].includes(p.phase)) return pump(p, act)
    if (p.phase === 'slip') return slips(p, act)
    if (p.phase === 'exit') {
      const go = p.route && !p.stopped
      const title = go
        ? p.service === 'load'
          ? '回装货台'
          : p.service === 'freight'
            ? '回平台交接'
            : '开往' + arrival(s, p)
        : '驶出车道'
      return (
        gauge(p) +
        block(
          'checkout',
          note(
            '小票 · ' + txt(p, p.amount),
            p.swap
              ? '抵工券已核销'
              : (p.cap > F.actual(p) ? '离站退回 ¥' + (p.cap - F.actual(p)) + '。' : '') +
                  (p.stopped && p.route ? '未发车，退回垫款。' : p.heat ? '接桩预热，不增加存电。' : '按表实收。')
          ) +
            (go ? button(act, 'park', '先不出车', 'alt') : '') +
            main(act, 'leave', title)
        )
      )
    }
    const free = p.phase === 'rack'
    const held = p.phase === 'aim'
    const tip = free
      ? '拖枪到接口，也能先提枪'
      : held
        ? '对准圆口 · ' + F.labels[p.held]
        : {
            flap: '掀开小方盖',
            unlock: p.withdraw ? '未扣款 · 现在可以拔枪' : '核对完毕 · 现在可以拔枪',
            hang: '挂回原来的枪托',
            close: '最后扣上盖板',
          }[p.phase]
    const detail = held
      ? '拿错了就放回原位。'
      : free
        ? '看清盖背的标号。'
        : p.phase === 'hang'
          ? F.labels[p.held] + '托'
          : side(p)
    return block(
      'info',
      note(tip, detail) + block('badge', '<b>' + serial(p) + '</b><span>' + goal(p) + ' · ' + txt(p) + '</span>')
    )
  }
  function view(s, { act, note: plain }) {
    if (!s.forecourtShift) return ['补给站', plain('请先在车道入口领单。')]
    const p = F.board(s)
    scene = p
    if (p.phase === 'flow' && !p.v.ev && !gear) gear = 2
    const lot = ['yard', 'wrong', 'sort'].includes(p.phase)
    const photo = lot ? yard(s, p, act) : machine(s, p, act) + controls(s, p, act)
    const head = block(
      'head',
      '<span>' +
        visit(p) +
        W.zones[s.loc][0] +
        ' · ' +
        W.clock(s.t + 60 * p.pending) +
        '</span><strong>' +
        p.v.tariff +
        '　¥' +
        p.v.price.toFixed(2) +
        ' / ' +
        p.v.unit +
        '</strong><span>' +
        W.temperature(s) +
        '°C</span>'
    )
    const leave = p.withdraw
      ? ''
      : p.auth
        ? p.phase === 'yard'
          ? button(act, 'park', '取消余站', 'alt')
          : ''
        : button(act, 'cancel', p.swap ? (p.picked === 4 ? '收好抵工券' : '放下工牌') : '退出车道', 'alt')
    const reply = speech || p.reply || hint(p)
    const footer = block(
      'aside',
      look(act, 'hint', '值班员', 'hint') + '<span role="status">' + reply + '</span>' + leave
    )
    const what = p.phase === 'sort' ? '分拣口' : p.heat ? '预热联' : p.v.ev ? '直流快充' : '自助加油'
    return [
      '折返鸟 · ' + what,
      block(
        'room fc-at-' + p.phase + (p.v.ev ? ' fc-ev' : '') + (action ? ' fc-do-' + action : ''),
        head + photo + footer
      ),
    ]
  }
  function suppressTap() {
    const control = new AbortController()
    const opts = { signal: control.signal, capture: true }
    const clear = () => control.abort()
    window.addEventListener(
      'click',
      (e) => {
        if (!e.isTrusted) return
        if (e.detail) {
          e.stopImmediatePropagation()
          e.preventDefault()
        }
        clear()
      },
      opts
    )
    for (const event of ['pointerdown', 'pointercancel', 'keydown']) window.addEventListener(event, clear, opts)
  }
  function gestures(root, p, still) {
    const get = (selector) => root.querySelector(selector)
    const controller = new AbortController()
    const { signal } = controller
    let drag, press, frame
    const trigger = get('.fc-trigger')
    function display(amount) {
      const digit = get('.fc-digit')
      if (digit) digit.textContent = ((amount - p.first) / 1000).toFixed(3)
      if (!get('.fc-count')) return
      get('.fc-count').textContent = volume(p, amount)
      get('.fc-spent').textContent = '¥' + cost(p, amount)
      const percent = (100 * F.level({ ...p, amount })) / p.v.full
      get('.fc-percent').textContent = Math.floor(percent) + '%'
      get('.fc-battery i').style.width = percent + '%'
    }
    display(p.amount)
    function clear() {
      cancelAnimationFrame(frame)
      root.classList.remove('fc-squeezing')
      drag?.copy?.remove()
      drag?.over?.classList.remove('fc-over')
      drag?.item.style.removeProperty('translate')
      press = drag = null
      ticks = 0
      display(p.amount)
    }
    abort = () => {
      clear()
      controller.abort()
    }
    function send(item, id) {
      if (!item || !item.isConnected) return
      const prior = item.dataset.go
      if (id) item.dataset.go = id
      item.click()
      item.dataset.go = prior
    }
    function commit() {
      if (!press) return
      if (press.pointer !== 'keyboard') suppressTap()
      press = null
      cancelAnimationFrame(frame)
      root.classList.remove('fc-squeezing')
      if (ticks < 7) ticks = 25
      send(trigger)
    }
    function pump() {
      if (!press) return
      const speed = p.v.ev ? 1800 : 1450
      const ms = speed * (F.limit(p) / gear)
      ticks = Math.min(100, Math.max(1, Math.floor((100 * (performance.now() - press.start)) / ms)))
      const result = F.flow(p, gear, ticks)
      display(result.amount)
      if (result.trip || result.amount >= p.end || ticks === 100) commit()
      else frame = requestAnimationFrame(pump)
    }
    function squeeze(pointer) {
      if (press || !gear || !trigger || trigger.disabled) return
      press = { pointer, start: performance.now() }
      root.classList.add('fc-squeezing')
      frame = requestAnimationFrame(pump)
    }
    function move(e) {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (!drag.active && Math.hypot(dx, dy) < 6) return
      drag.active = true
      if (drag.swipe) {
        const delta = { left: -dx, right: dx, down: dy }[drag.swipe]
        const slide = Math.max(0, Math.min(20, delta))
        drag.item.style.translate =
          drag.swipe === 'down' ? '0 ' + slide + 'px' : (drag.swipe === 'left' ? -slide : slide) + 'px'
        drag.ok = delta > 14
        return
      }
      if (!drag.copy) {
        drag.copy = document.createElement('div')
        drag.copy.className = 'fc-copy'
        drag.copy.innerHTML =
          drag.item.dataset.fcMove === 'bay'
            ? A.van()
            : drag.item.dataset.fcMove === 'bin'
              ? A.bundle(p.picked)
              : A.gun(drag.item.dataset.fcRack || p.held)
        root.append(drag.copy)
      }
      drag.copy.style.left = e.clientX + 'px'
      drag.copy.style.top = e.clientY + 'px'
      const key = drag.item.dataset.fcMove
      const target = document.elementFromPoint(e.clientX, e.clientY)
      let over = target?.closest('[data-fc-' + key + ']')
      if (target?.closest('.fc-yard') && ['bay', 'bin'].includes(key)) {
        const r = get('.fc-yard').getBoundingClientRect()
        over = get('[data-fc-' + key + '="' + Math.floor((3 * (e.clientX - r.left)) / r.width) + '"]')
      }
      drag.over?.classList.remove('fc-over')
      drag.over = over
      over?.classList.add('fc-over')
    }
    root.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || drag || press) return
      const item = e.target.closest('button')
      if (!item || item.disabled) return
      if (item === trigger || item.hasAttribute('data-fc-squeeze')) {
        item.setPointerCapture(e.pointerId)
        squeeze(e.pointerId)
      } else if (item.dataset.fcMove || item.dataset.fcSwipe) {
        item.setPointerCapture(e.pointerId)
        drag = { id: e.pointerId, item, x: e.clientX, y: e.clientY, swipe: item.dataset.fcSwipe }
      }
    })
    root.addEventListener('pointermove', move)
    root.addEventListener('pointerup', (e) => {
      if (press?.pointer === e.pointerId) return commit()
      if (!drag || drag.id !== e.pointerId) return
      const { over, item, ok, swipe, active } = drag
      clear()
      if (!active) return
      suppressTap()
      if (swipe && ok) send(item)
      else if (over && item.dataset.fcMove === 'port') send(item, 'forecourt:connect:' + item.dataset.fcRack)
      else if (over) send(over)
    })
    function suspend() {
      if ((press && press.pointer !== 'keyboard') || drag?.active) suppressTap()
      clear()
    }
    root.addEventListener('pointercancel', clear)
    window.addEventListener('blur', suspend, { signal })
    document.addEventListener('visibilitychange', suspend, { signal })
    root.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if ((e.target === trigger || e.target.closest('[data-fc-squeeze]')) && [' ', 'Enter'].includes(e.key)) {
        e.preventDefault()
        if (!e.repeat) squeeze('keyboard')
        return
      }
      const dir = { ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1, ArrowRight: 1 }[e.key]
      const area = e.target.closest('.fc-gears,.fc-lanes,.fc-paper,.fc-scene')
      if (dir && area) {
        const keys = Array.from(area.querySelectorAll('button:enabled'))
        keys[keys.indexOf(e.target) + dir]?.focus()
        e.preventDefault()
      }
    })
    root.addEventListener('keyup', (e) => {
      if (press?.pointer === 'keyboard' && [' ', 'Enter'].includes(e.key)) {
        e.preventDefault()
        commit()
      }
    })
    const slider = get('.fc-scale input')
    slider?.addEventListener('input', () => {
      credit = +slider.value
      const extra = p.toll
      get('.fc-cap b').textContent = '¥' + credit
      get('.fc-auth .fc-note b').textContent =
        goal(p) +
        ' · ' +
        txt(p, target(p)) +
        ' × ¥' +
        p.v.price.toFixed(2) +
        ' ≈ ¥' +
        ((target(p) * p.v.price) / 1000).toFixed(2)
      const pay = get('.fc-pay button')
      pay.textContent = '核单 · ¥' + (credit + extra)
      pay.disabled = credit > +slider.dataset.funds
      const short = get('.fc-short')
      short.textContent = pay.disabled
        ? '　还差 ¥' + ((credit * 100 - Number(short.dataset.cash)) / 100).toFixed(2)
        : ''
      get('.fc-scale button').disabled = credit <= 1
      get('.fc-scale input + button').disabled = credit === maxCredit(p)
    })
    if (slider) {
      slider.addEventListener('change', () => {
        if (!still) get('.fc-cap')?.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 140 })
      })
    }
  }
  function mount(same, still) {
    pause()
    const root = document.querySelector('.fc-room')
    if (!root || root.closest('[inert]')) return
    gestures(root, scene, still || matchMedia('(prefers-reduced-motion: reduce)').matches)
    if (same && action) {
      const scroll = root.closest('.scroll')
      if (scroll && action !== 'flow') scroll.scrollTop = 0
    }
  }
  globalThis.ForecourtRoom = Object.freeze({ view, enter, select, confirm, value, after, mount, pause })
})()

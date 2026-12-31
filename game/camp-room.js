;(() => {
  'use strict'
  const art = CampArt
  let frame, endPaint, hover
  const why = {
    stop: '挡车器就在后轮下。往前挪一点。',
    left: '左后角快挨上护柱了。先往前带一把。',
    right: '右后角快挨上护柱了。先往前带一把。',
    lane: '车头到了过道边，留神前面的栏杆。',
  }
  const places = {
    park: '休息泊位',
    heat: '休息泊位 · 自备暖贴',
    rough: '路边留宿',
    stranded: '应急留宿',
    lot: '欠费留车',
    permit: '日票登记',
    stealth: '路侧临停',
    plain: '车内歇脚',
    warm: '歇脚 · 自备暖贴',
  }
  const meters = (cm) => (cm / 100).toFixed(2) + ' m'
  const number = (i) => '0' + (i + 1)
  const region = (x, y, width, height) =>
    'style="--x:' +
    (100 * x) / 768 +
    '%;--y:' +
    (100 * y) / 432 +
    '%;--w:' +
    (100 * width) / 768 +
    '%;--h:' +
    (100 * height) / 432 +
    '%;"'
  const area = (label, ...dims) => 'aria-label="' + label + '" ' + region(...dims)
  const pressed = (y) => 'aria-pressed="' + !!y + '"'
  const box = (id, body) => '<div class="cp-' + id + '">' + body + '</div>'
  const active = (id) => document.querySelector('.cp-room:not([inert] *) [data-go="' + id + '"]:not(:disabled)')
  let tab, notice, motion, reset, fromCar, hold, page, last, activeStage, bump
  function enter() {
    tab = 'bed'
    hover = ''
    notice = motion = ''
    reset = true
    page = 0
    fromCar = last = null
  }
  function select(s, action) {
    hover = ''
    if (action === 'tab') tab = tab === 'glass' ? 'bed' : 'glass'
    if (action === 'heater' && Camp.heater(s)) {
      tab = tab === 'heater' ? 'bed' : 'heater'
      notice = ''
      return
    }
    if (action === 'kiosk') {
      notice = [
        '“收费牌上的小字？写着看不清小字的请来问我。”',
        '“要是雨刷下夹了两张条子，一张是我的。一张是我爱人的早餐铺。”',
        '“上回有个师傅开着门量车高。跨过去的只有他自己。”',
        '“天一冷就有人管我借扫把，扫完雪又还我一根冰棍。”',
        '“过夜的小票别揉了，到点还能停三个钟头。”',
      ][(s.loc + W.day(s) + page++) % 5]
    } else if (action === 'duck') {
      notice = '小黄鸭身上有三个字，勿倒置。头朝下才看得清。'
    } else if (action === 'cup') {
      notice = s.items.cup ? '杯沿的磕痕正好抵着上嘴唇。' : '硬纸杯上印着个倒福，倒过来喝会洒。'
    } else notice = ''
    reset = true
  }
  function after(old, s, args, events) {
    const c = s.campShift
    if (!c) return
    const prev = old.campShift
    hover = ''
    motion = args[1]
    reset = c.stage !== prev.stage
    if (reset) tab = 'bed'
    fromCar = motion === 'roll' ? Camp.track(old).car : null
    notice = ''
    if (motion === 'heater') {
      tab = 'bed'
      notice = '咔哒。拨片停在「' + Retrofit.offer(s, args[2]).name + '」。'
    }
    if (motion === 'bed')
      notice =
        c.rest === 'seat'
          ? '扣下扳手，椅背放倒了。安全带的卡扣正好硌着腰。'
          : s.odor
            ? '垫布还没干，掌心沾了一点鱼腥味。'
            : '把下沿掖好。两边终于不卷了。'
    if (motion === 'head')
      notice =
        c.head === 'front'
          ? s.cabin?.vent
            ? '枕头下有一股细风。'
            : '头靠驾驶室，挡风玻璃上有我的影子。'
          : s.door >= 3
            ? '尾门合不严，冷风直钻耳朵。'
            : '头靠尾门，能听见外面的脚步。'
    if (motion === 'drape')
      notice = Thermal.info(s).hung
        ? '挂钩都扣住了。' + Thermal.info(s).label + '。'
        : '拉开帘子，路灯又照进来了。'
    if (motion === 'vent') notice = s.cabin.vent ? '拨片打开，风掀起一角纸片。' : '拨片合上了。'
    if (motion === 'shade') notice = c.shade ? '把遮阳板压下来，灯光暗了一截。' : '把遮阳板翻上去。'
    if (motion === 'wipe')
      notice = Fabrics.gear(s).cloth ? '擦水布里能拧出一把水。' : '油墨沾了一手，玻璃上还剩几道白印。'
    if (motion === 'listen') notice = listen(s)
    if (motion === 'brake') notice = '拉紧手刹，熄火。' + sound(s)
    if (motion === 'stay') notice = '钥匙挂好。' + sound(s)
    const bus = events?.find((e) => e.title === '班车出发')
    if (bus) notice = bus.text
  }
  function confirm(s, a, b) {
    const c = s.campShift
    if (a === 'again' && c.stage !== 'drive')
      return ['换一排车位', Energy.relocation(s).text + ' 绕到入口要 5 分钟。', '打灯出位']
    if (a === 'bed' && b === 'lay')
      return [
        '铺开寝具',
        W.bedName(s) +
          '。腾出一块货厢地板，需要 ' +
          (10 + (W.delayFor(s, 'move', 'bed')?.delay || 0)) +
          ' 分钟。',
        '放下来',
      ]
  }
  function listen(s) {
    const b = Camp.bay(s),
      l = Camp.layout(s)
    if (b.type === 'bus') return l.gone ? '雪上只留了两道车辙。远处传来一声喇叭。' : l.bus[1]
    if (b.type === 'wall') return '墙背后有人磨刀。一阵一阵，是老头在铲雪。'
    if (b.type === 'beam')
      return W.weather(s).precip
        ? '铁皮顶上叮叮咚咚，颗粒越敲越密。'
        : '棚上有只猫。它走三步停一下，像在试探这块铁皮。'
    return [
      '有人清了两下嗓子。隔壁车的狗跟着清了两下。',
      '保安室的收音机断断续续，只听见“气温”和“辛苦了”。',
      '一只塑料袋跟车门较了半天劲，风一停，谁也不动了。',
      '一把竹扫帚从右边响到左边，又从左边响到右边。',
    ][(W.day(s) + s.loc) % 4]
  }
  function sound(s) {
    const b = Camp.bay(s),
      l = Camp.layout(s)
    if (b.type === 'bus')
      return l.bus[0] + (l.gone ? '已经开走了。车位上留了一摊水。' : '就在旁边。噗、噗，排气管冒着白烟。')
    if (b.type === 'wall') return '积雪都挡在墙外，风声也小了。'
    if (b.type === 'beam') return W.weather(s).precip ? '雨棚顶上响成一片。' : '铁皮顶挡住了灯光。'
    return Repose.here(s) + '。' + (s.door >= 3 ? '尾门漏着风。' : '')
  }
  function choice(s, ui) {
    const { act } = ui
    const c = s.campShift
    const l = Camp.layout(s)
    const blocked = Camp.reason(s)
    const q = Camp.current(s)
    const car = Camp.vehicle(s)
    const name = (b) =>
      b.type === 'beam'
        ? '限高 ' + meters(b.limit)
        : b.type === 'wall'
          ? l.wind + ' · 墙在上风口'
          : b.type === 'lock'
            ? '黄锁竖起'
            : b.type === 'bus'
              ? l.gone
                ? '班车已经开走了'
                : l.bus[0]
              : '地上有风吹过的雪痕'

    const price = Camp.nights.includes(c.kind) ? W.sleepPlan(s, c.kind, 0, c.minutes || undefined) : null
    const fee = price?.parking.due
      ? '欠 ¥' + price.parking.due / 100
      : '¥' +
        (price?.fee ??
          (c.kind === 'permit'
            ? Parking.dayRate(s)
            : c.kind === 'stealth'
              ? 0
              : W.shelter(s, c.kind === 'warm').fee))
    const other = Camp.previous(s) && !q
    const mark = q ? '原位 · ' + number(q.spot) + ' 号' : '留在车里'
    const controls =
      act('campview:kiosk', '<i>问问值班员</i>', 'cp-hit cp-booth', area('问问值班员', 20, 93, 92, 114)) +
      act('campview:duck', '', 'cp-hit cp-duck', area('碰一碰小黄鸭', 695, 291, 38, 35))
    const spots =
      blocked || q
        ? act('camp:stay', mark, 'cp-stay cp-stamp')
        : l.bays
            .map((b) => {
              const tag = number(b.id) + '　' + b.name + ' · ' + meters(b.width) + '　' + name(b)
              const hint =
                (other ? '车还在另一边。移车要 5 分钟和半公里油电。' : '') +
                (b.issue || (b.type === 'bus' && !l.gone ? '车窗上贴了张发车表。' : ''))
              return act(
                'camp:choose:' + b.id,
                '<i>' + b.name + '</i>',
                'cp-hit cp-bayrow' + (b.issue ? ' cp-watch' : ''),
                'data-space="' +
                  b.type +
                  '" data-note="' +
                  tag +
                  ' ' +
                  hint +
                  '" ' +
                  area(tag, art.stopX(b.id) - 53, 202, 106, 99)
              )
            })
            .join('')
    return {
      tools:
        controls +
        spots +
        box(
          'paper',
          '<b>' +
            places[c.kind] +
            '　' +
            fee +
            '</b><span>高 ' +
            meters(car.height) +
            '　宽 ' +
            meters(car.width) +
            '</span>'
        ),
      text:
        notice ||
        blocked ||
        (q
          ? '车还在上一排。上车后可以换位。'
          : other
            ? '车还在另一边。选好位再开过去，要 5 分钟和半公里油电。'
            : '看看车位，留心地锁和横梁。直接点白线里倒车。'),
    }
  }
  const angle = (v) => Math.round((Math.abs(v) * 180) / Math.PI)
  function drive(s, ui) {
    const { act } = ui
    const c = s.campShift
    const q = Camp.track(s)
    const radar = (v) => (Number.isFinite(v) ? Math.round(v) + ' cm' : '过道')
    const heading =
      angle(q.car.a) < 1 ? '车身正直' : '车尾朝' + (q.car.a < 0 ? '左' : '右') + ' ' + angle(q.car.a) + '°'
    const wheel = ['左满', '左半', '回正', '右半', '右满']
    bump = q.bump
    const message = q.bump
      ? why[q.bump]
      : !q.issue
        ? '车门两侧都留了空，车头进线。'
        : q.mark > 16
          ? c.steer
            ? '车尾还没到青线。这么早就拐，外侧车门会贴柱。'
            : '过道深。先让车尾中点直退到青线，再看镜子打轮。'
          : q.line && Math.abs(q.mark) <= 16
            ? '车尾齐线了。倒车时，车尾往打轮的方向偏。'
            : q.back < 83
              ? q.issue
              : Math.abs(q.car.a) < 0.05
                ? c.steer
                  ? '车身已摆正。方向盘还偏着，再倒会拐弯。'
                  : '车尾正对着挡车器，黄虚线平行。'
                : q.warning === 'left' || q.warning === 'right'
                  ? (q.warning === 'left' ? '左' : '右') + '后角的红线碰到护柱了。倒车时，车尾往打轮的方向偏。'
                  : '黄虚线是车尾两角的走向，车身摆直就回正。'

    const steer = wheel.map((n, i) => act('camp:steer:' + i, n, '', pressed(i === c.steer + 2))).join('')
    const close = (x) => (x < 25 ? ' cp-near' : '')
    const mirrors = box(
      'radar',
      '<span class="cp-left' +
        close(q.left) +
        '">左　' +
        radar(q.left) +
        '</span><span class="cp-back' +
        close(q.back) +
        '">后距　' +
        radar(q.back) +
        '</span><span class="cp-right' +
        close(q.right) +
        '">右　' +
        radar(q.right) +
        '</span>'
    )
    return {
      tools:
        mirrors +
        box('angle', '<span>' + heading + '</span><b>' + wheel[c.steer + 2] + '</b>') +
        '<button type="button" class="cp-hit cp-rim" ' +
        area('横拖转向，点按回正', 12, 235, 171, 164) +
        '><i>拖动打轮 · 点按回正</i></button>' +
        box('steer', steer) +
        act('camp:roll:ahead', '前进', 'cp-hit cp-pedal cp-forward', area('前进', 615, 241, 77, 48)) +
        act('camp:roll:pull', '微进', 'cp-hit cp-pedal cp-less', area('微进', 694, 243, 35, 46)) +
        act('camp:roll:back', '倒车', 'cp-hit cp-pedal cp-backward', area('倒车', 615, 304, 77, 48)) +
        act('camp:roll:inch', '微倒', 'cp-hit cp-pedal cp-inch', area('微倒', 694, 307, 35, 46)) +
        act(
          'camp:brake',
          'P　拉手刹',
          'cp-hit cp-stop' + (!q.issue ? ' cp-gold' : ''),
          area('拉手刹', 607, 369, 133, 42)
        ) +
        '<small class="cp-key">← → 转向　空格回正　↑ ↓ 挪车　Shift 微调　P 驻车</small>',
      text: message,
    }
  }
  function windshield(s, ui, m) {
    const { act } = ui,
      c = s.campShift,
      l = Camp.layout(s),
      b = Camp.bay(s)
    const visible = m.water < 20 || !!(c.wiped & 1)
    const label =
      b.type === 'bus' && !l.gone
        ? visible
          ? l.bus[0] + ' · ' + W.clock(l.depart) + ' 发车'
          : '左窗一层白，班车的发车牌看不清。'
        : sound(s)
    const wipe = ['左窗', '中窗', '右窗']
      .map((name, i) =>
        m.water >= 1 && !(c.wiped & (1 << i))
          ? act(
              'camp:wipe:' + i,
              '<i>擦' + name + '</i>',
              'cp-hit cp-wipe cp-wipe' + i,
              area('擦' + name, 19 + 244 * i, 120, 242, 177)
            )
          : ''
      )
      .join('')
    return (
      wipe +
      act(
        'camp:vent',
        m.vent ? '合风口' : '开风口',
        'cp-hit cp-vent',
        area('调风口，5 分钟', 570, 323, 157, 49)
      ) +
      act(
        'camp:shade',
        '<i>' + (c.shade ? '翻回遮阳板' : '放遮阳板') + '</i>',
        'cp-hit cp-shade',
        area('遮阳板', 66, 43, 196, 69)
      ) +
      act('campview:duck', '', 'cp-hit cp-duck', area('碰一碰小黄鸭', 695, 295, 38, 32)) +
      box(
        'glass-note',
        '<span>' +
          label +
          '</span><small>' +
          m.window +
          ' · ' +
          (Fabrics.gear(s).cloth ? '擦水布' : '旧报纸') +
          '</small>'
      )
    )
  }
  function dial(panel, act) {
    const switches = panel.positions
      .map(({ id, name, selected, disabled }) =>
        act(
          'camp:heater:' + id,
          '<span></span>' + name,
          'cp-rocker',
          pressed(selected) + (disabled ? ' disabled' : '')
        )
      )
      .join('')
    return (
      '<div class="cp-panel" role="group" aria-label="驻车电暖器">' +
      '<div class="cp-panel-face"><b>驻车电暖器</b>' +
      '<span aria-label="驻车电量"><samp>' +
      panel.meter +
      '</samp></span>' +
      (panel.lamp ? '<em>' + panel.lamp + '</em>' : '') +
      act('campview:heater', '收起', 'cp-fold') +
      '</div>' +
      box('rockers', switches) +
      '</div>'
    )
  }
  function bunk(s, ui, m) {
    const c = s.campShift,
      { act } = ui,
      shade = Thermal.info(s),
      bed = W.spread(s.bed),
      has = s.bed !== 'removed'
    const panel = Camp.heater(s)
    if (panel && tab === 'heater') return dial(panel, act)
    const control = panel
      ? act(
          'campview:heater',
          '<i>暖器 · ' + (panel.lamp || panel.name) + '</i>',
          'cp-hit cp-heater',
          area('驻车电暖器 · ' + (panel.lamp || panel.name), 92, 194, 111, 98)
        )
      : ''
    const tag = bed ? '摊平被角' : has ? '拉开铺盖 · 10 分' : '放倒座椅'
    const floor = c.rest
      ? act(
          'camp:head:front',
          '<i>枕头靠车头</i>',
          'cp-hit cp-front',
          pressed(c.head === 'front') + ' ' + area('枕头靠车头', 236, 191, 303, 70)
        ) +
        act(
          'camp:head:rear',
          '<i>枕头靠尾门</i>',
          'cp-hit cp-rear',
          pressed(c.head === 'rear') + ' ' + area('枕头靠尾门', 203, 273, 362, 83)
        )
      : act(
          'camp:bed:' + (bed ? 'spread' : has ? 'lay' : 'seat'),
          '<i>' + tag + '</i>',
          'cp-hit cp-bed',
          area(tag, ...(!has ? [453, 116, 116, 151] : [249, 238, 272, 99]))
        ) +
        (!bed && has
          ? act('camp:bed:seat', '<i>放倒座椅</i>', 'cp-hit cp-seat', area('放倒座椅', 459, 120, 103, 104))
          : '')
    const curtain = shade.owned
      ? act(
          'camp:drape',
          '<i>' + (shade.hung ? '收保温帘' : '拉保温帘') + '</i>',
          'cp-hit cp-hook',
          area('拉动保温帘', 68, 88, 94, 108)
        )
      : ''
    return (
      floor +
      curtain +
      control +
      act('campview:cup', '<i>搪瓷杯</i>', 'cp-hit cp-cup', area('摸摸杯沿', 651, 236, 72, 68)) +
      box(
        'thermo',
        '<b>' +
          m.window +
          '</b><span>' +
          (m.vent ? '风口开' : '风口关') +
          ' · ' +
          (has ? m.bed : '驾驶座') +
          '</span>'
      )
    )
  }
  function cabin(s, ui) {
    const c = s.campShift,
      m = Moisture.meter(s),
      glass = tab === 'glass'
    const n = Camp.nights.includes(c.kind)
    const suffix = c.minutes ? ':' + c.minutes : ''
    const q = n ? W.sleepPlan(s, c.kind, 0, c.minutes || undefined) : W.shelter(s, c.kind === 'warm')
    const price = q.parking?.due
      ? '欠 ¥' + q.parking.due / 100
      : q.fee
        ? '¥' + q.fee
        : q.parking?.included
          ? '票内'
          : '¥0'
    const limit = q.parking?.forceWake
      ? '清场叫醒'
      : n
        ? c.minutes
          ? ui.timeLeft(c.minutes)
          : '自然醒'
        : ui.timeLeft(q.min)
    const final = n ? 'sleep:' + c.kind + suffix : 'shelter:' + (c.kind === 'warm' ? 'heat' : 'plain')
    const problem = q.issue || q.parkingIssue || ''
    const afford = Parking.canPay(s, q.fee * 100)

    const go = c.head && !problem && afford
    const tools =
      (glass ? windshield(s, ui, m) : bunk(s, ui, m)) +
      ui.act('campview:tab', glass ? '回到后排' : '望向前挡', 'cp-switch cp-handle') +
      ui.act('camp:listen', '听动静', 'cp-ear cp-handle') +
      ui.act(
        final,
        (n ? '熄灯躺下' : '歇脚') + '　' + price + '<small>' + limit + '</small>',
        'cp-lamp cp-stamp',
        go ? '' : 'disabled'
      )
    const advice = glass
      ? '横擦前挡，风口在右下角。'
      : !c.rest
        ? '先铺好寝具，或把座椅放倒。'
        : !c.head
          ? '把枕头拖向车头或尾门。'
          : '灯还亮着。'
    return {
      tools,
      text: problem || (!afford ? '得先凑够泊位费。' : '') || CabinAir.warning(s) || notice || advice,
    }
  }
  function slip(s, ui) {
    const c = s.campShift,
      paid = c.kind === 'permit'
    return {
      tools:
        ui.act(
          c.kind,
          '<i>' + (paid ? '抽出日票' : '熄火，往路口看看') + '</i>',
          'cp-hit cp-tear cp-gold',
          area(paid ? '抽出日票' : '熄火', 237, 198, 296, 133)
        ) + box('ticket', paid ? '日票可离场再进，06:00 至 18:00 可休息，留宿另计。' : '路边没有停车线。'),
      text: paid ? '往下拉小票。' : '留神巡查车。' + Parking.scout(s, s.loc).text,
    }
  }
  function view(s, ui) {
    const c = s.campShift
    if (!c) return ['停车', Parking.view(s, ui)]
    frame = s
    const { tools, text } = { choose: choice, drive, cabin, slip }[c.stage](s, ui)
    const weather = W.weather(s),
      place = Camp.bay(s)
    const title = Camp.curb(c.kind) ? W.zones[s.loc][0] + ' · 背街' : Parking.summary(s).split(' · ')[0]
    activeStage = c.stage
    const again = c.stage !== 'choose' && !Camp.reason(s)
    const retreat = c.stage === 'drive' ? '退出车位' + (c.moves.length ? ' · 2 分' : '') : '换一排 · 5 分'
    const leave = c.stage === 'drive' && c.moves.length ? '离场 · 2 分' : '离场'
    const strip =
      '<b>' +
      title +
      '</b><time>' +
      W.clock(s.t) +
      '</time><span>' +
      weather.sky +
      '　' +
      weather.temp +
      '℃</span><span>' +
      weather.dir +
      ' ' +
      weather.wind +
      ' m/s</span>' +
      (place.id < 0 ? '' : '<em>' + number(place.id) + ' · ' + place.name + '</em>')
    const rail =
      ui.act('camp:leave', leave, 'cp-leave cp-handle') +
      (again ? ui.act('camp:again', retreat, 'cp-again cp-handle') : '')
    const drawing = '<canvas width="768" height="432" aria-hidden="true"></canvas>'
    const body =
      box('strip', strip) +
      box('controls', tools + rail + '<p aria-live="polite" class="cp-message">' + text + '</p>')
    return [
      title,
      box('room cp-' + c.stage + (tab === 'glass' ? ' cp-window' : ''), box('scene', drawing + body)),
    ]
  }
  function release() {
    if (!hold) return
    clearTimeout(hold.timer)
    hold = null
  }
  function handlebars(room, e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !room.isConnected || room.closest('[inert]'))
      return
    if (!room.matches('.cp-drive')) return
    const command = {
      ArrowRight: 'steer:4',
      ArrowLeft: 'steer:0',
      ArrowUp: e.shiftKey ? 'roll:pull' : 'roll:ahead',
      ArrowDown: e.shiftKey ? 'roll:inch' : 'roll:back',
      ' ': 'steer:2',
      p: 'brake',
      P: 'brake',
    }[e.key]
    if (!command) return
    e.preventDefault()
    if (e.repeat && !command.startsWith('roll')) return
    if (e.repeat && last && performance.now() - last < 145) return
    last = performance.now()
    active('camp:' + command)?.click()
  }
  function drag(room, still) {
    let origin
    const hits = new Set()
    const stroke = (e) => {
      const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cp-wipe')
      if (b && room.contains(b)) {
        const id = b.dataset.go
        hits.add(id)
        room.querySelector('.cp-pane' + id.at(-1))?.classList.add('cp-cleared')
      }
    }
    const point = (e) =>
      Math.round(2 + Math.max(-2, Math.min(2, ((e.clientX - origin.x) * 5) / origin.rect.width)))
    room.addEventListener('pointerdown', (e) => {
      const tool = e.target.closest('button')
      if (!tool || tool.disabled || !e.isPrimary || e.button !== 0) return
      if (tool.dataset.go?.startsWith('camp:roll:')) {
        release()
        const go = tool.dataset.go
        const pulse = () => {
          const pedal = active(go)
          if (!pedal || document.hidden || !hold) return release()
          pedal.click()
          if (hold && !document.querySelector('.cp-bump')) hold.timer = setTimeout(pulse, 230)
        }
        hold = { timer: setTimeout(pulse, 350) }
      }
      if (!tool.matches('.cp-hit,.cp-rim')) return
      origin = { x: e.clientX, y: e.clientY, tool, id: e.pointerId, rect: tool.getBoundingClientRect() }
      hits.clear()
      if (tool.matches('.cp-wipe')) stroke(e)
      tool.setPointerCapture(e.pointerId)
    })
    room.addEventListener('pointermove', (e) => {
      if (origin?.id !== e.pointerId) return
      const { x, y, tool } = origin
      const dx = e.clientX - x,
        dy = e.clientY - y
      if (tool.matches('.cp-wipe')) stroke(e)
      if (still) return

      if (tool.matches('.cp-rim'))
        room.querySelector('.cp-scene').dispatchEvent(new CustomEvent('turn', { detail: point(e) - 2 }))
      if (tool.matches('.cp-bed,.cp-front,.cp-rear,.cp-hook,.cp-tear'))
        tool.style.translate = Math.max(-50, Math.min(50, dx)) + 'px ' + Math.max(-32, Math.min(32, dy)) + 'px'
    })
    room.addEventListener('pointercancel', () => {
      origin = null
      room.querySelector('.cp-scene').dispatchEvent(new CustomEvent('turn', { detail: null }))
      for (const item of room.querySelectorAll('.cp-cleared')) item.classList.remove('cp-cleared')
      for (const item of room.querySelectorAll('.cp-hit')) item.style.removeProperty('translate')
    })
    room.addEventListener('pointerup', (e) => {
      if (origin?.id !== e.pointerId) return
      const { x, y, tool } = origin
      const command = tool.dataset.go
      const distance = Math.hypot(x - e.clientX, y - e.clientY)
      const steer = point(e)
      const click = (key) => active(key)?.click()
      origin = null
      if (distance < 10) return
      if (tool.matches('.cp-rim')) click('camp:steer:' + steer)
      else if (tool.matches('.cp-wipe')) {
        for (const key of hits) click(key)
      } else if (tool.matches('.cp-front,.cp-rear')) {
        const pos = room.querySelector('.cp-scene').getBoundingClientRect()
        click('camp:head:' + (e.clientY < pos.y + pos.height * 0.63 ? 'front' : 'rear'))
      } else if (tool.matches('.cp-vent,.cp-hook,.cp-bed,.cp-shade,.cp-tear')) click(command)
    })
  }
  function mount(same, still) {
    const room = document.querySelector('.cp-room')
    if (!room) return
    const sheet = room.closest('.sheet')
    const motionOK = !still && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const scene = room.querySelector('.cp-scene')
    if (activeStage === 'drive') {
      sheet.onkeydown = (e) => handlebars(room, e)
      room.querySelector('.cp-rim').addEventListener('click', (e) => {
        e.stopPropagation()
        active('camp:steer:2')?.click()
      })
      if (bump) room.classList.add('cp-bump')
    } else sheet.onkeydown = null
    if (reset || !same) {
      room.closest('.scroll').scrollTop = 0
      if (motionOK) scene.classList.add('cp-enter')
    }

    if (motionOK) {
      room.classList.add('cp-live')
      if (motion) room.classList.add('cp-do-' + motion)
    }
    drag(room, !motionOK)
    const msg = room.querySelector('.cp-message')
    const original = msg.textContent
    for (const item of room.querySelectorAll('[data-note]')) {
      const on = () => {
        if (msg.textContent === item.dataset.note) return
        msg.textContent = item.dataset.note
        hover = item.dataset.go
      }
      const off = () => {
        if (hover === item.dataset.go) {
          msg.textContent = original
          hover = ''
        }
      }
      item.addEventListener('focus', on)
      item.addEventListener('pointermove', on)
      item.addEventListener('blur', off)
      item.addEventListener('pointerleave', off)
    }
    endPaint?.()
    endPaint = CampLife.play(scene, frame, tab, fromCar, motionOK)
    reset = false
    motion = ''
    fromCar = null
  }
  function pause() {
    release()
    endPaint?.()
    endPaint = null
  }
  document.addEventListener('pointerup', release, true)
  document.addEventListener('pointercancel', release, true)
  document.addEventListener('visibilitychange', release)
  globalThis.addEventListener('blur', release)
  globalThis.CampRoom = Object.freeze({ view, select, enter, mount, after, confirm, pause })
})()

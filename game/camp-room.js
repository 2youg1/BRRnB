;(() => {
  'use strict'
  const art = CampArt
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
  const pressed = (y) => 'aria-pressed="' + !!y + '"'
  const box = (id, body) => '<div class="cp-' + id + '">' + body + '</div>'
  const speech = (body) => '<p class="cp-message" role="status">' + body + '</p>'
  const active = (id) => document.querySelector('.cp-room:not([inert] *) [data-go="' + id + '"]:not(:disabled)')
  let tab, notice, motion, reset, fromCar, fromAngle, hold, page, last, activeStage, bump
  function enter() {
    tab = 'bed'
    notice = motion = ''
    reset = true
    page = 0
    fromCar = last = null
    fromAngle = 0
  }
  function select(s, action) {
    if (action === 'tab') tab = tab === 'bed' ? 'glass' : 'bed'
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
    motion = args[1]
    reset = c.stage !== prev.stage
    if (reset) tab = 'bed'
    fromCar = motion === 'roll' ? Camp.track(old).car : null
    fromAngle = c.steer
    notice = ''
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
    const direct = (b) => 'camp:choose:' + b.id
    const canvas =
      art.lot(s, l) +
      act('campview:kiosk', '', 'cp-hit cp-booth', 'aria-label="问问值守员"') +
      (blocked || q
        ? ''
        : l.bays
            .map((b) =>
              act(
                direct(b),
                '',
                'cp-hit cp-bay cp-bay' + b.id,
                'aria-label="进 ' + number(b.id) + ' 号' + b.name + '" tabindex="-1"'
              )
            )
            .join(''))
    const availability = q
      ? '车在 ' + number(q.spot) + ' 号位 · ' + Camp.layout(s, { ...c, site: q.site }).bays[q.spot].name
      : '钥匙收好，留在车里'
    const park = blocked || q ? act('camp:stay', availability, 'cp-gold') : ''
    const signs = l.bays
      .map((b) =>
        act(
          direct(b),
          '<b>' +
            number(b.id) +
            '</b><span><strong>' +
            b.name +
            '</strong><small>' +
            name(b) +
            '</small></span><em>' +
            meters(b.width) +
            '</em>',
          'cp-bayrow' + (b.issue ? ' cp-watch' : ''),
          'data-space="' + b.type + '"'
        )
      )
      .join('')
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
    return [
      canvas,
      box(
        'row cp-dim',
        '<span>车高 ' + meters(car.height) + '</span><span>车宽 ' + meters(car.width) + '</span>'
      ) +
        park +
        (blocked
          ? speech(blocked) + '<p>值守员把单夹到了雨刷下。</p>'
          : q
            ? '<p>还在上一排。上车后可以换位。</p>'
            : (Camp.previous(s) ? '<p>车还在另一边。选好位再开过去，要 5 分钟和半公里油电。</p>' : '') +
              box('bays', signs)) +
        box('row cp-fare', '<span>' + places[c.kind] + '</span><b>' + fee + '</b>'),
      notice ||
        CabinAir.warning(s) ||
        (Camp.curb(c.kind) ? Parking.scout(s, s.loc).text : '入口亮着绿灯。车身两侧的白线已经扫过雪。'),
    ]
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
    const steer = wheel.map((n, i) => act('camp:steer:' + i, n, '', pressed(i === c.steer + 2))).join('')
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
    return [
      art.drive(s, q),
      box(
        'radar',
        '<span>左侧<b>' +
          radar(q.left) +
          '</b></span><span>后距<b>' +
          radar(q.back) +
          '</b></span><span>右侧<b>' +
          radar(q.right) +
          '</b></span>'
      ) +
        box(
          'helm',
          act('camp:steer:2', art.wheel(c.steer), 'cp-rim', 'aria-label="拖方向盘，点按回正"') +
            box(
              'gear',
              act('camp:roll:ahead', '↑ 前进') +
                act('camp:roll:pull', '微进') +
                act('camp:roll:back', '↓ 倒车', 'cp-go') +
                act('camp:roll:inch', '微倒')
            )
        ) +
        box('steer', steer) +
        box('row cp-angle', '<span>' + heading + '</span><span>方向盘 · ' + wheel[c.steer + 2] + '</span>') +
        act('camp:brake', 'P　拉手刹', q.issue ? 'cp-stop' : 'cp-gold') +
        '<small class="cp-key">← → 转向　空格回正　↑ ↓ 挪车　P 驻车</small>',
      message,
    ]
  }
  function windshield(s, ui, m) {
    const { act } = ui
    const c = s.campShift
    const cloth = Fabrics.gear(s).cloth
    const label = cloth ? '擦水布' : '旧报纸'
    const can = (i) => m.water >= 1 && !(c.wiped & (1 << i))
    const pane = (i) => ['左窗', '正中', '右窗'][i]
    const areas = [0, 1, 2]
    const wipe = areas
      .map((i) =>
        can(i)
          ? act(
              'camp:wipe:' + i,
              '',
              'cp-hit cp-wipe cp-wipe' + i,
              'tabindex="-1" aria-label="刮' + pane(i) + '"'
            )
          : ''
      )
      .join('')
    const list = areas
      .map((i) => act('camp:wipe:' + i, can(i) ? '刮' + pane(i) : '已擦', '', can(i) ? '' : 'disabled'))
      .join('')
    const l = Camp.layout(s)
    const b = Camp.bay(s)
    const visible = m.water < 20 || !!(c.wiped & 1)
    const sign =
      b.type === 'bus' && !l.gone
        ? visible
          ? l.bus[0] + ' · ' + W.clock(l.depart) + ' 发车'
          : '左窗一层白，班车的发车牌看不清。'
        : sound(s)
    const vent = m.vent ? '合上风口' : '打开风口'
    const shade = c.shade ? '翻起遮阳板' : '压下遮阳板'
    return [
      art.glass(s, m) +
        wipe +
        act('camp:vent', '', 'cp-hit cp-vent', 'tabindex="-1" aria-label="' + vent + '"') +
        act('camp:shade', '', 'cp-hit cp-shade', 'tabindex="-1" aria-label="' + shade + '"') +
        act('campview:duck', '', 'cp-hit cp-duck', 'aria-label="拨一下小黄鸭"'),
      box('row', '<strong>' + m.window + '</strong><span>' + label + '</span>') +
        (areas.some(can)
          ? box('three', list) +
            '<small>横拖窗面或分块擦。' +
            (cloth ? '整窗 5 分钟。' : '每块 5 分钟。') +
            '</small>'
          : '') +
        box('two', act('camp:vent', vent + ' · 5 分') + act('camp:shade', shade)) +
        box('row cp-quiet', act('camp:listen', '听一听') + '<span>' + sign + '</span>') +
        (c.heard && visible && b.type === 'bus' && !l.gone ? '<small>' + l.bus[1] + '</small>' : ''),
    ]
  }
  function bunk(s, ui, m) {
    const { act } = ui
    const c = s.campShift
    const shade = Thermal.info(s)
    const cloth = shade.hung ? '收起保温帘' : '挂上保温帘'
    const bed = W.spread(s.bed)
    const has = s.bed !== 'removed'
    const ready = bed ? '摊平被角' : has ? '放下寝具 · 10 分' : '放倒座椅'
    const id = bed ? 'spread' : has ? 'lay' : 'seat'
    const pillow = (side, cls = '') =>
      act(
        'camp:head:' + side,
        cls ? '' : '枕头靠' + (side === 'front' ? '车头' : '尾门'),
        cls,
        cls
          ? 'tabindex="-1" aria-label="' + (side === 'front' ? '枕头靠车头' : '枕头靠尾门') + '"'
          : pressed(c.head === side)
      )
    const floor = c.rest
      ? pillow('front', 'cp-hit cp-front') + pillow('rear', 'cp-hit cp-rear')
      : act(
          'camp:bed:' + id,
          '',
          'cp-hit cp-bed ' + (bed || !has ? '' : 'cp-folded'),
          'aria-label="' + ready + '" tabindex="-1"'
        )
    const spread = !c.rest
      ? box(
          'two cp-mat',
          act('camp:bed:' + id, ready, 'cp-go') + (!bed && has ? act('camp:bed:seat', '放倒座椅') : '')
        )
      : box('two', pillow('front') + pillow('rear'))
    const hooks = shade.owned
      ? act('camp:drape', '', 'cp-hit cp-hook', 'tabindex="-1" aria-label="' + cloth + '"')
      : ''
    const towel = shade.owned
      ? box('row cp-quiet', act('camp:drape', cloth + ' · 10 分') + '<span>' + shade.label + '</span>')
      : ''
    return [
      art.berth(s, m) + floor + hooks + act('campview:cup', '', 'cp-hit cp-cup', 'aria-label="摸摸杯沿"'),
      box(
        'row',
        '<span>' + (has ? W.bedName(s) : '驾驶室 · 双座') + '</span><strong>' + (has ? m.bed : '') + '</strong>'
      ) +
        spread +
        towel +
        box(
          'row cp-quiet',
          act('camp:listen', '听一听') + '<span>' + m.window + ' · ' + (m.vent ? '风口开' : '风口关') + '</span>'
        ),
    ]
  }
  function cabin(s, ui) {
    const c = s.campShift
    const { act } = ui
    const m = Moisture.meter(s)
    const glass = tab === 'glass'
    const [scene, tools] = glass ? windshield(s, ui, m) : bunk(s, ui, m)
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
    const sleep = act(
      final,
      (n ? '躺下' : '歇脚') + ' · ' + price,
      'cp-gold',
      c.head && !problem && afford ? '' : 'disabled'
    )
    const last = problem || (!afford ? '得先凑够泊位费。' : '') || CabinAir.warning(s) || notice || sound(s)
    return [
      scene,
      box(
        'two cp-tab',
        act(glass ? 'campview:tab' : 'campview:bed', '货厢铺位', '', pressed(!glass)) +
          act(glass ? 'campview:glass' : 'campview:tab', '前挡与风口', '', pressed(glass))
      ) +
        tools +
        box('row cp-fare', '<span>' + places[c.kind] + '</span><b>' + limit + '</b>') +
        (glass && !c.head ? act('campview:tab', '回后排安顿', 'cp-go') : sleep),
      last,
    ]
  }
  function slip(s, ui) {
    const c = s.campShift
    const paid = c.kind === 'permit'
    return [
      art.counter(s) +
        (paid ? ui.act('permit', '', 'cp-hit cp-tear', 'aria-label="抽出日票" tabindex="-1"') : ''),
      '<strong>' +
        places[c.kind] +
        '</strong>' +
        '<p>' +
        (paid
          ? '领票起 ' + Parking.hours(s) + ' 小时可离场再进。06:00 至 18:00 可在票内休息，留宿另计。'
          : '这条街没有停车线。留神路边的巡查车。') +
        '</p>' +
        ui.act(c.kind, paid ? '取日票 · ¥' + Parking.dayRate(s) : '熄火，往路口看看', 'cp-gold'),
      paid ? '小票口的纸露出了一截。' : Parking.scout(s, s.loc).text,
    ]
  }
  function view(s, ui) {
    const c = s.campShift
    if (!c) return ['停车', Parking.view(s, ui)]
    const fn = { choose: choice, drive, cabin, slip }[c.stage]
    const [image, desk, text] = fn(s, ui)
    const weather = W.weather(s)
    const place = Camp.bay(s)
    const lot = Parking.summary(s).split(' · ')[0]
    activeStage = c.stage
    const title =
      (Camp.curb(c.kind) ? W.zones[s.loc][0] + ' · 背街' : lot) +
      '\n' +
      (c.stage === 'choose' ? '选泊位' : place.id < 0 ? '原地' : number(place.id) + ' 号 · ' + place.name)
    const back = c.stage === 'drive' ? '退出车位' + (c.moves.length ? ' · 2 分' : '') : '换一排 · 5 分'
    const again = c.stage !== 'choose' && !Camp.reason(s)
    const exit =
      (Camp.ticket(c.kind) ? '回停车表' : '回睡觉页') + (c.stage === 'drive' && c.moves.length ? ' · 2 分' : '')
    const rail = box('foot', (again ? ui.act('camp:again', back) : '') + ui.act('camp:leave', exit))
    return [
      title,
      box(
        'room cp-' + c.stage,
        box(
          'strip',
          '<strong>' +
            W.clock(s.t) +
            '</strong><span>' +
            weather.sky +
            '　' +
            weather.temp +
            '℃</span><span>' +
            weather.dir +
            ' ' +
            weather.wind +
            ' m/s</span>'
        ) + box('layout', box('visual', box('scene', image) + speech(text)) + box('controls', desk + rail))
      ),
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
        tool.querySelector('svg').style.transform = 'rotate(' + ((point(e) - 2) * 59 - fromAngle * 59) + 'deg)'
      if (tool.matches('.cp-vent,.cp-hook,.cp-bed,.cp-rear,.cp-front')) {
        const shift = room.querySelector(
          tool.matches('.cp-bed') ? '.cp-quilt' : tool.matches('.cp-hook') ? '.cp-drape' : '.cp-cushion'
        )
        if (shift)
          shift.style.translate = Math.max(-60, Math.min(60, dx)) + 'px ' + Math.max(-32, Math.min(32, dy)) + 'px'
      }
    })
    room.addEventListener('pointercancel', () => {
      origin = null
      for (const item of room.querySelectorAll('.cp-cleared')) item.classList.remove('cp-cleared')
      for (const item of room.querySelectorAll('.cp-rim svg,.cp-cushion,.cp-drape,.cp-quilt'))
        item.removeAttribute('style')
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
        click('camp:head:' + (e.clientY < pos.y + pos.height * 0.75 ? 'front' : 'rear'))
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
      if (bump) room.classList.add('cp-bump')
    } else sheet.onkeydown = null
    if (reset || !same) {
      room.closest('.scroll').scrollTop = 0
      if (motionOK) scene.classList.add('cp-enter')
    }
    if (motionOK) {
      room.classList.add('cp-live')
      if (motion) room.classList.add('cp-do-' + motion)
      if (fromCar) {
        const car = room.querySelector('.cp-car')
        if (car) {
          const p = car.transform.baseVal.getItem(0).matrix
          const body = car.firstElementChild
          const angle = body.transform.baseVal.getItem(1).angle
          body.animate(
            [
              { transform: 'rotate(' + ((-fromCar.a * 180) / Math.PI - angle) + 'deg)' },
              { transform: 'rotate(0)' },
            ],
            { duration: 190, easing: 'ease-out', composite: 'add' }
          )
          car.animate(
            [
              { transform: 'translate(' + (fromCar.x - p.e) + 'px, ' + (fromCar.y - p.f) + 'px)' },
              { transform: 'translate(0,0)' },
            ],
            { duration: 190, easing: 'ease-out', composite: 'add' }
          )
        }
      }
    }
    drag(room, !motionOK)
    reset = false
    motion = ''
    fromCar = null
  }
  document.addEventListener('pointerup', release, true)
  document.addEventListener('pointercancel', release, true)
  document.addEventListener('visibilitychange', release)
  globalThis.addEventListener('blur', release)
  globalThis.CampRoom = Object.freeze({ view, select, enter, mount, after, confirm, pause: release })
})()

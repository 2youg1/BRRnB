;(() => {
  'use strict'
  const $ = (s) => document.querySelector(s)
  const root = $('#scene'),
    panels = $('#panels'),
    theme = $('#theme'),
    I = Icon
  const {
    when,
    day,
    clock,
    minute,
    date,
    forecast,
    road,
    power,
    level,
    zones,
    apps,
    orders,
    loadMin,
    shop,
    owned,
    shopKeys,
    service,
    holidays,
    hm,
    D,
    H,
  } = W
  const slot = Slot.open()
  const cfg = {
    sound: true,
    still: matchMedia('(prefers-reduced-motion: reduce)').matches,
    big: false,
    neutral: false,
    ...slot.preferences(),
  }
  let onStreet = false
  let openingTerms = Benefits.setup()
  let s = null,
    path = [],
    pending = null,
    toastId,
    previous = '',
    priorPane = '',
    recent = '',
    lastPick = 0
  const accountAlert = $('#account-alert')
  let banTimer,
    unreadBan = false
  function clearBan() {
    clearTimeout(banTimer)
    accountAlert.replaceChildren()
    unreadBan = false
  }
  function applyStep(next, events) {
    if (!s.prologue && !s.aiAccount?.m?.banned && next.aiAccount?.m?.banned) unreadBan = true
    s = next
    if ((unreadBan || accountAlert.firstChild) && !s.aiAccount?.m?.banned) {
      if (accountAlert.querySelector('.qd-meme') || unreadBan) clearBan()
    }
    const ban = unreadBan && power(s).usable
    const reply = events.some((e) => e.title === '邮件 · Misanthropic')
    if (!ban && !reply) return
    clearBan()
    accountAlert.innerHTML =
      '<div>新邮件 · Misanthropic<button aria-label="收起邮件通知">' +
      I('close') +
      '</button></div>' +
      (ban ? AskDesk.banPicture() : '') +
      (AIAccount.canRead(s) ? AskDesk.mailLink(s) : '<small>手机 → 邮件</small>')
    banTimer = setTimeout(clearBan, 8500)
  }
  accountAlert.addEventListener('click', clearBan)
  function persist(fresh = false) {
    if (!s) return
    const prior = slot.notice
    slot.write(s, fresh)
    if (slot.notice && slot.notice !== prior) show(slot.notice, true)
  }
  const cash = (n) =>
    '¥' + (n / 100).toLocaleString('zh-CN', { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 })
  const fee = (n) => '¥' + n
  const act = (id, str, cls = '', attr = '') =>
    '<button data-go="' + id + '" class="' + cls + '" ' + attr + '>' + str + '</button>'
  const icon = (id, i, label) => act(id, I(i), 'icon-btn', 'aria-label="' + label + '" title="' + label + '"')
  const row = (id, title, detail = '', val = '', ico = '', cls = '') =>
    act(
      id,
      (ico ? I(ico) : '') +
        '<span><b>' +
        title +
        '</b>' +
        (detail ? '<small>' + detail + '</small>' : '') +
        '</span>' +
        (val ? '<strong>' + val + '</strong>' : I('arrow')),
      'row ' + cls
    )
  const tag = (t) => '<span class="tag">' + t + '</span>'
  const line = (a, b = '') => '<div class="line"><span>' + a + '</span><b>' + b + '</b></div>'
  const note = (t) => '<p class="note">' + t + '</p>'
  const label = (t) => '<h3>' + t + '</h3>'
  const primary = (id, t) => act(id, t, 'primary')
  const money = (n) => (n === 0 ? '' : n > 0 ? '+' : '−') + cash(Math.abs(n))
  const timeLeft = (m) =>
    m >= 60 ? Math.floor(m / 60) + ' 小时' + (m % 60 ? ' ' + (m % 60) + ' 分' : '') : m + ' 分钟'
  const get = () => path.at(-1) || ''
  const isPhone = (p) =>
    p === 'vitals:body' ||
    p === 'weather:info' ||
    ['phone', 'plans', 'plan', 'app', 'battery', 'assistant', 'aiMail', 'benefits', 'wallet'].includes(
      p.split(':')[0]
    )
  const stage = () => (!s ? 'title' : onStreet || s.prologue ? 'porch' : s.mode)
  const show = (t, warn = false) => {
    const box = $('#notice')
    box.innerHTML = (warn ? I('warn') : I('check')) + '<span></span>'
    box.lastElementChild.textContent = t
    box.className = 'visible' + (warn ? ' rejected' : '')
    clearTimeout(toastId)
    toastId = setTimeout(() => (box.className = ''), 3900)
  }
  function pauseScene() {
    document.body.classList.toggle('ob-paused', document.hidden)
    Foley.pause(document.hidden || (!!s?.prologue && root.inert))
  }
  function syncAudio() {
    const enabled = cfg.sound && !document.hidden
    Foley.sync(s, cfg.sound, Radio.status().volume, cfg.still)
    pauseScene()
    if (s && !s.prologue) {
      theme.pause()
      Radio.sync({
        world: s,
        hour: Math.floor(minute(s) / 60),
        weather: forecast(s).sky,
        temp: W.temperature(s),
        day: day(s),
        area: zones[s.loc][0],
        night: minute(s) >= 1140 || minute(s) < 360,
      })
      Radio.enable(enabled)
    } else {
      Radio.title(theme, enabled && !s)
    }
  }
  document.addEventListener('visibilitychange', syncAudio)
  document.addEventListener('radio-request-enable', () => {
    cfg.sound = true
    savePrefs()
    syncAudio()
  })
  function savePrefs() {
    document.body.classList.toggle('still', cfg.still)
    document.body.classList.toggle('large', cfg.big)
    slot.configure(cfg)
  }

  const heroPhoto = (id, role) => Expressions.photo(s, id, role)
  function card() {
    return act(
      'nav:vitals',
      heroPhoto() +
        '<span><b>享平　·　' +
        clock(s.t) +
        '　身体观察</b><small>' +
        (s.rhinitis?.burden >= 33 && Frost.sensation(s) < 3 ? Rhinitis.symptom(s.rhinitis) : Exposure.status(s)) +
        '</small></span>',
      'mood'
    )
  }
  function title() {
    return (
      '<div class="corner controls">' +
      icon('sound', cfg.sound ? 'sound' : 'mute', cfg.sound ? '关闭音乐' : '开启音乐') +
      icon('full', 'full', '全屏') +
      '</div>' +
      Masthead.view(slot.value, { act, I })
    )
  }
  const battery = () => {
    if (s.phoneOff) return '<span>关机</span>'
    const v = power(s).percent
    return '<span class="meter ' + (v < 20 ? 'low' : '') + '"><i style="--p:' + v + '%"></i>' + v + '%</span>'
  }
  function hud() {
    const m = date(s.t),
      w = W.weather(s)
    return (
      '<div class="hud"><div class="hudblock">' +
      (s.mode === 'office' ? '<button class="calendar" data-go="nav:history">' : '<div class="calendar">') +
      '<b class="watch">' +
      clock(s.t) +
      '</b><span class="date">' +
      m.md +
      ' ' +
      m.week +
      '<br>第 ' +
      day(s) +
      ' 天 ' +
      (holidays[day(s)] || '') +
      '</span>' +
      (s.mode === 'office' ? '</button>' : '</div>') +
      act(
        'nav:weather',
        I(w.sky === '晴' ? 'sun' : w.sky === '多云' ? 'cloud' : 'snow') +
          '<span>' +
          Math.round(w.temp) +
          '°C<small>' +
          w.sky +
          '</small></span>',
        'temp',
        'aria-label="街区气象"'
      ) +
      '</div>' +
      '<div class="rightside">' +
      act(s.mode === 'city' ? 'nav:wallet' : 'nav:receipts', I('wallet') + cash(s.l.cash), 'money') +
      (s.mode === 'city' ? act('nav:phone', battery(), 'money') : '') +
      icon('nav:settings', 'pause', '暂停与设置') +
      '</div></div>'
    )
  }
  function porch() {
    if (s.prologue) return Arrival.view(s, ui, heroPhoto)
    return (
      '<div class="porch-line">' +
      icon('nav:radio', 'sound', '车载电台') +
      act('depart', I('back') + '离开', 'glass') +
      '</div>'
    )
  }
  function office() {
    return (
      hud() +
      Desk.view(s, ui) +
      Arrival.scene(s, heroPhoto, Object.keys(s.items)) +
      '<div class="leave">' +
      act('nav:items', '离职箱 ' + I('box'), 'glass') +
      act('leave', '封箱离开 ' + I('arrow'), 'gold') +
      '</div></div>'
    )
  }
  const stationIcon =
    '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true" fill="currentColor"><path d="M3 9h3v7H3zM8 4h3v17H8zM13 7h3v11h-3zM18 10h3v5h-3z"/></svg>'
  function incidents(list = W.issues(s)) {
    return (
      Pressures.view(s, ui) +
      list
        .map(
          (e) =>
            '<article>' +
            label(e.title) +
            tag(e.major ? date(e.at).md + ' 起' : '今天') +
            note(
              e.body +
                (e.major
                  ? ''
                  : e.type === 'paper'
                    ? ' 首次装货或理货多等 ' +
                      e.delay +
                      ' 分钟，持工牌签到只需 ' +
                      Incidents.paper(s).delay +
                      ' 分钟。'
                    : ' 额外用时 ' + e.delay + ' 分钟。')
            ) +
            (e.type === 'tire'
              ? row(
                  'workshop:call:' + e.key,
                  e.remedy,
                  '联系流动师傅 · 共 ' + e.min + ' 分钟',
                  fee(e.price),
                  'tool'
                )
              : row('resolve:' + e.key + ':cash', e.remedy, e.min + ' 分钟', fee(e.price))) +
            (e.tool ? row('resolve:' + e.key + ':self', '自己动手修理', '工具箱 · 155 分钟', '', 'tool') : '') +
            '</article>'
        )
        .join('') +
      primary('close', '先这样过')
    )
  }
  function city() {
    const job = s.job
    const left = !s.phoneOff && power(s).usable && AIAccount.countdown(s)
    const news = W.pressures(s).concat(W.issues(s))
    const unread = Pressures.recent(s, Math.max(0, s.t - W.D)) || news.some((e) => e.at > s.t - W.D)
    return (
      hud() +
      '<div class="field-tools">' +
      Kitbag.feelings(s, { act, I }) +
      Atlas.key('pin') +
      act('nav:maptools', I('list') + '更多' + (unread ? '<i class="journal-dot"></i>' : ''), 'map-more') +
      '</div>' +
      Atlas.view(s) +
      '<div class="bottom">' +
      (s.bench || s.shift
        ? act(
            'nav:shift',
            I('clock') +
              (s.bench?.job.name || (s.shift.academy ? Academy.plan(s).name : Trades.all[s.loc].name)) +
              ' · 继续当班' +
              I('arrow'),
            'activejob'
          )
        : job
          ? act(
              'nav:job',
              I('box') +
                job.name +
                '　' +
                (s.loaded
                  ? '去交付'
                  : job.replyBy && s.t >= job.callAt && power(s).usable
                    ? clock(job.replyBy) + ' 前回电'
                    : hm(job.close * 60) + ' 前到场') +
                I('arrow'),
              'activejob'
            )
          : s.parcel
            ? act(
                'nav:person:' + s.parcel.id,
                I('box') + Faces.all[s.parcel.id].parcel + ' · ' + when(s.parcel.until) + ' 前',
                'activejob'
              )
            : CatView.map(s, ui)) +
      '<div class="dock">' +
      [
        ['area:' + s.loc, 'street', '街边'],
        ['cargo', 'truck', '货厢'],
        ['phone', 'phone', '手机'],
        ['items', 'pack', '随身'],
        ['rest', 'night', '睡觉'],
      ]
        .map(([a, i, t]) =>
          act(
            'nav:' + a,
            I(i) +
              '<span>' +
              t +
              '</span>' +
              (a === 'phone' && left ? '<time class="ai-remaining">' + left + '</time>' : ''),
            'dockbtn',
            a === 'phone' && left
              ? 'aria-label="手机，CloseSI 距零点到期还有 ' + left + '" title="大白龙 · 距零点到期 ' + left + '"'
              : ''
          )
        )
        .join('') +
      '</div></div>' +
      '<div class="radiolink">' +
      act('nav:radio', stationIcon + '<span id="playing">车载电台</span>', 'radioBtn') +
      '</div>' +
      '<div class="cornerTools">' +
      Atlas.key() +
      icon('nav:time', 'street', '打发时间') +
      act(
        'nav:history',
        I('list') + (unread ? '<i class="journal-dot"></i>' : ''),
        'icon-btn',
        'aria-label="日记" title="日记"'
      ) +
      '</div>'
    )
  }
  function ending() {
    return Coda.view(s, { act, primary, row, line, I, cash, timeLeft, town, ribbonLink, note })
  }
  function render() {
    const st = stage()
    if (st !== previous) {
      previous = st
      root.className = st
    }
    $('#art').className = st
    if (st === 'title') Masthead.mount(slot.value, cfg.still)
    else Masthead.clear()
    if (st === 'end') Coda.mount(s, cfg.still)
    else Coda.clear()
    $('#weather').className =
      st === 'porch'
        ? 'porch ' + (!s.prologue && (minute(s) >= 1080 || minute(s) < 360) ? 'nightfall' : '')
        : st === 'city'
          ? 'daytime ' +
            (minute(s) >= 1080 || minute(s) < 360
              ? 'nightfall'
              : minute(s) > 960 || minute(s) < 480
                ? 'dusk'
                : '')
          : st
    Shell.scene({ title, porch, city, office, end: ending }[st]())
    Rime.apply(st === 'city' ? s : null, cfg)
    Atlas.mount(st === 'city' ? s : null, { still: cfg.still, big: cfg.big })
    animateCity(st, s ? forecast(s).sky : '小雪', cfg.still)
    drawPanel()
    syncAudio()
    updateRadio()
    if (s?.prologue) {
      const btn = $('.ob-next')
      btn?.focus({ preventScroll: true, focusVisible: false })
      const drive = $('.ob-drive')
      if (drive && !cfg.still)
        drive.addEventListener(
          'animationend',
          () => {
            if (btn?.isConnected && !root.inert && !document.hidden) btn.click()
          },
          { once: true }
        )
    }
  }
  function updateRadio() {
    const target = $('#playing')
    if (target)
      target.textContent =
        Airwave.waiting(s) && Airwave.parked(s)
          ? '夜泊 · 有回信'
          : Radio.status().playing
            ? Radio.status().title
            : '车载电台'
  }
  setInterval(updateRadio, 1000)
  function transition(text) {
    const cover = $('#transition')
    cover.innerHTML = '<b>' + text + '</b>'
    cover.getAnimations().forEach((a) => a.cancel())
    if (!cfg.still)
      cover.animate([{ opacity: 1 }, { opacity: 0.96, offset: 0.27 }, { opacity: 0 }], {
        duration: 840,
        easing: 'cubic-bezier(.32,0,.22,1)',
      })
  }
  const feedback = (value) => {
    if (cfg.sound) Foley.touch?.(value, s, cfg.still)
  }
  const ui = { act, icon, row, label, note, tag, primary, line, travel, timeLeft, fee, feedback, haulLine }
  const town = Town.create(() => s, ui)
  let windowDays = 7,
    inspectDay = null
  const ribbonLink = () => row('nav:ribbon', '行车纸带', '逐日查看时间与收支', '', 'list')
  function carBill() {
    const owing = Garage.arrears(s)
    const bill = Garage.schedule(s).find((r) => r.left)
    return bill
      ? row(
          'nav:garage',
          owing ? '车款逾期 · 暂停周转' : '车款 · 第 ' + bill.number + ' 期',
          when(Garage.due(s)) + (owing ? ' 再扣' : ' 代扣'),
          cash(owing || bill.left),
          'truck'
        )
      : ''
  }
  function bank() {
    const l = s.l,
      q = Ledger.quote(l, s.t),
      c = l.contract
    const bill = Ledger.nextBill(l)
    if (l.debt)
      return (
        Solvency.link(s, ui) +
        (bill ? line('手机账单 · ' + when(bill.due), cash(bill.amount)) : '') +
        note(
          '合同本金 ' +
            cash(c.principal) +
            '，固定利息 ' +
            cash(c.interest) +
            '。劳动收入到账代扣 25%，' +
            when(l.maturity) +
            ' 起代扣 40%，直至清偿。'
        ) +
        (level(s, 'bank') === 1 ? '' : row('repay:app', '提前结清', '固定利息不退', cash(l.debt)))
      )
    if (level(s, 'bank') === 1) return ''
    if (Garage.arrears(s)) return carBill()
    if (Solvency.freeze(s)) return Solvency.link(s, ui) + note(Solvency.freeze(s))
    if (!q.available) return note(q.reason || '本日暂无可用额度。')
    const amounts = Ledger.amounts(l, s.t)
    return (
      label('周转款 · 28 天') +
      (q.limited ? note(q.limited) : '') +
      amounts
        .map((n) =>
          row(
            'loan:app' + (n === q.available ? '' : ':' + n / 100),
            '借 ' + cash(n),
            '首期 ' + when(Ledger.firstBill(s.t)),
            '利息 ' + cash(Ledger.interest(n, q.rate))
          )
        )
        .join('')
    )
  }
  const job = (j, reserved, remote) => Workdesk.job(s, ui, j, reserved, remote)
  function haulLine(j) {
    const q = j.route || road(s, j.from, j.to, true)
    return q.energy
      ? line(q.energy.km + ' 公里 · ' + q.energy.usage + ' ' + q.energy.unit, '路耗约 ¥' + q.energy.total) +
          (q.fee ? line(s.loaded ? '已预付' : '出发前需付', fee(q.fee)) : '')
      : ''
  }
  function buyRows(list) {
    return list
      .filter((k) => !owned(s, k))
      .map((k) => {
        const q = Supply.shop(s, k, false)
        if (k === 'heat') {
          const limit = Provisions.canReceive(s, [{ id: 'd06', qty: shop[k][3] }])
          if (limit) return line(shop[k][0], limit)
        }
        if (!q.stock)
          return line(shop[k][0], q.reason || ['售罄', Supply.arrival(s, q)].filter(Boolean).join(' · '))
        const detail = [
          k === 'meals' ? Pantry.tag(s, 'local') : Fabrics.tag(k),
          Number.isFinite(q.stock) ? '余 ' + q.stock + ' 组' : '',
        ]
          .filter(Boolean)
          .join(' · ')
        return row('buy:' + k + ':local', shop[k][0], detail, fee(q.price))
      })
      .join('')
  }
  const soup = () =>
    row(
      'nav:galley',
      Galley.shop(s),
      Winter.kitchen(s).reason || (s.loc === 1 ? '鱼丸汤面' : '热汤面') + ' · ' + fee(W.bowlPrice(s)),
      '进店',
      'food'
    )
  const C = Shangnanze
  const lodging = (n) => {
    if (!C.rooms[n]) return ''
    const quote = W.lodging(s, n)
    return row(
      'nav:inn',
      C.lodging(n),
      quote.reason,
      quote.covered ? '已入住' : quote.open ? fee(quote.fee) : '',
      'night'
    )
  }
  const powerBankLink = () => {
    const r = Charging.status(s)
    if (r) return row('charge:return', '归还充电宝', '已计 ¥' + r.fee, '退 ¥' + r.refund, 'battery')
    const q = Charging.tariff(s)
    return row(
      'charge:street',
      '共享充电宝',
      Charging.shared + ' W · 每半小时 ¥' + q.rate,
      q.extra ? '加收 ¥' + q.extra : '可用现金',
      'battery'
    )
  }
  const car = () => Garage.model(s) !== 'none'
  const secondhand = () => Workdesk.resaleLink(s, ui)
  const dealer = () =>
    row(
      'nav:garage',
      '二手车行',
      Garage.name(s) + (Garage.debt(s) ? ' · 余欠 ' + cash(Garage.debt(s)) : ''),
      '',
      'truck'
    )
  const cookLink = () => {
    const count = Kitchen.boxes(s).length
    return row(
      'nav:kitchen',
      count ? '灶上与饭盒' : '做一顿饭',
      count ? '自制餐 · ' + count + ' 份' : '找热水 · 借灶 · 自炊',
      '',
      'food'
    )
  }
  const foodBag = () =>
    row(
      'nav:pantry',
      '食袋与日用',
      [Pantry.summary(s), Provisions.summary(s)].filter(Boolean).join(' · '),
      '',
      'food'
    ) + Stalls.link(s, ui)
  const markets = () =>
    Workdesk.markets(s, ui) +
    row(
      'nav:aisle:depot',
      Retail.store(s, 'depot').name + ' · 门市提货',
      '全天 · ' +
        shopKeys(s)
          .slice(0, 3)
          .map((k) => shop[k][0])
          .join('、') +
        '等',
      '进店',
      'shop'
    )
  const supplyLink = () => row('nav:supply', '进货簿', zones[s.loc][0], '', 'list')
  const provisions = () =>
    foodBag() +
    supplyLink() +
    Pantry.counter(s, ui) +
    (Grocer.channels(s).some((v) => ['shop', 'mart'].includes(v.id) && !v.reason) ? Kitbag.warmers(s, ui) : '')
  function shelterRows() {
    const option = (kind, title) => {
      const q = W.shelter(s, kind === 'heat')
      if (q.ticket?.issue) return note(q.ticket.issue)
      const cost = q.fee ? ' · 泊位 ¥' + q.fee : ''
      return row('shelter:' + kind, title, q.text + cost, timeLeft(q.min), kind === 'heat' ? 'jacket' : 'truck')
    }
    return option('plain', '留在车里') + (!LocalHeat.patchIssue(s) ? option('heat', '拆一片暖贴') : '')
  }
  function travel(n) {
    const r = road(s, s.loc, n)
    const text = r.energy ? r.energy.km + ' 公里 · 路耗约 ¥' + r.energy.total : fee(r.fee)
    return (
      line(r.via, timeLeft(r.min) + ' · ' + text) +
      (r.energy && r.fee ? line('出发前需付', fee(r.fee)) : '') +
      (r.notice ? note(r.notice) : '') +
      (s.job && !s.loaded && s.job.from === n && s.t + r.min * 60 >= s.job.deadline
        ? note('到达前留单将过期。')
        : '') +
      (s.loaded
        ? row('nav:job', '先送货', s.job.name)
        : (r.energy?.add && s.l.cash < r.fee * 100
            ? row('nav:energy', '出车费不够', '到补给站看看预算和换油班', '进站', 'truck')
            : '') +
          primary(
            'travel:' + n,
            (r.walk ? '步行去' : r.bus ? '乘公交去' : r.energy?.add ? '先补给，再开往' : '开往') + zones[n][0]
          ))
    )
  }
  const jobBoard = (n, freight = false) => Workdesk.board(s, ui, n, freight)
  function facility(n, i) {
    const key = C.roles[n][i],
      here = s.loc === n
    const room = Venues.site(n, i)
    if (room)
      return here
        ? room.id === 'workshop'
          ? Retrofit.link(s, ui)
          : ''
        : line(room.desc, Venues.hours(s, room)) + travel(n)
    const v = W.visitPlan(s, n, i)
    const range = (a, b) => hm(a * 60) + ' — ' + hm(b * 60)
    const spec = {
      jobs: ['现场零工与当日货单', ...C.shifts[n]],
      freight: ['货运窗口 · 当日货单', 6, 21],
      charge: ['共享充电宝 · 可用现金', 0, 24],
      shop: [
        '商店 · ' +
          shopKeys({ ...s, loc: n })
            .map((k) => shop[k][0])
            .join('、'),
        0,
        24,
      ],
      hotel: ['住宿 · 24 小时 ¥' + W.lodging(s, n).price, 0, 24],
      sell: ['回收车用工具箱 · ¥90', 0, 24],
      battery: ['更换电池 · ¥499 · 90 分钟', 9, 20],
    }
    const [desc, start, finish] = v
      ? [v.title + ' · ' + fee(v.fee) + ' · ' + timeLeft(v.min), v.start, v.finish]
      : spec[key]
    const hours = start === 0 && finish === 24 ? '全天' : range(start, finish)
    if (v?.reason) return note(desc + '　' + v.reason) + (here ? '' : travel(n))
    if (!here) return line(desc, hours) + travel(n)
    if (!service(s, n, start, finish) && key !== 'jobs') {
      const openAt = s.t - (s.t % D) + start * H + (minute(s) >= finish * 60 ? D : 0)
      return (
        note(desc + '　' + hours) +
        (openAt > s.t && openAt < W.end && !s.loaded
          ? (level(s, 'fun') && power(s).usable
              ? row('stream:at:' + openAt, '刷到开门', '林檎短剧 · 自动连播', when(openAt), 'phone')
              : '') + row('nav:time', '街上晃悠', '走一圈再回来', '', 'street')
          : '')
      )
    }
    if (v)
      return (
        line('营业时间', hours) +
        (!v.meal && day(s) === s.breakDay
          ? note('今天的空当已经用掉了。')
          : row(
              'visit:' + n + ':' + i,
              v.title,
              timeLeft(v.min) + (v.meal ? ' · 趁热吃' : ' · 暖手机，缓解疲劳'),
              fee(v.fee)
            ))
      )
    switch (key) {
      case 'jobs':
      case 'freight':
        return jobBoard(n, key === 'freight')
      case 'shop':
        return markets() + buyRows(shopKeys(s)) + provisions()
      case 'hotel':
        return lodging(n)
      case 'sell':
        return Salvage.link(s, ui)
      case 'battery':
        return row('replace', '新湾数码 · 交机检测', '换电池 ¥499 · 接口检修 ¥28', '进店', 'battery')
      case 'charge':
        return powerBankLink()
    }
  }
  function destination(n) {
    const place = Places.get(s.waypoint)
    if (place?.zone !== n) return ''
    const address = htmlText(place.name)
    const hours =
      place.kind === 'post'
        ? Post.hours(n)
        : place.kind === 'haven'
          ? '值守员全天在岗'
          : place.kind === 'dorm'
            ? '登记 06:00—18:00'
            : place.kind === 'vet'
              ? StreetCat.clinics[n].hours
              : place.kind === 'clinic'
                ? Outpatient.hours(s, n)
                : place.kind === 'bar'
                  ? '18:00–02:00'
                  : place.kind === 'toilet'
                    ? '全天开放 · ' + fee(Hydration.toilet.fee)
                    : place.kind === 'water'
                      ? '全天开放 · 免费接杯水'
                      : Grocer.channels({ ...s, loc: n }).find(
                          (c) => c.id === place.kind && place.go === 'nav:aisle:' + c.id
                        )?.hours
    const link =
      n !== s.loc
        ? line(address, hours) + travel(n)
        : place.kind === 'toilet'
          ? Exposure.toiletLink(s, ui) || line(address, hours)
          : place.kind === 'water'
            ? Exposure.waterLink(s, ui) || line(address, hours)
            : row(place.go, address, hours, '前往', 'pin')
    return '<div class="am-address">' + link + act('unmark', '移除标记') + '</div>'
  }
  function area(n, selected = -1) {
    const [name, , , , desc] = zones[n],
      sites = C.streets[n],
      here = n === s.loc,
      store = sites[C.roles[n].indexOf('shop')]
    const door = (i) => {
      const room = here && Venues.site(n, i)
      if (!room || (selected === -1 && s.waypoint === 'site' + i + '-' + n)) return ''
      return row(
        'nav:' + room.id,
        sites[i],
        Venues.hours(s, room) + ' · ' + room.desc,
        room.id === 'hike' ? '上步道' : '进店',
        room.icon
      )
    }
    const street =
      '<div class="street-meta"><span>' +
      C.neighborhood[n] +
      '</span><time>' +
      (here ? '所在街区' : '泊位 ' + fee(Parking.nightRate({ ...s, loc: n }))) +
      '　' +
      clock(s.t) +
      '</time></div>' +
      Avenue.view(n, sites, selected, s) +
      '<div class="site-grid">' +
      sites
        .map((title, i) => act('site:' + i, '<i>' + (i + 1) + '</i>' + title, i === selected ? 'chosen' : ''))
        .join('') +
      '</div>'
    if (selected >= 0)
      return (
        street +
        (here && n === 4 && selected === 3 ? Lottery.link(s, ui) : '') +
        (here && { 3: 0, 9: 4, 19: 0 }[n] === selected ? Outpatient.link(s, ui) : '') +
        (here && s.rhinitis && n === 19 && selected === 0 ? Rhinitis.link(s, ui) : '') +
        (here && C.roles[n][selected] === 'jobs' ? Post.link(s, ui) : '') +
        door(selected) +
        town.frontage(n, selected) +
        facility(n, selected) +
        row('site:all', '返回街区总览', name, '', 'back')
      )
    const marked = destination(n)
    if (!here)
      return (
        marked + street + note(desc) + CatView.vetLink(s, ui, n) + (marked ? '' : travel(n)) + town.frontage(n)
      )
    const specific = C.roles[n]
      .map((key, i) =>
        ['fix', 'repair', 'battery', 'hotel', 'bank', 'sell'].includes(key) ? facility(n, i) : ''
      )
      .join('')
    return (
      marked +
      street +
      Pickup.link(s, ui) +
      (s.waypoint !== 'post-' + n ? Post.link(s, ui) : '') +
      CatView.link(s, ui, true) +
      CatView.vetLink(s, ui, n) +
      Parking.claim(s, ui) +
      (car() && !s.parking?.hold
        ? row('nav:energy', '沿街补给站', '全天自助 · 92 号油与直流快充', '进站', 'truck')
        : '') +
      (!['haven-' + n, 'dorm-' + n].includes(s.waypoint) ? Winter.link(s, ui) : '') +
      sites.map((_, i) => door(i)).join('') +
      (HousePower.shops.includes(n) && !s.parking?.hold ? Retrofit.link(s, ui) : '') +
      (Habits.bars[n] && s.waypoint !== 'bar-' + n
        ? row('nav:bar', Habits.bars[n], '18:00–02:00 · 鸡尾酒与吧台招工', '进店', 'cup')
        : '') +
      (n === 3 ? '' : row('nav:teller', Purse.cashpoint(s).name, '现金存取 · 专项代收', '进门', 'wallet')) +
      (s.waypoint === 'toilet-' + n ? '' : Exposure.toiletLink(s, ui)) +
      (s.waypoint === 'water-' + n ? '' : Exposure.waterLink(s, ui)) +
      (Clinic.site(s) && s.waypoint !== 'clinic-' + n ? Outpatient.link(s, ui) : '') +
      Motors.link(s, ui) +
      (s.rhinitis && Rhinitis.clinic(s, n) ? Rhinitis.link(s, ui) : '') +
      row('nav:grid:' + n, '街区公报', Disruption.report(s, 0, n)[0]?.title || '供热 · 水电 · 交通', '', 'list') +
      (n === 0 ? row('porch', '三号公寓', '北岸里巷', '', 'pin') : '') +
      town.frontage(n) +
      markets() +
      (car() ? Energy.link(s, ui) + row('nav:parking', '停车', Parking.summary(s), '', 'truck') : '') +
      jobBoard(n) +
      label('附近') +
      ([0, 4].includes(n) ? dealer() : '') +
      (n === 14 ? Salvage.link(s, ui) : '') +
      ([4, 14].includes(n) ? secondhand() : '') +
      (n === 4 ? Lottery.link(s, ui) : '') +
      specific +
      (C.roles[n].includes('meal') || s.waypoint === 'noodles-' + n ? '' : soup()) +
      powerBankLink() +
      label(store) +
      buyRows(shopKeys(s)) +
      provisions()
    )
  }
  const doorText = () =>
    s.door >= 4 ? '合到一半又弹开' : s.door >= 2 ? '锁舌有点涩' : s.door ? '落锁有一声轻响' : '锁扣严丝合缝'
  const odorText = () => (s.odor >= 2 ? '垫布里渗出鱼腥味' : s.odor ? '地板上有一圈潮印' : '干燥，无异味')
  const cargo = () => Logbook.cargo(s, { ...ui, car, dealer, cabinLink, foodBag, doorText, odorText, town })
  const cabinLink = () =>
    !s.loaded ? row('nav:cabin', car() ? '车窗与寝具' : '手机维护', Moisture.summary(s), '', 'truck') : ''
  const handset = () => Handset.view(s, { ...ui, icon, buyRows, cabinLink, bank, cash, money, battery })
  function resume() {
    clearBan()
    onStreet = false
    s = structuredClone(slot.value)
    path = s.mode === 'city' && (s.bench || s.shift) ? ['shift'] : []
    render()
  }
  async function copySeed() {
    const node = $('#world-seed')
    if (!node || !slot.value) return
    try {
      await navigator.clipboard.writeText(WorldSeed.code((s ?? slot.value).seed))
      show('世界种子已复制，开局时可粘贴到工资单。')
    } catch {
      if (!node.isConnected) return
      const range = document.createRange()
      range.selectNodeContents(node)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      show('已选中世界编号，请手动复制。')
    }
  }
  function downloadSave(share) {
    if (!slot.value) return
    try {
      const data = Slot.exportText(slot.value, share)
      const file = new Blob([data], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      const stamp = '第' + day(slot.value) + '天-' + clock(slot.value.t).replace(':', '')
      link.download =
        'BRRnB-' + (share ? '副本-' : '备份-') + stamp + '-' + WorldSeed.code(slot.value.seed) + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      if (file.size > Slot.limit) show('已请求下载。这份档案超过导入上限，请保留原进度。', true)
      else show(share ? '正在下载分享副本，已略去问津对话。' : '正在下载完整备份，包含问津对话。')
    } catch {
      show('未能导出存档，请检查浏览器的下载设置。', true)
    }
  }
  function importSave() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      if (file.size > Slot.limit) return show('文件超过 3 MB，请选择游戏导出的 JSON。', true)
      try {
        const { state, reason } = Slot.read(await file.text())
        if (!state) return show(reason, true)
        if (get() !== 'settings' || pending) return
        const replacing = slot.value
        const caption = when(state.t) + ' · ' + zones[state.loc][0] + ' · ' + cash(state.l.cash)
        const journal = state.chats
          ? '含问津对话。'
          : replacing?.chats
            ? '不含问津对话。载入后，本机的对话也会被替换。'
            : '不含问津对话。'
        const action = replacing
          ? '将替换本机第 ' + day(replacing) + ' 天 ' + clock(replacing.t) + ' 的进度。'
          : '从这份存档继续。'
        const body =
          note(caption) +
          note(WorldSeed.code(state.seed)) +
          note(journal) +
          note(action) +
          (replacing ? act('backuphere', '先下载当前进度', 'glass') : '')
        ask(
          '载入第 ' + day(state) + ' 天的存档？',
          action,
          '载入',
          () => {
            const result = slot.replaceImport(state)
            if (!result.ok) {
              drawPanel()
              show(result.reason, true)
              return
            }
            resume()
          },
          body,
          'save-ticket'
        )
      } catch {
        show('读不到这份存档。原进度未变。', true)
      }
    }
    input.click()
  }
  function deck() {
    return { s, saved: slot.value, cfg, act, row, primary, icon, I, when, storage: slot.notice }
  }
  function instrumentLinks(k, source) {
    const own = k === 'body',
      tier = source ? W.instrument(s, k) : 0
    const warning = s.bench || s.shift || s.mode !== 'city'
    const link = warning
      ? ''
      : source
        ? row('nav:plan:' + k, '管理套餐', apps[k][0] + ' · 订阅与升级')
        : power(s).usable
          ? row(
              'app:' + k,
              level(s, k) ? '连接' + apps[k][0] : '查看' + apps[k][0] + '套餐',
              level(s, k) ? '已订阅' : apps[k][5],
              '',
              k
            )
          : note('手机没电了。')
    const action =
      own && s.mode === 'city' && !s.bench && !s.shift && path.at(-2) !== 'care'
        ? row('nav:care', '补给与休息', '喝水 · 暖手 · 活动肩背 · 晾衣')
        : ''
    return (
      (tier === 3 ? (own ? '' : Projection.view(W.project(s, k))) + Library.excerpt(s, k) : '') + action + link
    )
  }
  function instruments(key) {
    const [view, k] = key.split(':')
    if (view === 'shelf' || view === 'pages') {
      const catalog = Library.model(s, view === 'pages')
      if (catalog.notes) catalog.clippings = Study.notes(s, ui)
      return { catalog }
    }
    if (view !== 'vitals' && view !== 'weather') return {}
    const tier = k ? W.instrument(s, k) : 0
    if (view === 'vitals') {
      const rows = W.measurements(s, tier)
      const tip =
        Frost.alert(s) || (rows[0].level >= 3 ? rows[0].reading + '。' + rows[0].detail : Exposure.status(s))
      return {
        vitals: {
          tier,
          heat: tier >= 2 ? Exposure.series(s) : null,
          photo: heroPhoto(),
          log: tier === 3 ? W.project(s, 'body') : null,
          stamp: when(s.t),
          rows,
          conditions: W.environment(s, tier),
          tip,
        },
      }
    }
    const stamp = (p) => ({ ...p, stamp: date(p.at).md.replace('月', '.').replace('日', '') + ' ' + clock(p.at) })
    return {
      weather: {
        tier,
        current: stamp(W.weather(s)),
        points:
          tier === 3
            ? W.outlook(s, 2).map(stamp)
            : tier === 2
              ? Array.from({ length: Math.min(6, Math.floor(s.t / H)) }, (_, i) =>
                  stamp(W.weather(s, s.t - (i + 1) * H))
                )
              : [],
        zone: zones[s.loc][0],
      },
    }
  }
  function pane() {
    const [type, a, b] = get().split(':')
    if (Kitbag.handles(type))
      return Kitbag.view(s, type, a, b, {
        ...ui,
        card,
        heroPhoto,
        cash,
        foodBag,
        cabinLink,
        town,
        soup,
        shelterRows,
        dealer,
        odorText,
        I,
      })
    if (Folio.handles(type))
      return Folio.view(s, type, a, b, {
        ...ui,
        card,
        ribbonLink,
        incidents,
        town,
        supplyLink,
        cash,
        money,
        heroPhoto,
      })
    const venue = Venues.get(type)
    if (venue) return venue.view().view(s, { ...ui, I, cash })
    switch (type) {
      case 'setup':
        return ['新的冬天', Benefits.opening(openingTerms, ui)]
      case 'assistant':
        return power(s).usable ? ['问津', AskDesk.view(s, ui, a)] : ['', handset().phone()]
      case 'aiMail':
        return power(s).usable ? ['邮件', AskDesk.mailbox(s, a === 'latest')] : ['', handset().phone()]
      case 'solvency':
        return ['清算单', Solvency.report(s, ui)]
      case 'benefits':
        return ['市民服务', Benefits.view(s, ui)]
      case 'journey':
        return [s.journey.bus ? '途中' : '驾驶室', Journey.view(s, ui)]
      case 'curb':
        return ['街口', Journey.curb(s, { ...ui, destination })]
      case 'cat':
        return CatView.view(s, ui, a)
      case 'vet':
        return CatView.hospital(s, ui, +a)
      case 'parking':
        return ['停车', Parking.view(s, ui)]
      case 'energy':
        return ['补给站', Energy.view(s, ui)]
      case 'garage':
        return ['二手车行', Garage.view(s, ui)]
      case 'motorpool':
        return ['二手车市', Motorpool.view(s, ui, a)]
      case 'vendor':
        return ['平台接单', Workdesk.vendor(s, ui, a)]
      case 'resale':
        return ['旧货市场', Resale.view(s, ui)]
      case 'diet':
        return ['饮食记录', MealChart.view(s, ui, W.instrument(s, 'body'))]
      case 'grid':
        return ['城市运行', Gridline.view(s, ui, b === 'info' ? W.instrument(s, 'info') : 0, +a)]
      case 'pantry':
        return ['食袋与日用', cookLink() + Aisle.bag(s, ui) + Pantry.view(s, ui)]
      case 'aisle':
        return [
          {
            shop: '便利店',
            mart: '超市',
            market: '菜市',
            online: '邻里购',
            takeout: '楼下外卖',
            orders: '我的订单',
          }[a] || '货架',
          Aisle.view(s, ui, a),
        ]
      case 'weather':
        return [
          a ? '沧讯 · ' + W.plans.info[level(s, 'info') - 1]?.name : '街区气象',
          (W.winter(s).alert ? row('nav:winter', '供暖消息', W.winter(s).alert, '', 'snow') : '') +
            row('nav:grid:' + s.loc + (a ? ':info' : ''), '城市运行', '供热 · 水电 · 交通', '', 'list') +
            instrumentLinks('info', a),
        ]
      case 'cabin':
        return [car() ? '车窗与寝具' : '手机维护', Logbook.cabin(s, ui)]
      case 'vitals':
        return ['身体观察', CheckupView.link(s, ui) + Rhinitis.link(s, ui) + instrumentLinks('body', a)]
      case 'ticket':
        return ['门诊存根', Rhinitis.clip(s, ui)]
      case 'checkup':
        return ['门诊与化验', CheckupView.view(s, ui)]
      case 'nose':
        return ['随诊卡', Rhinitis.view(s, ui)]
      case 'ribbon':
        return ['行车纸带', Ribbon.view(s, windowDays, inspectDay || day(s))]
      case 'hub':
        return [Blocks.hubs[a].name, town.hub(+a, +b)]
      case 'dispatch':
        return ['劳务与回执', Workdesk.dispatch(s, ui)]
      case 'jobs':
        return ['全城招工纸', Workdesk.jobs(s, ui)]
      case 'trade':
        return [Trades.all[a].name, Workdesk.trade(s, ui, +a)]
      case 'academy':
        return ['A·1 学院', Workdesk.academy(s, ui)]
      case 'shift':
        if (Driving.active(s)) return ['货运驾驶室', Bench.view(s, ui)]
        if (Bench.handoff(s)) return ['货运交接', Bench.view(s, ui, card())]
        return [
          '当班工牌',
          Workdesk.shift(
            s,
            ui,
            card() +
              (s.bench
                ? Bench.view(s, ui)
                : (s.shift?.academy ? Academy.view(s, ui) : town.shift()) +
                  (s.shift
                    ? Complications.panel(s, ui) +
                      Exposure.view(s, ui) +
                      Physiology.buttons(s, ui) +
                      row('retire', '提前收工', '放弃当班收入')
                    : ''))
          ),
        ]
      case 'drawer':
        return Desk.drawer(s, ui, a)
      case 'settings':
        return ['游戏设置', ConsoleDeck.settings(deck())]
      case 'credits':
        return ['BRR&B', ConsoleDeck.credits(deck())]
      case 'maptools':
        return [
          '地图与工具',
          Atlas.tools(s, ui) +
            row('nav:history', '日记', '', '', 'list') +
            row('nav:time', '打发时间', '街上晃悠 · 林檎短剧', '', 'street') +
            row('nav:radio', '车载电台', Radio.status().playing ? Radio.status().title : '', '', 'sound'),
        ]
      case 'atlas':
        return ['上南泽街区', Atlas.directory(s)]
      case 'area':
        return [zones[+a][0], area(+a)]
      case 'building':
        return [C.streets[a][b], area(+a, +b)]
      case 'cargo':
        return ['我的货厢', CatView.link(s, ui) + cargo()]
      case 'phone':
        return ['', handset().phone()]
      case 'plans':
        return ['订阅中心', handset().plans()]
      case 'plan':
        return ['订阅套餐', handset().plan(a, +b)]
      case 'app':
        return [apps[a][1], power(s).usable ? handset().appPage(a) : handset().phone()]
      case 'battery':
        return ['电池与充电', handset().batteryPage(a, b)]
      case 'wallet':
        return [
          '钱包',
          Purse.view(s, { ...ui, cash, links: Solvency.link(s, ui) + carBill() + handset().walletLinks() }),
        ]
      case 'order':
        return [
          '招工单',
          job(
            orders(s).find((j) => j.id === a.replaceAll('-', ':')),
            false,
            b
          ),
        ]
      case 'job':
        return ['手上这单', job(s.job, true)]
      case 'radio':
        return ['车载电台', (!onStreet && Airwave.parked(s) ? AirwaveRoom.link(s) : '') + Radio.render()]
    }
    return ['', '']
  }
  let beforePanel = null
  function updateFilm() {
    const state = s || slot.value
    FilmScene.update(state ? minute(state) : 1200, cfg)
  }
  function drawPanel() {
    if (Rhinitis.pending(s) && !['settings', 'credits'].includes(get())) path = ['ticket']
    const shift = Venues.active(s)
    if (shift && s.mode === 'city' && ![shift, 'settings', 'credits'].includes(get())) path = [shift]
    if (s?.cooking && s.mode === 'city' && !['kitchen', 'settings', 'credits'].includes(get())) path = ['kitchen']
    if (s?.vendor?.shift && !shift && s.mode === 'city' && !['vendor', 'settings', 'credits'].includes(get()))
      path = ['vendor']
    if (s?.journey && !s.transitShift && s.mode === 'city' && !['journey', 'settings', 'credits'].includes(get()))
      path = ['journey']
    if (s?.mode === 'city' && Driving.active(s) && !['shift', 'settings', 'credits'].includes(get()))
      path = ['shift']
    const key = get(),
      oldEl = $('.scroll')
    if (priorPane !== key || pending) {
      if (priorPane === 'energy') ForecourtRoom.pause()
      else Venues.get(priorPane)?.view().pause?.()
    }
    const scroll = oldEl?.scrollTop || 0
    if (priorPane !== key && (priorPane?.startsWith('aisle:') || priorPane === 'pantry') && key !== 'pantry')
      Aisle.clear()
    const sheetType =
      key === 'settings' || key === 'credits'
        ? 'deck deck-' + key
        : Folio.handles(key)
          ? 'folio folio-' + key.split(':')[0]
          : key === 'setup'
            ? 'contract'
            : key === 'ticket'
              ? 'nasal-scene'
              : key.startsWith('diet:')
                ? 'diet'
                : key.startsWith('grid:')
                  ? 'gridline'
                  : key.startsWith('aisle:')
                    ? 'aisle'
                    : key === 'pantry'
                      ? 'pantry'
                      : isPhone(key)
                        ? 'handset'
                        : key === 'radio'
                          ? 'tuner'
                          : key === 'ribbon'
                            ? 'ribbon'
                            : /^(area|building):/.test(key)
                              ? 'neighborhood'
                              : key.startsWith('hub:')
                                ? 'hub'
                                : ''
    const same =
      (key === priorPane && key !== 'garage' && !key.startsWith('motorpool')) ||
      (/^rest(:|$)/.test(key) && /^rest(:|$)/.test(priorPane))
    if (!priorPane && key) beforePanel = document.activeElement?.dataset?.go
    const prevFocus = document.activeElement?.dataset?.go
    const venue = Venues.get(key)
    const driving = (key === 'journey' && !s.journey.bus) || (key === 'shift' && Driving.active(s))
    const handoff = key === 'shift' && Bench.handoff(s)
    const newLeg = handoff && oldEl?.querySelector('.wd-haul')?.dataset.leg !== String(s.bench.step)
    const stage = !!venue || driving || handoff || key === 'energy' || key === 'curb'
    const resting =
      ['settings', 'credits'].includes(key) &&
      path.some(
        (k) =>
          Venues.get(k) ||
          k === 'energy' ||
          (k === 'journey' && !s.journey?.bus) ||
          (k === 'shift' && Driving.active(s))
      )
    const wasPlaying = !!panels.querySelector(':scope > .stage') || panels.classList.contains('resting')
    panels.classList.toggle('resting', resting)
    if (venue && !same) venue.view().enter(s)
    if (key === 'energy' && !same) ForecourtRoom.enter(s)
    const lesson = key.startsWith('guide:') ? FirstNight.view(s, key, ui) : null
    const [title, content] = lesson ? [lesson.title, lesson.body] : key ? pane() : ['', '']
    const moveWithinPhone = isPhone(key) && isPhone(priorPane) && !same
    const tools = sheetType === 'handset' ? handset().status(key) : ''
    root.inert = !!(pending || key)
    pauseScene()
    const top =
      '<header>' +
      (!stage && path.length > 1 ? icon('back', 'back', '返回') : '') +
      '<h2>' +
      title +
      '</h2>' +
      (key === shift ||
      driving ||
      (key === 'kitchen' && s.cooking) ||
      key === 'ticket' ||
      key === 'journey' ||
      (key === 'vendor' && s.vendor?.shift)
        ? icon('nav:settings', 'pause', '暂停')
        : icon('close', 'close', '关闭')) +
      '</header>'
    const prompt = pending
      ? '<div class="veil confirmBg" data-go="no"></div><section class="confirm' +
        (pending.style ? ' ' + pending.style : pending.content ? ' hs-confirm' : '') +
        '" role="alertdialog" aria-label="' +
        pending.title +
        '"><h2>' +
        pending.title +
        '</h2>' +
        (pending.content || note(pending.text)) +
        '<div>' +
        act('no', '返回', 'glass') +
        primary('yes', pending.yes || '确认') +
        '</div></section>'
      : ''
    const premium =
      (key === 'vitals:body' && W.instrument(s, 'body') === 3) ||
      (key === 'weather:info' && W.instrument(s, 'info') === 3)
    const type =
      sheetType +
      (venue ? ' ' + venue.skin : '') +
      (key === 'energy' ? ' forecourt' : '') +
      (key === 'curb' ? ' curbside' : '') +
      (premium ? ' ultra' : '') +
      (['journey', 'curb'].includes(key) ? ' onroad' : '') +
      (driving ? ' driving' : '') +
      (handoff ? ' waybill' : '') +
      (driving && key === 'shift' ? ' onroad' : '') +
      (key === 'phone' ? ' homephone' : '') +
      (same ||
      moveWithinPhone ||
      key.startsWith('building:') ||
      (key.startsWith('area:') && priorPane.startsWith('building:')) ||
      (key.startsWith('hub:') && priorPane.startsWith('hub:'))
        ? ' mounted'
        : '')
    const tower = sheetType === 'hub' ? town.tower(+key.split(':')[1], +key.split(':')[2]) : undefined
    Shell.panel({
      stage: stage ? { title, type, locked: !!pending, header: top, body: content } : undefined,
      dialog:
        !stage && key
          ? {
              title: title || '手机',
              type: lesson ? 'first-night mounted' : type,
              locked: !!pending,
              header: lesson?.header ?? tools + top,
              body: content,
              tower,
              ...instruments(key),
              tail: lesson?.tail ?? (tools ? act('phoneHome', '', 'homebar', 'aria-label="手机主屏"') : ''),
            }
          : undefined,
      prompt,
    })
    updateFilm()
    if (wasPlaying && !stage && !resting && !key && !cfg.still)
      $('#world').animate([{ opacity: 0.48 }, { opacity: 1 }], { duration: 240, easing: 'steps(8,end)' })
    if (moveWithinPhone) Handset.transition(priorPane, key, cfg.still)
    if (same && $('.scroll')) $('.scroll').scrollTop = newLeg ? 0 : scroll
    if (driving && !pending) Cockpit.mount(s, cfg.still, Journey.motion(s))
    else Cockpit.pause()
    if (key === 'energy') ForecourtRoom.mount(same, cfg.still)
    if (key === 'curb') Curb.mount()
    if (venue)
      venue.view().mount(
        same,
        cfg.still,
        (ms) => {
          if (Venues.active(s) !== key) return false
          const prior = s
          const result = W.step(s, key, 'clock', String(ms))
          if (result.error) return false
          applyStep(result.s, result.events)
          persist()
          if (venue.view().continuous) {
            if (Venues.active(s) !== key) {
              venue.view().after(prior, s, [key, 'clock', String(ms)], result.events)
              if (s.mode !== 'city') path = []
              render()
              return false
            }
            Foley.action(prior, s, [key, 'clock', String(ms)], cfg.still)
            return s
          }
          return true
        },
        (action) => {
          if (pending || key !== get()) return
          feedback(action)
          clicked(action)
        }
      )
    if (key.startsWith('building:') && !same && !cfg.still)
      $('.site-grid + *')?.animate(
        [
          { opacity: 0.4, translate: '0 6px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 210, easing: 'ease-out' }
      )
    const focusKey = same ? prevFocus : !key ? beforePanel : ''
    const counterpart = focusKey?.replace?.(
      /^checkup:(drop|add):/,
      (_, action) => 'checkup:' + (action === 'drop' ? 'add' : 'drop') + ':'
    )
    const focus = pending
      ? $('.confirm button')
      : lesson
        ? $('.fn-pick[aria-pressed="true"]') || $('.fn-next')
        : key === 'setup'
          ? $('.ct-close')
          : key === 'ticket'
            ? $('.rn-go')
            : focusKey
              ? Array.from((key ? panels : root).querySelectorAll('button[data-go]')).find(
                  (b) =>
                    !b.closest('[inert]') &&
                    !b.disabled &&
                    b.offsetWidth &&
                    (b.dataset.go === focusKey || b.dataset.go === counterpart)
                )
              : null
    if (focus) focus.focus({ preventScroll: true })
    else if (!key && priorPane.startsWith('guide:')) $('.dockbtn')?.focus({ preventScroll: true })
    else if (key) $('.sheet header button')?.focus({ preventScroll: true })
    priorPane = key
  }
  const nav = (k) => {
    if (k === 'winter' && Haven.street(s) && !Venues.active(s)) return run(['haven', 'enter'], '', true)
    if (k === 'stalls' || k === 'vendor:noodles') {
      HawkerRoom.door(k)
      k = 'hawker'
    }
    if (k === 'post' && !Dispatch.desk(s)) k = 'dispatch'
    if (k === 'aisle:market') return run(['produce', 'enter', 'market'], '', true)
    if (k.startsWith('pickup:')) {
      PickupRoom.route(+k.slice(7))
      k = 'pickup'
    }
    if (k === 'aisle:shop' || k === 'aisle:mart' || k === 'aisle:depot')
      return run(['retail', 'door', k.slice(6)], '', true)
    if (get().startsWith('battery:') && k.startsWith('battery:')) path.pop()
    if (get().startsWith('quick:') && k.startsWith('quick:')) path.pop()
    if (k.startsWith('salvage:')) {
      SalvageRoom.route(k.slice(8))
      k = 'salvage'
    }
    if (k.startsWith('kitchen:')) {
      StoveRoom.route(k.slice(8))
      k = 'kitchen'
    }
    if (/^rest(:|$)/.test(get()) && /^rest(:|$)/.test(k)) path.pop()
    if (k.startsWith('app:') && !level(s, k.slice(4))) k = 'plan:' + k.slice(4)
    $('#notice').className = ''
    if (k === 'job' && path.includes(k)) path = path.slice(0, path.indexOf(k) + 1)
    if (k.startsWith('building:') && !get().startsWith('area:')) path.push('area:' + k.split(':')[1])
    if (get() !== k) path.push(k)
    drawPanel()
  }
  const ask = (title, text, yes, callback, content = '', style = '') => {
    $('#notice').className = ''
    pending = { title, text, yes, callback, content, style, from: document.activeElement?.dataset?.go }
    drawPanel()
  }
  function start(mode) {
    let seed
    try {
      seed = mode === 'ice' ? 2030 : WorldSeed.parse(openingTerms.seed)
    } catch {
      $('#start-seed')?.focus()
      show('世界编号不完整，请检查 BRR- 开头的种子。', true)
      return
    }
    const go = () => {
      onStreet = false
      s = W.begin(seed, mode, openingTerms)
      openingTerms = Benefits.setup()
      path = mode === 'ice' ? ['history'] : []
      persist(true)
      render()
      if (mode === 'ice') transition(when(s.t) + '　冻雨')
      else Desk.depart?.(cfg.still)
    }
    if (mode === 'ice' || slot.value || slot.notice)
      ask(
        mode === 'ice' ? '深冬 · 第 65 天' : '新的冬天',
        (mode === 'ice' ? '1 月 15 日，东站停水。手上有 ¥330，另有 ¥720 三天后结算。' : '从离职那天重新开始。') +
          (slot.value || slot.notice ? '将替换当前自动存档。' : ''),
        '开始',
        go
      )
    else go()
  }
  function run(args, next = '', quiet = false) {
    const old = s,
      oldPanel = get()
    const r = W.step(s, ...args)
    if (r.error) {
      if (cfg.sound) Foley.reject?.(args, s, cfg.still)
      if (Venues.get(oldPanel)?.view().reject?.(r.error)) return
      drawPanel()
      show(r.error, true)
      $('.sheet:not(.stage)')?.animate(
        cfg.still ? [] : [{ translate: '0' }, { translate: '-5px' }, { translate: '3px' }, { translate: '0' }],
        { duration: 225 }
      )
      return
    }
    if (
      ['drive', 'inn', 'transit', 'retail', 'produce', 'hawker'].includes(args[0]) &&
      $('#notice').classList.contains('rejected')
    )
      $('#notice').className = ''
    const moving = args[1] === 'locker' ? 'locker' : 'bed'
    const oldRect = $('.cargo-cutaway .' + moving)?.getBoundingClientRect()
    if (args[0] === 'grocer' || (args[0] === 'platform' && args[1] === 'takeout')) Aisle.clear(true)
    applyStep(r.s, r.events)
    Journey.prepare?.(old, s, args)
    const shift = Venues.active(s)
    if (s.mode === 'city') Venues.get(oldPanel)?.view().after(old, s, args, r.events)
    if (
      s.mode === 'end' ||
      args[0] === 'mark' ||
      (old.barShift?.customer && r.events.some((e) => e.title === '回过神来'))
    )
      path = []
    else if (args[0] === 'aiAppeal') path[path.length - 1] = 'aiMail'
    else if (old.prologue === 'reply' && args[1] === 'reply') path = ['guide:0']
    else if (shift) path = [shift]
    else if (['stream', 'openStream'].includes(args[0]) && !power(s).usable) path = ['phone']
    else if (['stream', 'openStream'].includes(args[0]) && Frost.canShelter(s) && !Frost.canShelter(old))
      path = ['care']
    else if (s.cooking) path = ['kitchen']
    else if (s.vendor?.shift) path = ['vendor']
    else if (s.journey) path = ['journey']
    else if (s.parking?.hold && (old.loc !== s.loc || !old.parking?.hold)) path = ['area:' + s.loc]
    else if (old.retrofitShift) path = [old.retrofitShift.from === 'air' ? 'cabin' : old.retrofitShift.from]
    else if (old.hikeShift)
      path = [Hike.urgent(s) ? 'care' : old.hikeShift.from ? 'time:street' : 'area:' + s.loc]
    else if (old.transitShift?.kind === 'stroll') path = ['time:street']
    else if (old.transitShift && old.loc === s.loc && args[1] === 'leave') path = ['area:' + s.loc]
    else if (old.produceShift) path = [args[2] === 'pantry' ? 'pantry' : 'area:' + s.loc]
    else if (old.pickupShift) path = [args[1] === 'sign' ? 'pantry' : 'area:' + s.loc]
    else if (old.retailShift)
      path = [args[2] === 'pantry' ? 'pantry' : args[2] === 'cat' ? 'cat:food' : 'area:' + s.loc]
    else if (old.mobileShift && !s.bench && !s.shift)
      path = [Mobile.service(old.mobileShift) ? 'area:' + s.loc : 'battery']
    else if (old.tellerShift) path = args[1] === 'leave' ? ['area:' + s.loc] : ['teller']
    else if (old.outpatientShift)
      path = [
        old.outpatientShift.origin === 'file'
          ? 'checkup'
          : old.outpatientShift.origin === 'nose'
            ? 'nose'
            : args[1] === 'collect'
              ? 'outpatient'
              : 'area:' + s.loc,
      ]
    else if (old.salvageShift) path = args[1] === 'leave' ? ['area:' + s.loc] : ['salvage']
    else if (old.studyShift) path = Study.exit(old, args[2])
    else if (old.postShift) path = [args[1] === 'leave' ? 'area:' + s.loc : 'post']
    else if (old.havenShift) {
      const dest = {
        news: 'winter',
        area: 'area:' + old.havenShift.focus,
        mail: 'dispatch',
        civic: 'benefits',
        care: 'care',
        inn: 'inn',
      }[args[2]]
      path = [dest || 'area:' + s.loc]
    } else if (old.waterpostShift) path = []
    else if (old.lotteryShift) path = ['area:' + s.loc]
    else if (old.airwaveShift) path = [Airwave.parked(s) ? old.airwaveShift.from : 'area:' + s.loc]
    else if (old.innShift || old.bathShift) path = ['area:' + s.loc]
    else if (old.campShift)
      path =
        args[0] === 'camp' || Camp.ticket(old.campShift.kind)
          ? [
              Camp.ticket(old.campShift.kind)
                ? 'parking'
                : 'rest' + (old.campShift.minutes ? ':' + old.campShift.minutes : ''),
            ]
          : []
    else if (old.journey || old.loc !== s.loc) path = ['curb']
    else if (s.bench || s.shift) path = ['shift']
    else if (old.dockShift) path = s.job ? ['job'] : []
    else if (old.forecourtShift) path = s.job ? ['job'] : ['energy']
    else if (oldPanel.startsWith('quick:')) path = []
    else if (next === 'same' && s.job === null && get() === 'job') path = []
    else if (next !== 'same') path = next ? (isPhone(next) && next !== 'phone' ? ['phone', next] : [next]) : []
    if (s.mode === 'office' && args[0] === 'take') path = oldPanel.startsWith('drawer:') ? [oldPanel] : []
    persist()
    const steering =
      args[0] === 'drive' &&
      s.mode === 'city' &&
      s.t === old.t &&
      get() === oldPanel &&
      !!panels.querySelector(':scope > .stage.driving') &&
      (Driving.active(s) || (s.journey && !s.journey.bus))
    if (steering) drawPanel()
    else render()
    if (args[0] === 'aiAppeal') {
      if ($('.scroll')) $('.scroll').scrollTop = 0
      show('申诉已发送 · Misanthropic')
    }
    if ((args[0] === 'cat' || (args[0] === 'grocer' && oldPanel === 'cat:food')) && $('.scroll'))
      $('.scroll').scrollTop = 0
    if (args[0] === 'subscribe') Handset.seal(args[1], cfg.still)
    if (args[0] === 'take') {
      Desk.taken(args[1], cfg.still)
      Foley.pack(
        args[1],
        W.coworkers(s).filter((p) => p.taken && s.t + p.left * 60 > old.t)
      )
    }
    if (s.mode === 'city') Foley.action(old, s, args, cfg.still)
    if (s.mode === 'city' && !Venues.get(shift)?.ownReceipt) Purse.pulse(old, s, cfg.still, cash)
    if (old.prologue || s.prologue || Rhinitis.pending(s)) return
    if (args[0] === 'move' && !cfg.still && oldPanel === 'cargo' && oldRect) {
      const item = $('.cargo-cutaway .' + moving)
      const rect = item?.getBoundingClientRect()
      if (rect) {
        item.style.transformOrigin = '0 0'
        item.style.transformBox = 'fill-box'
        const x =
          ((oldRect.left - rect.left) * $('.cargo-cutaway>svg').viewBox.baseVal.width) /
          $('.cargo-cutaway>svg').getBoundingClientRect().width
        item.animate(
          [
            {
              transform:
                'translateX(' +
                x +
                'px) scale(' +
                oldRect.width / rect.width +
                ',' +
                oldRect.height / rect.height +
                ')',
            },
            { transform: 'translate(0,0) scale(1,1)' },
          ],
          { duration: 365, easing: 'cubic-bezier(.37,.05,.22,1)' }
        )
      }
    }
    const last = r.events.find((e) =>
      /^(签收|签退|交班|换电|充电|续费|修好|还清|面试结果|休息日|找回|取回|换下)/.test(e.title)
    )
    const echo = r.events.find((e) => e.title === '走神')
    const packageReady = Platform.arrival(old, s)
    const reel = r.events.find((e) => e.title === '林檎短剧')
    const call = r.events.find((e) => e.title === '跑一趟 · 未接来电' || e.title === '已回电')
    const setback = r.events.find((e) => /· (退件记录|空班记录)/.test(e.title))
    const sensation = Kitbag.feedback(old, s, args)
    const blackout = r.events.find((e) => e.title === '回过神来')
    const missed = old.outpatientShift && r.events.find((e) => e.title === '过号停诊')
    if (missed && s.mode === 'city') show(missed.text, true)
    else if (blackout && s.mode === 'city') show(blackout.text, true)
    else if (s.mode === 'city' && StreetCat.home(old) && StreetCat.parted(s))
      show(s.cat.phase === 'dead' ? '小黄毛没能熬过严寒。' : '小黄毛饿得跑出去找吃的了。', true)
    else if (args[0] === 'sleep' && s.mode === 'city' && s.dream?.reason === 'urge')
      show('被尿憋醒了。小腹胀得难受。', true)
    else if (old.campShift && s.mode === 'city' && args[0] === 'sleep') {
      const wake = r.events.find((e) => e.title.includes('醒来') || e.title === '没睡着')
      if (wake) show(wake.title + '　' + wake.text)
    } else if (old.campShift && !s.campShift && args[0] === 'camp' && args[1] !== 'leave')
      show(
        r.events.find((e) => e.title === '货棚警报' || e.title === '车内警报')?.text ||
          r.events.at(-1)?.text ||
          '值守员来挪车了。',
        true
      )
    else if (s.mode === 'city' && s.metabolism?.drinkAt > (old.metabolism?.drinkAt || 0))
      show(Habits.sensation(s))
    else if (s.mode === 'city' && Hydration.urge(old) < 75 && Hydration.urge(s) >= 75)
      show('小腹发胀，想找间公厕。', true)
    else if (s.mode === 'city' && !Hydration.parched(old) && Hydration.parched(s))
      show('喝得太少，舌头干得发涩，站起来有点晕。', true)
    else if (setback && s.mode === 'city') show(setback.title + '　暂停派工', true)
    else if (call && s.mode === 'city') show(call.text)
    else if (packageReady && s.mode === 'city') show('取件通知 · ' + Platform.notice(s, packageReady))
    else if (sensation) show(sensation)
    else if (echo && s.mode === 'city') show(echo.text)
    else if (reel && s.mode === 'city' && (args[1] !== 'next' || !power(s).usable || !level(s, 'fun')))
      show(reel.text)
    else if (
      !quiet &&
      last &&
      s.mode !== 'end' &&
      !s.journey &&
      !s.transitShift &&
      get() !== 'curb' &&
      !['wait', 'task', 'read', 'load', 'reserve', 'move', 'travel', 'take', 'open', 'drive'].includes(args[0])
    )
      show(last.title + (last.text.length < 28 ? '　' + last.text : ''))
    if (old.loc !== s.loc && !cfg.still) Atlas.ride(old.loc, s.loc)
    else if (args[0] === 'sleep' || args[0] === 'leave')
      transition(when(Math.min(s.t, W.end - 60)) + '　' + zones[s.loc][0])
    if (args[0] === 'take' && !W.officeLeft(s)) {
      const packed = s
      setTimeout(
        () => {
          if (s === packed && !pending && !document.hidden && (!get() || get().startsWith('drawer:')))
            run(['leave'], '', true)
        },
        cfg.still ? 100 : 820
      )
    }
    if (old.job && !old.loaded && !s.job && !old.job.replyBy && args[0] !== 'cancel' && args[0] !== 'deliver')
      show('留单已过期 · ' + old.job.name, true)
  }
  function clicked(value) {
    const [k, a, b] = value.split(':')
    const confirm = (name, body, btn, args, next = 'same') => {
      const issue = s && W.delayFor(s, ...args)
      const wait = issue ? ' ' + issue.title + '，本次含 ' + issue.delay + ' 分钟等候。' : ''
      ask(name, body + wait, btn, () => run(args, next), '', get() === 'bar' ? 'br-sign' : '')
    }
    if (k === 'backuphere' && pending?.style === 'save-ticket') return downloadSave(false)
    if (k === 'yes' && pending) {
      const fire = pending.callback
      pending = null
      fire()
      return
    }
    if (pending) {
      const { from } = pending
      pending = null
      drawPanel()
      if (from)
        Array.from((get() ? panels : root).querySelectorAll('button[data-go]'))
          .find((b) => !b.closest('[inert]') && !b.disabled && b.dataset.go === from)
          ?.focus({ preventScroll: true })
      return
    }
    if (k === 'back' || k === 'close') {
      if (get() === 'curb' && Curb.back()) return
      if (
        get() === Venues.active(s) ||
        (get() === 'shift' && Driving.active(s)) ||
        (get() === 'kitchen' && s?.cooking) ||
        get() === 'ticket' ||
        get() === 'journey' ||
        (get() === 'vendor' && s?.vendor?.shift)
      ) {
        nav('settings')
        return
      }
      $('#notice').className = ''
      if (k === 'back') path.pop()
      else path = []
      drawPanel()
      return
    }
    if (k === 'guide' && get().startsWith('guide:')) {
      path[path.length - 1] = value
      drawPanel()
      return
    }
    if (k === 'unmark' || (k === 'nav' && a === 'mark')) {
      if (!s) return
      const id = k === 'unmark' ? '' : b
      const zone = Places.get(id)?.zone ?? s.loc
      beforePanel = 'nav:area:' + zone
      const repeat = id && id === s.waypoint
      run(['mark', id])
      if (repeat) Atlas.adjust('waypoint')
      return
    }
    if (
      (s?.phoneOff || (s && k === 'nav' && a === 'aisle' && !power(s).usable)) &&
      (k === 'app' ||
        (k === 'nav' &&
          (['plan', 'plans', 'assistant', 'app'].includes(a) ||
            (a === 'aisle' && ['online', 'takeout', 'orders'].includes(b)))))
    )
      return nav('phone')
    if (k === 'nav') {
      if (a === 'aiMail') {
        clearBan()
        if (!AIAccount.canRead(s)) return
      }
      if (b === undefined && value === 'nav:jobs' && path.includes('jobs')) {
        path = path.slice(0, path.indexOf('jobs') + 1)
        drawPanel()
        return
      }
      if (a === 'ribbon') inspectDay = null
      if (['shelf', 'pages'].includes(a) && path.includes(a)) {
        path = path.slice(0, path.indexOf(a) + 1)
        drawPanel()
        return
      }
      if (a === 'job' && s?.bench) return nav('shift')
      nav(value.slice(4))
      return
    }
    if (k === 'start') {
      openingTerms = Benefits.setup()
      nav('setup')
      return
    }
    if (k === 'contract') {
      openingTerms = { ...Benefits.setup({ ...openingTerms, [a]: +b }), seed: openingTerms.seed }
      Benefits.select(openingTerms, cfg.still)
      return
    }
    if (k === 'begin' || k === 'ice') {
      start(k === 'begin' ? 'start' : 'ice')
      return
    }
    if (k === 'continue' && slot.value) {
      resume()
      return
    }
    if (k === 'abandon' && s && get() === 'settings' && s.mode !== 'end') {
      ask(
        '放弃本局？',
        '清空本局自动存档，回到标题。想留一份进度，可以先返回设置，选「完整备份」。',
        '确认放弃',
        () => {
          if (slot.abandon()) {
            clicked('home')
            if (slot.notice) show(slot.notice, true)
          } else {
            drawPanel()
            show(slot.notice, true)
          }
        }
      )
      return
    }
    if (k === 'home') {
      clearBan()
      if (s && slot.value && slot.notice) persist()
      onStreet = false
      s = null
      path = []
      render()
      return
    }
    if (k === 'full') {
      const promise = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen?.()
      if (promise) promise.catch(() => show('当前窗口无法全屏。', true))
      else show('当前窗口无法全屏。', true)
      return
    }
    if (k === 'import') {
      importSave()
      return
    }
    if (k === 'copyseed') return copySeed()
    if (k === 'export' || k === 'share') return downloadSave(k === 'share')
    if (['sound', 'still', 'large', 'neutral'].includes(k)) {
      cfg[k === 'large' ? 'big' : k] = !cfg[k === 'large' ? 'big' : k]
      savePrefs()
      render()
      return
    }
    if (!s) return
    if ((k === 'grocer' && a === 'online') || (k === 'platform' && a === 'takeout'))
      return confirm(...Aisle.approval(), [k, a, Aisle.basket()], 'aisle:orders')
    if (k === 'pantry' && a === 'buy') return run(['produce', 'enter', b], '', true)
    if (k === 'pantry' && Object.hasOwn(Pantry.gear, a)) return nav('aisle:depot')
    if (k === 'care' && ['shelter', 'clinic'].includes(a) && Haven.street(s) && !Venues.active(s))
      return run(['haven', 'rescue', a], '', true)
    if (k === 'sleep' && ['berth', 'quilt', 'refuge'].includes(a))
      return run(['haven', 'arrive', a + '.' + (b || '0')], '', true)
    if (k === 'sleep' && a === 'hotel' && !s.innShift) return run(['inn', 'bell', b ?? ''])
    const bay = Camp.key(s, k, a)
    if (bay && !s.campShift) {
      run(['camp', bay, b ?? ''])
      return
    }
    if (k === 'wallet' && a === 'boost') return run(['mobile', 'door', 'boost'], '', true)
    if (k === 'cabin' && a === 'repair') return run(['mobile', 'door', 'port'], '', true)
    if (k === 'mobile') return run([k, a, b], '', true)
    if (k === 'airwave' && a === 'enter') return run([k, a, b], '', true)
    const room = Venues.get(get())?.view()
    if (get() === 'energy' && k === 'forecourtview') {
      ForecourtRoom.select(s, a, b)
      drawPanel()
      return
    }
    if (room && k === get() + 'view') {
      room.select(s, a, b)
      drawPanel()
      return
    }
    if (room && k === get() && room.confirm) {
      const q = room.confirm(s, a, b ?? '')
      const args = [k, a, room.value?.(s, a, b ?? '') ?? b ?? '']
      if (q) confirm(...q, args)
      else run(args, 'same', true)
      return
    }
    switch (k) {
      case 'catBuy': {
        const q = CatView.offer(s, a)
        if (q.reason) show(q.reason, true)
        else nav('aisle:' + q.store.id)
        break
      }
      case 'cat': {
        const q = StreetCat.plan(s, a)
        if (!q || q.reason) show(q?.reason || '这会儿办不了。', true)
        else if (a === 'adopt')
          confirm(
            '领养小黄毛？',
            '安顿它要 20 分钟。猫粮和看病的钱都得你出。沿河清创 ¥96，东站全天接诊。店主叮嘱你，别让它饿跑了，寒夜里猫也会冻死。',
            '带它走',
            [k, a],
            'cat'
          )
        else if (a === 'decline')
          confirm(
            '交给救助站？',
            '花 5 分钟留好地址。这只猫由救助站接走，这次就不跟你走了。',
            '托店主联系',
            [k, a],
            'cat'
          )
        else if (a === 'vet')
          confirm(
            q.name,
            '小黄毛 · ' + q.title + '，约 ' + timeLeft(q.min) + '。',
            '支付 ' + fee(q.price),
            [k, a],
            'cat'
          )
        else run([k, a], 'cat')
        break
      }
      case 'ask': {
        const input = AskDesk.payload(a)
        if (input) run(['ask', a, input], 'same', true)
        break
      }
      case 'aiAppeal':
        clearBan()
        run([k, +a], 'same', true)
        break
      case 'aiPlan': {
        const q = AIAccount.status(s, a)
        ask(
          '开通 ' + q.name,
          '',
          '支付 ¥' + q.price,
          () => run(['aiPlan', a], 'same', true),
          AskDesk.contract(s, a)
        )
        break
      }
      case 'local':
        path = ['area:' + s.loc]
        drawPanel()
        break
      case 'filter':
        path[path.length - 1] = 'contacts:' + a + ':' + b
        drawPanel()
        break
      case 'chooseFloor':
        path[path.length - 1] = 'hub:' + a + ':' + b
        drawPanel()
        break
      case 'floor':
        globalThis.TowerArt?.depart(s, +a, b)
        run([k, a, b], 'hub:' + s.loc + ':' + a)
        break
      case 'study':
        run([k, a, b], '', true)
        break
      case 'cabin':
      case 'wear':
      case 'tenant':
      case 'badge':
      case 'curtain':
      case 'tend':
      case 'care':
        run([k, a], 'same')
        break
      case 'ribbon':
        windowDays = +a
        inspectDay = +b
        drawPanel()
        break
      case 'meet':
      case 'drop':
      case 'pass':
        run([k, a, b], 'reply:' + a + ':' + k, true)
        break
      case 'academy':
      case 'patrol':
      case 'clockin':
      case 'clockout':
        run([k, a], '', true)
        break
      case 'retire':
        confirm(
          '提前收工',
          '放弃未结算的收入，垫付款不退。本区将登记空班，暂停派工。',
          '交还工牌',
          ['retire'],
          ''
        )
        break
      case 'task':
        run([k, a], '')
        if ($('.scroll')) $('.scroll').scrollTop = 0
        break
      case 'opening':
        if (s.prologue) run([k, a], '', true)
        break
      case 'porch':
        if (s.mode !== 'city' || s.loc !== 0) return
        onStreet = true
        path = []
        $('#notice').className = ''
        render()
        $('[data-go="depart"]').focus({ preventScroll: true })
        break
      case 'depart':
        if (!onStreet) return
        onStreet = false
        path = ['area:0']
        render()
        break
      case 'map':
        path = []
        drawPanel()
        Atlas.adjust(a, b)
        break
      case 'atlas':
        nav('atlas')
        break
      case 'site': {
        const [key, n] = get().split(':')
        if (key === 'building') path.pop()
        if (a !== 'all') path.push('building:' + n + ':' + a)
        drawPanel()
        if (a !== 'all') $('.site-grid button.chosen')?.focus({ preventScroll: true })
        break
      }
      case 'visit': {
        const v = W.visitPlan(s, +a, +b)
        confirm(
          v.name,
          v.title + ' · ' + timeLeft(v.min) + '，费用 ' + fee(v.fee) + '。',
          '确认',
          ['visit', a, b],
          ''
        )
        break
      }
      case 'take':
        run(['take', a])
        break
      case 'leave':
        if (!W.officeLeft(s)) run(['leave'], '', true)
        else
          ask(
            '把箱子封好？',
            '工位钥匙一交，剩下的就取不回来了。',
            '交钥匙',
            () => run(['leave'], ''),
            Desk.seal?.(s),
            'dsk-confirm'
          )
        break
      case 'reclaim':
        confirm('补缴取车', '在出口办手续，约 5 分钟。', '支付 ' + cash(Parking.due(s)), [k], 'cargo')
        break
      case 'travel':
        if (Metabolism.intoxicated(s) && road(s, s.loc, +a).energy?.add === 0) {
          confirm(
            '酒后还要开车？',
            Habits.sensation(s) + '遮阳板上贴着一行字，喝酒不开车。',
            '仍然开往' + zones[a][0],
            [k, a],
            ''
          )
        } else run([k, a], '', true)
        break
      case 'drive':
        run([k, a], '', true)
        break
      case 'permit':
      case 'stealth':
        if (k === 'permit')
          confirm(
            '登记本区日票',
            W.zones[s.loc][0] + ' · 自付款起 ' + Parking.hours(s) + ' 小时可重返，办理 5 分钟。留宿另计。',
            '支付 ¥' + Parking.dayRate(s),
            [k]
          )
        else run([k], 'parking')
        break
      case 'winter':
        run(['haven', 'enter', a], '', true)
        break
      case 'dispatch':
        if (a === 'call') run([k, a, b], 'same')
        else nav('dispatch')
        break
      case 'civic': {
        if (a === 'manual' || a === 'call') run([k, a], 'same')
        else if (a === 'auto')
          confirm(
            '开通代扣',
            '每月 10 日零点扣 ' + fee(Benefits.monthly) + '。资金不足时暂停市民服务。',
            '签约',
            [k, a]
          )
        else
          confirm(
            '专项扣除',
            W.date(Benefits.status(s).unpaid[0]).md + ' · 在线缴款 ' + fee(Benefits.monthly) + '。',
            '确认缴费',
            [k, a]
          )
        break
      }
      case 'wallet': {
        if (a === 'bill')
          confirm('补扣手机账单', '扣除 ' + cash(s.l.bill.arrears) + '，恢复线上付款。', '补扣', [k, a])
        else run([k, a], 'same')
        break
      }
      case 'grocer':
        run([k, a, Aisle.basket()], 'pantry', true)
        break
      case 'platform':
        if (a === 'wait') return nav('time')
        if (a === 'drop') return confirm(...PickupRoom.confirm(s, a, b), [k, a, Number(b)], 'aisle:orders')
        run([k, a, Number(b)], ['eat', 'reheat'].includes(a) ? 'pantry' : 'aisle:orders', true)
        break
      case 'bar': {
        if (['soft', 'return', 'sip', 'savor'].includes(a)) BarRoom.request(s, [k, a], { fee, confirm, show })
        else if (a === 'take') {
          const q = Mixology.ticket(s)
          const issue = Mixology.issue(s)
          if (issue) show(issue, true)
          else
            confirm(
              q.number ? '接下一杯？' : '接一杯' + q.drink.name + '？',
              q.guest[0] + '递来单子。备料 4 分钟，出杯结 ¥' + q.wage + '，小费另算。两点打烊，没出杯不结钱。',
              '系上围裙',
              [k, a]
            )
        } else if (a === 'quit') confirm('交还围裙？', '交接 1 分钟。这杯不结工钱。', '收工', [k, a])
        else if (a === 'wash') confirm('倒掉这杯？', '洗杯 3 分钟，客人的单子还留着。', '重新调', [k, a])
        else run([k, a, b], 'same', true)
        break
      }
      case 'habit':
        if (a === 'buy')
          confirm('买一盒烟？', Habits.pack + ' 支装，花 5 分钟。', '支付 ' + fee(Habits.price), [k, a])
        else if (a === 'bar') BarRoom.request(s, [k, a, b], { fee, confirm, show })
        else run([k, a], 'same')
        break
      case 'ration':
        run([k, a, b], 'same', true)
        break
      case 'kitchen':
        run([k, a, b], 'kitchen', true)
        break
      case 'checkup':
        run([k, a, b], 'same')
        if (!['drop', 'add'].includes(a) && $('.scroll')) $('.scroll').scrollTop = 0
        break
      case 'rhinitis':
        run([k, a], a === 'pocket' ? '' : 'same', true)
        break
      case 'air':
      case 'heatkit': {
        if (k === 'heatkit' && a === 'buy') {
          const sheet = LocalHeat.options(s)
          const item = sheet?.actions.find((v) => v.go === value)
          if (!item || item.reason) show(item?.reason || '现在办不了。', true)
          else confirm(item.title, item.value + '　' + item.detail, '确认购买', [k, a, b])
        } else run([k, a, b], 'same')
        break
      }
      case 'vendor':
      case 'resale':
      case 'retrofit':
      case 'pantry':
      case 'energy':
      case 'garage':
        run([k, a, b], 'same')
        break
      case 'shelter': {
        const q = W.shelter(s, a === 'heat')
        if (q.fee) confirm('休息泊位', q.ticket.text + ' ' + q.text, '支付 ¥' + q.fee, [k, a], '')
        else run([k, a])
        break
      }
      case 'workshop': {
        if (a === 'call') {
          const q = WorkshopRoom.confirm(s, a, b)
          if (q) confirm(...q, [k, a, b])
        }
        break
      }
      case 'resolve': {
        const e = W.issues(s).find((v) => v.key === a)
        if (e)
          confirm(
            e.title,
            b === 'self' ? '工具箱自修，需 155 分钟。' : e.remedy + ' · ¥' + e.price + '，' + e.min + ' 分钟。',
            '确认处理',
            ['resolve', a, b],
            ''
          )
        break
      }
      case 'room':
        run(['haven', 'arrive', 'sit.' + a], '', true)
        break
      case 'walk':
        run([k, a], 'time:street')
        break
      case 'stream': {
        if (a === 'next') run([k, a], 'app:fun')
        else {
          let at
          if (a === 'clock') {
            const input = $('#lq-stop')
            if (!input?.value || !input.reportValidity()) return
            const [h, m] = input.value.split(':').map(Number)
            at = s.t - (s.t % D) + (h * 60 + m) * 60
            if (at <= s.t) at += D
          } else
            at = a === 'at' ? Number(b) : Linqin.targets(s).find((q) => q.key === a && q.id === Number(b))?.at
          if (!at || at > W.end) {
            show('请核对停播日期。', true)
            return
          }
          const exact = a === 'clock' || a === 'at'
          confirm(
            '定时停播',
            '林檎短剧连续播放至 ' + when(at) + '。低电量时可能提前黑屏。',
            '开始连播',
            [get() === 'app:fun' ? k : 'openStream', exact ? 'at' : a, exact ? at : b],
            'app:fun'
          )
        }
        break
      }
      case 'handset':
        if (a === 'off')
          confirm(
            '关机',
            '关机要 3 分钟，开机要 5 分钟。关机能省下待机的电，但接不到电话和消息。' +
              (s.job?.replyBy ? '手上这单还需要回执。' : ''),
            '关机',
            [k, a],
            'phone'
          )
        else run([k, a], 'phone')
        break
      case 'replyJob':
        run([k], 'job')
        break
      case 'phoneHome':
        path = s.prologue ? [] : ['phone']
        drawPanel()
        break
      case 'app':
        if (!level(s, a)) {
          nav('plan:' + a)
          return
        }
        run(['open', a], 'app:' + a, true)
        break
      case 'term': {
        if (!get().startsWith('plan:' + a) || level(s, a)) return
        const before = Handset.termStart()
        path[path.length - 1] = 'plan:' + a + ':' + b
        drawPanel()
        Handset.termEnd(before, cfg.still)
        break
      }
      case 'sub': {
        const days = +get().split(':')[2] || W.subscriptionTerm(s, a)
        const q = W.subscription(s, a, +b, days)
        if (!q || !q.amount) break
        const title =
          apps[a][0] + ' · ' + W.plans[a][q.tier - 1].name + ' · ' + (q.upgrading ? '升级' : q.days + ' 天')
        ask(
          title,
          '',
          '确认扣款',
          () => run(['subscribe', a, { tier: q.tier, days: q.days }], 'plan:' + a),
          handset().confirm(a, q)
        )
        break
      }
      case 'record':
      case 'listen':
      case 'move':
      case 'warm':
        run([k, a], 'same')
        break
      case 'reserve':
        run(['reserve', a.replaceAll('-', ':'), b], 'job')
        break
      case 'cancel':
        run(['cancel'])
        break
      case 'load':
        if (s.job.count) {
          const route = W.road(s, s.job.from, s.job.to, true)
          const fare = route.fee
          confirm(
            '到场验收 · ' + s.job.name,
            '垫付货款 ¥' +
              s.job.cost +
              (fare ? '，出车 ¥' + fare : '') +
              '。装货约 ' +
              loadMin(s, s.job) +
              ' 分钟。未通过不扣款，中途交班不退。',
            route.energy?.add ? '先去补给站核单' : '付 ¥' + (s.job.cost + fare) + ' · 领货',
            ['load'],
            'job'
          )
        } else run(['load'], 'job')
        break
      case 'deliver':
        run(['deliver'], 'shift', true)
        break
      case 'bankPlug':
        run([k, a], 'battery')
        break
      case 'fastCharge': {
        const q = Charging.own(s, a, b, true)
        if (q.issue && !q.dark) return show(q.issue, true)
        const detail = (q.dark ? '最长 ' : '') + q.minutes + ' 分钟 · ' + (q.dark ? '最多 ' : '') + q.cost
        confirm(q.name + ' · ' + Power.ceiling + ' W', detail + '。', '接上充电线', [k, a, b], 'battery')
        break
      }
      case 'charge':
        return run(['mobile', 'door', a], '', true)
      case 'replace':
        return run(['mobile', 'door', 'shop'], '', true)
      case 'loan': {
        const q = Ledger.quote(s.l, s.t)
        const amount = b ? Number(b) * 100 : q.available
        const interest = Ledger.interest(amount, q.rate)
        confirm(
          '签署周转合同',
          '本金 ' +
            cash(amount) +
            '，固定利息 ' +
            cash(interest) +
            '。工资扣 25%，' +
            when(s.t + 28 * D) +
            ' 起扣 40%。手机账单从 ' +
            when(Ledger.firstBill(s.t)) +
            ' 起每周另扣 ' +
            cash(Ledger.installment(amount + interest, s.t)) +
            '，共用一笔余欠。借款可消费，不可提现。欠付暂停网购和新订阅，次日补扣。提前结清不退息。',
          '签署放款',
          ['borrow', a, b]
        )
        break
      }
      case 'repay':
        confirm('结清周转合同', '本次还款 ' + cash(s.l.debt) + '，固定利息不退。', '确认还款', ['repay', a])
        break
      case 'buy':
        nav('aisle:depot')
        break
      case 'eat':
        run(['eat', a], 'same')
        break
      case 'sleep': {
        const minutes = b ? Number(b) : undefined
        const plan = W.sleepPlan(s, a, 0, minutes)
        const issue = plan.issue || plan.parkingIssue || (plan.stay && !plan.stay.open ? plan.stay.reason : '')
        if (issue) {
          show(issue, true)
          break
        }
        const where = Winter.isDorm(s, a)
          ? W.winter(s).name
          : a === 'refuge'
            ? '急转床'
            : a === 'hotel'
              ? C.lodging(s.loc)
              : a === 'stranded'
                ? '街边应急留宿'
                : a === 'lot'
                  ? '欠费留车过夜？'
                  : a === 'rough'
                    ? '路边休息'
                    : '停好车休息'
        const schedule = plan.parking.forceWake ? '街边留宿' : minutes ? '闹钟 · ' + timeLeft(minutes) : '自然醒'
        const atmosphere = [plan.feel, Repose.here(s, a)].filter(Boolean).join(' · ')
        const cost = plan.parking.due ? '先不付款。' : '本次费用 ¥' + plan.fee + '。'
        const detail = [
          schedule,
          atmosphere,
          cost,
          plan.notice,
          Kitbag.moveHint(s, plan),
          s.job ? '留单可能过期。' : '',
        ]
          .filter(Boolean)
          .join(' ')
        confirm(
          where,
          detail,
          a === 'lot' ? '留车过夜' : '躺下',
          minutes ? ['sleep', a, minutes] : ['sleep', a],
          ''
        )
        break
      }
    }
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-go]')
    if (!btn || btn.disabled || btn.closest('[inert]')) return
    const value = btn.dataset.go
    const now = performance.now()
    if (
      !value.startsWith('task:') &&
      !value.startsWith('drive:') &&
      !(
        Venues.get(get()) &&
        (value.startsWith(get() + 'view:') || (Venues.active(s) && value.startsWith(get() + ':')))
      ) &&
      now - lastPick < 280 &&
      recent === value &&
      value !== 'back' &&
      value !== 'import' &&
      value !== 'atlas'
    )
      return
    lastPick = now
    recent = value
    if (cfg.sound && !s && theme.paused && value !== 'sound') syncAudio()
    feedback(value)
    clicked(value)
  })
  document.addEventListener('input', (e) => {
    if (e.target.id === 'start-seed') openingTerms.seed = e.target.value
    if (e.target.id === 'start-savings') {
      const input = e.target
      input.value = Benefits.savingsText(input.value)
      openingTerms = { ...Benefits.setup({ ...openingTerms, savings: +input.value }), seed: openingTerms.seed }
      Benefits.select(openingTerms, cfg.still, true)
    }
    if (e.target.dataset.film && Film.adjust(e.target, FilmScene.prefs)) updateFilm()
    if (e.target.id === 'volume') {
      Radio.setVolume(+e.target.value / 100)
      syncAudio()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (
      e.repeat ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.defaultPrevented ||
      e.isComposing ||
      (e.key !== 'Tab' && e.key !== 'Escape' && e.target.matches?.('input,textarea,select'))
    )
      return
    if (e.key === 'Escape') {
      e.preventDefault()
      if (accountAlert.firstChild) return clearBan()
      if (pending || get()) clicked('back')
      else if (onStreet) clicked('depart')
      else nav('settings')
    }
    if (e.key === 'Tab' && (pending || get())) {
      const bs = [...panels.querySelectorAll('button:not(:disabled),input,select,a[href],summary')].filter(
        (b) => !b.closest('[inert]') && b.offsetWidth
      )
      if (
        (e.shiftKey && bs[0] === document.activeElement) ||
        (!e.shiftKey && bs.at(-1) === document.activeElement)
      ) {
        e.preventDefault()
        bs[e.shiftKey ? bs.length - 1 : 0]?.focus()
      }
    }
    if (!pending && !path.length && s?.mode === 'city' && !onStreet) {
      if (e.key.toLowerCase() === 'm') clicked('atlas')
      const dest = { p: 'phone', c: 'cargo', r: 'radio' }[e.key.toLowerCase()]
      if (dest) nav(dest)
    }
  })
  window.addEventListener('storage', (event) => {
    if (!slot.changed(event)) return
    if (get() === 'settings') drawPanel()
    show(slot.notice, true)
  })
  savePrefs()
  render()
  if (slot.notice) show(slot.notice, true)
})()

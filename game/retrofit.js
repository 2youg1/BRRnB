;(() => {
  'use strict'
  const parts = {
    floor: ['隔热底板', 118, 95, '床脚与钢板之间垫一层硬毡。'],
    seal: ['尾门压条', 82, 55, '整修锁扣，重做压条。'],
    pane: ['夹层内窗', 95, 70, '原车窗内加一层透明板，沿窗槽压紧。'],
    liner: ['断桥衬条', 81, 55, '用衬条包住梁柱接缝和脚垫边。'],
    cell: ['驻车电源座（空座）', 109, 65, '只装接口，电池另计。可接固定暖器和排风设备。'],
    unit: ['翻修驻车电暖器', 122, 60, '靠铺位送暖。滤芯与进风格栅需要常清理。'],
  }
  const installers = HousePower.shops
  const docks = HousePower.docks
  const full = (s) => HousePower.capacity(s)
  const types = Object.keys(parts)
  const model = (s) => globalThis.Garage?.model(s) ?? s.garage?.type ?? 'thin'
  const key = (s) => s.retrofit
  const issued = (s) => ({
    lot: s.garage?.lot || 0,
    installed: {},
    power: 0,
    mode: 'off',
    ice: 0,
    lint: 0,
    at: -1,
  })
  const damp = (s) =>
    (s.cabin?.trim || 0) >= 52 || (s.cabin?.bedding || 0) >= 30 || (s.physio?.wet || 0) >= 45 || s.odor === 1
  const pct = (s, n) => {
    const cap = full(s)
    return cap ? Math.floor((n / cap) * 100) + '%' : '未供电'
  }
  const hours = (s) => W.minute(s) >= 480 && W.minute(s) < 1080
  const station = (s) => installers.includes(s.loc)
  const states = { off: '关机', night: '仅睡时', auto: '昼夜随用' }
  const active = (s, day) => key(s)?.mode === 'auto' || (!day && key(s)?.mode === 'night')
  const only = (s, k) => !!key(s)?.installed[k]
  const air = (s) => (s.heaterRun && !s.heaterRun.stop ? CabinAir.heat(s, s.t) * 0.46 : 0)
  const swap = (s) => {
    CabinAir.swap(s)
    delete s.retrofit
    delete s.heaterRun
  }
  function startup(s, kind, wake) {
    const r = key(s)
    if (
      !r ||
      model(s) === 'none' ||
      !['day', 'park', 'heat', 'rough', 'stranded', 'lot', 'doze'].includes(kind) ||
      !(wake > 0)
    )
      return null
    const demand = !!(r.installed.unit && active(s, kind === 'day') && kind !== 'doze')
    const stop = !demand
      ? ''
      : s.heaterRun?.stop ||
        HousePower.issue(s, wake) ||
        CabinAir.blocked(s) ||
        (!CabinAir.reserve(s) ? '暖器余电不足，未启动。' : '')
    return { heater: demand && !stop, stop }
  }
  function plan(s, kind, wake, _pack = false, timing) {
    if (
      ['hotel', 'berth', 'quilt', 'refuge'].includes(kind) &&
      s.cabinAir &&
      s.cabinAir.fan !== 'none' &&
      key(s) &&
      wake > 0
    ) {
      const { draw } = CabinAir.estimate(s, kind, wake, false, timing)
      return {
        bonus: 0,
        draw,
        text: CabinAir.reserve(s) > 0 ? '排风面板仍通电。' : '',
        air: 0,
        heater: false,
      }
    }
    const start = startup(s, kind, wake)
    if (!start) return { bonus: 0, draw: 0, text: '', air: 0, heater: false }
    const { heater, stop } = start
    const r = key(s)
    const useFan = s.cabinAir && s.cabinAir.fan !== 'none'
    const estimate =
      heater || useFan ? CabinAir.estimate(s, kind, wake, heater, timing) : { draw: 0, shortfall: '' }
    const draw = estimate.draw
    const issue =
      s.door >= 3
        ? '尾门没压紧。'
        : s.cabin?.vent
          ? '通风口开着。'
          : damp(s)
            ? '车里摸着潮。'
            : r.ice >= 2
              ? '格栅积霜。'
              : ''
    const text = [stop, heater ? '暖器开关 · ' + states[r.mode] + '。' : '', issue].filter(Boolean).join('')
    const activeState = heater && !s.heaterRun ? { ...s, heaterRun: {} } : s
    const bonus = CabinAir.comfort(activeState, s.t) - W.weather(s).temp
    return {
      draw,
      bonus,
      text,
      shortfall: estimate.shortfall,
      heater,
      air: heater ? CabinAir.heat(s, s.t) * 0.46 : 0,
    }
  }
  function enter(s, kind, wake) {
    if (s.heaterRun || !startup(s, kind, wake)?.heater) return
    s.heaterRun = { at: s.t, until: s.t + wake * 60 }
  }
  function finish(s) {
    const run = s.heaterRun
    if (!run) return
    if (run.at < s.t && !s.failure) CabinAir.advance(s, s.t - run.at, W)
    delete s.heaterRun
  }
  function tick(s, api) {
    const r = key(s)
    if (!r || s.t % 3600 || r.at === s.t || !s.cabin) return
    r.at = s.t
    const c = s.cabin
    if (r.installed.liner && c.trim > 0) c.trim = Math.max(0, c.trim - (s.parked || s.asleep ? 0.31 : 0.09))
    const running = s.heaterRun && !s.heaterRun.stop
    if (r.installed.pane && c.water > 30) Moisture.wipe(c, running ? 3 : 1)
    if (!r.installed.unit) return
    const before = r.ice
    const frost = Moisture.frozen(c)
    if (c.glass < 0 && frost >= (r.fresh ? 95 : 65) && !running && r.ice < 4) r.ice++
    else if ((c.glass > 2 || frost < 8) && r.ice) r.ice--
    if (before < 2 && r.ice === 2) api?.note?.(s, '窗槽积霜', '窗槽里的冰爬到了暖器格栅上。')
    if (before < 4 && r.ice === 4) api?.note?.(s, '暖器保护', '格栅冻住了，暖器保护灯亮了。')
  }
  function offer(s, a) {
    if (HousePower.handles(a)) return HousePower.offer(s, a)
    if (a === 'unit-new')
      return {
        ...offer(s, 'unit'),
        a,
        name: '新驻车电暖器',
        fee: 280,
        detail: '防霜格栅，滤芯磨耗减少约三成。热量和耗电与翻修机相同。',
      }
    const r = key(s)
    const busy = s.loaded || s.job || s.shift || s.bench || s.journey
    const blocked = model(s) === 'none' ? '车钥匙已经交了。' : busy ? '先把手里的工作交了。' : ''
    const shopError = !station(s)
      ? '到北岸、东站、造船港或修造厂办理。'
      : !hours(s)
        ? '车间八点开门，十八点收工。'
        : ''
    if (Object.hasOwn(parts, a)) {
      const [name, fee, min, detail] = parts[a]
      const reason =
        blocked ||
        (only(s, a) ? '这件已装好。' : a === 'unit' && !only(s, 'cell') ? '先装驻车电源座。' : shopError)
      return { a, name, fee, min, detail, reason }
    }
    if (a === 'charge' && r?.installed.cell) {
      const capacity = full(s)
      const due = Math.max(0, capacity - r.power)
      const grid = Ledger.network(s)
      const warm = HousePower.preheat(s)
      const min = 10 + Math.ceil(due / 36) + grid.delay + warm.min
      const reason =
        blocked ||
        HousePower.issue(s, min, true, true) ||
        (!due && !warm.min
          ? '电已充满。'
          : !docks.includes(s.loc)
            ? '本区没有车用充电位。'
            : HousePower.chargeIssue(s, min))
      return {
        a,
        name: '补足驻车电',
        fee: 3 + Math.ceil(due / 120) + grid.fee + warm.fee,
        min,
        detail:
          (warm.min ? '含回温 ' + warm.min + ' 分钟，费用 ¥' + warm.fee + '。' : '') +
          '补入 ' +
          (due / 200).toFixed(2) +
          ' kWh。' +
          grid.station,
        reason,
      }
    }
    if (a === 'service' && r?.installed.unit) {
      const reason = blocked || (!r.lint && !r.ice ? '格栅和滤芯刚清理过。' : '')
      return {
        a,
        name: '换滤芯、除霜',
        fee: 12,
        min: s.items.tool ? 20 : 40,
        detail: '换一块干滤芯，清掉格栅和窗槽积冰。',
        reason,
      }
    }
    if (Object.hasOwn(states, a) && r?.installed.unit) {
      return {
        a,
        name: states[a],
        fee: 0,
        min: 0,
        detail: '',
        reason: blocked || (r.mode === a ? '已经在这个档位。' : ''),
      }
    }
    return null
  }
  function act(s, a, api) {
    if (HousePower.handles(a)) return HousePower.act(s, a, api)
    const q = offer(s, a)
    api.assert(q && s.mode === 'city', '这里没有这项服务。')
    api.assert(!q.reason, q.reason)
    if (q.fee) api.counter(s, '车厢 · ' + q.name, q.fee)
    if (q.min) {
      s.warming = true
      if (a === 'charge') s.airCharging = true
      try {
        api.advance(s, q.min)
      } finally {
        delete s.warming
        delete s.airCharging
      }
      if (s.mode === 'end') return
    }
    const r = (s.retrofit ??= issued(s))
    if (a === 'unit-new') {
      r.fresh = true
      a = 'unit'
    }
    if (Object.hasOwn(parts, a)) {
      r.installed[a] = true
      if (a === 'seal') s.door = 0
      if (a === 'cell') r.power = 0
      if (a === 'unit') r.mode = 'night'
    } else if (a === 'charge') {
      r.power = full(s)
      CabinAir.reset(s)
    } else if (a === 'service') {
      r.ice = 0
      r.lint = 0
      if (s.cabinAir) s.cabinAir.filter = 0
      if (s.cabin) Moisture.wipe(s.cabin)
    } else r.mode = a
    if (q.min) api.note(s, q.name, q.detail)
  }
  function valid(s) {
    if (s.heaterRun !== undefined || !HousePower.valid(s)) return false
    const r = key(s)
    if (r === undefined) return true
    const inRange = (v, limit) => Number.isSafeInteger(v) && v >= 0 && v <= limit
    return (
      !!r &&
      s.garage?.type !== 'none' &&
      r.lot === (s.garage?.lot || 0) &&
      !!r.installed &&
      typeof r.installed === 'object' &&
      !Array.isArray(r.installed) &&
      Object.keys(r.installed).length > 0 &&
      Object.entries(r.installed).every(([k, v]) => types.includes(k) && v === true) &&
      (!r.installed.unit || r.installed.cell === true) &&
      typeof r.mode === 'string' &&
      Object.hasOwn(states, r.mode) &&
      (r.installed.cell || r.power === 0) &&
      inRange(r.power, HousePower.status(s).capacity) &&
      (r.fresh === undefined || (r.fresh === true && r.installed.unit && HousePower.hasNewHeater(s))) &&
      inRange(r.lint, 2880) &&
      inRange(r.ice, 4) &&
      (r.at === -1 || (inRange(r.at, s.t) && r.at % 3600 === 0)) &&
      (r.installed.unit || (r.mode === 'off' && !r.ice && !r.lint))
    )
  }
  function link(s, ui) {
    const r = key(s)
    const speed = r?.installed.unit
      ? states[r.mode] + ' · ' + pct(s, r.power)
      : r
        ? Object.keys(r.installed).length + ' 件已装'
        : '隔热、驻车电暖'
    const q = HousePower.status(s)
    const headline = q.order
      ? W.when(q.order.ready) + ' 到货'
      : q.pack?.until
        ? W.when(q.pack.until) + ' 到期'
        : speed
    return model(s) === 'none' && !q.order && !q.deposit
      ? ''
      : ui.row('nav:retrofit', '驻车改造', headline, '车间', 'tool')
  }
  function cutaway(s) {
    const idle = '#455873'
    const glow = '#ffd081'
    const mint = '#8ce7cc'
    const frost = '#9cd6ef'
    const ink = '#0a1628'
    const blue = '#30526d'
    const red = '#ff9279'
    const r = key(s)
    const installed = (k) => only(s, k)
    const seal = installed('seal') ? (s.door >= 3 ? red : mint) : idle
    const cap = full(s)
    const running =
      r?.installed.unit && r.mode !== 'off' && r.lint < 2880 && r.ice < 4 && CabinAir.reserve(s) > 0 && cap
    const cloth = damp(s) ? frost : '#d1896b'
    const pane = installed('pane') ? mint : idle
    const rails = installed('liner') ? mint : idle
    const battery = full(s) ? mint : idle
    const base = installed('floor') ? glow : idle
    const furnace = installed('unit') ? (running ? glow : red) : idle
    const path = (d, c) => '<path d="' + d + '" fill="' + c + '"/>'
    const rect = (x, y, w, h, c) =>
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
    const row = (n, f) => Array.from({ length: n }, (_, k) => f(k)).join('')
    const wheel = (x) =>
      '<g transform="translate(' +
      x +
      ' 58)">' +
      path('M-5 -10h10v2h3v3h2v10h-2v3h-3v2h-10v-2h-3v-3h-2v-10h2v-3h3z', ink) +
      rect(-5, -5, 10, 10, idle) +
      rect(-3, -6, 6, 12, idle) +
      rect(-6, -3, 12, 6, idle) +
      rect(-4, -4, 7, 2, frost) +
      rect(-2, -2, 4, 4, ink) +
      rect(-1, -1, 2, 2, blue) +
      '</g>'
    const pillows = ['bag', 'flat', 'mat'].includes(s.bed)
      ? rect(71, 39, 70, 6, '#cb9765') +
        rect(71, 41, 70, 3, '#865f56') +
        path('M73 39v-5h3v-3h55v2h5v6z', cloth) +
        row(6, (i) => rect(81 + i * 8, 32, 1, 6, '#995c54')) +
        rect(76, 31, 54, 1, '#f8ce9b') +
        rect(69, 35, 10, 4, '#e5dcc4') +
        rect(71, 34, 7, 1, '#fff5d9')
      : ''
    const heat = running
      ? '<g class="rf-draft">' +
        row(3, (k) => path('M' + (70 + k * 7) + ' 27v-3h-1v-4h1v-3h1v4h-1v2h1v4z', glow)) +
        '</g>'
      : ''
    const icing = r?.ice ? row(r.ice, (k) => rect(144 + k * 3, 30, 2, 2 + (k % 2) * 3, frost)) : ''
    return (
      '<svg class="rf-truck" viewBox="0 0 180 73" role="img" aria-label="驻车改造剖面，已装' +
      (types
        .filter(installed)
        .map((k) => parts[k][0])
        .join('、') || '零件为零') +
      '" shape-rendering="crispEdges">' +
      rect(6, 65, 168, 1, blue) +
      rect(20, 67, 144, 1, blue) +
      rect(28, 68, 115, 1, ink) +
      path('M7 55V39h3v-4h5l10-20h3v-3h21v46H7z', blue) +
      path('M15 36l12-22h19v22z', ink) +
      path('M18 34l10-18h15v18z', '#487392') +
      path('M19 33l9-17h9z', frost) +
      rect(32, 16, 2, 19, ink) +
      rect(9, 38, 37, 14, '#386784') +
      rect(10, 38, 36, 2, frost) +
      rect(7, 43, 5, 5, glow) +
      rect(12, 44, 2, 4, '#cf794f') +
      rect(37, 41, 5, 2, ink) +
      rect(7, 51, 9, 4, idle) +
      rect(25, 11, 24, 2, frost) +
      rect(29, 10, 17, 1, '#deeeec') +
      rect(48, 5, 119, 53, ink) +
      rect(50, 7, 115, 49, blue) +
      rect(53, 10, 109, 39, '#162b41') +
      rect(49, 5, 117, 2, frost) +
      rect(54, 4, 32, 1, '#e7f4ff') +
      rect(137, 4, 23, 1, '#e7f4ff') +
      rect(50, 10, 3, 37, rails) +
      rect(53, 9, 109, 2, rails) +
      rect(52, 45, 110, 3, base) +
      row(18, (i) => rect(54 + i * 6, 46, 3, 1, ink)) +
      rect(53, 48, 109, 2, ink) +
      rect(159, 11, 3, 34, seal) +
      rect(163, 12, 2, 34, idle) +
      rect(164, 27, 2, 9, frost) +
      rect(166, 42, 2, 7, red) +
      rect(98, 14, 53, 16, ink) +
      rect(100, 16, 49, 12, pane) +
      rect(101, 17, 47, 10, blue) +
      path('M101 25v-8h10zM132 26l9-9h4l-10 9z', '#527a94') +
      rect(124, 15, 2, 14, ink) +
      icing +
      rect(56, 28, 13, 16, furnace) +
      rect(57, 30, 11, 10, ink) +
      row(4, (k) => rect(58, 31 + 2 * k, 9, 1, furnace)) +
      rect(59, 41, 2, 2, ink) +
      rect(65, 41, 2, 2, ink) +
      rect(87, 51, 23, 10, ink) +
      rect(88, 52, 21, 8, battery) +
      rect(90, 53, 17, 6, ink) +
      row(4, (k) => rect(91 + 4 * k, 54, 3, 4, cap && (r?.power || 0) / cap > k / 4 ? mint : idle)) +
      rect(113, 52, 6, 3, glow) +
      rect(153, 52, 16, 4, idle) +
      rect(5, 54, 14, 3, blue) +
      rect(65, 52, 8, 2, frost) +
      wheel(31) +
      wheel(137) +
      pillows +
      heat +
      '</svg>'
    )
  }
  function badge(part) {
    const box = (x, y, w, h, c) =>
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#' + c + '"/>'
    const bars = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
    const mint = '86d2c2',
      gold = 'e6aa63',
      ice = 'afd0e0',
      ink = '122134',
      iron = '516d82',
      silk = 'dcc39a'
    const panel = (x, y) => box(x, y, 20, 4, iron) + box(x + 1, y, 18, 1, silk) + box(x + 2, y + 1, 17, 2, gold)
    const power = box(3, 8, 18, 12, ice) + box(5, 6, 4, 2, iron) + box(15, 6, 4, 2, iron) + box(5, 10, 14, 8, ink)
    const icons = {
      floor: panel(2, 15) + panel(2, 10) + panel(2, 5),
      seal:
        box(3, 4, 18, 16, iron) +
        box(6, 6, 12, 12, ink) +
        box(8, 8, 8, 8, mint) +
        box(10, 10, 4, 4, ink) +
        box(3, 12, 3, 4, gold),
      pane:
        box(2, 5, 16, 13, iron) +
        box(6, 3, 16, 14, ice) +
        box(8, 5, 12, 10, '457897') +
        box(9, 6, 3, 1, 'def2f6') +
        box(9, 7, 1, 3, ice) +
        box(13, 4, 1, 11, ice) +
        box(2, 18, 18, 2, mint),
      liner: bars(
        3,
        (i) => box(3 + i * 7, 3, 5, 18, iron) + box(4 + i * 7, 4, 3, 16, silk) + box(4 + i * 7, 10, 3, 4, mint)
      ),
      cell: power + bars(3, (i) => box(6 + i * 4, 11, 3, 6, mint)),
      unit:
        box(4, 6, 16, 14, silk) +
        box(6, 8, 12, 10, ink) +
        bars(4, (i) => box(7, 9 + 2 * i, 10, 1, gold)) +
        box(8, 4, 8, 2, iron) +
        box(13, 3, 3, 2, mint),
      charge: power + '<path d="M13 7h3l-3 5h4l-8 9 2-6H8z" fill="#ffcc6f"/>',
      service: box(5, 3, 14, 17, ice) + box(6, 4, 12, 15, iron) + bars(5, (i) => box(7 + i * 2, 5, 1, 13, silk)),
    }
    return '<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">' + icons[part] + '</svg>'
  }
  function view(s, ui) {
    const { label, note, row, line, travel } = ui
    if (model(s) === 'none') return note('车已交割，固定件随车。') + HousePower.view(s, ui)
    const r = key(s)
    const i = r?.installed || {}
    const todo = types.filter((t) => !i[t])
    const price = todo.reduce((v, t) => v + parts[t][1], 0)
    const cell = i.cell
    const unit = i.unit
    const series = unit
      ? r.ice >= 4
        ? '停机 · 结冰'
        : r.lint >= 2880
          ? '停机 · 换芯'
          : states[r.mode]
      : '车厢剖面'
    const status = [
      ['门封', s.door >= 3 ? '漏风' : i.seal ? '压紧' : '原装', s.door >= 3],
      ['内饰', s.cabin?.vent ? '留缝' : damp(s) ? '潮重' : '干爽', damp(s)],
      ['格栅', r?.ice ? '结霜 ' + r.ice + '/4' : '无霜', r?.ice >= 2],
      ['滤芯', unit ? Math.ceil((2880 - r.lint) / 28.8) + '%' : '—', r?.lint > 2159],
    ]
    const item = (a) => {
      const q = offer(s, a)
      if (!q || only(s, a) || (a === 'unit-new' && unit)) return ''
      const info = q.min + ' 分 · ' + q.detail
      const icon = '<div class="rf-print">' + badge(a === 'unit-new' ? 'unit' : a) + '</div>'
      const inner = q.reason
        ? '<div class="rf-card">' +
          line(q.name, '¥' + q.fee) +
          note(info + ((a === 'unit' && !cell) || !types.includes(a) ? q.reason : '')) +
          '</div>'
        : row('retrofit:' + a, q.name, info, '¥' + q.fee)
      return '<div class="rf-kit' + (q.reason ? ' is-locked' : '') + '">' + icon + inner + '</div>'
    }
    const routes = (zones) =>
      '<details><summary>街区一览</summary>' +
      zones
        .filter((z) => z !== s.loc)
        .map((z) => travel(z))
        .join('') +
      '</details>'
    let out =
      '<div class="rf-panel"><div class="rf-top"><div><small>改装工单　' +
      (types.length - todo.length) +
      ' / ' +
      types.length +
      '</small><b>' +
      Garage.name(s) +
      '</b></div><span>' +
      series +
      '</span></div>' +
      cutaway(s) +
      '<div class="rf-facts">' +
      status
        .map(
          ([title, value, bad]) =>
            '<span' + (bad ? ' class="is-alert"' : '') + '>' + title + '<b>' + value + '</b></span>'
        )
        .join('') +
      '</div>' +
      '<div class="rf-tags">' +
      types.map((a) => '<span' + (i[a] ? ' class="is-set"' : '') + '>' + parts[a][0] + '</span>').join('') +
      '</div></div>'
    if (cell) {
      const capacity = full(s)
      out +=
        line('驻车电源', pct(s, r.power) + ' · 暖器与排风共用') +
        '<div class="rf-gauge"><i style="width:' +
        (capacity ? (r.power * 100) / capacity : 0) +
        '%"></i></div>'
      if (unit) {
        out +=
          '<div class="rf-switch">' +
          Object.entries(states)
            .map(
              ([k, v]) =>
                '<button data-go="retrofit:' +
                k +
                '" aria-pressed="' +
                (k === r.mode) +
                '"' +
                (offer(s, k).reason ? ' disabled' : '') +
                '>' +
                v +
                '</button>'
            )
            .join('') +
          '</div>'
        const issue = CabinAir.blocked(s)
        if (issue) out += note(issue)
      }
      if (r.power < capacity || HousePower.preheat(s).min) out += item('charge')
      if (unit && (r.lint || r.ice)) out += item('service')
      if (!docks.includes(s.loc)) out += label('驻车桩名录') + routes(docks)
    }
    out += HousePower.view(s, ui)
    if (!s.loaded && (i.pane || unit)) out += row('nav:cabin', '照看车窗与寝具', Moisture.summary(s), '', 'truck')
    if (todo.length) {
      const q = offer(s, todo[0])
      out +=
        label('改装车间 · 08:00 至 18:00') +
        line(
          '余下 ' + todo.length + ' 件 · ' + todo.reduce((n, a) => n + parts[a][2], 0) + ' 分钟',
          '¥' + price + ' 起 · 不含电池'
        )
      if (q.reason) out += note(q.reason)
      out += todo.map(item).join('') + item('unit-new')
      if (!station(s)) out += label('改装工坊名录') + routes(installers)
    }
    return out + note('电暖器朝铺位送风，额定 300 至 375 W。开风口不能防止一氧化碳中毒。固定件随车交割。')
  }
  globalThis.Retrofit = Object.freeze({ plan, enter, finish, tick, swap, valid, offer, act, air, link, view })
})()

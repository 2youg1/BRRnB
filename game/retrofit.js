;(() => {
  'use strict'
  const parts = {
    floor: ['隔热底板', 118, 95, '床脚与钢板之间垫一层硬毡，迟些才觉出凉。'],
    seal: ['尾门压条', 82, 55, '整修锁扣，重做压条。重载几趟后还得检查松紧。'],
    pane: ['夹层内窗', 95, 70, '车窗多一层，减轻冷辐射。擦水时别漏掉槽底。'],
    liner: ['断桥衬条', 81, 55, '包住梁柱接缝，脚垫边不易返潮。'],
    cell: ['驻车电源座（空座）', 109, 65, '只装接口，电池另计。仅接固定暖器。'],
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
  const air = (s) => s.heaterRun?.air || 0
  const swap = (s) => {
    delete s.retrofit
    delete s.heaterRun
  }
  function interval(s, minutes) {
    let low = Infinity,
      energy = 0
    const end = s.t + minutes * 60
    for (let at = s.t; at < end;) {
      const next = Math.min(end, (Math.floor(at / 3600) + 1) * 3600)
      const cold = W.weather(s, Math.floor((at + next) / 2)).temp
      low = Math.min(low, cold)
      energy += (next - at) * (cold <= -40 ? 125 : cold < -25 ? 110 : 100)
      at = next
    }
    return { low, required: Math.ceil(energy / 6000) }
  }
  function plan(s, kind, wake, pack = false, local) {
    const none = { bonus: 0, draw: 0, text: '', air: 0 }
    const r = key(s)
    const day = kind === 'day'
    if (!r || model(s) === 'none' || !['day', 'park', 'heat', 'rough', 'doze'].includes(kind) || !(wake > 0))
      return none
    const i = r.installed
    const range = local === undefined ? interval(s, wake) : null
    const cold = local ?? range.low
    const severe = cold <= -40
    const leak = s.door >= 3
    const packed =
      local !== undefined ? pack : pack || s.packUntil > s.t || (!day && kind === 'heat' && s.heat > 0)
    const complete = i.floor && i.seal && i.pane && i.liner
    const spread = ['mat', 'flat', 'bag'].includes(s.bed)
    const rate = severe ? 125 : cold < -25 ? 110 : 100
    const required = s.heaterRun?.draw || range?.required || Math.ceil((wake * rate) / 100)
    const demand = !!(i.unit && active(s, day) && kind !== 'doze')
    const unavailable = demand && !s.heaterRun ? HousePower.issue(s, wake) : ''
    const stop = !demand
      ? ''
      : unavailable
        ? unavailable
        : s.parked && !s.heaterRun
          ? '本次未开暖器。'
          : r.ice >= 4
            ? '进风格栅结冰，暖器停机。'
            : r.lint >= 2880
              ? '滤芯灯亮，暖器停机。'
              : r.power < required
                ? '暖器至少要 ' + Math.ceil((100 * required) / full(s)) + '% 电，余电不足，未启动。'
                : ''
    const draw = demand && !stop && !(local !== undefined && s.recline && !s.heaterRun) ? required : 0
    const issue = leak
      ? '尾门没压紧。'
      : s.cabin?.vent
        ? '风缝开着。'
        : damp(s)
          ? '湿气吃掉了暖意。'
          : r.ice >= 2
            ? '窗沿积霜。'
            : ''
    const ready = complete && !issue && draw && spread && packed
    const weakened =
      (s.empty || 0) >= 24 ||
      globalThis.Frost?.level(s) >= 3 ||
      (s.physio?.debt || 0) >= 75 ||
      s.chill >= 55 ||
      (s.thermalReserve ?? 1) < 0.15
    const shell =
      (i.floor ? (spread ? 4 : 1) : 0) + (i.seal && !leak ? 3 : 0) + (i.pane ? 3 : 0) + (i.liner ? 2 : 0)
    const warm = draw ? (complete ? 13 : 8) : 0
    const reduced =
      (weakened ? 5 : 0) + (leak ? 6 : 0) + (s.cabin?.vent ? 4 : 0) + (damp(s) ? 6 : 0) + Math.min(r.ice, 3)
    let bonus = Math.max(0, shell + warm - reduced)
    if (severe && (!ready || weakened)) bonus = Math.min(4, bonus)
    const missing = !complete
      ? '车厢四面没做齐。'
      : !draw
        ? '暖器没开。'
        : !spread
          ? '先铺开寝具。'
          : !packed
            ? '还得配取暖包。'
            : ''
    const text =
      stop ||
      (draw ? '暖器耗去约 ' + pct(s, draw) + ' 的满电量。' : '') +
        (issue || (severe && !ready ? missing : weakened ? '身上还没缓过来。' : ''))
    return { draw, bonus, text, air: draw ? Math.min(8, Math.ceil(bonus * 0.38)) : 0 }
  }
  function enter(s, kind, wake, pack = false) {
    const q = plan(s, kind, wake, pack)
    if (!q.draw || s.heaterRun) return
    s.heaterRun = { ...q, start: s.t, wake }
  }
  function finish(s) {
    const run = s.heaterRun
    if (!run) return
    const r = key(s)
    const used = Math.min(run.draw, interval({ ...s, t: run.start }, Math.max(0, s.t - run.start) / 60).required)
    r.power = Math.max(0, r.power - used)
    r.lint = Math.min(2880, r.lint + (r.fresh ? Math.ceil(used * 0.7) : used))
    delete s.heaterRun
  }
  function tick(s, api) {
    const r = key(s)
    if (!r || s.t % 3600 || r.at === s.t || !s.cabin) return
    r.at = s.t
    const c = s.cabin
    if (r.installed.liner && c.trim > 0) c.trim = Math.max(0, c.trim - (s.parked || s.asleep ? 0.31 : 0.09))
    if (r.installed.pane && c.water > 30) c.water = Math.max(0, c.water - (s.heaterRun ? 3 : 1))
    if (!r.installed.unit) return
    const before = r.ice
    if (c.glass < 0 && c.water >= (r.fresh ? 95 : 65) && !s.heaterRun && r.ice < 4) r.ice++
    else if ((c.glass > 2 || c.water < 8) && r.ice) r.ice--
    if (before < 2 && r.ice === 2)
      api?.note?.(s, '窗槽积霜', '冰沿着暖器格栅爬。把窗槽擦干，或去做一次除霜保养。')
    if (before < 4 && r.ice === 4) api?.note?.(s, '暖器保护', '格栅冻住了。先去除霜，今晚再开。')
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
      const min = 10 + Math.ceil(due / 36) + grid.delay
      const reason =
        blocked ||
        HousePower.issue(s, min, true) ||
        (!due ? '电已充满。' : !docks.includes(s.loc) ? '本区没有车用充电位。' : HousePower.chargeIssue(s, min))
      return {
        a,
        name: '补足驻车电',
        fee: 3 + Math.ceil(due / 120) + grid.fee,
        min,
        detail:
          '满电可用 ' + Math.floor(capacity / 75) + ' 至 ' + Math.floor(capacity / 60) + ' 小时。' + grid.station,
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
      api.advance(s, q.min)
      delete s.warming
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
    } else if (a === 'charge') r.power = full(s)
    else if (a === 'service') {
      r.ice = 0
      r.lint = 0
      if (s.cabin) s.cabin.water = 0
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
      model(s) !== 'none' &&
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
    const running = r?.installed.unit && r.mode !== 'off' && r.lint < 2880 && r.ice < 4 && r.power && cap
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
      zones
        .filter((z) => z !== s.loc)
        .map((z) => ({ z, time: W.road(s, s.loc, z).min }))
        .sort((a, b) => a.time - b.time)
        .slice(0, 2)
        .map((v) => travel(v.z))
        .join('')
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
        line('驻车电源', pct(s, r.power) + ' · 仅供暖器') +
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
        const sleep = W.sleepPlan(s, s.heat ? 'heat' : 'park')
        const overnight = Math.min(sleep.estimate || sleep.wish || 480, (W.end - s.t) / 60)
        const cold =
          W.instrument(s, 'info') === 3 && overnight > 0 ? '，约低至 ' + interval(s, overnight).low + '°C' : ''
        const run = plan(s, s.heat ? 'heat' : 'park', overnight)
        out += note(
          '若现在睡到自然醒，按约 ' +
            Math.ceil(overnight) +
            ' 分钟估算' +
            cold +
            '。' +
            (run.text || '暖器待命。') +
            (run.draw ? '届时余电约 ' + pct(s, r.power - run.draw) + '。' : '')
        )
      }
      if (r.power < capacity) out += item('charge')
      if (unit && (r.lint || r.ice)) out += item('service')
      if (!HousePower.openDocks(s).includes(s.loc))
        out += label('最近的驻车电桩') + routes(HousePower.openDocks(s))
      if (unit) out += note('滤芯用尽，下一次取暖前要更换。潮气结成冰会卡住格栅，清早擦净窗槽有助于除霜。')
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
      if (!station(s)) out += label('附近可安装') + routes(installers)
    }
    return (
      out +
      note(
        '零下四十度以下，车厢四面、驻车电暖、干燥铺盖和取暖包都得备齐。门漏风或身体虚弱时仍可能冻醒。固定件随车交割。'
      )
    )
  }
  globalThis.Retrofit = Object.freeze({ plan, enter, finish, tick, swap, valid, offer, act, air, link, view })
})()

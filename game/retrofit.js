;(() => {
  'use strict'
  const parts = {
    floor: ['隔热底板', 118, 95, '床脚与钢板之间垫一层硬毡。'],
    seal: ['尾门压条', 82, 55, '重做门框压条，锁扣另行检修。'],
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
    if (a === 'remount' && r?.installed.cell)
      return {
        a,
        name: '电源座换位',
        fee: 0,
        min: 35,
        detail: '凭原座免费调位，工时 35 分钟。电池留用。',
        reason: blocked || shopError,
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
  function complete(s, a, rail) {
    const r = (s.retrofit ??= issued(s))
    if (a === 'unit-new') {
      r.fresh = true
      a = 'unit'
    }
    if (Object.hasOwn(parts, a)) {
      r.installed[a] = true
      if (a === 'cell') {
        r.power = 0
        r.rail = rail
      }
      if (a === 'unit') r.mode = 'night'
    } else if (a === 'remount') r.rail = rail
    else if (a === 'charge') {
      r.power = full(s)
      CabinAir.reset(s)
    } else if (a === 'service') {
      r.ice = 0
      r.lint = 0
      if (s.cabinAir) s.cabinAir.filter = 0
      if (s.cabin) Moisture.wipe(s.cabin)
    } else r.mode = a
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
      (r.rail === undefined || (r.installed.cell && ['wall', 'tail'].includes(r.rail))) &&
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
  function view(s, ui) {
    if (!globalThis.PowerBayRoom) require('./power-bay-room.js')
    return PowerBayRoom.view(s, ui)[1]
  }
  globalThis.Retrofit = Object.freeze({
    plan,
    enter,
    finish,
    tick,
    swap,
    valid,
    offer,
    complete,
    air,
    damp,
    link,
    view,
  })
})()

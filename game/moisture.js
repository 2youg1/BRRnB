;(() => {
  'use strict'

  const H = 3600
  const model = (s) => s.garage?.type || 'thin'
  const volumes = { thin: 7.8, long: 11.52, insulated: 7.35 }
  const clamp = (n, cap = 100) => Math.max(0, Math.min(cap, n))
  const relax = (v, target, rate) => target + (v - target) * Math.exp(-rate)
  const saturation = (t) => 6.112 * Math.exp(t < 0 ? (22.46 * t) / (272.62 + t) : (17.67 * t) / (243.5 + t))
  const legacyDensity = (t) => (216.68 * 6.112 * Math.exp((17.67 * t) / (243.5 + t))) / (273.15 + t)
  const density = (t, air = t) => (216.68 * saturation(t)) / (273.15 + air)
  const humidity = (c) => clamp((c.vapor / density(c.temp)) * 100)
  const wet = (s) => s.physio?.wet || 0
  const inVan = (s) =>
    model(s) !== 'none' &&
    !!(s.asleep || s.recline || s.parked) &&
    !['hotel', 'berth', 'quilt', 'refuge'].includes(s.lodging)
  const hasBed = (s) => s.bed && s.bed !== 'removed'
  const openBed = (s) => ['bag', 'mat', 'flat'].includes(s.bed)
  const outside = (s) =>
    !s.asleep &&
    !s.parked &&
    !s.warming &&
    s.mode !== 'office' &&
    (s.labor === 'outside' || (!s.labor && !s.inside))
  const dryName = (n) => (n < 8 ? '干爽' : n < 25 ? '微潮' : n < 50 ? '摸着发凉' : n < 75 ? '湿重' : '浸透')
  const bedLoss = (part, water) => Math.round(part.warmth * (1 - part.loss * clamp((water - 12) / 88, 1)))
  const warmth = (s) => (model(s) !== 'none' && openBed(s) ? bedLoss(Fabrics.bed(s), s.cabin?.bedding || 0) : 0)
  const coat = (s) => bedLoss(Fabrics.coat(s), wet(s))
  const penalty = (s) =>
    model(s) !== 'none' && s.cabin?.vent
      ? Math.min(3, 1 + Number(s.cabin.wind >= 4) + Number(s.cabin.wind >= 10 || s.door >= 4))
      : 0
  const canCharge = (s) => !s.cabin?.fault && !s.cabin?.blocked && (s.cabin?.port || 0) < 50
  const frozen = (c) => c?.frost ?? (c?.glass < 0 ? c.water : 0)
  const liquid = (c) => (c?.water ?? 0) - frozen(c)
  function wipe(c, grams = c.water) {
    if (!(grams > 0)) return 0
    const ice = frozen(c)
    const removed = Math.min(grams, c.water)
    c.water -= removed
    c.frost = Math.min(ice, c.water)
    return removed
  }
  function deposit(c, grams) {
    if (!(grams > 0)) return 0
    const ice = frozen(c)
    const added = Math.min(grams, 220 - c.water)
    c.water += added
    c.frost = c.glass < 0 ? Math.min(c.water, ice + added) : ice
    return added
  }

  function initial(w) {
    return {
      at: -1,
      vent: false,
      temp: w.temp,
      glass: w.temp,
      vapor: Math.max(0.00001, (density(w.temp) * (w.rh ?? 70)) / 100),
      water: 0,
      frost: 0,
      trim: 0,
      bedding: 0,
      port: 0,
      fault: false,
      blocked: false,
      wind: w.wind || 0,
    }
  }

  function ensure(s, api) {
    return (s.cabin ||= initial(api.weather(s)))
  }

  function valid(s) {
    const c = s.cabin
    if (c === undefined) return true
    if (!c || typeof c.vent !== 'boolean' || typeof c.fault !== 'boolean' || typeof c.blocked !== 'boolean')
      return false
    if (!Number.isInteger(c.at) || (c.at !== -1 && (c.at < 0 || c.at > s.t || c.at % H))) return false
    const within = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi
    return (
      within(c.temp, -70, 70) &&
      within(c.glass, -70, 70) &&
      within(c.wind, 0, 100) &&
      within(c.vapor, 0.00001, Math.max(legacyDensity(c.temp), density(c.temp)) + 1e-7) &&
      within(c.water, 0, 220) &&
      (c.frost === undefined || within(c.frost, 0, c.water)) &&
      ['trim', 'bedding', 'port'].every((key) => within(c[key], 0, 100))
    )
  }

  function sorption(s) {
    const part = Fabrics.coat(s)
    const trapped = inVan(s) && s.cabin ? clamp((humidity(s.cabin) - 60) / 40, 1) : 0
    return { uptake: part.uptake, drying: part.drying * (1 - 0.62 * trapped) }
  }

  function conditions(s, c, w, watts = 0, fanPower = 0, rated = fanPower) {
    const type = model(s)
    const volume = volumes[type] || volumes.thin
    const sleep = inVan(s)
    const drive = !!(s.transit && s.labor === 'drive' && type !== 'none')
    const occupied = sleep || drive
    const sleeping = sleep && !!s.asleep
    const i = s.retrofit?.installed || {}
    const damage = s.door >= 4 ? 1 : s.door >= 3 ? 0.55 : 0.05 * (s.door || 0)
    const wind = Math.max(0, w.wind || 0)
    const sun = Math.min(1, (w.uv || 0) / 3)
    const passive =
      (type === 'insulated' ? 0.56 : 0.77) +
      Math.min(20, wind) * 0.085 +
      Math.sqrt(Math.abs(c.temp - w.temp)) * 0.07 +
      damage * (0.32 + 0.055 * wind) -
      (i.seal ? 0.25 : 0)
    const openings = (s.tailgateOpen || s.airTow ? 15 + wind : 0) + (c.vent ? 1.65 + wind * 0.24 : 0)
    const flow = rated >= 4 ? (rated >= 10 ? 26 : 11) * Math.min(1, fanPower / rated) : 0
    const exchange = Math.max(0.36, passive) + openings + (drive ? 4.8 : 0) + flow / volume
    const wall =
      (type === 'insulated' ? 28 : type === 'long' ? 53 : 44) *
      (1 - 0.2 * Number(!!i.liner) - 0.12 * Number(!!i.pane) - 0.1 * Number(!!i.floor) - 0.04 * Number(!!i.seal))
    const loss = wall + 0.33 * exchange * volume + wind * 0.46
    const passenger = occupied ? (sleeping ? 49 : 70) : 0
    const driveHeat = drive ? Math.max(0, Math.min(2500, loss * (19 - w.temp))) : 0
    const heat = watts * 0.46 + passenger + driveHeat + sun * (s.curtain?.hung ? 105 : 185)
    const target = Math.max(-69, Math.min(69, w.temp + heat / loss))
    const leak = damage + (s.tailgateOpen ? 0.9 : 0)
    const vapor = (occupied ? (sleeping ? 26 : 34) : 0) + (s.odor === 1 ? 3 : 0) + (occupied ? wet(s) * 0.045 : 0)
    return {
      sleep,
      drive,
      occupied,
      leak,
      sun,
      exchange,
      target,
      volume,
      relax: loss / (volume * 4.45),
      vapor,
      output: occupied ? (sleeping ? 11000 : 15000) : 0,
      ambient: (density(w.temp) * (w.rh ?? 70)) / 100,
    }
  }

  function changeGlass(c, target, dt) {
    const rate = 2.7
    const gramsPerDegreeHour = 6
    const next = relax(c.glass, target, rate * dt)
    let ice = frozen(c)
    const change = (from, to, hours) => {
      const degreeHours = target * hours + (from - to) / rate
      ice = clamp(ice - gramsPerDegreeHour * degreeHours, c.water)
    }
    if (c.glass * next < 0) {
      const crossing = Math.log1p(-c.glass / target) / rate
      change(c.glass, 0, crossing)
      change(0, next, dt - crossing)
    } else change(c.glass, next, dt)
    c.glass = next
    c.frost = ice
  }

  function exchangeAir(s, c, w, p, seconds) {
    const dt = seconds / H
    const { volume, exchange } = p
    const temp = relax(c.temp, p.target, p.relax * dt)
    const pane =
      w.temp + (temp - w.temp) * (s.retrofit?.installed?.pane ? 0.74 : p.drive ? 0.66 : 0.36) + p.sun * 2
    if (seconds > 60 && c.glass * pane < 0) {
      for (let left = seconds; left > 0; left -= 60) exchangeAir(s, c, w, p, Math.min(left, 60))
      return
    }
    c.wind = w.wind || 0
    c.temp = temp
    changeGlass(c, pane, dt)
    const ceiling = density(c.temp)
    const surface = density(c.glass, c.temp)
    const limit = Math.min(ceiling, 0.65 * surface + 0.35 * ceiling)
    const steady = p.ambient + p.vapor / (volume * exchange)
    const start = Math.min(c.vapor, limit)
    const mixed = relax(start, steady, exchange * dt)
    const excess = Math.max(0, steady - limit)
    const wetHours =
      mixed > limit && excess > 0 ? Math.max(0, dt - Math.log1p((limit - start) / excess) / exchange) : 0
    const transfer = (c.vapor - start + wetHours * excess * exchange) * volume
    const room = volume * Math.max(0, Math.min(limit, surface) - mixed)
    const evaporation = Math.min(liquid(c), room * -Math.expm1(-dt * (c.glass < 0 ? 0.18 : 1.45)))
    const sublimation = Math.min(c.frost, Math.max(0, room * -Math.expm1(-dt * 0.18) - evaporation))
    const returned = evaporation + sublimation
    c.vapor = Math.max(0.00001, Math.min(limit, mixed) + returned / volume)
    c.water = Math.max(0, c.water - returned)
    c.frost = Math.min(c.water, c.frost - sublimation)
    deposit(c, transfer)
  }

  function upholstery(s, c, w, p) {
    const { mesh } = Fabrics.gear(s)
    const rain = p.leak * w.precip
    const dampAir = clamp((humidity(c) - 72) / 28, 1)
    const gear = globalThis.Outfit?.effects(s)
    const runoff = (gear?.glass ?? 1) * clamp((liquid(c) - 32) / 88, 1) * (c.glass < 0 ? 0.38 : 1)
    if (!p.sleep) {
      const keep = Math.exp(-0.05 - 0.05 * p.exchange)
      c.frost = frozen(c) * keep
      c.water *= keep
    }
    const airing = 0.6 + 0.38 * p.exchange + 1.2 * p.sun + (p.drive ? 0.8 : 0)
    const dry = Math.max(0.12, 1 - humidity(c) / 108) * airing
    const soak = (gear?.trim ?? 1) * (1.1 * runoff + 0.23 * dampAir + 2.5 * rain) + (s.odor === 1 ? 1.4 : 0)
    c.trim = clamp(relax(c.trim, 0, 0.055 * dry) + soak * (1 - c.trim / 100))
    if (!hasBed(s)) return
    const part = Fabrics.bed(s)
    const laid = openBed(s)
    const contact = (s.odor === 1 ? 1.3 : 0) + 0.009 * c.trim + 0.28 * runoff + 0.48 * rain
    const sleeper = p.sleep && laid ? 0.19 + 0.006 * wet(s) : 0
    const uptake = (0.18 * dampAir + contact * (mesh ? 0.23 : 1)) * (laid ? 1 : 0.19) + sleeper
    const drying = dry * (laid ? 0.11 : 0.035) * (mesh ? 1.36 : 1)
    c.bedding = clamp(
      relax(c.bedding, 0, drying * part.drying) +
        uptake *
          part.uptake *
          (1 - c.bedding / 100) *
          (globalThis.Provisions?.packed(s, 'd05') && !laid ? 0.21 : 1)
    )
  }

  function connector(s, c, w, p) {
    const { pouch } = Fabrics.gear(s)
    const spray = outside(s) ? Math.min(15, w.precip * (s.labor === 'outside' ? 14 : 2.4)) : 0
    const sleeve = Math.max(0, wet(s) - 42) * 0.095
    const drips = p.sleep ? clamp((liquid(c) - 80) / 90, 1) * clamp((c.trim - 25) / 50, 1) * 4 : 0
    const exposure = (spray + sleeve + drips) * (pouch ? 0.12 : 1)
    const drying = exposure > 1 ? 0.026 : outside(s) ? 0.085 : p.sleep ? 0.055 : 0.2
    c.port = clamp(relax(c.port, 0, drying) + exposure)
    if (c.port >= 50) c.blocked = true
    if (c.port <= 12) c.blocked = false
    if (c.port >= 80) c.fault = true
  }

  function tick(s, api) {
    if (s.t % H || s.cabin?.at === s.t) return
    const c = ensure(s, api)
    const previous = { ...c }
    const w = api.weather(s)
    const parked = model(s) !== 'none'
    if (parked && s.cabinAir?.at !== s.t) CabinAir.advance(s, H, api)
    const site = s.parking?.hold ? api.weather(s, s.t, s.parking.zone) : w
    const p = parked ? conditions(s, c, site, 0, CabinAir.fan(s)) : { sleep: false }
    c.at = s.t
    if (parked) upholstery(s, c, site, p)
    connector(s, c, w, p)
    if (!api.note) return
    const notify = (title, body) => api.note(s, title, body)
    if (c.fault && !previous.fault) notify('接口自检失败', '插头接上又断了。手机屏幕上亮着检修标志。')
    else if (c.blocked && !previous.blocked && !c.fault)
      notify('充电口受潮', '接口旁亮了水滴灯。有线充电已断开，门厅有晾手机的通风架。')
    else if (!c.blocked && previous.blocked && !c.fault) notify('水滴灯熄了', '充电口又能接线了。')
    else if (c.port >= 24 && previous.port < 24)
      notify('口袋里潮了', '手机边框沾着细小的水珠。再湿下去，充电口就要断开了。')
    if (s.parking?.hold) return
    if (c.bedding >= 30 && previous.bedding < 30)
      notify('被窝不再蓬松', '靠车底的那一面沉了，身子压上去有股凉气。')
    if (c.trim >= 52 && previous.trim < 52)
      notify('门边的水印', '侧板软包按下去慢慢弹回来，摸过的地方留下了指印。')
  }

  function readings(c) {
    const gamma = Math.log((c.vapor * (273.15 + c.temp)) / (216.68 * 6.112))
    return {
      rh: humidity(c),
      dew: gamma < 0 ? (272.62 * gamma) / (22.46 - gamma) : (243.5 * gamma) / (17.67 - gamma),
    }
  }

  function pane(c) {
    if (c.water < 1) return '玻璃干净'
    const ice = frozen(c)
    const drops = liquid(c)
    if (ice >= 1 && drops >= 1) return drops >= 85 ? '霜下的水沿窗槽往下淌' : '窗角的霜边挂着水珠'
    if (ice > drops) return ice < 55 ? '窗角结霜' : '内侧结了一层白霜'
    return drops < 30 ? '玻璃起雾' : drops < 85 ? '窗上挂着水珠' : '水沿窗槽往下淌'
  }

  const socket = (c) =>
    c.fault
      ? '接口自检失败'
      : c.blocked || c.port >= 50
        ? '充电口已断开'
        : c.port >= 24
          ? '充电口沾水'
          : '接口正常'
  function summary(s) {
    const c = s.cabin
    if (model(s) === 'none') return '手机' + (c ? socket(c) : '接口正常') + '。'
    if (!c) return '车窗干净，通风口关着。'
    return (
      [
        pane(c),
        c.vent ? '风口开着' : '风口关着',
        c.port >= 24 || !canCharge(s)
          ? socket(c)
          : hasBed(s)
            ? '寝具' + dryName(c.bedding)
            : '内饰' + dryName(c.trim),
      ].join('，') + '。'
    )
  }

  function services(s, api) {
    const h = (s.t / H) % 24
    const covered =
      (s.loc === 2 && h >= 7 && h < 19) || (s.loc === 4 && h >= 6 && h < 21 && !api.forecast(s).washClosed)
    return { air: h >= 8 && h < 16, dry: covered, repair: s.loc === 3 && h >= 9 && h < 20 }
  }

  function options(s, c, api) {
    const service = services(s, api)
    const { cloth } = Fabrics.gear(s)
    const rows = [
      [
        'vent',
        c.vent ? '关上通风口' : '打开通风口',
        c.vent ? '把通风口的拨片合上。' : '常开至手动关闭。不能防止一氧化碳中毒。',
        5,
      ],
      [
        'wipe',
        '擦净窗槽',
        frozen(c) >= 1
          ? cloth
            ? '刮掉浮霜，用吸水布擦净窗框。'
            : '折起旧报纸刮去大半浮霜。'
          : cloth
            ? '吸水布连窗框一块擦干。'
            : '用旧报纸吸去大半水迹。',
        cloth ? 5 : 15,
        0,
        c.water < 1 ? '窗上没有积水。' : '',
      ],
      [
        'air',
        '把寝具搭到雨棚下',
        '雨棚晾绳 08:00–16:00 开放。',
        60,
        0,
        !hasBed(s) || c.bedding < 1 ? '没有要晾的寝具。' : !service.air ? '雨棚的晾绳已收起。' : '',
      ],
      [
        'dry',
        '寝具送烘',
        '沿河洗护或东站洗衣，烘完取回。',
        35,
        22,
        !hasBed(s) || c.bedding < 1 ? '没有要烘的寝具。' : !service.dry ? '这里暂时不能烘被。' : '',
      ],
      [
        'port',
        c.fault ? '晾干手机并自检' : '把手机留在干燥处',
        '拔掉线，放在门厅通风架上。',
        c.fault ? 120 : 60,
        0,
        c.port < 1 && !c.fault ? '手机没有受潮。' : '',
      ],
      [
        'repair',
        '新湾数码检修',
        '清理接口，做一次通电检查。',
        25,
        28,
        !c.fault ? '接口自检正常。' : !service.repair ? '新湾数码早九点开门，晚八点打烊。' : '',
      ],
    ]
    return rows
      .filter(([id]) => model(s) !== 'none' || id === 'port' || id === 'repair')
      .map(([id, title, detail, min, fee = 0, error = '']) => ({ id, title, detail, min, fee, error }))
  }

  function use(s, cmd, a, b, api) {
    const c = ensure(s, api)
    const action = options(s, c, api).find((o) => o.id === a)
    api.assert(
      cmd === 'cabin' && action,
      model(s) === 'none' ? '车已经交了，只能照看随身的手机。' : '车上没有这项操作。'
    )
    api.assert(!action.error, action.error)
    if (action.fee) api.pay(s, action.title, action.fee)
    if (a === 'vent') c.vent = !c.vent
    if (a === 'port' || a === 'repair') Charging.disconnect(s)
    const w = api.weather(s)
    api.advance(s, action.min)
    if (s.failure) return
    let text
    if (a === 'vent') text = c.vent ? '一丝风从窗边钻进来。' : '拨片合上，风声小了。'
    if (a === 'wipe') {
      const cloth = Fabrics.gear(s).cloth
      const icy = frozen(c) >= 1
      wipe(c, cloth ? c.water : c.water * 0.72)
      c.trim = clamp(c.trim - (cloth ? 12 : 3))
      text = icy
        ? cloth
          ? '擦去碎霜，窗槽也见底了。'
          : '碎霜落在报纸上，窗角还有一点白。'
        : cloth
          ? '布角拧出一股水，窗槽也见底了。'
          : '报纸湿透了，边角还留着一点水。'
    }
    if (a === 'air') {
      const sunlight = clamp(w.uv / 3, 1)
      const rate = (9 + 21 * sunlight + Math.min(7, w.wind)) * Fabrics.bed(s).drying
      c.bedding = clamp(c.bedding - rate)
      text = '拍了拍被角，收回车里。摸上去' + dryName(c.bedding) + '。'
    }
    if (a === 'dry') {
      c.bedding = 0
      text = '玻璃门停了，抱出来的一团还蓄着热。'
    }
    if (a === 'port' || a === 'repair') {
      c.port = 0
      c.blocked = false
      c.fault = false
      text = a === 'repair' ? '柜台递来一张自检回单。充电口恢复正常。' : '水滴灯熄了，接口自检通过。'
    }
    api.note(s, action.title, text)
  }

  function view(s, { row, label, note, line }) {
    const c = s.cabin || initial(W.weather(s))
    const buttons = options(s, c, W)
      .filter((o) => !o.error)
      .map((o) => row('cabin:' + o.id, o.title, o.detail, (o.fee ? '¥' + o.fee + ' · ' : '') + o.min + '分'))
      .join('')
    if (model(s) === 'none')
      return (
        label('手机接口') +
        line('充电口', socket(c)) +
        buttons +
        (c.fault ? note('新湾数码 09:00–20:00 可检修。') : '')
      )
    const rh = humidity(c)
    const gear = Fabrics.gear(s)
    const parts = [
      gear.mesh && '隔潮网垫在下面',
      gear.cloth && '吸水布挂在门边',
      gear.pouch && '手机装了防潮袋',
    ].filter(Boolean)
    return (
      label('后视镜温湿表') +
      line('厢内空气', c.temp.toFixed(1) + '℃ · ' + Math.round(rh) + '%') +
      line('窗玻璃', pane(c)) +
      (s.door >= 4 ? note('尾门锁舌松了。') : '') +
      line('内饰软包', dryName(c.trim)) +
      (hasBed(s) ? line(Fabrics.bed(s).name + (openBed(s) ? '' : ' · 收起'), dryName(c.bedding)) : '') +
      (Fabrics.coat(s).warmth ? line(Fabrics.coat(s).name, dryName(wet(s))) : '') +
      line('手机', socket(c)) +
      (parts.length ? note(parts.join('，') + '。') : '') +
      (!canCharge(s)
        ? note(c.fault ? '接口自检没过。新湾数码检修柜台 09:00–20:00 开放。' : '接口有水，暂时不能插线。')
        : '') +
      label('收拾车厢') +
      buttons +
      (hasBed(s) && c.bedding >= 1
        ? note('雨棚晾绳 08:00–16:00。烘被柜台 · 沿河老城 07:00–19:00 或东站广场 06:00–21:00，东站停水时歇业。')
        : '')
    )
  }

  function meter(s) {
    const c = s.cabin || initial(W.weather(s))
    return {
      ...c,
      frost: frozen(c),
      ...readings(c),
      window: pane(c),
      socket: socket(c),
      soft: dryName(c.trim),
      bed: dryName(c.bedding),
      coat: dryName(wet(s)),
      actions: options(s, c, W).filter((o) => !o.error),
    }
  }
  globalThis.Moisture = {
    tick,
    initial,
    frozen,
    liquid,
    wipe,
    deposit,
    humidity,
    inVan,
    conditions,
    exchangeAir,
    ensure,
    meter,
    dryName,
    valid,
    warmth,
    coat,
    sorption,
    penalty,
    canCharge,
    use,
    view,
    summary,
  }
})()

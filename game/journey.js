;(() => {
  'use strict'
  if (!globalThis.htmlText) require('./plain-text.js')
  if (!globalThis.Driving) require('./driving.js')
  if (!globalThis.Cockpit) require('./cockpit.js')
  function leg(s, min, api, km) {
    s.transit = true
    s.labor = s.journey.bus ? 'inside' : 'drive'
    const start = s.t
    api.timed(s, 'travelMinutes', min)
    const elapsed = (s.t - start) / 60
    Garage.drive(s, elapsed, km === undefined ? undefined : Math.floor((2 * km * elapsed) / min) / 2)
    delete s.labor
    delete s.transit
  }
  const stalled = (s) => !s.journey.bus && Frost.impaired(s)
  const relief = (s) =>
    stalled(s) && s.journey.stopped && !Benefits.eligible(s) && s.t >= (s.reliefAt ?? -7 * W.D) + 7 * W.D
  const canPack = (s) => !LocalHeat.patchIssue(s)
  const impacts = {
    door: '转弯慢了半拍，车尾擦上护栏。尾门撞歪了，锁扣合上又弹开。',
    injury: '车轮撞上路缘，方向盘猛地一扭。手腕扭伤了，直起腰也疼。',
  }
  function drivingRisk(s, to) {
    if (!Metabolism.intoxicated(s)) return ''
    const draw = WorldSeed.stream(s.seed, 'journey.alcohol', s.t, s.loc, to)
    const dose = s.metabolism.dose
    if (draw(100) < 10) return 'dui'
    if (draw(10000) < Math.min(6000, (dose - 55) * 120)) return 'crash'
    if (draw(10000) < Math.min(8000, (dose - 20) * 125)) return s.door < 4 && draw(2) === 0 ? 'door' : 'injury'
    return ''
  }
  function incident(s, result, api) {
    if (!result || s.mode !== 'city') return
    if (result === 'dui' || result === 'crash') {
      const stopped = result === 'dui'
      s.ending = result
      s.failure = stopped
        ? '交警示意靠边。吹气检查查出了酒驾，车钥匙和驾驶证一起留在了岗亭。'
        : '酒后开车，没能及时踩住刹车。严重交通事故后，享平再也没能回到车上。'
      s.mode = 'end'
      delete s.journey
      api.note(s, stopped ? '酒驾查处' : '交通事故', s.failure)
      return
    }
    if (result === 'door') s.door = 4
    else Workload.injure(s)
    s.journey.impact = result
    api.note(s, '酒后撞车', impacts[result])
  }
  function pullOver(s, api, heat, wait = 30) {
    s.transit = true
    Driving.parked(s)
    Repose.standby(s, W.shelter(s, heat, wait), api)
    delete s.transit
    api.note(s, '靠边停车', Frost.summary(s))
  }
  function act(s, cmd, a, api) {
    const { assert, note, pay } = api
    if (cmd === 'travel') {
      const to = api.index(a)
      assert(!s.journey && !s.bench && !s.shift && !s.loaded && W.zones[to] && to !== s.loc, '还有一段路要走。')
      const ticket = s.forecourtShift
      const route = ticket?.route || W.road(s, s.loc, to)
      if (route.walk) {
        s.inside = null
        s.walking = 'walk'
        try {
          api.timed(s, 'travelMinutes', route.min)
        } finally {
          delete s.walking
        }
        if (s.mode === 'city') {
          s.loc = to
          note(
            s,
            '步行抵达' + W.zones[to][0],
            route.via + ' · ' + route.km + ' 公里，走了 ' + route.min + ' 分钟。'
          )
        }
        return
      }
      const bus = !!route.bus
      const unfit = !bus && CabinAir.driveIssue(s)
      assert(!unfit, unfit)
      if (!ticket && route.energy?.add) return Forecourt.trip(s, 'travel', to, route, api)
      const busStop = route.shuttle
      const wait = busStop ? busStop.walk + busStop.wait : route.energy?.delay || 0
      const first = wait + Math.ceil((route.min - wait) / 2)
      if (bus) pay(s, (busStop ? '接驳 · ' : '公交 · ') + W.zones[to][0], route.fee)
      else Energy.burn(s, route, api)
      s.inside = null
      s.journey = {
        from: s.loc,
        to,
        first,
        bus,
        wait,
        km: route.km,
        started: ticket?.at ?? s.t,
        left: route.min - first,
        bridge: route.bridge,
        via: route.via + (route.notice ? ' · ' + route.notice : ''),
      }
      if (busStop) {
        s.transit = true
        try {
          s.walking = 'walk'
          api.timed(s, 'travelMinutes', busStop.walk)
          if (s.failure || s.mode === 'end') return
          if (busStop.wait) {
            s.walking = 'porch'
            api.timed(s, 'travelMinutes', busStop.wait)
          }
        } finally {
          delete s.walking
          delete s.transit
        }
        if (s.failure || s.mode === 'end') return
        note(s, busStop.stop, W.clock(s.t) + ' · ' + busStop.sign + '发车。')
      }
      const risk = bus ? '' : drivingRisk(s, to)
      if (bus) leg(s, busStop ? first - wait : first, api, route.km / 2)
      else {
        Driving.start(s.journey)
        leg(s, ticket ? 1 : wait + 1, api, 0.5)
      }
      incident(s, risk, api)
      return
    }
    const j = s.journey
    assert(j, '已经到站了。')
    if (cmd === 'care') {
      assert(
        ['shelter', 'clinic', 'warm', 'water', 'bread', 'meal', 'rest', 'sip'].includes(a),
        '前面的服务区没有卖。'
      )
      if (a === 'shelter') assert(Benefits.eligible(s), Benefits.denied)
      if (a === 'warm') assert(j.stopped && !j.lobby, '临时借座已到时。')
      s.transit = true
      Exposure.act(s, cmd, a, null, api)
      Driving.parked(s)
      if (a === 'warm') j.lobby = true
      delete s.transit
      return
    }
    assert(cmd === 'drive', '还在路上。')
    if (a === 'park' || a === 'heat') {
      assert(stalled(s), '不必在路肩久停。')
      return pullOver(s, api, a === 'heat')
    }
    if (a === 'stop') {
      assert(!j.stopped)
      j.stopped = true
      Driving.parked(s)
      if (j.cab) Object.assign(j.cab, { mirror: '', report: 'stop', cloth: false })
      s.transit = true
      s.warming = true
      api.advance(s, 30)
      delete s.transit
      delete s.warming
      if (s.mode === 'end') return
      if (!Hydration.gate(s, 250)) Metabolism.sip(s, 250)
      note(s, '路旁暖房', '热水壶烧开了第二遍。')
      return
    }
    const help = a === 'relief'
    if (help) {
      assert(relief(s), '这班车没等到换班司机。')
      s.reliefAt = s.t
      pullOver(s, api, false)
      if (s.mode === 'end') return
      note(s, '换班司机', '她调了一下后视镜。只顺路送到前面那个路口。')
    } else assert(!stalled(s), '手指扣不住方向盘。')
    let back
    if (j.bus) {
      assert(a === 'back' || a === 'on', '还在路上。')
      back = a === 'back'
      if (back) pay(s, '返程车票', Math.ceil(W.road(s, j.to, j.from).fee / 2))
      leg(s, back ? j.first - (j.wait || 0) : j.left, api, j.km ? j.km / 2 : undefined)
    } else if (help) {
      back = !!j.cab?.back
      leg(s, j.left, api, Driving.remaining(j))
    } else {
      const outcome = Driving.steer(s, a, api, leg)
      if (!outcome) return
      back = outcome === 'back'
    }
    if (s.mode === 'end') return
    delete s.journey
    s.loc = back ? j.from : j.to
    Parking.arrive(s, j.from, api)
    note(
      s,
      (back ? '折返' : '抵达') + W.zones[s.loc][0],
      j.via + ' · ' + Math.round((s.t - j.started) / 60) + ' 分钟'
    )
  }
  function valid(s) {
    if (s.reliefAt !== undefined && (!Number.isSafeInteger(s.reliefAt) || s.reliefAt < 0 || s.reliefAt > s.t))
      return false
    const j = s.journey
    if (!j) return true
    if (
      (j.impact !== undefined && (j.bus || typeof j.impact !== 'string' || !Object.hasOwn(impacts, j.impact))) ||
      (j.stopped !== undefined && j.stopped !== true) ||
      (j.lobby !== undefined && (!j.stopped || j.lobby !== true))
    )
      return false
    return (
      !s.loaded &&
      !s.shift &&
      !s.bench &&
      !s.inside &&
      j.from === s.loc &&
      Number.isSafeInteger(j.to) &&
      !!W.zones[j.to] &&
      j.to !== j.from &&
      j.bus === (Garage.model(s) === 'none') &&
      typeof j.bridge === 'boolean' &&
      typeof j.via === 'string' &&
      j.via.length < 160 &&
      (j.km === undefined ||
        (Number.isSafeInteger(j.km) &&
          j.km > 0 &&
          j.km < 300 &&
          Number.isSafeInteger(j.wait) &&
          j.wait >= 0 &&
          j.wait < j.first)) &&
      [j.first, j.left].every((n) => Number.isSafeInteger(n) && n > 0 && n < 1440) &&
      Number.isInteger(j.started) &&
      j.started >= 0 &&
      j.started < s.t &&
      Driving.valid(s, j)
    )
  }
  const place = (z) => W.zones[z][0]
  const cuts = new WeakMap()
  const drive = (s) => s.bench?.job.kind === 'drive'
  const progress = (s) => Bench.worked(s) / s.bench.duration
  function action(old, c, key) {
    const prior = Driving.observe(old)
    const moved = !!c && (prior.c.step !== c.step || c.done)
    return { key, moved, passed: prior.passing && c?.brake, prior }
  }
  function prepare(old, s, [cmd, a]) {
    if (s.mode !== 'city') return
    const prev = cuts.get(old)
    if (old.journey && !s.journey) {
      const j = old.journey
      const turn = j.cab?.axle?.bay || a
      cuts.set(s, {
        road: j,
        arrivalTurn: j.bus
          ? ''
          : turn === 'left'
            ? '左转'
            : turn === 'right'
              ? '右转'
              : turn === 'ahead'
                ? '直行'
                : '',
        back: s.loc === j.from,
        was: j.bus ? (j.first - (j.wait || 0)) / (j.first + j.left - (j.wait || 0)) : Driving.position(j),
      })
    } else if (old.dockShift?.trip && a === 'close' && s.loc !== old.loc && !s.loaded) {
      cuts.set(s, {
        road: { ...old.job, started: old.dockShift.start },
        unload: old.job,
        was: 1,
      })
    } else if (old.journey && s.journey && !s.journey.bus) {
      const motion = action(old, s.journey.cab, cmd === 'drive' ? a : '')
      cuts.set(s, { was: Driving.position(old.journey), motion })
    } else if (drive(old) && s.loc !== old.loc && !s.loaded) {
      cuts.set(s, {
        road: prev?.road || { ...old.job, started: old.bench.started },
        unload: old.job,
        was: progress(old),
      })
    } else if (drive(s)) {
      const road = prev?.road || { ...s.job, started: s.job.attendance?.start ?? old.bench?.started ?? old.t }
      const motion = cmd === 'drive' && Driving.active(old) ? action(old, s.bench.cab, a) : undefined
      cuts.set(s, { road, depart: cmd === 'deliver', was: old.bench ? progress(old) : 0, motion })
    } else if ((cmd === 'travel' || old.forecourtShift) && s.journey) cuts.set(s, { depart: true, was: 0 })
  }
  function scene(s, road, part, stage, high = false, cockpit) {
    const cut = cuts.get(s) || {}
    const { from, to, started } = road
    const start = { ...s, t: started }
    const freight = s.loaded || !!cut.unload
    const network = Shangnanze.network(W.zones, W.forecast(start).storm)
    const r = road.route || network[from][to]
    const stops = Atlas.itinerary(start, from, to)
    const points = Atlas.route(start, from, to)
    let sample = from,
      nearest = Infinity
    let elapsed = 0
    const total = network[from][to].km
    for (const [i, n] of stops.entries()) {
      if (i) elapsed += network[stops[i - 1]][n].km
      const distance = Math.abs(elapsed - total * part)
      if (distance < nearest) {
        sample = n
        nearest = distance
      }
    }
    const weather = cockpit?.w || W.weather(s, s.t, sample)
    const wasWeather = W.weather(start, started, from)
    const issue = W.issues(start).find((e) =>
      freight
        ? ['detour', 'road', 'spill'].includes(e.type)
        : e.cmd === 'travel' || ['plow', 'tire'].includes(e.type)
    )
    const condition =
      issue?.title ||
      (weather.storm
        ? '冻雨路网'
        : weather.visibility < 2
          ? '视距短'
          : r.bridge && weather.gust >= 10
            ? '桥面阵风'
            : r.bridge
              ? '过江桥面'
              : weather.gust >= 14
                ? '阵风较强'
                : '')
    const film = RoadArt.film(s, {
      from,
      to,
      stage,
      stops,
      points,
      high,
      weather,
      wasWeather,
      condition,
      part,
      bus: Garage.model(s) === 'none',
      bridge: r.bridge,
      started,
      was: part,
      cockpit,
      ...cut,
    })
    return { film, weather }
  }
  function loaded(s) {
    if (!s.loaded || !s.job?.count) return ''
    return scene(s, { ...s.job, started: s.t }, 0, 'load').film
  }
  function shoulder(s, { note, row }) {
    const j = s.journey
    const stuck = stalled(s)
    const warn = Frost.banner(s, { note, row })
    let out = stuck ? note(Frost.summary(s) + '手指扣不住方向盘，先别发车。') : ''
    out += warn
    if (!j.stopped) out += row('drive:stop', '服务区歇脚', '门廊短停一次 · 暖身接水', '30 分钟', 'cup')
    else if (!j.lobby && (stuck || Frost.alert(s))) {
      const gate = Admission.breakPlan(s)
      out += row('care:warm', '借座 · ' + gate.where, '最后一张休息条 · 35 分钟', '¥' + gate.fee, 'jacket')
    }
    if (!stuck) return out
    const plain = W.shelter(s, false, 30).text
    out += row('drive:park', '靠边等一阵', plain, '30 分钟', 'truck')
    if (canPack(s))
      out += row(
        'drive:heat',
        '拆一片暖贴再等',
        W.shelter(s, true, 30).text + ' · 随车还剩 ' + s.heat + ' 包',
        '30 分钟',
        'jacket'
      )
    if (s.meals > 0) out += row('care:meal', '拆随车便当', '还剩 ' + s.meals + ' 份', '15 分钟', 'food')
    if (s.items.food) out += row('care:bread', '吃红豆面包', '箱里最后一只', '15 分钟', 'food')
    if (relief(s))
      out += row(
        'drive:relief',
        '托换班司机顺路捎到站',
        '车内等候 · ' + plain + '。一周一次，不能折返。',
        30 + j.left + ' 分钟',
        'truck'
      )
    else if (j.stopped && !Benefits.eligible(s) && s.reliefAt !== undefined)
      out += note('换班车队到 ' + W.when(s.reliefAt + 7 * W.D) + ' 再来。')
    return out
  }
  function roadFeel(s, weather) {
    const bus = s.journey.bus
    const rider = { ...s, transit: true, labor: bus ? 'inside' : 'drive' }
    const cold = Frost.sensation(rider, { weather: () => weather })
    if (Frost.impaired(s)) return '手脚僵得不听使唤'
    if (cold >= 3) return '身上直打颤'
    if (cold >= 2) return '肩背阵阵发冷'
    if (cold) return '袖口透着凉意'
    if (!bus && (s.cabin?.temp ?? weather.temp) < 0) return '方向盘摸着冰凉'
    return '手脚还算暖和'
  }
  function view(s, { note, row, line, primary, fee }) {
    const j = s.journey
    const arrival = s.t + j.left * 60
    const car = !j.bus
    const cockpit = car && Driving.observe(s)
    const target = j.cab?.back ? j.from : j.to
    const scout = Parking.scout(s, target, arrival)
    const { film, weather } = scene(
      s,
      j,
      car ? Driving.position(j) : (j.first - (j.wait || 0)) / (j.first + j.left - (j.wait || 0)),
      j.stopped && (!car || !j.cab || j.cab.report === 'stop') ? 'rest' : 'road',
      scout.high,
      cockpit
    )
    const warn = shoulder(s, { note, row })
    const pause = stalled(s) || cockpit?.tipsy
    const caution = cockpit?.tipsy
      ? '<div class="dc-warning">路牌叠了影，握着方向盘手在飘。喝过酒，先靠边。</div>' +
        (j.stopped ? row('care:rest', '把钥匙收起来', '服务区长凳 · 歇一阵', '45 分钟', 'bag') : '')
      : ''
    const hold = s.job?.from === target ? line('登记截止', W.clock(s.job.deadline)) : ''
    const clue = Dispatch.clue(s, target)
    const route = j.cab?.back ? '折返' + place(j.from) : place(j.from) + ' → ' + place(j.to)
    const log =
      line(route, W.clock(s.t) + (car ? ' · 约 ' + W.clock(arrival) + ' 到' : '')) +
      (j.impact ? note(impacts[j.impact]) : '') +
      caution +
      (pause ? warn : '') +
      (car ? '' : film) +
      line(j.via, roadFeel(s, weather)) +
      (car ? note(scout.text) : '') +
      (clue ? note(clue) : '') +
      (pause ? '' : warn) +
      hold +
      (j.bus ? primary('drive:on', '继续　' + W.clock(arrival) + ' 到') : '') +
      (s.flask?.sips && s.thirst >= 35
        ? row('care:sip', '喝壶里的水', '还剩 ' + s.flask.sips + ' 杯', '2 分钟', 'cup')
        : '') +
      (j.bus || (!stalled(s) && Driving.canReturn(j))
        ? row(
            'drive:back',
            '折返' + place(j.from),
            j.bus ? j.first - (j.wait || 0) + ' 分钟' : '半程回车道 · 原路开回',
            j.bus ? fee(Math.ceil(W.road(s, j.to, j.from).fee / 2)) : '已预扣',
            'back'
          )
        : '')
    return car ? Cockpit.logbook(s, film, log, pause) : log
  }
  function enRoute(s, cut) {
    if (!cut?.road || cut.unload) return ''
    const entries = s.l.entries.filter(
      (r) =>
        r.at > cut.road.started &&
        r.at <= s.t &&
        (['wage', 'deduction'].includes(r.kind) || r.id.startsWith('garage/part/'))
    )
    if (!entries.length) return ''
    const amount = entries.reduce((sum, e) => sum + e.amount, 0)
    const label = entries.length > 1 ? entries.length + ' 笔收支' : htmlText(entries[0].label)
    const sign = amount < 0 ? '−' : amount > 0 ? '+' : ''
    const value = '¥' + (Math.abs(amount) / 100).toFixed(amount % 100 ? 2 : 0)
    return (
      '<button class="ra-ledger" data-go="nav:wallet"><span>' +
      W.clock(entries[0].at) +
      ' 途中 · ' +
      label +
      '</span><b>' +
      sign +
      value +
      ' ›</b></button>'
    )
  }
  function curb(s, { line, row, fee, note }) {
    const z = s.loc,
      bus = Garage.model(s) === 'none'
    const scout = Parking.scout(s, z)
    const current = Parking.summary(s)
    const cut = cuts.get(s)
    return (
      line(place(z), W.clock(s.t) + '　' + W.temperature(s) + '°C') +
      scene(
        s,
        cut?.road || { from: z, to: z, started: s.t },
        cut?.back ? 0 : 1,
        cut?.unload ? 'unload' : 'arrive',
        scout.high
      ).film +
      enRoute(s, cut) +
      Frost.banner(s, { note, row }) +
      (!bus
        ? note(current) +
          (Winter.kitchen(s).open
            ? row('nav:galley', Galley.shop(s), '汤面 ' + fee(W.bowlPrice(s)), '进店', 'food')
            : note(Winter.kitchen(s).reason)) +
          (Parking.canStealth(s) ? row('stealth', '找个空当停下', scout.text, '¥0') : '') +
          (Parking.canBuy(s)
            ? row('permit', '登记日票', Parking.hours(s) + ' 小时', fee(Parking.dayRate(s)), 'truck')
            : '')
        : '') +
      (Garage.appointment?.(s)?.where === s.loc ? Garage.visit(s, { row, line, note, fee }) : '') +
      row('nav:area:' + z, '沿街看看', Shangnanze.neighborhood[z], '', 'pin') +
      (s.job?.from === z ? row('nav:job', '去报到', s.job.name, '', 'box') : '')
    )
  }
  function freight(s) {
    const b = s.bench
    if (!drive(s)) return ''
    const j = s.job
    const road = cuts.get(s)?.road || { ...j, started: j.attendance?.start ?? b.started }
    const route = j.route || W.road({ ...s, t: road.started }, j.from, j.to, true)
    const arrival = s.t + (b.duration - Bench.worked(s)) * 60
    const cockpit = Driving.active(s) && Driving.observe(s)
    const report = b.cab?.done ? Driving.report(b.cab) : ''
    const r = Parking.scout(s, j.to, arrival)
    const film = scene(s, road, progress(s), 'haul', r.high, cockpit).film
    if (cockpit) return film
    return (
      film +
      '<small class="route-caption">' +
      report +
      (b.step === 0 ? route.via + '　→　' + place(j.to) : r.text) +
      '</small>'
    )
  }
  globalThis.Journey = {
    motion: (s) => cuts.get(s)?.motion,
    valid,
    act,
    view,
    curb,
    freight,
    prepare,
    loaded,
    drivingRisk,
  }
})()

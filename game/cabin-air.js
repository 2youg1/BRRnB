;(() => {
  'use strict'
  const { connections, canVent, boxOnline, useBox, heating } = require('../src/fit-energy.ts')
  const H = 3600
  const unit = 5 * H
  const bound = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
  function defaults(at) {
    return {
      at,
      fan: 'none',
      ice: 0,
      co2: 420,
      co: 0,
      load: 0,
      cell: 20,
      credit: 0,
      filter: 0,
      away: 0,
      zone: -1,
      warning: 0,
    }
  }
  const change = (value, target, rate, dt) => value + (target - value) * -Math.expm1(-rate * dt)
  function mix(a, p, dt) {
    const { volume, exchange, output, source, occupied } = p
    a.co2 = change(a.co2, 420 + output / (volume * exchange), exchange, dt)
    const k = 1 / 6
    const decay = Math.exp(-k * dt)
    const weighted =
      (source * -Math.expm1(-k * dt)) / k +
      ((a.co - source) * (Math.exp(-exchange * dt) - decay)) / (k - exchange)
    a.load = Math.max(0, a.load * decay + (occupied ? weighted : 0))
    a.co = change(a.co, source, exchange, dt)
    if (a.co < 0.001 && !source) a.co = 0
    if (a.load < 0.001 && !occupied) a.load = 0
  }

  function deliverable(temp) {
    if (temp < -20) return 0
    return bound(temp < 0 ? 0.8 + 0.015 * temp : 0.8 + temp * 0.01, 0, 1)
  }
  function available(a, power, capacity) {
    const held = Math.ceil(capacity * (1 - deliverable(a.cell)) - 1e-8)
    return a.cell < -20 ? 0 : Math.max(0, (power - held) * unit + a.credit)
  }
  function metering(a, r, required) {
    const charge = Math.max(0, Math.ceil((required - a.credit) / unit))
    r.power -= charge
    a.credit += charge * unit - required
    return charge
  }

  const daySeconds = 86400
  const circuits = ['off', 'auto', 'low', 'high']
  const outside = { active: false, high: false, start: 0, end: 0, source: 0 }
  const noCar = (s) => s.garage?.type === 'none'
  const occupied = (s) => !noCar(s) && (Moisture.inVan(s) || !!(s.transit && s.labor === 'drive'))
  const rig = { name: '排风与双探头', fee: 158, min: 45 }
  function fitIssue(s, block) {
    if (block) return block
    if (!s.retrofit?.installed.cell) return '先装驻车电源座。'
    if (!HousePower.shops.includes(s.loc)) return '去北岸、东站、造船港或修造厂工坊。'
    if (W.minute(s) < 480 || W.minute(s) >= 1080) return '车间八点开门，十八点收工。'
    if (s.t + rig.min * 60 >= W.end) return '入春前装不完了。'
    if (s.l.cash < rig.fee * 100) return '余额不足，还差 ¥' + Math.ceil((rig.fee * 100 - s.l.cash) / 100) + '。'
    if (Purse.notes(s) < rig.fee * 100 && !Purse.chargeable(s)) return '手机无法付款，现钞不够。'
    return ''
  }
  const sensor = (c) => c.temp >= -10 && c.temp <= 40 && Moisture.humidity(c) < 95
  const read = (s) => s.cabinAir || defaults(s.t)
  const observe = (s) => s.cabin || Moisture.initial(W.weather(s))
  const stepEnd = (t) => (Math.floor(t / 900) + 1) * 900
  const powerAt = (t) => (t <= -40 ? 375 : t < -25 ? 330 : 300)
  const reserve = (s, a = read(s)) => {
    if (!s.retrofit?.installed?.cell) return 0
    const capacity = HousePower.capacity(s)
    return capacity ? available(a, s.retrofit.power, capacity) : 0
  }
  function supply(s, wattSeconds) {
    if (!Number.isSafeInteger(wattSeconds) || wattSeconds <= 0 || noCar(s) || reserve(s) < wattSeconds)
      return false
    metering((s.cabinAir ??= defaults(s.t)), s.retrofit, wattSeconds)
    return true
  }
  function copy(s) {
    const v = { ...s }
    for (const k of ['cabin', 'cabinAir', 'retrofit', 'heaterRun', 'provisions']) if (s[k]) v[k] = { ...s[k] }
    return v
  }
  function swap(s) {
    const load = s.cabinAir?.load
    delete s.cabinAir
    if (load) s.cabinAir = { ...defaults(s.t), load }
  }
  function reset(s) {
    const a = (s.cabinAir ??= defaults(s.t))
    a.cell = 20
    a.credit = 0
  }
  function fanPower(a, c, enabled, person) {
    if (!enabled || a.fan === 'none') return 0
    if (a.ice >= 100 || a.fan === 'off') return 1
    if (a.fan === 'high') return 12
    if (a.fan === 'low') return 4
    if (sensor(c) && (Moisture.humidity(c) >= 81 || a.co2 >= 1500)) return 12
    return person ? 4 : 1
  }
  const fan = (s) => fanPower(read(s), observe(s), canVent(s, reserve(s) > 0), occupied(s))
  function fitness(s) {
    return Moisture.inVan(s) ? 1 - bound((read(s).co2 - 1300) / 17500, 0, 0.14) : 1
  }
  const vehicleZone = (s) => (s.parking?.hold ? s.parking.zone : s.loc)
  function site(s, t = s.t) {
    const zone = vehicleZone(s)
    if (noCar(s) || s.transit || s.journey || s.airTow || ![5, 13, 17].includes(zone)) return outside
    const a = s.cabinAir
    if (a?.zone === zone && a.away > t) return outside
    const slot = Parking.loading(s, zone, t)
    if (!slot.start || slot.end <= t) return outside
    const high = slot.end - slot.start > 8 * H && Disruption.grid(s, zone, slot.day).power < 0.75
    return {
      start: slot.start,
      end: slot.end,
      active: slot.active,
      high,
      source: slot.active ? (high ? 170 : 8) : 0,
    }
  }
  const residual = (a) => a.co > 8.01
  function warning(s, minutes = 0) {
    if (noCar(s)) return ''
    const q = site(s)
    const a = read(s)
    if (a.load >= 135) return '头痛乏力，脚下有些发飘。立即离车求助，不要自行驾驶。'
    if (q.high && q.active) return '货棚排风故障，燃气叉车仍在作业。值守员催离，立即离场求助。'
    if (a.fan !== 'none' && reserve(s) > 0 && sensor(observe(s)) && a.co >= 28)
      return '一氧化碳报警。立即离车求助，开风口不能保证安全。'
    if (residual(a)) return '值守员提醒，车里可能还有残留废气，立即离车求助。'
    if (q.high && q.start <= s.t + minutes * 60)
      return '货棚告示 · ' + W.when(q.start) + ' 加开燃气叉车班，棚顶排风停用。值守员要求移车。'
    if (q.start && q.start <= s.t + minutes * 60)
      return q.active
        ? '装卸口排着一队柴油车，发动机还在响。'
        : '装卸排班牌 · ' + W.when(q.start) + ' 柴油货车进场候车。'
    return ''
  }
  function cookIssue(s) {
    if (noCar(s)) return ''
    const q = site(s)
    const a = read(s)
    return a.load >= 135 || (q.high && q.active) || residual(a) ? warning(s) : ''
  }
  const driveIssue = (s) => (!noCar(s) && read(s).load >= 135 ? '头痛乏力，停止驾驶，请值守员帮忙。' : '')
  function wake(s, api, message, title) {
    if (!(s.recline || s.parked) || !Moisture.inVan(s) || s.airWake) return
    s.airWake = message
    api.note?.(s, title, message)
  }
  function gas(s, a, c, p, dt, q, api, hasPower) {
    mix(a, { ...p, source: q.source }, dt)
    if (!p.occupied) return
    const alarm = hasPower && a.fan !== 'none' && sensor(c) && a.co >= 28
    if ((q.source > 20 || alarm || residual(a)) && a.warning <= s.t) {
      a.warning = q.end || s.t + 2 * H
      const message = alarm
        ? '一氧化碳报警。立刻离车求助，排风不能保证安全。'
        : q.source > 20
          ? '值守员敲窗。棚内燃气叉车排烟，马上离场求助。'
          : '刚停过排烟异常的货棚，值守员提醒你先离车求助。'
      wake(s, api, message, alarm ? '车内警报' : '货棚警报')
    }
    if (a.load >= 380 && !s.failure) {
      s.failure = '货棚里燃气叉车排烟，车内积存了一氧化碳。长时间暴露后你失去意识，被急送医院，这一季结束了。'
      s.ending = 'air'
      s.mode = 'end'
      api.note?.(s, '一氧化碳中毒', s.failure)
    }
  }
  function blocked(s) {
    const r = s.retrofit
    if (!connections(s).heater) return '暖器专线没有接通。'
    if (r?.ice >= 4) return '进风格栅结冰，暖器停机。'
    if (r?.lint >= 2880) return '滤芯灯亮，暖器停机。'
    if (read(s).cell < -20) return '电芯过冷，驻车电池停止放电。'
    return ''
  }
  function allocation(s, a, wanted, seconds, availableNow, blower) {
    if (!availableNow || !(wanted + blower)) return { bill: 0, forHeat: 0 }
    const r = s.retrofit
    const limit = wanted ? Math.floor(((2880 - r.lint) * unit * 10 + a.filter) / (r.fresh ? 7 : 10)) : 0
    const energy = Math.min(wanted * seconds, limit)
    const total = energy + blower * seconds
    const bill = Math.min(availableNow, total)
    return { bill, forHeat: total ? Math.round((energy * bill) / total) : 0 }
  }
  function consume(s, a, wanted, seconds, availableNow, blower) {
    const r = s.retrofit
    const { bill, forHeat } = allocation(s, a, wanted, seconds, availableNow, blower)
    if (!bill) return { watts: 0, fanPower: 0 }
    metering(a, r, bill)
    if (forHeat) {
      const due = forHeat * (r.fresh ? 7 : 10) - a.filter
      const used = Math.max(0, Math.ceil(due / (unit * 10)))
      a.filter = used * unit * 10 - due
      r.lint = Math.min(2880, r.lint + used)
    }
    return { watts: forHeat / seconds, fanPower: (bill - forHeat) / seconds }
  }
  function heat(s, at, api = W) {
    const start = Math.floor(at / 900) * 900
    return powerAt(api.weather(s, start + 450, s.loc).temp)
  }
  function advance(s, seconds, api = W) {
    if (!(seconds > 0) || s.failure || s.cabinAir?.at === s.t) return
    const from = Math.max(0, s.t - seconds)
    if (noCar(s)) {
      if (s.cabinAir) {
        const a = s.cabinAir
        a.load *= Math.exp(-Math.max(0, s.t - Math.max(from, a.at)) / (6 * H))
        a.at = s.t
        if (a.load < 0.001) delete s.cabinAir
      }
      return
    }
    const a = (s.cabinAir ??= defaults(from))
    let t = Math.max(from, a.at)
    if (t >= s.t) return
    const zone = vehicleZone(s)
    const c = (s.cabin ??= Moisture.initial(api.weather(s, t, zone)))
    if (t - a.at > 6 * H) {
      const { temp, glass, vapor, wind } = Moisture.initial(api.weather(s, t, zone))
      Object.assign(c, { temp, glass, vapor, wind })
    }
    if (a.zone !== zone || s.transit || a.away <= from) {
      a.away = 0
      a.zone = -1
    }
    const r = s.retrofit
    const { pack, capacity: cap } = r?.installed?.cell ? HousePower.status(s) : { pack: null, capacity: 0 }
    while (t < s.t && !s.failure) {
      const next = Math.min(
        s.t,
        stepEnd(t),
        pack?.until > t ? pack.until : Infinity,
        r?.preheatUntil > t ? r.preheatUntil : Infinity
      )
      const elapsed = next - t,
        dt = elapsed / H,
        mid = Math.floor((t + next) / 2)
      const live = !!pack && t >= pack.at && (!pack.until || t < pack.until) && !s.airCharging
      const usable = live ? available(a, r.power, cap) : 0
      const active = heating(s, t)
      const wanted = active && !blocked(s) ? heat(s, t, api) : 0
      const wiring = connections(s)
      const blower = fanPower(a, c, wiring.independent ? boxOnline(s) && wiring.motor : usable > 0, occupied(s))
      const portable = useBox(s, elapsed, blower, true)
      const { watts, fanPower: house } = consume(s, a, wanted, elapsed, usable, wiring.independent ? 0 : blower)
      const flow = house + portable
      const w = api.weather(s, mid, zone)
      const p = Moisture.conditions(s, c, w, watts, flow, blower)
      Moisture.exchangeAir(s, c, w, p, elapsed)
      if (pack && t >= pack.at) a.cell = change(a.cell, c.temp + watts * 0.03, 1 / 24, dt)
      if (a.fan !== 'none') {
        const old = a.ice
        const iceRate =
          flow >= 4 && c.temp < 0 && Moisture.humidity(c) > 80
            ? (c.temp < -20 ? 6 : 2.5) * (flow >= 10 ? 1.4 : 1)
            : c.temp > 4
              ? -14
              : 0
        a.ice = bound(a.ice + iceRate * dt, 0, 100)
        if (old < 80 && a.ice >= 80) api.note?.(s, '排风格栅积霜', '风罩边缘挂满了一圈冰。')
        if (old < 100 && a.ice >= 100) wake(s, api, '风机冻堵停转，清理风罩后才能再开。', '风机故障')
      }
      const q = site(s, mid)
      gas(s, a, c, p, dt, q, api, usable > 0)
      a.at = next
      if (
        r?.preheatUntil &&
        (next >= r.preheatUntil || !wanted || watts < wanted || !live || available(a, r.power, cap) <= 0)
      )
        delete r.preheatUntil
      if (s.heaterRun) {
        s.heaterRun.at = next
        if (active && (watts < wanted || blocked(s) || !wanted || !live || available(a, r.power, cap) <= 0)) {
          const issue = blocked(s) || (!live ? '租期已到，驻车供暖停用。' : '余电不足，驻车供暖停机。')
          s.heaterRun.stop = issue
          if (next < s.heaterRun.until) wake(s, api, issue, '暖器停机')
        }
      }
      t = next
    }
    if (a.away <= s.t) {
      a.zone = -1
      a.away = 0
    }
  }
  function comfort(s, at = s.t) {
    const w = W.weather(s, at, s.loc)
    if (noCar(s)) return w.temp
    const c = s.cabin && s.t - read(s).at < 6 * H ? s.cabin : { ...Moisture.initial(w), vent: !!s.cabin?.vent }
    const i = s.retrofit?.installed || {}
    const spread = ['mat', 'flat', 'bag'].includes(s.bed)
    const loose = s.door >= 3
    const insulate =
      (i.floor ? (spread ? 4 : 1) : 0) + (i.pane ? 3 : 0) + (i.liner ? 2 : 0) + (i.seal && !loose ? 3 : 0)
    const availableNow = reserve(s)
    const blower = fanPower(read(s), c, canVent(s, availableNow > 0), true)
    const wanted = heating(s, at) && !blocked(s) && availableNow > 0 ? heat(s, at) : 0
    const elapsed = bound((at - s.t) * 2, 1, 900)
    const { bill, forHeat } = allocation(
      s,
      read(s),
      wanted,
      elapsed,
      availableNow,
      connections(s).independent ? 0 : blower
    )
    const watts = forHeat / elapsed
    const flow = (bill - forHeat) / elapsed + useBox(s, elapsed, blower, false)
    const p = Moisture.conditions(s, c, w, watts, flow, blower)
    const air = change(c.temp, p.target, p.relax, bound((at - s.t) / H, 0, 0.25))
    const direct = (watts * 0.54) / (spread ? 10 : 16)
    const draft = Moisture.penalty(s) + (loose ? (s.door >= 4 ? 4 : 2) : 0) + (blower >= 10 ? flow / blower : 0)
    const damp =
      bound(((s.cabin?.trim || 0) - 25) / 45, 0, 1) * 2 + bound(((s.physio?.wet || 0) - 30) / 55, 0, 1) * 2
    const ice = Math.min(3, s.retrofit?.ice || 0) * 0.55
    return air + insulate + direct - draft - damp - ice
  }
  function estimate(s, kind, minutes, run, timing) {
    const v = copy(s)
    const day = kind === 'day'
    const until = v.t + minutes * 60
    v.lodging = kind
    const asleepAt = day ? Infinity : v.t + (timing?.late || 0) * 60
    const preheat = timing?.heat ? asleepAt - 900 : Infinity
    v.parked = day
    v.recline = !day
    if (run) v.heaterRun = { at: v.t, until }
    let shortfall = ''
    const start = v.retrofit.power
    const api = { weather: W.weather }
    while (v.t < until && !v.failure && !v.airWake) {
      v.asleep = v.t >= asleepAt
      const edge = Math.min(
        until,
        stepEnd(v.t),
        v.t < asleepAt ? asleepAt : Infinity,
        v.t < preheat ? preheat : Infinity
      )
      const seconds = edge - v.t
      v.t = edge
      advance(v, seconds, api)
      if (!(edge % H)) {
        Moisture.tick(v, api)
        Retrofit.tick(v)
      }
      if (!shortfall && v.heaterRun?.stop && v.t < until)
        shortfall = '预计 ' + W.when(v.t) + ' 停热，' + v.heaterRun.stop
    }
    if (!shortfall && v.airWake && v.t < until) shortfall = '预计 ' + W.when(v.t) + ' 中断。' + v.airWake
    return { draw: start - v.retrofit.power, shortfall }
  }
  function coldTransfer(s, minutes) {
    const v = copy(s)
    const until = s.t + minutes * 60
    if (read(v).cell >= 5 + 75 * Math.expm1(minutes / 1440)) return false
    v.airCharging = true
    while (v.t < until) {
      const from = v.t
      v.t = Math.min(until, stepEnd(from))
      advance(v, v.t - from, { weather: W.weather })
      if (read(v).cell < 5) return true
    }
    return false
  }
  function installed(s) {
    let found = false
    for (let j = (s.l?.entries?.length || 0) - 1; j >= 0; j--) {
      const r = s.l.entries[j]
      if (r.handover && (r.handover.price > 0 || r.handover.from !== r.handover.to)) break
      if (r.airKit === undefined) continue
      const k = r.airKit
      if (
        !k ||
        found ||
        k.lot !== (s.garage?.lot || 0) ||
        !HousePower.shops.includes(k.zone) ||
        r.amount !== -rig.fee * 100 ||
        r.kind !== 'cash' ||
        r.at + rig.min * 60 > s.t ||
        r.at % daySeconds < 8 * H ||
        r.at % daySeconds >= 18 * H
      )
        return null
      found = true
    }
    return found
  }
  function valid(s) {
    if (
      s.airWake !== undefined ||
      s.airTow !== undefined ||
      s.airCharging !== undefined ||
      s.tailgateOpen !== undefined
    )
      return false
    const a = s.cabinAir
    if (a === undefined) return installed(s) === false
    if (!a || typeof a !== 'object' || Array.isArray(a) || !['none', ...circuits].includes(a.fan)) return false
    const range = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi
    const integer = (x, hi) => Number.isSafeInteger(x) && range(x, 0, hi)
    if (!integer(a.at, s.t) || !integer(a.warning, s.t + daySeconds) || !integer(a.away, s.t + daySeconds))
      return false
    if (![-1, 5, 13, 17].includes(a.zone) || (a.zone === -1) !== (a.away === 0)) return false
    if (installed(s) !== (a.fan !== 'none') || (a.fan !== 'none' && !s.retrofit?.installed?.cell)) return false
    if (a.fan === 'none' && a.ice) return false
    if (noCar(s) && (a.co || a.away || a.fan !== 'none')) return false
    if ((a.credit && !HousePower.status(s).pack) || (a.filter && !s.retrofit?.installed?.unit)) return false
    return (
      range(a.ice, 0, 100) &&
      range(a.co2, 400, 15000) &&
      range(a.co, 0, 300) &&
      range(a.load, 0, 1800) &&
      range(a.cell, -85, 90) &&
      integer(a.credit, unit - 1) &&
      integer(a.filter, unit * 10 - 1)
    )
  }
  function move(s) {
    const q = site(s)
    const a = read(s)
    const emergency = (q.high && q.active) || (!a.away && residual(a))
    if (!q.start && !emergency) return null
    const trip = emergency ? null : Energy.relocation(s)
    const help = emergency || trip.blocked
    return { q, trip, help, emergency, min: help ? 45 : 15 }
  }
  function panel(s) {
    if (noCar(s)) return null
    const a = read(s)
    const c = observe(s)
    const r = s.retrofit
    const state = HousePower.status(s)
    const siteNow = site(s)
    const humid = Moisture.humidity(c)
    const seen = a.fan !== 'none'
    const usable = reserve(s)
    const motor = fanPower(a, c, canVent(s, usable > 0), occupied(s))
    const issue = !state.live
      ? state.pack
        ? '租期已过'
        : '未装电池'
      : !usable
        ? a.cell < -20
          ? '电芯过冷'
          : '可用电耗尽'
        : ''
    const heatIssue = r?.installed.unit && r.mode !== 'off' ? issue || blocked(s) : ''
    const heater = r?.installed.unit
      ? heatIssue
        ? '停机'
        : { off: '关机', night: '仅睡时', auto: '昼夜随用' }[r.mode]
      : '未安装'
    const supply = issue || Math.floor((100 * usable) / (unit * state.capacity)) + '% 可用'
    const modes = { off: '关闭', auto: '自动', low: '低排', high: '强排' }
    const vent =
      !seen || a.fan === 'off'
        ? c.vent
          ? '风口开启'
          : '自然漏风'
        : a.ice >= 100
          ? '风机冻堵'
          : !usable
            ? '断电停转'
            : modes[a.fan] + (c.vent ? '加风口' : '')
    const blockedProbe = !seen
      ? '无探头'
      : !usable
        ? '无供电'
        : c.temp < -10
          ? '过冷'
          : c.temp > 40
            ? '过热'
            : humid >= 95
              ? '凝露'
              : ''
    const crowded = !blockedProbe && a.co2 >= 1500
    const alarm = !blockedProbe && a.co >= 28
    const incident = warning(s, daySeconds / 60)
    const level =
      alarm || residual(a) || (siteNow.high && siteNow.active) || a.load >= 135
        ? 2
        : incident ||
            crowded ||
            a.ice >= 80 ||
            heatIssue ||
            (seen && issue) ||
            humid >= 85 ||
            (seen && blockedProbe)
          ? 1
          : 0
    const notice =
      incident ||
      (a.ice >= 100
        ? '风罩结了厚冰，叶片已经停转。'
        : heatIssue
          ? heatIssue + ' 暖器无法供热。'
          : seen && issue
            ? issue + '，排风与探头已停用。'
            : a.ice >= 80
              ? '排风格栅挂满了霜。'
              : crowded
                ? '二氧化碳探头的黄灯亮了。'
                : seen && blockedProbe
                  ? '探头' + blockedProbe + '，读数栏变成了横线。'
                  : Moisture.summary(s))
    const metrics = []
    const set = (name, value) => metrics.push({ name, value })
    set('舱温', c.temp.toFixed(1) + '℃')
    set('湿度', Math.round(humid) + '%')
    set('CO₂', blockedProbe || (a.co2 > 5000 ? '超量程' : Math.round(a.co2 / 10) * 10 + ' ppm'))
    set('CO', blockedProbe || (a.co < 10 ? '低于量程' : Math.round(a.co) + ' ppm'))
    if (state.pack) {
      set('电芯', Math.round(a.cell) + '℃')
      set('可用电量', (usable / 3600000).toFixed(2) + ' kWh')
    }
    const actions = []
    const add = (go, title, detail, value, reason = '') => actions.push({ go, title, detail, value, reason })
    const busy = s.loaded || s.job || s.bench || s.shift || s.journey || s.cooking || s.vendor?.shift
    const block = busy ? '先交完手上的工作。' : ''
    const relocation = move(s)
    if (relocation) {
      const { help, trip, emergency, min } = relocation
      add(
        'air:away',
        emergency ? '离场并求助' : help ? '请移车板协助' : '挪至远场',
        emergency ? '到值守处求助，工作人员把车移到开阔处。车里可能仍有残留废气。' : trip.text + '车位费另计。',
        min + ' 分'
      )
    }
    add(
      'air:vent',
      c.vent ? '关回通风口' : '打开通风口',
      '手动拨片，不耗电。开风口不能防止一氧化碳中毒。',
      '5 分',
      s.loaded ? '先卸下车里的货。' : ''
    )
    if (!seen) {
      add(
        'air:fit',
        '安装' + rig.name,
        '车用风扇和 CO、CO₂ 探头。需驻车电，过冷或凝露时读数失效。施工 ' + rig.min + ' 分钟。',
        '¥' + rig.fee,
        fitIssue(s, block)
      )
    } else {
      if (a.ice > 0) add('air:clear', '清理风机结霜', '取下风罩，清掉格栅和叶片上的霜。', '15 分', block)
      for (const [id, label, detail, value] of [
        ['auto', '自动换气', '按湿度和 CO₂ 调档，探头失效时有人低排、无人待机。', '1–12 W'],
        ['low', '调至低排', '持续低排。离车后仍耗电。', '4 W'],
        ['high', '调至强排', '持续强排。离车后仍耗电。', '12 W'],
        ['off', '关闭排风', '风机停转，双探头继续待机。', '1 W'],
      ]) {
        if (a.fan !== id)
          add(
            'air:' + id,
            label,
            detail,
            value,
            id === 'off' ? '' : issue || (a.ice >= 100 ? '先清理风罩。' : '')
          )
      }
    }
    add('nav:retrofit', '驻车改造与补电', '查看设备、充电桩和电芯回温时间。', '查看')
    return { heater, vent, supply, notice, level, metrics, actions, spinning: motor >= 4 }
  }
  function act(s, id, b, api) {
    api.assert(
      s.mode === 'city' && !noCar(s) && !s.journey && typeof id === 'string' && (b == null || b === ''),
      '现在不能操作车厢设备。'
    )
    const action = panel(s).actions.find((q) => q.go === 'air:' + id)
    api.assert(action, '没有这项车厢操作。')
    api.assert(!action.reason, action.reason)
    if (id === 'vent') return Moisture.use(s, 'cabin', 'vent', null, api)
    if (id === 'fit') return PowerBay.start(s, 'fan', api, 'air')
    if (id === 'clear') {
      api.advance(s, 15)
      if (s.mode === 'end') return
      s.cabinAir.ice = 0
    } else if (id === 'away') {
      const { q, trip, help, emergency, min } = move(s)
      delete s.campBay
      if (help) {
        s.airTow = true
        if (emergency) s.warming = true
      } else {
        Energy.reposition(s, trip)
        s.transit = true
        s.labor = 'drive'
      }
      try {
        api.advance(s, min)
      } finally {
        delete s.airTow
        delete s.warming
        delete s.labor
        delete s.transit
      }
      if (s.mode === 'end') return
      const a = (s.cabinAir ??= defaults(s.t))
      if (q.end > s.t) {
        a.away = q.end
        a.zone = s.loc
      }
    } else {
      s.cabinAir.fan = id
    }
    api.note(s, action.title, action.detail)
  }
  globalThis.CabinAir = Object.freeze({
    fit(s, id) {
      const index = s.l.entries.findIndex((r) => r.id === id)
      s.l.entries[index] = { ...s.l.entries[index], airKit: { lot: s.garage?.lot || 0, zone: s.loc } }
      const a = (s.cabinAir ??= defaults(s.t))
      a.fan = 'auto'
    },
    kit(s) {
      const q = panel(s)?.actions.find((item) => item.go === 'air:fit')
      return q ? { ...rig, a: 'fan', detail: q.detail, reason: q.reason || '' } : null
    },
    coldTransfer,
    cookIssue,
    advance,
    act,
    valid,
    copy,
    swap,
    reset,
    panel,
    site,
    warning,
    driveIssue,
    fitness,
    comfort,
    estimate,
    blocked,
    reserve,
    supply,
    heat,
    fan,
  })
})()

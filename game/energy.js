;(() => {
  'use strict'
  const D = 86400,
    H = 3600
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
  const int = (n, lo, hi) => Number.isSafeInteger(n) && n >= lo && n <= hi
  const fixed = (n) => Math.round(100 * n) / 100
  const num = (n) => Number((n / 1000).toFixed(3))
  const units = (n, v) => num(n) + ' ' + v.unit
  const amount = (n) => '¥' + n.toFixed(2)
  const order = (s, p) => p.id + '-' + (s.garage?.lot || 0)
  const capacity = (p) => Math.round(1000 * p.capacity * (p.drive === 'electric' ? p.health : 1))
  function initial(s, p) {
    const start =
      p.id === 'thin' && !s.garage?.lot
        ? 6800
        : Math.round(
            (capacity(p) *
              (25 +
                (W.seedAt(
                  s.seed,
                  47109 + (s.garage?.lot || 0) * 87 + (p.id.charCodeAt(2) || 0),
                  'energy.tank',
                  p.id
                ) %
                  16))) /
              100
          )
    return { id: order(s, p), raw: start, last: -1, prime: 0 }
  }
  const tank = (s, p) => s.tank || initial(s, p)
  const write = (s) => (s.tank ??= initial(s, Motorpool.profile(s)))
  function tariff(s, z, ev) {
    const grid = Disruption.grid(s, z)
    const supply = ev ? grid.power : grid.fuel
    const grade = supply < 0.38 ? 3 : supply < 0.55 ? 2 : supply < 0.75 ? 1 : 0
    const hour = Math.floor(s.t / H) % 24
    const peak = (hour >= 17 && hour < 21) || (hour >= 8 && hour < 11)
    const low = hour >= 23 || hour < 6
    const day = W.day(s)
    const delta = ev
      ? (W.seedAt(s.seed, 86209 + z, 'energy.region') % 19) - 7
      : (W.seedAt(s.seed, 18528 + Math.floor((day - 1) / 7), 'energy.week') % 39) - 18
    const stock = ev ? [0, 5, 14, 27] : [0, 8, 18, 32]
    const rate = (ev ? (low ? 84 : peak ? 155 : 119) : 667) + delta
    const price = Math.round((rate * (100 + stock[grade])) / 100) / 100
    const queue = (ev ? [0, 7, 17, 31] : [0, 4, 11, 22])[grade]
    const limit = (ev ? [Infinity, Infinity, 22000, 9500] : [Infinity, Infinity, 14000, 6000])[grade]
    return { price, grade, queue, limit, tariff: ev ? (low ? '夜谷' : peak ? '高峰' : '平段') : '92 号' }
  }
  function status(s, z = s.loc) {
    const p = Motorpool.profile(s)
    if (!p) return null
    const ev = p.drive === 'electric'
    const t = tank(s, p)
    const temp = W.weather(s, s.t, z).temp
    const frost = clamp((12 - temp) / 19, 0, 1.95)
    const severe = clamp((-7 - temp) / 38)
    const prime = t.prime > s.t
    const warm = prime ? 1 : t.last < 0 ? 0 : clamp(1 - (s.t - t.last) / (2.5 * H)) * 0.72
    const age = clamp((s.garage?.distance || 0) / 85000, 0, 0.08)
    const worn = p.wear + age
    const inefficiency = 1 + worn * 0.16 + (ev ? 0.09 : 0.28) * (1 - p.health)
    const lock = ev
      ? clamp((frost * 0.115 + severe * 0.145) * (1.04 - p.health * 0.08) * (1 - 0.78 * warm), 0, 0.43)
      : 0
    const full = capacity(p)
    const floor = Math.round(full * lock)
    const usable = Math.max(0, t.raw - floor)
    const heat = ev ? (p.heatpump ? 0.24 : 0.36) : 0.13
    const multiplier = 1 + (heat * frost + severe * (ev ? 0.32 : 0.09)) * (1 - warm * (ev ? 0.29 : 0.19))
    const rate = Math.round(p.consumption * 10 * inefficiency * multiplier)
    const start = Math.round((ev ? 85 : 33) + (1 - warm) * frost * (ev ? (p.heatpump ? 315 : 420) : 73))
    const station = tariff(s, z, ev)
    const range = (n) => Math.floor(Math.max(0, n - start) / rate)
    const unit = ev ? 'kWh' : 'L'
    const kmCost = fixed((station.price * rate) / 1000)
    return {
      ...p,
      ...station,
      ev,
      unit,
      temp,
      prime,
      warm,
      rate,
      start,
      floor,
      usable,
      full,
      raw: t.raw,
      stored: num(t.raw),
      available: num(usable),
      nominal: p.capacity,
      capacity: num(full),
      locked: num(t.raw - usable),
      range: range(usable),
      fullRange: range(full - floor),
      kmCost,
    }
  }
  function fillTime(v, n, visits = 1) {
    if (!n) return 0
    if (!v.ev) return visits * (6 + v.queue) + Math.ceil(n / 9600)
    const chill = clamp((5 - v.temp) / 31) * (1 - 0.8 * v.warm)
    const fast = 420 * (1 - chill * 0.53) * (1 - v.grade * 0.12) * (0.7 + 0.3 * v.health)
    const slow = Math.min(n, Math.max(0, Math.min(v.full, v.raw + n) - Math.max(v.raw, v.full * 0.8)))
    return visits * (6 + v.queue) + Math.ceil((n + slow) / fast)
  }
  const priceOf = (v, n) => Math.ceil((Math.round(v.price * 100) * n) / 100000)
  function quote(s, z, route, loaded = false) {
    const v = status(s, z)
    if (!v || !route.km) return route
    const { km, fee: toll = 0 } = route
    const used = v.start + Math.ceil(km * v.rate * (loaded ? 1.15 : 1))
    const need = Math.max(0, used + v.floor - v.raw)
    const lot = v.ev ? 500 : 100
    const add = need ? Math.min(Math.max(v.full - v.raw, need), Math.ceil(need / lot) * lot) : 0
    const repeat = Math.min(v.limit, v.full - v.floor)
    const first = Math.min(v.limit, v.full - Math.min(v.floor, v.raw))
    const stops = add ? 1 + Math.ceil(Math.max(0, add - first) / repeat) : 0
    const delay = fillTime(v, add, stops)
    const purchase = priceOf(v, add)
    const fee = purchase + toll
    const value = Math.round((v.price * used) / 1000)
    const energy = {
      drive: v.drive,
      unit: v.unit,
      km,
      used,
      usage: num(used),
      add,
      delay,
      stops,
      purchase,
      toll,
      value,
      total: value + toll,
      price: v.price,
      from: v.raw,
      to: v.raw + add - used,
    }
    const extra = add
      ? '到站自助补' +
        (v.ev ? '电 ' : '油 ') +
        units(add, v) +
        ' ¥' +
        purchase +
        ' · ' +
        (stops > 1 ? stops + ' 站 ' : '') +
        delay +
        ' 分'
      : ''
    const notice = [route.notice, extra, toll ? '路桥 ¥' + toll : ''].filter(Boolean).join(' · ')
    return { ...route, min: route.min + delay, fee, energy, ...(notice ? { notice } : {}) }
  }
  function relocation(s, count = 1) {
    if (!count) return null
    const v = status(s)
    if (!v || !int(count, 1, 4)) throw Error('请核对车辆和挪车次数。')
    const km = count / 2
    const used = count * (v.start + Math.ceil(v.rate / 2))
    const unfit = CabinAir.driveIssue(s) || globalThis.Metabolism?.moveIssue(s)
    const blocked = !!unfit || !!s.job?.route || used > v.usable
    const reason =
      unfit || (s.job?.route ? '运单已锁定行车用量。' : v.ev ? '可用电量不够挪车。' : '余油不够挪车。')
    const text = blocked
      ? reason + '移车板送到保管点，取车等 45 分钟。'
      : '挪车 ' + km + ' 公里，用掉 ' + units(used, v) + '。'
    return { count, km, used, blocked, text, from: v.raw, unit: v.unit }
  }
  function reposition(s, movement) {
    if (!movement || movement.blocked) return
    const t = write(s)
    if (t.raw !== movement.from || movement.used > t.raw) throw Error('车辆余量已变，请重新找位。')
    t.raw -= movement.used
    t.prime = 0
    Garage.drive(s, 2 * movement.count, movement.km)
  }
  function burn(s, q, api) {
    const unfit = CabinAir.driveIssue(s)
    api.assert(!unfit, unfit)
    const e = q.energy
    const v = status(s)
    api.assert(
      v &&
        e &&
        e.drive === v.drive &&
        (e.add ? Forecourt.cleared(s, q) : v.raw === e.from) &&
        e.to === e.from + e.add - e.used &&
        int(e.to, 0, v.full) &&
        q.fee === e.purchase + e.toll,
      '车况有变，请重新核单。'
    )
    if (e.add) delete s.forecourtShift
    else if (e.toll) api.pay(s, '路桥 ¥' + e.toll, e.toll)
    const t = write(s)
    t.raw = e.to
    t.prime = 0
    t.last = s.t
    api.note(
      s,
      '行车联 · ' + e.km + ' 公里',
      '用掉 ' +
        units(e.used, v) +
        '，折合 ¥' +
        e.value +
        '。' +
        (q.fee ? '实付 ¥' + q.fee + '。' : '用车里剩的，未扣款。')
    )
  }
  function auxiliary(s, units, api) {
    const v = status(s)
    api.assert(v && int(units, 1, v.usable), '这一趟的油电已经留好，表底没有余量。')
    write(s).raw -= units
    if (s.job?.route) s.job.roadSpent = (s.job.roadSpent || 0) + units
  }
  function arrived(s) {
    if (s.tank) s.tank.last = s.t
  }
  function valid(s) {
    if (s.refueling !== undefined) return false
    if (s.pumpShift !== undefined && !int(s.pumpShift, 0, s.t)) return false
    const p = s.job?.route
    const used = s.job?.roadSpent
    if (used !== undefined && (!s.job.stow || !p || !int(used, 1, p.energy?.to))) return false
    if (p !== undefined) {
      const e = p?.energy
      if (
        !s.loaded ||
        !s.job.count ||
        !e ||
        !int(p.min, 1, 1440) ||
        !int(p.km, 1, 300) ||
        !int(p.fee, 0, 999) ||
        !int(e.used, 1, 100000) ||
        !int(e.add, 0, 120000) ||
        !int(e.toll, 0, 99) ||
        !int(e.delay, 0, p.min) ||
        !int(e.stops, 0, 24) ||
        !s.tank ||
        e.to !== s.tank.raw + (used || 0) ||
        e.from + e.add - e.used !== e.to ||
        p.km !== e.km ||
        p.fee !== e.purchase + e.toll ||
        typeof p.via !== 'string' ||
        p.via.length > 150 ||
        /[<>&]/.test(p.via) ||
        e.usage !== num(e.used) ||
        !['kWh', 'L'].includes(e.unit) ||
        !Number.isFinite(e.price) ||
        e.price < 0.1 ||
        e.price > 12 ||
        e.purchase !== priceOf(e, e.add) ||
        e.value !== Math.round((e.price * e.used) / 1000) ||
        e.total !== e.value + e.toll
      )
        return false
    }
    if (s.job?.pumpTicket !== undefined && (!p?.energy?.add || !Forecourt.paidTrip(s, s.job.pumpTicket, p)))
      return false
    const t = s.tank
    if (t === undefined) return true
    const car = Motorpool.profile(s)
    return (
      !!car &&
      !!t &&
      t.id === order(s, car) &&
      int(t.raw, 0, capacity(car)) &&
      int(t.last, -1, s.t) &&
      int(t.prime, 0, s.t + 90 * 60) &&
      (!t.prime || car.drive === 'electric')
    )
  }
  const poor = (s, v) => v.range < 8 && s.l.cash < 1500
  function offer(s, key, mode) {
    const v = status(s)
    if (!v) return null
    const busy = s.mode !== 'city' || s.loaded || s.journey || s.bench || s.shift || s.vendor?.shift || s.cooking
    const blocked = busy ? '先把手上的事办完。' : s.parking?.hold ? '车还在停车场，补缴取车再来。' : ''
    if (key === 'fill' && ['small', 'full', 'meter'].includes(mode)) {
      const due = v.full - v.raw
      const n = Math.min(due, mode === 'small' ? (v.ev ? 6000 : 4000) : due, v.limit)
      const fee = priceOf(v, n)
      const name =
        mode === 'small'
          ? v.ev
            ? '快充一段'
            : '少加一点'
          : mode === 'meter'
            ? '按预算加注'
            : n < due
              ? '按站限补给'
              : v.ev
                ? '充至满电'
                : '加满油箱'
      const min = fillTime(v, n)
      return {
        name,
        n,
        fee,
        min,
        reason:
          blocked ||
          (!n
            ? '已经满了。'
            : s.l.cash < (mode === 'meter' ? 1 : fee) * 100
              ? '还差 ' + amount((mode === 'meter' ? 1 : fee) - s.l.cash / 100) + '。'
              : ''),
        detail: units(n, v) + ' · ' + min + ' 分钟',
      }
    }
    if (key === 'prime' && v.ev) {
      const min = 12 + Math.round(clamp(-v.temp / 44) * 16) + v.queue
      const n = 600 + Math.round(clamp(-v.temp / 44) * 1350)
      const fee = priceOf(v, n)
      const reason =
        blocked ||
        (v.prime
          ? '电池已预热。'
          : v.temp > 4
            ? '本桩只在 4℃ 及以下提供预热。'
            : s.l.cash < fee * 100
              ? '余额不足。'
              : '')
      return {
        name: '接桩预热',
        min,
        fee,
        n,
        reason,
        detail: min + ' 分 · 通电 ' + units(n, v) + '，停放保温时限 90 分。',
      }
    }
    if (key === 'cabin' && v.ev && s.retrofit?.installed?.cell) {
      const r = s.retrofit
      const reserve = 10 * v.rate + v.start
      const cap = HousePower.capacity(s)
      const n = Math.max(0, Math.min(cap - r.power, Math.floor((v.usable - reserve) / 5)))
      const min = n ? 5 + Math.ceil(n / 6) : 0
      const reason =
        blocked ||
        HousePower.issue(s, min, true) ||
        (n && CabinAir.coldTransfer(s, min) ? '外放温度保护，驻车电源座拒接。' : '') ||
        (r.power === cap ? '驻车电已满。' : !n ? '给返程留十公里，暂不能外放。' : '')
      return {
        name: '接驻车电源座',
        min,
        fee: 0,
        n,
        reason,
        detail:
          '转出 ' +
          units(5 * n, v) +
          ' · ' +
          min +
          ' 分 · 驻车电至 ' +
          (cap ? Math.floor(((r.power + n) * 100) / cap) : 0) +
          '%',
      }
    }
    if (key === 'shift' && Forecourt.coupon(s, v)) {
      const n = Math.min(v.full - v.raw, v.ev ? 4400 : 1600)
      return {
        name: '凭抵工券接枪',
        min: 0,
        n,
        fee: 0,
        reason: blocked || (!n ? '已经满了。' : ''),
        detail: units(n, v) + ' · ' + W.when(s.pumpShift + 7 * D) + ' 前兑换。',
      }
    }
    if (key === 'shift' && poor(s, v)) {
      const min = 80
      const n = Math.min(v.full - v.raw, v.ev ? 4400 : 1600)
      const again = (s.pumpShift ?? -7 * D) + 7 * D
      const clock = W.minute(s)
      const reason =
        blocked ||
        (again > s.t
          ? W.when(again) + ' 后再来。'
          : clock < 360 || clock + min > 1260
            ? '白班收包裹，06:00 至 21:00。'
            : v.temp <= -40
              ? '室外货台停工。'
              : Frost.impaired(s)
                ? '手指僵了，先缓一缓。'
                : Metabolism.locked(s)
                  ? Metabolism.stop(s)
                  : W.workSinceRest(s) >= 475
                    ? '得先睡一阵。'
                    : '')
      return {
        name: '给站里分拣包裹',
        min,
        n,
        fee: 0,
        reason,
        detail: '80 分钟换 ' + units(n, v) + (v.ev ? '，附预热' : '') + '。一周一班，不找现。',
      }
    }
    return null
  }
  function act(s, key, mode, api) {
    const q = offer(s, key, mode)
    api.assert(q && !q.reason, q?.reason || '没有这个补给项目。')
    if (key !== 'cabin') return Forecourt.begin(s, key, mode, api)
    const t = write(s)
    s.inside = null
    s.refueling = s.airCharging = true
    try {
      api.advance(s, q.min)
    } finally {
      delete s.refueling
      delete s.airCharging
    }
    if (s.mode === 'end') return
    t.raw -= q.n * 5
    s.retrofit.power += q.n
    if (s.cabinAir && s.retrofit.power === HousePower.capacity(s)) s.cabinAir.credit = 0
    api.note(s, q.name, q.detail)
  }
  function link(s, ui) {
    const v = status(s)
    return v
      ? ui.row(
          'nav:energy',
          v.ev ? '电池与快充' : '油箱与加油',
          '表显可用 ' + units(v.usable, v),
          '约 ' + v.range + ' km',
          'truck'
        )
      : ''
  }
  const text = (n, d = 2) => String(Number(n.toFixed(d)))
  const rect = (x, y, w, h, c) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  function canopy(s, v) {
    const car = Motorpool.card(s, Motorpool.current(s))
    const van = car ? Motorpool.art(car) : Motorpool.legacy(s)
    const night = W.minute(s) < 410 || W.minute(s) > 1010
    const horizon = night ? '#293650' : '#425773'
    const accent = 'var(--en-light)',
      edge = 'var(--en-side)'
    const steel = '#597588',
      metal = '#9ab3bc',
      ink = '#0a172b',
      light = '#fcecc0'
    const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
    const yard = repeat(18, (i) => {
      const x = i * 12,
        h = (W.seedAt(s.seed, 87000 + s.loc * 19 + i, 'energy.skyline') % 20) + 6
      const c = [horizon, '#283958', '#203657'][i % 3]
      return (
        rect(x, 57 - h, 12, h, c) +
        rect(x + 1, 56 - h, 11, 1, metal) +
        repeat(6, (k) =>
          (k + i) % 4 && h > 5 + 4 * (k % 3)
            ? rect(
                x + 3 + 5 * Math.floor(k / 3),
                60 - h + 4 * (k % 3),
                2,
                1,
                (i + k) % 4 === 1 ? '#dbae75' : '#40617a'
              )
            : ''
        )
      )
    })
    const tower = (x) => rect(x, 29, 2, 31, ink) + rect(x - 2, 32, 6, 1, steel) + rect(x - 1, 30, 4, 1, metal)
    const ice = repeat(8, (i) => rect(7 + i * 27, 21, 1, ((i * s.loc + 1) % 4) + 1, metal))
    const columns = repeat(2, (i) => {
      const x = 39 + i * 111
      return (
        rect(x, 17, 7, 47, ink) +
        rect(x, 20, 4, 41, steel) +
        rect(x, 19, 2, 43, metal) +
        rect(x - 2, 53, 11, 10, ink) +
        rect(x - 1, 54, 9, 8, edge) +
        rect(x - 1, 55, 3, 6, accent)
      )
    })
    const glints = repeat(19, (i) =>
      rect(
        W.seedAt(s.seed, 71108 + i, 'energy.docks') % 199,
        65 + (i % 9),
        3 + (i % 10),
        1,
        i % 3 ? '#52657a' : '#708598'
      )
    )
    const snow = repeat(26, (i) => rect((i * 39 + 7) % 216, 2 + ((i * 19) % 71), 1 + (i % 2), 1, '#d5f2f4'))
    const lamp = (x) =>
      '<path d="M' +
      x +
      ' 22h18l19 42h-56z" fill="#fffcd3" opacity=".07"/>' +
      rect(x - 1, 20, 20, 3, steel) +
      rect(x, 21, 18, 2, light)
    const lampSign = v.ev ? 'M54 29h6l-3 5h4l-9 10 2-7h-4z' : 'M53 29h3v3h2v3h2v6h-2v2h-7v-2h-2v-6h2v-3h2z'
    const pump =
      rect(159, 30, 28, 39, ink) +
      rect(160, 31, 25, 36, steel) +
      rect(161, 31, 21, 36, metal) +
      rect(161, 32, 20, 29, edge) +
      rect(162, 34, 18, 9, ink) +
      rect(163, 35, 6, 1, steel) +
      repeat(6, (i) => rect(164 + i * 2.5, 39 - (i % 2), 1.5, 2 + (i % 2), accent)) +
      rect(163, 47, 16, 1, light) +
      rect(163, 51, 12, 3, accent) +
      rect(163, 55, 8, 4, accent) +
      rect(177, 55, 2, 4, ink) +
      rect(158, 66, 32, 3, ink) +
      rect(160, 65, 28, 1, light) +
      '<path d="M184 41H190V59H193V62H197V59H199V39H196V36H191" fill="none" stroke="' +
      ink +
      '" stroke-width="2"/>' +
      rect(189, 35, 4, 9, ink) +
      rect(190, 35, 2, 5, accent) +
      rect(159, 29, 26, 2, '#bde0e9') +
      '<path d="' +
      lampSign +
      '" transform="translate(45 -4) scale(1.22)" fill="' +
      accent +
      '"/>'
    const shop =
      rect(10, 35, 70, 28, '#203149') +
      rect(12, 37, 65, 17, '#a97353') +
      rect(12, 37, 65, 9, '#e3b472') +
      rect(10, 33, 70, 3, light) +
      repeat(6, (i) => rect(16 + i * 12, 36, 2, 19, ink)) +
      rect(11, 48, 68, 1, ink) +
      rect(10, 55, 70, 2, accent)
    const back =
      yard +
      rect(0, 57, 216, 21, '#192d43') +
      tower(3) +
      tower(204) +
      '<path d="M0 30L20 36H65L115 30L173 38L202 30H216" fill="none" stroke="' +
      ink +
      '"/>' +
      shop +
      columns +
      rect(0, 61, 216, 3, metal) +
      glints +
      rect(6, 8, 204, 13, ink) +
      rect(7, 9, 201, 9, edge) +
      rect(7, 9, 201, 3, accent) +
      rect(9, 14, 197, 1, accent) +
      rect(5, 7, 205, 2, '#a1c2d3') +
      rect(9, 6, 87, 1, '#bed8e0') +
      rect(153, 6, 48, 1, '#bed8e0') +
      ice +
      lamp(19) +
      lamp(87) +
      lamp(163) +
      pump +
      rect(40, 66, 101, 3, '#0e192b')
    const stop = rect(145, 55, 4, 15, ink) + rect(146, 55, 2, 13, accent) + rect(146, 61, 2, 3, ink)
    const svg = (art) => '<svg viewBox="0 0 216 78" shape-rendering="crispEdges">' + art + '</svg>'
    return (
      '<div class="en-yard' +
      (night ? ' en-night' : '') +
      '" aria-hidden="true">' +
      svg(back) +
      '<div class="en-van">' +
      van +
      '</div>' +
      svg(stop + '<g class="en-flakes">' + snow + '</g>') +
      '</div>'
    )
  }
  function ticket(s, k, m) {
    const q = offer(s, k, m)
    if (!q) return ''
    const mark =
      k === 'fill'
        ? m === 'small'
          ? '01'
          : m === 'meter'
            ? '03'
            : '02'
        : k === 'cabin'
          ? '↗'
          : k === 'prime'
            ? '温'
            : '班'
    const name = q.name
    const price =
      m === 'meter' ? '¥1 起' : q.fee ? '¥' + q.fee : k === 'cabin' ? '转电' : k === 'shift' ? '抵工' : ''
    const detail = q.reason && q.n === 0 ? q.reason : m === 'meter' ? '自定预授权 · 按表实收' : q.detail
    const unavailable = q.reason ? ' disabled' : ''
    return (
      '<button class="en-pick" data-go="energy:' +
      k +
      (m ? ':' + m : '') +
      '"' +
      unavailable +
      '>' +
      '<span class="en-num">' +
      mark +
      '</span><span class="en-name">' +
      name +
      '</span><strong>' +
      price +
      '</strong><small>' +
      detail +
      (q.reason && q.reason !== detail ? '<em>' + q.reason + '</em>' : '') +
      '</small></button>'
    )
  }
  function view(s, ui) {
    const v = status(s)
    if (!v) return ui.note('没有随车的补给卡。') + ui.row('nav:motorpool', '去寄售场看看')
    const volume = (n) => text(n, 3) + ' ' + v.unit
    const light = clamp((100 * v.usable) / v.full, 0, 100),
      lock = clamp((100 * (v.raw - v.usable)) / v.full, 0, 100 - light)
    const state = v.prime
      ? '预热至 ' + W.clock(s.tank.prime)
      : v.warm > 0.15
        ? '短停余温'
        : v.temp < 5
          ? '冷车'
          : '停车'
    const side = v.ev ? '直流桩' : '加油机'
    const title = W.zones[s.loc][0] + ' · ' + side
    const queue = v.queue ? '排队 ' + v.queue + ' 分钟' : '即到即用'
    const limit = Number.isFinite(v.limit) ? ' · 每次限 ' + units(v.limit, v) : ''
    const read = (key, value) => '<div><small>' + key + '</small><b>' + value + '</b></div>'
    const reserve = v.ev
      ? '电池 ' + volume(v.capacity) + ' / 标称 ' + volume(v.nominal)
      : '油箱 ' + volume(v.capacity)
    const reason = v.ev && v.locked ? '电池限用 ' + volume(v.locked) + '。' : ''
    const transfer = v.ev && s.retrofit?.installed?.cell
    const one = offer(s, 'fill', 'small'),
      full = offer(s, 'fill', 'full')
    const chip = v.ev ? (v.heatpump ? '纯电 · 热泵' : '纯电') : '汽油'
    const load = '空车 ' + text(v.rate / 10) + ' ' + v.unit + '/百公里，起步另耗 ' + units(v.start, v) + '。'
    return (
      '<section class="en-deck' +
      (v.ev ? ' en-blue' : '') +
      '"><header><b>' +
      title +
      '</b><time>' +
      W.clock(s.t) +
      '</time></header>' +
      canopy(s, v) +
      '<div class="en-dash"><div class="en-plate"><b>' +
      Garage.name(s) +
      '</b><span>' +
      chip +
      '　' +
      v.temp +
      '°C</span></div>' +
      '<div class="en-face"><span>约 <b>' +
      v.range +
      '</b> km</span><span>' +
      state +
      '<strong>' +
      Math.floor((100 * v.raw) / v.full) +
      '%</strong></span></div>' +
      '<div class="en-meter"><i style="width:' +
      light.toFixed(3) +
      '%"></i><em style="width:' +
      lock.toFixed(3) +
      '%"></em></div>' +
      '<div class="en-split"><span>可用 ' +
      volume(v.available) +
      '</span><span>' +
      '存量 ' +
      volume(v.stored) +
      '</span></div></div>' +
      (reason ? '<div class="en-warn">' + reason + '</div>' : '') +
      '<div class="en-pay">' +
      read(v.tariff + ' · 元 / ' + v.unit, amount(v.price)) +
      read('本站 · ' + ['正常', '减供', '限供', '轮供'][v.grade], queue) +
      '</div>' +
      (limit ? '<div class="en-limit">每车限补 ' + units(v.limit, v) + '，下一次重新排队。</div>' : '') +
      '<div class="en-buttons">' +
      ticket(s, 'shift') +
      (one.n === full.n ? '' : ticket(s, 'fill', 'small')) +
      ticket(s, 'fill', 'full') +
      (full.n && full.fee > 1 ? ticket(s, 'fill', 'meter') : '') +
      (v.ev && v.temp <= 4 ? ticket(s, 'prime') : '') +
      (transfer ? ticket(s, 'cabin') : '') +
      '</div>' +
      '<div class="en-note"><b>' +
      reserve +
      '</b>' +
      load +
      '出车缺' +
      (v.ev ? '电' : '油') +
      '先到站接枪。按表计量，不足一元收一元。' +
      '</div></section>'
    )
  }
  globalThis.Energy = Object.freeze({
    status,
    fillTime,
    priceOf,
    write,
    quote,
    relocation,
    reposition,
    burn,
    auxiliary,
    arrived,
    valid,
    offer,
    act,
    link,
    view,
  })
})()

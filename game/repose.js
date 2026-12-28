;(() => {
  'use strict'
  const H = 3600,
    D = 24 * H,
    moveMinutes = 15
  const presets = Object.freeze([90, 180, 360, 480, 540])
  const types = ['park', 'heat', 'rough', 'hotel', 'berth', 'quilt', 'refuge']
  const reasons = ['insomnia', 'noise', 'relocate', 'alarm', 'natural', 'checkout', 'winter', 'cold']
  const clip = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
  const five = (n) => Math.round(n / 5) * 5
  const inside = (kind) => ['hotel', 'berth', 'quilt', 'refuge'].includes(kind)
  const regular = (kind) => (kind === 'quilt' ? 'berth' : kind)
  const restless = (s) =>
    s.dream && s.t - s.dream.at <= H && ['noise', 'relocate', 'cold'].includes(s.dream.reason)
  function drive(s) {
    const f = Physiology.fatigue(s)
    const awake = (s.t - s.lastRest) / H
    const gap = s.physio?.at >= 0 ? Math.max(0, (s.t - s.physio.at) / H) : 0
    const missing = gap > 1 ? Math.max(0, 100 - (100 - f.pressure) * Math.exp(-gap / 18.2) - f.pressure) : 0
    const sleepy = f.sleepy + missing
    const pressure = Math.max(f.pressure + missing, clip(awake / 23) * 49)
    const fatigue = 0.09 * f.fatigue
    const drowsy = clip(Math.max(sleepy, pressure - 24 - f.mask * 0.45) + fatigue + (restless(s) ? 5 : 0), 0, 103)
    const feel = drowsy < 18 ? '毫无睡意' : drowsy < 31 ? '有点困' : drowsy < 54 ? '犯困' : '眼皮直打架'
    const wish = five(clip(255 + 3.7 * pressure + 1.2 * f.debt + 0.75 * f.phase, 300, 570))
    return { drowsy, feel, wish, insomnia: drowsy < 18 }
  }
  const bus = new Set([4, 10, 12, 16, 22])
  const loading = new Set([0, 1, 5, 6, 13, 17, 18])
  function sound(s, kind, at) {
    const h = (at % D) / H
    const day = h >= 6 && h < 19
    const peak = (h >= 7 && h < 9) || (h >= 16.5 && h < 19)
    const hour = day ? 1 : h < 22 && h >= 19 ? 0.32 : 0.025
    const traffic = Climate.urban(s.loc)
    const rush = bus.has(s.loc)
    const freight = loading.has(s.loc)
    const shift = Parking.loading(s, s.loc, at).active || (freight && ((h >= 4 && h < 8) || (h >= 14 && h < 16)))
    const ramp = rush && (day || (h >= 5 && h < 6) || (h >= 19 && h < 23))
    const calm = s.loc === 21 || s.loc === 7
    const cover = inside(kind) ? (kind === 'hotel' ? 0.17 : 0.36) : s.retrofit?.installed?.seal ? 0.79 : 1
    const glazed = Thermal.info(s).hung
    const light = day && !glazed && !inside(kind) ? 0.07 : 0
    const level = clip(
      ((0.13 + 0.46 * traffic + (peak ? 0.25 : 0)) * hour +
        (ramp ? 0.32 : 0) +
        (shift ? 0.66 : freight ? 0.055 : 0) +
        light) *
        (calm ? 0.42 : 1) *
        cover
    )
    return {
      level,
      day,
      tag: shift
        ? '叉车换班'
        : ramp
          ? '站台车流'
          : level > 0.48
            ? '临街车声'
            : calm
              ? '坡下安静'
              : level > 0.19
                ? '偶有车声'
                : '四周安静',
    }
  }
  function environment(s, kind, minutes, cover, kit, lining, pack, room, at) {
    const w = W.weather(s, at)
    if (room) return { comfort: room.comfort + (kind === 'quilt' && pack ? 4 : 0), outside: w.temp, cold: false }
    const shell =
      Outfit.effects(s).pad +
      Moisture.warmth(s) -
      Moisture.penalty(s) +
      (Garage.model(s) === 'insulated' ? 5 : Garage.model(s) === 'long' ? -2 : 0)
    const drafts =
      Math.round(Math.max(0, -w.temp - 23) * 0.31) + (Garage.model(s) === 'long' && w.temp < -25 ? 2 : 0)
    const heat = pack ? Math.max(7, 16 - drafts) : 0
    const equipment = Retrofit.plan(s, kind, minutes, pack, w.temp)
    const boosted =
      kit.draw || s.heaterRun
        ? equipment.bonus
        : equipment.draw
          ? Retrofit.plan({ ...s, recline: true }, kind, minutes, pack, w.temp).bonus
          : equipment.bonus
    const personal = Math.round(Conditioning.warmth(s) * 4 * clip((-w.temp - 7) / 20))
    const comfort =
      boosted +
      lining.bonus +
      w.temp +
      shell +
      heat -
      drafts -
      cover.loss +
      Math.round(Moisture.coat(s) * 0.8) -
      (s.odor ? 3 : 0) -
      (s.door >= 4 ? 4 : 0) -
      (s.empty >= 24 ? 3 : 0) -
      personal
    return { comfort: Math.round(comfort * 10) / 10, outside: w.temp, cold: comfort < -6 }
  }
  function time(s, kind, minutes, projection) {
    const f = drive(s)
    const wish = minutes ?? f.wish
    const wet = !inside(kind) && s.odor > 0 && W.spread(s.bed)
    const room = inside(kind) ? Winter.room(s, s.loc, regular(kind)) : null
    const hotel = !!room
    const home = hotel ? Winter.current(s) : null
    const returned = home && home.kind === regular(kind)
    const limit = returned ? home.until : W.end
    const capacity = Math.max(0, Math.min(W.end, limit) - s.t) / 60
    const rough = kind === 'rough'
    const lining = Thermal.plan(s, hotel ? 'hotel' : kind, W.forecast(s), wish)
    const parking = Parking.plan(s, hotel ? 'hotel' : kind, wish)
    const lot = rough ? Math.min(20, parking.search) + parking.debt : parking.late
    const discomfort =
      (s.blue >= 6 ? 22 : s.blue >= 3 ? 9 : 0) +
      (wet ? 15 : 0) +
      (Metabolism.appetite(s) > 0.64 ? 8 : 0) +
      (Palate.level(s) > 58 ? 7 : 0)
    const start = projection ? 0 : (W.delayFor(s, 'sleep', kind)?.delay || 0) + lot + (lining.late || 0)
    const settling = projection
      ? 0
      : f.insomnia
        ? 45
        : five(
            clip(
              20 -
                f.drowsy * 0.27 +
                Physiology.sleepDelay(s) * 0.5 +
                Math.max(0, discomfort - (s.relax || 0)) +
                (kind === 'quilt' ? 0 : (room?.delay || 0) * 0.25),
              5,
              85
            )
          )
    const fallen = projection || !f.insomnia
    const potential = fallen ? wish : 0
    const estimate = Math.min(capacity, potential + settling + start)
    const cutoff = estimate < potential + settling + start
    const ticket = Parking.plan(s, hotel ? 'hotel' : kind, estimate)
    const stay = hotel ? Winter.quote(s, kind, estimate) : null
    const heatTime = Math.max(0, (s.packUntil || 0) - s.t) / 60
    const heat =
      kind === 'heat'
        ? Math.min(s.heat, Math.max(0, Math.ceil((estimate - heatTime) / 360)))
        : kind === 'quilt'
          ? 1
          : 0
    const packMinutes = kind === 'quilt' ? 360 : heatTime + heat * 360
    const fee = stay ? stay.fee : ticket.fee
    return {
      kind,
      hotel,
      room,
      fallen,
      feel: f.feel,
      wish,
      late: Math.min(estimate, settling + start),
      wake: Math.max(0, estimate - settling - start),
      estimate,
      cutoff,
      parking: ticket,
      stay,
      fee,
      heat,
      packMinutes,
      wet,
    }
  }
  function intervals(from, length, packs) {
    const slices = []
    const until = from + length * 60
    for (let tick = from; tick < until;) {
      const to = Math.min(until, (Math.floor(tick / H) + 1) * H, tick < packs ? packs : Infinity)
      const dt = (to - tick) / 60
      slices.push({ at: tick, mid: Math.floor((tick + to) / 2), dt, pack: tick < packs })
      tick = to
    }
    return slices
  }
  function plan(s, kind, _booked = 0, minutes, projection = false) {
    if (!types.includes(kind) || (minutes != null && !presets.includes(minutes)))
      return { issue: '请重新选住处和闹钟。' }
    const q = time(s, kind, minutes, projection)
    const { parking, stay, hotel, room, estimate } = q
    const kit = Retrofit.plan(s, kind, estimate, q.packMinutes > 0)
    const lining = Thermal.plan(s, hotel ? 'hotel' : kind, W.forecast(s), estimate)
    const packs = s.t + q.packMinutes * 60
    const cover = intervals(s.t, estimate, packs)
    const rehearsal = {
      ...s,
      physio: s.physio && { ...s.physio },
      frost: s.frost && { ...s.frost },
      recline: true,
      lodging: hotel ? 'hotel' : kind,
      asleep: true,
      inside: null,
      history: [],
      failure: '',
    }
    Frost.turn(rehearsal)
    let low = Infinity,
      comfort = Infinity,
      coldMinutes = 0,
      noise = 0,
      peak = 0,
      tag = ''
    for (const { mid, dt, pack } of cover) {
      const context = environment(s, kind, estimate, parking, kit, lining, pack, room, mid)
      low = Math.min(low, context.outside)
      comfort = Math.min(comfort, context.comfort)
      const a = sound(s, kind, mid)
      noise += dt * a.level
      if (!tag || a.level > peak) {
        peak = a.level
        tag = a.tag
      }
      if (context.cold) coldMinutes += dt
      if (!hotel && !rehearsal.failure) {
        rehearsal.freezing = context.cold
        rehearsal.bedComfort = context.comfort
        rehearsal.t += dt * 60
        Exposure.integrate(rehearsal, { weather: W.weather }, dt * 60)
      }
    }
    const cold = coldMinutes > 0
    const broken =
      parking.broken ||
      q.wet ||
      s.blue >= 6 ||
      (!!room?.broken && kind !== 'quilt') ||
      (!hotel && !W.spread(s.bed))
    const quality = hotel
      ? kind === 'quilt'
        ? Math.max(0.94, room.quality)
        : room.quality
      : kind === 'rough'
        ? Math.max(0.63, parking.quality)
        : parking.quality
    const base = clip(quality * (1 - (0.12 * noise) / Math.max(1, estimate)), 0.2, 0.99999)
    const peril =
      cold &&
      (!!rehearsal.failure ||
        s.cold + coldMinutes / 480 >= 5 ||
        (comfort <= -17 && low <= -36 && coldMinutes >= 75))
    const notice = hotel
      ? stay.open
        ? (stay.covered ? '房卡至 ' : '住至 ') +
          W.when(stay.until) +
          (q.cutoff && stay.covered ? ' · 退房前叫醒' : '') +
          (room.reason ? ' · ' + room.reason : '')
        : stay.reason
      : [
          kit.text,
          parking.issue || (parking.storage || parking.included || parking.loading?.extra ? parking.text : ''),
          q.packMinutes > 0
            ? '暖包到 ' + W.when(packs) + (q.packMinutes < estimate ? '，撑不到起床。' : '。')
            : '',
        ]
          .filter(Boolean)
          .join(' ')
    const issue =
      ['berth', 'quilt', 'refuge'].includes(kind) && Benefits.reason(s)
        ? Benefits.denied
        : s.loaded
          ? '货还没交。'
          : !hotel && Garage.model(s) === 'none'
            ? '车行的车还没提。'
            : kind === 'heat' && !s.heat
              ? '没有取暖包。'
              : kind === 'quilt' && (!room.supplement || !s.heat)
                ? '这张床位用不上暖包。'
                : ''
    return {
      ...q,
      issue,
      draw: kit.draw,
      peril,
      cold,
      broken,
      quality: base,
      parkingIssue: parking.issue || '',
      comfort,
      low,
      noise: kind === 'rough' ? '可能要挪车' : tag,
      notice,
      curtain: lining.next,
    }
  }
  function vehicle(s, minutes, active, at, started = false) {
    const w = W.weather(s, at)
    const gear =
      Outfit.effects(s).pad + Moisture.warmth(s) + Moisture.coat(s) + (Garage.model(s) === 'insulated' ? 5 : 0)
    const seal = Thermal.daytime(s) - Moisture.penalty(s) - (s.door >= 4 ? 3 : 0)
    const kit = Retrofit.plan(s, 'day', minutes, active, w.temp)
    const drafts = clip((-w.temp - 20) / 24) * 6
    const comfort =
      w.temp +
      gear +
      seal +
      (!started || s.heaterRun
        ? kit.bonus
        : Retrofit.plan({ ...s, recline: true }, 'day', minutes, active, w.temp).bonus) +
      (active ? 16 - drafts : 0) -
      drafts
    return { comfort, safe: comfort >= -6, active }
  }
  function shelter(s, pack = false, duration) {
    const now = W.minute(s)
    const boundary = now < 360 ? 360 : now < 1080 ? 1080 : 1800
    const min = Math.min(duration ?? Math.min(180, boundary - now), (W.end - s.t) / 60)
    const expires = pack ? s.t + 6 * H : s.packUntil || 0
    const warm = expires > s.t
    const kit = Retrofit.plan(s, 'day', min, warm)
    const periods = intervals(s.t, min, expires)
    const safe = periods.every((p) => vehicle(s, min, p.pack, p.mid).safe)
    const ticket =
      duration === undefined && !W.daylight(s) && Garage.model(s) !== 'none' ? Parking.plan(s, 'park', min) : null
    const label = warm ? '暖包到 ' + W.when(expires) : ''
    const text = [ticket?.loading?.extra ? ticket.text : '', safe ? '避风' : '仍有失温风险', label, kit.text]
      .filter(Boolean)
      .join(' · ')
    return { min, warm, safe, text, pack, expires, fee: ticket?.fee || 0, ticket }
  }
  function standby(s, q, api) {
    api.assert(q.min > 0, '已到冬末。')
    if (q.pack) {
      api.assert(s.heat > 0 && !(s.packUntil > s.t), '没有可拆的取暖包。')
      s.packUntil = q.expires
      s.heat--
    }
    Retrofit.enter(s, 'day', q.min, q.warm)
    const end = s.t + q.min * 60
    s.parked = true
    try {
      while (s.t < end && s.mode === 'city' && !s.failure) {
        const pack = s.packUntil > s.t
        const next = Math.min(end, s.t + 30 * 60, (Math.floor(s.t / H) + 1) * H, pack ? s.packUntil : Infinity)
        const here = vehicle(s, q.min, pack, Math.floor((s.t + next) / 2), true)
        s.lodging = pack ? 'heat' : 'park'
        s.bedComfort = here.comfort
        s.freezing = !here.safe
        const danger = Frost.canShelter(s)
        api.advance(s, (next - s.t) / 60)
        if (!danger && Frost.canShelter(s)) break
      }
    } finally {
      Retrofit.finish(s)
      delete s.parked
      delete s.lodging
      delete s.bedComfort
      delete s.freezing
    }
  }
  function interruption(s, plan) {
    const { kind, parking, late, estimate, cutoff, stay, wake } = plan
    const end = estimate
    const until = stay?.covered && cutoff ? 'checkout' : cutoff ? 'winter' : plan.fallen ? null : 'insomnia'
    if (!wake) return { elapsed: end, reason: until || 'insomnia' }
    let elapsed = end,
      reason = until || 'natural'
    const begin = s.t + late * 60
    const last = s.t + end * 60
    const ready = Physiology.fatigue(s)
    const sensitivity = clip(1.21 - ready.debt * 0.004 - 0.005 * ready.pressure, 0.53, 1.18)
    for (let slot = Math.floor(begin / H); slot <= Math.floor(last / H); slot++) {
      const roll = W.seedAt(s.seed, 4419329 + slot * 29 + s.loc)
      const minute = slot * H + (5 + ((roll >>> 16) % 50)) * 60
      if (minute < begin + 45 * 60 || minute >= last - 5 * 60) continue
      const q = sound(s, kind, minute)
      const hazard = (0.0015 + 0.145 * q.level ** 1.3) * sensitivity
      const knock =
        kind === 'rough' && parking.patrols && (roll >>> 9) % 1000 < (q.day ? 175 : 72) * parking.patrols
      if (knock || roll % 10000 < hazard * 10000) {
        elapsed = (minute - s.t) / 60
        reason = knock ? 'relocate' : 'noise'
        break
      }
    }
    return { elapsed, reason }
  }
  function rest(s, plan, api, projection = false, alarm = false) {
    const { kind, parking, hotel, room, late, estimate } = plan
    const stop = projection ? { elapsed: estimate, reason: 'alarm' } : interruption(s, plan)
    if (stop.reason === 'natural' && alarm) stop.reason = 'alarm'
    const { elapsed } = stop
    const origin = s.t
    const start = s.t + late * 60
    const heat = plan.heat
    const actualPacks =
      kind === 'heat'
        ? Math.min(heat, Math.max(0, Math.ceil((elapsed - Math.max(0, ((s.packUntil || 0) - s.t) / 60)) / 360)))
        : heat
    const packs = kind === 'quilt' ? origin + 360 * 60 : Math.max(s.t, s.packUntil || 0) + actualPacks * 360 * 60
    let spentPacks = 0
    const lining = Thermal.plan(s, hotel ? 'hotel' : kind, W.forecast(s), elapsed)
    const kit = Retrofit.plan(s, kind, estimate, packs > origin)
    Retrofit.enter(s, kind, estimate, packs > origin)
    s.recline = true
    s.rest = plan.broken ? -1 : 1
    s.asleep = false
    s.lodging = hotel ? 'hotel' : kind
    s.bunkUntil = s.t + elapsed * 60
    const night = intervals(s.t, elapsed, packs)
    const boundaries = []
    if (packs > s.t && packs < s.t + elapsed * 60) boundaries.push(packs)
    if (actualPacks > 0 && kind === 'heat') {
      const opened = Math.max(s.t, s.packUntil || 0)
      if (opened > s.t) boundaries.push(opened)
      if (actualPacks > 1) boundaries.push(opened + 6 * H)
    }
    for (const b of boundaries) {
      const i = night.findIndex(({ at, dt }) => at < b && b < at + dt * 60)
      if (i < 0) continue
      const { at, dt, pack } = night[i]
      const next = at + dt * 60
      night.splice(
        i,
        1,
        { at, dt: (b - at) / 60, mid: (at + b) / 2, pack },
        { at: b, dt: (next - b) / 60, mid: (b + next) / 2, pack }
      )
    }
    let cold = 0,
      minutes = 0
    s.restored = 0
    for (const part of night) {
      if (s.mode !== 'city' || s.failure) break
      const { dt, mid, pack, at } = part
      if (pack && spentPacks < actualPacks && (kind === 'quilt' || !(s.packUntil > s.t))) {
        spentPacks++
        s.heat--
        if (kind === 'heat') s.packUntil = s.t + 6 * H
      }
      const local = environment(s, kind, estimate, parking, kit, lining, pack, room, mid)
      s.lodging = hotel ? 'hotel' : pack ? 'heat' : kind === 'rough' ? 'rough' : 'park'
      s.freezing = local.cold
      s.bedComfort = local.comfort
      s.sleepQuality = plan.quality * (local.cold ? 0.67 : 1)
      const to = at + dt * 60
      if (at < start) {
        api.advance(s, (Math.min(to, start) - at) / 60)
      }
      if (s.t < to && s.mode === 'city' && !s.failure) {
        s.asleep = true
        const before = s.t
        api.advance(s, (to - s.t) / 60)
        const slept = (s.t - before) / 60
        minutes += slept
      }
      const actual = (s.t - at) / 60
      if (local.cold) cold += actual
      const exposure = local.cold
        ? (actual / 480) * clip(1 + (-local.comfort - 12) / 48, 0.7, 1.4)
        : s.asleep
          ? (-actual * (hotel ? 2.3 : 1.65)) / 480
          : 0
      s.cold = clip(s.cold + exposure, 0, 5)
      if (s.cold >= 5 && local.cold && !s.failure) {
        s.failure = '睡袋里的潮气没有干过。这次有人敲车窗，享平没有应声。'
        s.ending = 'frost'
        s.mode = 'end'
      }
    }
    const slept = minutes >= 45
    Retrofit.finish(s)
    if (lining.next && !hotel)
      s.curtain = Thermal.plan(s, kind, W.forecast({ ...s, t: origin }), (s.t - origin) / 60).next
    const effective = s.restored
    for (const k of [
      'recline',
      'asleep',
      'restored',
      'bunkUntil',
      'lodging',
      'bedComfort',
      'sleepQuality',
      'freezing',
    ])
      delete s[k]
    if (projection) return { cold: cold > 0, minutes }
    const interrupted = ['noise', 'relocate'].includes(stop.reason)
    const weak = effective < 0.58 * minutes || cold > minutes * 0.45
    const fresh = Physiology.record(s, start, effective)
    if (minutes > 0) {
      s.relax = 0
      if (slept) s.nights++
      if (!s.failure) {
        const relief = Math.min(s.effort + s.strain, Math.floor(effective / 2))
        s.strain = Math.max(0, s.strain - Math.max(0, relief - s.effort))
        s.effort = Math.max(0, s.effort - relief)
        if (fresh) {
          s.strain = Math.min(360, s.strain + s.effort)
          s.effort = 0
        }
      }
      s.rest = weak || interrupted || plan.broken ? -1 : fresh ? 1 : 0
    }
    let trip
    if (!s.failure && stop.reason === 'relocate') {
      trip = Energy.relocation(s)
      Energy.reposition(s, trip)
      s.labor = trip.blocked ? 'porch' : 'drive'
      s.transit = true
      try {
        api.advance(s, trip.blocked ? 45 : moveMinutes)
      } finally {
        delete s.labor
        delete s.transit
      }
    }
    Parking.wake(s, kind, api, stop.reason, trip?.blocked)
    if (!s.failure && ['noise', 'relocate', 'insomnia'].includes(stop.reason))
      s.blue = Math.min(8, (s.blue || 0) + 1)
    const by = {
      natural: '隔着袖子揉了揉眼睛。',
      noise: inside(kind) ? '走廊尽头一扇门重重合上。' : '有辆车在旁边倒车，提示音响了很久。',
      relocate: trip?.blocked
        ? '移车板在轮胎下面咔哒一声。车被拖去了保管点。'
        : '两下敲窗声。把车挪到了下一个路口。',
      insomnia: '数到第七辆车，还是一点睡意也没有。',
      alarm: '伸手摸了两次，终于按掉闹钟。',
      checkout: '前台的电话响了，房卡得交回去。',
      winter: '窗外天色渐渐亮了。',
    }
    const message =
      by[stop.reason] +
      (cold > 60 ? '被子里也暖不起来。' : '') +
      (minutes >= 60 && hotel ? room.morning : '') +
      (lining.text || '')
    if (!s.failure) {
      s.dream = { at: s.t, kind, minutes, reason: stop.reason }
      if (W.level(s, 'body') >= 2) {
        s.sleep.push({ d: W.day({ t: origin }), text: message, at: s.t })
        if (s.sleep.length > 30) s.sleep.shift()
      }
      api.note(s, !minutes ? '没睡着' : W.clock(s.t) + ' 醒来', message)
    }
    return { cold: cold > 0, minutes }
  }
  function act(s, kind, minutes, api) {
    const q = plan(s, kind, 0, minutes)
    api.assert(!q.issue, q.issue)
    api.assert(!q.parkingIssue, q.parkingIssue)
    if (q.hotel) {
      api.assert(q.stay.open, q.stay.reason)
      Winter.checkin(s, kind, q.estimate, api)
    } else if (q.fee) api.pay(s, '休息泊位', q.fee)
    Parking.enter(s, q.hotel ? 'hotel' : kind, api, q.estimate, q.parking)
    return rest(s, q, api, false, minutes != null)
  }
  function project(s, api, minutes) {
    s.inside = null
    return rest(s, plan(s, 'park', 0, minutes, true), api, true, true)
  }
  function valid(s) {
    const d = s.dream
    return (
      !s.asleep &&
      !s.recline &&
      s.restored === undefined &&
      (d === undefined ||
        (!!d &&
          Number.isSafeInteger(d.at) &&
          d.at >= 0 &&
          d.at <= s.t &&
          types.includes(d.kind) &&
          reasons.includes(d.reason) &&
          Number.isInteger(d.minutes) &&
          d.minutes >= 0 &&
          d.minutes <= 570))
    )
  }
  globalThis.Repose = Object.freeze({ drive, plan, shelter, standby, act, project, valid, presets, moveMinutes })
})()

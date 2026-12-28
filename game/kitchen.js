;(() => {
  'use strict'
  const H = 3600
  const names = { tap: '店里冲泡', van: '停车电煮', pan: '露天小炒', pot: '露天炖煮', bench: '借灶' }
  const modes = Object.keys(names)
  const outdoor = [0, 1, 5, 6, 9, 12, 13, 17, 18, 21, 22]
  const publicStoves = [0, 2, 4, 5, 7, 8, 9, 14, 16, 17, 19, 20]
  const current = (s) => s.kitchen || { serial: 0, boxes: [], soil: 0, warm: 0 }
  const ensure = (s) => (s.kitchen ??= current(s))
  const value = (s, id) => Provisions.qty(s, id)
  const has = (s, id) => Provisions.has(s, id)
  const get = (id) => Provisions.item(id)
  const int = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max
  const plain = (x) => x && typeof x === 'object' && !Array.isArray(x)
  const sum = (rows, fn) => rows.reduce((n, r) => n + fn(r), 0)
  const one = (s, ids) => ids.find((id) => has(s, id))
  const ingredients = (entry) =>
    !!entry?.nutrients &&
    (entry.kind === 'noodle' ||
      (entry.steep && entry.kind !== 'daily') ||
      (entry.kind === 'food' && entry.id !== 'f32') ||
      entry.group === '罐头')
  const flavor = (e) => ['调味', '香辛料'].includes(e.group)
  const dry = (e) => ['干面', '干粮'].includes(e.group) || e.id === 'f48'
  const warm = (e) => e.kind === 'noodle' || e.steep
  const cup = (e) => e.group === '杯面' || e.name.includes('杯面')
  const isDairy = (e) => ['f29', 'f30', 'f181', 'f182', 'f184', 'f185'].includes(e.id)
  const canned = (e) => e.group === '罐头' || e.name.includes('罐头')
  const vegetable = (e) => ['叶菜瓜果', '佐餐'].includes(e.group)
  const recipe = (ids, mode) => {
    if (!modes.includes(mode) || !Array.isArray(ids) || !ids.length || ids.length > 4)
      return '每份选一到四样食材。'
    const parts = ids.map(get)
    if (parts.some((q, i) => typeof ids[i] !== 'string' || !ingredients(q))) return '选食材或冲泡食品。'
    if (new Set(ids).size !== ids.length) return '每样限一份，锅里还要留点空。'
    if (parts.every(flavor)) return '只有调味品，添点主料。'
    if (parts.filter(flavor).length > 2) return '调味料太多，先留两种。'
    if (parts.filter((e) => e.kind === 'noodle').length > 1) return '一次只装得下一包面。'
    if (parts.some((e) => e.group === '冲泡') && parts.length !== 1) return '冲饮粉单独冲开。'
    if (sum(parts, (e) => e.grams) > 1100) return '超过一人锅容量。'
    if (mode === 'tap' && (!parts.some(warm) || parts.some((e) => e.kitchen)))
      return '热水只泡速食，生料和干挂面要下锅。'
    if (mode === 'pan' && parts.some((e) => warm(e) || dry(e))) return '干粮和面饼要换炖煮。'
    if (mode === 'pan' && parts.filter((e) => !flavor(e)).length < 2) return '再搭一样食材，拼一份小炒。'
    if (mode !== 'tap' && parts.some((e) => e.group === '冲泡')) return '冲饮粉要接店里的热水。'
    return ''
  }
  function title(parts, mode) {
    if (parts.length === 1) return parts[0].name
    const main =
      parts.find((e) => warm(e) || dry(e) || e.group === '谷薯') ||
      parts.find((e) => !flavor(e) && !vegetable(e)) ||
      parts.find((e) => !flavor(e))
    const other = parts.find((e) => e !== main && !flavor(e)) || parts.find((e) => e !== main)
    const spice = parts.find((e) => e !== other && e !== main && flavor(e))
    const prefix = spice?.id === 'f88' ? '咖喱' : spice?.spicy ? '香辣' : ''
    const join = mode === 'pan' ? '炒' : mode === 'tap' || warm(main) ? '配' : dry(main) ? '焖' : '烩'
    return prefix + other.name + join + main.name
  }
  const retention = { tap: 1, pan: 0.9, van: 0.8, pot: 0.72, bench: 0.8 }
  function blend(ids, mode, score = 0) {
    const ingredients = ids.slice().sort()
    const parts = ingredients.map(get)
    const drink = parts[0].kind === 'drink'
    const dairy = parts.find(isDairy)
    const water = drink
      ? 260
      : mode === 'pan'
        ? 0
        : mode === 'tap' && parts.some((e) => e.group === '干拌')
          ? 145
          : mode === 'tap'
            ? 250
            : 190
    const grams = sum(parts, (e) => e.grams) + water
    const groups = parts.reduce((g, e) => g | e.nutrients.groups, 0)
    const facts = ['carbs', 'protein', 'fat', 'fiber', 'vitamin', 'salt'].map((k) =>
      sum(parts, (e) => e.nutrients[k])
    )
    facts[4] = Math.round(facts[4] * retention[mode])
    const speed = sum(parts, (e) => e.grams * e.nutrients.speed) / sum(parts, (e) => e.grams)
    const each = (k) => sum(parts, (e) => e.nutrients[k])
    const nutrients = Metabolism.pack(
      groups,
      ...facts,
      speed,
      each('drink'),
      each('water'),
      0,
      each('freeSugar'),
      each('saturatedFat')
    )
    const spicy = Math.min(
      5,
      sum(parts, (e) => e.spicy || 0)
    )
    const caffeine = sum(parts, (e) => e.caffeine || 0)
    const taste = Math.max(
      15,
      Math.min(
        96,
        Math.round(sum(parts, (e) => e.taste) / parts.length + 10 + Number(parts.some(flavor)) * 3 - score * 7)
      )
    )
    const kind = drink ? 'drink' : Metabolism.filling(nutrients.kcal, nutrients.carbs) ? 'meal' : 'food'
    return {
      id: dairy?.id || ingredients[0],
      ingredients,
      kind,
      name: title(parts, mode),
      grams,
      nutrients,
      taste,
      water,
      hot: true,
      spicy,
      caffeine,
      group: drink ? '冲泡' : '现做',
    }
  }
  const payload = (s) =>
    sum(
      current(s).boxes.filter((v) => v.expires > s.t),
      (v) => blend(v.ids, v.mode).grams
    )
  const payment = (s, fee) =>
    s.l.cash < fee * 100
      ? '钱不够。'
      : fee * 100 > Purse.notes(s) && !Purse.chargeable(s)
        ? '现钞不够，手机电量也不足。'
        : ''
  const issue = (s, mode, minutes) => {
    if (s.bench || s.shift || s.labor || s.journey || s.asleep || s.vendor?.shift) return '忙完手上的事情再开伙。'
    const t = W.minute(s)
    if (s.t + minutes * 60 > W.end) return '冬末前来不及收锅。'
    if (mode === 'tap') {
      const ticket = Grocer.water(s)
      if (ticket.reason) return ticket.reason
      if (!Grocer.channels(s).find((row) => row.id === 'shop' && row.finish === 24) && t + minutes > 1380)
        return '店要关门了，来不及泡好。'
      return ''
    }
    const grid = Disruption.grid(s)
    if (mode === 'bench') {
      if (!publicStoves.includes(s.loc)) return '本区没有共享灶。东站、里巷、大学城等处可借。'
      if (t < 360 || t + minutes > 1260) return '借灶时段 06:00–21:00，收摊前要交锅。'
      if (grid.power < 0.42 || grid.water < 0.48) return '灶房水电不稳，暂停出租。'
      const kitchen = Winter.kitchen(s)
      if (kitchen.locked) return '管线封冻，共享灶停用。'
    } else {
      if (current(s).soil >= 3) return '锅底的油垢结硬了，先洗锅。'
      if (mode === 'van') {
        if (Garage.model(s) === 'none' || s.loaded) return '要有空车，卸完货再停车做饭。'
        if (!has(s, 'd13') || !has(s, 'd17')) return '车内只用随车电煮锅和独立储能箱，禁用明火与怠速。'
        const danger = CabinAir.cookIssue(s)
        if (danger) return danger
        if (Moisture.liquid(s.cabin) >= 85) return '车窗在淌水，先收拾湿气。'
        if (s.cabin?.trim >= 70) return '内衬湿透了，先收拾湿气。'
        if ((s.provisions?.cells || 0) < 30) return '独立储能不足 30 格，先到补电站续电。'
      } else {
        if (!outdoor.includes(s.loc)) return '仅限露天灶位，北岸、城南、松岭等处有。'
        if (t < 360 || t + minutes > 1200) return '露天灶位 06:00–20:00 开放，需留出收锅时间。'
        if (!has(s, 'd14') || !has(s, 'd15')) return '带便携炒锅和户外炉具到露天灶位。'
        if ((s.provisions?.fuel || 0) < 30 && !has(s, 'd16')) return '炉具用完了，还缺一罐燃料。'
        if (closure(s)) return '露天灶位因风雪或低温封闭。'
      }
      if (mode !== 'pan' && grid.water < 0.5 && !has(s, 'v01') && !s.flask?.sips)
        return '水压不足，另带一瓶小瓶水或一杯壶水。'
    }
    return ''
  }
  function closure(s) {
    const w = W.weather(s)
    return W.forecast(s).storm || w.temp <= -26 || w.gust >= 11 || w.precip >= 1.8
  }
  const stageTime = (q) => [q.prep, Math.ceil((q.min - q.prep) / 2), Math.floor((q.min - q.prep) / 2)]
  function plan(s, mode, ids) {
    const invalid = recipe(ids, mode)
    if (invalid) return { reason: invalid, min: 0, fee: 0, entry: null }
    const first = ids.map((id) => s.pantry?.lots.find((l) => l.key === id && l.until > s.t)).filter(Boolean)
    const stored = Pantry.trace(first)
    const entry = Pantry.season(blend(ids, mode), stored)
    const parts = ids.map(get)
    const tap = mode === 'tap',
      van = mode === 'van',
      outside = mode === 'pan' || mode === 'pot',
      bench = mode === 'bench'
    const tools = [],
      spend = []
    const use = (id) => {
      if (id) tools.push(id)
    }
    if (van) tools.push('d13', 'd17')
    if (outside) tools.push('d14', 'd15')
    const board = !tap && parts.length >= 2 && has(s, 'd19')
    const opener = parts.some(canned) && has(s, 'd88')
    const residual = current(s).warm > s.t && van
    if (board) use('d19')
    if (opener) use('d88')
    if (outside && has(s, 'd18')) use('d18')
    if (!tap && parts.some((e) => flavor(e) || dry(e)) && has(s, 'd20')) use('d20')
    const selfPacked = tap && parts.some(cup)
    const holders = tap ? ['d11', 'd32', 'd02'] : ['d11', 'd32']
    const bowl = selfPacked
      ? ''
      : one(
          s,
          holders.filter((id) => !current(s).boxes.some((v) => v.bowl === id))
        ) || ''
    const forks = one(s, ['d87', 'd33'])
    if (!selfPacked) use(bowl)
    if (entry.kind !== 'drink') use(forks)
    if (!bowl && !selfPacked && has(s, 'd37')) spend.push('d37')
    if (!forks && bench && has(s, 'd31')) spend.push('d31')
    const packageFee = (tap || bench) && !selfPacked && !bowl && !spend.includes('d37') ? 2 : 0
    const vessel = !bowl && !spend.includes('d37') && !tap && !bench
    const rental = bench ? 8 : 0
    const fee = rental + packageFee + Number(bench && !forks && !spend.includes('d31'))
    const prep = tap
      ? 2
      : Math.max(4, 6 + 2 * (parts.length - 1) - Number(board) * 4 + Number(!opener && parts.some(canned)) * 4)
    const min = tap
      ? 12
      : prep +
        (mode === 'pan' ? 20 : 24) +
        Number(parts.some(dry)) * 6 +
        Number(outside && !has(s, 'd18')) * 4 -
        Number(residual) * 4
    const water = !tap && !bench && mode !== 'pan' && Disruption.grid(s).water < 0.5
    if (water && !s.flask?.sips) spend.push('v01')
    if (outside && (s.provisions?.fuel || 0) < 30) spend.push('d16')
    const missing = parts.find((e) => !has(s, e.id))
    let reason = s.cooking ? '这一锅还没收。' : missing ? '缺 ' + missing.name + '。' : issue(s, mode, min)
    if ((van || outside) && current(s).boxes.some((v) => v.vessel && (v.mode === 'van') === van))
      reason ||= '上一份还留在锅里，先吃完再做。'
    if (current(s).boxes.length >= 5) reason ||= '已经有五份了，先吃完一盒。'
    if (Provisions.payload(s) + entry.grams - sum(parts, (e) => e.grams) > Provisions.capacity(s))
      reason ||= '煮完装不进食袋，先腾点位置。'
    reason ||= payment(s, fee)
    const limit = Math.min(...first.map((l) => l.until), s.t + (min + 360) * 60)
    if (!reason && limit <= s.t + min * 60) reason = '这批食材临期，灶台不能接。'
    return {
      mode,
      ids: [...ids],
      min,
      fee,
      prep,
      entry,
      reason,
      stored,
      limit,
      tools,
      spend,
      vessel,
      bowl,
      water: water && !!s.flask?.sips,
      packageFee,
      rental,
      residual,
      cell: van ? 30 : 0,
      fuel: outside ? 30 : 0,
    }
  }
  function suggest(s, entry) {
    const q = typeof entry === 'string' ? get(entry) : entry
    if (!ingredients(q)) return '从行李里选一份食材。'
    const modes = q.steep ? ['tap', 'van', 'bench', 'pot'] : ['van', 'bench', 'pot']
    const plans = modes.map((mode) => plan(s, mode, [q.id]))
    const chosen = plans.find((a) => !a.reason)
    if (chosen)
      return (
        names[chosen.mode] +
        ' · ' +
        chosen.min +
        ' 分 · ¥' +
        chosen.fee +
        (chosen.cell ? ' · 储能 30 格' : chosen.fuel ? ' · 燃料 30 格' : '')
      )
    if (flavor(q)) return '需另配主料。'
    return q.steep ? plans[0].reason : plans[1].reason
  }
  function tick(s, api) {
    if (!s.kitchen) return
    const p = s.kitchen
    const old = p.boxes.filter((x) => x.expires <= s.t)
    if (old.length) {
      p.boxes = p.boxes.filter((x) => x.expires > s.t)
      api.note(s, '饭盒过期', old.map((x) => blend(x.ids, x.mode).name).join('、') + '，清出食袋。')
    }
    if (s.cooking && (s.cooking.zone !== s.loc || s.t > s.cooking.start + s.cooking.min * 60 || s.failure)) {
      delete s.cooking
      api.note(s, '灶台断开', '食材已下锅，不能再收回。')
    }
  }
  function reheatPlan(s, row) {
    if (!row || row.reheated != null || row.hotUntil > s.t || row.expires <= s.t) return null
    const count = row.qty || 1
    const fee = 2 * count
    const min = 7 + 3 * (count - 1)
    const next = s.t + min * 60
    const hourly = Math.floor(next / H) > Math.floor(s.t / H)
    const margin = hourly
      ? Math.round((Math.min(H, Math.floor(next / H) * H - (row.arrived ?? row.at ?? 0)) * 0.8) / 60) * 60
      : 0
    const problem = s.cooking ? '还有一锅没收。' : issue(s, 'bench', min)
    const reason =
      problem ||
      (Disruption.grid(s).fuel < 0.42
        ? '共享灶燃料不足。'
        : next + margin >= row.expires
          ? '这份放了有一阵，灶台不收了。'
          : payment(s, fee))
    const name = count === 1 ? '借灶回热' : '整批回热 ' + count + ' 份'
    return { fee, min, reason, name }
  }
  function reheat(s, row, api) {
    const q = reheatPlan(s, row)
    api.assert(q && !q.reason, q?.reason || '这份现在不能回热。')
    api.counter(s, '共享灶 · 饭盒回热', q.fee)
    elapsed(s, q.min, 'bench', api)
    if (s.failure) return
    api.assert(s.t < row.expires, '饭盒来不及回热了。')
    row.reheated = s.t
    row.hotUntil = Math.min(row.expires, s.t + 20 * 60)
    api.note(s, '共享灶 · 饭盒回热', '盒盖又冒起水汽。小票上盖了「已回热」的章。')
  }
  function boxes(s) {
    return current(s)
      .boxes.filter((q) => q.expires > s.t)
      .map((q) => {
        const entry = Pantry.season(blend(q.ids, q.mode, q.score), q)
        const hot = q.hotUntil > s.t
        entry.hot = hot
        if (!hot || q.reheated != null) entry.taste = Math.max(10, entry.taste - (hot ? 8 : 19))
        const min = entry.kind === 'drink' ? 4 : entry.grams > 500 ? 17 : 12
        const reason = s.cooking
          ? '先把这一锅收好。'
          : s.t + min * 60 > W.end
            ? '来不及吃完。'
            : Metabolism.gate(s, entry)
        return {
          ...q,
          entry,
          name: entry.name,
          reason,
          hot,
          min,
          heat: hot ? '热乎' : '凉了',
          condition: Pantry.condition(q),
          reheat: entry.kind === 'drink' ? null : reheatPlan(s, q),
        }
      })
  }
  function elapsed(s, minutes, mode, api) {
    const warm = s.warming,
      parked = s.parked
    if (mode === 'tap' || mode === 'bench') s.warming = true
    if (mode === 'van') s.parked = true
    try {
      api.advance(s, minutes)
      if (mode === 'van' && s.cooking && (s.airWake || CabinAir.cookIssue(s))) {
        delete s.cooking
        if (!s.failure) api.note(s, '电煮锅已断电', s.airWake || CabinAir.cookIssue(s))
      }
    } finally {
      if (warm === undefined) delete s.warming
      else s.warming = warm
      if (parked === undefined) {
        delete s.parked
        if (mode === 'van') delete s.airWake
      } else s.parked = parked
    }
  }
  function stages(q) {
    const first = q.stage === 0,
      tap = q.mode === 'tap',
      pan = q.mode === 'pan'
    const parts = q.ids.map(get)
    const dense = parts.some(dry) || parts.some((r) => r.group === '冷冻')
    const delicate = parts.some(vegetable)
    const level = first
      ? Math.min(
          9,
          5 +
            Number(dense) +
            Number(q.cold) +
            Number(sum(parts, (e) => e.grams) > 310) +
            Number(pan) -
            Number(q.residual)
        )
      : Math.min(8, Math.max(2, 4 + Number(pan) + Number(dense) - Number(delicate) - Math.sign(q.last)))
    const target = tap
      ? first
        ? parts.some((e) => e.group === '干拌')
          ? 4
          : parts.some(cup)
            ? 6
            : 8
        : parts.some((e) => e.group === '冲泡')
          ? 3
          : 5
      : level
    const label = tap ? (first ? '水线' : '浸泡') : pan ? (first ? '热锅' : '收汁') : first ? '起温' : '焖煮'
    const hint = tap ? (first ? '看碗沿的刻线' : '等面饼松开') : first ? '看锅底的细泡' : '看余热和汤汁'
    return { label, target, hint, min: stageTime(q)[q.stage + 1], key: q.id + '-' + q.stage }
  }
  function start(s, text, api) {
    const [mode, ...ids] = text.split('-')
    const q = plan(s, mode, ids)
    api.assert(!q.reason, q.reason)
    const p = ensure(s),
      stash = Provisions.ensure(s)
    const { limit, stored } = q
    api.assert(limit > s.t + q.min * 60, '这批食材临期，灶台不能接。')
    if (q.fee) api.counter(s, names[mode] + ' · 配餐', q.fee)
    if (mode === 'tap') api.assert(Grocer.draw(s), '这杯热水的小票过期了。')
    if (q.water) s.flask.sips--
    for (const id of ids.concat(q.spend)) api.assert(Provisions.take(s, id), '食材或耗材已用完。')
    if (q.spend.includes('d16')) stash.fuel += 120
    stash.fuel -= q.fuel
    stash.cells -= q.cell
    const row = (s.cooking = {
      ...stored,
      id: ++p.serial,
      mode,
      ids,
      vessel: q.vessel,
      bowl: q.bowl,
      stage: 0,
      score: 0,
      zone: s.loc,
      start: s.t,
      min: q.min,
      prep: q.prep,
      limit,
      last: 0,
      cold: W.temperature(s) < -8,
      residual: q.residual,
    })
    if (['van', 'pan', 'pot'].includes(mode))
      p.soil = Math.min(3, p.soil + 1 + Number(mode === 'pan' && !q.tools.includes('d18')))
    for (const id of q.tools) Resale.use(s, id, api)
    elapsed(s, row.prep, mode, api)
    if (s.cooking) api.note(s, names[mode], q.entry.name + ' · 已扣食材。停手不能取回。')
  }
  function heat(s, text, api) {
    const q = s.cooking
    api.assert(q, '手上没有开着的锅。')
    const step = stages(q)
    const power = Number(text.split('-').at(-1))
    api.assert(int(power, 1, 10) && text === step.key + '-' + power, '请按当前刻度重新调一回。')
    const delta = power - step.target
    const error = Math.max(0, Math.abs(delta) - 1)
    q.score += error
    q.last = delta
    elapsed(s, step.min, q.mode, api)
    if (!s.cooking) return
    const p = ensure(s)
    const van = q.mode === 'van'
    if (van) {
      const c = Moisture.ensure(s, api)
      c.temp = Math.min(70, c.temp + 1.25)
      Moisture.deposit(c, (c.vent ? 2 : 6) + Math.max(delta, 0))
      c.trim = Math.min(100, c.trim + (c.vent ? 1 : 3))
      p.warm = s.t + 45 * 60
    }
    const stopped = (van && Moisture.liquid(s.cabin) >= 85) || (['pan', 'pot'].includes(q.mode) && closure(s))
    if (stopped || q.score > 5) {
      delete s.cooking
      api.note(
        s,
        stopped ? '灶位停用' : '这锅没成',
        stopped ? '环境变了，灶台自动停下。' : '偏离了两边的刻度，食材已清掉。'
      )
      return
    }
    if (!q.stage) {
      q.stage = 1
      api.note(
        s,
        step.label,
        error ? (delta < 0 ? '偏低，下一轮要补一点。' : '偏高，下一轮收小一点。') : '这回刚好，看看下一道刻线。'
      )
      return
    }
    const expires = Math.min(q.limit, s.t + 6 * H)
    const warm = Math.max(
      12,
      38 + Number(s.pantry?.bag) * 14 + Number(van) * 6 + Math.min(0, W.temperature(s)) * 0.55 - q.score * 2
    )
    const hotUntil = Math.min(expires, s.t + Math.round(warm) * 60)
    p.boxes.push({
      ...Pantry.trace([q]),
      id: q.id,
      mode: q.mode,
      ids: q.ids,
      vessel: q.vessel,
      bowl: q.bowl || '',
      score: q.score,
      at: s.t,
      hotUntil,
      expires,
    })
    delete s.cooking
    api.note(
      s,
      blend(q.ids, q.mode, q.score).name,
      q.score ? '刚才火候有点偏，盛完把盒盖压紧了。' : '掀开一条缝，热气扑到脸上。'
    )
  }
  function wash(s) {
    const soap = has(s, 'd35'),
      scrub = has(s, 'd34'),
      paper = has(s, 'd36')
    const fee = soap ? 0 : 3
    const min = 19 - Number(scrub) * 6 - Number(paper) * 3
    const reason = current(s).boxes.some((v) => v.vessel)
      ? '锅里还留着一份饭。'
      : !current(s).soil
        ? '锅还是干净的。'
        : Disruption.grid(s).water < 0.45
          ? '水压太低，换区洗锅。'
          : s.t + min * 60 > W.end
            ? '冬末前来不及。'
            : ''
    return { fee, min, reason: reason || payment(s, fee), soap, scrub, paper }
  }
  function charge(s) {
    const network = Ledger.network(s)
    const cells = s.provisions?.cells || 0
    const min = 35 + network.delay
    const reason = !has(s, 'd17')
      ? '没有独立储能箱。'
      : cells >= 360
        ? '已经充满。'
        : s.t + min * 60 > W.end
          ? '冬末前来不及。'
          : ''
    return { fee: 9, min, reason: reason || payment(s, 9), qty: Math.min(180, 360 - cells) }
  }
  function act(s, cmd, a, b, api) {
    if (cmd !== 'kitchen') return false
    const { assert, note, advance, counter } = api
    assert(!s.cooking || a === 'stop' || a === 'heat', '这锅还没收。')
    if (a === 'heat') {
      assert(typeof b === 'string', '请先调好刻度。')
      heat(s, b, api)
    } else if (a === 'stop') {
      assert(s.cooking && b === String(s.cooking.id), '这次已经停下。')
      delete s.cooking
      advance(s, 2)
      note(s, '中途收锅', '食材和已用的耗材都没有退回。')
    } else if (a === 'reheat') {
      const row = current(s).boxes.find((v) => String(v.id) === String(b))
      assert(row && blend(row.ids, row.mode).kind !== 'drink', '这份不是可回热的饭盒。')
      reheat(s, row, api)
    } else if (a === 'eat' || a === 'discard') {
      const q = boxes(s).find((r) => String(r.id) === String(b))
      assert(q, '饭盒不在手里了。')
      const p = s.kitchen
      p.boxes = p.boxes.filter((r) => r.id !== q.id)
      if (a === 'discard') {
        advance(s, 1)
        note(s, '清空饭盒', q.name + '，没有留下。')
      } else {
        assert(!q.reason, q.reason)
        api.eat(s, q.name, { entry: q.entry })
        advance(s, q.min)
        if (!s.failure) {
          note(
            s,
            q.name,
            Metabolism.aftertaste(s, q.entry) || (q.hot ? '合上饭盒，手里还暖着。' : '凉了，味道还在。')
          )
        }
      }
    } else {
      assert(!s.shift && !s.bench && !s.journey && !s.vendor?.shift, '交班后再开灶。')
      if (a === 'start') {
        assert(typeof b === 'string', '请重新选料。')
        start(s, b, api)
      } else if (a === 'wash') {
        const q = wash(s)
        assert(!q.reason, q.reason)
        if (q.fee) counter(s, '洗锅 · 清洁剂', q.fee)
        if (q.soap) Provisions.take(s, 'd35')
        if (q.paper) Provisions.take(s, 'd36')
        if (q.scrub) Resale.use(s, 'd34', api)
        ensure(s).soil = 0
        advance(s, q.min, 'handling')
        note(s, '洗完了', '锅底露出一圈磨亮的金属。')
      } else if (a === 'charge') {
        const q = charge(s)
        assert(!q.reason, q.reason)
        counter(s, '独立储能箱 · 充电', q.fee)
        advance(s, q.min)
        Provisions.ensure(s).cells += q.qty
        note(s, '储能箱', '补了 ' + q.qty + ' 格。与手机分开计电。')
      } else assert(false, '请重新选一次。')
    }
    return true
  }
  function valid(s) {
    const p = s.kitchen
    if (p === undefined) return !s.cooking
    if (
      !plain(p) ||
      !int(p.serial, 0, 100000) ||
      !Array.isArray(p.boxes) ||
      p.boxes.length > 5 ||
      !int(p.soil, 0, 4) ||
      !int(p.warm, 0, s.t + 45 * 60)
    )
      return false
    const seen = new Set()
    const validRow = (v) =>
      plain(v) &&
      Pantry.validTrace(v) &&
      (v.bowl === undefined || ['', 'd11', 'd32', 'd02'].includes(v.bowl)) &&
      (v.vessel === undefined || typeof v.vessel === 'boolean') &&
      int(v.id, 1, p.serial) &&
      !seen.has(v.id) &&
      seen.add(v.id) &&
      !recipe(v.ids, v.mode) &&
      int(v.score, 0, 5)
    for (const v of p.boxes) {
      if (
        !validRow(v) ||
        !Pantry.validBox(v, s.t) ||
        !int(v.at, 0, s.t) ||
        !int(v.expires, s.t + 1, v.at + 6 * H) ||
        !int(v.hotUntil, v.at, v.expires)
      )
        return false
    }
    const q = s.cooking
    if (!q) return true
    if (
      !validRow(q) ||
      q.id !== p.serial ||
      p.boxes.length > 4 ||
      q.zone !== s.loc ||
      !int(q.stage, 0, 1) ||
      !int(q.last, -10, 10) ||
      typeof q.cold !== 'boolean' ||
      typeof q.residual !== 'boolean'
    )
      return false
    if (
      !int(q.min, 12, 64) ||
      !int(q.prep, 2, 20) ||
      q.min <= q.prep ||
      !int(q.start, 0, s.t) ||
      !int(q.limit, q.start + q.min * 60 + 1, q.start + q.min * 60 + 6 * H)
    )
      return false
    return s.t === q.start + sum(stageTime(q).slice(0, q.stage + 1), (v) => v * 60)
  }
  const image = (id) => globalThis.Aisle?.art(get(id), true) || ''
  function illustration(q) {
    const tap = q.mode === 'tap',
      pan = q.mode === 'pan'
    const row = (x, y, w, h, c) =>
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
    const table = row(0, 47, 120, 4, '#986653') + row(0, 51, 120, 8, '#5c3c3f') + row(0, 59, 120, 3, '#35283b')
    const burner = tap
      ? ''
      : row(30, 42, 60, 5, '#17243d') +
        row(33, 44, 48, 2, '#4a7584') +
        row(85, 44, 3, 2, '#eedeab') +
        '<g class="kt-coil">' +
        row(38, 39, 44, 3, '#fc7438') +
        row(45, 41, 31, 1, '#ffe09b') +
        '</g>'
    const pot = tap
      ? '<path fill="#f6d593" d="M41 24H79V32H77V39H75V47H45V39H43V32H41Z"/>' +
        row(43, 32, 34, 7, '#a74534') +
        row(36, 22, 48, 4, '#ffeab7') +
        row(58, 35, 6, 2, '#ffcc80')
      : '<path fill="#243656" d="M27 22H93V30H89V34H85V38H81V40H39V38H35V34H31V30H27Z"/>' +
        row(25, 21, 70, 4, '#a7c7ca') +
        row(31, 21, 58, 2, '#d6813c') +
        row(36, 27, 4, 6, '#668c9b') +
        row(40, 33, 8, 3, '#42667c') +
        (pan
          ? row(92, 21, 23, 4, '#bd7550') + row(104, 20, 11, 2, '#df9360')
          : row(18, 24, 12, 5, '#486880') + row(90, 24, 12, 5, '#486880'))
    const vapor = [38, 53, 72]
      .map(
        (x, i) =>
          '<g class="kt-steam" style="--pause:-' +
          i * 0.57 +
          's">' +
          row(x, 14, 3, 6, '#ffebbb') +
          row(x + 3, 10, 3, 5, '#f1e5c4') +
          row(x, 6, 3, 5, '#d9e0d2') +
          '</g>'
      )
      .join('')
    return (
      '<svg viewBox="0 0 120 62" aria-hidden="true" shape-rendering="crispEdges">' +
      table +
      burner +
      pot +
      vapor +
      row(7, 35, 10, 12, '#93929d') +
      row(9, 32, 6, 3, '#8a4540') +
      row(7, 39, 10, 4, '#d89f77') +
      row(99, 41, 18, 6, '#bd805a') +
      row(102, 38, 11, 3, '#ead8a7') +
      '</svg>'
    )
  }
  const button = (ui, id, text, reason = '', main = false) =>
    ui.act(id, text, 'kt-btn' + (main ? ' kt-pay' : ''), reason ? 'disabled' : '')
  function live(s, ui) {
    const q = s.cooking,
      stage = stages(q)
    const tap = q.mode === 'tap'
    const target = stage.target
    const title = blend(q.ids, q.mode).name
    const msg = tap
      ? '纸杯上画着两道水痕。'
      : q.mode === 'van'
        ? '驻车用独立电源。锅沿有水汽。'
        : '火候偏离过多，这锅会作废。'
    return (
      '<section class="kt kt-live" style="--dial:0;--goal:' +
      target +
      '"><div class="kt-heading"><b>' +
      title +
      '</b><span>' +
      names[q.mode] +
      '　' +
      (q.stage + 1) +
      '/2</span></div>' +
      '<div class="kt-scene">' +
      illustration(q) +
      '<div class="kt-chips">' +
      q.ids.map(image).join('') +
      '</div></div>' +
      '<label class="kt-dial"><b>' +
      stage.label +
      ' <output>未调</output></b><span>' +
      stage.hint +
      ' · 目标 ' +
      (target - 1) +
      '–' +
      (target + 1) +
      '</span>' +
      '<span class="kt-track"><input type="range" min="0" max="10" value="0" step="1" aria-label="' +
      stage.label +
      '，目标 ' +
      (target - 1) +
      ' 至 ' +
      (target + 1) +
      '" data-kt="' +
      stage.key +
      '"></span></label>' +
      '<p class="kt-sub">' +
      (q.score ? '上一段' + (q.last < 0 ? '偏低' : '偏高') + '。' : '') +
      msg +
      '</p>' +
      button(
        ui,
        'kitchen:heat:' + stage.key + '-0',
        (q.stage ? '装盒' : '下一段') + ' · ' + stage.min + ' 分钟',
        '未调',
        true
      ) +
      button(ui, 'kitchen:stop:' + q.id, '弃掉这一锅 · 不退料') +
      '</section>'
    )
  }
  if (typeof document !== 'undefined')
    document.addEventListener('input', (event) => {
      const input = event.target
      if (!input.matches?.('input[data-kt]')) return
      const parent = input.closest('.kt-live')
      const confirm = parent.querySelector('.kt-pay')
      const n = +input.value
      const diff = n - Number(parent.style.getPropertyValue('--goal'))
      const message = !n ? '未调' : n + (Math.abs(diff) <= 1 ? ' 刚好' : diff > 0 ? ' 偏高' : ' 偏低')
      parent.querySelector('output').textContent = message
      parent.style.setProperty('--dial', n)
      input.setAttribute('aria-valuetext', message)
      confirm.dataset.go = 'kitchen:heat:' + input.dataset.kt + '-' + n
      confirm.disabled = !n
    })
  function view(s, ui, entry = '') {
    if (s.cooking) return live(s, ui)
    const { row, label, note, line } = ui
    const path = String(entry || '').split('-')
    const fixed = modes.includes(path[0]) ? path.shift() : ''
    const ids = [...new Set(path.filter((id) => has(s, id) && ingredients(get(id))))].slice(0, 4)
    const all = Provisions.bag(s).filter(ingredients).sort(Pantry.byLabel)
    const warmAgain = (q) => {
      const v = q.reheat
      if (!v) return ''
      return (
        '<div class="kt-reheat">' +
        button(ui, 'kitchen:reheat:' + q.id, v.name + ' · ¥' + v.fee + ' · ' + v.min + ' 分', v.reason) +
        '<small>' +
        (v.reason || '只回热一次，原期限不延长。') +
        '</small></div>'
      )
    }
    const stowed = boxes(s)
      .map(
        (q) =>
          '<div class="kt-box"><span>' +
          image(q.ids[0]) +
          '</span><div><b>' +
          q.name +
          ' · ' +
          q.heat +
          (q.vessel ? ' · 留锅' : '') +
          '</b><small>出锅 ' +
          W.when(q.at) +
          ' · ' +
          q.entry.grams +
          ' 克' +
          (q.condition ? ' · ' + q.condition : '') +
          (q.reason ? ' · ' + q.reason : '') +
          '</small></div>' +
          button(ui, 'kitchen:eat:' + q.id, '吃 · ' + q.min + ' 分', q.reason) +
          button(ui, 'kitchen:discard:' + q.id, '丢弃') +
          warmAgain(q) +
          '</div>'
      )
      .join('')
    const selected = fixed || (get(ids[0])?.steep ? 'tap' : has(s, 'd13') && has(s, 'd17') ? 'van' : 'bench')
    const v = plan(s, selected, ids)
    const ticket = Grocer.water(s),
      p = current(s),
      cells = s.provisions?.cells || 0,
      fuel = s.provisions?.fuel || 0
    const link = (mode, ids) => 'nav:kitchen:' + mode + (ids.length ? '-' + ids.join('-') : '')
    const tabs = modes
      .map((mode) => ui.act(link(mode, ids), names[mode], 'kt-tab', 'aria-pressed="' + (selected === mode) + '"'))
      .join('')
    const goods = all
      .map((item) => {
        const yes = ids.includes(item.id)
        const next = yes ? ids.filter((k) => k !== item.id) : [...ids, item.id]
        const text =
          image(item.id) +
          '<span>' +
          item.name +
          '<small>×' +
          item.qty +
          (item.printed ? ' · 标至 ' + W.when(item.printed) : '') +
          '</small></span>'
        return ui.act(
          link(selected, next),
          text,
          'kt-pick',
          'aria-pressed="' + yes + '"' + (!yes && ids.length >= 4 ? ' disabled' : '')
        )
      })
      .join('')
    const costs = v.entry
      ? '¥' + v.fee + ' · ' + v.min + ' 分' + (v.cell ? ' · 用电 ' + v.cell : v.fuel ? ' · 燃料 ' + v.fuel : '')
      : ''
    const quote = v.entry
      ? '<div class="kt-price"><b>' + v.entry.name + '</b><span>' + costs + '</span></div>'
      : ''
    const extras = v.entry
      ? [
          Pantry.condition(v.stored),
          '约 ' + v.entry.grams + ' 克',
          v.bowl ? '用' + get(v.bowl).name : '',
          v.vessel ? '留在锅里，吃完再起锅' : '',
          v.entry.spicy ? '有辣味' : '',
          v.entry.caffeine ? '含咖啡因' : '',
          v.packageFee ? '含餐盒 ¥2' : '',
          v.residual ? '锅胆还有余温' : '',
          v.water ? '用一杯壶水' : '',
          ...v.spend.map((id) => '用' + get(id).name),
        ]
          .filter(Boolean)
          .join(' · ')
      : ''
    const trial = ids.length
      ? quote +
        (extras ? note(extras) : '') +
        (v.reason
          ? note(v.reason)
          : button(ui, 'kitchen:start:' + [selected, ...ids].join('-'), '下料 · ' + costs, '', true))
      : note('点食材入锅，再点一次拿掉。一锅至多四样。')
    const washPlan = wash(s),
      cell = charge(s)
    const rack =
      (has(s, 'd17')
        ? line('独立储能', cells + ' / 360') +
          (cell.reason
            ? note(cell.reason)
            : row('kitchen:charge', '补电站 +' + cell.qty + ' 格', cell.min + ' 分钟', '¥' + cell.fee, 'battery'))
        : '') +
      (has(s, 'd15') ? line('炉具余量', fuel + ' 格 · 备用 ' + value(s, 'd16') + ' 罐') : '') +
      (p.soil
        ? line('锅底', ['洗净了', '一层薄油', '油垢发黏', '油垢结硬了'][Math.min(3, p.soil)]) +
          (washPlan.reason
            ? note(washPlan.reason)
            : row(
                'kitchen:wash',
                '洗锅',
                washPlan.min + ' 分钟' + (washPlan.soap ? ' · 洗洁精' : '') + (washPlan.paper ? ' · 厨房纸' : ''),
                '¥' + washPlan.fee
              ))
        : '')
    const detail =
      selected === 'tap'
        ? '小票可接 ' + ticket.uses + ' 杯。' + ticket.text
        : selected === 'van'
          ? '只用驻车电煮锅，车里禁用明火与怠速。'
          : selected === 'bench'
            ? '借灶 ¥8，另租餐具 ¥1、餐盒 ¥2。06:00–21:00。'
            : '露天灶位 06:00–20:00。只在指定位置开放，恶劣天气停用。'
    const zones = selected === 'bench' ? publicStoves : ['pot', 'pan'].includes(selected) ? outdoor : []
    const nearby =
      zones.length && !zones.includes(s.loc) && ui.travel
        ? zones
            .toSorted((a, b) => W.road(s, s.loc, a).min - W.road(s, s.loc, b).min)
            .slice(0, 2)
            .map((z) => ui.travel(z))
            .join('')
        : ''
    return (
      '<section class="kt">' +
      stowed +
      '<div class="kt-tabs">' +
      tabs +
      '</div>' +
      note(detail) +
      trial +
      (zones.length
        ? '<details class="kt-places"><summary>有灶的街区</summary>' +
          note(zones.map((z) => W.zones[z][0]).join(' · ')) +
          nearby +
          '</details>'
        : '') +
      (all.length
        ? label('按包装标期排列') + '<div class="kt-grid">' + goods + '</div>'
        : row('nav:aisle:shop', '去便利店', '带回食材或泡面', '', 'shop')) +
      rack +
      row('nav:pantry', '回到行李', '', '', 'bag') +
      '</section>'
    )
  }
  globalThis.Kitchen = Object.freeze({
    plan,
    blend,
    reheatPlan,
    charge,
    reheat,
    boxes,
    payload,
    stages,
    suggest,
    act,
    tick,
    valid,
    view,
  })
})()

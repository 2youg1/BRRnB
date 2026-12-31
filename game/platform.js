;(() => {
  'use strict'
  if (!globalThis.Pickup) require('./pickup.js')
  const plain = (v) =>
    v !== null &&
    typeof v === 'object' &&
    !Array.isArray(v) &&
    (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)
  const int = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max
  const whole = (v) => Math.max(0, Math.round(v || 0))
  const decimal = (v) => Math.ceil(v * 10) / 10
  const beds = { bag: [1720, 18], duvet: [1860, 16], mat: [8100, 96], felt: [7200, 80], flat: [20600, 154] }
  const bulky = (id) => Object.hasOwn(beds, id)
  const state = (s) => (s.platform ??= { serial: 0, orders: [], food: [] })
  const pending = (s) => s.platform?.orders || []
  const receipt = (v) => '邻里购 #' + v.id + ' · ' + v.store
  const record = (v, status) => '第 ' + v.id + ' 单' + status
  const stored = (s) => s.platform?.food || []
  const position = (z) =>
    W.zones[z][0] + ' · ' + (globalThis.Blocks?.hubs[z]?.name || Shangnanze.streets[z][0]) + '门外'
  const store = (z) => Shangnanze.streets[z][Shangnanze.roles[z].indexOf('meal')] || W.zones[z][0] + '街坊饭铺'
  const source = (id) => Number(id.slice(1, -1))
  const variant = (id) => Number(id.slice(-1))
  const menuId = (id) => typeof id === 'string' && /^t([0-9]|1[0-9]|2[0-3])[0-4]$/.test(id)
  const mealInfo = (id) => {
    const i = variant(id)
    const [name, price] = Shangnanze.stalls[source(id)]
    return {
      id,
      name: [name, '炒面', '海带萝卜拌菜', '茶叶蛋', '小苹果'][i],
      base: [price, 20, 6, 4, 5][i],
      grams: [415, 385, 135, 65, 176][i],
      litres: [1.1, 1, 0.45, 0.18, 0.26][i],
      group: i < 2 ? '热饭' : '小菜',
      supply: ['', '', 'veg', 'egg', 'fruit'][i],
    }
  }
  const item = (kind, id) =>
    kind === 'meal'
      ? mealInfo(id)
      : bulky(id)
        ? { id, name: Fabrics.catalog[id][0], grams: beds[id][0], litres: beds[id][1] }
        : Provisions.item(id)
  const floor = (value, size) => Math.max(0, Math.ceil(value / size))
  function split({
    kind = 'meal',
    subtotal = 0,
    minutes = 0,
    grams = 0,
    litres = 0,
    express = false,
    pack = 0,
    discount = 0,
  } = {}) {
    subtotal = whole(subtotal)
    pack = whole(pack)
    minutes = whole(minutes)
    grams = whole(grams)
    litres = Math.max(0, litres || 0)
    const haul = kind === 'haul',
      ride = kind === 'ride',
      mart = kind === 'mart'
    const over = haul
      ? Math.max(floor(grams - 10000, 2000), floor(litres - 40, 10))
      : Math.max(floor(grams - 3000, 1500), floor(litres - 15, 6))
    const regular = ride
      ? 10 + Math.round(minutes * 1.2)
      : haul
        ? 14 + Math.round(minutes * 1.15) + over
        : (mart ? 12 : 8) + floor(minutes - 30, 15) * 2 + over * 3
    const fee = regular * (express ? 2 : 1)
    const commission = Math.ceil(subtotal / 3)
    const deliveryCommission = Math.ceil(fee / 2)
    const rider = fee - deliveryCommission
    const merchant = subtotal + pack - commission
    discount = Math.min(whole(discount), commission + fee - rider)
    const total = subtotal + pack + fee - discount
    const platform = total - rider - merchant
    return {
      subtotal,
      pack,
      discount,
      regular,
      fee,
      commission,
      deliveryCommission,
      merchant,
      rider,
      platform,
      total,
    }
  }
  function volume(q) {
    if (q.litres) return q.litres
    const kg = q.grams / 1000
    const factor =
      q.kind === 'drink'
        ? 1.2
        : q.kind === 'meal'
          ? 2.6
          : q.kind === 'snack' || q.kind === 'noodle'
            ? 6
            : q.kind === 'daily'
              ? ['衣着', '厨具', '容器'].includes(q.group)
                ? 6
                : 3
              : 2
    return Math.max(0.1, decimal(kg * factor))
  }
  function home(s) {
    const freight = Disruption.freight(s, 5)
    return Object.keys(beds).map((id, i) => {
      const sold = s.grocer?.day === W.day(s) ? s.grocer.sold['5/' + id] || 0 : 0
      const lot = W.seedAt(s.seed, 892000 + W.day(s) * 8 + i, 'delivery.offer')
      const available = lot % 9 > Math.max(0, freight.level * 2 - 1) && !sold
      const price = Fabrics.catalog[id][1]
      const reason =
        Garage.model(s) === 'none'
          ? '要有车才能收这件寝具。'
          : s.loaded
            ? '先卸货再换铺盖。'
            : Fabrics.owns(s, id)
              ? '已有这件寝具。'
              : pending(s).some((v) => v.lines.some((l) => l.id === id))
                ? '还有一件同款没签收。'
                : !available
                  ? '本仓今日无货。'
                  : ''
      return {
        ...item('mart', id),
        kind: 'daily',
        group: '寝具',
        price,
        base: price,
        days: 0,
        limit: 1,
        zone: 5,
        category: 'bedding',
        key: '5/' + id,
        stock: reason ? 0 : 1,
        reason,
        detail: '自提柜取件，签收后替换当前铺盖。',
        origin: W.zones[5][0],
        hint: '每单一件，旧铺盖不退钱。',
      }
    })
  }
  const left = (s, z) => (s.platform?.halves?.[z] === W.day(s) ? 1 : 0)
  function meals(s) {
    const ties = Shangnanze.network(W.zones, W.forecast(s).storm)[s.loc]
    const nearest = W.zones
      .map((_, i) => i)
      .sort((a, b) => ties[a].min - ties[b].min || a - b)
      .slice(0, 4)
    return nearest.flatMap((z) => {
      const kitchen = Winter.kitchen(s, z)
      const hours = z === 10 || [4, 5, 12, 16, 17, 22].includes(z) ? [0, 24] : [6, 20]
      const start = Math.max(hours[0], kitchen.start),
        end = Math.min(hours[1], kitchen.finish)
      const t = W.minute(s)
      const shut =
        kitchen.reason ||
        (t < start * 60 || t + 8 > end * 60 ? '接单 ' + start + ' 时至 ' + end + ' 时，收火前留 8 分钟。' : '')
      const q = Supply.quote(s, 'meals', 32, z)
      return [0, 1, 2, 3, 4].map((i) => {
        const line = mealInfo('t' + z + i)
        const price = i < 2 ? line.base + kitchen.price : Supply.quote(s, line.supply, line.base, z).price
        const stock = shut
          ? 0
          : i < 2
            ? Math.min(q.stock * 2 + left(s, z), kitchen.limited ? 1 : 6)
            : Math.min(4, Supply.quote(s, line.supply, line.base, z).stock)
        return {
          ...line,
          from: z,
          store: store(z),
          minimum: 18,
          price,
          stock,
          reason: shut || (!stock ? '这道今天售完了。' : ''),
          minutes: ties[z].min || 12,
        }
      })
    })
  }
  const weight = (list) => list.reduce((sum, row) => sum + row.grams * row.qty, 0)
  const payload = (s) => stored(s).reduce((n, r) => n + (s.t < r.expires ? mealInfo(r.sku).grams * r.qty : 0), 0)
  function receiveIssue(s, kind, lines) {
    if (kind === 'meal')
      return Provisions.payload(s) + weight(lines) > Provisions.capacity(s) ? '食袋装不下，先腾一点位置。' : ''
    const bed = lines.find((row) => bulky(row.id))
    if (bed) {
      if (s.loaded) return '先卸货再收寝具。'
      if (Garage.model(s) === 'none' || s.parking?.hold) return '车不在身边，寝具放不下。'
      if (Fabrics.owns(s, bed.id)) return '已有这件寝具。'
    }
    return Provisions.canReceive(
      s,
      lines.filter((row) => !bulky(row.id))
    )
  }
  function access(s) {
    if (!W.level(s, 'shop')) return '先开通邻里购。'
    if (s.l.bill?.arrears) return '上期账单还没补扣。'
    if (W.power(s).usable < 37 + Ledger.network(s).extra) return '电量不足以接单付款。'
    if (pending(s).length >= 3) return '还有三单没取，先签收一单。'
    return ''
  }
  const needed = (s, line) =>
    W.seedAt(s.seed, 385000 + W.day(s) * 1024 + Grocer.stockCode(line), 'delivery.cost') % 3 === 0 ? 3 : 4
  function deal(s, line) {
    if (bulky(line.id) || line.kind === 'daily' || line.group === '临期' || line.stock === 0) return null
    const n = needed(s, line)
    return { qty: n, off: Math.max(1, Math.floor(line.price * n * 0.085)) }
  }
  function parcel(s, kind, cart, express = false) {
    const meal = kind === 'meal',
      zone = s.loc,
      from = meal ? cart.lines[0].from : 5
    const f = W.forecast(s)
    const link = Shangnanze.network(W.zones, f.storm)[from][zone]
    const minutes = link.min || 12
    const network = Ledger.network(s)
    const level = Math.max(Disruption.freight(s, from).level, Disruption.freight(s, zone).level)
    const grams = weight(cart.lines)
    const litres = decimal(cart.lines.reduce((sum, l) => sum + volume(l) * l.qty, 0))
    const large = litres > 34 || grams > 9000
    const handling = (meal ? 3 : 5) + Math.floor(grams / 2800) + Math.floor(litres / 14)
    const delay =
      (f.storm ? 10 : 0) +
      level * 12 +
      network.delay +
      (f.low <= -36 ? 10 : 0) +
      (Pressures.has(s, 'relay') ? 10 : 0)
    const detour = express ? 0 : meal ? 16 : 20
    const transit = minutes + delay + detour + Math.floor(handling / 3)
    const min = (meal ? 8 : 12) + transit
    const storeName = meal ? store(from) : '城南仓'
    const address = position(zone)
    const due = s.t + min * 60
    const expires = meal ? s.t + 6 * W.H : due + (cart.lines.some((l) => l.days === 1) ? 8 : 16) * W.H
    const limit = Math.round(37 - Math.max(0, -W.temperature(s) - 5) * 0.38 + (express ? 8 : 0))
    const hotUntil = meal ? s.t + (8 + limit) * 60 : 0
    const hot = meal && hotUntil > due + handling * 60
    const pack = meal ? 0 : Math.max(0, Math.ceil(litres / 28) + 1 - (W.level(s, 'shop') >= 2 ? 2 : 0))
    let bundle = 0
    const savings = []
    if (!meal)
      for (const line of cart.lines) {
        const q = deal(s, line)
        if (q && line.qty >= q.qty) {
          const off = Math.floor(line.qty / q.qty) * q.off
          bundle += off
          savings.push(line.name + '每 ' + q.qty + ' 件省 ¥' + q.off)
        }
      }
    const voucher = cart.discount || 0
    const money = split({
      kind,
      subtotal: cart.subtotal,
      minutes,
      grams,
      litres,
      express,
      pack,
      discount: voucher + bundle,
    })
    const minimum = meal ? 18 : 100
    let reason = cart.reason || access(s)
    if (typeof express !== 'boolean') reason = '请选择配送方式。'
    if (cart.subtotal < minimum)
      reason ||= '货款满 ¥' + minimum + ' 起送，还差 ¥' + (minimum - cart.subtotal) + '。'
    reason ||= receiveIssue(s, kind, cart.lines)
    if (!reason && pending(s).length) {
      const boxes = pending(s)
        .flatMap((order) => order.lines.map((line) => ({ ...item(order.kind, line.id), ...line })))
        .concat(cart.lines)
      const dry = new Map()
      let food = 0
      for (const row of boxes) {
        if (bulky(row.id)) continue
        if (menuId(row.id) || row.days) food += row.grams * row.qty
        else dry.set(row.id, (dry.get(row.id) || 0) + row.qty)
      }
      const mismatch = Provisions.canReceive(
        s,
        [...dry].map(([id, qty]) => ({ id, qty }))
      )
      if (mismatch) reason = '算上未取包裹，' + mismatch
      if (!reason && food && Provisions.payload(s) + food > Provisions.capacity(s))
        reason = '加上待取餐食，食袋位置不够。'
    }
    if (!reason && s.t + (min + handling) * 60 > W.end) reason = '赶不上冬季结束前签收。'
    if (!reason && due + handling * 60 >= expires) reason = '路上太久，站点清退前赶不上取件。'
    if (!reason && money.total * 100 > network.limit)
      reason = '本区信号弱，线上单笔限 ¥' + network.limit / 100 + '。换个街区再试。'
    if (!reason && money.total * 100 > W.digital(s)) reason = '电子余额不足。'
    return {
      ...money,
      kind,
      store: storeName,
      from,
      zone,
      address,
      minimum,
      grams,
      litres,
      large,
      min,
      minutes,
      handling,
      delay,
      detour,
      due,
      expires,
      express,
      hotUntil,
      hot,
      heat: meal ? (express ? '单独保温袋' : '拼单配送') : '',
      bundle,
      voucher,
      offer: savings.join(' · '),
      reason,
    }
  }
  function basket(s, items = {}, express = false) {
    const cart = { lines: [], count: 0, subtotal: 0, fee: 0, discount: 0, total: 0, min: 0, reason: '' }
    const fail = (reason) => ({ ...cart, reason })
    if (!plain(items) || !Object.keys(items).length) return fail('先选一道菜。')
    const menu = meals(s)
    let mains = 0
    for (const [id, qty] of Object.entries(items)) {
      const line = menu.find((l) => l.id === id)
      if (!line || !int(qty, 1, 8)) return fail('请重新核对餐牌。')
      if (cart.lines.length && line.from !== cart.lines[0].from) return fail('不同店的餐要分开下单。')
      if (!line.supply) mains += qty
      const amount = line.price * qty
      cart.lines.push({ ...line, qty, amount })
      cart.count += qty
      cart.subtotal += amount
      if (qty > line.stock) cart.reason ||= line.reason || line.name + '只剩 ' + line.stock + ' 份。'
    }
    const z = cart.lines[0].from
    if (cart.count > 8) cart.reason ||= '一单最多八份。'
    if (mains > menu.find((row) => row.from === z).stock) cart.reason ||= '这一带热饭余量不够。'
    if (!mains) cart.reason ||= '小菜随主食配送。'
    const delivery = parcel(s, 'meal', cart, express)
    return { ...cart, ...delivery, delivery }
  }
  function stamp(s, q) {
    return JSON.stringify([
      s.t,
      s.loc,
      s.platform?.serial || 0,
      q.kind,
      q.express,
      q.due,
      q.total,
      q.voucher,
      q.lines.map((v) => [v.id, v.qty, v.price]),
    ])
  }
  function ticket(s, q, plate) {
    const items = Object.fromEntries(q.lines.map((l) => [l.id, l.qty]))
    return { items, express: q.express, coupon: !!q.voucher, plate, stamp: stamp(s, q) }
  }
  function book(s, q, api, request) {
    api.assert(request.plate === Pickup.plate(s.loc), '门牌不对。请照蓝牌填两位号码。')
    api.assert(request.stamp === stamp(s, q), '这张报价已过，请重新核对配送单。')
    const p = state(s)
    const lines = q.lines.map(({ id, price, qty }) => ({ id, price, qty }))
    const v = q.delivery
    const id = ++p.serial
    const name = v.kind === 'meal' ? store(v.from) : '城南仓'
    const order = { id, placed: s.t, lines, ...v, plate: request.plate }
    const assigned = Pickup.slots(s, [...p.orders, order])
    for (const previous of p.orders) previous.slot ??= assigned.get(previous.id)
    order.slot = assigned.get(id)
    api.energy(s, 28, 'shop')
    api.pay(s, receipt(order), v.total, true)
    p.orders.push(order)
    api.advance(s, 2)
    api.note(
      s,
      name + ' · 已接单',
      '货款 ¥' +
        v.subtotal +
        '，运费 ¥' +
        v.fee +
        (v.pack ? '，包装 ¥' + v.pack : '') +
        (v.discount ? '，抵 ¥' + v.discount : '') +
        '。实付 ¥' +
        v.total +
        '，约 ' +
        W.when(v.due) +
        ' 到' +
        v.address +
        order.plate +
        ' 号自提柜。'
    )
  }
  function orders(s) {
    const assigned = Pickup.slots(s, pending(s))
    return pending(s).map((v) => {
      const lines = v.lines.map((q) => ({ ...item(v.kind, q.id), ...q, amount: q.qty * q.price }))
      const items = Object.fromEntries(lines.map((l) => [l.id, l.qty]))
      const ready = v.due <= s.t
      const meal = v.kind === 'meal'
      const status = ready ? '已到站' : '配送中'
      const action = ready ? 'collect' : 'wait'
      const seconds = Pickup.remaining(v)
      const hot = meal && Math.max(s.t, v.due) + seconds < v.hotUntil
      const heat = meal ? (v.express ? '单独保温袋' : '拼单配送') : ''
      const label = ready ? '去自提柜' : '打发时间'
      const wait = Math.max(0, Math.ceil((v.due - s.t) / 60))
      const reason =
        s.loc !== v.zone
          ? '要回到' + v.address + '签收。'
          : !ready
            ? ''
            : s.t + seconds > W.end
              ? '来不及在冬季结束前搬走。'
              : s.t + seconds >= v.expires
                ? '来不及签收，站点即将清退。'
                : receiveIssue(s, v.kind, lines)
      return {
        ...v,
        plate: Pickup.plate(v.zone),
        slot: assigned.get(v.id),
        seconds,
        status,
        action,
        hot,
        heat,
        label,
        wait,
        reason,
        lines,
        items,
        pending: true,
        name: lines[0].name + (lines.length > 1 ? '等' : ''),
      }
    })
  }
  function food(s) {
    return stored(s)
      .filter((r) => s.t < r.expires)
      .map((r) => {
        const q = mealInfo(r.sku)
        const main = variant(r.sku) < 2
        const hot = main && s.t < r.hotUntil
        const min = main ? 15 : 5
        const nutrients = Metabolism.profile(q.name)
        const entry = Pantry.season(
          {
            ...q,
            nutrients,
            hot,
            kind: main ? 'meal' : 'snack',
            taste: main ? (hot ? (r.reheated != null ? 78 : 86) : 58) : 68,
          },
          r
        )
        const condition = Pantry.condition(r)
        const reheat = main ? Kitchen.reheatPlan(s, r) : null
        const reason = s.t + min * 60 > W.end ? '来不及吃完。' : Metabolism.gate(s, entry)
        return {
          ...r,
          name: q.name,
          grams: q.grams,
          hot,
          condition,
          reheat,
          heat: main ? (hot ? '热乎' : '凉了') : '小菜',
          entry,
          min,
          reason,
        }
      })
  }
  function arrival(old, s) {
    return pending(s).find((q) => q.arrived && !pending(old).some((v) => v.id === q.id && v.arrived))
  }
  function notice(s, q) {
    const slot = q.slot ?? Pickup.slots(s, pending(s)).get(q.id)
    return (
      q.address + Pickup.plate(q.zone) + ' 号 · ' + Pickup.label(slot) + ' 柜，' + W.when(q.expires) + ' 前取。'
    )
  }
  function reserveSlots(s) {
    const orders = pending(s)
    if (!orders.some((q) => q.slot === undefined)) return
    const assigned = Pickup.slots(s, orders)
    for (const q of orders) q.slot = assigned.get(q.id)
  }
  function tick(s, api) {
    const p = s.platform
    if (!p) return
    reserveSlots(s)
    for (const order of p.orders) {
      if (s.t >= order.expires) {
        if (!s.phoneOff) api.note(s, '取件逾时', '第 ' + order.id + ' 单已清退，小票过期，不退款。')
      } else if (s.t >= order.due && !order.arrived && W.power(s).usable) {
        order.arrived = true
        api.note(s, '第 ' + order.id + ' 单到了', notice(s, order))
      }
    }
    p.orders = p.orders.filter((v) => s.t < v.expires)
    const old = p.food.filter((r) => s.t >= r.expires)
    if (old.length)
      api.note(s, '餐盒过期', old.map((r) => mealInfo(r.sku).name + ' × ' + r.qty).join('、') + '。')
    p.food = p.food.filter((v) => s.t < v.expires)
  }
  function drop(s, v, api) {
    reserveSlots(s)
    s.platform.orders = pending(s).filter((q) => q.id !== v.id)
    api.note(s, record(v, '弃取'), v.store + ' · ' + v.name + '，实付 ¥' + v.total + '，不退款。')
  }
  function collect(s, v, api) {
    const p = s.platform
    api.advance(s, v.seconds / 60, 'handling')
    if (s.failure) return
    const bed = v.lines.find((line) => bulky(line.id))
    let issue = receiveIssue(s, v.kind, v.lines)
    if (!issue && bed) issue = Fabrics.buy(s, bed.id)
    if (issue) {
      api.note(s, record(v, '放回柜中'), issue)
      return
    }
    p.orders = p.orders.filter((q) => q.id !== v.id)
    for (const line of v.lines) {
      if (line === bed) continue
      if (v.kind === 'meal') {
        const row = {
          id: ++p.serial,
          sku: line.id,
          qty: line.qty,
          at: v.placed,
          hotUntil: v.hotUntil,
          expires: v.expires,
        }
        Pantry.handling(s, row, v)
        p.food.push(row)
      } else if (line.days) {
        const lot = Pantry.receive(Pantry.ensure(s), v.placed, line.id, line.qty, line.days)
        Pantry.handling(s, lot, v)
      } else api.receive(s, Provisions.item(line.id), line.qty, 'online')
    }
    api.note(
      s,
      record(v, '签收'),
      v.lines.map((l) => l.name + ' × ' + l.qty).join('、') +
        (v.kind === 'meal' ? (v.hotUntil > s.t ? '。盒底还热着。' : '。隔着袋子摸了摸，已经凉了。') : '。')
    )
  }
  function act(s, cmd, a, b, api) {
    if (cmd !== 'platform') return false
    if (a === 'takeout') {
      api.assert(plain(b) && plain(b.items), '请核对餐单。')
      Supply.tick(s)
      const q = basket(s, b.items, b.express)
      api.assert(!q.reason, q.reason)
      const z = q.from
      const kitchen = { ...s, loc: z }
      Winter.serve(kitchen)
      if (kitchen.soupStubs) s.soupStubs = kitchen.soupStubs
      const mains = q.lines.filter((l) => !l.supply).reduce((n, l) => n + l.qty, 0)
      const need = mains - left(s, z)
      if (need > 0) Supply.remove(s, 'meals', z, Math.ceil(need / 2), 'sold')
      const halves = (state(s).halves ??= {})
      if (need % 2) halves[z] = W.day(s)
      else delete halves[z]
      for (const line of q.lines) if (line.supply) Supply.remove(s, line.supply, z, line.qty, 'sold')
      book(s, q, api, b)
    } else if (a === 'reheat') {
      const row = stored(s).find((v) => String(v.id) === String(b))
      api.assert(row && variant(row.sku) < 2, '这里只能回热外卖主食。')
      api.assert(false, '把饭盒带到共享灶，打开蒸格。')
    } else if (a === 'eat') {
      const r = food(s).find((r) => r.id === +b)
      api.assert(r, '餐盒已经不在手上了。')
      api.assert(!r.reason, r.reason)
      const p = s.platform
      const row = p.food.find((v) => v.id === r.id)
      if (!--row.qty) p.food = p.food.filter((v) => v.id !== r.id)
      api.eat(s, r.name, { entry: r.entry })
      api.advance(s, r.min)
      if (!s.failure) {
        api.note(
          s,
          r.name,
          r.hot
            ? '掀开盖，水汽一下子糊住了眼睛。'
            : r.heat === '凉了'
              ? '饭菜凉了，筷子挑开凝在一起的油。'
              : '小盒搁在膝头，几口吃完了。'
        )
      }
    } else {
      const v = orders(s).find((v) => v.id === +b)
      api.assert(v, '这张小票已经结清了。')
      if (a === 'drop') {
        api.assert(W.power(s).usable, '手机没亮。可以去街边自提柜办弃取。')
        drop(s, v, api)
        return true
      }
      api.assert(a === 'wait', '到自提柜开门，点清实物再签收。')
      api.assert(v.action === 'wait', '已经到了。')
      api.assert(!v.reason, v.reason)
      api.advance(s, v.wait)
    }
    return true
  }
  function valid(s) {
    const p = s.platform
    if (p === undefined) return true
    if (
      !plain(p) ||
      !int(p.serial, 0, W.end) ||
      !Array.isArray(p.orders) ||
      p.orders.length > 3 ||
      !Array.isArray(p.food) ||
      p.food.length > 256
    )
      return false
    if (
      p.halves !== undefined &&
      (!plain(p.halves) ||
        Object.entries(p.halves).some(([z, d]) => !int(+z, 0, 23) || String(+z) !== z || !int(d, 1, W.day(s))))
    )
      return false
    const ids = new Set()
    const slots = new Set()
    const uid = (v) => plain(v) && int(v.id, 1, p.serial) && !ids.has(v.id) && !!ids.add(v.id)
    for (const r of p.food) {
      if (!plain(r) || !Pantry.validBox(r, s.t)) return false
      if (r.at !== undefined && (!int(r.at, 0, s.t) || !int(r.arrived, r.at, s.t) || r.expires > r.at + 6 * W.H))
        return false
      if (r.reheated !== undefined && (!menuId(r.sku) || variant(r.sku) >= 2)) return false
      if (
        !uid(r) ||
        !menuId(r.sku) ||
        !int(r.qty, 1, 8) ||
        !int(r.expires, s.t + 1, s.t + 6 * W.H) ||
        !int(r.hotUntil, 1, r.expires)
      )
        return false
    }
    for (const r of p.orders) {
      if (
        !uid(r) ||
        !['meal', 'mart'].includes(r.kind) ||
        !Array.isArray(r.lines) ||
        !r.lines.length ||
        r.lines.length > 24
      )
        return false
      if (
        !int(r.placed, 0, s.t) ||
        !int(r.due, r.placed + 120, W.end) ||
        !int(r.expires, Math.max(r.due, s.t) + 1, r.due + 16 * W.H)
      )
        return false
      if (
        !int(r.zone, 0, 23) ||
        !int(r.from, 0, 23) ||
        typeof r.express !== 'boolean' ||
        (r.arrived !== undefined && r.arrived !== true)
      )
        return false
      const meal = r.kind === 'meal'
      if (r.plate !== undefined && (r.plate !== Pickup.plate(r.zone) || r.slot === undefined)) return false
      if (
        r.slot !== undefined &&
        (!int(r.slot, r.large ? 7 : 1, r.large ? 9 : 6) || slots.has(r.slot) || !slots.add(r.slot))
      )
        return false
      if (r.checked !== undefined && !int(r.checked, 0, r.lines.length)) return false
      if (r.lifted !== undefined && (r.lifted !== true || r.lines.length < 2 || r.checked !== r.lines.length - 1))
        return false
      if (
        !int(r.handling, 1, 100) ||
        !int(r.minutes, 0, 600) ||
        !int(r.min, 2, 700) ||
        r.due !== r.placed + r.min * 60 ||
        !int(r.hotUntil, 0, r.due + W.H) ||
        (r.arrived && s.t < r.due) ||
        (r.checked !== undefined && s.t < r.due + Pickup.spent(r))
      )
        return false
      if (r.address !== position(r.zone) || r.store !== (meal ? store(r.from) : '城南仓') || r.reason !== '')
        return false
      if (
        !s.l.entries.some(
          (e) =>
            e.label === receipt(r) && e.amount === -r.total * 100 && e.at === r.placed && e.channel === 'mobile'
        )
      )
        return false
      if (s.history.some((e) => e.title === record(r, '签收') || e.title === record(r, '弃取'))) return false
      let subtotal = 0,
        count = 0,
        grams = 0,
        litres = 0,
        bed = 0,
        main = 0
      const seen = new Set()
      for (const line of r.lines) {
        if (
          !plain(line) ||
          typeof line.id !== 'string' ||
          seen.has(line.id) ||
          !int(line.qty, 1, 24) ||
          !int(line.price, 1, 5000)
        )
          return false
        if (meal && (!menuId(line.id) || r.from !== source(line.id))) return false
        const x = item(r.kind, line.id)
        if (!x) return false
        seen.add(line.id)
        if (bulky(line.id)) bed += line.qty
        if (meal && !x.supply) main += line.qty
        subtotal += line.qty * line.price
        grams += x.grams * line.qty
        litres += volume(x) * line.qty
        count += line.qty
      }
      if (
        count > (meal ? 8 : 24) ||
        subtotal < (meal ? 18 : 100) ||
        bed > 1 ||
        (meal && !main) ||
        r.grams !== grams ||
        r.litres !== decimal(litres) ||
        r.large !== (r.litres > 34 || grams > 9000) ||
        r.handling !== (meal ? 3 : 5) + Math.floor(grams / 2800) + Math.floor(r.litres / 14) ||
        r.expires !==
          (meal
            ? r.placed + 6 * W.H
            : r.due + (r.lines.some((l) => item('mart', l.id).days === 1) ? 8 : 16) * W.H)
      )
        return false
      if (!int(r.pack, 0, 1000) || !int(r.discount, 0, subtotal) || r.subtotal !== subtotal) return false
      for (const [k, v] of Object.entries(split(r))) if (r[k] !== v) return false
    }
    return true
  }
  globalThis.Platform = Object.freeze({
    ticket,
    position,
    notice,
    arrival,
    collect,
    drop,
    split,
    home,
    meals,
    basket,
    orders,
    food,
    payload,
    access,
    bulky,
    deal,
    volume,
    parcel,
    book,
    act,
    tick,
    valid,
  })
})()

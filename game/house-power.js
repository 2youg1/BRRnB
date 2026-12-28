;(() => {
  'use strict'
  const D = 86400
  const shops = Object.freeze([0, 4, 6, 18])
  const docks = Object.freeze([0, 4, 5, 6, 8, 10, 12, 13, 16, 17, 18, 21, 22])
  const plans = {
    new: { name: '新驻车电池', capacity: 1800, total: 4890, paid: 500 },
    used: { name: '翻新驻车电池', capacity: 1440, total: 2480, paid: 250 },
    rent: { name: '租用驻车电池', capacity: 1800, total: 1960, paid: 180, deposit: 1200 },
    upgrade: { name: '翻新换新', capacity: 1800, total: 3890, paid: 500 },
  }
  const codes = { 'order-new': 'new', 'order-used': 'used', 'order-rent': 'rent', upgrade: 'upgrade' }
  const handles = (a) => Object.hasOwn(codes, a) || ['collect', 'cancel', 'return'].includes(a)
  const lot = (s) => s.garage?.lot || 0
  const hours = (s) => W.minute(s) >= 480 && W.minute(s) < 1080
  const local = (s) => shops.includes(s.loc) && hours(s)
  const print = (z) => W.zones[z][0] + '工坊'
  const label = (action, kind) =>
    '驻车电源 · ' + { order: '预订', collect: '领取', cancel: '撤单', return: '退押' }[action] + plans[kind].name
  const pickup = (kind) => (kind === 'upgrade' ? 85 : 65)
  function rotation(s, day = W.day(s)) {
    const { first, last } = Winter.windows(s)
    if (day < first || day > last) return null
    const serviced = new Set()
    let zone
    for (let d = first; d <= day; d++) {
      let strain = 0
      zone = undefined
      for (const z of docks) {
        if (serviced.has(z)) continue
        const { power, demand } = Disruption.grid(s, z, d)
        if (power >= 0.55 || demand < 0.78 || demand - power <= strain) continue
        strain = demand - power
        zone = z
      }
      if (zone !== undefined) serviced.add(zone)
    }
    if (zone === undefined) return null
    const midnight = (day - 1) * D
    const start = midnight + 11 * W.H
    const until = start + 4 * W.H
    const issued = midnight - D + 6 * W.H
    const road = Shangnanze.network(W.zones, W.forecast(s, day).storm)[zone]
    const alternate = docks.filter((z) => z !== zone).sort((a, b) => road[a].min - road[b].min || a - b)[0]
    return { day, zone, start, until, issued, alternate }
  }
  function rotationText(q) {
    return (
      W.zones[q.zone][0] +
      '优先供暖，驻车桩轮停检修。' +
      W.when(q.start) +
      ' 至 ' +
      W.clock(q.until) +
      ' 暂停补电，可改去' +
      W.zones[q.alternate][0] +
      '。'
    )
  }
  function posted(s) {
    return [W.day(s), W.day(s) + 1]
      .map((day) => rotation(s, day))
      .filter((q) => q && q.issued <= s.t && s.t < q.until)
  }
  function chargeIssue(s, min) {
    const q = rotation(s)
    if (!q || q.zone !== s.loc || s.t >= q.until || s.t + min * 60 <= q.start) return ''
    return rotationText(q)
  }
  function openDocks(s) {
    const q = rotation(s)
    if (!q || s.t >= q.until) return docks
    const arrival = s.t + W.road(s, s.loc, q.zone).min * 60
    const missing = Math.max(0, capacity(s) - (s.retrofit?.power || 0))
    const duration = 10 + Math.ceil(missing / 36) + Ledger.network(s, q.zone).delay + preheat(s).min
    return arrival >= q.until || arrival + duration * 60 <= q.start ? docks : docks.filter((z) => z !== q.zone)
  }
  function shipment(s, z) {
    const { depot, rail } = Disruption.links(z)
    const road = Shangnanze.network(W.zones, false)[depot][z]
    const stages = 2 + Number(road.min > 30) + Number(W.seedAt(s.seed, 51933 + z) % 3 === 2 || road.min > 45)
    const start = W.day(s)
    let left = stages * 100,
      d = start
    while (left > 0 && d < 100) {
      d++
      const stop = Math.max(Disruption.freight(s, depot, d).level, Disruption.freight(s, z, d).level)
      if (stop === 2) continue
      const origin = Disruption.grid(s, depot, d)
      const line = Disruption.grid(s, rail, d)
      const shop = Disruption.grid(s, z, d)
      const flow = Math.min(
        1,
        origin.industry / 0.82,
        line.rail / 0.77,
        origin.road / 0.8,
        shop.road / 0.8,
        shop.power / 0.78
      )
      const low = W.forecast(s, d).low
      const share = low <= -36 ? 0.58 : low <= -30 ? 0.78 : 1
      left -= Math.floor(flow * share * (stop === 1 ? 65 : 100))
    }
    const ready = left > 0 ? W.end : (d - 1) * D + 8 * 3600
    return { depot, ready, delay: d - start - stages }
  }
  function orderOf(r) {
    const { kind, zone, ready } = r.housePower
    const { total, paid, deposit = 0 } = plans[kind]
    return { id: r.id, kind, zone, ready, at: r.at, until: ready + 5 * D, paid, total, deposit }
  }
  function packOf(r) {
    const { kind, zone } = r.housePower
    const at = r.at + pickup(kind) * 60
    return {
      id: r.id,
      kind: kind === 'upgrade' ? 'new' : kind,
      zone,
      at,
      until: kind === 'rent' ? at + 30 * D : 0,
    }
  }
  const moved = (r) => r.handover && (r.handover.price > 0 || r.handover.from !== r.handover.to)
  function hasNewHeater(s) {
    for (let i = s.l.entries.length - 1; i >= 0; i--) {
      const r = s.l.entries[i]
      if (moved(r)) return false
      if (r.label === '车厢 · 新驻车电暖器' && r.amount === -28000) return true
    }
    return false
  }
  function stock(s) {
    let pack = null,
      order = null
    const rows = s.l?.entries || []
    for (let j = rows.length - 1; j >= 0; j--) {
      const r = rows[j]
      if (moved(r)) break
      const e = r.housePower
      if (!e) {
        if (r.label === '车厢 · 驻车电源座' && r.amount === -10900 && s.retrofit?.installed?.cell) {
          pack = { id: r.id, kind: 'legacy', at: r.at, zone: null, until: 0 }
          break
        }
        continue
      }
      if (e.lot !== lot(s)) break
      if (e.action === 'order') {
        order = orderOf(r)
        if (order.kind !== 'upgrade') break
      } else if (e.action === 'collect') {
        pack = packOf(r)
        break
      } else if (e.action === 'return') break
      else if (e.action === 'cancel') {
        if (e.kind !== 'upgrade') break
        while (j > 0 && rows[j - 1].id !== e.source) j--
        j--
      }
    }
    return { order, pack }
  }
  function status(s) {
    const { order, pack } = stock(s)
    const live = !!pack && pack.at <= s.t && (!pack.until || s.t < pack.until)
    const capacity = pack ? plans[pack.kind]?.capacity || 1800 : 0
    const deposit = pack?.kind === 'rent' ? plans.rent.deposit : 0
    return { pack, order, live, capacity, deposit }
  }
  function capacity(s) {
    if (!s.retrofit?.installed.cell) return 0
    const q = status(s)
    return q.live ? q.capacity : 0
  }
  function preheat(s) {
    const temp = s.cabinAir?.cell ?? 20
    const min = temp < 15 ? Math.ceil(((20 - temp) * capacity(s)) / 1800) : 0
    return { min, fee: Math.ceil(min / 15) }
  }
  function issue(s, minutes = 0, charging = false, dock = false) {
    const { pack } = stock(s)
    if (!pack) return '电源座还空着，先领取驻车电池。'
    if (pack.until && (s.t >= pack.until || s.t + minutes * 60 + Number(charging) > pack.until))
      return '租期不够，先归还电池。'
    if (charging && !dock && s.cabinAir?.cell < 5) return '驻车电芯低于 5℃，暂停车辆外放。请到驻车桩回温。'
    return ''
  }
  function exitIssue(s) {
    const { order, pack } = stock(s)
    return order ? '还有电池预订单，先取货或撤单。' : pack?.kind === 'rent' ? '先退还租用的电池，结清押金。' : ''
  }
  const cancellation = (order, t) => order.paid - (t < order.ready ? 20 : 60)
  function offer(s, a) {
    if (!handles(a)) return null
    const { order, pack, deposit } = status(s)
    const busy = s.loaded || s.shift || s.bench || s.journey || s.cooking || s.vendor?.shift
    const blocked = busy ? '先把手里的工作交了。' : ''
    const deadline = (min) => (s.t + min * 60 >= W.end ? '入春前办不完了。' : '')
    if (a === 'cancel') {
      if (!order) return null
      const refund = cancellation(order, s.t)
      return {
        a,
        name: '撤销预订',
        fee: 0,
        refund,
        min: 5,
        reason: blocked || deadline(5),
        detail: '退回 ¥' + refund + '，扣除备货费 ¥' + (order.paid - refund) + '。',
      }
    }
    if (a === 'return') {
      if (!deposit) return null
      const desk = local(s) && Garage.model(s) !== 'none'
      const min = desk ? 35 : 110
      return {
        a,
        name: desk ? '交回租用电池' : '预约上门回收',
        fee: 0,
        refund: deposit - (desk ? 0 : 90),
        desk,
        min,
        reason: blocked || deadline(min),
        detail: desk ? '押金原路退回，未用租期不折现。' : '押金扣 ¥90 取件。四处工坊 08:00 至 18:00 到店全退。',
      }
    }
    const noCar = Garage.model(s) === 'none' ? '手头没有车。' : ''
    if (a === 'collect') {
      if (!order) return null
      const { kind, zone, ready, until, total, paid, deposit } = order
      const reason =
        blocked ||
        noCar ||
        deadline(pickup(kind)) ||
        (s.t >= until
          ? '留货期已过，先撤单。'
          : s.t < ready
            ? '还在运送。'
            : s.loc !== zone
              ? '请去' + print(zone) + '。'
              : !hours(s)
                ? '工坊 08:00 至 18:00 接件。'
                : !s.retrofit?.installed.cell
                  ? '先装好驻车电源座。'
                  : '')
      return {
        a,
        name: '领取' + plans[kind].name,
        fee: total - paid,
        total,
        deposit,
        min: pickup(kind),
        reason,
        detail:
          print(zone) +
          ' · 交付七成电。' +
          (deposit ? '租期从交付时算 30 天，含可退押金 ¥' + deposit + '。' : ''),
      }
    }
    const kind = codes[a]
    const plan = plans[kind]
    const zone = shops.includes(s.loc)
      ? s.loc
      : shops.slice().sort((x, y) => W.road(s, s.loc, x).min - W.road(s, s.loc, y).min)[0]
    const { ready: delivery, depot, delay } = shipment(s, zone)
    const reason =
      blocked ||
      noCar ||
      (order
        ? '先处理已有预订单。'
        : kind === 'upgrade'
          ? pack?.kind === 'used'
            ? ''
            : '只收本车的翻新包。'
          : pack
            ? '车上已经装有电池。'
            : '') ||
      (delivery + pickup(kind) * 60 >= W.end ? '这批货入春前到不了。' : '')
    const terms = plan.deposit
      ? '租 30 天 ¥760，押金 ¥1200。'
      : kind === 'upgrade'
        ? '原包抵 ¥1000，交旧取新。'
        : ''
    return {
      a,
      kind,
      zone,
      ready: delivery,
      depot,
      delay,
      name: '预订' + plan.name,
      fee: plan.paid,
      total: plan.total,
      deposit: plan.deposit || 0,
      min: 15,
      reason,
      detail:
        plan.capacity / 200 +
        ' kWh · ' +
        terms +
        '总计 ¥' +
        plan.total +
        '，预付 ¥' +
        plan.paid +
        '。经' +
        W.zones[depot][0] +
        '转运，' +
        (delay > 0 ? '排期顺延 ' + delay + ' 天，' : '') +
        W.when(delivery) +
        ' 到' +
        print(zone) +
        '，保留 5 天。',
    }
  }
  function tender(r, amount) {
    const notes = Math.min(amount, -(r.notes || 0))
    const channel = notes === 0 ? 'mobile' : notes === amount ? 'paper' : 'mix'
    return { notes: notes || 0, channel }
  }
  function delivery(s) {
    if (Garage.model(s) === 'none') return ''
    const { order, pack, live } = status(s)
    if (order) {
      if (s.t >= order.until) return print(order.zone) + '已撤下留货牌，凭单办退款。'
      return (
        print(order.zone) +
        (s.t >= order.ready ? '已到货' : '预计 ' + W.when(order.ready) + ' 到货') +
        '，留到 ' +
        W.when(order.until) +
        '。尾款 ¥' +
        (order.total - order.paid) +
        '。'
      )
    }
    if (pack)
      return pack.until ? (live ? '租期到 ' + W.when(pack.until) + '。' : '租期已过，可办退押。') : '已装车。'
    const q = offer(s, 'order-rent')
    return '今天预订，' + print(q.zone) + '预计 ' + W.when(q.ready) + ' 到货，留五天。'
  }
  function refund(s, q, action, source, kind, api) {
    const r = s.l.entries.find((r) => r.id === source.id)
    const amount = q.refund * 100
    const { notes, channel } = tender(r, amount)
    api.assert(
      Ledger.post(s.l, 'refund/' + source.id, label(action, kind), amount, s.t, notes, channel),
      '这笔款已退回。'
    )
    return s.l.entries.at(-1)
  }
  function act(s, a, api) {
    const q = offer(s, a)
    api.assert(q && s.mode === 'city' && !q.reason, q?.reason || '没有这张电池工单。')
    const { order, pack } = status(s)
    const action = q.kind ? 'order' : a
    const source = action === 'return' ? pack : order
    const kind = q.kind || source.kind
    const zone = q.zone ?? s.loc
    const meta = { action, lot: lot(s), kind, zone }
    if (action === 'return') meta.desk = q.desk
    if (q.kind) meta.ready = q.ready
    else meta.source = source.id
    const name = label(action, kind)
    if (q.fee) {
      api.pay(s, name, q.fee)
      s.l.entries.at(-1).housePower = meta
    }
    if (action === 'collect' || (action === 'return' && q.desk)) s.warming = true
    api.advance(s, q.min)
    delete s.warming
    if (s.mode === 'end') return
    if (q.refund) refund(s, q, action, source, kind, api).housePower = meta
    if (action === 'collect' || action === 'return') CabinAir.reset(s)
    if (action === 'collect') s.retrofit.power = (plans[kind].capacity * 7) / 10
    if (action === 'return' && s.retrofit) {
      s.retrofit.power = 0
      s.retrofit.mode = 'off'
    }
    api.note(s, name, q.detail + (q.refund ? ' 已退 ¥' + q.refund + '。' : ''))
  }
  function valid(s) {
    let order = null,
      pack = null,
      serial = 0,
      paid = null
    for (const r of s.l.entries) {
      const e = r.housePower
      if (e === undefined) {
        if (moved(r)) {
          if (order || pack?.kind === 'rent') return false
          pack = null
          if (r.handover.to !== 'none') serial++
        }
        if (r.label?.startsWith('驻车电源 · ')) return false
        continue
      }
      if (
        !e ||
        !Object.hasOwn(plans, e.kind) ||
        r.kind !== 'cash' ||
        e.lot !== serial ||
        e.lot > lot(s) ||
        !Number.isInteger(e.zone) ||
        !W.zones[e.zone]
      )
        return false
      const { action, kind, zone } = e
      if (!['order', 'collect', 'cancel', 'return'].includes(action) || r.label !== label(action, kind))
        return false
      const model = plans[kind]
      if (action === 'cancel' || action === 'return') {
        if (!paid || r.amount <= 0) return false
        const { notes, channel } = tender(paid, r.amount)
        if (r.notes !== notes || r.channel !== channel) return false
      } else if (
        !/^pay[0-9]+$/.test(r.id) ||
        !(r.notes <= 0 && r.notes >= r.amount) ||
        r.channel !== (r.notes === 0 ? 'mobile' : r.notes === r.amount ? 'paper' : 'mix')
      )
        return false
      if (action === 'order') {
        if (
          order ||
          r.amount !== -model.paid * 100 ||
          !shops.includes(zone) ||
          e.ready !== shipment({ ...s, t: r.at }, zone).ready
        )
          return false
        if (kind === 'upgrade' ? pack?.kind !== 'used' : !!pack) return false
        order = orderOf(r)
        paid = r
      } else if (action === 'collect') {
        if (
          !order ||
          order.id !== e.source ||
          kind !== order.kind ||
          zone !== order.zone ||
          !hours({ t: r.at }) ||
          r.at < order.ready ||
          r.at >= order.until ||
          r.amount !== -(model.total - model.paid) * 100
        )
          return false
        pack = packOf(r)
        if (pack.at > s.t && !s.failure) return false
        paid = r
        order = null
      } else if (action === 'cancel') {
        if (
          !order ||
          order.id !== e.source ||
          kind !== order.kind ||
          r.at < order.at + 1200 ||
          r.amount !== 100 * cancellation(order, r.at - 300) ||
          r.id !== 'refund/' + order.id
        )
          return false
        order = null
      } else {
        if (
          kind !== 'rent' ||
          pack?.kind !== 'rent' ||
          pack.id !== e.source ||
          r.id !== 'refund/' + pack.id ||
          typeof e.desk !== 'boolean'
        )
          return false
        const at = r.at - (e.desk ? 35 : 110) * 60
        if (
          at < pack.at ||
          (e.desk && !local({ t: at, loc: zone })) ||
          r.amount !== (model.deposit - (e.desk ? 0 : 90)) * 100
        )
          return false
        pack = null
      }
    }
    if ((order || pack?.kind === 'rent') && serial !== lot(s)) return false
    if (pack && serial === lot(s) && Garage.model(s) !== 'none' && !s.retrofit?.installed.cell) return false
    return true
  }
  function view(s, ui) {
    const { label, line, note, row, travel } = ui
    const { order, pack, live, capacity, deposit } = status(s)
    const action = (a) => {
      const q = offer(s, a)
      if (!q) return ''
      const price = q.refund ? '退 ¥' + q.refund : '¥' + q.fee
      return q.reason
        ? note(q.name + ' · ' + q.reason)
        : row('retrofit:' + a, q.name, q.min + ' 分钟 · ' + q.detail, price)
    }
    let out = label('驻车电池 · 电源座另装')
    for (const q of posted(s)) {
      out += note(rotationText(q))
      if (q.zone === s.loc) out += travel(q.alternate)
    }
    if (pack) {
      out += line(plans[pack.kind]?.name || '原有电池', capacity / 200 + ' kWh')
      if (live)
        out +=
          line(
            '电芯温度 / 可用电量',
            Math.round(s.cabinAir?.cell ?? 20) + '℃ · ' + (CabinAir.reserve(s) / 3600000).toFixed(2) + ' kWh'
          ) + note('严寒会暂时锁住部分电量。低于 −20℃ 停止放电，低于 5℃ 不能用行车电池转充。驻车桩可先回温。')
      if (pack.until)
        out +=
          line(live ? '到期停供' : '已停供', W.when(pack.until)) +
          line('押金', '¥' + deposit) +
          note('租期结束自动停用，不续扣。交还后退押金。') +
          action('return')
    }
    if (order) {
      out +=
        line(plans[order.kind].name + ' · 已预付', '¥' + order.paid) +
        line(print(order.zone), W.when(order.ready) + ' 到货') +
        line('保留至', W.when(order.until)) +
        action('collect') +
        action('cancel')
      if (s.loc !== order.zone) out += travel(order.zone)
    } else if (pack?.kind === 'used') out += action('upgrade')
    else if (!pack && Garage.model(s) !== 'none')
      out +=
        note('预付抵尾款。撤单扣 ¥20，到货后扣 ¥60。寒潮和停运会拖慢到货。') +
        action('order-used') +
        action('order-new') +
        action('order-rent')
    return out
  }
  globalThis.HousePower = Object.freeze({
    shops,
    docks,
    rotation,
    rotationText,
    openDocks,
    chargeIssue,
    posted,
    delivery,
    offer,
    status,
    preheat,
    capacity,
    handles,
    act,
    issue,
    exitIssue,
    hasNewHeater,
    valid,
    view,
  })
})()

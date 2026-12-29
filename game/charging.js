;(() => {
  'use strict'
  const shared = 5
  const block = 30 * 60
  const deposit = 60
  const capacity = 4500
  const first = 2
  const last = 2
  const hold = '共享充电宝 · 押金'
  const release = '共享充电宝 · 归还'
  const refunded = (entry) => entry.label === release
  const whole = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max
  const price = (zone) => (zone === 5 ? 2 : 3)
  const connected = (s) => !!s.borrowedPower?.plugged
  const receipt = (s) => s.borrowedPower && s.l.entries.findLast((e) => e.id === s.borrowedPower.source)
  const rate = (s) => price(receipt(s)?.station ?? s.loc)
  const reason = (s) => (!Moisture.canCharge(s) ? '充电口没通过自检，先晾干或送检。' : '')
  const tariff = (s) => {
    const grid = Ledger.network(s)
    const event = Pressures.has(s, 'station')
    const delay = W.extra(s, 'grid') + W.delay(s, 'charge') + (event ? 25 : 0) + grid.delay
    return { delay, extra: (event ? 4 : 0) + grid.fee, rate: price(s.loc) }
  }
  const rent = (seconds, base) => Math.min(deposit, Math.max(1, Math.ceil(seconds / block)) * base)
  function status(s) {
    const ticket = receipt(s)
    if (!ticket) return null
    const base = price(ticket.station)
    const elapsed = Math.max(0, s.t - ticket.began)
    const fee = rent(elapsed, base)
    return {
      zone: ticket.station,
      at: ticket.began,
      elapsed,
      rate: base,
      fee,
      refund: deposit - fee,
      left: capacity - s.borrowedPower.spent / 1000,
      next: fee >= deposit ? null : ticket.began + (fee / base) * block,
      plugged: connected(s),
    }
  }
  function span(s, cell, watts, to, limit, setup) {
    const projected = { ...cell }
    const standby = s.phoneOff ? 0 : W.extra(s, 'screen') || 1
    let minutes = Power.minutes(cell, watts, to, limit)
    for (let i = 0; i < 4; i++) {
      projected.charge = cell.charge
      Power.idle(projected, (setup + minutes) * standby * 60)
      const next = Power.minutes(projected, watts, to, limit)
      if (next === minutes) break
      minutes = next
    }
    return { minutes, limited: projected.charge + limit < (projected.capacity * to) / 100 }
  }
  function short(s, a = 100, display = false) {
    const q = tariff(s)
    const percent = Number(a)
    const to = percent === 10 ? 100 : percent
    const setup = q.delay + first + last
    const dark = display && !W.power(s).usable
    const measure = (scan) => {
      const cell = { ...s.p }
      if (dark) cell.charge = Math.max(0, (cell.capacity * to) / 100 - capacity)
      else if (scan) Power.use(cell, Purse.scanCost(s), W.phoneTemp(s))
      const plan = dark
        ? { minutes: Power.minutes(cell, shared, to, capacity), limited: (cell.capacity * to) / 100 > capacity }
        : span(s, cell, shared, to, capacity, setup)
      const minutes = percent === 10 ? Math.min(10, plan.minutes) : plan.minutes
      const fee = rent(minutes * 60, q.rate) + q.extra
      return { minutes, fee, duration: setup + minutes, limited: plan.limited && percent !== 10 }
    }
    const cash = measure(false)
    const scan = !dark && Purse.chargeable(s) && Purse.paperPart(s, cash.fee * 100) < cash.fee * 100
    const plan = scan ? measure(true) : cash
    const issue = s.borrowedPower
      ? '先归还手上这台。'
      : reason(s) ||
        (![10, 80, 100].includes(percent) || (!dark && s.p.charge + 0.000003 >= (s.p.capacity * to) / 100)
          ? '已达到充电上限。'
          : s.t + plan.duration * 60 >= W.end
            ? '来不及在入春前还好。'
            : '')
    return { ...q, ...plan, dark, to, issue }
  }
  function own(s, key, a, display = false) {
    const house = key === 'house'
    const name = house ? '驻车电池' : '独立储能箱'
    const quantity = house ? CabinAir.reserve(s) : s.provisions?.cells || 0
    const percent = Number(a)
    const dark = display && !W.power(s).usable
    const cell = dark ? { ...s.p, charge: 0 } : s.p
    const { minutes } = span(s, cell, Power.ceiling, percent, Infinity, 0)
    const wattSeconds = Power.ceiling * minutes * 60
    const used = house ? wattSeconds : Math.ceil(wattSeconds / 3600)
    const cost = house ? Math.ceil(wattSeconds / 360) / 10 + ' Wh' : used + ' 格'
    const issue =
      reason(s) ||
      (connected(s)
        ? '先拔掉共享充电宝。'
        : Garage.model(s) === 'none'
          ? '车还在车行。'
          : !house && (key !== 'box' || !Provisions.has(s, 'd17'))
            ? '没有独立储能箱。'
            : ![80, 100].includes(percent) || !minutes
              ? '已达到充电上限。'
              : s.t + minutes * 60 >= W.end
                ? '入春前来不及。'
                : house && HousePower.issue(s, minutes)
                  ? HousePower.issue(s, minutes)
                  : quantity < used
                    ? name + '可用电量不足。'
                    : '')
    return { name, cost, used, minutes, issue, dark }
  }
  function fast(s, key, a, api) {
    api.assert(['house', 'box'].includes(key) && [80, 100, '80', '100'].includes(a), '请检查电源和充电线。')
    const q = own(s, key, a)
    api.assert(!q.issue, q.issue)
    if (key === 'house') api.assert(CabinAir.supply(s, q.used), '驻车电池无法供电。')
    else s.provisions.cells -= q.used
    api.advance(s, q.minutes)
    if (s.mode === 'end') return
    const added = reason(s) ? 0 : Power.transfer(s.p, Power.ceiling, q.minutes, Infinity, +a)
    api.note(
      s,
      q.name + ' · 快充',
      q.minutes + ' 分钟 · ' + q.cost + '。' + (added ? '充入 ' + Math.round(added) + ' mAh。' : '接口断开。')
    )
  }
  const quote = (s, a) => {
    if (a === 'return') {
      const v = status(s)
      return { duration: last, ...v, issue: !v ? '没有待还的充电宝。' : '' }
    }
    if (a !== 'take') return short(s, a)
    const q = tariff(s)
    const duration = first + q.delay
    const issue = s.borrowedPower
      ? '先归还手上这台。'
      : reason(s) || (s.t + (duration + last) * 60 > W.end ? '来不及在入春前还好。' : '')
    return { ...q, fee: deposit + q.extra, duration, issue }
  }
  function act(s, a, api) {
    api.assert(['80', '100', '10', 80, 100, 10, 'take', 'return'].includes(a), '没有这个租借时段。')
    const q = quote(s, a)
    api.assert(!q.issue, q.issue)
    if (a === 'return') {
      const ticket = receipt(s)
      const refund = q.refund * 100
      const notes = Math.min(refund, -(ticket.notes || 0))
      const channel = Purse.method(notes, refund)
      api.assert(
        Ledger.post(s.l, 'return/' + ticket.id, release, refund, s.t, notes, channel),
        '请核对取件小票。'
      )
      delete s.borrowedPower
      api.note(
        s,
        '归还成功',
        '借用 ' + Math.ceil(q.elapsed / 60) + ' 分钟 · 租金 ¥' + q.fee + ' · 退回 ¥' + q.refund + '。'
      )
      api.advance(s, last)
      return
    }
    if (a === 'take') {
      api.pay(s, hold, q.fee)
      const ticket = s.l.entries.at(-1)
      ticket.station = s.loc
      ticket.began = s.t + q.duration * 60
      api.advance(s, q.duration)
      if (s.mode === 'end') return
      const plugged = !reason(s) && s.p.charge < s.p.capacity
      s.borrowedPower = { source: ticket.id, spent: 0, plugged, started: false }
      api.note(
        s,
        '租借小票',
        W.clock(s.t) + ' 取走 · 每半小时 ¥' + q.rate + ' · ' + (plugged ? '充电灯亮了。' : '线收在侧边。')
      )
      return
    }
    api.pay(s, '共享充电宝 · 原地租用', q.fee)
    api.advance(s, q.delay + first)
    if (s.mode === 'end') return
    const dry = !reason(s)
    api.advance(s, q.minutes + last)
    if (s.mode === 'end') return
    if (dry && !reason(s)) Power.transfer(s.p, shared, q.minutes, capacity, q.to)
    const reading = W.power(s)
    api.note(
      s,
      '已归还充电宝',
      '原地租用 ' +
        q.minutes +
        ' 分钟 · ¥' +
        q.fee +
        '。' +
        (!dry || reason(s)
          ? '水滴灯亮了。'
          : reading.usable
            ? (reading.locked ? '电芯 ' + Math.round((100 * reading.charge) / reading.capacity) + '% · ' : '') +
              '可用 ' +
              reading.percent +
              '%。'
            : '屏幕没亮。')
    )
  }
  function plug(s, a, api) {
    const bank = s.borrowedPower
    const on = a === 'on'
    api.assert(bank && (a === 'off' || on) && bank.plugged !== on, '检查一下充电线。')
    if (on) {
      api.assert(!reason(s), reason(s))
      api.assert(s.p.charge < s.p.capacity, '已经充满了。')
      api.assert(bank.spent < capacity * 1000, '这台已经没电了。')
    }
    if (on) bank.plugged = true
    else disconnect(s)
    api.advance(s, 1)
  }
  function disconnect(s) {
    const bank = s.borrowedPower
    if (bank) {
      bank.plugged = false
      bank.started = false
    }
  }
  function live(s, seconds) {
    const bank = s.borrowedPower
    if (!bank?.plugged) return
    if (Moisture.canCharge(s)) {
      const amount = Power.transfer(
        s.p,
        shared,
        seconds / 60,
        (capacity * 1000 - bank.spent) / 1000,
        100,
        bank.started
      )
      if (amount > 0) {
        bank.started = true
        bank.spent = Math.min(capacity * 1000, bank.spent + Math.round(amount * 1000))
      }
    }
    check(s)
  }
  function check(s) {
    const bank = s.borrowedPower
    if (bank?.plugged && (!Moisture.canCharge(s) || bank.spent >= capacity * 1000 || s.p.charge >= s.p.capacity))
      disconnect(s)
  }
  function valid(s) {
    let ticket
    for (const e of s.l.entries) {
      if (e.label === hold) {
        if (
          ticket ||
          !/^pay[1-9]\d*$/.test(e.id) ||
          !whole(e.station, W.zones.length - 1) ||
          !whole(e.began, W.end) ||
          e.began < e.at + first * 60 ||
          (e.began - e.at) % 60 ||
          e.kind !== 'cash' ||
          !whole(-e.amount / 100 - deposit, 6) ||
          !whole(-e.notes, -e.amount) ||
          e.channel !== Purse.method(-e.notes, -e.amount)
        )
          return false
        ticket = e
      }
      if (refunded(e)) {
        if (
          !ticket ||
          e.id !== 'return/' + ticket.id ||
          e.at < ticket.began ||
          e.kind !== 'cash' ||
          e.amount !== 100 * (deposit - rent(e.at - ticket.began, price(ticket.station))) ||
          e.notes !== Math.min(e.amount, -ticket.notes) ||
          e.channel !== Purse.method(e.notes, e.amount)
        )
          return false
        ticket = null
      }
    }
    const b = s.borrowedPower
    if (!ticket) return b === undefined
    if (b === undefined) return s.mode === 'end' && s.t <= ticket.began
    return (
      s.mode !== 'office' &&
      b &&
      b.source === ticket.id &&
      ticket.began <= s.t &&
      Object.keys(b).length === 4 &&
      whole(b.spent, capacity * 1000) &&
      b.spent <= 300 * (s.t - ticket.began) &&
      typeof b.plugged === 'boolean' &&
      typeof b.started === 'boolean' &&
      (!b.plugged || b.spent < capacity * 1000) &&
      (!b.started || (b.plugged && b.spent > 0))
    )
  }
  globalThis.Charging = Object.freeze({
    shared,
    capacity,
    own,
    fast,
    rate,
    deposit,
    refunded,
    connected,
    quote,
    short,
    tariff,
    status,
    act,
    plug,
    live,
    check,
    disconnect,
    valid,
  })
})()

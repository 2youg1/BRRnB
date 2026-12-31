;(() => {
  'use strict'
  const { reject } = require('../src/rejection.ts')

  const int = (n, lo, hi) => Number.isSafeInteger(n) && lo <= n && n <= hi
  const guard = (ok, message = '枪表和这张联单对不上。') => {
    if (!ok) reject(message)
  }
  const volume = (n, v) => Number((n / 1000).toFixed(3)) + ' ' + v.unit
  const labels = { p92: '92 号', d0: '柴油', dc: '直流', ac: '交流' }
  const depots = ['东站', '山线', '南湾']
  const parcels = [
    ['猫爬架', '寄件人又在旁边写了个“猫不上”。'],
    ['折叠凳', '面单写着“久站专用”。'],
    ['一只左手套', '签收栏画了半颗心。'],
    ['红豆面包模具', '隔着纸板按了一下，硬的。'],
    ['保温杯盖', '杯身上个月就到了。'],
    ['自律闹钟', '在纸箱里喊了半个早班。'],
    ['塑料招财树', '写着“请勿浇水”。'],
    ['玻璃刮', '收件地址是洗车房的玻璃门。'],
  ]
  const money = (n) => '¥' + n
  const bill = (v, n, fee) =>
    (v.ev ? '临时补电' : '临时加油') + ' · ' + volume(n, v) + (fee ? ' · 路桥 ¥' + fee : '')
  const find = (s, id) => s.l.entries.findLast((e) => e.id === id)
  const paid = (row, name, amount) => row?.kind === 'cash' && row.label === name && row.amount === -100 * amount
  function paidTrip(s, id, route) {
    const e = route.energy
    const v = Energy.status(s)
    return paid(find(s, id), bill(v, e.add, e.toll), route.fee)
  }
  const coupon = (s, v) => !!s.pumpVoucher && s.pumpVoucher.ev === v.ev && s.pumpVoucher.at + 7 * W.D > s.t
  function begin(s, service, mode, api, to = s.loc, route = null) {
    const v = Energy.status(s)
    guard(v && !s.parking?.hold && !s.loaded && !s.journey && !s.forecourtShift, '车还没到站。')
    guard(service === 'fill' || mode === undefined || mode === '', '请核对补给联。')
    s.inside = null
    s.forecourtShift = {
      at: s.t,
      z: s.loc,
      service,
      mode: mode || '',
      raw: v.raw,
      redeem: service === 'shift' && coupon(s, v),
      to,
      route,
      steps: [],
    }
    api.note(
      s,
      '驶入补给站',
      route
        ? '往' + W.zones[to][0] + '，先补 ' + volume(route.energy.add, v) + '。'
        : '站员指了指地上的两条白线。'
    )
  }
  function trip(s, service, to, route, api) {
    const issue = CabinAir.driveIssue(s)
    guard(!issue, issue)
    const cost = service === 'load' ? s.job.cost : 0
    guard((route.fee + cost) * 100 <= s.l.cash, '出车费不够。补给站有按预算加注和分拣换油电的白班。')
    begin(s, service, '', api, to, route)
  }
  function station(s, p) {
    const { v, visit } = p
    const rand = WorldSeed.stream(s.seed, 'forecourt.bays', s.loc, W.day({ t: p.at }), visit)
    p.side = v.id.charCodeAt(v.id.length - 1) % 2 ? '右' : '左'
    const other = p.side === '左' ? '右' : '左'
    p.nozzle = v.ev ? 'dc' : 'p92'
    p.bays = [
      { ev: v.ev, side: p.side },
      { ev: v.ev, side: other },
      { ev: !v.ev, side: rand(2) ? '左' : '右' },
    ]
    p.guns = v.ev ? ['dc', 'ac', 'p92'] : ['p92', 'd0', 'dc']
    for (const a of [p.bays, p.guns]) {
      const k = rand(3)
      ;[a[0], a[k]] = [a[k], a[0]]
      if (rand(2)) [a[1], a[2]] = [a[2], a[1]]
    }
    p.first = p.amount
    const room = v.full - Math.min(v.floor, v.raw)
    p.end = Math.min(p.goal, p.amount + Math.min(v.limit, visit ? v.full - v.floor : room))
    p.lane = -1
    p.phase = 'yard'
    p.held = ''
    p.vented = false
    p.protect = 0
    p.serial = 100 + rand(890)
    p.shelf = rand(2)
    p.offset = -250 - rand(62)
    p.iced = v.temp <= -8 && v.warm < 0.25
    p.turn = p.side === '左' ? 'right' : 'left'
    p.misses = 0
    p.swaps = 0
  }
  function entrance(s) {
    const v = Energy.status(s)
    const p = { v, at: s.t, visit: 0, amount: 0, goal: Math.min(v.limit, v.full - v.raw) }
    station(s, p)
    return p
  }
  function fresh(s) {
    const o = s.forecourtShift
    const start = { ...s, t: o.at, forecourtShift: undefined, tank: s.tank && { ...s.tank, raw: o.raw } }
    const v = Energy.status(start)
    const { at, route, service, mode } = o
    const ticket = route?.energy
    const swap = service === 'shift'
    const heat = service === 'prime'
    const goal =
      ticket?.add ?? (swap ? Math.min(v.full - v.raw, v.ev ? 4400 : 1600) : Energy.offer(start, service, mode)?.n)
    guard(int(goal, 1, 120000))
    const fee = swap ? 0 : Energy.priceOf(v, goal)
    const p = {
      v,
      at,
      service,
      route,
      mode,
      heat,
      swap,
      goal,
      fee,
      toll: ticket?.toll || 0,
      need: goal,
      cap: 0,
      elapsed: 0,
      delay: 0,
      slow: 0,
      amount: 0,
      auth: false,
      stopped: false,
      withdraw: false,
      visit: 0,
      picked: 0,
      reply: '',
      sorted: [],
    }
    station(s, p)
    if (swap) {
      const rand = WorldSeed.stream(s.seed, 'forecourt.parcels', s.loc, at)
      const n = rand(parcels.length)
      for (let i = 0; i < 4; i++) {
        const [name, detail] = parcels[(n + i * 3) % parcels.length]
        p.sorted.push({ name, detail, bin: rand(3), code: 1000 + rand(9000) })
      }
      if (o.redeem) p.picked = 4
      else p.phase = 'sort'
    }
    return p
  }
  const actual = (p) => (p.swap ? 0 : Energy.priceOf(p.v, p.stopped && p.route ? amountInCar(p) : p.amount))
  const amountInCar = (p) => (p.heat ? 0 : Math.min(p.v.full - p.v.raw, p.amount))
  const full = (p) => p.amount === p.need
  const goodBay = (p, i) => p.bays[i]?.ev === p.v.ev && p.bays[i].side === p.side
  const slip = (p) => String(p.serial)
  const level = (p) =>
    p.heat
      ? p.v.raw
      : (p.visit ? p.v.floor : Math.min(p.v.raw, p.v.full - (p.end - p.first))) + p.amount - p.first
  const taper = (p) => !p.heat && level(p) >= Math.ceil(p.v.full * 0.8)
  function limit(p) {
    const { v } = p
    if (!v.ev) return p.vented ? 1 : 2
    const cold = (5 - v.temp) * (1 - 0.8 * v.warm)
    return Math.max(1, 3 - Math.max(v.grade, cold >= 28 ? 2 : cold >= 9 ? 1 : 0) - Number(taper(p)))
  }
  const pressure = (p, g) => (p.v.ev ? [0, 20, 40, 60][g] + ' A' : g === 1 ? '轻扣' : '压紧')
  function flow(p, gear, ticks) {
    guard(int(gear, 1, p.v.ev ? 3 : 2) && int(ticks, 1, 100))
    const { v, end, amount, first } = p
    const safe = limit(p)
    if (gear > safe) return { amount, trip: 'protect', slow: 0 }
    const proposed = Math.min(end, amount + Math.ceil(((end - first) * ticks) / 100))
    const edge = v.ev ? Math.ceil(v.full * 0.8) : Math.ceil(v.full * 0.965)
    const crossing =
      !p.heat && (v.ev ? gear > 1 : gear === 2) && level(p) < edge && level(p) + proposed - amount > edge
    const n = crossing ? amount + edge - level(p) : proposed
    const slow = !v.ev && level(p) >= Math.ceil(v.full * 0.89) ? 0 : (n - amount) * (safe / gear - 1)
    return { amount: n, trip: crossing ? (v.ev ? 'taper' : 'foam') : '', slow }
  }
  function duration(p, n) {
    if (p.swap) return 0
    if (p.heat) return Math.ceil(((6 + Math.round(Math.max(0, Math.min(1, -p.v.temp / 44)) * 16)) * n) / p.need)
    return Energy.fillTime(p.v, n, 0)
  }
  function change(s, p, key, value) {
    guard(typeof key === 'string' && typeof value === 'string' && value.length < 96)
    if (key === 'flow' && value.includes(',')) {
      const parts = value.split(',')
      guard(!p.v.ev && parts.length <= 14 && parts.reduce((n, v) => n + Number(v.split('.')[1]), 0) <= 100)
      return parts.reduce((min, v) => min + change(s, p, key, v), 0)
    }
    const at = (phase) => p.phase === phase
    const { v } = p
    const bare = !value
    const i = /^[0-9]$/.test(value) ? +value : -1
    let span = 0
    p.reply = ''
    if (
      key === 'cancel' &&
      bare &&
      !p.auth &&
      !p.withdraw &&
      ['rack', 'aim', 'latch', 'terminal'].includes(p.phase)
    ) {
      p.withdraw = true
      p.stopped = true
      p.phase = at('terminal') || at('latch') ? 'unlock' : at('aim') ? 'hang' : 'close'
      p.reply = '联单已撤销。枪挂好，盖板扣上再走。'
    } else if (key === 'sort' && at('sort') && int(i, 0, 2)) {
      const box = p.sorted[p.picked]
      guard(i === box.bin, '面单写着' + depots[box.bin] + '。这辆推车只走' + depots[i] + '线。')
      p.reply = box.detail
      p.picked++
      if (p.picked === 4) p.phase = 'yard'
      span = 20
    } else if (key === 'bay' && at('yard') && int(i, 0, 2)) {
      p.lane = i
      if (goodBay(p, i)) {
        p.phase = 'align'
        p.reply = '把车侧小方盖挪到黄线里，枪才够长。'
      } else {
        p.phase = 'wrong'
        p.reply =
          p.bays[i].ev !== v.ev ? '机身上的标志不对，得换一排。' : '软管横不过车顶，接口在车身' + p.side + '侧。'
      }
    } else if (key === 'roll' && at('align') && /^-?[1-9]\d{0,2}$/.test(value)) {
      const distance = +value
      const before = p.offset
      guard(int(distance, -640, 640))
      p.offset = Math.max(-320, Math.min(280, before + distance))
      guard(p.offset !== before, '车轮抵住地锁了，往另一边挪。')
      if (Math.abs(p.offset) <= 31) {
        p.offset = 0
        p.phase = p.iced ? 'frozen' : 'flap'
        p.reply = p.iced ? '雪水把盖板封住了。用手套沿边擦开。' : '盖板正对黄线。熄火，拉手刹。'
      } else if (before * p.offset < 0) {
        span = 1
        p.misses++
        p.reply = '过线了。值班员又去换了一次移车板，多用一分钟。'
      } else p.reply = p.offset > 0 ? '向左退一小段。' : '还差一截，再向右靠。'
    } else if (key === 'wipe' && at('frozen')) {
      guard(value === p.turn, '顺着结霜的边沿往外擦，别往缝里塞雪。')
      p.phase = 'flap'
      p.iced = false
      p.reply = '手套刮出一撮雪，盖边露出来了。'
    } else if (key === 'back' && at('wrong') && bare) {
      p.phase = 'yard'
      p.lane = -1
      span = 2
      p.reply = '站员推着移车板，重新对线。多用两分钟。'
    } else if (key === 'open' && at('flap') && bare) {
      p.phase = 'rack'
      p.reply = '盖背贴着「' + labels[p.nozzle] + '」。'
    } else if (['pick', 'connect'].includes(key) && at('rack') && p.guns.includes(value)) {
      p.phase = 'aim'
      p.held = value
      if (key === 'connect') return change(s, p, 'insert', '')
    } else if (key === 'replace' && at('aim') && bare) {
      p.phase = 'rack'
      p.held = ''
      p.swaps++
    } else if (key === 'insert' && at('aim') && bare) {
      guard(p.held === p.nozzle, '枪口抵住了卡槽。盖背写的是' + labels[p.nozzle] + '，先把这把挂回去。')
      p.phase = v.ev ? 'latch' : 'terminal'
      p.reply = v.ev ? '枪头入槽。对准青色记号转动锁环。' : '枪管插到底，机上的数字归零。'
    } else if (key === 'latch' && at('latch')) {
      guard(value === p.turn, '反了，锁环碰到止挡。对着发光一侧转。')
      p.phase = 'terminal'
      p.reply = '锁舌咔嗒一响。可以刷卡了。'
    } else if (key === 'hold' && at('terminal') && !p.auth && /^(0|[1-9]\d{0,3})$/.test(value)) {
      const cap = +value
      if (p.swap || p.route || p.heat) guard(cap === p.fee, '联单金额不符。')
      else guard(int(cap, 1, Math.ceil(p.fee / 10) * 10), '请核对预授权金额。')
      p.cap = cap
      if (cap < p.fee) p.goal = p.end = Math.min(p.goal, Math.floor((cap * 100000) / Math.round(v.price * 100)))
      p.authorizedAt = p.at + p.elapsed * 60
      p.auth = true
      p.phase = 'flow'
      span = p.swap ? 0 : 6 + v.queue
      p.reply = p.swap ? '抵工券打了个圆孔。' : '额度锁好，按表实收。'
    } else if (key === 'seal' && at('terminal') && p.auth && p.visit && bare) {
      p.phase = 'flow'
      span = 6 + v.queue
      p.reply = '联供单还在，本站的表从零开始。'
    } else if (key === 'flow' && at('flow') && /^\d\.[1-9]\d{0,2}$/.test(value)) {
      const [gear, ticks] = value.split('.').map(Number)
      const r = flow(p, gear, ticks)
      guard(
        r.trip !== 'protect' || p.protect !== gear,
        v.ev ? '还在限流，先把电流拨低。' : '油沫没散，轻扣扳机。'
      )
      const old = p.amount
      const slower = () => Math.ceil(p.slow / (v.ev ? 420 : 9600))
      const before = slower()
      p.slow += r.slow
      span = duration(p, r.amount) - duration(p, old) + (p.swap ? 0 : slower() - before)
      p.amount = r.amount
      p.reply =
        r.trip === 'foam'
          ? '咔！油沫碰到感应口，枪提早跳了。'
          : r.trip === 'taper'
            ? '风扇慢了，桩屏换了限流值。'
            : r.trip === 'protect'
              ? v.ev
                ? '过流，继电器断开。'
                : '流量太大，枪又跳了。'
              : v.ev
                ? '松开送电键，电表停了。'
                : '扳机回弹，表轮停住了。'
      if (r.trip === 'protect' || r.trip === 'foam') {
        p.protect = gear
        p.vented = true
        p.phase = 'trip'
      }
      if (p.amount === p.end) {
        p.phase = 'slip'
        p.reply = v.ev ? '咔嗒。电流降到零，出票口响了。' : '咔哒！枪跳了，扳机弹回食指。'
      }
    } else if (key === 'reset' && at('trip') && bare) {
      span = p.swap ? 0 : 1
      p.phase = 'flow'
      p.reply = v.ev ? '继电器复位了。看一眼桩上的限流。' : '通气孔露出来了。收着点劲。'
    } else if (key === 'stop' && (at('flow') || at('trip')) && !p.swap && bare) {
      p.stopped = true
      p.phase = 'slip'
      p.reply = '手动停机。收银机吐出一小段纸。'
    } else if (key === 'read' && at('slip')) {
      guard(value === slip(p), '这张是隔壁车位的。看一下机身号和实收栏。')
      p.phase = 'unlock'
      p.reply = v.ev ? '电流归零，解锁灯亮了。' : '小票卷进了口袋。'
    } else if (key === 'unplug' && at('unlock') && bare) {
      p.phase = 'hang'
      p.reply = v.ev ? '压下解锁片，拔出枪头。' : '枪口朝上，余油落回管里。'
    } else if (key === 'hang' && at('hang')) {
      guard(value === p.held, '托架的形状不对。原位标着' + labels[p.held] + '。')
      p.phase = 'close'
      p.held = ''
    } else if (key === 'close' && at('close') && bare) {
      if (!p.stopped && p.amount < p.goal) {
        p.visit++
        station(s, p)
        p.reply = '本枪归位。联供单还有一站，车位重新编号。'
      } else {
        p.phase = 'exit'
        p.reply = '盖板扣上了。站员把路锥往里挪了一点。'
      }
    } else guard(false, '先看一下手里的枪和机上的指示。')
    p.elapsed += span
    return span
  }
  function board(s) {
    const p = fresh(s)
    const steps = s.forecourtShift.steps
    guard(Array.isArray(steps) && steps.length <= 4096)
    for (const row of steps) {
      guard(Array.isArray(row) && row.length === 2)
      const old = p.amount
      const begin = p.at + p.elapsed * 60
      const seconds = change(s, p, ...row) * 60
      if (s.refueling && p.amount > old && seconds && s.t < begin + seconds)
        p.amount = old + Math.floor(((p.amount - old) * Math.max(0, s.t - begin)) / seconds)
    }
    return p
  }
  const name = (p) =>
    p.route
      ? bill(p.v, p.need, p.toll)
      : (p.heat ? '接桩预热' : p.v.ev ? '快充' : '加油') + ' · 预授权 ' + money(p.cap)
  const loadCharge = (s) => '垫付 · ' + s.job.name
  function issue(s, p) {
    if (p.auth) return ''
    if (p.service === 'load') return W.jobIssue(s, s.job)
    if (p.service === 'freight') {
      const { reason, q } = Vendor.offer(s, 'freight')
      return reason || (q.to !== s.forecourtShift.to || p.route.fee !== q.fuel ? '平台已换单。' : '')
    }
    return ''
  }
  function authorize(s, p, api) {
    const o = s.forecourtShift
    if (p.swap) return
    if (p.service === 'freight') o.booking = Vendor.bookTruck(s, p.route, api)
    if (p.service === 'load') {
      api.confirmJob(s.job)
      Supply.dispatch(s, s.job)
      if (s.job.cost) {
        api.pay(s, loadCharge(s), s.job.cost)
        o.loadPay = s.l.entries.at(-1).id
      }
    }
    api.pay(s, name(p), p.cap + p.toll)
    o.txn = s.l.entries.at(-1).id
  }
  function refund(s, id, cents, api) {
    if (!cents) return
    const entry = find(s, id)
    const notes = -(entry?.notes || 0)
    const paper = s.tender === 'paper' ? Math.max(0, cents + entry.amount + notes) : Math.min(cents, notes)
    guard(
      entry &&
        cents > 0 &&
        cents <= -entry.amount &&
        api.L.post(s.l, 'release/' + id, '补给站 · 原路退回', cents, s.t, paper, Purse.method(paper, cents)),
      '原单尚未核清。'
    )
  }
  function receipt(p, depart) {
    const n = depart || !p.route ? p.amount : amountInCar(p)
    const charged = Energy.priceOf(p.v, n)
    const left = p.cap - charged + (depart ? 0 : p.toll)
    return { n, charged, left }
  }
  function refundable(s) {
    const o = s.forecourtShift
    if (!o?.txn) return 0
    const p = board(s)
    if (o.interrupted !== undefined) p.amount = o.interrupted
    return 100 * (receipt(p, false).left + (o.loadPay ? s.job.cost : 0) + (o.booking?.q.base || 0))
  }
  function release(s, p, api, depart) {
    const o = s.forecourtShift
    if (!p.auth || p.swap) return
    const { n, charged, left } = receipt(p, depart)
    refund(s, o.txn, 100 * left, api)
    if (!depart && p.service === 'load') {
      Supply.putBack(s, s.job)
      if (o.loadPay) refund(s, o.loadPay, 100 * s.job.cost, api)
      if (s.job.deadline <= s.t) {
        api.note(s, '留单到期', s.job.name + ' · 货主已另找司机。')
        s.job = null
      }
    }
    if (!depart && o.booking) refund(s, o.booking.txn, 100 * o.booking.q.base, api)
    if (charged && !depart) Parking.pass(s, '补给站', charged)
    api.note(
      s,
      '补给站小票',
      volume(n, p.v) +
        '，实收 ' +
        money(charged) +
        '。' +
        (left ? '解冻 ' + money(left) + '。' : '') +
        (depart && p.toll ? '另付路桥 ' + money(p.toll) + '。' : '')
    )
  }
  function cleared(s, route) {
    const o = s.forecourtShift
    if (!o || o.route !== route || !paidTrip(s, o.txn, route)) return false
    const p = board(s)
    return p.phase === 'exit' && full(p) && s.tank.raw === o.raw + amountInCar(p)
  }
  function tick(s, p, min, api, work, charging = false) {
    if (!min) return min
    const before = s.t
    s.refueling = true
    if (charging) s.warming = 'lobby'
    try {
      if (work) {
        s.labor = 'outside'
        Physiology.lift(s, 1)
        api.timed(s, 'workMinutes', min)
      } else if (p.service === 'travel') api.timed(s, 'travelMinutes', min)
      else if (p.auth && p.route) api.timed(s, 'workMinutes', min)
      else api.advance(s, min)
    } finally {
      delete s.refueling
      if (charging) delete s.warming
      delete s.labor
    }
    if (work) s.effort = (s.effort || 0) + (s.t - before) / 60
    return (s.t - before) / 60
  }
  function exit(s, p, api, depart) {
    const o = s.forecourtShift
    const launch = depart && p.route && full(p)
    release(s, p, api, launch)
    if (launch) {
      if (o.service === 'travel') return Journey.act(s, 'travel', o.to, api)
      if (o.service === 'load') return api.loadTruck(s, o.route, api)
      return Vendor.collectTruck(s, api)
    }
    delete s.forecourtShift
    if ((p.heat || (p.swap && p.v.ev)) && full(p)) {
      Energy.write(s).prime = s.t + 90 * 60
      api.note(s, '接桩预热', '保温到 ' + W.clock(s.tank.prime) + '，第一次发车后断开。')
    }
    if (p.swap && full(p)) {
      delete s.pumpVoucher
      api.note(s, '分拣抵工', '四车包裹交清。换到 ' + volume(p.amount, p.v) + '。')
    }
    if (p.route) api.note(s, '留在站内', '行程未发车。路桥和货单垫款原路退回。')
  }
  function interrupt(s, api) {
    const p = board(s)
    const last = s.forecourtShift.interrupted
    if (last !== undefined) p.amount = last
    release(s, p, api, false)
    delete s.forecourtShift
  }
  function withdraw(s, p, api) {
    delete s.forecourtShift
    if (s.job && s.job.deadline <= s.t) api.advance(s, 0)
    api.note(
      s,
      '退出车道',
      p.swap
        ? p.picked === 4
          ? '抵工券已收好，到 ' + W.when(s.pumpShift + 7 * W.D) + ' 前可接枪。'
          : '这筐还没交清。'
        : '还没预授权，没扣款。'
    )
  }
  function act(s, key, value = '', api) {
    const o = s.forecourtShift
    guard(o && typeof key === 'string' && typeof value === 'string', '补给站还没开单。')
    const p = board(s)
    if (
      key === 'cancel' &&
      !value &&
      !p.auth &&
      !p.withdraw &&
      !['rack', 'aim', 'latch', 'terminal'].includes(p.phase)
    )
      return withdraw(s, p, api)
    if ((key === 'park' || key === 'leave') && !value && p.phase === 'exit')
      return exit(s, p, api, key === 'leave')
    if (p.auth && p.phase === 'yard' && key === 'park' && !value) return exit(s, p, api, false)
    if (key === 'sort') {
      guard(!Metabolism.locked(s) && !Frost.impaired(s), '先到值班室缓一缓。')
      guard(W.temperature(s) > -40, '外头降到零下四十度了，货台停工。')
    }
    if (key === 'hold' && p.phase === 'terminal') {
      const reason = issue(s, p)
      guard(!reason, reason)
    }
    const old = p.amount
    const min = change(s, p, key, value)
    if (p.withdraw && key === 'close') return withdraw(s, p, api)
    if (o.steps.length >= 3000)
      guard(
        !['wrong', 'trip'].includes(p.phase) &&
          !(key === 'roll' && p.phase === 'align') &&
          !(key === 'replace') &&
          !(key === 'pick' && p.held !== p.nozzle),
        '这一联快记满了。对好黄线，照盖背标号接枪，按机上限流慢慢收尾。'
      )
    if (key === 'hold') authorize(s, p, api)
    o.steps.push([key, value])
    const elapsed = tick(s, p, min, api, key === 'sort', p.v.ev && p.amount > old)
    if (p.amount > old) {
      if (elapsed < min) {
        p.amount = old + Math.floor(((p.amount - old) * elapsed) / min)
        o.interrupted = p.amount
      }
      if (!p.heat) Energy.write(s).raw = o.raw + amountInCar(p)
    }
    if (key === 'sort' && p.picked === 4 && s.mode === 'city') {
      s.pumpShift = s.t
      s.pumpVoucher = { at: s.t, ev: p.v.ev }
      api.note(s, '四枚分拣章', '抵工券七日内有效。')
    }
    if (key === 'hold' || key === 'sort') api.note(s, key === 'sort' ? '站内分拣' : '补给站', p.reply)
  }
  function valid(s) {
    const o = s.forecourtShift
    const voucher = s.pumpVoucher
    if (
      voucher !== undefined &&
      (!voucher ||
        voucher.at !== s.pumpShift ||
        typeof voucher.ev !== 'boolean' ||
        !s.history.some((e) => e.at === voucher.at && e.title === '四枚分拣章'))
    )
      return false
    if (o === undefined) return true
    try {
      guard(
        o &&
          s.mode === 'city' &&
          s.loc === o.z &&
          !s.parking?.hold &&
          !s.inside &&
          !s.loaded &&
          !s.shift &&
          !s.cooking &&
          !s.vendor?.shift &&
          !s.journey &&
          !s.bench
      )
      guard(int(o.at, 0, s.t) && int(o.to, 0, W.zones.length - 1) && o.interrupted === undefined)
      const p = board(s)
      guard(
        s.t === o.at + p.elapsed * 60 &&
          int(o.raw, 0, p.v.full) &&
          Energy.status(s).raw === o.raw + amountInCar(p)
      )
      guard(o.service === 'fill' ? ['small', 'full', 'meter'].includes(o.mode) : o.mode === '')
      guard(typeof o.redeem === 'boolean' && (!o.redeem || (p.swap && coupon({ ...s, t: o.at }, p.v))))
      if (o.route) {
        guard(['travel', 'load', 'freight'].includes(o.service) && o.z !== o.to)
        const r = o.route
        const start = { ...s, t: o.at, tank: s.tank && { ...s.tank, raw: o.raw } }
        const base = W.road(start, o.z, o.to, o.service !== 'travel')
        guard(
          base.km === r.km &&
            r.energy.add > 0 &&
            r.fee === base.fee &&
            int(r.min, r.energy.delay + 1, 1440) &&
            r.via === base.via &&
            r.bridge === base.bridge
        )
        guard(JSON.stringify(base) === JSON.stringify(r))
        if (o.service === 'load')
          guard(
            s.job?.count &&
              s.job.from === o.z &&
              s.job.to === o.to &&
              !s.job.route &&
              (p.authorizedAt ?? o.at) < s.job.deadline
          )
        if (o.service === 'freight') guard(!s.job && s.vendor?.cards?.freight)
      } else guard(['fill', 'shift', 'prime'].includes(o.service) && o.z === o.to)
      if (p.swap) {
        if (!o.redeem) {
          guard(W.minute({ t: o.at }) >= 360 && W.minute({ t: o.at }) <= 1180 && p.v.temp > -40 && p.v.range < 8)
          guard(p.picked === 4 ? voucher?.at === o.at + 4800 : (s.pumpShift ?? -7 * W.D) + 7 * W.D <= o.at)
        }
      }
      if (p.auth && !p.swap) {
        const e = find(s, o.txn)
        guard(e?.at === p.authorizedAt && paid(e, name(p), p.cap + p.toll) && !find(s, 'release/' + o.txn))
      } else guard(o.txn === undefined)
      if (o.service === 'load' && p.auth && s.job.cost)
        guard(
          find(s, o.loadPay)?.at === p.authorizedAt &&
            paid(find(s, o.loadPay), loadCharge(s), s.job.cost) &&
            !find(s, 'release/' + o.loadPay)
        )
      else guard(o.loadPay === undefined)
      if (o.service === 'freight' && p.auth) {
        const { q, txn } = o.booking
        guard(
          q.fuel === o.route.fee &&
            q.to === o.to &&
            q.z === o.z &&
            q.at === p.authorizedAt &&
            !find(s, 'release/' + txn)
        )
      } else guard(o.booking === undefined)
      return true
    } catch {
      return false
    }
  }
  globalThis.Forecourt = Object.freeze({
    begin,
    entrance,
    coupon,
    trip,
    board,
    issue,
    actual,
    volume,
    goodBay,
    depots,
    labels,
    pressure,
    limit,
    level,
    flow,
    valid,
    act,
    paidTrip,
    refundable,
    cleared,
    interrupt,
  })
})()

;(() => {
  'use strict'
  const service = (p) => p.plan === 'cell' || p.plan === 'port'
  const stay = (p) => ['10', '80', '100'].includes(p.plan)
  const sealed = (p) => !!p.bill && p.phase !== 'done'
  const hash = (s, at, zone) => WorldSeed.at(s.seed, at + zone * 107, 'mobile.cabinet', zone)
  const serial = (s, at, zone) => 100 + (hash(s, at, zone) % 900)
  const ticket = (s) => s.l.entries.findLast((e) => e.id === s.borrowedPower?.source)
  const borrowed = (s, e = ticket(s)) => e && serial(s, e.at, e.station)
  function unit(s, p = s.mobileShift) {
    if (p.plan !== 'return') return serial(s, p.at, p.zone)
    if (p.phase !== 'done') return borrowed(s)
    return borrowed(
      s,
      s.l.entries.findLast((e) => 'return/' + e.id === p.bill.id)
    )
  }
  function rack(s, p = s.mobileShift) {
    const n = hash(s, p.at, p.zone)
    const id = unit(s, p)
    const offset = n % 6
    const dir = n & 64 ? 1 : -1
    const ids = ['out', 'busy', 'ready', 'jam', 'empty', 'low']
    return Array.from({ length: 6 }, (_, i) => {
      const j = (6 + dir * (i - offset)) % 6
      let kind = ids[j]
      if (kind === 'out' && p.plan === 'return') kind = 'empty'
      if (kind === 'out' && p.plan === 'boost') kind = 'ready'
      if (kind === 'out' && p.phase !== 'rack') kind = 'empty'
      if (p.slot === i) kind = p.phase === 'done' ? 'in' : 'half'
      const number = p.slot === i ? id : 100 + ((id - 100 + j * (1 + ((n >>> 14) % 84))) % 900)
      return { kind, number }
    })
  }
  const fixture = (s, p = s.mobileShift) => {
    const n = hash(s, p.at, p.zone)
    const side = (n >>> 9) & 1 ? '左' : '右'
    const part = (n >>> 6) % 3
    const tips = ['圆口', '扁口', '断线']
    const cable = (n >>> 3) % (service(p) ? 3 : 2)
    return {
      cable,
      part,
      side,
      leads: service(p)
        ? [0, 1, 2].map((i) => tips[(i + 3 - cable) % 3])
        : cable
          ? ['扁口', '圆口']
          : ['圆口', '扁口'],
      pieces: [0, 1, 2].map((i) => {
        const j = (i + 3 - part) % 3
        const notch = j === 1 ? (side === '左' ? '右' : '左') : side
        return p.plan === 'port'
          ? { notch, size: j === 2 ? '扁口' : '圆口' }
          : { notch, size: j === 2 ? '3200' : '5000' }
      }),
    }
  }
  function quote(s, p = s.mobileShift, display = false) {
    if (service(p)) {
      const cell = p.plan === 'cell'
      const issue = !W.service(s, 3, 9, 20)
        ? '卷帘门落下了。早九点开门。'
        : cell
          ? Charging.connected(s)
            ? '先拔掉共享充电宝。'
            : ''
          : !s.cabin?.fault
            ? '接口自检正常，不收检修费。'
            : s.parking?.hold
              ? '车还在停车场，先回去补缴取车。'
              : s.loaded
                ? '先卸下车里的货。'
                : ''
      return { fee: cell ? 499 : 28, duration: cell ? 90 : 25, issue }
    }
    if (p.plan === 'boost') return { fee: 3, duration: 15, minutes: 15, issue: Purse.chargeIssue(s, false) }
    return stay(p) && display ? Charging.short(s, p.plan, true) : Charging.quote(s, p.plan)
  }
  function begin(s, plan, api) {
    if (plan === 'street') plan = s.borrowedPower ? 'return' : '10'
    if (plan === 'shop') plan = s.cabin?.fault ? 'port' : 'cell'
    const p = { plan, at: s.t, zone: s.loc, phase: 'rack', slot: -1 }
    if (service(p)) {
      api.assert(W.service(s, 3, 9, 20), '新湾数码早九点开门，晚八点打烊。')
      p.phase = 'intake'
    } else if (plan === 'return') {
      api.assert(s.borrowedPower, '没有待还的充电宝。')
      p.phase = Charging.connected(s) ? 'reel' : 'guide'
    } else if (plan === 'boost') {
      api.assert(!Charging.connected(s), '先拔掉共享充电宝。')
      p.phase = 'wire'
    } else {
      api.assert(plan === 'take' || stay(p), '没有这个租借时段。')
      api.assert(!s.borrowedPower, '先归还手上这台。')
    }
    s.mobileShift = p
  }
  function mark(s, p, minutes = 0, setup = 0) {
    p.bill = { id: s.l.entries.at(-1).id, minutes, setup, dry: Moisture.canCharge(s) }
  }
  function payment(s, p, amount, api) {
    const q = quote(s, p)
    api.assert(!q.issue, q.issue)
    api.assert(amount === String(q.fee), '收款屏上的金额变了，请核对。')
    if (p.plan === 'take') {
      Charging.act(s, 'take', api)
      if (s.mode === 'city') {
        p.phase = 'done'
        p.bill = { id: s.borrowedPower.source, minutes: 0, setup: 0, dry: Moisture.canCharge(s) }
      }
      return
    }
    if (p.plan === 'boost') Purse.card(s, api)
    else api.pay(s, '共享充电宝 · 原地租用', q.fee)
    const setup = p.plan === 'boost' ? 0 : q.delay + Charging.first
    if (stay(p)) s.l.entries.at(-1).topUp = { plan: p.plan, extra: q.extra, minutes: q.minutes, setup }
    mark(s, p, q.minutes, setup)
    if (setup) api.advance(s, setup)
    p.bill.dry = Moisture.canCharge(s)
    p.phase = 'timing'
  }
  function shop(s, p, a, b, api) {
    const { assert, advance } = api
    const cell = p.plan === 'cell'
    if (p.phase === 'intake' && a === 'hand') {
      assert(!Charging.connected(s), '还接着共享宝。先把线拔了。')
      p.phase = 'bench'
      return
    }
    if (p.phase === 'read' && a === 'order') {
      assert(p.plan !== b && service({ plan: b }), '先核对项目。')
      p.plan = b
      return
    }
    if (p.phase === 'read' && a === 'sign') {
      const q = quote(s, p)
      assert(!q.issue, q.issue)
      assert(b === p.plan + '-' + q.fee, '工单对不上，看看项目和金额。')
      if (cell) api.counter(s, '更换电池', q.fee)
      else api.pay(s, '新湾数码检修', q.fee)
      mark(s, p)
      advance(s, cell ? 25 : 8)
      p.phase = 'open'
      return
    }
    if (p.phase === 'open' && a === 'recover') {
      p.phase = 'fit'
      return
    }
    if (p.phase === 'fit' && a === 'part') {
      const f = fixture(s)
      const item = f.pieces[api.index(b)]
      assert(item && item.notch === f.side, '金触点在另一头，合不上。')
      assert(
        item.size === (cell ? '5000' : '圆口'),
        cell ? '这是小容量样件，和单子不符。' : '扁口样件套不上圆口。'
      )
      advance(s, cell ? 45 : 12)
      p.phase = 'verify'
      return
    }
    if ((p.phase === 'bench' || p.phase === 'verify') && a === 'probe') {
      const tip = fixture(s).leads[api.index(b)]
      assert(tip !== '断线', '红胶带底下露了铜丝。换根线试。')
      assert(tip === '圆口', '扁插头卡在外壳上了。')
      if (p.phase === 'bench') p.phase = 'read'
      else {
        advance(s, cell ? 20 : 5)
        if (s.mode !== 'city') return
        if (cell) {
          Power.replace(s.p)
          s.warmUntil = s.t + W.H
          api.note(s, '维修凭证', '新电池已装好。额定容量 5000 mAh。')
        } else {
          Moisture.dryPort(s.cabin)
          api.note(s, '新湾数码检修', '柜台递来一张自检回单。充电口恢复正常。')
        }
        p.phase = 'done'
      }
      return
    }
    assert(false, '先看看台上的手机。')
  }
  function act(s, a, b, api) {
    const p = s.mobileShift
    const { assert, index } = api
    if (!p) {
      assert(a === 'door', '先到柜台。')
      return begin(s, b, api)
    }
    if (a === 'leave') {
      assert(!sealed(p), service(p) ? '手机还拆着。' : '先收好充电线，还回这台。')
      delete s.mobileShift
      return
    }
    assert(p.phase !== 'done', '回单已经打出来了。')
    if (!p.bill && a === 'warm') {
      assert(!s.bench && !s.shift && !Charging.connected(s) && !s.borrowedPower, '先收好手里的东西。')
      api.warm(s)
      if (s.mode === 'city') {
        if (service(p) && !W.service(s, 3, 9, 20)) delete s.mobileShift
        else begin(s, service(p) ? 'shop' : 'street', api)
      }
      return
    }
    if (a === 'unplug' && p.phase === 'intake') {
      Charging.plug(s, 'off', api)
      if (s.mode === 'city') {
        if (W.service(s, 3, 9, 20)) begin(s, 'shop', api)
        else delete s.mobileShift
      }
      return
    }
    if (service(p)) return shop(s, p, a, b, api)
    if (!p.bill && a === 'dial') {
      assert(
        !s.bench && !s.shift && !s.borrowedPower && (stay({ plan: b }) || b === 'take' || b === 'boost'),
        '先还手上这台。'
      )
      const wired = ['offer', 'wire'].includes(p.phase) && p.plan !== 'boost' && b !== 'boost'
      const phase = p.phase
      begin(s, b, api)
      if (wired) s.mobileShift.phase = phase
      return
    }
    if (p.phase === 'rack' && a === 'pull') {
      const slot = rack(s)[index(b)]
      assert(
        slot?.kind === 'out',
        slot?.kind === 'jam'
          ? '空槽里的簧片歪了。'
          : slot?.kind === 'low'
            ? '还没充好。'
            : '这格没解锁，再对一次尾号。'
      )
      p.phase = 'wire'
      return
    }
    if (p.phase === 'wire' && a === 'wire') {
      assert(index(b) === fixture(s).cable, '口子太窄。试试另一根圆头线。')
      assert(Moisture.canCharge(s), '水滴灯亮着，先晾干或送检。')
      p.phase = 'offer'
      return
    }
    if (p.phase === 'offer' && a === 'loosen') {
      p.phase = 'wire'
      return
    }
    if (p.phase === 'offer' && a === 'pay') return payment(s, p, b, api)
    if (p.phase === 'timing' && a === 'stop') {
      const n = index(b)
      assert(n >= 0 && n <= p.bill.minutes, '超出本次租时。')
      p.bill.minutes = n
      if (p.plan === 'boost') {
        Purse.supply(s, false, n, api)
        p.phase = 'done'
      } else {
        api.advance(s, n)
        p.bill.dry = p.bill.dry && Moisture.canCharge(s)
        p.phase = 'guide'
      }
      return
    }
    if (p.phase === 'reel' && a === 'reel') {
      p.phase = 'guide'
      return
    }
    if (p.phase === 'guide' && a === 'slot') {
      const slot = rack(s)[index(b)]
      assert(
        slot?.kind === 'empty',
        slot?.kind === 'jam' ? '弹片歪了，槽口上贴着检修条。' : '绿灯底下还有一台，推不进去。'
      )
      p.slot = index(b)
      p.phase = 'seat'
      return
    }
    if (p.phase === 'seat' && a === 'back') {
      p.slot = -1
      p.phase = 'guide'
      return
    }
    if (p.phase === 'seat' && a === 'seat' && index(b) === p.slot) {
      if (p.plan === 'return') {
        const id = 'return/' + s.borrowedPower.source
        Charging.act(s, 'return', api)
        p.bill = { id, minutes: 0, setup: 0, dry: Moisture.canCharge(s) }
      } else
        Charging.finish(s, p.bill.minutes, p.plan === '80' ? 80 : 100, -entry(s, p).amount / 100, p.bill.dry, api)
      p.phase = 'done'
      return
    }
    assert(false, '线和槽位对不上。')
  }
  const entry = (s, p = s.mobileShift) => s.l.entries.findLast((e) => e.id === p.bill.id)
  function valid(s) {
    const p = s.mobileShift
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.journey ||
      s.vendor?.shift ||
      p.zone !== s.loc ||
      !Number.isSafeInteger(p.at) ||
      p.at < 0 ||
      p.at > s.t ||
      s.prologue ||
      Driving.active(s) ||
      ((s.shift || s.bench) && p.plan !== 'boost')
    )
      return false
    const { phase, plan, slot, bill, at } = p
    const cell = plan === 'cell'
    const shop = service(p)
    const phases = shop
      ? ['intake', 'bench', 'read', 'open', 'fit', 'verify']
      : plan === 'return'
        ? ['reel', 'guide', 'seat']
        : plan === 'boost'
          ? ['wire', 'offer', 'timing']
          : plan === 'take'
            ? ['rack', 'wire', 'offer']
            : stay(p)
              ? ['rack', 'wire', 'offer', 'timing', 'guide', 'seat']
              : []
    if (
      !phases.length ||
      (phase !== 'done' && !phases.includes(phase)) ||
      (shop && !W.service({ ...s, t: at }, 3, 9, 20))
    )
      return false
    if (
      plan === 'return'
        ? Boolean(s.borrowedPower) === (phase === 'done')
        : !shop && plan !== 'boost' && Boolean(s.borrowedPower) !== (plan === 'take' && phase === 'done')
    )
      return false
    if (slot !== -1) {
      if (
        !Number.isInteger(slot) ||
        !['seat', 'done'].includes(phase) ||
        !(stay(p) || plan === 'return') ||
        rack(s, { ...p, slot: -1 })[slot]?.kind !== 'empty'
      )
        return false
    } else if (phase === 'seat' || (phase === 'done' && (stay(p) || plan === 'return'))) return false
    const paid =
      ['done', 'open', 'fit', 'verify', 'timing'].includes(phase) ||
      (stay(p) && ['guide', 'seat'].includes(phase))
    if (Object.keys(p).length !== (paid ? 6 : 5)) return false
    if (!paid)
      return (
        bill === undefined &&
        s.t === at &&
        (!shop || phase === 'intake' || !Charging.connected(s)) &&
        (phase !== 'offer' || Moisture.canCharge(s)) &&
        (plan !== 'boost' || !Charging.connected(s))
      )
    if (
      !bill ||
      Object.keys(bill).length !== 4 ||
      typeof bill.dry !== 'boolean' ||
      !Number.isInteger(bill.minutes) ||
      bill.minutes < 0 ||
      !Number.isSafeInteger(bill.setup) ||
      bill.setup < 0
    )
      return false
    const e = entry(s, p)
    if (!e || e.at !== at) return false
    const elapsed = (s.t - at) / 60
    const n = bill.minutes
    if (stay(p)) {
      const q = e.topUp
      return (
        e.label === '共享充电宝 · 原地租用' &&
        !!q &&
        q.plan === plan &&
        q.setup === bill.setup &&
        Number.isSafeInteger(q.minutes) &&
        q.minutes > 0 &&
        q.minutes <= 306 &&
        Number.isSafeInteger(q.extra) &&
        q.extra >= 0 &&
        q.extra <= 6 &&
        e.amount === -(Charging.rent(q.minutes * 60, Charging.rate(s)) + q.extra) * 100 &&
        bill.setup >= Charging.first &&
        (phase === 'timing' ? n === q.minutes : n <= q.minutes) &&
        (plan !== '10' || q.minutes <= 10) &&
        elapsed === bill.setup + (phase === 'timing' ? 0 : n) + (phase === 'done' ? Charging.last : 0)
      )
    }
    if (bill.setup !== 0) return false
    if (plan === 'boost')
      return (
        e.label === '应急充电 · 插卡' &&
        e.amount === -300 &&
        (phase === 'timing' ? n === 15 : n <= 15) &&
        elapsed === (phase === 'timing' ? 0 : n)
      )
    if (n) return false
    if (plan === 'return') return Charging.refunded(e) && elapsed === Charging.last
    if (plan === 'take') return s.borrowedPower.source === e.id && s.t === e.began
    const duration = cell ? [25, 70, 90] : [8, 20, 25]
    return (
      e.label === (cell ? '更换电池' : '新湾数码检修') &&
      e.amount === (cell ? -49900 : -2800) &&
      elapsed === duration[phase === 'done' ? 2 : phase === 'verify' ? 1 : 0]
    )
  }
  globalThis.Mobile = Object.freeze({
    act,
    valid,
    rack,
    fixture,
    service,
    stay,
    quote,
    unit,
    entry,
    borrowed,
    sealed,
  })
})()

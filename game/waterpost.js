;(() => {
  'use strict'
  const { boxed } = require('../src/luggage.ts')
  const onStreet = (s) => !s.bench && !s.shift && !s.loaded && !s.journey && !s.vendor?.shift && !s.labor
  const handles = (s, key) => key === 'toilet' || (onStreet(s) && ['water', 'refill'].includes(key))
  const gate = (kind) => kind === 'toilet' || kind === 'paper'
  const capacity = (p) => (p.kind === 'refill' ? 2 * Metabolism.flaskWater : Exposure.cup)
  const paperPlan = (s) => Provisions.actions(s, Provisions.item('d21')).find((x) => x.go === 'ration:d21:care')
  function price(s, kind) {
    if (kind === 'paper') return { fee: Hydration.toilet.fee, minutes: paperPlan(s).minutes }
    const offer = Exposure.choices(s).find((row) => row[0] === kind)
    return offer && { fee: offer[3], minutes: offer[2] }
  }
  function issue(s, kind, ml = 5) {
    if (!onStreet(s) || s.mode !== 'city' || s.prologue) return '手上还有活。'
    if (kind === 'paper' && !Provisions.has(s, 'd21')) return '没有带卷纸。'
    if (kind === 'paper' && paperPlan(s).reason) return paperPlan(s).reason
    const q = price(s, kind)
    if (kind === 'refill' && boxed(s, 'flask')) return '保温壶扣在周转箱里。'
    if (!q) return s.flask ? '先喝完壶里的水。' : '还没有保温壶。'
    if (kind === 'water') {
      const reason = Hydration.gate(s, ml)
      if (reason) return reason
      if (Hydration.intake(s) + ml > 30000) return '今天喝不下了。'
    }
    if (s.t + q.minutes * 60 > W.end) return gate(kind) ? '来不及去公厕了。' : '来不及接水了。'
    if (q.fee * 100 > s.l.cash) return '余额不足，交易未完成。'
    if (q.fee * 100 > Purse.notes(s) && !Purse.chargeable(s)) return '付款码没亮，现金也不够。'
    return ''
  }
  function start(s, kind, api) {
    api.assert(['paper', 'toilet', 'water', 'refill'].includes(kind), '找不到这个窗口。')
    const error = issue(s, kind)
    api.assert(!error, error)
    s.inside = null
    s.waterpostShift = {
      zone: s.loc,
      at: s.t,
      kind,
      stage: gate(kind) ? 'gate' : 'tap',
      hook: '',
      fare: '',
      hands: '',
      tap: '',
      ml: 0,
      warm: 0,
      spill: false,
    }
  }
  const stalls = ['A', 'B']
  function free(s, p, id) {
    const mark = W.seedAt(
      s.seed,
      p.zone * 149 + Math.floor(p.at / 300),
      'street.toilet',
      p.zone,
      Math.floor(p.at / 300)
    )
    return stalls.includes(id) && (id === stalls[mark % 2] || mark % 5 === 0)
  }
  function meter(s, p = s.waterpostShift) {
    if (s.t !== p.at) s = { ...s, t: p.at }
    const utility = Winter.utility(s, p.zone)
    const tick = W.seedAt(
      s.seed,
      Math.floor(p.at / 3600) + p.zone * 29,
      'street.tap',
      p.zone,
      Math.floor(p.at / 3600)
    )
    const outside = Math.round(W.temperature(s))
    const cold = Math.min(26, Math.max(8, outside + 14))
    const hot = p.kind === 'refill' ? 82 : 48
    const pressure = [255, 202, 175, 215][utility.water] + (tick % 41) - 20
    const cosy = Math.round(cold + (48 - cold) * (outside < 0 ? 2 / 3 : 1 / 2)) + (tick % 3) - 1
    return { cold, hot, cosy, pressure, delay: utility.delay, text: utility.tap }
  }
  function temperature(s, p = s.waterpostShift, { cold, hot } = meter(s, p)) {
    return p.ml ? Math.round(cold + ((hot - cold) * p.warm) / p.ml) : 0
  }
  function match(s, p = s.waterpostShift, dial = meter(s, p)) {
    return p.kind === 'water' && p.ml >= 110 && !p.spill && Math.abs(temperature(s, p, dial) - dial.cosy) <= 2
  }
  function pour(p, n) {
    const ml = Math.min(n, capacity(p) - p.ml)
    return { ...p, ml: p.ml + ml, warm: p.warm + (p.tap === 'warm' ? ml : 0), spill: n > ml + 20 }
  }
  const payment = (s, id) =>
    id === 'paper'
      ? Purse.notes(s) >= 200
      : id === 'mobile' && Purse.chargeable(s) && s.l.cash >= 200 && Purse.digital(s) > 0
  function pass(s, p, api) {
    const { assert } = api
    assert(p.hook, '把包挂在亮着空位灯的钩子上。')
    assert(p.fare, '还差两元。零钱或付款码都行。')
    const why = issue(s, p.kind)
    assert(!why, why)
    const prev = s.tender
    s.tender = p.fare
    if (p.kind === 'paper') {
      Provisions.act(s, 'd21', 'care', api)
      Resale.use(s, 'd21', api, 'care')
    } else {
      api.pay(s, Hydration.toilet.name, Hydration.toilet.fee)
      api.advance(s, Hydration.toilet.minutes)
      if (!s.failure) {
        Hydration.relieve(s)
        api.note(s, Hydration.toilet.name, '听见门锁咔哒一声。出来时，小腹轻松了。')
      }
    }
    if (prev === undefined) delete s.tender
    else s.tender = prev
    p.stage = 'wash'
  }
  function serve(s, p, api) {
    const { assert } = api
    assert(!p.spill, '水洒在台上了。用布擦一把。')
    assert(p.ml, '杯底还是干的。')
    const why = issue(s, p.kind, p.ml)
    assert(!why, why)
    const refill = p.kind === 'refill'
    assert(!refill || p.ml === capacity(p), '壶里还没到两杯，添到刻线再拧盖。')
    const temp = temperature(s, p)
    const song = match(s, p)
    const { fee, minutes } = price(s, p.kind)
    if (fee) api.pay(s, '续满保温壶', fee)
    Complications.begin(s, p.kind)
    api.advance(s, minutes)
    if (!s.failure) {
      if (refill) {
        s.flask = { sips: 2, filled: s.t }
        api.note(s, '续满保温壶', '拧紧杯盖，装了两杯白开水。')
      } else {
        Metabolism.sip(s, p.ml)
        api.note(
          s,
          '接杯水',
          '喝下 ' +
            p.ml +
            ' mL ' +
            (temp >= 36 ? '温水。' : temp >= 23 ? '常温水。' : '凉水。') +
            (song ? '正合老冯的刻度。他敲敲铜管，麻雀也敲了两下。' : '')
        )
      }
    }
    Complications.attended(s, p.kind, api)
    p.stage = 'served'
  }
  function hands(p, route, assert) {
    assert(typeof route === 'string' && /^[swd]{1,4}$/.test(route), '手还在袖口里。')
    for (const c of route) {
      assert(c !== 'd' || p.hands === 'w', '先到龙头底下冲洗。')
      p.hands = c
    }
  }
  function act(s, a, b, api) {
    const p = s.waterpostShift
    const { assert } = api
    assert(p && p.zone === s.loc, '先到街边。')
    if (a === 'leave' || a === 'walk') {
      assert(p.stage !== 'wash' || p.hands === 'd', '手还没洗净烘干，包还在架上。')
      if (a === 'walk') {
        assert(b !== p.kind && b !== 'paper', '已经在这里了。')
        start(s, b, api)
        if (p.fromHaven) s.waterpostShift.fromHaven = true
      } else {
        delete s.waterpostShift
        if (p.fromHaven) Haven.start(s, 'pack')
      }
    } else if (p.stage === 'gate') {
      if (a === 'hook') {
        assert(free(s, p, b), '门闩横着，还在用。看旁边的空位灯。')
        p.hook = p.hook === b ? '' : b
      } else if (a === 'fare') {
        assert(
          payment(s, b),
          b === 'paper'
            ? '凑不够两元现钞。试试扫码。'
            : !Purse.chargeable(s)
              ? '付款码没亮，摸摸兜里的零钱。'
              : '电子账户空了，试试投币。'
        )
        p.fare = p.fare === b ? '' : b
      } else {
        assert(a === 'push', '闸杆还没推开。')
        pass(s, p, api)
      }
    } else if (p.stage === 'wash') hands(p, a === 'hands' ? b : '', assert)
    else if (p.stage === 'tap') {
      if (a === 'place') {
        assert(!p.spill, '先擦干水，再换另一只水嘴。')
        assert(['warm', 'cold'].includes(b), '放在出水口正下方。')
        assert(b === 'warm' || p.kind !== 'refill', '保温壶只接红嘴的开水。')
        p.tap = b
      } else if (a === 'pour') {
        assert(p.tap, '先把杯口对准水嘴。')
        assert(!p.spill, '抹布在台沿，先把水擦掉。')
        const n = api.index(b)
        assert(n > 0 && n <= capacity(p) + 100 && n % 5 === 0, '阀门卡住了。')
        Object.assign(p, pour(p, n))
      } else if (a === 'drain') {
        assert(p.ml > 0 && !p.spill, p.spill ? '台面上有水，先擦一下。' : '杯里没有水。')
        p.ml = p.warm = 0
      } else if (a === 'wipe') {
        assert(p.spill, '台面很干净。')
        p.spill = false
      } else {
        assert(a === 'serve', '水嘴旁还有东西。')
        serve(s, p, api)
      }
    } else assert(false, '已经收好，带着东西走吧。')
  }
  function valid(s) {
    const p = s.waterpostShift
    if (p === undefined) return true
    if (
      !p ||
      Array.isArray(p) ||
      typeof p !== 'object' ||
      (p.fromHaven !== undefined && p.fromHaven !== true) ||
      !onStreet(s) ||
      s.inside ||
      s.mode !== 'city' ||
      s.prologue ||
      p.zone !== s.loc ||
      !Number.isInteger(p.at) ||
      p.at < 0 ||
      p.at > s.t ||
      typeof p.spill !== 'boolean' ||
      !['', 'paper', 'mobile'].includes(p.fare) ||
      !['', 'A', 'B'].includes(p.hook) ||
      !['', 's', 'w', 'd'].includes(p.hands) ||
      !['', 'warm', 'cold'].includes(p.tap) ||
      ![p.ml, p.warm].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= capacity(p) && n % 5 === 0) ||
      p.warm > p.ml ||
      (p.spill && p.ml < capacity(p)) ||
      (!p.tap && p.ml)
    )
      return false
    const entered = { ...s, t: p.at }
    const pay = (label) =>
      s.l.entries.some(
        (e) =>
          e.label === label &&
          e.at === p.at &&
          e.amount === -200 &&
          (!p.fare || (p.fare === 'paper' ? e.channel === 'paper' : ['mobile', 'mix'].includes(e.channel)))
      )
    if (gate(p.kind)) {
      if (p.tap || p.ml || (p.hook && !free(s, p, p.hook))) return false
      if (p.stage === 'wash')
        return (
          !!p.hook &&
          !!p.fare &&
          pay(Hydration.toilet.name) &&
          s.t === p.at + 60 * price(entered, p.kind).minutes &&
          Hydration.urge(s) === 0
        )
      return (
        p.stage === 'gate' && p.at === s.t && !p.hands && (!p.fare || payment(s, p.fare)) && !issue(s, p.kind)
      )
    }
    if (p.hook || p.fare || p.hands || !['water', 'refill'].includes(p.kind)) return false
    if (p.kind === 'refill' && (p.warm !== p.ml || p.tap === 'cold')) return false
    if (p.stage === 'tap') return p.at === s.t && !issue(s, p.kind)
    if (p.stage !== 'served' || !p.ml || p.spill) return false
    if (p.kind === 'refill') {
      if (
        !pay('续满保温壶') ||
        p.ml !== capacity(p) ||
        s.flask?.sips !== 2 ||
        s.flask.filled !== s.t ||
        s.flask.apple
      )
        return false
      entered.flask = { sips: 0 }
    } else if (Hydration.intake(s) < p.ml || s.hydration.recent < p.ml) return false
    return s.t === p.at + 60 * price(entered, p.kind).minutes
  }
  globalThis.Waterpost = Object.freeze({
    handles,
    start,
    act,
    valid,
    pressure: meter,
    temperature,
    match,
    pour,
    free,
    price,
    payment,
    capacity,
  })
})()

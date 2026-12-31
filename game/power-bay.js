;(() => {
  'use strict'
  const { reject } = require('../src/rejection.ts')
  const trim = ['floor', 'pane', 'liner', 'seal']
  const fits = [...trim, 'cell', 'remount', 'unit', 'unit-new', 'fan']
  const modes = ['night', 'off', 'auto']
  const deliveries = ['order-rent', 'order-used', 'order-new', 'upgrade', 'collect', 'return', 'cancel']
  const jobs = [...fits, ...deliveries, 'charge', 'cabin', 'service', 'measure']
  const lot = (s) => s.garage?.lot || 0
  const mobile = (a) => a === 'cabin' || a === 'charge'
  const mounts = (a) => a === 'cell' || a === 'remount'
  const switches = (a) => !trim.includes(a) && a !== 'service'
  const counter = (a) => deliveries.includes(a) && a !== 'collect'
  const ok = (condition, reason = '这道工序对不上工单。') => {
    if (!condition) reject(reason)
  }
  const natural = (x, max) => Number.isSafeInteger(x) && x >= 0 && x <= max
  const integer = (v, max) => {
    const n = typeof v === 'string' && /^(0|[1-9]\d{0,3})$/.test(v) ? +v : v
    ok(natural(n, max), '再看一眼刻度。')
    return n
  }
  const number = (s, p, tag) =>
    WorldSeed.stream(s.seed, 'powerbay.' + tag, p.loc, p.a, p.lot, Math.floor(p.at / 86400))(1000000)
  function quote(s, a, distance = 10) {
    if (a === 'cabin') return Energy.offer(s, 'cabin', distance)
    if (a === 'fan') return CabinAir.kit(s)
    if (a === 'measure')
      return {
        a,
        name: '实车放样',
        min: 0,
        fee: 0,
        detail: '从前挡板量到尾门内沿。',
        reason: Garage.model(s) === 'none' ? '没有车。' : '',
      }
    return Retrofit.offer(s, a)
  }
  const length = (s) => Cargo.interior(s.bed, s.locker, Garage.model(s)).length * 20
  const mountName = (side) => (side === 'tail' ? '尾架 · 40 × 40 cm' : '壁轨 · 贴墙固定')
  function site(s, p) {
    if (mounts(p.a)) return p.a === 'cell' ? ['wall', 'tail'] : [s.retrofit.rail === 'tail' ? 'wall' : 'tail']
    if (p.a === 'floor') return ['floor']
    if (p.a === 'pane') return ['glass']
    if (p.a === 'seal') return ['tail']
    if (p.a === 'liner' || p.a === 'fan') return ['roof']
    return ['wall']
  }
  function consignment(s, p) {
    if (!deliveries.includes(p.a)) return number(s, p, 'tag')
    const { order, pack } = HousePower.status(s)
    const receipt = (id) => s.l.entries.findLast((row) => row.id === id)
    const source = (id) => receipt(id)?.housePower?.source
    const key =
      p.a === 'return'
        ? source(p.paid ? source(p.paid) : pack?.id)
        : p.paid && ['collect', 'cancel'].includes(p.a)
          ? source(p.paid)
          : order?.id
    const row = key && receipt(key)
    const invoice = row?.housePower || quote(s, p.a)
    if (!invoice?.ready) return number(s, p, 'tag')
    return WorldSeed.stream(
      s.seed,
      'powerbay.package',
      invoice.zone,
      invoice.ready,
      invoice.kind,
      row?.at ?? p.at
    )(880)
  }
  function stock(s, p) {
    if (fits.includes(p.a)) {
      const sizes = [260, 280, 320]
      return { title: '厢长适配', value: length(s) + ' cm', options: sizes.map((n) => n + ' cm') }
    }
    const service = p.a === 'service'
    const numberTag = consignment(s, p)
    const tag = service ? (s.retrofit?.fresh ? '防霜芯' : '旧机芯') : 'Z' + (100 + (numberTag % 880))
    const options = service
      ? ['防霜芯', '旧机芯', '风机网']
      : ['Z' + (101 + (numberTag % 880)), 'Z' + (110 + (numberTag % 880))]
    if (!service) options.splice(number(s, p, 'ticket') % 3, 0, tag)
    return {
      title: service
        ? '滤盒印字'
        : p.a === 'collect'
          ? '提货联'
          : p.a === 'return'
            ? '回收联'
            : p.a === 'cancel'
              ? '原订单'
              : '发运签',
      value: tag,
      options,
    }
  }
  function wiring(s, p) {
    const short = p.side === 'tail' || (!mounts(p.a) && s.retrofit?.rail === 'tail')
    const columns = mobile(p.a) || short ? 2 : 3
    const seed = number(s, p, 'channel')
    const broken = Array.from({ length: columns }, (_, i) => Math.floor(seed / Math.pow(3, i)) % 3)
    const pad = number(s, p, 'oxidation') % 3
    const limit = columns + 2
    const set =
      p.a === 'charge'
        ? HousePower.preheat(s).min
          ? 1
          : Ledger.network(s).delay
            ? 2
            : 3
        : p.a === 'cabin'
          ? 2
          : ['unit', 'unit-new'].includes(p.a)
            ? [300, 330, 375].indexOf(CabinAir.heat(s, p.at)) + 1
            : 3
    return { columns, broken, pad, limit, set }
  }
  function route(s, p, row) {
    const { broken, columns, limit } = wiring(s, p)
    const x = p.cable.length
    if (x >= columns) return '线头已入座。'
    if (broken[x] === row) return ['扣里有锈，软线会磨破。', '这里挨着风叶。', '门锁要从这里过去。'][row]
    const path = [1, ...Array.from(p.cable, Number), row, 1]
    const turns = path.slice(1).reduce((n, v, i) => n + Math.abs(v - path[i]), 0)
    if (Math.abs(row - path.at(-3)) > 1) return '折角太急，换一层线扣。'
    if (turns + columns > limit) return '线已经绷直了，退一扣。'
    return ''
  }
  const span = (s, p) =>
    (Garage.model(s) === 'insulated' ? 25 : Garage.model(s) === 'long' ? 55 : 40) +
    5 * (number(s, p, 'clamp') % 4)
  const tol = (p) => (p.a === 'pane' ? 4 : 6)
  const tight = (s, p) => Math.abs(p.bolt - span(s, p)) <= tol(p)
  const marks = (s, p) => {
    const i = number(s, p, 'seam') % 4
    return [i, (i + 1 + (number(s, p, 'edge') % 3)) % 4]
  }
  function stage(s, p = s.retrofitShift) {
    if (!p) return 'door'
    if (p.done) return 'receipt'
    const a = p.a
    if (a === 'measure' || fits.includes(a)) {
      if (Math.abs(p.cm - length(s)) > 2) return 'measure'
      if (a === 'measure') return 'sample'
    }
    if (!mobile(a)) {
      if (!p.match) return 'stock'
      if (fits.includes(a) && !p.side) return 'mount'
      if ((a === 'return' || a === 'collect') && !p.lifted) return 'lift'
    }
    if (!p.paid && !mobile(a)) return 'slip'
    if (counter(a)) return 'receipt'
    if (trim.includes(a) || a === 'service') return a !== 'service' && !tight(s, p) ? 'bolt' : 'seal'
    if (!mobile(a) && !tight(s, p)) return 'bolt'
    if (!p.clean) return 'probe'
    if (p.cable.length < wiring(s, p).columns) return 'wire'
    if (!p.test) return 'dial'
    return p.paid ? 'flow' : 'slip'
  }
  function start(s, a, api, from = 'retrofit', cm = 0) {
    ok(jobs.includes(a), '先到柜台选件。')
    ok(
      s.mode === 'city' && !s.loaded && !s.bench && !s.cooking && !s.vendor?.shift && !s.journey && !s.shift,
      '手上的活还没交。'
    )
    ok(!s.parking?.hold, '车还在停车场，先回去补缴取车。')
    const q = quote(s, a)
    ok(q && !q.reason, q?.reason || '这里没有这项服务。')
    ok(s.t + q.min * 60 < W.end, '入春前来不及交车。')
    s.inside = null
    s.retrofitShift = {
      a,
      from,
      at: s.t,
      loc: s.loc,
      lot: lot(s),
      cm,
      fee: q.fee,
      min: q.min,
      distance: 10,
      match: false,
      side: '',
      lifted: false,
      checked: false,
      paid: '',
      bolt: 0,
      marks: '',
      clean: false,
      cable: '',
      dial: 0,
      trip: false,
      test: false,
      done: false,
      sent: 0,
      delay: 0,
    }
  }
  const spacing = (a) => (a === 'charge' ? 36 : 6)
  function elapse(s, p, api, min) {
    if (min <= 0) return
    if (p.a === 'cabin') s.refueling = true
    else s.warming = true
    if (mobile(p.a)) s.airCharging = true
    try {
      api.advance(s, min)
    } finally {
      delete s.warming
      delete s.refueling
      delete s.airCharging
    }
  }
  function finish(s, p, api) {
    const a = p.a
    if (!mobile(a)) elapse(s, p, api, p.min - Math.floor(p.min / 2))
    if (s.mode === 'end') return
    if (a === 'fan') CabinAir.fit(s, p.paid)
    else if (a === 'collect') HousePower.receive(s)
    else if (a !== 'cabin') Retrofit.complete(s, a, p.side)
    const name = a === 'fan' ? '排风与双探头' : a === 'collect' ? '驻车电池交付' : quote(s, a)?.name || '驻车电源'
    const rail = mounts(a) ? mountName(p.side) + '。' : ''
    const message = mobile(a)
      ? (a === 'cabin' ? '动力电转出 ' : '驻车桩补入 ') + p.sent * 5 + ' Wh。'
      : a === 'collect'
        ? '试机通过，交付七成电。'
        : rail || '工单已交，试验合格。'
    api.note(s, name, message)
    p.done = true
  }
  const canWithdraw = (s, p) => !p.paid || (!p.done && mounts(p.a) && !!Retrofit.mountIssue(s, p.side))
  function sign(s, p, api) {
    ok(p.checked, '还没勾选施工项目。')
    const q = quote(s, p.a, p.distance)
    ok(q && !q.reason && q.fee === p.fee && q.min === p.min, q?.reason || '报价已变，请重开单。')
    const a = p.a
    if (mounts(a)) {
      const problem = Retrofit.mountIssue(s, p.side)
      ok(!problem, problem)
    }
    if (deliveries.includes(a)) {
      HousePower.act(s, a, api)
      if (counter(a)) {
        p.done = true
        p.paid = s.l.entries.findLast((r) => r.housePower).id
        return
      }
    } else if (q.fee) api.counter(s, '车厢 · ' + q.name, q.fee)
    p.paid = q.fee ? s.l.entries.at(-1).id : 'free'
    if (mobile(a)) {
      p.base = s.retrofit.power
      p.due = a === 'charge' ? HousePower.capacity(s) - p.base : q.n
      p.raw = a === 'cabin' ? Energy.write(s).raw : 0
      p.initial = s.cabinAir?.cell ?? 20
      const prepare = p.min - Math.ceil(p.due / spacing(a))
      elapse(s, p, api, prepare)
      if (s.mode === 'end') return
      if (a === 'charge' && p.initial < 15) s.cabinAir.cell = 20
      if (!p.due) finish(s, p, api)
      return
    }
    elapse(s, p, api, Math.floor(p.min / 2))
  }
  function feed(s, p, value, api) {
    const n = integer(value, 300)
    ok(n > 0, '没有送电。')
    const v = spacing(p.a)
    const left = p.due - p.sent
    const t = s.t
    const minutes = Math.min(Math.ceil(left / v), n)
    elapse(s, p, api, minutes)
    let added = Math.min(left, Math.floor(((s.t - t) * v) / 60))
    if (p.a === 'cabin') {
      const car = Energy.status(s)
      const spare = Math.floor((car.usable - p.distance * car.rate - car.start) / 5)
      if (added > spare || s.cabinAir.cell < 5) {
        added = s.cabinAir.cell < 5 ? 0 : Math.max(0, spare)
        p.trip = true
      }
      Energy.write(s).raw -= added * 5
    }
    p.sent += added
    s.retrofit.power += added
    if (s.cabinAir && s.retrofit.power === HousePower.capacity(s)) s.cabinAir.credit = 0
    if (s.mode === 'end') return
    if (p.trip || p.sent === p.due) finish(s, p, api)
  }
  function act(s, cmd, value, api) {
    ok(typeof cmd === 'string' && !s.parking?.hold, '车还在停车场，先回去补缴取车。')
    const p = s.retrofitShift
    const a = p?.a
    const step = stage(s)
    const empty = value == null || value === ''
    if (!p) {
      if (modes.includes(cmd) && empty) {
        const q = quote(s, cmd)
        ok(q && !q.reason, q?.reason || '没有装暖器。')
        return Retrofit.complete(s, cmd)
      }
      if (cmd === 'pick') return start(s, value, api)
      const q = quote(s, cmd)
      ok(false, q?.reason || '先量车、核对铭牌和工单。')
    }
    if (cmd === 'leave' && empty) {
      ok(p.done || canWithdraw(s, p), '师傅还没交车。')
      delete s.retrofitShift
      return
    }
    if (step === 'sample' && cmd === 'pick' && fits.includes(value)) return start(s, value, api, p.from, p.cm)
    if (step === 'measure' && cmd === 'tape') {
      p.cm = integer(value, 360)
      return
    }
    if (step === 'stock' && cmd === 'take') {
      const q = stock(s, p)
      ok(
        q.options[integer(value, 2)] === q.value,
        fits.includes(a) ? '孔位错开了。再核一下厢长。' : '印字对不上，先放回去。'
      )
      p.match = true
      return
    }
    if (step === 'mount' && cmd === 'place') {
      ok(site(s, p).includes(value), a === 'remount' ? '这是原来的孔位。' : '这里没有配套安装孔。')
      p.side = value
      return
    }
    if (step === 'lift' && cmd === 'jack') {
      ok(Math.abs(integer(value, 100) - span(s, p)) <= tol(p), '托盘没对平，先别松开吊带。')
      p.lifted = true
      return
    }
    if (step === 'slip') {
      if (cmd === 'check' && empty) {
        p.checked = !p.checked
        return
      }
      if (cmd === 'sign' && empty) return sign(s, p, api)
      if (cmd === 'revise' && empty) {
        if (mounts(a)) {
          p.side = ''
          p.checked = false
        } else if (mobile(a)) {
          p.test = false
          p.checked = false
        } else ok(false)
        return
      }
    }
    if (step === 'bolt' && cmd === 'ratchet') {
      const n = integer(value, 100)
      if (p.bolt > span(s, p) + tol(p)) {
        ok(n === 0, '棘轮卡死，先拨回零位。')
        if (a !== 'collect') {
          p.delay += 2
          elapse(s, p, api, 2)
        }
      }
      p.bolt = n
      return
    }
    if (step === 'seal' && (cmd === 'press' || cmd === 'stroke')) {
      const segments = cmd === 'press' ? String(integer(value, 3)) : value
      ok(typeof segments === 'string' && /^[0-3]{1,2}$/.test(segments))
      for (const j of segments) {
        ok(
          marks(s, p).includes(+j) && !p.marks.includes(j),
          a === 'service' ? '这一段已经干净了。' : '这一段已经压平了。'
        )
        p.marks += j
      }
      return
    }
    if (step === 'seal' && cmd === 'roll' && empty) {
      ok(p.marks.length === 2, a === 'service' ? '滤芯槽里还有冰渣和毛絮。' : '压条下还能透光。')
      return finish(s, p, api)
    }
    if (step === 'probe' && cmd === 'brush') {
      ok(wiring(s, p).pad === integer(value, 2), '这枚触点很亮。')
      p.clean = true
      return
    }
    if (step === 'wire' && cmd === 'clip') {
      ok(typeof value === 'string' && /^[012]{1,3}$/.test(value))
      for (const row of value) {
        const reason = route(s, p, +row)
        ok(!reason, reason)
        p.cable += row
      }
      return
    }
    if ((step === 'dial' || step === 'wire') && cmd === 'undo' && empty && !p.trip) {
      ok(p.cable, '线还在架上。')
      p.cable = p.cable.slice(0, -1)
      p.dial = 0
      return
    }
    if (step === 'dial') {
      if (cmd === 'reset' && p.trip && empty) {
        p.trip = false
        p.dial = 0
        return
      }
      ok(!p.trip, '保护已跳开，先断电复位。')
      if (cmd === 'reserve' && a === 'cabin') {
        const distance = integer(value, 30)
        ok([10, 20, 30].includes(distance))
        const q = quote(s, a, distance)
        ok(!q.reason, q.reason)
        p.distance = distance
        p.min = q.min
        return
      }
      if (cmd === 'turn') {
        p.dial = integer(value, 3)
        return
      }
      if (cmd === 'test' && empty) {
        ok(p.dial > 0, '旋钮还在断开位。')
        if (p.dial !== wiring(s, p).set) {
          p.trip = true
          return
        }
        p.test = true
        if (!mobile(a)) finish(s, p, api)
        return
      }
    }
    if (step === 'flow') {
      if (cmd === 'feed') return feed(s, p, value, api)
      if (cmd === 'stop' && a === 'cabin' && empty) return finish(s, p, api)
    }
    ok(false)
  }
  const flags = ['match', 'lifted', 'checked', 'clean', 'trip', 'test', 'done']
  const signed = (s, p) => {
    if (p.fee === 0 && !counter(p.a)) return p.paid === 'free' && ['remount', 'cabin'].includes(p.a)
    const r = s.l.entries.find((x) => x.id === p.paid)
    if (!r || r.kind !== 'cash') return false
    if (deliveries.includes(p.a)) {
      const k = r.housePower
      return (
        !!k &&
        (p.a === k.action ||
          (k.action === 'order' && p.a === (k.kind === 'upgrade' ? 'upgrade' : 'order-' + k.kind))) &&
        (p.fee ? r.at === p.at && r.amount === -100 * p.fee : r.at === s.t && r.amount > 0)
      )
    }
    const q = quote(s, p.a)
    return (
      r.at === p.at &&
      r.amount === -100 * p.fee &&
      r.label === '车厢 · ' + (p.a === 'fan' ? '排风与双探头' : q?.name)
    )
  }
  function valid(s) {
    const p = s.retrofitShift
    if (p === undefined) return true
    if (
      !p ||
      s.mode !== 'city' ||
      s.inside ||
      s.parking?.hold ||
      s.loaded ||
      s.bench ||
      s.shift ||
      s.journey ||
      s.cooking ||
      s.vendor?.shift
    )
      return false
    const a = p.a
    if (
      !jobs.includes(a) ||
      p.loc !== s.loc ||
      p.lot !== lot(s) ||
      !natural(p.at, s.t) ||
      s.t >= W.end ||
      (['remount', 'charge', 'cabin'].includes(a) && !s.retrofit?.installed?.cell)
    )
      return false
    if (p.from !== 'retrofit' && !(p.from === 'air' && a === 'fan') && !(p.from === 'energy' && a === 'cabin'))
      return false
    if (
      flags.some((k) => typeof p[k] !== 'boolean') ||
      typeof p.paid !== 'string' ||
      !natural(p.cm, 360) ||
      !natural(p.bolt, 100) ||
      !natural(p.dial, 3)
    )
      return false
    if (
      !natural(p.min, 1000) ||
      !natural(p.fee, 5000) ||
      !natural(p.delay, 144000) ||
      !natural(p.sent, 1800) ||
      ![10, 20, 30].includes(p.distance)
    )
      return false
    if (
      typeof p.cable !== 'string' ||
      !/^[012]{0,3}$/.test(p.cable) ||
      typeof p.marks !== 'string' ||
      !/^[0123]{0,2}$/.test(p.marks)
    )
      return false
    if (
      !Array.from(p.marks, Number).every((i) => marks(s, p).includes(i)) ||
      new Set(p.marks).size !== p.marks.length
    )
      return false
    if (fits.includes(a)) {
      if (p.match && Math.abs(p.cm - length(s)) > 2) return false
      if (
        typeof p.side !== 'string' ||
        (p.side && (!p.match || !(p.done && a === 'remount' ? ['wall', 'tail'] : site(s, p)).includes(p.side)))
      )
        return false
    } else if (p.side !== '' || (p.cm && a !== 'measure')) return false
    const hasLift = ['collect', 'return'].includes(a)
    const clamp = fits.includes(a) || a === 'collect'
    const electric = (clamp || mobile(a)) && switches(a)
    if (p.lifted && (!hasLift || !p.match)) return false
    if ((!clamp && (p.bolt || p.delay)) || p.delay % 2) return false
    if ((!electric && p.clean) || (switches(a) && p.marks)) return false
    if (clamp && (p.clean || p.marks || p.done) && !tight(s, p)) return false
    if (!mobile(a) && (p.sent || (p.test && !p.done) || (p.done && p.trip))) return false
    if (a !== 'cabin' && p.distance !== 10) return false
    if (mobile(a) && (p.match || (p.checked && !p.test))) return false
    if (a === 'measure' && (p.checked || p.match)) return false
    if (p.done && mounts(a) && p.side !== s.retrofit?.rail) return false
    if (!(mobile(a) && p.paid) && [p.due, p.base, p.initial, p.raw].some((v) => v !== undefined)) return false
    const bill = p.checked || !!p.paid
    if (
      !mobile(a) &&
      bill &&
      (!p.match || (fits.includes(a) && !p.side) || (['collect', 'return'].includes(a) && !p.lifted))
    )
      return false
    if ((p.paid && !p.checked) || (!p.paid && (p.done || p.bolt || p.marks || p.sent || p.delay))) return false
    if (!mobile(a) && !p.paid && (p.clean || p.test)) return false
    if (p.cable && !p.clean) return false
    for (let i = 0; i < p.cable.length; i++)
      if (route(s, { ...p, cable: p.cable.slice(0, i) }, +p.cable[i])) return false
    if ((p.dial || p.trip || p.test) && p.cable.length !== wiring(s, p).columns) return false
    if (p.test && (!p.dial || (p.trip && !(p.done && a === 'cabin')))) return false
    if (!(mobile(a) && p.paid)) {
      const rating = wiring(s, p).set
      if ((p.trip && (!p.dial || p.dial === rating)) || (p.test && p.dial !== rating)) return false
    }
    if (!p.paid) {
      const q = quote(s, a, p.distance)
      return s.t === p.at && !!q && !q.reason && q.min === p.min && q.fee === p.fee && !(p.test && !mobile(a))
    }
    if (!signed(s, p)) return false
    if (mobile(a)) {
      if (
        !p.test ||
        !natural(p.due, 1800) ||
        p.sent > p.due ||
        !natural(p.base, 1800) ||
        p.base + p.sent !== s.retrofit.power ||
        !Number.isFinite(p.initial)
      )
        return false
      const base = {
        ...s,
        t: p.at,
        retrofit: { ...s.retrofit, power: p.base },
        cabinAir: { ...s.cabinAir, cell: p.initial },
      }
      if (a === 'cabin') {
        if (
          p.fee ||
          !natural(p.raw, 200000) ||
          s.tank?.raw !== p.raw - p.sent * 5 ||
          p.min !== 5 + Math.ceil(p.due / 6) ||
          p.initial < 5
        )
          return false
        base.tank = { ...s.tank, raw: p.raw }
        const v = Energy.status(base)
        if (!v?.ev || p.due * 5 > v.usable - p.distance * v.rate - v.start) return false
        const offer = quote(base, a, p.distance)
        if (!offer || offer.reason || p.due !== offer.n || p.min !== offer.min) return false
      } else {
        if (p.raw || (p.done && p.sent !== p.due)) return false
        const q = quote(base, a)
        if (!q || q.min !== p.min || q.fee !== p.fee || q.reason || p.due !== HousePower.capacity(base) - p.base)
          return false
      }
      if (p.dial !== wiring(base, p).set) return false
      if (!p.done && (p.trip || p.due === p.sent || p.sent % spacing(a))) return false
      const elapsed = p.min - Math.ceil(p.due / spacing(a)) + Math.ceil(p.sent / spacing(a))
      return p.done && p.trip ? s.t <= p.at + p.min * 60 : s.t === p.at + elapsed * 60
    }
    if (counter(a)) return p.done && s.t === p.at + p.min * 60
    if (a === 'collect') {
      const pack = HousePower.status(s).pack
      if (pack?.id !== p.paid || pack.at !== p.at + p.min * 60 || p.delay) return false
    } else if (a === 'fan') {
      if (p.fee !== 158 || p.min !== 45 || p.done !== (s.cabinAir?.fan !== 'none')) return false
    } else {
      const q = quote(s, a)
      if (!q || q.min !== p.min || q.fee !== p.fee) return false
      if (
        fits.includes(a) &&
        a !== 'remount' &&
        !!s.retrofit?.installed[a === 'unit-new' ? 'unit' : a] !== p.done
      )
        return false
    }
    if (p.done && (switches(a) ? !p.test : p.marks.length !== 2)) return false
    return s.t === p.at + (p.delay + (p.done ? p.min : Math.floor(p.min / 2))) * 60
  }
  globalThis.PowerBay = Object.freeze({
    act,
    valid,
    quote,
    stage,
    start,
    stock,
    site,
    mountName,
    length,
    wiring,
    route,
    mobile,
    mounts,
    canWithdraw,
    span,
    tol,
    marks,
    spacing,
  })
})()

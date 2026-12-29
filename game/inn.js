;(() => {
  'use strict'

  const D = 86400,
    H = 3600
  const bond = 20
  const receipt = '房卡押金'
  const refund = '房卡退押'
  const brass = '木牌交回'
  const sides = ['临街', '背街', '顶楼']
  const windows = {
    2: ['高架', '天井', '老河道', '布草班车', '两条烟管冒着白气。风往河边吹，先看不见的是桥。'],
    7: ['沿海公路', '石院', '灯塔', '轮渡接驳', '每隔八秒，海面上就有人翻过一页书。'],
    8: ['校车站', '操场', '西山', '校车', '跑道上有两排脚印。外圈那排一直让着里圈那排。'],
    10: ['机场路', '连廊', '跑道', '机场短驳', '远处的飞机刚好能放进两扇窗之间。'],
    12: ['雪道口', '雪具房', '雪线', '上山班车', '几支滑雪杖插在雪里，像给山缝了一排扣子。'],
    14: ['砖巷', '晾衣场', '水塔', '早市小巴', '一排冻硬的手套。风过来，一起跟我打招呼。'],
    16: ['进站口', '洗车棚', '发车坪', '长途头班', '有辆车洗了三遍。红纸上写着明早接新娘。'],
    19: ['盘山路', '松院', '白塔', '护士班车', '松枝轻轻拍窗，一夜积了一碟糖霜。'],
    20: ['校门', '球场', '钟楼', '通勤中巴', '楼顶的钟慢了五分钟。放学铃倒是没迟过。'],
    22: ['货站路', '冷库', '航灯', '换班客车', '整条路的黄灯，照着一个孤零零的蓝箱子。'],
  }
  const television = ['球赛', '戏曲重播', '地方新闻', '厨艺大赛', '连续剧']
  const stations = {
    bed: ['inspect', 'tuck', 'linen', 'pillow', 'wool'],
    glass: ['valve', 'seal', 'strip', 'curtain', 'sit'],
    lamp: ['alarm', 'plug', 'probe', 'stamp', 'lights'],
    sink: ['pour', 'wash', 'tap', 'drink', 'toilet'],
    phone: ['receiver', 'call'],
  }
  const panels = ['chamber', ...Object.keys(stations)]
  const spot = (action) => Object.keys(stations).find((key) => stations[key].includes(action))
  const range = (x, a, b) => Number.isSafeInteger(x) && x >= a && x <= b
  const room = (s) => s.innShift?.stage === 'room' && s.innRoom
  const price = (side) => (side === 2 ? 0 : bond)
  const night = (t) => Math.floor((t - 6 * H) / D)
  const ready = (s) => s.innRoom?.until > s.t && s.innRoom.zone === s.loc
  const busy = (s) => s.loaded || s.shift || s.bench || s.journey || s.transit || s.cooking || s.vendor?.shift
  const key = (s, side) => (side === 2 ? 300 : 200) + ((s.loc * 3 + side * 4) % 7) + (side === 1 ? 11 : 1)
  function profile(s, side, at = s.innRoom?.began ?? s.t) {
    const draw = WorldSeed.stream(s.seed, 'inn.room', s.loc, night(at), side)
    const pane = windows[s.loc]
    const min = 275 + 5 * draw(15)
    const tv = television[draw(television.length)]
    const show = (side === 1 ? 23 : 22) * 60 + draw(5) * 15
    const latch = side === 2 || !draw(3)
    const slot = draw(2)
    const fabric = draw(4)
    const marks = [1 + draw(3), 1 + draw(3)]
    const creases = marks.map((m) => (draw(2) ? m + 1 + draw(4 - m) : draw(m)))
    const story = draw(6)
    const leak = draw(4)
    const fold = draw(3)
    const wet = (fold + 1 + draw(2)) % 3
    return {
      side,
      num: key(s, side),
      name: sides[side] + ' · ' + pane[side],
      min,
      bus: pane[3],
      vista:
        s.loc === 2 && side === 0
          ? '高架上过车，桥洞底下是布草班车的站台。'
          : s.loc === 2 && side === 1
            ? '楼下洗衣房没打烊。风吹过来，一绳子床单都鼓了起来。'
            : pane[4],
      tv,
      show,
      latch,
      slot,
      fabric,
      marks,
      creases,
      story,
      leak,
      fold,
      wet,
      deposit: price(side),
    }
  }
  const profileHere = (s) => profile(s, s.innRoom.side)
  const draft = (s) => profileHere(s).latch && s.innRoom.strip !== profileHere(s).leak
  const souvenirs = (s) => s.l.entries.filter((row) => row.innStamp)
  function timetable(s, at = s.t) {
    const p = profileHere(s)
    const floor = night(at) * D
    return { ...p, busAt: floor + D + p.min * 60, tvAt: floor + p.show * 60 }
  }
  function noise(s, at) {
    const r = room(s)
    if (!r) return null
    const p = timetable(s, at)
    const street = !r.side
    const tv = r.side === 1 && r.hush < at && at >= p.tvAt - 3 * H && at < p.tvAt + 1800
    const coach = street && at >= p.busAt - 1200 && at < p.busAt + 900
    const pipes = r.valve === 2 && Winter.utility(s, s.loc, W.day({ t: at })).cold
    const head = r.pillow === 'window'
    const base =
      (street ? 1 : 0.37) *
      (r.sealed ? (draft(s) ? 0.38 : 0.19) : 0.88) *
      (r.curtain ? 0.58 : 1) *
      (head ? 1.3 : 0.8)
    const hum = tv ? (head ? 0.14 : 0.65) : pipes ? 0.18 : 0
    return {
      scale: base,
      hum: hum + (coach ? base * 0.8 : 0),
      tag: tv
        ? '隔壁在放' + p.tv
        : coach
          ? p.bus + '在热车'
          : pipes
            ? '暖气管在响'
            : !r.sealed || draft(s)
              ? '窗缝漏风'
              : street && !r.curtain
                ? '隔着玻璃能听见车声'
                : '只有挂钟在走',
    }
  }
  function knock(s, begin, end) {
    const r = room(s)
    if (!r || r.side === 2) return null
    const p = timetable(s, begin)
    const tv = r.side === 1
    const at = tv ? p.tvAt : p.busAt
    if (at < begin + 45 * 60 || at >= end - 5 * 60) return null
    if (tv ? r.hush >= at || r.pillow === 'window' : r.sealed && (r.curtain || r.pillow === 'wall')) return null
    const text = tv
      ? '隔壁的' + p.tv + '刚放完。片尾那段掌声，隔墙听得像在拍我的枕头。'
      : p.bus + '在窗下点了火。睡梦里还以为自己忘了拉手刹。'
    return { elapsed: (at - s.t) / 60, reason: 'noise', text }
  }
  function climate(s, base) {
    const r = room(s)
    if (!r) return base
    const damp = profileHere(s).fabric === 0 && !r.linen
    const flow = base.severity === 3 ? 0 : r.valve - 1
    const temp =
      base.comfort +
      (r.side === 2 ? -3 : r.side === 0 ? 1 : 0) +
      3 * flow -
      (r.sealed ? (draft(s) ? 2 : 0) : 4) +
      Number(r.curtain)
    const comfort = temp + (r.wool ? 4 : 0) - (damp ? 4 : 0)
    const stress = Math.max(0, 15 - comfort, comfort - 23)
    const quality = Math.max(
      0.38,
      Math.min(1, base.quality + (r.wool && comfort <= 20 ? 0.06 : 0) - stress * 0.016 - (damp ? 0.09 : 0))
    )
    const broken = base.broken || damp || stress >= 7
    const morning = damp
      ? '被角湿津津，脚一直蜷着。'
      : comfort < 11
        ? '起身时先把脚裹进了被子。'
        : comfort > 23
          ? '后背出了一层薄汗。'
          : r.wool
            ? '毯子捂热了，掀开又舍不得。'
            : r.valve
              ? base.morning
              : '暖气关着，屋里一点动静也没有。'
    return { ...base, temp, comfort, quality, delay: base.delay + stress * 3, broken, morning }
  }
  const ambient = (s) => climate(s, Winter.room(s, s.loc, 'hotel'))
  function supply(s) {
    const r = s.innRoom
    const now = Winter.utility(s)
    const upper = r.side === 2
    const hot = !now.water && now.cold < 2 && ambient(s).severity < 2
    const blocked = now.water >= (upper ? 1 : 2) || now.cold >= 2 || ambient(s).severity >= 2
    const high = hot ? (upper ? 47 : 54) : blocked ? 10 : 43
    const cold = upper ? 8 : 12
    const temperature = Math.round(cold + ((high - cold) * r.tap) / 8)
    const reason = blocked
      ? '热水管没动静。'
      : temperature < 35
        ? '试了试，还凉。'
        : temperature > 41
          ? '水烫手，赶紧往蓝边拧。'
          : ''
    return { blocked, temperature, reason, minutes: 10 + now.delay + (upper ? 4 : 0) }
  }
  function socket(s, i) {
    const live = profileHere(s).slot === i
    return !live
      ? '面板上贴了封条，换一个。'
      : !Moisture.canCharge(s)
        ? '手机亮着水滴灯，先晾干。'
        : Charging.connected(s)
          ? '手机还连着共享充电宝。'
          : ''
  }
  function charge(s, elapsed, api) {
    const r = room(s)
    if (!r || r.plug < 0) return
    const problem = socket(s, r.plug)
    if (problem) {
      r.plug = -1
      api.note(s, '床头断电', problem)
      return
    }
    const added = Power.transfer(s.p, 5, elapsed / 60, Infinity, 100, r.charging)
    if (added) r.charging = true
    if (s.p.charge >= s.p.capacity) {
      r.plug = -1
      api.note(s, '手机充满了', '床头定时插座跳到了断电那一格。')
    }
  }
  function book(s, stay, side, ticket, legacy = false) {
    const p = profile(s, side, stay.start)
    s.innRoom = {
      id: stay.id,
      zone: s.loc,
      began: stay.start,
      until: stay.until,
      side,
      ticket,
      legacy,
      inspected: false,
      ends: p.creases,
      pillow: '',
      linen: false,
      rejected: 0,
      wool: false,
      sealed: !p.latch,
      curtain: false,
      strip: -1,
      stamp: 0,
      valve: 1,
      hush: 0,
      probes: 0,
      plug: -1,
      charging: false,
      jug: 500,
      cup: 0,
      tap: 3,
      washed: false,
      alarm: null,
    }
  }
  function collect(s, q, api) {
    const c = s.innShift
    const r = s.innRoom
    api.assert(
      c && (r ? c.stage === 'counter' && q.start === r.until : c.stage === 'desk' && c.read && c.side >= 0),
      '前台还没登记房号。'
    )
    const deposit = r ? 0 : price(c.side)
    const paper = Purse.paperPart(s, q.fee * 100)
    const tender = Purse.tender(s, (q.fee + deposit) * 100)
    const held = tender.paper - paper
    const id = 'pay' + ++s.seq
    const ticket = r?.ticket ?? (deposit ? 'key/' + id : '')
    if (deposit)
      api.assert(
        api.L.post(s.l, ticket, receipt, -deposit * 100, s.t, -held, Purse.method(held, deposit * 100)),
        '前台没收到押金。'
      )
    api.assert(
      api.L.post(s.l, id, q.name, -q.fee * 100, s.t, -paper, Purse.method(paper, q.fee * 100)),
      '请核对房费。'
    )
    if (!r) book(s, { ...q, id }, c.side, ticket)
    else {
      if (s.parking && r.bay?.lot === s.parking.lot && s.parking.local[r.zone]?.grace === r.until) {
        s.parking.local[r.zone].grace = q.until
      }
      r.id = id
      r.stamp = 0
      r.until = q.until
      r.jug = 500
      r.cup = 0
      r.washed = false
    }
    s.l.entries.at(-1).inn = { side: c.side, ticket }
  }
  function checkout(s, api, late = false) {
    const r = s.innRoom
    const ticket = r.ticket && s.l.entries.findLast((row) => row.id === r.ticket)
    api.assert(!r.ticket || ticket, '找不到这张押金小票。')
    const amount = ticket ? bond * 100 : 0
    api.assert(
      api.L.post(
        s.l,
        'out/' + r.id,
        amount ? refund : brass,
        amount,
        s.t,
        -(ticket?.notes || 0),
        ticket?.channel || ''
      ),
      '前台已经收过这把钥匙了。'
    )
    s.l.entries.at(-1).innOut = r.id
    const p = s.parking
    if (p && p.zone === r.zone && !p.hold) {
      const area = p.local[r.zone]
      if (area?.grace === r.until) {
        if (r.bay?.lot === p.lot) area.grace = r.bay.prior
        else if (r.legacy) area.grace = s.t
      }
      for (const k of ['next', 'scan'])
        if (p[k] === r.until) p[k] = Math.max(s.t, area?.grace || 0, area?.permit || 0)
    }
    const message =
      (late ? '到点销卡。' : '前台把房号从黑板上擦掉了。') +
      (amount ? '押金 ¥' + bond + ' 已原路退回。' : '前台收回了钥匙，没有押金。')
    api.note(s, Shangnanze.lodging(r.zone) + ' · 退房', message)
    if (s.innShift) s.innShift = { zone: r.zone, stage: 'receipt', id: r.id }
    delete s.innRoom
  }
  function settle(s, api) {
    if (s.innRoom?.alarm?.at <= s.t) s.innRoom.alarm = null
    if (s.innRoom && (s.t >= s.innRoom.until || s.t >= W.end || s.mode === 'end')) checkout(s, api, true)
  }
  function offer(s) {
    const r = s.innRoom
    if (!r || !ready(s)) return Winter.quote(s, 'hotel')
    const q = Winter.quote(s, 'hotel', 1440)
    if (r.until >= W.end) return { ...q, open: false, reason: '冬季营业到期。' }
    if (r.until - s.t > 12 * H) return { ...q, open: false, reason: W.when(r.until - 12 * H) + ' 起办续住。' }
    return q
  }
  const aligned = (s) => profileHere(s).marks.every((m, i) => m === s.innRoom.ends[i])
  const ring = (s) => (room(s) && s.innRoom.alarm?.at > s.t ? (s.innRoom.alarm.at - s.t) / 60 : null)
  const duration = (s) => (Repose.presets.includes(s.innRoom.alarm) ? s.innRoom.alarm : undefined)
  function issue(s) {
    const r = s.innRoom
    return !r.inspected
      ? '先掀开被面看看。'
      : !aligned(s)
        ? '两边的被角还没对齐。'
        : !r.pillow
          ? '枕头还在手上。'
          : r.alarm === null
            ? '床头钟的闹铃还没拨。'
            : ''
  }
  function act(s, action, value = '', api) {
    const c = s.innShift
    const check = api.assert
    const n = api.index(value)
    if (!c) {
      check(action === 'bell' && windows[s.loc] && !busy(s), '先到旅店前台。')
      check(value === '' || Repose.presets.includes(n), '再看看闹钟。')
      const paid = Winter.current(s)
      const active = paid?.kind === 'hotel'
      if (active && !s.innRoom) book(s, paid, 2, '', true)
      s.innShift = {
        stage: active ? 'hall' : 'desk',
        zone: s.loc,
        side: active ? s.innRoom.side : -1,
        heard: false,
        read: false,
        minutes: value === '' ? 0 : n,
        page: 'chamber',
        receiver: false,
      }
      return
    }
    if (action === 'leave') {
      if (ready(s)) s.innRoom.plug = -1
      delete s.innShift
      return
    }
    if (c.stage === 'desk') {
      if (action === 'look') {
        check(range(n, 0, 2), '没有这间房。')
        c.side = n
        c.read = c.heard = false
        return
      }
      check(c.side >= 0, '先在柜上挑个房号。')
      if (action === 'listen') {
        c.heard = true
        return
      }
      if (action === 'flip') {
        c.read = !c.read
        return
      }
      const q = Winter.quote(s, 'hotel')
      check(action === 'sign' && c.read && n === key(s, c.side), '翻到背面，核对房号再签字。')
      check(q.open && !q.covered, q.reason)
      Winter.checkin(s, 'hotel', 0, api)
      c.stage = 'hall'
      return
    }
    check(ready(s) && Winter.current(s)?.id === s.innRoom.id, '房卡已经失效。')
    const r = s.innRoom
    const p = profileHere(s)
    if (c.stage === 'counter') {
      if (action === 'renew') {
        const q = offer(s)
        check(q.open && !q.covered, q.reason)
        Winter.checkin(s, 'hotel', 1440, api)
        c.stage = 'hall'
        return
      }
      if (action === 'hall') {
        c.stage = 'hall'
        return
      }
      check(action === 'return' && n === p.num, '请把钥匙放进还卡槽。')
      return checkout(s, api)
    }
    if (c.stage === 'hall') {
      if (action === 'counter') {
        c.stage = 'counter'
        return
      }
      check(action === 'door', '先回到房门口。')
      check(n === p.num, (p.side === 2 ? '钥匙插不进去。' : '门上亮了红灯。') + '再对一眼房号。')
      c.stage = 'room'
      c.page = 'chamber'
      return
    }
    check(c.stage === 'room', '先找对房间。')
    function spend(min) {
      const end = s.t + min * 60,
        limit = Math.min(r.until, W.end)
      check(end < limit || (end === limit && action === 'sit'), '时间不够，前台在催退房了。')
      api.indoors(s, min)
      return s.mode === 'city' && s.innRoom === r
    }
    if (action === 'hall') {
      c.stage = 'hall'
      c.receiver = false
      c.page = 'chamber'
      r.plug = -1
      return
    }
    if (action === 'page') {
      check(panels.includes(value), '房里没有这东西。')
      c.page = value
      c.receiver = false
      return
    }
    check(spot(action) === c.page, '先走到跟前。')
    if (action === 'receiver') {
      c.receiver = !c.receiver
      return
    }
    if (action === 'strip') {
      check(!r.curtain && range(n, 0, 3) && n !== r.strip, '拉开窗帘，挑一处窗缝。')
      if (spend(1)) {
        r.strip = n
        api.note(
          s,
          '封窗胶条',
          draft(s)
            ? '纸条还在抖。贴偏了，可以揭下来再试。'
            : p.latch
              ? '风声一点点小了，纸条也垂下来了。'
              : '玻璃原本就严实。'
        )
      }
      return
    }
    if (action === 'stamp') {
      check(!r.stamp, '这一页盖过了。')
      if (spend(1)) {
        r.stamp = s.t
        const i = s.l.entries.findLastIndex((row) => row.id === r.id)
        s.l.entries[i] = { ...s.l.entries[i], innStamp: s.t }
        const count = new Set(souvenirs(s).map((row) => row.stay.zone)).size
        api.note(
          s,
          '旅店留念章',
          Shangnanze.lodging(s.loc) +
            ' · ' +
            p.num +
            ' 室。' +
            (count === 10 ? '十间旅店，印泥用完的那天也盖满了。' : '本子上有 ' + count + ' 家旅店的印记。')
        )
      }
      return
    }
    if (action === 'inspect') {
      r.inspected = true
      return
    }
    if (action === 'tuck') {
      check(r.inspected && typeof value === 'string' && /^[01]\.[0-4]$/.test(value), '掀开被角再理。')
      const [i, pos] = value.split('.').map(Number)
      check(pos !== r.ends[i], '被角还在原处。')
      r.ends[i] = pos
      if (pos !== p.marks[i]) {
        r.pillow = ''
        if (spend(1)) api.note(s, '床脚', '没压到绣线，床单又皱了。')
      }
      return
    }
    if (action === 'pillow') {
      check(r.inspected && aligned(s), '先把两条绣线对齐。')
      check(['wall', 'window'].includes(value), '别把枕头丢地上。')
      r.pillow = value
      return
    }
    if (action === 'linen') {
      check(r.inspected && !r.linen && value !== '' && range(n, 0, 2), '掀开被面，再到架上选一床。')
      check(!(r.rejected & (1 << n)), '这床刚看过。')
      if (n !== p.fold) {
        if (spend(1)) {
          r.rejected = (r.rejected || 0) | (1 << n)
          api.note(
            s,
            '布草架',
            n === p.wet ? '角上的水印还没干，贴着脸有些凉。' : '只铺得开半张床。翻过来一看，是给小孩的。'
          )
        }
      } else if (spend(7)) {
        r.linen = true
        r.pillow = ''
        r.ends = [...p.creases].reverse()
        api.note(s, '换床单', '新的一套还有烘干机的热乎气。')
      }
      return
    }
    if (action === 'wool') {
      check(r.inspected, '先掀开被面。')
      if (spend(2)) r.wool = !r.wool
      return
    }
    if (action === 'valve') {
      check(range(n, 0, 2), '阀门拧不动了。')
      r.valve = n
      return
    }
    if (action === 'seal') {
      r.sealed = !r.sealed
      return
    }
    if (action === 'curtain') {
      r.curtain = !r.curtain
      return
    }
    if (action === 'call') {
      check(c.receiver, '先拿起听筒。')
      check(r.side === 1 && r.hush <= s.t, '走廊里没人说话。')
      const t = timetable(s)
      check(s.t >= t.tvAt - 3 * H && s.t < t.tvAt + 1800, '电话那头说隔壁还没开电视。')
      if (spend(3)) {
        r.hush = t.tvAt + 1800
        c.receiver = false
        api.note(s, '前台回电', '“人家拿的空调遥控器，越按屋里越热。现在关上了。”')
      }
      return
    }
    if (action === 'probe') {
      check(range(n, 0, 1), '插座在床头和写字台旁。')
      r.probes |= 1 << n
      return
    }
    if (action === 'plug') {
      if (value === 'off') {
        check(r.plug !== -1, '已经拔了。')
        r.plug = -1
        return
      }
      check(range(n, 0, 1) && r.probes & (1 << n) && r.plug < 0, '先看看插座。')
      const problem = socket(s, n)
      check(!problem, problem)
      r.plug = n
      r.charging = false
      return
    }
    if (action === 'tap') {
      check(range(n, 0, 8), '拧过头了。')
      r.tap = n
      return
    }
    if (action === 'wash') {
      const q = supply(s)
      check(!r.washed && !q.reason, q.reason || '浴巾已经湿透了。')
      if (spend(q.minutes)) {
        const now = supply(s)
        if (now.reason) api.note(s, '水管一抖', '水温变了，赶紧关了花洒。')
        else {
          r.washed = true
          s.warmUntil = Math.max(s.warmUntil, s.t + H)
          s.relax = Math.max(s.relax, 12)
          s.chill = Math.max(0, (s.chill || 0) - 12)
          api.note(s, '热水澡', '干毛巾一裹，手指终于能打弯了。')
        }
      }
      return
    }
    if (action === 'pour') {
      check([125, 250].includes(n) && n <= r.jug && n + r.cup <= 250, '杯子盛不下了。')
      r.jug -= n
      r.cup += n
      return
    }
    if (action === 'drink') {
      check(r.cup > 0, '杯子空着。')
      const problem = Hydration.gate(s, r.cup)
      check(!problem, problem)
      if (spend(1)) {
        Metabolism.sip(s, r.cup)
        api.note(s, '床头的水', '喝了 ' + r.cup + ' 毫升白开水。')
        r.cup = 0
      }
      return
    }
    if (action === 'toilet') {
      check(Hydration.urge(s) > 0, '这会儿没尿意。')
      if (spend(5)) {
        Hydration.relieve(s)
        api.note(s, '卫生间', '关上门，排风扇还在转。')
      }
      return
    }
    if (action === 'alarm') {
      if (typeof value === 'string' && /^at\d{1,4}$/.test(value)) {
        const m = Number(value.slice(2))
        check(range(m, 0, 1439) && m % 5 === 0, '每小格五分钟。')
        const t = Math.floor(s.t / D) * D + m * 60
        const at = t > s.t ? t : t + D
        check(at <= s.t + 570 * 60, '发条最多走九个半钟头。')
        r.alarm = { at }
      } else {
        check(n === 0 || Repose.presets.includes(n), '闹钟还没拨到位。')
        r.alarm = n
      }
      return
    }
    if (action === 'sit') {
      check([30, 60, 180, 360].includes(n), '窗外天色变了。')
      const minutes = Math.min(n, (r.until - s.t) / 60, (W.end - s.t) / 60)
      if (spend(minutes)) api.note(s, '窗帘背后', ambient(s).morning)

      return
    }
    if (action === 'lights') {
      const problem = issue(s)
      check(!problem, problem)
      Repose.act(s, 'hotel', duration(s), api)
      if (s.innRoom === r) {
        if (!ring(s)) r.alarm = null
        c.page = s.dream?.reason === 'urge' ? 'sink' : 'lamp'
      }
      return
    }
    check(false, '房里没有这东西。')
  }
  function bills(s) {
    let current
    const entries = s.l.entries
    for (let i = 0; i < entries.length; i++) {
      const row = entries[i]
      if (row.label === receipt || row.id.startsWith('key/')) {
        const next = entries[i + 1]
        const paper = -(row.notes || 0)
        if (
          row.kind !== 'cash' ||
          row.label !== receipt ||
          row.amount !== -bond * 100 ||
          !range(paper, 0, bond * 100) ||
          row.channel !== Purse.method(paper, bond * 100) ||
          next?.inn?.ticket !== row.id ||
          next.at !== row.at ||
          next.stay?.kind !== 'hotel' ||
          row.id !== 'key/' + next.id ||
          next.stay.start !== row.at
        )
          return false
      }
      if (
        row.innStamp !== undefined &&
        (row.stay?.kind !== 'hotel' || !range(row.innStamp, row.at + 1, Math.min(row.stay.start + D, s.t)))
      )
        return false
      if (row.inn !== undefined && row.stay?.kind !== 'hotel') return false
      if (row.stay) {
        const { start, kind, zone } = row.stay
        const q = row.inn
        const continuing = current && row.at < current.until
        if (current?.modern && !continuing) return false
        if (kind !== 'hotel') {
          current = null
          continue
        }
        if (!q && (q !== undefined || current?.modern)) return false
        if (q && (!range(q.side, 0, 2) || typeof q.ticket !== 'string' || Object.keys(q).length !== 2))
          return false
        const side = q?.side ?? 2
        const ticket = q?.ticket ?? ''
        if (continuing) {
          if (
            side !== current.side ||
            ticket !== current.ticket ||
            start !== current.until ||
            zone !== current.zone ||
            (q && start - row.at > 12 * H)
          )
            return false
        } else if (price(side) ? ticket !== 'key/' + row.id || entries[i - 1]?.id !== ticket : ticket !== '')
          return false
        current = {
          id: row.id,
          side,
          ticket,
          zone,
          modern: !!q,
          stamp: row.innStamp || 0,
          legacy: !q || !!(continuing && current.legacy),
          began: continuing ? current.began : start,
          until: start + D,
          deposit: continuing ? current.deposit : ticket ? entries[i - 1] : null,
        }
      }
      if (row.innOut !== undefined || row.label === refund || row.label === brass || row.id.startsWith('out/')) {
        if (
          !current ||
          row.innOut !== current.id ||
          row.id !== 'out/' + current.id ||
          row.kind !== 'cash' ||
          row.at > current.until ||
          row.at < current.began ||
          row.at < current.stamp ||
          row.stay
        )
          return false
        const entry = current.deposit
        if (
          row.label !== (entry ? refund : brass) ||
          row.amount !== -(entry?.amount || 0) ||
          (row.notes || 0) !== -(entry?.notes || 0) ||
          (row.channel || '') !== (entry?.channel || '')
        )
          return false
        current = null
      }
    }
    const r = s.innRoom
    if (r === undefined) return !current?.modern
    if (
      !current ||
      !r ||
      Array.isArray(r) ||
      current.until <= s.t ||
      r.id !== current.id ||
      r.zone !== current.zone ||
      r.until !== current.until ||
      r.began !== current.began ||
      r.legacy !== current.legacy ||
      r.side !== current.side ||
      r.stamp !== current.stamp ||
      r.ticket !== current.ticket
    )
      return false
    if (
      !['inspected', 'linen', 'wool', 'sealed', 'curtain', 'charging', 'washed'].every(
        (k) => typeof r[k] === 'boolean'
      ) ||
      !Array.isArray(r.ends) ||
      r.ends.length !== 2 ||
      !r.ends.every((e) => range(e, 0, 4)) ||
      !['', 'wall', 'window'].includes(r.pillow) ||
      (r.bay !== undefined &&
        (!range(r.bay?.lot, 0, Number.MAX_SAFE_INTEGER) ||
          !range(r.bay?.prior, 0, s.t + 2 * D) ||
          Object.keys(r.bay).length !== 2)) ||
      !range(r.valve, 0, 2) ||
      !range(r.hush, 0, s.t + D) ||
      !range(r.probes, 0, 3) ||
      !range(r.plug, -1, 1) ||
      !range(r.tap, 0, 8) ||
      !range(r.strip, -1, 3) ||
      !range(r.jug, 0, 500) ||
      !range(r.cup, 0, 250) ||
      r.jug + r.cup > 500 ||
      r.jug % 125 ||
      r.cup % 125 ||
      !(
        r.alarm === null ||
        r.alarm === 0 ||
        Repose.presets.includes(r.alarm) ||
        (range(r.alarm?.at, s.t + 1, s.t + 570 * 60) && !(r.alarm.at % 300) && Object.keys(r.alarm).length === 1)
      )
    )
      return false
    const p = profile(s.loc === r.zone ? s : { ...s, loc: r.zone }, r.side, r.began)
    if (r.rejected !== undefined && (!range(r.rejected, 0, 7) || r.rejected & (1 << p.fold))) return false
    if (r.hush && (r.side !== 1 || r.hush < r.began || r.hush % D !== (p.show * 60 + 1800) % D)) return false
    if (
      !r.inspected &&
      (r.rejected || r.pillow || r.linen || r.wool || r.ends.some((v, i) => v !== p.creases[i]))
    )
      return false
    if (r.pillow && r.ends.some((v, i) => v !== p.marks[i])) return false
    return r.plug < 0 || (room(s) && r.plug === p.slot && !!(r.probes & (1 << r.plug)) && !Charging.connected(s))
  }
  function valid(s) {
    if (!bills(s)) return false
    const c = s.innShift
    if (c === undefined) return true
    if (!c || s.mode !== 'city' || s.inside || busy(s) || c.zone !== s.loc || !windows[c.zone]) return false
    if (c.stage === 'receipt')
      return (
        !s.innRoom &&
        typeof c.id === 'string' &&
        s.l.entries.some(
          (row) =>
            row.innOut === c.id &&
            row.at === s.t &&
            s.l.entries.some((line) => line.id === c.id && line.stay?.zone === s.loc)
        )
      )
    if (
      typeof c.heard !== 'boolean' ||
      typeof c.read !== 'boolean' ||
      typeof c.receiver !== 'boolean' ||
      (c.receiver && (c.stage !== 'room' || c.page !== 'phone')) ||
      !panels.includes(c.page) ||
      !(c.minutes === 0 || Repose.presets.includes(c.minutes))
    )
      return false
    if (c.stage === 'desk') return !ready(s) && range(c.side, -1, 2) && (c.side >= 0 || (!c.heard && !c.read))
    return ['hall', 'room', 'counter'].includes(c.stage) && ready(s) && s.innRoom.side === c.side
  }
  globalThis.Inn = Object.freeze({
    bond,
    windows,
    sides,
    profile,
    profileHere,
    spot,
    draft,
    souvenirs,
    noise,
    knock,
    ambient,
    climate,
    supply,
    socket,
    charge,
    collect,
    settle,
    offer,
    aligned,
    ring,
    duration,
    issue,
    act,
    valid,
  })
})()

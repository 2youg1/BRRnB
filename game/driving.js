;(() => {
  'use strict'

  const lanes = ['left', 'ahead', 'right']
  const sides = ['left', 'right']
  const checkpoints = (j) => 3 + Number(j.km >= 11) + Number(j.km >= 23) + Number(j.km >= 35)
  const middle = (j) => Math.floor(checkpoints(j) / 2)
  const outbound = (j) => j.first - (j.wait || 0)
  const exits = (j, c) => (c.back ? outbound(j) : c.span)
  const turning = (j, c) => c.back && c.step >= middle(j)
  const clear = () => ({ mirror: '', brake: false, beam: false, cloth: false, missed: false })
  const panel = () => ({ blade: false, demist: 0, warm: 0, report: '', ...clear() })
  const create = (j, step) => ({ step, span: j.left, back: false, ...panel() })
  const active = (s) => !!s.bench?.cab && !s.bench.cab.done
  const truck = (s) => ({
    from: s.job.from,
    to: s.job.to,
    started: s.job.attendance.start,
    km: s.job.route.km,
    freight: true,
    cab: s.bench.cab,
  })
  const freightStep = (s) => (s.bench.step + 1 === s.bench.segments ? checkpoints(s.job.route) - 1 : 0)
  function freight(s, minutes) {
    const { blade, demist, warm } = s.bench.cab || panel()
    s.bench.cabVersion = 1
    s.bench.cab = { ...panel(), blade, demist, warm, step: freightStep(s), done: !minutes }
  }
  const cab = (j) => j.cab ?? create(j, middle(j))
  function left(j, c, i = c.step) {
    const mid = middle(j)
    return i < mid
      ? exits(j, c) + Math.ceil(((outbound(j) - 1) * (mid - i)) / mid)
      : Math.ceil((exits(j, c) * (checkpoints(j) - i)) / (checkpoints(j) - mid))
  }
  function start(j) {
    j.cab = create(j, 0)
    j.left = left(j, j.cab)
  }
  function distance(j, c, i = c.step) {
    const mid = middle(j)
    const km = j.km ?? 2
    const half =
      i <= mid ? 1 + Math.floor(((km - 1) * i) / mid) : km + Math.floor((km * (i - mid)) / (checkpoints(j) - mid))
    return half / 2
  }
  const remaining = (j) => (j.km ? j.km - distance(j, cab(j)) : undefined)
  function position(j) {
    const c = cab(j)
    const part = distance(j, c) / (j.km ?? 2)
    return turning(j, c) ? 1 - part : part
  }
  const canReturn = (j) => !cab(j).back && cab(j).step <= middle(j) && !cab(j).missed
  function route(s, j, c) {
    const network = Shangnanze.network(W.zones, W.forecast({ ...s, t: j.started }).storm)
    const stops = Shangnanze.itinerary(network, j.from, j.to)
    const total = network[j.from][j.to].km
    const at = total * position(j)
    const back = turning(j, c)
    if (back) stops.reverse()
    let edge,
      index = 0,
      travelled = 0
    const here = back ? total - at : at
    for (; index < stops.length - 1; index++) {
      edge = network[stops[index]][stops[index + 1]]
      if (travelled + edge.km > here || index === stops.length - 2) break
      travelled += edge.km
    }
    const from = stops[index],
      to = stops[index + 1]
    return {
      zone: here - travelled < edge.km / 2 ? from : to,
      road: edge.via,
      next: index + 2 < stops.length ? network[to][stops[index + 2]].via : '',
      target: back ? j.from : j.to,
    }
  }
  const mirrors = ['黄顶出租', '冷藏车', '送餐车', '小面包']
  const reports = {
    yield: '刹住车，等到最后一截车尾滑出视野。',
    zebra: '车停稳了。最后一个人把围巾往上提了提，走上人行道。',
    slow: '轮胎压着白线慢慢滚，前面看得清了。',
    panic: '一脚急刹。捡起滚到脚垫下的水瓶时，后面的车已经走完了。',
    knock: '哐当！下车摸过四条胎，气还足。杯架上的茶洒了半杯。',
    crawl: '贴着坑沿蹭过去，底盘没磕着。',
    missed: '出口从车窗边溜了过去。掉头匝道开着，蓝牌子上多了条回线。',
    fan: '风口对准前窗。雾边退下去，留下一弯旧吸盘印。',
    warm: '热风从鞋面往上爬，方向盘也没那么凉了。',
    cloth: '擦出一块透亮的玻璃，布角湿了。',
    blade: '拨到间歇档。雨刷刮开两道扇面。',
    beam: '远光一闪，修路的反光片从黑地里跳了出来。',
    back: '回车道在半程的分隔带，跟着返程牌走。',
    turned: '绕过分隔带，远处又看见来时的路灯。',
    merge: '地上的虚线从车底退了出去，顺利并入车流。',
    dodge: '让开坑沿，后轮也过去了。',
    turn: '转向灯弹回来了。',
    pass: '穿过路口，斑马线落在后面。',
    straight: '路牌从头顶掠过，顺着主路往前。',
    stop: '热水壶烧开了第二遍。暖房的灯还亮着。',
  }
  const report = (c) => reports[c.report] || ''
  function observe(s) {
    const j = s.journey || truck(s)
    const c = cab(j)
    const { step, brake, missed, mirror } = c
    const r = route(s, j, c)
    const w = W.weather(s, s.t, r.zone)
    const rand = WorldSeed.stream(
      s.seed,
      'journey.traffic',
      j.started,
      j.from,
      j.to,
      step,
      Number(turning(j, c)),
      Number(missed)
    )
    const n = checkpoints(j)
    const obstacle = WorldSeed.stream(s.seed, 'journey.works', j.started, j.from, j.to, Number(turning(j, c)))(2)
      ? 'hole'
      : 'cross'
    const kind =
      missed || step === n - 1 || (n >= 5 && step === 2)
        ? 'sign'
        : step === 0
          ? 'merge'
          : step === 1 || (n === 6 && step === 4)
            ? obstacle
            : obstacle === 'hole'
              ? 'cross'
              : 'hole'
    const night = !W.daylight(s)
    const wet = w.storm || w.precip > 0 || w.sky === '小雪'
    const spray = wet && !c.blade
    const fog =
      !c.cloth &&
      c.demist <= s.t &&
      (s.cabin?.water >= 9 || (w.temp < -9 && (step % 2 === 0 || w.storm)) || (wet && w.temp < 2 && !step))
    const unlit = kind === 'hole' && night && !c.beam && !brake
    const obscured = spray || fog || unlit
    const barrier = sides[rand(2)]
    const fenced = kind === 'merge' || (kind === 'hole' && rand(3) !== 0)
    const blocked = !obscured && fenced ? barrier : ''
    const traffic = [rand(3), rand(3)]
    const vehicle = mirrors[rand(mirrors.length)]
    const wide = !!j.freight && kind === 'sign'
    const passing =
      !brake && (kind === 'merge' || kind === 'hole' || wide) && mirror && traffic[sides.indexOf(mirror)] === 0
        ? vehicle
        : ''
    const goal = c.back && !turning(j, c) ? '回车道' : step === n - 1 || !r.next ? W.zones[r.target][0] : r.next
    const other = W.zones
      .map(([name]) => name)
      .filter((name) => name !== goal && name !== W.zones[r.target][0] && name !== W.zones[r.zone][0])
    const signs =
      kind === 'sign' && !obscured ? [other.splice(rand(other.length), 1)[0], other[rand(other.length)]] : []
    if (signs.length) signs.splice(rand(3), 0, goal)
    const v = Energy.status(s)
    const cost = (units) => ({ units, text: units / 1000 + ' ' + v.unit, available: v.usable >= units })
    const gust = w.gust >= 12 && /桥|江|湾|岭/.test(r.road)
    const ice = w.storm && step > 0
    const caution = !brake && (kind === 'cross' || ice || gust)
    return {
      ...r,
      started: j.started,
      wide,
      c,
      kind,
      night,
      w,
      spray,
      fog,
      unlit,
      obscured,
      blocked,
      passing,
      signs,
      goal,
      gust,
      ice,
      caution,
      side: mirror === 'left' ? '左' : '右',
      reverse: turning(j, c),
      report: report(c),
      tipsy: Metabolism.intoxicated(s),
      fan: cost(v.ev ? (v.heatpump ? 120 : 180) : 36),
      warm: cost(v.ev ? (v.heatpump ? 220 : 340) : 65),
      loop: cost(v.rate),
      available: v.available + ' ' + v.unit,
    }
  }
  function steer(s, a, api, leg) {
    const j = s.journey || truck(s)
    const c = (j.cab ??= cab(j))
    const { assert, note } = api
    const q = observe(s)
    if (a === 'back') {
      assert(!j.freight && canReturn(j), j.freight ? '车上有货，要按运单交车。' : '已经过了回车道。')
      c.back = true
      c.report = 'back'
      if (turning(j, c)) Object.assign(c, clear(), { report: 'turned' })
      j.left = left(j, c)
      return
    }
    if (a === 'lmirror' || a === 'rmirror') {
      c.mirror = a === 'lmirror' ? 'left' : 'right'
      return
    }
    if (a === 'blade') {
      assert(!c.blade, '雨刷已经在间歇档。')
      c.blade = true
      c.report = 'blade'
      return
    }
    if (a === 'cloth') {
      assert(q.fog, '前窗内侧还透亮。')
      c.cloth = true
      if (s.cabin) Moisture.wipe(s.cabin, 12)
      c.report = 'cloth'
      return
    }
    if (a === 'demist' || a === 'warm') {
      const fan = a === 'demist'
      const power = fan ? q.fan : q.warm
      assert(c[a] <= s.t, '风口还吹着热气。')
      Energy.auxiliary(s, power.units, api)
      c[a] = s.t + (fan ? 20 : 15) * 60
      const cabin = Moisture.ensure(s, W)
      if (fan) {
        cabin.glass = Math.min(69, cabin.glass + 9)
        Moisture.wipe(cabin, 35)
      } else cabin.temp = Math.min(69, cabin.temp + 8)
      c.report = fan ? 'fan' : 'warm'
      note(s, fan ? '前窗除雾' : '脚边暖风', '用掉 ' + power.text + '。')
      return
    }
    if (a === 'beam') {
      assert(q.unlit && !q.fog && !q.spray, '会车时用近光。')
      c.beam = true
      c.report = 'beam'
      return
    }
    if (a === 'brake') {
      assert(!c.brake, '车已经慢下来了。')
      c.brake = true
      c.report = q.kind === 'cross' ? 'zebra' : q.passing ? 'yield' : 'slow'
      if (!q.caution && !q.passing) leg(s, 1, api, 0)
      return
    }
    assert(lanes.includes(a), '方向盘还在手里。')
    assert(!q.fog, '前窗内侧白了，得先擦开或吹散雾气。')
    assert(!q.spray, '雨点和雪粒糊在外侧，拨一下雨刷。')
    assert(!q.unlit, '近光照不到坑沿。先闪一下远光或减速。')
    const lateral = a !== 'ahead'
    const around = q.kind === 'merge' || q.kind === 'hole'
    if (around) {
      assert(a !== q.blocked, '锥桶挡住这条车道了。')
      assert(lateral || q.kind === 'hole', '前面车道收窄，要并线了。')
    }
    if (lateral && (around || q.wide))
      assert(c.mirror === a, (a === 'left' ? '左' : '右') + '边是盲区，先看那边的后视镜。')
    if (q.caution || (lateral && q.passing)) {
      c.brake = true
      c.report = 'panic'
      leg(s, 3, api, 0)
      if (s.mode !== 'end') note(s, '急刹 · 3 分钟', reports.panic)
      return
    }
    if (q.kind === 'cross') assert(!lateral, '人行横道两边是路缘石。')
    if (q.kind === 'sign' && q.signs[lanes.indexOf(a)] !== q.goal) {
      assert(!c.missed, '匝道尽头有挡杆，沿返向牌才能汇回主路。')
      assert(q.loop.available, '油电只够走原路，不能再绕圈了。')
      Energy.auxiliary(s, q.loop.units, api)
      Object.assign(c, clear(), { missed: true, report: 'missed' })
      leg(s, 5, api, 1)
      if (s.mode !== 'end') note(s, '错过路口', '绕行 1 公里，耽搁 5 分钟，用掉 ' + q.loop.text + '。')
      return
    }
    let report =
      q.kind === 'merge'
        ? 'merge'
        : q.kind === 'hole'
          ? 'dodge'
          : q.kind === 'sign'
            ? lateral
              ? 'turn'
              : 'straight'
            : 'pass'
    if (q.kind === 'hole' && !lateral) {
      const slow = c.brake
      report = slow ? 'crawl' : 'knock'
      leg(s, slow ? 1 : 6, api, 0)
      if (s.mode === 'end') return
      note(s, slow ? '低速过坑 · 1 分钟' : '停车看胎 · 6 分钟', reports[report])
    }
    if (j.freight) {
      c.report = report
      return 'passed'
    }
    const km = j.km ? distance(j, c, c.step + 1) - distance(j, c) : undefined
    leg(s, j.left - left(j, c, c.step + 1), api, km)
    if (s.mode === 'end') return
    c.step++
    if (c.step === checkpoints(j)) return c.back ? 'back' : 'arrive'
    Object.assign(c, clear(), { report: c.back && c.step === middle(j) ? 'turned' : report })
    j.left = left(j, c)
  }
  const int = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max
  function validPanel(s, c, template) {
    return (
      !!c &&
      !Array.isArray(c) &&
      Object.keys(c).length === Object.keys(template).length &&
      Object.keys(template).every((k) => typeof template[k] === typeof c[k]) &&
      (!c.report || Object.hasOwn(reports, c.report)) &&
      (!c.mirror || sides.includes(c.mirror)) &&
      int(c.demist, 0, s.t + 1200) &&
      int(c.warm, 0, s.t + 900)
    )
  }
  function validFreight(s, minutes) {
    const { cab: c, started } = s.bench
    return (
      !!s.job.attendance &&
      validPanel(s, c, { ...panel(), step: 0, done: false }) &&
      (s.mode === 'end' ||
        (c.step === freightStep(s) &&
          (!c.missed || c.step === checkpoints(s.job.route) - 1) &&
          c.done === (!minutes || (c.step ? ['turn', 'straight'].includes(c.report) : c.report === 'merge')) &&
          (!c.done || s.t >= started + minutes * 60)))
    )
  }
  function valid(s, j) {
    const c = j.cab
    if (c === undefined) return j.bus || s.mode === 'end' || s.t >= j.started + j.first * 60
    return (
      !j.bus &&
      validPanel(s, c, create(j, 0)) &&
      int(c.step, 0, checkpoints(j) - 1) &&
      int(c.span, 1, 1439) &&
      (!j.km || outbound(j) - c.span === 0 || outbound(j) - c.span === 1) &&
      (!c.missed || c.step === checkpoints(j) - 1 || (c.step === 2 && checkpoints(j) >= 5)) &&
      j.left === left(j, c) &&
      (s.mode === 'end' || s.t >= j.started + (j.first + exits(j, c) - j.left) * 60)
    )
  }
  globalThis.Driving = Object.freeze({
    start,
    observe,
    report,
    steer,
    valid,
    position,
    remaining,
    canReturn,
    active,
    freight,
    validFreight,
  })
})()

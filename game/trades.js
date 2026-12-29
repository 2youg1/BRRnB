;(() => {
  'use strict'
  const data = [
    [
      0,
      '量规复检员',
      8,
      15,
      240,
      115,
      0,
      '',
      135,
      9,
      '检验台的红灯一直亮。新来的那筐螺帽上有油，量规滑过去得太轻。',
      '擦净再一只只复测',
      '直接拿通止规抽一成',
      20,
      18,
      '漏出一枚滑牙的。整筐回到你手里，复检费从件钱里退。',
      '下班时，每一张合格证上都有一小块你的指纹。',
    ],
    [
      0,
      '冰台司秤',
      4,
      10,
      270,
      167,
      0,
      'gloves',
      310,
      16,
      '两筐冻虾共用一张单。一筐结了冰壳，筐底的水还没滴干。',
      '分筐沥水，重打小票',
      '按老筐的皮重赶下一车',
      25,
      24,
      '冰水进了袖口。货主回来重称，少计了一筐工钱。',
      '最后一筐过完秤，天光才爬上吊机。',
    ],
    [
      0,
      '布草熨烫工',
      9,
      18,
      210,
      102,
      0,
      '',
      175,
      8,
      '机尾刚吐出床单，下一条边就往里卷。最后一车是加急单。',
      '两人叠角，轮换站位',
      '自己加一档滚速',
      15,
      17,
      '这一批多了条死褶，加急的活退成普通件。',
      '闭上眼，整条街还在一下一下变白。',
    ],
    [
      0,
      '夜间橱窗陈列',
      14,
      20,
      275,
      195,
      1,
      'experience',
      212,
      12,
      '灯箱上少了两颗定位销。模特的影子正好投在促销价上。',
      '领零件，按图重装',
      '挪动底座，抢拍验收照',
      25,
      28,
      '从正门看去，灯箱挡了价签。你又拆了一回。',
      '你从街对面看了一眼，橱窗里的人都有家可回。',
    ],
    [
      0,
      '失物编目员',
      6,
      16,
      230,
      128,
      0,
      '',
      108,
      6,
      '一黑一蓝两只手套，失主都说是同一副。末班车的失物袋还在等。',
      '拍下缝补位置分开登记',
      '先按成对物品入库',
      15,
      12,
      '两个寻物号撞在一起，补录占掉计件奖。',
      '登记表的最后一栏是空的。没有人来认它。',
    ],
    [
      1,
      '回单调度',
      6,
      17,
      330,
      224,
      2,
      'experience',
      182,
      11,
      '两辆晚点的空车都要回北岸。系统只允许改一次目的地。',
      '等交接，挨辆核对尾号',
      '把两张回单并入一条线',
      30,
      38,
      '一张回单过了零点才生效。等调度改完，热水早凉了。',
      '灯牌上的两个车号一起熄灭，调度室暗了一半。',
    ],
    [
      1,
      '船壳拓印工',
      6,
      13,
      310,
      237,
      3,
      'tool',
      335,
      19,
      '编号藏在一道旧漆下。钢板上起了白霜，纸刚贴上去就软了。',
      '刮净浮漆，换纸拓两遍',
      '用侧光一次拓完整行',
      30,
      35,
      '编号的尾数像两个字，验船员只收半张计件单。',
      '粗铅笔滚进船坞，过了许久才听到落地声。',
    ],
    [
      0,
      '婚宴传菜',
      9,
      15,
      260,
      144,
      0,
      '',
      255,
      14,
      '两家都姓吴，门口的花写反了。手上的汤只剩一圈热气。',
      '回传菜口重对桌卡',
      '跟着端凉菜的人上楼',
      15,
      23,
      '两盘汤得端回楼下。鞋尖吸饱了水，补贴也没了。',
      '客人散得太快。桌心还亮着一对电池蜡烛。',
    ],
    [
      0,
      '旧刊修补员',
      8,
      14,
      190,
      108,
      1,
      '',
      90,
      5,
      '一本停刊的建筑杂志里夹着剪报。原订线正好穿过一列人名。',
      '把剪报另装透明袋',
      '照旧孔批量装订',
      20,
      13,
      '一行姓名装进书脊。剔完线，下午的计件数少了一本。',
      '剪报边缘的锯齿把下午的阳光切得很细。',
    ],
    [
      3,
      '坡道清雪员',
      5,
      11,
      215,
      164,
      0,
      'jacket',
      340,
      21,
      '背阴处的坡道结了薄冰，前头已经排起一列校车。',
      '封一半路，分段铺砂',
      '先推开车辙，再补人行道',
      25,
      26,
      '薄冰又冻回去，补铲占掉了下一段的件钱。',
      '你走时，第一串脚印绕开了刚撒的砂。',
    ],
    [
      4,
      '行李条码复核',
      0,
      17,
      355,
      251,
      2,
      'badge',
      281,
      13,
      '转盘上的旧条码和今天的只差一位。下一架飞机已落地。',
      '停皮带，扫第二次',
      '把旧签折到提手下面',
      20,
      34,
      '回流线上又出现那只箱子。你补签了三张复核单。',
      '行李带静下来，只有你还在原地踏步。',
    ],
    [
      4,
      '展台灯光装配',
      7,
      15,
      325,
      259,
      3,
      'tool',
      299,
      17,
      '一块磨砂亚克力板让展台暗了一角。开馆还差最后一次联调。',
      '申请换板，重新调焦',
      '移动轨道灯，连试三组',
      35,
      32,
      '投影落到隔壁的商标上。再搭一次梯子，手抖了好一阵。',
      '灯光升起来的时候，所有安装工都退到了布景后面。',
    ],
  ]
  if (!globalThis.Incidents) require('./incidents.js')
  if (!globalThis.DistrictTrades) require('./district-trades.js')
  data.push(...DistrictTrades)
  const requirements = {
    tool: '自备工具箱',
    jacket: '备好外套',
    gloves: '自备劳保手套',
    experience: '任意两天出工记录',
    badge: '场内临时证',
  }
  const all = data.map(
    (
      [site, name, start, finish, min, pay, delay, need, load, risk, story, safe, rush, extra, bonus, bad, good],
      zone
    ) => ({
      zone,
      site,
      name,
      start,
      finish,
      min,
      pay,
      delay,
      need,
      requirement: requirements[need] || '当天登记',
      load,
      risk,
      story,
      safe,
      rush,
      extra,
      bonus,
      bad,
      good,
    })
  )
  const stations = [
    [120, 17, 38, 55],
    [115, 14, 36, 60],
    [95, 13, 34, 45],
    [160, 15, 36, 65],
    [100, 22, 43, 80],
    [195, 20, 42, 70],
    [155, 14, 44, 65],
    [110, 10, 31, 40],
    [90, 23, 45, 85],
    [95, 12, 32, 65],
    [210, 21, 45, 80],
    [145, 12, 36, 70],
    [110, 14, 36, 55],
    [115, 15, 39, 55],
    [160, 13, 35, 65],
    [95, 22, 45, 80],
    [145, 16, 35, 60],
    [130, 18, 44, 70],
    [175, 13, 36, 60],
    [90, 13, 33, 45],
    [115, 20, 40, 75],
    [105, 14, 34, 45],
    [185, 20, 43, 75],
    [115, 20, 40, 70],
  ]
  const roll = (day, zone) => 530000 + day * 32 + zone
  function record(s, z) {
    let done = 0,
      tools = 0
    for (const p of s.punches || []) {
      if (!Dispatch.trade(p)) continue
      if (p.zone === z) done++
      if (all[p.zone]?.need === 'tool') tools++
    }
    const level = Math.min(3, Math.floor(done / 3))
    const supplies = all[z].need === 'tool' && tools > 0 && tools % 5 === 0 ? 95 : 0
    return { done, level, bonusPay: level * 6, supplies }
  }
  const amount = (j, extra = 0) => Math.max(1, j.pay + j.bonusPay - j.supplies + extra)
  function signed(s) {
    const p = s.shift
    if (!p || p.academy) return null
    const prior = p.bonus == null || p.supplies == null ? record(s, p.zone) : null
    return {
      pay: p.price ?? all[p.zone].pay,
      bonusPay: p.bonus ?? prior.bonusPay,
      supplies: p.supplies ?? prior.supplies,
      agency: p.agency || 0,
    }
  }
  const equipped = (s, j) =>
    !j.need || (j.need === 'experience' ? s.workDays.length >= 2 : j.need === 'badge' ? s.badge : s.items[j.need])
  function plan(s, z) {
    const j = all[z],
      d = W.day(s),
      week = s.workDays.filter((a) => a >= d - 5).length
    const building = Blocks.hubs[z],
      inside = building && Blocks.here(s, z) !== 0
    const { done, level, bonusPay, supplies } = record(s, z)
    const allowed = equipped(s, j)
    const agency = Dispatch.loss(s, z),
      listing = Dispatch.status(s, z)
    const extraTime = Incidents.shift(s, z)
    const until = s.t + 60 * (j.min + extraTime + Math.max(j.extra + 15, stations[z][3]))
    const review = Admission.site(s, { ...j, listing, allowed, inside, until })
    const reason = review.reason
    const strain =
      (W.tired(s) ? 12 : 0) + Math.min(14, Math.floor((s.strain || 0) / 24)) + Math.max(0, week - 3) * 4
    const weather = [1, 6, 9, 13, 17, 18, 21].includes(z) && W.forecast(s).storm ? 12 : 0
    const risk = j.risk + Workload.penalty(s, j) + Physiology.workDelay(s) / 5 + strain + weather - level * 2
    const market = Market.quote(s, z, j.pay)
    const locked = s.shift?.zone === z ? signed(s) : null
    return {
      ...j,
      pay: market.price - agency,
      market,
      agency,
      listing,
      supplies,
      level,
      review,
      reason,
      done,
      allowed,
      inside,
      bonusPay,
      ...locked,
      first: stations[z][0] + extraTime,
      extraTime,
      pressure: strain > 0,
      weather,
      risk,
    }
  }
  const spent = (q) => q.energy?.total ?? q.fee
  function dates(s, minutes, delay) {
    const done = s.t + 60 * minutes
    const due = delay ? done - (done % W.D) + delay * W.D + 8 * W.H : done
    const payday = due > W.end ? '季后应收 · ' + W.when(due) : delay ? W.when(due) : '现结 · ' + W.clock(done)
    return { done, due, payday }
  }
  function trip(s, z, road = W.road(s, s.loc, z)) {
    const local = s.loc === z
    const post = local ? null : Dispatch.published(s, z)
    const base = all[z]
    const raw = local ? plan(s, z) : null
    const agency = Dispatch.loss(s, z)
    const market = post?.market
    const j = raw || {
      ...base,
      ...record(s, z),
      allowed: equipped(s, base),
      agency,
      pay: (market?.price ?? base.pay) - agency,
    }
    const locked = !!(raw && s.shift?.zone === z && !s.shift.academy)
    const pay = amount(j)
    const net = pay - spent(road)
    const floor = Blocks.hubs[z] ? Blocks.plan(s, z, 0) : null
    const upstairs = floor?.travel || 0
    const start = Math.max(base.start * 60, 60 * (floor?.start || 0))
    const cutoff = Math.min(base.finish, floor?.finish ?? 24) * 60
    const arrived = W.minute(s) + road.min
    const wait = Math.max(0, start - arrived)
    const report = arrived + wait + upstairs
    const time = report >= cutoff
    const shift = j.min + j.extra + (j.extraTime || 0)
    const minutes = road.min + wait + upstairs + shift
    const state = local ? j.listing : null
    const label = locked
      ? '已签'
      : local
        ? j.review.open
          ? '可签到'
          : !state.open
            ? '待核'
            : '现场'
        : post?.label || '挂牌'
    const stamp = local ? W.clock(s.t) + ' 现场' : post?.mark || '纸上常价'
    const notice = time ? '今日已赶不上登记。' : road.fee * 100 > s.l.cash ? '出发的钱不够。' : ''
    const hiring = local ? j.listing.open : !post || post.stale || post.open
    return {
      local,
      j,
      locked,
      post,
      stamp,
      label,
      notice,
      hiring,
      pay,
      net,
      road,
      cost: spent(road),
      advance: road.fee,
      wait,
      upstairs,
      report,
      shift,
      minutes,
      ...dates(s, minutes, j.delay),
    }
  }
  function freight(s, j) {
    const held = s.job?.id === j.id
    if (held) j = s.job
    const loaded = held && s.loaded
    const road = W.road(s, s.loc, j.from)
    const wait = loaded ? 0 : Math.max(0, j.open * 60 - W.minute(s) - road.min)
    const at = road.energy
      ? { ...s, loc: j.from, tank: { ...s.tank, raw: road.energy.to, prime: 0, last: s.t - wait * 60 } }
      : s
    const haul = j.route || W.road(at, j.from, j.to, true)
    const load = loaded ? 0 : W.loadMin(s, j)
    const drive = W.haulMinutes(s, { ...j, route: haul })
    const minutes = road.min + wait + load + drive
    const gross = loaded ? Bench.pay(s, j.gross, j.cost).gross : j.gross
    const cost = spent(road) + spent(haul)
    const net = gross - j.cost - cost
    const advance = loaded ? 0 : j.cost + road.fee + haul.fee
    const issue =
      !loaded && s.t + (road.min + wait) * 60 >= j.deadline
        ? '登记已赶不上。'
        : advance * 100 > s.l.cash
          ? '手头不够预付。'
          : ''
    return {
      held,
      loaded,
      road,
      wait,
      haul,
      load,
      drive,
      minutes,
      gross,
      cost,
      net,
      advance,
      issue,
      ...dates(s, minutes, j.delay),
    }
  }
  function options(s) {
    const j = all[s.shift.zone],
      p = s.shift
    const [first, extraRisk, lossRate, late] =
      p.first === undefined ? [Math.floor(j.min / 2), 12, 36, 60] : stations[p.zone]
    const base = j.min - first,
      agreed = signed(s)
    return [false, true].map((rush) => {
      const claim = amount(agreed, rush ? j.bonus : 0)
      const loss = Math.min(claim - 1, Math.round((j.pay * (rush ? lossRate : 10)) / 100))
      const good = Bench.pay(s, claim)
      const bad = Bench.pay(s, claim - loss)
      const risk = Math.min(rush ? 98 : 90, Math.max(1, Math.ceil(p.risk + (rush ? extraRisk : -8))))
      return {
        name: rush ? j.rush : j.safe,
        min: base + (rush ? 0 : j.extra),
        risk,
        gross: good.gross,
        loss: good.gross - bad.gross,
        claimLoss: loss,
        good,
        bad,
        load: j.load + (rush ? 65 : 0),
        late: rush ? late : 15,
      }
    })
  }
  function act(s, cmd, a, b, api) {
    const { assert, advance, pay, note, seedAt } = api
    const z = s.loc
    if (cmd === 'badge') {
      assert(z === 10 && !s.badge && Blocks.here(s, 10) === 0 && !s.loaded, '到候机楼场内器材室办证。')
      pay(s, '场内证工本费', 28)
      Admission.occupy(s, 90)
      advance(s, 55)
      s.badge = true
      note(s, '入场培训', '试扫三十张旧行李条。临时证可以用到冬天结束。')
      return
    }
    if (cmd === 'clockin') {
      const j = plan(s, z)
      assert(api.index(a) === z, '请到对应的街区签到。')
      assert(!j.reason, j.reason)
      if (j.review.energy) api.energy(s, j.review.energy, 'work')
      s.inside = null
      s.shift = {
        zone: z,
        day: W.day(s),
        first: stations[z][0],
        price: j.pay,
        risk: j.risk,
        bonus: j.bonusPay,
        supplies: j.supplies,
        agency: j.agency,
      }
      if (j.agency) {
        note(s, '派遣费已抵扣', '计件款预扣 ¥' + j.agency + '。本班回执由派班处代收。')
        delete s.access.placement
      }
      Bench.start(s, cmd, z, j.first, { kind: 'trade', zone: z, name: j.name })
      return
    }
    const p = s.shift
    assert(p && p.zone === z && [0, 1].includes(api.index(a)))
    const j = all[z],
      o = options(s)[+a],
      hit = seedAt(s.seed, roll(p.day, z), 'work.accident') % 100 < o.risk
    p.hit = hit
    Bench.start(s, cmd, +a, o.min + (hit ? o.late : 0), { kind: 'trade', zone: z, name: j.name })
  }
  function finish(s, cmd, a, api) {
    const { advance, note, period, assert, L } = api
    const p = s.shift,
      z = p.zone,
      j = all[z]
    if (cmd === 'clockin') {
      note(s, j.name, '签到。' + j.story)
      return
    }
    const o = options(s)[+a],
      hit = p.hit,
      { supplies } = signed(s)
    const { gross, text } = hit ? o.bad : o.good
    s.shift = null
    if (s.failure) return
    s.effort = (s.effort || 0) + o.load + (hit ? 30 : 0)
    if (hit || o.load >= 300) s.blue = Math.min(8, s.blue + 1)
    if (!s.workDays.includes(p.day)) s.workDays.push(p.day)
    s.punches ??= []
    if (s.indoor?.[z]) delete s.indoor[z].staff
    s.punches.push({ zone: z, day: p.day, at: s.t, pick: +a, gross, hit })
    const due = j.delay ? period(s) + W.D * j.delay + 8 * W.H : s.t
    assert(L.earn(s.l, 'shift-' + p.day, j.name, gross * 100, due))
    advance(s, 0)
    note(
      s,
      '签退 · ' + j.name,
      (hit ? j.bad + ' 多留了 ' + o.late + ' 分钟，少计 ¥' + o.claimLoss + '。' : j.good) +
        (supplies ? ' 工具耗材扣 ¥' + supplies + '。' : '') +
        text +
        ' ¥' +
        gross +
        '，' +
        (j.delay ? W.when(due) + ' 到账。' : '现结。')
    )
  }
  globalThis.Trades = {
    all,
    roll,
    record,
    amount,
    signed,
    plan,
    trip,
    freight,
    options,
    act,
    finish,
    commands: ['clockin', 'clockout', 'badge'],
  }
})()

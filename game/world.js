;(() => {
  'use strict'
  if (!globalThis.Charging) require('./charging.js')
  if (!globalThis.StreetCat) require('./street-cat.js')
  if (!globalThis.WorldSeed) require('./seeds.js')

  if (!globalThis.Provisions) require('./provisions.js')
  if (!globalThis.Disruption) require('./disruption.js')
  if (!globalThis.HousePower) require('./house-power.js')
  if (!globalThis.Retrofit) require('./retrofit.js')
  if (!globalThis.AIAccount) require('./ai-account.js')
  if (!globalThis.Platform) require('./platform.js')
  if (!globalThis.Expressions) require('./expressions.js')
  if (!globalThis.Resale) require('./resale.js')
  if (!globalThis.Vendor) require('./vendor.js')
  if (!globalThis.Clinic) require('./clinic.js')
  if (!globalThis.Rhinitis) require('./rhinitis.js')
  if (!globalThis.Venues) require('./venues.js')
  if (!globalThis.Kitchen) require('./kitchen.js')
  if (!globalThis.Motorpool) require('./motorpool.js')
  if (!globalThis.Benefits) require('./benefits.js')
  if (!globalThis.Answers) require('./answers.js')
  if (!globalThis.Lottery) require('./lottery.js')
  if (!globalThis.Energy) require('./energy.js')
  if (!globalThis.AskDesk) require('./assistant.js')
  if (!globalThis.Complications) require('./complications.js')
  if (!globalThis.Solvency) require('./solvency.js')
  if (!globalThis.Coda) require('./coda.js')
  if (!globalThis.Repose) require('./repose.js')
  if (!globalThis.CabinAir) require('./cabin-air.js')
  if (!globalThis.LocalHeat) require('./local-heat.js')
  if (!globalThis.Commute) require('./commute.js')
  if (!globalThis.Grocer) require('./grocer.js')
  if (!globalThis.Checkout) require('./checkout.js')
  if (!globalThis.Workload) require('./workload.js')
  if (!globalThis.Insight) require('./insight.js')
  if (!globalThis.Pressures) require('./pressures.js')
  if (!globalThis.Winter) require('./winter.js')
  if (!globalThis.Stalls) require('./stalls.js')
  if (!globalThis.Dispatch) require('./dispatch.js')
  if (!globalThis.Purse) require('./purse.js')
  if (!globalThis.Thermal) require('./thermal.js')
  const D = 86400
  const H = 3600
  const end = D * 100
  const day = (s) => Math.min(100, Math.floor(s.t / D) + 1)
  const minute = (s) => Math.floor((s.t % D) / 60)
  const pad = (n) => String(n).padStart(2, '0')
  const hm = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60)
  const clock = (t) => hm(Math.floor((t % D) / 60))
  const date = (t) => {
    const d = new Date(Date.UTC(2030, 10, 12) + t * 1000)
    return {
      year: d.getUTCFullYear(),
      md: pad(d.getUTCMonth() + 1) + '月' + pad(d.getUTCDate()) + '日',
      week: '周' + '日一二三四五六'[d.getUTCDay()],
    }
  }
  const when = (t) => date(t).md + ' ' + clock(t)
  const holidays = { 43: '平安夜', 51: '元旦', 72: '除夕', 73: '春节', 85: '立春', 87: '元宵', 100: '雨水' }
  const officeClosing = 600
  const officeLeft = (s) => Math.max(0, officeClosing - minute(s))
  const offices = {
    bag: ['旧睡袋', '夜班轮用的中空棉睡袋。得重新卷。', 24, 'locker'],
    jacket: ['加绒外套', '抓绒里衬。胸前绣着厂名。', 18, 'locker'],
    gloves: ['劳保手套', '掌心止滑，胶粒还没磨平。', 8, 'locker'],
    scarf: ['针织围巾', '羊毛混纺，能把领口堵严。', 12, 'locker'],
    tool: ['工具箱', '扳手、钳子和油。要占一格货厢。', 26, 'tools'],
    liner: ['防水内衬', '剪好尺寸铺上车。装鱼不怕漏。', 16, 'tools'],
    cloth: ['擦水布', '超细纤维，擦车窗、吸积水。', 5, 'tools'],
    mesh: ['隔潮网', '铺在床垫下，隔开潮地板。', 19, 'tools'],
    cup: ['搪瓷杯', '杯口有个磕痕。带去面摊省餐盒。', 6, 'desk'],
    food: ['红豆面包', '早点多买了一只。还没拆封。', 4, 'desk'],
    meals: ['应急便当', '米饭配豆干，两份，标期九天。', 13, 'desk'],
    heat: ['取暖包', '两只没开封的，夜班剩下的。', 14, 'desk'],
    pouch: ['防潮袋', '透明卷口。刚好能包住手机。', 8, 'drawer'],
    bank: ['旧充电宝', '还存着一格电。插口松了。', 17, 'drawer'],
    coin: ['退柜钥匙', '带去交还，退五元押金。只收原钥匙。', 4, 'drawer'],
    slip: ['续邮申请联', '补签转寄地址，原件能多转三周。', 11, 'drawer'],
    curtain: ['遮光帘', '双层厚布。能挂在驾驶室后面。', 19, 'box'],
    book: ['旧城年鉴', '夹着旧街道图和早市的剪报。', 9, 'box'],
    towel: ['干洗券', '劳务窗口合作店，一次免单。', 6, 'box'],
    flask: ['保温壶', '半壶热水。还能在饮水点续满。', 13, 'box'],
  }
  if (!globalThis.Shangnanze) require('./city.js')
  if (!globalThis.Faces) require('./people.js')
  if (!globalThis.Trades) require('./trades.js')
  if (!globalThis.Academy) require('./academy.js')
  if (!globalThis.Market) require('./market.js')
  if (!globalThis.Library) require('./library.js')
  if (!globalThis.Projection) require('./projection.js')
  if (!globalThis.Fabrics) require('./fabrics.js')
  if (!globalThis.Moisture) require('./moisture.js')
  if (!globalThis.Climate) require('./climate.js')
  if (!globalThis.Physiology) require('./physiology.js')
  if (!globalThis.Exposure) require('./exposure.js')
  if (!globalThis.Tasks) require('./tasks.js')
  if (!globalThis.Bench) require('./bench.js')
  if (!globalThis.Garage) require('./garage.js')
  if (!globalThis.Parking) require('./parking.js')
  if (!globalThis.Pantry) require('./pantry.js')
  if (!globalThis.Supply) require('./supply.js')
  if (!globalThis.Journey) require('./journey.js')
  if (!globalThis.Linqin) require('./linqin.js')
  if (!globalThis.Nightmail) require('./nightmail.js')
  if (!globalThis.Streetside) require('./streetside.js')
  const C = globalThis.Shangnanze
  const zones = [
    ['北岸工业园', 'factory', 16, 26, '铆机声隔着围墙传出来。厂门对面的巷子，一直通到三号公寓。', '老周汽修'],
    ['渔港市场', 'port', 15, 55, '铁板车从碎冰上碾过去，摊主隔着雾气扯开嗓子报数。', '码头饭摊'],
    ['沿河老城', 'hotel', 48, 46, '窄巷里横着两排烟管。洗衣房的灯牌隔两秒闪一下。', '万家洗护'],
    ['新湾中心', 'tower', 78, 29, '沿街商场的屏幕上反复播着同一行字。「今天，您续费了吗？」', '新湾数码'],
    ['东站广场', 'train', 82, 65, '报站声从高架下漏出来。出站口有一家通宵营业的便利店。', '站前百货'],
    ['城南货场', 'warehouse', 43, 79, '货场旁边停着十来辆厢车，有人在雨棚底下支起了折叠桌。', '司机驿站'],
  ].concat(C.outer)
  const apps = {
    jobs: [
      '跑一趟',
      '招工',
      12,
      42,
      45,
      '今日散单，远程留单，可致电问工。',
      '周结专线，全城招工晨报与明日用工参考。',
      '七日工期、回执期限与跨区比价参考。',
    ],
    shop: [
      '邻里购',
      '购物',
      7,
      22,
      32,
      '外卖专送或拼送。商超满百送到楼下。',
      '商超每单少付 2 元打包费。查在途补给。',
      '查物流、库存和补货时间，连路费一起比价。',
    ],
    body: [
      '知身',
      '身体',
      4,
      16,
      25,
      '七项基础量表，记录三餐。',
      '全身读数、环境与趋势、腕带睡眠记录和七日电池分析。',
      '对比接下来四小时工作和休息的变化，附照料建议与馆藏摘录。',
    ],
    info: [
      '沧讯',
      '资讯',
      6,
      24,
      36,
      '本区气温、风力、湿度与降水，附新闻和桥况。',
      '七日天气、气压、紫外线与停业公告。',
      '十四日冷锋、分时预报、车窗开合推演与本地选读。',
    ],
    fun: [
      '林檎短剧',
      '娱乐',
      7,
      21,
      32,
      '连刷热门短剧，每天读一封港城来信。',
      '加开无声短片，配有文字剧照。',
      '往期来信和放映记录，随时重读。',
    ],
    bank: [
      '泽行',
      '金融',
      5,
      16,
      22,
      '随时查看收支、待结和欠款。',
      '手机申请周转款，随时提前结清。',
      '推演七日到账、工资代扣与账单扣款。',
    ],
  }
  const plans = Object.fromEntries(
    Object.entries(apps).map(([id, [, , base, pro, , first, second, third]]) => [
      id,
      ['Plus', 'Pro', 'Ultra'].map((name, i) => ({
        name,
        tier: i + 1,
        price: [base, pro, pro * 4][i],
        description: [first, second, third][i],
      })),
    ])
  )
  const beds = {
    removed: '空地板',
    bag: '睡袋 · 铺开',
    roll: '睡袋 · 已卷起',
    mat: '厚垫与棉被 · 平放',
    upright: '厚垫与棉被 · 立起',
    flat: '侧翻床 · 平放',
    folded: '侧翻床 · 收起',
  }
  const folds = { bag: 'roll', roll: 'bag', flat: 'folded', folded: 'flat', mat: 'upright', upright: 'mat' }
  const spread = (b) => ['flat', 'bag', 'mat'].includes(b)
  const bills = (s) => s.l.pending.reduce((n, b) => n + b.amount, 0)
  const period = (s) => Math.floor(s.t / D) * D
  const level = (s, k) => (s.subs[k]?.until > s.t ? s.subs[k].tier : 0)
  const seedAt = WorldSeed.at
  function forecast(s, d = day(s)) {
    const phase = (seedAt(s.seed, 0, 'weather.phase') % 11) - 5
    const frost = Math.max(0, 1 - Math.abs(d - 65 - phase) / 9)
    const cycle = Math.cos((d + phase) / 2.8)
    const sky = seedAt(s.seed, d, 'weather.sky') % 100
    const baseHigh = Math.round(
      6 - 18 * Math.sin(((d - 1) / 125) * Math.PI) + cycle * 4 - frost * 11 + (sky % 5) - 2
    )
    const coldest = 65 + phase
    const distance = Math.abs(d - coldest)
    const high = distance < 5 ? Math.min(baseHigh, [-29, -27, -25, -24, -21][distance]) : baseHigh
    const storm = (sky < 15 && high < -5) || (s.scenario === 'ice' && d === 65)
    const washClosed = storm || (d > 1 && high < -16 && seedAt(s.seed, d - 1, 'weather.sky') % 100 < 15)
    const low = distance < 5 ? [-47, -43, -41, -38, -36][distance] : high - 8
    return {
      high,
      low,
      coldest,
      storm,
      washClosed,
      sky: storm ? '冻雨' : sky < 39 ? '小雪' : sky < 70 ? '多云' : '晴',
    }
  }
  const station = { day, forecast, minute, seedAt }
  const weather = (s, seconds = s.t, z = s.workZone ?? s.loc) => Climate.at(s, station, seconds, z)
  const outlook = (s, tier) => Climate.outlook(s, station, tier)
  const temperature = (s) => weather(s).temp
  const phoneTemp = (s) => Power.temperature(s, temperature)
  const cell = (s) => Power.info(s.p, phoneTemp(s))
  const power = (s) => {
    const p = cell(s)
    return s.phoneOff ? { ...p, usable: 0, percent: 0 } : p
  }
  const road = (s, i, j, loaded = false) => {
    if (i === j) return { min: 0, fee: 0, km: 0, bridge: false }
    const base = C.network(zones, forecast(s).storm)[i][j]
    const route =
      base.min > 30 && Pressures.has(s, 'lanes') ? { ...base, min: base.min + 14, fee: base.fee + 3 } : base
    const slow = loaded ? 0 : extra(s, 'plow') + extra(s, 'tire') + delay(s, 'travel')
    const model = Garage.model(s)
    const reach = Math.min(Disruption.grid(s, i).road, Disruption.grid(s, j).road)
    const detour = reach < 0.38 ? Math.ceil((0.38 - reach) * 110) : 0
    if (s.parking?.hold)
      return {
        ...route,
        walk: true,
        min: 12 * route.km + detour,
        fee: 0,
        notice: '车留在' + zones[s.parking.zone][0] + '。全程步行，沿途受寒。',
      }
    const lane = detour ? '支路限行 ' + detour + ' 分' : ''
    if (model === 'none')
      return Commute.route(
        s,
        i,
        j,
        {
          ...route,
          ...(lane ? { notice: lane } : {}),
          min: route.min + 20 + slow + detour,
          fee: route.min > 50 ? 6 : 3,
          bus: true,
        },
        loaded
      )
    const cleared = forecast(s).storm ? Math.min(route.min - 1, Outfit.effects(s).snow) : 0
    const notice = [lane, cleared ? '已清雪，少用 ' + cleared + ' 分' : ''].filter(Boolean).join(' · ')
    return Energy.quote(s, i, { ...route, min: route.min + slow + detour - cleared, notice }, loaded)
  }
  const stories = globalThis.Stories || require('./stories.js')
  const story = (e) => stories[e.type][e.variant ?? 0]
  function schedule(seed) {
    const large = Incidents.schedule(seed).map((e) => ({ ...e, major: true }))
    const decks = {}
    return large
      .concat(Incidents.weekly(seed))
      .map((e, i) => {
        const at = (e.day - 1) * D
        const span = e.major ? 2 + (seedAt(seed, e.day + 209, 'incidents.duration') % 2) : 1
        const deck = (decks[e.type] ??= stories[e.type].map((_, i) => i))
        const [variant] = deck.splice(seedAt(seed, i + 500, 'incidents.variant') % deck.length, 1)
        return { key: e.day + '-' + e.type, type: e.type, variant, major: !!e.major, at, until: at + span * D }
      })
      .sort((a, b) => a.at - b.at)
  }
  const active = (s, e) => e.at <= s.t && s.t < e.until && !s.cleared.includes(e.key) && Incidents.applies(s, e)
  function issues(s) {
    return s.schedule
      .filter((e) => active(s, e))
      .map((e) => {
        if (e.major) {
          const [title, body, remedy, price, min, result, extra, repairable] = story(e)
          return {
            ...e,
            title,
            body,
            remedy,
            price,
            min,
            result,
            extra,
            tool: repairable && e.type !== 'tire' && !!s.items.tool,
          }
        }
        const [title, cmd, delay, body, remedy, price] = story(e)
        return {
          ...e,
          title,
          cmd,
          delay,
          body,
          remedy,
          price,
          min: 15,
          result: '已经安排妥当，今天不用再等这一趟。',
        }
      })
  }
  const current = (s, type) => s.schedule.find((e) => e.type === type && active(s, e))
  const affected = (s, type) => !!current(s, type)
  function extra(s, type) {
    const e = current(s, type)
    return e ? story(e)[e.major ? 6 : 2] : 0
  }
  function delayFor(s, cmd, a, b) {
    if (cmd === 'galley' && a === 'order' && b === 'soup') return delayFor(s, 'eat', 'hot')
    if (cmd === 'charge' && a === 'return') return null
    if (cmd === 'camp' && a === 'bed' && b === 'lay') return delayFor(s, 'move', 'bed')
    if (cmd === 'clockin') return Incidents.paper(s)
    if (
      (cmd === 'eat' && a !== 'hot') ||
      (cmd === 'sleep' && a !== 'park') ||
      (cmd === 'deliver' && !s.job?.count)
    )
      return null
    return issues(s).find((e) => e.cmd === cmd)
  }
  const delay = (s, cmd, a) => delayFor(s, cmd, a)?.delay || 0
  function resolve(s, key, how) {
    const e = issues(s).find((v) => v.key === key)
    assert(e, '这件事已经过去了。')
    assert(e.type !== 'tire', '联系流动师傅，核对维修单。')
    const self = how === 'self'
    if (self) assert(e.tool)
    else pay(s, e.remedy, e.price)
    s.cleared.push(e.key)
    advance(s, self ? 155 : e.min)
    note(s, e.title, self ? '工具箱里的旧零件刚好用上了。手上沾了一层油。' : e.result)
  }
  function afterAction(s, e) {
    if (!e || s.mode === 'end') return
    s.cleared.push(e.key)

    note(
      s,
      e.title,
      e.cmd === 'clockin'
        ? '工牌上的核验时间算进前半班，多留 ' + e.delay + ' 分钟。'
        : '忙了 ' + e.delay + ' 分钟，事情总算过去了。'
    )
  }
  const bowlPrice = (s, z = s.loc) =>
    (s.items.cup ? 12 : 14) + (affected(s, 'pipes') ? 8 : 0) + Winter.kitchen(s, z).price
  const chargingTime = (s, percent) => Charging.short(s, percent).duration
  const chargeFee = (s, percent) => Charging.short(s, percent).fee

  const openingMinutes = Object.freeze({
    morning: 483,
    commute: 485,
    meeting: 505,
    agenda: 522,
    roster: 530,
    result: 535,
    kick: 600,
    return: 602,
    door: 622,
    locked: 623,
  })
  const officeStart = officeClosing - 60
  function settleOffice(s) {
    if (s.civic?.months !== undefined) return Benefits.leave(s, note)
    L.post(s.l, 'office', '离职结算', s.scenario === 'easy' ? 720000 : 68000, s.t, 10000)
    note(s, '北岸精工 · 人事', '款已到账。十点，工位钥匙交总务。')
  }
  function begin(seed, scenario = 'start', settings) {
    return create(seed, scenario, true, settings)
  }
  function create(input = 2030, scenario = 'start', opening = false, settings) {
    const seed = WorldSeed.parse(input)
    const ice = scenario === 'ice'
    const t = ice ? 64 * D + 6 * H : (opening ? openingMinutes.morning : officeStart) * 60
    const s = {
      schema_version: 1,
      hero: '享平',
      seed,
      scenario,
      t,
      mode: ice ? 'city' : 'office',
      loc: ice ? 4 : 0,
      seq: 0,
      schedule: schedule(seed).filter((e) => !ice || e.at >= 65 * D),
      cleared: [],
      items: {},
      bed: ice ? 'roll' : 'removed',
      locker: ice ? 'front' : 'none',
      odor: ice ? 2 : 0,
      door: ice ? 4 : 0,
      meals: ice ? 4 : 0,
      heat: ice ? 2 : 0,
      liner: false,
      l: L.create(),
      p: Power.create(),
      subs: {},
      warmUntil: 0,
      loaded: false,
      job: null,
      done: [],
      story: 0,
      played: 0,
      relax: 0,
      lastMeal: t - 2 * H,
      started: t,
      walked: 0,
      brightAt: -D,
      blue: 0,
      workDays: [],
      workMinutes: 0,
      travelMinutes: 0,
      thermalReserve: 1,
      effort: 0,
      strain: 0,
      trail: [],
      faces: {},
      sent: {},
      punches: [],
      eaten: [],
      readings: [],
      nights: 0,
      sleep: [],
      lastRest: t,
      rest: 0,
      cold: 0,
      empty: 0,
      history: [],
      failure: '',
      first: true,
    }
    s.pressureTable = Pressures.draw(seed, seedAt)
    if (ice) Benefits.restore(s)
    else Benefits.open(s, settings ?? (scenario === 'easy' ? { savings: 7200, months: 0 } : {}))
    if (ice) {
      L.post(s.l, 'carry', '上期结余', 33000, t, 6500)
      L.earn(s.l, 'delayed', '冻库周转款', 72000, 67 * D + 8 * H)
      s.l.debt = 56000
      s.l.maturity = 74 * D + 6 * H
      s.l.contract = { id: 'old', principal: 54000, interest: 2000, rate: 370, at: s.l.maturity - 28 * D }
      s.l.bill = { next: 67 * D + 6 * H, portion: L.installment(s.l.debt), retry: 0, arrears: 0 }
      s.berth = {
        zone: 8,
        at: 49 * D + 8 * H,
        paid: Winter.status(s, 8).price,
        ready: 57 * D + 8 * H,
        notified: true,
      }
      note(s, '西山留校楼', '信箱停用前收到了宿舍回执。西山大学城。交费后房间留足二十四小时。')
      s.items.tool = true
      s.items.bag = true
      for (let n = 0; n < 64; n++) {
        Power.use(s.p, 720, 18)
        Power.fill(s.p)
      }
      s.subs.jobs = { tier: 1, until: 66 * D }
      s.subs.info = { tier: 2, until: 67 * D }
      note(s, '东站洗衣房', '水管抢修，今日暂停营业。')
      note(s, '旧工单', '渔港那批箱子漏了水。后门要摔两次才能扣上。')
    } else if (opening) {
      s.prologue = 'morning'
      s.firstMorning = true
    } else settleOffice(s)
    Supply.tick(s)
    if (ice) Parking.arrive(s, s.loc, physical)
    return s
  }
  const L = globalThis.Ledger
  function note(s, title, text) {
    s.history.push({ at: s.t, title, text })
  }
  const pay = Purse.pay
  function counter(s, title, yuan) {
    pay(s, title, yuan)
    Parking.pass(s, title, yuan)
    Admission.voucher(s, yuan)
  }
  function purchase(s, id, n, title, price) {
    const q = Supply.quote(s, id, price)
    counter(s, title, q.price * n)
    Supply.remove(s, id, s.loc, n, 'sold')
  }
  function indoors(s, min) {
    s.warming = true
    advance(s, min)
    delete s.warming
  }
  const diet = Metabolism.diet
  function pleasant(s) {
    const morning = period(s) + (minute(s) < 360 ? -D : 0) + 6 * H
    if ((s.brightAt ?? -D) < morning) s.blue = Math.max(0, (s.blue || 0) - 3)
    s.brightAt = s.t
  }
  const recovery = 240
  function soreness(s) {
    const burden = (s.strain || 0) + Math.max(0, (s.effort || 0) - recovery)
    return burden >= 300 ? 3 : burden >= 180 ? 2 : burden >= 90 ? 1 : 0
  }
  const handFeel = (s) =>
    [
      '',
      '松开手，掌心还有些发酸。',
      '手指发僵，系绳子比平时慢了些。',
      '两只手酸得厉害，得时不时放下东西歇一会儿。',
    ][soreness(s)]
  function settle(s) {
    const rows = L.settle(s.l, s.t, (at, id, net) => Garage.withhold(s, physical, at, id, net))
    for (const r of rows)
      if (r.label !== '车款分期' || r.id.startsWith('garage/late/'))
        s.history.push({
          at: r.at,
          title: r.label,
          text:
            r.kind === 'missed'
              ? '仍欠 ¥' + (r.arrears / 100).toFixed(2) + '，明早重扣。'
              : (r.amount >= 0 ? '+' : '−') + '¥' + (Math.abs(r.amount) / 100).toFixed(2),
        })
    if (Garage.due(s) <= s.t) Garage.collect(s, physical)
  }
  function confirmJob(j) {
    delete j.callAt
    delete j.replyBy
  }
  function contact(s) {
    const j = s.job
    if (!j?.replyBy || s.loaded) return
    if (s.t === j.callAt && power(s).usable) {
      confirmJob(j)
      note(s, '货主来电', j.name + ' · 接了电话，说好按时到场。')
    } else if (s.t >= j.replyBy) {
      s.missedCall = j.callAt
      s.missedJobs = [...(s.missedJobs || []).filter((id) => id.startsWith(day(s) + ':')), j.id]
      s.job = null
    }
  }
  function advance(s, min, activity, load) {
    const begin = s.t
    const closing = Streetside.closing(s)
    Streetside.leave(s, closing, note)
    const to = Math.min(end, s.t + Math.round(min * 60))
    const dawn = period(s) + (minute(s) < 360 ? 0 : D) + 6 * H
    if (Garage.due(s) <= s.t) settle(s)
    if (min > 0) Solvency.assess(s, physical)
    while (s.t < to && !s.failure) {
      const carDue = Garage.due(s)
      const moneyDue = Math.min(
        s.l.pending[0]?.due ?? Infinity,
        L.nextBill(s.l)?.due ?? Infinity,
        carDue,
        s.l.debt && s.l.maturity > s.t ? s.l.maturity : Infinity,
        Solvency.deadline(s)
      )
      const boundary = Math.min(
        to,
        StreetCat.deadline(s),
        s.innRoom?.until ?? Infinity,
        moneyDue > s.t ? moneyDue : Infinity,
        s.job?.callAt > s.t ? s.job.callAt : Infinity,
        s.job?.replyBy > s.t ? s.job.replyBy : Infinity,
        s.inside && closing > s.t ? closing : Infinity,
        (Math.floor(s.t / H) + 1) * H,
        s.warmUntil > s.t ? s.warmUntil : end
      )
      const elapsed = Power.advance(s, boundary - s.t, temperature, extra(s, 'screen') || 1)
      s.t += elapsed
      contact(s)
      StreetCat.check(s, physical)
      if (s.innRoom) {
        Inn.charge(s, elapsed, physical)
        Inn.settle(s, physical)
      }
      if (moneyDue <= s.t) settle(s)
      Metabolism.advance(s, elapsed, activity, physical)
      Physiology.integrate(s, elapsed, load)
      if (activity && activity !== 'exercise' && activity !== 'errand')
        Workload.log(s, elapsed / 60, activity, load)
      CabinAir.advance(s, elapsed, physical)
      if (!s.failure) Exposure.integrate(s, physical, elapsed)
      LocalHeat.advance(s, elapsed, physical)
      if (s.failure) break
      if (s.t % H === 0) {
        Benefits.tick(s, physical)
        Exposure.tick(s, physical)
        Rhinitis.tick(s, physical)
        Conditioning.signs(s, physical)
        Habits.tick(s, physical)
        Physiology.tick(s, physical, load)
        Workload.tick(s, physical)
        Moisture.tick(s, physical)
        StreetCat.tick(s, physical)
        Charging.check(s)
        Retrofit.tick(s, physical)
        Pantry.tick(s, physical)
        Dispatch.age(s, physical)
        Winter.age(s, physical)
        Pressures.tick(s, physical)
        Parking.tick(s, physical)
        Supply.tick(s)
        Fabrics.airing(s)
        const previousEmpty = s.empty
        Metabolism.hunger(s)
        if (previousEmpty < 12 && s.empty >= 12)
          note(s, '皮带松了一格', '旧扣眼留着一道白印。扶着车门站起来，腿又软了一下。')
        if (previousEmpty < 32 && s.empty >= 32)
          note(s, '饿得发慌', '站起身，四周暗了一圈。趁还能走动，得把这几天落下的饭补回来。')
        if (s.empty >= 48) {
          s.ending = 'hunger'
          s.failure = '连日没能吃饱，眼前一阵发黑，你在路边失去了意识。'
        }
        if (Physiology.exhausted(s)) {
          s.ending = 'fatigue'
          s.failure = '连日欠下的睡眠再也补不回来，天旋地转间，你倒在了路边。'
        }
        if (!s.asleep && s.t - s.lastRest >= 64 * H && Physiology.sleepHours(s) < 0.6) {
          s.ending = 'fatigue'
          s.failure = '在连续两夜没合眼之后，你倒在了路边。'
        }
        if (!s.failure) Complications.tick(s, physical)
      }
      Streetside.leave(s, closing, note)
      if (s.streaming && !power(s).usable) break
      if (!s.failure && s.t < to) Solvency.assess(s, physical)
      if (s.failure) break
    }
    for (const e of issues(s)) {
      if (e.at > begin) note(s, e.title, e.body + (e.major ? ' 估计要到' + date(e.until).md + '。' : ''))
    }
    for (const e of s.schedule) {
      if (
        e.major &&
        e.until > begin &&
        e.until <= s.t &&
        !s.cleared.includes(e.key) &&
        s.workshopShift?.key !== e.key
      )
        note(s, story(e)[0], '这几天的不便总算过去了。')
    }
    Pantry.expire(s, physical)
    Parking.tick(s, physical)
    Supply.tick(s)
    Faces.expire(s, note)
    settle(s)
    Garage.tick(s, physical)
    Platform.tick(s, physical)
    Resale.tick(s, physical)
    Kitchen.tick(s, physical)
    if (s.t >= dawn) {
      AIAccount.night(s, dawn - 60, physical)
      if (soreness(s) >= 2) s.blue = Math.min(8, (s.blue || 0) + 1)
      if ((s.brightAt ?? -D) < dawn - D) s.blue = Math.min(8, (s.blue || 0) + 1)
    }
    if (s.odor === 1 && s.t >= dawn) {
      s.odor = 2
      note(s, '货厢', '垫布闷了一夜，尾门一开，鱼腥味就冒了出来。')
    }
    if (s.job && !s.loaded && s.job.deadline <= s.t && s.forecourtShift?.service !== 'load') {
      note(s, '留单到期', s.job.name + ' · 货主已另找司机。')
      s.job = null
    }
    if (s.t >= end || s.failure) s.mode = 'end'
  }
  function timed(s, key, min, load) {
    const start = s.t
    advance(s, min, key, load)
    s[key] = (s[key] || 0) + (s.t - start) / 60
  }
  const fail = (msg) => {
    throw new Error(msg)
  }
  const tired = (s) =>
    Physiology.tired(s) || s.rest < 0 || s.t - s.lastRest > 18 * H || s.t - s.lastMeal > 18 * H || s.empty >= 24
  const portrait = Expressions.portrait
  function feelings(s) {
    const lines = []
    const hunger = s.t - s.lastMeal
    const fatigue = s.t - s.lastRest
    const food = diet(s)
    if (hunger >= 48 * H) lines.push('已经两天没吃东西，眼前开始发黑。')
    else if (hunger >= 18 * H) lines.push('饿得手指有点发抖。')
    else if (hunger >= 8 * H || Metabolism.appetite(s) > 0.54) lines.push('肚子叫了几声。')
    else lines.push('肚子里还有点热乎气。')
    if (s.empty >= 24) lines.push('皮带又收了一格，起身时眼前发黑。')
    else if (food.sparse) lines.push('这几天总吃不饱，衣服都松了。')
    else if (food.plain) lines.push('又是那个味道，有点吃腻了。')
    const caution = Complications.alert(s)
    if (caution) lines.push(caution)
    const habit = Habits.symptom(s)
    if (habit) lines.push(habit)
    const urge = Hydration.sensation(s)
    if (urge) lines.push(urge + '。')
    if (Hydration.parched(s)) lines.push('喉咙干得发疼，腿脚也发软。')
    const gut = Metabolism.symptom(s)
    if (gut) lines.push(gut)
    if (Physiology.fatigue(s).debt >= 48) lines.push('连着几天少睡，脑子像浸在水里。')
    if (fatigue >= 40 * H) lines.push('眼皮在打架，已经快两天没睡。')
    else if (tired(s)) lines.push('搬个箱子都得歇一阵。')
    else if (!soreness(s) && !Workload.sensation(s) && Conditioning.loss(s) < 0.2) lines.push('手脚还算利索。')
    if (Workload.sensation(s)) lines.push(Workload.sensation(s))
    if (soreness(s)) lines.push(handFeel(s))
    if (s.rhinitis?.burden >= 33) lines.push(Rhinitis.symptom(s.rhinitis) + '。')
    if (s.cold >= 3) lines.push('连着几夜冻醒，手脚一直暖不过来。')
    else if (s.cold) lines.push('脚趾到现在还有些僵。')
    if (s.blue >= 6) lines.push('夜里总想着工位上的事，翻来覆去睡不着。')
    else if (s.blue >= 3) lines.push('几天没松口气，心里闷得慌。')
    return lines.join('')
  }
  const extraBreaks = (s) => Math.max(0, soreness(s) - 1)
  const loadMin = (s, j) =>
    j.loadSpent ??
    delay(s, 'load') +
      (j.count
        ? extra(s, 'check') +
          extra(s, 'ramp') * j.count +
          (s.items.gloves ? 12 : 18) +
          j.count * 9 +
          (tired(s) ? 25 : 0) +
          10 * extraBreaks(s)
        : 0)
  const haulMinutes = (s, j) =>
    j.duration +
    Physiology.workDelay(s) +
    (j.count ? extra(s, 'detour') + extra(s, 'road') : 0) +
    extra(s, 'spill') +
    (j.route || road(s, j.from, j.to, true)).min -
    (j.pumpTicket ? j.route.energy.delay : 0) +
    (tired(s) ? 30 : 0) +
    (j.count ? 15 : 10) * extraBreaks(s)
  const workSinceRest = (s) => {
    let min = 0
    for (let i = s.trail.length - 1; i >= 0; i--) {
      const v = s.trail[i]
      if (v.end <= s.lastRest || v.end <= s.t - D) break
      if (v.kind === 'work') min += (v.end - v.start) / 60
    }
    return min
  }
  const orders = (s) => {
    const d = day(s),
      w = forecast(s)
    const wage = (seedAt(s.seed, d + 300, 'work.wage') % 41) - 20
    const holiday = d === 72 || d === 73
    const batch = [
      ['海产返箱', 1, 5, 6, 17, 2, 165 + wage, 25, 0, 140, '筐底带冰水，回程空箱。', 'fish'],
      ['客房布草', 2, 3, 6, 11, 2, 221 + wage, 30, 0, 165, '白床单 16 包，干厢无异味，现场验厢。', 'clean'],
      ['仪器送检', 0, 4, 8, 16, 2, 308 + wage, 50, 3, 205, '两扇尾门试锁，途中不得拆封。', 'lock'],
      ['站前搬家', 4, 2, 9, 19, 3, 230 - wage, 28, 0, 195, '三笼家什，不能叠放。', 'move'],
      ['商场撤柜', 3, 5, 14, 21, 2, 196 - wage, 25, 1, 150, '西门卸货台。纸箱，不防水。', 'move'],
      ['南线整车', 5, 3, 6, 16, 3, 366 + wage, 60, 7, 270, '专线，铝框封签，七天后回款。', 'lock', true],
    ]
    if (holiday) batch.splice(2, 2)
    if (w.storm) batch.splice(0, 1)
    if (!holiday) batch.push(...C.routes(d, wage, w.storm, s.seed))
    const shifts = C.shifts
    const [start, finish] = shifts[s.loc]
    const local = [
      [
        [
          '街边理货',
          '分拣海产',
          '分装布草',
          '商场补货',
          '行李转运',
          '货场理货',
          '点验焊材',
          '客房换季',
          '校车跟班',
          '菜场卸货',
          '行李分流',
          '样品贴标',
        ][s.loc] ?? Districts.all[s.loc - 12].shift,
        s.loc,
        s.loc,
        start,
        finish,
        0,
        86 + (s.items.gloves ? 14 : 0),
        0,
        0,
        225,
        '在这里理货，车留原地。现结。',
        'local',
      ],
    ]
    const list = batch
      .concat(local)
      .map(([name, from, to, open, close, count, gross, cost, delay, duration, desc, type, pro]) => {
        const id = d + ':' + type + ':' + (type === 'local' ? 'all' : from)
        const market = count ? Market.freight(s, from, to, gross, pro) : { gross, text: '本地日结' }
        return {
          id,
          name,
          from,
          to,
          open,
          close,
          count,
          gross: market.gross,
          cost,
          delay,
          duration,
          desc: market.text + '。' + desc,
          type,
          pro: !!pro,
          deadline: period(s) + close * H,
        }
      })
      .filter((j) => !s.done.includes(j.id) && s.t < j.deadline)
    const car = Garage.model(s) !== 'none'
    const refill = Supply.assignment(s)
    if (refill && s.t < refill.deadline) list.push(refill)
    const spent = workSinceRest(s)
    return list
      .filter((j) => !s.missedJobs?.includes(j.id) && (car || !j.count) && Dispatch.freight(s, j).open)
      .map((j) => {
        if (j.count) {
          j.duration += 12 * j.count
          if (Pressures.has(s, 'checks')) {
            j.delay += 2
            j.desc += ' 纸联多查两天，结算日已顺延。'
          }
        }
        if (spent >= 180) {
          const relief = Math.max(0, Math.round((j.gross - j.cost) * 0.72))
          j.gross -= relief
          j.desc += ' 已干 ' + spent + ' 分钟，需与替班搭档分账，报价已减 ¥' + relief + '。'
        }
        return j
      })
  }
  const jobIssue = (s, j) => Admission.freight(s, j, 'load').reason
  const shop = {
    curtain: ['车窗保温帘', 96, 'curtain', 1],
    meals: ['两份便当', 32, 'meals', 2],
    heat: ['取暖包 × 3', 72, 'heat', 3],
    ...Fabrics.catalog,
    tool: ['车用工具箱', 170, 'tool', 1],
    liner: ['防水内衬', 70, 'liner', 1],
    gloves: ['劳保手套', 18, 'gloves', 1],
  }
  const owned = (s, k) =>
    Object.hasOwn(Fabrics.catalog, k) ? Fabrics.owns(s, k) : k === 'liner' ? s.liner : !!s.items[k]
  const bedName = (s) =>
    s.bedding ? Fabrics.bed(s).name + ' · ' + (spread(s.bed) ? '铺开' : '收起') : beds[s.bed]
  const shopKeys = (s) =>
    [
      ['tool', 'liner', 'flat', 'gloves'],
      ['meals', 'liner', 'gloves'],
      ['bag', 'jacket', 'mat'],
      ['jacket', 'bag'],
      ['meals', 'heat', 'bag', 'mat', 'jacket', 'gloves'],
      ['meals', 'heat', 'liner', 'flat', 'bag'],
      ['tool', 'liner', 'jacket', 'gloves'],
      ['heat', 'bag', 'liner'],
      ['meals', 'jacket', 'bag'],
      ['meals', 'heat', 'mat', 'jacket'],
      ['meals', 'bag', 'heat'],
      ['tool', 'gloves', 'liner', 'flat'],
    ][s.loc % 12]
      .concat(
        [2, 4, 5, 9].includes(s.loc % 12) ? ['curtain'] : [],
        Fabrics.depot[s.loc % 12],
        s.loc >= 12 ? ['meals', 'heat'] : []
      )
      .filter(
        (k, i, arr) =>
          arr.indexOf(k) === i &&
          (Garage.model(s) !== 'none' || (!['curtain', 'liner'].includes(k) && shop[k][2] !== 'bed'))
      )
  const localPrice = (s, k) => Supply.shop(s, k).price

  const energy = (s, cost, key) => {
    if (s.phoneOff) fail('手机已关机，先开机。')
    if (!Power.spend(s, key, cost, phoneTemp(s))) fail('电量不够，操作没有完成。')
  }
  const need = (s, k, tier = 1) => {
    if (level(s, k) < tier) fail('当前套餐不含此服务。')
  }
  const assert = (ok, msg = '这项服务暂不可用。') => {
    if (!ok) fail(msg)
  }
  const restCost = (s) => Parking.plan(s, 'park').fee
  const service = (s, place, from, to) => s.loc === place && minute(s) >= 60 * from && minute(s) < 60 * to
  const shelter = Repose.shelter
  const daylight = (s) => minute(s) >= 360 && minute(s) < 1080
  const lowTonight = (s) => forecast(s, Math.min(100, day(s) + Number(minute(s) >= 360))).low
  const sleepPlan = Repose.plan
  const eat = (s, label, opts = {}) => {
    const full = Metabolism.ingest(s, label, opts)
    const v = opts.entry
    const plate = { at: s.t, label }
    if (v) {
      plate.groups = v.nutrients.groups
      plate.full = full
    }
    s.eaten.push(plate)
    Pantry.meal(s, label)
  }
  function visitPlan(s, n, i) {
    const role = C.roles[n][i],
      name = C.streets[n][i],
      stall = C.stalls[n]
    const menu = {
      meal: [
        stall[0],
        stall[1],
        30,
        0,
        6,
        n === 10 ? 24 : 20,
        '餐盘还烫着。吃完了' + stall[0] + '，把最后一点汤也喝了。',
      ],
      warm: [
        '进屋暖一暖',
        6,
        45,
        30,
        n === 10 ? 0 : 6,
        n === 10 ? 24 : 22,
        '暖风吹得人睁不开眼。走的时候，手机屏幕也暖了起来。',
      ],
      board: ['在值班室歇脚', 5, 40, 25, 6, 20, '墙上贴着新换的班次表。一只纸杯在暖气片上慢慢变形。'],
      bath: ['泡个热水澡', 22, 65, 85, 8, 23, '一排衣柜里只有你的柜子扣着钥匙。手腕终于没那么沉了。'],
      read: [
        n === 0 ? '旁听晚课' : n === 6 ? '看旧海图' : '坐下来读一会儿',
        n === 8 ? 0 : 8,
        65,
        50,
        n === 0 ? 18 : 9,
        n === 0 ? 22 : 19,
        '墙上挂钟的秒针停了一下。再抬起头，窗外已经换了光景。',
      ],
      show: ['看一场无声短片', 16, 85, 80, 13, 21, '片尾的船一直往北开。灯亮后，前排的座椅一张也没翻下来。'],
    }
    if (!Object.hasOwn(menu, role)) return
    const [title, fee, min, rest, start, finish, text] = menu[role]
    const kitchen = role === 'meal' ? Winter.kitchen(s, n) : null
    const first = Math.max(start, kitchen?.start || 0)
    const last = Math.min(finish, kitchen?.finish ?? 24)
    const u = Winter.utility(s, n),
      bath = role === 'bath',
      warm = role === 'warm' || role === 'board'
    const reason =
      (role === 'read' && n === 8 && Benefits.reason(s)) ||
      kitchen?.reason ||
      (bath && u.water === 3 ? '水压太低，浴室停业。' : '')
    const cost = bath && u.water >= 2 ? 7 : 0
    return {
      name,
      title,
      fee: fee + (kitchen?.price || 0) + cost,
      min: min + (bath ? u.delay : 0),
      rest: warm ? Math.round(rest * (1 - u.cold * 0.18)) : rest,
      start: first,
      finish: last,
      text: warm && u.cold ? u.lobby + '。' : text,
      meal: !!kitchen,
      reason,
      open: !reason && minute(s) >= first * 60 && minute(s) < last * 60,
    }
  }
  function arriveTrip(s) {
    const j = s.job
    s.loc = j.to
    if (j.count) {
      const r = j.route || road(s, j.from, j.to, true)
      Garage.drive(s, r.min, r.km)
      Parking.arrive(s, j.from, physical)
      s.door++
    }
    let spill = ''
    if (['fish', 'icebox'].includes(j.type) && !s.liner) {
      s.odor = Math.min(2, s.odor + 1)
      spill =
        s.odor === 1 ? '筐底的冰水洇湿了垫布，掀起来还没什么味道。' : '冰水又滴在没干透的垫布上，车里一股鱼腥味。'
    }
    return spill
  }
  function settleTrip(s, trip) {
    const j = s.job
    const adj = Bench.pay(s, j.gross, j.cost)
    j.gross = adj.gross
    if (adj.text) note(s, '交班回单', adj.text)
    const spill = arriveTrip(s)
    Supply.receive(s, j, note)
    if (j.count && Blocks.hubs[j.to]) {
      s.docks ??= {}
      s.docks[j.to] = s.t + 24 * H
      if (s.indoor?.[j.to]) delete s.indoor[j.to].staff
      note(s, '卸货回单', Blocks.hubs[j.to].name + '的货梯和伙房认这张票，到 ' + when(s.t + 24 * H) + '。')
    }
    s.loaded = false
    s.job = null
    s.done.push(j.id)
    s.punches ??= []
    s.punches.push({ job: j.count ? 'drive' : 'local', day: day(s), zone: j.from, at: s.t, gross: j.gross })
    s.workDays ??= []
    if (!s.workDays.includes(day(s))) s.workDays.push(day(s))
    const minutes = (j.loadSpent || 0) + trip
    s.effort = (s.effort || 0) + (j.count ? minutes + 20 * j.count : Math.round((minutes * 2) / 3))
    const actual = j.stow && j.attendance ? s.workMinutes - j.attendance.work : minutes
    const timeText = Math.floor(actual / 60) + ' 小时' + (actual % 60 ? ' ' + (actual % 60) + ' 分钟' : '')
    const due = j.delay ? period(s) + D * j.delay + 8 * H : s.t
    assert(L.earn(s.l, 'work' + j.id, j.name, j.gross * 100, due, Math.min(j.cost || 0, j.gross) * 100))
    note(
      s,
      '签收 · ' + j.name,
      '¥' +
        j.gross +
        '，' +
        (j.delay ? when(due) + ' 结算。' : '现结。') +
        '这趟干了 ' +
        timeText +
        '。' +
        handFeel(s) +
        spill +
        (j.count && s.door === 4 ? '锁扣弹了一下，又摔了一次门才关上。' : '')
    )
    if ((j.type === 'local' || j.type === 'fish') && seedAt(s.seed, day(s) + 811, 'work.carry') % 3 === 0) {
      pleasant(s)
      note(
        s,
        '收工',
        j.type === 'fish'
          ? '一起抬筐的师傅认出了你车上的旧贴纸，聊了几句以前的码头。'
          : '交还工牌时，旁边的工友讲了个冷笑话。你跟着笑出声来。'
      )
    }
    advance(s, 0)
  }
  function curtainPlan(s, a) {
    const v = Thermal.action(s, a, forecast(s))
    if (a === 'service' && !(service(s, 2, 7, 19) || (service(s, 4, 6, 21) && !forecast(s).washClosed)))
      return { ...v, error: '烘干机在老城和东站的洗衣房。' }
    return v
  }
  const physical = {
    seedAt,
    L,
    clock,
    settle,
    purchase,
    counter,
    day,
    temperature,
    forecast,
    tired,
    minute,
    diet,
    soreness,
    advance,
    note,
    assert,
    pay,
    pleasant,
    eat,
    weather,
  }
  const condition = (s, tier = 0) => Physiology.observe(s, tier, physical)
  const measurements = (s, tier = 0) => {
    const raw = condition(s, tier)
    return tier < 2
      ? raw
      : raw
          .concat(
            Frost.condition(s),
            Workload.observe(s, tier),
            Metabolism.observe(s, tier),
            Conditioning.observe(s, tier),
            Rhinitis.observe(s),
            Complications.observe(s)
          )
          .sort((a, b) => b.level - a.level)
  }
  const environment = (s, tier = 0) => Physiology.environment(s, tier, physical)
  const instrument = (s, k) => (s.mode === 'city' && power(s).usable > 0 ? level(s, k) : 0)
  const project = (s, k) =>
    Projection.project(s, k, { advance, clock, instrument, end, condition, sleepPlan, weather })
  function cityStart(s) {
    delete s.firstMorning
    s.mode = 'city'
    Parking.arrive(s, null, physical)
  }
  function nextFrame(s) {
    const scene = s.prologue
    const next = {
      morning: 'commute',
      commute: 'meeting',
      meeting: 'agenda',
      agenda: 'roster',
      roster: 'result',
      kick: 'return',
      return: 'door',
      door: 'locked',
    }[scene]
    const to = next ? openingMinutes[next] : scene === 'result' ? officeStart : 625
    const drive = scene === 'commute' || scene === 'return'
    const minutes = to - minute(s)
    if (drive) {
      s.labor = 'drive'
      timed(s, 'travelMinutes', minutes)
      delete s.labor
    } else advance(s, minutes)
    if (next) s.prologue = next
    else delete s.prologue
    if (scene === 'commute') note(s, '北岸精工', '车停在老位置。八点半，三楼开会。')
    if (scene === 'result') settleOffice(s)
    if (scene === 'kick') note(s, '总务处', '最后一件行李是我。')
    if (scene === 'door') note(s, '三号公寓', '工牌刷不开门。房里的东西也取不出来了。')
    if (scene === 'locked') cityStart(s)
  }
  function seal(s) {
    delete s.legacyPacked
    delete s.packingCarry
    const give = (key, use) => {
      if (!s.items[key]) return
      use()
      delete s.items[key]
    }
    for (const k of ['mesh', 'cloth', 'pouch'])
      give(k, () => {
        s.gear ??= {}
        s.gear[k] = true
      })
    give('coin', () => assert(L.post(s.l, 'locker-return', '储物柜退押金', 500, s.t, 500)))
    give('liner', () => {
      s.liner = true
    })
    give('heat', () => {
      s.heat += 2
    })
    give('meals', () => Pantry.add(s, 2, 'office'))
    give('slip', () => {
      s.access ??= { soil: 0 }
      s.access.addressUntil = 35
      note(s, '续邮联', '转寄再续三周。末班投递 ' + date(34 * D).md + '。')
    })
    if (s.items.curtain) s.curtain = { hung: false, damp: 0 }
    if (s.items.flask) s.flask = { sips: 1, filled: s.t }
  }
  function loadTruck(s, route, api) {
    const j = s.job
    if (s.forecourtShift) j.pumpTicket = s.forecourtShift.txn
    else {
      Supply.dispatch(s, j)
      if (j.cost) pay(s, '垫付 · ' + j.name, j.cost)
    }
    s.loaded = true
    Bench.open(s)
    if (route) {
      j.route = route
      Energy.burn(s, route, api)
    }
    j.loadSpent = loadMin(s, j)
    s.labor = 'outside'
    timed(s, 'workMinutes', j.loadSpent - (j.count ? Dock.handling(j.count) : 0))
    delete s.labor
    if (j.count && s.mode === 'city') Dock.start(s)
    note(s, '开工 · ' + j.name, j.count ? j.count + ' 笼等着点数，车尾对上装货台。' : '领了工牌和手推车。')
  }
  function action(s, cmd, a, b) {
    assert(s.mode !== 'end')
    if (s.mode === 'office') {
      if (s.prologue) {
        assert(cmd === 'opening' && (!a || a === 'skip' || a === s.prologue), '门还没开。')
        do {
          nextFrame(s)
        } while (a === 'skip' && s.prologue)
        return
      }
      if (cmd === 'take') {
        assert(Object.hasOwn(offices, a))
        const [name, , minutes] = offices[a]
        const earlier = Checkout.missing(s, a)
        if (earlier) fail(earlier.name + '已经装箱了。')
        assert(!s.items[a] && minutes <= officeLeft(s), '十点就封门，来不及再搬这一趟了。')
        s.items[a] = true
        if (a === 'bag') s.bed = 'roll'
        if (a === 'tool') s.locker = 'rear'
        advance(s, minutes)
        note(s, '离职箱', name + '装好了。')
        return
      }
      assert(cmd === 'leave')
      advance(s, officeLeft(s))
      seal(s)
      if (s.firstMorning) s.prologue = 'kick'
      else cityStart(s)
      note(s, '十点整', '门禁卡交了。桌上还贴着我的名字。')
      return
    }
    assert(!s.vendor?.shift || cmd === 'vendor', '还在跑平台单。')
    const room = Venues.active(s)
    if (room && room !== cmd && room !== 'camp')
      fail(s.barShift?.customer ? '先把杯子放回吧台。' : Venues.get(room).stop)
    if (cmd !== 'camp') Camp.guard(s, cmd, a, b, assert)
    assert(!s.cooking || cmd === 'kitchen', '锅还在灶上。')
    if (
      s.phoneOff &&
      cmd !== 'handset' &&
      (Admission.remote(cmd, a) || cmd === 'record' || (cmd === 'reserve' && b === 'remote'))
    )
      fail('手机已关机，先开机。')
    Admission.prepare(s, cmd, a, b)
    const api = {
      ...physical,
      indoors,
      energy,
      canReceive: Provisions.canReceive,
      receive: Provisions.receive,
      index: (v) =>
        (Number.isSafeInteger(v) && v >= 0) || (typeof v === 'string' && /^(0|[1-9]\d*)$/.test(v)) ? +v : -1,
      period,
      L,
      seedAt,
      timed,
    }
    api.work = (state, duration) =>
      Bench.start(state, cmd, a, duration, { kind: 'academy', zone: state.loc, name: Academy.plan(state).name })
    api.arriveTrip = arriveTrip
    api.sign = settleTrip
    api.loadTruck = loadTruck
    api.confirmJob = confirmJob
    api.finish = (part) => {
      if (part.job.kind === 'trade') Trades.finish(s, part.command, part.a, api)
      else if (part.job.kind === 'academy') Academy.finish(s, part.command, part.a, null, api)
      else if (s.job?.count) {
        if (s.mode === 'city') Dock.start(s, part.duration)
      } else settleTrip(s, part.duration)
    }
    if (Metabolism.locked(s) && ['load', 'reserve', 'clockin', 'academy'].includes(cmd)) fail(Metabolism.stop(s))
    if (cmd === 'wallet' && ['boost', 'cell'].includes(a) && !s.journey) return Purse.act(s, a, b, api)
    if (cmd === 'transit') return Transit.act(s, a, b, api)
    if (s.journey || cmd === 'travel') return Journey.act(s, cmd, a, api)
    if (cmd === 'civic') return Benefits.act(s, a, api)
    if (cmd === 'tend') return Physiology.care(s, cmd, a, b, api)
    if (cmd === 'care') {
      if (a === 'shelter' || a === 'aid') assert(Benefits.eligible(s), Benefits.denied)
      const before = s.t
      Complications.begin(s, a)
      const result = Exposure.act(s, cmd, a, b, api)
      Complications.attended(s, a, api)
      if (a === 'shelter' || a === 'aid' || a === 'clinic') Bench.protect(s, (s.t - before) / 60)
      return result
    }
    if (cmd === 'kitchen' && a === 'eat') return Kitchen.act(s, cmd, a, b, api)
    if (cmd === 'platform' && a === 'eat') return Platform.act(s, cmd, a, b, api)
    if (cmd === 'ration') {
      Provisions.act(s, a, b, api)
      Resale.use(s, a, api, b)
      return
    }
    if (cmd === 'task' || cmd === 'retire' || (cmd === 'drive' && s.bench)) return Bench.act(s, cmd, a, api)
    assert(
      !s.bench && (!s.shift || cmd === (s.shift.academy ? 'patrol' : 'clockout')),
      '还没交班。打开当班工牌，做完手里的活。'
    )
    const venue = Venues.get(cmd)
    if (venue) return venue.rules.act(s, a, b, api)
    if (cmd === 'habit') return Habits.act(s, a, b, api)
    if (cmd === 'cat') return StreetCat.act(s, a, api)
    if (cmd === 'reclaim') return Parking.reclaim(s, api)
    if (
      s.parking?.hold &&
      (['energy', 'air', 'retrofit', 'cabin', 'permit', 'stealth', 'move', 'curtain'].includes(cmd) ||
        (cmd === 'garage' && !['back', 'repay', 'arrears'].includes(a) && !(a === 'review' && b === 'repay')))
    )
      fail('车还在停车场，先回去补缴取车。')
    if (cmd === 'scratch') return Lottery.act(s, a, api)
    if (cmd === 'energy') return Energy.act(s, a, b, api)
    if (cmd === 'garage') {
      const prior = Garage.model(s),
        lot = s.garage?.lot ?? 0
      Garage.act(s, cmd, a, b, api)
      if (Garage.model(s) !== prior || lot !== (s.garage?.lot ?? 0)) Parking.arrive(s, null, api)
      return
    }
    if (cmd === 'platform') return Platform.act(s, cmd, a, b, api)
    if (cmd === 'kitchen') return Kitchen.act(s, cmd, a, b, api)
    if (cmd === 'checkup') return Clinic.act(s, a, b, api)
    if (cmd === 'rhinitis') return Rhinitis.act(s, a, api)
    if (cmd === 'vendor') return Vendor.act(s, a, b, api)
    if (cmd === 'resale') return Resale.act(s, cmd, a, b, api)
    if (cmd === 'ask') return AskDesk.act(s, a, b, api)
    if (cmd === 'aiPlan') return AIAccount.subscribe(s, a, api)
    if (cmd === 'grocer') return Grocer.act(s, cmd, a, b, api)
    if (cmd === 'retrofit') return Retrofit.act(s, a, api)
    if (cmd === 'winter') return Winter.act(s, a, api, b)
    if (cmd === 'stall') return Stalls.act(s, a, b, api)
    if (cmd === 'dispatch') return Dispatch.act(s, a, b, api)
    if (cmd === 'wallet') return Purse.act(s, a, b, api)
    if (cmd === 'permit') return Parking.buy(s, api)
    if (cmd === 'stealth') return Parking.act(s, cmd, api)
    if (cmd === 'pantry') return Pantry.sell(s, cmd, a, b, api)
    if (Garage.model(s) === 'none') assert(!['curtain', 'move', 'air'].includes(cmd), '车还在车行。')
    if (Academy.commands.includes(cmd)) return Academy.act(s, cmd, a, b, api)
    if (cmd === 'read') return Library.read(s, a, api)
    if (cmd === 'floor' || cmd === 'tenant') return Blocks.act(s, cmd, a, b, api)
    if (Faces.commands.includes(cmd)) {
      const person = Faces.all[cmd === 'pass' ? Faces.all[+a]?.relay?.to : +a]
      if (cmd === 'drop' || (person && !Blocks.floor(person))) s.inside = null
      const deadline = Streetside.closing(s)
      Faces.act(s, cmd, a, b, api)
      assert(s.t <= deadline, '来不及在闭馆前办完。')
      return
    }
    if (Trades.commands.includes(cmd)) return Trades.act(s, cmd, a, b, api)
    if (s.inside && !Admission.indoor(cmd, a)) s.inside = null
    if (cmd === 'wear') {
      assert(!s.loaded && Object.hasOwn(s.rack || {}, a), '找不到这件衣服。')
      advance(s, 5)
      Fabrics.change(s, a)
      note(s, '换上' + Fabrics.coat(s).name, '上一件挂在车里。')
      return
    }
    if (cmd === 'heatkit') return LocalHeat.act(s, a, b, api)
    if (cmd === 'air' && a !== undefined) return CabinAir.act(s, a, b, api)
    if (cmd === 'cabin') {
      assert(!s.loaded, '先卸下车里的货。')
      return Moisture.use(s, cmd, a, b, api)
    }
    if (cmd === 'curtain') {
      assert(!s.loaded, '要先卸货。')
      assert(a !== 'service', '把帘子送到洗衣店烘干。')
      const v = curtainPlan(s, a)
      assert(!v.error, v.error)
      advance(s, v.min)
      s.curtain = v.next
      note(s, '保温帘', v.text)
    } else if (cmd === 'resolve') {
      resolve(s, a, b)
    } else if (cmd === 'room') {
      const room = Winter.current(s)
      assert(room && !s.loaded, '没有本区的有效房卡。')
      assert(room.kind !== 'hotel', '先回旅店，刷卡进房。')
      assert([30, 60, 180, 360].includes(+a), '请核对退房时间。')
      const minutes = Math.min(+a, (room.until - s.t) / 60, (end - s.t) / 60)
      assert(minutes > 0)
      s.inside = null
      indoors(s, minutes)
      if (!s.failure)
        note(
          s,
          s.t >= room.until ? '交还房卡' : '窗帘背后',
          s.t >= room.until ? '还是得把行李搬回去。' : Winter.room(s, s.loc, room.kind).morning
        )
    } else if (cmd === 'wait') {
      assert([30, 60, 180, 360].includes(+a))
      const inside = !!s.inside
      assert(!s.inside?.direct, '这张条只到柜台，不能在这里等候。')
      const endWait = Streetside.until(s, +a)
      const alert = Frost.canShelter(s)
      do {
        const remaining = (endWait - s.t) / 60
        if (remaining <= 0) break
        advance(s, Math.min(remaining, 30))
        if (!alert && Frost.canShelter(s)) break
      } while (s.mode === 'city' && s.t < endWait)
      if (!inside || s.inside) note(s, '时间过去了', feelings(s))
    } else if (cmd === 'walk') {
      Streetside.walk(s, a, api)
    } else if (cmd === 'visit') {
      assert(!s.loaded && +a === s.loc, '必须先把车停在这里。')
      const v = visitPlan(s, +a, +b)
      assert(v && v.open, v?.reason || '现在不营业。')
      assert(!v.meal, '进店点餐，凭小票取餐。')
      assert(s.breakDay !== day(s), '今天已经歇过一回了。')
      if (v.fee) counter(s, v.name, v.fee)
      indoors(s, v.min)
      if (s.mode === 'end' || s.failure) return
      if (C.roles[+a][+b] === 'bath') Dispatch.launder(s)
      s.breakDay = day(s)
      pleasant(s)
      s.relax = Math.max(s.relax, v.rest)
      s.strain = Math.max(0, s.strain - v.rest)
      s.warmUntil = Math.max(s.warmUntil, s.t + H)
      note(s, v.name, v.text)
    } else if (cmd === 'buy') {
      if (a === 'curtain') assert(!s.loaded, '先卸下货。保温帘只在门市量窗。')
      assert(shop[a] && !owned(s, a), '车上已有同类物品。')
      const [name, , field, val] = shop[a]
      if (field === 'bed' || a === 'tool' || a === 'liner') assert(!s.loaded, '先卸货，车里才能腾出空位。')
      assert(b !== 'online', '线上订单要从邻里购下单。')
      assert(shopKeys(s).includes(a))
      if (field === 'heat') {
        const limit = Provisions.canReceive(s, [{ id: 'd06', qty: val }])
        assert(!limit, limit)
      }
      counter(s, name, localPrice(s, a))
      if (['meals', 'heat'].includes(a)) Supply.remove(s, a, s.loc, 1, 'sold')
      advance(s, 10)
      if (Object.hasOwn(Fabrics.catalog, a)) Fabrics.buy(s, a)
      else if (a === 'liner') s.liner = true
      else if (field === 'meals') Pantry.add(s, val, 'local')
      else if (field === 'heat') s.heat += val
      else s.items[field] = true
      if (a === 'tool') s.locker = 'rear'
      note(s, '取货单', name + (Garage.model(s) === 'none' ? '已收好。' : '已送到车上。'))
    } else if (cmd === 'eat') {
      if (a === 'food') {
        assert(s.items.food)
        delete s.items.food
        eat(s, '红豆面包')
      } else {
        assert(a === 'meals' || a === 'meal', '热饭要到店里点。')
        assert(Pantry.consume(s), '食袋里没有可吃的便当了。')
        eat(s, '便当')
      }
      advance(s, 15)
      note(s, '吃过了', s.eaten.at(-1).label + '。胃里暖了一会儿。')
    } else if (cmd === 'move') {
      assert(!s.loaded, '货笼正压着，不好挪动。')
      if (a === 'locker') {
        assert(s.locker !== 'none')
        s.locker = s.locker === 'front' ? 'rear' : 'front'
      } else {
        assert(folds[s.bed])
        s.bed = folds[s.bed]
      }
      advance(s, 10 + delay(s, 'move'), 'handling')
      const damp = a !== 'locker' && s.odor > 0 ? '挪动时，手指碰到了湿漉漉的垫布。' : ''
      note(
        s,
        '重新摆放',
        bedName(s) +
          '。' +
          damp +
          (s.locker === 'none' ? '' : '工具箱在' + (s.locker === 'front' ? '车头。' : '尾门边。'))
      )
    } else if (cmd === 'sell') {
      assert(!s.loaded && s.loc === 4 && s.locker !== 'none')
      pay(s, '旧工具箱转卖', -90)
      delete s.items.tool
      s.locker = 'none'
      advance(s, 15)
      note(s, '旧货摊', '对方数了九张十元。工具箱搬走了。')
    } else if (cmd === 'air') {
      assert(!s.loaded, '货笼挡着，垫布还抽不出来。')
      const damp = s.odor === 1
      if (damp) s.odor = 0
      s.tailgateOpen = true
      try {
        advance(s, 30)
      } finally {
        delete s.tailgateOpen
      }
      note(
        s,
        '开门通风',
        damp
          ? '把垫布挂在门边晾了半小时，摸上去干了。'
          : s.odor >= 2
            ? '风一吹，味道淡了些。门刚关上，垫布里的鱼腥味又返了出来。'
            : '开着尾门吹了半小时，厢里的闷气散了。'
      )
    } else if (cmd === 'reserve') {
      assert(!s.job)
      const j = orders(s).find((v) => v.id === a)
      assert(j, '这批活已经收工了。')
      const review = Admission.freight(s, j, 'reserve')
      assert(!review.reason, review.reason)
      if (b === 'remote') {
        need(s, 'jobs', j.pro ? 2 : 1)
        energy(s, 45, 'jobs')
        if (j.deadline - s.t > 17 * 60) {
          j.callAt = s.t + 15 * 60
          j.replyBy = Math.min(j.deadline - 2 * 60, j.callAt + 30 * 60)
        }
      } else assert(!j.pro && j.from === s.loc)
      s.job = j
      note(s, '留单 · ' + j.name, zones[j.from][0] + '，' + hm(j.close * 60) + ' 前登记。')
    } else if (cmd === 'replyJob') {
      const j = s.job
      assert(j?.replyBy && !s.loaded && j.callAt <= s.t && s.t < j.replyBy, '没有待回复的来电。')
      energy(s, 5, 'call')
      confirmJob(j)
      advance(s, 2)
      note(s, '已回电', j.name + ' · 货主还给你留着这单。')
    } else if (cmd === 'cancel') {
      assert(s.job && !s.loaded)
      note(s, '退单', s.job.name + '，未装货，不扣款。')
      s.job = null
    } else if (cmd === 'load') {
      const j = s.job
      assert(j && !s.loaded)
      const reason = jobIssue(s, j)
      if (reason) fail(reason)
      assert(!j.callAt || s.t < j.callAt, '先给货主回电确认。')
      const route = j.count && j.from !== j.to ? road(s, j.from, j.to, true) : null
      if (route?.energy?.add) return Forecourt.trip(s, 'load', j.to, route, api)
      confirmJob(j)
      loadTruck(s, route, api)
    } else if (cmd === 'deliver') {
      assert(s.loaded && s.job)
      const j = s.job
      Dock.dispatch(s)
      const trip = haulMinutes(s, j)
      Bench.start(s, cmd, a, trip, { kind: j.count ? 'drive' : 'local', name: j.name, zone: j.from, to: j.to })
    } else if (cmd === 'shelter') {
      assert(!s.loaded && Garage.model(s) !== 'none' && ['plain', 'heat'].includes(a), '现在不能在车内歇脚。')
      const q = shelter(s, a === 'heat')
      assert(!q.issue, q.issue)
      if (q.ticket) {
        assert(!q.ticket.issue, q.ticket.issue)
        if (q.fee) pay(s, '休息泊位', q.fee)
        Parking.enter(s, 'park', api, q.min, q.ticket, true)
      }
      Repose.standby(s, q, api)
      if (q.ticket) Parking.wake(s, 'park', api)
      if (!s.failure) note(s, '车窗内', Frost.summary(s))
    } else if (cmd === 'sleep') {
      assert(a !== 'hotel', '到旅店安顿好，再关灯。')
      return Repose.act(s, a, b, api)
    } else if (cmd === 'handset') {
      const start = a === 'on'
      assert(start ? s.phoneOff : a === 'off' && !s.phoneOff, '请检查手机开关。')
      assert(cell(s).usable, '屏幕没亮。先捂热手机或充电。')
      s.phoneOff = true
      advance(s, start ? 5 : 3)
      if (s.mode !== 'city') return
      if (!start) note(s, '已关机', '屏幕熄了。收不到来电和消息了。')
      else if (!cell(s).usable) note(s, '开机失败', '屏幕闪了一下，又暗了下去。')
      else {
        delete s.phoneOff
        note(s, '已开机', '等了好一会儿，信号才一格格亮起来。')
        Platform.tick(s, api)
        if (s.job?.replyBy && s.t >= s.job.callAt)
          note(s, '未接来电', s.job.name + ' · ' + clock(s.job.replyBy) + ' 前给货主回电。')
      }
    } else if (cmd === 'warm') {
      advance(s, 20)
      s.warmUntil = s.t + H
      note(
        s,
        '内袋',
        s.phoneOff
          ? '手机捂热了，还关着机。'
          : s.p.charge
            ? '手机捂热了，屏幕重新亮起来。'
            : '手机捂热了，电池依旧是空的。'
      )
    } else if (cmd === 'charge') {
      Charging.act(s, a, api)
    } else if (cmd === 'fastCharge') {
      Charging.fast(s, a, b, api)
    } else if (cmd === 'bankPlug') {
      Charging.plug(s, a, api)
    } else if (cmd === 'replace') {
      assert(!Charging.connected(s), '先拔掉共享充电宝。')
      assert(service(s, 3, 9, 20))
      counter(s, '更换电池', 499)
      advance(s, 90)
      Power.replace(s.p)
      s.warmUntil = s.t + H
      note(s, '维修凭证', '新电池已装好。额定容量 5000 mAh。')
    } else if (cmd === 'subscribe') {
      const target = typeof b === 'object' && b !== null ? b : { tier: b }
      const tier = target.tier,
        days = target.days
      assert(Object.hasOwn(plans, a) && ['1', '2', '3', 1, 2, 3].includes(tier), '请核对服务档位。')
      const q = subscription(s, a, +tier, days)
      assert(q && q.amount > 0, '请核对订阅档位和期限。')
      energy(s, 10, a)
      const detail =
        apps[a][0] + ' · ' + plans[a][q.tier - 1].name + ' · ' + (q.upgrading ? '升级' : q.days + ' 天')
      pay(s, detail, q.amount / 100, true)
      s.subs[a] = { tier: q.tier, until: q.until, ...(q.days === 7 ? {} : { days: q.days }) }
      note(s, '订阅成功', detail + ' · 有效至 ' + when(q.until) + '，到期停用。')
    } else if (cmd === 'open') {
      need(s, a)
      energy(s, apps[a][4], a)
    } else if (cmd === 'stream' || cmd === 'openStream') {
      need(s, 'fun')
      if (cmd === 'openStream') energy(s, apps.fun[4], 'fun')
      Linqin.play(s, a, b, api)
    } else if (cmd === 'record') {
      need(s, 'body')
      const e = s.eaten.at(-1)
      assert(e && e.at + H * 3 > s.t && !s.readings.some((r) => r.at === e.at), '没有可录入的新餐食。')
      energy(s, 12, 'body')
      s.readings.push(e)
      note(s, '知身', e.label + '已记入。')
    } else if (cmd === 'listen') {
      const film = a === 'film'
      need(s, 'fun', film ? 2 : 1)
      assert(s.played !== day(s), '今天的节目已结束。')
      const clip = Nightmail.play(s, film)
      energy(s, film ? 195 : 95, 'fun')
      s.played = day(s)
      advance(s, film ? 60 : 30)
      pleasant(s)
      s.relax = Math.max(s.relax, film ? 90 : 45)
      note(s, film ? '深夜短片' : '林檎来信', clip)
    } else if (cmd === 'borrow' || cmd === 'repay') {
      if (a === 'app') {
        need(s, 'bank', 2)
        energy(s, 25, 'bank')
      } else assert(service(s, 3, 9, 17))
      if (cmd === 'borrow') {
        assert(!Garage.arrears(s), '到期车款未缴清，周转额度暂停。')
        assert(!Solvency.freeze(s), Solvency.freeze(s))
        const q = L.quote(s.l, s.t)
        const principal = b == null ? q.available : api.index(b) * 100
        assert(!q.reason, q.reason)
        assert(L.amounts(s.l, s.t).includes(principal), '本期没有这个档位。')
        assert(L.borrow(s.l, 'loan' + ++s.seq, principal, s.t), '本次未能放款。')
      } else {
        const { paper, channel } = Purse.tender(s, s.l.debt, a === 'app', true)
        assert(L.repay(s.l, 'paid' + ++s.seq, s.t, paper, channel), '余额不足，未能结清。')
      }
      note(s, '泽行回单', cmd === 'borrow' ? '周转款已入账。' : '本笔借款已结清。')
    } else fail('没有这个动作。')
  }
  const washTime = (s) =>
    (s.loc === 2 ? 100 : 60) + extra(s, 'pipes') + (Pressures.has(s, 'linen') ? 50 : 0) + Winter.utility(s).delay
  const terms = Object.freeze([
    Object.freeze({ days: 7, percent: 100, label: '原价' }),
    Object.freeze({ days: 30, percent: 90, label: '九折' }),
    Object.freeze({ days: 90, percent: 70, label: '七折' }),
  ])
  const subscriptionTerm = (s, k) => (level(s, k) ? (s.subs[k].days ?? 7) : 7)
  function subscription(s, k, tier, days = subscriptionTerm(s, k)) {
    const current = level(s, k),
      term = terms.find((x) => x.days === days)
    if (
      !term ||
      !Object.hasOwn(plans, k) ||
      !Number.isSafeInteger(tier) ||
      !plans[k][tier - 1] ||
      (current && days !== subscriptionTerm(s, k))
    )
      return null
    const until = current ? s.subs[k].until : s.t + days * D
    const seconds = until - s.t
    const priceAt = (t, percent = term.percent) =>
      t ? Math.round((plans[k][t - 1].price * percent * days) / 7) : 0
    const full = priceAt(tier)
    const service = current
      ? Math.max(
          1,
          Math.round((full * seconds) / (days * D)) - Math.round((priceAt(current) * seconds) / (days * D))
        )
      : full
    const toll = Pressures.has(s, 'tariff') ? 300 : 0
    const amount = current >= tier ? 0 : service + toll
    return {
      tier,
      days,
      until,
      seconds,
      percent: term.percent,
      toll,
      amount,
      full,
      average: Math.round(full / days),
      saving: priceAt(tier, 100) - full,
      overhang: Math.max(0, until - end),
      upgrading: current > 0,
    }
  }
  const planPrice = (s, k, tier, days) => subscription(s, k, tier, days)?.amount / 100
  function validSubscriptions(s) {
    return Object.entries(s.subs).every(
      ([k, v]) =>
        v &&
        Object.hasOwn(plans, k) &&
        Number.isSafeInteger(v.tier) &&
        !!plans[k][v.tier - 1] &&
        terms.some(
          (it) =>
            it.days === (v.days === undefined ? 7 : v.days) &&
            Number.isSafeInteger(v.until) &&
            v.until >= 0 &&
            v.until <= s.t + it.days * D
        )
    )
  }
  function restore(s) {
    if (!s || s.schema_version !== 1) return s
    if (s.items?.photo) {
      delete s.items.photo
      if (s.mode === 'office' && !s.prologue) s.packingCarry = 4
    }
    if (s.photos && Array.isArray(s.history)) s.history = s.history.filter((e) => e.title !== '合照背面')
    if (s.photos && Array.isArray(s.trail))
      for (const row of s.trail) if (row.label === '合照背面') row.label = '歇了一会儿'
    delete s.photos
    delete s.photoDay
    const p = s.metabolism
    if (
      s.hydration?.urge === undefined &&
      p?.waterAt === undefined &&
      Number.isFinite(p?.dose) &&
      p.dose > 0 &&
      p.dose < 1 &&
      p.drinkAt > 0 &&
      p.ban <= s.t &&
      s.lastRest > p.drinkAt
    )
      p.dose = 0
    if (s.sleep === undefined) s.sleep = []
    Ledger.restore(s.l, s.t)
    Benefits.restore(s)
    Garage.restore(s)
    Bench.restore(s)
    if (
      s.mode === 'office' &&
      s.started === 9.5 * H &&
      (!s.prologue || s.prologue === true) &&
      s.legacyPacked === undefined
    ) {
      s.legacyPacked = Object.keys(s.items || {}).length
      s.firstMorning = true
    }
    if (s.prologue === true) {
      delete s.prologue
      delete s.claimed
      s.firstMorning = true
    }
    if (Array.isArray(s.history))
      for (const event of s.history) if (event?.title === '夜航来信') event.title = '林檎来信'
    return Winter.restore(s)
  }
  function journalValid(s) {
    const time = (at) => Number.isSafeInteger(at) && at >= 0 && at <= s.t
    const location = (z) => Number.isInteger(z) && !!zones[z]
    const dated = (d) => Number.isInteger(d) && d >= 1 && d <= day(s)
    const meal = (e) => e && time(e.at) && typeof e.label === 'string'
    return (
      Array.isArray(s.sleep) &&
      s.sleep.every((r) => r && time(r.at) && dated(r.d) && typeof r.text === 'string') &&
      Array.isArray(s.workDays) &&
      s.workDays.every(dated) &&
      Array.isArray(s.eaten) &&
      s.eaten.every(meal) &&
      Array.isArray(s.readings) &&
      s.readings.every(meal) &&
      Array.isArray(s.done) &&
      s.done.every((id) => typeof id === 'string') &&
      (s.punches === undefined ||
        (Array.isArray(s.punches) &&
          s.punches.every(
            (r) => r && time(r.at) && dated(r.day) && location(r.zone) && Number.isFinite(r.gross)
          ))) &&
      Array.isArray(s.history) &&
      s.history.every((e) => e && time(e.at) && typeof e.title === 'string' && typeof e.text === 'string') &&
      (s.trail === undefined ||
        (Array.isArray(s.trail) &&
          s.trail.every(
            (r) =>
              r &&
              time(r.start) &&
              time(r.end) &&
              r.start < r.end &&
              location(r.from) &&
              location(r.to) &&
              typeof r.label === 'string' &&
              ['meet', 'work', 'drive', 'rest', 'life'].includes(r.kind)
          ))) &&
      Array.isArray(s.schedule) &&
      s.schedule.every(
        (e) =>
          e &&
          Object.hasOwn(stories, e.type) &&
          Number.isInteger(e.variant ?? 0) &&
          !!stories[e.type][e.variant ?? 0] &&
          typeof e.major === 'boolean' &&
          Number.isInteger(e.at) &&
          e.at >= 0 &&
          e.at < W.end &&
          Number.isInteger(e.until) &&
          e.until > e.at &&
          e.until <= W.end + D &&
          typeof e.key === 'string' &&
          /^[0-9]+-[a-z]+$/.test(e.key)
      ) &&
      Array.isArray(s.cleared) &&
      s.cleared.every((k) => typeof k === 'string')
    )
  }
  function validSave(state) {
    try {
      if (
        Object.hasOwn(state, 'workZone') ||
        /[<>]/.test(JSON.stringify(state)) ||
        state.schema_version !== 1 ||
        !Number.isInteger(state.t) ||
        state.t < 0 ||
        state.t > W.end ||
        !WorldSeed.valid(state.seed) ||
        !Number.isSafeInteger(state.seq) ||
        state.seq < 0 ||
        state.seq === Number.MAX_SAFE_INTEGER ||
        !Number.isInteger(state.loc) ||
        !zones[state.loc] ||
        (state.waypoint !== undefined && !Places.get(state.waypoint)) ||
        !['office', 'city', 'end'].includes(state.mode) ||
        !Number.isSafeInteger(state.l?.cash) ||
        !journalValid(state) ||
        (state.mode === 'end') !== (state.t === W.end || !!state.failure) ||
        (state.failure !== undefined && typeof state.failure !== 'string') ||
        !state.subs ||
        typeof state.subs !== 'object' ||
        Array.isArray(state.subs) ||
        typeof state.loaded !== 'boolean' ||
        (state.loaded && !state.job) ||
        !Array.isArray(state.l.entries) ||
        !Array.isArray(state.l.pending) ||
        !Object.keys(state.items).every((k) => Object.hasOwn(offices, k) || k === 'curtain') ||
        !Number.isFinite(power(state).usable) ||
        (state.missedJobs !== undefined &&
          (!Array.isArray(state.missedJobs) ||
            state.missedJobs.length > 64 ||
            !state.missedJobs.every(
              (id) => typeof id === 'string' && /^[0-9]+:[a-z]+:(all|[0-9]|1[0-9]|2[0-3])$/.test(id)
            ))) ||
        (state.missedCall !== undefined &&
          (!Number.isSafeInteger(state.missedCall) || state.missedCall < 0 || state.missedCall > state.t)) ||
        ((state.job?.callAt !== undefined || state.job?.replyBy !== undefined) &&
          (state.loaded ||
            !Number.isSafeInteger(state.job.callAt) ||
            !Number.isSafeInteger(state.job.replyBy) ||
            state.job.callAt < 0 ||
            state.job.callAt >= state.job.replyBy ||
            state.job.replyBy > state.job.deadline ||
            state.job.replyBy <= state.t ||
            state.job.replyBy - state.job.callAt > 1800)) ||
        (state.job &&
          (!zones[state.job.from] ||
            !zones[state.job.to] ||
            !/^[0-9]+:[a-z]+:(all|[0-9]|1[0-9]|2[0-3])$/.test(state.job.id)))
      )
        throw Error()
      if ((state.hero !== undefined && state.hero !== '享平') || (state.prologue && state.mode !== 'office'))
        throw Error()
      if (
        state.prologue !== undefined &&
        (!Object.hasOwn(openingMinutes, state.prologue) ||
          !state.firstMorning ||
          state.t !== openingMinutes[state.prologue] * 60)
      )
        return false
      if (state.firstMorning !== undefined && (state.firstMorning !== true || state.mode !== 'office'))
        return false
      if (
        state.mode === 'office' &&
        !state.prologue &&
        (state.t < officeStart * 60 || state.t > officeClosing * 60)
      )
        return false
      if (!Object.values(state.items).every((v) => v === true)) return false
      if (state.flask && state.flask.apple !== undefined && state.flask.apple !== true) return false
      if (
        state.flask &&
        (!state.items.flask ||
          !Number.isInteger(state.flask.sips) ||
          state.flask.sips < 0 ||
          state.flask.sips > 2 ||
          !Number.isSafeInteger(state.flask.filled) ||
          state.flask.filled < 0 ||
          state.flask.filled > state.t)
      )
        return false
      if (!validSubscriptions(state)) return false
      if (
        !Repose.valid(state) ||
        !LocalHeat.valid(state) ||
        !CabinAir.valid(state) ||
        !Clinic.valid(state) ||
        !Conditioning.valid(state) ||
        !Solvency.valid(state) ||
        !Complications.valid(state) ||
        !AskDesk.valid(state) ||
        !Energy.valid(state) ||
        !Exposure.valid(state) ||
        !Lottery.valid(state) ||
        !Benefits.valid(state) ||
        !Kitchen.valid(state) ||
        !Rhinitis.valid(state) ||
        !Vendor.valid(state) ||
        !Resale.valid(state) ||
        !Platform.valid(state) ||
        !Outfit.valid(state) ||
        !AIAccount.valid(state) ||
        !Habits.valid(state) ||
        !Venues.valid(state) ||
        !Metabolism.valid(state) ||
        !Grocer.valid(state) ||
        !Provisions.valid(state) ||
        !Retrofit.valid(state) ||
        !Bench.valid(state) ||
        !Checkout.valid(state) ||
        !Workload.valid(state) ||
        !Stalls.valid(state) ||
        !Admission.valid(state) ||
        !Pressures.valid(state) ||
        !Winter.valid(state) ||
        !Dispatch.valid(state) ||
        !StreetCat.valid(state) ||
        !Purse.valid(state) ||
        !Power.valid(state) ||
        !Linqin.valid(state) ||
        !Charging.valid(state) ||
        !Frost.valid(state) ||
        !Garage.valid(state) ||
        !Supply.valid(state) ||
        !Pantry.valid(state) ||
        !Parking.valid(state) ||
        !Journey.valid(state)
      )
        return false
      if (
        !Library.valid(state) ||
        !Moisture.valid(state) ||
        !Fabrics.valid(state) ||
        !Physiology.valid(state) ||
        (state.thermalReserve !== undefined &&
          !(Number.isFinite(state.thermalReserve) && state.thermalReserve >= 0 && state.thermalReserve <= 1))
      )
        return false
      Cargo.plan(state.bed, state.locker, 0, Garage.model(state))
      W.issues(state)
      W.orders(state)
      W.feelings(state)
      const { curtain, shift, bench, inside, parcel } = state
      if (
        curtain &&
        (!state.items.curtain ||
          typeof curtain.hung !== 'boolean' ||
          !Number.isInteger(curtain.damp) ||
          curtain.damp < 0 ||
          curtain.damp > 4)
      )
        return false
      if (inside && (inside.zone !== state.loc || !Blocks.hubs[inside.zone]?.floors[inside.floor])) return false
      if (
        shift &&
        (state.loaded ||
          shift.zone !== state.loc ||
          !Number.isInteger(shift.day) ||
          shift.day > day(state) ||
          (shift.academy && shift.zone !== Academy.plan(state).zone))
      )
        return false
      if (shift?.academy && !Academy.valid(shift)) return false
      if (bench && state.mode !== 'end') {
        if (
          !Number.isInteger(bench.step) ||
          bench.step < 0 ||
          bench.step >= bench.segments ||
          !Number.isInteger(bench.duration) ||
          bench.duration <= 0 ||
          bench.segments !== Bench.segments(bench.duration)
        )
          return false
        if (
          !['clockin', 'clockout', 'academy', 'patrol', 'deliver'].includes(bench.command) ||
          bench.job.zone !== state.loc
        )
          return false
        if (bench.command === 'deliver' ? !state.job || !state.loaded : !shift) return false
        if (!Number.isInteger(bench.started) || bench.started > state.t) return false
        if (JSON.stringify(bench.task) !== JSON.stringify(Bench.current(state, bench))) return false
      }
      if (
        parcel &&
        (Faces.all[parcel.id]?.kind !== 'errand' ||
          !Number.isInteger(parcel.until) ||
          state.faces?.[parcel.id]?.[0]?.status !== 'carrying')
      )
        return false
      for (const [id, actions] of Object.entries(state.faces || {})) {
        const p = Faces.all[id]
        if (!p || !Array.isArray(actions) || actions.length > (p.chapters?.length || 1)) return false
        if (
          actions.some(
            (entry, j) =>
              !Number.isInteger(entry.at) ||
              !Number.isInteger(entry.index) ||
              entry.index < 0 ||
              entry.index >= (p.chapters?.[j].choices.length || 2) ||
              typeof entry.reply !== 'string'
          )
        )
          return false
      }
      return true
    } catch {
      return false
    }
  }
  const journals = ['history', 'eaten', 'readings', 'schedule', 'pressureTable', 'punches', 'sleep', 'palate']
  function fork(state) {
    const data = { ...state, l: { ...state.l, entries: undefined }, trail: undefined }
    for (const key of journals) if (state[key]) data[key] = undefined
    const s = structuredClone(data)
    s.l.entries = state.l.entries.slice()
    s.trail = state.trail || []
    for (const key of journals) if (state[key]) s[key] = key === 'palate' ? state[key] : state[key].slice()
    return s
  }
  function step(state, ...args) {
    const s = fork(state)
    try {
      if (args[0] === 'mark') {
        const id = args[1]
        assert(
          s.mode === 'city' && !s.prologue && !s.journey && !s.cooking && !Venues.active(s) && !s.vendor?.shift,
          '等回到街上再看地图。'
        )
        if (id === '' && s.waypoint) delete s.waypoint
        else {
          assert(Places.available(s, id), '找不到这个地址。')
          s.waypoint = id
        }
        return { s, events: [] }
      }
      Frost.turn(s)
      StreetCat.notice(s)
      const leaving = args[0] === 'forecourt' && args[1] === 'leave' && s.forecourtShift?.route
      const minor = leaving
        ? delayFor({ ...s, t: s.forecourtShift.at }, s.forecourtShift.service)
        : delayFor(s, ...args)
      action(s, ...args)
      if (state.campShift && args[0] !== 'camp') Camp.finish(s)
      if (s.mode === 'city' && s.workMinutes > state.workMinutes && !['take', 'quit'].includes(args[1]))
        Hydration.relieve(s)
      if (!s.forecourtShift && (!leaving || s.journey || s.loaded) && !(args[0] === 'travel' && s.transitShift))
        afterAction(s, minor)
      if (s.mode === 'end' && s.forecourtShift) Forecourt.interrupt(s, physical)
      Linqin.echo(s, state.t, args[0], note)
      if (s.missedCall !== undefined && power(s).usable && s.mode === 'city') {
        note(s, '跑一趟 · 未接来电', when(s.missedCall) + ' 货主没等到回电，已另找司机。')
        delete s.missedCall
      }
      Solvency.assess(s, physical, s.t >= end)
      if (s.mode === 'end') {
        if (s.forecourtShift) Forecourt.interrupt(s, physical)
        Inn.settle(s, physical)
        if (s.journey?.ticket) delete s.journey
        Venues.clear(s)
      }
      StreetCat.notice(s)
      if (s.garage?.review) Garage.restore(s)
      if (s.t > state.t) {
        const cmd = args[0]
        const kind = ['meet', 'pass', 'drop'].includes(cmd)
          ? 'meet'
          : s.workMinutes > state.workMinutes
            ? 'work'
            : s.travelMinutes > state.travelMinutes && !state.parking?.hold
              ? 'drive'
              : ['rest', 'sleep', 'nap', 'walk', 'sit', 'read'].includes(cmd) ||
                  (cmd === 'inn' && ['lights', 'sit'].includes(args[1]))
                ? 'rest'
                : 'life'
        const label =
          s.history.slice(state.history.length).find((e) => !e.text.includes('¥'))?.title ||
          s.history.at(-1)?.title ||
          cmd
        s.trail = [...s.trail, { start: state.t, end: s.t, kind, from: state.loc, to: s.loc, label }]
      }
      return { s, events: s.history.slice(state.history.length) }
    } catch (e) {
      return { s: state, error: e.message, events: [] }
    }
  }
  globalThis.W = {
    measurements,
    coworkers: Checkout.coworkers,
    begin,
    restore,
    officeStart,
    officeLeft,
    officeClosing,
    intel: Insight.intel,
    pressures: Pressures.active,
    washTime,
    winter: Winter.status,
    lodging: Winter.lodging,
    labor: Dispatch.status,
    digital: Purse.digital,
    daylight,
    shelter,
    lowTonight,
    workSinceRest,
    project,
    bedName,
    plans,
    weather,
    outlook,
    seedAt,
    condition,
    environment,
    instrument,
    create,
    validSave,
    portrait,
    curtainPlan,
    visitPlan,
    step,
    delay,
    issues,
    affected,
    extra,
    delayFor,
    bowlPrice,
    chargingTime,
    when,
    day,
    clock,
    minute,
    date,
    forecast,
    road,
    temperature,
    phoneTemp,
    power,
    level,
    offices,
    zones,
    apps,
    beds,
    folds,
    spread,
    bills,
    feelings,
    tired,
    orders,
    jobIssue,
    loadMin,
    haulMinutes,
    shop,
    owned,
    shopKeys,
    localPrice,
    restCost,
    service,
    chargeFee,
    sleepPlan,
    planPrice,
    subscription,
    terms,
    subscriptionTerm,
    holidays,
    pad,
    hm,
    D,
    H,
    end,
  }
})()

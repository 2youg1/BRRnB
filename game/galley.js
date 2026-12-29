;(() => {
  'use strict'
  const fish = {
    mackerel: ['鲅鱼柳', 3, 2, '葱香鲅鱼饭', 18, '刀口塞了葱白，鱼皮煎成一张薄脆。', 'f131', 35, 18, 5],
    squid: ['鱿鱼串', 2, 2, '酱烤鱿鱼饭', 20, '竹签一抽，整排鱿鱼卷就落到饭上。', 'f132', 32, 12, 8],
    prawns: ['对虾', 2, 3, '蒜蓉双虾饭', 22, '虾壳咔嚓一响，蒜蓉黄油流到了碗底。', 'f16', 29, 14, 4],
    salmon: ['鲑鱼切', 3, 3, '柚香鲑鱼饭', 24, '柚子皮切得极细，夹在鱼肉的纹路里。', 'f129', 36, 23, 5],
    shells: ['扇贝', 2, 2, '豉香扇贝饭', 21, '把贝壳当成小勺，拢起最后几粒米。', 'f130', 27, 11, 3],
    eel: ['鳗鱼段', 4, 2, '蒲烧鳗鱼饭', 26, '鳗鱼刷了两遍酱，竹筷一压就散了。', 'b15', 31, 24, 9],
    tofu: ['老豆腐', 2, 1],
    potato: ['薯角', 2, 2],
    corn: ['玉米段', 1, 2],
  }
  const mains = Object.keys(fish).slice(0, 6)
  const extras = Object.keys(fish).slice(6)
  const sides = {
    kelp: ['海带丝', 0, 'f188', 3, 8, 1050],
    radish: ['脆萝卜', 1, 'f145', 4, 13, 860],
    kimchi: ['辣白菜', 2, 'f190', 4, 17, 1300],
  }
  const guests = [
    ['送冰的林姐', '刚卸了三车冰，手还没化开。', '捧着碗比戴两副手套管用。'],
    ['船电师傅', '我一说要吃点热的，船上那伙人就递给我个电烙铁。', '香。刚才差点习惯性地问你保修多久。'],
    ['赶早的鱼贩', '喊了一早上跳楼价，嗓子也跟着下去了。', '别问我鱼新不新鲜。你看，我自己都在这儿吃。'],
    ['护航艇轮机员', '海上晃了一夜，回来坐板凳还想找根绳拴一下。', '刚才碗没动。总算靠岸了。'],
    ['堤上拍鸟的', '镜头没盖好，白鸥给我拍了张证件照。', '给你看。整张就一个鼻孔。'],
    ['修网的阿伯', '人家说在网上接活。我也在网上，一针五毛。', '以前我闺女也爱吃这口。寄过去就不脆了。'],
    ['拖船驾驶员', '大船进港全听我指挥。回家我负责听指挥。', '等会儿去菜场。清单写在手背上了。'],
    ['穿雨靴的会计', '今天对了八遍账，差一条黄鱼。', '破案了。监控里那位，白羽毛，黄嘴。'],
    ['夜班过磅员', '我这辈子最常说的两个字，去皮。', '别真给我去皮啊，脆的才香。'],
    ['冻库来的小蒋', '手机冻得只剩一格电。现在我俩同病相怜。', '我先充好了。它还在外套里睡。'],
    ['手绘海图的', '地图上这一片只有一个锚。画小了。', '明天补上这一口锅。'],
    ['卖船票的岑姨', '刚有人问，船票包不包海景。', '我说包，连风一起。没敢说包饭。'],
  ]
  const fires = { left: [2, 0], even: [1, 1], right: [0, 2] }
  const rounds = [
    [600, 100, 2, 15, 35, 200],
    [800, 200, 3, 18, 40, 300],
    [900, 300, 3, 20, 42, 400],
    [1200, 400, 6, 25, 52, 500],
  ]
  const prefix = (s) => 'galley/' + W.day(s) + '/'
  const bills = (s) => s.l.entries.filter((e) => e.kind === 'wage' && e.id.startsWith(prefix(s)))
  function ticket(s, number = bills(s).length) {
    if (!rounds[number]) return null
    const day = W.day(s)
    const pick = (tag, n) => WorldSeed.stream(s.seed, 'galley.' + tag, day, number)(n)
    const start = (W.seedAt(s.seed, 0, 'galley.catch') + day + number) % mains.length
    const items = [mains[start]]
    if (number > 1) items.push(mains[(start + 1 + pick('second', mains.length - 1)) % mains.length])
    if (number % 2) items.push(extras[pick('extra', extras.length)])
    const side = Object.keys(sides)[pick('side', 3)]
    const crisp = number && pick('crisp', 2) ? items[pick('edge', items.length)] : ''
    const guest = (W.seedAt(s.seed, day, 'galley.guests') + number * 5) % guests.length
    const [wage, bonus, warm, limit, seconds, rush] = rounds[number]
    const code = [...items, side, crisp, guest].join('.')
    const name = items.map((k) => fish[k][0]).join('、')
    const request = name + '，配' + sides[side][0] + '。' + (crisp ? fish[crisp][0] + '正面煎脆些。' : '')
    return { number, items, side, crisp, guest, code, wage, bonus, warm, limit, seconds, rush, name, request }
  }
  function hours(s) {
    const kitchen = Winter.kitchen(s, 1)
    const base = s.t - (s.t % W.D)
    const start = base + Math.max(6, kitchen.start) * W.H
    const end = Math.min(base + Math.min(20, kitchen.finish) * W.H, W.end)
    const time = W.clock(start) + '–' + W.clock(end)
    const reason = kitchen.locked ? kitchen.reason : s.t < start || s.t >= end ? '开火时间 ' + time + '。' : ''
    return { start, end, time, reason, kitchen }
  }
  const busy = (s, customer = false) =>
    (!customer && s.job) ||
    s.loaded ||
    s.bench ||
    s.shift ||
    s.journey ||
    s.cooking ||
    s.vendor?.shift ||
    (Venues.active(s) && !s.galleyShift)
  const entry = (s, customer = false) =>
    (s.loc !== 1 || s.mode !== 'city' ? '饭摊在渔港市场。' : '') ||
    hours(s).reason ||
    (busy(s, customer) || s.galleyShift ? '手上的活还没交。' : '')
  function issue(s) {
    const q = ticket(s)
    return (
      entry(s) ||
      (Metabolism.locked(s) ? Metabolism.stop(s) : '') ||
      (W.tired(s) ? '眼皮直打架，怕是要把手也煎了。' : '') ||
      Workload.permitted(s, 1) ||
      (!q ? '四张单都交齐了，今天的短工就到这儿。' : '') ||
      (s.t + q.limit * 60 > hours(s).end ? '要收火了，今天不接这桌了。' : '')
    )
  }
  function dish(s, key, side, paid) {
    if (!mains.includes(key) || !Object.hasOwn(sides, side)) return null
    const [, , , name, price, flavor, part, protein, fat, sugar] = fish[key]
    const [veg, add, jar, fiber, vitamin, salt] = sides[side]
    const kitchen = hours(s).kitchen
    const ingredients = key === 'eel' ? [part, jar] : ['f01', part, jar]
    const nutrients = Metabolism.pack(
      7,
      86 + sugar,
      protein,
      fat,
      fiber,
      vitamin,
      salt,
      0.71,
      0,
      268,
      0,
      sugar,
      4
    )
    const fee = price + add + kitchen.price
    const min = 24 + (key === 'eel' || key === 'salmon' ? 4 : 0)
    const meal = {
      name: name + '配' + veg,
      kind: 'meal',
      ingredients,
      nutrients,
      hot: true,
      taste: 84,
      spicy: side === 'kimchi' ? 1 : 0,
    }
    const reason =
      entry(s, true) ||
      kitchen.reason ||
      (s.t + min * 60 > hours(s).end ? '铁板快收了，来不及现煎。' : '') ||
      (paid ? '' : Metabolism.gate(s, meal))
    return { key, side, meal, fee, min, reason, flavor }
  }
  const kitchens = [
    ['掀锅捞肉', '厂牌压着餐券，一角沾着白菜汤。', '白菜炖透了。刚想嚼，叶子已经顺着汤咽下去了。'],
    ['起网捞饺子', '有人把饺子摆成一圈，像船舷上的救生圈。', '水饺皮薄，夹到最后一个还透着点韭菜绿。'],
    ['挑起手擀面', '木窗的插销用半根筷子顶着。桥上一过车，筷子就往下滑。'],
    ['落刀切烧味', '邻桌对着楼顶的钟，一口一口往下数。'],
    ['揭开蒸柜', '发车广播一响，旁边五个空碗同时推了过来。'],
    ['揭砂锅盖', '司机把一长串车钥匙搁在桌上，压住让穿堂风吹跑的餐巾。'],
    [
      '浇上牛肉汁',
      '墙上的船名牌缺了一块。老板说那条船今天下水了。',
      '肉筋弹了一下就断了。剩下的汁刚好拌完最后两口饭。',
    ],
    ['捞馄饨', '馄饨浮起来，窗外白塔正好扫过一圈。', '咬开一只馄饨，虾仁滚进勺子。紫菜贴在了鼻尖上。'],
    ['把滑蛋铺上饭', '墙角写着一道没算完的题，下面有人回了一句“先吃饭”。', '蛋黄流进米饭里，碗沿磕出一圈轻响。'],
    ['挖一勺排骨', '前排两只菜筐并在一起，正好当张矮桌。', '骨头在小碟里码得整整齐齐。土豆已经化进汤汁里了。'],
    ['切开鸡排', '取餐牌像张登机牌，座位一栏只写了“有空就坐”。', '鸡排裹着厚咖喱，咬到边上还有一点脆。'],
    ['分开双拼', '锅盖上贴着“正在更新”。师傅指的是卤水。', '本来想两种各留一口。筷子停下的时候，饭先没了。'],
    ['铲起锅贴', '一声汽笛，汤里的豆腐也跟着颤了颤。', '脆底扎了下上颚，赶紧抿了口豆腐汤。'],
    [
      '添杂粮饭',
      '两只麻雀挤在窗台上，比库门口的保安到得还早。',
      '鸡腿骨从肉里滑出来，米粒还得一颗颗从牙缝里挑。',
    ],
    ['掀开砂锅', '炉边的砖晒得发烫。围裙上还沾着一片蘑菇。', '最后一朵蘑菇吸饱了汤。筷子一夹，溅了半张餐巾。'],
    ['淋番茄汁', '小票背面印着汇率表，今天一勺汁换半碗饭。', '番茄汁酸得一激灵，咽下去又有点甜。'],
    [
      '切开煎饼',
      '最里面那排椅子真是从大巴上拆下来的，还能往后仰。',
      '煎饼掰开的脆响，让前一排的人回头看了一眼。',
    ],
    ['翻炒肉丝', '窗外的挂钩一响，师傅的勺子也敲了一下锅沿。', '青椒还是脆的，最后一条肉丝藏在了米饭底下。'],
    ['夹海带结', '桌上的绳结拴着醋瓶，拉一拉，隔桌就递了过来。', '海带结咬开一层，里面还裹着一层肉汁。'],
    [
      '揭盖淋热油',
      '白塔的影子从桌面划过。盘里的鱼背还冒着热气。',
      '鱼骨顺着脊背整条提起来，底下藏着几片小青菜。',
    ],
    ['滑入豆腐', '今日菜单印在一张旧试卷背面。填空题只剩下签名。', '两块豆腐从筷子中间滑了三次。最后换了勺。'],
    [
      '捞酸菜白肉',
      '靠窗的位置堆着苹果筐，热气一蒸，木头里也有点甜。',
      '酸菜把肉里的油都收走了。吃完才发觉额头出了汗。',
    ],
    ['掀焗饭盖', '有个穿防寒服的人把眼镜摘下来，镜片上的雾还在往下淌。', '筷子抬到眼镜那么高，芝士才舍得断。'],
    [
      '铺三色菜',
      '胸前的参展证都反扣着，大家这会儿只想吃饭。',
      '本来是三条分得很清楚的颜色。到最后一口，全拌在一起。',
    ],
  ]
  const site = (s) => Shangnanze.roles[s.loc].indexOf('meal')
  const shop = (s) => (site(s) < 0 ? W.zones[s.loc][0] + ' · 汤面铺' : Shangnanze.streets[s.loc][site(s)])
  const seasoning = { plain: '原味', pepper: '胡椒', vinegar: '米醋', chili: '辣油' }
  function menu(s, code, paid = false) {
    if (typeof code !== 'string' || code.length > 18) return null
    const hot = code === 'soup'
    const local = code === 'local'
    let d
    if (hot || local) {
      if (local && site(s) < 0) return null
      const v = local ? W.visitPlan(s, s.loc, site(s)) : null
      const kitchen = Winter.kitchen(s)
      const name = hot ? (s.loc === 1 ? '鱼丸汤面' : '热汤面') : v.title
      const wait = hot ? W.delay(s, 'eat', 'hot') + W.extra(s, 'kitchen') : 0
      const meal = { name, kind: 'meal', hot: true, nutrients: Metabolism.profile(name) }
      const reason =
        kitchen.reason ||
        (local && !v.open ? '本店招牌供应 ' + W.hm(v.start * 60) + '–' + W.hm(v.finish * 60) + '。' : '') ||
        (paid ? '' : Metabolism.gate(s, meal))
      d = {
        key: code,
        meal,
        fee: hot ? W.bowlPrice(s) : v.fee,
        min: hot ? wait + 15 : v.min,
        wait,
        reason,
        flavor: hot
          ? s.loc === 1
            ? '最后一颗鱼丸在碗底打了个转。'
            : '夹着最后一根面，把碗底的葱花也捞净了。'
          : kitchens[s.loc][2],
      }
    } else {
      const parts = code.split('.')
      if (s.loc !== 1 || parts.length !== 2) return null
      d = dish(s, parts[0], parts[1], paid)
      if (!d) return null
      d.wait = 0
    }
    d.label = shop(s) + ' · ' + d.meal.name
    d.reason ||=
      (s.mode !== 'city' || busy(s, true) || s.galleyShift ? '手上的活还没交。' : '') ||
      (s.t + 60 * d.min > W.end ? '来不及吃完了。' : '')
    d.cook = hot ? 2 : d.min - 17
    return d
  }
  const advanceMeal = (s, min, api, inside = true) => {
    if (inside) s.warming = true
    api.advance(s, min)
    delete s.warming
    if (s.mode !== 'city') delete s.galleyShift
  }
  function order(s, code, api) {
    const d = menu(s, code)
    api.assert(d && !d.reason, d?.reason || '菜单上没有这道菜。')
    Winter.serve(s)
    api.counter(s, d.label, d.fee)
    const bill = s.l.entries.at(-1).id
    const minor = code === 'soup' ? W.delayFor(s, 'eat', 'hot')?.key || '' : ''
    s.galleyShift = { at: s.t, zone: s.loc, order: code, bill, minor, phase: 'cook', spice: '', seat: '' }
    advanceMeal(s, d.wait + 1, api, !d.wait)
    if (s.mode === 'city')
      api.note(s, shop(s), '取餐号 ' + queue(s.galleyShift) + ' · ' + d.meal.name + '，已付 ¥' + d.fee + '。')
  }
  function quoted(s) {
    const p = s.galleyShift
    const original = {
      ...s,
      t: p.at,
      galleyShift: undefined,
      cleared: s.cleared.filter((k) => k !== p.minor),
      soupStubs: {},
    }
    const d = menu(original, p.order, true)
    if (!d || p.minor !== (p.order === 'soup' ? W.delayFor(original, 'eat', 'hot')?.key || '' : '')) return null
    return d
  }
  const seatNames = { window: '临窗', counter: '吧台', stove: '炉边' }
  const seated = (p) => Object.hasOwn(p, 'seat')
  const queue = (p) => String(Number(p.bill.slice(3)) % 100).padStart(2, '0')
  function seats(s, p = s.galleyShift) {
    const h = (p.at % W.D) / W.H
    const busy = (h >= 7 && h < 9) || (h >= 11 && h < 13) || (h >= 17 && h < 19)
    const start = W.seedAt(s.seed, p.at, 'galley.seats') % 3
    return Object.keys(seatNames).map((key, i) => ({
      key,
      name: seatNames[key],
      occupied: i === start || (busy && i === (start + 1) % 3),
    }))
  }
  function validMeal(s, p) {
    const room = seated(p)
    if (
      Object.keys(p).length !== (room ? 8 : 7) ||
      s.mode !== 'city' ||
      p.zone !== s.loc ||
      typeof p.bill !== 'string' ||
      !/^pay[1-9]\d*$/.test(p.bill) ||
      Number(p.bill.slice(3)) > s.seq ||
      busy(s, true) ||
      s.inside ||
      !Number.isSafeInteger(p.at) ||
      p.at < 0 ||
      p.at > s.t ||
      (!['cook', 'collect', 'eat'].includes(p.phase) && !(room && p.phase === 'seat')) ||
      typeof p.spice !== 'string' ||
      (p.phase === 'cook' ? p.spice !== '' : !Object.hasOwn(seasoning, p.spice)) ||
      (p.minor && !s.cleared.includes(p.minor))
    )
      return false
    const d = quoted(s)
    if (!d || d.reason) return false
    const kitchen = Winter.kitchen({ ...s, t: p.at })
    if (kitchen.limited && s.soupStubs?.[s.loc] !== W.day({ t: p.at })) return false
    if (
      room &&
      (p.phase === 'eat'
        ? !seats(s, p).some(({ key, occupied }) => !occupied && (p.seat === key || p.seat === key + '+'))
        : p.seat !== '')
    )
      return false
    const elapsed =
      (room && p.phase === 'eat' ? 1 + Number(p.seat.endsWith('+')) : 0) +
      Number(p.phase === 'seat') +
      d.wait +
      1 +
      (p.phase === 'cook' ? 0 : d.cook - Number(room)) +
      Number(p.phase === 'eat')
    return (
      s.t === p.at + elapsed * 60 &&
      s.l.entries.some(
        (r) =>
          r.at === p.at &&
          r.id === p.bill &&
          r.kind === 'cash' &&
          r.label === d.label &&
          r.amount === -d.fee * 100
      )
    )
  }
  function dining(s, action, value, api) {
    const p = s.galleyShift
    const d = quoted(s)
    if (action === 'quit' && !value) {
      delete s.galleyShift
      advanceMeal(s, 1, api)
      if (s.mode === 'city') api.note(s, shop(s), '餐票留在了柜台，没退钱。')
      return
    }
    const room = seated(p)
    if (action === 'tea' && room && p.phase === 'eat' && !p.seat.endsWith('+') && !value) {
      const reason = Hydration.gate(s, 150)
      api.assert(!reason && Hydration.intake(s) <= 29850, reason || '喝不下了。')
      p.seat += '+'
      Hydration.take(s, 150)
      advanceMeal(s, 1, api)
      return
    }
    api.assert(
      action === p.phase &&
        (action === 'cook'
          ? !value || Object.hasOwn(seasoning, value)
          : room && action === 'collect'
            ? value === queue(p)
            : room && action === 'seat'
              ? seats(s, p).some((t) => t.key === value && !t.occupied)
              : !value),
      '再核对一下取餐票。'
    )
    if (action === 'cook') {
      p.phase = 'collect'
      p.spice = value || 'plain'
      advanceMeal(s, d.cook - Number(room), api)
    } else if (action === 'collect') {
      p.phase = room ? 'seat' : 'eat'
      advanceMeal(s, 1, api)
    } else if (action === 'seat') {
      p.phase = 'eat'
      p.seat = value
      advanceMeal(s, 1, api)
    } else {
      const entry = { ...d.meal, spicy: p.spice === 'chili' ? 2 : d.meal.spicy }
      api.eat(s, d.meal.name, { entry })
      delete s.galleyShift
      advanceMeal(
        s,
        d.min - d.wait - d.cook - 2 - Number(room && p.seat.endsWith('+')),
        api,
        !room || !p.seat.startsWith('window') || W.weather(s).feel > 0
      )
      if (s.mode === 'city') api.note(s, d.meal.name, d.flavor)
    }
  }
  const prep = {
    mackerel: ['cut'],
    squid: ['cut', 'thread'],
    prawns: ['shell', 'thread'],
    salmon: ['cut', 'glaze'],
    shells: ['shell'],
    eel: ['cut', 'glaze'],
    tofu: ['cut'],
    potato: ['cut'],
    corn: ['thread'],
  }
  const tools = { cut: '改刀', thread: '穿串', glaze: '刷酱', shell: '剥壳' }
  const face = (s, q) => {
    const h = (s.t % W.D) / W.H
    const batch = h < 10 ? [0, 2, 3, 5] : h < 16 ? [1, 4, 7, 10] : [6, 8, 9, 11]
    return batch[q.guest % 4]
  }
  const shiftTicket = (s, number, at = s.t) => {
    const original = { ...s, loc: 1, t: at }
    const q = ticket(original, number)
    if (!q) return null
    const next = ticket(original, q.number + 1)
    const w = W.weather(original, at, 1)
    q.cold = w.feel <= -6 || w.gust >= 12
    if (q.cold) q.warm--
    q.guest = face(original, q)
    q.next = next
    q.lane = W.seedAt(s.seed, at + q.number, 'galley.run') % 2 ? 'left' : 'right'
    q.block = q.cold || w.precip ? '雪水' : ['推车', '白鸥', '鱼筐'][(q.guest + q.number) % 3]
    q.code += '.' + q.guest
    return q
  }
  const current = (s, p = s.galleyShift) =>
    p?.steps && p.line === undefined ? ticket(s) : shiftTicket(s, undefined, p?.at)
  const target = (pan, i) => fish[pan.key][1 + i]
  const burnt = (pan) => pan.heat.some((v, i) => v > target(pan, i) + 1)
  const cooked = (pan, q) =>
    !burnt(pan) &&
    pan.heat.every((v, i) => v >= target(pan, i) + Number(!i && pan.key === (pan.next ? q.next : q).crisp))
  const waiting = (k, stove) =>
    !stove.tray[k] && !stove.pans.some((p) => p && (p.next ? k === 'next' : p.key === k))
  const oldest = (stove) =>
    Math.max(0, stove.elapsed - Math.min(stove.elapsed, ...Object.values(stove.tray)) - Number(!!stove.carrying))
  const ready = (stove, q) => q.items.every((k) => stove.tray[k]) && stove.side === q.side && stove.rice !== false
  const warm = (stove, q) => oldest(stove) <= q.warm + (stove.lid ? 2 : 0)
  const ingredient = (q, k) => (k === 'next' ? q.next?.items[0] : q.items.includes(k) ? k : null)
  const needed = (stove, q, k) => (stove.prep ? prep[ingredient(q, k)]?.[stove.prep[k] || 0] : undefined)
  const loads = {
    take: [0.91, 0.9, 0.78],
    cut: [0.68, 1.4, 1.1],
    glaze: [0.65, 1.19, 0.94],
    shell: [0.65, 1.56, 1.07],
    thread: [0.65, 1.3, 1.4],
    rice: [0.76, 1.14, 0.83],
    lid: [0.68, 0.82, 0.72],
    fire: [0.7, 0.54, 1.28],
    lay: [0.73, 1.03, 0.92],
    flip: [0.72, 1.74, 1.13],
    lift: [0.86, 1.29, 1.08],
    clean: [0.91, 1.68, 0.52],
    side: [0.61, 0.76, 0.81],
    pass: [1.2, 0.92, 1.04],
    stumble: [1.11, 0.87, 1.46],
    wipe: [0.83, 1.24, 0.57],
    serve: [1.1, 0.85, 0.74],
    quit: [0.64, 0.46, 0.62],
  }
  const minutes = (action, line) =>
    ({ take: line ? (line === 'n' ? 1 : 0) : 4, clean: 2, serve: line ? 1 : 2 })[action] ?? 1
  function cook(stove, q, action, value) {
    const { pans } = stove
    const [slot, item] = value.split('.')
    const index = ['left', 'right'].indexOf(slot)
    const pan = pans[index]
    const modern = !!stove.prep
    if (stove.carrying || action === 'pass') {
      if (!modern || value) return false
      if (action === 'pass' && !stove.carrying && ready(stove, q)) stove.carrying = true
      else if (action === 'stumble' && stove.carrying && !stove.spill) stove.spill = true
      else if (action === 'wipe' && stove.spill) stove.spill = false
      else return false
      stove.elapsed++
      return true
    }
    if (Object.hasOwn(tools, action)) {
      if (!modern || !ingredient(q, value) || needed(stove, q, value) !== action || !waiting(value, stove))
        return false
      stove.prep[value] = (stove.prep[value] || 0) + 1
    } else if (action === 'rice') {
      if (!modern || value || stove.rice) return false
      stove.rice = true
    } else if (action === 'lid') {
      if (!modern || value || !warm(stove, q) || stove.lid || q.items.some((k) => !stove.tray[k])) return false
      stove.lid = true
    } else if (action === 'lay') {
      if (
        index < 0 ||
        pan ||
        !ingredient(q, item) ||
        value !== slot + '.' + item ||
        !waiting(item, stove) ||
        needed(stove, q, item) ||
        (!modern && item === 'next')
      )
        return false
      pans[index] = { key: ingredient(q, item), face: 0, heat: [0, 0] }
      if (item === 'next') pans[index].next = true
    } else if (action === 'fire') {
      if (!Object.hasOwn(fires, value) || !pans.some((p) => p && !burnt(p))) return false
      stove.fire = value
    } else if (action === 'side') {
      if (!Object.hasOwn(sides, value) || stove.side === value) return false
      stove.side = value
    } else {
      if (!pan || slot !== value) return false
      if (action === 'clean' && burnt(pan)) {
        pans[index] = null
        if (modern) delete stove.prep[pan.next ? 'next' : pan.key]
        stove.remade++
        stove.fire = 'even'
        stove.elapsed += minutes(action)
        return true
      }
      if (action === 'flip' && !burnt(pan)) pan.face = 1 - pan.face
      else if (action === 'lift' && cooked(pan, q) && !pan.next && stove.rice !== false) {
        stove.tray[pan.key] = stove.elapsed + 1
        pans[index] = null
      } else return false
    }
    pans.forEach((p, i) => {
      if (p && !burnt(p)) p.heat[p.face] += fires[stove.fire][i]
    })
    stove.elapsed++
    return true
  }
  function operate(stove, q, action, record, finish = false) {
    const [value, part] = record.split('~')
    const elapsed = Number(part)
    if (
      record !== value + '~' + elapsed ||
      !Number.isSafeInteger(elapsed) ||
      elapsed < 0 ||
      elapsed > q.seconds * 1000
    )
      return false
    stove.ms = Math.min(q.seconds * 1000, stove.ms + elapsed)
    if (action === 'serve')
      return (
        finish &&
        ready(stove, q) &&
        (stove.prep ? !!stove.carrying && !stove.spill && value === String(q.number + 1) + '.' + q.lane : !value)
      )
    return cook(stove, q, action, value)
  }
  function carry(stove) {
    const n = stove?.prep?.next
    if (!n) return 'n'
    const i = stove.pans.findIndex((p) => p?.next)
    if (i < 0) return String(n)
    const p = stove.pans[i]
    return '' + n + i + p.face + p.heat.join('')
  }
  function replay(p, q) {
    const stove = {
      pans: [null, null],
      fire: 'even',
      tray: {},
      side: '',
      elapsed: minutes('take', p.line),
      remade: 0,
      ms: p.clock ?? 0,
    }
    if (p.line !== undefined) {
      stove.prep = {}
      stove.rice = false
      stove.lid = false
      if (p.line !== 'n') {
        if (typeof p.line !== 'string' || !/^[12](?:[01][01][0-7][0-7])?$/.test(p.line)) return null
        const key = q.items[0]
        stove.prep[key] = +p.line[0]
        if (p.line.length > 1) stove.pans[+p.line[1]] = { key, face: +p.line[2], heat: [+p.line[3], +p.line[4]] }
      }
    }
    for (const step of p.steps) {
      if (
        !Array.isArray(step) ||
        step.length !== 2 ||
        !step.every((v) => typeof v === 'string' && v.length <= 24) ||
        !operate(stove, q, ...step)
      )
        return null
    }
    return stove
  }
  const moves = [
    ...['left', 'right'].flatMap((slot) => [
      ...Object.keys(fish).map((key) => ['lay', slot + '.' + key]),
      ['flip', slot],
      ['lift', slot],
      ['clean', slot],
    ]),
    ...Object.keys(fires).map((key) => ['fire', key]),
    ...Object.keys(sides).map((key) => ['side', key]),
    ['rice', ''],
    ['lid', ''],
    ['lay', 'left.next'],
    ['lay', 'right.next'],
    ...Object.entries(prep).flatMap(([key, ops]) => ops.map((op) => [op, key])),
    ...Object.keys(tools).map((op) => [op, 'next']),
    ['pass', ''],
    ['stumble', ''],
    ['wipe', ''],
  ]
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
  function receipt(p, stove) {
    const marks = p.steps.map(([action, record]) => {
      const [value] = record.split('~')
      return alphabet[moves.findIndex(([a, b]) => a === action && b === value)]
    })
    return stove.ms + '/' + (p.line ? p.at.toString(36) + '!' + p.line + '!' : '') + marks.join('')
  }
  function readReceipt(r, q) {
    const [ms, code] = r.id.split('/').slice(3)
    if (!code || code.length > 858 || !/^\d{1,5}$/.test(ms)) return null
    const [at, line, marks] = code.includes('!') ? code.split('!') : [undefined, undefined, code]
    if (!marks || marks.length > 840 || !(line ? /^[a-zA-Z0-9]+$/ : /^[0-9a-t]+$/).test(marks)) return null
    const p = { steps: [], clock: Number(ms), line, at: parseInt(at, 36) }
    for (const mark of marks) {
      const move = moves[alphabet.indexOf(mark)]
      if (!move) return null
      p.steps.push([move[0], move[1] + '~0'])
    }
    const stove = replay(p, q)
    if (
      !stove ||
      !ready(stove, q) ||
      (line && (!stove.carrying || stove.spill)) ||
      receipt(p, stove) !== r.id.split('/').slice(3).join('/')
    )
      return null
    return stove
  }
  const bonus = (stove, q) => (!stove.remade && warm(stove, q) ? q.bonus : 0)
  const rush = (stove, q) => (stove.ms < q.seconds * 1000 ? q.rush : 0)
  const label = (q) => '渔港饭摊 · ' + q.name
  function valid(s) {
    const p = s.galleyShift
    const days = new Map()
    let last = 0
    let worked = 0,
      previous = 'n'
    for (const r of s.l.entries) {
      if (!r.id.startsWith('galley/')) continue
      const paid = { ...s, t: r.at, loc: 1 }
      const day = W.day(paid)
      const count = days.get(day) || 0
      const code = r.id.split('/')[4]
      const modern = code?.includes('!')
      const at = modern ? parseInt(code, 36) : 0
      const line = modern && code.split('!')[1]
      if (
        modern &&
        (!Number.isSafeInteger(at) ||
          at < 0 ||
          at > r.at ||
          W.day({ t: at }) !== day ||
          (line !== 'n' && (at !== last || line !== previous)))
      )
        return false
      previous = 'n'
      const q = modern ? shiftTicket(paid, count, at) : ticket(paid, count)
      const id = prefix(paid) + count
      if (!q || r.kind !== 'wage' || r.advance !== undefined || r.label !== label(q) || !s.workDays.includes(day))
        return false
      if (r.id === id) {
        if (![0, q.bonus, q.rush, q.bonus + q.rush].includes(r.amount - q.wage)) return false
      } else {
        const stove = readReceipt(r, q)
        if (!stove || !r.id.startsWith(id + '/') || r.amount !== q.wage + bonus(stove, q) + rush(stove, q))
          return false
        const elapsed = stove.elapsed + minutes('serve', line)
        const start = r.at - elapsed * 60
        const shop = hours({ ...paid, t: start })
        if (
          (modern && at !== start) ||
          start < last ||
          shop.reason ||
          r.at > shop.end ||
          start + q.limit * 60 > shop.end
        )
          return false
        previous = carry(stove)
        worked += elapsed
      }
      last = r.at
      days.set(day, count + 1)
    }
    if (worked > s.workMinutes || s.l.pending.some((r) => r.id.startsWith('galley/'))) return false
    if (p === undefined) return true
    if (p?.at < last) return false
    if (p?.order) return validMeal(s, p)
    if (
      !p ||
      Object.keys(p).length !== (Object.hasOwn(p, 'clock') ? 5 : 4) + Number(Object.hasOwn(p, 'line')) ||
      (p.line !== undefined && p.line !== 'n' && (p.at !== last || p.line !== previous)) ||
      s.mode !== 'city' ||
      s.loc !== 1 ||
      busy(s) ||
      s.inside ||
      Metabolism.locked(s) ||
      !Number.isSafeInteger(p.at) ||
      p.at < 0 ||
      p.at > s.t ||
      !Array.isArray(p.steps) ||
      p.steps.length > 14 * 60 ||
      hours(s).reason
    )
      return false
    const q = current(s)
    if (
      !q ||
      p.at < hours(s).start ||
      p.at + q.limit * 60 > hours(s).end ||
      q.number !== p.number ||
      q.code !== p.code ||
      (Object.hasOwn(p, 'clock') &&
        (!Number.isSafeInteger(p.clock) || p.clock <= 0 || p.clock > q.seconds * 1000))
    )
      return false
    const stove = replay(p, q)
    return !!stove && p.at + stove.elapsed * 60 === s.t && s.workMinutes >= worked + stove.elapsed
  }
  function act(s, action, value = '', api) {
    api.assert(typeof action === 'string' && typeof value === 'string' && value.length <= 24, '单子看不清了。')
    if (s.galleyShift?.order) return dining(s, action, value, api)
    if (action === 'order') return order(s, value, api)
    api.assert(Object.hasOwn(loads, action) || action === 'clock', '手上的单子不对。')
    const q = current(s)
    const p = s.galleyShift
    let stove
    if (action === 'take') {
      const reason = issue(s)
      api.assert(!reason && !value, reason || '已经有一桌在等了。')
      s.galleyShift = { at: s.t, number: q.number, code: q.code, steps: [], line: 'n' }
    } else {
      api.assert(q && p && s.loc === 1 && !busy(s), '还没接下这张单。')
      stove = replay(p, q)
      if (action === 'clock') {
        const ms = Number(value)
        api.assert(
          String(ms) === value && Number.isSafeInteger(ms) && ms > 0 && ms <= q.seconds * 1000 - stove.ms,
          '秒表读数对不上。'
        )
        p.clock = (p.clock || 0) + ms
        return
      }
      if (action === 'serve') api.assert(operate(stove, q, action, value, true), '客人的菜还没配齐。')
      else if (action === 'quit') api.assert(!value)
      else {
        if (value.split('~')[0] === 'next')
          api.assert(q.next && s.t + (3 + q.next.limit) * 60 <= hours(s).end, '下一桌来不及开了。')
        api.assert(operate(stove, q, action, value), '铲子先放下，再看一眼铁板和单子。')
        p.steps.push([action, value])
      }
    }
    const close = hours(s).end
    const start = s.t
    const span = minutes(action, s.galleyShift?.line)
    s.labor = 'inside'
    api.timed(s, 'workMinutes', Math.min(span, (close - start) / 60), loads[action])
    delete s.labor
    const done = action === 'serve' && s.t === start + span * 60
    if (s.mode !== 'city' || action === 'quit' || (!done && s.t >= close)) {
      delete s.galleyShift
      if (s.mode === 'city')
        api.note(s, '交还锅铲', action === 'quit' ? '摊主接了手，这桌没结工钱。' : '收火了，这桌没来得及交。')
      return
    }
    if (action === 'take') api.note(s, '双潮铁板', guests[q.guest][0] + '点了' + q.request)
    if (!done) return
    delete s.galleyShift
    const warm = bonus(stove, q)
    const fast = rush(stove, q)
    const id = prefix(s) + q.number + '/' + receipt(p, stove)
    api.assert(api.L.earn(s.l, id, label(q), q.wage + warm + fast, s.t), '这桌已经结过了。')
    if (!s.workDays.includes(W.day(s))) s.workDays.push(W.day(s))
    api.settle(s)
    const line = carry(stove)
    if (line !== 'n' && !issue(s)) {
      const next = current(s)
      s.galleyShift = { at: s.t, number: next.number, code: next.code, steps: [], line }
    }
    const detail = warm
      ? '，连盘赏 ¥' + warm / 100
      : stove.remade
        ? '。中途换过料，没拿到连盘赏'
        : '。头一盘搁久了，没拿到连盘赏'
    api.note(
      s,
      '上桌 · ' + q.name,
      '“' +
        guests[q.guest][2] +
        '” 工钱 ¥' +
        q.wage / 100 +
        detail +
        (fast ? '，赶船赏 ¥' + fast / 100 : '，没赶上船') +
        (line !== 'n' && !s.galleyShift ? '。摊主接手了下桌的料。' : '。')
    )
  }
  globalThis.Galley = Object.freeze({
    fish,
    tools,
    prep,
    needed,
    ingredient,
    carry,
    shiftTicket,
    current,
    warm,
    queue,
    seats,
    seatNames,
    mains,
    sides,
    guests,
    fires,
    bills,
    ticket,
    hours,
    issue,
    kitchens,
    shop,
    site,
    seasoning,
    menu,
    quoted,
    target,
    burnt,
    cooked,
    waiting,
    oldest,
    ready,
    readReceipt,
    bonus,
    rush,
    replay,
    act,
    valid,
  })
})()

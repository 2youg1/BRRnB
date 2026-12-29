;(() => {
  'use strict'
  const art = InnArt
  const pages = { bed: '铺床', glass: '窗边', sink: '盥洗', lamp: '床头钟' }
  const cotton = [
    '被脚摸着有点潮，指腹一压，湿痕又深了一圈。',
    '浆得太挺了，折痕能夹住一根铅笔。',
    '枕套刚晒过。缝里还留着两颗草籽。',
    '旧被子续了新棉花，薄的那头绣了个小太阳。',
  ]
  const chatter = [
    '“给您留把梳子？上个客人带走了梳子，给我们留了把车钥匙。”',
    '“延退得续整天。您要是只差五分钟，我帮您拎包。”',
    '“客房的座机只能打到我这儿。按外线，还是我。”',
    '“别被那声敲门吓着。对面关门，咱们这边的猫眼就掉下来。”',
    '“一人一壶白开水。上回有个师傅用它暖手，早上又送回来一壶。”',
    '“要一早走，千万别把木牌拴裤腰上。三楼那把差点跟着客人上了船。”',
  ]
  const voices = [
    '有人把账本垫在桌脚底下。拿走一看，扉页写着“收支平衡”。',
    '柜台上的小闹钟停了，秒针还在原地使劲。',
    '一只手套挂在失物招领处，里面塞着另一只手套的照片。',
    '楼上有人挪椅子。听这动静，是一桌八仙都到齐了。',
    '一阵风钻进来，留言簿往前翻了几个月。',
  ]
  const cards = [
    '上次我把闹钟对到五点，隔壁按掉了。',
    '后来呢？后来床单上这条河，就成了我家的路。',
    '记得带走充电线。桌上这根是我第三回住这间留下的。',
    '我把「请勿打扰」挂在里头。好几天没跟自己吵过架了。',
    '窗外有人给雪人递烟。雪人没接，他也戒了。',
    '我住进来时只多带了一双袜子。走的时候也没少。',
  ]
  const block = (name, body) => '<div class="ih-' + name + '">' + body + '</div>'
  const line = (a, b) => block('row', '<b>' + a + '</b><span>' + b + '</span>')
  const hint = (t) => '<p class="ih-hint">' + t + '</p>'
  const small = (t) => '<small>' + t + '</small>'
  const two = (t) => block('two', t)
  const three = (t) => block('three', t)
  const press = (b) => 'aria-pressed="' + !!b + '"'
  const off = (b) => (b ? 'disabled' : '')
  const frame = (x, y, w, h) =>
    'left:' + x / 6 + '%;top:' + y / 4.32 + '%;width:' + w / 6 + '%;height:' + h / 4.32 + '%'
  const metal = (p) => (p.deposit ? '押金 ¥' + p.deposit : '木牌免押')
  const label = (n) => (n === 0 ? '自然醒' : n === 90 ? '90 分钟' : n / 60 + ' 小时')
  const setting = (r) =>
    r.alarm === null ? '闹铃未定' : r.alarm?.at ? W.clock(r.alarm.at) + ' 响铃' : label(r.alarm)
  const passage = (p) =>
    p.side === 0
      ? p.bus + ' · ' + W.hm(p.min) + ' 头班，窗下就能看见站牌。'
      : p.side === 1
        ? '共用一道隔墙。节目单上，' + p.tv + '播到 ' + W.hm(p.show % 1440) + '。'
        : '楼上是水箱，开龙头先等一阵。窗扣有点松。'
  let say = '',
    reset = false,
    motion = '',
    serial = 0,
    post = false
  function enter() {
    say = motion = ''
    reset = true
    serial = 0
    post = false
  }
  function select(s, a) {
    const r = s.innRoom
    if (a === 'clerk') say = chatter[(s.loc + W.day(s) + serial++) % chatter.length]
    if (a === 'log') say = voices[(s.loc + W.day(s) + serial++) % voices.length]
    if (a === 'card') say = passage(Inn.profileHere(s))
    if (a === 'photo') say = Inn.profileHere(s).vista
    if (a === 'clock') say = '按住表盘，顺着钟点拨红针。每一小格五分钟。'
    if (a === 'duck')
      say = StreetCat.home(s)
        ? '小黄毛自己挑了靠暖气的位置。看来它也懂行。'
        : '拎起来才知道是拖鞋。两只都是左脚。'
    if (a === 'drawer') {
      post = !post
      say = post ? cards[Inn.profileHere(s).story] : '抽屉合到最后，卡在一张旧邮票上。'
    }
    if (a === 'window') say = r.curtain ? '厚帘子把玻璃捂得严严实实。' : Inn.profileHere(s).vista
    motion = a
  }
  function after(old, s, args, events) {
    const c = s.innShift
    if (!c) return
    const r = s.innRoom
    const [, a, b] = args
    motion = a
    reset = c.stage !== old.innShift?.stage || c.page !== old.innShift?.page
    if (reset) post = false
    say = ''
    if (c.stage === 'receipt') {
      say = events.find((e) => e.title.endsWith(' · 退房'))?.text || ''
      return
    }
    if (c.stage === 'desk') {
      if (a === 'listen') say = passage(Inn.profile(s, c.side, s.t))
      if (a === 'flip' && c.read) say = '背面有指甲划过的印子，压在退房时刻上。'
      return
    }
    const p = Inn.profileHere(s)
    if (a === 'door') say = '咔哒。屋里有股晒棉花的味道。' + (StreetCat.home(s) ? '小黄毛先挤了进来。' : '')
    if (a === 'inspect') say = r.linen ? '床单换好了，还有点热。' : cotton[p.fabric]
    if (a === 'tuck')
      say = Inn.aligned(s)
        ? '两道绣线都合上了。被子平展得像张新信纸。'
        : r.ends[+b[0]] === p.marks[+b[0]]
          ? '压好了，这头不再翘。'
          : '拉偏了一格，绣线跟床沿还没对上。'
    if (a === 'pillow') say = b === 'wall' ? '头靠走廊这面墙。能听见楼道的脚步声。' : '躺下正好能看见窗外。'
    if (a === 'seal') say = r.sealed ? '一推一扣，窗缝里的哨音停了。' : '窗玻璃轻轻一颤，冷风进来了。'
    if (a === 'curtain') say = r.curtain ? '外头的灯光被挡严了。' : '拉开两片绒布。' + p.vista
    if (a === 'valve')
      say =
        Inn.ambient(s).severity === 3
          ? '拧了半圈，管子还是凉的。'
          : ['手掌下的水声渐渐停了。', '管里有一点水声。', '阀门开足了，回水管当当响了两声。'][r.valve]
    if (a === 'probe') say = Inn.socket(s, +b) || '面板压得牢，试电灯亮了。'
    if (a === 'plug') say = r.plug >= 0 ? '手机振了一下，亮出一节小闪电。' : '拔出充电线。'
    if (a === 'tap') say = Inn.supply(s).reason || '手背试过了，温度刚好。'
    if (a === 'pour') say = '咕嘟。搪瓷杯里有 ' + r.cup + ' 毫升。'
    if (a === 'alarm') say = '喀哒。' + setting(r) + '。'
    if (['wash', 'drink', 'call', 'toilet', 'sit', 'linen', 'renew', 'stamp'].includes(a))
      say = events.at(-1)?.text || ''
    if (a === 'lights') say = events.find((e) => e.title.includes('醒来') || e.title === '没睡着')?.text || ''
    if (a === 'wool') say = r.wool ? '盖上了，毛毯的分量一直压到脚背。' : '把毛毯卷起来搁在床尾。'
  }
  function confirm(s, a) {
    const c = s.innShift
    if (a === 'sign' || a === 'renew') {
      const q = Inn.offer(s)
      const p = Inn.profile(s, c.side, s.t)
      const fresh = a === 'sign'
      if (!q.open || q.covered) return
      const amount = q.fee + (fresh ? p.deposit : 0)
      const caption = fresh ? '签字入住' : '续住 24 小时'
      return [
        q.name + ' · ' + p.num + ' 室',
        W.when(q.start) +
          ' 起，' +
          W.when(q.until) +
          ' 退房。房费 ¥' +
          q.fee +
          ' 含停车，提前退房不退房费。' +
          (fresh
            ? p.deposit
              ? '房卡押金 ¥' + p.deposit + '，交卡或到期原路退。'
              : '木牌免押。'
            : '原钥匙留用，不另收押金。'),
        caption + ' · ¥' + amount,
      ]
    }
    if (a === 'return')
      return [
        '交还 ' + Inn.profileHere(s).num + ' 室钥匙',
        '房卡和院内车位现在作废。余下房费不退。' +
          (s.innRoom.ticket ? '押金 ¥' + Inn.bond + ' 原路退回。' : '木牌没有押金。'),
        '退房',
      ]
    if (a === 'lights')
      return [
        '熄灯',
        setting(s.innRoom) +
          '。' +
          W.when(s.innRoom.until) +
          ' 退房。' +
          [
            Hydration.sensation(s),
            s.job ? '留单到 ' + W.when(s.job.deadline) : '',
            Metabolism.intoxicated(s) ? Habits.sensation(s) : '',
          ]
            .filter(Boolean)
            .join(' · '),
        '拉灯绳',
      ]
  }
  function panels(s, { act, cash }) {
    const c = s.innShift
    const r = s.innRoom
    const hit = (k, name, x, y, w, h, tool = '', focus = false) =>
      act(
        k,
        '',
        'ih-hit' + (tool ? ' ih-tool ih-' + tool : ''),
        (focus ? '' : 'tabindex="-1" ') +
          'aria-label="' +
          name +
          '" style="' +
          frame(x, y, w, h) +
          '"' +
          (tool ? ' data-tool="' + tool + '"' : '')
      )
    const button = (k, t, cls = '', attr = '') => act('inn:' + k, t, cls, attr)
    const modes = [0, 1, 2]
    const q = Winter.quote(s, 'hotel')
    const till = '退房 ' + W.when(q.until)
    const budget = () => line('手头', cash(s.l.cash))
    const card = (p, flip = false) => art.card(s, p, flip)
    if (!c || c.stage === 'desk') {
      const p = c?.side >= 0 ? Inn.profile(s, c.side, s.t) : null
      const title = q.covered ? '请保管好房卡' : q.open ? '值班到天亮' : '前台告示'
      const plate = q.covered
        ? line(q.name, till)
        : q.open
          ? line('24 小时 · 含停车', '房费 ¥' + q.rate)
          : hint(q.reason)
      const doors = modes
        .map((i) => hit('inn:look:' + i, '看' + Inn.sides[i] + '房', 355 + i * 69, 110, 66, 121))
        .join('')
      const counter =
        art.desk(s) +
        hit('innview:clerk', '问问值班员', 166, 93, 154, 181, '', true) +
        hit('innview:log', '翻住客簿', 179, 307, 197, 80, '', true) +
        (!c ? hit('inn:bell', '按铃', 57, 272, 114, 90) : doors)
      const open = q.covered ? '凭卡上楼' : '按铃问房'
      if (!c)
        return [
          counter,
          line(title, W.zones[s.loc][0]) +
            plate +
            hint(
              q.covered
                ? '前台留着一本薄册子，夹着我的房号。'
                : q.open
                  ? '临街、背街和顶楼。房卡押 ¥' + Inn.bond + '，木牌免押。' + (q.indoors.reason || '暖气开着。')
                  : '值班员把牌子翻到了另一面。'
            ) +
            budget() +
            button('bell', open, 'ih-action', off(s.loaded)) +
            (s.loaded ? hint('先把货送完。') : '') +
            act('back', '回街上', 'ih-quiet'),
          '门铃有点旧，按钮上那层漆让人按出了一圈金边。',
        ]
      const board = modes
        .map((i) => {
          const d = Inn.profile(s, i, s.t)
          return button(
            'look:' + i,
            '<strong>' + d.num + '</strong>' + small(d.name),
            'ih-choice',
            press(c.side === i)
          )
        })
        .join('')
      const charge = p ? q.rate + p.deposit : 0
      const details = p
        ? block(
            'keyline',
            act('inn:flip', card(p, c.read), 'ih-flip', 'aria-label="翻面核对房卡"') +
              block(
                'facts',
                '<b>' +
                  metal(p) +
                  '</b>' +
                  small(c.read ? till : '翻看背面') +
                  small(q.indoors.reason || '院内停车')
              )
          ) +
          two(button('listen', '听听动静') + button('flip', c.read ? '正面' : '翻到背面')) +
          (c.heard ? hint(passage(p)) : '') +
          (c.read && q.open
            ? button('sign:' + p.num, '签字入住 · ¥' + charge, 'ih-action', off(charge * 100 > s.l.cash)) +
              (charge * 100 > s.l.cash
                ? hint(
                    q.rate * 100 <= s.l.cash
                      ? '钱不够交押金，顶楼木牌免押。'
                      : '房费还差 ' + cash(q.rate * 100 - s.l.cash) + '。'
                  )
                : '')
            : '')
        : hint('“钥匙都挂在板上。窗朝哪儿，您自己挑。顶楼免押，出门得把钥匙搁我这儿。”')
      return [
        counter,
        plate + three(board) + details + budget(),
        p
          ? '值班员递过来' + (p.side === 2 ? '一块木牌。' : '一张磨白了边的房卡。')
          : '“屋里能带猫。床脚的拖鞋我数过，两只。”',
      ]
    }
    if (c.stage === 'receipt') {
      const slip = s.l.entries.findLast((row) => row.innOut === c.id)
      const bill = s.l.entries.findLast((row) => row.id === c.id)
      const wake = s.dream?.kind === 'hotel' && s.dream.at === s.t
      const text = wake
        ? s.history.findLast((e) => e.at === s.t && (e.title.includes('醒来') || e.title === '没睡着'))?.text
        : ''
      return [
        art.desk(s, true),
        block(
          'receipt',
          '<strong>退 房 联</strong>' +
            line('离店', W.when(s.t)) +
            line('本期房费', cash(-bill.amount)) +
            line('原路退押', cash(slip.amount)) +
            small(slip.amount ? '押金已退。' : '没有收押金。')
        ) +
          budget() +
          (text ? hint(htmlText(text)) : ''),
        '楼上有人摇了摇窗帘，像在跟我挥手。',
      ]
    }
    const p = Inn.profileHere(s)
    if (c.stage === 'counter') {
      const go = 'return:' + p.num
      const slot = hit('inn:' + go, '还钥匙', 421, 298, 162, 82, '')
      const tag = act('innview:card', card(p), 'ih-fob ih-tool', 'data-tool="fob" aria-label="查看房卡"')
      return [
        art.desk(s) + slot + tag,
        line('退房 · ' + p.num + ' 室', p.name) +
          block(
            'pass',
            line('退房时限', W.when(r.until)) +
              line('原路退还', r.ticket ? '押金 ¥' + Inn.bond : '木牌免押') +
              small('交还钥匙后，房间和院内车位一同收回。房费不退。')
          ) +
          hint('把钥匙拖进还卡槽，或点还钥匙。') +
          button(go, r.ticket ? '还钥匙 · 退押 ¥' + Inn.bond : '交木牌退房', 'ih-action') +
          button('hall', '回楼上看看'),
        '“看看手机拿上没？要是没拿，给我打个电话……哎，瞧我这话说的。”',
      ]
    }
    if (c.stage === 'hall') {
      const quote = Inn.offer(s)
      const exits = modes.map((i) => p.num - ((p.num - 1) % 3) + i)
      const doors = exits
        .map((n, i) => hit('inn:door:' + n, '开 ' + n + ' 室', 28 + i * 189, 75, 156, 251))
        .join('')
      const tag = act('innview:card', card(p), 'ih-fob ih-tool', 'data-tool="fob" aria-label="看手上钥匙的房号"')
      const more = quote.open
        ? button(
            'renew',
            '续住至 ' + W.when(quote.until) + ' · ¥' + quote.fee,
            '',
            off(!quote.fee || s.l.cash < quote.fee * 100)
          )
        : small(quote.reason)
      const welcome = '把' + (p.side === 2 ? '钥匙' : '房卡') + '拖到门锁，或点门牌。'
      return [
        art.hallway(s, exits) + doors + tag,
        line(p.num + ' 室', p.name) +
          hint(welcome) +
          three(exits.map((n) => button('door:' + n, '开 ' + n)).join('')) +
          block(
            'pass',
            line('钥匙有效至', W.when(r.until)) +
              line('房费 ¥' + Winter.held(s).paid, r.ticket ? '押 ¥' + Inn.bond : '免押') +
              small('含本区停车 · 自由进出') +
              small(passage(p))
          ) +
          line('前台 · 延退', '续满 24 小时') +
          more +
          button('counter', '回前台退房', 'ih-quiet'),
        '走廊尽头有部旧电话，听筒旁挂着一张头班车时刻表。',
      ]
    }
    const tabs = block(
      'tabs',
      Object.entries(pages)
        .map(([id, title]) => button('page:' + id, title, '', press(id === c.page)))
        .join('')
    )
    const ready = Inn.aligned(s)
    if (c.page === 'bed') {
      const pad = (i) =>
        hit(
          'inn:tuck:' + i + '.' + ((r.ends[i] + 1) % 5),
          (i ? '右' : '左') + '被角',
          i ? 433 : 79,
          art.edgeY(r.ends[i]) - 27,
          76,
          54,
          'grip' + i
        )
      const hintName = (i) =>
        r.ends[i] === p.marks[i]
          ? '对齐'
          : r.ends[i] > p.marks[i]
            ? '上移 ' + (r.ends[i] - p.marks[i]) + ' 格'
            : '下移 ' + (p.marks[i] - r.ends[i]) + ' 格'
      const nudge = (i, v) =>
        button(
          'tuck:' + i + '.' + (r.ends[i] + v),
          v > 0 ? '下拉' : '上提',
          '',
          off(r.ends[i] + v < 0 || r.ends[i] + v > 4)
        )
      const handles = [0, 1]
        .map((i) =>
          block(
            'adjust',
            '<span>' + (i ? '右' : '左') + ' · ' + hintName(i) + '</span>' + nudge(i, -1) + nudge(i, 1)
          )
        )
        .join('')
      const scene =
        art.bed(s) +
        hit('innview:photo', '看看墙上的画', 28, 27, 139, 105, '', true) +
        hit('innview:duck', '看看床脚', 518, 263, 82, 156, '', true) +
        hit('inn:page:glass', '去窗前', 339, 0, 261, 181) +
        hit('inn:page:lamp', '看床头', 0, 138, 99, 118) +
        (r.inspected ? pad(0) + pad(1) : hit('inn:inspect', '掀被角', 123, 220, 350, 160, 'inspect')) +
        (ready && r.inspected
          ? hit('inn:pillow:wall', '把枕头放到墙边', 127, 177, 173, 61, 'head') +
            hit('inn:pillow:window', '把枕头放到窗边', 300, 177, 168, 61, 'head')
          : '')
      const prep = r.inspected
        ? (ready
            ? line('被角齐了', '枕头放哪边？') +
              two(
                button('pillow:wall', '靠走廊', '', press(r.pillow === 'wall')) +
                  button('pillow:window', '靠窗', '', press(r.pillow === 'window'))
              )
            : hint('上下拖被角，红线压在两边的白记号上。') + handles) +
          two(
            button('wool', (r.wool ? '收起' : '加盖') + '毛毯 · 2 分', '', press(r.wool)) +
              button('linen', r.linen ? '已换新' : '换床单 · 7 分', '', off(r.linen))
          ) +
          (r.pillow ? button('page:lamp', '去床头调钟', 'ih-action') : '')
        : button('inspect', '掀起被角', 'ih-action')
      return [
        scene,
        tabs +
          line('单人床', r.wool ? '棉被和毛毯' : '一床棉被') +
          hint(
            r.linen
              ? '新床单还有热气。'
              : r.inspected
                ? cotton[p.fabric]
                : '白床单上叠着一张小票，盖着洗衣房的红章。'
          ) +
          prep,
        '窗子朝着' + p.name.split(' · ')[1] + '。' + Inn.noise(s, s.t).tag + '。',
      ]
    }
    if (c.page === 'glass') {
      const heat = Inn.ambient(s),
        sound = Inn.noise(s, s.t)
      const window =
        art.glass(s) +
        hit('inn:seal', '推窗扣', 242, 139, 118, 105) +
        hit('inn:curtain', '拉窗帘', 27, 4, 142, 266, 'curtain') +
        hit('innview:window', '看看窗外', 187, 34, 299, 91, '', true) +
        hit('inn:valve:' + ((r.valve + 1) % 3), '暖气阀', 489, 285, 104, 109, 'valve')
      return [
        window,
        tabs +
          line('窗下暖气', heat.temp + '°C · ' + (heat.reason || '供暖中')) +
          three(
            ['关阀', '半开', '开足'].map((t, i) => button('valve:' + i, t, '', press(i === r.valve))).join('')
          ) +
          two(
            button('seal', r.sealed ? '松窗扣' : '扣紧窗户', '', press(r.sealed)) +
              button('curtain', r.curtain ? '拉开帘子' : '拉上帘子', '', press(r.curtain))
          ) +
          line('靠近听', sound.tag) +
          small(passage(p)) +
          (p.side === 1
            ? button('call', r.hush > s.t ? '隔壁已经关了' : '请前台转告 · 3 分', '', off(r.hush > s.t))
            : '') +
          line('坐一会儿', '不睡觉') +
          two([30, 60, 180, 360].map((n) => button('sit:' + n, n + ' 分')).join('')),
        r.curtain ? '人影印在帘子上，像另一个人坐在这儿。' : p.vista,
      ]
    }
    if (c.page === 'sink') {
      const water = Inn.supply(s)
      const urge = Hydration.sensation(s)
      const picture =
        art.sink(s) +
        hit('inn:tap:' + ((r.tap + 1) % 9), '调水温', 54, 241, 239, 77, 'tap') +
        hit('inn:pour:125', '从壶里倒水', 379, 194, 106, 184, 'pot') +
        hit('inn:drink', '端起杯子', 488, 288, 89, 105)
      return [
        picture,
        tabs +
          line('试水温', water.blocked ? '热水暂停' : water.temperature + '°C') +
          block(
            'adjust',
            button('tap:' + (r.tap - 1), '冷些', '', off(!r.tap)) +
              '<span class="ih-heat"><i style="left:' +
              r.tap * 12.5 +
              '%"></i></span>' +
              button('tap:' + (r.tap + 1), '热些', '', off(r.tap === 8))
          ) +
          (water.reason ? hint(water.reason) : '') +
          button(
            'wash',
            r.washed ? '浴巾湿了' : '冲热水澡 · ' + water.minutes + ' 分',
            '',
            off(r.washed || water.reason)
          ) +
          line('水壶余 ' + r.jug + ' ml', '杯里 ' + r.cup + ' ml') +
          three(
            button('pour:125', '倒半杯', '', off(!r.jug || r.cup >= 250)) +
              button('pour:250', '倒满杯', '', off(r.jug < 250 || r.cup)) +
              button('drink', '喝水 · 1 分', '', off(!r.cup))
          ) +
          button('toilet', '用卫生间 · 5 分', '', off(!Hydration.urge(s))) +
          (urge ? hint(urge) : ''),
        Metabolism.intoxicated(s) ? Habits.sensation(s) : '镜子上有一小块没擦干净，像人用指尖画了个圈。',
      ]
    }
    const display = r.alarm?.at
      ? W.minute({ t: r.alarm.at })
      : (Math.floor((W.minute(s) + (r.alarm || c.minutes || 480)) / 5) * 5) % 1440
    const plug = (i) =>
      hit('inn:probe:' + i, '检查' + (i ? '写字台' : '床头') + '插座', 36 + 160 * i, 38, 139, 140)
    const image =
      art.lampScene(s, display) +
      plug(0) +
      plug(1) +
      hit('innview:clock', '拖动钟面设响铃时间', 331, 60, 244, 249, 'dial') +
      hit('innview:drawer', '拉开抽屉', 221, 356, 338, 68, 'drawer', true) +
      hit(r.plug >= 0 ? 'inn:plug:off' : 'innview:clock', '拿起充电线', 23, 300, 144, 103, 'wire')
    const wire = (i) => {
      const tested = r.probes & (1 << i)
      const offLine = tested && Inn.socket(s, i)
      const charging = r.plug === i
      const status = charging ? '拔线' : !tested ? '检查' : offLine ? '停用' : '接线'
      return button(
        charging ? 'plug:off' : (tested ? 'plug:' : 'probe:') + i,
        (i ? '桌边' : '床头') + ' · ' + status,
        '',
        off(offLine || (!charging && r.plug >= 0))
      )
    }
    const turn = (by, name) =>
      button(
        'alarm:at' + ((display + 1440 + by) % 1440),
        name,
        '',
        'aria-label="' + (by < 0 ? '往前' : '往后') + (Math.abs(by) === 60 ? '一小时' : '五分钟') + '"'
      )
    const problem = Inn.issue(s)
    const desire = Repose.drive(s).feel
    const shortcut = problem && (!ready || !r.pillow) ? button('page:bed', '回床边安顿') : ''
    const socket = block(
      'socket',
      line('插座 · 5 W', '手机 ' + W.power(s).percent + '%') + two(wire(0) + wire(1))
    )
    const times = [0, ...Repose.presets]
      .map((n) => button('alarm:' + n, label(n), c.minutes === n && n ? 'ih-wanted' : '', press(r.alarm === n)))
      .join('')
    const left = (r.until - s.t) / 60
    const early = left < (Inn.ring(s) ?? r.alarm ?? 0)
    const near =
      s.dream?.kind === 'hotel' && s.dream.at === s.t
        ? s.history.findLast((e) => e.at === s.t && (e.title.includes('醒来') || e.title === '没睡着'))?.text
        : ''
    return [
      image,
      tabs +
        line('床头钟', setting(r)) +
        block(
          'turn',
          turn(-60, '− 时') +
            turn(-5, '− 分') +
            '<strong>' +
            W.hm(display) +
            '</strong>' +
            turn(5, '＋ 分') +
            turn(60, '＋ 时')
        ) +
        small('按钟点拨针，或按睡着后的时长上弦') +
        three(times) +
        (early ? hint('前台会先叫醒我。') : '') +
        socket +
        (post ? hint(cards[p.story]) : '') +
        (problem ? hint(problem) : '') +
        (shortcut || button('lights', '熄灯 · ' + desire, 'ih-action', off(problem))),
      near || [Hydration.sensation(s), Inn.noise(s, s.t).tag, desire].filter(Boolean).join(' · '),
    ]
  }
  function view(s, ui) {
    if (!Inn.windows[s.loc]) return ['旅店', ui.note('本区没有旅店。')]
    const c = s.innShift
    const r = s.innRoom
    const [picture, body, remark] = panels(s, ui)
    const room = c?.stage === 'room'
    const footer =
      (room ? ui.act('inn:hall', '下楼 · 退房或续住', 'ih-quiet') : '') +
      (c
        ? ui.act(
            'inn:leave',
            room || c.stage === 'hall' || c.stage === 'counter' ? '外出留房' : '走出旅店',
            'ih-quiet'
          )
        : '')
    const place = room
      ? Inn.profileHere(s).num + ' 室'
      : c?.stage === 'hall'
        ? '房门口'
        : c?.stage === 'receipt' || c?.stage === 'counter'
          ? '前台 · 退房'
          : '前台 · 全天'
    const stage = room ? c.page : c?.stage || 'lobby'
    const strip =
      '<time>' +
      W.clock(s.t) +
      '</time><span>' +
      place +
      '</span><span>' +
      (room ? '房卡至 ' + W.when(r.until) : W.weather(s).sky + '　' + W.weather(s).temp + '°C') +
      '</span>'
    const message = '<p role="status" class="ih-say">' + htmlText(say || remark) + '</p>'
    const visual = block('visual', block('scene', picture) + message)
    const column = block('panel', body + (footer ? block('foot', footer) : ''))
    return [
      Shangnanze.lodging(s.loc),
      block('room ih-' + stage, block('strip', strip) + block('layout', visual + column)),
    ]
  }
  function handle(room) {
    let drag
    const stage = room.querySelector('.ih-scene')
    const at = (e) => {
      const box = stage.getBoundingClientRect()
      return { x: ((e.clientX - box.left) * 600) / box.width, y: ((e.clientY - box.top) * 432) / box.height }
    }
    const point = (a, b) => Math.round(Math.min(b, Math.max(0, a)))
    const update = (e) => {
      const { tool, part, origin } = drag
      const cur = at(e)
      const dx = cur.x - origin.x,
        dy = cur.y - origin.y
      const moved = Math.hypot(dx, dy) > 10
      if (!moved && !drag.moved) return
      drag.moved = true
      let command = tool.dataset.go
      if (part === 'fob' && room.classList.contains('ih-counter')) {
        const slot = room.querySelector('.ih-scene [data-go^="inn:return"]')
        const over = cur.x > 414 && cur.y > 267 && cur.y < 400
        command = over ? slot.dataset.go : 'innview:card'
        slot.classList.toggle('ih-over', over)
      } else if (part === 'fob') {
        const n = point((cur.x - 106) / 189, 2)
        const doors = room.querySelectorAll('.ih-scene [data-go^="inn:door"]')
        command = cur.y < 329 ? doors[n].dataset.go : 'innview:card'
        for (const item of doors) item.classList.toggle('ih-over', item.dataset.go === command)
      }
      if (part.startsWith('grip')) {
        const side = +part.at(-1)
        const pos = point((drag.y + dy - art.edgeY(0)) / 30, 4)
        const y = art.edgeY(pos)
        command = drag.y === y ? '' : 'inn:tuck:' + side + '.' + pos
        const grip = room.querySelector('.ih-grip-' + side)
        grip.setAttribute('transform', 'translate(0 ' + y + ')')
        const l = side ? drag.other : y,
          u = side ? y : drag.other
        for (const part of room.querySelectorAll('.ih-hem,.ih-piping'))
          part.setAttribute('d', 'M114 ' + l + 'L476 ' + u)
        for (const part of room.querySelectorAll('.ih-duvet,.ih-print'))
          part.setAttribute('d', 'M115 ' + l + 'L475 ' + u + 'L512 387Q372 405 70 387Z')
      }
      if (part === 'head') command = 'inn:pillow:' + (cur.x > 300 ? 'window' : 'wall')
      if (part === 'valve') command = 'inn:valve:' + point(1 + (cur.x - 540) / 26, 2)
      if (part === 'wire') command = 'inn:plug:' + (cur.x < 180 ? '0' : '1')
      if (part === 'tap') {
        const drop = point((cur.x - 82) / 22, 8)
        command = 'inn:tap:' + drop
        room.querySelector('.ih-heat i').style.left = drop * 12.5 + '%'
      }
      if (part === 'dial') {
        const hours = (Math.atan2(cur.x - 450, 185 - cur.y) * 360) / Math.PI
        const now = room.querySelector('time').textContent.split(':').map(Number)
        const begin = now[0] * 60 + now[1]
        let t = (Math.round(hours / 5) * 5 + 720) % 720
        while (t <= begin) t += 720
        command = 'inn:alarm:at' + (t % 1440)
        room.querySelector('.ih-hours').setAttribute('transform', 'rotate(' + t / 2 + ')')
        room.querySelector('.ih-minutes').setAttribute('transform', 'rotate(' + t * 6 + ')')
        for (const item of room.querySelectorAll('.ih-time,.ih-turn strong')) item.textContent = W.hm(t % 1440)
      }
      if (['fob', 'wire', 'pot', 'drawer', 'head'].includes(part)) {
        const item =
          part === 'fob'
            ? tool
            : room.querySelector(
                { wire: '.ih-phone', pot: '.ih-pot', drawer: '.ih-paper-drawer', head: '.ih-pillow' }[part]
              )
        const scale = part === 'fob' || item === tool ? stage.getBoundingClientRect().width / 600 : 1
        const offset =
          (part === 'drawer' ? 0 : dx * scale) +
          'px ' +
          (part === 'drawer' ? point(dy * scale, 27) : dy * scale) +
          'px'
        if (item) item.style.translate = offset
      }
      drag.command = command
    }
    stage.addEventListener('pointerdown', (e) => {
      const tool = e.target.closest('[data-tool]')
      if (!tool || !e.isPrimary || e.button !== 0) return
      const part = tool.dataset.tool
      drag = { tool, part, id: e.pointerId, origin: at(e) }
      if (part.startsWith('grip')) {
        const slot = (i) => room.querySelector('.ih-grip-' + i).transform.baseVal.getItem(0).matrix.f
        drag.y = slot(part.at(-1))
        drag.other = slot(1 - part.at(-1))
      }
      tool.setPointerCapture(e.pointerId)
    })
    stage.addEventListener('pointermove', (e) => {
      if (drag?.id === e.pointerId) update(e)
    })
    function release(e) {
      if (drag?.id !== e.pointerId) return
      const { tool, command, moved } = drag
      drag = null
      if (!moved || !tool.isConnected || room.closest('[inert]')) return
      e.preventDefault()
      tool.dataset.go = e.type === 'pointerup' && command ? command : 'innview:reset'
      tool.click()
    }
    stage.addEventListener('pointerup', release)
    stage.addEventListener('pointercancel', release)
    room.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
      const button = e.target.closest('button')
      const action = button?.dataset.go
      let key
      if (action?.startsWith('inn:tuck:') && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        const row = button.closest('.ih-adjust')
        key = row?.querySelectorAll('button')[Number(e.key === 'ArrowDown')]
      }
      if (action?.startsWith('inn:alarm:') && e.key.startsWith('Arrow')) {
        const i = { ArrowLeft: 1, ArrowRight: 2, ArrowDown: 0, ArrowUp: 3 }[e.key]
        key = room.querySelectorAll('.ih-turn button')[i]
      }
      if (!key || key.disabled) return
      e.preventDefault()
      key.click()
    })
  }
  function mount(same, still) {
    const room = document.querySelector('.ih-room')
    if (!room) return
    const scene = room.querySelector('.ih-scene')
    const move = !still && !matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reset || !same) {
      room.closest('.scroll').scrollTop = 0
      if (move) scene.classList.add('ih-enter')
    }
    if (move) {
      room.classList.add('ih-live')
      if (motion) room.classList.add('ih-do-' + motion)
    }
    handle(room)
    reset = false
    motion = ''
  }
  globalThis.InnRoom = Object.freeze({ view, enter, select, after, mount, confirm })
})()

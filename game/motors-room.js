;(() => {
  'use strict'
  const M = Motors,
    A = MotorsArt
  let page, notice, gossip, bid, hot, reset, motion
  const clips = [
    ['老师傅', '“别问我这车一手几手。方向盘是两只手握的。”'],
    ['小卖部', '玻璃柜里摆着一排旧钥匙。每一把上都套了同样的兔子，只有耳朵的缺口不同。'],
    ['老师傅', '“验车那半壶茶不卖。跑一圈回来，杯子见底的，我都不敢卖他车。”'],
    ['失物招领', '一个单薄的棉手套。纸条写着“找了三年，现找另一只”。'],
  ]
  const mug = [
    '搪瓷杯底下写着“安全驾驶三十年”。最后一个字已经磨平了。',
    '摸着还有点烫手。杯把上系了圈毛线，跟师傅的围脖一个颜色。',
    '杯子底下压着张纸条。“茶水免费。杯子有主。”',
  ]
  const buyerTalk = [
    '“花盆要竖着放，过减速带您一般多快？”',
    '“最后一场收了灯，演员们还得指着这辆车回家。”',
    '“一百斤的书和一百斤的棉花，都是我一个人扛。”',
    '“不怕旧。去年那辆车，等我剥完一个橘子才打着火。”',
  ]
  const parts = ['整车', '驾驶室', '尾门']
  const yuan = (n) => '¥' + (n / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 })
  const flow = (n) => (n < 0 ? '付 ' : '收 ') + yuan(Math.abs(n))
  const btn = (a, title, cls = '', attr = '') =>
    '<button class="' + cls + '" data-go="' + a + '" ' + attr + '>' + title + '</button>'
  const go = (cmd, title, cls = '', attr = '') => btn('motors:' + cmd, title, cls, attr)
  const tab = (name, title) => btn('motorsview:page:' + name, title, '', 'aria-pressed="' + (page === name) + '"')
  const main = (cmd, title, off = false) => go(cmd, title, 'mx-main', off ? 'disabled' : '')
  const text = (copy) => '<p>' + copy + '</p>'
  const title = (copy) => '<h3>' + copy + '</h3>'
  const small = (copy) => '<small>' + copy + '</small>'
  const call = (name, copy) =>
    '<div class="mx-call" aria-live="polite"><b>' + name + '</b><span>' + copy + '</span></div>'
  const say = (u, copy) => call('车场', htmlText(u.reply) || copy)
  const ticket = (copy) => '<div class="mx-paper">' + copy + '</div>'
  const row = (cmd, head, sub, val = '') =>
    go(
      cmd,
      '<span><b>' + head + '</b>' + small(sub) + '</span>' + (val ? '<strong>' + val + '</strong>' : ''),
      'mx-row'
    )
  const grid = (buttons, cls = '') => '<div class="mx-grid ' + cls + '">' + buttons + '</div>'
  const stage = (art, attr = '') => '<div class="mx-art" ' + attr + '>' + art + '</div>'
  const split = (a, b, cls = '') =>
    '<div class="mx-split ' +
    cls +
    '"><section class="mx-studio">' +
    a +
    '</section><section class="mx-tray">' +
    b +
    '</section></div>'
  const mine = (s) =>
    Motorpool.card(s, Motorpool.current(s)) ||
    Motorpool.batch(Garage.model(s) === 'none' ? 'thin' : Garage.model(s))
  const company = (s) => (M.desk(s) ? M.location(s) : W.zones[s.loc][0] + ' · 看车点')
  function enter(s) {
    const id = s.motorsShift?.id
    page = id && s.motorsShift.key && M.vehicle(s, id).checked === 2 ? 'bargain' : 'lamp'
    gossip = W.day(s) % clips.length
    notice = hot = null
    motion = ''
    bid = 200
    reset = true
  }
  function lobby(s) {
    const id = M.meeting(s),
      p = id ? M.vehicle(s, id) : null
    const open = M.opens(s)
    const desk = M.desk(s)
    const obj = M.stop(s)
    const g = s.garage
    const waiting = Garage.appointment(s)
    const canSell = desk && Garage.model(s) !== 'none'
    const item =
      hot ||
      (open
        ? [
            '老师傅',
            s.loc === 4
              ? '“听到汽笛，别以为车在响。后边那条就是铁道。”'
              : '“钥匙都挂在墙上。认准车架号，别光看颜色。”',
          ]
        : ['铁门上的纸条', '八点开场，下午六点收车。门上拴的铁丝请勿带走。'])
    const scene = stage(
      A.lobby(s, p || mine(s)) +
        (open ? btn('motorsview:talk', '搭句话', 'mx-talk') + btn('motorsview:cup', '茶缸', 'mx-cup') : '') +
        (motion === 'sign' ? '<span class="mx-stamp">已交割</span>' : '')
    )
    let forms = notice ? call(htmlText(notice.title), htmlText(notice.text)) : ''
    if (!open || obj) forms += title(obj || '铁门落了锁')
    if (p)
      forms +=
        title('见卖家 · ' + p.name) +
        text(p.who?.name || p.story) +
        small('开价 ' + yuan(p.price) + ' · ' + W.when(waiting.until) + ' 前') +
        (open && !obj ? main('meet:' + id, '接过手电，绕车看看') : '')
    if (canSell && open && !obj) {
      const sale = Garage.quote(s, 'sell')
      const offer = Garage.quote(s, 'offer')
      forms +=
        title('手里的车 · ' + Garage.name(s)) +
        small(Garage.odometer(s) + ' 公里　搬运寄存 ¥80' + (sale.old ? ' · 车款未清 ' + yuan(sale.old) : '')) +
        (offer
          ? row(
              'offer',
              Garage.buyers[g.ad.who] + '来了',
              '平台扣一成，' + W.when(g.ad.until) + ' 前',
              flow(offer.cash)
            )
          : '') +
        row('sell', '车行快收', '收价 ' + yuan(sale.gross) + ' · 交割 40 分钟', flow(sale.cash)) +
        (g?.ad
          ? row('cancel', '撕下寄售卡', '已有出价也会撤销', '5 分钟')
          : row('list', '给旧车拍照挂牌', '车照开，成交后扣一成', '约 20 分钟'))
    }
    if (!p && waiting) forms += text('约好的车在' + W.zones[waiting.where][0] + '。')
    if (desk && !canSell && !obj) forms += text('行李还留在架子上。买车到手，凭寄存联装车。')
    forms +=
      title('看车先约车主') +
      grid(btn('nav:motorpool', '北泽寄售簿') + btn('nav:garage', '车行与账单')) +
      small('卖家 08:00–18:00 在场。寄售车调票 ¥8，复验含票 ¥36。车行自营车复验 ¥32。试车钥匙另押 ¥100。')
    return split(scene + call(item[0], item[1]), forms)
  }
  function targets(s, u, d, photo) {
    const id = photo ? 'photo' : 'light'
    const notes = photo ? null : M.depot(s, u.id).notes
    const src = photo ? M.frames : M.spots
    return grid(
      Object.entries(src)
        .map(([key, xy], i) => {
          const checked = photo ? u.shots.includes(key) : key === 'plate' ? u.key : Object.hasOwn(notes, key)
          const label = photo ? parts[i] : d.details[key][0]
          return go(
            id + ':' + xy.join('.'),
            (checked ? '✓ ' : i + 1 + ' ') + label,
            '',
            'aria-pressed="' + (key === u.spot) + '" ' + (photo && checked ? 'disabled' : '')
          )
        })
        .join(''),
      'mx-spots'
    )
  }
  function lamp(s, u, d, v) {
    const spot = u.spot,
      detail = d.details[spot]
    const scene = stage(A.yard(s, d), 'data-mx-scan="light"')
    const light = small('沿车身拖动手电，或点部位细看。') + targets(s, u, d, false)
    const report = spot ? stage(A.closeup(d, spot)) : ''
    const notes = Object.entries(v.notes)
      .filter(([k]) => k !== 'motor')
      .map(([k, n]) => d.details[k][0] + ' · ' + d.details[k][2][n])
      .join('　')
    let inspect
    if (!spot)
      inspect =
        title('门把下面，别着一把手电') +
        text('车主把三把钥匙倒进搪瓷盘。红绳早褪成了一个颜色。') +
        call('车主', '“铭牌在驾驶门旁边。看车先对尾号。”')
    else {
      inspect = title(detail[0]) + report + text(detail[1])
      if (spot === 'plate')
        inspect += u.key
          ? call('钥匙牌', '尾号 ' + d.plate + ' · 已对好')
          : small('盘里的三把钥匙') +
            grid(
              d.hooks.map((label, i) => go('match:' + i, '<span>' + label + '</span>', 'mx-hook')).join(''),
              'mx-hooks'
            ) +
            (u.reply.includes('红绳系错') ? say(u, '') : '')
      else
        inspect +=
          small(
            v.proof.includes(spot)
              ? '车主已签认'
              : '记在随车夹上 · ' + (Object.hasOwn(v.notes, spot) ? '改记 1 分钟' : '2 分钟')
          ) +
          grid(
            detail[2]
              .map((item, i) =>
                go(
                  'mark:' + i,
                  item,
                  '',
                  'aria-pressed="' +
                    (v.notes[spot] === i) +
                    '" ' +
                    (v.notes[spot] === i || v.proof.includes(spot) ? 'disabled' : '')
                )
              )
              .join('')
          )
    }
    if (notes) inspect += ticket(small('随车夹　手记') + text(notes))
    if (u.key)
      inspect += btn('motorsview:page:paper', d.p.checked === 2 ? '翻看复验单' : '去翻旧票、试车', 'mx-main')
    return split(scene + light, inspect)
  }
  function papers(s, u, d, v) {
    const p = d.p,
      consigned = Motorpool.is(p.id)
    const paid = p.checked || v.paper
    const can = u.key && M.marked(v)
    const left = M.fields
      .filter((k) => !Object.hasOwn(v.notes, k))
      .map((k) => d.details[k][0])
      .join('、')
    const slips = paid
      ? ticket(
          title('保养存根 · 尾号 ' + d.plate) +
            text(p.last.toLocaleString('zh-CN') + ' 公里') +
            text(p.clue) +
            small(p.story)
        )
      : title('从保养联里找出这辆车') +
        small(consigned ? '调票 ¥8 · 9 分钟，可抵复验费。' : '自营车看保养单不收费 · 6 分钟。') +
        d.hooks
          .slice(1)
          .concat(d.hooks[0])
          .map((n, i) =>
            go(
              'ticket:' + n,
              '<b>车架尾号 ' + n + '</b>' + small(['机修厂存根', '冷车检查联', '冬季保养单'][i]),
              'mx-slip',
              u.key ? '' : 'disabled'
            )
          )
          .join('')
    let service = title('短道试车 · 08:00–18:00')
    if (p.checked === 2) service = inspection(d) + btn('motorsview:page:bargain', '带着复验单谈价', 'mx-main')
    else {
      const issue = M.driveStop(s)
      service +=
        text('试车前押 ¥100。还钥匙原路退押，复验另收 ' + (consigned ? '¥28' : '¥32') + '。中途还车免复验费。') +
        small('试车约 21 分钟，收车时没跑完会先退押。')
      if (!can)
        service +=
          call('车主', (!u.key ? '对好车架尾号。' : '') + (left ? '手记上还空着' + left + '。' : '')) +
          btn('motorsview:page:lamp', '拿起手电', 'mx-main')
      else if (!paid) service += call('车主', '“旧票找到了再打火。”')
      else if (issue) service += call('车主', issue)
      else service += main('borrow', '领试车钥匙 · 押 ¥100')
    }
    return split(stage(A.desk(s, u)) + slips, service)
  }
  function inspection(d) {
    const p = d.p
    return ticket(
      title('复验单 · ' + p.name) +
        text(
          '表显 ' +
            p.km +
            ' 公里　动力余况 ' +
            Math.round(p.health * 100) +
            '%　磨耗 ' +
            Math.round(p.wear * 100) +
            '%'
        ) +
        text(
          (p.door >= 4 ? '门扣回弹。' : '门扣合上。') +
            (p.odor ? '有积味。' : '无积味。') +
            (p.trim >= 52 ? '内衬留水印。' : '内衬无水印。')
        ) +
        (p.claim ? text('挂牌自报 ' + p.claim + ' 分　复验 ' + p.actual + ' 分') : '')
    )
  }
  function bargain(s, u, d, v) {
    const p = d.p
    let options
    if (p.checked !== 2)
      options =
        text('“光看外观可不行。复验单和手记一起摊在桌上，咱慢慢说。”') +
        btn('motorsview:page:paper', '取旧票、去试车', 'mx-main')
    else if (v.legacy) options = text('以前的复验单上有车主签字，价钱已经定好。')
    else {
      const proof = Object.entries(v.notes).map(([k, n]) => [k, d.details[k][0] + ' · ' + d.details[k][2][n]])
      const evidence = proof
        .concat([['report', '递上复验单']])
        .map(([k, t]) =>
          go('point:' + k, (v.proof.includes(k) ? '已认 · ' : '') + t, '', v.proof.includes(k) ? 'disabled' : '')
        )
        .join('')
      const offer = bid * 100
      options =
        title('指给车主看') +
        grid(evidence, 'mx-proof') +
        say(u, '“您说，哪儿看出来的？”') +
        '<label class="mx-bid">照原价抹去 <output>¥' +
        bid +
        '</output><input data-asking="' +
        p.asking +
        '" data-cut="' +
        v.cut / 100 +
        '" aria-label="照原价抹去" type="range" min="5" max="990" value="' +
        bid +
        '" step="5"></label>' +
        main('bid:' + bid, '开口还价 · ' + yuan(p.asking - offer), offer <= v.cut) +
        (v.counter ? go('bid:' + v.counter / 100, '照车主的还价 · 减 ' + yuan(v.counter), 'mx-counter') : '')
    }
    return split(
      stage(A.desk(s, u)) +
        (p.checked === 2 ? inspection(d) : '') +
        text('挂牌 ' + yuan(p.asking) + (p.concession ? ' · 已抹去 ' + yuan(p.concession) : '')),
      options
    )
  }
  function plans(s, u, d) {
    const p = d.p
    const owner = Garage.model(s) !== 'none'
    const q = Garage.quote(s, 'buy', p.id)
    const issue = HousePower.exitIssue(s)
    const blocked = s.job ? '手里还有一张货单。先送货或退单。' : issue
    let body =
      title(owner ? '以旧换车' : '取寄存，接新车') +
      text(p.name + ' · ' + yuan(q.price)) +
      (owner
        ? small(
            '原车快收 ' +
              yuan(q.gross) +
              '，扣搬运寄存 ' +
              yuan(q.transfer) +
              (q.old ? '、原车余款 ' + yuan(q.old) : '') +
              '。余油电、改装件随车。'
          )
        : '')
    if (!u.key)
      body +=
        call('车主', '“先认出这辆车的钥匙，才能签字。”') +
        btn('motorsview:page:lamp', '回车门边找铭牌', 'mx-main')
    else if (blocked) body += call('车行', blocked)
    else {
      body +=
        row('review:buy', '现款交割', '核对过户单 · ' + q.minutes + ' 分钟', flow(q.cash)) +
        small(Garage.financing(s).note)
      for (const count of [2, 3, 4]) {
        const option = Garage.quote(s, 'finance' + count, p.id)
        if (option)
          body += row(
            'review:finance' + count,
            count + ' 期 · 看明细',
            '另收 ' + yuan(option.fee + option.upfront),
            '首付 ' + yuan(-option.cash)
          )
      }
    }
    return split(
      stage(A.desk(s, u)) +
        (p.checked === 2 ? inspection(d) : call('车主', '“还没跑过试车道。按现状交车，整备得您自己来。”')),
      body
    )
  }
  const lanes = ['左', '中', '右']
  function wheel(s, u, d, v) {
    const t = u.trial,
      moving = t.notch === 2 && Object.hasOwn(v.notes, 'motor')
    const sign = M.courses(s, u.id)[t.road]
    const issue = M.driveStop(s)
    const scene =
      stage(A.cockpit(s, d), 'data-mx-drive="' + (moving ? 'steer' : 'turn') + '"') +
      small('试车钥匙 · 已押 ¥100　还钥匙原路退回')
    let control
    if (issue) control = call('教练', issue)
    else if (t.notch < 2) {
      control =
        title('冷车位 · P 挡') +
        say(u, '转钥匙先看仪表。') +
        go(
          'brake',
          t.brake ? '已踩住刹车' : '踩住刹车',
          'mx-pedal',
          t.brake ? 'disabled aria-pressed="true"' : ''
        ) +
        small('顺时针拨钥匙，或点挡位。') +
        grid(go('turn:1', '通电', '', t.notch ? 'disabled aria-pressed="true"' : '') + go('turn:2', '启动'))
    } else if (!moving)
      control =
        title('杯子放在台面上') +
        call('刚启动', d.details.motor[1]) +
        small('记下这次动静') +
        grid(d.details.motor[2].map((name, i) => go('listen:' + i, name)).join(''))
    else if (sign)
      control =
        title(sign[2]) +
        call('挡风玻璃', lanes[1 + sign[0]] + '道留了一个口子。') +
        small('左右拨方向盘，或直接选车道。') +
        grid(
          lanes
            .map((k, i) => go('steer:' + (i - 1), k + '道', '', 'aria-pressed="' + (i - 1 === t.lane) + '"'))
            .join(''),
          'mx-lanes'
        ) +
        grid(
          go('pedal:stop', '刹车', 'mx-pedal') +
            go('pedal:coast', '松开') +
            go('pedal:gas', d.p.drive === 'electric' ? '给电' : '给油', 'mx-pedal mx-gas'),
          'mx-lanes'
        ) +
        say(u, '')
    else control = title('手刹拉稳了') + say(u, '') + main('return', '还钥匙 · 取复验单')
    return split(scene, control)
  }
  function listing(s, u) {
    const d = { p: mine(s) }
    const pic =
      stage(A.yard(s, d, true), 'data-mx-scan="photo"') +
      small('拖动取景框松手拍，或选镜头。每张 5 分钟。') +
      targets(s, u, d, true)
    let content =
      title('给 ' + Garage.name(s) + ' 留张照片') +
      text('中介要一张整车照。想怎么介绍它，再附一张相应的特写。') +
      grid(
        u.shots
          .map(
            (k) =>
              '<div class="mx-print">' +
              small('底片 ' + (Object.keys(M.frames).indexOf(k) + 1)) +
              '<b>' +
              parts[Object.keys(M.frames).indexOf(k)] +
              '</b></div>'
          )
          .join('')
      ) +
      say(u, '“那只白鸽子要是再落在车顶，您也别管。它是常客。”')
    for (const [i, k] of ['dash', 'latch'].entries())
      content += go(
        'post:' + k,
        M.captions[i],
        'mx-main',
        u.shots.includes('side') && u.shots.includes(k) ? '' : 'disabled'
      )
    return split(pic, content + small('发卡 10 分钟，成交扣一成。约一到四天有人问，保留两天。'))
  }
  function sale(s, u) {
    const cancel = u.kind === 'cancel',
      offer = u.kind === 'offer'
    const ad = s.garage.ad,
      q = Garage.quote(s, u.kind)
    const stop = HousePower.exitIssue(s)
    const seller = offer ? Garage.buyers[ad.who] : '收车师傅'
    const card = title(Garage.name(s) + '　' + Garage.odometer(s) + ' 公里')
    if (cancel)
      return split(
        stage(A.desk(s, u)),
        ticket(card + text('寄售中 · 车照开，报价保留两天。')) +
          call('中介', '“撕下这张卡，已经谈的价也就作废了。”') +
          main('peel:card', '撕下寄售卡 · 5 分钟')
      )
    const story = offer ? buyerTalk[ad.who] : '“先清点随车的东西。交钥匙之前，您随时能改主意。”'
    return split(
      stage(A.desk(s, u)) + call(seller, story),
      ticket(
        card +
          text('收车价 ' + yuan(q.gross) + (q.commission ? ' · 平台扣 ' + yuan(q.commission) : '')) +
          text('搬运寄存 ' + yuan(q.transfer) + (q.old ? ' · 结清原车分期 ' + yuan(q.old) : '')) +
          text('交割时' + flow(q.cash))
      ) +
        small('交车后货厢不能过夜。工具、补给随身，固定件和余油电随车。') +
        (s.job || stop
          ? text(stop || '手里有单，交付或退单后再办。')
          : main('review:' + u.kind, '摊开清单 · 看过户单'))
    )
  }
  function contract(s, u, ui) {
    const q = Garage.quote(s, ...u.order.split('-'))
    const cargo = M.parcels(s, u)
    const i = cargo.findIndex((_, index) => !u.sorted.includes(index))
    const packed = u.sorted.map((index) => cargo[index].join(' · ')).join('　')
    const cash = s.l.cash + q.cash
    const contents = Garage.confirm(s, q, ui, true)
    const item =
      title('柜台 · 行李清点') +
      (packed ? ticket(text(packed)) : '') +
      (i < 0
        ? call('办事员', '“交接单齐了。最后核一遍对象和钱。”')
        : '<div class="mx-item" data-mx-item>' +
          cargo[i][0] +
          '</div>' +
          small('拖进对应格子，或点去处。') +
          grid(M.bins.map((name, n) => go('sort:' + i + '.' + n, name, 'mx-bin')).join('')) +
          say(u, '')) +
      (cash < 0
        ? text('还差 ' + yuan(-cash) + '，过户单还没盖章。')
        : i < 0
          ? main('sign:' + u.order, '签字 · ' + flow(q.cash))
          : '') +
      go('back', '收回清单，先不签')
    return split(contents, item, 'mx-contract')
  }
  function view(s, ui) {
    const u = s.motorsShift,
      d = u?.id ? M.detail(s, u.id) : null,
      v = d ? M.depot(s, u.id) : null
    const label = d ? d.p.name + '　' + yuan(d.p.price) : company(s)
    const bar =
      '<div class="mx-strip"><b>' + label + '</b><span>' + W.clock(s.t) + ' · ' + yuan(s.l.cash) + '</span></div>'
    const tabs =
      d && !u.order && !u.trial
        ? '<nav>' +
          tab('lamp', '车身') +
          tab('paper', '试车') +
          tab('bargain', '议价') +
          tab('plans', '交割') +
          '</nav>'
        : ''
    const body = !u
      ? lobby(s)
      : u.order
        ? contract(s, u, ui)
        : u.kind === 'list'
          ? listing(s, u)
          : !d
            ? sale(s, u)
            : u.trial
              ? wheel(s, u, d, v)
              : page === 'paper'
                ? papers(s, u, d, v)
                : page === 'bargain'
                  ? bargain(s, u, d, v)
                  : page === 'plans'
                    ? plans(s, u, d)
                    : lamp(s, u, d, v)
    const exit = u ? go('leave', u.trial ? '中止试车 · 全额退押' : '放下东西，回场门') : btn('close', '走出车场')
    return [
      '北泽寄售场',
      '<div class="mx-room mx-motion-' +
        motion +
        '">' +
        bar +
        tabs +
        body +
        '<footer>' +
        exit +
        '</footer></div>',
    ]
  }
  function confirm(s, a, b) {
    const u = s.motorsShift
    if (a === 'ticket' && Motorpool.is(u.id))
      return ['调保养联 · ' + b, '调票 9 分钟。查对尾号后收 ¥8，复验时抵同额。', '调票 ¥8']
    if (a === 'borrow')
      return [
        '领试车钥匙',
        '预付保证金 ¥100。中途离开、收车或还钥匙原路退还。完成试车另收复验费 ' +
          (Motorpool.is(u.id) ? '¥28' : '¥32') +
          '。',
        '交押金 ¥100',
      ]
    if (a === 'return') {
      const fee = Motorpool.is(u.id) ? 28 : 32
      return ['还钥匙，拿复验联', '退还保证金 ¥100。开复验联收 ¥' + fee + '，用时 6 分钟。', '退押 · 付 ¥' + fee]
    }
    if (a === 'post') return ['夹上寄售卡', '登记后车照开。收到出价会来信，成交时扣一成。', '挂牌 · 10 分钟']
    if (a === 'peel') return ['现在撤牌？', '买家发来的报价也会撤销。', '撤牌 · 5 分钟']
    if (a === 'leave' && u.trial) return ['中途还车？', '试车要从头再来。旧票和车身手记还在。', '还车 · 退 ¥100']
    if (a === 'sign') {
      const q = Garage.quote(s, ...u.order.split('-'))
      const subject = u.id
        ? (q.gross ? '交出' + Garage.name(s) + '，换购' : '接手') + M.vehicle(s, u.id).name
        : '交出' + Garage.name(s)
      return [
        subject,
        '现在' +
          flow(q.cash) +
          '。' +
          (q.count ? '分 ' + q.count + ' 期，签后余欠 ' + yuan(q.principal + q.fee) + '。' : '') +
          (u.id ? '钥匙移交后按现状接车。' : '铺盖寄存，今晚得另找住处。') +
          '过户 ' +
          q.minutes +
          ' 分钟。',
        '签字 · ' + flow(q.cash),
      ]
    }
    return null
  }
  function select(s, a, b) {
    if (a === 'page') {
      page = b
      reset = true
    }
    if (a === 'talk') hot = clips[gossip++ % clips.length]
    if (a === 'cup') hot = ['茶缸', mug[gossip++ % mug.length]]
    motion = ''
  }
  function after(old, s, args, events) {
    if (args[0] !== 'motors') return
    const [, a] = args
    motion = a
    reset = [
      'meet',
      'list',
      'sell',
      'offer',
      'cancel',
      'review',
      'borrow',
      'return',
      'leave',
      'back',
      'sign',
      'peel',
      'post',
    ].includes(a)
    if (a === 'meet') {
      page = 'lamp'
      bid = 200
      hot = notice = null
    }
    if (a === 'return') page = 'bargain'
    if (!s.motorsShift) {
      notice = events.findLast((e) => /^(购入|换购|出售|撤下挂牌|寄售场 · 铁门边|车窗上)/.test(e.title)) || null
      reset = true
    }
  }
  function drag(el, paint, finish) {
    if (!el) return
    el.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      const box = el.getBoundingClientRect()
      const trace = (ev) => {
        if (ev.pointerId !== e.pointerId) return
        const x = (ev.clientX - box.left) / box.width
        const y = (ev.clientY - box.top) / box.height
        return paint(x, y, ev, ev.clientX - e.clientX, ev.clientY - e.clientY)
      }
      const end = (ev) => {
        if (ev.pointerId !== e.pointerId) return
        el.onpointermove = el.onpointerup = el.onpointercancel = el.onlostpointercapture = null
        finish(ev.type === 'pointerup' ? trace(ev) : null)
      }
      el.onpointermove = trace
      el.onpointerup = el.onpointercancel = el.onlostpointercapture = end
      trace(e)
    }
  }
  function mount(same, still) {
    const root = document.querySelector('.mx-room')
    if (!root) return
    if (reset || !same) root.closest('.scroll').scrollTop = 0
    reset = false
    root.classList.toggle('mx-still', still)
    const click = (cmd) => root.querySelector('[data-go="motors:' + cmd + '"]')?.click()
    const scan = root.querySelector('[data-mx-scan]')
    if (scan) {
      const action = scan.dataset.mxScan
      const src = action === 'light' ? M.spots : M.frames
      const beams = [...scan.querySelectorAll('[data-mx-move]')]
      const start = beams[0].getAttribute('transform')
      drag(
        scan,
        (x, y) => {
          beams.forEach((beam) => beam.setAttribute('transform', 'translate(' + 600 * x + ' ' + 360 * y + ')'))
          const entry = Object.values(src).find(
            ([a, b]) => Math.hypot(100 * x - a, 60 * y - 0.6 * b) <= (action === 'light' ? 9 : 10)
          )
          scan.classList.toggle('mx-focus', !!entry)
          return entry
        },
        (xy) => {
          scan.classList.remove('mx-focus')
          beams.forEach((beam) => beam.setAttribute('transform', start))
          if (xy) click(action + ':' + xy.join('.'))
          else
            root.querySelector('.mx-studio small').textContent =
              action === 'light' ? '光照在空地上。把光圈对准部位。' : '没有拍到车身。把取景框拉近些。'
        }
      )
    }
    const road = root.querySelector('[data-mx-drive]')
    if (road) {
      const wheel = road.dataset.mxDrive === 'steer'
      const rotor = road.querySelector('[data-mx-rotor]')
      const orig = rotor?.getAttribute('transform')
      drag(
        road,
        (x, y) => {
          if (wheel) return x < 0.2 ? '-1' : x > 0.32 ? '1' : '0'
          if (!rotor || y > 0.82 || x < 0.55) return ''
          const angle = (Math.atan2(600 * x - 455, 251 - 360 * y) * 180) / Math.PI
          rotor.setAttribute('transform', 'rotate(' + Math.max(-55, Math.min(55, angle)) + ')')
          return angle > 27 ? '2' : angle > -28 ? '1' : ''
        },
        (k) => {
          if (rotor) rotor.setAttribute('transform', orig)
          if (k) click((wheel ? 'steer:' : 'turn:') + k)
        }
      )
    }
    const item = root.querySelector('[data-mx-item]')
    if (item) {
      const boxes = [...root.querySelectorAll('.mx-bin')]
      drag(
        item,
        (x, y, e, dx, dy) => {
          item.style.pointerEvents = 'none'
          item.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'
          const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('.mx-bin')
          boxes.forEach((el) => el.classList.toggle('mx-drop', hit === el))
          return hit
        },
        (dest) => {
          item.style.pointerEvents = ''
          item.style.transform = ''
          boxes.forEach((el) => el.classList.remove('mx-drop'))
          dest?.click()
        }
      )
    }
    const slider = root.querySelector('.mx-bid input')
    if (slider) {
      const action = root.querySelector('.mx-bid + button')
      const base = Number(slider.dataset.asking)
      slider.oninput = () => {
        bid = Number(slider.value)
        root.querySelector('.mx-bid output').textContent = '¥' + bid
        action.dataset.go = 'motors:bid:' + bid
        action.disabled = bid <= Number(slider.dataset.cut)
        action.textContent = '开口还价 · ' + yuan(base - bid * 100)
      }
    }
  }
  globalThis.MotorsRoom = Object.freeze({ view, enter, select, after, confirm, mount })
})()

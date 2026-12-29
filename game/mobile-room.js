;(() => {
  'use strict'
  const A = MobileArt
  const round = Math.round
  const mint = '#8ff2c9',
    cream = '#fff4cf',
    amber = '#ffca70',
    ice = '#acd8df',
    ink = '#2e2231',
    red = '#a13732'
  const price = (n) => '¥' + (n / 100).toFixed(n % 100 ? 2 : 0)
  const clock = (s) => W.clock(s.t)
  const names = {
    cell: '换电芯',
    port: '修接口',
    take: '带走',
    return: '归还',
    boost: '插卡',
    10: '10分',
    80: '80%',
    100: '充满',
  }
  const method = { paper: '现金', mobile: '扫码', mix: '合付', card: '插卡' }
  const paid = (e) => method[e.channel] + ' ' + price(Math.abs(e.amount))
  const phone = (s) => (s.phoneOff ? '关机' : W.power(s).usable ? W.power(s).percent + '%' : '黑屏')
  const cold = (s) => W.phoneTemp(s) < 5 && !s.borrowedPower && !s.bench && !s.shift
  let message = '',
    current,
    motion = '',
    release
  function view(s) {
    current = s
    const p = s.mobileShift
    const place = Mobile.service(p) ? '新湾数码' : '余电街柜'
    const weather = W.weather(s)
    const back = !Mobile.sealed(p) && p.phase !== 'done'
    return [
      place,
      '<div class="mb-room"><canvas class="mb-scene" aria-hidden="true"></canvas><canvas class="mb-hand" aria-hidden="true"></canvas><div class="mb-controls"></div><div class="mb-head"><b>' +
        W.zones[s.loc][0] +
        ' · ' +
        place +
        '</b>　' +
        clock(s) +
        '　' +
        weather.sky +
        ' ' +
        weather.temp +
        '℃　' +
        price(s.l.cash) +
        '</div>' +
        (back ? '<button class="mb-away" data-go="mobile:leave">离开</button>' : '') +
        '<output class="mb-say" aria-live="polite"></output></div>',
    ]
  }
  const checked = (s) =>
    s.cabin?.fault
      ? '接口自检失败'
      : !Moisture.canCharge(s)
        ? '触点有水滴'
        : W.power(s).locked
          ? '低温限电'
          : '接口正常'
  function talk(s) {
    const p = s.mobileShift
    const cell = p.plan === 'cell',
      boost = p.plan === 'boost'
    const id = Mobile.unit(s)
    if (Mobile.service(p)) {
      switch (p.phase) {
        case 'intake':
          return Charging.connected(s)
            ? '小容　手机还连着共享宝。拔下线，租时照走。'
            : '小容　手机放白框里，先量一下。检测不收钱。'
        case 'bench':
          return '小容　你的圆口机是吧？帮我把表上的线接过来。'
        case 'read':
          if (s.cabin?.fault)
            return cell
              ? '小容　换电芯修不好坏口。工单要改吗？'
              : '小容　口子短路，先断电。¥28 清理、校正和复测。'
          if (!Moisture.canCharge(s)) return '小容　水滴灯还亮着。换电芯也得把接口晾干。'
          if (W.power(s).locked) return '小容　低温压着电量。捂捂再测也行，不急着签。'
          return W.power(s).health > 95
            ? '小容　这块还挺新。白跑一趟也比白花钱好。'
            : '小容　这是带回收的价。要换的话，红笔签在下边。'
        case 'open':
          return cell
            ? '小容　白边这一块是旧电芯。帮我送进回收口。'
            : '小容　这片沾了盐霜。把旧防尘贴放进废料口。'
        case 'fit':
          return '小容　看看金触点的位置，帮我把' + (cell ? '五千的' : '圆口的') + '递到机背上。'
        case 'verify':
          return '小容　再接一次表。先看读数，合盖后我给你打回单。'
        case 'done':
          return s.phoneOff
            ? '小容　还按你来时的样子关着机。回单夹好了。'
            : !Moisture.canCharge(s)
              ? '小容　水滴灯还亮着，别忘了晾干。'
              : '小容　回单别扔。下次来，记得把碎屏膜揭了。'
      }
    }
    switch (p.phase) {
      case 'rack':
        return '取件口　对上 ' + id + ' 号，往下抽。' + (Purse.canBoost(s) ? '没纸币可选插卡。' : '')
      case 'wire':
        return '手套碰到两个线头。手机底下留着一个圆口。'
      case 'offer': {
        const q = Mobile.quote(s)
        if (q.issue) return q.issue
        if (boost) return '插卡后扣 ¥3。短线最多补 45 mAh，提前拔线不退费。'
        if (!Purse.chargeable(s) && Purse.notes(s) < q.fee * 100)
          return Purse.canBoost(s) ? '屏没亮，纸币也不够。扳到插卡档试试。' : '屏没亮，纸币不够。先收好手机。'
        return p.plan === 'take'
          ? '交押金后弹出。拔线不停表，¥60 封顶。'
          : '付费后通电。含取还，提前拔线不退差额。'
      }
      case 'timing':
        return '把橙色拨片推到要拔线的时刻。推到底用完这一段。'
      case 'reel':
        return '线还连着。捏住手机下边的插头，收进充电宝。'
      case 'guide':
        return '还 ' + id + ' 号。箭头朝上推进空槽，先别松手。'
      case 'seat':
        return '还差一截。往上按到底，等这格灯转绿。'
      case 'done':
        return p.plan === 'return'
          ? '咔哒。' + id + ' 号绿灯亮了，取走退押联。'
          : p.plan === 'take'
            ? '夹好租借联。充电线和小票上的尾号一样。'
            : !Moisture.canCharge(s)
              ? '水滴灯亮了，接口已断开。'
              : s.phoneOff
                ? '还关着机。取好小票，回去长按侧键。'
                : !W.power(s).usable
                  ? '屏幕没亮，机身冰凉。收好小票，试试内袋。'
                  : '小票从缝里卷出来，边上还有一点热。'
    }
  }
  function select(s, a, b) {
    if (a === 'look') {
      const p = s.mobileShift
      const detail = {
        phone: phone(s) + ' · ' + checked(s) + (s.phoneOff ? '。关机不能亮码。' : '。'),
        rack: '白箭头下是空槽。红胶条封住的那一格卡着弹片。',
        bank:
          '机身尾号 ' +
          Mobile.unit(s) +
          '。' +
          (p.phase === 'guide' ? '对准有白箭头的空槽。' : '线头藏在侧边的缺口里。'),
        pen: '笔帽底下咬掉一圈漆，贴了张“请别叼着走”。',
        shop: [
          '小容　没见过充电快的？他们把表拨快了。',
          '小容　这灯我爸修了三回。我用它修过两百台。',
          '小容　上回有人说没电。借他的线一量，里头是空的。',
        ][W.day(s) % 3],
        tray: '台面上有一道磨白的手机印。',
      }
      message = detail[b] || talk(s)
    }
  }
  function after(old, s, args) {
    message = ''
    motion = args[1]
  }
  function enter() {
    message = ''
    motion = ''
  }
  function error(text) {
    const box = document.querySelector('.mb-say')
    if (!box) return false
    message = text
    box.textContent = text
    box.classList.add('mb-error')
    if (!document.body.classList.contains('still'))
      box.animate([{ translate: '-4px' }, { translate: '3px' }, { translate: '0' }], { duration: 170 })
    return true
  }
  function layout(root, s) {
    const p = s.mobileShift
    const shop = Mobile.service(p)
    const portrait = root.offsetHeight > root.offsetWidth * 1.1
    const px = Math.max(1, round(Math.min(root.offsetWidth / 520, root.offsetHeight / 295)))
    const w = round(root.offsetWidth / px),
      h = round(root.offsetHeight / px)
    const short = h * px < 425
    const big = document.body.classList.contains('large')
    const textSize = Math.min(
      Math.max(14, Math.min(root.offsetWidth / 68, root.offsetHeight / 40)) * (big ? 1.14 : 1),
      big ? 27 : 23
    )
    const v = CampPixel.create(root.querySelector('.mb-scene'), 612 + s.loc, w, h)
    const overlay = root.querySelector('.mb-controls')
    const hand = CampPixel.create(root.querySelector('.mb-hand'), 612, w, h)
    const fx = { hand, px, w, h }
    let html = ''
    const split = round(h * (shop ? (portrait ? 0.415 : 0.49) : portrait ? 0.567 : 0.555))
    const cc = (x, y, bw, bh) => [x - bw / 2, y - bh / 2, bw, bh]
    const style = ([x, y, bw, bh]) =>
      'left:' +
      (x / w) * 100 +
      '%;top:' +
      (y / h) * 100 +
      '%;width:' +
      (bw / w) * 100 +
      '%;height:' +
      (bh / h) * 100 +
      '%;'
    function txt(x, y, bw, bh, label, col = cream, cls = '', n = 1) {
      if (!label) return
      const scale = Math.min(
        n * textSize,
        bh * px * 0.92,
        (bw * px) / [...String(label)].reduce((a, c) => a + (c.charCodeAt(0) < 128 ? 0.54 : 1), 0)
      )
      html +=
        '<span aria-hidden="true" class="mb-text ' +
        cls +
        '" style="' +
        style(cc(x, y, bw, bh)) +
        'color:' +
        col +
        ';font-size:' +
        scale +
        'px">' +
        label +
        '</span>'
    }
    function hit(id, go, title, rect, drag = '', target = '') {
      html +=
        '<button class="mb-hit" aria-label="' +
        title +
        '" data-id="' +
        id +
        '" data-go="' +
        (go.startsWith('@') ? 'mobileview:look:' + go.slice(1) : 'mobile:' + go) +
        '" data-drag="' +
        drag +
        '" data-target="' +
        target +
        '" style="' +
        style(rect) +
        '"></button>'
    }
    function tag(x, y, bw, text, col = cream) {
      txt(x, y, bw, Math.max(15, 20 / px), text, col, 'mb-tag', 0.94)
    }
    function lines(rect, rows, pad = 6) {
      const [x, y, bw, bh] = rect
      const size = (bh - pad * 2) / rows.length
      for (const [i, r] of rows.entries())
        txt(x + bw / 2, y + pad + size * (i + 0.5), bw - 14, size, r[0], r[1] || cream, r[2] || '', r[3] || 1)
    }
    function telephone(x, y, hh, st = '', go = '@phone', drag = '', target = '') {
      const ww = hh * 0.58,
        wet = !Moisture.canCharge(s)
      const status = st || (wet ? 'wet' : W.power(s).usable ? 'on' : 'off')
      A.phone(v, x, y, ww, hh, status, W.power(s).percent)
      if (!st)
        txt(x, y - hh * 0.137, ww * 0.67, hh * 0.2, phone(s), W.power(s).usable ? cream : '#b2bdd5', '', 1.16)
      hit(
        'phone',
        go,
        go === 'hand' ? '递交手机' : go === 'leave' ? '取机离开' : '手机 · ' + phone(s),
        cc(x, y, ww, hh),
        drag,
        target
      )
      return { x, y: y + hh * 0.46 }
    }
    function warmer(x, y, ww, hh) {
      A.item(v, x, y, ww, hh, 'pocket')
      tag(x, y + hh * 0.4, ww + 20, '捂 20 分', amber)
      hit('warm', 'warm', '内袋捂热 20 分钟', cc(x, y, ww + 8, hh + 8))
    }
    function connector(i, x, y, hh, tip, command) {
      const ww = hh * 0.67
      A.tip(v, x, y, ww, hh, tip)
      const label = tip === '断线' ? '红胶带' : tip
      tag(
        x,
        y + hh * 0.5 + (short ? 8 : 10),
        Math.max(ww * 1.65, short ? 54 : 38),
        label,
        tip === '断线' ? amber : cream
      )
      hit(
        'lead' + i,
        command + ':' + i,
        label + ' · 接手机',
        cc(x, y + 5, Math.max(42 / px, ww + 10), hh + 20),
        'wire',
        'phone'
      )
    }
    function slip(x, y, ww, hh, rows, go, caption, drag = '', target = '') {
      const sx = x - ww / 2,
        sy = y - hh / 2
      A.paper(v, sx, sy, ww, hh)
      lines(
        [sx + 3, sy + 3, ww - 6, hh * 0.72],
        rows.map((r, i) => [r, i === 0 ? red : ink, '', i === 0 ? 1.12 : 0.96]),
        1
      )
      v.rect(sx + ww * 0.14, sy + hh * 0.76, ww * 0.72, hh * 0.17, '#9f3a2e')
      txt(x, sy + hh * 0.845, ww * 0.67, hh * 0.17, caption, cream)
      hit('slip', go, caption, cc(x, y, ww, hh), drag, target)
    }
    const floor = h - (portrait ? (big ? 64 : 53) : short ? 39 : Math.max(25, 31 / px))
    const span = floor - split - 8,
      center = (floor + split + 8) / 2
    const bundle = {
      s,
      p,
      v,
      w,
      h,
      cc,
      fx,
      txt,
      hit,
      lines,
      split,
      portrait,
      short,
      tag,
      telephone,
      warmer,
      connector,
      slip,
      span,
      center,
      floor,
    }
    if (shop) bench(bundle)
    else station(bundle)
    overlay.innerHTML = html
    root.querySelector('.mb-say').textContent = message || talk(s)
    root.style.setProperty('--mb-size', textSize + 'px')
    return fx
  }
  function bench(b) {
    const {
      s,
      p,
      v,
      w,
      cc,
      txt,
      hit,
      lines,
      split,
      portrait,
      tag,
      telephone,
      warmer,
      connector,
      slip,
      span,
      center,
    } = b
    const f = Mobile.fixture(s)
    const phase = p.phase,
      cell = p.plan === 'cell',
      intake = phase === 'intake',
      opened = phase === 'open',
      fit = phase === 'fit',
      done = phase === 'done'
    const test = ['bench', 'verify'].includes(phase)
    const read = phase === 'read'
    const screen = [
      round(w * (portrait ? 0.015 : 0.039)),
      round(split * (portrait ? 0.38 : 0.34)),
      round(w * (portrait ? 0.455 : 0.303)),
      round(split * (portrait ? 0.59 : 0.63)),
    ]
    A.shop(v, s, split, screen, portrait)
    const m = screen
    const monitorRect = [m[0] + 9, m[1] + 9, m[2] - 20, m[3] - (m[3] > 82 ? 37 : 24)]
    const check = W.power(s)
    const capacity = round(check.capacity) + ' mAh'
    const title = cell ? '换电芯' : '修接口'
    const bill = p.bill && Mobile.entry(s)
    const testLine = leadStatus(s)
    const info =
      intake || phase === 'bench'
        ? [
            ['新湾数码', mint, '', 1.33],
            ['09:00 – 20:00', amber],
            ['检测免单', ice],
          ]
        : done
          ? [['验机回执', mint], [capacity], [checked(s), amber]]
          : read
            ? [[testLine, mint], ['满充 ' + capacity], ['机温 ' + W.phoneTemp(s) + '℃', amber]]
            : [[title + ' · 工单', mint], [cell ? '5000 mAh' : '圆口触点'], ['缺口朝' + f.side, amber]]
    lines(monitorRect, info, 2)
    hit('clerk', '@shop', '跟小容打招呼', cc(w * (portrait ? 0.715 : 0.61), split * 0.58, w * 0.21, split * 0.8))
    if (!portrait)
      lines(
        [w * 0.772, split * 0.33, w * 0.212, split * 0.34],
        [
          ['新 湾 数 码', cream, '', 1.36],
          ['09:00 — 20:00', amber],
        ],
        5
      )
    const focusX = portrait ? w * 0.48 : w * 0.49
    const phoneH = Math.min(span * 0.84, w * (portrait ? 0.41 : 0.207))
    const phoneY = center - (test ? span * 0.055 : 0)
    const st = opened || fit || phase === 'verify' ? phase : ''
    const x = focusX
    const y = phoneY
    const bw = phoneH * 0.328,
      bh = phoneH * 0.49
    if (intake) {
      const at = w * (portrait ? 0.213 : 0.235)
      const r = cc(x, y, phoneH * 0.66, phoneH * 1.06)
      v.rect(...r, '#1420299c')
      for (let i = 0; i < 2; i++) {
        const sx = r[0] + i * r[2]
        for (let j = 0; j < 2; j++) {
          const sy = r[1] + j * r[3]
          v.path([sx + (1 - 2 * i) * 12, sy, sx, sy, sx, sy + (1 - 2 * j) * 12], cream, 2)
        }
      }
      txt(x, y - 6, phoneH * 0.6, 25, '接机', cream, '', 1.22)
      txt(x, y + 15, phoneH * 0.6, 16, '圆口 ↑', ice)
      hit('tray', 'hand', '把手机放上接机垫', r)
      const port = telephone(at, y, phoneH, '', 'hand', 'slide', 'tray')
      if (Charging.connected(s)) {
        A.wire(v, at - phoneH * 0.4, center, port.x, port.y, amber, 3, 7)
        tag(at, port.y, 87, '拔线 · 1分', amber)
        hit('unlink', 'unplug', '拔线 1 分钟', cc(at, port.y, 81, 36))
      }
      const rx = w * (portrait ? 0.768 : 0.764)
      const rh = span * (portrait ? 0.44 : 0.62)
      const ry = cold(s) ? center - span * 0.22 : center
      const rw = w * (portrait ? 0.273 : 0.232)
      A.paper(v, rx - rw / 2, ry - rh / 2, rw, rh, true)
      lines(
        cc(rx, ry, rw, rh),
        [
          ['换芯 ¥499', red],
          ['90 分钟', ink],
          ['修口 ¥28', ink],
        ],
        4
      )
      if (cold(s)) warmer(rx, center + span * 0.229, Math.min(rw, span * 0.43), span * 0.34)
      return
    }
    const port = telephone(x, y, phoneH, st, done ? 'leave' : '@phone')
    if ((opened || fit || phase === 'verify') && (cell || !opened)) {
      if (!fit || !cell) A.cell(v, x, y, bw, bh, f.side, phase === 'verify')
      else tag(x, y, bw + 15, f.side + '缺', amber)
    }
    if (test) {
      const nh = Math.min(span * 0.31, w * 0.093)
      const x0 = portrait ? 0.2 : 0.142,
        step = portrait ? 0.118 : 0.1
      for (let i = 0; i < 3; i++) {
        const tx = w * (x0 + (portrait ? 0 : i * step)),
          ty = center + (portrait ? (i - 1) * span * 0.288 : 0)
        const dy = ty + nh * 0.44
        A.wire(
          v,
          portrait ? tx - 27 : tx - 15,
          portrait ? ty - nh * 0.28 : split + 7,
          tx,
          dy,
          ['#dfaf78', '#6ec4b7', '#c06149'][i],
          3,
          8 + i * 3
        )
        connector(i, tx, ty, nh, f.leads[i], 'probe')
      }
      tag(x, port.y + 7, w * 0.19, '圆口', mint)
      const rx = w * 0.767,
        wr = w * (portrait ? 0.273 : 0.208),
        hr = span * 0.575
      if (phase === 'verify') {
        A.paper(v, rx - wr / 2, center - hr / 2, wr, hr)
        lines(cc(rx, center, wr, hr), [
          ['合盖前', red],
          ['复测接口', ink],
          ['通电签收', ink],
        ])
      } else if (cold(s)) warmer(rx, center, Math.min(wr, span * 0.64), span * 0.5)
      else {
        A.item(v, rx, center, Math.min(wr, span * 0.61), span * 0.45, 'pen')
        hit('pen', '@pen', '看看红笔', cc(rx, center, wr, hr))
      }
      return
    }
    if (opened) {
      const rx = w * 0.775
      A.item(v, rx, center, w * 0.234, Math.min(w * 0.18, span * 0.79), 'bin')
      tag(rx, center + Math.min(w * 0.054, span * 0.19), w * 0.18, cell ? '回收' : '废料', amber)
      const oh = cell ? bh : bh * 0.59
      A.cell(v, x, y, bw, oh, f.side, false, !cell)
      tag(x, y + oh * 0.26, bw + 8, cell ? '旧芯' : '旧贴')
      hit('used', 'recover', '移到回收口', cc(x, y, bw + 8, oh + 6), 'slide', 'bin')
      hit('bin', 'recover', '回收旧件', cc(rx, center, w * 0.23, span * 0.62))
      A.item(v, w * 0.239, center, span * 0.49, span * 0.38, 'pen')
      return
    }
    if (fit) {
      for (const [i, item] of f.pieces.entries()) {
        const cx = w * (portrait ? [0.21, 0.77, 0.77] : [0.188, 0.706, 0.837])[i]
        const cy = center + (portrait ? [0, -0.24, 0.24] : [0, 0, 0])[i] * span
        const ph = Math.min(span * (portrait ? 0.342 : 0.56), w * 0.131)
        A.cell(v, cx, cy, ph * 0.73, ph, item.notch, true, !cell)
        tag(cx, cy + ph * 0.2, w * (portrait ? 0.26 : 0.122), item.size + ' ' + item.notch, cream)
        hit(
          'part' + i,
          'part:' + i,
          item.size + ' ' + item.notch + '触点',
          cc(cx, cy, ph * 0.88, ph * 1.07),
          'slide',
          'phone'
        )
      }
      tag(x, y + phoneH * 0.41, w * 0.207, f.side + '触点', amber)
      return
    }
    if (read) {
      const q = Mobile.quote(s)
      const order = 'order:' + (cell ? 'port' : 'cell')
      const rx = w * 0.765
      const target = 'sign:' + p.plan + '-' + q.fee
      const gh = span * 0.83
      const ww = w * (portrait ? 0.285 : 0.235)
      slip(rx, center, ww, gh, [title, '¥' + q.fee, q.duration + ' 分'], target, '签字付款')
      const penX = w * 0.215,
        penY = center - span * 0.16
      A.item(v, penX, penY, w * 0.154, Math.min(span * 0.39, w * 0.122), 'pen')
      tag(penX, penY + span * 0.186, w * 0.194, '签单', amber)
      hit(
        'pen',
        target,
        '红笔签字 · ' + title + ' ¥' + q.fee,
        cc(penX, penY, w * 0.19, span * 0.43),
        'slide',
        'slip'
      )
      if (s.cabin?.fault || !cell) {
        const box = cc(penX, center + span * 0.31, w * 0.2, span * 0.203)
        A.paper(v, ...box, true)
        txt(penX, box[1] + box[3] / 2, box[2] - 6, box[3] * 0.8, cell ? '改修口' : '改换芯', ink)
        hit('order', order, cell ? '改修接口' : '改换电芯', box)
      } else if (cold(s)) warmer(penX, center + span * 0.295, span * 0.396, span * 0.307)
      return
    }
    if (done) {
      const rx = w * 0.765
      slip(
        rx,
        center,
        w * (portrait ? 0.28 : 0.24),
        span * 0.842,
        [title, paid(bill), clock(s)],
        'leave',
        '收好离店'
      )
      A.item(v, w * 0.216, center, w * 0.19, Math.min(span * 0.62, w * 0.146), 'pocket')
    }
  }
  function leadStatus(s) {
    if (!Moisture.canCharge(s)) return checked(s)
    return s.phoneOff ? '关机 · 正常' : !W.power(s).usable && s.p.charge === 0 ? '电芯已空' : checked(s)
  }
  function stationRows(s, p) {
    const id = Mobile.unit(s)
    const q = Mobile.quote(s, p, p.phase !== 'offer')
    const bill = p.bill && Mobile.entry(s)
    const done = p.phase === 'done'
    if (p.plan === 'return') {
      if (done)
        return [
          ['已归还 ' + id, mint, '', 1.18],
          ['租金 ¥' + (Charging.deposit - bill.amount / 100)],
          ['原路退 ' + price(bill.amount), amber],
        ]
      return [
        ['归还 ' + id + ' 号', mint, '', 1.2],
        ['已计 ¥' + q.fee + ' · 2 分钟'],
        ['退押 ¥' + q.refund, amber],
      ]
    }
    if (['guide', 'seat', 'timing'].includes(p.phase))
      return [
        [p.phase === 'timing' ? '计时器' : '待还 ' + id, mint, '', 1.22],
        ['已付 ' + price(-bill.amount), amber],
        [(p.plan === 'boost' ? '短线 ' : '5W · ') + p.bill.minutes + ' 分钟'],
      ]
    if (done)
      return [
        [p.plan === 'take' ? '借出 ' + id : '收款成功', mint, '', 1.16],
        [paid(bill), cream],
        [p.plan === 'take' ? '每半时 ¥' + Charging.rate(s) : phone(s) + ' · ' + checked(s), amber],
      ]
    if (p.plan === 'boost')
      return [['应急 · 银行卡', mint, '', 1.12], ['¥3 · 15 分钟', amber], ['公用短线 45 mAh']]
    const charge =
      p.plan === 'take'
        ? '押金 ¥60' + (q.extra ? ' + ¥' + q.extra : '')
        : (q.dark ? '最多 ' : '') + '¥' + q.fee + ' · ' + (q.dark ? '≤' : '') + q.duration + ' 分'
    const status = p.phase === 'offer' ? '已接 ' + id : p.phase === 'rack' ? '取 ' + id + ' 号' : '尾号 ' + id
    const last =
      p.plan === 'take'
        ? '¥' + q.rate + '/半时 · ' + q.duration + ' 分'
        : q.delay
          ? '排队 ' + q.delay + ' 分'
          : q.limited
            ? '以宝内余量为限'
            : '免押 · 原地还'
    return [[status + ' · 5W', mint, '', 1.19], [charge, amber, '', 1.09], [last]]
  }
  function station(b) {
    const {
      s,
      p,
      v,
      w,
      h,
      cc,
      fx,
      txt,
      hit,
      lines,
      split,
      portrait,
      short,
      tag,
      telephone,
      warmer,
      connector,
      slip,
      span,
      center,
      floor,
    } = b
    const { phase, plan } = p
    const canDial = !p.bill && !s.borrowedPower && !s.bench && !s.shift
    const rack = phase === 'rack',
      offer = phase === 'offer',
      boost = plan === 'boost',
      done = phase === 'done',
      returning = plan === 'return'
    const id = Mobile.unit(s)
    const roof = round(h * (portrait ? 0.114 : short ? 0.15 : 0.128))
    const area = portrait
      ? [round(0.033 * w), round(h * 0.282), round(w * 0.937), round(h * 0.165)]
      : [
          round(0.111 * w),
          round(h * (short ? 0.235 : 0.213)),
          round(w * 0.478),
          round(h * (short ? 0.247 : 0.276)),
        ]
    const screen = portrait
      ? [round(w * 0.038), roof + 7, round(w * 0.924), round(h * 0.115)]
      : [round(w * 0.614), area[1] - 4, round(w * 0.275), round(h * 0.193)]
    A.cabinet(v, s, roof, split, area, screen, portrait)
    if (!portrait) {
      const titleY = roof + (screen[1] - roof) * 0.34 + 5
      txt(
        w * 0.5,
        titleY,
        w * 0.61,
        (screen[1] - roof) * 0.64,
        '余 电　·　共 享 充 电 柜　　　 24 H',
        cream,
        '',
        1.17
      )
    }
    const rows = stationRows(s, p)
    lines(screen, rows, 6)
    const f = Mobile.fixture(s)
    const q = Mobile.quote(s, p)
    const bill = p.bill && Mobile.entry(s)
    const slots = Mobile.rack(s)
    let slotWidth = area[2] / 6
    for (const [i, slot] of slots.entries()) {
      const rect = [area[0] + slotWidth * i, area[1], slotWidth, area[3]]
      const { kind, number } = slot
      const cx = rect[0] + slotWidth / 2
      const by = area[1] + area[3]
      A.bay(v, rect, kind)
      const empty = kind === 'empty',
        jam = kind === 'jam'
      const half = kind === 'half'
      const title = empty ? '空' : jam ? '检' : String(number)
      const y = rect[1] + rect[3] * (half ? 0.608 : kind === 'out' ? 0.502 : empty ? 0.34 : jam ? 0.505 : 0.392)
      txt(
        cx - slotWidth * 0.017,
        y,
        slotWidth * 0.48,
        rect[3] * 0.132,
        title,
        empty ? ice : jam ? cream : ink,
        '',
        1
      )
      const action = rack ? 'pull:' + i : phase === 'guide' ? 'slot:' + i : half ? 'seat:' + i : '@rack'
      const rectHit = [rect[0] + 1, rect[1], rect[2] - 2, rect[3] * (half ? 1.27 : 1)]
      const drag = half ? 'push' : rack ? 'pull' : ''
      if (rack || phase === 'guide' || half)
        hit(
          'bay' + i,
          action,
          (half ? '推到底' : rack ? '抽出' : '归还到') + ' · ' + (i + 1) + ' 槽 ' + title,
          rectHit,
          drag
        )
      if (half) tag(cx, by + 7, slotWidth + 2, '推 ↑', mint)
      if (kind === 'in') tag(cx, by - 7, slotWidth, '已还', mint)
    }
    const [mx, my, mw, mh] = screen
    const dialRect = portrait
      ? [area[0], area[1] + area[3] + 9, area[2], h * 0.064]
      : [mx, my + mh + 7, mw, split - my - mh - 24]
    if (canDial) {
      const modes = Purse.chargeable(s) ? ['10', '80', '100', 'take'] : ['10', '80', '100', 'take', 'boost']
      const qw = dialRect[2] / modes.length
      for (const [i, key] of modes.entries()) {
        const left = dialRect[0] + qw * i
        const rect = [left + 2, dialRect[1], qw - 4, dialRect[3]]
        const active = key === plan
        A.plate(
          v,
          ...rect,
          active ? '#ffce62' : '#82959b',
          active ? '#df8442' : '#33475e',
          active ? '#fff5b6' : '#bcd6d6'
        )
        v.rect(left + qw * 0.24, rect[1] + 3, qw * 0.5, 2, active ? '#9a3926' : '#293c56')
        txt(left + qw / 2, rect[1] + rect[3] * 0.56, qw - 6, rect[3] - 5, names[key], active ? ink : cream, '', 1)
        hit('mode' + i, 'dial:' + key, '选择' + names[key], rect, 'dial')
      }
    } else if (phase !== 'seat' || !portrait) {
      const msg =
        returning && !done
          ? W.zones[Charging.status(s).zone][0] + ' 借出 ' + W.clock(Charging.status(s).at)
          : done
            ? '请取回单'
            : '通电后拔线不退差额'
      txt(dialRect[0] + dialRect[2] / 2, dialRect[1] + dialRect[3] / 2, dialRect[2], dialRect[3], msg, cream)
    }
    const phoneH = Math.min(w * (portrait ? 0.285 : 0.165), span * 0.79)
    const phoneX = w * (portrait ? 0.525 : 0.508)
    const top = center - (portrait ? span * 0.06 : 0)
    const py = phase === 'timing' ? center - span * 0.19 : top
    const phoneSize = phase === 'timing' ? phoneH * 0.66 : phoneH
    const port = telephone(phoneX, py, phoneSize)
    const bx = w * (portrait ? 0.162 : 0.23),
      by = phase === 'timing' ? py : top
    const bh = phase === 'timing' ? phoneH * 0.47 : phoneH * 0.775
    const bw = bh * 0.63
    if (done) {
      const rx = w * (portrait ? 0.803 : 0.746)
      const ww = w * (portrait ? 0.308 : 0.248)
      const msg = returning ? '退 ' + price(bill.amount) : paid(bill)
      const last = returning
        ? method[bill.channel] + ' · ' + clock(s)
        : plan === 'take'
          ? '每半时 ¥' + Charging.rate(s)
          : p.bill.minutes + ' 分钟'
      slip(rx, center, ww, span * 0.862, [boost ? '应急线' : '尾号 ' + id, msg, last], 'leave', '取单离开')
      if (plan === 'take') {
        if (Charging.connected(s)) A.wire(v, bx, by + bh * 0.427, port.x, port.y, '#d2ad64', 4, span * 0.117)
        A.bank(v, bx, by, bw, bh)
        txt(bx, by - bh * 0.14, bw * 0.52, bh * 0.133, id, ink)
        hit('bank', '@bank', '充电宝尾号 ' + id, cc(bx, by, bw, bh))
      } else A.item(v, bx, by, Math.min(w * 0.213, span * 0.6), Math.min(w * 0.17, span * 0.51), 'pocket')
      return
    }
    if (rack || phase === 'seat') {
      const pad = cc(bx, by, Math.min(w * 0.24, bw * 1.4), bh * 1.09)
      A.mat(v, ...pad)
      txt(bx, by, pad[2] - 8, 24, phase === 'seat' ? '取回 ↓' : id, ice, '', 1.31)
      hit('bank', phase === 'seat' ? 'back' : '@tray', phase === 'seat' ? '从槽口抽回' : '取件垫', pad)
    }
    const connectorTime = phase === 'timing'
    const plugged = offer || connectorTime || phase === 'reel'
    if (plugged) {
      A.wire(
        v,
        bx + 3,
        by + bh * 0.353,
        port.x,
        port.y + 7,
        '#e9b66a',
        portrait ? 3 : 4,
        Math.max(6, span * 0.098)
      )
      A.tip(v, port.x, port.y + 6, 12, 17, '圆口')
      if (phase === 'reel') {
        tag(port.x, port.y + 11, 70, '收线 ←', amber)
        hit('reel', 'reel', '把插头收到宝里', cc(port.x, port.y, 56, 42), 'unwire', 'bank')
      }
    }
    if (!rack && phase !== 'seat') {
      const level = returning ? Math.ceil((Charging.status(s).left / Charging.capacity) * 4) : 4
      if (boost) {
        A.plate(v, bx - bw * 0.6, by - bh * 0.34, bw * 1.2, bh * 0.68, '#738896', '#37495f')
        v.rect(bx - bw * 0.34, by - 3, bw * 0.68, 6, '#1f1830')
        txt(bx, by - bh * 0.183, bw, 17, '应急', cream)
        A.bulb(v, bx - 4, by + bh * 0.153, plugged ? mint : amber, 8)
      } else {
        A.bank(v, bx, by, bw, bh, level)
        txt(bx, by - bh * 0.14, bw * 0.52, bh * 0.133, id, ink)
        hit('bank', '@bank', '尾号 ' + id, cc(bx, by, bw, bh), phase === 'guide' ? 'bank' : '')
        if (phase === 'guide') tag(bx, by + bh * 0.584, w * 0.215, '还 ↑', mint)
      }
    }
    const rx = w * (portrait ? 0.795 : 0.764)
    if (phase === 'wire') {
      const wide = portrait ? w * 0.128 : w * 0.091
      const nh = Math.min(wide * 0.88, span * 0.386)
      for (let i = 0; i < 2; i++) {
        const tx = rx + (i - 0.5) * wide,
          ty = center - span * 0.086
        A.wire(v, bx, by + bh * 0.388, tx, ty + nh * 0.4, i ? '#be6447' : '#a7bbaf', 3, span * (0.29 + i * 0.076))
        connector(i, tx, ty, nh, f.leads[i], 'wire')
      }
      tag(port.x, port.y + 10, 66, '圆口', mint)
    } else if (offer) {
      const card = boost,
        required = q.fee * 100
      const type = card ? 'card' : Purse.paperPart(s, required) >= required ? 'cash' : 'code'
      const name = card ? '插卡' : type === 'cash' ? '现金' : Purse.paperPart(s, required) > 0 ? '合付' : '扫码'
      const ww = Math.min(w * 0.229, span * 0.57)
      const hh = ww * 0.78
      A.item(v, rx, center, ww, hh, type)
      tag(rx, center + hh * 0.51, w * 0.283, name + ' ¥' + q.fee, amber)
      hit('pay', 'pay:' + q.fee, name + ' ¥' + q.fee, cc(rx, center + 5, ww + 10, hh + 15), 'slide', 'reader')
      hit('reader', 'pay:' + q.fee, '收款口 ¥' + q.fee, screen)
    } else if (connectorTime) {
      const rect = cc(w * 0.5, floor - span * 0.189, w * 0.667, span * 0.292)
      const [left, y, ww, hh] = rect
      const n = p.bill.minutes
      A.plate(v, ...rect, '#67757d', '#324457', ice)
      const end = left + ww - 18
      v.rect(left + 7, y + hh * 0.29, ww - 14, 7, '#0c1022')
      for (let i = 0; i <= 30; i++)
        v.rect(left + 18 + ((ww - 36) * i) / 30, y + hh * 0.53, 1, i % 5 ? 2 : 5, cream)
      A.plate(v, left + 4, y - 2, 26, hh * 0.912, '#ffb257', '#c4472d', cream)
      for (let i = 0; i < 3; i++) v.rect(left + 11 + i * 5, y + 3, 2, hh * 0.61, '#843223')
      txt(rx, py, w * 0.238, span * 0.19, n + ' 分', amber, 'mb-counter', 1.26)
      tag(end, y + hh * 0.48, 52, '到时', cream)
      hit('stop', 'stop:' + n, '推到 ' + n + ' 分钟拔线', rect, 'meter')
      fx.minutes = n
      fx.track = rect
    } else if (rack && cold(s))
      warmer(rx, center, Math.min(w * 0.183, span * 0.583), Math.min(w * 0.152, span * 0.481))
    else {
      const ww = Math.min(w * 0.245, span * 1.26),
        hh = span * 0.567
      A.paper(v, rx - ww / 2, center - hh / 2, ww, hh, true)
      const extra = returning ? '退 ¥' + q.refund : '每半时 ¥' + Charging.rate(s)
      const note = returning ? '还 ' + id : '起步一档'
      lines(
        cc(rx, center, ww, hh),
        [
          [note, ink],
          [extra, red],
          ['押金 ¥60', ink],
        ],
        4
      )
    }
  }
  function pause() {
    release?.()
    release = null
  }
  function mount(_same, still, _clock, play) {
    pause()
    const root = document.querySelector('.mb-room')
    if (!root) return
    const s = current
    const signal = new AbortController()
    const listen = (el, key, fn, capture = false) =>
      el.addEventListener(key, fn, { signal: signal.signal, capture })
    const bg = root.querySelector('.mb-scene')
    const overlay = root.querySelector('.mb-controls')
    let fx,
      drag,
      cancelled = false,
      x = 0,
      y = 0
    const stop = () => {
      if (!drag) return
      drag.el.classList.remove('mb-picked')
      drag = null
      root.querySelector('.mb-target')?.classList.remove('mb-target')
      fx.hand.ctx.clearRect(0, 0, fx.w, fx.h)
      if (fx.minutes) root.querySelector('.mb-counter').textContent = fx.minutes + ' 分'
    }
    const paint = () => {
      if (!root.isConnected) return
      stop()
      const focused = overlay.contains(document.activeElement) ? document.activeElement.dataset.id : ''
      fx = layout(root, s)
      if (focused) overlay.querySelector('[data-id="' + focused + '"]')?.focus({ preventScroll: true })
      if (!still && motion) {
        const id = {
          pull: 'bank',
          hand: 'phone',
          pay: 'slip',
          seat: 'slip',
          probe: 'slip',
          recover: 'part0',
          part: 'phone',
        }[motion]
        const target = overlay.querySelector('[data-id="' + id + '"]')
        if (target)
          target.animate([{ boxShadow: 'inset 0 0 17px #ffdc94a1' }, { boxShadow: 'none' }], { duration: 390 })
      }
      motion = ''
    }
    function move(e) {
      if (!drag || drag.pointer !== e.pointerId) return
      const { rect, el, type, point } = drag
      const { w, h, hand } = fx
      const dx = e.clientX - point[0],
        dy = e.clientY - point[1]
      if (!drag.moved && Math.hypot(dx, dy) < 5) return
      e.preventDefault()
      drag.moved = true
      el.classList.add('mb-picked')
      const box = root.getBoundingClientRect()
      const scale = w / box.width
      x = round((e.clientX - box.left) * scale)
      y = round(((e.clientY - box.top) * h) / box.height)
      hand.ctx.clearRect(0, 0, w, h)
      let next = null
      let dest = null
      const inside = x >= 0 && x < w && y >= 0 && y < h
      const candidates =
        type === 'bank'
          ? '[data-id^="bay"]'
          : type === 'dial'
            ? '[data-id^="mode"]'
            : '[data-id="' + el.dataset.target + '"]'
      if (inside && type === 'meter') {
        const [lx, ly, ww, hh] = fx.track
        const rate = Math.max(0, Math.min(1, (x - lx - 18) / (ww - 36)))
        const minutes = round(fx.minutes * rate)
        const thumb = lx + 18 + rate * (ww - 36)
        hand.rect(lx + 7, ly + hh * 0.29, thumb - lx - 7, 6, mint)
        A.plate(hand, thumb - 14, ly - 4, 28, hh + 1, '#ffb257', '#c4472d', cream)
        for (let i = 0; i < 3; i++) hand.rect(thumb - 6 + i * 5, ly + 3, 2, hh * 0.61, '#843223')
        root.querySelector('.mb-counter').textContent = minutes + ' 分'
        if (Math.abs(y - ly - hh / 2) < hh * 0.94 && x >= lx - 8 && x <= lx + ww + 8)
          next = 'mobile:stop:' + minutes
      } else if (inside && ['push', 'pull'].includes(type)) {
        const sign = type === 'push' ? -1 : 1
        const delta = (dy * sign) / rect.height
        if (delta > 0.215 && Math.abs(dx) < rect.width * 0.88) next = el.dataset.go
        if (type === 'push' && delta < -0.25) next = 'mobile:back'
        const offset = Math.min(0.34, Math.max(-0.165, delta)) * rect.height * sign
        const a = (rect.x - box.x) * scale,
          b = (rect.y - box.y) * scale,
          c = rect.width * scale,
          d = rect.height * scale
        hand.rect(a, b, c, d, '#0d1631cc')
        hand.ctx.drawImage(bg, a, b, c, d, round(a), round(b + offset * scale), round(c), round(d))
      } else if (inside) {
        let distance = Infinity
        for (const node of overlay.querySelectorAll(candidates)) {
          const r = node.getBoundingClientRect()
          const dx = Math.max(0, r.left - e.clientX, e.clientX - r.right)
          const dy = Math.max(0, r.top - e.clientY, e.clientY - r.bottom)
          const d = Math.hypot(dx, dy)
          if (d < Math.min(distance, 20)) {
            dest = node
            distance = d
          }
        }
        if (dest) next = type === 'bank' || type === 'dial' ? dest.dataset.go : el.dataset.go
        if (type !== 'dial') {
          const cx = round((rect.left + rect.width / 2 - box.left) * scale),
            cy = round((rect.top + rect.height / 2 - box.top) * scale)
          const width = round(rect.width * scale),
            height = round(rect.height * scale)
          if (type === 'wire' || type === 'unwire') A.wire(hand, cx, cy + height * 0.17, x, y, amber, 3, 10)
          hand.rect(x - width / 2 + 3, y - height / 2 + 5, width, height, '#070f227a')
          if (type === 'wire' || type === 'unwire')
            A.tip(hand, x, y, Math.max(14, width * 0.65), height * 0.67, '圆口')
          else
            hand.ctx.drawImage(
              bg,
              cx - width / 2,
              cy - height / 2,
              width,
              height,
              round(x - width / 2),
              round(y - height / 2),
              width,
              height
            )
        }
      }
      root.querySelector('.mb-target')?.classList.remove('mb-target')
      dest?.classList.add('mb-target')
      drag.next = next
    }
    listen(overlay, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button || drag) return
      cancelled = false
      const el = e.target.closest('[data-drag]')
      const type = el?.dataset.drag
      if (!type) return
      drag = {
        type,
        el,
        pointer: e.pointerId,
        moved: false,
        rect: el.getBoundingClientRect(),
        point: [e.clientX, e.clientY],
      }
      el.setPointerCapture(e.pointerId)
    })
    listen(overlay, 'pointermove', move)
    listen(overlay, 'pointerup', (e) => {
      if (!drag || drag.pointer !== e.pointerId) return
      move(e)
      const { next, moved, type } = drag
      stop()
      if (!moved) return
      e.preventDefault()
      cancelled = true
      if (next) play(next)
      else
        error(
          type === 'push'
            ? '半路松手了，弹簧又顶了回来。'
            : type === 'pull'
              ? '抽一半滑了回去。'
              : '手一松，又落回原处。'
        )
    })
    listen(
      overlay,
      'click',
      (e) => {
        if (cancelled && e.detail) {
          e.preventDefault()
          e.stopPropagation()
        }
        cancelled = false
      },
      true
    )
    const cancel = () => {
      if (drag) {
        cancelled = true
        stop()
      }
    }
    listen(overlay, 'pointercancel', cancel)
    listen(overlay, 'lostpointercapture', cancel)
    listen(window, 'blur', cancel)
    listen(window, 'pagehide', cancel)
    listen(document, 'freeze', cancel)
    listen(document, 'visibilitychange', cancel)
    listen(overlay, 'keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
      const el = e.target.closest('.mb-hit')
      if (!el) return
      const group = [...overlay.querySelectorAll('.mb-hit')]
      e.preventDefault()
      const sign = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1
      if (el.dataset.id === 'stop') {
        const n = fx.minutes
        const current = Number(el.dataset.go.split(':')[2])
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? n : Math.max(0, Math.min(n, current + sign))
        el.dataset.go = 'mobile:stop:' + next
        el.setAttribute('aria-label', next + ' 分钟拔线')
        root.querySelector('.mb-counter').textContent = next + ' 分'
        return
      }
      const i =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? group.length - 1
            : (group.indexOf(el) + sign + group.length) % group.length
      group[i].focus({ preventScroll: true })
    })
    listen(window, 'resize', paint)
    const img = CampPixel.image(s.loc)
    if (!img.naturalWidth) listen(img, 'load', paint)
    release = () => {
      cancel()
      signal.abort()
    }
    paint()
  }
  globalThis.MobileRoom = Object.freeze({ enter, after, select, view, mount, pause, reject: error })
})()

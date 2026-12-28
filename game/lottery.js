;(() => {
  'use strict'
  const zone = 4,
    site = 3,
    duration = 9
  const prizes = [0, 5, 10, 50, 100, 200, 500]
  const weights = { 10: [5960, 1300, 1900, 700, 100, 35, 5], 20: [4858, 1600, 1600, 1600, 260, 70, 12] }
  const mean = { 10: 8, 20: 15 }
  const serial = (n) => '东 04 · ' + String(n).padStart(5, '0')
  const costLabel = (n) => '旧市票款 · ' + serial(n)
  const paidLabel = (n) => '旧市兑付 · ' + serial(n)
  const name = (cost) => (cost === 10 ? '前程似锦' : '一步登天')
  const integer = Number.isSafeInteger
  function payout(cost, leaf) {
    if (!integer(leaf) || leaf < 0 || leaf >= 10000 || ![10, 20].includes(cost)) throw Error('票样不在本册。')
    for (const [i, count] of weights[cost].entries()) {
      if (leaf < count) return prizes[i]
      leaf -= count
    }
    throw Error('印数不符。')
  }
  let cached
  function print(s, n, cost) {
    if (!cached || cached.seed !== s.seed) {
      const leaves = Array.from({ length: 10000 }, (_, i) => i)
      for (let i = leaves.length - 1; i > 0; i--) {
        const j = W.seedAt(s.seed, 6320000 + i, 'lottery.book') % (i + 1)
        const swap = leaves[j]
        leaves[j] = leaves[i]
        leaves[i] = swap
      }
      cached = { seed: s.seed, leaves }
    }
    const paid = payout(cost, cached.leaves[n - 1])
    return { n, cost, paid, net: paid - cost }
  }
  function available(s) {
    if (s.mode !== 'city' || s.loc !== zone) return '在东站广场，旧货市场旁。'
    if (s.journey || s.loaded || s.vendor?.shift || s.cooking || s.shift || s.bench) return '要先忙完手上的事。'
    const now = W.minute(s)
    if (now < 540 || now + duration > 1140 || s.t + duration * 60 > W.end)
      return '09:00–19:00 开窗，18:51 停止取票。'
    return ''
  }
  function act(s, a, api) {
    const { pay, assert, advance, note } = api
    assert(['10', '20', 10, 20].includes(a), '窗口只撕一张。')
    const reason = available(s)
    assert(!reason, reason)
    const rows = s.lottery?.tickets || ''
    const q = print(s, rows.length + 1, +a)
    pay(s, costLabel(q.n), q.cost)
    if (q.paid) pay(s, paidLabel(q.n), -q.paid)
    s.lottery = { tickets: rows + q.cost / 10, at: s.t }
    advance(s, duration)
    note(
      s,
      serial(q.n) + ' · ' + name(q.cost),
      '票款 ¥' + q.cost + '，柜台兑付 ¥' + q.paid + '。' + balance(q.net)
    )
    return true
  }
  const balance = (v) => (v === 0 ? '收支相抵' : (v > 0 ? '净收 ' : '净支 ') + '¥' + Math.abs(v))
  function valid(s) {
    const p = s.lottery
    if (p === undefined) return !s.l?.entries?.some((row) => /^旧市(?:票款|兑付) · /.test(row.label))
    if (
      !p ||
      typeof p.tickets !== 'string' ||
      !/^[12]{1,6600}$/.test(p.tickets) ||
      !integer(p.at) ||
      p.at < 0 ||
      p.at > s.t
    )
      return false
    let i = 0,
      owed = 0,
      last = -duration * 60
    if (!Array.isArray(s.l?.entries)) return false
    for (const row of s.l.entries) {
      if (typeof row?.label !== 'string') return false
      if (row.label.startsWith('旧市票款 · ')) {
        if (owed || i >= p.tickets.length || row.at - last < duration * 60) return false
        const min = (row.at % 86400) / 60
        if (min < 540 || min + duration > 1140) return false
        last = row.at
        const cost = Number(p.tickets[i++]) * 10
        const q = print(s, i, cost)
        if (row.label !== costLabel(i) || row.amount !== -cost * 100 || row.kind !== 'cash') return false
        owed = q.paid
      } else if (row.label.startsWith('旧市兑付 · ')) {
        if (
          !owed ||
          row.label !== paidLabel(i) ||
          row.at !== last ||
          row.kind !== 'cash' ||
          row.amount !== owed * 100
        )
          return false
        owed = 0
      }
    }
    return !owed && last === p.at && i === p.tickets.length
  }
  function link(s, ui) {
    const slot = available(s) || '09–19 时 · 窗外等候 ' + duration + ' 分'
    return ui.act('nav:lottery', '<b>旧市彩票站</b><span>' + slot + '</span>', 'lo-link')
  }
  const rect = (x, y, w, h, c) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  const pieces = (n, make) => Array.from({ length: n }, (_, i) => make(i)).join('')
  function kiosk(open) {
    const ink = '#1b2535',
      warm = open ? '#ffd48b' : '#727b83',
      scarlet = '#a43a34',
      tile = '#d79f79',
      snow = '#ebe3d8'
    const roof =
      rect(2, 8, 67, 49, ink) +
      rect(4, 9, 63, 45, scarlet) +
      rect(0, 5, 71, 8, ink) +
      rect(1, 4, 69, 5, '#8daaba') +
      rect(3, 1, 64, 5, snow) +
      rect(8, 0, 24, 2, snow) +
      rect(50, 0, 15, 3, snow) +
      rect(2, 7, 67, 4, '#d66342') +
      rect(8, 11, 54, 1, '#6a2529') +
      pieces(11, (i) => rect(3 + i * 6, 8, 3, 3, tile)) +
      rect(8, 14, 55, 10, '#642a2d') +
      '<text x="35" y="22" text-anchor="middle" style="font:700 8px sans-serif" fill="' +
      warm +
      '">旧市彩票站</text>'
    const desk =
      rect(7, 25, 57, 19, ink) +
      rect(9, 26, 53, 17, '#3e525b') +
      rect(10, 26, 28, 15, '#734c49') +
      pieces(7, (i) => rect(10 + i * 4, 27, 3, 1 + (i % 4) * 2, i % 2 ? tile : warm)) +
      rect(12, 35, 13, 7, ink) +
      rect(13, 36, 11, 4, warm) +
      rect(31, 30, 9, 11, ink) +
      rect(33, 31, 5, 5, tile) +
      rect(31, 29, 8, 3, '#392b2d') +
      rect(34, 33, 1, 1, ink) +
      rect(37, 33, 1, 1, ink) +
      rect(33, 37, 5, 4, '#55767c') +
      rect(42, 27, 17, 13, snow) +
      pieces(4, (i) => rect(44, 29 + i * 3, 11 + (i % 2), 1, i % 2 ? scarlet : ink)) +
      rect(6, 41, 59, 1, '#d59463') +
      rect(4, 43, 63, 2, '#6f3131') +
      rect(10, 45, 11, 8, tile) +
      rect(11, 46, 9, 1, ink) +
      pieces(
        2,
        (i) =>
          rect(24 + i * 20, 46, 17, 5, '#f7dfae') +
          rect(27 + i * 20, 47, 11, 1, scarlet) +
          rect(27 + i * 20, 49, 7, 1, ink)
      ) +
      (open
        ? '<g class="lo-lamp">' +
          rect(10, 26, 50, 1, warm) +
          rect(3, 12, 2, 2, warm) +
          rect(66, 12, 2, 2, warm) +
          '</g>'
        : pieces(6, (i) => rect(8, 25 + i * 3, 55, 2, '#63727c')))
    return (
      '<svg class="lo-kiosk" aria-hidden="true" viewBox="0 0 71 57" shape-rendering="crispEdges">' +
      roof +
      desk +
      '</svg>'
    )
  }
  function sign(s) {
    return (
      '<div class="lo-storefront" aria-hidden="true">' +
      kiosk(W.minute(s) >= 540 && W.minute(s) < 1140) +
      '</div>'
    )
  }
  const barcode = (n) =>
    '<span class="lo-bar" aria-hidden="true">' +
    pieces(29, (i) => '<i style="width:' + (1 + ((n + i * i + 3 * i) % 5)) + 'px"></i>') +
    '</span>'
  function printscape(cost) {
    const c = cost === 10 ? '#883e2b' : '#2a5560',
      h = cost === 10 ? '#ba7251' : '#6c9288'
    const light = cost === 10 ? '#ecb875' : '#b9ccb0',
      snow = '#fff0ce'
    const houses = pieces(20, (i) => {
      const height = 5 + ((i * 7 + 3) % 11)
      return (
        rect(i * 8, 23 - height, 9, height, h) +
        rect(i * 8 + 1, 22 - height, 5, 1, h) +
        rect(i * 8 + 1, 25 - height, 2, 1, snow) +
        rect(i * 8 + 5, 25 - height, 1, 1, light)
      )
    })
    const station =
      rect(3, 12, 46, 17, c) +
      rect(9, 10, 34, 7, c) +
      rect(15, 7, 22, 6, c) +
      rect(19, 4, 14, 6, c) +
      rect(24, 1, 4, 4, c) +
      rect(20, 10, 12, 6, snow) +
      rect(22, 8, 8, 10, snow) +
      rect(25, 9, 1, 5, c) +
      rect(26, 13, 4, 1, c) +
      pieces(8, (i) => rect(7 + i * 5, 21, 3, 8, light) + rect(7 + i * 5, 21, 3, 3, snow))
    const train =
      rect(51, 18, 109, 2, c) +
      rect(53, 9, 78, 8, c) +
      rect(57, 7, 70, 2, c) +
      rect(131, 12, 4, 5, c) +
      rect(135, 14, 6, 3, c) +
      pieces(11, (i) => rect(56 + i * 7, 10, 5, 3, snow)) +
      rect(54, 15, 80, 1, light) +
      pieces(4, (i) => rect(57 + i * 30, 20, 3, 10, c) + rect(54 + i * 30, 20, 9, 2, c))
    const river = rect(0, 26, 160, 4, c) + pieces(15, (i) => rect(i * 11, 27 + (i % 2), 5 + (i % 4), 1, h))
    const bridge =
      rect(0, 21, 160, 2, c) +
      pieces(3, (i) => {
        const x = i * 63 + 15
        return (
          rect(x, 3, 3, 26, c) +
          rect(x + 4, 3, 2, 26, c) +
          rect(x - 2, 6, 10, 1, c) +
          pieces(9, (k) => rect(x + 6 + k * 3, 4 + k * 2, 3, 1, c) + rect(x - 2 - k * 3, 4 + k * 2, 3, 1, c))
        )
      })
    return (
      '<svg class="lo-print" viewBox="0 0 160 30" shape-rendering="crispEdges" aria-hidden="true">' +
      rect(0, 0, 160, 30, light) +
      rect(92, 3, 13, 10, snow) +
      rect(94, 1, 9, 14, snow) +
      houses +
      (cost === 10 ? station + train : bridge) +
      river +
      '</svg>'
    )
  }
  const face = (cost) =>
    '<div class="lo-face"><span>' + name(cost) + '</span><b>¥' + cost + '</b></div>' + printscape(cost)
  function product(cost, ui, disabled) {
    return (
      '<div class="lo-stock lo-' +
      cost +
      '">' +
      face(cost) +
      '<div class="lo-poster"><small>墙上广告</small><s>最高' +
      (cost === 10 ? '1' : '5') +
      '万</s></div>' +
      '<p>平均兑付 ¥' +
      mean[cost] +
      ' · 净支 ¥' +
      (cost - mean[cost]) +
      '</p>' +
      ui.act('scratch:' + cost, '买一张 ¥' + cost, 'lo-buy', disabled ? 'disabled' : '') +
      '</div>'
    )
  }
  function result(q) {
    return (
      '<section class="lo-ticket lo-' +
      q.cost +
      '" data-lo-ticket>' +
      face(q.cost) +
      '<div class="lo-stub">' +
      serial(q.n) +
      barcode(q.n) +
      '</div>' +
      '<div class="lo-field"><b aria-hidden="true">兑付 ¥' +
      q.paid +
      '</b><button type="button" class="lo-foil" aria-label="查看票面，横向刮开或按回车"><canvas width="480" height="144" aria-hidden="true"></canvas><span>刮开或轻点</span></button><i class="lo-debris" aria-hidden="true"></i></div>' +
      '<div class="lo-status" tabindex="-1" role="status"><span>票根已存档</span><span hidden>兑付 ¥' +
      q.paid +
      '　' +
      balance(q.net) +
      '</span><b hidden>已核</b></div></section>'
    )
  }
  function book(s) {
    const tickets = s.lottery?.tickets
    if (!tickets) return ''
    let spent = 0,
      paid = 0
    const rows = []
    for (let i = 0; i < tickets.length; i++) {
      const q = print(s, i + 1, Number(tickets[i]) * 10)
      spent += q.cost
      paid += q.paid
      if (i >= tickets.length - 12) rows.push(q)
    }
    return (
      '<details class="lo-book"><summary>票根簿 · ' +
      tickets.length +
      ' 张</summary><p>合计支出 ¥' +
      spent +
      '，兑付 ¥' +
      paid +
      '。' +
      balance(paid - spent) +
      '。</p>' +
      rows
        .reverse()
        .map((q) => '<div><span>' + serial(q.n) + '</span><b>¥' + q.cost + ' → ¥' + q.paid + '</b></div>')
        .join('') +
      (tickets.length > 12 ? '<p>列出最近十二张。更早的凭证可查钱包。</p>' : '') +
      '</details>'
    )
  }
  let issue = false,
    feedback = null
  function view(s, ui) {
    feedback = ui.feedback
    const reason = available(s)
    const counter =
      '<section class="lo-counter">' +
      kiosk(!reason) +
      '<div><b>东站旧市</b><span>09:00–19:00</span><span>室外排队与验票 ' +
      duration +
      ' 分</span></div></section>'
    const note =
      '<div class="lo-limit"><b>本柜最高兑付 ¥500</b><span>海报大奖不在册。空票不退，长期平均亏损。</span></div>'
    const stock =
      '<div class="lo-samples">' +
      [10, 20].map((cost) => product(cost, ui, reason || s.l.cash < cost * 100)).join('') +
      '</div>'
    const receipts = book(s)
    const tickets = s.lottery?.tickets
    const fresh = issue && tickets && tickets.length === issue
    const last = tickets ? result(print(s, tickets.length, Number(tickets.at(-1)) * 10)) : ''
    const entry = fresh
      ? last
      : last
        ? '<details class="lo-reopen"><summary>重看上一张 · 不再扣款</summary>' + last + '</details>'
        : ''
    const shop = reason
      ? ui.note(reason) + (s.loc !== zone ? ui.travel(zone) : '')
      : s.l.cash < 1000
        ? ui.note('余额不够付票款。')
        : ''
    const menu = fresh ? ui.act('nav:area:' + zone, '回到东站广场', 'lo-exit') : stock
    return (
      '<div class="lo" data-lo-next="' +
      ((tickets?.length || 0) + 1) +
      '">' +
      counter +
      entry +
      note +
      shop +
      menu +
      receipts +
      '</div>'
    )
  }
  globalThis.Lottery = Object.freeze({ act, valid, view, link, payout, zone, site, sign })
  const gestures = new WeakMap()
  const reduced = () =>
    globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches ||
    document.body.classList.contains('still')
  function foil(button) {
    if (gestures.has(button)) return gestures.get(button)
    const cover = button.querySelector('canvas').getContext('2d')
    if (!cover) return null
    const silver = cover.createLinearGradient(0, 0, 480, 90)
    for (const [x, c] of [
      [0, '#a8b2b6'],
      [0.28, '#dce1e1'],
      [0.31, '#bfc9cd'],
      [0.62, '#a4b5be'],
      [0.93, '#e3e6e1'],
      [1, '#b1b7bb'],
    ])
      silver.addColorStop(x, c)
    cover.fillStyle = silver
    cover.fillRect(0, 0, 480, 144)
    for (let y = 0; y < 144; y += 6)
      for (let x = 0; x < 480; x += 6) {
        cover.fillStyle = (x + y) % 4 ? '#43566a38' : '#fffa'
        cover.fillRect(x, y, 2, 2)
      }
    cover.globalCompositeOperation = 'destination-out'
    cover.lineCap = 'round'
    cover.lineJoin = 'round'
    const g = { cover, marked: new Set(), started: 0, travel: 0 }
    gestures.set(button, g)
    return g
  }
  function reveal(button) {
    if (!button.isConnected || button.hidden) return
    const ticket = button.closest('[data-lo-ticket]')
    if (!ticket || ticket.closest('[inert]')) return
    const status = ticket.querySelector('.lo-status')
    const focused = document.activeElement === button
    button.hidden = true
    ticket.classList.add('opened')
    status.children[0].hidden = true
    status.children[1].hidden = false
    status.children[2].hidden = false
    if (focused) {
      status.focus({ preventScroll: true })
      status.scrollIntoView({ block: 'nearest' })
    }
    feedback?.('filter:reveal')
  }
  function scrape(button, g, x, y) {
    const c = g.cover
    const x0 = g.x ?? x,
      y0 = g.y ?? y
    const distance = Math.hypot(x - x0, y - y0)
    c.beginPath()
    c.lineWidth = 73
    c.moveTo(x0, y0)
    c.lineTo(x + 0.1, y + 0.1)
    c.stroke()
    if (!reduced() && g.travel + distance >= (g.next || 0)) {
      g.next = g.travel + distance + 26
      const flake = document.createElement('i')
      const sign = Math.floor(g.travel / 26) % 2 ? 1 : -1
      flake.style.left = Math.min(99, Math.max(0, x / 4.8)) + '%'
      flake.style.top = Math.min(96, Math.max(0, (y + sign * 31) / 1.44)) + '%'
      const tray = button.nextElementSibling
      if (tray.childElementCount >= 16) tray.firstChild.remove()
      tray.append(flake)
      flake.addEventListener('animationend', () => flake.remove(), { once: true })
    }
    for (let i = 0; i <= distance; i += 6) {
      const a = Math.floor((x0 + ((x - x0) * i) / Math.max(distance, 1)) / 24)
      const b = Math.floor((y0 + ((y - y0) * i) / Math.max(distance, 1)) / 24)
      for (let u = a - 1; u <= a + 1; u++)
        for (let v = b - 1; v <= b + 1; v++) if (u >= 0 && u < 20 && v >= 0 && v < 6) g.marked.add(u * 6 + v)
    }
    g.x = x
    g.y = y
    g.travel += distance
    if (g.marked.size >= 52) reveal(button)
  }
  function rub(event, down) {
    const button = event.target.closest?.('.lo-foil')
    if (!button || button.hidden || !event.isPrimary || button.closest('[inert]')) return
    if (down && event.button !== 0) return
    const g = foil(button)
    if (!g || g.started) return
    if (down) {
      g.travel = 0
      g.next = 0
      g.x = g.y = null
      button.setPointerCapture(event.pointerId)
      button.classList.add('scraped')
      feedback?.('filter:scrape')
    } else if (!button.hasPointerCapture(event.pointerId)) return
    const box = button.getBoundingClientRect()
    scrape(button, g, ((event.clientX - box.x) * 480) / box.width, ((event.clientY - box.y) * 144) / box.height)
  }
  function flip(button) {
    if (button.hidden || button.closest('[inert]')) return
    const g = foil(button)
    if (!g || reduced()) return reveal(button)
    if (g.started) return
    if (!button.classList.contains('scraped')) feedback?.('filter:scrape')
    button.classList.add('scraped')
    g.started = performance.now()
    const frame = (now) => {
      if (!button.isConnected || button.hidden || button.closest('[inert]')) return
      const progress = Math.min(1, Math.max(0, (now - g.started) / 350))
      const right = Math.floor(progress * 530)
      g.cover.clearRect(0, 0, right - 24, 144)
      for (let y = 0; y < 144; y += 6) g.cover.clearRect(0, y, Math.max(0, right - (((y + 3) * 13) % 44)), 6)
      if (progress === 1 || reduced()) reveal(button)
      else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', (e) => rub(e, true), true)
    document.addEventListener('pointermove', (e) => rub(e, false), true)
    document.addEventListener(
      'click',
      (e) => {
        const buy = e.target.closest?.('.lo-buy')
        if (buy && !buy.disabled && !buy.closest('[inert]')) {
          issue = Number(buy.closest('.lo').dataset.loNext)
          requestAnimationFrame(() => {
            issue = false
            const target = document.querySelector('.lo-foil')
            if (!target || target.closest('[inert]')) return
            target.focus({ preventScroll: true })
            target.closest('.lo-ticket').scrollIntoView({ block: 'nearest' })
          })
          return
        }
        const button = e.target.closest?.('.lo-foil')
        if (button && (e.detail === 0 || !(gestures.get(button)?.travel > 18))) flip(button)
      },
      true
    )
  }
})()

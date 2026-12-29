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
  const balance = (v) => (v === 0 ? '收支相抵' : (v > 0 ? '净收 ' : '净支 ') + '¥' + Math.abs(v))
  const cost = (slot) => (slot < 3 ? 10 : 20)
  const closed = (s) => W.minute(s) < 540 || W.minute(s) >= 1140
  function blocked(s) {
    if (s.mode !== 'city' || s.loc !== zone) return '在东站广场，旧货市场旁。'
    if (s.journey || s.loaded || s.vendor?.shift || s.cooking || s.shift || s.bench) return '要先忙完手上的事。'
    return ''
  }
  function available(s) {
    if (blocked(s)) return blocked(s)
    if (s.lottery?.open) return '夹着一张没验的票。'
    if (s.lottery?.tickets.length >= 6600) return '本季票册已封存。'
    if (closed(s) || (s.t % W.D) + duration * 60 > 19 * W.H || s.t + duration * 60 > W.end)
      return '09:00–19:00 开窗，18:51 停止取票。'
    return ''
  }
  function code(s, slot, n = (s.lottery?.tickets.length || 0) + 1) {
    return 10 + (((W.seedAt(s.seed, n, 'lottery.punch') % 90) + 17 * slot) % 90)
  }
  function book(s) {
    const tickets = s.lottery?.tickets || ''
    let spent = 0,
      paid = 0
    const rows = []
    for (let i = 0; i < tickets.length; i++) {
      const price = Number(tickets[i]) * 10
      const q =
        i === tickets.length - 1 && s.lottery.open
          ? { n: i + 1, cost: price, paid: null }
          : print(s, i + 1, price)
      spent += price
      paid += q.paid || 0
      if (i >= tickets.length - 12) rows.unshift(q)
    }
    return { rows, count: tickets.length, spent, paid, net: balance(paid - spent) }
  }
  const size = 18
  const blank = () => Array(size * 3).fill(0)
  function readable(mask, cell) {
    let scraped = 0
    for (let y = 4; y < 14; y++) {
      const line = mask[cell * size + y]
      for (let x = 6; x < 26; x++) if (line & (1 << x)) scraped++
    }
    return scraped >= 140
  }
  function numbers(s) {
    const { open: q, tickets } = s.lottery,
      n = tickets.length
    const target = code(s, q.slot, n)
    const hit = print(s, n, cost(q.slot)).paid ? W.seedAt(s.seed, n, 'lottery.track') % 3 : 3
    const offset = W.seedAt(s.seed, n, 'lottery.platform') % 17
    const cells = [0, 1, 2].map((i) =>
      !readable(q.mask, i) ? null : i === hit ? target : 10 + ((target + 5 + offset + i * 21) % 90)
    )
    return { target, cells, ready: cells.every((v) => v !== null) }
  }
  function scrape(mask, tool, points) {
    const rx = tool === 'coin' ? 7 : 3
    const ry = tool === 'coin' ? 4 : 7
    const out = mask.slice()
    let [a, b] = points[0]
    for (const [x, y] of points) {
      const length = Math.max(1, Math.abs(x - a), Math.abs(y - b))
      for (let t = 0; t <= length; t++) {
        const u = Math.round(a + ((x - a) * t) / length)
        const v = Math.round(b + ((y - b) * t) / length)
        for (let j = Math.max(0, v - ry); j <= Math.min(size - 1, v + ry); j++) {
          const dx = Math.round(rx * Math.sqrt(1 - ((j - v) / ry) ** 2))
          for (let i = Math.max(0, u - dx); i <= Math.min(95, u + dx); i++) {
            const k = (i >> 5) * size + j
            out[k] = (out[k] | (1 << (i % 32))) >>> 0
          }
        }
      }
      a = x
      b = y
    }
    return out
  }
  const slotIndex = (v) => integer(v) && v >= 0 && v < 6
  function method(s, price, kind) {
    const amount = price * 100
    const paper = Purse.paperPart({ ...s, tender: kind === 'twenty' ? 'paper' : kind }, amount)
    const digital = amount - paper
    const reason =
      s.l.cash < amount
        ? '随身的钱还差一点，没出票。'
        : kind === 'twenty' && (price !== 10 || Purse.notes(s) < 2000)
          ? '没有二十元的整钞，没出票。'
          : kind === 'mobile' && !Purse.chargeable(s)
            ? '付款码没亮。现金够的话，拿现钞递过来。'
            : kind === 'mobile' && !digital
              ? '电子余额空了。用现钞得自己递。'
              : kind === 'paper' && !paper
                ? '手边没有现钞。'
                : digital && !Purse.chargeable(s)
                  ? '现钞不够找补，付款码也没亮。'
                  : ''
    return { paper, digital, change: kind === 'twenty' ? 10 : 0, reason }
  }
  function issue(s, v, kind, { pay, assert, advance, note }) {
    const reason = available(s)
    assert(!reason, reason)
    assert(['mobile', 'paper', 'twenty'].includes(kind), '核对下交的钱。')
    const rows = s.lottery?.tickets || ''
    const price = cost(v.slot)
    const payment = method(s, price, kind)
    assert(!payment.reason, payment.reason)
    const tender = s.tender
    s.tender = kind === 'mobile' ? 'mobile' : 'paper'
    pay(s, costLabel(rows.length + 1), price)
    if (tender === undefined) delete s.tender
    else s.tender = tender
    s.lottery = {
      tickets: rows + price / 10,
      at: s.t,
      open: { slot: v.slot, change: payment.change, mask: blank(), tool: '', mark: -1 },
    }
    s.lotteryShift = { stage: 'feed' }
    note(s, '旧市取票', serial(rows.length + 1) + ' · ' + name(price) + '，票款 ¥' + price + '。')
    advance(s, 5)
  }
  function finish(s, api) {
    const left = s.lottery.at + duration * 60 - s.t
    if (left > 0) api.advance(s, left / 60)
  }
  function act(s, a, b, api) {
    const { assert, pay, note } = api
    const v = s.lotteryShift
    const p = s.lottery
    const q = p?.open
    const why = blocked(s)
    assert(!why, why)
    if (a === 'choose' && (!v || v.stage === 'choose')) {
      const reason = available(s)
      assert(!reason, reason)
      assert(typeof b === 'string' && /^[0-5]$/.test(b), '拨到一枚号码。')
      s.lotteryShift = { stage: 'choose', slot: +b }
      return
    }
    if (a === 'unclip' && !v && q) {
      assert(!closed(s), '验票窗 09:00–19:00 开。票还在夹里。')
      s.lotteryShift = { stage: 'table' }
      return
    }
    assert(v, '先到机子前挑票。')
    if (a === 'leave') {
      assert(!q?.change, '找零还在槽里。')
      if (q) finish(s, api)
      delete s.lotteryShift
      return
    }
    if (a === 'pay' && v.stage === 'choose') return issue(s, v, b, api)
    if (a === 'change' && q?.change) {
      q.change = 0
      return
    }
    if (a === 'spread' && v.stage === 'feed') {
      assert(!q.change, '先收下退回的十元。')
      v.stage = 'table'
      return
    }
    assert(v.stage === 'table' && q, '先把票摊开。')
    if (a === 'tool') {
      assert(['coin', 'key'].includes(b), '拿枚硬币，或是旧钥匙。')
      q.tool = b
      return
    }
    if (a === 'rub') {
      assert(q.tool, '拿枚硬币，或是旧钥匙。')
      assert(
        typeof b === 'string' && b.length <= 1200 && /^\d{1,2},\d{1,2}(;\d{1,2},\d{1,2})*$/.test(b),
        '刮在银灰色的格子里。'
      )
      const points = b.split(';').map((pair) => pair.split(',').map(Number))
      assert(points.length <= 192 && points.every(([x, y]) => x < 96 && y < size), '刮到票外了。')
      const mask = scrape(q.mask, q.tool, points)
      assert(
        mask.some((row, i) => row !== q.mask[i]),
        '这里已经刮干净了。'
      )
      q.mask = mask
      return
    }
    const result = numbers(s)
    assert(result.ready, '还有号码蒙着银粉。')
    if (a === 'mark') {
      assert(typeof b === 'string' && /^[0-3]$/.test(b), '同号圈起来。都不同，勾空票。')
      q.mark = q.mark === +b ? -1 : +b
      return
    }
    assert(a === 'claim' && q.mark >= 0, '请先在票上圈号或勾空票。')
    assert(!closed(s), '窗帘放下了，先把票夹好。')
    const match = result.cells.indexOf(result.target)
    assert(q.mark === (match < 0 ? 3 : match), '林姨　圈错啦。跟上头票号对一遍，重新圈。')
    const ticket = print(s, p.tickets.length, cost(q.slot))
    if (ticket.paid) pay(s, paidLabel(ticket.n), -ticket.paid)
    p.last = { slot: q.slot, at: s.t }
    delete p.open
    v.stage = 'stub'
    finish(s, api)
    note(
      s,
      serial(ticket.n) + ' · ' + name(ticket.cost),
      '票款 ¥' + ticket.cost + '，柜台兑付 ¥' + ticket.paid + '。' + balance(ticket.net)
    )
  }
  const fields = (v, keys) =>
    !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every((k) => keys.includes(k))
  function valid(s) {
    const p = s.lottery,
      v = s.lotteryShift
    if (v !== undefined) {
      if (!fields(v, ['stage', 'slot']) || blocked(s)) return false
      if (v.stage === 'choose') {
        if (!slotIndex(v.slot) || (s.lottery && typeof s.lottery.tickets !== 'string') || available(s))
          return false
      } else if (v.slot !== undefined) return false
      else if (v.stage === 'stub') {
        if (!p?.last || s.t !== Math.max(p.last.at, p.at + duration * 60)) return false
      } else if (!['feed', 'table'].includes(v.stage) || !p?.open || closed(s)) return false
    }
    if (p === undefined) return !s.l?.entries?.some((row) => /^旧市(?:票款|兑付) · /.test(row?.label))
    if (
      !fields(p, ['tickets', 'at', 'open', 'last']) ||
      typeof p.tickets !== 'string' ||
      !/^[12]{1,6600}$/.test(p.tickets) ||
      !integer(p.at) ||
      p.at < 0 ||
      p.at > s.t ||
      !Array.isArray(s.l?.entries)
    )
      return false
    const q = p.open
    if (q !== undefined) {
      if (
        !fields(q, ['slot', 'change', 'mask', 'tool', 'mark']) ||
        p.last !== undefined ||
        !slotIndex(q.slot) ||
        cost(q.slot) !== Number(p.tickets.at(-1)) * 10 ||
        !['', 'coin', 'key'].includes(q.tool) ||
        ![0, 10].includes(q.change) ||
        (q.change && (cost(q.slot) !== 10 || (s.mode !== 'end' && v?.stage !== 'feed'))) ||
        !integer(q.mark) ||
        q.mark < -1 ||
        q.mark > 3 ||
        !Array.isArray(q.mask) ||
        q.mask.length !== size * 3 ||
        !q.mask.every((row) => integer(row) && row >= 0 && row <= 0xffffffff) ||
        (!q.tool && q.mask.some(Boolean)) ||
        (v?.stage === 'feed' && q.tool) ||
        (q.mark >= 0 && ![0, 1, 2].every((i) => readable(q.mask, i))) ||
        (v?.stage === 'feed' && s.t !== p.at + 300) ||
        (s.mode !== 'end' && s.t < p.at + duration * 60 && (!v || s.t !== p.at + 300))
      )
        return false
    }
    if (
      p.last !== undefined &&
      (!fields(p.last, ['slot', 'at']) ||
        !slotIndex(p.last.slot) ||
        cost(p.last.slot) !== Number(p.tickets.at(-1)) * 10 ||
        !integer(p.last.at) ||
        p.last.at < p.at + 300 ||
        p.last.at > s.t ||
        (s.mode !== 'end' && s.t < p.at + duration * 60) ||
        closed({ t: p.last.at }))
    )
      return false
    let i = 0,
      owed = 0,
      last = -duration * 60,
      verified = 0
    for (const row of s.l.entries) {
      if (typeof row?.label !== 'string') return false
      if (row.label.startsWith('旧市票款 · ')) {
        if (owed || i >= p.tickets.length || row.at - last < duration * 60 || row.at < verified) return false
        const min = (row.at % 86400) / 60
        if (min < 540 || min + duration > 1140 || !integer(row.at) || row.at > s.t) return false
        last = row.at
        const price = Number(p.tickets[i++]) * 10
        if (row.label !== costLabel(i) || row.amount !== -price * 100 || row.kind !== 'cash') return false
        owed = q && i === p.tickets.length ? 0 : print(s, i, price).paid
      } else if (row.label.startsWith('旧市兑付 · ')) {
        if (
          !owed ||
          !integer(row.at) ||
          row.at > s.t ||
          row.label !== paidLabel(i) ||
          (row.at !== last && (row.at < last + 300 || closed({ t: row.at }))) ||
          (i === p.tickets.length && p.last && p.last.at !== row.at) ||
          row.kind !== 'cash' ||
          row.amount !== owed * 100
        )
          return false
        verified = row.at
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
  globalThis.Lottery = Object.freeze({
    zone,
    site,
    valid,
    act,
    available,
    sign,
    link,
    payout,
    closed,
    cost,
    name,
    mean,
    serial,
    code,
    book,
    numbers,
    scrape,
    method,
    balance,
  })
})()

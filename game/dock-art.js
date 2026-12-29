;(() => {
  'use strict'
  const {
    ink,
    navy,
    steel,
    tin,
    chrome,
    snow,
    paper,
    light,
    gold,
    amber,
    red,
    teal,
    salt,
    bevel,
    bolt,
    bench,
    hazard,
  } = DockYard
  const { wood, crate, topper, drawBand, buckle, ring, gauge, hand } = DockCases
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
  const { round } = Math
  const name = (b) => b.number + ' 号 · ' + b.tag
  const rect = (x, y, w, h) => ({ x: round(x), y: round(y), w: round(w), h: round(h) })
  const mid = (r) => ({ x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 })
  function stencil(p, x, y, text, fg = paper, bg = '#0a192ee0', size = 11) {
    size = size < 12 ? 12 : size
    const w = round([...text].reduce((a, b) => a + (b.charCodeAt(0) < 128 ? 0.55 : 1), 0) * size) + 8
    p.rect(x - w * 0.5 - 1, y - size * 0.5 - 3, w + 2, size + 6, ink)
    p.rect(x - w * 0.5, y - size * 0.5 - 2, w, size + 4, bg)
    p.label(x, y + 0.5, text, size, fg)
  }
  function zone(m, go, title, x, y, w, h, cls = '', text = '') {
    const r = rect(x - w / 2, y - h / 2, w, h)
    const area = { go, title, r, cls, text }
    m.hits.push(area)
    return area
  }
  function square(p, r, c, fill = false) {
    const { x, y, w, h } = r
    if (fill) p.rect(x, y, w, h, c + '22')
    for (const a of [x, x + w])
      for (const b of [y, y + h]) {
        p.line(a, b, a + (a === x ? 7 : -7), b, c, 2)
        p.line(a, b, a, b + (b === y ? 7 : -7), c, 2)
      }
  }
  function operator(p, m) {
    const { w, h } = p
    const { portrait, front } = m
    const deskY = front ? Math.floor(h * (portrait ? 0.535 : 0.632)) : m.floor - 1
    const x = front ? w * 0.868 : w * 0.885
    const k = front
      ? Math.min(1.58, (w * 0.228) / 48)
      : Math.min(1.03, (w * 0.16) / 48, Math.max(0.64, (deskY - 50 / m.unit) / 54))
    const table = front ? round(w * 0.25) : round(w * 0.24)
    const u = w - table
    const waterX = u + (front ? table * 0.17 : table * 0.16)
    const waterScale = Math.min(1.3, (table * 0.19) / 19)
    const end = front ? Math.min(h * 0.79, deskY + 44) : deskY + 8
    m.clerk = { x, y: deskY, k }
    zone(m, 'dockview:clerk', '问师傅', x, deskY - 24 * k, 44 * k, 50 * k, 'dk-spot', '问师傅')
    if (m.p)
      zone(
        m,
        'dock:water',
        '接水 · ' + m.water + ' 分钟',
        waterX,
        deskY - 12 * waterScale,
        Math.max(31, 25 * waterScale),
        Math.max(35, 31 * waterScale),
        'dk-spot',
        '接水 ' + m.water + ' 分'
      )
    if (front) {
      bevel(p, u, deskY, table, end - deskY, '#38656a')
      for (let i = u + 4; i < w; i += 7) {
        p.rect(i, deskY + 5, 2, end - deskY - 5, '#233847')
        p.rect(i + 2, deskY + 5, 1, end - deskY - 5, '#6a9392')
      }
      p.rect(u, end - 3, table, 3, navy)
      bevel(p, u - 4, deskY - 2, table + 6, 5, '#b57345')
      if (end - deskY > 24) stencil(p, x, deskY + 16, m.p?.drop ? '收 货 处' : '发 货 处', light, '#913e32', 12)
      const boxX = m.portrait ? w * 0.167 : w * 0.085,
        boxY = round(h * (m.order ? (m.portrait ? 0.61 : 0.72) : 0.85))
      const ratio = portrait ? 0.93 : 1.45
      wood(p, boxX - 25 * ratio, boxY, 50 * ratio, 33 * ratio, true)
      m.cat = { x: boxX, y: boxY, k: ratio }
      zone(m, 'dockview:cat', '摸摸猫', boxX, boxY - 9 * ratio, 37 * ratio, 24 * ratio, 'dk-spot', '摸摸猫')
    } else bevel(p, u, deskY, table, 5, '#a56843')
    m.waterJug = { x: waterX, y: deskY, k: waterScale }
  }
  function miniature(p, m, van) {
    const { paint: v } = m
    const { x, y, w, h } = van
    p.placed(x, y, w / 164, () => {
      const r = round((h * 164) / w)
      p.rect(5, 0, 52, r - 1, ink)
      p.rect(7, 2, 47, r - 4, '#' + v.cab)
      p.rect(9, 5, 43, r - 9, '#' + v.stripe)
      p.rect(9, r * 0.2, 11, r * 0.61, navy)
      p.rect(11, r * 0.23, 5, r * 0.54, steel)
      p.rect(21, 4, 32, r - 8, '#' + v.cab)
      for (let i = 29; i < 48; i += 5) p.rect(i, 7, 2, r - 14, '#f1e8cb4a')
      p.shape(
        [
          8,
          r * 0.23,
          13,
          r * 0.13,
          25,
          r * 0.09,
          20,
          r * 0.24,
          20,
          r * 0.73,
          25,
          r * 0.91,
          13,
          r * 0.87,
          8,
          r * 0.77,
        ],
        ink
      )
      p.shape(
        [
          10,
          r * 0.24,
          16,
          r * 0.13,
          22,
          r * 0.12,
          18,
          r * 0.25,
          18,
          r * 0.74,
          21,
          r * 0.87,
          16,
          r * 0.86,
          10,
          r * 0.76,
        ],
        steel
      )
      p.shape([10, r * 0.32, 17, r * 0.25, 17, r * 0.7, 10, r * 0.74], navy)
      p.line(11, r * 0.45, 17, r * 0.31, '#90c5ce', 2)
      p.line(11, r * 0.72, 17, r * 0.58, '#76b2c353', 3)
      for (const t of [r * 0.33, r * 0.63]) p.line(16, t, 11, t + r * 0.18, ink)
      p.rect(23, r * 0.12, 2, r * 0.75, '#fff7c773')
      p.rect(33, r * 0.42, 14, r * 0.18, '#' + v.stripe)
      p.rect(35, r * 0.45, 10, r * 0.12, '#' + v.cab)

      for (const b of [2, r - 3]) bevel(p, 12, b - 2, 7, 4, steel, 1)
      for (const b of [8, r - 14]) bevel(p, 5, b, 4, 6, light, 1)
      if (v.type === 'insulated') {
        bevel(p, 39, 5, 12, r - 11, chrome)
        for (let i = 7; i < r - 10; i += 4) p.rect(41, i, 7, 2, steel)
      }
    })
  }
  function truck(p, m) {
    if (!m.paint) return
    const { w, h } = p
    const { portrait, front, paint: v } = m
    const high = v.type === 'long',
      cold = v.type === 'insulated'
    const rx = high ? 218 : cold ? 202 : 188
    const rw = cold ? 104 : high ? 113 : 109
    m.door = rect(rx, 9, rw, high ? 135 : cold ? 131 : 114)
    const width = rx + rw + 13,
      height = m.door.h + 42
    const base = front ? (m.order ? (portrait ? 0.562 : 0.674) : portrait ? 0.62 : 0.735) * h : m.floor + 4
    const k = front
      ? Math.min((w * 0.693) / width, (base - h * 0.146) / height)
      : Math.min((w * 0.34) / width, (m.floor - 18) / height)
    const x = round(front ? w * 0.391 - (width * k) / 2 : w * (portrait ? 0.529 : 0.405) - (width * k) / 2)
    const y = round(base - height * k)
    m.van = { x, y, k }
    p.placed(x, y, k, () => {
      DockYard.side(p, m)
      const gate = m.door
      const { x: g, y: b, w: u, h: d } = gate
      p.rect(g + 1, b + 6, u - 2, d - 8, navy)
      p.rect(g + 8, b + 18, u - 16, d - 36, ink)
      p.shape([g, b + d, g + 18, b + d - 20, g + u - 18, b + d - 20, g + u, b + d], '#564c51')
      for (let j = 0; j < 5; j++)
        p.line(g + 5 + j * (u - 8) * 0.25, b + d, g + 19 + j * (u - 39) * 0.25, b + d - 20, steel)
      for (const j of [g + 4, g + u - 10]) {
        p.rect(j, b + 18, 5, d - 26, '#353f52')
        for (let t = 25; t < d - 10; t += 5) p.rect(j + 1, b + t, 3, 2, ink)
      }
      p.rect(g + 21, b + 11, u - 42, 4, light)
      p.halo(g + u / 2, b + 16, 54, '#f8b45d62')
      if (m.p?.boxes.some(Boolean)) {
        for (const [i, r] of [...m.p.boxes.entries()].filter((a) => a[1]).sort((a, b) => a[1].x - b[1].x)) {
          const dx = g + 9 + (r.y / m.q.width) * (u - 18),
            dy = b + 35 + (r.x / m.q.length) * (d - 80)
          const span = (r.h / m.q.width) * (u - 18)
          crate(p, m, dx, dy, span, d - 11 - (dy - b), i, true)
          if (m.p.bands[i] !== -1) {
            const loose = Dock.slack(m.p, i)
            drawBand(p, dx + span * 0.63, dy + 3, dx + span * (loose ? 0.35 : 0.62), b + d - 12, 4)
            buckle(p, dx + span * (loose ? 0.44 : 0.62), b + d - 24, 0.72)
          }
          stencil(p, dx + span * 0.32, b + d - 28, String(m.q.load[i].number), ink, paper, 11)
        }
      }
      if (!front) DockYard.shutter(p, m, 1)
    })
    if (!front) return
    if (m.order) {
      const cy = y + (height - 41) * k
      zone(m, 'nav:cargo', '整理货厢', x + 50 * k, cy, 78 * k, 58 * k, 'dk-cab', '整理货厢')
      if (m.broken) {
        const { x: u, y: v, h, w } = m.door
        zone(
          m,
          'nav:workshop',
          '带着车钥匙去修尾门',
          x + (u + w / 2) * k,
          y + (v + h - 35) * k,
          Math.max(54, 72 * k),
          Math.max(41, 42 * k),
          'dk-repair',
          '去修尾门'
        )
      }
    } else {
      const jam = m.what === 'jam',
        close = m.p.open
      const go = jam ? 'nudge:' + m.p.jam : close ? m.what : m.p.shut ? 'close' : 'open'
      const tag = jam ? '← 推箱角' : close ? '↓ 拉下尾门' : m.p.shut ? '锁门 →' : '↑ 掀开尾门'
      const door = m.door
      const dx = x + (door.x + door.w * 0.5) * k,
        dy = y + (close ? door.y + 10 : door.y + door.h - (jam ? 6 : m.p.shut ? 30 : 14)) * k
      zone(m, 'dock:' + go, tag, dx, dy, Math.max(62, door.w * 0.81 * k), Math.max(34, 39 * k), 'dk-handle', tag)
      if (m.p.shut && !m.p.drop)
        zone(
          m,
          'dock:reopen',
          '再掀一次，检查织带',
          dx,
          y + (door.y + door.h * 0.29) * k,
          Math.max(53, door.w * k * 0.68),
          Math.max(30, door.h * k * 0.23),
          'dk-check',
          '再掀门'
        )
      if (close && !m.p.drop) {
        zone(
          m,
          'dockview:adjust',
          '回去查织带',
          dx,
          y + (door.y + door.h * 0.69) * k,
          Math.max(51, door.w * k * 0.62),
          Math.max(29, door.h * k * 0.38),
          'dk-check',
          '查织带'
        )
      }
    }
  }
  function yard(p, m) {
    const { w, h, rect: fill } = p
    if (!m.paint) {
      hazard(p, round(w * 0.14), round(h * 0.47), round(w * 0.44), 7)
      stencil(p, w * 0.34, h * 0.42, '等车靠台', paper, navy, 14)
    }
    const y = round(h * (m.order ? (m.portrait ? 0.623 : 0.714) : 0.848))
    bench(p, 0, y, w, h - y)
    bevel(p, 0, y - 2, w, 3, '#b48060', 1)
    p.patch(0, y, w, 9, salt, w * 0.2, 4)
    if (m.order) {
      const pw = Math.min(m.portrait ? w * 0.681 : w * 0.47, 302)
      const ph = round(h * (m.portrait ? 0.251 : 0.195))
      const px = round(m.portrait ? w * 0.024 : w * 0.249),
        py = round(y + 6)
      m.paper = rect(px, py, pw, ph)
      fill(px + 3, py + 5, pw, ph, '#161429ac')
      fill(px - 3, py - 2, pw + 6, ph + 6, '#6a3633')
      fill(px, py, pw, ph, paper)
      for (let j = 0; j < pw; j += 4) fill(px + j, py + ph - 2, 1, 2, '#8b5c4b')
      p.patch(px, py, pw, ph, ['#fffcdb6e', '#cd965e33'], pw * 0.67, 3)
      for (const j of [px + 6, px + pw - 12]) bevel(p, j, py - 5, 8, 9, steel, 1)
      const x = px + pw + (m.portrait ? (w - pw - px) * 0.53 : w * 0.087),
        z = py + ph * 0.54
      p.ellipse(x + 3, z + 8, 20, 7, '#20162892')
      bevel(p, x - 17, z - 2, 34, 11, '#962e2d')
      fill(x - 15, z + 5, 30, 2, paper)
      bevel(p, x - 11, z - 6, 22, 4, '#6c2c2e', 1)
      p.ellipse(x, z - 7, 7, 5, ink)
      fill(x - 6, z - 18, 12, 12, '#a3362c')
      p.ellipse(x, z - 18, 11, 8, ink)
      p.ellipse(x, z - 18, 10, 7, red)
      p.ellipse(x - 2, z - 20, 6, 3, '#eb7853')
      fill(x - 6, z - 21, 6, 1, light)
      if (!m.review.open) stencil(p, x, z - 9, '暂缓', paper, '#682f32', 12)
      zone(
        m,
        'load',
        '验厢领货',
        x,
        z - 2,
        Math.min(w - px - pw - 6, 68),
        Math.max(49, ph * 0.82),
        'dk-stamp',
        m.review.open ? '验厢领货' : '暂停领货'
      )
    } else if (m.what === 'close' && m.p.drop) {
      m.paper = rect(w * 0.12, y + 4, w * 0.76, round((h - y) * 0.43))
      fill(m.paper.x + 3, y + 6, m.paper.w, m.paper.h, ink)
      fill(m.paper.x, y + 4, m.paper.w, m.paper.h, paper)
    } else {
      for (let i = 0; i < m.q.load.length; i++) {
        const x = round(w * 0.49 + (i - (m.q.load.length - 1) / 2) * Math.min(70, w * 0.235))
        bevel(p, x - 27, y + 3, 54, 17, paper, 1)
        p.label(x, y + 12, m.q.load[i].number + ' ' + m.q.load[i].tag, 11, '#773929')
        if (m.p.drop && m.q.load[i].rank < m.p.landed) p.line(x - 22, y + 12, x + 22, y + 12, red, 2)
      }
    }
    const coilX = w * (m.portrait ? 0.92 : 0.89),
      coilY = y + 16
    if (!m.order && !m.p.drop) {
      for (let j = 0; j < 3; j++) {
        p.ellipse(coilX, coilY - j * 3, 15, 7, '#452435')
        p.ellipse(coilX, coilY - j * 3 - 1, 14, 6, '#e9a748')
        p.ellipse(coilX, coilY - j * 3 - 2, 11, 4, '#a96030')
        p.ellipse(coilX, coilY - j * 3 - 2, 9, 3, '#312337')
      }
    }
  }
  function shelf(p, m) {
    const { w, h, rect: fill } = p
    const n = m.q.load.length
    const span = Math.min((w * 0.956) / n, m.portrait ? 129 : 178)
    const x0 = (w - n * span) / 2
    const top = round(m.floor + (h - m.floor) * (m.portrait ? 0.284 : 0.25))
    const base = round(h * (m.portrait ? 0.786 : 0.812))
    const size = Math.min(span * (m.portrait ? 0.866 : 0.801), (base - top) * 0.989)
    const th = Math.min(size * 0.37, (top - m.floor) * 0.69)
    const bh = Math.min(size * (m.portrait ? 1.072 : 0.75), (base - top) * 0.68)
    const bw = Math.min(size, bh * 1.85)
    const tw = Math.min(size * 0.84, th * 3.4)
    bench(p, 0, top - th - 9, w, th + 19)
    fill(0, top + 10, w, 4, ink)
    bevel(p, 0, top + 11, w, 9, '#43505f')
    for (let x = 4; x < w; x += 17) bolt(p, x, top + 15)
    for (let k = 0; k < 2; k++) hazard(p, k ? w - 35 : 0, top + 11, 35, 7)
    for (const [i, b] of m.q.load.entries()) {
      const x = x0 + (i + 0.5) * span
      fill(x - span * 0.48, base - bh * 0.74, span * 0.96, bh * 0.94, '#9eacbe15')
      p.line(x - span * 0.48, base - bh * 0.74, x - span * 0.48, base + 14, '#f0ca87a8', 2)
      p.line(x - span * 0.47, base + 14, x + span * 0.47, base + 14, '#f0ca87a8', 2)
      const tag = m.q.load[b.lid].number + ' ' + m.q.kit[1]
      const up = rect(x - tw / 2, top - th, tw, th)
      const down = rect(x - bw / 2, base - bh, bw, bh)
      m.pieces.push({ up, down })
      if (!m.p.tops[b.lid])
        zone(
          m,
          'dockview:lid:' + i,
          tag,
          x,
          top - th * 0.5 + 1,
          Math.max(tw + 8, 44),
          Math.max(th + 20, 45),
          'dk-lid',
          tag
        )
      if (!m.p.tops[i]) zone(m, 'dock:stack:' + i, name(b), x, base - bh * 0.5 + 2, bw + 6, bh + 15, 'dk-crate')
      if (m.p.tops[b.lid]) stencil(p, x, top - th * 0.5, '已取', tin, '#492836a8')
    }
  }
  function shelfFrame(p, m, d, tween) {
    const { q } = m
    for (const [i, { up, down }] of m.pieces.entries()) {
      const b = q.load[i],
        hold = d?.kind === 'lid' && d.index === i,
        done = m.p.tops[i]
      if (!m.p.tops[b.lid] && !hold) topper(p, m, i, up.x, up.y, up.w, up.h)
      if (m.lid === i && !hold) square(p, up, gold)
      const over = d?.over === 'dock:stack:' + i
      crate(p, m, down.x, down.y, down.w, down.h, i, done, true)
      if (over) square(p, down, d.index >= 0 && q.load[d.index].lid === i ? teal : red, true)
      const { x } = mid(down)
      stencil(p, x, down.y + down.h * 0.69, b.number + ' ' + q.kit[0], ink, paper, 12)
      stencil(p, x, down.y + down.h + 8, done ? '已配齐' : b.tag, done ? teal : gold)
      if (m.motion === 'stack' && m.target === i && tween < 0.95)
        topper(p, m, i, down.x, down.y - round((1 - tween) * 28), down.w, up.h)
    }
    if (d?.kind === 'lid') {
      const i = d.index,
        { up: r } = m.pieces[i]
      topper(p, m, i, d.x - r.w * 0.5, d.y - r.h * 0.55, r.w, r.h)
      stencil(p, d.x, d.y - r.h * 0.59, String(q.load[q.load[i].lid].number), ink, paper)
      hand(p, d.x + 7, d.y + 5, 0.8, true)
    }
  }
  function rails(p, m) {
    const { q } = m
    const d = m.deck
    const { x, y, w, h } = d
    const a = round(m.cell * 2.76)
    p.ellipse(x + w * 0.38, y + h + 13, w * 0.65, 14, '#0a132773')
    p.rect(x - a + 7, y + 5, w + a + 9, h + 12, ink)
    miniature(p, m, rect(x - a, y + 4, a * 2.94, h - 6))
    const frame = '#' + m.paint.box
    const stripe = '#' + m.paint.stripe
    bevel(p, x - 7, y - 12, w + 17, h + 24, frame, 3)
    p.rect(x - 2, y - 3, w + 5, h + 6, ink)
    for (const z of [y - 10, y + h + 5]) {
      p.rect(x - 5, z, w + 13, 4, stripe)
      p.rect(x - 5, z + 3, w + 13, 1, '#fff5e083')
      for (let i = 0; i < q.length; i++) {
        const at = x + i * m.cell
        if (i % 3 === 0) bevel(p, at, z - 1, 9, 6, steel, 1)
        bolt(p, at + 3, z + 1)
      }
      bevel(p, x + w - 5, z - 1, 12, 6, red, 1)
      p.rect(x + w - 4, z, 8, 2, '#ff8660')
    }
    for (const j of [y + 4, y + h - 18]) {
      bevel(p, x + w + 5, j, 5, 14, navy, 1)
      p.rect(x + w + 6, j + 1, 3, 5, red)
      p.rect(x + w + 6, j + 7, 3, 3, amber)
      p.rect(x + w + 6, j + 11, 3, 2, light)
    }
    bevel(p, x + w + 9, y + h * 0.29, 9, h * 0.42, steel, 1)
    hazard(p, x + w + 10, y + h * 0.29 + 2, 6, round(h * 0.42 - 5))
    stencil(
      p,
      x + w * 0.5,
      y - 21,
      '车头 ← ' + q.length * 20 + ' × ' + q.width * 20 + ' cm → 尾门',
      paper,
      '#1b3049',
      12
    )
    p.rect(x, y, w, h, m.s.liner ? '#597e8a' : '#734d3d')
    for (let j = 0; j < h; j += 9) {
      p.rect(x, y + j, w, 1, '#050e2899')
      p.rect(x, y + j + 1, w, 1, '#ffc68766')
      p.patch(x, y + j, w, 7, salt, w * 0.19, 8)
    }
    p.patch(x, y, w, h, salt, (w * h) / 25, 3, 2)
  }
  function bed(p, m) {
    const { q, s } = m
    if (q.bed) {
      const { x, y, w, h } = m.area(q.bed)
      const roll = s.bed === 'roll' || s.bed === 'bag'
      bevel(p, x, y, w, h - 1, roll ? '#974638' : '#637687', 1)
      p.rect(x + 2, y + 2, w - 3, h - 6, roll ? '#c16342' : '#a9b4b0')
      for (let i = x + 6; i < x + w - 4; i += 8) {
        p.rect(i, y + 1, 1, h - 3, '#03143148')
        p.rect(i + 1, y + 1, 1, h - 3, '#ffe9b760')
      }
      if (w > h * 1.52) bevel(p, x + 3, y + 2, Math.min(24, w * 0.2), Math.max(h - 7, 3), paper, 1)
      for (const i of [x + w * 0.26, x + w * 0.75]) p.rect(i, y, 3, h, navy)
      if (w > 50) stencil(p, x + w / 2, y + h / 2, '寝具', paper, '#24324dea', 10)
    }
    if (q.rack) {
      const { x, y, w, h } = m.area(q.rack)
      const start = q.bed ? m.area(q.bed).x + m.area(q.bed).w : m.deck.x
      for (let a = start; a < x - 7; a += 7) p.line(a, y + h - 1, a + 6, y + 1, '#f7b64f72', 2)
      if (x - start > 82) stencil(p, x - 44, y + h / 2, '尾架挡道', paper, '#643320', 10)
      bevel(p, x, y, w, h - 1, '#25616a', 1)
      p.rect(x + 3, y + 3, w - 6, h - 7, '#182c43')
      for (const dx of [4, w - 8]) bevel(p, x + dx, y + 4, 4, 4, tin, 1)
      const u = x + w * (m.what === 'mat' || m.what === 'roll' ? 0.36 : 0.5),
        v = y + h / 2
      p.shape(
        [u - 2, v - 8, u + 5, v - 8, u + 1, v - 2, u + 6, v - 2, u - 5, v + 9, u - 2, v + 2, u - 6, v + 2],
        gold
      )
    }
    if (q.locker) {
      const { x, y, w, h } = m.area(q.locker)
      bevel(p, x, y, w, h - 1, '#b85033', 1)
      p.rect(x + 3, y + 2, w - 6, h - 4, '#db7143')
      p.rect(x + 1, y + h * 0.5, w - 2, 2, '#562332')
      for (const i of [x + 4, x + w - 8]) bevel(p, i, y + h * 0.5 - 2, 4, 6, tin, 1)
      p.path(
        [
          x + w * 0.37,
          y + h * 0.54,
          x + w * 0.37,
          y + h * 0.67,
          x + w * 0.62,
          y + h * 0.67,
          x + w * 0.62,
          y + h * 0.54,
        ],
        ink,
        2
      )
    }
  }
  function cloth(p, m, portion) {
    const { x, y, w, h } = m.deck
    const edge = round((1 - portion) * w)
    const active = ['mat', 'roll', 'scrape'].includes(m.what)
    if (portion > 0) {
      p.rect(x + edge, y, w - edge, h, '#275979')
      for (let i = 0; i < h; i += 4) {
        p.rect(x + edge, y + i, w - edge, 1, '#81b1c845')
        p.rect(x + edge, y + i + 2, w - edge, 1, '#08132f33')
      }
      p.clip([x + edge, y, x + w, y, x + w, y + h, x + edge, y + h], () => {
        for (let j = 0; j < m.q.length; j++) {
          const a = x + j * m.cell
          p.rect(a, y, 1, h, '#1127408a')
          p.rect(a + 1, y, 1, h, '#b9e0dc47')
          for (let i = 0; i < m.q.width; i++) {
            const b = y + i * m.cell
            if (!j) p.rect(x, b, w, 1, '#091a3866')
            p.rect(a, b, 2, 2, '#d4e3bf92')
          }
        }
        p.fade(x, y, w, h, '#000c285e', '#4890b019')
        if (m.p.drop && m.q.kit[2] === 'fish' && !m.s.liner) {
          for (let i = 0; i < 19; i++) {
            const b = y + 7 + ((i * i * 53) % (h - 14))
            p.ellipse(x + 10 + ((i * 31) % (w - 20)), b, 4 + (i % 16), 2 + (i % 7), '#101d366b')
            p.rect(x + 7 + ((i * 31) % (w - 20)), b, 5, 1, '#74d7e24e')
          }
        }
      })
      p.rect(x + edge, y, w - edge, 2, '#478b99')
      p.rect(x + edge, y + h - 2, w - edge, 2, '#102c43')
    }
    if (m.p.damp && active) {
      const { x: a, y: b } = mid(m.stain)
      for (let i = 0; i < 17; i++) {
        const cx = a + Math.sin(i * 9) * 19,
          cy = b + Math.cos(i * 3) * 8
        p.ellipse(cx, cy, 4 + (i % 7), 2 + (i % 4), '#132c4b7d')
        p.rect(cx - 1, cy, 5, 1, i % 3 ? tin : snow)
      }
      if (m.what === 'scrape') p.shape([a + 18, b - 7, a + 33, b + 9, a + 11, b + 7], teal)
    }
    bed(p, m)
    if (active && m.what !== 'scrape') {
      const a = x + clamp(edge, 5, w - 6)
      bevel(p, a - 5, y - 2, 11, h + 4, '#398ab1')
      p.rect(a - 3, y - 1, 2, h + 1, '#8acbd6')
      p.rect(a + 2, y - 1, 1, h + 1, '#174263')
      for (const b of [y + 3, y + h - 8]) bevel(p, a - 6, b, 13, 5, tin, 1)
      const b = y + h * 0.5
      bevel(p, a - 8, b - 13, 16, 26, navy, 1)
      bevel(p, a - 3, b - 11, 7, 22, gold, 1)
    }
  }
  function deck(p, m) {
    const { w, h } = p
    const { q, portrait, what } = m
    const mat = ['mat', 'roll', 'scrape'].includes(what)
    const cell = Math.min(
      ((portrait ? 0.958 : mat ? 0.827 : 0.598) * w) / (q.length + 4.3),
      (h * (portrait ? (mat ? 0.41 : 0.275) : 0.446)) / q.width
    )
    const left = portrait
      ? round((w - (q.length + 4) * cell) / 2)
      : mat
        ? round((w - (q.length + 4) * cell) / 2)
        : round((w * 0.619 - (q.length + 4) * cell) / 2)
    const y = round((portrait ? (mat ? 0.51 : 0.438) : 0.573) * h - (cell * q.width) / 2)
    const x = round(left + 3 * cell)
    m.deck = rect(x, y, q.length * cell, q.width * cell)
    m.cell = cell
    m.area = (r) => rect(x + r.x * cell, y + r.y * cell, r.w * cell, r.h * cell)
    const boundary = round(y + q.width * cell + 20)
    const base = portrait ? boundary + 4 : round(h * 0.294)
    m.apron = portrait
      ? rect(w * 0.03, base, w * 0.94, h * 0.88 - base)
      : rect(w * 0.642, base, w * 0.343, h * 0.599)
    if (mat) {
      const band = portrait ? round(h * 0.755) : round(h * 0.453)
      const ax = portrait ? round(w * 0.11) : round(w * 0.09)
      const az = portrait ? ax + 54 : ax
      for (let i = 0; i < 2; i++) {
        const a = i ? az : ax,
          b = portrait ? band : band + i * 50
        p.ellipse(a, b + 11, 24, 8, '#06112485')
        for (let n = 0; n < 4; n++) {
          p.ellipse(a, b + 7 - n * 3, 18, 9, '#692e29')
          p.ellipse(a, b + 6 - n * 3, 18, 8, amber)
          p.ellipse(a, b + 6 - n * 3, 13, 6, gold)
          p.ellipse(a, b + 6 - n * 3, 10, 5, '#33263b')
        }
        drawBand(p, a + 13, b + 6, a + 16, b + 21, 5)
        buckle(p, a + 16, b + 16, 0.81)
      }
    }
    rails(p, m)
    if (mat) {
      const { w: dx, h: dy } = m.deck
      const b = what === 'mat',
        a = b ? x + dx - 6 : x + 6
      if (what !== 'scrape')
        zone(
          m,
          'dock:' + what,
          b ? '往车头拉开防潮布' : '向尾门卷起防潮布',
          a,
          y + dy / 2,
          Math.max(31, cell * 1.65),
          dy,
          'dk-spool',
          b ? '← 铺开' : '卷起 →'
        )
      if (m.p.damp) {
        const edge = (q.bed?.h ?? 0) * cell
        m.stain = rect(x + dx * 0.65 - 23, y + edge + (dy - edge) * (q.stain ? 0.68 : 0.35) - 18, 46, 36)
        const u = mid(m.stain)
        const key = what === 'scrape' ? 'scrape' : 'wipe'
        const v = boundary + (portrait ? 56 : 10)
        m.squeegee = { x: x + dx * 0.64, y: v }
        zone(m, 'dockview:blade', '拿起刮水板', x + dx * 0.64, v, 74, 41, 'dk-blade', '刮水板')
        zone(
          m,
          'dock:' + key + ':' + q.stain,
          key === 'scrape' ? '撬开湿布角' : '刮开积水',
          u.x,
          u.y,
          54,
          42,
          'dk-wet',
          key === 'scrape' ? '撬开' : '水印'
        )
      }
      return
    }
    for (const [i, r] of m.p.boxes.entries()) {
      if (!r) continue
      const area = m.area(r)
      const { x: a, y: b } = mid(area)
      const held = m.p.bands[i] !== -1
      const text = name(q.load[i]) + (held ? (Dock.slack(m.p, i) ? '，织带松' : '，已系紧') : '')
      zone(m, 'dockview:select:' + i, text, a, b, area.w - 2, area.h - 2, 'dk-box')
    }
    if (what === 'push') loading(p, m)
    else if (what === 'land') unloading(p, m)
    else tying(p, m)
  }
  function loading(p, m) {
    const { x, y, w, h } = m.apron
    const { q, portrait } = m
    const n = q.load.length
    const span = w / n
    const bw = Math.min(span * 0.81, portrait ? h * 1.1 : h * 0.74)
    const bh = Math.min(h * 0.45, bw * 0.9)
    const cy = y + h * 0.413
    const bottom = y + h * 0.829
    p.rect(x - 5, y + 9, w + 10, h - 14, '#1a27367a')
    p.rect(x - 5, y + 9, w + 10, 1, tin)
    hazard(p, x - 5, y + 10, w + 10, 4)
    for (const [i, b] of q.load.entries()) {
      const a = x + span * (i + 0.5)
      p.line(a - span * 0.5, y + 13, a - span * 0.5, cy + bh * 0.5 + 12, '#fec3657a', 2, 6)
      const r = rect(a - bw * 0.5, cy - bh * 0.5, bw, bh)
      m.carts[i] = r
      if (!m.p.boxes[i]) {
        zone(m, 'dockview:select:' + i, name(b), a, cy, Math.max(bw + 6, 50), bh + 21, 'dk-fork')
      } else {
        stencil(p, a, cy - 8, String(b.number), tin, '#18263b90')
        stencil(p, a, cy + 8, '空车', tin, '#18263b90', 10)
      }
    }
    const a = x + w * 0.5
    const r = round(Math.min(18, h * 0.12))
    p.ellipse(a + 1, bottom + 3, r + 4, r * 0.7, ink)
    p.ellipse(a, bottom, r + 3, r * 0.7, steel)
    p.ellipse(a, bottom, r + 2, r * 0.65, navy)
    if (m.p.boxes[m.chosen]) {
      p.path([a - 9, bottom, a + 9, bottom, a + 3, bottom - 6, a + 9, bottom, a + 3, bottom + 6], gold, 2)
      zone(m, 'dock:pull:' + m.chosen, '拉回推车', a, bottom, 66, 40, 'dk-turn', '拉回推车')
    } else {
      p.path(
        [
          a - 9,
          bottom + 1,
          a - 5,
          bottom - 5,
          a + 5,
          bottom - 5,
          a + 9,
          bottom + 1,
          a + 5,
          bottom + 4,
          a - 4,
          bottom + 4,
        ],
        gold,
        2
      )
      p.path([a, bottom, a - 5, bottom + 4, a, bottom + 8], gold, 2)
      zone(m, 'dockview:rotate', '推车转向 · R', a, bottom, 62, 42, 'dk-turn', m.turn ? '转回纵向' : '转成横向')
      if (m.chosen >= 0) {
        const r = m.area(m.cursor)
        const u = mid(r)
        zone(m, 'dock:push', '推入 ' + m.q.load[m.chosen].number + ' 号', u.x, u.y, r.w, r.h, 'dk-ghost')
      }
    }
  }
  function tying(p, m) {
    const { q, chosen: i } = m
    const { x, y, w, h } = m.apron
    const { rect: fill } = p
    const b = q.load[i]
    const placed = m.p.bands[i]
    const angled = m.p.ratchet && placed >= 0
    const cx = x + w * 0.5
    const ringY = y + Math.min(h * 0.16, 25)
    const panel = round(Math.min(h * 0.14, 25))
    bevel(p, x, y - 2, w, h, '#384353')
    fill(x + 3, y, w - 6, h - 5, ink)
    bevel(p, x + 4, y + 3, w - 8, panel + 7, steel, 1)
    p.patch(x + 4, y + 4, w - 8, panel, salt, 110, 3)
    for (let i = 0; i < 3; i++) {
      const val = x + w * (0.18 + i * 0.32)
      ring(p, val, ringY, Math.min(11, round(h * 0.07)), b.ring === i)
      zone(
        m,
        'dock:tie:' + m.chosen + '.' + i,
        (b.ring === i ? '白线 · ' : '') + Dock.marks[i] + '环',
        val,
        ringY,
        w * 0.279,
        Math.max(30, h * 0.17),
        'dk-ring'
      )
      m.eyes.push({ x: val, y: ringY + 8 })
    }
    const bodyY = y + panel + 18
    crate(p, m, x + 10, bodyY, w - 20, h - panel - 29, i, true)
    const mark = m.eyes[b.ring]
    if (placed === -1) {
      p.line(cx, y + h - 32, mark.x, mark.y, '#233453ae', 4, 5)
      p.line(cx, y + h - 32, mark.x, mark.y, light, 2, 5)
    }
    const low = y + h * 0.78
    m.hook = { x: cx, y: low }
    if (!angled) {
      zone(m, 'dockview:belt', '向白漆环拉带钩', cx, low, 62, 44, 'dk-hook', '拉带钩')
    } else {
      const r = round(Math.min(h * 0.215, w * 0.201))
      const yy = round(y + h * 0.592)
      const stops = [-0.94, 0, 0.94].map((v) => ({ x: cx + Math.sin(v) * r, y: yy - Math.cos(v) * r }))
      m.gauge = { x: cx, y: yy, r, stops }
      const pressure = m.p.teeth[i]
      for (const [tooth, point] of stops.entries()) {
        const side = tooth === Dock.tension(m.p, i) ? '白线 · ' : ''
        zone(
          m,
          'dock:cinch:' + i + '.' + tooth,
          side + '第 ' + (tooth + 1) + ' 齿',
          point.x,
          point.y,
          r * 0.83,
          r * 0.84,
          'dk-tooth'
        )
      }
      const handle = stops[pressure] || { x: cx - r * 0.79, y: yy + r * 0.24 }
      if (pressure < 0)
        zone(
          m,
          'dockview:handle',
          '棘轮手柄',
          handle.x,
          handle.y,
          Math.max(27, r * 0.81),
          Math.max(27, r * 0.79),
          'dk-lever'
        )
    }
    const other = placed < 0 ? 'dock:pull:' + i : 'dock:free:' + i
    const text = placed < 0 ? '拉回' : '拆带'
    const end = round(y + h - 16)
    zone(m, other, text, x + w * 0.157, end, w * 0.31, 31, 'dk-tab', text)
    if (m.what === 'close' || m.what === 'shut')
      zone(m, 'dockview:gate', '看尾门', x + w * 0.835, end, w * 0.315, 32, 'dk-tab', '尾门 →')
    stencil(p, x + w * 0.164, bodyY + 10, String(b.number) + '号', ink, paper, 11)
    if (placed >= 0) {
      const value = m.p.ratchet && m.p.teeth[i] === -1 ? '待压紧' : Dock.slack(m.p, i) ? '有余量' : '已压紧'
      stencil(p, cx, end + 2, value, value === '有余量' ? gold : teal)
    }
  }
  function unloading(p, m) {
    const { q } = m
    const { x, y, w, h } = m.apron
    const { rect: fill } = p
    const cy = round(y + h * 0.34)
    const bottom = round(y + h * 0.82)
    const due = q.load.find((b) => b.rank === m.p.landed)
    const pad = rect(x + 3, cy - h * 0.206, w - 6, h * 0.39)
    p.rect(pad.x, pad.y, pad.w, pad.h, ink)
    for (let j = pad.x + 3; j < pad.x + pad.w - 5; j += 9) {
      bevel(p, j, pad.y + 2, 7, pad.h - 7, steel, 1)
      fill(j + 2, pad.y + 2, 2, pad.h - 7, tin)
      fill(j + 3, pad.y + 5, 1, pad.h - 13, chrome)
    }
    for (const d of [pad.y - 3, pad.y + pad.h - 2]) {
      bevel(p, pad.x - 1, d, pad.w, 5, '#317168', 1)
      fill(pad.x + 1, d + 2, pad.w - 4, 1, teal)
    }
    const id = m.chosen
    const tied = m.p.bands[id] >= 0
    const left = x + w * 0.154
    zone(
      m,
      'dock:land',
      '收 ' + due.number + ' 号 · ' + due.tag,
      x + w * (tied ? 0.659 : 0.51),
      cy,
      w * (tied ? 0.64 : 0.92),
      pad.h,
      'dk-deliver',
      '收 ' + due.number + ' 号'
    )
    if (tied) {
      drawBand(p, left, pad.y, left, pad.y + pad.h, 10)
      buckle(p, left, cy - 7, 1.56)
      zone(
        m,
        'dock:free:' + id,
        '向下扳开 ' + q.load[id].number + ' 号棘轮',
        left,
        cy,
        w * 0.3,
        pad.h + 16,
        'dk-free',
        '↓ 松带'
      )
    }
    const park = rect(x + 2, bottom - h * 0.174, w - 4, h * 0.334)
    fill(park.x, park.y, park.w, park.h, '#16243bc2')
    for (const u of [park.y, park.y + park.h - 2]) fill(park.x, u, park.w, 2, '#edb450')
    for (const u of [park.x, park.x + park.w - 3]) fill(u, park.y, 3, park.h, '#edb450')
    for (let i = 0; i < Math.floor(w * 0.42); i++) {
      fill(x + 6 + p.rand(w - 18), park.y + 4 + p.rand(park.h - 8), p.rand(6) + 1, 1, '#55708c66')
    }
    for (let j = 0; j < 3; j++) {
      const a = x + w * (0.64 + j * 0.097)
      p.path([a - 5, cy + 11, a, cy + 16, a + 5, cy + 11], teal, 2)
    }
    const parked = q.load.flatMap((a, i) => (!m.p.boxes[i] && a.rank >= m.p.landed ? [i] : []))
    for (const [n, i] of parked.entries()) {
      const size = Math.min(h * 0.29, w * 0.23)
      const a = x + w * (parked.length === q.load.length ? (n + 0.5) / parked.length : 0.135 + n * 0.24)
      m.carts[i] = rect(a - size * 0.5, bottom - size * 0.5, size, size * 0.91)
      zone(m, 'dockview:select:' + i, name(q.load[i]) + ' · 暂放', a, bottom, size, size + 4, 'dk-fork')
    }
    if (parked.length < q.load.length)
      zone(
        m,
        'dock:park',
        '黄线暂放',
        x + w * 0.718,
        bottom,
        w * 0.47,
        park.h,
        'dk-park',
        parked.length < q.load.length - 1 ? '黄线暂放' : '暂放'
      )
    m.park = park
    m.land = pad
  }
  function belt(p, m, d) {
    const { x, y } = m.hook
    const band = m.p.bands[m.chosen]
    const top = d?.kind === 'hook' ? d : m.eyes[band] || { x, y }
    const a = top.x,
      b = top.y
    const aim = d?.kind === 'lever' ? d.aim : m.p.teeth[m.chosen]
    const right = m.gauge && aim === Dock.tension(m.p, m.chosen) && band === m.q.load[m.chosen].ring
    if (m.gauge && !right) {
      const pivot = m.gauge
      const dx = a > pivot.x ? 1 : -1
      const u = pivot.x + dx * pivot.r * 1.28
      const v = (a - pivot.x) * 0.55 + pivot.x
      drawBand(p, x, y + 20, u, pivot.y + 10, 8)
      drawBand(p, u, pivot.y + 10, v, pivot.y - pivot.r * 0.91, 8)
      drawBand(p, v, pivot.y - pivot.r * 0.91, a, b + 6, 8)
    } else drawBand(p, x, y + 20, a, b + 6, 8)
    p.path([a, b + 9, a + 5, b + 5, a + 5, b - 4, a + 2, b - 8, a - 3, b - 8, a - 7, b - 3, a - 7, b + 2], ink, 6)
    p.path(
      [a, b + 9, a + 5, b + 5, a + 5, b - 4, a + 2, b - 8, a - 3, b - 8, a - 7, b - 3, a - 7, b + 2],
      gold,
      3
    )
    p.path([a - 5, b - 3, a - 3, b - 6, a + 2, b - 6], light)
    if (m.gauge) {
      gauge(p, m.gauge, Dock.tension(m.p, m.chosen), aim, d?.swing)
    }
    if (d?.kind === 'hook' || d?.kind === 'lever') hand(p, d.x + 9, d.y + 9, 0.93, true)
  }
  function squeegee(p, x, y) {
    bevel(p, x - 18, y - 4, 36, 5, chrome, 1)
    p.rect(x - 18, y - 5, 36, 2, teal)
    p.line(x, y, x + 12, y + 10, ink, 6)
    p.line(x, y, x + 12, y + 10, amber, 4)
    p.line(x, y - 1, x + 11, y + 9, gold)
  }
  function freight(p, m, d, fraction) {
    const { q, what, chosen, p: state } = m
    const moving = d?.kind === 'fork' || d?.kind === 'box' || d?.kind === 'pull'
    const id = moving ? d.index : chosen
    const ghost = what === 'push' && id >= 0 && !state.boxes[id] && (!moving || d.onDeck)
    if (ghost) {
      const cursor = d?.cursor || m.cursor
      const r = m.area(cursor)
      const problem = Dock.fit(state, cursor)
      const c = problem ? '#ff7350' : teal
      const end = m.deck.x + m.deck.w
      for (const j of [r.y, r.y + r.h]) p.line(r.x, j, end, j, c, 2, 4)
      p.rect(r.x, r.y, end - r.x, r.h, c + '44')
      p.ctx.globalAlpha = 0.72
      crate(p, m, r.x + 1, r.y + 2, r.w - 2, r.h - 3, id, true)
      p.ctx.globalAlpha = 1
      square(p, r, c)
      stencil(p, mid(r).x, mid(r).y, (problem ? '受阻' : '推入') + q.load[id].number, ink, c, 11)
    }
    for (const [i, b] of q.load.entries()) {
      const slot = state.boxes[i]
      const r = slot ? m.area(slot) : m.carts[i]
      if (!r) continue
      const movingHere = moving && id === i
      if (movingHere && !slot) continue
      if (movingHere) p.ctx.globalAlpha = 0.4
      const arrival = m.motion === 'push' && m.target === i && slot
      const x = arrival ? r.x + (m.deck.x + m.deck.w - r.x - r.w * 0.65) * (1 - fraction) : r.x
      if (slot) {
        crate(p, m, x + 1, r.y + 1, r.w - 2, r.h - 3, i, true)
        const tied = state.bands[i] >= 0
        const loose = tied && Dock.slack(state, i)
        const center = x + r.w * 0.5
        if (tied) {
          const X = x + r.w * 0.67
          drawBand(p, X, r.y, X + (loose ? 7 : 0), r.y + r.h - 2, 4)
          buckle(p, X + (loose ? 4 : 0), r.y + r.h * 0.61, Math.min(1, m.cell * 0.09))
        }
        const n = state.ratchet && tied && state.teeth[i] < 0 ? '挂钩' : loose ? '带松' : tied ? '已系' : b.tag
        stencil(p, center, r.y + r.h * 0.31, String(b.number), ink, paper, 13)
        stencil(p, center, r.y + r.h * 0.68, n, loose ? gold : tied ? teal : light, '#131d34d9', 10)
      } else {
        crate(p, m, r.x, r.y, r.w, r.h, i, true, true)
        stencil(
          p,
          mid(r).x,
          r.y + r.h * 0.66,
          what === 'land' ? String(b.number) : b.number + ' ' + b.tag,
          ink,
          paper,
          11
        )
      }
      p.ctx.globalAlpha = 1
      if (i === id && !moving) square(p, r, gold)
    }
    if (m.hook) belt(p, m, d)
    if (!d) return
    if (moving && d.onDeck && ghost) hand(p, d.x + 9, d.y + 6, 0.83, true)
    else if (moving) {
      const size = round(Math.min(67, m.cell * 4.3))
      crate(p, m, d.x - size * 0.5, d.y - size * 0.42, size, size * 0.84, id, true, true)
      stencil(p, d.x, d.y - 6, String(q.load[id].number), ink, paper)
      hand(p, d.x + size * 0.42, d.y + 2, 0.76, true)
    }
    if (d.kind === 'swipe' && d.key === 'free') {
      buckle(p, d.x, d.y, 1.6)
      hand(p, d.x + 5, d.y + 3, 0.87, true)
    }
  }
  function ready(canvas, m, width, height) {
    const portrait = width / height < 1.08
    const unit = Math.max(1, portrait ? Math.min(width / 276, height / 418) : Math.min(width / 553, height / 340))
    const w = round(width / unit),
      h = round(height / unit)
    const paint = Motorpool.paintwork(m.s),
      plate = Motorpool.current(m.s)
    const room = CampPixel.create(canvas, 593, w, h)
    const bg = document.createElement('canvas')
    const p = CampPixel.create(bg, m.zone * 701 + 113, w, h)
    const front = ['order', 'gate', 'jam'].includes(m.what) || (['close', 'shut'].includes(m.what) && !m.adjust)
    const order = m.what === 'order'
    const floor = round(h * (front ? (portrait ? 0.46 : 0.533) : portrait ? 0.218 : 0.255))
    const booth = round(w * (front ? 0.758 : 0.805))
    const snowing = m.weather.sky.includes('雪')
    Object.assign(m, {
      w,
      h,
      paint,
      plate: plate ? '北 ' + plate.slice(1) : '上南泽',
      unit,
      portrait,
      floor,
      booth,
      front,
      order,
      broken: order && m.s.job.type === 'lock' && m.s.door >= 4 && [0, 6].includes(m.zone),
      snowing,
      wet: snowing || m.weather.storm || m.weather.precip > 0,
      night: !W.daylight(m.s),
      hits: [],
      carts: [],
      pieces: [],
      eyes: [],
      hook: null,
      gauge: null,
      deck: null,
      stain: null,
      squeegee: null,
      van: null,
      paper: null,
      cat: null,
    })
    DockYard.shed(p, m)
    operator(p, m)
    truck(p, m)
    if (front) yard(p, m)
    else if (m.what === 'stack') shelf(p, m)
    else deck(p, m)
    function draw(t, d, f = 1) {
      const { ctx } = room
      ctx.drawImage(bg, 0, 0)
      DockYard.air(room, m, t)
      const c = m.clerk,
        j = m.waterJug
      DockYard.person(room, c.x, c.y, c.k, t, !!m.p?.drop, m.chat)
      DockYard.thermos(room, j.x, j.y, j.k)
      for (let i = 0; i < 3; i++) {
        const tick = (i * 5 + t) % 19
        room.rect(j.x - 10 + Math.sin(tick * 0.37) * 2, j.y - 11 * j.k - tick, 2, 2, '#fffce861')
      }
      if (front) {
        const a = m.cat
        DockYard.cat(room, a.x, a.y, a.k, t, m.pet)
        if (m.van) {
          const closed = !m.p?.open
          const pull = d?.kind === 'swipe' ? d.amount : 0
          const jam = m.what === 'jam'
          room.placed(m.van.x, m.van.y, m.van.k, () => {
            const lock = m.p?.shut && d?.key !== 'reopen'
            DockYard.shutter(room, m, jam ? 0.23 : lock ? 0 : closed ? pull : 1 - pull)
            if (lock || m.broken) DockYard.latch(room, m, pull)
            if (jam) {
              const r = m.door,
                k = m.p.jam
              const x = r.x + r.w * 0.29 - pull * 27,
                y = r.y + r.h - 29
              crate(room, m, x, y, 51, 30, k, true)
              drawBand(room, x + 16, y + 2, x + 7, y + 28)
              stencil(room, x + 31, y + 11, String(m.q.load[k].number), ink, paper, 11)
            }
          })
          if (d?.kind === 'swipe') hand(room, d.x + 5, d.y + 6, 1.08, true)
        }
      } else if (m.what === 'stack') shelfFrame(room, m, d, f)
      else {
        const sliding = d?.kind === 'swipe' && ['mat', 'roll'].includes(d.key)
        const amount = sliding ? d.amount : 0
        const portion = m.p.mat ? 1 - amount : amount
        cloth(room, m, portion)
        if (m.squeegee) {
          const a = d?.kind === 'blade' ? d : m.squeegee
          squeegee(room, a.x, a.y)
        }
        if (sliding || d?.kind === 'blade') hand(room, d.x + 8, d.y + 3, 0.86, true)
        freight(room, m, d, f)
      }
    }
    draw(0)
    return draw
  }
  globalThis.DockArt = Object.freeze({ ready })
})()

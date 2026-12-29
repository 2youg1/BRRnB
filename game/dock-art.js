;(() => {
  'use strict'
  const ink = '#111c30',
    navy = '#23334b',
    steel = '#6f8fa3',
    ice = '#cedfdc',
    snow = '#f6f2d8'
  const gold = '#ffbf58',
    sun = '#ffea98',
    rust = '#ae453a',
    red = '#ee603d',
    teal = '#338a87'
  const rect = (x, y, w, h, c) => `<path d="M${x} ${y}h${w}v${h}h-${w}Z" fill="${c}"/>`
  const path = (d, c) => `<path d="${d}" fill="${c}"/>`
  const at = (x, y, b, scale = 1) => `<g transform="translate(${x} ${y}) scale(${scale})">${b}</g>`
  const anim = (name, body) => `<g class="dk-${name}">${body}</g>`
  const many = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
  const label = (x, y, size, c, t) =>
    `<text x="${x}" y="${y}" fill="${c}" font-size="${size}" font-family="Fusion Pixel SC,sans-serif" text-anchor="middle">${t}</text>`
  const svg = (w, h, body) =>
    `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`
  const colors = [
    ['#eb7047', '#84362e', '#ffd39c'],
    ['#39a498', '#165160', '#aff2d9'],
    ['#d29c49', '#745036', '#ffe2a2'],
  ]
  const panel = (x, y, w, h, c, shine = ice) =>
    rect(x, y, w, h, ink) + rect(x + 1, y + 1, w - 2, h - 2, c) + rect(x + 1, y + 1, w - 2, 1, shine)
  const bolts = (x, y) => rect(x, y, 3, 3, ink) + rect(x + 1, y, 1, 2, ice)
  const stripe = (x, y, n) =>
    at(x, y, rect(0, 0, n * 7, 5, ink) + many(n, (i) => at(i * 7, 0, path('M0 0h4l3 5H3Z', gold))))
  function skyline(day, zone) {
    const far = day ? '#8098ac' : '#37456a'
    const bg = day ? '#526f89' : '#233056'
    const glow = day ? '#ffe7b3' : '#f3af62'
    const clouds = many(6, (i) =>
      rect((i * 57) % 299, ((i * 11) % 32) + 1, 19 + i * 2, 2, day ? '#e5e6df' : '#4a5076')
    )
    let sky =
      '<defs><linearGradient id="dk-sky" x2="0" y2="1">' +
      (day ? ['#6c95b0', '#ffc59a', '#9db6c0'] : ['#151e42', '#67547c', '#d28075'])
        .map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`)
        .join('') +
      '</linearGradient></defs>' +
      rect(0, 0, 308, 80, 'url(#dk-sky)') +
      clouds +
      '<circle cx="73" cy="31" r="11" fill="' +
      (day ? sun : ice) +
      '"/>' +
      many(25, (i) => {
        const h = (i * 19 + zone * 17) % 23
        return rect(13 * i, 50 - h, 11 + (i % 4), 12 + h, far) + rect(i * 13 + 1, 51 - h, 4, 2, glow)
      })
    sky += rect(0, 58, 308, 16, bg) + many(36, (i) => rect(i * 9 + (zone % 4), 61, 5, 3, i % 3 ? far : glow))
    if ([4, 12, 16, 17].includes(zone)) {
      return (
        sky +
        rect(0, 54, 102, 8, navy) +
        rect(0, 53, 102, 2, ice) +
        many(
          3,
          (i) =>
            rect(i * 41, 55, 5, 21, navy) + rect(20 + i * 41, 17, 2, 35, bg) + rect(6 + i * 41, 18, 27, 1, bg)
        ) +
        rect(0, 21, 100, 1, bg) +
        anim(
          'train',
          rect(3, 35, 87, 17, '#bbcec7') +
            rect(3, 46, 87, 3, rust) +
            rect(3, 34, 85, 3, navy) +
            many(8, (i) => rect(6 + 10 * i, 38, 8, 7, navy) + rect(7 + 10 * i, 39, 5, 4, glow)) +
            rect(88, 40, 6, 12, ice) +
            rect(90, 43, 3, 4, navy) +
            rect(90, 48, 4, 2, sun)
        ) +
        at(
          37,
          9,
          panel(0, 0, 20, 17, bg) + rect(2, 2, 16, 13, ice) + rect(9, 4, 2, 6, ink) + rect(11, 8, 4, 2, rust)
        )
      )
    }
    if ([10, 22].includes(zone)) {
      return (
        sky +
        at(
          15,
          19,
          rect(9, 16, 11, 36, bg) +
            path('M0 4H29L23 18H6Z', navy) +
            rect(3, 5, 23, 5, glow) +
            rect(9, 2, 10, 2, ice) +
            rect(14, -7, 1, 10, bg) +
            anim('beacon', rect(13, -8, 3, 3, red))
        ) +
        anim(
          'flight',
          at(
            44,
            15,
            path('M0 4H4L9 8H22L14 0H18L32 8H42L48 11L45 13H29L21 19H17L21 13H7Z', navy) +
              rect(4, 7, 5, 3, rust) +
              rect(36, 9, 5, 2, snow)
          )
        )
      )
    }
    if ([8, 9, 19, 21].includes(zone)) {
      return (
        sky +
        path('M0 30L24 13L64 46L80 32L96 49V66H0Z', bg) +
        path('M10 23L24 13L42 28L27 21L20 25L17 22Z', ice) +
        many(7, (i) =>
          at(
            i * 15,
            37 - ((i * 19) % 13),
            path('M9 0L1 17H5L0 26H19L14 17H17Z', navy) + path('M9 0L4 10H7L9 8L13 10Z', ice)
          )
        )
      )
    }
    if (![0, 1, 5, 6, 7, 13, 18].includes(zone)) {
      return (
        sky +
        many(3, (i) =>
          at(
            3 + i * 30,
            10 + ((i * 17) % 22),
            rect(0, 0, 22, 50, bg) +
              rect(2, -3, 7, 3, bg) +
              many(9, (j) =>
                rect(3 + (j % 3) * 6, 5 + Math.floor(j / 3) * 9, 4, 5, (j + zone + i) % 3 ? far : glow)
              )
          )
        ) +
        rect(0, 54, 104, 6, navy) +
        rect(0, 54, 104, 2, ice) +
        rect(51, 60, 5, 14, navy) +
        rect(86, 60, 4, 14, navy) +
        panel(53, 47, 24, 7, rust) +
        rect(68, 44, 7, 4, navy) +
        rect(75, 50, 3, 2, sun)
      )
    }
    sky += at(
      20,
      10,
      path('M0 54L7 16H9L6 54ZM7 16H10L24 54H18ZM-21 11H53V15H-21ZM6 3H9V27H6Z', bg) +
        path('M-13 11L7 0L43 11H40L7 2L-10 11ZM20 12L29 4H31L23 12Z', bg) +
        rect(-16, 15, 11, 8, bg) +
        rect(13, 16, 4, 3, bg) +
        rect(48, 14, 1, 13, bg) +
        rect(45, 27, 6, 3, bg) +
        anim('beacon', rect(6, 0, 3, 2, red))
    )
    sky += at(52, 48, path('M0 9H37L29 15H5ZM9 8V3H18V8ZM15 2V-5H16V2Z', navy) + rect(10, 4, 5, 2, sun))
    return sky
  }
  function shed(drop) {
    let shop = rect(216, 10, 92, 89, '#723c40') + many(10, (i) => rect(218 + i * 10, 12, 2, 78, '#96514b'))
    shop +=
      rect(209, 6, 99, 8, ink) + rect(209, 5, 99, 3, ice) + rect(215, 4, 67, 1, snow) + rect(213, 13, 95, 4, rust)
    shop += panel(227, 16, 72, 18, teal) + label(263, 29, 11, snow, drop ? '收 货 口' : '配 载 口')
    shop += rect(224, 34, 78, 57, ink) + rect(228, 38, 70, 53, navy) + rect(232, 44, 27, 34, '#513c43')
    shop += many(5, (i) => rect(229, 37 + i * 4, 68, 3, '#486078') + rect(229, 37 + i * 4, 68, 1, steel))
    shop += rect(262, 59, 35, 30, '#895643') + many(3, (i) => panel(264 + i * 11, 60, 10, 10, '#cb8760', gold))
    shop +=
      rect(223, 41, 4, 50, gold) +
      rect(299, 41, 4, 50, gold) +
      rect(241, 35, 44, 2, sun) +
      path('M241 37H285L310 95H213Z', '#ffd56828') +
      rect(217, 90, 91, 5, ice) +
      stripe(217, 95, 13)
    return shop
  }
  function clerk(drop) {
    const jacket = drop ? '#4f9e9a' : red
    const boots =
      rect(5, 32, 21, 15, ink) +
      rect(14, 39, 4, 9, navy) +
      rect(3, 44, 10, 4, ink) +
      rect(18, 44, 11, 4, ink) +
      rect(4, 43, 6, 2, steel) +
      rect(20, 43, 6, 2, steel)
    const vest =
      panel(3, 15, 24, 22, jacket, gold) +
      rect(6, 19, 3, 14, sun) +
      rect(20, 19, 3, 14, sun) +
      rect(3, 29, 24, 3, sun) +
      rect(14, 18, 2, 18, navy) +
      rect(4, 16, 20, 4, ink) +
      rect(4, 18, 17, 2, teal)
    const face =
      rect(5, 5, 17, 12, ink) +
      rect(6, 7, 13, 8, '#e09b6b') +
      rect(5, 8, 10, 5, '#ffd294') +
      rect(9, 9, 1, 3, ink) +
      rect(14, 9, 1, 3, ink) +
      rect(11, 14, 4, 1, '#873e39') +
      rect(17, 11, 3, 2, '#ffb882') +
      rect(3, 5, 20, 3, gold) +
      rect(6, 1, 15, 4, '#ee963a') +
      rect(8, 0, 11, 2, gold) +
      rect(8, 3, 4, 1, sun)
    const hand =
      rect(-1, 21, 6, 13, ink) + rect(-1, 23, 4, 6, steel) + rect(22, 25, 8, 9, ink) + rect(22, 25, 7, 4, steel)
    const pad = anim(
      'check',
      at(
        -4,
        19,
        panel(0, 0, 15, 15, '#78463d') +
          rect(2, 2, 11, 11, snow) +
          rect(5, 0, 6, 3, steel) +
          many(3, (i) => rect(3, 5 + i * 2, 7, 1, navy)) +
          rect(10, 9, 3, 3, rust) +
          rect(11, 8, 5, 4, ink)
      )
    )
    return (
      boots +
      vest +
      hand +
      anim('nod', face) +
      pad +
      anim('breath', path('M4 14H-1V16H-6V12H-10V9H-5V11H0V13H4Z', '#f8f7deaf'))
    )
  }
  function cat() {
    return (
      anim('tail', path('M15 15H22V11H25V5H22V3H27V13H25V18H15Z', '#f7be70')) +
      rect(3, 7, 16, 12, ink) +
      rect(4, 7, 14, 9, '#e99150') +
      rect(4, 3, 10, 10, gold) +
      path('M4 5V0L9 5H10L14 0V6Z', gold) +
      rect(5, 7, 2, 2, ink) +
      rect(11, 7, 2, 2, ink) +
      rect(8, 10, 2, 1, rust) +
      rect(8, 11, 3, 6, snow) +
      rect(4, 17, 4, 2, snow) +
      rect(13, 17, 5, 2, snow)
    )
  }
  function cargoDoors(p) {
    if (!p || p.drop) return ''
    return p.boxes
      .map((r, i) => ({ r, i }))
      .sort((a, b) => a.r.x - b.r.x)
      .map(({ r, i }) => {
        const x = 15 + Math.round((r.y * 82) / p.plan.width)
        const offset = Math.floor(((r.x + r.w) * 12) / p.plan.length)
        const w = Math.floor((r.h * 82) / p.plan.width)
        const [color, dark, light] = colors[i]
        return at(
          x,
          31 + offset,
          panel(0, 0, w, 34, dark, light) +
            rect(2, 2, w - 4, 25, color) +
            many(4, (k) => rect(2, 4 + 6 * k, w - 4, 3, dark)) +
            rect(4, 0, 4, 34, navy) +
            rect(w - 8, 0, 4, 34, navy) +
            rect(3, 16, 6, 6, ice) +
            rect(w - 9, 16, 6, 6, ice) +
            rect(Math.floor(w / 2) - 7, 10, 14, 13, snow) +
            label(Math.floor(w / 2), 20, 10, ink, p.plan.load[i].number)
        )
      })
      .join('')
  }
  function truck(show, jam, loose, worn, p) {
    const outline =
      path('M0 10H4V5H10V1H102V5H108V10H112V88H0Z', ink) +
      rect(4, 10, 104, 72, steel) +
      rect(7, 5, 98, 9, ice) +
      rect(10, 4, 92, 3, snow) +
      rect(11, 10, 90, 68, ink) +
      rect(8, 85, 15, 12, ink) +
      rect(89, 85, 15, 12, ink) +
      rect(-4, 83, 120, 6, ink) +
      panel(-2, 82, 116, 5, steel) +
      stripe(4, 82, 5) +
      stripe(73, 82, 5) +
      panel(41, 81, 30, 8, gold) +
      label(56, 87, 6, ink, '南·07')
    const frame = many(2, (i) =>
      at(
        i * 99,
        0,
        panel(0, 12, 13, 69, '#93aab3') +
          panel(-6 + i * 15, 63, 10, 18, rust) +
          rect(-4 + i * 15, 65, 6, 5, '#ff8162') +
          rect(-4 + i * 15, 73, 6, 4, sun) +
          rect(2, 15, 8, 3, gold) +
          rect(2, 57, 9, 2, navy) +
          rect(3, 20, 4, 34, steel) +
          panel(-6 + i * 20, 27, 4, 16, steel) +
          rect(-3 + i * 14, 31, 6, 2, navy)
      )
    )
    const doors = many(2, (i) =>
      at(
        13 + 43 * i,
        12,
        panel(0, 0, 43, 66, '#a4bcc0', snow) +
          rect(2, 2, 38, 38, '#c8d7d3') +
          many(5, (k) => rect(4, 5 + k * 7, 34, 1, '#e8ece0') + rect(4, 6 + k * 7, 34, 1, '#829da9')) +
          rect(1, 40, 41, 7, rust) +
          rect(1, 40, 41, 2, red) +
          rect(1, 43, 41, 1, gold) +
          panel(12 + i * 12, 1, 5, 64, steel) +
          many(2, (k) => panel(i ? 35 : 0, 7 + k * 46, 8, 6, navy)) +
          bolts(13 + i * 12, 11) +
          bolts(13 + i * 12, 49)
      )
    )
    const handle =
      rect(33, 56, 46, 18, ink) +
      rect(35, 57, 42, 4, steel) +
      panel(38, 61, 36, 8, worn ? '#b96349' : gold, sun) +
      many(5, (i) => rect(44 + 5 * i, 63, 2, 4, '#995438')) +
      rect(45, 71, 22, 2, steel)
    const interior =
      rect(12, 12, 88, 67, navy) +
      path('M13 12L26 25V66L13 79ZM99 12L86 25V66L99 79Z', steel) +
      rect(26, 25, 60, 42, ink) +
      path('M26 64H86L99 79H13Z', '#557387') +
      many(5, (i) => rect(26 + 15 * i, 64, 1, 14, ice)) +
      rect(36, 13, 40, 2, sun)
    const gate = !show
      ? anim('door', doors + handle)
      : interior + cargoDoors(p) + rect(7, 3, 98, 8, steel) + rect(7, 4, 98, 3, ice)
    const wedge = jam
      ? anim(
          'jammed',
          panel(66, 59, 31, 20, rust, gold) +
            panel(68, 61, 24, 16, gold, sun) +
            rect(72, 63, 14, 11, snow) +
            label(79, 72, 9, ink, loose)
        )
      : ''
    return outline + gate + frame + wedge
  }
  function yard(s, drop, raised = false, jam = 0, p) {
    const z = drop ? s.job.to : s.loc
    const day = W.daylight(s)
    const weather = W.weather(s, s.t, z)
    let body =
      skyline(day, z) +
      rect(0, 73, 308, 53, '#3b5067') +
      rect(0, 73, 308, 3, steel) +
      many(29, (i) => rect((i * 59) % 304, 79 + ((i * 33) % 47), 4 + (i % 6), 1, i % 2 ? steel : navy)) +
      path('M70 126L107 80H110L76 126ZM190 80H194L234 126H227Z', '#d49852') +
      shed(drop)
    body +=
      rect(0, 48, 43, 47, navy) +
      rect(1, 50, 40, 32, '#355375') +
      many(6, (i) => rect(i * 7, 51, 3, 33, '#496987')) +
      stripe(0, 83, 6) +
      rect(0, 45, 44, 4, ice) +
      panel(5, 54, 28, 20, teal) +
      label(19, 69, 13, snow, String(z + 1).padStart(2, '0'))
    body +=
      rect(4, 102, 66, 4, ink) +
      rect(20, 94, 42, 6, steel) +
      many(2, (i) => panel(15 + i * 39, 99, 6, 6, steel)) +
      panel(13, 84, 48, 14, '#b07045', sun) +
      rect(18, 87, 8, 3, navy) +
      rect(50, 87, 8, 3, navy) +
      panel(42, 70, 24, 18, teal) +
      rect(45, 76, 18, 4, navy) +
      rect(50, 73, 8, 3, snow) +
      at(18, 66, cat()) +
      rect(69, 108, 164, 5, navy) +
      rect(85, 105, 130, 7, ink) +
      at(98, 12, truck(raised, !!jam, jam, s.door >= 4, p)) +
      rect(233, 109, 41, 4, ink) +
      at(237, 61, clerk(drop))
    body += at(
      273,
      79,
      rect(4, 23, 17, 7, ink) +
        panel(0, 0, 24, 26, teal) +
        rect(2, 3, 20, 6, navy) +
        rect(6, 3, 10, 3, snow) +
        stripe(1, 13, 3) +
        rect(5, 21, 14, 2, navy)
    )
    body +=
      path('M0 116H11V114H20V118H57V120H62V126H0ZM257 126V122H276V119H295V113H308V126Z', ice) +
      rect(4, 113, 8, 2, snow) +
      rect(279, 118, 16, 2, snow)
    if (!day) body += rect(0, 0, 308, 126, '#08133433') + path('M240 36H285L308 112H214Z', '#ffe3a72e')
    if (weather.storm || weather.sky === '小雪')
      body += anim(
        'flakes',
        many(49, (i) => rect((i * 103) % 307, (i * 37) % 127, 1, weather.storm ? 4 : 1, snow))
      )
    return svg(308, 126, body)
  }
  function cargo(kind, which, top = false, number = '') {
    const [color, dark, light] = colors[which]
    const rim = panel(0, 8, 56, 27, steel) + rect(2, 10, 52, 21, dark)
    let pieces
    if (kind === 'fish') {
      pieces =
        rect(3, 8, 50, 20, '#91d6dd') +
        many(3, (i) =>
          at(
            4,
            8 + i * 6,
            path('M0 0L8 2L15 0H34L43 3L34 6H15L8 4L0 6Z', '#346284') +
              rect(13, 3, 22, 2, ice) +
              rect(35, 1, 3, 2, ink)
          )
        ) +
        many(11, (i) => rect(4 + ((13 * i) % 43), 9 + ((i * 8) % 16), 3, 2, snow))
    } else if (kind === 'linen') {
      pieces = many(4, (i) =>
        at(
          3 + 25 * (i % 2),
          6 + 11 * Math.floor(i / 2),
          panel(0, 0, 24, 11, snow) + rect(3, 3, 16, 2, ice) + rect(14, 1, 4, 9, '#7bb8b1')
        )
      )
    } else if (kind === 'apple') {
      pieces = many(12, (i) =>
        at(
          5 + (i % 6) * 8,
          8 + 9 * Math.floor(i / 6),
          rect(0, 2, 7, 6, i % 3 ? red : gold) + rect(2, 1, 4, 1, sun) + rect(4, 0, 2, 2, '#6daa62')
        )
      )
    } else if (kind === 'case') {
      pieces =
        panel(4, 4, 48, 23, steel) +
        panel(6, 6, 44, 19, navy) +
        panel(20, 2, 16, 5, steel) +
        many(2, (i) => panel(8 + 33 * i, 6, 6, 18, steel)) +
        rect(20, 11, 16, 11, snow) +
        label(28, 20, 10, ink, number)
    } else if (kind === 'bag') {
      pieces = many(3, (i) =>
        at(
          4 + i * 16,
          4 + (i === 1 ? 0 : 4),
          panel(4, 0, 8, 6, steel) +
            panel(0, 3, 15, 18, i === 1 ? teal : color) +
            rect(5, 5, 2, 14, light) +
            rect(9, 5, 2, 14, light)
        )
      )
    } else {
      pieces = many(3, (i) =>
        at(
          3 + 17 * i,
          i === 1 ? 2 : 7,
          panel(0, 0, 16, 22, i === 1 ? gold : '#cb7c4e') +
            rect(6, 1, 4, 20, '#ffda98') +
            rect(2, 6, 7, 5, snow) +
            rect(2, 7, 4, 2, navy)
        )
      )
    }
    const edge =
      panel(1, 26, 54, 8, color, light) +
      rect(4, 28, 8, 3, dark) +
      rect(44, 28, 8, 3, dark) +
      many(2, (i) => rect(1 + 51 * i, 9, 3, 23, steel) + bolts(1 + 51 * i, 24))
    if (!top) return svg(56, 36, rim + pieces + edge)
    let lid =
      panel(2, 9, 52, 19, color, light) +
      many(6, (i) => rect(6 + i * 8, 12, 4, 12, dark)) +
      rect(6, 16, 44, 4, light)
    if (kind === 'case')
      lid =
        panel(6, 13, 44, 9, red, gold) +
        rect(10, 9, 16, 17, snow) +
        rect(11, 10, 14, 15, rust) +
        label(18, 21, 11, snow, number) +
        many(6, (i) => rect(28 + i * 3, 14, 1, 6, ink))
    if (kind === 'linen')
      lid =
        panel(6, 7, 44, 22, snow) + many(3, (i) => rect(10, 10 + i * 5, 30, 2, ice)) + rect(31, 8, 6, 20, color)
    if (kind === 'move')
      lid = many(2, (i) =>
        at(7 + i * 24, 8, path('M0 0H19V6H7V20H0Z', color) + rect(1, 1, 16, 2, light) + rect(1, 3, 2, 15, light))
      )
    return svg(56, 36, lid)
  }
  function surround(q) {
    const w = q.length * 12,
      h = q.width * 12
    let shell =
      panel(1, 5, w + 13, h + 14, steel) +
      rect(4, 8, w + 7, h + 8, ink) +
      many(2, (i) =>
        at(
          3,
          i ? h + 11 : 2,
          panel(w - 51, 0, 32, 11, navy) +
            many(8, (k) => rect(w - 50 + k * 4, 1, 2, 10, ink)) +
            panel(0, i ? 1 : 3, w + 9, 7, steel) +
            rect(3, i ? 3 : 5, w, 2, navy) +
            many(Math.floor(q.length / 2), (k) =>
              at(
                8 + 24 * k,
                i ? 1 : 3,
                panel(0, 0, 11, 7, ice) + rect(2, 2, 7, 3, navy) + rect(3, 3, 5, 1, gold) + bolts(0, 2)
              )
            ) +
            rect(w, i ? 3 : 5, 6, 2, red)
        )
      ) +
      many(3, (i) => panel(1, 17 + i * (h / 2 - 10), 7, 9, steel) + bolts(3, 20 + i * (h / 2 - 10)))
    shell += at(
      w + 9,
      11,
      rect(0, 0, 6, h + 2, ink) +
        rect(1, 1, 2, h, steel) +
        many(2, (i) =>
          at(
            4,
            i ? h / 2 + 2 : 0,
            panel(0, 0, 15, h / 2 - 1, steel) +
              panel(3, 2, 11, h / 2 - 6, navy) +
              many(3, (k) => rect(5 + k * 3, 5, 1, h / 2 - 12, steel)) +
              rect(6, i ? 5 : h / 2 - 9, 7, 2, gold) +
              panel(6, Math.floor(h / 4) - 5, 7, 9, steel) +
              rect(8, Math.floor(h / 4) - 3, 3, 5, ink) +
              many(2, (j) => panel(-3, 2 + j * (h / 2 - 11), 6, 7, steel) + bolts(-2, 4 + j * (h / 2 - 11)))
          )
        ) +
        panel(-1, h / 2 - 5, 6, 12, steel) +
        rect(0, h / 2 - 2, 3, 6, ink)
    )
    return svg(w + 30, h + 24, shell)
  }
  function deck(s, p) {
    const { bed, locker, length, width } = p.plan
    const w = length * 12,
      h = width * 12
    let art = Cargo.floorGrid(p.plan)
    if (p.mat) {
      art +=
        '<defs><pattern id="dk-weave" width="6" height="6" patternUnits="userSpaceOnUse">' +
        rect(0, 0, 6, 6, '#2b6575') +
        rect(0, 0, 2, 2, '#397985') +
        rect(3, 3, 2, 2, '#397985') +
        rect(2, 1, 1, 3, '#25536a') +
        rect(5, 4, 1, 2, '#25536a') +
        '</pattern></defs>' +
        rect(0, 0, w, h, 'url(#dk-weave)') +
        many(3, (i) => at(11 + i * 34, 0, path('M0 0H3L2 42L7 55L6 67L12 98H9L4 65L5 56L0 43Z', '#1229424a'))) +
        many(2, (i) => rect(0, i === 0 ? 1 : h - 3, w, 2, '#3c8081')) +
        many(2, (i) => rect(i === 0 ? 1 : w - 3, 3, 2, h - 6, '#4d8988')) +
        (s.odor || (p.drop && p.plan.kit[2] === 'fish' && !s.liner)
          ? at(
              w - 56,
              h - 41,
              path(
                'M0 8H7V4H13V0H18V6H29V10H37V21H31V25H33V34H27V32H21V24H7V19H1Z M44 12H46V16H44Z M4 28H10V33H4Z',
                '#0e344ccf'
              ) +
                rect(6, 10, 4, 1, ice) +
                rect(30, 19, 4, 1, steel) +
                rect(21, 8, 3, 1, ice)
            )
          : '') +
        many(width, (i) => rect(0, i * 12, w, 1, '#87c6c795')) +
        many(length, (i) => rect(i * 12, 0, 1, h, '#87c6c795')) +
        many(length, (i) => rect(i * 12 + 3, 3, 6, 1, ice) + rect(i * 12 + 3, h - 4, 6, 1, ice))
    }
    if (bed) art += at(bed.x * 12, bed.y * 12, Cargo.bedding(s.bed, bed.w * 12, bed.h * 12))
    if (locker) art += at(locker.x * 12, locker.y * 12, Cargo.toolbox())
    return svg(w, h, art)
  }
  function crate(i, r, band) {
    const [c, d, l] = colors[i]
    const w = r.w * 12,
      h = r.h * 12
    let art =
      panel(1, 1, w - 2, h - 2, d) +
      panel(3, 3, w - 6, h - 6, c, l) +
      many(w / 6 - 2, (j) => rect(6 * j + 7, 7, 2, h - 14, d) + rect(6 * j + 9, 7, 1, h - 14, l)) +
      many(
        2,
        (j) =>
          rect(4, 6 + (h - 16) * j, w - 8, 4, steel) +
          rect(4, 6 + (h - 16) * j, w - 8, 1, ice) +
          bolts(5, 6 + (h - 16) * j) +
          bolts(w - 8, 6 + (h - 16) * j)
      )
    if (band !== null) {
      const end = band ? w - 9 : w - 17
      for (const x of [10, end])
        art +=
          panel(x - 2, 2, 5, h - 4, band ? navy : gold) +
          panel(x - 4, h / 2 - 5, 9, 10, steel) +
          rect(x - 2, h / 2 - 2, 5, 4, ink)
    }
    return svg(w, h, art)
  }
  function ratchet(ring) {
    const x = ring * 38 + 19
    return svg(
      114,
      33,
      panel(1, 0, 112, 33, '#9f613b', gold) +
        many(8, (i) => rect(6 + 14 * i, 3, 5, 27, '#754334')) +
        rect(5, 13, 104, 5, steel) +
        rect(5, 13, 104, 2, ice) +
        rect(x - 5, 0, 10, 33, snow) +
        rect(x - 2, 0, 4, 33, red) +
        panel(43, 15, 28, 16, steel) +
        panel(46, 18, 22, 11, navy) +
        rect(49, 22, 16, 4, gold)
    )
  }
  globalThis.DockArt = Object.freeze({ yard, cargo, deck, surround, crate, ratchet })
})()

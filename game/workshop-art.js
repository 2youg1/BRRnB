;(() => {
  'use strict'
  const ink = '#0b1424',
    shadow = '#132038',
    steel = '#628198',
    ice = '#d7e7ed',
    sun = '#ffcc78',
    gold = '#d78736',
    fire = '#a4422b',
    mint = '#8af3cd',
    white = '#fff3cd'
  const grime = ['#000b1b36', '#bed8ff2b', '#f8c57723', '#1126442f']
  const bright = ['#ffebbc4d', '#fdf8db94', '#fff9cc5e']
  const bodies = [
    ['#634331', '#b26b2e', '#e99d39', '#ffc962', '#fff6ac'],
    ['#395270', '#6b8ea3', '#97bdc9', '#bdd8dc', '#fff5db'],
    ['#193844', '#256369', '#408789', '#76af9f', '#c3eddf'],
    ['#60303b', '#9a3e3a', '#ce6049', '#f28262', '#ffdfac'],
    ['#453245', '#75445a', '#a45c69', '#de8a81', '#f7c7af'],
    ['#222c42', '#354867', '#486489', '#6a93b2', '#add6e4'],
  ]
  const color = (skin) => bodies[[0, 1, 2, 4, 4, 3, 1, 0, 2, 0, 5, 1, 1, 5, 2, 3, 1][skin] ?? 1]
  const sedan = (skin) => [0, 5, 15].includes(skin)
  const pickup = (skin) => [2, 7, 14].includes(skin)
  function sheet(p, x, y, w, h, c, depth = 3) {
    const { rect, patch } = p
    rect(x - 1, y - 1, w + 2, h + depth + 2, ink)
    rect(x, y, w, h + depth, '#192738')
    rect(x, y, w, h, c)
    rect(x, y, w, 1, '#ffe8cd73')
    rect(x, y + 1, 1, h - 1, '#e4f3fd4d')
    rect(x + w - 2, y + 1, 2, h - 1, '#0611284d')
    rect(x, y + h - 1, w, 1, '#05162f63')
    patch(x, y, w, h, grime, (w * h) / 61)
  }
  function hex(p, x, y, r, c) {
    const { shape, line } = p
    const n = Math.round(r * 0.55)
    shape([x - r, y - n, x, y - r, x + r, y - n, x + r, y + n, x, y + r, x - r, y + n], c)
    line(x - r, y - n, x, y - r, '#fffedd89')
    line(x + r, y + n, x, y + r, '#06142a88')
  }
  function bolt(p, x, y, r, tight = false, off = false) {
    const { ellipse, line } = p
    ellipse(x, y + 2, r + 3, r + 2, '#0b1526aa')
    ellipse(x, y, r + 2, r + 2, '#2f4051')
    ellipse(x, y, r + 1, r + 1, off ? '#697882' : '#a2b0b4')
    ellipse(x, y, r, r, ink)
    if (off) {
      for (let j = 0; j < 3; j++) line(x - r + 2, y + j * 2, x + r - 2, y + j * 2 - 4, '#acb2bc42')
      return
    }
    hex(p, x, y + 2, r, '#4e545a')
    hex(p, x, y, r, tight ? '#7b887c' : '#b5bfc0')
    hex(p, x, y, r * 0.6, '#65717d')
    hex(p, x, y, r * 0.4, '#364056')
    if (tight) line(x, y - 1, x + r + 3, y - 2, sun, 2)
  }
  function tag(p, x, y, text, c = '#182331', fg = white, size = 12) {
    const w = Math.ceil(text.split('').reduce((t, v) => t + (v.charCodeAt(0) < 128 ? 0.58 : 1), 0) * size) + 10
    p.rect(x - w / 2, y - size / 2 - 2, w, size + 5, c)
    p.label(x, y, text, size, fg)
  }
  function wire(p, points, width = 3, c = ink) {
    p.path(points, c, width)
    p.path(
      points.map((n, i) => (i % 2 ? n - 1 : n)),
      '#c7d8df32',
      1
    )
  }
  function lamp(p, x, y, r = 16) {
    const { line, rect, shape, ellipse, halo } = p
    line(x, 0, x, y - 12, ink, 2)
    rect(x - 4, y - 14, 8, 7, '#1c2738')
    rect(x - 2, y - 12, 2, 6, '#51617a')
    shape([x - r, y - 3, x - 6, y - 9, x + 6, y - 9, x + r, y - 3, x + r, y, x - r, y], ink)
    line(x - r + 1, y - 3, x - 6, y - 8, '#8f7a71')
    rect(x - r, y - 2, 2 * r, 1, '#69534c')
    ellipse(x, y, r - 2, 2, '#efa65f')
    shape([x - r, y, x + r, y, x + r * 4, y + 114, x - r * 4, y + 114], '#ffbf6611')
    halo(x, y + 18, r * 4, '#eb8f3539')
    halo(x, y + 3, r * 2, '#ff9b3659')
    halo(x, y + 1, r, '#ffc6439c')
    rect(x - r + 2, y, 2 * r - 4, 2, sun)
    rect(x - r + 5, y, 2 * r - 10, 2, '#fffdda')
  }
  function hoist(p, x, y, level, color = '#943b36') {
    const { rect, patch, line } = p
    sheet(p, x - 12, y - 181, 24, 182, color)
    rect(x - 7, y - 177, 11, 177, '#1e2c3e')
    rect(x - 6, y - 174, 5, 174, '#566277')
    rect(x - 5, y - 172, 2, 172, '#9caeb2')
    for (let j = -170; j < 0; j += 9) rect(x + 6, y + j, 3, 3, ink)
    rect(x - 18, y - 4, 36, 7, ink)
    rect(x - 17, y - 4, 33, 3, '#536075')
    for (let j = -33; j < 0; j += 8) line(x - 12, y + j, x - 8, y + j - 4, '#f2b04e', 3)
    const h = y - 14 - level
    sheet(p, x - 15, h - 12, 30, 22, '#bd743c')
    rect(x - 20, h - 6, 40, 10, shadow)
    rect(x - 20, h - 6, 40, 6, '#717b82')
    patch(x - 12, y - 148, 22, 120, grime, 82)
  }
  function rack(p, x, y, width, harbor) {
    const { rect, rand, patch, pick, ellipse, line } = p
    rect(x, y - 128, width, 129, ink)
    for (let i = 0; i < 3; i++) {
      const v = y - i * 42
      rect(x, v - 39, width, 34, '#1b2636')
      rect(x, v - 20, width, 16, '#313746')
      for (let j = 4; j < width - 16;) {
        const w = 10 + rand(18)
        if (i === 1 && w > 18) {
          ellipse(x + j + 9, v - 14, 10, 10, '#485061')
          ellipse(x + j + 9, v - 13, 9, 9, ink)
          ellipse(x + j + 9, v - 13, 6, 6, '#697180')
          ellipse(x + j + 9, v - 12, 5, 5, '#21293b')
          rect(x + j + 5, v - 22, 6, 1, steel)
          j += 22
        } else if (w > 16) {
          const h = 10 + rand(14)
          const c = harbor ? pick(['#2c4e59', '#745650', '#824c37']) : pick(['#77574b', '#936449', '#865944'])
          sheet(p, x + j, v - 4 - h, w, h, c, 1)
          rect(x + j + w * 0.4, v - 4 - h, 3, h, '#d9af7745')
          rect(x + j + 3, v - 10, 7, 4, '#ccb395')
          rect(x + j + 5, v - 9, 4, 1, '#665047')
          j += w + 2
        } else {
          const h = 14 + rand(13)
          sheet(p, x + j, v - 4 - h, 9, h, pick(['#345764', '#8f372e', '#ab7933', '#275061']), 1)
          rect(x + j + 1, v - 4 - h - 4, 4, 4, '#ba6642')
          rect(x + j + 1, v - 12, 7, 6, '#bba77a')
          j += 12
        }
      }
      rect(x, v - 4, width, 2, '#6a7882')
      rect(x, v - 2, width, 2, '#2a3344')
      patch(x, v - 5, width, 3, grime, width / 3)
    }
    for (let j = 0; j < width; j += 84) {
      rect(x + j, y - 130, 5, 130, '#35475c')
      rect(x + j, y - 130, 1, 130, '#77838a')
      for (let k = 8; k < 130; k += 8) rect(x + j + 2, y - k, 2, 3, ink)
    }
    line(x, y - 130, x + width, y - 130, '#8b7763')
  }
  function tyrePile(p, x, y, n = 3) {
    const { rect, ellipse, rand, patch } = p
    ellipse(x, y, 38, 6, '#0c162bc4')
    for (let i = 0; i < n; i++) {
      const u = x + rand(6) - 3,
        v = y - i * 17
      ellipse(u, v - 3, 30, 5, ink)
      rect(u - 30, v - 17, 61, 14, ink)
      for (let j = 0; j < 3; j++) {
        rect(u - 29, v - 15 + j * 5, 57, 3, '#213047')
        rect(u - 20, v - 15 + j * 5, 9, 3, '#35445b')
        patch(u - 26, v - 15 + j * 5, 45, 2, grime, 10)
      }
      for (let j = -26; j <= 27; j += 5) p.line(u + j, v - 15, u + j + 3, v - 4, '#0c172b', 1, 3)
      ellipse(u, v - 17, 30, 5, '#455267')
      ellipse(u, v - 16, 28, 4, '#283449')
      ellipse(u, v - 17, 19, 3, ink)
      rect(u - 24, v - 20, 11, 1, '#77879b')
    }
  }
  function workshop(p, m) {
    const { s, weather, harbor, road } = m
    const { w, h, rect, patch, line, rand, shape, fade, halo, ellipse } = p
    const floor = p.floor,
      day = W.minute(s) >= 426 && W.minute(s) < 1020
    const left = road ? 0 : Math.round(w * 0.08)
    const span = road ? w : Math.round(w * (harbor ? 0.62 : 0.52))
    const sky = Math.max(0, floor - 0.59 * span)
    fade(0, 0, w, h, day ? '#24384b' : '#192737', '#413435')
    if (!road) {
      for (let x = 0; x < w; x += 13) {
        rect(x, 0, 3, floor, '#12203990')
        rect(x + 3, 0, 1, floor, '#8db5d937')
        rect(x + 5, 0, 4, floor, '#121c2b30')
      }
      rect(0, floor - 77, w, 77, harbor ? '#244759' : '#455660')
      rect(0, floor - 76, w, 3, harbor ? '#bd6538' : '#a77b55')
      for (let j = 0; j < 5; j++) {
        line(0, floor - 14 * j, w, floor - 14 * j, '#172a403f')
        for (let x = j % 2 ? 0 : 21; x < w; x += 42) line(x, floor - 14 * j, x, floor - 14 * j - 14, '#19293853')
      }
      patch(0, 0, w, floor, grime, (w * floor) / 68, 2, 4)
      for (let i = 0; i < 2; i++) {
        const v = floor - 143 - i * 11
        rect(0, v, w, 8, ink)
        rect(0, v + 1, w, 5, '#663734')
        rect(0, v + 2, w, 1, '#b66946')
        for (let x = 12; x < w; x += 83) sheet(p, x, v - 1, 5, 7, '#454f5f')
      }
    }
    rect(left - 7, sky - 4, span + 14, floor - sky + 4, ink)
    CampPixel.district(p, s, left, sky, span, floor - sky, day)
    if (!road) {
      const y = Math.max(22, sky + 7)
      for (let x = left; x <= left + span; x += Math.ceil(span / 6)) {
        rect(x, sky, 4, Math.max(0, floor - sky - 66), '#19293cd1')
        rect(x, sky, 1, Math.max(0, floor - sky - 66), '#9b9ca1be')
      }
      for (let i = 0; i < 3; i++) rect(left, y + i * 9, span, 8, '#2a3a4e')
      rect(left, y + 26, span, 4, ink)
      rect(left, y + 28, span, 1, '#9d9288')
      rect(left, floor - 68, span, 4, '#202f41')
      rect(left, floor - 69, span, 1, '#a3aeae')
      for (const x of [left - 8, left + span]) {
        sheet(p, x, sky - 4, 9, floor - sky, '#4b4d5a')
        for (let v = 0; v < 59; v += 12) line(x, floor - v, x + 7, floor - v - 8, '#d29643', 4)
      }
      if (harbor) {
        for (let j = 0; j < 7; j++) {
          const x = left + span - 28 + (j % 2),
            v = 42 + j * 7
          ellipse(x, v, 3, 6, '#0b1729')
          ellipse(x, v, 1, 4, '#5a646f')
        }
        p.path(
          [
            left + span - 27,
            89,
            left + span - 27,
            103,
            left + span - 34,
            109,
            left + span - 40,
            105,
            left + span - 40,
            100,
          ],
          '#302936',
          5
        )
      }
    }
    fade(0, floor, w, h - floor, road ? '#596c84' : '#686768', '#142339')
    for (let i = -8; i <= 8; i++) {
      const x = w * 0.4 + i * 64
      line(x, floor, x + i * 69, h, '#1a273a70')
      line(x + 1, floor, x + 1 + i * 69, h, '#d7c1a32b')
    }
    for (let i = 0; i < 7; i++) rect(0, floor + i * i * 8, w, 1, '#19202f49')
    for (let j = 0; j < 95; j++) {
      const x = rand(w),
        y = floor + rand(h - floor)
      ellipse(x, y, rand(30) + 2, rand(3) + 1, p.pick(['#19283c21', '#c79b7721', '#adcfff21']))
    }
    const end = left + span
    patch(0, floor, w, h - floor, grime, (w * (h - floor)) / 16, 5, 1)
    patch(left, floor, span, Math.min(90, h - floor), ['#9bc9ff33', '#c6dfff37', '#a9c9ea25'], span * 1.6, 12)
    shape([left, floor, end, floor, end + 37, h, 0, h], '#b9daff1c')
    rect(left, floor, span, 2, '#d9e4eeaf')
    for (let x = left; x < end; x += 3) rect(x, floor - 1, 4, rand(3) + 1, ice)
    if (road) return
    for (const x of [left - 30, end + 24]) line(x, floor, x + (x > w * 0.5 ? 106 : -106), h, '#df994a', 3, 17)
    rack(p, end + 14, floor, w - end, harbor)
    tyrePile(p, end + 48, floor + 14)
    if (w > 480) tyrePile(p, left - 17, floor + 22, 4)
    fade(0, 0, w, 82, '#0a1121c4', '#0e162500')
    for (let j = 0; j < w; j += 136) {
      shape([j - 4, 0, j + 4, 0, j + 68, 32, j + 124, 0, j + 136, 0, j + 68, 41], ink)
      line(j + 6, 1, j + 66, 32, '#435065')
      line(j + 70, 32, j + 123, 0, '#3a4553')
      wire(p, [j + 2, 24, j + 24, 38, j + 48, 44, j + 77, 47, j + 98, 44, j + 126, 33, j + 141, 24], 2)
    }
    for (const v of [4, 25]) {
      rect(0, v, w, 12, ink)
      rect(0, v + 2, w, 5, '#273348')
      rect(0, v + 8, w, 1, '#545663')
    }
    for (let j = 0; j < w; j += 136) {
      sheet(p, j, 23, 12, 14, '#304054')
      rect(j + 3, 26, 2, 2, '#0c1524')
      rect(j + 6, 33, 2, 2, '#ced3d4')
    }
    halo(w * 0.74, 94, 145, '#f5842c25')
    if (weather.precip) rect(left, 38, span, floor - 38, '#7596c334')
  }
  function tread(p, x, y, r, angle = 0) {
    const { ellipse, line } = p
    ellipse(x, y + 1, r + 1, r + 1, '#0d1622')
    for (const [d, c] of [
      [1, '#344359'],
      [0.955, '#151f2e'],
      [0.9, '#212e40'],
      [0.83, '#111a27'],
      [0.79, '#293344'],
      [0.73, '#121e2e'],
      [0.68, '#607384'],
      [0.65, '#d0c7af'],
      [0.61, '#4a5361'],
      [0.56, '#202a35'],
    ])
      ellipse(x, y, r * d, r * d, c)
    const radial = (a, r1, r2, c, b = 1) =>
      line(
        x + Math.cos(a) * r * r1,
        y + Math.sin(a) * r * r1,
        x + Math.cos(a) * r * r2,
        y + Math.sin(a) * r * r2,
        c,
        b
      )
    for (let j = 0; j < 84; j++) {
      const a = (j * Math.PI) / 42 + angle
      radial(a, 0.926, 1, j % 2 ? ink : '#445163', Math.max(1, (r / 42) | 0))
      if (j % 2 === 0) radial(a, 0.82, 0.88, '#374155', Math.max(1, (r / 44) | 0))
      if (j % 7 === 0) {
        radial(a, 0.24, 0.56, '#55616e', Math.max(2, (r * 0.11) | 0))
        radial(a + 0.05, 0.22, 0.55, '#a0a7a5', Math.max(1, (r * 0.064) | 0))
        radial(a + 0.08, 0.5, 0.55, ice, 1)
      }
    }
    ellipse(x, y, r * 0.32, r * 0.32, '#b3b5ae')
    ellipse(x, y, r * 0.28, r * 0.28, '#566273')
    ellipse(x, y, r * 0.16, r * 0.16, '#152437')
    ellipse(x, y, r * 0.12, r * 0.12, '#adb4b1')
    ellipse(x, y - 1, r * 0.07, r * 0.07, '#778691')
  }
  function glass(p, pts, x, y, w, h) {
    p.shape(pts, ink)
    p.clip(pts, () => {
      p.fade(x, y, w, h, '#112438', '#42607a')
      p.rect(x, y + h * 0.6, w, h * 0.4, '#273a4c')
      p.shape([x + 4, y + h - 4, x + 13, y + h - 21, x + 26, y + h - 21, x + 33, y + h, x + 4, y + h], shadow)
      p.rect(x + 13, y + h - 26, 12, 8, '#18273c')
      for (let i = 1; i <= 2; i++) {
        const j = x + w * 0.5 + i * 6
        p.shape([j, y, j + i * 5, y, j - 23 + i * 5, y + h, j - 23, y + h], '#afd9ef2b')
      }
      p.rect(x, y + 1, w, 2, '#58829e')
      p.rect(x, y + h - 2, w, 1, '#8da3ae')
    })
    p.path([...pts, pts[0], pts[1]], ink, 2)
  }
  function car(p, x, y, k, skin, light = false) {
    const { placed, ellipse, rect, path, line, shape, patch, halo } = p
    placed(x, y, k, () => {
      const low = sedan(skin),
        bed = pickup(skin)
      const [a, b, c, d, e] = color(skin)
      const cut = low ? -86 : bed ? -108 : -119
      const roof = low
        ? [23, -57, 78, -63, 118, cut, 221, cut, 271, -60, 318, -55]
        : bed
          ? [18, -65, 62, -72, 92, cut, 193, cut, 198, -67, 326, -67]
          : [15, -68, 47, -76, 84, cut, 306, cut, 318, cut + 6, 325, -69]
      const body = [7, -25, 8, -48, ...roof, 328, -51, 330, -23, 321, -14, 18, -14, 7, -25]
      shape(body, c)
      path(body, ink, 3)
      rect(20, -24, 299, 12, '#151d28')
      rect(51, -18, 239, 4, '#384153')
      p.clip(body, () => {
        p.fade(5, cut + 3, 326, -cut - 24, '#e2e9c011', '#1623382b')
        rect(10, -58, 322, 26, c)
        rect(10, -56, 322, 3, d)
        rect(9, -52, 322, 1, e)
        rect(10, -49, 322, 2, '#fefdd449')
        rect(10, -38, 322, 6, b)
        rect(10, -36, 322, 4, '#162437cc')
        rect(16, -29, 313, 10, b)
        rect(14, -23, 311, 7, a)
        rect(18, -24, 305, 1, d)
        patch(14, -43, 306, 22, grime, 312, 3, 1)
        if (!low && !bed) {
          rect(162, cut + 7, 144, 50, b)
          rect(164, cut + 9, 140, 48, d)
          rect(164, cut + 9, 140, 46, c)
          for (let i = 0; i < 4; i++) {
            rect(179, cut + 14 + i * 9, 110, 2, b + '78')
            rect(181, cut + 16 + i * 9, 108, 1, d)
          }
          for (const j of [160, 308]) line(j, cut + 3, j, -23, a)
          if ([4, 8, 11, 13].includes(skin))
            for (let i = 0; i < 2; i++)
              glass(
                p,
                [170 + 67 * i, cut + 10, 229 + 67 * i, cut + 10, 229 + 67 * i, -66, 170 + 67 * i, -66],
                170 + 67 * i,
                cut + 10,
                61,
                43
              )
          else {
            rect(206, cut + 20, 60, 22, b)
            rect(207, cut + 21, 58, 19, a)
            p.label(
              236,
              cut + 30,
              ['', '晨食', '', '鲜花', '', '', '送装', '', '', '搬家', '冷运', '', '烤坊', '', '', '', '南泽'][
                skin
              ] || '货运',
              14,
              white
            )
          }
        }
        if (bed) {
          for (let j = 203; j <= 321; j += 14) {
            rect(j, -65, 4, 24, b)
            rect(j + 4, -65, 2, 22, d)
          }
          rect(199, -67, 131, 5, '#2e3949')
        }
        const l = low ? 111 : bed ? 106 : 87,
          r = low ? 166 : bed ? 182 : 149
        glass(p, [l - 23, -61, l + 5, cut + 5, r, cut + 5, r, -61], l - 22, cut + 5, r - l + 26, -cut - 65)
        if (low) glass(p, [r + 7, -61, r + 7, cut + 5, 219, cut + 5, 250, -61], r + 7, cut + 5, 77, 21)
        for (const j of [l - 24, r + 3, ...(low ? [242] : [])]) {
          line(j, -59, j, -24, a)
          line(j + 1, -57, j + 1, -24, d)
        }
        for (const j of [r - 17, ...(low ? [221] : [])]) {
          rect(j, -50, 15, 4, a)
          rect(j, -51, 14, 2, '#dfdbc8')
          rect(j + 2, -49, 13, 2, '#364556')
        }
        if (skin === 0) for (let i = 0; i < 21; i++) rect(97 + 6 * i, -44 + (i % 2) * 3, 6, 3, '#5c3e34')
      })
      path(roof, d, 2)
      path(
        roof.map((n, i) => n - (i % 2)),
        e
      )
      const mirror = low ? 95 : bed ? 86 : 66
      rect(mirror, -63, 15, 4, ink)
      shape([mirror - 5, -70, mirror + 8, -70, mirror + 10, -64, mirror + 4, -60, mirror - 6, -62], a)
      rect(mirror - 5, -70, 11, 6, b)
      rect(mirror - 4, -70, 10, 2, d)
      for (const xx of [61, 270]) {
        ellipse(xx, -20, 29, 29, a)
        ellipse(xx, -20, 27, 27, ink)
        rect(xx - 28, -19, 57, 8, '#101a29')
        tread(p, xx, -20, 22)
        line(xx - 22, -39, xx - 10, -47, d, 2)
        line(xx - 8, -48, xx + 10, -48, e)
        line(xx + 10, -47, xx + 21, -38, b, 2)
      }
      for (const xx of [6, 310]) {
        rect(xx, -30, 21, 12, ink)
        rect(xx, -29, 20, 5, '#56606a')
        rect(xx + 1, -29, 17, 2, '#b2bdbc')
      }
      rect(8, -47, 21, 10, ink)
      rect(10, -46, 18, 7, light ? '#fff8bc' : '#a1b6ba')
      for (let i = 0; i < 5; i++) rect(11 + i * 3, -45, 1, 6, '#e7e6b8ae')
      rect(10, -40, 6, 3, '#ff9e3d')
      rect(312, -56, 13, 20, '#692a32')
      rect(313, -55, 11, 9, '#e45332')
      rect(313, -52, 11, 2, '#ff8a45')
      rect(313, -44, 11, 4, '#f9d89f')
      if (skin === 0 || skin === 7) {
        sheet(p, 149, cut - 9, 29, 8, skin === 0 ? '#f7ddb0' : '#e07638', 1)
        rect(153, cut - 6, 21, 2, ink)
        halo(164, cut - 6, 21, '#ffa44348')
      }
      if (light) {
        halo(11, -44, 30, '#ffcc6c57')
        halo(320, -46, 18, '#ff59325c')
      }
    })
  }
  function rear(p, x, y, k, skin, open = 0, glow = false) {
    const { placed, ellipse, rect, patch, line, path, halo } = p
    placed(x, y, k, () => {
      const [a, b, c, d, e] = color(skin)
      for (const i of [-1, 1]) {
        const xx = i * 81
        rect(xx - 13, -19, 26, 19, ink)
        rect(xx - 12, -25, 23, 23, '#1b293b')
        for (let j = 0; j < 4; j++) rect(xx - 10 + j * 6, -18, 3, 16, ink)
        rect(i * 98 - 21, -115, 41, 5, ink)
        sheet(p, i * 117 - 8, -129, 16, 30, '#273344')
        rect(i * 117 - 5, -126, 10, 24, '#64758b')
        rect(i * 117 - 5, -109, 10, 4, '#46556c')
      }
      sheet(p, -105, -175, 210, 155, a)
      rect(-103, -178, 206, 144, c)
      rect(-99, -180, 197, 4, d)
      rect(-92, -181, 183, 2, e)
      rect(-95, -170, 190, 140, ink)
      rect(-92, -166, 184, 132, '#152638')
      for (let j = -80; j <= 80; j += 16) rect(j, -162, 3, 119, '#304358')
      for (const i of [-1, 1]) {
        const xx = i < 0 ? -91 : 2 + open
        sheet(p, xx, -168, 89, 135, b)
        rect(xx + 1, -163, 86, 126, c)
        rect(xx + 2, -161, 83, 92, d)
        rect(xx + 3, -160, 80, 90, c)
        rect(xx + 2, -72, 84, 3, b)
        rect(xx + 2, -67, 84, 1, e)
        rect(xx + 3, -50, 82, 11, b)
        rect(xx + 3, -49, 82, 2, d)
        patch(xx + 2, -83, 83, 43, grime, 114, 4)
        glass(p, [xx + 8, -156, xx + 80, -156, xx + 80, -101, xx + 8, -101], xx + 8, -156, 72, 55)
        line(xx + 18, -109, xx + 61, -104, '#142133', 2)
        line(xx + 61, -104, xx + 62, -95, ink, 2)
        for (const v of [-135, -57]) {
          const u = i < 0 ? -91 : 83 + open
          sheet(p, u - 3, v - 5, 15, 10, '#687986', 1)
          rect(u, v - 6, 4, 11, '#394554')
          rect(u + 1, v - 6, 1, 11, '#bbc9d1')
          rect(u + 7, v - 2, 2, 2, ink)
        }
        const u = i * 99 - 6
        rect(u - 1, -88, 14, 47, ink)
        for (let j = 0; j < 4; j++) {
          rect(u, -87 + j * 11, 12, 10, ['#d6572d', '#a9272e', '#eecc97', '#ae3434'][j])
          rect(u + 1, -87 + j * 11, 2, 9, '#ffffff60')
          for (let g = 1; g < 8; g += 3) rect(u + 1, -87 + j * 11 + g, 9, 1, '#4b25333b')
        }
        if (glow) {
          halo(u + 6, -73, 30, '#f939218e')
          rect(u + 2, -74, 8, 4, '#ffefba')
        }
      }
      sheet(p, open + 7, -90, 27, 9, shadow, 1)
      rect(open + 9, -89, 22, 3, '#75818a')
      sheet(p, -58, -65, 42, 15, '#22416c', 1)
      p.label(-37, -57, '南 · 车', 10, white)
      rect(-108, -32, 216, 20, ink)
      rect(-106, -31, 212, 11, '#3c4756')
      rect(-105, -31, 210, 3, '#798793')
      patch(-102, -31, 201, 12, grime, 112, 6)
      for (const v of [-98, 80]) rect(v, -26, 17, 4, '#b94335')
      path([-13, -172, -13, -175, 13, -175, 13, -172], '#ff7745', 3)
      for (const i of [-1, 1]) ellipse(i * 88, -171, 4, 2, sun)
    })
  }
  function worktop(p, y, wood = false) {
    const { w, h, rect, patch, fade, line, rand } = p
    rect(0, y - 3, w, 4, ink)
    rect(0, y - 1, w, 1, '#bc9771')
    fade(0, y, w, h - y, wood ? '#ad704a' : '#475969', wood ? '#533537' : '#17273d')
    for (let i = 0; i < w; i += 41) {
      line(i, y, i + (i - w * 0.5) * 0.4, h, wood ? '#814b3930' : '#bac6d010')
    }
    for (let i = 0; i < h - y; i += 36) {
      rect(0, y + i, w, 2, wood ? '#502d2b' : '#18273c')
      rect(0, y + i + 2, w, 1, wood ? '#d59b67' : '#93aac2')
      for (let j = 0; j < 15; j++) rect(rand(w), y + i + rand(33), rand(72), 1, '#ebbe813a')
      for (const x of [9, w - 9]) bolt(p, x, y + i + 8, 3)
    }
    patch(0, y, w, h - y, grime, (w * (h - y)) / 31, wood ? 8 : 4)
    patch(0, y, w, 4, bright, w / 3, 5)
  }
  function keys(p, x, y, k = 1) {
    const { placed, rect, ellipse } = p
    placed(x, y, k, () => {
      ellipse(1, 5, 27, 9, '#05102367')
      ellipse(-9, -4, 9, 9, ink)
      ellipse(-9, -5, 9, 9, '#e9ce99')
      ellipse(-9, -5, 7, 7, '#584230')
      ellipse(-9, -5, 6, 6, '#907050')
      rect(-1, -2, 29, 7, '#6d675f')
      rect(3, -3, 26, 4, '#eee2bf')
      rect(3, 0, 21, 2, '#a5a9a4')
      for (let i = 0; i < 3; i++) rect(13 + i * 5, 2, 3, 4, '#d7d1ae')
      sheet(p, -8, -7, 17, 15, '#242c3d', 1)
      rect(-5, -5, 11, 1, '#65788a')
      rect(-2, -2, 5, 6, '#bf6444')
      p.line(-15, -3, -20, 5, ink, 2)
      sheet(p, -29, 3, 17, 12, '#bf432e', 1)
      rect(-28, 7, 13, 2, '#e8bf84')
    })
  }
  function slip(p, x, y, w, h, used = false) {
    const { rect, patch, line } = p
    rect(x + 3, y + 4, w + 1, h + 2, '#1d132475')
    rect(x, y, w, h, used ? '#aca496' : '#f2d7a0')
    rect(x, y, w, 2, '#fff2cc')
    rect(x + 2, y + 4, 1, h - 7, '#c0543671')
    patch(x, y, w, h, ['#5d45221a', '#fffffb22'], (w * h) / 52)
    for (let j = 16; j < h - 3; j += 14) rect(x, y + j, w, 1, '#302c531d')
    for (let j = 0; j < w; j += 5) rect(x + j, y + h - 1, 3, 2, '#d4b987')
    rect(x + w / 2 - 8, y - 2, 16, 6, '#3f3739')
    rect(x + w / 2 - 7, y - 3, 14, 3, '#718596')
    line(x + w / 2 - 4, y - 3, x + w / 2 - 5, y - 8, '#d8d8bd')
    line(x + w / 2 + 4, y - 3, x + w / 2 + 5, y - 8, '#d8d8bd')
    line(x + w / 2 - 5, y - 8, x + w / 2 + 5, y - 8, '#d8d8bd')
  }
  function tool(p, x, y, id, k = 1, angle = 0) {
    const { ctx, rect, line, path, shape, ellipse, halo, placed } = p
    placed(x, y, k, () => {
      ctx.rotate(angle)
      ellipse(0, 6, 23, 5, '#0c122662')
      const bar = (x1, y1, x2, y2, c, w) => {
        line(x1, y1 + 2, x2, y2 + 2, '#101729', w + 1)
        line(x1, y1, x2, y2, c, w)
        line(x1, y1 - 1, x2, y2 - 1, '#ffffff60', 1)
      }
      if (id === 'hand') {
        for (let i = 0; i < 4; i++) bar(-10, -7 + 5 * i, 11 - Math.abs(i - 1) * 3, -7 + 5 * i, '#dbbd87', 5)
        bar(-9, 6, 1, 14, '#d1a571', 6)
        rect(-16, -10, 7, 22, '#8c3932')
        rect(-13, -9, 1, 18, '#d36f47')
      } else if (id === 'torch') {
        bar(-17, 0, 8, 0, '#bb5731', 11)
        for (let j = -17; j < 0; j += 4) rect(j, -5, 2, 10, '#582735')
        shape([4, -6, 13, -11, 20, -11, 20, 11, 13, 11, 4, 6], '#1a2533')
        rect(13, -9, 5, 5, '#506277')
        rect(19, -9, 2, 18, white)
        halo(21, 0, 15, '#ffe3878c')
        rect(0, -6, 5, 3, '#202838')
      } else if (id === 'rag' || id === 'paper') {
        const c = id === 'rag' ? '#b5523e' : '#faeacc'
        shape([-17, -10, 13, -10, 17, -5, 21, 9, 17, 11, -14, 8, -19, 7], c)
        path([-16, -8, -10, -5, 10, -4, 19, 7], '#65262362', 2)
        for (let j = -13; j < 12; j += 3) rect(j, 4, 1, 4, id === 'rag' ? '#dd7b54' : '#5a8ab3')
      } else if (id === 'stripe') {
        bar(-20, 0, 20, 0, '#243348', 13)
        for (let i = -4; i < 5; i++) rect(i * 4, -5, 2, 10, white)
        halo(0, 0, 23, '#f7ee9663')
      } else if (id === 'vibe' || id === 'meter') {
        wire(p, [-5, 6, -1, 12, 13, 14, 17, 8, 19, -8], 2, '#bc462f')
        sheet(p, -16, -14, 25, 28, '#dfa23c', 1)
        sheet(p, -13, -12, 19, 22, '#2b3746', 1)
        rect(-12, -10, 17, 8, '#b0d0b7')
        line(-7, -5, 1, -5, '#394e48')
        ellipse(-4, 4, 5, 5, steel)
        rect(-5, 0, 3, 8, ink)
        bar(18, -4, 18, -10, '#d64129', 4)
        line(18, -11, 18, -16, ice)
      } else if (['pliers', 'clip', 'pluck', 'crimp'].includes(id)) {
        for (const i of [-1, 1]) {
          bar(-20, i * 8, -4, i * 3, id === 'clip' ? '#e1862b' : id === 'pliers' ? '#c13e30' : '#237f81', 5)
          bar(-4, i * 3, 9, -i * 3, '#a7b4b9', 4)
          bar(8, -i * 3, 19, id === 'pluck' ? 0 : -i * 3, '#8499a7', 4)
        }
        bolt(p, 3, 0, 2)
      } else if (['sucker', 'buff'].includes(id)) {
        ellipse(8, 6, 16, 6, '#172132')
        ellipse(8, 4, 16, 6, id === 'buff' ? white : '#738090')
        ellipse(8, 2, 12, 5, '#233044')
        rect(3, -5, 11, 8, '#5c6971')
        bar(-16, -6, 11, -6, id === 'buff' ? '#2d7986' : '#d45f34', 7)
        rect(-13, -3, 6, 3, ink)
      } else if (id === 'blade' || id === 'driver') {
        bar(-4, 0, 18, 0, '#99a7ac', 3)
        bar(-18, 0, -5, 0, id === 'blade' ? '#309b9e' : '#bf492e', 9)
        if (id === 'blade') rect(13, -4, 9, 8, steel)
        else rect(18, -2, 4, 4, ice)
      } else {
        bar(-18, 0, 13, 0, '#a3b2be', 6)
        if (id === 'spanner') {
          for (const i of [-1, 1]) {
            ellipse(17 * i, 0, 8, 8, '#b9c5c9')
            rect(i === 1 ? 16 : -27, -4, 11, 8, '#263444')
            line(15 * i, -6, 21 * i, -6, ice)
          }
        } else {
          bar(-21, 0, -7, 0, id === 'torque' ? '#b5412c' : '#203743', 8)
          for (let j = -18; j < -8; j += 4) rect(j, -4, 1, 8, '#131e34')
          bolt(p, 14, 0, 6)
          rect(10, 4, 9, 7, '#a7b7bf')
          rect(11, 5, 3, 5, '#d4e3e3')
        }
      }
    })
  }
  function arm(p, x, y, side, kind, k = 1) {
    const { ctx, placed, shape, path, patch, rect, line } = p
    placed(x, y, k, () => {
      if (side === 1) ctx.scale(-1, 1)
      shape([-147, 25, -81, 15, -46, -3, -27, -2, -15, 20, -43, 44, -74, 79, -147, 122], ink)
      shape([-147, 27, -81, 17, -46, -1, -27, 0, -17, 20, -43, 42, -74, 77, -147, 119], '#2e475e')
      shape([-147, 80, -59, 28, -89, 57, -42, 34, -71, 78, -147, 119], '#19293d')
      path([-147, 33, -83, 19, -48, 2, -38, 1], '#6d8591', 3)
      path([-98, 28, -65, 19, -72, 32, -53, 20, -48, 27], '#182c40', 4)
      for (let j = 0; j < 2; j++) line(-92 + j * 7, 21, -70 + j * 6, 74, '#c8753e', 4)
      patch(-129, 33, 72, 30, grime, 110)
      shape([-52, 2, -34, -10, -9, -7, 9, 15, -26, 31, -39, 32], '#9a633c')
      shape([-52, 1, -34, -11, -9, -8, -2, 7, -27, 25, -39, 29], '#cc9c62')
      patch(-37, -4, 23, 21, grime, 24)
      line(-46, -2, -31, 26, '#734332', 2)
      line(-49, 1, -36, 29, '#f1bc75', 2)
      tool(p, 2, -4, kind, 1.4, -0.53)
      for (let j = 0; j < 4; j++) {
        const a = -16 + j * 6,
          v = 7 - j * 4
        line(a, v, a + 6, v + 9, '#4c3433', 6)
        line(a, v, a + 6, v + 8, '#b97f4f', 5)
        line(a, v - 1, a + 5, v + 5, '#e9b471', 2)
      }
      line(-24, -7, -13, -14, '#654335', 10)
      line(-24, -8, -12, -15, '#e1ad69', 8)
      rect(-16, -18, 5, 1, '#f6d493')
    })
  }
  globalThis.WorkshopArt = Object.freeze({
    ink,
    shadow,
    steel,
    ice,
    sun,
    gold,
    fire,
    mint,
    white,
    grime,
    bright,
    color,
    sedan,
    pickup,
    sheet,
    hex,
    bolt,
    tag,
    wire,
    lamp,
    hoist,
    rack,
    tyrePile,
    workshop,
    tread,
    car,
    rear,
    worktop,
    keys,
    slip,
    tool,
    arm,
  })
})()

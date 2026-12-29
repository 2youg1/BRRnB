;(() => {
  'use strict'
  const ink = '#11172b',
    navy = '#19263b',
    copper = '#b86437',
    sun = '#ffbd64',
    white = '#fff3cf',
    mint = '#86f0d1',
    red = '#b33a3a'
  const metal = ['#253952', '#3c5669', '#688c95', '#a3c0bc', '#eee5c8']
  const paints = [
    ['#222840', '#354d69', '#457c87', '#78b3aa', '#bbd5bb'],
    ['#452334', '#783540', '#a34a3a', '#d58052', '#ffcb70'],
    ['#402839', '#84452d', '#c58540', '#e9b553', '#fae5a0'],
    ['#231f3c', '#403459', '#766285', '#9484aa', '#cec2c3'],
    ['#2d233a', '#74344c', '#ba5b59', '#e88871', '#ffd394'],
    ['#473949', '#715b5b', '#ae8d75', '#e1c39c', '#fff5d8'],
    ['#1c2944', '#334665', '#526c94', '#799fbe', '#add0dd'],
    ['#1b2530', '#33474a', '#517359', '#86a15e', '#d2d382'],
  ]
  const scratches = ['#fffcc839', '#0b122636', '#36202d2d', '#dcdfe625']
  const cache = new Map()
  const circle = (p, x, y, r, c) => p.ellipse(x, y, r, r, c)
  function sprite(p, key, x, y, w, h, sw, sh, paint) {
    let canvas = cache.get(key)
    if (!canvas) {
      if (cache.size > 132) cache.delete(cache.keys().next().value)
      canvas = document.createElement('canvas')
      const pen = CampPixel.create(canvas, key.length * 3901 + 239, sw, sh)
      paint(pen)
      cache.set(key, canvas)
    }
    p.ctx.drawImage(
      canvas,
      Math.round(x - w / 2),
      Math.round(y - h / 2),
      Math.max(1, Math.round(w)),
      Math.max(1, Math.round(h))
    )
  }
  function board(p, x, y, w, h, color = '#3d5260', d = 3) {
    const { rect, patch } = p
    rect(x - 2, y - 1, w + 4, h + d + 2, ink)
    rect(x, y, w, h + d, navy)
    rect(x, y, w, h, color)
    rect(x, y, w, 1, '#fff4bda6')
    rect(x, y + 1, 2, h - 3, '#ecf9fb4c')
    rect(x + w - 3, y + 1, 3, h - 1, '#0d172943')
    rect(x + 1, y + h - 2, w - 4, 2, '#0e173c5a')
    patch(x + 2, y + 1, w - 3, h - 2, scratches, (w * h) / 52, 4)
  }
  function bolt(p, x, y) {
    circle(p, x, y + 1, 2, ink)
    circle(p, x, y, 2, metal[2])
    p.line(x - 1, y, x + 1, y, metal[0])
    p.rect(x - 1, y - 1, 2, 1, white)
  }
  function wood(p, x, y, w, h, light = false) {
    const { rect, patch, line, fade, rand, pick } = p
    rect(x, y - 1, w, h + 3, ink)
    for (let i = 0; i < h; i += 27) {
      const top = y + i,
        cap = Math.min(h - i, 26)
      rect(
        x,
        top,
        w,
        cap,
        pick(light ? ['#ae693f', '#b0653c', '#ad6239'] : ['#663736', '#673234', '#723b31', '#733938'])
      )
      rect(x, top, w, 1, light ? '#f8be78' : '#b66a45')
      rect(x, top + cap - 2, w, 2, '#2a11274c')
      for (let j = 0; j < w / 3; j++) {
        const dx = rand(w)
        rect(
          x + dx,
          top + rand(cap),
          Math.min(w - dx, 3 + rand(33)),
          1,
          pick(['#ffbb671f', '#f09b7223', '#240d2726', '#3412221f'])
        )
      }
      patch(x, top, w, cap, ['#1d153638', '#ffc5802e', '#dda1622f'], (w * cap) / 52, 7)
      for (let dx = x + rand(83); dx < x + w - 20; dx += 70 + rand(122)) {
        const yy = top + rand(cap)
        line(dx, yy, dx + 9, yy, '#ffd78238')
        p.ellipse(dx + 6, yy, 3, 1, '#38132460')
      }
    }
    fade(x, y, w, h, '#f09e5727', '#290e2a70')
  }
  function paper(p, x, y, w, h) {
    p.rect(x + 4, y + 6, w, h, '#140e247d')
    p.rect(x, y, w, h, '#ecd3a1')
    p.fade(x + 2, y, w - 4, h, '#fff1ca', '#f8deaa')
    for (let j = 10; j < h - 6; j += 13) p.rect(x + 3, y + j, w - 6, 1, '#b35e4022')
    for (let j = 0; j < w - 4; j += 4) p.rect(x + j, y + h - 1, 2, 2, '#ffeabd')
    p.patch(x + 2, y + 2, w - 4, h - 4, ['#aa5c4126', '#fff6dc68', '#ca996833'], (w * h) / 17, 4)
    p.rect(x + w / 2 - 12, y - 4, 24, 8, '#c2a679a9')
    p.line(x + w / 2 - 10, y - 2, x + w / 2 + 10, y - 2, '#f6dbad78')
  }
  function lamp(p, x, y, r, teal) {
    const { line, rect, ellipse, shape, halo } = p
    line(x, -2, x, y, ink, 3)
    line(x + 1, 0, x + 1, y, metal[1])
    rect(x - 4, y - 13, 9, 8, ink)
    rect(x - 3, y - 11, 5, 5, '#86603d')
    ellipse(x, y, r + 1, r * 0.42, ink)
    ellipse(x, y - 1, r - 1, r * 0.4, teal ? '#325860' : '#804236')
    rect(x - r, y - 3, r * 2, 2, teal ? '#608684' : '#c67940')
    shape([x - r, y, x + r, y, x + r * 3, y + 100, x - r * 3, y + 100], '#ffcf6b13')
    rect(x - r - 1, y - 1, r * 2 + 2, 4, ink)
    ellipse(x, y + 2, r - 2, 3, '#ffc364')
    halo(x, y + 6, r * 5, '#ffb44348')
    halo(x, y + 5, r * 2, '#fc9a4275')
    halo(x, y + 2, r, '#ffe365bd')
    rect(x - r + 4, y + 1, 2 * r - 8, 2, '#fff5a1')
    rect(x - 5, y + 3, 10, 2, '#ffffd5')
  }
  function bottle(p, x, y, n, h) {
    const c = paints[n]
    const { rect, ellipse } = p
    ellipse(x, y + 1, 6, 2, '#06142482')
    rect(x - 5, y - h + 5, 11, h - 4, ink)
    rect(x - 4, y - h + 6, 9, h - 7, c[2])
    rect(x + 2, y - h + 6, 3, h - 7, c[1])
    rect(x - 3, y - h + 1, 7, 5, ink)
    rect(x - 2, y - h + 2, 5, 5, c[2])
    rect(x - 4, y - h, 9, 3, ink)
    rect(x - 3, y - h, 7, 2, n % 3 === 1 ? sun : '#da6a48')
    rect(x - 4, y - 9, 9, 6, '#edcf94')
    rect(x - 2, y - 8, 5, 2, c[1])
    rect(x - 3, y - h + 6, 1, h - 9, '#fff4c48a')
    rect(x + 1, y - h + 7, 2, 3, navy)
  }
  function shelves(p, x, y, w, h) {
    const { rand, pick, rect } = p
    rect(x - 1, y - 2, w + 3, h + 5, ink)
    rect(x, y, w, h, '#263644')
    for (let i = 0; i + 24 < h; i += 30) {
      p.fade(x, y + i, w, 28, '#161b2c', '#556470')
      let offset = 7
      while (offset < w - 7) {
        const n = pick([0, 1, 2, 4, 5, 6, 7])
        if (rand(5) === 0 && offset < w - 20) {
          const c = paints[n]
          board(p, x + offset - 5, y + i + 8, 17, 18, c[2], 0)
          rect(x + offset - 3, y + i + 11, 13, 6, c[4])
          rect(x + offset - 2, y + i + 13, 10, 2, c[1])
          offset += 20
        } else {
          bottle(p, x + offset, y + i + 26, n, 16 + rand(10))
          offset += 11 + rand(3)
        }
      }
      board(p, x, y + i + 28, w, 3, '#975534', 0)
    }
  }
  function coat(p, x, y, w, n, kind = 'jacket') {
    sprite(p, 'coat' + n + kind, x, y, w, w * 1.15, 72, 83, (b) => {
      const { line, rect, path, shape, patch } = b,
        c = paints[n],
        work = kind === 'uniform'
      path([31, 7, 31, 3, 33, 1, 38, 1, 40, 3, 40, 6, 36, 9, 36, 13], ink, 2)
      path([31, 5, 33, 2, 38, 2, 39, 4, 36, 8], metal[3])
      shape([10, 25, 12, 20, 36, 10, 60, 20, 62, 25, 48, 23, 36, 17, 19, 24], ink)
      path([12, 22, 36, 12, 60, 22], '#c78a58', 2)
      shape(
        [
          14, 20, 26, 15, 34, 20, 47, 15, 59, 21, 64, 30, 71, 66, 68, 71, 58, 73, 54, 62, 55, 80, 17, 81, 16, 62,
          13, 73, 2, 71, 1, 65, 8, 32,
        ],
        ink
      )
      shape(
        [
          16, 21, 27, 17, 36, 21, 46, 17, 57, 22, 62, 32, 68, 68, 59, 70, 53, 49, 53, 78, 19, 78, 19, 44, 12, 69,
          4, 68, 10, 33,
        ],
        c[1]
      )
      shape(
        [
          16, 21, 25, 17, 36, 22, 45, 17, 57, 23, 63, 45, 56, 34, 53, 31, 49, 56, 52, 63, 49, 76, 20, 76, 24, 60,
          21, 52, 23, 31, 17, 42, 10, 65, 4, 64, 11, 30,
        ],
        c[2]
      )
      shape([10, 34, 15, 23, 24, 18, 23, 24, 32, 35, 22, 27, 20, 25, 12, 49, 5, 63], c[3])
      path([14, 26, 18, 22, 23, 20], c[4])
      path([50, 20, 58, 24, 63, 43], c[3], 2)
      for (let j = 0; j < 4; j++) {
        line(22, 40 + 9 * j, 27, 42 + 9 * j, c[1])
        line(49, 42 + 8 * j, 44, 46 + 8 * j, c[1])
      }
      if (['quilted', 'down', 'bed'].includes(kind))
        for (let j = 0; j < 6; j++) {
          line(23, 33 + j * 7, 49, 33 + j * 7, c[1])
          line(24, 34 + j * 7, 48, 34 + j * 7, c[3])
        }
      if (work) {
        rect(21, 34, 29, 4, '#fde38c')
        rect(19, 66, 34, 4, '#dbdbb9')
        rect(41, 40, 8, 5, '#ebd89e')
        rect(42, 41, 6, 1, ink)
      }
      patch(22, 31, 26, 44, scratches, 62)
      shape([21, 16, 25, 12, 46, 12, 51, 16, 42, 31, 36, 25, 28, 31], c[0])
      shape([22, 17, 26, 13, 45, 13, 48, 16, 43, 28, 36, 24, 28, 28], c[3])
      shape([26, 14, 45, 14, 36, 24], c[1])
      rect(34, 26, 3, 52, c[1])
      line(35, 26, 35, 76, c[4], 1, 1)
      for (const a of [24, 41]) {
        rect(a, 52, 8, 10, c[1])
        rect(a, 53, 7, 8, c[2])
        rect(a, 51, 8, 2, c[3])
      }
      rect(19, 74, 34, 4, c[1])
      line(20, 76, 52, 76, c[3], 1, 1)
      for (const a of [5, 59]) {
        rect(a, 64, 8, 4, c[1])
        rect(a, 64, 8, 1, c[3])
      }
    })
  }
  function person(p, x, y, w, role, blink = false) {
    const young = role === 0 || role === 4 || role === 6
    const glasses = role === 2 || role === 5
    const cap = role === 1 || role === 3 || role === 7
    const gray = role === 1 || role === 2 || role === 5
    sprite(p, 'person' + role + blink, x, y - w * 0.598, w, w * 1.2, 100, 120, (b) => {
      const { rect, shape, path, line, patch, ellipse } = b
      const c = paints[[0, 2, 6, 1, 4, 7, 3, 6][role]]
      const hair = gray ? '#574851' : young ? '#522b36' : '#302338'
      const rim = gray ? '#9e8a78' : young ? '#8d4836' : '#67403c'
      const skin = '#f9bc86',
        shade = '#d47d58',
        blush = '#e28b68'
      ellipse(49, 119, 48, 8, ink)
      shape([0, 120, 3, 103, 12, 89, 27, 82, 33, 75, 65, 75, 76, 83, 90, 89, 97, 101, 100, 120], ink)
      shape([3, 120, 6, 103, 15, 90, 33, 82, 66, 80, 87, 90, 94, 101, 98, 120], c[1])
      shape(
        [5, 119, 8, 102, 15, 91, 34, 82, 63, 83, 87, 91, 93, 104, 77, 97, 74, 111, 35, 119, 18, 102, 12, 115],
        c[2]
      )
      path([6, 106, 14, 94, 25, 88], c[3], 3)
      path([8, 103, 16, 93, 25, 88], c[4])
      path([72, 86, 86, 93, 89, 98], c[3], 2)
      path([21, 118, 15, 109, 13, 113, 10, 113], c[0], 2)
      path([81, 101, 75, 110, 82, 108, 72, 117], c[0], 2)
      patch(17, 94, 60, 22, scratches, 53)
      if (role < 4) {
        const apron = role === 0 ? '#c6844f' : role === 1 ? '#273c57' : '#33686c'
        path([26, 90, 34, 108, 66, 108, 75, 88], ink, 8)
        path([26, 88, 34, 107, 66, 107, 75, 88], apron, 5)
        shape([29, 104, 71, 104, 77, 120, 26, 120], apron)
        rect(30, 105, 41, 2, '#ffdfa578')
        line(41, 111, 68, 111, '#1c1634aa')
        rect(55, 110, 11, 6, '#f7d898')
        line(56, 112, 64, 112, ink)
        line(59, 114, 64, 114, red)
      }
      shape([26, 75, 28, 87, 40, 96, 51, 99, 68, 92, 75, 82, 70, 74], ink)
      shape([28, 76, 32, 87, 50, 95, 65, 91, 72, 82, 64, 77], role === 1 ? '#924636' : '#a03d3c')
      path([32, 83, 41, 89, 54, 92, 68, 86], '#e07142', 3)
      path([33, 82, 41, 87, 49, 89], sun, 1)
      if (young) {
        circle(b, 72, 17, 16, ink)
        circle(b, 72, 16, 14, hair)
        path([63, 9, 70, 4, 78, 5, 83, 10], rim, 3)
        path([60, 19, 69, 12, 80, 11], '#b86041', 2)
        ellipse(53, 64, 38, 25, ink)
        ellipse(52, 65, 36, 22, hair)
      }
      shape(
        [
          14, 41, 16, 29, 23, 20, 37, 14, 62, 14, 77, 19, 86, 32, 87, 54, 83, 69, 72, 78, 58, 84, 41, 84, 28, 78,
          19, 69,
        ],
        ink
      )
      ellipse(50, 47, 35, 32, hair)
      for (const a of [20, 81]) {
        ellipse(a, 56, 8, 9, ink)
        ellipse(a, 56, 6, 7, shade)
        ellipse(a, 55, 4, 5, skin)
        rect(a - 1, 54, 3, 4, blush)
      }
      shape([19, 40, 81, 38, 79, 63, 73, 72, 59, 81, 42, 81, 28, 74, 22, 65], shade)
      shape([21, 40, 76, 39, 76, 60, 72, 70, 62, 77, 37, 77, 26, 69, 22, 60], skin)
      path([23, 47, 26, 42, 43, 39, 54, 42, 69, 37, 76, 46], '#ed9e67', 4)
      if (cap) {
        const hat = role === 1 ? paints[6] : c
        shape([13, 42, 15, 23, 25, 13, 47, 9, 68, 11, 81, 19, 87, 38, 76, 45, 30, 46], ink)
        shape([16, 38, 19, 22, 29, 15, 47, 12, 66, 13, 79, 21, 84, 36], hat[1])
        shape([20, 33, 22, 21, 33, 14, 61, 13, 71, 20, 76, 34], hat[2])
        path([21, 26, 28, 18, 43, 13, 56, 13], hat[3], 2)
        line(30, 30, 73, 30, hat[3])
        rect(40, 18, 19, 9, hat[0])
        rect(43, 20, 12, 5, hat[4])
        rect(46, 21, 6, 3, hat[1])
        shape([16, 31, 71, 31, 83, 35, 93, 40, 91, 43, 76, 42, 64, 39, 26, 39, 17, 43], ink)
        shape([19, 33, 71, 33, 86, 39, 66, 37, 26, 37, 18, 40], hat[2])
        line(23, 34, 68, 34, hat[4])
        for (const a of [19, 78]) path([a - 1, 43, a, 52, a + 2, 48], rim, 3)
      } else {
        shape(
          [
            14, 53, 16, 31, 25, 20, 45, 14, 64, 14, 74, 17, 84, 30, 86, 53, 80, 59, 70, 37, 58, 43, 52, 45, 57,
            38, 38, 45, 45, 38, 30, 41, 23, 51, 21, 60,
          ],
          ink
        )
        shape(
          [
            17, 48, 18, 31, 28, 21, 45, 16, 63, 16, 73, 19, 82, 30, 84, 47, 80, 51, 70, 34, 58, 40, 63, 32, 46,
            41, 51, 34, 31, 39, 23, 46, 20, 51,
          ],
          hair
        )
        path([18, 39, 22, 29, 35, 20, 49, 18], rim, 3)
        path([23, 33, 34, 26, 45, 25, 57, 19], rim, 2)
        path([65, 18, 75, 24, 79, 33], rim, 2)
        path([25, 30, 34, 23, 40, 22], '#fdaa6685', 2)
        if (young) {
          path([71, 24, 80, 30], ink, 4)
          path([71, 23, 80, 29], sun, 2)
          line(70, 27, 78, 33, '#ff9f54', 2)
        }
      }
      for (const a of [36, 63]) {
        const left = a < 50
        line(a - 5, left ? 48 : 47, a + 5, left ? 47 : 48, hair, 2)
        if (!blink) {
          rect(a - 4, 52, 9, 6, '#ffe9b9')
          rect(a - 2, 51, 5, 8, ink)
          rect(a - 1, 52, 2, 2, white)
          line(a - 5, 51, a + 4, 51, hair, 2)
        } else line(a - 4, 55, a + 4, 55, ink, 2)
        rect(a - 6, 61, 10, 3, blush)
        line(a - 4, 62, a - 3, 61, shade)
        line(a, 62, a + 1, 61, shade)
        if (glasses) {
          rect(a - 10, 49, 21, 13, '#9ae0f23f')
          path([a - 11, 49, a + 10, 49, a + 10, 59, a + 7, 62, a - 7, 62, a - 11, 59, a - 11, 49], navy, 2)
          line(a - 9, 52, a - 6, 52, white)
          line(46, 52, 52, 52, navy, 2)
        }
      }
      path([49, 56, 48, 61, 51, 62], shade, 2)
      if (gray) {
        if (role === 1) shape([37, 67, 44, 64, 51, 65, 56, 64, 62, 67, 63, 71, 51, 68, 37, 70], hair)
        for (let i = 0; i < 26; i++) rect(35 + b.rand(30), 73 + b.rand(5), 1, 2, '#753d3e94')
      }
      path([44, 69, 47, 71, 54, 71, 57, 69], '#813639', 2)
      if (young) rect(47, 70, 6, 1, '#fff4c2')
      for (const a of [19, 79]) {
        ellipse(a, 118, 11, 7, ink)
        ellipse(a, 117, 9, 5, shade)
        for (let n = -6; n < 8; n += 4) {
          ellipse(a + n, 116, 2, 4, skin)
          rect(a + n - 1, 114, 2, 1, '#ffdc9c')
        }
      }
    })
  }
  function duck(p, x, y, w = 36) {
    sprite(p, 'duck', x, y, w, w * 0.83, 44, 37, (b) => {
      const { ellipse, shape, rect, line } = b
      ellipse(23, 33, 18, 3, '#090b2388')
      ellipse(23, 23, 17, 12, ink)
      ellipse(16, 13, 11, 12, ink)
      shape([28, 25, 42, 13, 42, 24, 34, 29], ink)
      shape([29, 25, 40, 17, 39, 23, 33, 27], '#efa233')
      ellipse(22, 23, 15, 10, '#bf6124')
      ellipse(21, 21, 14, 9, '#eea124')
      ellipse(16, 13, 9, 10, '#ffca41')
      ellipse(24, 22, 8, 5, '#ffcf4f')
      line(21, 20, 28, 21, '#ffe78a', 2)
      rect(1, 13, 10, 5, ink)
      rect(2, 14, 9, 3, '#e86e35')
      ellipse(13, 12, 2, 3, ink)
      rect(12, 11, 2, 1, white)
      line(12, 6, 17, 5, '#ffef98', 2)
    })
  }
  const xy = (x, y, r, i) => [x + r * Math.sin((i * Math.PI) / 3), y - r * Math.cos((i * Math.PI) / 3)]
  function ring(p, x, y, r) {
    const { line, ellipse } = p
    ellipse(x + 1, y + 2, r + 2, r + 2, '#07152a96')
    for (const [width, dy, c] of [
      [0, 0, ink],
      [2, 0, metal[1]],
      [3, -1, metal[4]],
      [4, 0, metal[3]],
      [6, 0, metal[2]],
      [7, 0, metal[1]],
      [8, -1, '#0f1b33'],
      [10, 1, '#263349'],
    ])
      circle(p, x, y + dy, r - width, c)
    const arc = (a, b, off, color) => {
      for (let j = a; j < b; j += 0.04) {
        const q = xy(x, y, r - off, j)
        line(...q, ...xy(x, y, r - off, j + 0.041), color, 2)
      }
    }
    arc(0.23, 0.67, 5, white)
    arc(1.94, 2.85, 5, '#50687b')
    arc(4.81, 5.43, 6, '#c2ede7')
    for (let j = 0; j < 6; j++) bolt(p, ...xy(x, y, r - 5, j))
    circle(p, x, y, r - 11, '#0c1729')
    circle(p, x, y + 2, r - 14, '#172e43')
    for (let j = 0; j < 60; j++) {
      const [a, b] = xy(x, y, r - 14, j / 10)
      p.rect(a, b, 2, 2, metal[0])
    }
  }
  function roll(p, x, y, size, n, phase = 0, index = 0) {
    const c = paints[n]
    const d = Math.sin(phase + index) * 0.065
    const k = Math.round(9 * d)
    const height = size * (0.67 + d * 1.85)
    sprite(p, 'roll' + n + ':' + (index % 2) + ':' + k, x, y, size, height, 74, 60, (a) => {
      const { shape, line, path, rect, patch } = a
      const arm = 8 + k * 3
      shape(
        [
          1,
          32,
          6,
          21,
          16,
          17,
          22,
          7,
          33,
          5,
          50,
          11,
          58,
          8,
          68,
          21,
          73,
          14 + arm,
          71,
          38,
          64,
          46,
          47,
          53,
          43,
          59,
          17,
          55,
          12,
          49,
          3,
          47,
        ],
        ink
      )
      shape(
        [
          3,
          32,
          8,
          23,
          18,
          18,
          23,
          9,
          32,
          7,
          49,
          13,
          58,
          10,
          66,
          23,
          71,
          17 + arm,
          69,
          37,
          63,
          43,
          46,
          51,
          42,
          57,
          18,
          53,
          13,
          47,
          5,
          45,
        ],
        c[1]
      )
      shape(
        [
          5, 31, 12, 21, 17, 21, 22, 15, 25, 10, 32, 8, 52, 17, 55, 14, 58, 12, 64, 22, 67, 34, 58, 41, 40, 43,
          29, 51, 19, 49, 11, 39, 4, 42,
        ],
        c[2]
      )
      shape([6, 30, 13, 23, 22, 21, 25, 13, 33, 9, 48, 19, 35, 17, 25, 28, 15, 27, 14, 33], c[3])
      shape([16, 33, 28, 32, 41, 20, 53, 19, 63, 32, 47, 24, 36, 37, 22, 35, 30, 47, 19, 39], c[1])
      shape([23, 21, 35, 14, 41, 18, 34, 17, 25, 25], c[4])
      path([31, 44, 44, 30, 54, 32, 60, 29], c[3], 3)
      path([36, 43, 46, 32, 54, 34, 60, 32], c[4])
      path([21, 50, 33, 51, 43, 44, 53, 43], c[3], 2)
      path([5, 42, 11, 40, 18, 49], c[4], 1)
      if (index % 2) {
        path([26, 9, 40, 14, 57, 13, 63, 20], c[4], 3)
        path([26, 11, 40, 16, 57, 15, 63, 22], c[3])
        path([53, 44, 62, 40, 68, 35], c[4], 2)
      } else {
        for (let i = 0; i < 6; i++) line(14 + i * 5, 28 - i, 16 + i * 5, 29 - i, c[4])
        rect(43, 35, 9, 5, c[4])
        rect(45, 36, 5, 2, c[1])
      }
      patch(14, 19, 48, 21, ['#fffacb34', '#0c173045', '#d6fff855'], 122, 2)
    })
    const end = x + size * (0.34 + Math.sin(phase) * 0.061)
    const ty = y - size * (0.06 + Math.cos(phase) * 0.13)
    p.shape([x + size * 0.26, y - size * 0.04, end, ty, x + size * 0.324, y + size * 0.115], c[3])
    p.line(x + size * 0.28, y + size * 0.022, end, ty, c[4])
  }
  function tumble(p, x, y, r, angle, water = false, heat = false, kind = '') {
    const { line, rect } = p
    const n = Math.floor(r)
    circle(p, x, y, n, '#0d1b30')
    circle(p, x, y + 1, n - 1, heat ? '#54363b' : '#1d3852')
    for (let j = 0; j < 38; j++) {
      const [cx, cy] = xy(x, y, n - 4, angle + (j * 6) / 38)
      rect(cx, cy, 2, 2, '#13213a')
    }
    const item =
      { uniform: 6, curtain: 4, bed: 3, van: 0, worn: 4, wool: 0, quilted: 2, down: 6, shell: 7 }[kind] ?? 3
    const outer = Array.from({ length: 24 }, (_, i) => xy(x, y, n, i / 4)).flat()
    p.clip(outer, () => {
      for (let i = 0; i < 5; i++) {
        const phase = angle * 1.04 + i * 1.2
        const u = ((phase % 6) + 6) % 6
        const lifting = u < 3.8
        const f = lifting ? u / 3.8 : (u - 3.8) / 2.2
        const dx = lifting ? -Math.cos(f * Math.PI) * 0.675 : 0.675 - 1.35 * f
        const dy = lifting ? 0.517 - f * 1.094 + 0.128 * Math.sin(f * Math.PI) : -0.577 + f * f * 1.094
        const py = y + n * (dy + 0.119 - 0.078 * Math.sin(i * 1.91))
        roll(
          p,
          x + n * dx,
          py,
          n * (i % 2 ? 0.954 : 1.048),
          [item, 5, item, item, kind === 'van' ? 6 : 1][i],
          phase * 2,
          i
        )
      }
    })
    if (water) {
      for (let j = -4; j <= n; j++) {
        const width = Math.floor(Math.sqrt(n * n - j * j))
        rect(x - width, y + j, width * 2, 1, j < -2 ? '#91e7e68c' : '#499dbb8e')
      }
      for (let i = 0; i < (n > 50 ? 73 : 14); i++) {
        const a = Math.round(Math.sin(i * 7 + angle * 0.7) * n * 0.885)
        const b = y + Math.round(n * (Math.sin(i * 0.33 + angle * 3) * 0.057 - 0.034))
        const k = Math.max(1, Math.floor(n * 0.021 * (1 + (i % 4))))
        circle(p, x + a, b, k, '#4e92a9bb')
        circle(p, x + a, b - 1, Math.max(1, k - 1), '#a3e2e7ad')
        rect(x + a, b - k, Math.max(1, k / 2), 1, '#ebfff2')
      }
    }
    line(x - n * 0.72, y - n * 0.48, x - n * 0.48, y - n * 0.72, '#c8eff1a6', Math.max(1, Math.floor(n * 0.09)))
    line(x - n * 0.72, y - n * 0.26, x - n * 0.25, y - n * 0.72, '#e2fbffa6', Math.max(1, Math.floor(n * 0.032)))
    line(x + n * 0.5, y + n * 0.65, x + n * 0.72, y + n * 0.38, '#9bd4ef7c')
    p.halo(x + n * 0.43, y - n * 0.43, n * 0.6, heat ? '#ffb54660' : '#80e2e840')
  }
  function washer(v, x, y, w, k, index = 0) {
    const { p, closed, live } = v
    const c = paints[k],
      h = Math.round(w * 1.18),
      r = Math.floor(w * 0.39),
      cx = Math.round(x + w * 0.5),
      cy = Math.round(y + h * 0.57)
    const { rect, fade, line } = p
    board(p, x, y, w, h, c[2])
    fade(x + 2, y + 1, w - 6, h - 3, '#c9fde02f', '#10213e63')
    rect(x + 4, y + 3, w - 8, h * 0.147, c[1])
    rect(x + 6, y + 5, w - 12, h * 0.147 - 3, ink)
    rect(x + 6, y + 6, w * 0.27, h * 0.147 - 6, c[2])
    rect(x + 8, y + 7, w * 0.27 - 4, 2, c[4])
    rect(x + 11, y + 11, w * 0.26 - 10, 2, c[0])
    rect(x + w * 0.38, y + 7, w * 0.28, h * 0.147 - 8, '#142d3a')
    for (const dx of [w * 0.73, w * 0.85]) {
      circle(p, x + dx, y + h * 0.1, 4, metal[0])
      circle(p, x + dx, y + h * 0.1 - 1, 3, metal[3])
      line(x + dx, y + h * 0.1, x + dx + 1, y + h * 0.1 - 3, white)
    }
    rect(x + 3, y + h * 0.19, w - 6, 1, ink)
    rect(x + 3, y + h * 0.2, w - 6, 1, c[4])
    if (!closed) {
      p.label(x + w * 0.52, y + h * 0.108, ['23', '06', '14'][index % 3], 10, mint)
      p.halo(cx, y + h * 0.1, w * 0.3, '#49dca82f')
    }
    ring(p, cx, cy, r)
    for (let i = 0; i < 3; i++) rect(x + w * 0.12, y + h - 11 + 3 * i, w * 0.5, 2, c[0])
    rect(x + w * 0.73, y + h - 12, w * 0.19, 8, c[1])
    rect(x + w * 0.74, y + h - 12, w * 0.18, 1, c[4])
    bolt(p, x + w - 7, y + h - 5)
    if (!closed && r > 15)
      live((a, t) => {
        tumble(a, cx, cy, r - 11, closed ? 0 : t * (index % 2 ? -1 : 1) * 0.8 + index, !closed && index % 2 === 0)
        if (!closed && Math.sin(t * 4 + index) > -0.7) a.rect(cx - w * 0.11, y + h * 0.09, 2, 3, sun)
      })
  }
  function steam(p, x, y, t, r = 1) {
    for (let j = 0; j < 17; j++) {
      const i = (j * 0.39 + t * 0.6) % 1
      const dx = x + r * (Math.sin(i * 5 - j * 7 + t) * 6 + i * 8)
      const radius = Math.floor((1 + i * 5) * r)
      p.ellipse(dx, y - i * r * 39, radius, 1 + radius, i < 0.5 ? '#ffdfc255' : '#fff5d829')
    }
  }
  function tiles(p, w, h, east) {
    const { rect, pick, line, patch, rand } = p
    rect(0, 0, w, h, ink)
    for (let j = 1; j < h; j += 13)
      for (let i = -11 * (Math.floor(j / 13) % 2); i < w; i += 23) {
        rect(
          i,
          j,
          22,
          12,
          pick(east ? ['#525976', '#546580', '#47556f', '#506882'] : ['#2e515c', '#345b62', '#416967', '#355e60'])
        )
        rect(i, j, 22, 1, '#f9fac834')
        rect(i, j, 1, 12, '#bdf9ff18')
        rect(i + 1, j + 11, 21, 1, '#0918293b')
        if (!rand(20)) line(i + 4, j + 5, i + 5, j + 1, '#1b24374d')
      }
    patch(0, 0, w, h, scratches, (w * h) / 58, 5)
    p.fade(0, 0, w, h, '#080c2856', '#14233919')
  }
  function windows(v, x, y, w, h) {
    const { p, s, weather, day, east, live } = v
    const { rect, fade, line, rand, patch } = p
    board(p, x - 6, y - 3, w + 12, h + 7, east ? '#465574' : '#604c43')
    const pic = CampPixel.image(s.loc)
    if (pic.naturalWidth) {
      const sw = Math.floor(pic.naturalWidth / 2),
        sh = Math.floor(pic.naturalHeight / 2)
      const dx = sw * (s.loc % 2),
        dy = sh * Number(s.loc % 4 >= 2)
      const width = Math.min(sw - 5, Math.round((350 * w) / h)),
        height = Math.min(sh - 8, Math.round((width * h) / w))
      p.ctx.drawImage(pic, dx + (sw - width) / 2, dy + 2, width, height, x, y, w, h)
    }
    fade(x, y, w, h, day ? '#c2e7ffd5' : v.dusk ? '#df8c5899' : '#0716398a', day ? '#98b6cc20' : '#0c1a4122')
    rect(x, y, w, 6, '#0a152343')
    for (let i = 0; i < w; i += 3) {
      const n = rand(6)
      rect(x + i, y, 2, n, '#d7efff54')
      rect(x + i, y + h - n, 3, n, '#d7efff75')
    }
    const n = Math.max(2, Math.floor(w / 68))
    for (let i = 0; i < n; i++) {
      const a = x + (i * w) / n
      const d = w / n
      for (let j = 0; j < 2; j++) line(a + 4, y + h * 0.62 + 9 * j, a + d * 0.67, y + 8 + 9 * j, '#def5f316', 3)
      rect(a - 2, y, 5, h, ink)
      rect(a - 1, y + 1, 3, h - 2, metal[1])
      rect(a + 1, y, 1, h, metal[2])
      patch(a + 2, y, d - 2, h, ['#d5eef733', '#ffeee142'], (d * h) / 92)
    }
    rect(x + w - 3, y, 4, h, ink)
    rect(x, y + h * 0.34, w, 4, ink)
    rect(x, y + h * 0.34, w, 1, metal[2])
    rect(x - 7, y + h, w + 14, 3, '#987157')
    rect(x - 7, y + h + 3, w + 14, 3, '#392f33')
    if (!v.closed && (weather.precip || weather.sky.includes('雪'))) {
      live((q, t) => {
        const limit = Math.floor((w * h) / 380)
        for (let j = 0; j < limit; j++) {
          const a = x + 3 + ((j * 871 + t * weather.wind * 1.26) % (w - 5)),
            b = y + 4 + ((j * 157 + t * (9 + (j % 15))) % (h - 9))
          q.rect(a, b, 1 + (j % 2), weather.sky.includes('雨') ? 3 : 1, '#f1faff88')
        }
      })
    }
    if (east && !v.closed)
      live((q, t) => {
        const k = x + w - ((v.motion === 'number' ? t * 82 + 94 : t * 62 + 63) % (w + 357))
        q.clip(
          [x + 2, y + h * 0.49, x + w - 3, y + h * 0.49, x + w - 3, y + h * 0.66, x + 2, y + h * 0.66],
          () => {
            q.rect(k, y + h * 0.51, 129, 16, '#27354f')
            q.rect(k, y + h * 0.51, 129, 2, '#cb652c')
            for (let j = 0; j < 12; j++)
              q.rect(k + 4 + j * 10, y + h * 0.51 + 4, 6, 4, j % 4 ? '#edb783' : '#51657b')
          }
        )
      })
  }
  function clock(p, x, y, t) {
    circle(p, x, y, 16, ink)
    circle(p, x, y, 14, '#b96c44')
    circle(p, x, y, 12, '#ffe3ab')
    for (let j = 0; j < 12; j++) p.line(...xy(x, y, 9.6, j / 2), ...xy(x, y, 11, j / 2), navy)
    p.line(x, y, ...xy(x, y, 7, t / 7200), ink, 2)
    p.line(x, y, ...xy(x, y, 9, t / 600), ink)
    circle(p, x, y, 1, red)
  }
  function pipe(p, x, y, w) {
    const { rect } = p
    rect(x, y - 1, w, 8, ink)
    rect(x, y, w, 6, '#533332')
    rect(x, y, w, 4, '#995434')
    rect(x, y + 1, w, 1, '#d99650')
    for (let j = x + 5; j < x + w; j += 83) {
      rect(j, y - 2, 8, 10, ink)
      rect(j + 1, y - 1, 5, 8, metal[1])
      rect(j + 1, y - 1, 4, 3, metal[2])
      rect(j + 1, y, 4, 1, metal[4])
    }
  }
  function luggage(p, x, y, w, n) {
    const c = paints[n],
      h = w * 0.741
    const { rect, line, path } = p
    path([x + w * 0.28, y - h, x + w * 0.32, y - h - 6, x + w * 0.66, y - h - 6, x + w * 0.74, y - h], ink, 3)
    line(x + w * 0.36, y - h - 7, x + w * 0.62, y - h - 7, metal[3])
    board(p, x, y - h, w, h, c[1], 1)
    rect(x + 2, y - h + 2, w - 4, h - 5, c[2])
    rect(x + 5, y - h + 5, w - 10, h - 11, c[1])
    for (let i = 7; i < w - 7; i += 4) line(x + i, y - h + 6, x + i, y - 7, c[2], 2)
    for (const j of [0.16, 0.812]) {
      rect(x + j * w - 1, y - h, 4, h, ink)
      rect(x + j * w, y - h, 2, h, '#93553b')
      rect(x + j * w - 1, y - h * 0.59, 4, 4, sun)
    }
    rect(x + w * 0.52, y - h + 2, w * 0.315, h * 0.283, '#f2d7a4')
    line(x + 0.627 * w, y - h + 1, x + w * 0.714, y - h * 0.702, red)
    p.patch(x, y - h, w, h, scratches, (w * h) / 41, 3)
  }
  function station(v, wx, high, large) {
    const { p, w, top, compact: c, live, home, closed } = v
    const { rect, line, label } = p
    const base = w - wx + 7,
      side = wx - 14
    const scale = Math.min(47, Math.floor(side / 2))
    if (!c || large) {
      rect(0, 0, wx - 6, high, ink)
      rect(0, 0, wx - 11, high, '#243448')
      const offset = large ? 18 : 7
      const count = Math.max(1, Math.floor((wx - 9) / scale))
      for (let y = high - 12; y > 30; y -= scale * 0.961 + 4) {
        for (let j = 0; j < count; j++)
          luggage(p, 3 + (j * (wx - 10)) / count, y, scale - 8, [1, 7, 6, 3, 2][(j + Math.floor(y)) % 5])
        board(p, 0, y + 1, wx - 7, 4, '#536778', 1)
      }
      for (let j = 0; j < 3; j++) {
        const x = wx - 9 - j * (wx * 0.441)
        rect(x - 3, 0, 5, high, ink)
        rect(x - 2, 0, 2, high, metal[2])
        for (let k = 0; k < high; k += 13) rect(x - 1, k, 1, 3, ink)
      }
      if (large && !c) {
        board(p, 3, offset + 14, wx - 18, 40, '#2a3445')
        rect(8, offset + 18, wx - 28, 31, ink)
        label(wx * 0.421, offset + 33, '东 站 洗 衣', 15, sun)
        label(wx * 0.818, offset + 33, '02', 17, mint)
        rect(12, offset + 45, wx - 40, 1, '#b37643')
        p.halo(wx * 0.36, offset + 28, 71, '#ffa15030')
      }
    }
    if (!c || large) {
      const n = c ? 1 : large ? 2 : 3
      const mw = Math.floor(Math.min(side / n - 4, high * 0.59))
      if (large) {
        board(p, base, 29, side, high - mw * 1.149 - 34, '#26344d')
        if (!c) {
          p.label(base + side * 0.286, 43, '到 站 领 号', 12, white)
          p.label(base + side * 0.755, 43, '05  06  07', 12, sun)
          for (let j = 0; j < 8; j++) {
            const x = base + side * (0.074 + j * 0.119)
            line(x, 54, x, high - mw * 1.15 - 12, metal[2])
            for (let k = 0; k < 4; k++) rect(x, 55 + k * 5, k === 0 ? 8 : 5, 1, metal[2])
          }
        }
      }
      if (mw > 36)
        for (let i = 0; i < n; i++) {
          const x = base + (i * side) / n
          washer(v, x, high - mw * 1.149, mw, i % 2 ? 6 : 1, i)
          rect(x + 4, high - mw * 1.147, mw - 8, 2, sun)
          for (let j = 0; j < 4; j++) line(x + 3 + j * 8, high - 5, x + 6 + j * 8, high - 10, '#db8f40', 2)
        }
    }
    if (!closed && home) {
      const count = c ? 2 : 5
      const y = top * (c ? 0.384 : 0.43)
      const left = c ? 8 : wx * 0.152
      const size = c ? 21 : 32
      const rw = size * count
      line(left - 4, y, left + rw + 2, y, ink, 4)
      line(left - 4, y - 1, left + rw + 2, y - 1, metal[3])
      live((a, t, dt) => {
        for (let i = 0; i < count; i++) {
          const pressed = v.motion === 'number' && v.tools.tag === i
          const xx = left + (i + 0.5) * size
          const offset = pressed ? Math.max(0, 1 - dt * 1.4) * 11 : 0
          const yy = y + 17 + Math.round(Math.sin(t * 2 + i) * 1.2) + offset
          a.rect(xx - size * 0.34, yy - size * 0.39, size * 0.742, size, ink)
          a.rect(
            xx - size * 0.34 + 1,
            yy - size * 0.39 + 1,
            size * 0.742 - 2,
            size - 2,
            i % 2 ? '#e8ae73' : '#fce3aa'
          )
          a.label(xx, yy + size * 0.2, '0' + (5 + i), c ? 10 : 12, ink)
          a.rect(xx - 3, y - 4, 6, 14 + offset, ink)
          a.rect(xx - 2, y - 4, 4, 12 + offset, '#cb6c44')
          a.rect(xx - 2, y - 3, 4, 3, sun)
        }
      })
      v.hot('laundryview:number', left + rw * 0.5, y + 15, rw, 48, '', '拨一下到站领号夹', 'lw-person')
    }
  }
  function linewash(v, high) {
    const { w, p, compact: c, top, live } = v
    const count = c ? 2 : 3
    const x = c ? w * 0.838 : w * 0.736
    const y = c ? top * 0.484 : top * 0.598
    const size = c ? 19 : Math.min(31, Math.floor(w * 0.043))
    const length = count * size
    p.line(x - 5, y, x + length + 3, y, ink, 3)
    p.line(x - 5, y, x + length + 3, y, '#edc795')
    if (!c) {
      board(p, w * 0.876, high - 66, w * 0.097, 62, '#7e4431')
      for (const [i, t] of ['迟取', '补扣', '找袜'].entries()) {
        const px = w * 0.883 + (i % 2) * 3,
          py = high - 60 + i * 18
        p.rect(px, py, w * 0.082, 15, i % 2 ? '#eeb979' : '#ffe3b3')
        p.label(px + w * 0.046, py + 7, t, 10, '#73342a')
        circle(p, px + 6, py + 4, 2, red)
      }
      v.hot('laundryview:slip', w * 0.92, high - 35, w * 0.09, 55, '', '翻一下柜台散条', 'lw-person')
    }
    live((a, t, dt) => {
      const tap = v.motion === 'wring' && dt < 0.86
      for (let i = 0; i < count; i++) {
        const cx = x + (i + 0.5) * size
        const dx = Math.sin(t * 2.23 + i) * 1.22 + (tap ? Math.sin(dt * 23) * (1 - dt) * 7 : 0)
        const k = tap ? size * 0.61 : size * 0.913
        sock(a, cx + dx, y + k * 0.597, k, [3, 6, 2][i])
        a.rect(cx - 1, y - 3, 4, 9, ink)
        a.rect(cx, y - 3, 2, 8, sun)
        const drop = (t * 0.65 + i * 0.24) % 1
        const yy = y + k * 1.14 + (high - y - k * 1.14) * drop * drop
        if (tap || drop > 0.36) a.ellipse(cx - 4, yy, 1, 2, mint)
        if (drop > 0.89) a.line(cx - 8, high, cx + 2, high, '#c5edea93')
      }
    })
    v.hot(
      'laundryview:wring',
      x + length * 0.5,
      y + size * 0.597,
      length + 4,
      Math.max(39, size * 1.416),
      '',
      '抖一抖滴水的袜子',
      'lw-person'
    )
  }
  function hall(v) {
    const { p, s, w, h, top, compact, home, shop, east, closed, live, role } = v
    const { rect, line, fade, halo } = p
    const large = home && top > 175
    const high = Math.round(top * (home ? 0.85 : 0.94))
    const ww = Math.round((compact ? 0.6 : east ? 0.443 : home ? 0.365 : 0.41) * w)
    const wx = Math.round((w - ww) / 2)
    const shelf = large ? Math.max(58, high * 0.47) : high * 0.63
    tiles(p, w, h, east)
    windows(v, wx, Math.floor(high * 0.1), ww, Math.floor(high * 0.88))
    if (east) station(v, wx, high, large)
    else {
      const n = large && !compact ? 2 : 1
      const mw = Math.min(Math.floor((wx - 10) / n), Math.floor((high - shelf) / 1.15))
      if (large) {
        shelves(p, 4, 23, wx - 10, Math.max(24, Math.floor((shelf - 17) / 30) * 30))
        if (shop && !compact)
          for (let j = 0; j < n; j++)
            washer(v, wx - 12 - (j + 1) * (mw + 3), high - 1.15 * mw, mw, east ? 1 : 0, j)
        else if (mw > 40) washer(v, Math.max(-14, wx - 7 - mw), high - 1.15 * mw, mw, east ? 1 : shop ? 0 : 6)
      } else if (!compact) shelves(p, 1, 18, wx - 12, high - 6)
      if (large && !compact && shop) {
        const left = wx - 15 - n * (mw + 3)
        if (left > 40) {
          const cx = (left - 4) / 2
          for (let j = 0; j < 2; j++) washer(v, cx - 28, high - 67 * (j + 1), 55, 6, j + 1)
        }
      }
      pipe(p, 0, 4, w)
      pipe(p, w - wx + 2, Math.round(top * 0.22), wx)
      const rail = w - wx + 9
      const ry = Math.floor(top * (large ? 0.32 : 0.26))
      rect(rail, ry, wx, 5, ink)
      rect(rail, ry + 1, wx, 2, metal[3])
      rect(rail, ry + 3, wx, 1, metal[1])
      const size = Math.min(90, Math.floor((high - ry) * 0.78))
      if (size > 20) {
        const count = Math.max(2, Math.ceil(wx / (size * 0.63)))
        for (let j = 0; j < count; j++)
          coat(
            p,
            w - 15 - ((wx - 12) * j) / count,
            ry + size * 0.55,
            size,
            [1, 6, 0, 2, 4][(j + s.loc) % 5],
            j % 3 === 0 ? 'uniform' : j % 3 === 1 ? 'quilted' : 'jacket'
          )
      }
      if (large) {
        const signW = Math.min(186, wx - 13)
        board(p, 6, Math.floor(shelf - 31), signW, 27, shop ? (east ? '#522939' : '#13424a') : '#253e57', 2)
        const gl = east ? sun : mint
        p.label(
          signW / 2 + 6,
          shelf - 17,
          signW < 95 && !shop ? (s.loc === 11 ? '快洗' : '代收') : v.site.name,
          signW < 112 ? 12 : 16,
          gl
        )
        rect(10, shelf - 30, signW - 8, 1, gl)
        for (const dx of [9, signW + 2]) rect(dx, shelf - 8, 2, 2, metal[2])
        halo(signW / 2, shelf - 21, signW * 0.7, east ? '#ff79303b' : '#54e6cf44')
        if (!compact) clock(p, wx - 34, 49, s.t)
        const dx = w - wx + 5
        if (!compact) {
          shelves(p, dx, 13, wx - 4, Math.max(31, ry - 21))
          for (let i = 0; i < 3; i++) bottle(p, dx + 5 + i * 13, high + 3, [1, 2, 0][i], 23 + i * 4)
          if (!shop) {
            for (let i = 0; i < 3; i++) board(p, 4 + i * 36, high - 67, 33, 65, paints[(i + 3) % 8][1])
            for (let i = 0; i < 3; i++) {
              rect(10 + i * 36, high - 61, 21, 9, '#eedab2')
              p.label(20 + i * 36, high - 57, '0' + (1 + i), 8, ink)
              for (let j = 0; j < 4; j++) rect(10 + i * 36, high - 23 + j * 3, 21, 2, ink)
              bolt(p, 29 + i * 36, high - 37)
            }
          }
        }
      }
    }
    if (home) {
      fade(0, high + 4, w, top - high, '#182132', '#406272')
      for (let x = 0; x < w; x += 44) line(x, high + 4, x + (x - w / 2) * 0.065, top, ink)
      for (let j = 0; j < Math.max(0, top - high); j += 8) rect(0, high + j, w, 1, '#0c162846')
      p.patch(
        0,
        high,
        w,
        top - high,
        ['#edb46840', '#84cdc02c', '#a7d5ef38', '#182839b3'],
        (w * (top - high)) / 14,
        10
      )
    }
    if (large && !closed && s.loc === 2) linewash(v, high)
    const width = Math.round(Math.min(large ? 138 : 89, (top - (compact ? 27 : 12)) * 0.72, w * 0.29))
    const px = Math.round(w * 0.51)
    if (!closed)
      live((a, t) => {
        person(
          a,
          px,
          top + 1 + Math.round(Math.sin(t * 2.7) * 0.8),
          width,
          role,
          t > 0 && (t * 1.05 + 1.3) % 4 < 0.17
        )
      })
    const lamps = compact ? [0.74] : east ? [0.285, 0.719] : [0.335, 0.676]
    for (const u of lamps) lamp(p, w * u, Math.min(top * 0.29, large ? 45 : 31), large ? 18 : 11, u < 0.46)
    if (large && !east) {
      pipe(p, 0, 16, wx - 5)
      line(wx, 17, wx + ww * 0.44, 33, ink, 2)
      line(wx + ww * 0.44, 33, wx + ww, 15, ink, 2)
      for (let j = 1; j < 10; j++) {
        const x = wx + (ww * j) / 10,
          y = 33 - Math.abs(4.4 - j) * 3.2
        rect(x, y, 2, 5, ink)
        rect(x, y + 4, 3, 4, j % 3 ? white : '#e78e53')
        halo(x + 1, y + 6, 9, '#ffb23a60')
      }
      if (!closed) live((a, t) => steam(a, w * 0.69, top - 7, t, 0.85))
    }
    if (closed) {
      rect(0, 0, w, top, '#09172dcd')
      for (let j = 0; j < top; j += 10) {
        rect(0, j, w, 9, '#3b4f66c4')
        rect(0, j, w, 1, '#8191a677')
        p.patch(0, j, w, 9, scratches, w / 4, 6)
      }
      fade(0, 0, w, top, '#06122258', '#10132a9f')
    }
    wood(p, 0, top, w, h - top, true)
    rect(0, top, w, 4, ink)
    rect(0, top + 4, w, 1, sun)
    fade(0, top, w, h - top, '#87341811', '#220c2296')
    halo(w * 0.35, top + 13, w * 0.45, '#ffc06c38')
    if (!compact) {
      fade(0, 0, w * 0.2, h, '#09081978', '#14223a00', false)
      fade(w * 0.8, 0, w * 0.2, h, '#14223a00', '#09081964', false)
    }
  }
  function fabric(p, x, y, w, h, n, pattern = true) {
    const { rect, line } = p
    const c = paints[n]
    rect(x - 1, y + 1, w + 2, h + 3, '#0c102677')
    rect(x, y, w, h, c[1])
    rect(x + 1, y + 1, w - 3, h - 3, c[2])
    rect(x + 2, y + 1, w - 5, h * 0.44, c[3])
    if (pattern)
      for (let i = 4; i < w - 3; i += 11) {
        rect(x + i, y + 1, 3, h - 3, '#ffffc428')
        rect(x + i + 3, y + 1, 1, h - 3, '#0d1e344c')
      }
    for (let j = 3; j < h - 4; j += 10) rect(x + 1, y + j, w - 3, 2, '#fffbb322')
    for (const j of [y + 2, y + h - 4]) line(x + 1, j, x + w - 3, j, c[4], 1, 2)
    const colors = ['#fff4c52a', '#1c0f2d3d', '#d0ffda25']
    for (let j = 2; j < h - 2; j += 2)
      for (let i = ((137 * j) % 7) + 2; i < w - 3; i += 8) {
        const n = (i * 941 + j * 17 + i * j * 263) % 53
        rect(x + i + (n % 3), y + j + (n % 2), 1 + (n % 2), 1, colors[n % 3])
      }
  }
  function linen(p, x, y, w, n = 1, num = 3) {
    for (let i = 0; i < num; i++) {
      const c = (n + i) % 8
      const a = x - w / 2 + (i % 2) * 3,
        b = y - (i + 1) * w * 0.179
      const h = Math.round(w * 0.19)
      fabric(p, a, b, w, h, c)
      p.line(a + 2, b + h / 2, a + w * 0.73, b + h / 2, paints[c][1], 2)
      p.line(a + 3, b + h / 2 + 2, a + w * 0.63, b + h / 2 + 2, paints[c][3])
      p.rect(a + w * 0.72, b, w * 0.14, h, paints[c][4])
      p.rect(a + w * 0.74, b + 2, w * 0.11, 3, paints[c][1])
    }
  }
  function basket(p, x, y, w, full = true, token = 0) {
    const h = w * 0.54
    const { ellipse, shape, line, rect } = p
    const c = paints[token]
    ellipse(x, y + 2, w * 0.5, 5, '#150d217e')
    shape([x - w * 0.46, y - h * 0.81, x - w * 0.43, y - h, x + w * 0.42, y - h, x + w * 0.46, y - h * 0.81], ink)
    if (full) linen(p, x, y - h * 0.52, w * 0.8, token + 2)
    const a = x - w / 2,
      b = x + w / 2,
      t = y - h * 0.8
    shape([a, t, b, t, b - w * 0.085, y + 2, a + w * 0.085, y + 2], ink)
    shape([a + 3, t + 1, b - 3, t + 1, b - w * 0.099, y - 1, a + w * 0.099, y - 1], c[1])
    for (let j = 0; j < 5; j++) {
      const thick = Math.max(2, h * 0.1)
      const dx = 4 + j * w * 0.016,
        dy = t + 3 + j * h * 0.143
      rect(a + dx, dy, w - dx * 2, thick, c[2])
      line(a + dx, dy, b - dx, dy, c[3])
      for (let k = 0; k < 9; k++) {
        const u = (0.05 + k / 10) * (w - 2 * dx)
        rect(a + dx + u, dy + 1, w * 0.05, thick - 1, '#101932ad')
        rect(a + dx + u, dy + thick, w * 0.05, 1, c[4])
      }
    }
    rect(a, t - 4, w, 8, ink)
    rect(a + 1, t - 3, w - 2, 5, c[3])
    rect(a + 2, t - 2, w - 4, 1, c[4])
    rect(x - w * 0.14, t - 3, w * 0.28, 4, c[1])
    if (full) fabric(p, x + w * 0.13, t - 7, w * 0.23, w * 0.24, 5)
  }
  function iron(p, x, y, w, t = 0) {
    sprite(p, 'iron', x, y, w, w * 0.77, 100, 77, (b) => {
      const { shape, rect, line, path, patch, ellipse } = b
      ellipse(51, 70, 48, 5, '#150f277f')
      path([87, 28, 91, 22, 89, 9, 97, 4, 99, 4], ink, 4)
      path([87, 28, 91, 22, 89, 9, 97, 4], metal[2], 1)
      shape(
        [
          1, 65, 3, 59, 29, 35, 49, 26, 47, 20, 35, 22, 30, 15, 41, 9, 81, 8, 88, 11, 90, 28, 96, 69, 91, 72, 3,
          72,
        ],
        ink
      )
      shape([34, 16, 42, 11, 79, 10, 86, 14, 90, 37, 76, 32, 75, 21, 67, 17, 51, 17, 38, 20], metal[2])
      shape([34, 16, 42, 11, 79, 10, 86, 14, 89, 26, 81, 14, 47, 14, 35, 18], metal[4])
      rect(49, 22, 18, 5, ink)
      rect(52, 22, 13, 3, '#aa4936')
      shape([3, 64, 33, 35, 48, 29, 74, 27, 86, 31, 91, 60, 90, 65], metal[1])
      shape([9, 60, 35, 36, 50, 30, 75, 29, 86, 33, 87, 57], metal[3])
      shape([15, 57, 40, 37, 56, 32, 80, 33, 83, 51, 39, 56], '#2e6f74')
      path([17, 54, 39, 37, 53, 34, 75, 33], mint, 2)
      path([17, 55, 33, 51, 50, 48, 79, 47, 79, 41], '#57aba6', 2)
      path([6, 62, 29, 57, 87, 57], metal[4], 2)
      line(4, 65, 91, 65, metal[0], 2)
      line(4, 67, 91, 67, metal[4], 2)
      line(4, 69, 92, 69, metal[2])
      patch(45, 37, 36, 14, scratches, 51)
      for (let j = 0; j < 5; j++) line(58 + 4 * j, 37, 58 + 4 * j, 41, navy, 2)
      rect(81, 18, 5, 5, ink)
      rect(82, 18, 3, 4, '#ea6339')
      for (let j = 0; j < 13; j++) rect(9 + 6 * j, 67, 2, 2, ink)
    })
    if (t) steam(p, x - w * 0.37, y + w * 0.14, t, w / 100)
  }
  function emblem(b, x, y, i) {
    const { line, rect, shape, ellipse } = b
    const c = paints[[1, 0, 3, 4, 6, 0, 6, 7][i]]
    if (i === 0) {
      line(x - 4, y + 2, x, y - 7, '#95bd71', 2)
      line(x + 5, y + 1, x, y - 7, '#95bd71', 2)
      for (const a of [x - 4, x + 4]) {
        ellipse(a, y + 3, 4, 4, '#da3444')
        rect(a - 2, y + 1, 2, 2, white)
      }
    } else if (i === 1) {
      shape(
        [x, y + 5, x - 8, y - 2, x - 7, y - 7, x - 2, y - 6, x, y - 3, x + 4, y - 6, x + 8, y - 4, x + 8, y - 1],
        '#ffca45'
      )
      line(x, y + 4, x, y + 8, '#f5a739', 2)
    } else if (i === 2) {
      circle(b, x - 1, y, 7, '#ffd762')
      circle(b, x + 2, y - 2, 6, c[2])
      rect(x + 4, y - 4, 2, 2, white)
    } else if (i === 3) {
      shape(
        [x, y + 8, x - 8, y, x - 7, y - 6, x - 3, y - 7, x, y - 4, x + 4, y - 7, x + 8, y - 4, x + 8, y],
        '#ffbd9a'
      )
      rect(x - 6, y - 4, 3, 2, white)
    } else if (i === 4) {
      shape(
        [x - 1, y - 8, x + 7, y - 8, x + 1, y - 1, x + 6, y - 1, x - 7, y + 9, x - 2, y + 1, x - 7, y + 1],
        '#ffd955'
      )
    } else if (i === 5) {
      ellipse(x - 2, y, 6, 5, '#f19650')
      shape([x + 2, y, x + 8, y - 6, x + 8, y + 6], '#ffc466')
      rect(x - 6, y - 2, 2, 2, ink)
      rect(x - 2, y - 1, 2, 2, '#ffcb89')
    } else if (i === 6) {
      for (let j = 0; j < 4; j++) line(...xy(x, y, 7, j * 0.75), ...xy(x, y, 7, j * 0.75 + 3), white, 2)
      rect(x - 1, y - 1, 3, 3, mint)
    } else {
      ellipse(x, y, 8, 5, white)
      circle(b, x, y - 1, 6, white)
      circle(b, x + 1, y - 1, 4, sun)
    }
  }
  function sock(p, x, y, w, n) {
    sprite(p, 'sock' + n, x, y, w, w * 1.29, 49, 63, (b) => {
      const { rect, shape, line, patch } = b
      const c = paints[[1, 0, 3, 4, 6, 0, 6, 7][n]]
      shape(
        [
          14, 1, 47, 1, 47, 11, 45, 15, 47, 47, 44, 55, 39, 60, 7, 62, 2, 58, 0, 48, 4, 42, 16, 35, 16, 12, 14,
          11,
        ],
        ink
      )
      shape([17, 4, 44, 4, 43, 14, 45, 46, 42, 53, 37, 57, 8, 60, 4, 56, 3, 49, 6, 44, 19, 36, 19, 11], c[1])
      shape([17, 4, 43, 4, 40, 16, 42, 45, 39, 53, 8, 57, 4, 53, 5, 46, 20, 36, 20, 10], c[2])
      shape([5, 45, 12, 41, 19, 59, 8, 60, 4, 56, 3, 49], c[4])
      shape([37, 37, 44, 36, 45, 48, 41, 54, 37, 57, 31, 49], c[3])
      rect(17, 4, 28, 8, c[4])
      rect(17, 8, 27, 2, c[2])
      for (let i = 0; i < 12; i++) rect(18 + 2 * i, 4, 1, 7, '#000e1c1a')
      line(20, 15, 20, 35, c[3], 2)
      line(23, 13, 23, 30, c[1])
      line(18, 39, 25, 42, c[1])
      patch(19, 13, 23, 40, scratches, 160, 2)
      patch(6, 46, 32, 9, scratches, 32, 2)
      emblem(b, 31, 25, n)
    })
  }
  function quilt(p, x, y, w, h, motif, i, flip = 0) {
    const key = 'motif' + motif
    if (i !== undefined) {
      p.ctx.save()
      p.ctx.translate(Math.round(x), Math.round(y))
      p.ctx.scale(flip & 16 ? -1 : 1, flip & 32 ? -1 : 1)
      p.clip([-w / 2, -h / 2, w / 2, -h / 2, w / 2, h / 2, -w / 2, h / 2], () =>
        quilt(p, (i % 2 ? -0.5 : 0.5) * w, (i >= 2 ? -0.5 : 0.5) * h, w * 2, h * 2, motif)
      )
      p.ctx.restore()
      return
    }
    sprite(p, key, x, y, w, h, 100, 82, (b) => {
      const { rect, line, shape, path, patch } = b
      rect(0, 0, 100, 82, ['#2d7182', '#b75b32', '#a54435', '#3c4872', '#6ca5aa', '#b67444'][motif])
      shape(
        [0, 62, 14, 57, 40, 64, 80, 53, 100, 57, 100, 82, 0, 82],
        ['#65c9c0', '#da8c4a', '#df8043', '#5b6984', '#aecbba', '#ecc578'][motif]
      )
      if (motif === 0) {
        shape(
          [
            6, 45, 15, 30, 35, 26, 58, 40, 73, 42, 82, 36, 69, 29, 65, 22, 78, 22, 86, 25, 94, 15, 97, 24, 89, 36,
            86, 51, 75, 62, 39, 68, 15, 61,
          ],
          ink
        )
        shape(
          [
            8, 45, 16, 32, 35, 29, 58, 42, 74, 44, 84, 37, 70, 27, 69, 24, 79, 25, 86, 29, 94, 19, 94, 25, 87, 35,
            84, 51, 74, 60, 42, 66, 16, 59,
          ],
          '#488dc2'
        )
        shape([10, 48, 30, 52, 50, 56, 77, 56, 69, 61, 39, 66, 16, 58], white)
        shape([41, 47, 56, 46, 62, 57, 46, 54], '#306193')
        circle(b, 21, 41, 3, ink)
        rect(20, 39, 2, 2, white)
        path([27, 24, 28, 17, 22, 12, 17, 12], white, 3)
        path([32, 23, 36, 17, 42, 16], white, 3)
      } else if (motif === 1) {
        shape(
          [14, 47, 15, 10, 36, 20, 62, 19, 83, 6, 83, 40, 89, 49, 84, 61, 63, 70, 33, 70, 13, 61, 10, 54],
          ink
        )
        shape(
          [17, 45, 17, 15, 35, 23, 62, 22, 80, 11, 80, 40, 86, 49, 82, 59, 64, 68, 34, 68, 15, 59, 13, 54],
          '#ed9446'
        )
        shape([19, 54, 31, 47, 66, 47, 80, 54, 73, 63, 56, 68, 38, 68, 22, 61], white)
        for (const a of [32, 64]) {
          circle(b, a, 41, 4, ink)
          rect(a, 39, 2, 2, white)
          for (const j of [-1, 1]) line(a + (a < 40 ? -8 : 8), 52, a + (a < 40 ? -25 : 25), 52 + j * 7, ink, 2)
        }
        rect(45, 49, 7, 3, '#953b33')
        line(48, 52, 48, 57, ink, 2)
        line(44, 57, 52, 57, ink, 2)
        for (let j = 0; j < 3; j++) rect(39 + 8 * j, 22, 4, 8, '#af542e')
      } else if (motif === 2) {
        circle(b, 50, 42, 32, sun)
        shape([39, 7, 59, 7, 59, 19, 69, 30, 69, 72, 29, 72, 29, 30, 39, 18], ink)
        shape([41, 9, 57, 9, 57, 19, 65, 31, 65, 69, 32, 69, 32, 31, 41, 19], '#39846e')
        rect(32, 36, 34, 23, white)
        circle(b, 49, 47, 9, '#d94b33')
        rect(39, 7, 22, 6, red)
        line(35, 31, 35, 62, mint, 3)
        for (let j = 0; j < 6; j++) circle(b, j % 2 ? 72 : 22, 18 + j * 8, 2, white)
      } else if (motif === 3) {
        circle(b, 76, 18, 12, white)
        rect(5, 58, 92, 8, ink)
        rect(7, 23, 83, 35, ink)
        rect(9, 25, 79, 30, '#34766e')
        rect(8, 23, 81, 4, '#a8d3ad')
        for (let j = 0; j < 5; j++) {
          rect(13 + j * 15, 31, 12, 12, ink)
          rect(14 + j * 15, 32, 10, 9, sun)
          rect(15 + j * 15, 33, 3, 7, white)
          circle(b, 18 + j * 15, 58, 5, ink)
        }
        rect(9, 48, 79, 4, sun)
        line(4, 68, 95, 68, '#dad6b8', 2)
      } else if (motif === 4) {
        shape(
          [
            0, 12, 18, 12, 46, 32, 76, 9, 99, 11, 76, 23, 54, 42, 69, 41, 78, 36, 86, 38, 93, 44, 84, 49, 55, 47,
            36, 59, 25, 57, 36, 43,
          ],
          white
        )
        shape([0, 12, 17, 12, 31, 22, 18, 21, 22, 30], navy)
        shape([73, 12, 82, 8, 99, 11, 86, 18, 81, 16], navy)
        rect(81, 39, 3, 3, ink)
        rect(88, 43, 7, 3, sun)
      } else {
        shape([14, 37, 86, 37, 80, 56, 65, 65, 65, 71, 34, 71, 34, 66, 18, 56], ink)
        shape([16, 39, 83, 39, 76, 55, 61, 64, 61, 68, 36, 68, 36, 64, 21, 55], '#932d36')
        rect(13, 38, 76, 6, white)
        rect(21, 50, 58, 4, sun)
        for (const a of [25, 43, 59]) path([a, 32, a + 3, 26, a - 3, 18, a, 12], white, 3)
        line(65, 40, 91, 10, ink, 3)
        line(59, 40, 81, 7, ink, 3)
      }
      patch(0, 0, 100, 82, ['#fff8d834', '#13204526', '#ffdb6730'], 680, 2)
      for (let j = 0; j < 82; j += 3) line(1, j, 99, j, '#19163518')
      for (let j = 0; j < 100; j += 3) line(j, 1, j, 81, '#ffe6bb17')
    })
  }
  function brush(p, x, y, w, n) {
    sprite(p, 'tool' + n, x, y, w, w, 54, 54, (b) => {
      const { ellipse, shape, rect, line, path } = b
      ellipse(28, 48, 24, 4, '#0a112060')
      if (n === 0) {
        path([13, 14, 3, 27, 11, 34, 23, 23, 43, 44], ink, 6)
        path([13, 14, 4, 27, 11, 34, 23, 23, 43, 44], metal[3], 2)
        line(32, 33, 44, 45, ink, 10)
        line(31, 32, 43, 44, red, 7)
        line(31, 29, 43, 41, '#f18156', 2)
        shape([6, 21, 26, 1, 44, 17, 23, 38, 15, 35], ink)
        shape([9, 21, 26, 4, 41, 17, 23, 35, 16, 33], metal[3])
        shape([10, 20, 26, 5, 35, 12, 17, 30], white)
        ellipse(17, 28, 7, 6, '#ded3ab')
        ellipse(17, 28, 3, 3, '#725d56')
      } else if (n === 1) {
        shape([17, 9, 44, 9, 36, 15, 34, 26, 40, 32, 40, 49, 15, 49, 15, 32, 23, 19], ink)
        shape([26, 19, 32, 19, 32, 27, 38, 32, 38, 47, 17, 47, 17, 34], metal[3])
        rect(18, 34, 19, 11, '#3da6bc')
        rect(19, 34, 16, 2, mint)
        rect(23, 11, 13, 6, '#ee8a41')
        rect(14, 7, 29, 6, ink)
        rect(15, 8, 25, 4, '#ce5839')
        rect(9, 8, 6, 4, '#ffdc8e')
        rect(19, 36, 2, 7, white)
        path([21, 15, 17, 22, 13, 23], ink, 3)
      } else {
        rect(4, 27, 46, 19, ink)
        for (let j = 0; j < 14; j++) rect(6 + j * 3, 32, 2, 11 + (j % 2), j % 3 ? '#ffe4a6' : '#ad6a42')
        rect(5, 24, 44, 8, ink)
        rect(7, 22, 40, 8, '#b96130')
        rect(8, 21, 38, 4, '#eb9c4a')
        path([15, 23, 18, 12, 35, 12, 40, 24], ink, 8)
        path([15, 22, 18, 12, 35, 12, 40, 22], '#bc6839', 5)
        line(18, 10, 36, 10, sun, 2)
      }
    })
  }
  function hand(p, x, y, k = 1) {
    sprite(p, 'hand', x + 16 * k, y + 17 * k, 42 * k, 42 * k, 32, 32, (b) => {
      const { rect, shape, line, path } = b
      shape(
        [
          9, 16, 2, 11, 1, 6, 4, 2, 9, 2, 13, 0, 16, 1, 19, 1, 21, 3, 24, 3, 28, 8, 29, 14, 32, 18, 32, 32, 17,
          32, 12, 27, 7, 26, 2, 20, 2, 16, 4, 14,
        ],
        ink
      )
      shape(
        [
          12, 19, 6, 13, 3, 9, 3, 6, 5, 4, 10, 4, 14, 2, 16, 4, 19, 3, 21, 6, 24, 5, 27, 9, 27, 15, 29, 19, 19,
          29, 14, 25, 9, 24, 4, 20, 4, 17, 6, 16,
        ],
        '#c57052'
      )
      shape(
        [
          9, 14, 4, 9, 4, 5, 8, 4, 10, 5, 13, 3, 17, 5, 19, 4, 22, 7, 24, 6, 26, 10, 26, 15, 21, 18, 18, 22, 10,
          22, 5, 20, 4, 17, 6, 17, 12, 19, 15, 17,
        ],
        '#f4ae75'
      )
      path([9, 4, 12, 7, 15, 10], '#b96954')
      line(16, 4, 20, 8, '#a55d48')
      line(6, 5, 11, 10, '#fed799', 2)
      line(5, 17, 8, 19, '#ffe3b3', 2)
      rect(13, 6, 2, 2, '#ffe5bb')
      rect(20, 9, 2, 2, '#ffcf90')
      path([9, 12, 14, 17, 11, 19, 7, 17], '#a45544')
      shape([11, 27, 27, 12, 32, 17, 32, 32, 16, 32], ink)
      shape([14, 27, 27, 14, 32, 19, 32, 32, 19, 32], '#354665')
      line(16, 27, 27, 16, '#7bafaa', 3)
      line(19, 28, 29, 18, navy, 2)
      line(20, 27, 28, 19, '#daaa64', 1, 2)
      line(22, 31, 31, 22, '#597f8d', 2)
    })
  }
  function parcel(p, x, y, w, n) {
    const { rect, shape, line } = p
    linen(p, x, y, w, n)
    const a = x - w * 0.5,
      b = y - w * 0.56
    rect(a - 3, b - 1, w + 6, w * 0.57, '#cda86ab6')
    shape([a - 3, b, a + 10, b - 7, a + w - 2, b - 7, a + w + 4, b], '#f2ca8d')
    rect(x - 2, b - 7, 4, w * 0.6, '#864737')
    rect(a - 2, b + w * 0.25, w + 5, 3, '#794435')
    line(x - 1, b - 7, x - 1, y, white)
    line(a - 3, b + w * 0.26, a + w + 2, b + w * 0.26, white)
    paper(p, x - w * 0.22, y - w * 0.4, w * 0.44, w * 0.25)
  }
  globalThis.LaundryArt = Object.freeze({
    ink,
    navy,
    white,
    metal,
    copper,
    sun,
    mint,
    red,
    paints,
    scratches,
    sprite,
    circle,
    board,
    wood,
    paper,
    bolt,
    xy,
    coat,
    person,
    bottle,
    duck,
    ring,
    tumble,
    roll,
    washer,
    steam,
    hall,
    fabric,
    linen,
    basket,
    iron,
    quilt,
    sock,
    brush,
    parcel,
    hand,
  })
})()

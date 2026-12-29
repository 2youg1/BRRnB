;(() => {
  'use strict'
  const A = MotorsArt
  const ink = '#0d182c',
    silver = '#90acc2',
    snow = '#e6effd',
    light = '#fff1c4'
  const ready = (art) => art.complete && art.naturalWidth > 0
  function type(q) {
    if (q.kind === 'sign' && q.c.missed) return 'ramp'
    if (!q.c.step && q.zone === 0) return 'port'
    if (q.kind === 'sign' && !q.next) return 'street'
    if (q.kind === 'bay') return 'street'
    if (q.kind === 'cross') return 'street'
    if (/隧道/.test(q.road)) return 'tunnel'
    if (/桥|沿江|滨海/.test(q.road)) return 'bridge'
    if (/岭|果园|雪线/.test(q.road)) return 'ridge'
    if ([0, 1, 5, 6, 13, 17, 18, 22].includes(q.zone)) return 'port'
    return 'street'
  }
  function skyline(s, q, w, h, art) {
    const sky = A.off(w, h)
    const { r, l, oval, grad, glow, grit, c } = A.brush(sky)
    const n = A.random(1729 + q.zone * 327)
    const night = q.night
    const wet = q.w.storm || q.w.precip > 0
    const hour = (s.t % 86400) / 3600
    const low = Math.abs(hour - 7) < 1.8 || Math.abs(hour - 17) < 1.8
    const colors = night
      ? low
        ? ['#182d5d', '#434883', '#d38380', '#fac695']
        : ['#0f2348', '#244279', '#516296', '#c4818c']
      : wet
        ? ['#556d8e', '#8099b2', '#afbad1', '#f0e4da']
        : low
          ? ['#414f87', '#9e6683', '#f19e7c', '#ffe89a']
          : ['#37659c', '#6e9bca', '#b3c9e0', '#f9dfa9']
    grad(0, 0, w, h, ...colors)
    for (let x = 0; x < w; x += 41 + n(58)) {
      const y = h * (0.18 + n(54) * 0.01)
      for (let j = 0; j < 80; j++) {
        const b = n(112),
          v = y + Math.sin(b / 20) * 5 + n(10),
          size = n(10)
        oval(x + b, v, size + 4, size * 0.52, night ? '#859dd50c' : '#fffde710')
        if (n(3) === 0) r(x + b, v + 4, 7 + n(13), 1, night ? '#dabcdf24' : '#fde6db32')
      }
    }
    if (night && !wet) for (let k = 0; k < 180; k++) r(n(w), n(h * 0.63), 1, 1, n(2) ? '#a3aff3' : '#fef9f6')
    if (!wet) {
      const x = w * (0.31 + 0.036 * (hour % 8)),
        y = h * (low ? 0.61 : 0.31)
      glow(x, y, h * 0.62, night ? '#b4cff9' : '#ffd173', night ? 0.25 : 0.83)
      glow(x, y, h * 0.19, '#fffbbe', night ? 0.18 : 0.79)
      oval(x, y, h * 0.071, h * 0.071, night ? '#ceddf6' : '#fffccc')
    }
    for (let j = 0; j < 2; j++) {
      let rise = 0
      for (let x = 0; x < w; x++) {
        rise = rise * 0.985 + (n(3) - 1) * 0.72
        const y =
          h *
            (0.7 +
              0.09 * j +
              0.042 * Math.sin(x * 0.015) +
              0.08 * Math.cos(x * 0.03 + j) +
              0.025 * Math.sin(x * 0.065)) +
          rise
        r(x, y, 1, h, night ? (j ? '#273d64' : '#4a5b8d') : j ? '#7c8ca9' : '#9ba7c4')
        r(x, y, 1, 1 + n(4), night ? '#8ea0c271' : '#f3f7ff96')
      }
    }
    if (ready(art)) {
      const vw = Math.floor(art.naturalWidth / 2),
        vh = Math.floor(art.naturalHeight / 2)
      const cut = vh * 0.295
      const cell = Math.round(h * 1.76)
      for (let x = 0; x < w; x += cell) {
        for (let y = 0; y < h * 0.57; y++) {
          c.globalAlpha = Math.min(night ? 0.91 : 0.71, y / (h * 0.26))
          c.drawImage(
            art,
            vw * (q.zone % 2) + 1,
            vh * ((q.zone % 4) >> 1) + Math.floor((y * cut) / (h * 0.57)),
            vw - 2,
            1,
            x,
            Math.round(h * 0.43 + y),
            cell,
            1
          )
        }
      }
      c.globalAlpha = 1
    }
    const port = [0, 1, 5, 6, 13, 17, 18, 22].includes(q.zone)
    for (let x = 0; x < w;) {
      const span = 8 + n(24),
        height = 5 + n(h * (port ? 0.13 : 0.24)),
        y = h - height
      r(x, y, span, height, night ? '#243353' : '#5e708e')
      r(x, y, span * 0.26, height, night ? '#182844' : '#435c7d')
      r(x, y - 1, span, 1, night ? '#91a4c5' : '#dae9f9')
      r(x + 2, y - 5, n(span * 0.5), 5, night ? '#1a2848' : '#536987')
      for (let i = 2; i < span - 2; i += 4)
        for (let j = 3; j < height; j += 5) {
          const lit = n(5) < (night ? 2 : 1)
          r(x + i, y + j, 2, 2, lit ? '#f99c60' : night ? '#435574' : '#86a8c7')
          if (lit) r(x + i, y + j, 2, 1, '#ffecb6')
        }
      x += span + n(11)
    }
    if (port)
      for (let i = 0; i < 4; i++) {
        const x = w * (0.22 + 0.166 * i) + n(36),
          y = h * (0.45 + n(17) * 0.01)
        const shade = night ? '#273557' : '#784e52'
        r(x, y, 8, h, shade)
        r(x + 6, y, 2, h, night ? '#59627c' : '#ab6861')
        for (let b = y + 7; b < h; b += 21) r(x, b, 8, 8, night ? '#7587a9' : '#c6ccd9')
        r(x - 1, y - 2, 10, 3, ink)
        glow(x + 5, y, 6, '#ff5336')
        r(x + 3, y - 4, 2, 2, '#ff6242')
        for (let j = 0; j < 90; j++) {
          const amount = j / 90,
            k = 3 + n(7 * amount + 2),
            xx = x + 4 + amount * 52 + n(3 + k * 1.4),
            yy = y - amount * 34 - n(k)
          oval(xx, yy, k, k * 0.65, night ? '#cbd9fb32' : '#fff9ed40')
        }
      }
    if ([7, 19].includes(q.zone)) {
      const x = w * 0.62,
        y = h * 0.54
      r(x, y, 11, h - y, snow)
      r(x, y + 12, 11, 8, '#b34d40')
      r(x - 3, y - 9, 17, 12, ink)
      r(x + 1, y - 7, 9, 6, light)
      glow(x + 5, y, 24, '#ffa249')
      l(x + 5, y - 10, x + 5, y - 18, ink)
    }
    grad(0, 0.67 * h, w, 0.33 * h, '#abc6f200', night ? '#50638838' : '#ecceb976')
    grit(0, 0, w, h, w * h * 0.14, '#cadff813', '#17265112', 2)
    return sky
  }
  function riverside(w, h, night) {
    const back = A.off(w, h)
    const { r, l, grad, grit, p } = A.brush(back)
    const n = A.random(4674)
    grad(0, 0, w, h, night ? '#273c61' : '#7185a1', night ? '#1c3154' : '#748eae', night ? '#11213f' : '#547496')
    for (let i = 0; i < 72; i++) {
      const x = n(w)
      r(x, 0, n(25) + 3, 1 + n(4), night ? '#182a4b' : '#425676')
      if (n(3) === 0) {
        r(x + 2, 3, 3, 2, night ? '#ffb363' : '#ecd89f')
        for (let u = 0; u < 20; u++) {
          const depth = n(h * 0.62)
          r(x - 2 + n(5) - depth * 0.06, 5 + depth, n(2 + depth * 0.1) + 2, 1, u % 2 ? '#ffbc585b' : '#c693754b')
        }
      }
    }
    for (let j = 0; j < 170; j++) {
      const y = 4 + n(h - 4),
        x = n(w),
        span = (4 + n(27)) * (0.2 + y / h)
      l(x, y, x + span, y, j % 2 ? '#bce4ff40' : '#08153040')
      if (j % 7 === 0) {
        p(
          night ? '#52698b' : '#c8d9e3',
          x,
          y,
          x + span * 0.8,
          y - 1,
          x + span * 1.7,
          y + 2,
          x + span * 0.4,
          y + 4
        )
        r(x + span * 0.2, y + 2, span * 0.9, 1, '#e5efef73')
      }
    }
    grit(0, 0, w, h, w * h * 0.06, '#d2ecfb19', '#080e2632', 2)
    return back
  }
  const roads = new Map()
  function road(q) {
    const night = q.night
    const key = Number(night) + 2 * Number(q.ice)
    if (roads.has(key)) return roads.get(key)
    const asphalt = A.off(640, 512)
    const { r, grit, l } = A.brush(asphalt)
    const n = A.random(573)
    r(0, 0, 640, 512, night ? (q.ice ? '#324365' : '#202e4b') : q.ice ? '#8797b6' : '#53627a')
    for (let x = 0; x < 640; x++) {
      const edge = Math.min(x, 639 - x),
        d = Math.min(...[69, 147, 281, 359, 493, 571].map((v) => Math.abs(x - v)))
      if (d < 22) r(x, 0, 1, 512, d < 12 ? '#070f282f' : '#06173119')
      if (d < 5) r(x, 0, 1, 512, '#11172722')
      for (let z = 0; z < 22; z++) {
        const y = n(510)
        r(x, y, n(5) + 1, 1, n(2) ? '#859ec12e' : '#08172c2c')
        if (edge < 8 + n(55)) {
          r(x, y, 2 + n(7), 1 + n(3), q.ice ? '#d5e0fb85' : '#9eb8e547')
          if (edge < 8 + n(24)) r(x, y + 2, 3 + n(10), 1, n(3) ? '#fbd6995a' : '#ff924570')
        }
      }
      if (edge < 17) r(x, 0, 1, 512, '#afc1db45')
    }
    for (let k = 0; k < 86; k++) {
      let x = n(620),
        z = n(495)
      for (let a = 0; a < 7; a++) {
        const x1 = x + 12 - n(24),
          z1 = z + 3 - n(3)
        l(x, z, x1, z1, '#09152955')
        l(x, z + 1, x1, z1 + 1, '#aac7ed33')
        x = x1
        z = z1
      }
    }
    for (const x of [20, 615]) {
      r(x, 0, 6, 512, '#d2a05f')
      r(x, 0, 3, 512, '#f6c774')
    }
    for (const x of [211, 425])
      for (let z = 0; z < 512; z += 128) {
        r(x, z, 6, 69, night ? '#a9b7cd' : '#d5dcd6')
        r(x, z, 2, 67, '#eee8ce')
        for (let k = 0; k < 47; k++) r(x + n(6), z + n(65), 1, 2, '#23334e59')
      }
    grit(0, 0, 640, 512, 49000, '#c7dcf621', '#010c2538', 3)
    roads.set(key, asphalt)
    return asphalt
  }
  const shoulder = new Map()
  function drift(night) {
    if (shoulder.has(night)) return shoulder.get(night)
    const image = A.off(149, 42)
    const { r, oval } = A.brush(image)
    const n = A.random(3213)
    oval(75, 36, 73, 5, '#07152b75')
    for (let i = 0; i < 190; i++) {
      const x = n(132) + 8,
        y = 11 + n(20) + Math.abs(x - 74) * 0.115
      const tint = night ? ['#536a8b', '#7890b6', '#97acca'] : ['#95aac6', '#c8d5ee', '#e7f3fc']
      oval(x, y, 5 + n(7), 4 + n(4), tint[n(2)])
      r(x - 3, y - 5, 7 + n(3), 2, tint[2])
      r(x + 3, y + 2, 4, 1, '#2436599a')
    }
    shoulder.set(night, image)
    return image
  }
  function crates(night) {
    const key = 'cases' + night
    if (shoulder.has(key)) return shoulder.get(key)
    const image = A.off(64, 69)
    const { r, l, grit } = A.brush(image)
    r(0, 63, 64, 5, ink)
    for (const [x, y] of [
      [2, 36],
      [32, 36],
      [12, 8],
    ]) {
      r(x, y, 29, 28, ink)
      r(x + 1, y + 1, 26, 26, night ? '#80564d' : '#976959')
      for (let i = 0; i < 4; i++) r(x + 1, y + 2 + i * 6, 26, 2, '#502b39')
      l(x + 2, y + 1, x + 23, y + 24, '#c49264', 2)
      r(x + 1, y, 26, 2, snow)
      r(x + 8, y + 9, 11, 7, '#eed7ab')
      r(x + 9, y + 11, 9, 1, ink)
      r(x + 9, y + 13, 5, 1, ink)
      grit(x, y, 27, 27, 132)
    }
    shoulder.set(key, image)
    return image
  }
  const trees = new Map()
  function evergreen(index, night) {
    const k = (index % 6) + 6 * Number(night)
    if (trees.has(k)) return trees.get(k)
    const img = A.off(122, 205)
    const { r, l, oval } = A.brush(img)
    const n = A.random(6620 + (index % 6) * 380)
    oval(62, 196, 49, 6, '#0c173e64')
    r(57, 17, 7, 179, '#151c2c')
    r(62, 74, 2, 120, '#513f37')
    for (let tier = 18; tier >= 0; tier--) {
      const height = 6 + tier * 8
      const breadth = 11 + tier * 2.32
      for (let i = 0; i < 17; i++) {
        const len = 0.32 + n(68) * 0.01
        const sign = i % 2 ? -1 : 1
        const width = breadth * len
        const start = height - 7 + n(11)
        const reach = start + width * 0.48 + 3
        l(61, start, 61 + sign * width, reach, ink, 2)
        for (let v = 0; v <= width; v++) {
          const x = 60 + v * sign
          const y = start + v * 0.48
          r(x, y, 3, 6 + n(9), ['#142d40', '#204357', '#1b344b', '#23304c'][n(4)])
          if (n(3)) r(x, y + 4, 2, 5 + n(9), '#121f337a')
          if (n(4)) {
            const shade = night ? ['#425781', '#6077a0', '#7991bc'] : ['#7592ba', '#9fb9d7', '#c7d9ed']
            r(x, y + 1, 3, 3 + n(4), shade[n(shade.length)])
            if (n(3) === 0) r(x, y, 2, 2, night ? '#9daad3' : '#d8e7f5')
          }
        }
      }
    }
    trees.set(k, img)
    return img
  }
  const cars = new Map()
  function car(name, front) {
    const key = name + front
    if (cars.has(key)) return cars.get(key)
    const van = name === '冷藏车' || name === '小面包'
    const taxi = name === '黄顶出租'
    const color =
      {
        黄顶出租: '#e9a34a',
        冷藏车: '#c9dae2',
        送餐车: '#57b5ab',
        小面包: '#b57360',
        夜班: '#5782a2',
        甲: '#ab554f',
      }[name] || '#cbc8b9'
    const body = A.off(96, van ? 94 : 70)
    const { r, oval, l, p, grad, glow, grit } = A.brush(body)
    const y = body.height - 11
    oval(48, y + 4, 45, 5, '#0611258a')
    r(13, y - 8, 12, 14, ink)
    r(71, y - 8, 12, 14, ink)
    r(17, y - 47, 62, 45, ink)
    r(12, y - 33, 72, 33, ink)
    r(9, y - 24, 78, 18, ink)
    if (van) {
      r(13, 5, 70, y - 15, ink)
      r(15, 7, 66, y - 22, color)
      r(16, 7, 64, 3, snow)
      r(16, 10, 3, 43, '#dae3ed70')
      if (name === '冷藏车') {
        r(31, 12, 34, 10, '#344962')
        for (let i = 0; i < 4; i++) r(32, 12 + i * 2, 32, 1, silver)
      }
    }
    if (!van || front || name === '小面包') {
      p(ink, 11, y - 19, 19, y - 45, 27, y - 49, 69, y - 49, 78, y - 46, 85, y - 16)
      p(color, 13, y - 22, 21, y - 44, 28, y - 47, 68, y - 47, 76, y - 44, 83, y - 21)
      l(26, y - 46, 69, y - 46, snow, 2)
      p('#243950', 17, y - 28, 24, y - 43, 72, y - 43, 78, y - 28)
      p('#7993ad', 20, y - 30, 25, y - 42, 52, y - 42, 36, y - 30)
      l(40, y - 31, 56, y - 42, '#b6c4cc', 2)
      r(57, y - 35, 9, 6, '#192437')
      if (taxi) {
        r(37, y - 54, 22, 7, ink)
        r(39, y - 53, 18, 5, '#fff699')
        for (let i = 0; i < 4; i++) r(42 + i * 3, y - 52, 2, 2, ink)
      }
    }
    r(6, y - 29, 11, 6, ink)
    r(79, y - 29, 11, 6, ink)
    r(7, y - 28, 8, 2, color)
    r(80, y - 28, 8, 2, color)
    r(12, y - 24, 72, 21, color)
    r(14, y - 26, 68, 6, color)
    r(14, y - 26, 68, 2, '#f8eee48e')
    grad(12, y - 21, 72, 17, '#d4dddc16', '#10213860')
    r(29, y - 18, 38, 8, ink)
    if (front) for (let i = 0; i < 3; i++) r(31, y - 17 + i * 2, 34, 1, silver)
    if (van && !front) {
      r(47, 10, 2, y - 29, '#445773')
      for (let i = 0; i < 3; i++) for (const x of [14, 74]) r(x, 18 + i * 21, 8, 3, silver)
      r(17, y - 25, 63, 3, '#d89449')
    }
    grit(14, y - 24, 66, 21, 155)
    r(11, y - 7, 74, 4, ink)
    r(14, y - 6, 68, 2, silver)
    r(39, y - 12, 18, 6, front ? '#6394c5' : '#d6c593')
    for (const x of [13, 69]) {
      const tint = front ? '#ffe58c' : '#ff3724'
      r(x - 1, y - 19, 16, 8, ink)
      r(x, y - 18, 14, 6, tint)
      r(x + 1, y - 17, 11, 2, front ? '#fffef4' : '#ffa856')
      r(x + 1, y - 9, 3, 2, '#ffb872')
      glow(x + 7, y - 16, 15, tint, 0.53)
    }
    cars.set(key, body)
    return body
  }
  const walkers = new Map()
  function walker(i, phase) {
    const k = i * 4 + phase
    if (walkers.has(k)) return walkers.get(k)
    const image = A.off(42, 70)
    const { r, oval, l, p } = A.brush(image)
    const coat = ['#b8523e', '#427a8f', '#b48346', '#706690'][i % 4]
    const scarf = ['#ffc94b', '#dc6946', '#66a9b2', '#fedc86'][i % 4]
    const pace = [8, 2, -6, -2][phase]
    oval(20, 66, 18, 3, '#07152982')
    for (const d of [-1, 1]) {
      l(17 + d * 3, 38, 17 + d * pace * 0.6, 50, '#182037', 7)
      l(17 + d * pace * 0.6, 50, 17 + d * pace, 61, '#252940', 6)
      r(16 + d * pace, 61, 11, 5, ink)
      r(23 + d * pace, 62, 4, 2, silver)
    }
    p(ink, 8, 45, 12, 20, 24, 16, 31, 23, 32, 45)
    p(coat, 10, 43, 13, 22, 24, 17, 29, 23, 30, 43)
    l(25, 24, 28, 41, '#fad286')
    r(13, 13, 15, 10, '#f2a772')
    r(27, 15, 4, 3, '#d8865f')
    r(25, 14, 2, 2, ink)
    r(11, 4, 17, 9, ink)
    r(13, 2, 13, 6, coat)
    r(8, 9, 23, 4, scarf)
    r(12, 19, 17, 5, scarf)
    r(3, 17, 11, 4, scarf)
    r(10, 14, 6, 6, ink)
    l(15, 23, 12, 33, '#1c2842', 6)
    l(12, 32, 14 + pace * 0.6, 38, '#455068', 5)
    r(14 + pace * 0.6, 38, 5, 4, '#efbb95')
    r(26, 36, 11, 16, '#d8b78d')
    r(27, 38, 7, 4, '#99453b')
    r(26, 36, 3, 16, '#f9d79f')
    walkers.set(k, image)
    return image
  }
  function frontage(art, zone, index) {
    const { naturalWidth: w, naturalHeight: h } = art
    const image = A.off(176, 184)
    const { c, r, grit, l, glow } = A.brush(image)
    const walls = ['#735047', '#505669', '#596673', '#6f5040']
    r(0, 0, 176, 184, walls[(zone + index) % 4])
    r(0, 0, 176, 6, snow)
    r(0, 6, 176, 3, silver)
    for (let n = 0; n < 9; n++) {
      r(12 + n * 18, 15, 13, 36, ink)
      r(14 + n * 18, 18, 9, 30, (index + n) % 3 ? '#334360' : '#eab86c')
      r(12 + n * 18, 33, 13, 2, ink)
      r(11 + n * 18, 51, 15, 3, snow)
    }
    r(5, 61, 166, 38, ink)
    r(8, 65, 160, 30, index % 3 ? '#813e35' : '#26526b')
    for (let x = 0; x < 5; x++) {
      r(24 + x * 30, 72, 16, 16, '#e7d49f')
      r(26 + x * 30, 74, 12, 12, '#977552')
    }
    r(0, 97, 176, 5, snow)
    r(5, 103, 166, 72, ink)
    for (let n = 0; n < 5; n++) {
      const x = 10 + n * 32
      r(x, 108, 27, 62, n === 3 ? '#875c41' : '#d98f52')
      r(x, 110, 27, 5, '#fff0b2')
      r(x, 146, 27, 4, ink)
      l(x + 12, 110, x + 12, 168, ink)
      for (let u = 0; u < 5; u++)
        r(x + u * 5, 137 - (u % 3) * 3, 4, 9 + (u % 3) * 3, ['#51607a', '#b24a34', '#73442f'][u % 3])
      glow(x + 12, 124, 28, '#ffb555', 0.37)
    }
    r(4, 176, 168, 8, silver)
    r(8, 178, 157, 3, snow)
    if (ready(art))
      c.drawImage(
        art,
        (zone % 2) * w * 0.5 + w * (0.01 + 0.082 * index),
        ((zone % 4) >> 1) * h * 0.5 + h * 0.169,
        w * 0.081,
        h * 0.218,
        0,
        0,
        176,
        184
      )
    r(0, 0, 4, 184, ink)
    r(4, 0, 1, 184, silver)
    grit(0, 0, 176, 184, 1486)
    return image
  }
  globalThis.DrivePixels = Object.freeze({
    ready,
    type,
    skyline,
    riverside,
    road,
    car,
    walker,
    frontage,
    evergreen,
    drift,
    crates,
  })
})()

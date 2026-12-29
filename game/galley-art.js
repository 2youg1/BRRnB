;(() => {
  'use strict'
  const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const box = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
  const oval = (x, y, w, h, c) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`
  const path = (d, c, stroke = '') => `<path d="${d}" fill="${c}"${stroke ? ' stroke="' + stroke + '"' : ''}/>`
  const line = (d, c) => path(d, 'none', c)
  const text = (x, y, n, c, body) =>
    `<text x="${x}" y="${y}" font-size="${n}" fill="${c}" font-family="Fusion Pixel SC, sans-serif" font-weight="bold">${body}</text>`
  const group = (name, b) => `<g class="gy-${name}">${b}</g>`
  const at = (x, y, b, scale = 1) => `<g transform="translate(${x} ${y}) scale(${scale})">${b}</g>`
  const svg = (w, h, body) =>
    `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`
  const grad = (name, colors, halo = false) => {
    const tag = halo ? 'radialGradient' : 'linearGradient'
    return (
      `<${tag} id="gy-${name}"${halo ? '' : ' x2="0" y2="1"'}>` +
      colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('') +
      `</${tag}>`
    )
  }
  const ink = '#122536',
    cream = '#fff2d2',
    glow = '#ffda76',
    red = '#eb573b',
    dark = '#4c2930',
    blue = '#238687'
  const steam = (x, y, smoke = false) =>
    at(
      x,
      y,
      rep(3, (i) =>
        at(
          i * 11 - 11,
          0,
          group(
            'vapor gy-v' + i,
            path(
              'M-3 1V-8L1 -13V-18L-2 -24V-31L2 -36L1 -30L4 -23L6 -17V-10L2 -6V1Z',
              smoke ? '#403b48cd' : '#fffde2a1'
            )
          )
        )
      )
    )
  const raw = {
    mackerel: ['#4c95af', '#a8deda', '#315373'],
    squid: ['#c9838c', '#ffe2cc', '#873951'],
    prawns: ['#a3b8bc', '#e1f1db', '#688093'],
    salmon: ['#ed7858', '#ffdab3', '#b44d44'],
    shells: ['#e2b5a1', '#fff0ce', '#ad6770'],
    eel: ['#805769', '#d49589', '#573644'],
    tofu: ['#f9e6ba', '#fff9de', '#dcb381'],
    potato: ['#f5c863', '#fff19e', '#ad7953'],
    corn: ['#deb34c', '#ffe392', '#b58446'],
  }
  const seared = ['#e28c37', '#ffe3a0', '#9b4532']
  const char = ['#613b36', '#9d5943', '#352834']
  function fillet(key, level = 2, face = 0) {
    const [c, light, shade] = level === 3 ? char : level === 2 ? seared : raw[key]
    const skin = level === 3 ? ink : level === 2 ? dark : shade
    const stripes = (x, y, n) =>
      rep(n, (i) => at(x + 6 * i, y, path('M0 0H2L-2 8H-4Z', skin) + line('M3 0L-1 8', light)))
    let body
    if (key === 'mackerel') {
      body =
        path('M1 5L15 12L24 6L32 4H44L52 8L56 16L52 22L41 26H27L15 20L2 26L6 16Z', ink) +
        path('M3 8L16 14L25 8L34 6H44L51 10L54 16L49 21L40 24H28L16 18L5 23L8 16Z', c) +
        path('M14 16L25 11L34 10L44 10L39 6H33L25 8Z', shade) +
        path('M16 18L30 21H42L51 18L48 22L39 24H28Z', light) +
        stripes(25, 11, 3) +
        box(46, 12, 4, 4, skin) +
        box(47, 12, 2, 2, cream) +
        line('M42 11L40 15L42 20', skin)
    } else if (key === 'squid') {
      body =
        path('M5 29L47 5L51 7L7 31Z', '#a66139') +
        line('M6 29L50 5', glow) +
        at(12, 21, path('M0 -4L-6 -7H-11V-4H-7L0 0L-7 -2H-11V1H-6L0 4L9 5L13 0L4 -9H-2Z', c, skin)) +
        rep(4, (i) =>
          at(
            19 + 7 * i,
            17 - i * 3,
            path('M0 -6L6 -8L13 5L7 8L3 7L-3 -4Z', c, skin) +
              path('M-1 -5L3 -6L7 1L4 2Z', light) +
              box(7, 3, 3, 2, shade)
          )
        )
    } else if (key === 'prawns') {
      body = rep(2, (i) =>
        at(
          4 + i * 23,
          3 + i * 3,
          path(
            'M0 6L6 2H16L22 6L25 12V17L21 22H14L10 18L4 24L2 19L5 16L1 11L7 12L12 16H16L17 12L13 9H4Z',
            c,
            skin
          ) +
            path('M3 6L8 3H14L19 6L17 8L11 5H7Z', light) +
            line('M14 3L12 9M20 5L15 10M23 10L18 12M24 15L17 14M22 20L17 16', shade) +
            box(6, 5, 3, 3, ink) +
            line('M5 7L-4 10M6 8L-1 13', skin)
        )
      )
    } else if (key === 'salmon') {
      body =
        path('M3 23V13L8 7L21 3H35L46 7L53 15V26H43L36 17H21L15 26H6Z', ink) +
        path('M5 20V13L10 8L22 5H34L44 8L51 16V24H44L36 15H20L14 24H8Z', c) +
        line('M28 5V14M23 5L20 10L15 14L10 23M17 7L12 12L7 15M33 5L36 10L42 14L48 24M39 7L43 11L51 15', light) +
        box(23, 11, 10, 3, shade) +
        box(26, 10, 4, 2, light)
    } else if (key === 'shells') {
      body = rep(2, (i) =>
        at(
          1 + i * 25,
          1 + i * 5,
          path(
            'M3 14L1 8L5 4H9L12 1H17L20 4H24L28 9L25 15L19 21L20 24H9L10 21Z',
            level === 3 ? shade : '#efad88',
            ink
          ) +
            line('M5 6L12 19M9 4L14 19M15 2V19M21 4L16 20M25 6L18 20', dark) +
            oval(15, 14, 8, 6, shade) +
            oval(15, 12, 7, 5, c) +
            box(11, 9, 6, 2, light) +
            box(17, 13, 3, 2, skin)
        )
      )
    } else if (key === 'eel') {
      body = rep(3, (i) =>
        at(
          1 + 17 * i,
          3 + (i % 2) * 3,
          path('M5 0H21L16 21H0Z', ink) +
            path('M6 2H19L15 18H2Z', c) +
            rep(4, (j) => at(5 - j, 4 + j * 4, box(1, 0, 11, 2, shade) + box(4, 0, 6, 1, light)))
        )
      )
    } else if (key === 'corn') {
      body = rep(2, (i) =>
        at(
          3 + 23 * i,
          3 + i * 3,
          path('M3 3H21L24 7V18L20 22H3L0 18V6Z', shade, ink) +
            rep(4, (j) => rep(4, (k) => box(1 + j * 5, 4 + k * 4, 4, 3, (k + j) % 4 ? c : light))) +
            box(22, 7, 2, 10, light)
        )
      )
    } else if (key === 'potato') {
      body = rep(4, (i) =>
        at(
          3 + i * 11,
          3 + (i % 2) * 7,
          path('M1 18L9 1H15L17 9L7 19Z', shade, skin) +
            path('M1 17L10 2H14L8 16Z', c) +
            line('M5 14L11 4', light)
        )
      )
    } else {
      body = rep(2, (i) =>
        at(
          3 + i * 23,
          4 + i * 4,
          path('M0 13L6 0H25V7L19 21H0Z', shade, ink) +
            path('M0 13L6 0H25L19 13Z', c) +
            box(2, 14, 16, 2, light) +
            stripes(9, 3, 3)
        )
      )
    }
    if (level === 1) body += box(20, 15, 16, 1, '#fff1bf9c') + box(22, 17, 4, 1, cream)
    if (level === 2)
      body += rep(6, (i) => box(12 + ((i * 7) % 30), 10 + ((i * 5) % 9), 3, 1, i % 2 ? cream : dark))
    return face ? '<g transform="translate(56 0) scale(-1 1)">' + body + '</g>' : body
  }
  function pickle(k) {
    const [a, b] = {
      kelp: ['#1a6752', '#6bbe60'],
      radish: ['#f3c774', '#fff3be'],
      kimchi: ['#cb4f2b', '#ff9f51'],
    }[k]
    return (
      path('M1 8H31L27 18H5Z', ink) +
      path('M3 9H29L25 16H7Z', '#90c6bc') +
      oval(16, 8, 15, 6, cream) +
      oval(16, 8, 13, 5, a) +
      rep(7, (i) =>
        at(
          5 + ((i * 8) % 18),
          2 + ((i * 7) % 8),
          k === 'kelp' ? path('M0 0L7 2L5 6L1 4H4V3L-1 2Z', i % 2 ? a : b) : path('M0 3L4 0L8 1L7 4L3 5Z', b, a)
        )
      )
    )
  }
  function rice(k, side) {
    return (
      oval(34, 39, 30, 5, '#1a223474') +
      path('M4 19H64L58 32L46 40H22L10 32Z', ink) +
      path('M6 20H62L56 31L46 38H22L12 31Z', '#b43f31') +
      path('M9 24H59L57 28H11Z', red) +
      box(23, 37, 23, 2, glow) +
      oval(34, 20, 30, 10, cream) +
      oval(34, 19, 26, 8, '#b4caba') +
      oval(34, 17, 25, 9, '#fff9df') +
      rep(23, (i) => box(14 + ((i * 13) % 40), 13 + ((i * 17) % 12), 2, 1, '#cfb499')) +
      at(6, 0, fillet(k)) +
      at(45, 26, pickle(side), 0.83)
    )
  }
  const food = (k, done = false) => svg(56, 32, fillet(k, done ? 2 : 0))
  const sideDish = (k) => svg(32, 20, pickle(k))
  function burner(hot, w = 68) {
    return at(
      -w / 2,
      0,
      rep(11, (i) =>
        at(
          3 + (i * (w - 5)) / 11,
          0,
          group(
            'blaze gy-b' + (i % 3),
            path('M-3 0V-6L0 -11L3 -6V0Z', hot ? red : '#428ddc') +
              path('M-2 0L0 -7L2 0Z', hot ? glow : '#84fffe')
          )
        )
      )
    )
  }
  function hob(p, fire, last) {
    const burnt = p && Galley.burnt(p)
    const level = p
      ? burnt
        ? 3
        : p.heat[1 - p.face] >= Galley.target(p, 1 - p.face)
          ? 2
          : p.heat[p.face]
            ? 1
            : 0
      : 0
    const point = (x, y, delay) =>
      at(x, y, group('oil gy-v' + delay, box(-1, -1, 3, 2, cream) + box(0, -2, 1, 4, glow)))
    const skillet =
      path('M90 39L135 20L141 26L96 46Z', ink) +
      path('M98 37L134 22L138 25L101 41Z', '#ad6542') +
      line('M102 36L133 23', glow) +
      box(98, 35, 6, 6, '#e0c6a7') +
      oval(66, 43, 47, 20, ink) +
      oval(66, 41, 46, 18, '#966151') +
      box(32, 49, 70, 5, '#4b4450') +
      oval(66, 37, 47, 18, '#f4cf8c') +
      oval(66, 37, 45, 17, '#64545c') +
      oval(66, 38, 40, 14, '#38404b') +
      oval(66, 40, 36, 11, '#212d39') +
      rep(4, (i) => box(41 + i * 11, 48 + (i % 2), 8, 1, '#b99057')) +
      (p
        ? oval(66, 40, 33, 10, '#c8903447') +
          rep(12, (i) => box(37 + ((i * 9) % 60), 36 + ((i * 7) % 10), 2, 1, '#ffcc4c'))
        : '')
    const plate = at(
      66,
      35,
      (p ? group('catch', at(-28, -16, fillet(p.key, level, p.face))) : '') +
        (last ? group('gone', at(-28, -16, fillet(last))) : '') +
        (p && fire && !burnt ? point(30, 0, 1) + point(-28, -4, 0) + point(-23, 7, 2) : '') +
        (p && (burnt || level === 2) ? steam(0, 0, burnt) : '')
    )
    const base =
      box(8, 52, 116, 17, ink) +
      box(10, 54, 112, 13, '#375961') +
      box(10, 54, 112, 3, '#75a699') +
      box(16, 55, 100, 10, ink) +
      box(27, 62, 79, 4, '#9e6240') +
      box(30, 62, 72, 1, '#d59a57') +
      (p && fire && !burnt ? at(66, 62, burner(fire === 2, 74)) : '') +
      rep(2, (i) => box(18 + 90 * i, 52, 6, 12, '#8e8979') + box(19 + 90 * i, 52, 3, 2, cream))
    const turner = at(
      88,
      44,
      group(
        'blade',
        path('M-31 3L-21 -6H1L3 -2H37V3H4L1 7H-24Z', '#ebebcd', ink) +
          rep(4, (i) => box(i * 4 - 17, -3, 2, 7, '#62818a')) +
          box(19, -4, 30, 9, red) +
          box(23, -3, 24, 2, glow)
      )
    )
    return svg(142, 70, base + group('iron', skillet) + plate + turner)
  }
  function tugboat() {
    return (
      path('M0 0H55L48 10H8Z', ink) +
      path('M4 3H51L48 7H7Z', red) +
      box(15, -10, 27, 10, cream) +
      box(13, -12, 31, 3, '#b84e36') +
      rep(4, (i) => box(17 + i * 6, -8, 4, 4, blue)) +
      box(26, -27, 2, 16, ink) +
      path('M28 -26H37L34 -24L37 -22H28Z', glow) +
      line('M0 -1L27 -20L55 -1', dark) +
      box(6, -7, 5, 7, '#3b5164') +
      rep(3, (i) => box(9 + i * 16, 10 + (i % 2), 11, 1, cream))
    )
  }
  function port(s, coastal) {
    const hour = W.minute(s) / 60
    const dusk = hour >= 16 || hour < 8
    const night = hour >= 18 || hour < 7
    const snow = /雨|雪/.test(W.forecast(s).sky)
    const sky = night
      ? ['#101d43', '#503956', '#cf6b53']
      : dusk
        ? ['#4d648b', '#fe9671', '#ffdf92']
        : ['#2384ad', '#89d7dc', '#ffdf9f']
    const defs =
      '<defs>' +
      grad('sky', sky) +
      grad('sea', night ? ['#40507a', '#19233c'] : ['#6bb8ba', '#274f70']) +
      grad('sun', ['#ffdb89c4', '#fff7c000'], true) +
      grad('lamp', ['#ffcf58bc', '#ff763900'], true) +
      grad('tile', ['#26333c', '#4b6b6a', '#c2865e']) +
      grad('pine', ['#eea04a', '#a15337', '#842f2d']) +
      '</defs>'
    if (!coastal) return defs + town(s)
    const skyline = rep(24, (i) => {
      const h = 5 + ((17 * i) % 19)
      return at(
        i * 21,
        75 - h,
        box(0, 0, 22, h, i % 3 ? '#406175' : '#56687f') +
          box(3, -3, 9, 3, '#416172') +
          rep(5, (j) => box(2 + j * 4, 2 + ((i * j) % 4), 2, 2, (j + i) % 2 && dusk ? glow : '#8a9995'))
      )
    })
    const crane =
      path('M0 0L7 -36H15L20 0H15L12 -22L10 -24L5 0Z', '#32475d') +
      box(0, -30, 18, 7, '#974637') +
      box(2, -29, 8, 4, glow) +
      path('M5 -31L47 -55L49 -52L13 -29Z', '#425773') +
      line('M1 -31L8 -46L12 -46L19 -40M9 -45L48 -54M47 -52V-27', ink) +
      box(46, -29, 3, 4, ink) +
      box(39, -26, 16, 8, '#9e553d') +
      rep(4, (i) => box(40 + i * 4, -25, 1, 6, '#ed8864'))
    const sea =
      box(0, 75, 480, 46, 'url(#gy-sea)') +
      rep(2, (k) =>
        group(
          'wave gy-w' + k,
          rep(45, (i) =>
            box(
              (i * 157 + k * 83) % 480,
              76 + ((i * 13 + k) % 29),
              4 + ((i * 7) % 18),
              1,
              [cream, '#2e6687', '#d87e64', '#88d2c4'][i % 4]
            )
          )
        )
      ) +
      at(0, 86, group('boat', group('bob', tugboat()))) +
      at(396, 80, group('bob', tugboat()), 0.72)
    return (
      defs +
      box(0, 0, 480, 80, 'url(#gy-sky)') +
      oval(396, 50, 49, 49, 'url(#gy-sun)') +
      oval(396, 50, 14, 14, cream) +
      rep(12, (i) => box((i * 73) % 459, 22 + ((i * 13) % 40), 20 + ((i * 31) % 34), 2 + (i % 4), '#ffefd65a')) +
      rep(5, (i) => at(48 + i * 12, 37 + ((i * 7) % 15), path('M-5 -3L-2 -2L0 0L3 -3H5L0 2Z', cream))) +
      skyline +
      at(82, 77, crane) +
      at(325, 77, crane, 0.76) +
      sea +
      (snow
        ? group(
            'snow',
            rep(129, (i) => box((i * 71) % 506, ((i * 43) % 134) - 26, 2, 1 + (i % 2), cream))
          )
        : '') +
      box(0, 97, 480, 4, ink) +
      box(0, 97, 480, 1, '#9a6e53') +
      rep(8, (i) => box(6 + i * 64, 93, 5, 19, ink))
    )
  }
  const sprinkles = (spice) =>
    spice && spice !== 'plain'
      ? rep(8, (i) =>
          box(
            21 + ((i * 11) % 26),
            9 + ((i * 7) % 14),
            3,
            2,
            { pepper: ink, chili: red, vinegar: '#853436' }[spice]
          )
        )
      : ''
  const noodles = (zone) =>
    rep(6, (i) => at(11, 13 + i * 2, line('M0 3L8 1L20 4L32 0L44 3', i % 2 ? glow : cream))) +
    (zone === 1
      ? rep(3, (i) =>
          at(
            23 + i * 11,
            14 + (i % 2) * 5,
            oval(0, 1, 6, 6, '#e5a272') + oval(0, 0, 5, 5, cream) + box(-3, -3, 4, 2, '#fff')
          )
        )
      : '')
  function localFood(zone) {
    const pork = '#9f4831'
    const onion = '#267b4a'
    const squash = '#ffb832'
    const spread = (n, piece) => rep(n, (i) => at(12 + ((i * 13 + 7) % 32), 8 + ((i * 7 + 4) % 10), piece(i)))
    const cube = (c, top = glow) =>
      path('M0 3L4 0H12V7L8 10H0Z', c, dark) + path('M1 3L4 0H11L8 3Z', top) + line('M8 4V9', dark)
    const strips = (c, top) =>
      rep(4, (i) => at(0, i * 4, path('M0 2L9 -2L20 0L17 4L1 6Z', c, dark) + line('M3 2L10 0L15 1', top)))
    const leaf = (c) => path('M0 0L6 -3L11 2L11 5L5 8L0 5Z', c, onion) + line('M3 1L8 5', cream)
    const egg =
      oval(32, 16, 19, 10, '#e3ac77') +
      oval(32, 14, 19, 10, cream) +
      oval(32, 13, 8, 6, '#ff992d') +
      box(29, 10, 6, 2, glow)
    switch (zone) {
      case 0:
        return spread(12, (i) => (i % 3 ? leaf(i % 2 ? '#bfce56' : cream) : cube(pork)))
      case 1:
        return rep(5, (i) =>
          at(
            8 + i * 9,
            8 + (i % 2) * 7,
            path('M0 9L1 4L6 0H11L16 4L18 9L13 12H4Z', cream, '#995d38') +
              line('M2 8L7 6L11 6L16 8M6 6L5 2M10 5V1M13 7L14 3', '#d09153')
          )
        )
      case 6:
        return oval(28, 17, 20, 9, '#b4492c') + spread(10, (i) => cube(i % 3 ? pork : '#d98031'))
      case 7:
        return spread(8, (i) =>
          i % 2
            ? path('M0 0L15 3L11 13L1 9Z', '#224141')
            : path('M-3 1L4 3L10 -2L12 3L18 1L13 11L5 12Z', cream, '#bf8239') + oval(8, 7, 4, 3, '#ffa46c')
        )
      case 8:
        return egg
      case 9:
        return spread(7, (i) =>
          i % 2 ? cube(squash, cream) : box(0, 1, 16, 3, cream) + oval(8, 3, 6, 5, pork) + line('M5 1H11', glow)
        )
      case 10:
        return (
          oval(27, 18, 18, 9, '#b35723') +
          rep(5, (i) =>
            at(
              11 + 8 * i,
              8 + Math.abs(2 - i) * 2,
              path('M0 1H7L11 13L5 16Z', '#d87e25', dark) + line('M2 3L6 13', cream) + box(4, 5, 2, 3, glow)
            )
          )
        )
      case 11:
        return at(12, 9, strips('#b03425', '#ff9664')) + at(36, 9, strips('#edc189', cream))
      case 12:
        return (
          spread(4, () => cube(cream)) +
          rep(3, (i) =>
            at(
              12 + i * 12,
              6 + i * 3,
              path('M0 11L9 0L17 2L12 13H0Z', glow, pork) + path('M1 10L14 8L11 12H1Z', pork)
            )
          )
        )
      case 13:
        return (
          spread(30, (i) => box(0, 4, 3, 2, i % 2 ? '#ab6d3a' : '#9c4b53')) +
          path('M30 9L52 17L55 14L58 18L55 23L52 21L32 15Z', cream, dark) +
          path('M14 15L19 7L29 4L43 11L40 18L27 23H18Z', '#a54b2e', dark) +
          line('M18 14L23 9L31 8', glow)
        )
      case 14:
        return rep(5, (i) =>
          at(
            10 + i * 9,
            5 + (i % 2) * 6,
            box(4, 6, 6, 9, '#edbb77') + oval(7, 5, 8, 6, '#773e2e') + line('M4 2L10 7M10 2L4 7', cream)
          )
        )
      case 15:
        return (
          oval(34, 18, 24, 9, '#cc4a2e') +
          spread(8, (i) =>
            i % 2 ? cube(pork) : path('M0 5L12 -2L16 5L12 11H5Z', red, dark) + line('M4 6L10 7L13 3', glow)
          )
        )
      case 16:
        return rep(3, (i) =>
          at(
            11 + i * 8,
            15 + i * 3,
            path('M0 5L15 -7L25 4L4 8Z', '#e5a54a', dark) + box(10, 0, 4, 2, red) + box(16, 2, 3, 1, onion)
          )
        )
      case 17:
        return spread(16, (i) =>
          path('M0 1L11 -2L17 5H14L8 2L0 6Z', i % 2 ? '#5aaa35' : '#df8344', i % 2 ? onion : pork)
        )
      case 18:
        return spread(8, (i) =>
          i % 2 ? cube(pork) : path('M0 -2L7 3L16 -1L14 10L7 7L1 12Z', onion, ink) + box(6, 2, 4, 6, '#93ad45')
        )
      case 19:
        return spread(7, () => leaf('#8bb739')) + at(9, 3, fillet('mackerel', 1), 0.9)
      case 20:
        return egg + at(8, 8, fillet('tofu'), 0.72)
      case 21:
        return spread(7, () => leaf('#eab963')) + at(29, 8, strips('#ed9a6f', cream))
      case 22:
        return (
          oval(33, 17, 24, 11, squash) +
          spread(14, (i) => box(0, 0, 8, 5, i % 3 ? '#ffe795' : '#c76725')) +
          rep(5, (i) => at(13 + i * 8, 8, line('M0 0L5 5L1 12', cream)))
        )
      case 23:
        return rep(3, (i) =>
          at(
            12 + i * 15,
            8,
            rep(16, (j) => box((j * 7) % 11, (j * 3) % 15, 4, 4, [onion, squash, pork][i]))
          )
        )
      default:
        return ''
    }
  }
  function servedBowl(d, zone, spice = 'plain') {
    const seasoning = sprinkles(spice)
    if (d.side) return rice(d.key, d.side) + seasoning
    const soup = d.key === 'soup'
    const clay = !soup && [0, 14, 18, 21, 22].includes(zone)
    const rim = soup
      ? path('M5 19H63L55 34L45 40H23L12 34Z', ink) +
        path('M7 20H61L54 32L44 38H24L14 32Z', '#82bdbe') +
        rep(7, (i) => at(16 + i * 5, 27, box(0, 0, 3, 6, cream)))
      : clay
        ? box(0, 20, 68, 5, dark) + path('M4 19H64L58 38H10Z', '#8d4032', ink) + box(12, 32, 43, 2, '#e59249')
        : path('M4 19H64L57 34L44 40H24L11 34Z', dark) +
          path('M6 20H62L55 32L44 38H24L13 32Z', red) +
          box(16, 31, 35, 2, glow)
    const broth =
      oval(34, 20, 30, 10, clay ? dark : cream) +
      oval(34, 20, 27, 8, soup || clay ? '#b66531' : [1, 7, 12].includes(zone) ? '#e4b956' : '#fff6cf')
    const filled = soup ? noodles(zone) : localFood(zone)
    return (
      oval(34, 39, 32, 5, '#182d3d66') +
      rim +
      broth +
      group('topping', filled) +
      rep(9, (i) => box(14 + ((i * 17) % 40), 11 + ((i * 7) % 14), 4, 2, i % 2 ? '#84a52d' : '#1c7366')) +
      seasoning
    )
  }
  const bowl = (d, zone) => svg(72, 45, servedBowl(d, zone))
  function closeup(d, zone, phase, spice) {
    const table =
      box(0, 0, 234, 85, '#844032') +
      rep(6, (i) => box(0, i * 15, 234, 14, i % 2 ? '#ba663b' : '#ab5434')) +
      rep(40, (i) => box((i * 37) % 231, (i * 17) % 85, 4 + ((i * 9) % 26), 1, '#febb5b57')) +
      path('M28 4H192L206 80H14Z', ink) +
      path('M30 6H190L203 77H17Z', '#42615c') +
      rep(4, (i) => box(29, 24 + i * 11, 162, 1, '#294045')) +
      box(27, 69, 167, 3, glow)
    const plate = at(55, 1, group('pickup', servedBowl(d, zone, spice) + steam(31, 16)), 1.63)
    const bite =
      d.key === 'soup'
        ? rep(5, (i) => at(i * 2 - 6, 0, line('M0 0L2 8L-2 16L0 23', glow)))
        : d.side
          ? at(-7, -2, fillet(d.key), 0.37)
          : oval(0, 0, 8, 5, cream) + box(1, -3, 5, 3, red)
    const chop = at(
      129,
      31,
      group(
        'sticks',
        path('M0 7L66 -27L70 -22Z', cream, dark) +
          path('M1 15L72 0L73 -4Z', cream, dark) +
          box(56, -17, 17, 21, '#a84d34') +
          box(58, -16, 22, 19, '#ffbf7d') +
          box(53, -9, 15, 6, '#ffd799') +
          box(76, -18, 37, 32, ink) +
          box(77, -16, 35, 28, '#337c7b') +
          (phase === 'eaten' ? at(1, 10, bite) : '')
      )
    )
    const empty = at(
      66,
      28,
      group(
        'empty',
        oval(43, 12, 42, 19, cream) +
          oval(43, 12, 36, 13, '#a9d5cd') +
          box(20, 10, 34, 1, blue) +
          box(28, 13, 4, 2, red)
      )
    )
    const soup = d.key === 'soup'
    const filling = soup ? noodles(zone) : d.side ? at(7, 0, fillet(d.key)) : localFood(zone)
    const flakes = group('flakes', sprinkles(spice))
    const contents = at(-44, -43, filling + flakes, 1.32)
    const noodleLift = at(
      -13,
      -26,
      group(
        'noodle-lift',
        path('M-6 0L69 -24L70 -21L-6 2ZM-7 4L67 -15L68 -12L-6 5Z', cream, dark) +
          rep(6, (i) => at(i * 2, 0, line('M0 1L2 7L0 9L2 14', i % 2 ? glow : cream)))
      )
    )
    const ladle = group(
      'ladle',
      line('M-8 -27L42 -45M-8 -28L42 -46', cream) +
        oval(-8, -27, 12, 6, '#a8d0bd') +
        oval(-8, -27, 9, 4, '#bb643e') +
        box(-10, -31, 5, 3, cream)
    )
    const pot = at(
      108,
      61,
      burner(true, 65) +
        path('M-42 -25H42L36 -5H-36Z', '#859c9c', ink) +
        box(-34, -22, 64, 11, '#52777c') +
        box(-33, -22, 9, 11, cream) +
        box(-24, -8, 49, 3, blue) +
        oval(0, -26, 43, 12, ink) +
        oval(0, -26, 40, 10, '#b75a2e') +
        group(
          'bubbles',
          rep(19, (i) => oval(((i * 19) % 61) - 32, ((i * 11) % 10) - 31, 3, 2, i % 3 ? glow : cream))
        ) +
        at(0, -4, contents) +
        (soup ? noodleLift : at(-12, 0, ladle)) +
        steam(-15, -32) +
        steam(14, -32)
    )
    const jar = at(
      27,
      23,
      box(0, 0, 23, 32, ink) +
        box(2, 1, 19, 27, '#d98342') +
        rep(7, (i) => box(3 + i * 2, -11 - (i % 3) * 3, 1, 17, cream)) +
        box(4, 8, 15, 14, red) +
        text(5, 20, 12, cream, '筷')
    )
    const side = d.side
      ? at(165, 48, pickle(d.side), 0.8)
      : at(
          165,
          55,
          group('saucer', oval(14, 4, 14, 6, cream) + oval(14, 3, 11, 4, '#743830') + box(10, 2, 3, 1, glow))
        )
    const bottle =
      spice === 'plain'
        ? ''
        : at(175, 44, group('shaker', supply(0, 0, { pepper: ink, vinegar: '#873827', chili: red }[spice])), 1.25)
    const iron = at(
      111,
      55,
      burner(true, 78) +
        oval(0, -9, 50, 18, ink) +
        oval(0, -11, 48, 16, '#776758') +
        oval(0, -10, 44, 15, '#273542') +
        path('M40 -15L91 -34L94 -27L40 -8Z', dark, ink) +
        group('toss', at(0, 9, contents)) +
        steam(-12, -19)
    )
    const knife =
      path('M-29 -8H4V-5H28V-1H4V7H-30Z', '#b3dcd2', ink) +
      box(-27, 3, 31, 3, cream) +
      box(3, -6, 27, 7, dark) +
      box(8, -4, 18, 2, '#be6438')
    const board = at(
      109,
      53,
      path('M-47 -31H48L57 9H-56Z', '#b7683d', dark) +
        path('M-47 -34H48L57 5H-56Z', '#f5b962', dark) +
        rep(5, (i) => line('M-43 ' + (i * 7 - 28) + 'h88', '#de9556')) +
        at(2, 5, contents) +
        at(7, -26, group('chopper', knife))
    )
    const fire = d.side || [8, 12, 17, 20].includes(zone)
    const cutting = !soup && !d.side && [10, 11, 16].includes(zone)
    const cook = (cutting ? board : !soup && fire ? iron : pot) + bottle
    const thumbs = at(
      56,
      52,
      group(
        'thumbs',
        rep(2, (i) =>
          at(
            117 * i,
            0,
            path('M-9 9L-10 -6H-4L-2 1H5L8 -7L13 -4L10 10Z', '#f5ad6a', dark) +
              box(-10, 9, 20, 29, blue) +
              box(-10, 10, 20, 4, '#52ad9f') +
              box(-9, -5, 4, 8, '#ffd49c')
          )
        )
      )
    )
    const pickup = group('from-stove', cook) + plate + thumbs
    const done = empty + group('finish-dish', plate + chop)
    return svg(
      234,
      85,
      table +
        jar +
        side +
        (phase === 'cook' ? cook : phase === 'eaten' ? done : phase === 'collect' ? pickup : plate + chop)
    )
  }
  function town(s) {
    const z = s.loc
    const h = W.minute(s) / 60
    const night = h < 7 || h >= 18
    const sky = night ? ['#112044', '#4c4f84', '#fd815c'] : ['#438bba', '#9cd8e2', '#ffda9a']
    const cold = night ? '#3c4b72' : '#6196a9'
    const blocks = rep(23, (i) => {
      const height = 16 + ((i * 61 + z * 43) % 44)
      return at(
        21 * i,
        95 - height,
        box(0, 0, 20, height, i % 2 ? cold : '#446078') +
          box(3, -3, 15, 3, cream) +
          rep(6, (j) => box(3 + (j % 2) * 8, 4 + Math.floor(j / 2) * 6, 5, 3, (j + z + i) % 3 ? glow : blue))
      )
    })
    const rail = [4, 5, 12, 16, 17].includes(z)
    const trees = [8, 9, 14, 20, 21].includes(z)
    const aircraft = z === 10 || z === 22
    const train =
      box(0, 87, 480, 4, ink) +
      group(
        'train',
        rep(4, (i) =>
          at(
            i * 49,
            75,
            box(0, 0, 48, 12, cream) + box(0, 7, 48, 3, red) + rep(7, (t) => box(2 + t * 6, 2, 4, 4, blue))
          )
        )
      )
    const park = rep(12, (i) =>
      at(
        7 + i * 43,
        96 - (i % 3) * 2,
        box(0, -16, 4, 21, dark) +
          path('M-16 -8L-8 -20H-13L-5 -35H-9L2 -55L12 -35H8L16 -20H11L20 -8Z', '#265454') +
          path('M-8 -34L2 -55L12 -34L5 -39L1 -34L-3 -39Z', cream)
      )
    )
    const plane = group('plane', path('M0 0H23L17 -8H22L34 0H43L48 4H38L25 10H17L24 4H5L-3 -3Z', cream, ink))
    return (
      box(0, 0, 480, 90, 'url(#gy-urban)') +
      oval(385, 46, 13, 13, cream) +
      path('M0 60L35 41L80 54L135 38L230 70L363 53L416 61L454 43L480 58V90H0Z', cold) +
      blocks +
      box(0, 90, 480, 25, '#b8d5d7') +
      (rail
        ? train
        : trees
          ? park
          : aircraft
            ? plane
            : rep(4, (i) => box(0, 92 + i * 5, 480, 2, i % 2 ? blue : ink))) +
      '<defs>' +
      grad('urban', sky) +
      '</defs>'
    )
  }
  function cookFace(zone, color) {
    const hair = ['#4e3034', '#9a5034', '#263142', '#987e73'][zone % 4]
    const skin = ['#efad73', '#f8bf91', '#d9895b'][zone % 3]
    const specs = zone % 3 === 2 ? line('M-22 1H22M-19 1V9H-4V1M4 1V9H19V1', ink) : ''
    const bun = zone % 3 ? '' : oval(20, -14, 11, 12, ink) + oval(20, -14, 9, 10, hair)
    const whiskers = zone % 4 === 1 ? path('M-12 14L-7 10H7L12 14H3L0 12L-3 14Z', hair) : ''
    const cap =
      zone % 2
        ? path('M-21 -7L-24 -18L-19 -24H-12L-8 -30H7L13 -24H20L25 -18L21 -7Z', cream, ink) +
          line('M-18 -14L-19 -20M-5 -12V-27M9 -24L7 -14M18 -13L20 -19', '#caaf91')
        : path('M-21 -8L-20 -15L-11 -23H11L23 -16V-7Z', color, ink) + box(-6, -21, 12, 7, cream)
    return (
      bun +
      oval(0, 0, 26, 25, ink) +
      oval(0, 0, 24, 23, hair) +
      path('M-22 4L-17 -8L-4 -2L1 -7L16 -2L22 4V13L13 21H-10L-20 15Z', skin, ink) +
      cap +
      box(-22, -13, 45, 6, cream) +
      box(-21, -9, 43, 2, color) +
      rep(2, (i) =>
        at(
          i ? 10 : -10,
          4,
          group('eyes', box(-2, -2, 4, 6, ink) + box(-1, -2, 2, 2, cream)) +
            box(-4, -5, 8, 2, hair) +
            box(-4, 5, 8, 2, '#ef8769')
        )
      ) +
      specs +
      line('M-5 14L-3 16H3L5 14', dark) +
      whiskers
    )
  }
  function chef(color, zone) {
    const fur = '#ae6448',
      outer = '#6d3f38',
      bright = '#ffdca9'
    const coat =
      path('M-35 45V31L-27 16L-12 10H12L28 19L36 34V50H-35Z', ink) +
      path('M-31 46V30L-24 18L-12 13H13L26 23L33 38V47Z', cream) +
      path('M-17 18H-11V27H13V18H19V28L25 45H-24L-17 27Z', color) +
      path('M-13 17L2 21L-5 34L0 37L6 21L12 17Z', red) +
      box(10, 30, 8, 4, glow)
    const face =
      rep(2, (i) =>
        at(i ? 26 : -26, -13, oval(0, 0, 10, 10, ink) + oval(0, 0, 8, 8, fur) + oval(0, 0, 5, 5, '#ee9678'))
      ) +
      path('M-30 -5L-26 -16L-14 -26H14L27 -16L31 -2L35 3V13L28 21L14 26H-12L-26 21L-34 12V4Z', ink) +
      path('M-28 -4L-24 -15L-14 -23H13L25 -15L29 -1L33 5V12L26 19L13 23H-11L-24 19L-31 11V5Z', fur) +
      path('M-25 -3H-18L-8 4H9L17 -3H25L31 7L30 13L24 18L13 22H-11L-23 18L-29 13L-30 7Z', bright) +
      rep(2, (i) =>
        at(
          i ? 15 : -15,
          1,
          group(
            'eyes',
            box(-3, -4, 6, 9, ink) + box(-4, -3, 8, 6, ink) + box(-2, -3, 3, 3, cream) + box(1, 2, 1, 2, outer)
          ) +
            box(-4, -9, 8, 2, outer) +
            box(i ? 2 : -12, 6, 10, 3, '#f09471') +
            box(i ? 1 : -12, 7, 10, 3, '#f09471')
        )
      ) +
      oval(-6, 10, 9, 7, cream) +
      oval(6, 10, 9, 7, cream) +
      path('M-6 7L-3 4H3L6 7L2 11H-2Z', ink) +
      box(-2, 5, 3, 2, '#ae8077') +
      line('M0 10V13L-3 15H-7L-9 13M0 13L3 15H7L10 12', ink) +
      path('M-4 16H4V18H-3Z', red) +
      line('M-19 10L-37 8M-18 13L-35 16M19 10L36 8M18 13L35 17', cream) +
      rep(6, (i) => box((i % 2 ? 8 : -10) + ((i % 3) - 1) * 2, 8 + (i % 3) * 2, 2, 1, outer))
    const band =
      path('M-27 -15L-19 -25L-12 -31H11L22 -26L28 -17L26 -11L11 -16H-13L-26 -11Z', ink) +
      path('M-24 -16L-17 -25L-9 -29H10L21 -24L24 -16L10 -19H-13Z', color) +
      path('M-27 -19L-14 -23H13L26 -19L27 -11L12 -14H-12L-27 -11Z', cream, ink) +
      rep(7, (i) => box(i * 6 - 19, -20 + (i < 2 || i > 4 ? 2 : 0), 3, 3, color)) +
      path('M25 -16L36 -25H42V-19L32 -14L43 -11L39 -6L26 -10Z', red, ink) +
      oval(-1, -19, 5, 5, red) +
      box(-3, -21, 3, 1, glow)
    const paw =
      oval(0, 0, 9, 8, ink) +
      oval(0, 0, 7, 6, zone === 1 ? fur : '#efad73') +
      rep(3, (i) => box(-5 + i * 3, 0, 2, 4, outer)) +
      box(-4, -4, 8, 2, '#ec9567')
    const arm = group(
      'arm',
      path('M-26 24L-35 15L-46 22L-41 33L-28 40L-20 33Z', cream, ink) +
        path('M-37 26L-53 -1L-59 0L-64 -10L-54 -16L-47 -5L-50 -2L-33 24Z', '#c5e8d9', ink) +
        line('M-60 -9L-56 -3M-57 -11L-53 -5M-54 -12L-50 -6', blue) +
        path('M-44 11L-40 8L-31 25L-35 29Z', red, ink) +
        at(-37, 23, paw)
    )
    const ladle = group(
      'paws',
      path('M26 38L42 23L51 32L36 43H23Z', cream, ink) +
        path('M32 11L36 9L56 47H52Z', '#c8ddc2', ink) +
        at(40, 26, paw)
    )
    const head = zone === 1 ? face + band : cookFace(zone, color)
    return at(220, 65, group('chef', coat + group('head', head) + arm + ladle))
  }
  function guest(j) {
    const coat = ['#306770', '#9d4641', '#3b546a', '#b57037', '#555875', '#78685e'][j % 6]
    const hair = ['#533536', '#1c2d40', '#873c2d', '#b7a597'][j % 4]
    const cap =
      j % 4 === 0
        ? box(-24, -26, 47, 5, ink) +
          box(-18, -40, 38, 15, blue) +
          box(-14, -43, 28, 4, blue) +
          box(1, -39, 4, 12, glow)
        : j % 4 === 3
          ? path('M-20 -31L-11 -39H7L19 -28V-22H-20Z', glow, ink) + box(-26, -26, 49, 4, '#dc8443')
          : j % 4 === 2
            ? oval(2, -31, 20, 13, red) +
              oval(3, -45, 6, 6, cream) +
              box(-20, -31, 44, 9, '#b34334') +
              rep(10, (i) => box(i * 4 - 19, -30, 1, 6, '#f29261'))
            : ''
    const face =
      path('M-16 -34H13L20 -26V-10L13 -1H5V8H-10V1H-18L-22 -5V-21Z', ink) +
      path('M-15 -31H10L17 -24V-10L11 -3H2V6H-8V-1H-17L-20 -6V-21Z', '#f6b277') +
      path('M-21 -18V-30L-12 -39H7L18 -33L23 -21V-8L14 0H7V-12L0 -20L-7 -23L-6 -17L-14 -22Z', hair) +
      line('M-19 -29L-10 -36H8L16 -31', glow) +
      oval(4, -10, 4, 5, '#d9845e') +
      group('eyes', box(-17, -14, 3, 6, ink) + box(-5, -14, 3, 6, ink)) +
      box(-5, -8, 7, 3, '#f1885e') +
      box(-16, -4, 6, 1, dark) +
      (j % 3 ? '' : line('M-23 -15H1V-8H-9V-15H-12V-8H-23Z', ink)) +
      cap
    const body =
      path('M-30 39V17L-21 9L-13 3H10L23 10L30 22V42Z', ink) +
      path('M-28 40V19L-19 10L-10 5H10L21 12L27 24V40Z', coat) +
      path('M-21 2L-5 6L13 -1L16 8L-1 16L-24 10Z', j % 2 ? red : blue, ink) +
      line('M-20 6L-1 12L13 5M-4 16V37', glow) +
      box(7, 21, 12, 7, cream) +
      box(8, 23, 7, 2, red)
    const hand = at(
      -20,
      25,
      group(
        'hand',
        path('M4 -4L-3 -7L-13 -5V2L-6 5L5 4Z', '#f8bc7f', ink) + line('M-7 -4L-31 4M-7 -3L-29 8', cream)
      )
    )
    return at(390, 81, body + group('diner', face) + hand)
  }
  function gull() {
    const bird =
      path('M-16 -4L2 -4L3 -15L8 -20H16L21 -14V-3L17 5L7 10H-4L-10 7L-21 8Z', cream, ink) +
      path('M20 -13L30 -9L20 -7Z', glow, ink) +
      box(11, -15, 4, 4, ink) +
      box(13, -15, 1, 1, cream) +
      box(15, -9, 3, 2, '#ee9586') +
      path('M-14 -1L-2 -4L7 -2L3 4L-11 5L-19 7Z', '#83a6b1', ink) +
      box(-15, 2, 6, 3, ink) +
      path('M3 -17L-1 -22H16L17 -17Z', blue, ink) +
      box(14, -19, 10, 2, ink) +
      box(10, -22, 4, 2, glow)
    return at(56, 70, box(-3, 8, 2, 6, '#cc6f34') + box(8, 8, 2, 6, '#cc6f34') + group('bird', bird))
  }
  function lantern(x, y) {
    return at(
      x,
      y,
      group(
        'swing',
        box(-1, -30, 2, 27, ink) +
          oval(0, 12, 31, 31, 'url(#gy-lamp)') +
          box(-6, -6, 12, 4, ink) +
          box(-5, 27, 10, 6, ink) +
          box(-2, 31, 4, 8, red) +
          path('M-6 -3H6L12 4V21L6 28H-6L-12 21V4Z', '#b03226', ink) +
          oval(0, 12, 9, 15, '#f26836') +
          oval(-1, 12, 6, 14, glow) +
          rep(5, (i) => box(-11, 3 + i * 5, 23, 1, '#b3322c88')) +
          box(-6, 6, 2, 11, cream)
      )
    )
  }
  function stall(s, color) {
    const portName = s.loc === 1 ? '双潮铁板' : Galley.shop(s).split(' · ').at(-1)
    return (
      box(136, 0, 176, 114, 'url(#gy-tile)') +
      rep(5, (i) =>
        at(
          136,
          22 + i * 17,
          box(0, 0, 176, 1, '#1b3543') + rep(7, (j) => box(j * 26 + (i % 2) * 12, 0, 1, 16, '#28454d'))
        )
      ) +
      rep(2, (i) =>
        at(130 + i * 178, 0, box(0, 0, 10, 115, ink) + box(2, 0, 5, 115, '#9a5034') + box(2, 0, 1, 115, glow))
      ) +
      box(0, 0, 480, 17, ink) +
      box(0, 13, 480, 3, '#a55734') +
      rep(24, (i) =>
        at(
          i * 20,
          0,
          path('M0 0H20V15L17 19H3L0 16Z', i % 2 ? '#fecc8e' : color) +
            box(1, 11, 18, 2, i % 2 ? '#925133' : cream)
        )
      ) +
      box(153, 1, 136, 29, ink) +
      box(156, 3, 130, 24, '#174749') +
      box(157, 4, 128, 22, '#ffc978') +
      box(158, 5, 126, 20, '#16434b') +
      text(221 - portName.length * 8, 21, 16, cream, portName) +
      rep(2, (i) => at(169 + i * 103, 15, path('M-6 0L-1 -4L5 0L-1 4Z', glow) + box(-2, -1, 2, 2, red))) +
      rep(4, (i) =>
        at(
          [148, 169, 266, 287][i],
          33,
          box(0, 0, 16, 33, '#542b2b') +
            box(1, 0, 14, 30, '#e6b36e') +
            box(2, 1, 11, 28, '#ffe1a1') +
            text(3, 13, 10, dark, ['热', '招', '现', '上'][i]) +
            text(3, 24, 10, dark, ['汤', '牌', s.loc === 1 ? '煎' : '做', '桌'][i])
        )
      ) +
      lantern(125, 23) +
      lantern(317, 25) +
      lantern(459, 19) +
      lantern(14, 21)
    )
  }
  function supply(x, y, c) {
    return at(
      x,
      y,
      box(3, -21, 6, 9, dark) +
        box(2, -23, 8, 3, red) +
        box(0, -15, 12, 16, ink) +
        box(1, -14, 10, 14, c) +
        box(2, -11, 8, 8, cream) +
        box(4, -10, 4, 5, red) +
        box(1, -13, 2, 12, '#fff5bf6e')
    )
  }
  function counter(s, d, spice) {
    const kitchen = Winter.kitchen(s)
    const closed =
      !s.galleyShift &&
      (kitchen.locked ||
        (kitchen.limited && (W.minute(s) < kitchen.start * 60 || W.minute(s) >= kitchen.finish * 60)))
    const rest = at(
      164,
      96,
      box(0, 0, 120, 25, ink) +
        box(2, 2, 116, 21, '#96372a') +
        box(4, 4, 112, 17, '#dfab63') +
        text(
          37,
          18,
          12,
          dark,
          kitchen.locked ? '今天停火' : W.minute(s) < kitchen.start * 60 ? '还没开火' : '已经收火'
        )
    )
    const counter =
      box(0, 110, 480, 36, 'url(#gy-pine)') +
      box(0, 111, 480, 2, glow) +
      rep(75, (i) =>
        box((i * 151) % 468, 114 + ((i * 13) % 23), 6 + ((i * 11) % 33), 1, i % 2 ? '#6e2d236b' : '#facc7566')
      ) +
      box(0, 139, 480, 7, dark) +
      box(0, 139, 480, 2, '#f3be69') +
      rep(6, (i) => box(28 + i * 85, 142, 4, 3, '#975338'))
    const stove = at(
      169,
      104,
      box(-32, 0, 77, 21, ink) +
        box(-30, 2, 73, 12, '#377577') +
        box(-26, 4, 62, 8, ink) +
        burner(false, 52) +
        oval(0, -3, 33, 8, '#131c2e') +
        oval(0, -6, 33, 6, '#513d40') +
        oval(0, -6, 29, 4, '#da7a38') +
        path('M-31 -7L-58 -15L-60 -11L-29 -4Z', ink) +
        box(-59, -15, 19, 3, '#b96038') +
        group(
          'toss',
          at(-19, -21, s.loc === 1 ? fillet('mackerel') : fillet(['tofu', 'potato', 'corn'][s.loc % 3]), 0.65)
        ) +
        steam(-7, -9)
    )
    const kettle = at(
      273,
      109,
      box(-28, 1, 56, 10, ink) +
        burner(false, 47) +
        path('M-25 -26H25L21 0H-21Z', ink) +
        box(-21, -25, 42, 22, '#8bb9bb') +
        box(-20, -19, 8, 15, '#d8e3bc') +
        box(-4, -25, 17, 22, '#4e7c84') +
        box(-32, -23, 64, 4, ink) +
        box(-21, -19, 42, 2, cream) +
        steam(15, -26) +
        group(
          'lid',
          path('M-28 -25L-24 -31L-7 -35V-38H6V-35L24 -31L28 -25Z', ink) +
            path('M-25 -27L-21 -30L-6 -33H5L22 -29L25 -27Z', '#a8c3bb') +
            box(-20, -29, 25, 2, cream)
        )
    )
    const bin = at(
      52,
      118,
      box(-22, -34, 54, 33, ink) +
        box(-20, -32, 50, 31, '#ab6639') +
        rep(3, (i) => box(-20, -30 + i * 10, 50, 2, '#703438')) +
        box(-9, -26, 29, 19, cream) +
        text(-6, -11, 12, dark, s.loc === 1 ? '生鲜' : '鲜菜') +
        box(-39, -10, 50, 18, ink) +
        box(-37, -9, 46, 13, blue) +
        box(-36, -6, 44, 2, cream) +
        (s.loc === 1
          ? at(-41, -24, fillet('mackerel', 0), 0.7)
          : rep(4, (i) => oval(-35 + i * 10, -11, 6, 6, i % 2 ? glow : red)))
    )
    const service = at(
      222,
      135,
      group(
        'service',
        oval(0, -1, 35, 5, '#3e292d') +
          (d && !d.plates
            ? at(-29, -34, servedBowl(d, s.loc, spice), 0.85) + steam(0, -22)
            : at(-11, -15, pickle('kelp')) + line('M-30 -10L13 1M-30 -8L14 3', cream))
      )
    )
    const waiting = s.galleyShift?.steps
    const slip = at(
      350,
      113,
      path('M0 0H32L42 15H4Z', cream, dark) +
        line('M5 5H29M6 9H19', '#bf7452') +
        text(24, 12, 10, dark, String((s.galleyShift?.number ?? 0) + 1)) +
        box(46, -11, 14, 20, '#21364c') +
        oval(53, -11, 7, 4, cream) +
        oval(53, -11, 6, 3, '#9d4b36')
    )
    const order = d?.plates
      ? at(
          333,
          127,
          group(
            'delivered',
            path('M0 -9H79L92 7H-5Z', ink) +
              box(-5, 7, 97, 3, '#bf5535') +
              rep(d.plates.length, (i) =>
                at(
                  32 - 15 * (d.plates.length - 1) + i * 30,
                  -20 - (i % 2) * 7,
                  oval(28, 29, 30, 9, cream) + fillet(d.plates[i]) + steam(22, 8),
                  0.56
                )
              ) +
              at(72, -6, pickle(d.side), 0.56)
          )
        )
      : ''
    const regular =
      at(
        354,
        98,
        s.loc === 1 ? rice('prawns', 'kelp') : servedBowl({ key: Galley.site(s) < 0 ? 'soup' : 'local' }, s.loc),
        0.77
      ) + steam(378, 111)
    return (
      counter +
      bin +
      gull() +
      (closed ? rest : stove + kettle) +
      supply(81, 126, '#b9492b') +
      supply(96, 124, '#964232') +
      at(95, 116, pickle('radish')) +
      at(67, 119, pickle('kimchi')) +
      at(
        310,
        132,
        box(0, -27, 22, 26, ink) +
          box(1, -26, 20, 24, '#b35533') +
          rep(7, (i) => box(3 + i * 2, -42 + (i % 3) * 3, 1, 23, cream)) +
          box(2, -17, 18, 11, cream) +
          text(7, -8, 9, red, '筷')
      ) +
      (closed ? '' : waiting ? slip : order || regular) +
      service +
      at(423, 122, supply(2, 0, '#4d4144') + supply(16, 1, red)) +
      at(435, 116, pickle('kimchi'))
    )
  }
  function room(s, d, who, spice) {
    const coastal = [1, 6, 7, 13, 18, 19].includes(s.loc)
    const color = [red, blue, '#d66536', '#937198'][(s.loc + 3) % 4]
    const diner = Winter.kitchen(s).locked && !s.galleyShift ? '' : guest(who)
    return svg(480, 146, port(s, coastal) + stall(s, color) + chef(color, s.loc) + diner + counter(s, d, spice))
  }
  globalThis.GalleyArt = Object.freeze({ food, sideDish, hob, bowl, room, closeup })
})()

;(() => {
  'use strict'

  const ink = '#0c1d2b',
    blue = '#1c3a52',
    slate = '#517185',
    sky = '#a9d5e2',
    ice = '#e2f5f5',
    cream = '#fff0ba',
    red = '#db583f',
    gold = '#ffb74d',
    mint = '#77efd6'
  const hues = { p92: '#ff9b36', d0: '#72bb7c', ac: '#ac91eb', dc: '#36d4ce' }
  const list = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const box = (x, y, w, h, c, r = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`
  const path = (d, c) => `<path fill="${c}" d="${d}"/>`
  const line = (d, c, w = 1) =>
    `<path stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none" d="${d}"/>`
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
  const group = (x, y, content, cls = '', scale = 1) =>
    `<g transform="translate(${x} ${y}) scale(${scale})"><g class="${cls}">${content}</g></g>`
  const tag = (x, y, label, size, c = cream, cls = '') =>
    `<text x="${x}" y="${y}" text-anchor="middle" fill="${c}" class="${cls}" font-size="${size}">${label}</text>`
  const svg = (w, h, content) =>
    `<svg aria-hidden="true" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${content}</svg>`
  const gradient = (id, one, two, side = false) =>
    `<linearGradient id="fc-${id}" x2="${side ? 1 : 0}" y2="${side ? 0 : 1}"><stop stop-color="${one}"/><stop offset="1" stop-color="${two}"/></linearGradient>`
  const paint = (key) => 'url(#fc-' + key + ')'
  const light = (x, y, r, c) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".13"/>` + dot(x, y, r / 3, c)
  function background(s, p) {
    const night = W.minute(s) < 390 || W.minute(s) > 1020
    const r = WorldSeed.stream(s.seed, 'forecourt.street', s.loc)
    const horizon = night ? '#203050' : '#5e7f97'
    const defs =
      gradient('sky', night ? '#152542' : '#6d9cb8', night ? '#61455e' : '#ffdaa3') +
      gradient('floor', night ? '#394156' : '#668798', '#10283c') +
      gradient('shop', '#e7ae66', '#9a594f') +
      gradient('car', '#bbd4d6', '#608398') +
      gradient('case', '#efebd5', '#879caa', true) +
      gradient('beam', '#fff5c7', '#ffe19a00')
    const towers = list(38, (i) => {
      const x = i * 13,
        h = 18 + r(32)
      return (
        box(x, 87 - h, 14, h, horizon) +
        box(x, 86 - h, 14, 2, night ? slate : sky) +
        list(6, (j) => (j * 5 < h - 5 ? box(x + 3 + r(3) * 3, 91 - h + 5 * j, 2, 2, r(4) ? blue : cream) : ''))
      )
    })
    const shop =
      box(53, 55, 375, 49, ink) +
      box(55, 58, 370, 43, paint('shop')) +
      list(17, (i) =>
        group(
          56 + i * 22,
          58,
          box(0, 0, 2, 41, blue) +
            box(2, 2, 19, 3, cream) +
            list(4, (j) => box(3 + j * 4, 25 - r(7), 3, 9, [red, '#ffca84', slate, '#995446'][r(4)])) +
            box(1, 27, 20, 2, blue) +
            box(2, 33, 19, 8, '#462e39') +
            path('M3 5H8L2 19V11Z', '#ffebbf88')
        )
      ) +
      box(52, 52, 377, 5, ink) +
      box(53, 52, 376, 2, ice) +
      box(55, 56, 370, 2, cream) +
      box(53, 96, 375, 7, blue) +
      box(53, 98, 375, 2, mint)
    const bridge =
      line('M0 44Q30 63 72 45T178 47T264 48T383 45T485 46', blue, 1.6) +
      line('M0 50L45 58L95 46M480 41L445 55L383 44', blue)
    const floor =
      box(0, 102, 480, 90, paint('floor')) +
      box(0, 101, 480, 3, sky) +
      list(90, () =>
        box(r(480), 105 + r(87), 2 + r(20), 1, ['#375a76', '#89aeb860', '#fdcc8844', '#7ac1b644'][r(4)])
      ) +
      list(4, (i) => path(`M${51 + i * 126} 105h3l${16 * i - 24} 87h-6z`, '#e7cc96bb'))
    const lamps = list(5, (i) =>
      group(
        24 + 102 * i,
        26,
        path('M2 2L-44 127H88L38 2Z', paint('beam')) +
          box(0, 0, 43, 4, ink) +
          box(2, 1, 39, 3, cream) +
          box(5, 4, 33, 1, ice),
        'fc-light'
      )
    )
    const canopy =
      path('M0 0H480V25L424 45H56L0 25Z', ink) +
      path('M0 21H480L424 41H56Z', '#31434b') +
      list(15, (i) => line(`M${i * 34} 21L${56 + i * 26.3} 41`, ink, 2)) +
      box(0, 0, 480, 3, ice) +
      box(0, 3, 480, 18, blue) +
      box(0, 4, 480, 3, red) +
      box(0, 7, 480, 2, gold) +
      box(0, 14, 480, 2, mint) +
      box(0, 18, 480, 2, ice) +
      list(64, (i) => path(`M${i * 8} 20h${1 + r(5)}l-2 ${2 + r(10)}z`, '#aadae7ad')) +
      list(2, (i) =>
        group(
          32 + i * 411,
          33,
          box(0, 0, 10, 73, ink) +
            box(2, 0, 6, 68, slate) +
            box(2, 2, 2, 65, sky) +
            box(-2, 50, 15, 22, ink) +
            list(3, (j) => path(`M-2 ${j * 7 + 54}l15 -4v4l-15 4z`, gold))
        )
      ) +
      lamps
    const sign = group(
      167,
      1,
      box(0, 0, 146, 26, ink, 3) +
        box(1, 1, 144, 23, '#1f4c5a', 3) +
        box(3, 3, 140, 19, '#123442', 2) +
        path('M8 17L19 8L28 12L38 5L29 16L19 13L13 19Z', gold) +
        tag(72, 17, '折 返 鸟', 13) +
        box(106, 5, 31, 15, red, 2) +
        tag(121, 16, '24 h', 9, ice)
    )
    const office = group(
      228,
      61,
      box(-4, -6, 46, 40, ink) +
        box(-2, -4, 42, 36, '#ffce82') +
        box(0, -3, 39, 5, cream) +
        tag(19, 1, '值班室', 5, blue) +
        box(-5, 29, 48, 4, red) +
        box(-5, 32, 48, 2, ink)
    )
    const flakes = list(55, () => box(r(480), 33 + r(94), r(2) + 1, 1, ice))
    return (
      '<defs>' +
      defs +
      '</defs>' +
      box(0, 0, 480, 192, paint('sky')) +
      towers +
      bridge +
      shop +
      floor +
      office +
      canopy +
      group(0, 0, sign) +
      group(0, 0, flakes, 'fc-frost') +
      group(246, 66, clerk(), 'fc-clerk', 0.78) +
      group(273, 79, cat(), 'fc-cat', 0.76) +
      box(237, 94, 18, 3, cream) +
      group(
        -124,
        0,
        line('M430 54h35v29h-35Z', ink, 3) +
          box(429, 53, 36, 30, blue) +
          tag(447, 65, p.v.tariff, 8, mint) +
          tag(447, 77, p.v.price.toFixed(2), 9, gold)
      )
    )
  }
  function clerk() {
    return (
      box(-10, 26, 8, 20, ink) +
      box(2, 26, 8, 20, ink) +
      box(-13, 43, 11, 5, blue, 1) +
      box(2, 43, 11, 5, blue, 1) +
      path('M-11 16L-5 12H7L13 18L12 32H-11Z', ink) +
      box(-9, 16, 19, 14, red, 3) +
      box(-9, 22, 19, 3, gold) +
      box(-1, 16, 2, 15, cream) +
      dot(-1, 8, 10, ink) +
      box(-8, 3, 15, 13, '#ec9972', 4) +
      box(-7, 4, 11, 9, '#ffd69b', 3) +
      box(-11, -1, 19, 6, red, 2) +
      box(-7, -4, 11, 5, red, 2) +
      box(-13, 3, 18, 2, gold) +
      box(-6, 7, 2, 3, ink) +
      box(0, 7, 2, 3, ink) +
      box(-4, 12, 4, 1, '#aa5344') +
      box(-10, 13, 19, 4, '#216776', 1) +
      box(4, 15, 4, 11, '#29908e') +
      line('M-8 18L-15 25L-10 28', ink, 7) +
      line('M-8 18L-15 25', red, 5) +
      dot(-10, 28, 3, blue) +
      group(
        9,
        18,
        line('M0 0L5 3L11 -5', ink, 8) +
          line('M0 0L5 3L10 -4', red, 6) +
          box(7, -11, 7, 8, blue, 2) +
          box(6, -7, 3, 4, slate),
        'fc-wave'
      )
    )
  }
  function cat() {
    return (
      line('M2 10Q13 7 15 12T25 6', ink, 5) +
      box(-5, 4, 13, 11, ink, 4) +
      path('M-5 7L-7 -3L-2 0H3L8 -3L6 8L0 11Z', ink) +
      box(-4, 4, 3, 1, mint) +
      box(2, 4, 3, 1, mint) +
      box(-2, 9, 4, 4, ice)
    )
  }
  const wheel = (x, y, r) =>
    group(
      x,
      y,
      dot(0, 0, r, ink) +
        dot(0, 0, r * 0.8, '#293846') +
        dot(0, 0, r * 0.56, sky) +
        dot(0, 0, r * 0.44, slate) +
        dot(0, 0, r * 0.2, ice) +
        list(5, (i) => `<g transform="rotate(${72 * i})">${dot(0, -r * 0.33, r * 0.08, ink)}</g>`)
    )
  function van() {
    return svg(
      156,
      68,
      box(3, 57, 146, 5, '#0d192590', 2) +
        path('M4 12L9 8H98L114 13L130 34L145 38L149 53L141 56H5Z', ink) +
        box(6, 10, 90, 40, '#b9d1d0', 3) +
        box(10, 12, 82, 26, '#8eafba', 3) +
        box(13, 14, 76, 21, '#adc9cb', 2) +
        path('M98 12L112 15L129 36L142 40L146 51H98Z', sky) +
        path('M100 15H110L123 32H100Z', blue) +
        path('M101 17H109L118 29Z', slate) +
        box(7, 40, 122, 5, red) +
        box(7, 45, 122, 2, gold) +
        box(3, 48, 12, 5, slate) +
        box(135, 40, 10, 6, cream) +
        box(102, 35, 7, 2, ink) +
        box(5, 35, 4, 8, red) +
        box(9, 7, 91, 2, ice) +
        box(19, 42, 9, 6, cream) +
        box(29, 6, 21, 2, ice) +
        wheel(36, 53, 12) +
        wheel(120, 53, 12)
    )
  }
  function cone(x, y) {
    return group(
      x,
      y,
      box(-10, -3, 20, 5, ink, 2) +
        path('M-6 -3L-2 -22H2L6 -3Z', red) +
        box(-3, -16, 6, 4, cream) +
        box(-5, -8, 10, 3, cream)
    )
  }
  function island(v, i) {
    const c = v.ev ? mint : gold
    const sign = v.ev ? 'M-2 -9L-8 1H-2L-5 10L8 -3H1L5 -9Z' : 'M0 -10Q-16 8 0 9Q16 8 0 -10Z'
    const left = v.side === '左'
    const pump =
      box(-23, -54, 47, 58, ink, 4) +
      box(-21, -52, 42, 53, paint('case'), 3) +
      box(-19, -49, 34, 10, blue, 2) +
      box(-18, -37, 35, 15, ink, 2) +
      box(-17, -36, 33, 12, '#194048', 1) +
      box(-19, -21, 36, 19, v.ev ? '#197783' : '#b34731', 2) +
      box(-18, -19, 34, 4, c) +
      box(-13, -12, 12, 7, ink) +
      box(-11, -10, 8, 2, slate) +
      dot(10, -9, 3, c) +
      tag(-2, -42, '0' + (i + 1) + '  ' + (v.ev ? 'DC' : '92'), 8, c) +
      tag(0, -27, '00.00', 8, mint) +
      box(-24, -54, 47, 3, ice) +
      path('M-22 -54l2 -2h16l4 2M11 -54l2 -3h5l4 3', ice) +
      line('M20 -12C40 8 38 -43 30 -41L22 -34', ink, 3) +
      line('M21 -32L27 -36L29 -26', c, 4) +
      box(-22, 0, 44, 3, c) +
      box(-27, 3, 55, 4, ink) +
      box(-27, 2, 52, 2, slate)
    return group(
      80 + 160 * i,
      145,
      path('M-35 -34H35L59 40H-59Z', '#17314791') +
        path('M-40 -34H-37L-58 40H-63ZM37 -34H40L63 40H58Z', '#d3e8e0aa') +
        group(left ? -33 : 33, 0, pump) +
        group(left ? 14 : -14, -12, path('M0 -23L-17 -2H-8L-12 14H12L8 -2H17Z', '#bcdddda6')) +
        group(
          left ? -33 : 33,
          -73,
          dot(0, 0, 13, ink) + dot(0, 0, 11, v.ev ? '#177b81' : '#b74c35') + path(sign, c)
        ) +
        cone(left ? -55 : 55, 12) +
        line('M-43 22H43', sky, 2) +
        tag(0, 34, '0' + (i + 1), 12, sky)
    )
  }
  function yard(s, p) {
    const vanBody =
      p.lane < 0
        ? ''
        : group(160 * p.lane + 18, 111, van().replace('<svg ', '<svg width="135" height="62" '), 'fc-roll')
    return svg(480, 192, background(s, p) + p.bays.map(island).join('') + vanBody)
  }
  function gun(id, gripped = false) {
    const c = hues[id]
    const ev = id === 'dc' || id === 'ac'
    const head = ev
      ? box(-5, -10, 28, 20, ink, 4) +
        box(-6, -8, 12, 16, slate, 2) +
        box(0, -9, 3, 18, ice) +
        box(8, -10, 9, 20, c, 1) +
        box(15, -13, 16, 5, cream, 2)
      : line('M0 1L22 -9H45', ink, 10) +
        line('M0 0L22 -10H45', slate, 7) +
        line('M0 -2L22 -12H45', sky, 3) +
        box(23, -16, 7, 13, ink, 2) +
        box(25, -16, 3, 13, ice)
    return (
      head +
      path('M19 -13L52 -16Q60 -16 63 -10L79 28L65 35L54 18L34 17L18 3Z', ink) +
      path('M34 3L51 2L57 14L40 14Z', slate) +
      path('M38 5H50L54 12H42Z', ink) +
      path('M21 -11L52 -14Q59 -14 61 -7L74 23L65 27L53 0H29L20 -5Z', c) +
      line('M28 -8L52 -11L57 -7', cream, 2) +
      box(39, -14, 12, 3, ice, 1) +
      group(49, 0, line('M2 0L-2 7L-7 8', cream, 3), 'fc-lever') +
      path('M61 22L74 18L80 29L66 35Z', ink) +
      line('M66 26L75 22', slate, 2) +
      (gripped
        ? group(
            55,
            0,
            path('M8 3L15 -3L22 1L32 19L43 21L40 44L22 41L8 27L-6 24L-13 13L-10 7L-4 5L-4 0L0 -2Z', ink) +
              path('M9 5L15 0L20 3L28 22L39 25L36 40L23 38L8 24L-5 21L-10 13L-7 8L0 7L-1 2L3 1Z', '#aa6b3d') +
              path('M-7 11L7 9L14 17L22 21L28 36L19 31L9 22L-3 21Z', '#d89a57') +
              line('M-1 3L7 12L13 10M-8 14L1 13M-5 19L5 18', '#784530', 2) +
              path('M29 21L64 27L65 52L23 42Z', blue) +
              path('M30 22L37 23L31 44L24 42Z', gold),
            'fc-grip'
          )
        : '')
    )
  }
  function backPanel(p) {
    const closed = ['flap', 'exit'].includes(p.phase)
    const c = p.v.ev ? mint : gold
    const plate =
      box(-8, 34, 187, 151, ink, 9) +
      box(-6, 37, 180, 141, paint('car'), 8) +
      box(-5, 41, 170, 6, ice) +
      box(166, 41, 5, 112, slate) +
      box(163, 41, 2, 118, sky) +
      box(-7, 51, 161, 85, slate, 4) +
      box(-6, 52, 159, 81, '#abc3ca', 4) +
      path('M-5 53H84L17 130H-5Z', '#daedec7f') +
      box(6, 53, 2, 96, slate) +
      box(11, 53, 3, 96, ice) +
      box(19, 62, 19, 7, ink, 2) +
      box(21, 63, 15, 2, slate) +
      box(20, 76, 24, 31, cream, 1) +
      tag(32, 86, '慢', 9, red) +
      tag(32, 98, '走', 9, red) +
      box(-3, 139, 165, 10, p.v.ev ? '#188d91' : red) +
      box(-4, 149, 166, 4, c) +
      box(-5, 158, 175, 4, blue) +
      box(-2, 159, 163, 2, sky) +
      box(155, 102, 24, 54, ink, 3) +
      box(157, 105, 21, 26, '#c0312d', 2) +
      box(159, 108, 8, 21, '#ff7660', 1) +
      box(157, 133, 21, 7, cream) +
      box(157, 142, 21, 10, red) +
      box(99, 165, 87, 14, ink, 3) +
      box(98, 166, 85, 5, slate) +
      box(98, 166, 82, 2, sky) +
      path('M-4 35V31L20 29L43 32L57 29L116 28L135 31H165L174 36Z', ice) +
      path('M8 188Q13 147 54 147Q93 147 99 188Z', ink) +
      wheel(54, 189, 34) +
      box(85, 76, 53, 52, blue, 6) +
      box(87, 78, 49, 48, ink, 5) +
      dot(112, 102, 21, slate) +
      dot(112, 102, 18, ice) +
      dot(112, 102, 16, ink)
    const inlet = p.v.ev
      ? list(7, (i) => dot(112 + Math.cos((i * 6.28) / 7) * 10, 102 + Math.sin((i * 6.28) / 7) * 10, 2.6, mint)) +
        dot(112, 102, 3, sky)
      : dot(112, 102, 11, slate) + dot(112, 102, 9, ink) + line('M103 90L107 88M123 111L125 106', c, 3)
    const flap = closed
      ? group(
          85,
          76,
          box(0, 0, 53, 52, blue, 6) +
            box(2, 2, 49, 48, '#97b7c7', 5) +
            box(3, 3, 47, 3, ice, 3) +
            box(43, 20, 6, 15, slate, 2) +
            tag(24, 31, p.v.ev ? 'DC' : '92', 14, ink),
          'fc-flap'
        )
      : group(
          49,
          77,
          box(0, 0, 39, 50, ink, 4) +
            box(2, 2, 35, 46, slate, 4) +
            box(32, 5, 4, 39, sky) +
            box(5, 6, 24, 14, c, 2) +
            tag(17, 16, p.v.ev ? 'DC' : '92', 10, ink) +
            box(5, 25, 24, 14, blue, 3) +
            line('M17 34Q10 61 29 60', ink, 2) +
            dot(32, 60, 8, blue) +
            dot(32, 60, 5, slate),
          'fc-flap'
        )
    return plate + inlet + flap
  }
  function cabinet(p) {
    const c = p.v.ev ? mint : gold
    const steel =
      box(253, 38, 218, 151, ink, 7) +
      box(256, 41, 211, 142, paint('case'), 6) +
      box(260, 45, 197, 131, blue, 5) +
      box(260, 45, 197, 7, c, 3) +
      box(263, 53, 191, 34, ink, 2) +
      box(268, 56, 90, 27, '#103f43', 2) +
      tag(313, 74, '0.000', 17, mint, 'fc-digit') +
      tag(389, 68, 'NO. ' + p.serial, 9, cream) +
      tag(389, 80, p.v.ev ? 'DC' : '92 #', 9, c) +
      list(3, (i) => light(422 + 11 * i, 65, 9, [mint, red, gold][i])) +
      box(417, 74, 32, 6, slate) +
      box(418, 75, 30, 3, ink) +
      box(260, 89, 197, 83, '#102538', 3) +
      box(261, 173, 196, 5, c) +
      box(248, 182, 228, 6, ink, 2) +
      box(249, 182, 223, 2, slate) +
      path('M259 40L258 37L306 35L320 37H351L357 40M426 39L431 36L455 35L468 40', ice)
    const slots = p.guns
      .map((id, i) => {
        const chosen = id === p.held,
          x = 293 + i * 65
        const pipe =
          line('M-18 50C-32 33 -23 0 -12 2L14 6Q29 9 27 55', ink, 6) +
          line('M-18 50C-32 33 -23 0 -12 2L14 6Q29 9 27 55', slate, 1.7)
        return group(
          x,
          92,
          box(-30, 0, 60, 78, blue, 2) +
            box(-26, 3, 52, 60, ink, 2) +
            (chosen ? '' : pipe) +
            box(-16, 6, 33, 46, '#21374a', 6) +
            box(-14, 12, 28, 23, ink, 4) +
            (chosen
              ? box(-11, 41, 21, 3, slate)
              : `<g transform="translate(5 1) rotate(57) scale(.69)">${gun(id)}</g>`) +
            box(-26, 64, 52, 11, hues[id], 1) +
            tag(0, 73, { p92: '92', d0: '0 #', dc: 'DC', ac: 'AC' }[id], 10, ink)
        )
      })
      .join('')
    const slip =
      p.phase === 'slip'
        ? group(
            419,
            76,
            box(0, 0, 29, 43, ice) +
              list(7, (i) => box(4, 5 + 4 * i, 21 - (i % 3) * 4, 1, slate)) +
              box(3, 34, 23, 5, ink),
            'fc-printed'
          )
        : ''
    return steel + slots + slip
  }
  function dock(s, p) {
    const ready = ['terminal', 'flow', 'trip', 'slip', 'unlock'].includes(p.phase)
    const x = ready ? 109 : p.phase === 'aim' ? 157 : 176
    const y = ready ? 102 : 119
    const selected = p.guns.indexOf(p.held)
    const start = 293 + selected * 65
    const harness = `M${start} 147C${start} 208 ${x + 88} 192 ${x + 73} ${y + 28}`
    const hose =
      selected < 0
        ? ''
        : group(0, 0, line(harness, ink, 11) + line(harness, slate, 5) + line(harness, blue, 3), 'fc-hose') +
          group(x, y, gun(p.held, true), 'fc-activegun')
    return svg(480, 192, background(s, p) + cone(220, 161) + backPanel(p) + cabinet(p) + hose)
  }
  function bundle(i = 0) {
    const c = ['#b57342', '#996448', '#b87f4d'][i % 3]
    return svg(
      82,
      58,
      path('M3 15L20 4H77L80 41L60 55H3Z', ink) +
        path('M5 16L22 6H75L59 16Z', '#ffd494') +
        path('M62 18L76 8V40L62 51Z', '#955533') +
        box(5, 18, 55, 35, c) +
        box(5, 19, 55, 3, '#ecac67') +
        path('M25 18L43 6H54L37 18V42H25Z', '#eacd88') +
        box(39, 27, 18, 22, ice) +
        list(5, (j) => box(41, 30 + j * 3, 13 - (j % 2) * 5, 1, slate)) +
        tag(14, 45, '↑↑', 10, ink)
    )
  }
  function sort(s, p) {
    const shelves = list(3, (i) =>
      group(
        i * 157 + 18,
        100,
        box(0, 0, 126, 74, blue, 3) +
          box(4, 4, 118, 66, '#132938') +
          list(
            2 + (i % 2),
            (j) =>
              `<g transform="translate(${10 + j * 32} ${30 - j * 6})"><svg width="52" height="40" viewBox="0 0 82 58">${bundle(i + j)}</svg></g>`
          ) +
          list(7, (j) => box(j * 20 + 3, 6, 2, 62, slate)) +
          box(0, 58, 126, 5, sky) +
          box(0, 4, 126, 4, sky) +
          box(21, 7, 85, 19, [gold, mint, '#f29b98'][i]) +
          tag(63, 21, Forecourt.depots[i], 12, ink) +
          wheel(22, 78, 7) +
          wheel(107, 78, 7)
      )
    )
    return svg(480, 192, background(s, p) + shelves)
  }
  globalThis.ForecourtArt = Object.freeze({
    yard,
    dock,
    sort,
    van,
    bundle,
    gun: (id) => svg(94, 55, group(8, 17, gun(id))),
  })
})()

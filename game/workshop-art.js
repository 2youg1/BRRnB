;(() => {
  'use strict'
  const ink = '#102033',
    jet = '#0b1627',
    edge = '#486883',
    steel = '#829faf',
    chrome = '#c3dcd8',
    ice = '#edfff1',
    gum = '#6be1c4',
    lit = '#ffefa7',
    gold = '#ffb947',
    rust = '#c65630',
    red = '#ed523e'
  const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const rect = (x, y, w, h, c) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  const dot = (x, y, r, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'
  const path = (d, c, stroke = '', w = 1) =>
    '<path d="' +
    d +
    '" fill="' +
    c +
    '"' +
    (stroke ? ' stroke="' + stroke + '" stroke-width="' + w + '"' : '') +
    '/>'
  const line = (d, c, w = 1) => path(d, 'none', c, w)
  const type = (x, y, body, c, size = 8) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    c +
    '" font-family="Fusion Pixel SC,monospace" font-size="' +
    size +
    '" font-weight="bold">' +
    body +
    '</text>'
  const group = (x, y, body, cls = '') =>
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ')">' +
    (cls ? '<g class="wk-' + cls + '">' + body + '</g>' : body) +
    '</g>'
  const turn = (i, body) => '<g transform="rotate(' + i + ')">' + body + '</g>'
  const svg = (w, h, body) =>
    '<svg viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges" aria-hidden="true">' + body + '</svg>'
  const paint = (id) => 'url(#wk-' + id + ')'
  function gradient(id, colors, radial = false) {
    const tag = radial ? 'radialGradient' : 'linearGradient'
    return (
      '<' +
      tag +
      ' id="wk-' +
      id +
      '"' +
      (radial ? '' : ' x2="0" y2="1"') +
      '>' +
      colors.map((c, i) => '<stop offset="' + i / (colors.length - 1) + '" stop-color="' + c + '"/>').join('') +
      '</' +
      tag +
      '>'
    )
  }
  function wheel(x, y) {
    return group(
      x,
      y,
      dot(0, 0, 14, jet) +
        dot(0, 0, 12, '#1a2c3d') +
        dot(0, 0, 10, ink) +
        dot(0, 0, 8, steel) +
        dot(0, 0, 7, chrome) +
        dot(0, 0, 6, edge) +
        repeat(6, (i) => turn(i * 60, rect(-1, -7, 2, 6, steel) + rect(-1, -6, 1, 4, chrome))) +
        dot(0, 0, 3, ink) +
        dot(0, 0, 2, chrome) +
        rect(-1, -1, 2, 1, ice),
      'hub'
    )
  }
  const paintwork = [
    ['#ffbd45', '#ba582c'],
    ['#7dddb3', '#28878a'],
    ['#57bfe1', '#236e9f'],
    ['#f395aa', '#b03c6a'],
    ['#b090e7', '#6455a6'],
    ['#e95947', '#a53142'],
    ['#c6deda', '#6486a0'],
    ['#ffc84a', '#c95727'],
    ['#81bdb0', '#39717d'],
    ['#ed9d53', '#ac4740'],
    ['#aed4e8', '#5268ba'],
    ['#7bddce', '#2b939d'],
    ['#f6ce96', '#bd6743'],
    ['#a4d162', '#538e58'],
    ['#ea6f49', '#a33436'],
    ['#edf1df', '#8c95af'],
    ['#85adca', '#426990'],
  ]
  function truck(k) {
    const [body, shade] = paintwork[k]
    const sedan = [0, 5, 15].includes(k),
      pickup = [2, 7, 14].includes(k),
      windows = [1, 8, 11, 12, 13].includes(k)
    const design = sedan
      ? 'M3 48V32H8V29L30 25L44 8H92L112 24L132 26V48Z'
      : pickup
        ? 'M4 48V25L23 21L33 5H72V24H134V48Z'
        : 'M4 48V24H10L26 4H58V1H135V48Z'
    const glass = sedan
      ? 'M33 25L46 11H65V25ZM70 11H90L107 25H70Z'
      : pickup
        ? 'M25 22L35 8H53V22ZM57 8H68V22H57Z'
        : 'M14 24L28 7H36V24ZM40 7H54V24H40Z'
    const top = sedan ? 8 : pickup ? 5 : 1
    const checker = repeat(14, (i) => rect(37 + i * 5, 34 + (i % 2) * 4, 5, 4, ink))
    const sign =
      k === 0
        ? rect(54, 2, 19, 6, ink) + rect(56, 3, 15, 4, lit) + rect(58, 4, 10, 2, rust) + checker
        : k === 7 || k === 2
          ? rect(36, 0, 18, 5, ink) + rect(37, -1, 7, 4, red) + rect(44, -1, 8, 4, chrome)
          : ''
    const side = windows
      ? repeat(3, (i) =>
          group(
            63 + i * 23,
            8,
            rect(0, 0, 20, 16, ink) +
              rect(1, 1, 18, 13, '#2d4c6a') +
              path('M3 2H13L5 12H1V5Z', '#6097ab') +
              rect(2, 1, 15, 1, steel)
          )
        )
      : sedan || pickup
        ? ''
        : rect(63, 6, 66, 25, shade) +
          rect(64, 7, 64, 22, body) +
          type(
            76,
            22,
            [
              '',
              '',
              '',
              '花    市',
              '巡 回 劇 團',
              '',
              '送  货',
              '',
              '',
              '乔 迁',
              '冷  藏',
              '',
              '',
              '',
              '',
              '',
              '北  岸',
            ][k],
            shade,
            10
          )
    const stripe = k === 0 ? '' : rect(7, 34, 124, 4, shade) + rect(8, 33, 123, 1, lit)
    const cap = sedan
      ? rect(45, 9, 45, 1, lit)
      : pickup
        ? rect(34, 6, 36, 1, lit)
        : rect(59, 2, 74, 2, ice) + rect(27, 5, 31, 2, lit) + rect(57, 5, 2, 38, shade)
    return (
      rect(9, 43, 123, 9, jet) +
      path(design, body, jet, 3) +
      path(design, body) +
      cap +
      rect(6, 40, 124, 8, shade) +
      stripe +
      side +
      path(glass, '#2e566f', ink, 2) +
      path(
        sedan
          ? 'M45 12H61L50 23H36ZM80 12H89L77 23H71V20Z'
          : pickup
            ? 'M36 9H51L40 20H29Z'
            : 'M29 8H35V12L25 22H18ZM41 8H50L41 17Z',
        '#89b8c0'
      ) +
      rect(38, 26, 2, 14, shade) +
      rect(50, 28, 6, 2, jet) +
      rect(30, 21, 10, 6, ink) +
      rect(31, 21, 7, 3, chrome) +
      rect(7, 28, 17, 2, lit) +
      rect(5, 31, 7, 5, ice) +
      rect(4, 34, 6, 2, lit) +
      rect(1, 42, 14, 6, ink) +
      rect(2, 42, 12, 2, chrome) +
      rect(121, 42, 16, 6, ink) +
      rect(123, 42, 13, 2, steel) +
      rect(130, 29, 5, 11, '#79313b') +
      group(131, 30, rect(0, 0, 4, 6, red) + rect(0, 0, 3, 2, lit), 'tail-light') +
      rect(131, 37, 4, 2, ice) +
      repeat(2, (i) =>
        group(
          29 + 79 * i,
          46,
          path('M-17 2V-6L-9 -14H9L17 -6V2Z', ink) + rect(-9, -15, 18, 1, lit) + wheel(0, 2),
          'axle-' + i
        )
      ) +
      sign +
      rect(47, 46, 39, 1, chrome) +
      rect(64, 39, 10, 1, lit) +
      rect(66, top + 2, 5, 1, ice)
    )
  }
  const car = (k, extra = '') => svg(140, 66, group(1, 3, truck(k)) + extra)
  const touched = (u, i) => (u.examined.at(-1) === i ? 'probe-hit' : '')
  const mat = (parts) =>
    svg(212, 110, rect(0, 0, 212, 110, ink) + repeat(21, (i) => rect(i * 11, 0, 1, 110, '#233750')) + parts)
  function lamps(q, u) {
    const [body, shade] = paintwork[q.skin]
    const sedan = q.skin === 5,
      pickup = q.skin === 7
    const outline = sedan
      ? 'M19 89V54L25 49H31L49 18H163L181 49H187L193 54V89Z'
      : pickup
        ? 'M19 89V45H35L39 15H173L177 45H193V89Z'
        : 'M19 89V9H193V89Z'
    const glass =
      sedan || pickup
        ? path(sedan ? 'M41 48L53 23H159L171 48Z' : 'M42 45V20H170V45Z', '#335673', jet, 3) +
          path('M55 25H85L67 43H47ZM91 25H101L83 43H73Z', '#608b9d') +
          (pickup
            ? rect(102, 21, 4, 23, ink) +
              rect(88, 10, 36, 6, jet) +
              rect(90, 11, 16, 4, red) +
              rect(106, 11, 16, 4, ice)
            : repeat(4, (i) => rect(55, 27 + i * 5, 102, 1, '#95a9ad80')) + rect(93, 44, 26, 3, red))
        : rect(26, 16, 160, 35, shade) +
          rect(29, 19, 154, 29, body) +
          type(78, 38, q.skin === 4 ? '巡 回 劇 團' : '家 電 速 送', shade, 12) +
          repeat(2, (i) => rect(23 + i * 158, 22, 8, 4, steel) + rect(23 + i * 158, 39, 8, 4, steel))
    const lights = repeat(2, (i) => {
      const live = u.examined.includes(i) && q.fault !== i
      return group(
        i ? 182 : 30,
        66,
        rect(-11, -10, 22, 22, jet) +
          rect(-9, -8, 18, 14, '#722b3c') +
          rect(-8, -7, 16, 11, live ? red : '#482635') +
          rect(-8, 6, 16, 4, gold) +
          (live ? dot(0, 0, 20, '#ff863556') + dot(0, 0, 12, '#ff5139c7') + rect(-5, -4, 10, 7, lit) : '') +
          (u.examined.includes(i)
            ? group(
                0,
                0,
                line(i ? 'M4 -1L15 -20V-33' : 'M-4 -1L-15 -20V-33', i ? red : chrome, 2) +
                  rect(i ? 11 : -19, -32, 8, 16, ink) +
                  rect(i ? 12 : -18, -31, 6, 13, i ? red : steel),
                touched(u, i)
              )
            : '')
      )
    })
    return mat(
      rect(15, 96, 182, 7, jet) +
        repeat(2, (i) => rect(26 + i * 141, 80, 19, 21, jet)) +
        path(outline, body, jet, 4) +
        glass +
        rect(23, 51, 166, 3, lit) +
        rect(43, 55, 126, 25, shade) +
        rect(45, 55, 122, 22, body) +
        rect(96, 57, 20, 4, ink) +
        rect(88, 64, 36, 10, jet) +
        type(93, 72, '泽 ' + (6032 + q.skin * 17), lit, 6) +
        rect(19, 80, 174, 11, shade) +
        rect(16, 85, 180, 7, jet) +
        rect(17, 85, 178, 3, chrome) +
        lights
    )
  }
  function inspect(q, u) {
    if (q.id === 'lamp') return lamps(q, u)
    if (q.id === 'latch') return tailgate('probe', { q, u })
    const marks = u.examined
      .map((i) => {
        const bad = i === q.fault
        const trace =
          q.id === 'wheel'
            ? group(
                i ? 109 : 30,
                51,
                line('M0 1V-20L10 -30', jet, 3) +
                  dot(10, -30, 9, ink) +
                  dot(10, -30, 7, ice) +
                  line(bad ? 'M10 -30L15 -33' : 'M10 -30L5 -33', bad ? red : edge, 2) +
                  dot(10, -30, 2, jet) +
                  dot(0, 0, 3, gold)
              )
            : group(
                i ? 119 : 19,
                27,
                rect(-15, -7, 30, 17, '#0d203bb5') +
                  repeat(5, (j) =>
                    group(-10 + j * 5, 0, line(bad ? 'M0 -6V-3Q6 0 0 4V8' : 'M0 -6V8', j === 2 ? lit : ice, 2))
                  )
              )
        return group(0, 0, trace, touched(u, i))
      })
      .join('')
    return car(q.skin, marks)
  }
  function sample(q, u, i) {
    const tested = u.examined.includes(i)
    const bad = i === q.fault
    const lamp = bad ? '#ff785a' : gum
    const image = {
      wheel:
        line('M4 19H59', edge) +
        line(
          bad
            ? 'M4 19H9L14 5L19 29L23 19H32L37 5L42 29L46 19H59'
            : 'M4 19L14 18L19 20L23 19H32L37 18L42 20L46 19H59',
          lamp,
          2
        ),
      lamp: type(9, 24, bad ? '0.0 V' : '12 V', lamp, 16),
      latch:
        rect(8, 4, 48, 10, edge) +
        rect(8, 24, 48, 7, edge) +
        rect(23, 7, 17, 19, steel) +
        group(bad ? 39 : 16, 14, rect(0, 0, bad ? 20 : 30, 7, lit) + rect(2, 2, 16, 2, rust), 'strip'),
      panel: repeat(5, (j) => group(8 + j * 11, 0, line(bad ? 'M0 4V9Q12 20 0 26V31' : 'M0 4V31', lamp, 3))),
    }
    return svg(
      64,
      36,
      rect(0, 0, 64, 36, jet) +
        repeat(7, (n) => rect(3 + 9 * n, 2, 1, 32, '#1e3140')) +
        (tested ? group(0, 0, image[q.id], touched(u, i)) : line('M18 18H27M35 18H44', steel, 2))
    )
  }
  function tester(id) {
    const tools = {
      wheel:
        rect(14, 8, 3, 22, steel) + dot(15, 12, 11, jet) + dot(15, 12, 8, lit) + line('M15 12L10 8', rust, 2),
      lamp: repeat(2, (i) =>
        group(
          i ? 21 : 9,
          4,
          rect(-1, -2, 2, 25, chrome) + rect(-4, 6, 8, 18, i ? red : jet) + rect(-5, 7, 10, 3, steel)
        )
      ),
      latch: rect(4, 6, 22, 17, ice) + repeat(3, (i) => rect(6, 9 + i * 4, 15, 2, rust)),
      panel: rect(2, 4, 26, 21, ink) + repeat(4, (i) => rect(5 + 6 * i, 6, 3, 17, lit)),
    }
    return svg(30, 30, tools[id])
  }
  function skyline(late, snow) {
    const roofs = repeat(8, (i) =>
      group(
        i * 20,
        42 + ((i * 7) % 14),
        rect(0, 0, 17, 41, '#6884a6') +
          path('M-2 0L17 -7V1Z', '#516b91') +
          repeat(4, (j) => rect(j * 4 + 1, 4, 2, 7, (i + j) % 3 ? '#b2cdd7' : lit))
      )
    )
    const stacks = repeat(3, (i) =>
      group(
        19 + i * 39,
        19 + ((i * 13) % 18),
        rect(-3, 0, 8, 43, '#695b72') +
          rect(0, 0, 5, 43, '#996356') +
          repeat(3, (j) => rect(-3, j * 13, 8, 5, '#f1dbb9')) +
          rect(-4, -1, 10, 2, '#664851') +
          group(
            0,
            -2,
            repeat(6, (j) => dot(4 * j, -j * 2, 2 + j, '#fff6d7a8')),
            'smoke'
          )
      )
    )
    return (
      rect(0, 0, 160, 99, paint('sky')) +
      dot(49, 34, 36, paint('halo')) +
      dot(49, 34, 13, late ? '#ffb064' : '#ffefcb') +
      stacks +
      roofs +
      path('M0 76H164V95H0Z', '#b4d9e6') +
      rect(0, 73, 158, 4, '#39546d') +
      rect(0, 72, 158, 2, ice) +
      repeat(11, (i) => rect(i * 14, 66, 2, 27, '#324964')) +
      rect(0, 67, 150, 2, ink) +
      repeat(32, (i) => rect((i * 73) % 158, 79 + ((i * 11) % 16), 3 + (i % 12), 1, i % 3 ? '#88afca' : ice)) +
      (snow
        ? group(
            0,
            -28,
            repeat(49, (i) => rect((i * 53) % 166, (i * 47) % 120, 1 + (i % 2), 1, ice)),
            'snow'
          )
        : '')
    )
  }
  const hazard = (x, y, count) =>
    group(
      x,
      y,
      rect(0, 0, count * 10 + 4, 6, ink) + repeat(count, (i) => group(10 * i, 0, path('M0 6L4 0H9L5 6Z', gold)))
    )
  function bay(late, snow) {
    return (
      '<defs>' +
      gradient('sky', late ? ['#343d77', '#fb8474', '#ffdc85'] : ['#568abd', '#8ad9e5', '#ffe0af']) +
      gradient('wall', ['#142638', '#305168', '#29415a']) +
      gradient('light', ['#d8fbe542', '#aefef400']) +
      gradient('floor', ['#537484', '#2c425d', '#172538']) +
      gradient('halo', ['#fff6ac8a', '#ffd47300'], true) +
      gradient('lamp', ['#77fff346', '#71dffc00'], true) +
      '</defs>' +
      skyline(late, snow) +
      rect(120, 0, 320, 94, paint('wall')) +
      repeat(
        9,
        (i) =>
          rect(120, i * 11, 322, 1, '#0d1a2944') +
          repeat(12, (j) => rect(124 + j * 28 + (i % 2) * 14, i * 11, 1, 11, '#12203255'))
      ) +
      rect(123, 78, 317, 17, ink) +
      rect(120, 75, 320, 3, red) +
      rect(120, 72, 320, 2, chrome) +
      rect(0, 94, 440, 51, paint('floor')) +
      repeat(12, (i) => line('M' + i * 33 + ' 94l' + (i - 4) * 12 + ' 51', '#1e3048')) +
      repeat(38, (i) =>
        rect((i * 31) % 440, 97 + ((i * 9) % 45), 2 + (i % 18), 1, i % 3 ? '#10203380' : '#9fdbe36b')
      ) +
      path('M0 94H126L94 115H0ZM100 111L131 94H182L156 111Z', '#ffe4ac65') +
      path('M53 139L135 95H138L66 139ZM256 96H259L307 139H292Z', '#e89c45') +
      repeat(2, (i) =>
        group(6 + i * 109, 0, rect(0, 0, 9, 98, jet) + rect(2, 0, 5, 94, edge) + rect(2, 0, 1, 94, chrome))
      ) +
      rect(0, 0, 440, 9, jet) +
      rect(0, 8, 440, 3, edge) +
      rect(0, 11, 440, 2, jet) +
      rect(0, 14, 440, 3, '#244359') +
      repeat(10, (i) => group(i * 43, 0, line('M0 1L13 9H32L42 1', '#405975', 2))) +
      rect(247, 15, 193, 3, rust) +
      rect(246, 15, 194, 1, gold) +
      group(139, 16, rect(0, 0, 44, 19, jet) + rect(1, 1, 42, 17, '#27576a') + type(7, 14, 'B - 01', ice, 10)) +
      repeat(2, (i) =>
        group(
          19 + i * 174,
          14,
          path('M4 3H79L108 99H-29Z', paint('light')) +
            rect(0, 0, 84, 4, ink) +
            rect(4, 3, 76, 3, ice) +
            rect(4, 6, 76, 1, gum)
        )
      ) +
      group(
        390,
        0,
        rect(0, 0, 3, 23, jet) +
          dot(1, 31, 47, paint('halo')) +
          path('M-8 23H10L18 31H-16Z', jet) +
          rect(-15, 31, 32, 2, gold) +
          rect(-12, 32, 26, 2, lit)
      )
    )
  }
  function wrench() {
    return (
      path('M-3 16L-2 -5L-6 -9V-14L-3 -17V-11H2V-17L6 -14V-9L2 -5L3 16L0 19Z', steel, ink) +
      rect(-2, -6, 1, 21, ice) +
      rect(1, -5, 1, 19, edge) +
      dot(0, 15, 2, ink) +
      rect(3, -13, 1, 4, chrome)
    )
  }
  function wallTools() {
    return (
      group(
        277,
        23,
        rect(0, 0, 159, 48, ink) +
          rect(2, 2, 155, 44, '#5d433a') +
          repeat(5, (i) => repeat(17, (j) => rect(6 + 9 * j, 5 + i * 9, 2, 2, '#362b31'))) +
          repeat(4, (i) => group(11 + 13 * i, 21 + (i % 2) * 3, wrench())) +
          repeat(4, (i) =>
            group(
              i * 10 + 70,
              4,
              rect(-1, 4, 3, 30, steel) +
                rect(-3, 5, 7, 17, [gold, red, gum, chrome][i]) +
                rect(-2, 7, 2, 12, '#ffffff70')
            )
          ) +
          group(
            133,
            24,
            dot(0, 0, 19, ink) +
              dot(0, 0, 17, steel) +
              dot(0, 0, 14, ink) +
              group(
                0,
                0,
                repeat(4, (i) => turn(i * 90, path('M0 0Q-10 -10 -3 -12L4 -10L3 -3Z', '#79b5bc'))),
                'fan'
              ) +
              dot(0, 0, 3, gold) +
              line('M-16 0H16M0 -16V16M-11 -11L11 11M11 -11L-11 11', jet)
          )
      ) +
      group(
        277,
        75,
        rect(0, 0, 161, 26, jet) +
          rect(0, 0, 161, 3, steel) +
          repeat(10, (i) =>
            group(3 + i * 16, 4, rect(0, 0, 14, 14, '#365c6c') + rect(3, 2, 8, 2, chrome) + rect(3, 5, 8, 1, jet))
          )
      ) +
      group(
        106,
        35,
        rect(-5, -4, 10, 55, ink) +
          rect(-4, -3, 8, 54, red) +
          rect(-3, -2, 2, 53, '#ff9b54') +
          rect(-6, 5, 12, 19, ink) +
          dot(0, 10, 3, gum) +
          dot(0, 18, 3, red) +
          line('M-3 17Q-22 50 -1 59V65', jet, 2)
      )
    )
  }
  function compressor() {
    return group(
      51,
      99,
      rect(-36, 11, 76, 4, '#10203399') +
        repeat(2, (i) => group(-22 + i * 42, 9, dot(0, 0, 7, jet) + dot(0, 0, 3, steel))) +
        line('M-27 -10L-37 -29H-45', ink, 3) +
        line('M19 -16C70 -31 14 32 50 11Q58 8 59 14', rust, 3) +
        rect(-32, -11, 63, 18, jet) +
        rect(-28, -15, 54, 26, jet) +
        rect(-30, -9, 60, 14, '#d34332') +
        rect(-25, -13, 51, 21, '#e05d3b') +
        rect(-20, -11, 39, 2, '#ffb060') +
        rect(-24, 4, 48, 3, '#973033') +
        type(-15, 1, 'AIR', lit, 10) +
        rect(-9, -20, 29, 7, jet) +
        group(
          -3,
          -25,
          rect(-10, -6, 22, 12, ink) +
            repeat(5, (i) => rect(-8 + i * 4, -4, 2, 9, steel)) +
            rect(-7, -9, 16, 3, jet),
          'pump'
        ) +
        group(
          -23,
          -23,
          dot(0, 0, 10, ink) +
            dot(0, 0, 8, chrome) +
            dot(0, 0, 6, lit) +
            group(0, 0, line('M0 1L4 -5', red, 2), 'needle') +
            dot(0, 0, 2, ink)
        ) +
        group(
          21,
          -23,
          dot(0, 0, 11, jet) +
            dot(0, 0, 9, steel) +
            dot(0, 0, 8, ink) +
            repeat(3, (i) => turn(i * 120, rect(-1, 0, 2, 8, steel))) +
            dot(0, 0, 3, gold),
          'belt'
        )
    )
  }
  function mine(s) {
    if (Garage.model(s) === 'none' || Parking.impounded(s)) return ''
    const card = Motorpool.card(s, Motorpool.current(s))
    const body = card ? Motorpool.art(card) : Motorpool.legacy(s)
    return body.replace('<svg ', '<svg width="143" height="66" ')
  }
  function lift(s, k) {
    return (
      rect(103, 121, 184, 6, '#081526b2') +
      rect(121, 110, 143, 12, '#0815269c') +
      repeat(2, (i) =>
        group(
          128 + i * 132,
          19,
          rect(-7, 0, 16, 96, ink) +
            rect(-5, 2, 12, 92, '#2e728e') +
            rect(-4, 2, 2, 90, '#90cfd9') +
            rect(2, 4, 3, 84, jet) +
            rect(-9, 92, 20, 6, ink) +
            rect(-10, 91, 21, 3, steel) +
            repeat(8, (j) => rect(-2, j * 9 + 6, 2, 3, jet))
        )
      ) +
      group(
        195,
        109,
        rect(-23, -26, 46, 30, jet) +
          rect(-18, -26, 33, 28, steel) +
          rect(-11, -26, 7, 27, chrome) +
          rect(-2, -22, 10, 20, edge) +
          rect(-30, 1, 60, 8, ink) +
          rect(-27, 1, 54, 3, rust)
      ) +
      group(
        125,
        26,
        rect(-9, 61, 158, 7, jet) +
          rect(-9, 60, 158, 4, gold) +
          hazard(-9, 64, 15) +
          group(-1, -1, k === 16 ? mine(s) : truck(k), 'drive') +
          rect(-8, 60, 161, 1, lit) +
          repeat(2, (i) => rect(5 + i * 125, 59, 7, 3, ink)),
        'hoist'
      )
    )
  }
  function mechanic() {
    const hair = '#342638',
      skin = '#f7b485',
      shade = '#cd7262',
      blue = '#2c7078',
      sky = '#5db5b3'
    const face =
      path('M-25 -3V-14L-15 -24H14L24 -14L26 5L22 20L9 26H-12L-23 19Z', jet) +
      path('M-22 -10L-9 -18H13L22 -9V14L14 22H-11L-20 15Z', skin) +
      path('M-20 11L-12 17L1 20L16 16L22 12L16 21L9 24H-10L-20 16Z', shade) +
      path(
        'M-26 7L-30 -11L-21 -24L-9 -28H11L24 -22L29 -11V6L24 15L19 7L16 -6L5 -11L9 -5L-5 -8L-11 -13L-14 -5H-21L-22 8Z',
        hair,
        jet
      ) +
      dot(24, 8, 5, shade) +
      rect(21, 6, 4, 4, skin) +
      rect(24, 10, 2, 3, gold) +
      path('M-28 -14L-24 -23L-15 -29H9L21 -25L27 -17L26 -7L18 -10H-18Z', red, ink, 2) +
      path('M-23 -20L-14 -27H3L8 -24H-7L-18 -18Z', '#ffaf55') +
      path('M-36 -12L-31 -16L8 -16L19 -11H-14L-24 -8H-36Z', '#b93839', ink) +
      rect(-31, -13, 32, 2, gold) +
      group(
        0,
        -20,
        rect(-17, -3, 36, 5, ink) +
          repeat(2, (i) =>
            group(
              -10 + 16 * i,
              0,
              rect(-7, -5, 14, 10, jet) +
                rect(-6, -4, 12, 8, edge) +
                path('M-4 3L1 -3H5L0 3Z', gum) +
                rect(-5, -3, 6, 1, ice)
            )
          )
      ) +
      repeat(2, (i) =>
        group(
          -14 + i * 20,
          4,
          path('M-5 -5L-4 -7H4L6 -5Z', hair) +
            group(
              0,
              0,
              rect(-2, -2, 5, 7, hair) + rect(-2, -1, 2, 2, ice) + rect(-2, 4, 4, 1, '#a05543'),
              'eyes'
            ) +
            rect(-4, 7, 8, 2, '#ee8867')
        )
      ) +
      path('M-7 9L-5 7H-3L-4 10Z', shade) +
      path('M-7 13H0L3 11L1 15H-5Z', hair) +
      rect(-17, 12, 3, 1, '#844037') +
      group(
        27,
        9,
        repeat(4, (i) => group((i % 2) * 3, i * 7, path('M-4 -4H3L6 2L1 7H-4L-7 1Z', hair, ink))) +
          rect(-2, 25, 7, 3, red),
        'braid'
      )
    const body =
      path('M-30 71V39L-23 28L-9 20H12L26 29L33 46L26 66H18V71Z', jet) +
      path('M-27 70V40L-20 29L-8 25H9L23 31L30 47L25 62H18V70Z', blue) +
      path('M-15 25L-3 44L10 24L1 26Z', ink) +
      path('M-19 28L-3 44L-15 39L-12 36L-20 34ZM12 26L-1 44L10 40L9 37L17 33Z', sky) +
      rect(-2, 43, 2, 23, ink) +
      rect(0, 43, 1, 20, steel) +
      rect(4, 44, 14, 8, ink) +
      rect(5, 45, 12, 5, lit) +
      rect(7, 46, 2, 3, red) +
      rect(10, 46, 5, 1, edge) +
      rect(-24, 59, 48, 8, ink) +
      rect(-8, 59, 11, 6, chrome) +
      rect(-6, 61, 7, 2, ink) +
      path('M22 36L31 48L27 59L15 63L7 58L20 53L17 48Z', blue, ink, 2) +
      path('M18 51L27 47V54L20 58L13 57Z', sky) +
      rect(8, 54, 11, 8, gold) +
      rect(7, 54, 9, 2, lit)
    const tool = group(
      -29,
      39,
      path('M13 -6L12 14L4 18H-7L-13 8L-10 -2L0 0L4 5L6 -2Z', blue, ink, 2) +
        path('M-9 8H4L7 14H-6Z', sky) +
        group(-6, -9, turn(-21, wrench())) +
        rect(-13, -7, 14, 14, ink) +
        rect(-12, -6, 12, 11, '#d77737') +
        rect(-12, -5, 10, 7, gold) +
        rect(-11, -4, 7, 2, lit) +
        rect(-6, -1, 6, 1, rust) +
        rect(-4, 1, 4, 1, rust),
      'tool'
    )
    return group(321, 69, body + group(0, 0, face, 'head') + tool, 'mechanic')
  }
  function foreground(brass) {
    const can =
      rect(0, 0, 24, 24, ink) +
      rect(2, 2, 20, 20, '#d13238') +
      rect(3, 3, 4, 17, red) +
      rect(1, 1, 22, 2, '#ff8553') +
      rect(2, 4, 20, 2, '#982d33') +
      line('M2 5L4 14H20L22 5', steel) +
      rect(8, 13, 8, 3, jet)
    const chess =
      path('M0 15L9 0H58L67 15Z', '#c88046', ink, 2) +
      repeat(6, (i) => line('M' + (4 + 11 * i) + ' 13L' + (10 + 9 * i) + ' 2', '#784233')) +
      repeat(4, (i) => rect(10 - i * 2, i * 3 + 3, 47 + i * 4, 1, '#784233')) +
      repeat(7, (i) =>
        group(
          11 + 7 * i,
          (i * 13) % 11,
          dot(0, 0, 4, ink) + dot(0, -1, 3, lit) + dot(0, -2, 1, i % 2 ? red : ink)
        )
      ) +
      group(
        33,
        11,
        dot(0, 0, 5, jet) +
          dot(0, -1, 4, brass ? gold : chrome) +
          (brass ? type(-3, 0, '馬', ink, 6) : rect(-3, -2, 6, 2, red)),
        'piece'
      )
    return (
      group(97, 111, rect(-3, 23, 30, 3, '#081627ab') + group(0, 0, can, 'bucket')) +
      group(
        0,
        129,
        rect(0, 1, 80, 18, jet) +
          rect(0, 0, 81, 4, edge) +
          repeat(4, (i) =>
            group(
              4 + i * 18,
              -12,
              rect(0, 0, 12, 11, ink) + rect(2, -3, 8, 4, steel) + rect(1, 1, 10, 8, [rust, steel, gold, red][i])
            )
          )
      ) +
      group(
        250,
        121,
        rect(0, 0, 191, 22, jet) +
          rect(2, 5, 188, 16, '#7d3530') +
          rect(1, 1, 190, 3, gold) +
          repeat(3, (i) =>
            group(
              8 + 61 * i,
              7,
              rect(0, 0, 55, 12, '#d1533a') + rect(2, 1, 51, 3, ink) + rect(4, 1, 47, 2, steel)
            )
          ) +
          group(114, -11, chess) +
          group(3, 0, turn(90, wrench())) +
          group(
            97,
            -13,
            rect(9, 2, 6, 7, ink) +
              rect(10, 3, 4, 4, steel) +
              rect(0, 0, 11, 12, chrome) +
              rect(1, 1, 9, 2, ink) +
              rect(1, 5, 9, 2, red) +
              group(6, 0, line('M0 -1L-2 -5L1 -8L0 -11', '#f8fff588'), 'steam')
          )
      )
    )
  }
  function room(s, k, brass) {
    const late = W.minute(s) > 16 * 60 || W.minute(s) < 8 * 60
    return svg(
      440,
      144,
      bay(late, /雪|雨/.test(W.forecast(s).sky)) +
        (s.loc === 6 ? dock() : '') +
        wallTools() +
        compressor() +
        lift(s, k) +
        (s.loc === 6 || (s.workshopShift?.id === 'owner' && W.minute(s) < 480)
          ? fitter()
          : W.minute(s) >= 8 * 60
            ? mechanic()
            : group(
                316,
                91,
                rect(-5, -23, 8, 55, ink) +
                  rect(-30, -26, 58, 34, ink) +
                  rect(-29, -25, 56, 32, gold) +
                  type(-24, -13, '老周八点到', ink, 10) +
                  type(-22, 0, '先上架', ink, 10)
              )) +
        foreground(brass)
    )
  }
  function dock() {
    return (
      rect(0, 14, 115, 80, '#87b5c4') +
      dot(27, 37, 18, paint('halo')) +
      dot(27, 37, 11, lit) +
      rect(0, 67, 115, 27, '#31648b') +
      repeat(20, (i) => rect((i * 17) % 108, 68 + ((i * 5) % 24), 3 + (i % 8), 1, i % 2 ? chrome : steel)) +
      group(
        11,
        59,
        path('M0 0H89L79 12H11Z', ink) +
          rect(10, -13, 23, 13, ice) +
          rect(14, -9, 16, 3, edge) +
          rect(20, -20, 5, 7, red) +
          repeat(3, (i) => rect(36 + i * 15, -9, 14, 9, [gold, rust, edge][i])),
        'boat'
      ) +
      line('M65 68L78 30L92 68M45 23H104M61 23L75 16L90 23', rust, 4) +
      line('M65 68L78 30L92 68M45 22H104', gold, 2) +
      group(48, 23, line('M0 0V17L-2 19H2V16', ink, 1), 'cable') +
      rect(0, 81, 115, 3, jet) +
      repeat(6, (i) => rect(7 + i * 20, 76, 3, 18, ink)) +
      group(139, 16, rect(0, 0, 46, 19, ink) + type(4, 13, '坞修 06', gum, 10))
    )
  }
  function fitter() {
    return group(
      322,
      74,
      path('M-32 55V29L-20 15H15L31 27V54Z', ink) +
        path('M-29 54V31L-18 17H14L28 28V54Z', '#45628c') +
        rect(-23, 35, 45, 4, gold) +
        rect(-23, 39, 45, 2, lit) +
        rect(-3, 26, 3, 25, ink) +
        group(
          0,
          0,
          path('M-23 -23H18L23 -8V11L13 24H-11L-22 15Z', ink) +
            path('M-20 -18H17V10L7 18H-12L-19 9Z', '#e29969') +
            rect(-23, -8, 43, 12, jet) +
            rect(-20, -6, 14, 8, '#49888c') +
            rect(-2, -6, 14, 8, '#49888c') +
            path('M-17 1L-11 -5H-8L-14 1ZM2 1L8 -5H11L5 1Z', gum) +
            path('M-18 14L-10 11H1L9 13L16 7L15 17L7 23H-10Z', '#49323b') +
            rect(-8, 14, 8, 2, chrome) +
            path('M-28 -10L-21 -26L-10 -30H9L20 -24L24 -9Z', gold, ink, 2) +
            rect(-33, -13, 58, 5, rust) +
            rect(-33, -14, 58, 2, lit) +
            rect(-8, -29, 7, 15, lit) +
            rect(-11, -24, 12, 7, ink) +
            rect(-9, -23, 8, 5, gum),
          'head'
        ) +
        group(-31, 41, turn(-30, wrench()) + rect(-6, -3, 16, 10, chrome) + rect(-4, 3, 15, 5, steel), 'tool'),
      'mechanic'
    )
  }
  function handTool(grease, dock) {
    const cuff = dock ? '#4c6896' : '#298798'
    const glove = dock ? chrome : gold
    const tool = grease
      ? rect(-2, 0, 4, 12, chrome) +
        rect(-6, 11, 12, 24, ink) +
        rect(-5, 12, 10, 22, ice) +
        rect(-5, 18, 10, 6, red) +
        path('M-1 0L-3 -4H1L3 0Z', ice)
      : group(0, 14, wrench())
    return group(
      0,
      0,
      tool +
        path('M-8 31V21L-3 20L-1 16H8L12 23L8 33Z', glove, ink, 2) +
        repeat(3, (i) => rect(-6, 22 + i * 3, 8, 1, dock ? edge : rust)) +
        path('M-6 31H10L20 52H-8Z', cuff, ink, 2) +
        rect(-6, 34, 17, 3, lit),
      grease ? 'oiler' : 'spanner'
    )
  }
  function road(s) {
    const night = W.minute(s) < 7 * 60 || W.minute(s) >= 17 * 60
    const wet = /雪|雨/.test(W.forecast(s).sky)
    const houses = repeat(16, (i) => {
      const y = 5 + (((s.loc + 3) * (i + 7) * 7) % 36)
      return group(
        i * 29,
        y,
        rect(0, 0, 27, 64, night ? '#1c344a' : '#54738e') +
          rect(0, 0, 27, 2, wet ? ice : edge) +
          repeat(4, (j) =>
            repeat(3, (k) => rect(3 + k * 8, 5 + j * 10, 5, 6, (s.loc + i + j + k) % 4 ? edge : lit))
          )
      )
    })
    const cones = repeat(3, (i) =>
      group(
        [27, 118, 397][i],
        117 + (i % 2) * 4,
        path('M-10 0L-2 -25H2L10 0Z', red, ink, 2) + path('M-6 -8L-4 -14H4L6 -8Z', lit) + rect(-13, 0, 26, 4, jet)
      )
    )
    const service = group(
      259,
      36,
      truck(7) +
        rect(76, 11, 55, 21, jet) +
        rect(77, 12, 53, 19, '#da733b') +
        type(82, 26, '流动检修', lit, 11) +
        group(43, -3, dot(0, 0, 15, '#ffdb6360') + rect(-5, -3, 10, 4, lit), 'beacon'),
      'service-truck'
    )
    const streetlight = group(
      164,
      0,
      rect(0, 11, 4, 58, ink) +
        rect(-27, 9, 31, 3, ink) +
        rect(-27, 12, 17, 3, lit) +
        path('M-26 15H-11L45 111H-82Z', '#ffe1a028')
    )
    return svg(
      440,
      130,
      rect(0, 0, 440, 130, night ? '#18253c' : '#94c4d6') +
        dot(115, 20, 14, night ? ice : lit) +
        houses +
        rect(0, 55, 440, 16, ink) +
        repeat(26, (i) => rect(i * 18, 57, 2, 19, steel)) +
        rect(0, 59, 440, 3, wet ? ice : chrome) +
        rect(0, 70, 440, 60, '#34475e') +
        repeat(68, (i) =>
          rect((i * 127) % 440, 72 + ((i * 17) % 56), 8 + (i % 13), 1, i % 3 ? '#273448' : '#42576a')
        ) +
        rect(0, 102, 440, 2, gold) +
        rect(0, 106, 440, 1, gold) +
        repeat(8, (i) => rect(i * 64, 120, 37, 4, steel)) +
        rect(36, 92, 370, 7, '#101a2eaa') +
        streetlight +
        group(33, 34, mine(s)) +
        service +
        group(-104, 2, fitter()) +
        group(
          160,
          118,
          rect(-29, 0, 58, 9, ink) +
            rect(-8, 1, 16, 7, steel) +
            rect(-5, 3, 10, 3, jet) +
            rect(14, -14, 13, 9, ink) +
            rect(15, -13, 11, 4, lit)
        ) +
        group(
          281,
          97,
          rect(-4, 0, 47, 23, jet) +
            rect(-2, 2, 43, 18, red) +
            rect(-2, 8, 43, 2, ink) +
            rect(12, 5, 12, 8, steel) +
            line('M7 1V-5H28V1', ink, 3)
        ) +
        cones +
        (wet
          ? group(
              0,
              -10,
              repeat(83, (i) => rect((i * 47) % 440, (i * 53) % 130, 2, 2, '#f0fcff9e')),
              'snow'
            )
          : '')
    )
  }
  function tyre(open, fixed) {
    const hub = group(
      59,
      53,
      dot(0, 0, 45, jet) +
        repeat(32, (i) => turn(i * 11.25, rect(-3, -47, 6, 13, '#24354b'))) +
        dot(0, 0, 37, ink) +
        dot(0, 0, 34, chrome) +
        dot(0, 0, 30, edge) +
        repeat(6, (i) => turn(i * 60, rect(-4, -28, 8, 25, steel) + dot(0, -16, 3, ink))) +
        dot(0, 0, 10, jet) +
        dot(0, 0, 8, steel) +
        group(27, 0, rect(-2, -4, 11, 8, jet) + rect(4, -2, 11, 4, fixed ? gold : rust), 'valve')
    )
    const air = group(
      151,
      38,
      dot(0, 0, 30, jet) +
        dot(0, 0, 27, chrome) +
        dot(0, 0, 24, lit) +
        repeat(11, (i) => turn(-120 + i * 24, rect(-1, -23, 2, i % 2 ? 4 : 6, edge))) +
        group(0, 0, turn(fixed ? 54 : -16, path('M-2 5L0 -19L2 5Z', rust)) + dot(0, 0, 4, ink), 'air-meter') +
        rect(-30, 32, 68, 20, jet) +
        type(-25, 46, (fixed ? '230' : '156') + ' kPa', fixed ? gum : gold, 13)
    )
    return (
      hub +
      (!fixed ? path('M22 92H96L102 100H16Z', jet) : '') +
      (open
        ? line('M98 53Q106 86 147 64', jet, 5) +
          air +
          (!fixed
            ? group(
                99,
                44,
                repeat(4, (i) => dot(i * 3, -4 * i, 2 + (i % 2), chrome)),
                'bubbles'
              )
            : '')
        : '') +
      (fixed ? group(100, 53, turn(-60, handTool(false, true)), 'field-hand') : '')
    )
  }
  function rail(open, fixed) {
    const bar = fixed ? 'M19 55H194' : 'M19 55L35 54Q106 19 179 54L194 55'
    return (
      rect(9, 16, 194, 75, '#41647e') +
      repeat(9, (i) => rect(12 + 22 * i, 17, 15, 72, steel) + rect(13 + 22 * i, 17, 2, 72, chrome)) +
      group(
        0,
        0,
        rect(18, 51, 176, 9, jet) +
          line(bar, ink, 12) +
          line(bar, fixed ? chrome : '#cb8a58', 8) +
          repeat(2, (i) =>
            group(28 + 157 * i, 55, dot(0, 0, 7, ink) + dot(0, 0, 5, gold) + line('M-3 0H3M0 -3V3', ink, 2))
          ),
        'bed-rail'
      ) +
      (open
        ? group(
            78,
            21,
            rect(16, 0, 23, 68, '#f2c464') +
              repeat(11, (i) => rect(19, 3 + i * 6, i % 2 ? 5 : 9, 1, ink)) +
              rect(39, 2, 45, 17, jet) +
              type(44, 15, (fixed ? '0' : '6') + ' mm', fixed ? gum : gold, 13),
            'gauge'
          )
        : '') +
      (fixed
        ? group(28, 55, turn(-39, handTool(false, true)), 'field-hand') +
          group(185, 55, turn(38, handTool(false, true)), 'field-end')
        : '')
    )
  }
  function sensor(open, fixed, checked) {
    const color = fixed ? gum : gold
    const wire = repeat(3, (i) => line('M0 ' + (51 + i * 10) + 'H212', [gold, steel, red][i], 6))
    return (
      wire +
      rect(34, 34, 56, 55, jet) +
      rect(36, 37, 52, 49, edge) +
      repeat(6, (i) => rect(47 + i * 6, 40, 4, 43, steel)) +
      repeat(3, (i) => rect(86, 49 + i * 10, fixed || i !== 1 ? 28 : 7, 5, gold)) +
      group(
        fixed ? 91 : 114,
        35,
        rect(0, 0, 59, 54, jet) +
          rect(2, 2, 55, 50, edge) +
          repeat(6, (i) => rect(12 + i * 6, 6, 4, 43, steel)) +
          rect(5, 1, 12, 51, fixed ? '#42b798' : rust) +
          rect(0, 23, 54, 8, ink),
        'plug'
      ) +
      (open
        ? rect(70, 3, 72, 26, jet) +
          type(80, 21, fixed ? (checked ? '0 kg' : '10 kg') : '18 kg', color, 16) +
          dot(132, 15, 4, color)
        : '') +
      (fixed
        ? group(102, 55, turn(-44, handTool(false, true)), 'field-hand') +
          group(
            177,
            84,
            line('M-6 0V-8H6V0', steel, 3) + rect(-18, 0, 36, 19, jet) + type(-14, 13, '10 kg', ice, 10),
            'weight-test'
          )
        : '')
    )
  }
  function field(variant, phase, kit) {
    const checked = phase === 'checked' || phase === 'collect'
    const fixed = checked || phase === 'repaired'
    const measured = kit || fixed || phase === 'quote'
    return mat(
      [tyre, rail, sensor][variant](measured, fixed, checked) +
        group(0, 0, rect(5, 2, 202, 1, gum), 'laser') +
        (checked
          ? group(190, 19, dot(0, 0, 15, jet) + dot(0, 0, 13, gum) + line('M-8 0L-2 6L8 -6', ink, 3), 'ok')
          : '')
    )
  }
  function tailgate(stage, { q, u, dock, wear, bed, owner } = {}) {
    const checked = stage === 'checked' || stage === 'collect'
    const repaired = stage === 'repaired' || stage === 'pushed' || checked
    const align = repaired || q ? 0 : wear >= 4 ? 5 : 2
    const card = owner && Motorpool.card(owner, Motorpool.current(owner))
    const vehicleColor = { thin: '#bda989', long: '#e1ce9f', insulated: '#ccd6dd' }
    const color = q ? paintwork[q.skin][0] : card ? '#' + card.box : vehicleColor[Garage.model(owner)]
    const shade = q ? paintwork[q.skin][1] : card ? '#' + card.stripe : '#6c7275'
    const ajar = stage === 'repaired'
    const doors = repeat(2, (i) =>
      group(
        i ? 0 : -71,
        i ? align : 0,
        rect(0, -40, 71, 78, jet) +
          rect(2, -38, 67, 74, shade) +
          rect(2, -38, 65, 69, color) +
          rect(3, -35, 63, 2, chrome) +
          rect(3, 18, 62, 3, '#3e5e77') +
          repeat(
            4,
            (j) =>
              rect(9 + j * 14, -30, 8, 38, edge) +
              rect(10 + j * 14, -30, 7, 37, shade) +
              rect(11 + j * 14, -30, 7, 1, chrome)
          ) +
          rect(5, 24, 59, 4, lit) +
          repeat(3, (j) => rect(5 + j * 21, 24, 13, 4, red)) +
          repeat(2, (j) =>
            group(
              i ? 57 : -1,
              j * 43 - 26,
              rect(0, 0, 15, 6, ink) +
                rect(1, 1, 13, 4, steel) +
                rect(1, 1, 11, 1, chrome) +
                dot(4, 3, 1, jet) +
                dot(11, 3, 1, jet)
            )
          ),
        i ? 'right-door' : 'left-door'
      )
    )
    const lock = group(
      ajar ? 12 : 0,
      align,
      rect(-17, -3, 34, 21, jet) +
        rect(-16, -2, 32, 19, edge) +
        rect(-15, -1, 30, 2, chrome) +
        group(
          align,
          0,
          rect(-10, 3, 20, 10, ink) + rect(-8, 5, 16, 6, gold) + rect(-5, 7, 10, 2, rust),
          'strike'
        ) +
        rect(-16, 5, 7, 6, ink) +
        rect(-15, 6, 6, 3, chrome) +
        dot(13, 7, 2, ice) +
        (repaired
          ? group(0, 0, path('M-5 11L-2 9H4L6 11V14H-3Z', ice), 'grease')
          : line('M-11 13H8M1 15H10', gold, 2)),
      'lock'
    )
    const tools = ajar
      ? group(68, -23, turn(30, handTool(false, dock)), 'hinge-work') +
        group(13, 7, turn(-42, handTool(false, dock)), 'lock-work') +
        group(0, 10, turn(40, handTool(true, dock)), 'grease-work')
      : ''
    const clips =
      q?.id === 'latch'
        ? repeat(2, (i) =>
            group(
              0,
              i ? 23 : -23,
              rect(-11, -6, 22, 12, jet) +
                rect(-10, -5, 20, 10, steel) +
                rect(-6, -3, 12, 6, ink) +
                (u.examined.includes(i)
                  ? group(
                      i === q.fault ? 10 : -3,
                      -2,
                      rect(0, 0, 29, 5, lit) + rect(3, 2, 20, 1, rust),
                      touched(u, i)
                    )
                  : '')
            )
          )
        : ''
    return mat(
      group(
        106,
        49,
        rect(-87, 41, 174, 9, jet) +
          rect(-80, 40, 160, 4, chrome) +
          rect(-80, -42, 160, 82, jet) +
          repeat(2, (i) =>
            group(
              i ? 72 : -80,
              0,
              rect(0, -38, 8, 74, edge) +
                rect(0, 10, 8, 22, '#7e2e3d') +
                rect(1, 12, 6, 10, red) +
                rect(1, 23, 6, 5, gold) +
                rect(1, 30, 6, 2, ice)
            )
          ) +
          (ajar && bed
            ? rect(0, -14, 14, 27, '#883c3c') + repeat(4, (i) => rect(0, -13 + i * 6, 14, 2, lit))
            : '') +
          doors +
          (clips || lock) +
          tools +
          group(0, 0, path('M-59 -22H53M-61 -21H51', gum), 'laser') +
          (checked
            ? group(
                0,
                0,
                dot(42, -16, 18, ink) + dot(42, -16, 16, gum) + line('M32 -16L40 -9L53 -24', ink, 4),
                'ok'
              )
            : '') +
          rect(-18, 40, 36, 8, ink) +
          type(-13, 47, q ? '泽 ' + (6032 + q.skin * 17) : card ? '北 ' + card.id.slice(1) : '北  2030', lit, 6)
      )
    )
  }
  function balance(u) {
    const scale = 57 / Math.max(5, Workshop.radius(u.x, u.y))
    const ring =
      dot(0, 0, 109, jet) +
      repeat(36, (i) => turn(i * 10, rect(-5, -109, 8, 12, '#27364b'))) +
      dot(0, 0, 99, edge) +
      dot(0, 0, 95, chrome) +
      dot(0, 0, 92, steel) +
      dot(0, 0, 89, ink) +
      repeat(6, (i) => turn(i * 60, path('M53 -10L94 -22V22L53 10Z', edge) + rect(61, -8, 30, 16, steel))) +
      u.weights
        .map((n, i) =>
          turn(
            i * 60,
            repeat(n, (j) =>
              group(
                86,
                26 + j * 6,
                rect(-8, -3, 16, 6, jet) + rect(-7, -2, 13, 4, chrome) + rect(-6, -1, 9, 1, edge)
              )
            )
          )
        )
        .join('') +
      dot(0, 0, 66, chrome) +
      dot(0, 0, 63, '#06232b')
    const grid =
      repeat(Math.max(5, Workshop.radius(u.x, u.y)), (i) => {
        const r = (i + 1) * scale
        return line(
          'M' +
            r +
            ' 0L' +
            r / 2 +
            ' ' +
            r * 0.866 +
            'H' +
            -r / 2 +
            'L' +
            -r +
            ' 0L' +
            -r / 2 +
            ' ' +
            -r * 0.866 +
            'H' +
            r / 2 +
            'Z',
          '#2c5357'
        )
      }) +
      repeat(3, (i) => turn(i * 60, line('M-58 0H58', '#418589'))) +
      rect(-7, -1, 14, 2, lit) +
      rect(-1, -7, 2, 14, lit)
    const orb = group(
      (u.x + u.y / 2) * scale,
      u.y * scale * 0.866,
      dot(0, 0, 6, ice) + dot(0, 0, 5, u.x || u.y ? red : gum) + rect(-2, -3, 3, 2, ice),
      'orb'
    )
    return svg(244, 220, group(122, 110, group(0, 0, ring, 'rim') + grid + orb))
  }
  function wire(mask, on) {
    const tube = repeat(4, (i) =>
      !(mask & (1 << i))
        ? ''
        : turn(
            i * 90,
            rect(-6, -27, 12, 26, jet) +
              rect(-4, -27, 8, 28, on ? gum : '#c17447') +
              rect(-2, -27, 2, 27, on ? ice : lit)
          )
    )
    return svg(
      54,
      54,
      rect(0, 0, 54, 54, ink) +
        rect(2, 2, 50, 50, '#304b61') +
        rect(4, 4, 46, 46, '#46657b') +
        group(
          27,
          27,
          dot(0, 0, 23, '#253f50') +
            dot(0, 0, 20, '#1a3044') +
            tube +
            dot(0, 0, 9, '#233142') +
            dot(0, 0, 7, on ? lit : steel) +
            turn(-45, rect(-4, -1, 8, 2, ink)),
          'rotor'
        )
    )
  }
  function metal(dent, press) {
    const y = dent ? -7 : 0
    return svg(
      54,
      54,
      rect(0, 0, 54, 54, '#5a848f') +
        rect(0, 2, 54, 50, '#80b8ba') +
        (dent
          ? dot(27, 27, 23, '#41647a') +
            dot(27, 28, 22, '#253c55') +
            dot(27, 33, 17, '#466984') +
            rect(17, 46, 20, 2, gum)
          : '') +
        repeat(3, (i) =>
          group(
            0,
            12 + i * 14,
            line('M0 0H6Q27 ' + y * 2 + ' 48 0H54', i === 1 ? ice : '#add8cc', i === 1 ? 3 : 2)
          )
        ) +
        (dent ? group(27, 25, dot(0, 0, 11, ink) + path('M-5 -4H5L0 4Z', gold)) : '') +
        (press
          ? group(
              27,
              27,
              dot(0, 0, 22, ink) +
                dot(0, 0, 19, edge) +
                dot(0, 0, 15, '#142635') +
                rect(-13, -6, 26, 10, jet) +
                rect(-11, -4, 22, 6, gold) +
                rect(-10, -3, 16, 2, lit),
              'sucker'
            )
          : '')
    )
  }
  function latch(u) {
    const [a, b] = u.rails
    return svg(
      194,
      128,
      rect(0, 0, 194, 128, ink) +
        group(
          97,
          64,
          repeat(
            13,
            (i) => rect(-60 + i * 10, -60, 1, 121, '#315065') + rect(-60, -60 + i * 10, 121, 1, '#315065')
          ) +
            repeat(2, (i) =>
              turn(
                i ? 45 : -45,
                rect(-73, -5, 146, 10, jet) + rect(-72, -3, 144, 6, steel) + rect(-72, -1, 144, 2, edge)
              )
            ) +
            rect(-15, -13, 30, 26, ink) +
            rect(-13, -11, 26, 22, gold) +
            rect(-10, -8, 20, 16, jet) +
            group(
              9 * (a - b),
              9 * (a + b),
              rect(-16, -16, 32, 32, 'transparent') +
                rect(-9, -6, 18, 12, jet) +
                rect(-8, -5, 16, 10, chrome) +
                rect(-6, -3, 12, 6, ink) +
                rect(-3, -2, 6, 4, gum),
              'hook'
            ) +
            repeat(2, (i) =>
              group(
                i ? 79 : -79,
                0,
                rect(-10, -46, 20, 92, jet) +
                  repeat(7, (j) => rect(-6, -37 + j * 12, 12, 2, j === 3 ? gold : edge)) +
                  rect(-8, u.rails[i] * 12 - 3, 16, 6, u.loose[i] ? gum : chrome) +
                  rect(-6, u.rails[i] * 12, 12, 1, ink)
              )
            )
        )
    )
  }
  function assembly(q, u) {
    const done = (i) => u.fitted.includes(i)
    const turnIn = (i, x, y, image) => group(x, y, image, 'bolt-' + i)
    const bolt = (i, x, y) =>
      turnIn(
        i,
        x,
        y,
        dot(0, 0, 9, jet) +
          (done(i)
            ? path('M0 -7L6 -4V4L0 7L-6 4V-4Z', gum) + rect(-4, -1, 8, 2, edge)
            : dot(0, 0, 4, steel) + dot(0, 0, 2, jet))
      )
    function mounted() {
      if (q.id === 'wheel') {
        const points = [
          [-14, -14],
          [14, -14],
          [14, 14],
          [-14, 14],
        ]
        return (
          dot(0, 0, 41, jet) +
          dot(0, 0, 37, steel) +
          dot(0, 0, 35, edge) +
          repeat(8, (i) => turn(i * 45, rect(-4, -35, 8, 12, chrome))) +
          dot(0, 0, 12, ink) +
          dot(0, 0, 7, steel) +
          (u.fitted.length ? line('M' + u.fitted.map((i) => points[i].join(' ')).join('L'), gold, 2) : '') +
          points.map(([x, y], i) => bolt(i, x, y)).join('')
        )
      }
      if (q.id === 'lamp')
        return (
          dot(0, -6, 31, ink) +
          dot(0, -6, 26, '#732739') +
          dot(0, -6, 22, done(1) && u.lit ? lit : '#ae3b34') +
          repeat(6, (i) => rect(-17, i * 5 - 20, 34, 2, '#ffb847a1')) +
          repeat(2, (i) =>
            turnIn(
              i,
              i ? 15 : -15,
              done(i) ? 14 : 28,
              line('M-4 10V35M4 10V35', i ? red : steel, 4) +
                rect(-12, -6, 24, 21, jet) +
                rect(-10, -4, 20, 16, done(i) ? gum : gold) +
                repeat(3, (j) => rect(-6 + j * 5, -3, 3, 9, ink))
            )
          )
        )
      if (q.id === 'latch')
        return (
          rect(-42, -26, 84, 52, jet) +
          rect(-39, -23, 78, 46, steel) +
          rect(-19, -18, 38, 36, ink) +
          rect(-15, -14, 30, 28, edge) +
          rect(-11, -8, 22, 16, gold) +
          rect(-8, -5, 16, 10, jet) +
          repeat(2, (i) => bolt(i, i ? 29 : -29, 0))
        )
      return (
        rect(-40, -31, 80, 62, ink) +
        rect(-38, -29, 76, 58, '#56829b') +
        repeat(4, (i) => rect(-38, -24 + i * 15, 76, 5, done(1) ? ice : steel)) +
        (done(0) ? '' : path('M-38 -29H38V10L15 29H-38Z', '#b7dee6b0') + path('M15 29V10H38Z', ice)) +
        turnIn(
          1,
          done(1) ? 15 : -20,
          8,
          dot(0, 0, 19, jet) +
            dot(0, 0, 17, lit) +
            dot(0, 0, 12, rust) +
            dot(0, 0, 9, ink) +
            rect(-3, 0, 6, 37, steel)
        )
      )
    }
    const dial = group(
      124,
      45,
      dot(0, 0, 31, jet) +
        dot(0, 0, 29, edge) +
        dot(0, 0, 27, ink) +
        repeat(4, (i) => turn(-108 + i * 72, rect(-2, -25, 4, 7, u.dial === i ? gum : chrome))) +
        dot(0, 0, 16, steel) +
        dot(0, 0, 14, '#37556a') +
        turn(u.dial === null ? 180 : -108 + u.dial * 72, path('M-3 5L0 -19L3 5Z', gold) + dot(0, 0, 4, jet)),
      'dial'
    )
    return svg(
      159,
      90,
      rect(0, 0, 159, 90, ink) +
        rect(1, 1, 157, 88, edge) +
        rect(2, 2, 155, 86, '#1c3548') +
        group(45, 45, mounted()) +
        dial +
        repeat(4, (i) => rect(103 + i * 12, 78, 8, 4, u.dial === i ? gold : steel))
    )
  }
  function part(code, i, done) {
    const color = done ? gum : gold
    const pieces = {
      wheel: path('M0 -12L11 -6V6L0 12L-11 6V-6Z', color, ink, 2) + dot(0, 0, 6, ink) + rect(-3, -1, 6, 2, steel),
      lamp:
        rect(-10, -10, 20, 20, ink) +
        rect(-8, -9, 16, 12, color) +
        repeat(3, (j) => rect(-6 + 5 * j, 4, 3, 6, chrome)),
      panel: i
        ? dot(0, 0, 12, chrome) + dot(0, 0, 8, color) + dot(0, 0, 3, ink)
        : path('M-10 -10H10V1L1 10H-10Z', ice) + path('M1 10V1H10Z', gold),
      latch: dot(0, 0, 11, jet) + dot(0, 0, 9, color) + rect(-4, -1, 8, 2, ink),
    }
    return svg(28, 28, group(14, 14, pieces[code]))
  }
  globalThis.WorkshopArt = Object.freeze({
    room,
    mine,
    road,
    field,
    car,
    tailgate,
    balance,
    wire,
    metal,
    latch,
    part,
    inspect,
    sample,
    tester,
    assembly,
  })
})()

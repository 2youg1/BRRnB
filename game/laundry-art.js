;(() => {
  'use strict'
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const ink = '#19223d',
    snow = '#fff9df',
    light = '#fdfdb2',
    coral = '#fc715e',
    amber = '#ffbd57',
    teal = '#46c6bd'
  const rect = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
  const path = (d, c, stroke = 'none', width = 1) =>
    `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${width}"/>`
  const tx = (x, y, str, size, c = snow) =>
    `<text x="${x}" y="${y}" fill="${c}" font-family="'Fusion Pixel SC',monospace" font-size="${size}">${str}</text>`
  const group = (x, y, body, kind = '') =>
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ')">' +
    (kind ? '<g class="lw-' + kind + '">' + body + '</g>' : body) +
    '</g>'
  const transform = (t, body) => '<g transform="' + t + '">' + body + '</g>'
  const sprite = (w, h, body, x = 0, y = 0) =>
    `<svg aria-hidden="true" viewBox="${x} ${y} ${w} ${h}" shape-rendering="crispEdges">${body}</svg>`
  const gleam = (x, y, c) => rect(x - 2, y, 5, 1, c) + rect(x, y - 2, 1, 5, c)
  const stripes = ['#d7465b', '#ce652c', '#576ebd', '#8c559c', '#ab4560', '#207685', '#3570aa', '#437353']
  const soft = ['#ff9989', '#ffcb59', '#b3d7fe', '#ffb5d3', '#fa9b52', '#94ecde', '#97d8ff', '#d2ed94']
  function emblem(i) {
    const marks = [
      path('M2 7L5 1L8 7M5 1H9', 'none', '#509850') +
        dot(2, 8, 3, '#c63946') +
        dot(8, 8, 3, '#df374b') +
        rect(1, 6, 1, 2, snow) +
        rect(7, 6, 1, 2, snow),
      path('M5 10L0 4V2H4L5 5L6 2H10V4Z', '#ffc944', '#92502d') + rect(5, 8, 1, 4, '#92502d'),
      dot(5, 5, 5, '#ffea82') + dot(7, 3, 4, stripes[2]) + rect(8, 1, 2, 2, snow),
      path('M0 2H2V0H4V2H6V0H8V2H10V6L5 11L0 6Z', '#ff9ba7') + rect(1, 2, 2, 2, snow),
      path('M5 0H10L6 4H10L1 12L4 6H0Z', '#ffe853'),
      path('M0 4L3 2H7L8 4L11 1V9L8 6L6 8H3L0 6Z', '#ffa572') + rect(2, 4, 2, 2, ink),
      path('M5 0V11M0 5H11M1 1L9 9M1 9L9 1', 'none', snow, 1.4) + rect(4, 4, 3, 3, '#8addfb'),
      dot(4, 4, 4, snow) + dot(7, 6, 4, snow) + dot(4, 7, 4, snow) + dot(5, 5, 3, '#ffab38'),
    ]
    return marks[i]
  }
  function hosiery(i) {
    return (
      path('M9 1H29V22H31V29L25 35H3L0 32V25L9 20Z', ink) +
      path('M11 4H27V23H29V28L24 33H4L2 31V26L11 21Z', stripes[i]) +
      path('M11 5H27V9H11ZM2 26L7 23L12 33H4L2 31ZM22 22H27V23H29V28L26 31H22L20 28Z', soft[i]) +
      rect(10, 3, 18, 2, snow) +
      rect(10, 6, 18, 1, snow) +
      rect(12, 9, 1, 11, '#ffffff6b') +
      path('M5 31H19V29H26L24 33H4Z', '#14213b4a') +
      group(14, 10, emblem(i))
    )
  }
  const sock = (i) => sprite(32, 36, hosiery(i))
  function design(i) {
    const sky = ['#2c78a8', '#ffcf8e', '#df615e', '#394784', '#67bad1', '#ec8c5c'][i]
    const ground = ['#83dcd1', '#ef945b', '#ffbc79', '#798ab4', '#fff6db', '#ffd29f'][i]
    const pictures = [
      path(
        'M5 21V17L10 12H20L27 18L33 22H41V16L38 14L33 13V9H38L43 12L48 8H52V13L46 16V26L38 34H16L8 29Z',
        '#173964'
      ) +
        path('M7 20L11 14H19L26 20L34 24H42V27L37 31H13L7 27Z', '#44b6db') +
        path('M7 24H21L29 28H38L35 32H15L8 28Z', snow) +
        rect(12, 18, 3, 3, ink) +
        path('M20 25H26L30 30H25Z', '#28609b') +
        path('M16 12V7L12 4H9M16 8L20 4H23', 'none', snow, 2) +
        gleam(32, 9, snow),
      path('M8 23V6L19 13H32L43 6V22L46 26V33L37 39H16L6 34V27Z', '#9b4132') +
        path('M10 21V10L18 15H33L41 10V23L44 26V32L36 37H17L8 33V27Z', '#eb762f') +
        path('M21 15V22H24V15H27V23H30V15Z', '#b94b29') +
        path('M9 31L17 27H36L43 31L36 37H17Z', snow) +
        rect(15, 23, 4, 4, ink) +
        rect(33, 23, 4, 4, ink) +
        rect(24, 28, 4, 2, ink) +
        path('M4 25L13 28M3 31H13M40 28L50 25M40 31H51', 'none', '#713c3f'),
      dot(27, 23, 17, '#ffc566') +
        path('M21 4H33V10L37 16V39H17V16L21 10Z', '#006e72') +
        rect(19, 17, 16, 18, teal) +
        rect(18, 21, 19, 10, snow) +
        rect(20, 3, 14, 4, '#8d2944') +
        rect(21, 8, 2, 10, snow) +
        dot(27, 26, 4, '#e23b57') +
        gleam(42, 11, snow),
      dot(40, 10, 7, '#fdebab') +
        rect(3, 28, 48, 5, ink) +
        rect(5, 15, 44, 15, '#1b7d77') +
        rect(4, 14, 46, 3, '#93d6bc') +
        rect(5, 26, 44, 2, amber) +
        many(
          5,
          (j) =>
            rect(7 + j * 9, 19, 6, 5, '#f6dc90') + rect(8 + j * 9, 19, 2, 5, snow) + dot(9 + j * 9, 33, 3, ink)
        ) +
        rect(2, 36, 51, 2, snow) +
        gleam(7, 8, snow),
      path('M0 7H9L25 19L39 6H53L41 12L33 24H43V29H34L24 36L16 30L12 23L6 17Z', snow) +
        path('M0 7H10L17 13H9L12 19L5 15ZM36 9L40 6H53L41 12L38 15Z', '#294872') +
        rect(37, 23, 3, 3, ink) +
        rect(43, 26, 6, 3, amber),
      path('M8 22H46L42 32L35 36V39H19V36L12 32Z', '#a43b3e') +
        rect(9, 25, 36, 3, light) +
        rect(6, 19, 42, 5, snow) +
        rect(10, 20, 34, 2, '#a65534') +
        path('M15 17L18 13L15 9M26 18L29 14L25 10L28 6M36 18L39 14L36 10', 'none', snow, 2) +
        path('M31 20L44 4M35 20L49 7', 'none', ink, 2) +
        gleam(26, 32, amber),
    ]
    return (
      rect(0, 0, 54, 42, sky) +
      path('M0 29L12 25L28 33L43 28H54V42H0Z', ground) +
      many(12, (j) => rect((j * 23 + 1) % 53, (j * 41 + 2) % 41, 1 + (j % 3), 1, '#ffffff77')) +
      pictures[i]
    )
  }
  function blanket(i, piece, flip = 0) {
    if (piece === undefined) return sprite(54, 42, design(i))
    const cx = 27 * (piece % 2),
      cy = 21 * Math.floor(piece / 2)
    const t =
      'translate(' +
      (flip & 16 ? 27 : 0) +
      ' ' +
      (flip & 32 ? 21 : 0) +
      ') scale(' +
      (flip & 16 ? -1 : 1) +
      ' ' +
      (flip & 32 ? -1 : 1) +
      ') translate(' +
      -cx +
      ' ' +
      -cy +
      ')'
    return sprite(27, 21, transform(t, design(i)))
  }
  const press = (hot) =>
    path('M0 22L6 14L17 11L13 8V3H29V8L33 22Z', ink) +
    path('M3 20L9 15L21 12L15 7V5H27V9H20L24 12H28L30 20Z', hot ? coral : teal) +
    rect(17, 6, 8, 2, light) +
    rect(7, 17, 17, 2, snow) +
    rect(1, 22, 31, 2, '#a6c8d5') +
    rect(22, 13, 5, 2, amber)
  function iron() {
    return sprite(34, 29, press(true) + group(2, 24, path('M2 1V3M10 1V4M18 1V3', 'none', snow, 2), 'mist'))
  }
  const marks = {
    button:
      dot(11, 11, 11, '#8c4f46') +
      dot(11, 10, 10, '#d98d4b') +
      dot(11, 10, 8, '#a45645') +
      path('M7 6L15 14M15 6L7 14', 'none', snow, 2),
    wrinkle: path('M2 7L8 2L15 7L20 2M2 14L8 9L15 14L20 9M2 21L8 16L15 21L20 16', 'none', '#9e684d', 2),
    stain:
      dot(10, 10, 7, '#9a533d') +
      dot(16, 12, 4, '#9a533d') +
      dot(6, 17, 4, '#9a533d') +
      rect(17, 2, 3, 3, '#9a533d') +
      rect(4, 2, 3, 3, '#9a533d') +
      rect(6, 8, 4, 2, '#edab5e'),
    spray:
      dot(11, 11, 9, '#1e706f') +
      dot(11, 11, 7, snow) +
      dot(11, 11, 5, '#368985') +
      rect(10, 3, 2, 16, snow) +
      rect(3, 10, 16, 2, snow),
    shimmer: gleam(6, 6, '#1e706f') + gleam(14, 14, '#1e706f') + gleam(18, 5, '#1e706f'),
    stitch: path('M11 4L19 11L11 18L3 11Z', 'none', '#af8572') + rect(9, 9, 4, 4, '#ae735a'),
  }
  const mark = (key) => sprite(22, 22, marks[key])
  const grad = (key, colors, round = false) => {
    const tag = round ? 'radialGradient' : 'linearGradient'
    return (
      '<' +
      tag +
      ' id="lw-' +
      key +
      '"' +
      (round ? '' : ' x2="0" y2="1"') +
      '>' +
      colors.map((c, i) => '<stop offset="' + i / (colors.length - 1) + '" stop-color="' + c + '"/>').join('') +
      '</' +
      tag +
      '>'
    )
  }
  const fill = (key) => 'url(#lw-' + key + ')'
  function river(station, night, wet, park) {
    const far = night ? '#3b446a' : '#618aa1'
    const towers = many(12, (i) => {
      const h = 17 + ((i * 29) % 38)
      return group(
        i * 12,
        97 - h,
        rect(0, 0, 13, h, far) +
          rect(3, -4, 6, 4, far) +
          many(Math.floor(h / 5), (j) =>
            rect(2, j * 5 + 2, (i + j) % 2 ? 3 : 7, 2, (i + j) % 3 ? '#ffffff33' : light)
          )
      )
    })
    const ferry =
      path('M0 14H51L43 22H8Z', ink) +
      rect(9, 6, 32, 9, '#e99259') +
      rect(16, 0, 2, 8, ink) +
      rect(11, 4, 32, 2, snow) +
      many(5, (i) => rect(11 + 6 * i, 8, 4, 4, light)) +
      rect(4, 15, 44, 2, snow)
    const train = many(5, (i) =>
      group(
        i * 42,
        0,
        rect(0, 0, 41, 22, '#49759a') +
          rect(0, 1, 41, 2, '#cee7f8') +
          rect(0, 14, 41, 3, coral) +
          rect(5, 4, 7, 17, '#264d6f') +
          many(3, (j) => rect(15 + 8 * j, 5, 6, 6, light)) +
          rect(0, 20, 41, 2, ink)
      )
    )
    const shuttle =
      rect(0, 0, 65, 25, ink) +
      rect(2, 2, 61, 19, coral) +
      rect(2, 4, 61, 12, snow) +
      many(5, (i) => rect(3 + i * 12, 5, 10, 9, '#53748f')) +
      rect(51, 7, 10, 6, amber) +
      many(2, (i) => dot(12 + i * 39, 23, 6, ink) + dot(12 + i * 39, 23, 3, snow)) +
      rect(59, 17, 6, 2, light)
    const city = park
      ? rect(0, 83, 136, 32, ink) +
        rect(0, 89, 136, 2, snow) +
        rect(0, 103, 136, 2, amber) +
        many(3, (i) =>
          group(
            8 + i * 37,
            37 - i * 7,
            rect(0, 0, 23, 52, '#38517d') +
              many(7, (k) => rect(2, 3 + k * 7, 17, 3, (k + i) % 4 ? '#72aaba' : light))
          )
        ) +
        group(0, 72, shuttle, 'shuttle')
      : station
        ? rect(0, 89, 135, 27, '#283850') +
          group(0, 67, train, 'train') +
          rect(0, 89, 135, 1, light) +
          many(3, (i) => rect(17 + i * 49, 14, 3, 82, ink) + rect(12 + i * 49, 28, 13, 3, ink)) +
          path('M0 30L60 41L136 28M0 44L60 56L136 45', 'none', ink) +
          group(94, 40, rect(-14, -6, 28, 13, ink) + tx(-11, 4, '02 →', 9, light))
        : rect(0, 83, 136, 31, fill('river')) +
          many(36, (i) =>
            rect(
              (i * 71) % 134,
              84 + ((i * 43) % 28),
              (i % 5) + 2,
              1,
              [amber, '#a7e0ff', '#fb9696', '#69c7cd'][i % 4]
            )
          ) +
          path('M0 83V68L29 57L65 71L93 57L135 70V88H129V73L93 61L65 75L30 61L6 73V83Z', '#394461') +
          rect(0, 78, 136, 5, ink) +
          rect(0, 78, 136, 1, amber) +
          many(8, (j) => rect(j * 18, 69 - Math.abs((j % 4) - 2) * 3, 2, 12, ink)) +
          group(0, 79, ferry, 'boat')
    return group(
      306,
      0,
      '<clipPath id="lw-pane"><rect width="136" height="116"/></clipPath><g clip-path="url(#lw-pane)">' +
        rect(0, 0, 136, 116, fill('sky')) +
        dot(76, 37, 24, fill('light')) +
        dot(76, 37, 11, snow) +
        many(23, (i) => rect((i * 7) % 134, (i * 31) % 61, night ? 1 : 6, 1, snow)) +
        towers +
        city +
        (wet
          ? group(
              0,
              -10,
              many(45, (j) => rect((j * 31) % 152, (j * 23) % 112, 2, 2, snow)),
              'snow'
            )
          : '') +
        path('M46 0H67L25 95H6ZM72 0H78L37 95H30ZM113 0H128L92 103H74Z', '#fcffff23') +
        rect(0, 0, 136, 11, ink) +
        rect(0, 11, 136, 2, '#a7effd') +
        rect(0, 11, 6, 103, ink) +
        rect(111, 11, 5, 103, ink) +
        rect(65, 11, 4, 103, ink) +
        rect(0, 54, 136, 3, ink) +
        rect(0, 109, 136, 5, ink) +
        rect(0, 108, 136, 2, '#caece2') +
        '</g>'
    )
  }
  function washer(i, station, running = true) {
    const tint = station ? '#748dc7' : '#6cb9b6'
    const face = station ? '#b7cce7' : '#d1f0d9'
    const door =
      dot(0, 0, 29, ink) +
      dot(0, -1, 28, tint) +
      dot(0, -3, 26, snow) +
      dot(0, -1, 25, '#455e84') +
      dot(0, 0, 22, ink) +
      dot(0, 0, 20, i ? '#5f5478' : '#304c7f') +
      group(
        0,
        0,
        path('M-19 0L-12 -8L-5 -2L-8 5L4 12L-3 19L-12 14L-17 9Z', i ? teal : coral) +
          path('M1 -19L13 -14L11 -9L16 -4L8 3L1 -4L-6 -10Z', i ? coral : amber) +
          path('M14 -5L19 3L14 12L6 17L2 6Z', snow) +
          path('M-12 -11L-6 -17L0 -16L4 -8L-5 -5Z', '#87d7f4') +
          dot(-10, 6, 3, light) +
          dot(6, -11, 2, light),
        running ? (i ? 'turn-b' : 'turn-a') : ''
      ) +
      path('M-18 7L-9 8L-2 5L12 9L18 6L15 13L8 18L0 20L-10 17L-15 13Z', i ? '#fed68e63' : '#8ad2f183') +
      many(7, (j) => dot(-12 + j * 4, 8 + Math.round(Math.cos(j) * 3), (j % 3) + 1, '#ebfeffe3')) +
      path('M-18 -3L-15 -11L-9 -17L-3 -19L-6 -14L-11 -11L-14 -4ZM-10 -5L1 -18H5L-6 -5Z', '#ffffffbc') +
      rect(21, -8, 7, 16, ink) +
      rect(23, -7, 4, 11, tint) +
      rect(-28, -3, 4, 8, '#6483a6')
    return (
      rect(0, 1, 73, 89, ink) +
      rect(3, 2, 67, 85, tint) +
      rect(4, 3, 63, 80, face) +
      rect(4, 3, 63, 2, snow) +
      rect(4, 19, 63, 1, '#6f8b9d') +
      rect(4, 79, 63, 2, '#92adab') +
      rect(7, 7, 20, 9, ink) +
      rect(9, 8, 16, 4, tint) +
      rect(9, 8, 16, 1, snow) +
      dot(34, 11, 6, '#4d7190') +
      dot(34, 10, 4, snow) +
      rect(31, 8, 2, 2, ink) +
      rect(43, 6, 20, 10, ink) +
      tx(44, 14, i ? 'DRY' : 'WASH', 7, i ? amber : '#8fffea') +
      group(63, 17, rect(0, 0, 3, 2, i ? coral : '#5ee19b'), 'lamp') +
      group(36, 49, door) +
      rect(8, 84, 19, 2, ink) +
      rect(10, 84, 5, 2, '#627799') +
      rect(59, 82, 5, 4, ink)
    )
  }
  const machine = (dry, station, running) => sprite(74, 93, washer(dry, station, running))
  function clothesline(station) {
    const c = station ? '#7780bd' : '#21767d'
    const smock =
      path('M-4 0L-12 3L-15 16L-9 18L-7 15V34H9V15L12 17L17 13L12 3L4 0Z', coral, ink) +
      path('M-5 0L0 7L5 0M0 7V30', 'none', snow) +
      rect(4, 11, 4, 4, '#a33c50') +
      rect(-7, 29, 16, 2, snow)
    return group(
      154,
      25,
      rect(-3, -14, 63, 111, ink) +
        rect(0, -13, 55, 106, c) +
        rect(3, 7, 49, 79, '#153457') +
        rect(0, 1, 57, 3, amber) +
        many(3, (j) =>
          group(8 + j * 14, 5, path('M0 0V6L-12 12H12L0 6', 'none', light) + group(0, 11, smock, 'sway'))
        ) +
        rect(0, 56, 57, 4, amber) +
        rect(0, 80, 57, 4, '#f1b462') +
        many(2, (j) =>
          group(
            j * 27,
            0,
            many(
              3,
              (k) =>
                rect(2, 74 - k * 5, 25, 4, [teal, amber, coral][(k + j) % 3]) + rect(3, 74 - k * 5, 22, 1, snow)
            )
          )
        ) +
        rect(0, -11, 55, 10, ink) +
        tx(3, -3, '01 / 02', 9, light)
    )
  }
  function keeper(station, park) {
    const skin = '#ffcca1',
      shade = '#ed8d6e',
      blue = station ? '#4972ce' : park ? '#745394' : '#16888a',
      cap = station ? '#305295' : '#d94747'
    const hands = group(
      4,
      60,
      path('M-31 0H-22L-16 7H17L22 0H31L27 11L21 16H-22L-28 10Z', skin, ink, 2) +
        group(12, -2, rect(0, 0, 13, 11, ink) + rect(1, 1, 10, 8, skin) + rect(3, 6, 7, 2, shade), 'hand')
    )
    const apron =
      path('M-19 27H19L31 34L39 54L28 61L24 55L23 69H-24L-25 54L-29 61L-38 56L-30 34Z', ink) +
      path('M-17 28H17L29 35L36 53L29 57L24 47L21 60H-22L-25 47L-30 58L-35 54L-28 35Z', snow) +
      path('M-17 30H-11L-10 42H10L12 30H19L17 42L23 49V65H-23V50L-16 42Z', blue) +
      rect(2, 46, 13, 6, amber) +
      rect(4, 48, 9, 2, ink) +
      rect(-17, 45, 3, 3, light)
    const specs = station
      ? many(2, (j) =>
          group(j ? 13 : -13, 7, dot(0, 0, 10, ink) + dot(0, 0, 8, skin) + rect(4, -5, 2, 4, snow))
        ) + rect(-4, 4, 8, 2, ink)
      : ''
    const eyes = many(2, (j) =>
      group(
        j ? 13 : -13,
        7,
        group(0, 0, rect(-3, -5, 6, 11, ink) + rect(-1, -4, 3, 3, snow) + rect(-1, 3, 3, 2, '#ae613e'), 'eye') +
          rect(-3, -12, 6, 2, ink) +
          rect(-5, 10, 10, 3, shade)
      )
    )
    const hat = park
      ? path('M-30 -14L-22 -28L-11 -34H12L27 -24L30 -12Z', '#b25945', ink, 2) +
        path('M-32 -9V-20H32V-9L12 -13H-11Z', amber, ink, 2) +
        many(10, (i) => rect(-28 + i * 6, -18, 2, 5, '#ba6950')) +
        rect(-6, -30, 14, 8, ink) +
        rect(-4, -28, 10, 4, teal) +
        group(
          29,
          6,
          dot(0, 0, 8, ink) +
            dot(0, 0, 6, '#716294') +
            path('M1 4V14H-13', 'none', ink, 2) +
            rect(-15, 12, 5, 4, ink)
        )
      : station
        ? path('M-30 -11V-24L-17 -35H12L28 -28L33 -19L31 -10Z', cap, ink, 2) +
          path('M-30 -11L-17 -18H15L34 -11L29 -6H-27Z', '#274174', ink, 2) +
          rect(-8, -31, 16, 11, amber) +
          rect(-4, -29, 8, 7, ink) +
          rect(-24, -16, 31, 2, '#739ede')
        : path('M-33 -15L-39 -22L-45 -17L-47 -30H-37L-33 -33L-26 -25Z', coral, ink, 2) +
          path('M-33 -14L-27 -28L-13 -36H13L27 -27L33 -14L28 -6L20 -16H-19L-29 -6Z', cap, ink, 2) +
          many(7, (i) => rect(-24 + i * 8, -22 - (i % 2) * 6, 3, 3, snow)) +
          path('M-28 -15L-19 -20H19L30 -11', 'none', light, 2)
    const head =
      path('M-32 -15L-26 -26L-14 -30H14L31 -19L34 12L28 22L16 30H-16L-28 23L-34 10Z', ink) +
      path('M-26 -4L-16 -15H19L27 -2L26 15L18 23L8 27H-10L-19 23L-26 14Z', skin) +
      path('M-23 15L-16 21L-5 25H9L19 21L26 14L18 24L8 28H-10L-20 24Z', shade) +
      path('M-26 6L-20 -7L-13 -2L-7 -8L-4 -3L6 -6L13 -11L26 3L22 -16H-22Z', ink) +
      path('M-26 1H-30V10L-25 14ZM26 1H31V11L26 14Z', shade) +
      hat +
      specs +
      eyes +
      (station ? path('M-9 19L0 14L9 19V21L0 19L-9 21Z', ink) : path('M-4 17L0 19L4 17', 'none', ink, 2))
    return group(260, 53, apron + group(0, 0, head, 'keeper') + hands)
  }
  const pile = (c) =>
    rect(0, 0, 34, 8, ink) + rect(1, -1, 32, 8, c) + rect(3, -1, 29, 2, snow) + rect(24, 4, 9, 1, '#50374755')
  const basket =
    path('M0 6H64L60 31H4Z', ink) +
    path('M2 8H62L58 29H6Z', amber) +
    rect(1, 4, 62, 6, '#de644e') +
    rect(3, 4, 58, 2, snow) +
    many(9, (i) => rect(6 + i * 6, 13, 4, 5, '#9d5745') + rect(7 + i * 6, 20, 3, 5, '#9d5745'))
  function duck() {
    return (
      path('M0 12V7L5 2H13L19 9L18 13H25L30 10V20L23 25H10L3 20V16H-4V13Z', ink) +
      path('M2 12V8L6 4H12L17 9L16 15H26L28 14V19L22 23H10L5 19V14Z', '#ffcc4f') +
      rect(-3, 12, 10, 4, coral) +
      rect(6, 8, 3, 4, ink) +
      rect(10, 6, 3, 2, snow) +
      path('M12 16H23L19 20H14Z', '#ff9755')
    )
  }
  const token =
    dot(13, 13, 13, ink) +
    dot(13, 12, 11, amber) +
    dot(13, 12, 9, '#d8843f') +
    dot(13, 12, 7, amber) +
    rect(11, 9, 4, 5, ink) +
    rect(6, 4, 6, 2, light)
  const parcel =
    rect(2, 6, 38, 25, ink) +
    rect(3, 5, 36, 24, '#edad6e') +
    rect(4, 7, 28, 2, light) +
    rect(5, 23, 31, 2, '#af5f42') +
    rect(19, 5, 4, 24, coral) +
    rect(8, 12, 10, 8, snow) +
    rect(9, 14, 7, 2, ink) +
    path('M21 6L12 0H17L21 4L26 0H32Z', '#be4347')
  const coat =
    path('M11 3H23L32 7L36 25H30L27 19V33H6V20L4 25H-1L1 9Z', teal, ink, 2) +
    path('M11 3L17 12L23 3M17 12V32', 'none', snow, 2) +
    rect(20, 15, 5, 4, ink) +
    rect(6, 27, 22, 2, '#1e6c7b')
  function spot(k) {
    if (k === 0)
      return (
        path('M3 9L13 2L17 9L7 16ZM14 15L21 11L23 15L16 20Z', snow, '#637590') +
        path('M6 9L12 5M8 11L14 7', 'none', '#637590') +
        rect(2, 17, 4, 3, light)
      )
    if (k === 1)
      return many(4, (i) =>
        group(
          5 + (i % 2) * 9,
          5 + Math.floor(i / 2) * 9 + (i % 2),
          path('M0 -4L4 0L0 4L-4 0Z', snow, '#3f79a1') + rect(-1, -1, 2, 2, '#87c1de')
        )
      )
    return group(1, 0, marks.stain)
  }
  function stain(k) {
    return sprite(25, 23, spot(k))
  }
  function brush(i) {
    const handle = rect(13, 19, 8, 12, ink) + rect(15, 19, 4, 10, coral)
    const roller =
      path('M1 9V19H17V24', 'none', ink, 3) +
      rect(0, 3, 34, 13, ink) +
      rect(2, 5, 30, 9, snow) +
      rect(2, 11, 30, 3, '#88c2bd') +
      rect(6, 5, 2, 9, '#bddcd3') +
      handle
    const drop =
      path('M16 0L5 14V22L12 30H22L29 22V14Z', '#58b5ed', ink, 2) +
      path('M17 4L9 15V20L13 23V16L18 10Z', snow) +
      rect(17, 24, 6, 2, '#2877ac')
    const scrub =
      handle +
      rect(0, 10, 34, 12, ink) +
      rect(2, 12, 30, 8, amber) +
      rect(4, 14, 25, 2, light) +
      many(6, (j) => rect(2 + j * 5, 2 + (j % 2) * 2, 4, 9, ink) + rect(3 + j * 5, 4 + (j % 2) * 2, 2, 7, snow))
    return sprite(36, 33, group(1, 1, [roller, drop, scrub][i]))
  }
  function sleeve(side, dirty, number = '') {
    const material =
      path('M-3 -1H41L50 16L68 30L35 63L16 46L-3 40Z', '#2fa89e', ink, 3) +
      path('M-2 27L16 32L35 50L49 39L35 61L16 44L-2 39Z', '#236f79') +
      path('M10 1H29L39 18L48 24M11 15L22 24M24 35L41 31', 'none', '#92e6c9', 3) +
      path('M18 46L56 11L63 18L25 53Z', amber, ink, 2) +
      path('M28 56L66 20L81 36L43 72Z', '#bee5d8', ink, 3) +
      path('M43 70L79 36L82 39L46 73Z', '#36738b') +
      path('M33 56L65 26M40 64L73 33', 'none', snow, 2) +
      dot(68, 36, 5, ink) +
      dot(68, 36, 3, snow) +
      (dirty ? group(38, 39, spot(2)) : group(50, 48, gleam(0, 0, snow)))
    const ticket = number
      ? group(
          42,
          32,
          rect(0, 0, 35, 29, ink) +
            rect(2, 2, 31, 25, snow) +
            rect(2, 2, 31, 5, coral) +
            tx(8, 23, number, 14, ink),
          'stub'
        )
      : ''
    return sprite(88, 78, (side === 'r' ? transform('translate(88 0) scale(-1 1)', material) : material) + ticket)
  }
  function kiosk(open) {
    const fan =
      dot(0, 0, 17, ink) +
      dot(0, 0, 15, '#526391') +
      group(
        0,
        0,
        many(4, (i) => transform('rotate(' + i * 90 + ')', path('M0 0L-6 -6V-11L0 -14L4 -10L2 0Z', snow))),
        open ? 'fan' : ''
      ) +
      dot(0, 0, 4, ink) +
      dot(0, 0, 2, amber)
    return (
      rect(0, 12, 148, 111, ink) +
      rect(3, 15, 142, 100, '#536c99') +
      rect(7, 20, 134, 15, ink) +
      tx(18, 31, open ? '袖口快洗   06:30' : '袖口快洗   停机', 10, open ? light : coral) +
      rect(7, 39, 134, 69, '#214457') +
      group(31, 61, fan) +
      group(116, 61, fan) +
      rect(10, 82, 128, 2, '#b2d7f0') +
      group(56, 41, coat, 'sway') +
      many(3, (i) => group(20 + i * 19, 91, pile([coral, amber, snow][i]))) +
      group(105, 96, token, 'lamp')
    )
  }
  function icon(key) {
    if (key === 'cuff') return sleeve('l', true)
    if (key === 'uniform')
      return sprite(
        42,
        36,
        group(
          3,
          0,
          coat +
            path('M2 19L9 18V21L1 23ZM26 18L33 19L34 23L27 21Z', amber) +
            rect(9, 15, 5, 5, snow) +
            rect(10, 16, 3, 3, ink) +
            rect(19, 24, 7, 2, amber)
        )
      )
    if (key === 'coin') return sprite(27, 27, token)
    if (key === 'collect') return sprite(42, 32, parcel)
    if (key === 'duck') return sprite(36, 26, group(5, 0, duck()))
    if (key === 'bag') return sprite(66, 34, basket)
    if (key === 'sock') return sprite(42, 40, group(0, 0, hosiery(5)) + group(11, 4, hosiery(0)))
    if (key === 'iron') return iron()
    if (key === 'bed' || key === 'van' || key === 'curtain')
      return sprite(36, 30, group(0, 19, pile(coral)) + group(1, 11, pile(teal)) + group(0, 3, pile(amber)))
    return sprite(42, 36, group(3, 0, coat))
  }
  function counter(station, bill) {
    const wood = station ? '#45679a' : '#a6543e'
    const packet = group(
      229,
      119,
      rect(1, -2, 80, 14, ink) +
        path('M9 0H71L77 9H4Z', '#abbcd5') +
        group(
          14,
          -16,
          press(false) +
            rect(13, 3, 10, 7, ink) +
            rect(14, 3, 8, 5, '#ffcca1') +
            group(0, 1, path('M-3 11L0 8L-1 4M5 10L8 6L6 2', 'none', snow, 2), 'mist'),
          'tool'
        ) +
        group(43, -13, parcel, 'parcel')
    )
    const till = group(
      378,
      95,
      rect(1, 1, 48, 40, ink) +
        rect(4, 4, 42, 30, '#a9cacd') +
        rect(6, 7, 38, 18, '#4f627d') +
        rect(9, 10, 32, 12, ink) +
        tx(11, 19, '¥ ' + bill, 10, light) +
        rect(8, 27, 15, 3, ink) +
        rect(31, 26, 12, 5, coral) +
        group(4, -19, token, 'coin')
    )
    return (
      path('M0 126L132 119H440V155H0Z', wood) +
      rect(0, 124, 440, 15, station ? '#95c7cd' : '#f4be81') +
      rect(0, 124, 440, 3, snow) +
      rect(0, 139, 440, 2, ink) +
      rect(0, 142, 440, 2, '#ffc574') +
      many(38, (i) => rect((i * 79) % 439, 126 + ((i * 19) % 12), 6 + (i % 9), 1, '#48265042')) +
      group(23, 103, group(8, -5, pile(teal)) + group(21, -9, pile(snow)) + group(0, 0, basket), 'basket') +
      group(105, 100, duck(), 'duck') +
      group(115, 94, gleam(0, 0, light), 'lamp') +
      group(168, 126, pile(teal) + group(2, -8, pile(snow)) + group(-4, -16, pile(coral))) +
      packet +
      till +
      group(
        337,
        104,
        rect(-12, -6, 23, 33, ink) +
          rect(-10, -4, 19, 28, coral) +
          rect(-8, 1, 15, 13, snow) +
          rect(-6, 6, 12, 2, ink) +
          rect(-12, -10, 22, 4, teal) +
          group(-5, -19, path('M0 6L4 2L0 -4M7 7L9 1L6 -3', 'none', snow, 2), 'mist')
      )
    )
  }
  function room(s, bill = 0) {
    const station = s.loc === 4
    const park = s.loc === 11
    const window = !Laundry.shops[s.loc]
    const night = !W.daylight(s)
    const wall = station ? '#354678' : '#246e72'
    const shop = Laundry.shops[s.loc]
    const def =
      '<defs>' +
      grad('sky', night ? ['#242559', '#ab6a94', '#ed946e'] : ['#3289c1', '#ffc385', '#ffe5bf']) +
      grad('river', ['#456e9f', '#28406d']) +
      grad('light', ['#fff8b3c4', '#ffb15100'], true) +
      grad('beam', ['#fffcd948', '#f9f2af00']) +
      '</defs>'
    const wallTiles =
      rect(0, 0, 310, 126, wall) +
      many(10, (i) => rect(0, i * 13, 310, 1, '#111d4255')) +
      many(21, (i) => rect(15 * i, 0, 1, 124, '#24355477')) +
      rect(0, 0, 309, 6, ink) +
      rect(0, 7, 309, 2, amber) +
      many(3, (i) =>
        group(
          19 + i * 70,
          17,
          rect(-3, -3, 68, 7, ink) + rect(0, -2, 62, 4, snow) + path('M0 2L-17 49H79L61 2Z', fill('beam'))
        )
      ) +
      (window ? '' : group(2, 29, washer(0, station)) + group(76, 29, washer(1, station))) +
      group(
        235,
        5,
        rect(-13, -4, 78, 16, ink) + tx(-4, 8, park ? '南湾早班' : shop?.name || '劳务代收', 11, light),
        'lamp'
      )
    const hatch =
      rect(0, 13, 147, 105, ink) +
      many(6, (j) =>
        group(
          (j % 3) * 48 + 2,
          16 + Math.floor(j / 3) * 48,
          rect(0, 0, 46, 46, wall) +
            rect(0, 0, 45, 2, teal) +
            tx(12, 24, '0' + (j + 1), 12, snow) +
            rect(35, 18, 4, 11, amber)
        )
      ) +
      rect(0, 106, 147, 12, '#527690') +
      tx(20, 115, '衣  物  周  转  柜', 9, snow)
    const clock = group(
      340,
      32,
      dot(0, 0, 17, ink) +
        dot(0, 0, 15, coral) +
        dot(0, 0, 13, snow) +
        many(12, (i) => transform('rotate(' + 30 * i + ')', rect(-1, -12, 2, 2, ink))) +
        transform('rotate(' + s.t / 120 + ')', rect(-1, -8, 2, 8, ink)) +
        transform('rotate(' + s.t / 10 + ')', rect(-1, -11, 2, 13, '#9b3936')) +
        dot(0, 0, 2, ink)
    )
    return sprite(
      440,
      151,
      def +
        river(station, night, /雨|雪/.test(W.forecast(s).sky), park) +
        wallTiles +
        (park ? kiosk(Commute.quick(s).running) : window ? hatch : '') +
        clothesline(station) +
        clock +
        keeper(station, park) +
        counter(station, bill)
    )
  }
  globalThis.LaundryArt = Object.freeze({ room, icon, sock, iron, blanket, mark, machine, stain, brush, sleeve })
})()

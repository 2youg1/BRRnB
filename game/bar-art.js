;(() => {
  'use strict'
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const rect = (x, y, w, h, c) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  const path = (d, c, stroke = '') =>
    '<path fill="' + c + '" d="' + d + '"' + (stroke ? ' stroke="' + stroke + '"' : '') + '/>'
  const dot = (x, y, r, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'
  const g = (x, y, body, cls = '') =>
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ')">' +
    (cls ? '<g class="br-' + cls + '">' + body + '</g>' : body) +
    '</g>'
  const sprite = (w, h, body) =>
    '<svg viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges" aria-hidden="true">' + body + '</svg>'
  const ink = '#171429',
    shine = '#ffedb0',
    ice = '#e2ffff',
    bronze = '#d48343'
  function glass(r) {
    const c = r.color
    const less = r.tasted
    const high = r.glass === 'tall'
    const cup = r.glass === 'mug'
    const stem = ['wine', 'coupe', 'v'].includes(r.glass)
    let body
    if (stem) {
      const v = r.glass === 'v'
      const wine = r.glass === 'wine'
      const vessel = v
        ? 'M2 7H26L15 20H13Z'
        : wine
          ? 'M7 3H21L24 12V16L20 20H8L4 16V12Z'
          : 'M2 9H26L24 15L17 19H11L4 15Z'
      const fill = v
        ? less
          ? 'M8 12H20L15 18H13Z'
          : 'M6 10H22L15 18H13Z'
        : wine
          ? less
            ? 'M6 12H22L23 15L19 19H9L5 15Z'
            : 'M7 9H21L23 15L19 19H9L5 15Z'
          : less
            ? 'M5 14H23L22 15L16 18H12L6 15Z'
            : 'M4 12H24L22 15L16 18H12L6 15Z'
      body =
        rect(13, 18, 2, 12, '#b8d2de') +
        rect(14, 19, 1, 10, ice) +
        rect(9, 29, 10, 1, ice) +
        rect(7, 30, 14, 1, '#bddeec') +
        path(vessel, '#85d3ef32', ice) +
        (r.empty ? rect(12, 17, 4, 1, c) : path(fill, c)) +
        rect(7, wine ? 10 : 12, 2, 3, '#ffffffbd') +
        rect(10, 15, 2, 1, ice)
    } else {
      const top = high ? 5 : 12
      const line = r.empty ? 27 : top + 3 + (less ? (high ? 5 : 3) : 0)
      body =
        (cup ? path('M22 15H27V24H22V22H25V17H22Z', bronze) : '') +
        rect(5, top, 18, 31 - top, cup ? '#e59354' : '#caf2ff') +
        rect(6, top + 1, 16, 28 - top, '#7892a4') +
        rect(6, line, 16, 28 - line, c) +
        rect(7, line, 14, 1, '#fff2d59c') +
        (r.empty ? '' : rect(7, line + 2, 4, 4, '#ffffff8a') + rect(14, line + 4, 5, 5, '#fcffff7a')) +
        rect(8, top + 1, 2, 26 - top, '#ffffff96') +
        rect(19, top + 3, 2, 25 - top, '#32142940') +
        (cup ? rect(5, 20, 18, 10, '#bd653a') + rect(7, 20, 3, 9, '#fcb872') + rect(20, 20, 2, 9, '#884337') : '')
    }
    if (r.empty) return body
    const y = high || stem ? 6 : 11
    if (r.rim === 'olive' || r.rim === 'cherry') {
      body +=
        path('M14 ' + (y + 8) + 'l8 -13', 'none', shine) +
        dot(17, y + 4, 3, r.rim === 'olive' ? '#94ae3f' : '#b62148') +
        rect(16, y + 2, 2, 1, shine)
    } else if (r.rim === 'sprig' || r.rim === 'celery') {
      body += g(17, y, path('M0 2L-3 -4H1L3 -2L5 -5H9L6 0L3 2V5H1Z', '#77cd62') + rect(4, -3, 2, 2, '#b9f689'))
    } else if (r.rim === 'lemon' || r.rim === 'orange') {
      body += g(
        19,
        y - 1,
        path('M-5 3V0L0 -3H8L11 1L8 6H4V4H7L8 1H1L-3 4Z', r.rim === 'lemon' ? '#fbda46' : '#fc8535') +
          rect(0, -3, 7, 1, shine) +
          rect(7, 3, 2, 1, shine)
      )
    } else if (r.rim === 'salt') {
      body += repeat(8, (i) => rect(3 + i, 8 - (i % 2), 1, 2, '#fffede'))
    } else if (r.rim && r.rim !== 'none') {
      body += g(
        21,
        y,
        dot(0, 0, 5, r.rim === 'lime' ? '#88c748' : '#fd9537') +
          dot(0, 0, 4, shine) +
          dot(0, 0, 3, r.rim === 'lime' ? '#c2db56' : '#ffb433') +
          rect(-3, 0, 7, 1, shine) +
          rect(0, -3, 1, 7, shine)
      )
    }
    return body
  }
  const drink = (r) => sprite(28, 33, glass(r))
  function bottle(c, i) {
    const h = [9, 7, 12, 10][i % 4]
    return (
      rect(4, 0, 5, 7, ink) +
      rect(5, 0, 3, 8, c) +
      rect(4, 1, 5, 2, i % 3 ? '#e9b363' : '#db6861') +
      rect(2, 6, 9, h + 4, ink) +
      rect(1, 8, 11, h, ink) +
      rect(2, 8, 9, h, c) +
      rect(3, 6, 7, 3, c) +
      rect(9, 8, 2, h, '#23172d80') +
      rect(3, 10, 6, h - 4, i % 2 ? '#ffdaa2' : '#4a2430') +
      rect(4, 11, 4, 1, i % 2 ? '#9a4140' : '#ffc577') +
      rect(3, 7, 1, h, '#ffffff80') +
      rect(3, h + 7, 7, 1, '#fff2ba66')
    )
  }
  const beats = [
    210, 70, 56, 54, 49, 57, 68, 56, 74, 48, 62, 54, 62, 50, 62, 48, 54, 63, 46, 65, 56, 70, 86, 1000,
  ]
  const shakeTime = beats.reduce((t, n) => t + n, 0)
  const film = (roof) => 'art/bar-shake-' + (roof ? 'roof' : 'pier') + '.png'
  function roll(stage) {
    const image = stage.querySelector('.br-shake image')
    if (!image) return
    let time = 0
    const keys = beats.map((duration, i) => {
      const offset = time / shakeTime
      time += duration
      return {
        offset,
        transform: 'translate(' + -200 * (i % 6) + 'px, ' + -126 * Math.floor(i / 6) + 'px)',
        easing: 'steps(1,end)',
      }
    })
    keys.push({ ...keys.at(-1), offset: 1 })
    image.animate(keys, { duration: shakeTime, fill: 'both' })
  }
  const gold =
    path('M-7 -27H7V-20L12 -14L9 27H-9L-12 -14L-7 -20Z', ink) +
    path('M-5 -25H5V-19L10 -13L7 25H-7L-10 -13L-5 -19Z', '#da8746') +
    path('M-4 -24H3L4 -20L7 -15L4 22H-4L-8 -13L-4 -20Z', '#ffcc70') +
    path('M-3 -23H0L-3 -12L0 21H-3L-6 -13Z', '#fff2b1') +
    rect(-11, -13, 22, 2, ink) +
    rect(-9, -11, 18, 2, shine) +
    rect(-7, 20, 14, 2, shine) +
    rect(-5, -25, 10, 4, ice) +
    rect(2, -25, 3, 4, '#7c9bb1')
  function geist() {
    const blue = '#213c66'
    const dark = '#132546'
    const gray = '#8194a2'
    const paper = '#f8f0d9'
    const tan = '#caa77a'
    const border = dot(60, 60, 58, blue) + dot(60, 60, 55, paper) + dot(60, 60, 53, dark)
    const light = repeat(15, (i) => {
      const y = 14 + 6 * i
      const w = Math.floor(Math.sqrt(2500 - (60 - y) ** 2))
      return rect(60 - w, y, w * 2, 1, '#54709c')
    })
    const coat =
      path('M17 89Q20 81 39 79L75 70Q103 78 106 87Q89 113 60 113Q32 112 17 89Z', dark) +
      path('M30 79L52 76L75 67L97 80L83 81L89 91L60 110L44 99Z', blue) +
      path('M40 75L75 64L68 86L51 108L38 87Z', paper) +
      path('M38 86L65 80L55 91L47 92L57 96L63 92L52 108L47 96L37 94Z', gray) +
      path('M29 82L34 90L29 93L42 104M86 83L78 85L83 89L64 106', 'none', gray)
    const hair =
      path(
        'M35 45Q25 39 30 31L26 34Q26 24 37 19L34 18Q45 12 57 14Q65 9 76 19L77 15L88 26L87 21Q98 34 93 46L97 41Q95 53 86 62L92 61L77 75L81 68L71 76L68 63Z',
        gray,
        dark
      ) +
      path(
        'M30 36L33 28L29 30Q31 22 47 17L44 15L60 14L59 19Q40 18 35 37ZM62 13L78 22L78 19Q87 27 89 36L88 40L83 33L87 47L76 40L81 47L69 42Z',
        paper
      ) +
      path('M74 27Q85 44 90 38M75 36Q85 51 96 44M77 46Q85 60 92 51M75 52Q83 63 87 59M85 30L89 40', 'none', blue)
    const face =
      path(
        'M34 41Q32 21 53 20Q72 18 77 38L74 47L75 50Q86 43 80 58L74 61L73 71L69 77L42 86Q35 84 34 78L35 73L32 70L34 65L29 62L34 54L35 47Z',
        tan,
        dark
      ) +
      path(
        'M36 44L36 33Q39 21 54 21L63 23L72 35L70 44L65 46L59 41L49 43L45 45L42 42ZM47 47L55 43L67 49L61 50L56 47L47 50ZM43 48L42 63L32 62L37 56L38 48ZM45 58L54 55L65 54L57 61L53 67L48 63ZM38 64L45 64L47 68L36 68ZM37 74L45 75L54 72L49 79L37 80Z',
        paper
      ) +
      path(
        'M35 45L43 44L42 47L35 48ZM47 46L56 42L65 45L56 44L48 49ZM49 51L55 48L61 51L55 50L50 52ZM34 51L38 49L42 51H38ZM37 63L45 60L46 63ZM36 70L45 68L52 71L43 70L35 71ZM70 37L78 41L73 56L68 58L70 51L67 48Z',
        dark
      ) +
      dot(53, 50, 1.7, dark) +
      dot(38, 51, 1.35, dark) +
      path(
        'M38 36Q44 32 56 35M39 31Q48 28 57 30M48 54Q54 56 60 53M47 62L53 66L55 73M37 73L45 74M76 52L79 51L76 57M43 47L41 55L40 59',
        'none',
        '#8d6c55'
      ) +
      path('M71 60L60 77L43 85L57 85L73 76L82 64Z', dark)
    return (
      '<svg viewBox="0 0 120 120" role="img" aria-label="黑格尔的肖像">' +
      border +
      light +
      coat +
      hair +
      face +
      '</svg>'
    )
  }
  function parts(roof) {
    const blue = roof ? '#796294' : '#3b8795'
    const light = roof ? '#b19dc9' : '#83cfca'
    const shade = '#d7b8ae',
      milk = '#fff4db'
    const ear = path(
      'M-34 -4L-37 -28L-34 -33H-30L-15 -23H-7L0 -24L10 -23H17L33 -34H37L38 -28L34 -5L39 4V13L35 22L25 28L14 31H-12L-26 28L-34 23L-39 15V5Z',
      ink
    )
    const face =
      ear +
      path(
        'M-31 -4L-34 -28L-32 -30L-17 -20L-4 -21H12L18 -20L35 -30L31 -4L36 5V14L31 21L23 26L12 28H-12L-24 25L-32 19L-36 13V4Z',
        milk
      ) +
      path('M-31 -4L-34 -28L-32 -30L-17 -20L-4 -21H12L18 -20L35 -30L31 -4L24 -1L12 -2L2 -8L-8 -2L-19 0Z', ink) +
      path(
        'M-31 -7L-34 -28L-32 -30L-17 -20L-4 -21H12L18 -20L35 -30L31 -6L23 -4L13 -5L2 -11L-10 -5L-19 -3Z',
        blue
      ) +
      path('M-32 -26L-29 -16L-23 -19ZM25 -18L32 -26L30 -15Z', '#ec9386') +
      path('M-31 -29L-17 -20L-2 -21L-6 -18L-19 -17Z', light) +
      rect(1, -20, 7, 2, light) +
      rect(10, -19, 3, 2, light) +
      path('M-36 10L-29 19L-21 23L-10 25H13L25 22L36 13L31 21L23 26L12 28H-12L-24 25L-32 19L-36 13Z', shade) +
      repeat(2, (i) =>
        g(
          i ? 15 : -15,
          7,
          g(
            0,
            0,
            rect(-3, -4, 6, 9, ink) +
              rect(-4, -2, 8, 5, ink) +
              rect(-2, -3, 3, 3, ice) +
              rect(0, 2, 2, 2, '#a96549'),
            'eye'
          ) +
            rect(-2, -9, 4, 1, ink) +
            g(
              i ? 8 : -8,
              6,
              rect(-6, -2, 12, 4, '#f8ac97') +
                rect(-4, -3, 8, 6, '#f8ac97') +
                repeat(3, (j) => path('M' + (-4 + j * 3) + ' 1l2 -3', 'none', '#b04e54'))
            )
        )
      ) +
      path('M-3 8H3L0 11ZM0 11L-3 14H-6L-7 12H-5L-4 13L-1 10H1L4 13L6 12H7L6 14H3Z', ink) +
      rect(-1, 8, 2, 1, '#d4785b') +
      path('M-32 11L-42 9M-32 15L-41 17M32 11L42 9M32 15L41 17', 'none', '#fff1b8')
    const uniform =
      path('M-28 60V41L-23 31L-11 24H12L25 31L29 41V60Z', ink) +
      path('M-25 60V39L-21 33L-5 27H6L22 33L26 43V60Z', '#343047') +
      path('M-16 30L0 54L16 30Z', '#e6e3de') +
      path('M-18 30L-12 43L-8 42L-2 54M19 30L13 43L8 42L3 54', 'none', blue) +
      path('M-10 30L0 33L10 30V39L0 36L-10 39Z', '#b43441') +
      rect(-3, 32, 6, 6, '#ea6150') +
      rect(12, 45, 9, 3, bronze) +
      rect(13, 45, 7, 1, shine)
    const paw =
      path('M-8 0L-5 -5H4L8 -1V5L4 9H-4L-8 5Z', ink) +
      path('M-6 1L-4 -3H3L6 0V4L3 7H-4L-6 4Z', milk) +
      rect(-4, 5, 7, 2, shade) +
      rect(-3, 3, 1, 2, shade) +
      rect(0, 3, 1, 2, shade)
    return { face, uniform, paw, blue, light, milk }
  }
  function cat(roof, shaking, mood) {
    const { face, uniform, paw, milk, blue, light } = parts(roof)
    const arms =
      path('M-26 36L-33 43L-34 56H-6V48L-20 46L-18 41ZM25 36L33 44L36 57H12V45H20L18 41Z', ink) +
      path('M-26 39L-31 45L-32 55H-9V50L-23 48L-21 42ZM25 39L31 46L33 55H14V48H23L21 42Z', milk)
    const clean =
      '<g class="br-clean">' +
      arms +
      g(-12, 51, paw) +
      g(
        9,
        41,
        path('M-9 -4H9L7 13H-7Z', '#77a6ba', ice) + rect(-5, -1, 2, 10, ice) + rect(3, 2, 2, 8, '#365478'),
        'polish'
      ) +
      g(11, 49, path('M-5 -4L7 -6L11 7H-9Z', blue) + rect(-4, 1, 2, 6, light) + g(6, 0, paw), 'wipe') +
      '</g>'
    const pouring =
      '<g class="br-pour">' +
      arms +
      path('M-11 39H9L6 58H-8Z', '#405372', ice) +
      rect(-8, 44, 13, 12, '#d78a49') +
      rect(-6, 41, 2, 13, shine) +
      g(-10, 49, paw) +
      g(3, 24, path('M0 0L-4 6V20H-2V6L2 1Z', '#ffdb79') + rect(-3, 16, 1, 5, ice), 'stream') +
      g(
        3,
        24,
        '<g transform="rotate(-113) scale(1.55) translate(-6 0)">' +
          bottle('#378886', 2) +
          '</g>' +
          g(20, 0, paw),
        'tip'
      ) +
      '</g>'
    const mixing =
      '<g class="br-stir">' +
      arms +
      path('M-10 35H10L8 58H-7Z', '#7f9fbb', ice) +
      rect(-8, 40, 15, 16, '#b4694e') +
      rect(-5, 37, 2, 17, '#ffdcac') +
      g(4, 27, rect(-1, -14, 2, 23, shine) + dot(0, -13, 2, ice) + g(5, 0, paw), 'spoon') +
      g(-9, 51, paw) +
      '</g>'
    const picture =
      '<g class="br-shake"><svg x="-100" y="-66" width="200" height="126" overflow="hidden"><image width="1200" height="504" href="' +
      film(roof) +
      '"/></svg></g>'
    const frown = mood === 'oops' || mood === 'spill'
    const moodFace = !mood
      ? ''
      : rect(-19, 1, 38, 11, milk) +
        rect(-8, 10, 16, 6, milk) +
        (frown
          ? path('M-19 1L-11 5L-19 9M19 1L11 5L19 9M-5 15L0 12L5 15', 'none', ink) +
            path('M29 -2L32 4L30 7H27L25 4Z', '#59acd7', ink)
          : path('M-19 7L-15 4L-11 7M19 7L15 4L11 7M-5 11H5L1 16H-1Z', ink, ink) +
            rect(-2, 12, 4, 2, '#ef8a93')) +
        rect(-2, 8, 4, 2, ink)
    const actor = uniform + g(0, 0, face + moodFace, 'head') + clean + mixing + pouring
    return g(237, 70, shaking ? '<g class="br-idle">' + actor + '</g>' + picture : actor, 'cat')
  }
  function seat(r) {
    const docket = g(
      -11,
      -12,
      path('M0 0H20L25 14H-5Z', '#f3d3a0', ink) +
        rect(2, 2, 15, 2, '#a7533b') +
        repeat(3, (i) => rect(1, 6 + i * 2, i === 2 ? 9 : 13, 1, '#995452')) +
        dot(18, 9, 3, '#cf5944') +
        rect(16, 9, 4, 1, shine),
      'docket'
    )
    if (r.paid) return docket
    const sleeve =
      path(
        'M-14 -13L-9 -12L-4 -6L4 -4L12 -10L9 -16L13 -17L18 -11V0L24 11L9 18L5 8L-7 5L-15 -7Z',
        '#d48b64',
        ink
      ) +
      path('M-14 -12L-10 -11L-5 -6L1 -3H-6L-13 -8ZM11 -15L14 -10L10 -6L16 -9L14 -15Z', '#ffd29a') +
      path('M6 6L20 0L48 28H15Z', '#314261', ink) +
      path('M7 7L20 1L23 4L9 11Z', '#738894') +
      rect(15, 8, 2, 2, shine)
    const now = g(-14, -30, glass(r), 'lower')
    const before =
      r.tasted || r.empty ? g(-14, -30, glass({ ...r, tasted: !!r.empty, empty: false }), 'prior') : ''
    return g(0, 0, now + before + g(0, 0, sleeve, 'fingers'), 'hold')
  }
  const shadeColor = (roof) => (roof ? '#bc7194' : '#855540')
  function actor(roof, shaking, demo, mood) {
    const bottle = demo
      ? g(
          292,
          141,
          path('M-10 0V-33L-4 -38V-49H4V-38L10 -33V0Z', '#eaefe9', ink) +
            rect(-4, -52, 8, 6, ink) +
            rect(-4, -49, 8, 2, shadeColor(roof)) +
            rect(-9, -28, 18, 17, '#c4daef') +
            rect(-9, -30, 18, 2, ink) +
            rect(-9, -11, 18, 2, ink) +
            rect(-9, -28, 1, 18, ice) +
            '<g transform="translate(-8 -28) scale(.1333)">' +
            geist().replace('<svg ', '<svg width="120" height="120" ') +
            '</g>' +
            rect(-7, -9, 14, 1, ink) +
            rect(-5, -7, 10, 1, ink) +
            dot(-12, 3, 2, bronze) +
            rect(-15, 0, 7, 3, ice),
          'prop'
        )
      : ''
    const setup = shaking
      ? g(
          237,
          143,
          '<g transform="translate(14 -21) scale(.8)">' +
            gold +
            '</g>' +
            g(-29, -30, glass({ glass: 'v', empty: true, color: ice, rim: 'none' })) +
            rect(33, -2, 9, 3, ice) +
            rect(34, -4, 7, 3, shadeColor(roof)),
          'setup'
        )
      : ''
    const view = sprite(
      200,
      150,
      g(
        -137,
        0,
        cat(roof, shaking, mood) +
          bottle +
          setup +
          (demo ? g(205, 141, g(-14, -30, glass(Mixology.recipes.martini)), 'serve') : '')
      )
    )
    return shaking
      ? view.replace(
          '<svg ',
          '<svg style="--br-shake:' + shakeTime + 'ms;--br-drop:' + (shakeTime - 1000) + 'ms" '
        )
      : view
  }
  const service = (r) => sprite(56, 46, g(28, 36, seat(r), r.returned ? 'returned' : 'serve'))
  function crossing(roof, puzzle) {
    const { start, end, cards, solved } = puzzle
    const level = (track) => (track ? 59 : 30)
    const road = (d) =>
      '<path d="' +
      d +
      '" stroke="#171831" fill="none" stroke-width="10"/>' +
      '<path d="' +
      d +
      '" stroke="#ffc26b" fill="none" stroke-width="2" stroke-dasharray="5 2"/>'
    let route = 'M12 ' + level(start) + 'H24'
    const pieces = cards
      .map(([a, b], i) => {
        const x = 24 + 84 * i
        const line =
          'C' + (x + 35) + ' ' + level(a) + ' ' + (x + 49) + ' ' + level(b) + ' ' + (x + 84) + ' ' + level(b)
        route += line
        const street = repeat(8, (j) => {
          const h = (roof ? 45 : 17) + ((j * 37 + i * 7) % 23)
          return g(
            2 + j * 10,
            80 - h,
            rect(0, 0, 10, h, j % 2 ? '#3c4369' : '#30375c') +
              repeat(Math.floor(h / 5), (k) =>
                rect(2, k * 5 + 2, (k + j) % 2 ? 3 : 6, 1, (k + j) % 3 ? '#5573a4' : '#ffce88')
              )
          )
        })
        return (
          g(
            x,
            0,
            rect(1, 2, 82, 80, roof ? '#68426d' : '#345877') +
              rect(1, 2, 82, 2, '#feae80') +
              rect(1, 80, 82, 2, '#ad655f') +
              repeat(12, (j) => dot(7 + ((j * 17 + i * 11) % 70), 8 + ((j * 13) % 28), 0.55, ice)) +
              (i === 1 ? dot(42, 18, 8, shine) + dot(46, 16, 7, roof ? '#68426d' : '#345877') : '') +
              street +
              (!roof
                ? rect(2, 65, 80, 15, '#1b3751') +
                  repeat(12, (j) =>
                    rect(6 + ((j * 23) % 70), 68 + ((j * 7) % 10), 6, 1, j % 3 ? '#507ca1' : '#e8976b')
                  )
                : '') +
              rect(40, 44, 4, 35, '#151c36') +
              rect(41, 44, 1, 35, '#98666a'),
            'piece-' + i
          ) + road('M' + x + ' ' + level(a) + line)
        )
      })
      .join('')
    const lights = repeat(4, (i) => {
      const a = i ? cards[i - 1][1] : start
      const b = i === 3 ? end : cards[i][0]
      const lamp = (y, c) => dot(24 + i * 84, level(y), 5, ink) + dot(24 + i * 84, level(y), 3, c)
      return a === b ? lamp(a, '#83ffcf') : lamp(a, '#fa8070') + lamp(b, '#fa8070')
    })
    const bus =
      path('M-11 -12H7L11 -7V-1H-11Z', '#eb9750', ink) +
      repeat(4, (i) => rect(i * 4 - 9, -10, 3, 5, shine)) +
      rect(7, -8, 2, 3, '#a1eeed') +
      rect(-10, -4, 20, 1, '#d45445') +
      dot(-6, -1, 2, ink) +
      dot(6, -1, 2, ink) +
      rect(9, -4, 3, 2, ice)
    const ride = solved
      ? '<g class="br-bus" style="offset-path:path(\'' + route + 'H288\')">' + bus + '</g>'
      : g(12, level(start), bus)
    return sprite(300, 84, pieces + road('M0 ' + level(start) + 'H24M276 ' + level(end) + 'H300') + lights + ride)
  }
  if (typeof module !== 'undefined' && module.exports)
    module.exports = { path, rect, dot, ink, shine, ice, repeat, parts, gold, beats }
  globalThis.BarArt = Object.freeze({ actor, service, drink, crossing, geist, roll, film })
})()

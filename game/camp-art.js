;(() => {
  'use strict'
  const ink = '#09172b',
    steel = '#27445b',
    snow = '#c6deed',
    cream = '#fff0c7',
    amber = '#ffc461',
    red = '#dc503a',
    lime = '#89f1c1'
  const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const rect = (x, y, w, h, c, r = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
  const oval = (x, y, w, h, c) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`
  const shape = (d, c) => `<path d="${d}" fill="${c}"/>`
  const line = (d, c, w = 2, dash = '') =>
    `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash || 'none'}"/>`
  const label = (x, y, size, c, body, align = 'middle') =>
    `<text x="${x}" y="${y}" font-size="${size}" font-family="Fusion Pixel SC,sans-serif" fill="${c}" text-anchor="${align}" font-weight="bold">${body}</text>`
  const g = (body, opts = '') => `<g ${opts}>${body}</g>`
  const at = (x, y, body, scale = 1) => g(body, `transform="translate(${x} ${y}) scale(${scale})"`)
  const anim = (kind, body) => g(body, 'class="cp-anim cp-' + kind + '"')
  const turn = (x, y, d, body) => g(body, `transform="translate(${x} ${y}) rotate(${d})"`)
  const fill = (id) => 'url(#cp-' + id + ')'
  function paint(id, colors, halo = false) {
    const type = halo ? 'radialGradient' : 'linearGradient'
    return (
      `<${type} id="cp-${id}" ${halo ? '' : 'x2="0" y2="1"'}>` +
      rep(colors.length, (i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${colors[i]}"/>`) +
      `</${type}>`
    )
  }
  function svg(s, body) {
    const day = W.daylight(s)
    const sky = day ? ['#789baa', '#aecdd9', '#eed6aa'] : ['#0b1e39', '#28436b', '#9a7986']
    return (
      `<svg viewBox="0 0 600 420" aria-hidden="true" class="cp-picture"><defs>` +
      paint('sky', sky) +
      paint('road', ['#4f7287', '#30475f', '#253b53']) +
      paint('dusk', ['#111f36', '#35516b']) +
      paint('beam', ['#fff3b296', '#ffd48505']) +
      paint('fog', ['#adcfe967', '#f9f9cc12', '#8abadeae']) +
      paint('pillow', ['#fff1ce', '#e9b993', '#c98056']) +
      paint('roof', ['#385275', '#162942']) +
      paint('duvet', ['#79c5ba', '#469e9a', '#256c79']) +
      paint('glow', ['#fffbeacc', '#ffad46a6', '#ff925000'], true) +
      paint('ice', ['#bcdff751', '#c8e8ffce'], true) +
      paint('dim', ['#14233200', '#071121a8'], true) +
      '<clipPath id="cp-window"><path d="M77 52H521L582 257H19Z"/></clipPath>' +
      '</defs>' +
      body +
      '</svg>'
    )
  }
  function blocks(s, base) {
    const random = WorldSeed.stream(s.seed, 'camp.windows', s.loc, W.day(s))
    const day = W.daylight(s)
    return (
      rect(0, 0, 600, base + 4, fill('sky')) +
      (!day
        ? oval(448, 40, 78, 69, fill('glow')) +
          oval(448, 40, 16, 16, cream) +
          rep(42, () => rect(random(597), random(80), 2, 2, snow))
        : '') +
      rep(19, (i) => {
        const h = 19 + random(75)
        return rect(i * 34, base - h, 37, h, day ? '#617d92' : '#344869')
      }) +
      rep(11, (i) => {
        const height = 28 + random(64)
        const c = day ? '#425f73' : '#192f4b'
        const tower = i % 4 === 0
        return at(
          i * 58 - 12,
          base - height,
          rect(0, 0, 55, height, c) +
            rect(0, 0, 55, 3, '#8faac2') +
            rect(5, -7, 26, 7, c) +
            (tower ? line('M20 0V-25M13 -16H27', c, 3) + anim('red', rect(18, -29, 4, 4, '#ff7a61')) : '') +
            rep(Math.floor(height / 14), (row) =>
              rep(4, (col) =>
                rect(6 + 12 * col, 6 + row * 14, 8, 6, random(4) === 1 ? '#ffce87' : day ? '#7495a6' : '#284766')
              )
            )
        )
      }) +
      line(`M0 ${base - 87}q132 56 280 7t320 -1M0 ${base - 80}q140 57 280 7t320 -1`, ink) +
      rect(0, base - 3, 600, 3, snow) +
      rect(0, base, 600, 14, '#627f95')
    )
  }
  const flakes = (s, n = 42) => {
    const r = WorldSeed.stream(s.seed, 'camp.flakes', s.loc)
    return anim(
      'flakes',
      rep(W.weather(s).precip ? n * 2 : n, (i) =>
        rect(r(635) - 10, r(435) - 30, (i % 3) + 1, (i % 3) + 1, '#daeeff99')
      )
    )
  }
  const lamp = (x, y, k = 1) =>
    at(
      x,
      y,
      shape('M-43 128L-23 0H23L58 128Z', fill('beam')) +
        line('M-31 145V9Q-30 -4 -19 -5H10', ink, 6) +
        line('M-34 144V12', steel) +
        rect(-16, -8, 33, 6, ink) +
        oval(0, 3, 59, 45, fill('glow')) +
        rect(-13, -3, 27, 4, cream),
      k
    )
  const breath = (x, y) =>
    at(
      x,
      y,
      rep(3, (i) =>
        at(
          i * 13,
          0,
          anim('steam cp-puff' + i, shape('M-6 0Q-12 -11 -3 -22T1 -56Q18 -43 8 -24T8 -5L2 1Z', '#d7f1ff89'))
        )
      )
    )
  function attendant() {
    return at(
      28,
      19,
      rect(-13, 19, 31, 23, '#285367', 7) +
        rect(-9, 20, 4, 22, amber) +
        rect(10, 20, 4, 22, amber) +
        rect(-10, 3, 24, 20, '#d49973', 7) +
        rect(-8, 1, 21, 17, '#f7c193', 6) +
        rect(-12, -6, 28, 14, '#ac513b', 6) +
        rect(-14, 3, 32, 6, red) +
        rect(-3, -11, 9, 8, cream, 2) +
        rect(-3, 11, 3, 4, ink) +
        rect(8, 11, 3, 4, ink) +
        rect(3, 18, 6, 2, '#782e26') +
        rect(-15, 22, 31, 6, '#754856') +
        anim('wave', shape('M14 32l7 -12l-1 -6l5 -1l4 4l-4 16l-9 5Z', '#493a43'))
    )
  }
  function booth(x, y, k) {
    return at(
      x,
      y,
      rect(0, 0, 112, 101, ink) +
        rect(4, 0, 104, 94, '#337483') +
        rect(6, 4, 99, 54, '#eeb15f') +
        rect(11, 7, 89, 44, '#ffdd91') +
        attendant() +
        rect(3, 48, 105, 9, steel) +
        rect(46, 0, 5, 49, steel) +
        rect(97, 0, 6, 48, steel) +
        rect(61, 12, 29, 26, '#ffffe1') +
        label(75, 32, 18, '#563941', '值') +
        rect(-6, -8, 124, 13, ink) +
        rect(-5, -9, 122, 6, snow) +
        rect(17, 63, 78, 26, '#15586c') +
        label(56, 82, 17, cream, '夜 泊'),
      k
    )
  }
  function coach(x, y, k, clock, side = false) {
    return at(
      x,
      y,
      oval(78, 111, 102, 12, '#0c192e9c') +
        rect(126, 87, 19, 25, ink, 5) +
        rect(4, 90, 25, 27, ink, 6) +
        rect(72, 90, 25, 27, ink, 6) +
        shape('M88 0L162 17V94L88 105Z', '#a86431') +
        rect(-1, 1, 99, 105, '#f0ad48', 9) +
        shape('M0 12L6 1L93 0L163 15L160 21L95 8H2Z', snow) +
        rep(4, (i) => shape(`M${100 + i * 15} ${18 + i * 2}l12 2v33l-12 1Z`, i === 2 ? '#fcd67d' : '#173246')) +
        rect(4, 11, 89, 56, ink, 5) +
        rect(8, 28, 81, 32, '#2e5163') +
        shape('M12 29H47L23 59H8ZM60 29H77L54 59H38Z', '#6393a2') +
        rect(10, 13, 77, 13, '#321e21') +
        label(48, 24, 11, amber, clock + ' 发') +
        rect(0, 74, 97, 12, '#ecdccc') +
        rect(-4, 96, 104, 8, steel) +
        rect(5, 78, 16, 8, cream) +
        rect(75, 78, 16, 8, cream) +
        rect(34, 87, 31, 7, '#344153') +
        (side ? '' : oval(74, 86, 37, 23, fill('glow'))) +
        breath(153, 95),
      k
    )
  }
  const lock = (x, y) =>
    at(
      x,
      y,
      oval(0, 4, 34, 8, '#071828ac') +
        rect(-31, -4, 62, 8, ink) +
        line('M-23 0L-13 -32H13L23 0', amber, 7) +
        rect(-20, -28, 40, 15, '#e55838', 2) +
        rect(-13, -23, 26, 5, cream)
    )
  const cones = (x, y, k = 1) =>
    at(
      x,
      y,
      oval(0, 0, 18, 6, ink) +
        shape('M-13 0L-3 -36H3L13 0Z', red) +
        shape('M-7 -22H7L9 -15H-9Z', cream) +
        rect(-16, 0, 32, 3, ink),
      k
    )
  const snowbank = (x, y, width) =>
    at(
      x,
      y,
      shape(`M0 0Q15 -13 29 -7T49 -7Q${width * 0.62} -21 ${width} -1V8H0Z`, '#9bbad3') +
        shape(`M0 1Q16 -14 30 -8T55 -9Q${width * 0.82} -21 ${width} 1L${width * 0.7} -3L42 0L26 -3Z`, '#e1eef3')
    )
  function lot(s, l) {
    const c = s.campShift
    return svg(
      s,
      blocks(s, 132) +
        rect(0, 140, 600, 280, fill('road')) +
        rep(14, (i) => rect(45 * i, 115, 3, 38, ink)) +
        line('M0 120H600M0 136H600', ink) +
        rep(6, (i) => snowbank(i * 101 - 2, 155, 103)) +
        lamp(179, 52, 0.78) +
        lamp(496, 43, 0.78) +
        booth(7, 20, 0.81) +
        rect(209, 31, 154, 41, ink, 3) +
        rect(212, 34, 148, 35, '#246679') +
        label(286, 58, 18, cream, Camp.curb(c.kind) ? '路 侧  ·  背 街' : '倒 车  入 位') +
        line('M220 72V155M352 72V155', ink, 5) +
        rect(366, 40, 18, 24, ink, 3) +
        oval(375, 52, 6, 7, lime) +
        rect(427, 48, 5, 102, ink) +
        anim('ribbon', shape('M432 51L504 64L475 70L433 67Z', red) + shape('M449 54L458 56V69L449 68Z', cream)) +
        rep(48, (i) => rect((i * 83) % 610, 162 + ((i * 149) % 228), 5 + (i % 29), (i % 3) + 1, '#c9e5ff18')) +
        line('M-20 311Q230 390 644 295M-20 326Q236 408 630 313', ink + '66', 7, '4 3') +
        line('M0 355H600', snow + '97', 4, '41 24') +
        rep(6, (i) => line(`M${61 + i * 95} 181L${6 + i * 117} 323`, '#bacdd4', 4)) +
        l.bays
          .map((b, i) => {
            const x = 108 + i * 95
            const a = 58 + i * 117
            const id = String(i + 1).padStart(2, '0')
            return (
              line(`M${x - 41} 180H${x + 42}`, '#e5e8cd', 4) +
              line(`M${x - 28} 202H${x + 29}`, ink, 10) +
              line(`M${x - 28} 199H${x + 29}`, amber, 5, '10 5') +
              (b.type === 'lock'
                ? lock((x + a) / 2, 257)
                : b.type === 'bus'
                  ? l.gone
                    ? at(x, 170, line('M-28 -47V-11L-36 45M18 -45L19 -5L12 48', '#27384c', 6, '5 3'))
                    : coach(x - 46, 102, 0.55, W.clock(l.depart), true) + breath(x + 22, 189)
                  : b.type === 'wall'
                    ? at(
                        x - 45,
                        129,
                        rect(0, 0, 91, 45, '#6c4853') +
                          rep(
                            4,
                            (j) =>
                              rect(0, 7 + j * 11, 91, 2, '#a97a69') +
                              rep(3, (k) => rect(12 + (j % 2) * 12 + k * 30, 9 + j * 11, 2, 10, '#a97a69'))
                          ) +
                          rect(-2, -4, 95, 9, snow) +
                          snowbank(0, 173 - 129, 91)
                      )
                    : b.type === 'beam'
                      ? at(
                          x - 50,
                          133,
                          line('M5 71V0H96V71', ink, 7) +
                            rect(-2, -5, 105, 18, '#25364b') +
                            rect(-3, -9, 107, 6, snow) +
                            line('M0 11H100', amber, 7, '12 7') +
                            rect(20, -6, 60, 25, '#a73e34') +
                            label(50, 13, 16, cream, (b.limit / 100).toFixed(2) + ' m')
                        )
                      : at(
                          x - 4,
                          150,
                          rect(-3, -31, 6, 57, steel) +
                            rect(-21, -56, 42, 41, '#4c8caf') +
                            label(0, -24, 31, cream, 'P')
                        )) +
              (b.type === 'wall' ? line(`M${x - 59} 185l-15 92`, amber, 6, '8 9') : '') +
              label(a + 3, 304, 28, '#f3f4df', id)
            )
          })
          .join('') +
        cones(44, 363) +
        cones(97, 379, 0.85) +
        shape('M210 419L251 329H349L394 419Z', fill('beam')) +
        shape('M158 420L197 377Q300 351 405 377L443 420Z', ink) +
        shape('M169 420L206 381Q302 356 395 381L432 420Z', '#629eac') +
        shape('M198 414L224 384Q300 369 379 384L404 414Z', '#245073') +
        rect(249, 374, 105, 6, '#c6eaec', 2) +
        flakes(s)
    )
  }
  function overheadVan(gm) {
    const { width: w, front: f, rear: r, length: h } = gm
    const x = -w / 2
    return at(
      x,
      -f,
      rect(11, 12, w + 8, h + 6, '#08142796', 18) +
        rep(2, (i) => {
          const a = i === 0 ? -4 : w - 10
          return (
            rect(a, 54, 15, 76, ink, 5) +
            rect(a, f - 32, 15, 71, ink, 5) +
            rect(i === 0 ? -15 : w - 3, 82, 18, 29, ink, 4)
          )
        }) +
        rect(0, 0, w, h, ink, 18) +
        rect(5, 3, w - 10, h - 11, '#e8994b', 16) +
        rect(7, 3, w - 14, h - 18, '#fdd189', 16) +
        rect(12, 0, 44, 12, cream, 5) +
        rect(w - 56, 0, 44, 12, cream, 5) +
        rect(w / 2 - 22, 0, 44, 7, steel) +
        rect(12, 35, w - 24, 83, '#152a3e', 12) +
        shape(`M21 44H${w - 20}L${w - 33} 97H32Z`, '#305e70') +
        shape('M48 47H84L62 95H32Z', '#70b2be') +
        rect(9, 120, w - 18, h - 141, '#d48645', 6) +
        rect(9, 117, w - 18, h - 143, '#ffe9b2', 6) +
        rep(5, (i) => rect(19 + (i * (w - 50)) / 4, 138, 9, h - 177, '#e3b178', 4)) +
        rect(w / 2 - 26, 165, 54, 53, '#e8a661', 6) +
        rect(w / 2 - 25, 161, 50, 49, '#fff7d8', 6) +
        rep(3, (i) => rect(w / 2 - 18, 170 + i * 10, 36, 4, '#79909a')) +
        rect(9, f + r - 15, 33, 13, '#ff3d32', 3) +
        rect(w - 42, f + r - 15, 33, 13, '#ff3d32', 3) +
        rect(w / 2 - 27, h - 13, 55, 10, snow, 2) +
        rect(13, 117, w - 26, 5, amber)
    )
  }
  function parkedVan(x, y, k) {
    return at(
      x - 98,
      y - 520,
      rect(6, 4, 203, 530, ink, 12) +
        rect(0, 0, 196, 522, k ? '#5d7b91' : '#389596', 12) +
        rect(11, 21, 174, 75, '#162a3c', 8) +
        rect(22, 24, 142, 53, '#275276', 8) +
        shape('M28 25H71L45 72H20Z', '#39658b') +
        rect(15, 104, 166, 372, '#96b5c6', 8) +
        rect(9, 130, 176, 342, k ? '#5b7893' : '#4d8f9b') +
        rep(6, (i) => line(`M19 ${147 + i * 58}h155`, '#163956', 3)) +
        rect(9, 8, 33, 10, cream) +
        rect(154, 8, 33, 10, cream) +
        rect(8, 501, 42, 10, red) +
        rect(147, 501, 36, 10, red)
    )
  }
  function wheel(value) {
    return (
      '<svg viewBox="0 0 150 150" class="cp-wheel" aria-hidden="true">' +
      turn(
        75,
        75,
        value * 59,
        oval(0, 0, 73, 73, ink) +
          oval(0, 0, 67, 67, '#405365') +
          oval(0, 0, 58, 58, ink) +
          oval(0, 0, 54, 54, '#203447') +
          shape('M-65 -13H65V3L22 13L10 63H-10L-22 13L-65 3Z', '#162638') +
          line('M-59 -10H59M-15 16L-6 60M15 16L6 60', '#59788a', 4) +
          oval(0, 0, 25, 25, '#5b7280') +
          oval(0, 0, 21, 21, steel) +
          shape('M-12 5L-5 -7L4 5L10 -2L16 6Z', snow) +
          rect(-6, -69, 12, 16, amber, 2)
      ) +
      '</svg>'
    )
  }
  function mark(q) {
    const hit = Camp.corners(q, q.arc.at(-1))[q.warning === 'right' ? 2 : 3]
    return at(hit.x, hit.y, oval(0, 0, 24, 24, '#bd3429') + line('M-11 -11L11 11M-11 11L11 -11', cream, 7))
  }
  function neighbor(q, x, sign, i, edge) {
    const base = q.rearLine - 27
    if (edge && q.slot.type === 'wall') {
      return at(
        x + (sign < 0 ? -137 : 26),
        q.lip - 6,
        rect(0, 0, 110, base - q.lip + 38, '#653f47') +
          rep(8, (j) => rect(5, 6 + j * 65, 100, 57, j % 2 ? '#ab6a5b' : '#985151')) +
          rect(9, 0, 17, base - q.lip + 38, snow) +
          rect(32, 0, 12, base - q.lip + 32, '#7cabbf')
      )
    }
    if (edge && q.slot.type === 'bus') {
      return at(
        x + sign * 170 - 116,
        q.lip,
        rect(-5, 5, 251, 660, ink, 18) +
          rect(0, 0, 236, 650, '#c97234', 18) +
          rect(8, 6, 216, 620, '#f1b453', 20) +
          rect(12, 24, 212, 76, ink, 18) +
          rect(17, 38, 204, 40, '#32627c', 14) +
          rect(15, 114, 207, 506, '#ead8ad', 20) +
          rep(3, (j) =>
            at(
              57,
              131 + j * 172,
              rect(0, 0, 118, 114, '#9ca0a3', 12) + rep(5, (r) => rect(12, 10 + r * 20, 94, 9, steel))
            )
          ) +
          rect(12, 4, 59, 14, cream, 3) +
          rect(166, 4, 54, 14, cream, 3) +
          breath(sign < 0 ? 243 : 0, 444)
      )
    }
    return parkedVan(x + sign * 155, base, i)
  }
  function rearView(q, i, side) {
    const gap = i ? q.right : q.left
    const offset = i ? q.car.x : -q.car.x
    const far = Math.min(54, Math.max(25, 45 - offset / 5))
    const near = Math.min(67, Math.max(26, 64 - gap / 2.75))
    const sign = i ? 1 : -1
    const color =
      side === sign && q.slot.type === 'wall'
        ? '#bf7361'
        : side === sign && q.slot.type === 'bus'
          ? '#f7ba5b'
          : i
            ? '#8eb4d3'
            : '#53bdb1'
    const glass = g(
      shape(`M5 9H44L${near - 10} 95H5Z`, color) +
        shape(`M10 29H32L${near - 15} 74H10Z`, '#1e4256') +
        line(`M${far} 6L${near} 94`, gap < 16 ? red : cream, 4) +
        shape('M74 94L83 38L99 30V94Z', '#ffd183') +
        shape('M78 75L86 45H99V75Z', '#326681') +
        rect(85, 82, 14, 8, red),
      i ? 'transform="translate(104 0) scale(-1 1)"' : ''
    )
    return at(
      i ? 480 : 16,
      16,
      rect(0, 0, 104, 100, ink, 11) +
        rect(5, 5, 94, 90, '#506f83', 7) +
        glass +
        rect(10, 8, 84, 22, ink, 3) +
        label(52, 24, 14, cream, (i ? '右' : '左') + ' 后视镜')
    )
  }
  function leadLine(q) {
    if (!q.line || q.mark < -45) return ''
    const paint = Math.abs(q.mark) <= 16 ? '#ffe481' : '#8fe7db'
    return at(
      0,
      q.line,
      line('M-335 0H335', '#0c293d', 14) +
        line('M-335 0H335', paint, 9, '26 19') +
        shape('M-355 -26L-303 0L-355 26ZM355 -26L303 0L355 26Z', paint)
    )
  }
  function drive(s, q) {
    const k = 380 / q.rearLine
    const half = q.slot.width / 2
    const y = q.rearLine
    const p = q.car
    const a = (q.car.a * 180) / Math.PI
    const arc = (i) =>
      q.arc
        .map((u, j) => {
          const point = Camp.corners(q, u)[i]
          return (j ? 'L' : 'M') + point.x + ' ' + point.y
        })
        .join('')
    const layout = Camp.layout(s)
    const edge = layout.gone && q.slot.type === 'bus' ? 0 : layout.side
    const parked = rep(2, (i) => {
      const sign = i === 0 ? -1 : 1
      const x = sign * half
      return (
        (!edge && sign === layout.side
          ? line('M' + (x + sign * 130) + ' ' + q.lip + 'V' + y, '#2d4057', 34, '19 9')
          : neighbor(q, x, sign, i, sign === edge)) +
        line(`M${x} ${y}V${q.lip}h${sign * 42}`, '#dee8d5', 9) +
        rect(x - 10, q.lip - 8, 20, 48, ink) +
        rect(x - 6, q.lip - 3, 12, 32, red) +
        oval(x + sign * 140, q.lip - 65, 88, 96, fill('glow'))
      )
    })
    return svg(
      s,
      rect(0, 0, 600, 420, fill('road')) +
        rep(99, (i) => rect((i * 97) % 600, (i * 141) % 440, (i % 4) + 5, 2, '#8ba9c12a')) +
        rep(5, (i) => line(`M-50 ${i * 15 + 23}q300 185 700 -50`, '#13253f44', 7, '4 3')) +
        at(
          300,
          13,
          parked +
            leadLine(q) +
            rect(-half, y - 27, 2 * half, 28, ink) +
            line(`M${-half} ${y - 16}H${half}`, '#ecb660', 18, '32 17') +
            line(`M0 ${q.lip - 90}V${y - 38}`, '#ceeddc88', 5, '24 14') +
            label(0, y - 145, 89, '#afd4d766', '0' + (q.slot.id + 1)) +
            line(arc(2), q.warning === 'right' ? '#ff7e68' : amber, 7, '20 13') +
            line(arc(3), q.warning === 'left' ? '#ff7e68' : amber, 7, '20 13') +
            (q.warning && q.warning !== 'stop' ? mark(q) : '') +
            g(
              turn(
                0,
                0,
                -a,
                shape(`M${-q.width / 2} ${-q.front}l-65 -195h${q.width + 130}l-65 195Z`, fill('beam')) +
                  overheadVan(q) +
                  rep(2, (i) =>
                    turn(
                      i ? q.width / 2 : -q.width / 2,
                      -q.front + 77,
                      s.campShift.steer * 16,
                      rect(-5, -26, 12, 52, amber, 4)
                    )
                  )
              ),
              `class="cp-car" transform="translate(${p.x} ${p.y})"`
            ),
          k
        ) +
        rep(2, (i) => rearView(q, i, edge)) +
        g(rect(0, 0, 600, 420, fill('dim')), 'opacity=".25"') +
        rect(0, 394, 600, 26, '#081d2f') +
        label(300, 413, 16, amber, '挡 车 器') +
        rep(2, (i) => line(`M${i ? 372 : 5} 406h218`, amber, 7, '19 12')) +
        flakes(s, 18)
    )
  }
  function skyline(s, q, l) {
    return (
      blocks(s, 151) +
      rect(0, 163, 600, 113, '#466881') +
      rep(9, (i) => rect(71 * i, 139, 6, 58, ink)) +
      line('M0 148H600M0 178H600', ink, 4) +
      rep(5, (i) => snowbank(i * 121, 208, 125)) +
      (q.type === 'wall'
        ? rect(236, 97, 370, 142, '#794858') +
          rep(
            7,
            (i) =>
              rect(236, 108 + i * 19, 365, 3, '#a96c6a') +
              rep(7, (j) => rect(238 + (i % 2) * 23 + j * 52, 108 + i * 19, 3, 19, '#a96c6a'))
          ) +
          rect(232, 85, 368, 13, snow) +
          rect(313, 137, 141, 54, cream) +
          label(382, 171, 23, '#673e46', '请勿贴条') +
          rect(349, 172, 38, 22, '#d2ecad') +
          label(367, 188, 13, steel, '开锁')
        : q.type === 'beam'
          ? rect(420, 0, 30, 242, '#453f4d') +
            line('M428 185v60', amber, 16, '12 6') +
            line('M0 50H600', '#76525c', 38) +
            line('M0 68H600', amber, 6, '18 9')
          : booth(400, 109, 1.09) + lamp(379, 60, 1.23)) +
      (l.gone
        ? oval(215, 202, 84, 13, '#2c465f') +
          line('M120 242Q175 175 255 191M207 239Q256 193 318 193', '#243852', 8, '4 3')
        : q.type === 'bus'
          ? coach(81, 62, 1.57, !(s.campShift.wiped & 1) && s.cabin?.water >= 20 ? '••:••' : W.clock(l.depart))
          : coach(132, 125, 0.74, W.clock(l.depart), true)) +
      (q.type === 'bus' && !l.gone ? breath(273, 189) : '') +
      lamp(67, 37, 1.21) +
      cones(397, 232, 0.8) +
      cones(362, 224, 0.7) +
      shape('M0 245L180 208L9 256ZM600 246L392 218L600 259Z', snow + '8a') +
      flakes(s, 22)
    )
  }
  function frost(s, meter) {
    const draw = WorldSeed.stream(s.seed, 'camp.ice', W.day(s))
    const frozen = meter.frost >= 1
    const thick = meter.water > 38
    const b = s.campShift.wiped
    const flake = line(
      'M0 -16V16M-14 -8L14 8M-14 8L14 -8M-5 -13L0 -8L5 -13M-5 13L0 8L5 13M-13 2L-8 4L-9 11M13 -2L8 -4L9 -11M-13 -2L-8 -4L-9 -11M13 2L8 4L9 11',
      '#ecf7ffe0',
      1.2
    )
    return rep(3, (i) => {
      const scene =
        rect(0, 0, 190, 265, fill(thick ? 'ice' : 'fog')) +
        rep(Math.min(38, 10 + Math.floor(meter.water / 3)), () => {
          const x = draw(189),
            y = 42 + draw(209)
          return frozen
            ? at(x, y, flake, 0.3 + draw(16) / 12)
            : at(
                x,
                y,
                oval(0, 0, 2, 4, '#a3cfec') + oval(1, -2, 1, 2, cream) + line('M0 4v' + draw(19), '#9ac2dcaa', 1)
              )
        }) +
        rep(18, (j) => at(11 * j, 261, line('M0 0l-2 -24m2 11l-7 -5m6 2l8 -6', '#cff1ff', 2), 0.4 + draw(15) / 8))
      return b & (1 << i) ? '' : at(15 + 190 * i, 0, anim('pane cp-pane' + i, scene))
    })
  }
  function breeze(x, y, on) {
    return at(
      x,
      y,
      rect(-8, -8, 150, 92, '#6c8494', 8) +
        rect(-5, -5, 144, 86, ink, 7) +
        rep(5, (i) => rect(4, i * 10 + 5, 126, 5, on ? '#5d8fa3' : '#354765', 3)) +
        rect(5, 59, 125, 9, steel, 3) +
        label(17, 70, 16, snow, '关') +
        label(118, 70, 16, snow, '开') +
        rect(on ? 72 : 33, 50, 34, 24, '#729fa4', 3) +
        rect(on ? 74 : 35, 50, 31, 18, cream, 3) +
        (on
          ? rep(3, (i) =>
              at(32 + i * 30, -1, anim('gust cp-puff' + i, line('M-4 3Q16 -10 1 -24T3 -53', lime, 3)))
            )
          : '')
    )
  }
  function mirror(x, y, w) {
    return at(
      x,
      y,
      rect(-11, -36, 22, 36, ink) +
        rect(-w / 2, 0, w, 40, ink, 11) +
        rect(6 - w / 2, 5, w - 12, 30, '#567086', 6) +
        shape(`M${10 - w / 2} 27L${16 - w / 2} 8H${w / 6}L${w / 6 - 17} 31H${10 - w / 2}Z`, '#a9b8bd') +
        rect(0, 22, 35, 9, '#ffb067', 4) +
        rect(4, 18, 10, 5, snow, 2) +
        line('M13 39V59', amber, 1) +
        anim(
          'duck',
          oval(12, 65, 10, 8, '#fbc64b') +
            oval(17, 59, 6, 6, '#fccd45') +
            rect(18, 57, 2, 2, ink) +
            rect(21, 60, 6, 3, red) +
            shape('M6 64L-2 59L5 69Z', amber)
        )
    )
  }
  function visor(s, x, y) {
    return at(
      x,
      y,
      rect(0, 0, 163, 68, ink, 8) +
        rect(4, 5, 155, 57, '#456277', 6) +
        rect(10, 13, 144, 44, '#3f5267', 4) +
        turn(
          48,
          20,
          -6,
          rect(0, 0, 84, 31, '#e9d696') +
            label(41, 22, 17, '#5e4341', Metabolism.intoxicated(s) ? '钥匙休假' : '一路平安')
        )
    )
  }
  function glass(s, meter) {
    const c = s.campShift
    const q = Camp.bay(s)
    const temp = Math.round(meter.temp) + '°'
    const humidity = Math.round(Moisture.humidity(meter)) + '%'
    return svg(
      s,
      rect(0, 0, 600, 420, fill('roof')) +
        g(
          skyline(s, q, Camp.layout(s)) +
            (meter.water >= 1 ? frost(s, meter) : '') +
            line('M10 253H590', '#a0bcd3', 9),
          'clip-path="url(#cp-window)"'
        ) +
        line('M21 250L78 50H521L580 250', ink, 12) +
        line('M8 253L68 44H532L594 249', '#557388', 8) +
        rect(0, 0, 600, 42, '#1a3047') +
        rect(0, 242, 600, 177, fill('dusk')) +
        line('M146 243L272 208L363 195M54 239L112 211L191 198', ink, 5) +
        line('M179 202L368 192M58 215L192 196', ink, 6) +
        rect(0, 253, 600, 8, '#597990') +
        rect(21, 273, 250, 124, ink, 29) +
        rect(24, 276, 244, 118, '#334f66', 28) +
        rect(30, 280, 231, 110, ink, 25) +
        rep(2, (i) =>
          at(
            87 + i * 116,
            337,
            oval(0, 0, 51, 51, '#132b3d') +
              rep(17, (j) => turn(0, 0, j * 16 - 130, rect(-2, -45, 4, 7, j > 13 ? red : lime))) +
              line('M0 0L-26 24', red, 4) +
              oval(0, 0, 6, 6, '#6d8a94') +
              label(0, 32, 15, snow, i ? '转速' : '时速')
          )
        ) +
        rect(279, 283, 131, 97, ink, 10) +
        rect(285, 289, 119, 83, '#123e43', 6) +
        label(344, 308, 14, snow, '温度　湿度') +
        label(344, 336, 21, lime, temp + ' ' + humidity) +
        label(344, 361, 18, lime, W.clock(s.t)) +
        breeze(438, 293, meter.vent) +
        mirror(300, 34, 132) +
        (c.shade ? visor(s, 77, 37) : rect(71, 22, 156, 10, '#688291', 3)) +
        shape('M0 420V392H600V420Z', '#111f32') +
        oval(141, 426, 132, 56, ink) +
        oval(141, 429, 116, 46, '#466078') +
        label(142, 413, 17, cream, 'P') +
        line('M283 403H579', '#536679', 3, '14 6')
    )
  }
  function curtain(x, hung, reverse, wet) {
    const w = hung ? 152 : 46
    return g(
      rect(0, 66, w, 214, '#283e55') +
        rep(hung ? 7 : 2, (j) =>
          at(
            j * 22,
            59,
            shape('M2 0L-4 202L1 212L16 216L25 212L20 0Z', j % 2 ? '#2b777a' : '#3b9392') +
              shape('M7 24L2 206L8 208L14 54Z', '#67b2ab') +
              line('M19 12L21 207', '#23566a', 5) +
              rect(1, 0, 18, 12, '#becbcc', 3) +
              rect(6, -6, 7, 12, cream, 3) +
              (wet
                ? shape('M0 192L8 181L14 205L25 178V210H0Z', '#1c425eaa') + oval(11, 217, 3, 6, '#9dcfe9')
                : '')
          )
        ) +
        rect(w - 5, 63, 6, 194, '#eaad6a') +
        rect(w - 11, 151, 17, 27, '#d6915d', 4),
      `transform="translate(${x} 0) scale(${reverse ? -1 : 1} 1)"`
    )
  }
  function seat(x, y, lean) {
    return at(
      x,
      y,
      rect(-21, 30, 8, 29, ink) +
        rect(13, 30, 8, 29, ink) +
        rect(-36, 0, 72, 40, ink, 10) +
        rect(-32, 3, 64, 33, '#a16f54', 9) +
        rect(-55, 47, 110, 104, ink, 11) +
        rect(-50, 50, 100, 95, '#92634d', 10) +
        rect(-39, 55, 78, 84, '#b7835d', 6) +
        rep(5, (i) => line(`M-35 ${64 + i * 13}H35`, '#925433')) +
        (lean ? rect(-51, 97, 102, 62, '#db9e6d', 12) + line('M-38 124H37', '#f0cf9c', 2, '4 5') : '')
    )
  }
  const cushion = (x, y, k) =>
    at(
      x,
      y,
      shape('M-75 -20Q-22 -43 65 -22L85 8Q30 36 -81 14Z', '#5d4147') +
        shape('M-68 -26Q-14 -50 71 -28L82 9Q33 29 -76 13Z', fill('pillow')) +
        line('M-54 6Q26 -3 47 9M-48 -17L-37 -8M60 -16L54 -12', '#dd9963', 3),
      k
    )
  function bedding(s, c) {
    const tucked = c.rest === 'bed'
    if (!W.spread(s.bed))
      return (
        (s.bed === 'removed'
          ? ''
          : at(
              77,
              334,
              rect(-32, -50, 96, 107, '#294657', 7) +
                rect(-34, -55, 95, 102, '#246b76', 7) +
                rep(5, (i) => rect(-20, -45 + i * 18, 73, 8, '#46979b', 3)) +
                rect(0, -60, 16, 108, '#cf8350') +
                rect(0, -8, 16, 13, amber)
            )) +
        (c.rest === 'seat'
          ? at(
              290,
              261,
              shape('M-85 -4H87L183 147H-185Z', ink) +
                shape('M-77 -8H78L171 138H-172Z', '#996349') +
                shape('M-66 4H67L138 133H-138Z', '#d09868') +
                shape('M-83 4L-64 3L-124 134H-165ZM83 4L64 3L124 134H165Z', '#435265') +
                line('M-75 6L-148 133M75 6L148 133', '#8392a0', 3, '7 5') +
                rep(6, (i) => line(`M${-63 - i * 10} ${17 + i * 18}h${126 + i * 20}`, '#885243', 4)) +
                rect(118, 51, 30, 58, ink, 6) +
                rect(122, 51, 22, 24, red, 5) +
                rect(127, 57, 12, 6, '#ffae84', 2) +
                line('M-65 -5H68', '#f6c893', 4)
            )
          : '')
      )
    return at(
      300,
      0,
      shape('M-96 221H96L210 420H-210Z', ink) +
        shape('M-90 216H90L195 420H-195Z', '#d8bc80') +
        shape('M-83 221H83L178 420H-178Z', '#63768c') +
        rep(10, (i) => line(`M${-85 - i * 9} ${229 + i * 19}h${170 + i * 18}`, '#455571', 2)) +
        anim(
          'quilt',
          tucked
            ? shape('M-84 233Q-13 236 86 229L184 420H-179Z', fill('duvet')) +
                rep(
                  6,
                  (i) =>
                    line(`M${-90 - i * 15} ${252 + i * 29}q${90 + i * 15} 16 ${180 + i * 30} -3`, '#1c5c66', 3) +
                    line(`M${-90 - i * 15} ${254 + i * 29}q${90 + i * 15} 16 ${180 + i * 30} -3`, '#70bbb0', 2)
                ) +
                line('M-63 226L-109 420M67 224L127 421', '#175062', 5) +
                shape('M-92 220Q-2 228 92 220L99 239Q10 250 -96 241Z', '#ede1bc') +
                shape('M31 311L77 307L87 343L41 346Z', '#d9794a') +
                line('M36 314L74 310L83 339L44 343Z', cream, 2, '3 3')
            : rect(-96, 211, 193, 52, '#204755', 17) +
                rect(-88, 209, 184, 45, fill('duvet'), 12) +
                rep(2, (i) => rect(-47 + i * 83, 208, 12, 50, '#de9c60')) +
                oval(-86, 230, 21, 23, steel) +
                oval(-86, 230, 13, 15, '#5aa29e') +
                oval(-86, 230, 6, 7, ink)
        )
    )
  }
  function berth(s, meter) {
    const c = s.campShift
    const q = Camp.bay(s)
    const curtainInfo = Thermal.info(s)
    const rolled = s.locker === 'rear'
    return svg(
      s,
      rect(0, 0, 600, 420, fill('dusk')) +
        at(
          142,
          55,
          skyline(s, q, Camp.layout(s)) + (meter.water > 1 ? rect(20, 3, 560, 204, fill('fog')) : ''),
          0.52
        ) +
        shape('M0 0H600L451 64H142Z', fill('roof')) +
        rep(3, (i) => line(`M${22 + i * 46} ${6 + i * 20}H${576 - i * 46}`, '#0f223c', 7)) +
        shape('M0 0L149 59V262L0 401ZM600 0L451 59V262L600 401Z', '#344e63') +
        rep(2, (i) =>
          g(
            shape('M0 53L135 92V182L0 205Z', ink) +
              shape('M5 66L125 97V170L5 193Z', '#58819a') +
              shape('M10 74L53 87L24 187L5 191Z', '#80acc1') +
              line('M18 204L19 334M91 193L93 266M1 234L131 209', '#1c3448', 6) +
              rect(14, 218, 34, 6, '#6f8995', 3),
            `transform="translate(${i ? 600 : 0} 0) scale(${i ? -1 : 1} 1)"`
          )
        ) +
        rect(140, 170, 320, 95, ink) +
        mirror(300, 60, 90) +
        (c.shade ? at(80, 51, visor(s, 129, 26), 0.56) : '') +
        seat(212, c.rest === 'seat' ? 151 : 126, c.rest === 'seat') +
        seat(388, 126, false) +
        rect(269, 184, 65, 48, steel, 6) +
        rect(275, 189, 53, 21, '#0c2c31', 2) +
        label(301, 205, 15, lime, W.clock(s.t)) +
        shape('M139 258H462L632 420H-11Z', '#865e4c') +
        rep(7, (i) => line(`M${146 + 50 * i} 259L${100 * i} 420`, '#543e40', 4)) +
        rep(4, (i) => line(`M${108 - 35 * i} ${292 + i * 34}H${488 + 35 * i}`, '#b1805b', 3)) +
        line('M127 55H472', '#c0d1c7', 5) +
        anim(
          'drape',
          curtainInfo.owned
            ? curtain(140, curtainInfo.hung, false, curtainInfo.damp >= 2) +
                curtain(460, curtainInfo.hung, true, curtainInfo.damp >= 2)
            : ''
        ) +
        bedding(s, c) +
        anim(
          'cushion',
          c.head === 'rear'
            ? cushion(298, 377, 1.55)
            : c.head === 'front'
              ? cushion(300, c.rest === 'seat' ? 291 : 240, 0.94)
              : c.rest
                ? cushion(143, 323, 0.88)
                : ''
        ) +
        (rolled
          ? at(
              497,
              299,
              rect(0, 0, 100, 109, ink, 9) +
                rect(0, 0, 95, 98, '#982e31', 6) +
                rect(-2, -3, 100, 29, '#dd6040', 6) +
                rect(34, -10, 36, 9, ink) +
                rect(36, 16, 22, 27, amber)
            )
          : at(
              510,
              300,
              rect(-12, -6, 75, 86, '#5b4242', 9) +
                rect(-8, -10, 68, 74, '#d4a56c', 8) +
                rect(2, -5, 45, 46, '#ebe3ac', 2) +
                label(25, 21, 16, steel, '面包') +
                line('M16 35H34', red, 3)
            )) +
        at(
          548,
          247,
          oval(16, 15, 28, 24, ink) +
            oval(16, 15, 23, 19, cream) +
            rect(-14, 13, 48, 44, '#7eb7b1', 6) +
            oval(10, 14, 24, 9, cream) +
            oval(10, 14, 21, 6, '#84513c') +
            label(9, 46, 20, cream, '福') +
            breath(0, 7)
        ) +
        rect(241, 17, 118, 9, '#1b2837', 3) +
        rect(249, 20, 102, 7, cream, 3) +
        oval(300, 26, 178, 71, fill('glow')) +
        (meter.vent ? at(476, 199, breeze(0, 0, true), 0.57) : '')
    )
  }
  function counter(s) {
    const c = s.campShift
    const b = Camp.bay(s)
    const paid = c.kind === 'permit'
    return svg(
      s,
      blocks(s, 181) +
        rect(0, 195, 600, 225, fill('road')) +
        booth(20, 94, 2.2) +
        lamp(280, 38, 1.6) +
        snowbank(0, 314, 600) +
        rect(415, 296, 83, 124, ink) +
        rect(426, 295, 61, 125, steel) +
        rect(301, 69, 258, 255, ink, 17) +
        rect(307, 73, 245, 233, '#54888f', 15) +
        rect(318, 83, 222, 109, ink, 6) +
        rect(324, 90, 210, 96, '#0d323e', 5) +
        label(430, 118, 20, lime, paid ? '日票登记' : '背街路侧') +
        label(430, 157, 30, cream, paid ? '¥ ' + Parking.dayRate(s) : '未登记') +
        rect(324, 217, 207, 27, '#173245', 7) +
        rect(340, 224, 173, 8, ink) +
        (paid
          ? anim(
              'paper',
              rect(355, 227, 145, 129, cream) +
                label(428, 257, 18, steel, b.name + ' · ' + W.clock(s.t)) +
                rep(24, (i) => rect(373 + i * 4, 299, (i % 3) + 1, 24, ink)) +
                label(428, 284, 16, steel, Parking.hours(s) + ' 小时日票')
            )
          : cones(370, 366, 2.7) + cones(517, 381, 1.7)) +
        flakes(s, 29)
    )
  }
  globalThis.CampArt = Object.freeze({ lot, drive, wheel, glass, berth, counter })
})()

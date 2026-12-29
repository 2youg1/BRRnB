;(() => {
  'use strict'
  const ink = '#242336',
    oak = '#884637',
    red = '#ae4438',
    light = '#ffdd96',
    cream = '#ffebbe',
    gold = '#d89250',
    green = '#26605f'
  const group = (x, y, body, attr = '') => `<g transform="translate(${x} ${y})" ${attr}>${body}</g>`
  const shape = (d, fill, stroke = 'none', w = 2, attr = '') =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" ${attr}/>`
  const line = (d, k = ink, w = 2, a = '') => shape(d, 'none', k, w, a)
  const box = (x, y, w, h, k, r = 0, a = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${k}" ${a}/>`
  const spot = (x, y, r, k, a = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${k}" ${a}/>`
  const oval = (x, y, rx, ry, k) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${k}"/>`
  const text = (x, y, t, n = 16, k = cream, extra = '') =>
    `<text x="${x}" y="${y}" font-size="${n}" font-weight="700" fill="${k}" text-anchor="middle" ${extra}>${t}</text>`
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const grad = (name, top, bot) =>
    `<linearGradient id="ih-${name}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient>`
  const paint = (k) => 'url(#ih-' + k + ')'
  function frame(s, body) {
    const day = W.daylight(s)
    return `<svg viewBox="0 0 600 432" class="ih-picture" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>
    ${grad('night', day ? '#669cbb' : '#151e45', day ? '#ffd89c' : '#547096') + grad('wall', '#855045', '#db905b') + grad('jade', '#143848', '#397169') + grad('wood', '#b96440', '#643334') + grad('bell', '#f9e9aa', '#b2642c') + grad('cloth', '#f9e7bd', '#d4b497') + grad('wash', '#347987', '#87c6b1')}
    <radialGradient id="ih-glow"><stop stop-color="#ffdd82" stop-opacity=".6"/><stop offset="1" stop-color="#ffc966" stop-opacity="0"/></radialGradient>
    <pattern id="ih-paper" width="36" height="48" patternUnits="userSpaceOnUse">${line('M18 0 Q2 8 0 24 Q3 40 18 48 Q34 40 36 24 Q35 8 18 0M18 14 Q31 23 18 33 Q5 23 18 14', '#fff2af29', 1.5) + spot(18, 24, 3, '#ffe69839')}</pattern>
    <pattern id="ih-pine" width="30" height="62" patternUnits="userSpaceOnUse">${line('M5 0v30m0 8v24m17-46v37M14 3v17m0 7v35', '#33203225', 2)}</pattern>
    <pattern id="ih-flowers" width="42" height="33" patternUnits="userSpaceOnUse">${shape('M12 5l5 5 5-5 4 4-5 5 5 5-4 4-5-5-5 5-4-4 5-5-5-5z', '#ffd7a262') + spot(17, 14, 3, cream) + spot(37, 32, 2, light)}</pattern>
    </defs>${body}</svg>`
  }
  const wallpaper = (h = 432, k = 'wall') => box(0, 0, 600, h, paint(k)) + box(0, 0, 600, h, paint('paper'))
  const plank = (x, y, w, h, r = 0) => box(x, y, w, h, paint('wood'), r) + box(x, y, w, h, paint('pine'), r)
  const shade = (x, y) =>
    group(
      x,
      y,
      spot(0, 0, 109, paint('glow')) +
        box(-4, -158, 8, 142, ink) +
        box(-11, -28, 22, 18, gold, 2) +
        shape('M-14 -21H14L47 9V15H-47V9Z', green, ink, 3) +
        line('M-42 6H42', gold, 3) +
        oval(0, 16, 44, 7, '#f2b14f') +
        oval(0, 16, 23, 7, '#fff9b8') +
        spot(0, 24, 56, paint('glow'))
    )
  const mug = (x, y) =>
    group(
      x,
      y,
      line('M9 3q20 -6 14 9q-2 7-12 6', cream, 5) +
        box(-14, 0, 29, 25, cream, 5) +
        oval(0, 1, 14, 3, '#663e33') +
        line('M-14 8h28', green, 4) +
        line('M-4-3q10-7 2-14t2-14M5-3q9-7 3-12', '#fffdfa87', 3, 'class="ih-steam"')
    )
  const clock = (x, y, minute) =>
    group(
      x,
      y,
      spot(2, 5, 39, ink) +
        spot(0, 0, 39, gold) +
        spot(0, 0, 33, cream) +
        repeat(12, (i) => line('M0-27v4', oak, 2, 'transform="rotate(' + 30 * i + ')"')) +
        line('M0 3V-20', ink, 4, 'transform="rotate(' + minute / 2 + ')"') +
        line('M0 1V-26', red, 2, 'transform="rotate(' + minute * 6 + ')"') +
        spot(0, 0, 3, ink)
    )
  function outside(s, side) {
    const dark = !W.daylight(s)
    const snow = W.weather(s).precip
    const tower = [7, 14, 19, 20].includes(s.loc)
    const city = repeat(13, (i) => {
      const h = ((i * 39 + s.loc * 13) % 94) + 40
      return group(
        i * 41 - 8,
        184 - h,
        box(0, 0, 42, h, '#354964') +
          box(0, 0, 44, 5, '#c6d8e0') +
          repeat(3, (j) =>
            repeat(Math.floor(h / 20) - 1, (b) =>
              box(6 + 11 * j, 12 + b * 18, 6, 8, (b + j + i) % 5 === 3 || !dark ? '#5b7490' : '#ffc778')
            )
          )
      )
    })
    const landmark = tower
      ? shape('M340 177l8-111h32l7 111M349 65l15-39 15 39', '#2a3449') +
        box(344, 72, 40, 14, light) +
        line('M364 72v14', ink, 3)
      : [22, 10].includes(s.loc)
        ? group(270, 46, shape('M-35 0l19-2-11-13h8l21 11 23-2 5 6-3 3-55 3z', cream), 'class="ih-jet"')
        : repeat(2, (i) =>
            group(
              362 + 31 * i,
              0,
              box(0, 52 + i * 19, 16, 102, ink) +
                box(-2, 52 + i * 19, 20, 7, red) +
                line('M8 ' + (50 + i * 19) + 'q5-15 26-18q14-3 23-12', '#b5cdd583', 10, 'class="ih-steam"')
            )
          )
    const bus = group(
      46,
      128,
      box(0, 0, 160, 52, '#efc982', 7) +
        box(0, 28, 160, 15, '#ac4a38') +
        box(4, 1, 151, 4, '#fffdde', 3) +
        repeat(7, (i) => box(6 + 20 * i, 8, 16, 16, '#294460', 2)) +
        box(139, 5, 18, 34, ink, 2) +
        repeat(2, (i) => spot(26 + i * 99, 50, 11, ink) + spot(26 + i * 99, 50, 5, '#818899')) +
        spot(155, 39, 4, light),
      'class="ih-bus"'
    )
    const balcony =
      side === 0
        ? box(0, 178, 488, 30, '#36445e') +
          line('M0 186h488', '#9fbbc9', 4) +
          repeat(5, (i) => box(i * 124 + 16, 206, 20, 69, '#39415a')) +
          bus
        : side === 1
          ? box(0, 164, 488, 80, '#b9d3d5') +
            repeat(7, (i) =>
              group(
                24 + 62 * i,
                120 + (i % 2) * 30,
                shape('M0-34L-24 0H-12L-29 23H-15L-34 46H34L15 23H29L12 0H24Z', '#183b4b') +
                  line('M-22-1L0-34L22-1M-24 20l13-16', '#d5e7e7', 6) +
                  box(-3, 46, 6, 18, ink)
              )
            )
          : box(0, 170, 488, 96, '#355872') +
            repeat(15, (i) =>
              box((i * 199) % 432, 171 + ((i * 13) % 64), 20 + i, 2, i % 3 ? '#b5d0d6' : '#e9b470')
            )
    return (
      box(0, 0, 488, 250, paint('night')) +
      spot(92, 53, 23, dark ? '#ffe1a4' : '#fff0bf') +
      spot(92, 53, 71, paint('glow')) +
      shape('M0 146l80 -66 21 13 48 -29 19 14 45 -16 44 55 77 -27 33 29 40 -10 64 50v46H0Z', '#728099') +
      (side === 2 && tower ? '' : city) +
      landmark +
      balcony +
      repeat(snow ? 58 : 14, (i) =>
        spot(
          17 + ((i * 31) % 462),
          6 + ((i * 67) % 199),
          1 + (i % 3) * 0.65,
          '#e2eff6',
          'class="ih-flake" style="animation-delay:-' + i * 0.19 + 's"'
        )
      )
    )
  }
  const clerk = group(
    246,
    173,
    shape('M-76 124Q-76 63-43 51L-20 45H24L63 59Q78 67 80 124Z', '#203547', ink, 4) +
      shape('M-24 44L0 111L25 47Z', cream) +
      shape('M-14 57L0 69L14 57L0 95Z', red) +
      line('M-44 54L-26 77L-35 78L-9 113M43 54L29 74L39 75L13 115', '#477586', 5) +
      box(25, 81, 24, 13, light, 2) +
      line('M29 87h15', oak, 2) +
      box(-18, 32, 36, 23, '#d18460', 6) +
      spot(30, -28, 21, ink) +
      box(-45, -49, 87, 97, ink, 32) +
      spot(39, 10, 10, '#efae79') +
      spot(-40, 10, 10, '#efae79') +
      shape('M-35-11 Q-17-13 1-32Q17-9 36-11L35 16Q31 45 2 50 Q-33 44-35 15Z', '#f7bb88') +
      line('M-30-3q9-6 18 0M12-3q11-6 17 0', ink, 3) +
      group(0, 9, oval(-18, 0, 4, 5, ink) + oval(18, 0, 4, 5, ink), 'class="ih-blink"') +
      repeat(2, (i) => box(-35 + i * 39, 0, 31, 20, '#fffbea17', 8, 'stroke="#583539" stroke-width="3"')) +
      line('M-4 6h8M-9 31q8 8 18 0', '#743e35', 3) +
      line('M-33-26q18-15 33-16', '#655061', 4) +
      box(-72, 107, 41, 21, '#eca675', 10) +
      box(34, 108, 40, 22, '#f7bb88', 12)
  )
  const bell = group(
    112,
    306,
    oval(0, 41, 54, 11, '#452037') +
      oval(0, 36, 54, 11, ink) +
      box(-52, 26, 104, 12, ink, 4) +
      box(-4, -23, 8, 22, gold) +
      shape('M-44 28Q-41-8 0-9Q39-8 43 28Z', paint('bell'), oak, 3) +
      line('M-28 12q8-12 22-12', cream, 4) +
      box(-14, -26, 28, 7, light, 3, 'class="ih-knob"') +
      box(-45, 23, 90, 6, '#ffcf68', 3),
    'class="ih-bell"'
  )
  function desk(s, slip = false) {
    const c = s.innShift
    const sign = Shangnanze.lodging(s.loc)
    const board = group(
      343,
      101,
      box(5, 7, 229, 147, ink, 4) +
        plank(0, 0, 229, 147, 5) +
        box(10, 12, 209, 120, '#482c35') +
        repeat(3, (i) => {
          const p = Inn.profile(s, i)
          return group(
            46 + 69 * i,
            60,
            box(-32, -46, 64, 118, paint('wood')) +
              spot(0, -12, 6, ink) +
              spot(0, -14, 4, light) +
              (i === 2 ? line('M0-14q-28 25 0 32V40L9 49', light, 6) : line('M0-14L-2 22', cream, 3)) +
              box(-26, 3, 52, 56, c?.side === i ? light : i === 2 ? '#dc8653' : '#ece1b9', 5) +
              text(0, 27, p.num, 20, ink) +
              text(0, 47, Inn.sides[i], 15, oak) +
              spot(0, 10, 3, oak)
          )
        })
    )
    const scroll = group(
      153,
      18,
      box(0, 4, 308, 61, ink, 7) +
        box(0, 0, 308, 60, light, 5) +
        box(5, 5, 298, 50, '#6f3031', 4) +
        text(154, 41, sign, 32, light, 'letter-spacing="6"') +
        repeat(2, (i) => spot(17 + 274 * i, 29, 4, gold))
    )
    const wall =
      wallpaper(295, 'jade') +
      box(0, 242, 600, 48, ink) +
      box(0, 239, 600, 5, gold) +
      box(19, 74, 115, 170, ink) +
      box(22, 78, 108, 161, oak) +
      `<svg x="28" y="84" width="96" height="146" viewBox="0 0 160 243">${outside(s, 2)}</svg>` +
      line('M78 84V230M28 143H124', ink, 5) +
      scroll +
      board +
      clock(522, 47, W.minute(s)) +
      shade(75, 39)
    const plant = group(
      36,
      248,
      repeat(5, (i) =>
        shape(
          'M0 21Q-27-31 0-49Q16-36 0 21Z',
          i % 2 ? '#6a9971' : green,
          ink,
          2,
          'transform="rotate(' + (i * 34 - 60) + ')"'
        )
      ) +
        box(-22, 3, 47, 38, red, 8) +
        box(-27, 1, 56, 12, gold, 3)
    )
    const ledge =
      shape('M0 287H600V432H0Z', paint('wood')) +
      repeat(6, (i) => line('M0 ' + (300 + i * 22) + 'h600', '#642b3644', 1.5)) +
      box(0, 390, 600, 42, '#743334') +
      box(0, 390, 600, 6, light) +
      box(0, 402, 600, 2, gold) +
      repeat(7, (i) =>
        shape('M0-10l10 10-10 10-10-10Z', gold, 'none', 0, 'transform="translate(' + (28 + 90 * i) + ' 421)"')
      )
    const book = group(
      184,
      309,
      box(-8, 2, 206, 75, ink, 3) +
        box(-4, 0, 197, 70, cream, 3) +
        line('M94 1v69', '#aa9071', 3) +
        repeat(4, (i) => line('M5 ' + (16 + 13 * i) + 'h175', '#9c776a', 1)) +
        text(50, 30, '住 客 簿', 17, oak) +
        shape('M114 16l68 33-7 8-65-33-12-11Z', green) +
        line('M138 26l37 19', light, 3),
      'transform-origin="280 330"'
    )
    const slot = group(
      440,
      310,
      box(-12, 7, 144, 68, ink, 7) +
        plank(-14, 3, 140, 66, 5) +
        box(-8, 12, 128, 13, ink, 3) +
        text(56, 55, '还 钥 匙', 20, light)
    )
    const returned = slip
      ? group(
          280,
          297,
          box(-90, -19, 180, 110, cream, 3) +
            repeat(4, (i) => line('M-78 ' + (2 + 18 * i) + 'h151', '#ca9975', 1)) +
            group(
              0,
              38,
              box(-45, -24, 90, 48, 'none', 3, 'stroke="#b6352f" stroke-width="5"') +
                text(0, 9, '已 退', 24, red),
              'class="ih-stamp"'
            )
        )
      : ''
    return frame(s, wall + clerk + plant + ledge + mug(390, 265) + bell + book + slot + returned)
  }
  function card(s, p, back = false) {
    const old = p.side === 2
    const face =
      box(0, 0, 206, 111, old ? '#d38f51' : back ? '#ffe8ba' : '#285855', 9) +
      box(5, 5, 196, 101, 'none', 6, 'stroke="' + (back ? oak : light) + '" stroke-width="2"') +
      (old ? spot(20, 21, 7, oak) : '') +
      (back
        ? box(11, 17, 184, 20, ink) +
          text(103, 62, old ? '顶楼木牌 · 交前台' : '离店交卡 · 含停车', 17, ink) +
          text(103, 88, old ? '不另收押金' : '押 ¥' + p.deposit + ' · 原路退', 17, red)
        : text(103, 32, Shangnanze.lodging(s.loc), 17, cream) +
          text(103, 79, p.num, 43, light) +
          line('M36 91H170', gold, 3))
    return `<svg viewBox="0 0 206 111" aria-hidden="true" class="ih-card">${face}</svg>`
  }
  function hallway(s, exits) {
    const doors = repeat(3, (i) => {
      return group(
        27 + i * 189,
        75,
        box(-7, -8, 174, 261, ink, 4) +
          box(-2, -4, 164, 256, gold, 3) +
          plank(4, 2, 152, 247) +
          box(14, 12, 132, 218, 'none', 3, 'stroke="#7d3d34" stroke-width="4"') +
          box(43, 35, 74, 37, ink, 6) +
          box(45, 36, 70, 32, light, 4) +
          text(80, 60, exits[i], 23, ink) +
          spot(80, 88, 5, ink) +
          spot(81, 88, 2, light) +
          box(119, 107, 26, 66, ink, 6) +
          box(124, 113, 16, 24, green, 3) +
          spot(132, 119, 4, light) +
          box(101, 141, 38, 8, gold, 2) +
          box(30, 183, 100, 29, '#492b37', 1) +
          repeat(3, (j) => box(32, 186 + j * 9, 96, 4, oak)) +
          box(0, 248, 159, 7, ink) +
          line('M8 250H153', i === 1 ? '#ffd581' : '#754450', 3) +
          shade(80, -58)
      )
    })
    return frame(
      s,
      wallpaper(334, 'jade') +
        box(0, 168, 600, 166, '#653737') +
        box(0, 168, 600, 6, gold) +
        box(0, 330, 600, 102, '#712938') +
        repeat(3, (i) => line('M0 ' + (352 + i * 11) + 'h600', i === 1 ? light : gold, i === 1 ? 3 : 1)) +
        repeat(13, (i) => line('M' + i * 48 + ' 415l24 -25 24 25-24 22Z', '#a95844', 3)) +
        doors
    )
  }
  function curtains(r, width = 490, h = 250) {
    const spread = r.curtain ? width / 2 : 48
    const piece = repeat(2, (i) =>
      group(
        i ? width - spread : 0,
        0,
        box(0, 0, spread, h, '#592e40') +
          repeat(Math.ceil(spread / 22), (j) =>
            box(j * 22, 0, Math.min(16, spread - j * 22), h, j % 2 ? '#9c4740' : '#813443', 5)
          ) +
          line('M0 ' + (h - 23) + 'h' + spread, gold, 5) +
          line('M0 ' + (h - 14) + 'h' + spread, light, 2),
        'class="ih-fabric"'
      )
    )
    return piece + box(-6, -8, width + 12, 7, gold, 3)
  }
  const lamp = (x, y) =>
    group(
      x,
      y,
      spot(0, 0, 106, paint('glow')) +
        box(-6, -12, 12, 77, gold) +
        oval(0, 65, 29, 8, oak) +
        oval(0, 61, 25, 6, light) +
        shape('M-23-37H23L39 13H-39Z', light, oak, 3) +
        line('M-31 2H30', red, 5) +
        line('M19 14v24', ink, 2) +
        spot(19, 40, 4, gold)
    )
  const cat = (x, y) =>
    group(
      x,
      y,
      oval(0, 23, 44, 15, ink) +
        oval(0, 9, 39, 24, gold) +
        line('M33 1q20-33-11-27', gold, 10) +
        shape('M-38-3l-2-26 15 11H-11L2-29L1-5Q4 19-18 19T-38-3', light, oak) +
        line('M-33-2q5 6 10 0M-18-2q5 6 10 0M-24 6h7', ink, 2)
    )
  const edgeY = (pos) => 243 + 30 * pos
  function bed(s) {
    const r = s.innRoom,
      p = Inn.profileHere(s)
    const art = group(
      34,
      30,
      box(0, 0, 122, 96, ink) +
        box(5, 5, 112, 86, gold) +
        box(11, 11, 100, 74, cream) +
        spot(78, 38, 16, red) +
        shape('M12 66l31 -27 18 18 24 -9 26 28v8H12Z', green)
    )
    const win = group(
      354,
      14,
      box(-10, -5, 249, 165, ink, 7) +
        `<svg viewBox="0 0 450 249" width="230" height="142">${outside(s, r.side)}</svg>` +
        line('M116 0v144M0 62h230', ink, 5) +
        curtains(r, 230, 180) +
        box(-8, 143, 246, 9, oak)
    )
    const headboard =
      plank(92, 144, 403, 119, 19) +
      box(108, 157, 370, 82, green, 14) +
      repeat(10, (i) => spot(132 + 36 * i, 178 + (i % 2) * 24, 4, '#153447')) +
      box(90, 144, 407, 5, gold, 3)
    const table = group(
      22,
      245,
      plank(0, 0, 102, 117, 4) +
        box(-7, -9, 118, 11, gold, 3) +
        box(7, 11, 87, 33, oak, 5) +
        box(35, 24, 34, 6, light, 2) +
        lamp(38, -76) +
        box(71, -36, 32, 28, green, 5) +
        spot(87, -23, 11, cream) +
        line('M88-30v9h6', ink, 2)
    )
    const pillows = group(
      r.pillow === 'wall' ? 164 : r.pillow === 'window' ? 295 : 234,
      183,
      shape(
        'M-6 3Q6-8 84 0L141-7Q156-3 146 21L151 36Q149 57 116 52Q57 59 17 50L-8 58L-3 33Z',
        paint('cloth'),
        oak
      ) +
        line('M5 10Q37 15 77 5M91 43Q125 36 140 40', '#cf936f', 2) +
        line('M16 3v45M23 2v46', green, 3),
      'class="ih-pillow"'
    )
    const mattress =
      shape(
        'M111 233Q116 206 156 204H455Q484 207 487 228L541 383Q539 412 506 414H82Q42 411 48 382Z',
        '#965444',
        ink,
        4
      ) +
      shape(
        'M111 220Q117 206 140 201H452Q484 206 488 226L529 360Q530 384 511 391H73Q53 387 56 365Z',
        paint('cloth'),
        ink
      )
    const [l, u] = r.ends.map(edgeY)
    const fold = 'M115 ' + l + 'Q266 ' + (l + u) / 2 + ' 475 ' + u + 'L512 387Q372 405 70 387Z'
    const quilt =
      shape('M118 228Q276 239 473 228L505 380Q260 393 77 380Z', '#e8d4a2', oak) +
      shape(fold, r.wool ? '#794549' : green, ink, 2, 'class="ih-duvet"') +
      shape(fold, paint('flowers'), 'none', 0, 'class="ih-print"') +
      repeat(5, (i) => line('M' + (140 + 82 * i) + ' 239l' + (i - 2) * 8 + ' 138', '#9c795743', 1.6)) +
      line('M114 ' + l + 'L476 ' + u, cream, 15, 'class="ih-hem"') +
      line('M114 ' + l + 'L476 ' + u, red, 3, 'class="ih-piping" stroke-dasharray="9 4"') +
      (r.wool ? line('M121 378H482', gold, 8) : '')
    const rails = r.inspected
      ? repeat(2, (i) =>
          group(
            i ? 472 : 117,
            0,
            box(-21, 221, 42, 167, ink, 14) +
              box(-12, 229, 24, 150, '#ffffff1e', 7) +
              repeat(5, (j) => spot(0, edgeY(j), 3, light)) +
              group(
                0,
                edgeY(p.marks[i]),
                line('M-39 0h78', cream, 4) + shape('M-43 -11l15 11-15 11ZM43-11L28 0L43 11Z', light),
                'class="ih-mark ih-mark-' + i + '"'
              ) +
              group(
                0,
                edgeY(r.ends[i]),
                box(
                  -24,
                  -12,
                  48,
                  24,
                  p.marks[i] === r.ends[i] ? '#93dfbd' : gold,
                  6,
                  'stroke="#302435" stroke-width="3"'
                ) + line('M-8-5V5M0-5V5M8-5V5', oak, 3),
                'class="ih-grip ih-grip-' + i + '"'
              )
          )
        )
      : ''
    const tag = !r.inspected
      ? group(
          274,
          288,
          box(-1, 2, 68, 72, ink, 5) +
            box(0, 0, 64, 68, cream, 4) +
            line('M8 12h48M8 18h48M8 55h48', gold, 2) +
            text(32, 43, '换洗', 19, green),
          'class="ih-tag"'
        )
      : !r.linen && !p.fabric
        ? oval(206, 310, 43, 18, '#364c6a5a')
        : ''
    const floor =
      box(0, 282, 600, 150, oak) + box(0, 283, 600, 149, paint('pine')) + box(118, 283, 365, 149, '#812e3a')
    return frame(
      s,
      wallpaper() +
        floor +
        win +
        art +
        clock(258, 78, W.minute(s)) +
        headboard +
        table +
        mattress +
        pillows +
        quilt +
        tag +
        rails +
        (StreetCat.home(s)
          ? cat(553, 289)
          : group(
              545,
              350,
              shape('M-3-19h33l1 62H-9Z', ink) + box(-5, -4, 34, 14, red) + box(1, -9, 21, 4, gold)
            ))
    )
  }
  function glass(s) {
    const r = s.innRoom
    const side = r.side
    const pane = group(
      55,
      20,
      '<svg width="488" height="250" overflow="hidden">' +
        outside(s, side) +
        '</svg>' +
        repeat(4, (i) => box(34 + i * 128, 0, 22, 242, '#fff8e20e', 1, 'transform="skewX(-18)"')) +
        line('M244-8v252M0 78h488', ink, 12) +
        box(-3, 0, 490, 248, 'none', 0, 'stroke="#261d2a" stroke-width="12"') +
        line('M244 166l' + (r.sealed ? '0 28' : '31 -3'), light, 11) +
        spot(244, 166, 8, gold) +
        box(-21, 248, 530, 23, paint('wood')) +
        box(-24, 249, 537, 6, light) +
        curtains(r, 488, 249)
    )
    const radiator = group(
      94,
      311,
      box(2, 5, 426, 102, ink, 6) +
        repeat(12, (i) =>
          group(
            i * 36,
            0,
            box(0, 0, 28, 106, cream, 8) + box(9, 11, 10, 82, '#a0866e', 6) + box(5, 0, 9, 8, light, 2)
          )
        ) +
        line('M-47 120V28H0M404 77h62v48', ink, 13) +
        group(
          447,
          30,
          spot(0, 0, 35, ink) +
            spot(0, 0, 30, red) +
            repeat(6, (i) => line('M0 0V-21', gold, 5, 'transform="rotate(' + 60 * i + ')"')) +
            spot(0, 0, 10, cream) +
            line('M0-33V-17', light, 4, 'transform="rotate(' + (r.valve - 1) * 72 + ')"'),
          'class="ih-valve"'
        ) +
        (r.valve && Inn.ambient(s).severity < 3
          ? repeat(5, (i) =>
              line('M' + (75 + 56 * i) + ' -6q-9-11 0-28t0-26', '#f7d78988', 4, 'class="ih-steam"')
            )
          : '')
    )
    return frame(s, wallpaper(432, 'jade') + pane + radiator + mug(443, 238))
  }
  function sink(s) {
    const r = s.innRoom
    const info = Inn.supply(s)
    const tiles = repeat(7, (j) =>
      repeat(11, (i) => box(56 * i, 57 * j, 53, 54, (i + j) % 2 ? '#4a8e8a' : '#509892', 4))
    )
    const mirror = group(
      40,
      18,
      box(0, 0, 303, 202, ink, 16) +
        box(6, 6, 291, 188, gold, 14) +
        box(11, 11, 282, 178, paint('wash'), 8) +
        line('M65 26l-34 58M145 26L52 175M271 99l-45 75', '#d4ffeb61', 18) +
        (r.washed ? box(11, 11, 282, 178, '#ebfff599', 8) : '') +
        box(95, 80, 115, 56, ink, 8) +
        text(
          152,
          119,
          info.blocked ? '停水' : info.temperature + '°C',
          29,
          info.temperature >= 42 ? '#ffc173' : cream
        )
    )
    const basin = group(
      0,
      263,
      box(-4, 6, 607, 180, paint('wood')) +
        shape('M17 18L341 18L365 112Q366 135 340 138H29Q4 134 3 117Z', cream, ink, 3) +
        oval(180, 80, 143, 45, '#d6c295') +
        oval(180, 89, 106, 27, '#98bcb1') +
        oval(178, 94, 12, 7, ink) +
        line('M167 31V-5Q166-35 194-35H223V-3', ink, 28) +
        line('M167 31V-5Q166-35 194-35H223V-3', '#ecc581', 20) +
        line('M220 1v85', '#bfedffac', 7, 'class="ih-stream"') +
        oval(220, 90, 17, 6, '#c3edffb2') +
        box(74, 8, 190, 15, ink, 6) +
        box(79, 10, 91, 10, '#4093be', 4) +
        box(170, 10, 90, 10, '#b94332', 4) +
        box(72 + r.tap * 22, -2, 21, 34, light, 5, 'stroke="#513339" stroke-width="3"')
    )
    const pitcher = group(
      390,
      174,
      box(11, -60, 145, 35, ink, 7) +
        line('M26-44h111', cream, 8) +
        box(30, -44, 90, 127, r.washed ? '#918377' : cream, 5) +
        line('M30 51h90M30 62h90', red, 5) +
        group(
          0,
          54,
          box(0, 13, 86, 128, ink, 18) +
            box(2, 14, 80, 122, '#d46545', 16) +
            line('M76 27q51-7 41 41t-33 27', light, 14) +
            box(6, 4, 73, 18, cream, 6) +
            box(22, -6, 44, 15, gold, 6) +
            box(-4, 52, 94, 50, cream, 6) +
            text(43, 83, r.jug + ' ml', 18, oak),
          'class="ih-pot"'
        ) +
        group(
          103,
          124,
          box(0, 0, 69, 85, '#d7f3ea72', 10, 'stroke="#f9ffe8" stroke-width="4"') +
            box(5, 78 - r.cup / 4, 59, r.cup / 4, '#87d8e5', 6) +
            line('M3 19h20M3 48h20', cream, 3) +
            text(34, 70, r.cup, 20, ink)
        )
    )
    return frame(s, box(0, 0, 600, 432, '#36676e') + tiles + mirror + basin + pitcher)
  }
  const alarm = (x, y, m) =>
    group(
      x,
      y,
      box(-92, 77, 23, 38, ink, 5, 'transform="rotate(12)"') +
        box(76, 72, 23, 38, ink, 5, 'transform="rotate(-12)"') +
        spot(0, 8, 122, ink) +
        spot(0, 0, 122, red) +
        spot(0, 0, 110, light) +
        spot(0, 0, 102, cream) +
        repeat(60, (i) =>
          line(i % 5 ? 'M0 -99v4' : 'M0 -99v9', ink, i % 5 ? 1 : 3, 'transform="rotate(' + 6 * i + ')"')
        ) +
        repeat(12, (i) =>
          text(Math.sin((Math.PI * i) / 6) * 78, 7 - Math.cos((Math.PI * i) / 6) * 78, i || 12, 19, ink)
        ) +
        line('M0 -46V8', red, 8, 'class="ih-hours" transform="rotate(' + m / 2 + ')"') +
        line('M0 -69V10', green, 5, 'class="ih-minutes" transform="rotate(' + m * 6 + ')"') +
        spot(0, 0, 8, red) +
        box(-39, 26, 78, 31, ink, 5) +
        text(0, 49, W.hm(m), 20, light, 'class="ih-time"')
    )
  function lampScene(s, m) {
    const r = s.innRoom
    const boards = repeat(2, (i) =>
      group(
        40 + 160 * i,
        45,
        box(4, 4, 129, 97, '#401f36', 8) +
          box(0, 0, 129, 97, cream, 8) +
          box(9, 10, 111, 78, 'none', 4, 'stroke="#d28d53" stroke-width="3"') +
          line('M45 35v23M83 35v23', ink, 9) +
          spot(105, 20, 5, i === r.plug ? '#43ae90' : oak) +
          (i === r.plug
            ? box(26, 19, 75, 64, ink, 9) + box(30, 20, 67, 59, green, 9) + text(64, 57, '5W', 23, light)
            : r.probes & (1 << i) && Inn.profileHere(s).slot !== i
              ? line('M16 19l96 62M16 81l96-62', red, 11)
              : '') +
          text(64, 123, i ? '写字台' : '床 头', 18, cream)
      )
    )
    const plug =
      r.plug >= 0 ? line('M' + (105 + 160 * r.plug) + ' 108V194Q250 252 163 275Q104 283 98 355', ink, 7) : ''
    const phone = group(
      31,
      302,
      box(0, 5, 118, 90, ink, 9) +
        box(6, 12, 106, 68, green, 4) +
        text(59, 55, W.power(s).percent + '%', 26, cream) +
        (r.plug >= 0 ? line('M12 65h94', light, 5) : ''),
      'class="ih-phone"'
    )
    const drawer = group(
      211,
      348,
      box(-36, 0, 370, 70, ink, 6) +
        plank(-31, 6, 360, 58, 6) +
        box(90, 22, 86, 22, gold, 4) +
        shape('M208 38l69 3-4 29-70-6z', cream) +
        text(240, 60, '留 言', 15, red),
      'class="ih-paper-drawer"'
    )
    return frame(
      s,
      wallpaper(310, 'jade') +
        box(0, 275, 600, 157, paint('wood')) +
        box(0, 273, 600, 9, light) +
        boards +
        lamp(361, 53) +
        plug +
        alarm(450, 185, m) +
        mug(216, 246) +
        phone +
        drawer
    )
  }
  globalThis.InnArt = Object.freeze({ desk, card, hallway, bed, glass, sink, lampScene, edgeY })
})()

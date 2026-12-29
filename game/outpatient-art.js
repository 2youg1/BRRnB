;(() => {
  'use strict'
  const ink = '#18213a',
    sand = '#ffdda4',
    rice = '#fff1c1',
    gold = '#f1ad51',
    red = '#b94738',
    mint = '#9ce7d3',
    sea = '#296361',
    deep = '#123541',
    paper = '#f4dbac',
    white = '#efefda'
  const round = Math.round
  const palettes = {
    19: ['#275773', '#4b858e', '#8cb4af', '#654041', '#af6844', '#6a4141'],
    9: ['#2f625a', '#558074', '#99b792', '#4d3532', '#a35832', '#653231'],
    3: ['#4e5069', '#657790', '#babaad', '#46324a', '#98583f', '#572d3b'],
  }
  function edge(c, x, y, w, h, fill, top = '#ffeaab', shade = '#513742') {
    c.rect(x - 1, y - 1, w + 2, h + 3, ink)
    c.rect(x, y, w, h, fill)
    c.rect(x, y, w, 1, top)
    c.rect(x, y + 1, 1, h - 2, top)
    c.rect(x + w - 2, y + 1, 2, h - 1, shade)
    c.rect(x, y + h - 2, w, 2, shade)
  }
  function sprout(c, x, y, l, tint = sea) {
    const a = l * 1.45
    c.shape(
      [x, y + 0.65 * a, x - a * 0.1, y - a * 0.58, x - a * 1.1, y - a * 0.85, x - a * 0.93, y - a * 0.03],
      tint
    )
    c.shape([x, y + 0.52 * a, x + 0.32 * a, y - a * 0.83, x + a * 1.2, y - a * 1.14, x + a, y - 0.2 * a], tint)
    c.line(x, y + 0.09 * a, x, y + 0.89 * a, tint, Math.max(1, round(l * 0.52)))
    c.line(x - a * 0.64, y + 0.86 * a, x + a * 0.64, y + 0.86 * a, tint, 2)
  }
  function shadow(c, x, y, w, h) {
    c.rect(x + 1, y + 4, w + 2, h + 1, '#2015256c')
    c.rect(x + 4, y + 5, w + 3, h + 3, '#20152536')
  }
  function screw(c, x, y) {
    c.ellipse(x, y, 2, 2, ink)
    c.ellipse(x, y, 1, 1, '#a8aea0')
    c.line(x - 1, y + 1, x + 1, y - 1, '#505666')
  }
  function clock(c, x, y, s) {
    for (const [r, color] of [
      [25, ink],
      [23, '#b47754'],
      [21, '#ffcd7b'],
      [19, '#604034'],
      [18, '#ffdfa1'],
    ])
      c.ellipse(x, y, r, r, color)
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * i) / 6
      c.line(x + Math.sin(a) * 14, y - Math.cos(a) * 14, x + Math.sin(a) * 16, y - Math.cos(a) * 16, ink)
    }
    for (const [i, len, k] of [
      [W.minute(s) / 720, 9, 2],
      [W.minute(s) / 60, 13, 1],
    ]) {
      c.line(x, y, x + Math.sin(i * 2 * Math.PI) * len, y - Math.cos(i * 2 * Math.PI) * len, ink, k)
    }
    c.ellipse(x, y, 2, 2, red)
  }
  function lamp(c, x, y, k = 1) {
    c.line(x, 0, x, y, ink, 3)
    c.line(x - 1, 0, x - 1, y, '#987459')
    c.placed(x, y, k, () => {
      edge(c, -6, -2, 12, 9, '#91624e')
      c.shape([-8, 2, 8, 2, 22, 13, -22, 13], ink)
      c.shape([-7, 3, 7, 3, 18, 12, -18, 12], '#346467')
      c.shape([-7, 3, -3, 3, -9, 12, -17, 12], '#6c9690')
      c.rect(-23, 12, 46, 4, ink)
      c.rect(-21, 13, 42, 2, gold)
      c.ellipse(0, 16, 13, 3, '#fff6b1')
      c.halo(0, 20, 44, '#ffbf5799')
      c.halo(0, 18, 19, '#ffe379a1')
    })
  }
  function cabinet(c, g, x, y, w, h) {
    const { rect, rand, patch, pick, fade } = c
    const { pal } = g
    edge(c, x, y, w, h, pal[3], '#c29568', '#352737')
    for (let a = x + 5; a < x + w - 20; a += 48) {
      for (let b = y + 6; b < y + h - 18; b += 30) {
        const length = Math.min(44, x + w - a - 3)
        edge(c, a, b, length, 26, pal[1], pal[2], pal[0])
        if (b > y + h * 0.52 && g.p.kind !== 'fill') {
          edge(c, a + length / 2 - 9, b + 5, 17, 8, '#ba8242')
          rect(a + length / 2 - 7, b + 7, 13, 3, '#f9d7a3')
          rect(a + length / 2 - 4, b + 8, 7, 1, '#8c6564')
          rect(a + length / 2 - 7, b + 15, 14, 4, ink)
          rect(a + length / 2 - 6, b + 15, 12, 2, '#c59866')
          patch(a + 2, b + 2, length - 6, 20, ['#182a3633', '#fff2e71b'], 18)
        } else {
          rect(a + 1, b + 1, length - 3, 22, deep)
          for (let i = a + 3; i < a + length - 8; i += 9) {
            const tint = pick(['#9a4e32', '#c48950', '#529586', '#995447', '#6a8bae'])
            const hi = rand(7) + 9
            edge(c, i, b + 22 - hi, 7, hi, tint, '#e8cc9f', '#322e3e')
            rect(i + 1, b + 19 - hi, 5, 3, '#ddd9b4')
            rect(i + 1, b + 25 - hi, 5, 4, '#f0dfbc')
            rect(i + 2, b + 26 - hi, 3, 1, tint)
          }
          fade(a + 1, b + 1, length - 3, 22, '#9bf0f522', '#cdc3bd26')
          c.line(a + 18, b + 1, a + 6, b + 21, '#ffe39b29', 4)
          c.line(a + 22, b + 1, a + 10, b + 21, '#ffde9a29')
        }
      }
    }
    fade(x, y, w, h, '#191c362a', '#2b17222f')
  }
  function sprig(c, x, y, k = 1) {
    c.placed(x, y, k, () => {
      for (let i = 0; i < 13; i++) {
        const u = c.rand(44) - 22,
          v = -c.rand(29) - 29
        c.line(0, -15, u, v, '#27514a', 2)
        c.shape(
          [u, v, u + 8, v - 9, u + 5, v - 1, u, v + 3, u - 6, v - 3, u - 6, v - 7],
          c.pick(['#4f8e66', '#83a554', '#34765b'])
        )
        c.line(u, v, u + 4, v - 4, '#a8c064')
        if (i % 3 === 0) {
          c.ellipse(u, v + 1, 3, 3, '#913a3c')
          c.ellipse(u, v, 2, 2, '#ef6c3c')
          c.dot(u - 1, v - 1, '#ffd675')
        }
      }
      edge(c, -12, -21, 24, 20, '#b46541', sand, '#683334')
      c.rect(-9, -19, 4, 16, '#e39c5a')
      c.rect(-10, -12, 21, 2, '#d38d5d')
      edge(c, -15, -25, 30, 6, '#cf8153')
    })
  }
  function walls(c, g) {
    const { w, d, pal, s, small, night } = g
    const { rect, line, patch, fade } = c
    rect(0, 0, w, d, pal[0])
    for (let i = 0; i < w; i += 24)
      for (let j = 0; j < d; j += 16) {
        rect(i + 1, j + 1, 23, 15, pal[1])
        rect(i + 2, j + 1, 22, 1, pal[2])
        rect(i + 2, j + 2, 1, 10, '#edf9cd42')
        patch(i + 2, j + 2, 21, 13, ['#faefcb26', '#2024341b'], 7)
      }
    const x = round(w * (small ? 0.24 : 0.282)),
      a = round(w * (small ? 0.51 : 0.405))
    c.window = { x, y: 16, w: a, h: d - 27 }
    edge(c, x - 5, 8, a + 10, d - 16, pal[3], '#b98f66', ink)
    rect(x, 14, a, d - 30, '#617d90')
    const winW = Math.max(a, (d - 12) * 1.95)
    const crop = s.loc === 19 ? 0.16 : s.loc === 3 ? 0.6 : 0.48
    c.clip([x, 14, x + a, 14, x + a, d - 16, x, d - 16], () => {
      CampPixel.district(c, s, x - (winW - a) * crop, 14, winW, d - 30, !night)
      fade(x, 15, a, d - 30, '#d0d8e329', '#bdcfda45')
      fade(x, d - 39, a, 22, '#c7e9e300', '#ddf7f1ac')
      patch(x, d - 30, a, 15, ['#f5f6ff88', '#d6edf193'], a * 0.8, 3, 2)
      for (let j = 0; j < a; j += 28) line(x + j, 15, x + j - 104, d - 15, '#f9fbff11', c.rand(8) + 4)
    })
    for (let i = 0; i <= 3; i++) edge(c, x + (a * i) / 3 - 2, 13, 4, d - 25, '#68463f', '#dfa86b', ink)
    edge(c, x, 13 + d * 0.23, a, 4, '#87544a', '#e3ab73', ink)
    edge(c, x - 9, d - 19, a + 18, 6, '#7e574c')
    if (small) cabinet(c, g, w * 0.765, 17, w * 0.235, d - 16)
    else cabinet(c, g, w * 0.74, 14, w * 0.26, d - 15)
    fade(0, 0, w, d, night ? '#191e4e6b' : '#20273736', '#38314b0a')
    edge(c, -2, 0, w + 4, 13, pal[3], pal[4], ink)
    for (let i = 5; i < w; i += 15) rect(i, 3, 9, 2, '#e8af7330')
    edge(c, -3, d - 19, w + 6, 19, pal[3], '#f0a95c', '#291e30')
    rect(0, d - 15, w, 1, '#c77c50')
    for (let i = 4; i < w; i += 13) rect(i, d - 13, 2, 12, '#372438')
    if (!small) {
      clock(c, w * 0.835, 61, s)
      sprig(c, w * 0.34, d - 1, 0.93)
    }
    lamp(c, w * (small ? 0.705 : 0.68), small ? 43 : 26, small ? 0.65 : 1)
    if (!small) lamp(c, w * 0.137, 22, 0.88)
    if (s.loc === 9) sprig(c, w * 0.946, d - 1, small ? 0.7 : 1)
  }
  function planks(c, g) {
    const { w, h, d, pal } = g
    const { rect, line, fade, patch, rand } = c
    rect(0, d - 2, w, h - d + 2, ink)
    for (let j = d + 2; j < h; j += 27) {
      rect(0, j, w, 26, pal[4])
      rect(0, j, w, 1, '#ffcf84aa')
      rect(0, j + 24, w, 2, pal[5])
      for (let i = 0; i < w / 6; i++)
        rect(rand(w), j + rand(24), rand(39) + 3, 1, c.pick(['#ffcd7d42', '#28153141', '#ffc37529']))
      patch(0, j + 1, w, 23, ['#ffdf8938', '#210d2b40'], w / 4, 3)
    }
    for (let i = -1; i <= 5; i++) {
      let a = (w * i) / 4
      line(a, d, a + (a - w * 0.5) * 0.18, h, '#42202b88')
      line(a + 1, d, a + 1 + (a - w * 0.5) * 0.18, h, '#cc89523d')
    }
    fade(0, d, w, h - d, '#f0aa5812', '#220f28c9')
    rect(0, d, w, 2, sand)
    for (let j = 0; j < w; j += 68) screw(c, j + 13, d + 6)
    c.halo(w * 0.55, d - 30, 184, '#ffdc732d')
  }
  function crane(c, x, y, lift = 0) {
    c.placed(x, y, 1, () => {
      c.shape([-17, -11, -5, -4, 1, -6, 12, -20, 20, -14, 13, -15, 8, -2, 1, 1, -6, -1], ink)
      c.shape([-15, -9, -4, -3, 2, -5, 12, -18, 18, -15, 12, -16, 7, -3, 0, 0, -6, -2], rice)
      c.shape([0, -1, -12, -20 - lift, 4, -9], sand)
      c.shape([0, -1, -3, -7, 16, -4 + lift], white)
      c.line(-11, -19 - lift, -4, -7, '#fffad4')
      c.dot(13, -16, ink)
      c.line(1, -2, 7, -3, '#d58e5a')
    })
  }
  function person(c, g, t) {
    const { actor, p, stage } = g
    if (!actor) return
    const { x, y, k } = actor
    const doctor = stage === 'desk' || stage === 'receipt'
    const drug = doctor && p.kind === 'fill'
    const gray = doctor && !drug
    const coat = doctor ? '#dce6d8' : g.s.loc === 3 ? '#5da6aa' : '#65b7b1'
    const seam = doctor ? '#809da1' : '#39737a'
    const top = gray ? '#465765' : drug ? '#884646' : '#44313c'
    const { rect, shape, ellipse, line, path } = c
    const glove = doctor ? '#9dd8cf' : '#f3ba84',
      gloveShade = doctor ? '#599fa6' : '#b46756'
    c.placed(x, y, k, () => {
      const breath = round(Math.sin(t * 0.0025))
      const reach = t ? round(3 + Math.sin(t * 0.002) * 3) : 0
      ellipse(0, -1, 76, 6, '#1e1c3266')
      shape([-62, 0, -57, -28, -47, -43, -22, -54, 22, -54, 47, -43, 57, -28, 62, 0], ink)
      shape([-58, 0, -54, -29, -44, -41, -21, -51, 21, -51, 44, -41, 54, -29, 58, 0], coat)
      for (const j of [-1, 1]) {
        c.ctx.save()
        c.ctx.scale(j, 1)
        shape([24, -49, 45, -40, 54, -26, 57, -1, 35, 1, 38, -17], seam)
        shape([30, -37, 44, -37, 51, -25, 42, -24], coat)
        shape([4, -14, 24, -51, 32, -40, 21, -38, 24, -32], seam)
        shape([3, -16, 19, -51, 29, -41, 17, -40, 20, -33], white)
        c.ctx.restore()
      }
      shape([-19, -51, 19, -51, 0, -16], ink)
      shape([-10, -47, 10, -47, 0, -20], drug ? '#9e503c' : '#1e6a70')
      line(0, -16, 0, 0, seam, 2)
      for (let i = -13; i < 0; i += 7) rect(3, i, 2, 2, rice)
      edge(c, 11, -24, 20, 13, '#ddd8bc', '#fffcd7', '#879c9c')
      rect(13, -21, 5, 6, drug ? red : sea)
      for (let j = 0; j < 3; j++) rect(20, -21 + j * 3, 8 - j, 1, '#596774')
      if (gray) {
        path([-16, -51, -28, -45, -30, -23, -20, -16, -13, -23, -14, -37], ink, 3)
        path([18, -46, 29, -39, 32, -25], ink, 3)
        ellipse(32, -22, 5, 5, ink)
        ellipse(32, -22, 3, 3, '#bddbd8')
      }
      c.placed(0, breath, 1, () => {
        if (!gray) {
          ellipse(25, -102, 20, 20, ink)
          ellipse(25, -103, 17, 17, top)
          path([14, -111, 23, -117, 32, -114, 37, -108], '#b5654d', 2)
          line(28, -88, 41, -99, gold, 4)
        }
        ellipse(0, -81, 42, 39, ink)
        ellipse(0, -84, 39, 34, top)
        for (const j of [-1, 1]) {
          ellipse(j * 37, -68, 8, 10, ink)
          ellipse(j * 37, -68, 6, 7, '#ea956a')
          ellipse(j * 37, -68, 4, 4, '#ad544b')
        }
        shape(
          [-34, -80, -27, -97, 23, -98, 35, -84, 33, -59, 24, -49, 13, -42, -14, -42, -26, -50, -34, -61],
          ink
        )
        shape(
          [-32, -80, -24, -96, 23, -96, 32, -84, 30, -60, 22, -51, 12, -45, -12, -45, -24, -53, -31, -62],
          '#ef976c'
        )
        shape([-32, -80, -24, -96, 20, -96, 28, -83, 25, -61, 17, -53, -17, -53, -29, -64], '#ffc389')
        shape(
          [
            -35, -72, -37, -89, -29, -105, 20, -104, 31, -95, 33, -72, 21, -86, 13, -90, 19, -84, 9, -86, 0, -94,
            -15, -84, -11, -92, -25, -86,
          ],
          top
        )
        path([-36, -73, -33, -84, -25, -89, -13, -94], '#996154', 2)
        if (gray) {
          shape(
            [
              -39, -80, -35, -100, -21, -115, -4, -122, 15, -116, 34, -111, 39, -95, 29, -101, 16, -106, -3, -105,
              -25, -94, -35, -76,
            ],
            '#83928e'
          )
          path([-32, -100, -24, -111, -5, -118, 11, -113, 18, -112], '#d2d4ba', 3)
          line(-37, -85, -33, -94, '#f9d6a8', 2)
          line(28, -94, 35, -74, '#9ca39a', 3)
        } else if (!drug) {
          shape([-34, -101, -39, -121, -19, -128, 23, -128, 36, -120, 31, -99, 0, -103], ink)
          shape([-31, -103, -36, -119, -18, -126, 22, -126, 33, -119, 29, -102, 0, -106], white)
          path([-33, -113, -13, -118, 13, -118, 31, -113], '#89bbb9', 2)
          sprout(c, 0, -116, 5)
        } else {
          path([-30, -103, -4, -115, 23, -109, 34, -96], gold, 3)
          line(-33, -87, -18, -100, sand, 3)
        }
        const blink = t && t % 4200 < 180
        for (const j of [-1, 1]) {
          const a = j * 15
          line(a - 7, -79, a + 7, -80, top, 3)
          if (!blink) {
            rect(a - 6, -74, 12, 8, '#ffe9bd')
            rect(a - 3, -75, 6, 9, ink)
            rect(a - 1, -74, 2, 2, '#ebfafd')
          }
          line(a - 6, blink ? -70 : -75, a + 6, blink ? -70 : -75, ink, 2)
          rect(a - 8, -65, 14, 3, '#e88266')
          if (gray || drug || g.s.loc === 9) {
            path(
              [a - 13, -77, a + 12, -77, a + 10, -65, a + 6, -63, a - 8, -63, a - 12, -67, a - 13, -77],
              ink,
              2
            )
            line(a - 10, -70, a - 6, -75, '#fff1c2', 2)
            line(j * 27, -76, j * 35, -75, ink, 2)
            line(-3, -74, 3, -74, ink, 2)
          }
        }
        if (doctor) {
          shape([-24, -64, 0, -70, 24, -64, 21, -47, 8, -42, -9, -42, -22, -50], ink)
          shape([-23, -62, 0, -68, 22, -62, 19, -49, 7, -44, -9, -44, -20, -51], '#a1d7d3')
          for (const j of [-60, -55, -50]) line(-17, j, 17, j, '#def2d7', 2)
          for (const j of [-1, 1]) line(j * 21, -61, j * 35, -68, white, 2)
        } else {
          line(-1, -66, -3, -61, '#b4574f', 2)
          path([-6, -55, -3, -53, 5, -53, 7, -55], '#813e3f', 2)
        }
      })
      for (const j of [-1, 1]) {
        c.ctx.save()
        c.ctx.scale(j, 1)
        const u = 24 + (j > 0 ? reach : -reach)
        line(48, -24, u, -3, ink, 22)
        line(48, -24, u, -3, coat, 17)
        line(50, -18, u + 6, 0, seam, 5)
        line(43, -29, u - 3, -9, white, 2)
        ellipse(u, -2, 14, 8, ink)
        ellipse(u, -3, 12, 7, gloveShade)
        ellipse(u - 1, -5, 11, 6, glove)
        for (let r = -6; r < 10; r += 5) line(u + r, -5, u + r - 2, 2, gloveShade)
        if (j < 0 && doctor) {
          line(u - 11, 8, u + 1, -15, ink, 4)
          line(u - 10, 6, u, -13, gold, 2)
          rect(u - 6, -5, 6, 4, glove)
        }
        c.ctx.restore()
      }
    })
  }
  function sheet(c, x, y, w, h, tint = paper, band = '') {
    shadow(c, x, y, w, h)
    c.rect(x - 1, y - 1, w + 2, h + 3, '#66392f')
    c.rect(x, y, w, h, tint)
    c.rect(x, y, w, 2, '#fffdeaa1')
    c.rect(x, y, 2, h, '#fffad680')
    c.rect(x + w - 3, y, 3, h, '#c0896144')
    c.patch(x + 2, y + 2, w - 4, h - 4, ['#7f563919', '#fff5ce52'], w * h * 0.018, 2)
    if (band) c.rect(x + 1, y + 2, w - 2, 4, band)
    c.shape([x + w - 8, y + h, x + w, y + h - 8, x + w, y + h], '#956356')
    c.shape([x + w - 9, y + h, x + w - 9, y + h - 9, x + w, y + h - 9], '#ffedc2')
  }
  function ledger(c, x, y, w, h) {
    shadow(c, x, y, w, h)
    edge(c, x, y + 3, w, h - 2, '#6a353c', sand, ink)
    c.rect(x + 2, y + 4, w - 6, h - 6, '#cf9866')
    for (let i = 2; i < 8; i += 2) c.rect(x + 2, y + h - i, w - 6, 1, rice)
    edge(c, x, y, w, h - 7, '#92463b', '#cd8157', '#522534')
    c.rect(x + 6, y + 1, 2, h - 10, '#e3a665')
    c.rect(x + 9, y + 1, 1, h - 10, '#522238')
    c.rect(x + 15, y + 6, w - 22, h - 19, '#f0cd91')
    c.line(x + 17, y + 8, x + w - 10, y + 8, '#cc7756')
    c.rect(x + w - 11, y - 4, 5, 10, gold)
  }
  function clipboard(c, x, y, w, h) {
    shadow(c, x, y, w, h)
    edge(c, x, y, w, h, '#285158', '#86a69c', '#151f38')
    c.rect(x + 3, y + 4, w - 6, h - 9, '#498480')
    sheet(c, x + 9, y + 10, w - 16, h - 16, '#e2c28e')
    sheet(c, x + 6, y + 6, w - 15, h - 16, '#fae8bd')
    c.rect(x + 13, y + 9, 1, h - 23, '#f0c797')
    edge(c, x + w / 2 - 20, y - 3, 40, 13, '#ad8464', '#ffe1a3', '#5a4752')
    edge(c, x + w / 2 - 22, y + 5, 44, 5, '#d69a60', '#ffe8b0', '#6e4741')
    c.rect(x + w / 2 - 9, y, 18, 2, '#724956')
    for (const d of [-1, 1]) screw(c, x + w / 2 + d * 15, y + 2)
  }
  function code(c, x, y, w, h) {
    for (let i = 0; i < w - 3; i += c.rand(3) + 2) c.rect(x + i, y, 1 + c.rand(2), h - c.rand(3), deep)
  }
  const O = Outpatient
  function booth(c, g) {
    const { w, d, pal, s, site, small, p, stage, hit, txt } = g
    walls(c, g)
    const x = small ? w * 0.565 : w * 0.51
    g.actor = { x, y: d - 3, k: Math.min((d - (small ? 52 : 28)) / 130, w / 318, 1) }
    const signX = w * 0.032,
      signW = small ? w * 0.31 : w * 0.25,
      signH = Math.min(d * 0.51, small ? 94 : 86)
    const signY = round(d * 0.33)
    const open = W.minute(s) >= site.open && W.minute(s) < site.close
    const lobby = stage === 'form'
    const head = lobby ? site.name : O.titles[p.kind]
    let board = lobby
      ? [head, O.hours(s), open ? (site.public ? '市民服务' : '民营自费') : '暂停挂号']
      : [
          head,
          g.call.code + ' 号',
          stage === 'receipt'
            ? '已收 ¥' + p.price
            : stage === 'counter'
              ? '应收 ¥' + O.quote(s, p.kind).price
              : '已缴 ¥' + p.price,
        ]
    if (stage === 'desk' && p.kind === 'nose') board = [head, '下回见', W.date(O.strip(s, p).due).md]
    if (stage === 'desk' && p.kind === 'fill')
      board = [head, g.call.code + ' 号', Clinic.order(s).kind === 'followup' ? '随诊' : '舒护']
    for (const a of [0.12, 0.88]) c.line(signX + signW * a, 11, signX + signW * a, signY, ink, 2)
    shadow(c, signX, signY, signW, signH)
    edge(c, signX, signY, signW, signH, pal[3], '#cea273', '#422433')
    edge(c, signX + 4, signY + 4, signW - 8, signH - 8, deep, '#896f58', '#613d38')
    c.fade(signX + 6, signY + 5, signW - 12, signH - 12, '#3daea24a', '#12313b44')
    for (let j = signY + 8; j < signY + signH - 7; j += 3) c.rect(signX + 6, j, signW - 13, 1, '#0a18282a')
    c.line(signX + 10, signY + signH * 0.42, signX + signW - 10, signY + signH * 0.42, '#e2c17c')
    for (const u of [5, signW - 6]) for (const v of [6, signH - 5]) screw(c, signX + u, signY + v)
    txt(signX + 6, signY + 6, signW - 12, signH - 12, board, 'board')
    hit('outpatientview:sign', signX, signY, signW, signH, board.join(' '))
    if (!small) {
      const bx = w * 0.72
      c.rect(bx - 14, d - 19, 32, 11, ink)
      edge(c, bx - 18, d - 20, 34, 9, '#b1784f')
      c.rect(bx - 11, d - 17, 20, 2, sand)
      for (let i = 0; i < 3; i++) c.rect(bx + 22 + i * 5, d - 29 - c.rand(10), 2, 24, i === 0 ? gold : ink)
      edge(c, bx + 18, d - 20, 19, 20, '#b17945')
      c.rect(bx + 20, d - 18, 3, 14, sand)
      g.bird = { x: bx - 1, y: d - 21 }
      hit('outpatientview:bird', bx - 22, d - 49, 42, 36, '折纸鸥')
      for (let i = 0; i < 4; i++) {
        const ax = w * 0.24 - i * 2
        edge(c, ax, d - 8 * i - 8, w * 0.093, 7, i % 2 ? '#39636e' : '#8c453b')
        c.rect(ax + 8, d - 8 * i - 7, w * 0.091 - 10, 3, '#ded5ad')
      }
    }
    hit(
      'outpatientview:talk',
      x - g.actor.k * 49,
      d - 124 * g.actor.k,
      98 * g.actor.k,
      116 * g.actor.k,
      '和' + g.worker + '说话'
    )
    planks(c, g)
    if (lobby) {
      const bx = small ? w * 0.053 : w * 0.077,
        bw = small ? w * 0.27 : w * 0.131
      const by = small ? d - 27 : d - 18
      ledger(c, bx, by, bw, 33)
      hit('nav:checkup', bx, by, bw, 31, '翻开随访夹', { text: '随访夹', style: 'book' })
    }
  }
  function press(c, x, y, k, paid = false) {
    c.placed(x, y, k, () => {
      shadow(c, -49, -5, 97, 10)
      edge(c, -47, -14, 94, 19, '#576677', '#b7d8ce', '#283449')
      edge(c, -44, -94, 88, 87, '#6c928e', '#e6e9be', '#364c5d')
      edge(c, -40, -91, 80, 19, '#d4c699', '#fffac7', '#89593c')
      for (const u of [-35, 35]) screw(c, u, -81)
      edge(c, -33, -68, 66, 25, '#153644', '#3c665f', '#273242')
      for (let i = -29; i < 32; i += 4) c.rect(i, -65, 1, 19, '#6eedb714')
      c.rect(-39, -40, 77, 29, '#476065')
      edge(c, -40, -38, 80, 19, '#37525c', '#9cbdab', '#27324b')
      c.rect(-35, -35, 69, 12, ink)
      c.rect(-33, -33, 61, 4, '#486276')
      if (!paid) {
        c.path([38, -70, 53, -70, 53, -52], ink, 6)
        c.line(54, -70, 53, -52, '#c1baa0', 3)
        c.ellipse(53, -47, 7, 8, ink)
        c.ellipse(53, -48, 5, 6, red)
        c.rect(51, -52, 4, 2, '#ffa170')
        sheet(c, -23, -30, 46, 34, rice)
        code(c, -19, -20, 39, 8)
        c.line(-22, -6, 21, -6, '#c96837', 1, 2)
      } else {
        c.rect(-27, -32, 54, 5, '#9bd8c2')
        c.halo(0, -30, 29, '#58ffd351')
        c.rect(-26, -29, 52, 1, '#f0ffe2')
        for (let i = -31; i < 33; i += 7) c.rect(i, -16, 4, 3, i > 18 ? gold : ink)
      }
      for (const a of [-36, 35]) screw(c, a, -12)
    })
  }
  function emblem(c, k, x, y, f) {
    c.placed(x, y, f, () => {
      if (k === 'visit' || k === 'burn') sprout(c, 0, 0, 7)
      else if (k === 'take' || k === 'lab') {
        c.path([-17, 0, -9, 0, -5, -9, 0, 8, 5, -6, 9, 0, 17, 0], sea, 2)
      } else if (k === 'nose') {
        c.line(-12, -8, 12, -8, red, 5)
        for (let i = -9; i < 13; i += 6) for (let j = -2; j < 9; j += 5) c.rect(i, j, 4, 3, i === 3 ? red : sea)
      } else {
        c.rect(-12, -7, 24, 17, sea)
        sprout(c, 0, 1, 4, rice)
      }
    })
  }
  function forms(c, g) {
    const { w, d, end, small, hit, txt, s, p, held } = g
    const choices = p.kind ? [p.kind] : O.options(s)
    const picked = p.kind || held
    const cols = small ? Math.min(2, choices.length) : choices.length
    const rows = small ? Math.ceil(choices.length / 2) : 1
    const top = d + 23
    const space = end - top
    const rx = small ? 0.78 : 0.805,
      mid = rx * w
    const f = Math.min(1.22, small ? 0.83 : Math.min(w / 560, space / 117))
    const base = top + space * 0.55 + f * 39
    const px = small ? 0.033 * w : 0.067 * w,
      ax = small ? w * 0.565 : w * 0.545
    if (choices.length) {
      const u = ax / cols,
        ww = Math.min(104, u - 8)
      const slab = Math.min(space - 10, rows * (small ? 111 : 109))
      const h = slab / rows - 5,
        ty = top + (space - slab) * 0.5
      shadow(c, px, ty, ax, slab)
      edge(c, px, ty, ax, slab, '#914e30', '#efb86e', '#422530')
      c.rect(px + 3, ty + 3, ax - 8, slab - 7, '#4e2e35')
      for (const [i, k] of choices.entries()) {
        const q = O.quote(s, k)
        const x = px + u * ((i % cols) + 0.5) - ww / 2
        const y = ty + Math.floor(i / cols) * (h + 5) + (picked === k ? -6 : 1)
        const band = k === 'visit' || k === 'nose' ? red : sea
        const height = h - 4
        const tint = { take: '#c9e1ca', nose: '#f3c69d', burn: '#ffb792', fill: '#cce7da' }[k] || '#f7dfa8'
        for (let j = 2; j > 0; j--) sheet(c, x + j, y + 3 * j + 1, ww, height - 3, '#9a604e')
        sheet(c, x, y + 1, ww, height, tint, band)
        if (height > 67) emblem(c, k, x + ww / 2, y + 0.245 * height, Math.min(1.15, ww / 62, height / 88))
        c.line(x + 3, y + height - 9, x + ww - 4, y + height - 9, '#b97b48', 1, 2)
        if (i % cols > 0) c.rect(x - 5, ty + 4, 3, slab - 9, '#b86c44')
        const legend = [O.titles[k], '¥' + q.price, q.min + ' 分钟']
        txt(
          x + 2,
          y + height * (height > 67 ? 0.38 : 0.13),
          ww - 4,
          height * (height > 67 ? 0.51 : 0.71),
          legend,
          'slip'
        )
        hit('outpatientview:form:' + k, x, y, ww, h, O.titles[k] + '，¥' + q.price + '，' + q.min + ' 分钟', {
          drag: k,
          active: picked === k,
        })
      }
      for (let j = 1; j <= rows; j++) {
        const y = ty + (h + 5) * j - 5
        edge(c, px - 2, y, ax + 4, 9, '#a65d39', '#edba75', '#703136')
        for (const u of [6, ax - 7]) screw(c, px + u, y + 4)
      }
    } else {
      ledger(c, px + 4, top + space * 0.4, ax - 8, 46)
      txt(px + 10, top + space * 0.4 + 4, ax - 20, 28, ['原窗口办理'], 'ink')
    }
    press(c, mid, base, f)
    txt(mid - 39 * f, base - 91 * f, 78 * f, 16 * f, ['挂号处'], 'ink')
    txt(mid - 34 * f, base - 68 * f, 68 * f, 25 * f, [picked ? '压号' : '取号'], 'lit')
    hit(
      picked ? 'outpatient:ticket:' + picked : 'outpatientview:slot',
      mid - 50 * f,
      base - 96 * f,
      107 * f,
      106 * f,
      '插单取号',
      { drop: 'slot' }
    )
  }
  function hallway(c, g) {
    const { w, d, small, p, hit, txt, call, pal } = g
    const { rect, line, patch, shape } = c
    const ceiling = small ? 69 : 35,
      floor = round(d * 0.87),
      size = Math.min(w * 0.246, 130)
    const span = Math.min(w * 0.322, 190)
    rect(0, 0, w, d, pal[1])
    for (let i = 0; i < w; i += 16)
      for (let j = 0; j < floor; j += 14) {
        rect(i + 1, j, 15, 13, pal[2])
        rect(i + 2, j + 1, 14, 1, '#eefcd48e')
        patch(i + 1, j + 1, 14, 12, ['#fafbe322', '#26333e17'], 7)
      }
    c.fade(0, 0, w, d, '#132d47d9', '#d7c48724')
    rect(0, floor - 4, w, 5, pal[0])
    c.fade(0, floor, w, d - floor, pal[1], '#263349')
    for (let i = 0; i <= w / 32; i++)
      line(w * 0.5 + (i - w / 64) * 32, floor, w * 0.5 + (i - w / 64) * 47, d, '#292b3849')
    edge(c, -2, 0, w + 4, ceiling - 11, pal[0], pal[2], deep)
    edge(c, w * 0.4, ceiling - 16, w * 0.2, 4, '#fff4ba', rice, '#e9914f')
    c.halo(w * 0.5, ceiling, 100, '#fffdb143')
    for (const [i, board] of call.boards.entries()) {
      const x = w / 2 + (i - 1) * span
      const a = x - size / 2,
        by = ceiling,
        h = floor - ceiling
      const mark = small ? 32 : 26
      edge(c, a, by, size, h, pal[3], gold, ink)
      rect(a + 5, by + 5, size - 10, h - 5, deep)
      const dh = h - mark - 10,
        dy = by + mark + 8
      c.fade(a + 7, dy, size - 14, dh, '#9dc0ba', '#365762')
      c.clip([a + 6, dy, x + size * 0.5 - 5, dy, x + size * 0.5 - 5, floor, a + 6, floor], () => {
        c.placed(x - size * 0.16, dy + dh, 0.54, () => {
          c.ellipse(0, -95, 24, 22, ink)
          c.ellipse(3, -87, 18, 16, '#d49d73')
          rect(-4, -86, 21, 13, '#dfedda')
          shape([-30, 0, -27, -61, -13, -76, 12, -76, 26, -61, 27, 0], white)
          line(-14, -64, 2, -52, sea, 3)
          rect(6, -91, 3, 3, ink)
          line(17, -39, 0, -23, '#6c8480', 13)
          rect(-15, -35, 24, 28, '#9e644b')
          sprout(c, -4, -24, 4, rice)
        })
        rect(a + 5, floor - 15, size, 16, pal[3])
        edge(c, x - size * 0.08, dy, size * 0.5, dh, pal[0], pal[2], ink)
        edge(c, x, dy + 6, size * 0.32, dh * 0.38, '#7db7b5', mint, ink)
        c.line(x + 2, dy + dh * 0.4, x + size * 0.16, dy + 8, '#ffffff42', 3)
        edge(c, x - size * 0.03, dy + dh * 0.58, 12, 4, gold)
      })
      edge(c, a + 3, by + 3, size - 6, mark, '#112234', '#778984', '#1e2631')
      for (let j = by + 5; j < by + mark; j += 3) rect(a + 5, j, size - 10, 1, '#a9eff507')
      const shown = p.paper ? board.tag : board.tag[0] + (+board.tag.slice(1) - 2)
      txt(a + 4, by + 3, size - 8, mark - 2, [board.depart + ' ' + shown], 'lit')
      hit('outpatient:door:' + i, a, by, size, h, board.depart + ' ' + shown, { drop: 'door', value: i })
      if (!small && i === 0) lamp(c, x + span * 0.5, ceiling + 5, 0.75)
      if (!small && i === 2) lamp(c, x - span * 0.5, ceiling + 5, 0.75)
    }
    if (!small)
      for (const j of [-1, 1]) {
        const x = w * (j === 1 ? 0.94 : 0.06)
        c.placed(x, d - 4, 0.99, () => {
          edge(c, -32, -26, 64, 24, '#465e70')
          c.ellipse(0, -47, 23, 21, ink)
          c.ellipse(0, -48, 21, 18, '#473447')
          c.ellipse(0, -56, 23, 17, j === 1 ? '#944f3c' : '#275161')
          edge(c, -23, -55, 46, 10, j === 1 ? '#ce7950' : '#488989')
          for (let i = -21; i < 20; i += 4) rect(i, -54, 2, 7, '#2a294331')
          c.ellipse(0, -69, 7, 6, '#d4aa6e')
          c.ellipse(0, -8, 28, 24, ink)
          c.ellipse(0, -8, 25, 23, j === 1 ? '#594041' : '#344c5a')
          c.path([-20, -31, 0, -25, 20, -31], j === 1 ? '#a66045' : '#c79452', 10)
        })
      }
    planks(c, g)
  }
  function queue(c, g) {
    const { w, d, end, p, s, small, hit, txt, held } = g
    hallway(c, g)
    const h = end - d - 9
    const slotY = small ? d + h * 0.28 : d + h * 0.51
    const fx = w * (small ? 0.32 : 0.28),
      fw = w * (small ? 0.54 : 0.33),
      fh = Math.min(108, h * (small ? 0.5 : 0.78))
    const x = fx - fw / 2,
      y = slotY - fh / 2
    const rx = w * (small ? 0.775 : 0.245)
    ledger(c, x, y, fw, fh)
    c.rect(x + 9, y + 5, fw - 14, fh - 15, '#e8bc7a')
    c.rect(x + 11, y + 7, fw - 18, fh - 19, '#673c33')
    if (p.paper) sheet(c, x + 23, y - 8, fw - 45, fh - 13, white, sea)
    c.shape(
      [
        x + 8,
        y + fh * 0.49,
        x + fw * 0.33,
        y + fh * 0.49,
        x + fw * 0.42,
        y + fh * 0.39,
        x + fw - 3,
        y + fh * 0.39,
        x + fw - 3,
        y + fh - 6,
        x + 8,
        y + fh - 6,
      ],
      '#bf7349'
    )
    c.line(x + 13, y + fh - 11, x + fw - 10, y + fh - 11, '#efb16c', 1, 2)
    const list = O.papers(s, p)
    const pinned = list.find((l) => l.key === p.paper)
    txt(x + 15, y + fh * 0.48, fw - 20, fh * 0.35, [pinned ? '带去窗口' : '病历夹'], 'lit')
    if (pinned) txt(x + 12, y, fw - 23, fh * 0.3, [pinned.name], 'ink')
    const active = held || ''
    hit(paperAction(p, active), x, y - 6, fw, fh + 7, p.paper ? '带病历夹到叫号窗' : '把单据夹进去', {
      drag: p.paper ? 'folder' : '',
      drop: 'folder',
    })
    const tx = small ? rx - 42 : w * 0.034
    const ty = slotY - 39
    const tw = small ? 84 : w * 0.125
    sheet(c, tx, ty, tw, 80, rice, red)
    code(c, tx + 6, ty + 63, tw - 12, 10)
    txt(tx + 1, ty + 6, tw - 2, 53, ['我的号', g.call.code], 'number')
    const sy = small ? d + h * 0.598 : d + h * 0.19
    const start = small ? 0.04 * w : w * 0.492,
      bookW = small ? 0.926 * w : w * 0.475
    const bookH = Math.min(115, h * (small ? 0.413 : 0.76))
    edge(c, start - 3, sy - 6, bookW + 4, bookH + 9, '#542c2f', '#d88e59', '#341d27')
    for (const [i, item] of list.entries()) {
      const a = start + (bookW * i) / 3 + 2,
        bw = bookW / 3 - 7
      if (item.key === p.paper) continue
      const y = sy + (item.key === active ? -9 : 0)
      sheet(c, a, y, bw, bookH - 5, [paper, '#d2e4cc', '#eac19d'][i], i === 0 ? red : sea)
      code(c, a + 7, y + bookH - 21, bw - 16, 10)
      txt(a, y + 6, bw, bookH - 29, [item.name, item.detail], 'slip')
      if (!p.paper)
        hit('outpatientview:paper:' + item.key, a, y, bw, bookH - 10, item.name + ' ' + item.detail, {
          drag: item.key,
          active: active === item.key,
        })
    }
    edge(c, start - 6, sy + bookH - 12, bookW + 9, 17, '#864033', '#dd8756', '#4d2633')
    c.line(start + 1, sy + bookH - 7, start + bookW - 1, sy + bookH - 7, '#f9b575', 1, 2)
  }
  const paperAction = (p, key) =>
    p.paper ? 'outpatientview:folder' : key ? 'outpatient:pin:' + key : 'outpatientview:clip'
  function payment(c, g) {
    const { s, w, d, end, small, hit, txt, held, p } = g
    const y = d + 11,
      h = end - y
    const cx = w * (small ? 0.78 : 0.824),
      cy = small ? end - 9 : y + h * 0.5 + 44
    const f = small ? 0.83 : Math.min(1, w / 570)
    const q = O.quote(s, p.kind)
    const pressGo = held ? 'outpatient:pay:' + held : 'outpatientview:scanner'
    press(c, cx, cy, f, true)
    txt(cx - 32 * f, cy - 66 * f, 64 * f, 20 * f, ['¥' + q.price], 'lit')
    txt(cx - 35 * f, cy - 92 * f, 70 * f, 19 * f, ['缴费'], 'ink')
    hit(pressGo, cx - 47 * f, cy - 94 * f, 94 * f, 98 * f, '缴费 ¥' + q.price, { drop: 'pay' })
    for (let i = 0; i < 2; i++) {
      const key = i ? 'paper' : 'mobile'
      const x = small ? w * (i ? 0.446 : 0.165) : w * 0.632
      const by = (small ? end - 51 : y + h * (i ? 0.75 : 0.26)) - (held === key ? 5 : 0)
      const bw = small ? 80 : w * 0.13,
        bh = small ? 78 : h * 0.45
      if (i) {
        for (let j = 2; j >= 0; j--) {
          const xx = x - bw * 0.38 + j * 2,
            yy = by - 23 + j * 2
          edge(c, xx, yy, bw * 0.76, 33, '#b47063', sand, '#884340')
          c.rect(xx + 2, yy + 2, bw * 0.76 - 6, 26, '#edaf8e')
          c.ellipse(xx + 9, yy + 15, 6, 10, '#af5750')
          c.ellipse(xx + bw * 0.76 - 14, yy + 15, 8, 10, '#db896e')
          c.line(xx + 14, yy + 4, xx + bw * 0.76 - 24, yy + 4, '#d28161')
          c.patch(xx + 14, yy + 6, bw * 0.76 - 32, 15, ['#ffdf952e', '#c5765749'], 30, 1)
        }
        c.rect(x - 5, by - 24, 11, 41, paper)
      } else {
        const lit = Purse.chargeable(s)
        edge(c, x - 23, by - 29, 46, 47, '#26354d', '#96a6a7', '#091932')
        c.rect(x - 19, by - 24, 37, 37, lit ? '#cee5d1' : '#0c1b30')
        if (lit) {
          code(c, x - 16, by - 21, 33, 11)
          for (let j = 0; j < 50; j++) c.rect(x - 8 + c.rand(15), by - 9 + c.rand(15), 2, 2, ink)
        }
      }
      const label = i ? '现钞' : '付款码'
      txt(x - bw / 2, by + bh * 0.19, bw, bh * 0.36, [label], 'dark')
      hit('outpatientview:money:' + key, x - bw / 2, by - bh * 0.5, bw, bh, label, {
        drag: key,
        active: held === key,
      })
    }
  }
  function stamp(c, x, y, k) {
    c.placed(x, y, k, () => {
      c.ellipse(0, 0, 27, 7, '#321d29a9')
      edge(c, -21, -11, 42, 12, '#9e5036', sand, '#5c2732')
      c.rect(-21, -5, 42, 2, '#d98c49')
      c.ellipse(0, -11, 20, 5, ink)
      c.ellipse(0, -12, 18, 4, '#cd7544')
      edge(c, -8, -33, 16, 22, '#ae5a36')
      c.ellipse(0, -35, 15, 13, ink)
      c.ellipse(0, -36, 13, 11, '#7e3332')
      c.ellipse(-2, -39, 10, 7, '#c14f33')
      c.ellipse(-5, -42, 4, 2, '#ffb76e')
      c.rect(-11, -24, 22, 3, gold)
    })
  }
  function folio(c, g) {
    const { w, d, end, p, small, s, stage, hit, txt } = g
    const x = small ? w * 0.032 : w * 0.065,
      y = d + 13
    const width = small ? w * 0.936 : w * 0.48
    const h = end - y - (small ? 97 : 1)
    clipboard(c, x, y, width, h)
    const bill = stage === 'counter'
    const amend =
      bill && ['lab', 'review', 'fill'].includes(p.kind) && ['fill', 'request'].includes(Clinic.order(s)?.stage)
    const quote = bill ? O.quote(s, p.kind) : null
    let rows, head
    if (amend) {
      rows = Clinic.lines(s).map((l) => ({
        key: l.key,
        name: l.label,
        left: l.group
          ? l.group === '柜台日用品'
            ? '日用'
            : l.group.split(' · ')[1]
          : l.last == null
            ? '没旧单'
            : W.date(l.last).md,
        right: '¥' + l.price,
        selected: l.selected,
      }))
      head = (p.kind === 'fill' ? '取药联' : '申请单') + ' · ' + quote.min + ' 分钟'
    } else if (bill) {
      head = O.titles[p.kind] + ' · 待缴'
      const times = [W.clock(s.t), W.clock(s.t + quote.min * 60)]
      rows = [
        { name: g.site.name, right: '¥' + quote.price },
        { name: '预计 ' + quote.min + ' 分钟', right: times.join('—') },
        { name: '手头现钞', right: '¥' + Purse.notes(s) / 100 },
      ]
    } else {
      rows = O.topics(s)
      head = '对照单　　旧单　　近记'
    }
    const hh = Math.min(small ? 40 : 27, h * 0.17)
    const dy = (h - hh - 11) / rows.length
    txt(x + 5, y + 5, width - 10, hh - 4, [head], 'ink')
    for (const [i, l] of rows.entries()) {
      const Y = y + hh + dy * i
      const selected = amend ? l.selected : p.mark === l.key
      const a = x + 15,
        b = width - 27
      const cmd = amend ? (selected ? 'drop' : 'add') : 'mark'
      c.line(a, Y, a + b, Y, '#98776275')
      if (amend || !bill) {
        const pen = selected ? red : '#92714d'
        const z = Math.min(10, dy * 0.55)
        c.rect(a + 2, Y + (dy - z) / 2, z, z, pen)
        c.rect(a + 3, Y + (dy - z) / 2 + 1, z - 2, z - 2, '#fbdfb0')
        if (selected) c.path([a + 4, Y + dy * 0.5, a + z * 0.6, Y + dy * 0.67, a + z + 4, Y + dy * 0.2], red, 2)
        if (!amend && selected) {
          c.rect(a - 2, Y + 1, b, dy - 1, '#eeb85668')
          c.rect(a - 3, Y + dy - 2, b, 2, '#cc602c')
        }
        hit(
          'outpatient:' + cmd + ':' + l.key,
          a - 4,
          Y,
          b + 4,
          dy,
          (amend ? (selected ? '划掉' : '加回') : '讨论') + l.name + ' ' + l.left + ' ' + l.right,
          { pressed: selected }
        )
      }
      const shrink = (v) => (v === '低密度脂蛋白胆固醇' && small ? '低密度脂蛋白' : v)
      txt(
        a + (bill && !amend ? 3 : 16),
        Y,
        b - (bill && !amend ? 5 : 18),
        dy,
        [shrink(l.name), l.left || '', l.right],
        bill && !amend ? 'item simple' : amend ? 'item' : 'item discuss'
      )
    }
    if (bill) payment(c, g)
    else {
      const x = small ? w * 0.67 : w * 0.81
      const sy = small ? end - 37 : y + h * 0.69
      const k = Math.min(1.35, w / 382)
      const xx = small ? w * 0.124 : w * 0.594,
        yy = small ? end - 51 : y + h * 0.42
      c.line(xx, yy + 11, xx + 51, yy - 13, ink, 6)
      c.line(xx + 5, yy + 9, xx + 50, yy - 12, gold, 4)
      c.line(xx + 45, yy - 9, xx + 50, yy - 12, red, 4)
      c.line(xx + 7, yy + 7, xx + 42, yy - 10, sand)
      txt(xx - 9, yy + 13, 78, 24, ['圈一行'], 'dark')
      hit('outpatientview:pencil', xx - 8, yy - 21, 76, 54, '指出想问的一行', { drag: 'pencil' })
      stamp(c, x, sy, k)
      hit('outpatient:give', x - 40, sy - 50 * k, 80, 50 * k + 29, '请医生签单')
      txt(x - 38, sy + 1, 76, 23, ['请签单'], 'dark')
    }
  }
  function machine(c, g) {
    const { w, d, end, hit, txt, p, s, small } = g
    const strip = O.strip(s, p)
    const nose = p.kind === 'nose',
      burn = p.kind === 'burn'
    const x = w * 0.055,
      y = d + 15
    const width = w * (small ? 0.89 : 0.626)
    const h = end - y - (small ? 92 : 6)
    const bezel = nose ? '#8c4b38' : '#397876'
    shadow(c, x, y, width, h)
    edge(c, x, y, width, h, bezel, sand, deep)
    c.patch(x + 2, y + 2, width - 5, h - 5, ['#ffffff18', '#0a213219'], width * h * 0.02, 3)
    for (const xx of [x + 5, x + width - 7]) for (const yy of [y + 5, y + h - 6]) screw(c, xx, yy)
    const a = x + 14,
      bw = width - 29
    const hasLength = p.length !== undefined
    const ry = y + h * (hasLength ? 0.383 : 0.54)
    const pitch = bw / 7
    const dy = Math.min(small ? 60 : 33, h * 0.28)
    edge(c, a - 3, ry - dy * 0.58, bw + 6, dy * 1.16, ink, '#223843', '#afbaa1')
    const headline = nose
      ? '下回 ' + W.date(strip.due).md
      : burn
        ? '包扎材料 · ' + strip.tag
        : '报告夹 · ' + strip.tag + '　' + O.count(s, p) + ' 项'
    txt(a, y + 3, bw, h * (hasLength ? 0.2 : 0.3), [headline], 'light')
    for (const [i, tag] of strip.cells.entries()) {
      const xx = a + i * pitch
      c.rect(xx, ry - dy / 2, pitch - 1, dy, i === p.mark ? '#ffd788' : '#f5e3b9')
      if (nose) c.rect(xx, ry - dy / 2, pitch - 1, dy * 0.22, red)
      else code(c, xx + 3, ry - dy * 0.42, pitch - 6, dy * 0.31)
      c.line(xx + pitch - 1, ry - dy * 0.49, xx + pitch - 1, ry + dy * 0.49, '#a4776b', 1, 2)
      txt(xx, ry - dy * 0.13, pitch - 1, dy * 0.5, [tag], 'ink cell')
    }
    const slot = a + pitch * (p.mark + 0.5)
    c.line(slot - pitch * 0.5, ry - dy * 0.54, slot - pitch * 0.5, ry + dy * 0.53, red, 3)
    c.line(slot + pitch * 0.5, ry - dy * 0.54, slot + pitch * 0.5, ry + dy * 0.53, red, 3)
    c.shape([slot - 7, ry - dy * 0.52, slot + 7, ry - dy * 0.52, slot, ry - dy * 0.2], red)
    edge(c, slot - 10, ry + dy * 0.41, 20, 7, '#d69b46', sand, '#643931')
    hit('outpatientview:mark', a, ry - dy * 0.62, bw, dy * 1.26, '移动红框，当前 ' + strip.cells[p.mark], {
      dial: { key: 'mark', max: 6, value: p.mark },
    })
    if (hasLength) {
      const cy = y + h * 0.786
      const sh = Math.min(24, h * 0.19)
      const left = a + bw * 0.255
      edge(c, a - 2, cy - sh * 0.5, bw * 0.23, sh, deep, mint, ink)
      txt(a, cy - sh * 0.5, bw * 0.21, sh, [p.length + ' 行'], 'lit')
      edge(c, left, cy - 4, a + bw - left, 9, deep, '#223341', '#8fb4a2')
      for (let j = 0; j < 6; j++) {
        const xx = left + ((a + bw - left) * (j + 0.5)) / 6
        c.rect(xx, cy - 9, 1, 6, sand)
        if (j > 0) txt(xx - 8, cy + 6, 16, sh * 0.6, [String(j)], 'light')
        if (j === p.length) {
          edge(c, xx - 8, cy - 8, 16, 17, '#ba603b', rice, '#753132')
          c.rect(xx - 1, cy - 7, 2, 13, sand)
        }
      }
      hit(
        'outpatientview:length',
        left,
        cy - sh * 0.85,
        a + bw - left,
        sh * 1.78,
        '拉开夹口，当前 ' + p.length + ' 行',
        { dial: { key: 'length', max: 5, value: p.length } }
      )
    } else {
      txt(a, y + h * 0.79, bw, h * 0.17, [nose ? '随诊卡 · 享平' : '处置室 · 领用联'], 'light')
    }
    const hx = small ? w * 0.7 : w * 0.819,
      base = small ? end - 32 : y + h * 0.7
    stamp(c, hx, base, small ? 1.07 : 1.47)
    hit(
      'outpatient:give',
      hx - 58,
      base - (small ? 56 : 76),
      116,
      small ? 84 : 100,
      nose ? '盖复诊日期章' : burn ? '盖领用章' : '压印报告联'
    )
    txt(hx - 51, base + 3, 102, 19, [nose ? '圈到随诊卡' : burn ? '领材料' : '压印出单'], 'dark')
    const zx = small ? w * 0.213 : w * 0.73
    if (small) {
      ledger(c, zx - 41, end - 66, 91, 50)
      txt(zx - 26, end - 61, 69, 30, [strip.tag], 'ink')
    }
  }
  function parcel(c, x, y, w, h, item, flip) {
    const tint = { core: '#378882', other: '#5d618e', bag: '#a86b34' }[item.key]
    shadow(c, x, y, w, h)
    c.shape(
      [
        x - 1,
        y + 2,
        x + w - 6,
        y - 5,
        x + w + 6,
        y,
        x + w + 6,
        y + h - 4,
        x + w - 1,
        y + h + 1,
        x - 1,
        y + h + 1,
      ],
      ink
    )
    c.shape([x + w - 1, y + 3, x + w + 5, y, x + w + 5, y + h - 5, x + w - 1, y + h], tint)
    c.shape([x, y + 1, x + 6, y - 3, x + w + 4, y - 3, x + w - 1, y + 2], sand)
    c.rect(x, y + 1, w, h - 1, item.key === 'bag' ? '#e5b97e' : '#f2e5be')
    c.rect(x, y + 1, w, 5, tint)
    c.rect(x, y + h - 8, w, 8, tint)
    c.rect(x + 3, y + 7, 2, h - 17, '#ffffff66')
    c.patch(x + 2, y + 2, w - 5, h - 5, ['#7c452414', '#fffef527'], w * h * 0.03)
    if (flip) {
      code(c, x + w * 0.13, y + h * 0.12, w * 0.74, h * 0.21)
      c.rect(x + w * 0.12, y + h * 0.643, w * 0.76, h * 0.19, tint)
      if (item.damaged)
        c.path([x + w * 0.42, y - 3, x + w * 0.33, y + 5, x + w * 0.54, y + 9, x + w * 0.39, y + 14], red, 3)
      else edge(c, x + w * 0.34, y - 4, w * 0.28, 11, mint)
    } else
      c.placed(x + w * 0.5, y + h * 0.315, Math.min(w / 42, h / 90), () => {
        c.ellipse(0, 0, 14, 14, tint)
        if (item.key === 'bag') {
          c.path([-11, 2, -3, -5, 0, 0, 11, -6, 3, 3, 0, 8], rice, 2)
        } else if (item.label.includes('帆') || item.key === 'other') {
          c.shape([-2, -10, -2, 5, -10, 5], rice)
          c.shape([1, -6, 8, 4, 1, 4], rice)
          c.line(-8, 8, 6, 8, sand)
        } else {
          c.rect(-3, -6, 6, 13, rice)
          c.rect(-5, -8, 10, 3, sand)
          c.line(-10, 7, 9, 7, rice, 2)
          c.line(-9, -8, -7, -7, gold)
          c.line(7, -7, 9, -9, gold)
        }
      })
  }
  function pharmacy(c, g) {
    const { p, s, call, w, d, end, small, hit, txt } = g
    const list = O.parcels(s, p),
      packed = list.filter((_, i) => p.packed & (1 << i))
    const area = w * (small ? 0.94 : 0.625),
      sx = w * 0.034,
      top = d + 12,
      h = end - top
    const ty = small ? top + 22 : top + 14
    const dy = Math.min(112, small ? h * 0.42 : h * 0.78)
    edge(c, sx - 6, ty - 7, area + 11, dy + 15, '#527e7a', '#dcf1c6', '#26384a')
    c.rect(sx - 3, ty - 4, area + 5, dy + 6, '#2a505a')
    c.patch(sx, ty, area, dy, ['#05273832', '#abf5c731'], 300)
    for (const [i, l] of list.entries()) {
      if (p.packed & (1 << i)) continue
      const turned = p.turned & (1 << i)
      const ww = Math.min(85, area / list.length - 14)
      const xx = sx + (area * (i + 0.5)) / list.length - ww / 2,
        yy = ty + (turned ? -4 : 4)
      parcel(c, xx, yy, ww, dy - 6, l, turned)
      if (turned) {
        txt(xx, yy + dy * 0.323, ww, dy * 0.226, [l.tag], 'ink')
        txt(xx, yy + dy * 0.584, ww, dy * 0.197, [l.damaged ? '裂封' : '封好'], 'light')
      } else txt(xx, yy + dy * 0.439, ww, dy * 0.4, l.label.split(' · '), 'ink')
      hit(
        'outpatient:' + (turned ? 'pack' : 'reverse') + ':' + i,
        xx - 3,
        yy,
        ww + 8,
        dy,
        turned ? '装入 ' + l.label + ' ' + l.tag + (l.damaged ? ' 裂封' : ' 封好') : '翻面 ' + l.label,
        { drag: turned ? 'box' + i : 'front' + i }
      )
    }
    const bx = w * (small ? 0.68 : 0.815),
      by = small ? top + h * 0.83 : top + h * 0.6
    c.placed(bx, by, Math.min(1.09, w / 350), () => {
      shadow(c, -59, -26, 117, 53)
      c.path([-25, -31, -25, -52, -16, -61, 14, -61, 23, -53, 23, -31], ink, 6)
      c.path([-25, -31, -25, -52, -16, -61, 14, -61, 23, -53, 23, -31], sand, 3)
      edge(c, -60, -32, 119, 66, '#ab663d', sand, '#6f4331')
      c.rect(-56, -29, 111, 16, '#472b33')
      for (let i = 0; i < packed.length; i++) edge(c, -46 + 31 * i, -41 + i * 3, 26, 30, '#a4d1af', rice, sea)
      edge(c, -61, -17, 122, 54, '#e6ad64', '#ffda86', '#956040')
      c.patch(-60, -16, 116, 46, ['#ad532627', '#ffe99961'], 70)
      c.rect(-56, -10, 109, 1, '#be774a')
      c.rect(-54, 26, 102, 1, '#ab6036')
      sprout(c, -42, 8, 6)
    })
    txt(bx - 29, by - 9, 74, 38, [call.code, packed.length + ' / ' + (list.length - 1) + ' 件'], 'ink')
    const ready = O.ready(s, p)
    const last = list.findIndex((_, i) => p.turned & (1 << i) && !(p.packed & (1 << i)))
    hit(
      ready ? 'outpatient:give' : last >= 0 ? 'outpatient:pack:' + last : 'outpatientview:bag',
      bx - 60,
      by - 50,
      120,
      96,
      ready ? '系袋签收' : '药袋',
      { drop: 'bag' }
    )
    if (ready) txt(bx - 48, by - 59, 96, 25, ['系袋签收'], 'dark')
    if (small) {
      sheet(c, 12, by - 56, 118, 88, rice, sea)
      txt(
        14,
        by - 50,
        114,
        76,
        [
          call.code + ' 取药联',
          ...Clinic.lines(s)
            .filter((l) => l.selected)
            .map((l) => l.label.split(' · ')[0]),
        ],
        'ink'
      )
    } else {
      const names = Clinic.lines(s)
        .filter((l) => l.selected)
        .map((l) => l.label.split(' · ')[0])
      txt(sx, ty + dy + 9, area, 18, [call.code + '　' + names.join(' · ')], 'dark')
    }
  }
  function receipt(c, g) {
    const { p, s, w, d, end, small, hit, txt } = g
    const x = w * (small ? 0.043 : 0.096),
      y = d + 12,
      width = w * (small ? 0.92 : 0.481),
      h = end - y - (small ? 87 : 0)
    const o = Clinic.order(s)
    const check = p.kind === 'take' || p.kind === 'lab'
    const title =
      (check ? '体检随访单' : p.kind === 'fill' ? '药房收据' : p.kind === 'nose' ? '鼻科随诊卡' : '门诊回单') +
      '　¥' +
      p.price
    let rows
    if (check) rows = Conditioning.items(Clinic.reports(s)[0]).map((v) => [v.label, v.value + ' ' + v.unit])
    else if (p.kind === 'fill') rows = Clinic.receipt(s).lines.map((l) => [l.label, '¥' + l.price])
    else if (p.kind === 'nose')
      rows = [
        ['下次复诊', W.date(s.rhinitis.consult).md],
        ['随诊卡', '第 ' + s.rhinitis.visits + ' 回'],
        ['今天', Rhinitis.symptom(s.rhinitis)],
      ]
    else if (p.kind === 'burn')
      rows = [
        ['处置室', '烫伤检查'],
        ['材料联', '已交接'],
      ]
    else if (o)
      rows = [
        [
          o.stage === 'fill' ? '取药联' : '检查单',
          o.stage === 'fill' ? o.drugs.length + ' 件' : o.keys.length + ' 项',
        ],
        ['到期', W.when(Clinic.expires(o))],
      ]
    else rows = [['回诊结束', '未开药']]
    sheet(c, x + 3, y + 3, width, h - 2, '#c18a55')
    sheet(c, x, y, width, h - 3, '#f6e5bd', sea)
    const step = (h - 10) / (rows.length + 1)
    txt(x + 8, y + 6, width - 16, step, [title], 'ink')
    for (const [i, row] of rows.entries()) {
      const yy = y + 6 + step * (i + 1)
      c.line(x + 8, yy, x + width - 9, yy, '#d1b88e')
      txt(x + 11, yy, width - 23, step, row, 'item simple')
    }
    hit('outpatientview:reply', x, y, width, h, '拿起' + title, { drag: 'receipt' })
    const bx = small ? w * 0.25 : w * 0.675,
      by = small ? end - 68 : y + h * 0.5 - 26
    const bw = small ? w * 0.5 : w * 0.2
    ledger(c, bx, by, bw, 59)
    hit('outpatient:collect', bx, by, bw, 59, '收进随访夹', { drop: 'receipt', text: '收回单', style: 'book' })
  }
  function draw(c, g) {
    g.pal = palettes[g.s.loc]
    g.night = W.minute(g.s) > 17 * 60 || W.minute(g.s) < 8 * 60
    if (g.stage === 'queue') queue(c, g)
    else {
      booth(c, g)
      if (g.stage === 'form') forms(c, g)
      else if (g.stage === 'receipt') receipt(c, g)
      else if (g.stage === 'counter' || (!O.numbered(g.p) && g.p.kind !== 'fill')) folio(c, g)
      else if (g.p.kind === 'fill') pharmacy(c, g)
      else machine(c, g)
    }
  }
  function hand(c, x, y, k, gloved = false) {
    const { ellipse, shape, rect, line } = c
    c.placed(x, y, k, () => {
      const base = gloved ? '#9ddacf' : '#efa673',
        light = gloved ? '#d2eee4' : '#ffc78a',
        shade = gloved ? '#6c979f' : '#a65a4c'
      shape([-9, 5, -4, 1, 3, -8, 17, -12, 22, -7, 23, 5, 27, 18, 20, 32, 1, 35, -5, 20, -11, 15], ink)
      shape([-7, 6, -2, 2, 5, -7, 16, -10, 20, -5, 21, 7, 25, 18, 19, 30, 3, 32, -4, 18, -9, 14], shade)
      shape([-7, 7, -1, 2, 6, -6, 16, -9, 18, -4, 17, 8, 21, 14, 13, 23, -2, 19, -9, 13], base)
      for (let i = 0; i < 3; i++) {
        line(7 + i * 5, -3, 10 + i * 4, 10, shade, 2)
        line(7 + i * 5, -6, 9 + i * 5, 0, light, 2)
      }
      ellipse(-3, 8, 6, 9, shade)
      ellipse(-5, 6, 5, 8, base)
      rect(-8, 0, 5, 5, light)
      for (const [a, b] of [
        [0, ink],
        [3, gloved ? white : '#34405b'],
      ])
        shape([-11 + a, 33, 23, 20 + a, 61 - a, 83, 11 + a, 90], b)
      line(-4, 37, 25, 26, gloved ? '#75afa9' : '#758095', 5)
      line(-2, 40, 26, 29, gloved ? '#416d70' : '#23283f', 3)
      for (let i = 0; i < 6; i++) line(-2 + i * 4, 33 - i, 1 + i * 4, 39 - i, '#4f5e75', 2)
    })
  }
  function animate(c, g, t, delta, drag) {
    c.ctx.clearRect(0, 0, g.w, g.h)
    person(c, g, t)
    if (g.bird) crane(c, g.bird.x, g.bird.y, g.chat % 2 ? round(5 * Math.sin(t * 0.01)) : 0)
    if (g.stage === 'queue' && g.p.paper) {
      for (const z of g.targets.filter((v) => v.drop === 'door')) {
        const x = z.x + z.w / 2,
          y = z.y - 4
        c.ellipse(x, y, 5, 3, ink)
        c.ellipse(x, y, 3, 2, t && t % 1450 < 300 ? '#a77348' : gold)
        c.halo(x, y, 13, '#ffad544f')
      }
    }
    if (drag?.moved && drag.obj.drag) {
      const { obj, x, y } = drag
      c.ctx.save()
      c.ctx.globalAlpha = 0.87
      c.ctx.drawImage(
        g.base,
        round(obj.x),
        round(obj.y),
        round(obj.w),
        round(obj.h),
        round(x - obj.w * 0.4),
        round(y - obj.h * 0.5),
        round(obj.w),
        round(obj.h)
      )
      c.ctx.restore()
      hand(c, x + obj.w * 0.31, y + obj.h * 0.24, 0.94)
    } else if (
      delta < 340 &&
      ['pay', 'pin', 'door', 'ticket', 'mark', 'length', 'pack', 'give', 'collect', 'reverse'].includes(g.motion)
    ) {
      const phase = Math.sin((Math.PI * delta) / 340)
      const xx = g.w * 0.68,
        yy = g.h + 9 - (g.h - g.d - 12) * phase * 0.65
      if (['ticket', 'pin', 'give', 'collect'].includes(g.motion)) {
        c.rect(xx - 47, yy - 48, 52, 54, paper)
        c.rect(xx - 43, yy - 45, 44, 4, red)
        c.rect(xx - 40, yy - 33, 36, 3, '#885454')
        c.rect(xx - 40, yy - 27, 20, 2, '#996655')
      }
      hand(c, xx, yy, g.small ? 0.86 : 1.24)
    }
    if (delta < 295 && ['door', 'enter', 'ticket'].includes(g.motion)) {
      const n = round(g.w * 0.5 * (1 - delta / 295) ** 2)
      if (n > 2)
        for (let i = 0; i < 2; i++) {
          const x = i ? g.w - n : 0
          c.rect(x, 0, n, g.h, '#19313cec')
          c.rect(x + (i ? 0 : n - 4), 0, 4, g.h, sea)
          c.rect(x, round(g.h * 0.38), n, 13, '#91c5bb9c')
          c.rect(x, round(g.h * 0.44), n, 4, '#cb977ba1')
        }
    }
  }
  globalThis.OutpatientArt = Object.freeze({ draw, animate })
})()

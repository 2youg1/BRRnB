;(() => {
  'use strict'
  const ink = '#151428',
    black = '#0c1120',
    coal = '#362538',
    cream = '#ffe3a2',
    white = '#fff6d3',
    rust = '#923c32',
    red = '#db4931',
    sun = '#ffac43',
    copper = '#b96035',
    blue = '#506c80',
    steel = '#99b4c2',
    frost = '#e3f6fa',
    shade = '#100c2080',
    cider = '#f89725'
  const warm = ['#502939', '#9d422e', '#d45830', '#ff9b4c'],
    pine = ['#1f253b', '#234047', '#327070', '#78aaa0'],
    navy = ['#212138', '#3a4058', '#505c76', '#91afc4'],
    rose = ['#462039', '#7b3548', '#a64456', '#f68e78'],
    ochre = ['#552733', '#a04c26', '#df822c', '#ffd773']
  const tints = [pine, rose, navy, ochre, warm, ['#2c223d', '#563055', '#874b76', '#d67580']]
  const source = (w, h, paint, seed = 461) => {
    const el = document.createElement('canvas')
    const p = CampPixel.create(el, seed, w, h)
    paint(p)
    return el
  }
  const blit = (p, el, x, y, w = el.width, h = el.height) =>
    p.ctx.drawImage(el, Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  function box(p, x, y, w, h, base, lit = cream, dark = ink) {
    p.rect(x, y, w, h, dark)
    p.rect(x + 1, y + 1, w - 2, h - 2, base)
    p.rect(x + 1, y + 1, w - 2, 1, lit)
    p.rect(x + 1, y + 2, 1, h - 4, '#ffffff3d')
    p.rect(x + w - 4, y + 2, 3, h - 4, shade)
    p.rect(x + 1, y + h - 3, w - 2, 2, '#14122565')
  }
  function steelBand(p, x, y, w, h) {
    const { rect: R } = p
    R(x, y, w, h, ink)
    for (const [a, b, c] of [
      [0.02, 0.96, '#3b465b'],
      [0.05, 0.75, blue],
      [0.08, 0.53, '#788b9a'],
      [0.15, 0.25, '#adbdc1'],
      [0.21, 0.1, '#fff1bd'],
      [0.32, 0.05, '#ffe6a4'],
      [0.55, 0.04, '#ad9b84'],
      [0.8, 0.04, '#263246'],
      [0.93, 0.04, '#9ba3ad'],
    ])
      R(x + a * w, y + 1, Math.max(1, w * b), h - 2, c)
    R(x + 1, y + 1, w - 2, 1, cream)
    R(x + 2, y + h - 4, w - 4, 2, '#25142861')
  }
  function wood(p, x, y, w, h, cool = false) {
    const { rect: R, rand, fade, patch, line } = p
    const count = Math.max(1, Math.round(h / 30))
    const dy = Math.ceil(h / count)
    for (let i = 0; i < count; i++) {
      const t = y + i * dy
      const col = cool ? ['#88483c', '#583038'] : i % 2 ? ['#ac5736', '#874033'] : ['#bf693b', '#934635']
      fade(x, t, w, dy, ...col)
      R(x, t, w, 1, ink)
      R(x, t + 1, w, 1, '#ffd99689')
      R(x, t + dy - 2, w, 2, '#27153260')
      patch(
        x,
        t + 2,
        w,
        dy - 4,
        ['#ffbf7254', '#5122376a', '#351b3059', '#ffd79744'],
        Math.ceil((w * dy) / 34),
        9
      )
      for (let j = 0; j < Math.ceil(w / 87); j++) {
        const a = x + rand(w),
          b = t + 4 + rand(dy - 7)
        line(a, b, a + 15 + rand(52), b - 1, '#59212c55')
        line(a + 8, b + 1, a + 17 + rand(23), b, '#ffb76e66')
      }
      for (let j = 16 + rand(4); j < w; j += 120) {
        R(x + j, t + 6, 3, 3, '#4d2932')
        R(x + j, t + 6, 2, 1, '#ffcf88')
      }
    }
    p.fade(x, y, w, h, '#22112045', '#34142d1c')
  }
  function apple(p, x, y, d = 1, v = 0) {
    const { ellipse: E, rect: R, line: L } = p
    const c = v ? ['#783137', '#b04e23', '#ed8933', '#ffc659'] : ['#68192c', '#b82328', '#e03c25', '#fb6931']
    E(x, y, 7 * d, 6 * d, c[0])
    E(x, y - d, 6 * d, 6 * d, c[1])
    E(x - d, y - d, 5 * d, 5 * d, c[2])
    E(x - 2 * d, y - 3 * d, 3 * d, 2 * d, c[3])
    R(x - 4 * d, y - 4 * d, 2 * d, d, white)
    L(x, y - 5 * d, x + d, y - 9 * d, coal, Math.round(d))
    L(x + 2 * d, y - 7 * d, x + 5 * d, y - 8 * d, '#749946', Math.ceil(d * 1.5))
  }
  function lamp(p, x, y, d = 1) {
    const { ellipse: E, rect: R, line: L, halo } = p
    L(x, y - 37 * d, x, y - 14 * d, black, 2)
    R(x - 7 * d, y - 15 * d, 14 * d, 28 * d, black)
    E(x, y, 10 * d, 13 * d, '#54182a')
    E(x, y, 9 * d, 12 * d, red)
    E(x - d, y, 6 * d, 11 * d, '#ff8528')
    E(x - d, y, 4 * d, 10 * d, '#ffca58')
    for (let j = -3; j <= 3; j++) {
      const width = (j === 3 || j === -3 ? 6 : 9) * d
      R(x - width, y + j * 3 * d, width * 2, Math.max(1, d * 0.6), '#8b1f2388')
    }
    R(x - 7 * d, y + 12 * d, 14 * d, 3 * d, black)
    R(x - 2 * d, y + 15 * d, 4 * d, 2 * d, sun)
    for (let i = -2; i <= 2; i++) L(x + i, y + 16 * d, x + i * 2 - 1, y + 23 * d, i % 2 ? red : copper)
    R(x - 4 * d, y - 6 * d, 2 * d, 8 * d, white)
    halo(x, y, 23 * d, '#ff680390')
    halo(x, y, 14 * d, '#ffb5276a')
    halo(x, y, 42 * d, '#ffaf3d4f')
  }
  function festoon(p, x, x2, y, n) {
    let old = x,
      top = y
    for (let i = 1; i <= n; i++) {
      const xx = Math.round(x + ((x2 - x) * i) / n),
        yy = y + Math.round(10 * Math.sin((Math.PI * i) / n))
      p.line(old, top, xx, yy, ink, 2)
      p.rect(xx - 1, yy, 3, 4, black)
      p.rect(xx - 1, yy + 3, 3, 3, i % 3 ? cream : '#ffd480')
      p.halo(xx, yy + 4, i % 3 ? 9 : 13, i % 3 ? '#ff8738a9' : '#ffe694af')
      old = xx
      top = yy
    }
  }
  function skyline(p, v) {
    const { s, w, h, work, yard } = v
    const { rect: R, patch, rand, ellipse: E } = p
    const day = v.day
    const hh = work ? yard * 0.88 : yard * 0.77
    p.fade(0, 0, w, h, day ? '#84b0d6' : '#1a1e48', day ? '#c9e3e2' : '#324472')
    CampPixel.district(p, s, 0, 0, w, Math.ceil(hh), day)
    R(0, 0, w, hh, day ? '#b8d7ef25' : '#0a0f2c2a')
    p.fade(0, hh, w, yard - hh + 5, day ? '#567896' : '#172446', day ? '#384261' : '#151e3f')
    for (let i = 0; i < w * 0.72; i++) {
      const x = rand(w),
        y = rand(yard - hh)
      R(x, hh + y, rand(11) + 1, 1, rand(4) ? '#bedcff4a' : '#0d162769')
    }
    for (let i = 0; i < w; i += 69) {
      const x = i + rand(35),
        cold = i % 2
      for (let j = 0; j < 27; j++)
        R(x + rand(12) - 6, hh + rand(yard - hh), rand(11) + 1, 1, cold ? '#bae7ff55' : '#ffab5380')
    }
    for (let x = 0; x < w; x += 5) E(x, hh, 3 + rand(6), 1 + rand(3), day ? '#e4fbfb' : '#a7c4ea')
    patch(0, hh, w, 3, ['#e6faff', '#6c81b0', '#8dadcb'], w / 2, 3)
    for (const x of [w * 0.05, w * 0.95]) {
      R(x, hh * 0.24, 3, hh * 0.77, black)
      R(x - 1, hh * 0.25, 1, hh * 0.74, blue)
      R(x - 3, hh - 10, 9, 9, ink)
      R(x - 6, hh * 0.26, 15, 2, ink)
      R(x - 3, hh * 0.26 + 2, 9, 3, cream)
      p.halo(x + 2, hh * 0.26, 18, '#ffb950ac')
      p.halo(x + 1, hh - 9, 24, '#ff873437')
    }
  }
  function jar(p, x, y, w, h, i) {
    const c = tints[i % 6]
    box(p, x + 2, y + 3, w - 4, h - 2, c[0], c[1])
    box(p, x, y + h * 0.25, w, h * 0.75, c[2], c[3])
    box(p, x + 2, y, w - 4, 5, c[1], cream)
    p.rect(x + 3, y + h * 0.55, w - 6, Math.ceil(h * 0.23), i % 2 ? '#f3c170' : '#ffdd92')
    p.rect(x + 4, y + h * 0.32, 1, h * 0.34, '#ffffff96')
    p.rect(x + 4, y + h * 0.6, w / 3, 1, rust)
  }
  function wheel(p, x, y) {
    const { ellipse: E, line: L } = p
    E(x, y + 12, 23, 5, shade)
    for (const [r, c] of [
      [17, black],
      [14, '#292433'],
      [11, ink],
      [9, blue],
      [8, steel],
      [6, '#49596c'],
      [4, '#282337'],
    ])
      E(x, y, r, r, c)
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * i) / 4
      L(
        x + 6 * Math.cos(a),
        y + 6 * Math.sin(a),
        x + 7 * Math.cos(a),
        y + 7 * Math.sin(a),
        i % 2 ? coal : cream,
        2
      )
    }
    L(x - 6, y - 12, x + 6, y - 12, '#5f5357')
  }
  function cart(p, v) {
    const { rect: R, shape: S, patch, fade, ellipse: E, rand, line: L } = p
    const active = v.open || v.hire || v.done
    const key = tints[v.s.loc % tints.length]
    E(316, 225, 292, 13, '#11162ab8')
    L(80, 200, 17, 155, black, 7)
    R(5, 148, 38, 6, ink)
    R(6, 149, 34, 2, copper)
    box(p, 44, 52, 520, 157, key[2], key[3])
    R(47, 180, 514, 33, key[1])
    R(48, 188, 514, 3, key[0])
    R(48, 190, 514, 2, key[3])
    patch(48, 174, 510, 33, ['#ffcf7d4d', '#100f2355', '#24223b4f'], 470, 4)
    steelBand(p, 53, 200, 501, 9)
    R(57, 203, 489, 2, '#e8e1cc')
    for (let x = 58; x < 545; x += 27) R(x, 203, 11, 2, rust)
    for (const x of [97, 518]) wheel(p, x, 209)
    R(46, 50, 518, 122, coal)
    fade(52, 59, 508, 111, active ? '#532433' : '#1b2438', active ? '#cb652c' : '#353545')
    for (let i = 0; i < 31; i++) {
      R(55 + i * 16, 61, 1, 108, '#190f3371')
      R(56 + i * 16, 61, 1, 108, '#fed7832c')
    }
    for (const x of [63, 398]) {
      for (const y of [99, 136]) {
        R(x, y, 140, 4, '#31192a')
        R(x, y, 140, 1, '#df924c')
        R(x, y + 5, 140, 3, shade)
        for (let i = 0; i < 8; i++) {
          const a = x + 5 + i * 16,
            b = rand(13) + 13
          if (i % 4 === 3) {
            for (let j = 0; j < 3; j++) {
              box(p, a, y - 5 - j * 4, 15, 5, '#d7bf8f', '#fff2c4', '#734638')
            }
          } else jar(p, a, y - b, 12, b, i + x)
        }
      }
      for (let i = 0; i < 4; i++) {
        const xx = x + 12 + i * 22
        R(xx, 140, 1, 15, ink)
        E(xx, 158, 5, 8, ink)
        E(xx, 158, 4, 7, steel)
        E(xx + 1, 159, 3, 6, blue)
      }
    }
    box(p, 210, 62, 160, 65, '#253143', '#c27448')
    R(212, 64, 155, 61, '#483039')
    for (let x = 213; x < 366; x += 4) R(x, 64, 1, 61, '#291a2b')
    for (const x of [175, 397]) {
      L(x, 38, x, 67, ink, 2)
      R(x - 2, 63, 5, 7, black)
      S([x - 6, 65, x + 6, 65, x + 17, 74, x - 17, 74], ink)
      S([x - 5, 66, x + 5, 66, x + 15, 73, x - 15, 73], copper)
      R(x - 14, 74, 28, 2, sun)
      R(x - 8, 75, 16, 2, white)
      p.halo(x, 75, 53, active ? '#ff84279c' : '#291d2c50')
      p.halo(x, 77, 23, '#ffcf6485')
    }
    if (!active) {
      for (let y = 57; y <= 169; y += 8) box(p, 49, y, 512, 9, '#44516a', '#738ca6')
      R(245, 158, 46, 5, ink)
      R(248, 159, 40, 1, steel)
    }
    for (const x of [43, 557, 208, 378]) {
      steelBand(p, x, 45, 8, 132)
      R(x + 3, 49, 2, 119, '#ffbf6955')
    }
    for (const x of [46, 552]) R(x, 181, 8, 5, '#ff5022')
    box(p, 40, 165, 530, 14, '#a55430', cream)
    R(42, 168, 524, 2, '#d58340')
    R(42, 176, 524, 3, '#652d2a')
    R(46, 180, 510, 3, shade)
    patch(45, 170, 518, 5, ['#ffbe79', '#4020336b'], 110, 6)
    if (active) {
      for (let i = 0; i < 6; i++) apple(p, 415 + i * 13, 155 - rand(7), 1, i % 2)
      box(p, 403, 155, 94, 13, '#b45c2d', '#ffd890')
      R(415, 159, 30, 3, '#6a2c26')
      R(457, 159, 28, 3, '#6a2c26')
      steelBand(p, 78, 140, 42, 27)
      E(99, 140, 20, 6, ink)
      E(99, 140, 19, 5, steel)
      R(95, 132, 8, 4, black)
      for (let i = 0; i < 10; i++)
        L(139 + rand(16), 131 + rand(8), 145 + rand(9), 158, rand(2) ? white : copper, 2)
      steelBand(p, 137, 149, 21, 18)
      jar(p, 503, 130, 18, 37, 1)
      jar(p, 533, 146, 14, 20, 4)
    }
    const valance = active ? ['#cf422c', '#f7c471'] : ['#573945', '#857064']
    box(p, 27, 14, 556, 44, '#572434')
    for (let x = 28, i = 0; x < 580; x += 23, i++) {
      const c = valance[i % 2]
      R(x, 15, 23, 37, c)
      R(x, 54, 22, 5, c)
      R(x + 2, 59, 18, 3, c)
      R(x, 58, 2, 3, ink)
      R(x + 19, 58, 2, 3, ink)
      R(x + 1, 18, 3, 34, '#fff58e49')
      R(x + 14, 19, 9, 40, '#76143124')
      R(x + 19, 23, 3, 34, '#43112d38')
      R(x, 50, 22, 4, '#4e1c347d')
      R(x, 53, 22, 2, '#ffcf7d71')
    }
    patch(28, 19, 544, 31, ['#260f303d', '#fff8a244'], 350)
    R(23, 12, 565, 5, coal)
    R(23, 12, 565, 2, steel)
    for (let x = 26; x < 581; x += 3) {
      const h = 3 + rand(5)
      R(x, 12 - h, 4, h + 1, '#dce7f1')
      R(x, 12, 3, rand(4), '#98b4d3')
      if (!rand(7)) L(x, 12, x, 18 + rand(6), '#c2e1ed')
    }
    box(p, 205, 20, 174, 34, key[0], cream)
    box(p, 208, 23, 168, 28, key[1], key[3], key[2])
    for (const x of [211, 371]) R(x, 28, 2, 18, cream)
    patch(210, 23, 159, 27, ['#190e2f40', '#ffcd6d30'], 130)
    for (const x of [39, 571]) lamp(p, x, 89, 1.84)
    festoon(p, 61, 193, 58, 9)
    festoon(p, 397, 543, 58, 10)
    if (!active) R(24, 12, 562, 198, '#0c163b58')
  }
  function face(p, id, boss = false, blink = false, talk = false, glow = false) {
    const { rect: R, shape: S, ellipse: E, patch, line: L, path: D } = p
    const jacket = tints[id % 6],
      cap = boss ? ochre : tints[(id + 3) % 6],
      scarf = boss ? warm : tints[(id + 4) % 6]
    const skin = id % 3 === 0 ? '#f5ab72' : id % 3 === 1 ? '#df976a' : '#ecac82'
    const dark = '#ae5746',
      light = '#ffcc8a',
      hair = id === 1 && !boss ? '#7b6260' : '#342033'
    const long = id % 2 === 0 && !boss
    const glasses = boss || id === 1 || id === 6
    if (long) {
      E(70, 33, 12, 13, ink)
      E(70, 31, 10, 9, hair)
      E(66, 55, 13, 17, ink)
    }
    S([2, 103, 4, 84, 17, 69, 30, 62, 59, 62, 77, 72, 85, 89, 88, 103], ink)
    S([5, 103, 7, 85, 19, 70, 29, 67, 60, 66, 74, 73, 82, 87, 84, 103], jacket[1])
    S([7, 95, 9, 84, 19, 73, 31, 68, 52, 74, 64, 100, 64, 103, 7, 103], jacket[2])
    D([8, 85, 19, 74, 29, 71], jacket[3], 2)
    D([77, 77, 82, 88, 83, 98], jacket[3], 2)
    R(18, 88, 5, 14, jacket[1])
    R(66, 87, 5, 17, jacket[1])
    if (boss) {
      R(22, 71, 6, 27, '#eed89f')
      R(59, 71, 6, 27, '#927c64')
      box(p, 21, 86, 45, 22, '#d6ae71', '#ffdc96', '#613e31')
      for (let x = 24; x < 64; x += 5) R(x, 88, 2, 18, '#c26235')
      R(32, 91, 21, 7, '#f7e1ac')
      R(35, 94, 14, 2, rust)
    } else {
      R(40, 79, 5, 24, jacket[0])
      for (let y = 83; y < 104; y += 6) R(41, y, 2, 2, cream)
    }
    E(44, 65, 28, 15, ink)
    E(43, 63, 26, 14, scarf[1])
    S([18, 60, 25, 61, 50, 67, 65, 59, 68, 69, 51, 77, 40, 77, 23, 70], scarf[2])
    D([21, 65, 35, 71, 49, 73], scarf[3], 2)
    D([67, 66, 56, 71, 52, 79, 54, 95], scarf[0], 9)
    D([66, 65, 56, 71, 53, 79, 54, 94], scarf[2], 6)
    for (let y = 78; y < 96; y += 4) R(51, y, 6, 1, scarf[1])
    for (let x = 51; x < 58; x += 2) R(x, 94, 1, 4, scarf[3])
    E(44, 39, 29, 28, ink)
    E(44, 37, 27, 27, hair)
    for (const x of [19, 69]) {
      E(x, 47, 6, 7, ink)
      E(x, 47, 4, 5, dark)
      E(x - 1, 46, 2, 3, skin)
    }
    E(44, 44, 24, 22, ink)
    E(44, 44, 22, 20, dark)
    E(43, 42, 21, 19, skin)
    E(41, 41, 17, 16, light)
    R(26, 48, 8, 4, '#ea8561')
    R(54, 48, 7, 4, '#ea8561')
    for (const x of [28, 32, 56, 60]) L(x, 49, x - 1, 51, '#c66153')
    S(
      [20, 36, 22, 22, 64, 20, 69, 37, 63, 42, 58, 33, 56, 37, 51, 33, 46, 34, 41, 30, 35, 36, 30, 35, 24, 44],
      hair
    )
    for (const x of [34, 53]) {
      R(x - 4, 36, 8, 2, hair)
      if (glasses) {
        R(x - 9, 39, 18, 10, ink)
        R(x - 7, 40, 14, 7, '#ffe1a4')
        L(x - 7, 44, x - 4, 41, white, 2)
        R(42, 41, 4, 2, ink)
      }
      if (blink || talk) D([x - 2, 44, x, 42, x + 2, 44], ink, 2)
      else {
        R(x - 1, 41, 4, 6, ink)
        R(x - 1, 41, 1, 2, white)
      }
    }
    R(43, 46, 2, 4, '#d27752')
    R(43, 50, 3, 1, '#a25241')
    if (id === 1 || id === 3) S([33, 55, 41, 51, 45, 52, 49, 51, 56, 55, 57, 58, 49, 55, 44, 55, 35, 58], hair)
    if (talk) {
      E(44, 56, 4, 3, coal)
      R(42, 57, 4, 1, red)
    } else D([39, 54, 42, 56, 46, 56, 49, 54], coal)
    if (boss || id % 3 !== 0) {
      p.clip([0, 0, 88, 0, 88, 29, 0, 29], () => {
        E(44, 25, 28, 23, ink)
        E(44, 25, 26, 21, cap[1])
        E(42, 23, 23, 18, cap[2])
        E(40, 17, 15, 11, cap[2])
        for (let x = 24; x < 64; x += 5) L(44 + (x - 44) * 0.65, 10, x, 23, x < 50 ? cap[3] : cap[1])
        D([21, 19, 26, 12, 35, 7, 45, 6], cap[3], 2)
        if (id % 2 === 0) {
          E(44, 5, 6, 5, ink)
          E(43, 5, 5, 4, cap[3])
        }
      })
      box(p, 14, 21, 60, 12, cap[1], cap[3])
      R(16, 23, 55, 6, cap[2])
      for (let x = 16; x < 70; x += 3) R(x, 23, 1, 8, cap[1])
      box(p, 36, 21, 16, 11, cream, white, cap[0])
      if (boss) apple(p, 44, 27, 0.47)
      else R(39, 26, 10, 2, red)
      patch(21, 17, 42, 13, ['#26193049', '#ffeda755'], 24)
    } else {
      E(44, 21, 26, 11, hair)
      D([22, 23, 32, 16, 44, 14, 60, 19], id === 3 ? '#83503a' : '#b36a45', 2)
      R(20, 24, 45, 4, scarf[1])
      R(20, 25, 45, 1, scarf[3])
    }
    if (!boss) {
      if (id === 0 || id === 6) {
        D([14, 42, 15, 28, 21, 16, 35, 9, 51, 9, 64, 15, 73, 27, 74, 43], ink, 4)
        D([16, 39, 17, 28, 23, 17, 34, 11, 52, 11, 65, 18, 71, 28, 72, 38], id === 0 ? cream : rose[3], 2)
        for (const x of [12, 68]) {
          box(p, x, 36, 10, 18, scarf[3], white)
          R(x + 2, 39, 4, 11, scarf[1])
        }
        if (id === 0) {
          D([16, 53, 19, 59, 31, 59], ink, 2)
          R(29, 56, 8, 4, ink)
          R(30, 57, 4, 1, steel)
        } else {
          D([73, 53, 72, 69, 59, 87], ink, 2)
          R(59, 82, 8, 12, ink)
          R(60, 84, 6, 7, '#81d5cf')
        }
      }
      if (id === 1 || id === 5) {
        for (const x of [10, 67]) {
          R(x, 83, 10, 6, cream)
          R(x, 84, 10, 2, id === 5 ? cider : '#98c2cb')
        }
        R(27, 85, 11, 10, jacket[1])
        R(28, 87, 9, 3, white)
        R(30, 91, 3, 2, steel)
      }
      if (id === 2 || id === 4) {
        const hue = id === 2 ? cream : '#ffd476'
        for (let i = 0; i < 5; i++) E(67 + 5 * Math.cos(i * 1.256), 29 + 5 * Math.sin(i * 1.256), 3, 3, hue)
        E(66, 29, 3, 3, red)
        if (id === 4) {
          R(24, 82, 12, 16, jacket[1])
          R(26, 76, 2, 11, cream)
          R(30, 79, 3, 10, red)
          R(24, 86, 12, 2, jacket[3])
        }
      }
      if (id === 3 || id === 7) {
        R(18, 78, 20, 17, '#ab8466')
        for (let i = 0; i < 3; i++) R(21, 82 + i * 3, 13, 1, cream)
        L(22, 77, 24, 81, ink, 2)
        if (id === 7) D([19, 48, 24, 61, 37, 65, 47, 67, 58, 62, 66, 48], hair, 4)
      }
    }
    for (const x of [16, 72]) {
      E(x, 99, 12, 8, ink)
      E(x, 98, 10, 7, dark)
      E(x - 1, 96, 9, 5, skin)
      for (let j = -5; j < 7; j += 4) R(x + j, 97, 1, 4, dark)
      R(x - 6, 93, 9, 2, light)
    }
    if (glow) p.halo(28, 75, 49, '#ff8b321f')
  }
  function soup(p, x, y, w, h, q) {
    const { ellipse: E, rand, rect: R, line: L } = p
    E(x, y, w, h, '#893c28')
    E(x, y - 1, w - 1, h - 1, q.recipe.meals ? '#f4b659' : '#cf7636')
    for (let i = 0; i < (w * h) / 6; i++) {
      const dx = rand(2 * w) - w
      const dy = rand(2 * h) - h
      if ((dx / w) ** 2 + (dy / h) ** 2 > 0.79) continue
      R(
        x + dx,
        y + dy,
        1 + rand(4),
        rand(2) + 1,
        p.pick(q.recipe.meals ? [cream, white, '#e8ad61'] : ['#fead39', '#ffe188', copper])
      )
    }
    if (q.recipe.veg) {
      for (let i = 0; i < 14; i++) {
        const a = x + rand(w) - w * 0.6,
          b = y + rand(h) - h * 0.65
        L(a, b, a + rand(10), b + rand(5) - 2, i % 3 ? '#326443' : '#69983d', 3)
        R(a, b, 3, 1, '#c4d265')
      }
    }
    if (q.recipe.fruit)
      for (let i = -1; i < 2; i++) {
        E(x + i * 12, y + i * 3, 8, 4, red)
        E(x + i * 12, y - 1 + i * 3, 7, 3, cream)
      }
    for (let i = 0; i < (q.recipe.egg || 0); i++) {
      const xx = x + (i ? 10 : -9)
      E(xx, y - 1, 13, 7, '#bd6845')
      E(xx, y - 2, 13, 7, white)
      E(xx + 1, y - 3, 7, 5, copper)
      E(xx, y - 4, 6, 4, cider)
      R(xx - 2, y - 6, 3, 2, cream)
    }
  }
  function pot(p, v, small) {
    const { rect: R, ellipse: E, line: L, shape: S } = p
    E(70, 90, 54, 11, shade)
    if (small) {
      const full = v.p?.ladle
      E(70, 85, 30, 9, ink)
      E(70, 82, 28, 8, '#9d4a37')
      S([19, 53, 121, 53, 114, 71, 92, 87, 48, 87, 26, 71], ink)
      S([22, 53, 118, 53, 111, 70, 92, 85, 49, 85, 28, 70], '#c79165')
      S([22, 53, 81, 53, 76, 85, 49, 85, 28, 70], '#fff0bc')
      S([25, 61, 36, 67, 44, 81, 34, 74], '#eda35c')
      for (let i = 0; i < 2; i++)
        p.path(
          [23, 58 + i * 4, 41, 70 + i * 4, 74, 74 + i * 4, 100, 71 + i * 4, 114, 60 + i * 4],
          i ? red : rust,
          2
        )
      E(70, 53, 51, 20, ink)
      E(70, 53, 49, 18, white)
      E(70, 53, 46, 16, '#bf916f')
      E(70, 55, 41, 13, '#ffe3af')
      if (full) {
        soup(p, 70, 50, 44, 16, v.q)
        if (full === 'rim') {
          for (let i = 0; i < 25; i++) {
            const a = i * Math.PI * 0.076
            const x = 70 + 36 * Math.cos(a)
            const y = 50 + 11 * Math.sin(a)
            R(x, y, 3, 2, v.q.recipe.meals ? rust : sun)
            R(x, y, 2, 1, v.q.recipe.meals ? copper : cream)
          }
        }
      }
      L(92, 52, 121, 20, ink, 6)
      L(92, 51, 121, 19, '#bd7245', 4)
      L(92, 50, 121, 18, cream)
      return
    }
    steelBand(p, 18, 44, 104, 45)
    E(70, 85, 51, 9, ink)
    E(70, 83, 50, 9, blue)
    E(70, 80, 50, 10, steel)
    steelBand(p, 18, 46, 104, 36)
    R(19, 79, 102, 4, '#27314283')
    for (const x of [4, 115]) {
      box(p, x, 49, 21, 9, '#362737', '#a57555')
      R(x + 4, 52, 14, 3, ink)
    }
    E(70, 43, 54, 21, ink)
    E(70, 43, 52, 19, '#c6d2c9')
    E(70, 43, 50, 17, '#44546a')
    soup(p, 70, 42, 47, 15, v.q)
    L(81, 43, 112, 10, ink, 7)
    L(81, 42, 112, 10, copper, 5)
    L(81, 41, 112, 9, cream, 2)
    E(81, 43, 11, 5, '#732c21')
    E(81, 41, 11, 4, '#cb7342')
    R(77, 40, 6, 1, '#fdb060')
    box(p, 54, 66, 32, 12, '#8a2928', '#ffd37d', '#602235')
    R(58, 70, 9, 1, cream)
    R(58, 73, 21, 1, cream)
    p.halo(53, 39, 36, '#ffb72736')
  }
  function noodles(p, x, y, w, h, levels, base = false) {
    const { rand, ellipse: E, path: D, rect: R } = p
    const burnt = levels.brown === 8
    const dark = levels.soy === 2
    const palette = burnt
      ? ['#281a29', '#4b2124', '#783525']
      : !levels.soy
        ? [copper, '#f0b658', '#ffe599']
        : dark
          ? ['#5c2128', '#a74527', '#ea7a2f']
          : ['#823022', '#d56e2b', '#ffb948']
    E(x, y, w, h, palette[0])
    for (let i = 0; i < (w * h) / 10; i++) {
      const a = rand(w * 2) - w,
        b = rand(h * 2) - h
      if ((a / w) ** 2 + (b / h) ** 2 > 0.78) continue
      const xx = x + a,
        yy = y + b,
        c = rand(6)
      const pts = [xx - 7, yy, xx - 6, yy - 2, xx - 3, yy - c, xx + 4, yy - 1, xx + 6, yy + 2, xx + 3, yy + 3]
      D(pts, palette[0], 3)
      D(
        pts.map((n, j) => (j % 2 ? n - 1 : n)),
        palette[1],
        2
      )
      D(
        pts.slice(0, 8).map((n, j) => (j % 2 ? n - 2 : n)),
        palette[2]
      )
      if (levels.greens && i % 3 === 0) {
        R(xx, yy, rand(5) + 3, rand(3) + 1, burnt ? '#584027' : i % 2 ? '#6d9937' : '#b5bd4a')
        R(xx + 1, yy, 3, 1, cream)
      }
      if (levels.herb && i % 3 === 1) R(xx, yy, 3, 2, '#358445')
      if (levels.brown >= 5 && i % 2) R(xx - 4, yy + 3, rand(6) + 2, 2, burnt ? black : '#6a281c')
    }
    if (base) {
      for (let xx = 48; xx < 94; xx += 5) p.line(xx, 44, xx + 11, 73, '#fff4c3')
    }
  }
  function tray(p, v, wok = false) {
    const { rect: R, shape: S, line: L, ellipse: E } = p
    const dinner = v.r?.box
    const half = v.p?.kind === 'half'
    const closed = !wok && (!half || !v.p.open || v.p.wrap)
    R(10, 81, 123, 16, shade)
    if (wok) {
      S([21, 54, 13, 11, 127, 11, 119, 54], ink)
      S([22, 51, 16, 13, 124, 13, 118, 51], '#edc488')
      S([28, 43, 23, 18, 119, 18, 113, 43], '#c79463')
      R(29, 43, 84, 2, cream)
      R(27, 19, 86, 1, '#a26949')
      R(66, 8, 11, 5, cream)
    } else if (!half || !v.p.open) {
      box(p, 23, 36, 103, 56, rust)
      box(p, 25, 39, 99, 49, '#da8e4d')
      R(28, 78, 94, 4, coal)
      R(28, 82, 81, 2, cider)
    }
    S([11, 62, 128, 62, 123, 91, 18, 91], ink)
    S([15, 65, 124, 65, 120, 89, 20, 89], '#ad6243')
    R(24, 74, 86, 12, '#d4945a')
    R(25, 79, 51, 2, '#f4c285')
    R(55, 82, 22, 2, rust)
    S([9, 73, 20, 32, 117, 32, 131, 73], ink)
    S([12, 70, 22, 34, 115, 34, 127, 70], cream)
    S([16, 68, 25, 36, 113, 36, 123, 68], '#ab6a45')
    S([20, 67, 26, 38, 110, 38, 120, 67], '#e6aa65')
    if (dinner) noodles(p, 70, 53, 48, 17, { ...dinner, greens: true })
    if (!wok) {
      soup(p, 54, 52, 31, 14, v.q)
      for (let y = 43; y <= 64; y += 7) {
        E(92, y, 8, 4, y === 43 ? '#6f9938' : red)
        E(107, y, 6, 4, y === 50 ? copper : '#fcba4f')
        R(88, y - 2, 7, 1, cream)
      }
      if (closed) {
        S([11, 72, 21, 33, 117, 33, 129, 72], '#fff3c28a')
        S([29, 69, 57, 36, 75, 36, 47, 69], '#fffde57a')
        R(16, 72, 110, 2, white)
        if (v.p?.wrap) {
          box(p, 16, 31, 110, 60, '#e8d8ac', white)
          for (let y = 38; y < 86; y += 5)
            for (let x = 21; x < 104; x += 32) R(x, y, 24 + p.rand(6), 2, '#50484b62')
          R(21, 34, 62, 5, '#484043')
          if (v.p.wrap === 'knot') {
            R(68, 30, 3, 62, rust)
            R(15, 56, 110, 3, rust)
            for (const x of [61, 78]) {
              E(x, 52, 8, 5, rust)
              E(x, 52, 5, 3, cream)
            }
          }
        } else {
          S([51, 32, 80, 32, 82, 71, 50, 71], red)
          R(50, 71, 32, 19, rust)
          R(54, 40, 22, 18, cream)
          R(58, 44, 14, 2, rust)
          R(58, 49, 10, 2, rust)
          L(52, 62, 79, 62, white, 1, 2)
          R(76, 57, 8, 9, cream)
          R(79, 59, 5, 3, red)
        }
      }
    }
    if (wok && dinner)
      for (let j = 0; j < dinner.sticks; j++) {
        const y = 76 + j * 6
        R(23, y, 92, 5, ink)
        R(24, y + 1, 90, 3, white)
        R(34, y + 1, 15, 3, red)
        R(86, y + 1, 28, 3, sun)
      }
  }
  function drink(p, v, flask) {
    const { rect: R, shape: S, ellipse: E, line: L } = p
    const pour = v.m
    const k = flask ? 1 : 0
    E(70, 97, 40, 7, shade)
    if (flask) {
      R(92, 23, 17, 6, ink)
      R(104, 25, 8, 40, ink)
      R(91, 59, 17, 7, ink)
      R(96, 24, 10, 2, steel)
      R(106, 28, 2, 30, blue)
      steelBand(p, 52, 15, 36, 82)
      E(70, 92, 26, 8, ink)
      E(70, 89, 25, 8, blue)
      steelBand(p, 43, 24, 54, 69)
      R(45, 32, 50, 50, '#1c4853')
      R(48, 33, 36, 48, '#247572')
      R(51, 33, 10, 47, '#41928a')
      R(52, 33, 2, 47, '#8ab39c')
      R(62, 33, 2, 47, '#4e9987')
      R(46, 77, 47, 2, cream)
      R(46, 73, 47, 2, cider)
      p.patch(47, 38, 39, 37, ['#edffe663', '#0717385b'], 73)
      if (!pour) {
        box(p, 48, 4, 44, 17, '#23404d', steel)
        R(51, 7, 31, 10, '#337273')
        R(53, 7, 6, 10, '#85afa6')
        for (let x = 52; x < 88; x += 4) R(x, 11, 2, 6, '#13223387')
        E(70, 5, 21, 4, ink)
        E(70, 4, 20, 3, '#498884')
        apple(p, 69, 55, 1.5)
      }
    } else {
      S([35, 32, 105, 32, 95, 94, 88, 98, 52, 98, 45, 94], ink)
      S([37, 33, 103, 33, 93, 93, 86, 96, 54, 96, 47, 93], '#e2a76d')
      S([38, 33, 87, 33, 82, 96, 54, 96, 47, 93], '#ffe9b5')
      S([39, 38, 50, 38, 56, 93, 48, 91], white)
      S([41, 51, 99, 51, 95, 79, 44, 79], '#bf3d29')
      R(43, 54, 53, 1, cream)
      R(45, 76, 48, 1, cream)
      apple(p, 68, 66, 1.2, 1)
      if (v.p?.seated) {
        R(39, 83, 62, 11, coal)
        R(41, 84, 58, 6, blue)
        R(43, 84, 44, 2, steel)
      }
    }
    if (pour || !flask) {
      const y = flask ? 15 : 32,
        w = flask ? 19 : 36
      E(70, y, w + 1, 8, ink)
      E(70, y, w, 7, flask ? steel : white)
      E(70, y, w - 3, 5, coal)
      if (pour && pour.level) {
        E(70, y + 1, w - 4, 4, pour.juice ? cider : '#bde5ea')
        L(64, y, 72, y, white)
      }
    }
    if (pour) {
      const x = 58,
        y = 40 - k * 12,
        h = 46 + k * 10
      box(p, x, y, 25, h, '#203145', white, ink)
      const a = Math.round(((h - 4) * pour.level) / pour.capacity)
      R(
        x + 2,
        y + h - 2 - a,
        21,
        a,
        pour.pulp >= 2.5 ? '#e55725' : pour.pulp >= 1.5 ? '#ff922c' : pour.juice ? '#ffd354' : '#96cfdf'
      )
      R(x + 2, y + h - 2 - a, 21, 1, white)
      R(x + 4, y + 3, 2, h - 6, '#ffffca66')
      for (let i = 1; i < 11; i++) R(x + 17, y + h - 2 - Math.round(((h - 4) * i) / 11), i % 3 ? 6 : 4, 1, white)
      R(x + 13, y + 2, 14, 1, red)
    }
  }
  function dispenser(p, fruit) {
    const { rect: R, ellipse: E, line: L } = p
    const col = fruit ? rust : pine[1]
    E(70, 95, 54, 9, shade)
    box(p, 18, 81, 105, 15, col)
    steelBand(p, 75, 84, 43, 8)
    R(78, 84, 37, 1, cream)
    for (let x = 79; x < 113; x += 4) R(x, 87, 2, 3, ink)
    steelBand(p, 25, 16, 65, 64)
    R(19, 36, 5, 16, ink)
    R(22, 35, 4, 3, cream)
    R(22, 50, 4, 3, cream)
    E(57, 15, 33, 9, ink)
    E(57, 15, 31, 7, col)
    E(57, 14, 28, 5, fruit ? red : steel)
    R(49, 6, 17, 7, ink)
    R(50, 7, 11, 2, cream)
    R(20, 70, 74, 12, ink)
    R(22, 71, 69, 9, col)
    R(24, 72, 59, 1, cream)
    if (fruit) {
      R(29, 25, 57, 40, coal)
      R(31, 26, 52, 36, '#f9b23c')
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 3; i++) apple(p, 40 + i * 16, 40 + j * 14, 1.15, (i + j) % 2)
      R(31, 53, 52, 10, '#e657278c')
      R(34, 27, 4, 34, '#fff5bd72')
      R(40, 27, 1, 31, white)
    } else {
      box(p, 35, 25, 22, 40, pine[1], cream)
      E(46, 39, 7, 7, '#fcda94')
      L(46, 39, 50, 36, red, 2)
      R(39, 54, 13, 4, red)
      R(40, 55, 6, 2, cream)
      box(p, 61, 26, 8, 39, blue, white)
      R(63, 34, 4, 26, '#89efe3')
      R(63, 32, 4, 2, white)
    }
    steelBand(p, 85, 48, 28, 10)
    steelBand(p, 102, 49, 11, 16)
    R(93, 35, 6, 14, ink)
    R(94, 35, 2, 12, steel)
    box(p, 87, 32, 39, 9, col)
    R(89, 34, 35, 4, fruit ? '#f33c28' : '#53c1aa')
    R(100, 34, 18, 1, white)
    if (fruit) R(105, 65, 4, 4, cider)
    E(107, 85, 8, 1, fruit ? copper : steel)
  }
  function goods(p, k, v) {
    const { rect: R, ellipse: E, line: L, shape: S, rand } = p
    E(70, 90, 45, 8, shade)
    if (k === 'tray' || k === 'herb' || k === 'greens' || k === 'nest') {
      E(70, 72, 55, 21, ink)
      E(70, 70, 53, 21, blue)
      E(70, 62, 55, 23, ink)
      E(70, 62, 53, 21, steel)
      E(70, 62, 51, 19, white)
      E(70, 62, 49, 18, '#434855')
      if (k === 'nest') {
        if (!v.r || v.r.loaded < v.r.q.n) noodles(p, 69, 57, 45, 19, { soy: 0 }, true)
      } else {
        for (let i = 0; i < 65; i++) {
          const x = rand(70) - 35,
            y = rand(27) - 14
          if (k === 'greens') {
            L(70 + x, 58 + y, 68 + x + rand(12), 44 + y, p.pick(['#4d7731', '#a1bf44', '#cdd66e']), 7)
            L(70 + x, 58 + y, 72 + x, 47 + y, p.pick(['#ffe48b', '#e5ee93']), 3)
          } else {
            E(70 + x, 58 + y, 5, 4, '#315c34')
            E(70 + x, 56 + y, 5, 3, '#77bd47')
            E(70 + x, 56 + y, 2, 2, '#2c7937')
            R(68 + x, 54 + y, 4, 1, cream)
          }
        }
      }
    } else if (k === 'soy') {
      box(p, 38, 34, 59, 60, '#541b25', '#d78d56')
      box(p, 54, 15, 26, 25, '#622431', '#dc9369')
      box(p, 47, 11, 41, 12, rust, sun)
      R(63, 6, 7, 8, ink)
      box(p, 61, 4, 41, 7, red)
      R(98, 7, 5, 7, rust)
      R(45, 35, 36, 53, '#822e23')
      R(50, 35, 5, 53, '#b7562e')
      R(39, 47, 58, 33, cream)
      R(51, 47, 32, 33, red)
      for (let y = 54; y <= 70; y += 8) R(59, y, 16, 3, white)
      R(65, 51, 4, 25, white)
    } else if (k === 'splash') {
      E(66, 73, 43, 23, ink)
      E(66, 70, 41, 22, blue)
      E(66, 62, 43, 22, ink)
      E(66, 62, 41, 19, frost)
      E(66, 62, 39, 17, '#277084')
      E(66, 64, 37, 15, '#64b3b9')
      L(70, 62, 116, 14, ink, 10)
      L(70, 62, 116, 14, steel, 6)
      L(67, 60, 114, 13, white, 2)
      E(66, 62, 21, 9, ink)
      E(66, 62, 19, 7, steel)
      E(66, 62, 16, 6, '#88d7da')
      R(60, 59, 11, 2, white)
    } else if (k === 'sticks') {
      for (let i = 0; i < 11; i++) {
        const x = rand(37) - 18
        L(65 + x * 0.6, 71, 65 + x * 1.6, 7 + rand(13), ink, 5)
        L(65 + x * 0.6, 71, 65 + x * 1.6, 7 + rand(7), i % 2 ? cream : sun, 3)
      }
      steelBand(p, 37, 47, 59, 45)
      R(38, 59, 57, 19, rust)
      R(53, 62, 25, 2, cream)
      R(60, 68, 14, 5, cream)
    } else if (k === 'clip' || k === 'knot') {
      for (let j = 0; j < 5; j++) {
        E(72, 82 - 7 * j, 40, 13, ink)
        E(72, 82 - 7 * j, 37, 11, copper)
        E(72, 78 - 7 * j, 35, 10, cream)
      }
      E(72, 49, 22, 6, ink)
      p.path([74, 46, 98, 62, 105, 81, 124, 78, 128, 61], cream, 3)
      R(42, 47, 10, 40, red)
    } else if (k === 'fold') {
      box(p, 14, 24, 111, 67, '#d7c598')
      R(15, 28, 91, 8, '#564046')
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 8; i++) R(18 + 34 * j, 42 + 5 * i, 22 + rand(7), 2, '#805e4f')
      S([93, 90, 124, 66, 124, 90], '#66504a')
      S([96, 88, 122, 68, 122, 88], white)
    } else if (k === 'cash') {
      for (let i = 0; i < 3; i++) {
        const x = 20 + 4 * i,
          y = 32 - 5 * i
        box(p, x, y, 90, 47, '#859b67', '#d6eb99')
        box(p, x + 4, y + 4, 82, 39, '#9cb977', '#e4eca5', '#325946')
        E(x + 31, y + 24, 17, 15, '#467056')
        E(x + 31, y + 24, 15, 13, '#cacc84')
        R(x + 20, y + 21, 20, 4, '#5d7c51')
        R(x + 29, y + 15, 4, 19, '#5d7c51')
        R(x + 50, y + 10, 29, 5, cream)
      }
      for (const [x, y] of [
        [38, 83],
        [107, 79],
        [85, 87],
      ]) {
        E(x, y, 16, 10, ink)
        E(x, y - 1, 14, 9, copper)
        E(x, y - 4, 15, 9, cream)
        E(x, y - 4, 12, 7, cider)
        E(x, y - 4, 10, 6, sun)
        L(x - 5, y - 8, x, y - 4, copper, 2)
        L(x + 5, y - 8, x, y - 4, copper, 2)
        R(x - 5, y - 4, 11, 2, copper)
        R(x - 1, y - 2, 2, 4, copper)
      }
    } else if (k === 'flap') {
      const open = !v.r?.flap
      for (let i = 0; i < 3; i++) {
        const x = 15 + i * 36,
          y = open ? (i === 1 ? 47 : 41) : 26
        steelBand(p, x, y, 36, 51)
        R(x + 4, y + 8, 28, 31, blue)
        for (let j = 0; j < 6; j++) L(x + 5, y + 14 + j * 4, x + 27, y + 8 + j * 4, j % 2 ? steel : coal, 2)
        R(x + 5, y + 43, 24, 2, copper)
      }
    } else if (k === 'scrape') {
      L(40, 69, 109, 13, ink, 17)
      L(41, 69, 109, 13, rust, 13)
      L(40, 64, 106, 12, sun, 3)
      S([15, 70, 32, 46, 61, 44, 73, 65, 65, 92, 19, 88], ink)
      S([18, 70, 34, 48, 59, 47, 70, 65, 63, 89, 21, 85], blue)
      S([20, 69, 38, 48, 52, 47, 46, 80, 21, 85], steel)
      L(22, 85, 63, 89, cream, 2)
    }
  }
  function apron(p) {
    const { rect: R, shape: S, line: L } = p
    L(47, 45, 70, 9, black, 8)
    L(93, 45, 70, 9, black, 8)
    L(47, 45, 70, 9, cream, 3)
    L(93, 45, 70, 9, cream, 3)
    S([47, 31, 93, 31, 94, 49, 108, 58, 114, 102, 25, 102, 31, 58, 46, 49], ink)
    S([49, 33, 91, 33, 92, 51, 106, 60, 111, 100, 28, 100, 33, 60, 48, 51], pine[1])
    S([49, 33, 78, 33, 90, 98, 32, 98, 37, 57, 48, 51], pine[2])
    R(45, 63, 50, 29, ink)
    R(47, 64, 46, 25, '#d29f58')
    for (let x = 49; x < 91; x += 7) R(x, 66, 2, 22, rust)
    R(57, 42, 27, 11, cream)
    R(59, 46, 22, 2, rust)
  }
  function gas(p, v) {
    const { ellipse: E, rect: R, line: L, rand } = p
    const { fire, wind, flap } = v.r
    const blown = wind && !flap
    E(141, 145, 125, 26, '#180f2199')
    E(144, 133, 106, 34, black)
    E(144, 130, 104, 31, blue)
    E(144, 128, 103, 30, ink)
    E(144, 127, 97, 29, '#313248')
    for (let j = 0; j < 34; j++) {
      const a = (Math.PI * j) / 33,
        x = 144 + 94 * Math.cos(a),
        y = 127 + 27 * Math.sin(a)
      R(x, y - 9, 4, 9, black)
      R(x + 1, y - 6, 2, 7, steel)
      if (fire) {
        const h = 3 + fire * 5 + rand(1 + fire * 6)
        L(x, y - 3, x + (blown ? 11 : 0), y - h, '#1850de', 6)
        L(x, y - 4, x + (blown ? 8 : 0), y - h * 0.78, '#32c4ec', 4)
        L(x, y - 3, x + (blown ? 6 : 0), y - h * 0.65, '#b4eeff', 2)
        if (j % 5 === 0 || fire === 3) p.halo(x, y - 3, 15, '#366fff5d')
      }
    }
  }
  function hob(p, v) {
    const { ellipse: E, rect: R, line: L, patch, rand } = p
    const { fire, pan } = v.r
    for (let i = 0; i < 2; i++) {
      const x = i ? 228 : 20
      box(p, x, 66, 39, 21, '#3a2f39', '#a98c76')
      box(p, x + 4, 71, 30, 11, ink, coal)
    }
    E(144, 93, 104, 55, black)
    E(144, 87, 105, 55, '#394058')
    E(144, 87, 103, 54, '#252537')
    E(144, 78, 107, 49, ink)
    E(144, 77, 106, 47, '#b49d83')
    E(144, 76, 105, 46, cream)
    E(144, 76, 103, 45, '#2d2633')
    E(144, 80, 99, 40, '#543c3e')
    E(144, 83, 95, 37, '#282439')
    E(144, 87, 89, 32, '#38303a')
    E(144, 88, 69, 23, '#261f31')
    E(144, 88, 66, 21, '#443339')
    for (let i = 0; i < 620; i++) {
      const x = rand(188) - 94,
        y = rand(82) - 41
      if ((x / 94) ** 2 + (y / 41) ** 2 > 1) continue
      R(144 + x, 79 + y, rand(5) + 1, 1, p.pick(['#efd79722', '#e6bd6345', '#00021350']))
    }
    for (const x of [59, 225]) {
      E(x, 77, 4, 3, ink)
      E(x, 76, 3, 2, '#9d826e')
      R(x - 2, 75, 3, 1, white)
    }
    if (pan.count) noodles(p, 144, 82, pan.count === 2 ? 88 : 70, pan.count === 2 ? 33 : 27, pan)
    L(93, 120, 60, 145, ink, 17)
    L(93, 117, 60, 142, steel, 11)
    L(90, 119, 57, 144, blue, 6)
    L(66, 139, 24, 173, ink, 22)
    L(65, 138, 23, 172, '#58212a', 17)
    L(62, 135, 22, 168, '#a34625', 12)
    L(56, 137, 20, 165, '#f29543', 4)
    L(53, 140, 21, 166, cream)
    L(61, 133, 74, 144, ink, 4)
    L(60, 133, 68, 140, cream, 2)
    patch(30, 161, 6, 4, ['#ab4d23', '#7c3531'], 8)
    if (fire) p.halo(140, 137, 69, fire > 2 ? '#ff54142d' : '#0570f41d')
  }
  function bench(p, v) {
    const { w, h, yard, work } = v
    const { rect: R, patch } = p
    wood(p, 0, yard, w, h - yard)
    R(0, yard, w, 6, ink)
    R(0, yard + 1, w, 2, steel)
    R(0, yard + 3, w, 1, cream)
    R(0, yard + 6, w, 4, '#240e255a')
    p.fade(0, yard, w, h - yard, '#ffba5e11', '#190e295e')
    if (!v.day) {
      p.fade(0, yard, w, h - yard, '#09123439', '#0d0c2b70')
      for (const x of [w * 0.18, w * 0.82]) {
        p.halo(x, yard + 23, w * 0.28, '#ff9c3363')
        for (let i = 0; i < 76; i++)
          R(x + p.rand(74) - 36, yard + p.rand(h - yard), p.rand(9) + 2, 1, '#ffdc8935')
      }
    }
    if (!work || v.r?.glass) {
      p.halo(w / 2, yard + 11, w * 0.4, '#ff8d2e47')
      for (let x = 8; x < w; x += 21) {
        R(x, yard + 3, 7, 1, '#fff7c55e')
        R(x, yard + 4, 2, 2, '#10051790')
      }
      return
    }
    const d = v.burner
    const x = d.x - d.w / 2,
      y = d.y - d.h / 2
    box(p, x, y, d.w, d.h, '#2a2a3c', steel)
    p.fade(x + 2, y + 2, d.w - 4, d.h - 4, '#4a4955', '#28253a')
    patch(x + 2, y + 2, d.w - 4, d.h - 4, ['#16142a5e', '#cbb6973b', '#72696866'], Math.ceil((d.w * d.h) / 30), 5)
    for (const xx of [x + 6, x + d.w - 8])
      for (const yy of [y + 7, y + d.h - 8]) {
        R(xx, yy, 4, 4, ink)
        R(xx, yy, 3, 2, steel)
      }
    for (const obj of v.items.filter((o) => o.role === 'fire')) {
      const active = v.r.fire === obj.number
      const x = obj.x,
        y = obj.y - obj.h * 0.14,
        r = Math.round(Math.min(obj.w * 0.24, obj.h * 0.29))
      p.ellipse(x, y + 1, r + 2, r + 2, black)
      p.ellipse(x, y - 1, r, r, active ? copper : blue)
      p.ellipse(x, y - 2, r - 2, r - 2, active ? red : '#303346')
      p.rect(x - 1, y - r, 3, r, active ? white : steel)
      if (active) p.halo(x, y, r + 5, '#ffc9436e')
    }
  }
  function sprite(k, p, v) {
    switch (k) {
      case 'pot':
        return pot(p, v, false)
      case 'bowl':
        return pot(p, v, true)
      case 'lunch':
        return tray(p, v)
      case 'box':
        return tray(p, v, true)
      case 'cup':
        return drink(p, v, false)
      case 'flask':
        return drink(p, v, true)
      case 'press':
        return dispenser(p, true)
      case 'water':
        p.ctx.translate(140, 0)
        p.ctx.scale(-1, 1)
        return dispenser(p, false)
      case 'apron':
        return apron(p)
      case 'wok':
        return hob(p, v)
      case 'board': {
        const { rect: R } = p
        box(p, 7, 14, 125, 84, '#4e302d', cream)
        box(p, 11, 19, 117, 75, '#1b393a', copper)
        p.patch(14, 23, 109, 65, ['#ddd99735', '#10162c6b'], 180, 4)
        R(24, 34, 91, 2, cream)
        R(27, 47, 54, 3, cream)
        R(27, 54, 34, 3, cream)
        R(27, 61, 72, 2, cream)
        R(41, 74, 53, 2, sun)
        R(38, 5, 6, 20, steel)
        R(94, 5, 6, 20, steel)
        return
      }
      case 'ticket': {
        const { rect: R } = p
        box(p, 23, 13, 93, 89, '#f5d598', '#fff1c4')
        box(p, 52, 7, 33, 14, blue, steel)
        for (let i = 0; i < 6; i++) R(34, 29 + i * 7, 54 + p.rand(19), 2, '#915535')
        R(32, 75, 73, 1, rust)
        R(61, 81, 44, 5, rust)
        return
      }
      default:
        goods(p, k, v)
    }
  }
  function still(p, v) {
    const { w, yard, work, truck } = v
    skyline(p, v)
    if (!work) {
      const { x, y, a } = truck
      blit(
        p,
        source(610, 241, (b) => cart(b, v)),
        x,
        y,
        610 * a,
        241 * a
      )
      if (!v.day) {
        p.fade(x + 20 * a, y + 10 * a, 570 * a, 215 * a, '#1c153e3d', '#0b0d230d')
        for (const k of [49, 555]) p.halo(x + k * a, y + 99 * a, 74 * a, '#ff7c2a7d')
        for (const k of [163, 393]) p.halo(x + k * a, y + 114 * a, 105 * a, '#ff944b59')
        p.halo(x + 297 * a, y + 165 * a, 150 * a, '#ffa44242')
      }
      if (v.open || v.hire || v.done)
        blit(
          p,
          source(88, 108, (b) => face(b, v.s.loc % 3, true, false, !!v.talk, true)),
          x + 245 * a,
          y + 57 * a,
          95 * a,
          117 * a
        )
    } else {
      for (let x = 0; x < w; x += 20) {
        p.rect(x, 0, 20, 18, x % 40 ? rust : coal)
        p.rect(x, 16, 20, 3, x % 40 ? red : copper)
      }
      p.rect(0, 18, w, 4, ink)
      p.rect(0, 19, w, 1, sun)
      festoon(p, 0, w, 19, Math.round(w / 24))
      for (const x of [5, w - 11]) {
        steelBand(p, x, 0, 7, yard)
        lamp(p, x, yard * 0.38, 1.25)
      }
      p.rect(0, yard - 6, w, 9, coal)
      p.rect(0, yard - 6, w, 2, cream)
      for (const o of v.items.filter((o) => o.role === 'person')) {
        if (o.gone) continue
        const size = Math.min(o.h * (o.chosen ? 0.98 : 0.89), o.w * (o.chosen ? 1.2 : 1.1))
        o.face = { size, y: yard - size - 4 }
        const g = v.r.guests.find((g) => o.id === 'guest' + g.i)
        blit(
          p,
          source(88, 108, (b) => face(b, o.number, false, false, o.chosen, o.chosen)),
          o.x - size * 0.41,
          yard - size - 4,
          size * 0.82,
          size
        )
        if (g.urgent && v.r.refill) {
          const flask = v.r.refill === 'flask'
          blit(
            p,
            source(140, 108, (b) => drink(b, v, flask)),
            o.x - size * 0.02,
            yard - size * 0.43,
            size * 0.54,
            size * 0.4
          )
          o.face.drink = true
        }
      }
    }
    bench(p, v)
    for (const o of v.items) {
      if (!o.art) continue
      const wk = o.art === 'wok'
      const pic = source(wk ? 288 : 140, wk ? 186 : 108, (b) => sprite(o.art, b, v))
      const z = Math.min(o.w / pic.width, o.h / pic.height)
      const x = o.x - (pic.width * z) / 2,
        y = o.y - (pic.height * z) / 2
      o.picture = pic
      o.bounds = [x, y, pic.width * z, pic.height * z]
      if (wk)
        blit(
          p,
          source(288, 186, (b) => gas(b, v)),
          ...o.bounds
        )
      else blit(p, pic, ...o.bounds)
    }
  }
  function fx(p, v, t, elapsed) {
    const { w, yard, work, truck, s } = v
    const wind = (v.weather.degrees > 180 ? 1 : -1) * Math.min(2, v.weather.wind / 5)
    const { ellipse: E, rect: R } = p
    const round = Math.round
    const steam = (x, y, size, black = false) => {
      for (let j = 0; j < 4; j++) {
        const phase = (t * 0.64 + 0.11 * Math.sin(j) + j * 0.22) % 1
        for (let i = 0; i < 9; i++) {
          const at = phase - i * 0.033
          if (at < 0) continue
          const a = x + size * ((j - 1.5) * 6 + at * wind * 19 + Math.sin(at * 6 + j * 3) * 4)
          const b = y - at * size * 47
          const r = Math.max(1, round((1 + at * 4) * size))
          p.ctx.globalAlpha = (1 - at) * 0.3
          E(a, b, r, r + 1, black ? '#453344' : '#fff5d8')
          R(a + r, b + 2, 2, 3, black ? '#392739' : '#fffbea')
        }
      }
      p.ctx.globalAlpha = 1
    }
    const vDay = v.day
    if (v.weather.precip > 0 || v.weather.storm) {
      for (let i = 0; i < Math.floor(w / 3); i++) {
        const x = (i * 257 + wind * t * 18 + w * 1100) % w,
          y = (i * 103 + t * ((i % 3) + 2) * 8) % yard
        if (!work && x > truck.x + 30 * truck.a && x < truck.x + 565 * truck.a && y > truck.y + 15 * truck.a)
          continue
        R(x, y, i % 3 === 0 ? 2 : 1, v.weather.temp > 1 ? 4 : 2, '#edf6ffba')
      }
    }
    if (!work && (v.open || v.hire || v.done)) {
      if (!v.items.some((o) => o.id === 'guide')) steam(truck.x + 100 * truck.a, truck.y + 131 * truck.a, truck.a)
      if (t % 4.1 > 3.93)
        blit(
          p,
          source(88, 108, (b) => face(b, s.loc % 3, true, true, false, true)),
          truck.x + 245 * truck.a,
          truck.y + 57 * truck.a,
          95 * truck.a,
          117 * truck.a
        )
    }
    for (const o of v.items) {
      if (o.face?.drink) steam(o.x + o.face.size * 0.24, yard - o.face.size * 0.36, o.face.size / 159)
      if (!o.picture) continue
      const [x, y, a, b] = o.bounds
      if (o.art === 'wok') {
        const { pan, fire, wind, flap } = v.r
        const flip = v.motion === 'flip' && elapsed < 0.52 ? Math.sin((Math.PI * elapsed) / 0.52) : 0
        const pull = v.grip?.type === 'wok' ? v.grip.pull : 0
        const lift = round(b * (flip * 0.16 + pull * 0.06))
        blit(p, o.picture, x + lift * 0.12, y - lift, a, b)
        if (flip > 0 && pan.count) {
          for (let j = 0; j < 25; j++) {
            const xx = o.x + Math.sin(j * 31 + flip) * a * 0.18,
              yy = y + b * 0.39 - flip * b * (0.25 + (j % 8) * 0.031)
            p.path([xx - 6, yy + 2, xx - 3, yy, xx + 4, yy + 2, xx + 7, yy], j % 4 ? sun : '#afd35c', 2)
          }
        }
        if (fire) {
          const blow = wind && !flap
          for (let i = 0; i < 22; i++) {
            const xx = o.x + a * 0.32 * Math.cos((Math.PI * i) / 21)
            const yy = y + b * (0.67 + 0.13 * Math.sin((Math.PI * i) / 21))
            const f = (Math.sin(t * 13 + i * 321) * 0.016 + 0.019 * fire) * b
            p.line(xx, yy, xx + (blow ? f : 1), yy - f, i % 2 ? '#bdfbff' : '#2688ff', 2)
          }
          p.halo(o.x, y + b * 0.79, a * 0.21, '#006aff1d')
        }
        if (v.scorch) {
          for (let j = 0; j < 16; j++) {
            const u = (t * 1.2 + j * 0.076) % 1
            const xx = o.x + Math.sin(j * 7 + u) * a * 0.25
            const yy = y + b * (0.4 - 0.21 * u) - lift
            R(xx, yy, 2, 2, j % 3 ? cider : cream)
          }
          p.halo(o.x, y + b * 0.42 - lift, a * 0.26, '#ff640539')
        }
        if (pan.turns) steam(o.x, y + b * 0.36 - lift, a / 162, pan.brown >= 7)
      }
      if (
        (o.art === 'pot' && v.open) ||
        (o.art === 'bowl' && v.p?.ladle) ||
        (o.art === 'box' && v.r?.box) ||
        (['cup', 'flask'].includes(o.art) && v.m?.hot)
      )
        steam(o.x, y + b * 0.31, a / 109)
      if (
        (o.art === 'press' || o.art === 'water') &&
        ((o.art === v.motion && elapsed < 0.49) || v.grip?.type === o.art)
      ) {
        const end = v.items.find((z) => z.role === 'drink')
        if (end) {
          const fruit = o.art === 'press'
          const sign = fruit ? 1 : -1
          const tx = x + a * (fruit ? 0.765 : 0.235)
          const ty = y + b * 0.61
          const hue = fruit ? cider : frost
          const held = v.grip?.type === o.art
          const u = held ? 0 : Math.min(1, elapsed / 0.28)
          const [ex, ey, ew, eh] = end.bounds
          const top = ey + eh * (end.art === 'cup' ? 0.3 : 0.139)
          const unit = Math.max(0.52, Math.min(1.24, ew / 121))
          const px = tx + (end.x - tx) * u - sign * unit * 14 * u
          const py = ty + 9 + (top - ty - 23) * u - 12 * Math.sin(u * Math.PI)
          const tilt = u >= 1 ? Math.min(1, (elapsed - 0.28) / 0.1) : 0
          if (held) {
            const m = v.m
            const juice = m.juice + (fruit ? v.grip.quantity : 0)
            const level = m.level + v.grip.quantity
            const mix = { ...v, m: { ...m, juice, pulp: juice / m.n, level } }
            blit(
              p,
              source(140, 108, (b) => drink(b, mix, end.art === 'flask')),
              ex,
              ey,
              ew,
              eh
            )
            p.line(tx, ty, tx, ty + 16, hue, 3)
            R(tx, ty + ((t * 36) % 7), 1, 4, white)
          }
          if (tilt > 0.25) {
            p.line(end.x - 3 * sign, py + 7 * unit, end.x, top, hue, 4)
            p.line(end.x - 3 * sign, py + 8 * unit, end.x, top, white)
            R(end.x - 4, top - 2, 8, 2, cream)
          }
          p.ctx.save()
          p.ctx.translate(round(px), round(py))
          p.ctx.scale(unit * sign, unit)
          p.ctx.rotate(tilt * 0.75)
          box(p, -23, -1, 18, 14, blue, steel)
          R(-19, 3, 8, 6, ink)
          p.shape([-14, -5, 15, -5, 9, 2, 8, 18, -11, 18], ink)
          p.shape([-12, -3, 12, -3, 7, 2, 6, 16, -9, 16], steel)
          R(-7, 2, 11, 12, hue)
          R(-6, 1, 9, 2, white)
          for (let i = 0; i < 3; i++) R(0, 4 + i * 4, 5, 1, cream)
          E(-20, 9, 8, 9, ink)
          E(-20, 9, 6, 7, '#dc855a')
          E(-19, 5, 4, 3, '#ffc686')
          p.ctx.restore()
        }
      }
    }
    if (v.grip?.pointer) {
      const [x, y] = v.grip.pointer
      const edge = v.grip.type === 'rim'
      const direction = edge ? -1 : 1
      E(x, y + 5, 18, 6, shade)
      p.line(x, y, x + 25 * direction, y - 31, ink, 6)
      p.line(x, y - 1, x + 25 * direction, y - 32, copper, 4)
      p.line(x, y - 2, x + 25 * direction, y - 33, cream)
      E(x, y, 17, 7, ink)
      E(x, y - 1, 16, 6, steel)
      E(x, y - 2, 13, 4, edge ? copper : '#efb84a')
      R(x - 5, y - 4, 6, 2, white)
      R(x + 3, y - 3, 4, 2, '#acc55f')
      steam(x, y - 2, 0.75)
    }
    if (!vDay) {
      p.fade(0, 0, w, 24, '#120b2237', '#120b2200')
      p.fade(0, 0, w * 0.17, v.h, '#0d0e313e', '#13102900', false)
      p.fade(w * 0.83, 0, w * 0.17, v.h, '#13102900', '#0d0e313e', false)
    }
  }
  function paint(root, v, stillMode) {
    const canvas = root.querySelector('.hw-scene')
    const anim = root.querySelector('.hw-life')
    const back = CampPixel.create(canvas, 107 + v.s.loc, v.w, v.h)
    const moving = CampPixel.create(anim, 97, v.w, v.h)
    const draw = () => still(back, v)
    const picture = CampPixel.image(v.s.loc)
    draw()
    if (!picture.naturalWidth) picture.addEventListener('load', draw, { once: true })
    const start = performance.now()
    let last = 0,
      frame
    const update = (now, force = false) => {
      if (force || now - last >= 52) {
        moving.ctx.clearRect(0, 0, v.w, v.h)
        const time = stillMode ? 0 : now / 1000
        fx(moving, v, time, stillMode ? 1 : (now - start) / 1000)
        last = now
      }
      if (!stillMode && !force) frame = requestAnimationFrame(update)
    }
    update(start, true)
    if (!stillMode) frame = requestAnimationFrame(update)
    return {
      refresh: () => update(performance.now(), true),
      stop: () => {
        picture.removeEventListener('load', draw)
        cancelAnimationFrame(frame)
      },
    }
  }
  globalThis.HawkerArt = Object.freeze({ paint })
})()

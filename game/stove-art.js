;(() => {
  'use strict'
  const ink = '#131523',
    soot = '#251c28',
    iron = '#435367',
    steel = '#8098a3',
    mist = '#ccdad1',
    milk = '#fff1c9',
    gold = '#f5b857',
    brass = '#b77539',
    umber = '#673833',
    rust = '#973b2b',
    red = '#cf4e32',
    tomato = '#f87939',
    sea = '#226364',
    aqua = '#5aab9e'
  const grain = ['#30172740', '#ffdb8f2e', '#d57e4738', '#0d102731']
  const chips = ['#0b192e39', '#d2f3f432', '#e49c6b33', '#f9e6ad47']
  const shade = (p, x, y, a, b) => {
    p.ellipse(x + 3, y + 3, a + 4, b + 1, '#1214283c')
    p.ellipse(x + 1, y + 1, a + 1, b, '#1c10268c')
    p.ellipse(x, y, a - 1, b - 1, '#200e21b5')
  }
  function metal(p, x, y, w, h, face = iron, depth = 3) {
    const { rect, patch } = p
    rect(x - 2, y - 1, w + 4, h + depth + 2, ink)
    rect(x - 1, y, w + 2, h + depth, '#263449')
    rect(x, y, w, h, face)
    rect(x + 1, y, w - 2, 1, mist)
    rect(x, y + 1, 2, h - 2, '#edf5ee6e')
    rect(x + 2, y + h, w - 3, 1, '#0e2038')
    rect(x + w - 2, y + 1, 2, h - 2, '#10172560')
    patch(x + 1, y + 1, w - 2, h - 1, chips, (w * h) / 27, 3)
  }
  function screw(p, x, y) {
    p.ellipse(x, y, 2, 2, ink)
    p.ellipse(x, y - 1, 1, 1, steel)
    p.dot(x - 1, y - 1, milk)
    p.line(x - 1, y + 1, x + 1, y - 1, iron)
  }
  function wood(p, x, y, w, h, light = false) {
    const { rect, line, fade, rand, patch, pick } = p
    rect(x - 1, y - 1, w + 2, h + 4, soot)
    for (let j = 0; j < h; j += 23) {
      const v = y + j,
        d = Math.min(h - j, 23)
      const color = light
        ? pick(['#d89c5a', '#c48b50', '#e0a260'])
        : pick(['#8b4536', '#a25236', '#904632', '#964c38'])
      fade(x, v, w, d - 1, color, light ? '#ad653e' : '#5b2f30')
      rect(x, v, w, 1, light ? '#ffd88b' : '#d87e51')
      rect(x, v + d - 2, w, 1, '#311f2d9f')
      for (let n = 0; n < w / 5; n++) {
        const u = rand(w - 1)
        rect(x + u, v + rand(d - 1), Math.min(w - u, rand(28) + 2), 1, pick(grain))
      }
      for (let n = 0; n < w / 80 && d > 8; n++) {
        const u = x + rand(w - 15) + 7,
          z = v + 4 + rand(d - 8)
        line(u - 6, z, u + 5, z, '#30172440')
        rect(u - 2, z - 1, 5, 3, '#36172433')
        rect(u - 4, z + 2, 8, 1, '#ffdda327')
      }
      patch(x, v, w, d, grain, w * 0.65, 4)
      if (!light && d > 10) for (const u of [x + 7, x + w - 8]) screw(p, u, v + 7)
    }
  }
  function light(p, x, y, out = false) {
    const { rect, ellipse, shape, halo, line } = p
    line(x, -1, x, y, ink, 3)
    line(x - 1, 0, x - 1, y, '#a15f4c')
    rect(x - 6, y - 15, 13, 8, ink)
    rect(x - 4, y - 15, 8, 7, brass)
    rect(x - 3, y - 15, 2, 7, gold)
    shape([x - 9, y - 10, x + 9, y - 10, x + 24, y + 2, x - 24, y + 2], ink)
    shape([x - 8, y - 9, x + 8, y - 9, x + 21, y + 1, x - 21, y + 1], out ? '#ba4027' : '#256b69')
    shape([x - 7, y - 9, x + 2, y - 9, x - 1, y + 1, x - 17, y + 1], out ? '#ed8235' : aqua)
    rect(x - 23, y + 1, 47, 3, ink)
    rect(x - 22, y + 1, 45, 1, '#e6ab67')
    shape([x - 20, y + 3, x + 20, y + 3, x + 81, y + 172, x - 81, y + 172], '#ffc36b0b')
    ellipse(x, y + 4, 19, 2, tomato)
    ellipse(x, y + 4, 13, 2, milk)
    rect(x - 4, y + 3, 9, 5, '#ffffd5')
    halo(x, y + 5, 112, '#ff842160')
    halo(x, y + 6, 42, '#ffaf4f93')
    halo(x, y + 4, 16, '#fff091aa')
  }
  function bottles(p, x, y, n) {
    const { ellipse, rect, rand, pick } = p
    for (let j = 0; j < n; j++) {
      const u = x + j * 13,
        v = y - 19 - rand(12),
        h = y - v
      ellipse(u, y, 7, 2, '#111321ba')
      rect(u - 5, v + 6, 11, h - 5, ink)
      rect(u - 4, v + 7, 9, h - 7, pick(['#712936', '#304a47', '#5d321e', '#9c5134']))
      rect(u - 3, v, 7, 7, ink)
      rect(u - 2, v + 2, 5, 6, pick([umber, '#415750']))
      rect(u - 3, v, 7, 3, red)
      rect(u - 2, v, 5, 1, gold)
      rect(u - 3, v + 9, 7, 7, pick([gold, '#d4b887', '#e5d8a5']))
      rect(u - 1, v + 10, 3, 5, rust)
      rect(u - 3, v + 6, 1, h - 8, '#fff8c770')
    }
  }
  function green(p, x, y) {
    const { rect, line, ellipse, rand, patch } = p
    shade(p, x, y, 13, 3)
    rect(x - 9, y - 18, 19, 18, ink)
    rect(x - 8, y - 16, 17, 15, '#c8b794')
    rect(x - 8, y - 12, 17, 9, rust)
    rect(x - 6, y - 12, 9, 8, red)
    rect(x - 6, y - 16, 2, 15, '#ffeac465')
    patch(x - 8, y - 16, 17, 15, chips, 28)
    ellipse(x, y - 17, 9, 3, mist)
    ellipse(x, y - 17, 8, 2, '#3d2b2d')
    for (let k = 0; k < 21; k++) {
      const u = x - 7 + rand(14),
        v = y - 22 - rand(21)
      line(u, y - 17, u + rand(10) - 4, v, k % 2 ? '#437447' : '#6f9147', 2)
      line(u, y - 17, u + rand(8) - 4, v, '#b2c35f')
    }
  }
  function host(p, x, y, out) {
    const { rect, line, ellipse, shape, patch } = p
    const scarf = out ? '#ab362d' : '#26786c'
    shape([x - 43, y, x - 36, y - 22, x - 22, y - 34, x + 22, y - 34, x + 36, y - 22, x + 43, y], ink)
    shape(
      [x - 40, y, x - 34, y - 20, x - 20, y - 31, x + 19, y - 31, x + 34, y - 20, x + 40, y],
      out ? '#344d62' : '#853f37'
    )
    for (const sign of [-1, 1])
      for (let i = 0; i < 3; i++)
        line(x + sign * 23, y - 23 + i * 8, x + sign * 34, y - 18 + i * 8, '#f1a66a50', 2)
    rect(x - 19, y - 30, 38, 30, '#d59b57')
    rect(x - 14, y - 19, 28, 18, '#f5ce89')
    patch(x - 14, y - 19, 28, 16, grain, 21)
    rect(x + 7, y - 27, 10, 21, ink)
    rect(x + 8, y - 26, 6, 20, scarf)
    rect(x + 9, y - 8, 5, 3, '#eeb963')
    ellipse(x, y - 52, 29, 27, ink)
    ellipse(x + 16, y - 68, 17, 13, ink)
    ellipse(x + 17, y - 69, 13, 10, '#402534')
    rect(x - 28, y - 53, 54, 27, ink)
    ellipse(x, y - 25, 25, 11, ink)
    ellipse(x, y - 26, 22, 9, scarf)
    line(x - 16, y - 22, x + 10, y - 19, '#ebc38965', 2)
    for (const sign of [-1, 1]) {
      ellipse(x + sign * 25, y - 44, 5, 6, ink)
      ellipse(x + sign * 25, y - 44, 3, 4, '#d68454')
      rect(x + sign * 25 - 1, y - 40, 2, 4, gold)
    }
    ellipse(x, y - 46, 24, 20, '#a65c49')
    ellipse(x - 2, y - 48, 22, 19, '#f2af70')
    ellipse(x - 3, y - 46, 20, 15, '#ffc98b')
    shape(
      [
        x - 24,
        y - 44,
        x - 28,
        y - 58,
        x - 13,
        y - 75,
        x + 9,
        y - 76,
        x + 27,
        y - 60,
        x + 23,
        y - 45,
        x + 14,
        y - 60,
        x + 6,
        y - 54,
        x + 7,
        y - 60,
        x - 10,
        y - 54,
        x - 6,
        y - 59,
        x - 18,
        y - 53,
      ],
      ink
    )
    for (const sign of [-1, 1]) {
      const a = x + sign * 11 - 2
      rect(a - 9, y - 50, 19, 10, ink)
      rect(a - 7, y - 49, 15, 7, '#ffdfa5')
      rect(a - 2, y - 48, 3, 6, ink)
      rect(a + 4, y - 49, 2, 4, milk)
      line(a - 6, y - 53, a + 3, y - 54, soot, 2)
      ellipse(a + sign * 4, y - 38, 5, 2, '#f39866')
      rect(a + sign * 5, y - 38, 1, 2, '#b95e49')
    }
    rect(x - 5, y - 48, 7, 2, ink)
    rect(x - 5, y - 36, 8, 1, umber)
    rect(x - 4, y - 35, 6, 1, '#b8654c')
    shape(
      [
        x - 29,
        y - 56,
        x - 26,
        y - 71,
        x - 16,
        y - 79,
        x + 14,
        y - 81,
        x + 27,
        y - 70,
        x + 30,
        y - 58,
        x + 20,
        y - 61,
        x + 7,
        y - 66,
        x - 11,
        y - 64,
      ],
      ink
    )
    shape(
      [
        x - 26,
        y - 60,
        x - 24,
        y - 70,
        x - 15,
        y - 77,
        x + 13,
        y - 79,
        x + 25,
        y - 69,
        x + 27,
        y - 61,
        x + 7,
        y - 69,
        x - 12,
        y - 66,
      ],
      rust
    )
    shape([x - 26, y - 62, x - 22, y - 70, x - 14, y - 77, x + 3, y - 78, x - 4, y - 67], red)
    for (let i = 0; i < 7; i++) {
      const a = x - 19 + i * 6,
        b = y - 70 + Math.floor(Math.abs(i - 3) * 1.35)
      rect(a, b, 3, 1, gold)
      rect(a + 1, b - 1, 1, 3, milk)
    }
    rect(x + 23, y - 65, 12, 5, '#de6644')
    line(x + 32, y - 63, x + 39, y - 49, rust, 4)
    for (const a of [x - 25, x + 19]) {
      ellipse(a, y - 2, 10, 6, ink)
      ellipse(a, y - 3, 8, 4, '#ffbc7a')
      for (let j = 0; j < 3; j++) line(a - 5 + 4 * j, y - 3, a - 5 + 4 * j, y, '#bc7056')
    }
  }
  function cat(p, x, y) {
    const { rect, ellipse, shape, line } = p
    for (const [d, c] of [
      [0, ink],
      [2, '#e3ceb0'],
    ]) {
      ellipse(x + 9, y - 9, 20 - d, 10 - d, c)
      ellipse(x - 4, y - 16, 14 - d, 11 - d, c)
      shape(
        [
          x - 17 + d,
          y - 16,
          x - 17 + d,
          y - 33 + d * 2,
          x - 5,
          y - 22 + d,
          x + 7 - d,
          y - 32 + d * 2,
          x + 8 - d,
          y - 14,
        ],
        c
      )
    }
    ellipse(x + 17, y - 11, 8, 6, '#8e5540')
    ellipse(x - 12, y - 19, 4, 6, '#af5c32')
    line(x + 21, y - 6, x + 31, y - 9, ink, 5)
    line(x + 31, y - 10, x + 31, y - 20, ink, 4)
    line(x + 31, y - 20, x + 26, y - 23, ink, 4)
    for (const j of [-10, 0]) {
      rect(x + j, y - 18, 2, 3, ink)
      rect(x + j - 1, y - 5, 5, 4, milk)
    }
    rect(x - 6, y - 14, 3, 2, rust)
  }
  function scene(p, m) {
    const { w, h, rect, line, ellipse, fade, rand, patch, halo, shape } = p
    const { s, top: y, mobile, out } = m
    const day = W.minute(s) >= 408 && W.minute(s) < 1000
    const dusk = W.minute(s) >= 1000 && W.minute(s) < 1120
    const x = out ? 0 : Math.floor(w * (mobile ? 0.1 : 0.25)),
      right = out ? w : Math.floor(w * (mobile ? 0.84 : 0.8))
    fade(0, 0, w, h, '#173148', '#211823')
    if (!out) {
      for (let v = 0; v < y; v += 15)
        for (let u = 0; u < w; u += 23) {
          rect(u, v, 22, 14, p.pick(['#294445', '#345055', '#2f5253', '#355356']))
          line(u + 1, v + 1, u + 21, v + 1, '#b6cbb749')
          rect(u, v + 1, 1, 12, '#d9e5b629')
          patch(u + 1, v, 20, 13, chips, 5)
        }
      fade(0, 0, w, y, '#131229b0', '#e6ac5e18')
    }
    const zone = CampPixel.image(s.loc)
    if (zone.naturalWidth) {
      const sw = Math.floor(zone.naturalWidth / 2),
        sh = Math.floor(zone.naturalHeight / 2)
      const width = Math.min(sw - 4, Math.floor(((right - x) * sh) / (y + 3)))
      const height = Math.min(sh - 4, Math.floor(((sw - 4) * (y + 3)) / (right - x)))
      const sx = sw * (s.loc % 2) + Math.floor((sw - width) / 2)
      const sy = sh * Number(s.loc % 4 >= 2) + Math.floor((sh - height) * 0.5)
      p.ctx.drawImage(zone, sx, sy, width, height, x, 0, right - x, y)
    }
    fade(
      x,
      0,
      right - x,
      y,
      day ? '#abe2f457' : dusk ? '#eb995456' : '#1114382d',
      day ? '#d4e4ed54' : dusk ? '#fb76432e' : '#0d203440'
    )
    if (out) {
      for (let u = 0; u < w; u += 17) rect(u, y - 29, 3, 30, iron)
      rect(0, y - 30, w, 5, iron)
      rect(0, y - 33, w, 4, '#c9d5ed')
      patch(0, y - 34, w, 4, ['#f4fcff', '#8199c5'], w / 2, 3, 2)
      for (const u of [13, w - 21]) {
        metal(p, u, 0, 10, y)
        for (let j = 0; j < 6; j++) line(u, 38 + j * 8, u + 9, 30 + j * 8, j % 2 ? gold : ink, 5)
      }
      for (let v = 0; v < w; v += 12) {
        const len = rand(26)
        shape([v, 13, v + 4, 13, v + 1, 13 + len], '#acbfdb')
        line(v + 1, 13, v + 1, 13 + len * 0.68, milk)
      }
    } else {
      for (let v = x; v <= right; v += Math.floor((right - x) / 4)) {
        rect(v - 4, 0, 8, y, ink)
        rect(v - 3, 0, 5, y, '#493237')
        rect(v - 3, 0, 1, y, '#dda35f')
      }
      for (const u of [x, right]) {
        rect(u - 8, 0, 14, y, soot)
        rect(u - 6, 0, 9, y, umber)
        rect(u, 0, 2, y, '#d18a4f')
      }
      rect(x, y * 0.47, right - x, 4, ink)
      rect(x, y * 0.47, right - x, 1, '#75666a')
      for (let i = 0; i < 21; i++) {
        const u = x + rand(right - x - 40) + 40
        line(u, 0, u - 34, y, '#b7def817', rand(5) + 1)
      }
      for (let i = 0; i < (right - x) / 2; i++) {
        const u = x + rand(right - x - 15) + 8
        rect(u, y - rand(15) - 7, 1, rand(11) + 1, '#eaf2f850')
      }
      fade(x, y - 44, right - x, 39, '#96d8ff00', '#b5dded6d')
      if (!mobile) {
        const n = Math.floor((x - 40) / 13)
        wood(p, 0, y - 25, x - 9, 8)
        bottles(p, 9, y - 26, n)
        metal(p, 5, 32, x - 20, 4)
        for (let i = 0; i < 5; i++) {
          const u = 16 + i * 24
          const b = 64 + (i % 2) * 5
          ellipse(u, 35, 3, 4, brass)
          line(u, 36, u - 3, b, ink, 4)
          line(u - 1, 36, u - 4, b, '#a7bbba', 2)
          if (i % 2) {
            rect(u - 9, b - 2, 14, 14, ink)
            rect(u - 8, b - 1, 12, 11, steel)
            for (let j = -6; j <= 2; j += 4) rect(u + j, b, 2, 8, iron)
          } else {
            ellipse(u - 3, b, 8, 9, ink)
            ellipse(u - 3, b, 7, 8, steel)
            ellipse(u - 2, b, 5, 6, iron)
            line(u - 8, b - 4, u - 7, b + 3, mist)
          }
        }
        green(p, x - 24, y - 4)
        for (let j = 0; j < 2; j++) {
          const u = w - 43 + j * 29
          rect(u, 16, 2, 38, brass)
          for (let i = 0; i < 6; i++) {
            line(u - i * 2 + 4, 35 + i * 4, u - i * 2, 53 + i * 4, ink, 6)
            line(u - i * 2 + 5, 35 + i * 4, u - i * 2, 52 + i * 4, i % 2 ? rust : red, 4)
            rect(u - i * 2 + 3, 37 + i * 4, 2, 6, tomato)
          }
        }
      }
    }
    wood(p, 0, -7, w, 20)
    rect(0, 12, w, 4, soot)
    rect(0, 14, w, 1, '#d77942')
    rect(0, y - 8, w, 9, soot)
    rect(0, y - 9, w, 2, brass)
    if (!mobile) {
      green(p, x + 23, y - 8)
      bottles(p, right - 41, y - 8, 3)
    }
    const cy = (m.catY = y - (out ? 35 : mobile ? 24 : 28))
    const cx = m.catX
    if (!out) {
      rect(cx - 27, cy, 70, 8, ink)
      rect(cx - 25, cy + 2, 66, 4, iron)
      for (const u of [cx - 17, cx + 31]) {
        rect(u, cy + 7, 4, y - cy - 16, iron)
        rect(u + 1, cy + 7, 1, y - cy - 16, steel)
      }
      rect(cx - 28, cy - 2, 72, 5, steel)
      rect(cx - 26, cy - 3, 68, 4, mist)
      patch(cx - 25, cy - 5, 64, 5, ['#b0cee6', '#f4fbff'], 48, 4, 2)
    }
    cat(p, cx, cy)
    if (!out) {
      rect(cx - 17, cy - 31, 50, 32, '#bce5fd19')
      line(cx + 13, cy - 34, cx + 2, cy + 1, '#ecf8ff31', 3)
      line(cx + 17, cy - 34, cx + 6, cy + 1, '#ecf8ff49')
      p.placed(m.hostX, y, mobile ? 0.71 : 1, () => host(p, 0, 0, false))
    } else {
      const u = m.hostX
      metal(p, u - 21, y - 49, 42, 44, '#336b67')
      for (let j = 0; j < 5; j++) rect(u - 17 + j * 8, y - 44, 4, 28, ink)
      rect(u - 14, y - 12, 28, 4, ink)
      rect(u - 12, y - 12, 21, 2, gold)
      p.path([u - 19, y - 49, u - 15, y - 56, u + 14, y - 56, u + 19, y - 49], ink, 4)
      halo(u, y - 9, 17, '#ffaf4744')
    }
    for (const u of [mobile ? 69 : w * 0.31, w * (mobile ? 0.91 : 0.7)]) light(p, u, mobile ? 29 : 34, out)
    wood(p, 0, y, w, h - y)
    fade(0, y, w, h - y, '#e7823030', '#0a1127ad')
    for (let v = 0; v < 4; v++) {
      const u = w * (0.1 + v * 0.25)
      for (let j = 0; j < 9; j++) {
        const a = u + j * 2 + rand(2)
        line(a, y, a + (a - w / 2) * 0.2, y + 60, '#f4b06e12', 2)
      }
    }
    rect(0, y, w, 6, soot)
    rect(0, y, w, 2, '#ecb269')
    fade(0, y + 7, w, 26, '#12092083', '#12092000')
    halo(w * 0.49, y + 82, 220, '#f5a03f34')
  }
  const sprites = new Map()
  function sprite(p, id, x, y, width, sw, sh, draw) {
    if (!sprites.has(id)) {
      const c = document.createElement('canvas')
      draw(CampPixel.create(c, 311, sw, sh))
      if (sprites.size > 160) sprites.delete(sprites.keys().next().value)
      sprites.set(id, c)
    }
    const h = Math.round((width * sh) / sw)
    p.ctx.drawImage(sprites.get(id), Math.round(x - width / 2), Math.round(y - h / 2), Math.round(width), h)
  }
  function colors(e) {
    const n = e.name
    if (e.kind === 'noodle' || e.steep) return [red, soot, milk, gold]
    if (/蛋|米|粉|豆腐|面|燕麦|馒头|蒜|藕|笋|山药|鱼|萝卜|白蘑|奶|糖/.test(n) && !/胡萝卜|金枪鱼/.test(n))
      return ['#e8c892', '#ad6e43', '#fff2c7', '#efdba0']
    if (/油|醋|椒盐|咖喱/.test(n)) return ['#ffb440', '#a44129', '#fff588', '#ffd64b']
    if (/蘑|香菇|木耳|牛肉|牛腱|香肠|火腿|叉烧|丸|豆干|腐竹|豆皮/.test(n))
      return ['#9f4b34', '#642936', '#e2a568', '#cb7640']
    if (e.group === '生鲜' || e.group === '冷冻' || /肉|虾|鸭|鸡/.test(n))
      return ['#d76956', '#893c3a', '#ffdbc1', '#f4986a']
    if (/洋葱|茄子|紫|蓝莓/.test(n)) return ['#835887', '#492650', '#d594a8', '#bc76a0']
    if (/茄|椒丝|小米椒|苹果|枣|车厘子|樱桃|辣椒酱/.test(n)) return ['#da3c26', '#882728', '#ff9260', '#f86732']
    if (/薯|胡萝卜|玉米|姜|芋|南瓜|橘|梨|橙|土豆|粥|香蕉/.test(n))
      return ['#eb8c33', '#924824', '#ffe194', '#fec555']
    return ['#559046', '#24543f', '#d5ec88', '#8dc34e']
  }
  function produce(p, e) {
    const { ellipse, rect, shape, line, path, rand } = p
    const [a, b, c, d] = colors(e)
    const n = e.name
    if (e.steep || e.group === '调味' || Kitchen.canned(e)) {
      const tin = Kitchen.canned(e),
        can = tin || e.group === '杯面'
      const color = tin ? sea : e.kind === 'noodle' ? (Number(e.id.slice(1)) % 2 ? red : '#c77923') : a
      if (can) {
        rect(8, 5, 31, 24, ink)
        rect(10, 6, 27, 22, color)
        ellipse(23, 28, 15, 4, ink)
        ellipse(23, 27, 14, 3, brass)
        rect(11, 10, 25, 13, milk)
        rect(13, 11, 14, 8, color)
        ellipse(23, 5, 16, 5, ink)
        ellipse(23, 5, 14, 4, steel)
        ellipse(23, 5, 12, 3, mist)
        ellipse(18, 5, 4, 2, iron)
        rect(13, 6, 3, 21, '#ffedba55')
        rect(32, 7, 4, 20, '#231c3546')
      } else {
        shape([6, 1, 40, 1, 39, 6, 42, 23, 40, 31, 7, 32, 6, 27, 4, 9, 7, 6], ink)
        shape([8, 3, 38, 3, 37, 7, 40, 22, 38, 29, 9, 30, 8, 26, 6, 9, 9, 6], color)
        for (let i = 8; i < 38; i += 3) rect(i, 2, 1, 3, gold)
        rect(9, 5, 28, 2, milk)
        rect(8, 25, 31, 3, b)
        rect(11, 8, 21, 8, soot)
        for (let i = 12; i < 32; i += 5) {
          rect(i, 9, 3, 5, milk)
          rect(i + 1, 10, 2, 2, gold)
        }
        line(9, 7, 10, 25, '#fff2b669', 2)
        line(36, 7, 38, 24, '#1a142e54', 2)
      }
      ellipse(25, 21, 10, 5, umber)
      ellipse(25, 20, 9, 4, milk)
      ellipse(25, 19, 8, 3, gold)
      for (let i = 0; i < 5; i++) rect(19 + rand(12), 17 + rand(5), 2, 1, i % 2 ? sea : red)
    } else if (/鸡蛋|鹌鹑蛋|水煮蛋/.test(n)) {
      for (let i = 0; i < 2; i++) {
        const x = 14 + i * 17,
          y = i ? 19 : 14
        ellipse(x, y, 10, 13, ink)
        ellipse(x, y, 9, 12, i ? '#e5965a' : '#f1c792')
        ellipse(x - 1, y - 2, 7, 9, i ? '#ffc67b' : milk)
        ellipse(x - 4, y - 5, 2, 3, '#fff6d8')
      }
    } else if (/米|粮|干粉|小米|豆子|玉米糁|麦米/.test(n) && !/玉米粒/.test(n)) {
      ellipse(23, 23, 20, 9, ink)
      ellipse(23, 21, 19, 9, '#86b1b6')
      rect(7, 16, 32, 8, sea)
      ellipse(23, 16, 21, 10, ink)
      ellipse(23, 16, 20, 9, mist)
      ellipse(23, 14, 17, 8, brass)
      ellipse(23, 14, 16, 8, a)
      for (let i = 0; i < 36; i++) line(11 + rand(24), 9 + rand(9), 13 + rand(20), 9 + rand(9), i % 3 ? c : d)
    } else if (/挂面|粉丝|面条|荞麦面|意面/.test(n)) {
      path([5, 21, 33, 4, 42, 14, 14, 30, 5, 21], ink, 5)
      for (let i = 0; i < 10; i++) line(5 + i, 20 + i, 33 + i, 4 + i, i % 2 ? a : c, 2)
      line(16, 15, 24, 24, red, 8)
      line(16, 15, 24, 24, milk)
    } else if (/豆腐|豆干|火腿|肉|鸡胸|鱼|虾|牛腱|鸡翅|里脊|叉烧/.test(n)) {
      for (let i = 0; i < 2; i++) {
        const u = 2 + i * 13,
          v = 9 + i * 7
        shape([u, v, u + 19, v - 8, u + 30, v - 4, u + 30, v + 7, u + 11, v + 16, u, v + 10], ink)
        shape([u + 2, v, u + 19, v - 6, u + 28, v - 3, u + 28, v + 6, u + 11, v + 14, u + 2, v + 9], b)
        shape([u + 2, v, u + 12, v + 4, u + 12, v + 14, u + 2, v + 9], a)
        shape([u + 1, v, u + 19, v - 7, u + 29, v - 4, u + 12, v + 5], c)
        line(u + 3, v, u + 19, v - 5, d, 2)
        for (let j = 0; j < 6; j++) rect(u + 7 + rand(13), v - 3 + rand(4), 3, 1, a)
        line(u + 13, v + 5, u + 28, v - 2, d)
      }
    } else if (/青椒|甜椒|彩椒/.test(n)) {
      for (let i = 0; i < 3; i++) {
        const u = 13 + i * 10,
          v = i === 1 ? 18 : 17
        ellipse(u, v, 10, 14, ink)
        ellipse(u, v, 9, 12, b)
        ellipse(u - 1, v + 1, 8, 11, a)
        ellipse(u - 3, v - 1, 6, 10, d)
        line(u - 4, v - 5, u - 5, v + 2, c, 2)
      }
      line(23, 9, 28, 2, ink, 6)
      line(23, 10, 28, 2, '#5c8d43', 4)
      line(22, 8, 26, 2, '#b5d274')
      ellipse(21, 10, 7, 3, b)
    } else if (/萝卜|黄瓜|大葱|芹菜|小葱|黄瓜|山药|韭黄|蒜薹/.test(n)) {
      for (let i = 0; i < 2; i++) {
        const u = 4 + i * 7,
          v = 23 + i * 5
        shape([u, v, u + 18, v - 19, u + 29, v - 19, u + 31, v - 11, u + 6, v + 4, u, v + 4], ink)
        shape([u + 2, v, u + 18, v - 17, u + 27, v - 17, u + 29, v - 12, u + 6, v + 2, u + 2, v + 2], a)
        line(u + 5, v, u + 21, v - 15, d, 3)
        line(u + 10, v - 6, u + 23, v - 16, c)
        line(u + 24, v - 13, u + 32, v - 21, '#4f893b', 3)
      }
    } else if (/西兰花|青梗菜|菜|菇|豆芽|木耳|菠菜|苗/.test(n)) {
      line(8, 28, 34, 11, ink, 10)
      line(9, 28, 34, 10, c, 7)
      for (let i = 0; i < 9; i++) {
        const u = 14 + rand(24),
          v = 8 + rand(14)
        ellipse(u, v, 8, 7, ink)
        ellipse(u, v, 7, 6, b)
        ellipse(u - 1, v - 1, 6, 5, a)
        ellipse(u - 3, v - 3, 3, 2, d)
        rect(u - 2, v - 4, 2, 1, c)
      }
      line(8, 28, 25, 16, d, 2)
    } else {
      for (let i = 0; i < 2; i++) {
        const u = 15 + i * 16,
          v = 14 + i * 5
        ellipse(u, v, 14, 13, ink)
        ellipse(u, v, 13, 12, b)
        ellipse(u - 1, v - 1, 12, 10, a)
        ellipse(u - 5, v - 4, 5, 3, d)
        rect(u - 7, v - 6, 4, 2, c)
        line(u - 5, v - 8, u + 6, v - 10, '#2a633e', 2)
        line(u, v - 9, u + 3, v - 14, '#729647', 3)
      }
    }
  }
  function ingredient(p, e, x, y, width, cut = '') {
    sprite(p, e.id + cut, x, y, width, 48, 34, (t) => {
      if (!cut) return produce(t, e)
      const colorsOf = colors(e)
      const thin = cut === 'thin'
      for (let i = 0; i < (thin ? 7 : 4); i++) {
        const u = thin ? 5 + i * 5 : 8 + (i % 2) * 19,
          v = thin ? 13 + i : 9 + Math.floor(i / 2) * 13
        t.line(u - 1, v + 6, u + 7, v - 7, ink, thin ? 6 : 13)
        t.line(u - 1, v + 6, u + 7, v - 7, colorsOf[1], thin ? 5 : 11)
        t.line(u - 1, v + 5, u + 7, v - 8, colorsOf[3], thin ? 3 : 9)
        t.line(u - 1, v + 3, u + 7, v - 10, colorsOf[2], thin ? 1 : 4)
      }
    })
  }
  function garnish(p, e, x, y, width, done, thin = false) {
    const [a, b, c, d] = colors(e),
      n = e.name
    if (/蛋/.test(n) && e.group === '生鲜') {
      p.ellipse(x, y, width, width * 0.56, done ? milk : '#eeeece95')
      p.ellipse(x, y - 2, width * 0.53, width * 0.37, tomato)
      p.ellipse(x - 1, y - 3, width * 0.44, width * 0.31, gold)
      p.rect(x - 4, y - 5, 4, 2, milk)
      return
    }
    if (e.kind === 'noodle' || e.group === '干面') {
      for (let j = 0; j < 5; j++)
        for (let i = -width; i <= width; i++)
          p.rect(x + i, y + j * 3 - 6 + Math.sin(i / 4 + j) * 2, 2, 2, j % 2 ? gold : milk)
      return
    }
    const grain = e.group === '干粮' || e.id === 'f48' || /米饭|盖饭|粥/.test(n)
    if (grain) {
      p.ellipse(x, y + 1, width, width * 0.49, '#9b5f35')
      p.ellipse(x, y - 1, width, width * 0.47, '#e2b572')
      for (let j = 0; j < width * 4; j++) {
        const a = j * 2.4,
          r = Math.sqrt(j / (width * 4)) * width * 0.9
        const u = x + Math.sin(a) * r,
          v = y + Math.cos(a) * r * 0.47 - 2
        p.rect(u, v, done ? 4 : 2, 2, j % 4 === 0 ? '#d59d56' : j % 2 ? '#fff5d2' : '#ffe4a6')
      }
      return
    }
    if (Kitchen.flavor(e) && !thin) {
      for (let i = 0; i < 19; i++) {
        const u = x + Math.sin(i * 1.633) * width * 0.7,
          v = y + Math.cos(i * 0.39) * width * 0.37
        p.ellipse(u, v, 2 + (i % 3), 1 + (i % 2), i % 3 === 0 ? c : a)
        p.rect(u - 1, v - 1, 3, 1, milk)
      }
      return
    }
    const raw = e.group === '生鲜'
    const color = done && raw ? '#dea05f' : d
    const leaf = /青椒|青菜|叶|小葱|芹菜|甘蓝|菠菜|空心菜|白菜/.test(n)
    const pieces = thin ? 10 : 7
    for (let j = 0; j < pieces; j++) {
      const u = x + [0, -0.49, 0.52, 0.08, -0.68, 0.68, -0.23, 0.24, 0.51, -0.39][j] * width
      const v = y + [-0.36, -0.25, -0.25, -0.06, 0.06, 0.09, 0.24, 0.25, 0.38, 0.38][j] * width
      const len = Math.max(3, Math.round(width * (thin ? 0.34 : 0.31)))
      const h = thin ? Math.max(2, Math.round(width * 0.12)) : Math.max(3, Math.round(len * 0.79))
      const slant = (j % 3 === 0 ? 1 : -1) * (thin ? 3 : 2)
      p.ellipse(u + 1, v + 2, len + 2, h * 0.64 + 1, '#35132175')
      if (leaf || thin) {
        const dip = leaf ? Math.round(h * 0.67) : 0
        for (const [k, pigment] of [
          [2, b],
          [1, a],
          [0, color],
        ]) {
          p.path([u - len, v + slant + k, u - len * 0.2, v + dip + k, u + len, v - slant + k], pigment, h)
        }
        p.line(u - len * 0.2, v + dip - h * 0.5, u + len - 1, v - slant - h * 0.5, c)
      } else {
        const lo = v - h * 0.43
        p.shape(
          [u - len, lo, u, lo - h * 0.64, u + len, lo, u + len, lo + h, u, lo + h * 1.5, u - len, lo + h],
          b
        )
        p.shape(
          [u - len + 1, lo, u, lo + 1, u, lo + h * 1.27, u - len + 1, lo + h * 0.9],
          done && raw ? '#b86634' : a
        )
        p.shape([u - len, lo, u, lo - h * 0.58, u + len, lo, u, lo + h * 0.45], color)
        p.line(u - len, lo, u, lo - h * 0.58, c)
        p.rect(u, lo + 1, 1, h, c)
        if (done) p.rect(u + 1, lo - 1, 2, 1, raw ? brass : milk)
      }
    }
  }
  function broth(parts, z) {
    const list = parts.map((l) => l.e.name).join(' ')
    if (z.singe > 3) return ['#482626', '#a6432a']
    if (!parts.length) return z.grease ? ['#946024', '#ffbe39'] : ['#387b85', '#99dcdb']
    if (/咖喱|姜黄|南瓜/.test(list)) return ['#c2781f', '#ffd657']
    if (/番茄|西红柿|酸辣|火锅|麻辣|辣椒酱|红烧|火鸡|泡菜/.test(list)) return ['#ac3421', '#ff8d3e']
    if (/老抽|酱油|蚝油|牛肉|麻酱|巧克力|咖啡/.test(list)) return ['#622e22', '#ce7430']
    if (/豆腐|奶|燕麦|米|鱼|豆浆/.test(list)) return ['#c39354', '#ffedb6']
    if (/菠菜|豌豆|小白菜|青菜|生菜|西蓝花/.test(list)) return ['#71884c', '#cee576']
    return z.pan ? ['#4e2826', '#f69335'] : ['#9e4c25', '#ffb853']
  }
  function cloth(p, x, y, w, h) {
    const { line, rect, patch } = p
    rect(x + 1, y + 4, w, h, '#1b1225a5')
    rect(x, y, w, h, soot)
    rect(x + 2, y + 1, w - 4, h - 4, '#916b52')
    rect(x + 5, y + 3, w - 10, h - 9, '#52312f')
    rect(x + 6, y + 5, w - 12, h - 12, '#324145')
    for (let i = 6; i < w - 8; i += 9) rect(x + i, y + 6, 4, h - 14, '#c5976b25')
    for (let j = 6; j < h - 8; j += 9) rect(x + 6, y + j, w - 12, 5, '#c2967223')
    for (const u of [x + 8, x + w - 12]) {
      rect(u, y + 1, 4, h - 3, brass)
      line(u + 1, y + 1, u + 1, y + h - 3, milk, 1, 2)
    }
    rect(x + 2, y + h - 11, w - 4, 9, '#bb8348')
    line(x + 2, y + h - 10, x + w - 4, y + h - 10, '#fad594')
    for (const u of [x + w * 0.32, x + w * 0.68]) {
      rect(u, y + h - 12, 7, 10, umber)
      screw(p, u + 3, y + h - 8)
    }
    line(x + w * 0.32 + 2, y + h - 2, x + w * 0.68 + 4, y + h - 2, soot, 4)
    patch(x + 4, y + 3, w - 8, h - 8, grain, (w * h) / 35, 2)
  }
  function slip(p, x, y, w, h) {
    p.rect(x + 2, y + 3, w, h, '#120d23a1')
    p.rect(x, y, w, h, '#ecc18b')
    p.fade(x + 1, y + 1, w - 2, h - 3, '#fff3c9', '#f1d9a6')
    p.rect(x + 9, y + 1, 1, h - 3, '#bf573637')
    for (let i = 9; i < h - 1; i += 11) p.rect(x + 1, y + i, w - 2, 1, '#ab6e4c2c')
    for (let i = 2; i < w - 2; i += 4) p.rect(x + i, y + h - 1, 2, 3, '#f6d9a5')
    p.patch(x, y, w, h, ['#d5924822', '#83613224', '#ffefaa59'], (w * h) / 25, 2)
    p.rect(x + w / 2 - 11, y - 3, 22, 6, iron)
    p.rect(x + w / 2 - 9, y - 2, 18, 2, steel)
    p.rect(x + w / 2 - 5, y - 2, 11, 1, mist)
  }
  function board(p, x, y, w, h, dirty = 0) {
    wood(p, x, y, w, h, true)
    p.rect(x, y + h, w, 4, '#6c392a')
    p.rect(x + 1, y + h, w - 2, 1, brass)
    for (let i = 0; i < 45; i++) {
      const u = x + 12 + p.rand(w - 29),
        v = y + 6 + p.rand(h - 17)
      p.line(u, v, u + 4 + p.rand(9), v + 9, p.pick(['#4a251841', '#eed49359']))
    }
    p.rect(x + 4, y + h / 2 - 9, 5, 18, umber)
    p.rect(x + 5, y + h / 2 - 8, 4, 16, soot)
    if (dirty) {
      for (let i = 0; i < 32; i++) {
        const u = x + w * 0.26 + p.rand(w * 0.52),
          v = y + h * 0.21 + p.rand(h * 0.48)
        p.ellipse(u, v, 1 + p.rand(5), 1 + p.rand(3), dirty === 2 ? '#9a30276b' : '#6c632c6c')
      }
    }
  }
  function knife(p, x, y, thin = false) {
    const { line, shape, rect } = p
    const pts = [x - 25, y - 7, x + 8, y - 7, x + 8, y + 7, x - 21, y + 7, x - 26, y + 3]
    shape(pts, ink)
    shape([x - 24, y - 6, x + 7, y - 6, x + 7, y + 6, x - 21, y + 6, x - 24, y + 3], steel)
    shape([x - 24, y - 6, x - 3, y - 6, x - 14, y + 5, x - 22, y + 5, x - 24, y + 3], mist)
    line(x - 21, y + 5, x + 6, y + 5, milk, 2)
    rect(x - 20, y - 4, 3, 3, iron)
    rect(x + 8, y - 6, 20, 7, ink)
    rect(x + 10, y - 5, 17, 4, thin ? sea : rust)
    rect(x + 12, y - 4, 10, 1, gold)
    rect(x + 8, y - 5, 3, 5, brass)
  }
  function jug(p, x, y, n, marked) {
    const { line, path, ellipse, rect } = p
    shade(p, x, y + 25, 21, 5)
    path([x + 12, y - 12, x + 23, y - 12, x + 25, y + 7, x + 11, y + 11], ink, 7)
    path([x + 12, y - 12, x + 22, y - 12, x + 24, y + 5, x + 11, y + 10], steel, 4)
    path([x + 12, y - 13, x + 21, y - 13, x + 23, y + 4], mist, 2)
    p.shape([x - 21, y - 20, x + 16, y - 20, x + 14, y + 22, x - 14, y + 22, x - 16, y - 12], ink)
    rect(x - 14, y - 18, 28, 40, '#395765')
    ellipse(x, y + 21, 14, 5, ink)
    ellipse(x, y + 21, 12, 4, steel)
    rect(x - 13, y - 16, 26, 37, '#476c7e')
    const v = y + 21 - n * 0.074
    if (n) {
      p.fade(x - 12, v, 25, y + 22 - v, '#75d5cd', '#278d9a')
      ellipse(x, y + 21, 12, 3, '#2d97aa')
      ellipse(x, v, 12, 3, '#abe6d9')
      line(x - 10, v, x + 10, v, milk)
    }
    for (let j = 0; j <= 10; j++) rect(x + 4, y + 20 - j * 3.65, j % 2 ? 5 : 8, 1, mist)
    rect(x - 11, y - 16, 2, 38, '#e6faf8b5')
    rect(x - 7, y - 15, 1, 35, '#c6fcff70')
    rect(x - 14, y + 20 - marked * 0.074, 15, 2, tomato)
    ellipse(x, y - 19, 16, 4, ink)
    ellipse(x, y - 19, 15, 3, mist)
    ellipse(x, y - 19, 13, 2, '#426176')
    line(x - 19, y - 18, x - 14, y - 14, mist, 2)
  }
  function basin(p, x, y, w, h) {
    const { rect, line, ellipse, path, patch } = p
    metal(p, x, y, w, h, steel)
    rect(x + 4, y + 4, w - 8, h - 9, ink)
    p.fade(x + 6, y + 5, w - 12, h - 11, '#17263c', '#447178')
    rect(x + 5, y + h - 9, w - 11, 3, '#75a5a4')
    ellipse(x + w * 0.61, y + h * 0.58, 8, 5, ink)
    ellipse(x + w * 0.61, y + h * 0.58, 6, 4, steel)
    for (let j = -1; j < 2; j++)
      line(x + w * 0.61 - 2, y + h * 0.58 + j * 2, x + w * 0.61 + 3, y + h * 0.58 + j * 2, ink)
    patch(x + 7, y + h * 0.32, w - 16, h * 0.51, ['#5e919754', '#9fede651', '#bbe4d86a'], w / 4, 5)
    const u = x + w * 0.18
    rect(u - 8, y - 2, 16, 13, ink)
    rect(u - 6, y - 2, 11, 11, iron)
    for (const [width, color] of [
      [10, ink],
      [8, steel],
      [4, mist],
    ])
      path([u, y + 5, u, y - 10, u + 5, y - 15, u + 17, y - 15, u + 21, y - 11, u + 21, y + 4], color, width)
    rect(u + 16, y + 2, 11, 6, ink)
    rect(u + 17, y + 2, 9, 4, steel)
    rect(u - 9, y - 2, 16, 5, ink)
    rect(u - 8, y - 2, 13, 3, red)
    rect(u - 6, y - 2, 5, 1, milk)
    for (let i = 0; i < 5; i++) ellipse(u + 21 + (i % 2), y + 8 + i * 3, 1, 2, '#a8ecdb90')
  }
  function sponge(p, x, y) {
    shade(p, x, y + 6, 12, 3)
    p.rect(x - 13, y - 7, 26, 14, ink)
    p.rect(x - 12, y - 6, 24, 12, '#ecab39')
    p.rect(x - 12, y - 6, 24, 6, '#47785d')
    p.rect(x - 12, y - 6, 24, 1, '#c2ce8e')
    p.patch(x - 12, y - 6, 24, 12, grain, 32, 2)
  }
  function lid(p, x, y, size, mode = 'bench') {
    const color = mode === 'bench' ? red : mode === 'steam' ? brass : mode === 'van' ? aqua : steel
    sprite(p, 'lid' + mode, x, y, size, 190, 92, (t) => {
      const { ellipse, rect, line, shape, patch } = t
      ellipse(95, 57, 93, 34, ink)
      ellipse(95, 54, 91, 34, iron)
      ellipse(95, 52, 91, 34, mist)
      ellipse(95, 53, 86, 31, ink)
      ellipse(95, 52, 83, 29, color)
      ellipse(95, 45, 78, 32, color)
      ellipse(97, 40, 66, 27, '#ffeba03d')
      ellipse(92, 38, 56, 23, '#fff2d579')
      ellipse(93, 39, 54, 22, '#d9774636')
      shape([32, 36, 42, 30, 56, 28, 44, 46, 38, 57, 24, 63], '#fff3be65')
      shape([121, 20, 138, 23, 170, 55, 160, 64, 146, 56], '#2c172e42')
      rect(45, 60, 27, 2, '#f2d89e86')
      rect(15, 58, 12, 2, milk)
      line(14, 52, 40, 69, '#f8d281')
      ellipse(151, 48, 5, 3, ink)
      ellipse(151, 48, 2, 1, mist)
      ellipse(93, 36, 26, 9, '#29172273')
      ellipse(93, 32, 22, 8, ink)
      rect(76, 15, 35, 17, soot)
      rect(82, 16, 23, 14, '#392331')
      ellipse(93, 14, 23, 11, ink)
      ellipse(93, 12, 20, 8, iron)
      ellipse(93, 13, 17, 6, soot)
      rect(78, 7, 13, 2, steel)
      rect(80, 21, 4, 11, '#dda780')
      patch(56, 46, 73, 17, chips, 63, 2)
    })
  }
  function kettle(p, x, y, w, mode, selected = false) {
    shade(p, x, y + w * 0.22, Math.floor(w * 0.47), Math.floor(w * 0.1))
    sprite(p, 'pot' + mode, x, y, w, 100, 70, (t) => {
      const { ellipse, rect, line, shape } = t
      if (mode === 'tap') {
        rect(18, 8, 42, 51, ink)
        rect(20, 10, 38, 47, iron)
        rect(21, 12, 35, 36, steel)
        rect(24, 12, 6, 35, mist)
        rect(37, 13, 12, 33, '#5d737f')
        rect(21, 31, 35, 13, rust)
        rect(29, 33, 20, 6, milk)
        ellipse(39, 9, 21, 7, ink)
        ellipse(39, 8, 19, 5, sea)
        rect(30, 2, 18, 5, ink)
        rect(58, 15, 22, 7, ink)
        rect(58, 16, 20, 4, steel)
        rect(68, 18, 11, 9, ink)
        rect(66, 12, 13, 5, red)
        rect(70, 11, 6, 4, tomato)
        shape([52, 36, 88, 36, 83, 62, 56, 62], ink)
        shape([54, 37, 86, 37, 81, 60, 58, 60], milk)
        rect(57, 44, 26, 10, red)
        rect(59, 44, 6, 10, tomato)
        ellipse(70, 36, 18, 5, ink)
        ellipse(70, 35, 17, 4, milk)
        ellipse(70, 35, 14, 3, brass)
        return
      }
      const electric = mode === 'van',
        pan = mode === 'pan',
        color = mode === 'bench' ? red : mode === 'pot' ? iron : electric ? sea : soot
      rect(12, 53, 76, 11, ink)
      rect(14, 54, 72, 8, electric ? steel : iron)
      rect(15, 54, 64, 2, mist)
      rect(37, 56, 22, 6, ink)
      rect(39, 57, 15, 2, aqua)
      if (electric) {
        rect(32, 2, 37, 32, ink)
        rect(35, 4, 31, 20, '#33455d')
        rect(40, 6, 22, 10, ink)
        for (let i = 0; i < 4; i++) rect(42 + 5 * i, 7, 4, 7, aqua)
        line(66, 5, 89, 44, ink, 4)
      }
      if (pan) {
        shape([5, 32, 77, 32, 72, 45, 57, 55, 26, 55, 10, 44], ink)
        shape([6, 34, 75, 34, 70, 44, 56, 52, 26, 52, 12, 43], iron)
        ellipse(41, 31, 39, 13, ink)
        ellipse(41, 30, 38, 12, steel)
        ellipse(41, 30, 36, 11, soot)
        ellipse(41, 31, 30, 9, '#36303a')
        line(72, 33, 96, 11, ink, 9)
        line(78, 28, 95, 11, umber, 6)
        line(78, 27, 94, 10, brass, 2)
      } else {
        for (const u of [2, 73]) {
          rect(u, 24, 25, 11, ink)
          rect(u + 3, 25, 20, 4, iron)
          rect(u + 3, 25, 17, 1, steel)
        }
        rect(14, 23, 72, 22, ink)
        ellipse(50, 44, 35, 12, ink)
        ellipse(50, 42, 33, 12, color)
        rect(16, 22, 68, 21, color)
        rect(19, 26, 5, 18, '#ffcc9666')
        rect(28, 30, 3, 18, '#ffeab08a')
        rect(71, 25, 10, 19, '#16182e55')
        rect(16, 32, 68, 2, milk)
        ellipse(50, 21, 37, 13, ink)
        ellipse(50, 21, 35, 11, steel)
        ellipse(50, 21, 33, 10, color)
        ellipse(50, 17, 30, 11, electric ? aqua : color)
        ellipse(50, 15, 22, 8, '#fcdb995e')
        ellipse(50, 10, 9, 5, ink)
        ellipse(49, 8, 7, 3, iron)
        rect(44, 6, 6, 1, mist)
      }
    })
    if (selected) {
      p.rect(x - w * 0.39, y + w * 0.28, w * 0.78, 2, gold)
      p.halo(x, y + w * 0.24, w * 0.38, '#ffbf4427')
    }
  }
  function stove(p, x, y, mode, f) {
    const { rect, ellipse, line, shape, patch, fade } = p
    shade(p, x, y + 86, 118, 34)
    shape(
      [x - 97, y + 5, x + 97, y + 5, x + 118, y + 74, x + 118, y + 116, x - 118, y + 116, x - 118, y + 74],
      ink
    )
    shape([x - 95, y + 7, x + 95, y + 7, x + 116, y + 76, x - 116, y + 76], mode === 'van' ? steel : '#68707a')
    patch(x - 98, y + 15, 195, 58, grain, 450, 4)
    for (const d of [-1, 1]) {
      line(x + 97 * d, y + 11, x + 114 * d, y + 72, mist, 2)
      for (let k = 0; k < 5; k++) line(x + 92 * d, y + 44 + k * 5, x + 101 * d, y + 44 + k * 5, soot, 3)
      line(x + 88 * d, y + 59, x + 92 * d, y + 68, ink, 5)
    }
    rect(x - 116, y + 77, 232, 38, mode === 'bench' ? sea : '#3f5264')
    rect(x - 116, y + 77, 232, 2, mist)
    rect(x - 116, y + 113, 232, 2, ink)
    patch(x - 115, y + 80, 229, 32, chips, 160, 3)
    for (const u of [x - 109, x + 109]) {
      screw(p, u, y + 84)
      screw(p, u, y + 107)
    }
    ellipse(x, y + 47, 92, 33, ink)
    ellipse(x, y + 47, 86, 30, iron)
    ellipse(x, y + 47, 82, 29, soot)
    ellipse(x, y + 53, 75, 22, ink)
    if (f) {
      ellipse(x, y + 51, 73, 23, mode === 'van' ? red : '#2376bd')
      ellipse(x, y + 50, 69, 21, mode === 'van' ? tomato : '#7ccff7')
      ellipse(x, y + 50, 66, 19, ink)
    }
    for (const d of [-1, 1]) line(x + 68 * d, y + 58, x + 82 * d, y + 66, ink, 7)
    fade(x - 113, y + 80, 226, 31, '#0c182200', '#10112762')
  }
  function range(p, x, y, level, tap = false) {
    const { rect, line, ellipse } = p
    shade(p, x, y, 23, 13)
    ellipse(x, y, 19, 17, ink)
    ellipse(x, y - 2, 18, 16, steel)
    ellipse(x, y - 3, 16, 15, iron)
    ellipse(x, y - 3, 15, 14, '#243340')
    const theta = tap ? (level ? 0.75 : -0.9) : level * 0.84 - 1.25
    for (let i = 0; i <= 3; i++) {
      const a = i * 0.84 - 1.25
      line(
        x + Math.sin(a) * 21,
        y - Math.cos(a) * 22 - 2,
        x + Math.sin(a) * 25,
        y - Math.cos(a) * 25 - 2,
        i === level ? milk : brass,
        3
      )
    }
    const s = Math.sin(theta),
      c = Math.cos(theta)
    line(x - s * 8, y + c * 9 - 2, x + s * 10, y - c * 11 - 2, ink, 10)
    line(x - s * 8, y + c * 9 - 2, x + s * 10, y - c * 11 - 2, level ? tomato : steel, 6)
    line(x + s * 2 - 1, y - c * 3 - 2, x + s * 11 - 1, y - c * 12 - 2, milk, 2)
    rect(x - 3, y - 5, 5, 5, level ? gold : mist)
  }
  function meter(p, x, y, z) {
    const { rect, line, ellipse } = p
    const pointer = z.steam ? z.hot / (z.hot + z.left) : z.heat / 117
    metal(p, x - 68, y - 10, 136, 18, iron)
    rect(x - 62, y - 7, 124, 14, ink)
    rect(x - 61, y - 6, 122, 9, '#b8cebd')
    rect(x + 5, y - 6, 37, 9, '#f7c578')
    rect(x + 42, y - 6, 18, 9, z.steam ? aqua : tomato)
    for (let i = -12; i <= 12; i++) {
      const v = x + i * 5
      line(v, y - 6, v, y - (i % 3 ? 4 : 2), soot)
    }
    const u = x - 60 + Math.round(120 * pointer)
    line(u, y - 4, u, y + 5, ink, 4)
    line(u - 1, y - 3, u - 1, y + 4, '#fe6352', 2)
    ellipse(u, y + 5, 4, 2, ink)
    rect(u - 1, y + 4, 3, 2, gold)
    line(x - 60, y - 6, x + 59, y - 6, '#fff9d655')
    for (const a of [-65, 65]) screw(p, x + a, y - 2)
  }
  function timer(p, x, y, remaining, total) {
    const { rect, line, ellipse } = p
    shade(p, x, y + 15, 22, 6)
    for (const s of [-1, 1]) {
      line(x + s * 11, y + 11, x + s * 15, y + 17, ink, 5)
      line(x + s * 10, y - 10, x + s * 14, y - 17, ink, 4)
      ellipse(x + 15 * s, y - 15, 7, 5, ink)
      ellipse(x + 15 * s, y - 16, 6, 4, tomato)
    }
    ellipse(x, y, 20, 19, ink)
    ellipse(x - 1, y - 1, 18, 18, red)
    ellipse(x, y - 1, 16, 16, soot)
    ellipse(x, y - 1, 15, 15, '#f6d592')
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      rect(x + Math.sin(a) * 12, y - 1 - Math.cos(a) * 12, i % 3 ? 1 : 2, 2, soot)
    }
    const t = (remaining / total) * Math.PI * 2
    line(x, y - 1, x + Math.sin(t) * 11, y - 1 - Math.cos(t) * 11, rust, 2)
    line(x, y - 1, x - 6, y + 1, ink, 2)
    ellipse(x, y - 1, 2, 2, ink)
  }
  function pot(p, x, y, mode, z) {
    const { ellipse, rect, line, shape, patch } = p
    const pan = mode === 'pan',
      steam = z.steam,
      tap = mode === 'tap',
      r = pan ? 101 : tap ? 61 : 93
    const color = tap
      ? milk
      : steam
        ? '#c27c39'
        : mode === 'bench'
          ? red
          : mode === 'van'
            ? sea
            : pan
              ? '#353543'
              : iron
    if (!tap) stove(p, x, y, mode, z.fire)
    for (const sign of [-1, 1]) {
      const u = x + sign * (r + 1)
      line(u - 13 * sign, y + 5, u + 21 * sign, y + 5, ink, 13)
      line(u + 19 * sign, y + 6, u + 14 * sign, y + 14, ink, 9)
      line(u - 6 * sign, y + 14, u + 15 * sign, y + 14, ink, 8)
      line(u + 1 * sign, y + 3, u + 19 * sign, y + 3, iron, 4)
      line(u + 2 * sign, y + 1, u + 15 * sign, y + 1, steel)
    }
    if (!tap) {
      if (pan) {
        shape(
          [
            x - r,
            y,
            x + r,
            y,
            x + 88,
            y + 31,
            x + 64,
            y + 48,
            x + 35,
            y + 57,
            x - 35,
            y + 57,
            x - 64,
            y + 48,
            x - 88,
            y + 31,
          ],
          ink
        )
        shape(
          [
            x - r + 3,
            y + 3,
            x + r - 3,
            y + 3,
            x + 85,
            y + 29,
            x + 62,
            y + 45,
            x + 34,
            y + 54,
            x - 34,
            y + 54,
            x - 62,
            y + 45,
            x - 85,
            y + 29,
          ],
          color
        )
        line(x - 86, y + 22, x - 62, y + 41, iron, 4)
        line(x - 62, y + 42, x - 29, y + 50, steel, 2)
      } else {
        rect(x - r, y, 2 * r + 1, 37, ink)
        ellipse(x, y + 35, r - 1, 35, ink)
        ellipse(x, y + 34, r - 4, 33, color)
        rect(x - r + 3, y, 2 * r - 5, 35, color)
        ellipse(x, y + 25, r - 4, 35, steam ? '#f4b860' : milk)
        ellipse(x, y + 21, r - 4, 36, color)
        for (const color of ['#24182c51', '#28192c39'])
          shape([x + 56, y + 25, x + 88, y + 11, x + 88, y + 37, x + 78, y + 49, x + 53, y + 59], color)
        for (const u of [-79, -73, -63, -49, 49])
          rect(
            x + u,
            y + 23 + Math.round((80 - Math.abs(u)) * 0.24),
            u === -63 ? 8 : 3,
            u === -63 ? 25 : 20,
            '#fff7ba42'
          )
        patch(x - 66, y + 38, 129, 13, grain, 60, 2)
        rect(x - 16, y + 43, 32, 12, soot)
        rect(x - 15, y + 44, 30, 9, '#ddb366')
        rect(x - 13, y + 45, 26, 7, sea)
        for (let j = -8; j <= 8; j += 4) rect(x + j, y + 46, 2, 4, milk)
      }
    } else {
      shade(p, x, y + 91, 79, 22)
      shape([x - r, y, x + r, y, x + 45, y + 88, x - 45, y + 88], ink)
      ellipse(x, y + 88, 45, 15, ink)
      ellipse(x, y + 86, 43, 14, brass)
      shape([x - r + 3, y + 3, x + r - 3, y + 3, x + 42, y + 88, x - 42, y + 88], milk)
      shape([x - r + 9, y + 32, x + r - 9, y + 32, x + 45, y + 75, x - 45, y + 75], red)
      rect(x - 13, y + 43, 26, 22, milk)
      for (let j = -5; j <= 5; j += 5) line(x + j, y + 48, x + j - 3, y + 56, red, 2)
      line(x - 8, y + 58, x + 8, y + 58, red, 2)
      rect(x - 38, y + 33, 7, 51, '#ffda8f6a')
      rect(x + 36, y + 33, 6, 51, '#45192c3a')
    }
    ellipse(x, y, r + 2, pan ? 39 : 36, ink)
    ellipse(x, y - 2, r, pan ? 37 : 34, steam ? '#ffc368' : tap ? '#ffffe0' : steel)
    ellipse(x - 1, y - 3, r - 1, pan ? 36 : 33, steam ? '#fee6a4' : mist)
    ellipse(x, y - 2, r - 4, pan ? 34 : 30, ink)
    ellipse(x, y, r - 7, pan ? 30 : 27, steam ? '#975331' : tap ? '#c99051' : '#34303b')
    const fill = !!z.water || z.grease || z.food?.some((l) => l.where === 'pot')
    if (steam) {
      ellipse(x, y + 1, r - 8, 26, '#b16c39')
      for (let i = -8; i <= 8; i++) {
        const len = 24 * Math.sqrt(1 - (i * i) / 81)
        line(x + i * 9, y - len, x + i * 9, y + len, '#693627', 5)
        line(x + i * 9 - 1, y - len, x + i * 9 - 1, y + len, gold, 2)
      }
      let j = 0
      for (const v of z.slots)
        if (v === 2) {
          const index = z.turned ? z.slots.length - 1 - j : j
          const a = (index / z.slots.length) * Math.PI * 2
          lunch(
            p,
            x + (z.slots.length > 1 ? 55 : 0) * Math.cos(a),
            y + 12 * Math.sin(a),
            z.slots.length > 3 ? 36 : 49,
            true
          )
          j++
        }
    } else if (fill) {
      const parts = z.food.filter((l) => l.where === 'pot')
      const [color, bright] = broth(parts, z)
      const level = Math.min(1, z.water / 500)
      const liquid = z.water || z.grease
      const rx = pan ? (parts.length ? 78 : Math.min(72, 24 + z.grease * 2)) : r - 26 + 16 * level
      const ry = pan ? (parts.length ? 25 : rx * 0.29) : 13 + 13 * level
      const my = y + 3 + (pan ? 1 : 9 * (1 - level))
      if (liquid) {
        ellipse(x, my, rx, ry, color)
        for (let j = 0; j < 3; j++) {
          for (let f = 0; f < 1; f += 0.024) {
            const a = 3.32 + j * 2 + f
            rect(x + Math.cos(a) * rx * 0.97, my + Math.sin(a) * ry * 0.97, 3, 1, bright)
          }
        }
        for (let i = 0; i < 86; i++) {
          const a = p.rand(630) / 100,
            k = Math.sqrt(p.rand(100) / 100)
          const u = x + Math.cos(a) * k * (rx - 5),
            v = my + Math.sin(a) * k * (ry - 2)
          rect(u, v, p.rand(4) + 1, 1, bright + '8e')
          if (i % 9 === 0) ellipse(u, v, 2 + p.rand(4), 2, bright + '68')
        }
      }
      if (!pan && !tap) {
        for (let i = 0; i < 4; i++) {
          const yy = y - 4 - i * 4
          rect(x - r + 12 + i * 4, yy, 7, 1, i === Math.round(z.mark / 100) - 1 ? tomato : mist)
        }
      }
      const filling = parts.filter((l) => !l.spice)
      const span = Math.min(tap ? 43 : 67, rx - 5)
      filling.forEach((l, i) => {
        const u = x + (((i + 0.5) * 2) / filling.length - 1) * span
        const size = Math.min(30, (span + 9) / filling.length)
        const v = y + 3 + (i % 2 === 0 ? -2 : 3)
        if (filling.length === 1 && !l.egg && !tap) {
          for (const side of [-1, 1]) garnish(p, l.e, x + side * 43, v + 3, 19, Stove.ready(l), l.cut === 'thin')
        } else if (filling.length === 2 && !l.egg && !tap) {
          garnish(p, l.e, u + (i ? 14 : -14), v - 6, 18, Stove.ready(l), l.cut === 'thin')
        }
        garnish(p, l.e, u, v + 3, size, Stove.ready(l), l.cut === 'thin')
        if (Stove.floppy(l)) ellipse(u, v + 3, size, size * 0.45, '#593e216b')
      })
      for (const l of parts.filter((v) => v.spice)) {
        const [c, , d] = colors(l.e)
        for (let j = 0; j < 28; j++) {
          const a = j * 2.4,
            k = Math.sqrt(j / 28)
          const u = x + Math.sin(a) * span * k,
            v = my + Math.cos(a) * ry * k
          ellipse(u, v, l.oil ? 3 : 1, 1, j % 3 ? c : d)
          rect(u, v, 2, 1, d)
        }
      }
      if (z.singe > 0)
        for (let i = 0; i < z.singe * 8; i++)
          rect(x - r * 0.53 + p.rand(r), y + p.rand(19) - 6, 2 + p.rand(7), 1 + p.rand(3), '#381626b6')
    } else {
      ellipse(x, y + 8, r - 18, 21, '#252433')
      patch(x - 38, y - 3, 76, 17, chips, 31, 2)
    }
    for (let i = -1; i <= 1; i += 2)
      for (let j = 0; j < 2; j++) ellipse(x + (r - 12) * i, y - 5 + j * 7, 2, 2, steel)
    line(x - r + 7, y + 10, x - r + 20, y + 19, milk, 2)
    line(x - 29, y + 30, x - 2, y + 31, milk, 2)
  }
  function lunch(p, x, y, w, open = false, fill = [], hot = false) {
    shade(p, x, y + w * 0.19, w * 0.51, Math.round(w * 0.09))
    sprite(p, 'box' + open, x, y, w, 100, 57, (t) => {
      const { rect, shape, line } = t
      shape([0, 31, 11, 7, 89, 7, 100, 31, 95, 51, 5, 51], ink)
      rect(6, 33, 88, 15, '#8b4a31')
      rect(8, 34, 83, 10, '#be7640')
      rect(16, 36, 7, 10, '#f5ab5b')
      rect(68, 37, 22, 9, '#904330')
      shape([2, 31, 12, 6, 88, 6, 98, 32, 95, 38, 5, 38], '#e3ae6e')
      shape([5, 30, 14, 9, 86, 9, 95, 31, 91, 35, 9, 35], umber)
      if (open) {
        shape([9, 31, 16, 12, 84, 12, 91, 31], milk)
        rect(49, 10, 3, 23, brass)
        line(53, 19, 87, 19, brass, 2)
      } else {
        shape([3, 30, 12, 5, 88, 5, 97, 30], red)
        shape([9, 27, 16, 9, 84, 9, 92, 27], rust)
        rect(38, 5, 21, 43, milk)
        rect(38, 33, 21, 14, '#d6b784')
        rect(42, 10, 14, 13, red)
        rect(45, 13, 8, 7, milk)
        line(43, 26, 55, 26, umber)
        rect(44, 39, 10, 5, umber)
      }
    })
    const portions = fill.filter((v) => !Kitchen.flavor(v.e))
    if (portions.length) {
      const total = portions.length
      for (let i = 0; i < Math.max(2, total); i++) {
        const part = portions[i % total]
        const right = i % 2 === 1
        const u = x + w * (right ? 0.198 : -0.187)
        const v = y - w * (total > 2 ? (i > 1 ? 0.028 : 0.135) : 0.077)
        const size = w * (total > 2 ? 0.121 : 0.153)
        const [a, b] = colors(part.e)
        p.ellipse(u, v + 3, w * 0.173, size * 0.55, b)
        p.ellipse(u, v + 1, w * 0.17, size * 0.56, a)
        garnish(p, part.e, u, v, size, true, part.cut === 'thin')
      }
    }
    if (hot)
      for (let i = -1; i <= 1; i++) p.line(x + i * 12, y - w * 0.21, x + i * 12 + 4, y - w * 0.3, '#fcf2d9a3', 2)
  }
  function ladle(p, x, y) {
    p.line(x - 9, y + 6, x + 16, y - 21, ink, 7)
    p.line(x - 8, y + 5, x + 16, y - 21, steel, 4)
    p.line(x + 6, y - 10, x + 17, y - 22, soot, 8)
    p.line(x + 6, y - 11, x + 17, y - 22, brass, 5)
    p.line(x + 6, y - 13, x + 16, y - 23, gold)
    p.ellipse(x - 10, y + 8, 12, 8, ink)
    p.ellipse(x - 11, y + 7, 11, 7, mist)
    p.ellipse(x - 10, y + 6, 8, 5, steel)
    p.ellipse(x - 9, y + 5, 6, 4, iron)
  }
  function battery(p, x, y) {
    shade(p, x, y + 12, 24, 7)
    p.rect(x - 12, y - 23, 24, 10, ink)
    p.rect(x - 9, y - 21, 18, 8, umber)
    metal(p, x - 20, y - 16, 40, 29, sea)
    p.rect(x - 14, y - 11, 28, 11, ink)
    for (let i = 0; i < 5; i++) p.rect(x - 12 + i * 5, y - 9, 4, 7, i === 4 ? iron : aqua)
    p.rect(x - 12, y + 4, 9, 6, ink)
    p.rect(x + 4, y + 4, 6, 6, milk)
  }
  function effect(p, m, t) {
    const { q, z, stoveX: x, stoveY: y, zoom: k = 1 } = m
    p.ctx.clearRect(0, 0, p.w, p.h)
    if (!z || z.wash) {
      if (m.out || m.weather.precip > 0) {
        for (let j = 0; j < 50; j++) {
          const u = (j * 197 + t * 0.02) % p.w
          if (m.out || (u > p.w * 0.25 && u < p.w * 0.8))
            p.rect(u, 17 + ((j * 37 + t * 0.036) % (m.top - 30)), 2, 2, '#effaff84')
        }
      }
      return
    }
    const { ellipse, line, rect, halo } = p
    p.placed(x, y, k, () => {
      if (z.fire && !z.tap) {
        const vanish = q.mode === 'van'
        halo(0, 67, 58, vanish ? '#ff672841' : '#47bdff24')
        for (let j = -13; j <= 13; j++) {
          const u = j * 5,
            v = 71 - Math.round(j * j * 0.092),
            h = vanish ? 2 : 2 + z.fire + Math.floor(2 * Math.sin(t * 0.028 + j * 3))
          line(u, v, u + 1, v - h, vanish ? tomato : '#68dbe7', 3)
          rect(u, v - h, 2, 2, milk)
        }
      }
      if (!z.covered && z.heat > 62 && z.water && !z.steam) {
        for (let j = 0; j < (z.heat > 94 ? 29 : 11); j++) {
          const a = j * 1.84,
            v = 1 + Math.cos(j * 0.5 + t * 0.004) * 2
          const u = Math.cos(a) * (z.tap ? 42 : 72),
            d = Math.sin(a) * 18 + (j % 3) * 3
          const r = 1 + Math.round(Math.abs(v))
          ellipse(u, d, r, r, '#ffedbd94')
          ellipse(u, d, r - 1, r - 1, '#b87e47')
          rect(u - r, d - 1, 2, 1, milk)
        }
      }
      if (z.covered) {
        const bounce = z.heat >= 99 || (z.steam && z.fire) ? Math.floor(Math.abs(Math.sin(t * 0.017)) * 5) : 0
        lid(p, 0, -13 - bounce, z.tap ? 136 : 204, z.steam ? 'steam' : q.mode)
        if (bounce > 2) line(96, -6 - bounce, 105, -14 - bounce, gold, 2)
      }
      const smoke = z.singe > 1 || (z.pan && z.heat >= 99)
      if (z.heat > 65 || (z.steam && z.hot)) {
        for (let i = 0; i < (smoke ? 7 : 4); i++) {
          const u = z.covered ? (i % 2 ? 76 : -76) : i * 21 - 34
          for (let j = 0; j < 9; j++) {
            const v = (t * 0.038 + j * 11 + i * 24) % 96
            const dx = Math.sin(t * 0.002 + i + v / 9) * 6 + v * (m.out ? 0.23 : 0.05)
            const r = 3 + Math.round(v * 0.08)
            const color = smoke ? '#291a29' : '#ffefd2'
            const alpha = Math.floor((1 - v / 96) * (smoke ? 132 : 93))
              .toString(16)
              .padStart(2, '0')
            ellipse(u + dx, -18 - v, r, Math.floor(r * 1.25), color + alpha)
          }
        }
      }
    })
  }
  globalThis.StoveArt = Object.freeze({
    scene,
    wood,
    metal,
    shade,
    ingredient,
    cloth,
    slip,
    board,
    knife,
    jug,
    basin,
    sponge,
    lid,
    kettle,
    range,
    timer,
    meter,
    pot,
    lunch,
    ladle,
    battery,
    effect,
  })
})()

;(() => {
  'use strict'
  const ink = '#171828',
    dark = '#2c232b',
    trim = '#674035',
    edge = '#ad6b45',
    shine = '#e49a57',
    brass = '#f8c872',
    cream = '#fff2c0'
  const stock = [
    '#aa4c37',
    '#944046',
    '#ae6b34',
    '#4e7b70',
    '#5f6c7f',
    '#b28c63',
    '#334c68',
    '#703745',
    '#e8b16a',
    '#46716b',
  ]
  function stacks(c, x, y, w, h, bays) {
    const { rect: r, line: l, fade, rand, pick } = c
    r(x - 2, y - 3, w + 4, h + 4, ink)
    r(x - 3, y - 2, w + 6, 4, edge)
    r(x - 2, y + 3, w + 4, 4, dark)
    r(x, y, w, h, trim)
    r(x - 3, y - 2, w + 6, 1, shine)
    const tw = (w - 5) / bays
    const rows = Math.max(3, Math.round((h - 6) / 18))
    for (let j = 0; j < bays; j++) {
      const a = Math.round(x + 3 + j * tw),
        b = Math.round(x + 2 + (j + 1) * tw)
      r(a - 2, y + 3, 1, h - 6, edge)
      r(a, y + 3, b - a - 1, h - 5, ink)
      const ht = (h - 5) / rows
      for (let k = 0; k < rows; k++) {
        const bot = Math.round(y + 3 + (k + 1) * ht)
        let i = a + 1
        while (i < b - 4) {
          const v = Math.min(b - i - 2, 2 + rand(5))
          const top = bot - 3 - Math.round(ht * (0.53 + rand(25) / 100))
          const col = pick(stock)
          if (rand(17) === 1 && i + 10 < b) {
            for (let t = 0; t < 3; t++) {
              r(i, bot - 6 - 3 * t, 9, 3, pick(stock))
              r(i + 1, bot - 5 - 3 * t, 8, 1, '#ebbf8a')
            }
            i += 10
            continue
          }
          r(i, top, v, bot - top - 3, col)
          r(i, top, 1, bot - top - 4, '#ffe09740')
          r(i + v - 1, top, 1, bot - top - 3, '#251d3177')
          r(i, top + 1, v, 1, '#ebc3898f')
          if (rand(3)) r(i, bot - 7, v - 1, 2, '#efd2a1')
          if (v >= 4 && rand(3)) l(i + 1, top + 3, i + 1, bot - 9, '#fff1bc9f', 1, 1)
          i += v + rand(2)
        }
        fade(a, bot - ht, b - a - 1, ht / 2, '#16112a99', '#22162e00')
        r(a, bot - 3, b - a - 1, 2, dark)
        r(a, bot - 3, b - a - 1, 1, edge)
        if (k % 2 === 0) r(b - 10, bot - 3, 7, 2, '#c59b65')
      }
    }
    r(x, y + h - 3, w, 4, dark)
    r(x, y + h - 3, w, 1, edge)
    fade(x, y, w, h, '#491d3200', '#1c142951')
  }
  function glass(c, s, x, y, w, h) {
    const { rect: r, line: l, clip, shape, fade, patch } = c
    const day = W.minute(s) >= 390 && W.minute(s) < 1030
    r(x - 4, y - 5, w + 8, h + 11, dark)
    r(x - 3, y - 4, w + 6, h + 8, edge)
    r(x - 2, y - 3, w + 4, h + 6, '#271f31')
    clip([x, y, x + w, y, x + w, y + h, x, y + h], () => {
      r(x, y, w, h, '#34516d')
      const a = Math.max(w, h * 2.2)
      CampPixel.district(c, s, Math.round(x + (w - a) / 2), y, Math.round(a), h, day)
      fade(x, y, w, h, day ? '#c4edff59' : '#1b295476', day ? '#90b0d026' : '#20234321')
      for (let i = x; i < x + w; i += 37) shape([i + 19, y, i + 24, y, i - 11, y + h, i - 17, y + h], '#d8faff2b')
      patch(x, y + h - 8, w, 8, ['#c9e4f299', '#deedfe62'], w, 4, 3)
      const panes = Math.max(2, Math.round(w / 26))
      for (let i = 1; i < panes; i++) {
        const start = x + (i * w) / panes
        r(start, y, 3, h, '#292535')
        r(start, y, 1, h, '#866552')
      }
      r(x, y + h * 0.35, w, 3, '#302639')
      r(x, y + h * 0.35, w, 1, '#745650')
      r(x, y + 2, w, 2, '#fff1ad55')
      for (let i = 0; i < 4; i++) l(x, y + i * 3, x + w, y + i * 3, '#191d3450')
    })
    r(x - 6, y + h + 3, w + 12, 4, trim)
    r(x - 6, y + h + 3, w + 12, 1, shine)
  }
  function bulb(c, x, h) {
    const { rect: r, ellipse: e, shape, halo } = c
    r(x - 1, 0, 2, h, ink)
    r(x - 3, h - 4, 6, 6, dark)
    r(x - 1, h - 3, 1, 4, edge)
    shape([x - 6, h, x + 6, h, x + 15, h + 10, x - 15, h + 10], '#16343b')
    shape([x - 5, h + 1, x + 2, h + 1, x - 6, h + 9, x - 12, h + 9], '#236257')
    e(x, h + 10, 16, 3, ink)
    e(x, h + 11, 14, 2, brass)
    e(x, h + 11, 9, 2, cream)
    halo(x, h + 14, 36, '#ffc77166')
  }
  function lamp(c, x, y) {
    const { rect: r, ellipse: e, shape, halo } = c
    e(x + 6, y + 1, 24, 6, '#331d219c')
    e(x, y, 15, 4, ink)
    e(x, y - 2, 14, 3, '#8f623f')
    e(x, y - 3, 11, 2, brass)
    r(x - 3, y - 39, 6, 36, trim)
    r(x - 2, y - 38, 2, 34, brass)
    e(x, y - 5, 6, 4, edge)
    r(x + 16, y - 33, 1, 19, brass)
    e(x + 16, y - 14, 2, 2, '#e0bf70')
    shape([x - 17, y - 44, x - 12, y - 50, x + 11, y - 50, x + 17, y - 44, x + 21, y - 31, x - 21, y - 31], ink)
    shape(
      [x - 15, y - 44, x - 10, y - 48, x + 10, y - 48, x + 15, y - 44, x + 18, y - 33, x - 18, y - 33],
      '#126659'
    )
    r(x - 13, y - 44, 24, 2, '#4cad8b')
    r(x - 12, y - 43, 6, 7, '#62c599')
    r(x - 6, y - 44, 5, 1, cream)
    r(x - 19, y - 33, 38, 2, brass)
    r(x - 15, y - 31, 30, 2, cream)
    shape([x - 17, y - 29, x + 17, y - 29, x + 33, y + 4, x - 37, y + 2], '#ffd46b29')
    halo(x, y - 22, 36, '#ffe38169')
  }
  function reader(c, x, y, school, child = false) {
    const { rect: r, ellipse: e, shape, path, line: l } = c
    const hair = school ? '#453039' : '#2e2533',
      face = '#efae79',
      coat = school ? '#2b4958' : child ? '#804438' : '#33595c'
    e(x, y, 19, 3, '#170e20a6')
    r(x - 13, y - 22, 23, 23, ink)
    r(x - 11, y - 24, 19, 25, coat)
    r(x - 11, y - 19, 4, 14, '#eef3cf26')
    shape([x - 6, y - 24, x + 5, y - 24, x + 2, y - 14], face)
    r(x - 9, y - 41, 17, 16, ink)
    r(x - 6, y - 38, 15, 13, face)
    r(x + 1, y - 33, 9, 5, '#ffcd92')
    r(x - 4, y - 29, 11, 5, face)
    r(x - 9, y - 32, 4, 4, '#de835f')
    r(x + 4, y - 27, 2, 1, trim)
    r(x + 1, y - 32, 2, 2, ink)
    r(x + 8, y - 32, 1, 2, ink)
    r(x - 5, y - 25, 10, 2, '#b36353')
    for (const [dx, dy, w, h] of [
      [-10, -40, 6, 13],
      [-8, -42, 15, 6],
      [-5, -44, 8, 2],
      [5, -39, 4, 4],
      [-4, -38, 4, 6],
      [0, -38, 4, 4],
    ]) {
      r(x + dx, y + dy, w, h, hair)
    }
    if (!school) {
      e(x - 8, y - 42, 5, 4, ink)
      r(x - 11, y - 42, 6, 2, '#613f39')
      r(x - 9, y - 40, 3, 1, brass)
    }
    r(x - 6, y - 41, 9, 2, school ? '#8b6d62' : '#714248')
    r(x - 9, y - 38, 4, 2, school ? '#a48873' : '#7c4e49')
    if (!child) {
      path(
        [
          x - 6,
          y - 33,
          x + 10,
          y - 33,
          x + 10,
          y - 29,
          x + 6,
          y - 29,
          x + 6,
          y - 33,
          x + 4,
          y - 33,
          x + 4,
          y - 29,
          x - 1,
          y - 29,
          x - 1,
          y - 33,
        ],
        '#422637'
      )
      r(x, y - 32, 1, 1, cream)
    }
    r(x - 9, y - 24, 16, 4, child ? '#db8755' : school ? '#d89955' : '#bd4c3c')
    r(x - 4, y - 23, 9, 1, '#ffca81')
    r(x - 6, y - 20, 5, 10, '#aa493d')
    l(x - 11, y - 16, x - 8, y - 8, ink, 6)
    l(x - 11, y - 17, x - 8, y - 9, coat, 6)
    l(x - 8, y - 9, x + 1, y - 4, coat, 6)
    r(x + 1, y - 7, 6, 4, face)
    l(x + 5, y - 6, x + 9, y - 15, '#e5b766', 2)
    r(x + 9, y - 16, 1, 2, '#b74632')
    shape([x + 7, y - 9, x + 16, y - 12, x + 21, y - 11, x + 19, y - 6, x + 8, y - 4], cream)
    l(x + 8, y - 5, x + 20, y - 8, edge)
  }
  function cat(c, x, y) {
    const { rect: r, ellipse: e, shape, path } = c
    e(x, y + 1, 17, 3, dark)
    e(x, y - 4, 13, 6, '#b96b3d')
    e(x, y - 5, 11, 4, '#eaa455')
    path([x + 4, y - 9, x + 2, y - 5, x + 4, y - 3], '#a65935', 2)
    path([x + 8, y - 8, x + 6, y - 6, x + 7, y - 4], '#a65935', 2)
    shape([x - 14, y - 4, x - 14, y - 16, x - 9, y - 12, x - 6, y - 12, x - 2, y - 16, x - 2, y - 4], '#ffba69')
    r(x - 13, y - 9, 10, 6, '#ffce87')
    r(x - 12, y - 7, 3, 1, ink)
    r(x - 7, y - 7, 3, 1, ink)
    r(x - 9, y - 5, 2, 1, trim)
    path([x + 9, y - 3, x + 15, y - 2, x + 16, y + 5, x + 13, y + 10], '#dc8d48', 3)
    r(x + 12, y + 9, 4, 3, cream)
  }
  function board(c, x, y, w, h, school, river) {
    const { rect: r, line: l, patch, label } = c
    r(x - 3, y - 3, w + 6, h + 7, dark)
    r(x - 2, y - 2, w + 4, h + 4, edge)
    r(x, y, w, h, '#18373a')
    patch(x, y, w, h, ['#95c6b21c', '#b5b38c0f'], Math.ceil(w * h * 0.3), 4, 2)
    if (river) {
      r(x + 2, y + 2, w - 4, h - 4, '#c7a76d')
      for (let i = 0; i < 6; i++) l(x + 5 + i * 8, y + 5, x + 15 + i * 7, y + h - 5, '#936a48')
      for (let j = 0; j < 5; j++) l(x + 3, y + 8 + j * 7, x + w - 3, y + 6 + j * 7, '#936a48')
      c.path([x + 3, y + h - 4, x + 17, y + 27, x + 31, y + 24, x + 41, y + 14, x + w - 4, y + 10], '#366165', 5)
      l(x + 25, y + 16, x + 29, y + 32, '#fff2c0', 3)
      c.ellipse(x + 24, y + 12, 4, 4, '#963836')
      c.ellipse(x + 24, y + 12, 2, 2, '#f9bc6c')
    } else if (school) {
      label(x + w / 2, y + 12, '测 量 班', 10, '#f8edbc')
      l(x + 7, y + 22, x + w - 8, y + 22, '#9ac3b6')
      l(x + 8, y + h - 11, x + w - 9, y + h - 11, cream)
      for (let i = 9; i < w - 6; i += 4) l(x + i, y + h - 12, x + i, y + h - (i % 8 === 1 ? 16 : 14), cream)
      l(x + 16, y + 28, x + w - 8, y + h - 23, '#ffd698')
    } else {
      label(x + w / 2, y + 11, '还 书', 11, cream)
      for (let j = 0; j < 3; j++) r(x + 8, y + 20 + j * 5, w - 19 - j * 4, 1, '#c3cfa6')
      r(x + 7, y + h - 13, w - 14, 7, ink)
      r(x + 8, y + h - 12, w - 16, 1, edge)
    }
    r(x - 4, y + h + 1, w + 8, 2, trim)
    r(x + 8, y + h - 1, 6, 2, cream)
  }
  function room(canvas, s, phase) {
    const box = canvas.getBoundingClientRect()
    const scale = Math.max(1.4, Math.min(box.width / 393, box.height / 256))
    const w = Math.round(box.width / scale),
      h = Math.round(box.height / scale)
    const c = CampPixel.create(canvas, 441 + s.loc, w, h)
    const { rect: r, ellipse: e, patch, line: l, path, shape, fade, rand, halo } = c
    const school = s.loc === 0
    const narrow = box.width < 590
    const shallow = box.height < 470
    const floor = Math.round(h * 0.54),
      desk = Math.round(h * (phase === 'stack' || (!phase && narrow) ? 0.73 : 0.66))
    const start = Math.round(w * (narrow ? 0.04 : 0.3)),
      end = Math.round(w * (narrow ? 0.96 : 0.91)),
      width = (end - start) / 3
    const top = Math.max(Math.round(64 / scale + 6), Math.round(h * 0.2))
    const bottom = Math.max(top + 37, Math.round(h * 0.525))
    const racks = []
    fade(0, 0, w, h, school ? '#193137' : '#39444a', school ? '#764333' : '#9f6750')
    patch(0, 0, w, floor, ['#ab8b6626', '#14152521'], w * 2, 4, 2)
    for (let j = 0; j < w; j += 8) r(j, 0, 1, floor, '#241b2630')
    for (let j = 0; j < w; j += 82) {
      r(j, 0, 6, floor, dark)
      r(j + 4, 0, 2, floor, trim)
      r(j + 5, 0, 1, floor, edge)
    }
    const windowW = narrow ? w * 0.88 : w * 0.255
    const windowH = narrow ? top + 27 : floor * 0.79
    glass(c, s, Math.round(w * 0.036), Math.round(floor * 0.09), Math.round(windowW), Math.round(windowH))
    r(0, floor, w, h - floor, '#4e3233')
    for (let i = 0; i < 13; i++) l(w / 2 + ((i - 6) * w) / 14, floor, w / 2 + ((i - 6) * w) / 7, h, ink)
    for (let i = 1; i < 9; i++) l(0, floor + i * i, w, floor + i * i, '#281a2777')
    if (!narrow) {
      board(c, start - 66, floor - 57, 57, 49, school, s.loc === 2)
      if (school) {
        r(4, floor - 8, 41, 3, edge)
        r(7, floor - 6, 3, 17, ink)
        r(39, floor - 6, 3, 17, ink)
      }
    }
    for (let i = 0; i < 3; i++) {
      const x = Math.round(start + i * width + 2),
        y = top + 5
      const x1 = Math.round(start + (i + 1) * width - 3)
      stacks(c, x, y, x1 - x, bottom - y, x1 - x > 95 ? 2 : 1)
      racks.push({
        x: (100 * x) / w,
        y: (100 * (y - 4)) / h,
        w: (100 * (x1 - x)) / w,
        h: (100 * (bottom - y + 5)) / h,
      })
    }
    if (!narrow) {
      stacks(c, end + 3, Math.max(26, top - 9), w - end + 8, bottom - Math.max(26, top - 9), 1)
      cat(c, Math.round(w * 0.705), top + 2)
    }
    const rail = Math.max(5, top - 19)
    r(0, rail - 6, w, 4, ink)
    r(0, rail - 3, w, 2, trim)
    r(0, rail - 2, w, 1, edge)
    for (let i = 0; i < 3; i++) bulb(c, Math.round(start + width * (i + 0.5)), top - 19)
    if (!narrow) {
      const ax = Math.floor(w * 0.17)
      const ay = Math.max(17, top - 11)
      e(ax, ay, 15, 15, dark)
      e(ax, ay, 13, 13, edge)
      e(ax, ay, 11, 11, '#e7d6a8')
      for (let i = 0; i < 12; i++)
        r(ax + 9 * Math.sin((Math.PI * i) / 6), ay + 9 * Math.cos((Math.PI * i) / 6), 1, 1, trim)
      const m = W.minute(s)
      l(ax, ay, ax + 8 * Math.sin((m * Math.PI) / 30), ay - 8 * Math.cos((m * Math.PI) / 30), dark)
      l(ax, ay, ax + 5 * Math.sin((m * Math.PI) / 360), ay - 5 * Math.cos((m * Math.PI) / 360), ink, 2)
    }
    const tx = Math.round(narrow ? w * 0.13 : w * 0.125),
      ty = desk - 11
    if (!shallow || !narrow) {
      reader(c, tx, ty, school)
      r(tx - 24, ty, 64, 3, edge)
      r(tx - 24, ty + 3, 64, 8, trim)
      r(tx - 24, ty + 1, 64, 1, brass)
      if (narrow) cat(c, Math.round(w * 0.84), ty + 3)
      if (!narrow) {
        e(w * 0.61, ty, 56, 4, '#150d2266')
        reader(c, Math.round(w * 0.64), ty - 5, false, true)
        r(w * 0.55, ty - 6, w * 0.17, 4, edge)
        r(w * 0.55, ty - 5, w * 0.17, 1, shine)
        r(w * 0.56, ty - 2, w * 0.15, 10, dark)
        for (let j = 0; j < 4; j++) r(w * 0.57, ty - 10 - j * 3, 12, 3, j % 2 ? '#386066' : '#924237')
      }
    }
    fade(0, desk, w, h - desk, '#ab6039', '#4b2930')
    for (let j = desk; j < h; j += 17) {
      r(0, j, w, 2, '#3d232c')
      r(0, j + 2, w, 1, '#d5874c')
      for (let i = 0; i < w; i += 27) {
        const x = i + rand(9),
          y = j + 4 + rand(10)
        r(x, y, 5 + rand(20), 1, rand(2) ? '#592c2e65' : '#e49b554f')
        r(x + 6, y + 2, 4 + rand(7), 1, '#33202e37')
      }
    }
    const lampX = Math.round(w * (narrow ? 0.84 : 0.92))
    if (!narrow) lamp(c, lampX, desk + 15)
    halo(lampX, desk + 13, 105, '#ffba523e')
    if (!narrow) {
      for (let j = 0; j < 5; j++) {
        const x = 9 + rand(9),
          y = h - 22 - j * 7
        r(x, y, 48, 8, ink)
        r(x, y, 48, 6, stock[j])
        r(x + 3, y + 1, 43, 4, '#d3a574')
        r(x + 5, y + 3, 40, 1, '#f1c77a')
      }
      const a = Math.round(w * 0.91),
        b = h - 25
      path([a + 6, b - 16, a + 13, b - 16, a + 13, b - 8, a + 7, b - 7], '#a67b56', 3)
      r(a - 9, b - 18, 18, 18, '#d3cba9')
      r(a - 9, b - 18, 4, 18, '#726566')
      r(a - 7, b - 15, 14, 2, '#335569')
      r(a - 9, b, 18, 2, dark)
      e(a, b - 18, 9, 2, '#eeebc8')
      e(a, b - 18, 8, 1, '#482635')
      shape([w - 24, h - 24, w - 17, h - 24, w - 10, h - 9, w - 18, h - 8], '#587568')
    }
    fade(0, 0, w, top / 2, '#0e1428ad', '#16172900')
    fade(0, h - 18, w, 18, '#20142800', '#1e1126a3')
    return { w, h, racks, tx, ty, windowW, windowH, narrow }
  }
  function air(c, g, s, ms) {
    const { w, h, tx, ty, narrow } = g
    const { rect: r, path } = c
    c.ctx.clearRect(0, 0, w, h)
    if (ms % 4200 < 180) r(tx + 1, ty - 32, 2, 2, '#efae79')
    if (!narrow) {
      for (let i = 0; i < 3; i++) {
        const x = Math.round(w * 0.91) - 4 + i * 4
        const t = (ms / 450 + i * 2) % 6,
          y = h - 48 - t * 2
        path([x, y, x + Math.sin(t) * 2, y - 4, x - 1, y - 9], '#fffae557')
      }
    }
    if (W.weather(s).precip > 0) {
      for (let i = 0; i < 27; i++) {
        const x = w * 0.036 + ((i * 31 + ms / 500) % g.windowW)
        const y = h * 0.05 + ((i * 17 + ms / 180) % g.windowH)
        if (!narrow || y < h * 0.16) r(x, y, 1, 1, '#f4faff99')
      }
    }
  }
  globalThis.StudyArt = Object.freeze({ room, air })
})()

;(() => {
  'use strict'
  const ink = '#111c31',
    oil = '#193647',
    jade = '#267377',
    mint = '#8ae0cd',
    gold = '#eba846',
    paper = '#ffebba',
    rust = '#8a4132',
    wood = '#c68146',
    teal = '#3c9791',
    ice = '#bbd6dd',
    berry = '#be3e37'
  function panel(c, x, y, w, h, base, top, shade) {
    c.rect(x - 1, y - 1, w + 2, h + 2, ink)
    c.rect(x, y, w, h, base)
    c.rect(x, y, w, 1, top)
    c.rect(x, y, 1, h, top)
    c.rect(x + w - 2, y + 1, 2, h - 1, shade)
    c.rect(x + 1, y + h - 2, w - 2, 2, shade)
  }
  function parcel(c, x, y, w, h, q) {
    const { rect, patch, line } = c
    const insulated = q.kind === 'meal' && q.express
    const base = insulated ? '#cb4535' : wood
    panel(c, x, y, w, h, base, insulated ? '#fa8e62' : gold, rust)
    patch(x + 2, y + 2, w - 5, h - 6, ['#ffd7a544', '#5c24364d'], w / 2)
    rect(x + w * 0.41, y, w * 0.18, h, '#ffcb7d')
    rect(x + w * 0.48, y, w * 0.03, h, rust)
    if (q.kind === 'meal') {
      line(x + w * 0.26, y, x + w * 0.4, y - h * 0.29, ink, 3)
      line(x + w * 0.4, y - h * 0.29, x + w * 0.63, y - h * 0.29, ink, 3)
      line(x + w * 0.63, y - h * 0.29, x + w * 0.76, y, ink, 3)
    }
    rect(x + w * 0.1, y + h * 0.25, w * 0.3, h * 0.55, paper)
    for (let i = 0; i < 4; i++) rect(x + w * (0.13 + i * 0.07), y + h * 0.32, 1, h * 0.24, ink)
    rect(x + w * 0.13, y + h * 0.62, w * 0.2, 1, oil)
    rect(x + w * 0.7, y + h * 0.54, w * 0.2, h * 0.21, ink)
    rect(x + w * 0.72, y + h * 0.57, w * 0.12, 1, mint)
  }
  function cabinet(c, g, rect, doors) {
    const { x, y, w, h } = rect
    const { rect: r, patch, line, halo, fade } = c
    const small = !doors
    r(x - 5, y + 9, w + 13, h, ink)
    r(x + 2, y + h, w, 8, oil)
    panel(c, x - 4, y, w + 8, h + 4, oil, ice, jade)
    panel(c, x, y, w, h, ink, jade, ink)
    const top = small ? h * 0.16 : doors[0].y - y - 2
    const roof = top * 0.26
    panel(c, x - 7, y - 5, w + 14, roof + 2, jade, mint, oil)
    r(x - 7, y - 6, w + 14, 2, ice)
    for (let i = 0; i < w; i += 7) r(x - 7 + i, y - 6 - c.rand(3), 10, 3, '#e7ecda')
    r(x + 3, y + roof - 3, w - 6, 2, g.manual ? '#566779' : '#ffeca0')
    panel(c, x + 2, y + roof, w - 4, top - roof - 1, '#0d384a', '#216366', ink)
    for (const col of [0, 1]) {
      const bx = x + (col ? w - 21 : 5)
      for (let i = 0; i < 3; i++)
        line(bx + i * 5, y + top * 0.75, bx + 4 + i * 5, y + top * 0.5, g.manual ? '#556779' : gold, 2)
    }
    if (!g.manual) halo(x + w * 0.45, y + top * 0.18, w * 0.49, '#ffb83134')
    for (let i = 0; i < 9; i++) {
      const row = Math.floor(i / 3)
      const a = doors?.[i] || {
        x: x + (i % 3) * (w / 3),
        y: y + top + (row * (h - top)) / 3,
        w: w / 3,
        h: (h - top) / 3,
      }
      const dx = a.x + 1,
        dy = a.y + 1,
        dw = a.w - 2,
        dh = a.h - 2
      if (doors && g.stage === 'open' && g.q.slot === i + 1) {
        panel(c, dx, dy, dw, dh, ink, oil, jade)
        fade(dx + 2, dy + 3, dw - 5, dh - 6, '#061123', '#825641')
        parcel(c, dx + dw * 0.16, dy + dh * 0.35, dw * 0.69, dh * 0.56, g.q)
        r(dx + dw * 0.07, dy + 1, dw * 0.85, 2, paper)
        halo(dx + dw * 0.53, dy + 1, dw * 0.48, '#ffad507d')
        const edge = dx + 1
        c.shape([edge, dy, edge + dw * 0.15, dy - dh * 0.1, edge + dw * 0.15, dy + dh * 1.1, edge, dy + dh], teal)
        line(edge + dw * 0.15, dy - dh * 0.1, edge + dw * 0.15, dy + dh * 1.1, mint, 2)
        continue
      }
      const light = row === 1 ? '#7dd0bc' : row === 2 ? '#90b4cc' : mint
      const mid = row === 1 ? '#278383' : row === 2 ? '#39647b' : '#349690'
      panel(c, dx, dy, dw, dh, mid, light, oil)
      patch(dx + 2, dy + 2, dw - 5, dh - 5, ['#0e384936', '#ffefbb22', '#112b4552'], (dw * dh) / 145)
      if (small) {
        panel(c, dx + dw * 0.28, dy + dh * 0.22, dw * 0.45, dh * 0.51, oil, ink, light)
        r(dx + dw * 0.83, dy + dh * 0.29, 2, dh * 0.46, ink)
        r(dx + dw * 0.83, dy + dh * 0.37, 2, 2, gold)
        continue
      }
      const hinge = dy + dh * 0.45
      for (const offset of [0.17, 0.75]) {
        const yy = dy + dh * offset
        panel(c, dx, yy, 3, Math.max(3, dh * 0.11), '#6c8d9d', ice, oil)
      }
      panel(c, dx + dw * 0.23, dy + dh * 0.19, dw * 0.47, dh * 0.56, '#14374b', oil, light)
      panel(c, dx + dw * 0.8, dy + dh * 0.23, dw * 0.108, dh * 0.48, ink, oil, light)
      panel(c, dx + dw * 0.84, hinge - 1, Math.max(2, dw * 0.066), dh * 0.19, '#c58547', paper, rust)
      r(dx + dw * 0.807, dy + dh * 0.3, dw * 0.067, 2, g.manual ? '#4b5261' : gold)
      for (let j = 0; j < 4; j++) r(dx + dw * (0.29 + j * 0.098), dy + dh * 0.84, dw * 0.062, 1, oil)
      if (!g.manual) halo(dx + dw * 0.846, dy + dh * 0.32, dw * 0.17, '#ffcf4466')
    }
    if (!small) {
      for (let i = 0; i < 2; i++) {
        const x1 = x - 4 + i * (w - 6)
        r(x1, y + h + 1, 12, 5, ink)
        r(x1, y + h + 1, 12, 2, jade)
      }
    }
  }
  function pavement(c, level, night) {
    const { w, h, rect, line, patch } = c
    c.fade(0, level, w, h - level, night ? '#28374a' : '#798896', '#142635')
    for (let y = level + 1, step = 3; y < h; y += step, step += 2) {
      line(0, y, w, y, '#17294a8c')
      line(0, y + 1, w, y + 1, '#d4e5e826')
      for (let x = c.rand(32); x < w; x += 55 + step * 6) line(x, y, x - 2, y + step, '#17244080')
    }
    patch(0, level, w, h - level, ['#dce9f029', '#a2bfde40', '#090f312f'], w * 0.7, 9)
    for (let x = 0; x < w; x += 18) rect(x, level - 1 - c.rand(3), 19, 4, c.pick([ice, '#b3cadd', '#e6ebdc']))
  }
  function bench(c, g) {
    const { rect, patch, line, fade } = c
    const { x, y, w, h } = g.box
    const top = y - Math.min(12, h * 0.08)
    panel(c, -2, top, c.w + 4, c.h - top + 1, '#674337', '#e9a56c', ink)
    for (let i = top + 2; i < c.h; i += 28) {
      rect(0, i, c.w, 25, c.pick(['#865131', '#915433', '#81482f']))
      rect(0, i, c.w, 1, '#e5a267')
      rect(0, i + 25, c.w, 2, '#492735')
      patch(0, i, c.w, 24, ['#48233055', '#ffce8039'], c.w * 0.26, 15)
      for (let j = 4; j < c.w; j += 111) c.ellipse(j, i + 3, 1, 1, ink)
    }
    fade(0, top, c.w, c.h - top, '#260b3501', '#230f376b')
    const bottom = y + h
    c.halo(x + w * 0.55, y + h * 0.5, w * 0.85, '#ffbf6344')
    rect(x + 1, y + 4, w + 4, h, '#25162b66')
    panel(c, x, y, w, h, wood, '#ffd68d', rust)
    if (g.q.checked === undefined) {
      const warm = g.q.kind === 'meal' && g.q.express
      const base = warm ? '#a83930' : '#bc7443'
      rect(x + 1, y + 1, w - 3, h - 4, base)
      patch(x + 2, y + 2, w - 5, h - 5, ['#ffc0823d', '#722b2944'], w * 0.8, 6, 2)
      rect(x + 1, y + h * 0.49, w - 3, h * 0.18, '#d48a4c')
      rect(x + 1, y + h * 0.58, w - 3, 2, '#64353a')
      const slip = { x: x + w * 0.08, y: y + h * 0.08, w: w * 0.29, h: h * 0.29 }
      rect(slip.x, slip.y, slip.w, slip.h, paper)
      for (let i = 2; i < slip.w * 0.5; i += 2)
        rect(slip.x + i, slip.y + 3, 1, slip.h * 0.56, c.pick([ink, oil, wood]))
      for (let i = 0; i < 3; i++)
        rect(slip.x + slip.w * 0.58, slip.y + 4 + i * slip.h * 0.2, slip.w * 0.31, 1, oil)
      for (let i = 0; i < 3; i++) {
        const a = x + w * (0.78 + 0.05 * i)
        const b = bottom - h * 0.17
        line(a, b, a, b - h * 0.09, ink, 2)
        c.shape([a - 3, b - h * 0.09, a, b - h * 0.14, a + 4, b - h * 0.09], ink)
      }
    } else {
      panel(c, x + 6, y + 6, w - 12, h - 12, '#683830', '#d49852', '#ffbf6f')
      fade(x + 8, y + 8, w - 17, h - 17, '#241830', '#724335')
      patch(x + 9, y + 9, w - 19, h - 19, ['#e5b76f2d', '#180b275a'], w * 0.4, 8)
      for (let i = x + 3; i < x + w - 4; i += 3) rect(i, y + 1, 1, 3, '#6a382b')
      for (const i of [0, 1]) {
        const edge = x + (i ? w - 5 : 5)
        const off = i ? 1 : -1
        c.shape(
          [edge, y + 5, edge + off * 12, y - 1, edge + off * 14, bottom - 8, edge, bottom - 5],
          i ? '#d99150' : wood
        )
        line(edge, y + 6, edge, bottom - 5, paper)
        line(edge + off * 12, y - 1, edge + off * 14, bottom - 8, rust, 2)
      }
      rect(x + 6, bottom - 6, w - 12, 3, '#edab60')
    }
  }
  function street(c, g) {
    const { s, night, box, stage, stub, doors } = g
    const { w, h, rect } = c
    const close = stage === 'bench'
    const ground = g.rider.y + g.rider.h
    const level = Math.round(ground - Math.min(g.rider.h * 0.25, h * 0.115))
    rect(0, 0, w, h, '#213854')
    const width = Math.max(w, level * 1.64)
    const high = Math.max(level + 3, Math.round(w * 0.43))
    CampPixel.district(c, s, Math.round((w - width) / 2), level - high + 3, width, high, !night)
    c.fade(0, 0, w, level, night ? '#050d3554' : '#304b7a21', '#14243f6a')
    pavement(c, level, night)
    const rail = level * 0.88
    for (let x = -3; x < w; x += 77) {
      panel(c, x, rail - 11, 6, level - rail + 18, '#465361', ice, ink)
      rect(x - 1, rail - 13, 8, 3, ice)
      rect(x, rail - 6, 5, 4, '#c64a2e')
    }
    panel(c, 0, rail - 3, w, 4, oil, ice, ink)
    if (close) {
      const height = Math.round((box.y - 15) * 0.78)
      const width = g.narrow ? Math.min(box.w * 0.27, height * 1.32) : Math.min(box.w * 0.68, height * 1.75)
      cabinet(c, g, { x: box.x + box.w * 0.04, y: box.y - 15 - height, w: width, h: height }, null)
      bench(c, g)
    } else cabinet(c, g, box, doors)
    if (!g.narrow) {
      rect(stub.x - 5, stub.y + 11, stub.w + 12, stub.h, ink)
      panel(c, stub.x - 5, stub.y + 2, stub.w + 10, stub.h + 5, '#583834', '#b77744', rust)
    }
  }
  function rider(c, elapsed, night) {
    const { ctx, rect, line, shape, ellipse, halo } = c
    ctx.clearRect(0, 0, c.w, c.h)
    const k = Math.min(c.w / 127, c.h / 98)
    c.placed(c.w * 0.5, c.h - 3, k, () => {
      ellipse(0, -3, 58, 4, '#09112d81')
      for (const x of [-41, 36]) {
        ellipse(x, -15, 13, 13, ink)
        ellipse(x, -15, 10, 10, oil)
        ellipse(x, -15, 7, 7, '#758293')
        ellipse(x, -15, 5, 5, ink)
        ellipse(x, -15, 2, 2, ice)
      }
      panel(c, -53, -57, 35, 33, '#ccb64c', paper, rust)
      panel(c, -56, -60, 40, 5, '#e88f35', paper, rust)
      panel(c, -49, -53, 27, 18, berry, gold, rust)
      for (let i = 0; i < 3; i++) line(-46 + i * 7, -40, -40 + i * 7, -49, paper, 3)
      rect(-52, -29, 47, 5, ink)
      panel(c, -54, -33, 40, 9, '#dc5937', '#fe9d54', rust)
      rect(-46, -32, 15, 1, paper)
      rect(-53, -27, 6, 2, paper)
      line(-27, -23, -12, -12, ink, 5)
      line(-12, -12, 19, -12, ink, 5)
      panel(c, -19, -33, 33, 6, oil, ice, ink)
      panel(c, -18, -27, 15, 13, teal, mint, oil)
      line(17, -14, 29, -41, ink, 8)
      line(18, -15, 29, -41, teal, 5)
      line(29, -38, 36, -15, ink, 6)
      line(29, -38, 36, -15, wood, 3)
      line(23, -25, 41, -25, ink, 5)
      line(23, -26, 41, -26, teal, 3)
      panel(c, 22, -45, 14, 10, teal, mint, oil)
      rect(35, -43, 3, 6, paper)
      if (night) halo(37, -41, 17, '#ffb74583')
      line(27, -43, 32, -53, ink, 2)
      ellipse(33, -54, 4, 2, ice)
      line(17, -44, 28, -44, ink, 3)
      for (const x of [-4, 8]) {
        line(x, -37, x - 1, -8, ink, 9)
        line(x - 1, -34, x + 1, -9, '#414362', 5)
        panel(c, x - 5, -10, 12, 7, oil, '#5d6171', ink)
      }
      const sway = elapsed ? Math.floor(Math.sin(elapsed / 390) * 1.3) : 0
      c.placed(0, -39 + sway, 1, () => {
        panel(c, -12, -25, 24, 30, ink, mint, ink)
        rect(-12, -25, 23, 25, jade)
        rect(-10, -25, 7, 24, teal)
        rect(-10, -17, 21, 3, gold)
        rect(-10, -14, 21, 1, paper)
        rect(-10, -4, 23, 3, oil)
        line(5, -23, 5, 1, ink)
        shape([-13, -25, -18, -21, -20, -8, -15, 1, -10, -2, -12, -13, -7, -19], ink)
        line(-11, -22, -16, -10, teal, 6)
        line(-16, -10, -12, -3, jade, 6)
        line(-14, -6, -12, -6, gold, 3)
        line(12, -23, 18, -12, ink, 7)
        line(12, -23, 18, -12, teal, 5)
        line(18, -13, 20, -6, ink, 6)
        line(18, -13, 20, -8, gold, 4)
        rect(-10, -32, 22, 9, ink)
        rect(-4, -42, 18, 13, '#ffc09a')
        rect(-6, -42, 5, 11, rust)
        rect(11, -36, 5, 3, '#e89c7b')
        rect(2, -37, 2, elapsed % 3200 > 3070 ? 1 : 3, ink)
        rect(10, -37, 2, elapsed % 3200 > 3070 ? 1 : 3, ink)
        rect(1, -39, 4, 1, ink)
        rect(9, -39, 4, 1, ink)
        rect(2, -33, 4, 1, berry)
        ellipse(1, -44, 14, 10, ink)
        ellipse(1, -45, 13, 9, '#ec8834')
        rect(-11, -47, 23, 6, '#f3ad43')
        rect(-14, -43, 32, 4, ink)
        rect(-13, -43, 30, 2, paper)
        rect(-8, -50, 7, 2, paper)
        rect(-12, -40, 7, 10, ink)
        rect(-11, -39, 3, 7, rust)
        panel(c, -11, -31, 25, 7, berry, '#fb7445', rust)
        line(-11, -28, -24, -24 + sway, berry, 4)
        if (elapsed) {
          const t = (elapsed % 1950) / 1950
          ctx.globalAlpha = (1 - t) * 0.68
          ellipse(16 + t * 14, -31 - 9 * t, 3 + Math.round(t * 4), 2 + Math.round(t * 3), ice)
          ctx.globalAlpha = 1
        }
      })
    })
  }
  globalThis.PickupArt = Object.freeze({ street, rider })
})()

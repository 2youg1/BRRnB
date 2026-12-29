;(() => {
  'use strict'
  const ink = '#091326',
    navy = '#18263b',
    steel = '#607488',
    tin = '#9faeb5',
    chrome = '#d8e1dd',
    snow = '#e7f3ff',
    paper = '#ffe9b9',
    light = '#fff8d6',
    gold = '#ffbc58',
    amber = '#db792a',
    red = '#cc4935',
    teal = '#74dad2'
  const salt = ['#06122735', '#06132847', '#bcdbff29', '#ffe5ad2c']
  const bevel = (p, x, y, w, h, color, depth = 2) => {
    p.rect(x - 1, y - 1, w + 2, h + depth + 2, ink)
    p.rect(x, y, w, h + depth, navy)
    p.rect(x, y, w, h, color)
    p.rect(x, y, w, 1, '#ffffea6b')
    p.rect(x, y + 1, 1, h - 2, '#ddf1ff42')
    p.rect(x + w - 2, y + 1, 2, h - 1, '#0c19357d')
    p.rect(x + 1, y + h - 1, w - 2, 1, '#050e2488')
  }
  const bolt = (p, x, y) => {
    p.rect(x - 1, y - 1, 3, 3, '#0a142dbd')
    p.rect(x - 1, y - 1, 2, 2, tin)
    p.dot(x, y, steel)
    p.dot(x - 1, y - 1, light)
  }
  const bench = (p, x, y, w, h) => {
    const { rect, patch, rand } = p
    rect(x, y, w, h, '#472638')
    for (let j = 0; j < h; j += 22) {
      rect(x, y + j + 1, w, 20, j % 3 ? '#8c5039' : '#a06043')
      rect(x, y + j + 1, w, 1, '#eea867')
      rect(x, y + j + 2, w, 2, '#ffbd7432')
      rect(x, y + j + 20, w, 2, '#361f2f9c')
      patch(x, y + j + 2, w, 18, ['#ffd99126', '#2c102753', '#4e293344', '#7c3f3336'], w * 0.48, rand(10) + 6)
      for (let i = x + 15; i < x + w; i += 128) bolt(p, i, y + j + 10)
    }
    p.fade(x, y, w, h, '#ffaf5033', '#15132370')
  }
  function snowcap(p, x, y, w) {
    for (let k = 0; k < w; k += 2) {
      const r = p.rand(4)
      p.rect(x + k, y - r - 1, 2, r + 4, '#8096ba')
      p.rect(x + k, y - r - 2, 2, r + 1, r === 2 ? '#c2d4f1' : snow)
      if (p.rand(7) === 1) p.rect(x + k, y, 1, 3 + p.rand(6), '#cddcfe')
    }
  }
  function lamp(p, x, y, r = 12) {
    const { rect, line, shape, ellipse, halo } = p
    line(x, 0, x, y, ink, 2)
    rect(x - 4, y - 13, 8, 7, ink)
    rect(x - 2, y - 12, 2, 6, '#736468')
    shape([x - r, y - 2, x - 5, y - 9, x + 5, y - 9, x + r, y - 2, x + r, y, x - r, y], ink)
    line(x - r + 1, y - 2, x - 5, y - 8, '#b2906d')
    rect(x - r + 1, y - 2, r * 2 - 2, 1, '#785340')
    shape([x - r, y, x + r, y, x + 5 * r, y + 98, x - 5 * r, y + 98], '#ffbf6810')
    ellipse(x, y + 1, r, 2, '#cb7134')
    halo(x, y + 12, r * 4.7, '#ffb4534f')
    halo(x, y + 2, r * 2.8, '#ff9b3d84')
    halo(x, y, r * 0.9, '#ffda6cbb')
    rect(x - r + 1, y, r * 2 - 2, 2, gold)
    rect(x - r + 3, y, r * 2 - 6, 1, '#fffde1')
  }
  function hazard(p, x, y, w, h) {
    p.rect(x, y, w, h, ink)
    p.clip([x, y, x + w, y, x + w, y + h, x, y + h], () => {
      for (let i = -h; i < w; i += 12) p.line(x + i, y + h, x + i + h, y, '#e9932e', 4)
    })
    p.patch(x, y, w, h, salt, (w * h) / 10)
  }
  function asphalt(p, floor, night) {
    const { w, h, rect, patch, line, rand } = p
    rect(0, floor, w, h - floor, night ? '#21314b' : '#44556c')
    p.fade(0, floor, w, h - floor, night ? '#42608c3b' : '#cbdff825', '#0e122995')
    for (let i = floor + 9; i < h;) {
      rect(0, i, w, 1, '#09152f99')
      rect(0, i + 1, w, 1, '#9ab5c826')
      i += Math.round((i - floor) * 0.44 + 11)
    }
    for (let j = -4; j <= 4; j++) {
      const a = w / 2 + (j - 0.5) * w * 0.147,
        b = w / 2 + (j - 0.5) * w * 0.31
      line(a, floor, b, h, '#08122f6f')
      line(a + 1, floor, b + 1, h, '#a7c1e23a')
    }
    for (const i of [0.11, 0.74, 0.89]) {
      const x = i * w
      for (let j = 0; j < 110; j++) {
        const y = floor + rand(h - floor),
          dx = rand(65) - 33
        rect(
          x + dx,
          y,
          2 + rand(14),
          1,
          p.pick(['#ffc55442', '#ffc86c22', '#ffce513c', '#fb956020', '#0e1d2d32'])
        )
      }
    }
    patch(0, floor, w, h - floor, salt, (w * (h - floor)) / 18, 6, 2)
    rect(0, floor, w, 3, '#111f3466')
    rect(0, floor + 4, w, 1, '#c2d1e345')
    line(0, h - 23, w, h - 23, '#f1b35487', 3, 15)
  }
  function rack(p, x, y, w, h) {
    const { rect, rand, patch } = p
    rect(x, y, w, h, ink)
    for (let row = y + h; row > y + 22; row -= 29) {
      rect(x, row - 25, w, 24, navy)
      for (let l = x + 2; l < x + w - 10;) {
        const dx = 10 + rand(16),
          dy = 13 + rand(10)
        bevel(
          p,
          l,
          row - dy - 3,
          dx,
          dy,
          p.pick(['#527788', '#ad7047', '#815044', '#907262', '#835340', '#945339']),
          1
        )
        rect(l + dx * 0.45, row - dy - 3, dx * 0.2, dy, '#fff1be40')
        rect(l + 2, row - 10, 6, 4, '#edd5a9')
        rect(l + 3, row - 9, 3, 1, '#76402f')
        l += dx + 2
      }
      rect(x, row - 1, w, 2, '#a06345')
      rect(x, row, w, 1, '#dc8651')
      patch(x, row - 25, w, 22, salt, w * 0.7)
    }
    for (let i = x; i < x + w; i += 82) {
      bevel(p, i, y, 6, h, steel)
      for (let v = y + 2; v < y + h; v += 6) rect(i + 2, v, 2, 2, ink)
    }
  }
  function cabin(p, m) {
    const { w, rect, patch, line } = p
    const { floor: y, portrait, front } = m
    const x = m.booth
    rect(x, 0, w - x, y, '#354149')
    for (let i = x; i < w; i += 7) {
      rect(i, 0, 2, y, '#121b2eb3')
      rect(i + 2, 0, 1, y, '#798694bf')
    }
    const bottom = front ? y - 16 : y - 4
    const wt = Math.min(w - x - 9, front ? 120 : 144)
    const height = front ? (portrait ? 100 : 92) : 55
    const top = bottom - height
    const left = x + 5
    if (wt < 24) return
    rect(left - 2, top - 4, wt + 5, height + 6, ink)
    rect(left, top, wt, height, '#583d3a')
    p.fade(left, top, wt, height, '#272638', '#ac6641')
    rack(p, left + 1, top + 7, wt - 1, height - 9)
    rect(left + 1, top + 4, wt, height - 8, '#41192e43')
    rect(left + 3, top + 3, wt - 6, 2, '#ffe8ab')
    rect(left + 3, top + 5, wt - 6, 1, '#ffb352')
    p.halo(left + wt * 0.5, top + 10, wt * 0.7, '#ff9c3c9e')
    for (let i = left; i < left + wt + 1; i += wt / 3) bevel(p, i, top - 2, 3, height + 2, '#54647c', 1)
    for (let i = 1; i < 4; i += 2)
      line(left + wt * 0.2 + i * 4, top + 6, left + i * 4, top + height * 0.53, '#e3ebff1e', 4)
    bevel(p, left - 4, bottom, wt + 11, 5, '#9f5f44')
    rect(x, y - 7, w - x, 9, '#1d2e42')
    if (front) {
      rect(x, y - 11, w - x, 3, '#bd7645')
      for (let i = x; i < w; i += 7) rect(i, y - 10, 2, 8, navy)
      if (top > 43) {
        const sign = portrait ? '货 运' : '上 南 泽 货 运'
        bevel(p, left + 4, top - 22, wt - 8, 17, '#923e2f')
        p.label(left + wt / 2, top - 13, sign, 12, paper)
      }
    }
    patch(x, 0, w - x, y, salt, ((w - x) * y) / 49, 2, 2)
  }
  function shed(p, m) {
    const { w, h, rect, line, patch, path, rand } = p
    const { s, zone, front, portrait, night, floor, booth } = m
    rect(0, 0, w, h, '#2b405f')
    const imageH = Math.max(floor + 5, booth * 0.49)
    const imageW = imageH * 2.04
    const off = front ? Math.min(8, imageH - floor) : -8
    CampPixel.district(p, { loc: zone }, (booth - imageW) / 2, off, imageW, imageH, !night)
    rect(0, 0, w, floor, night ? '#0815384d' : '#25385730')
    const rail = floor - 13
    rect(0, rail, w, 10, navy)
    rect(0, rail + 1, w, 2, '#94afc9')
    rect(0, rail + 4, w, 3, '#4b5b73')
    for (let i = 5; i < w; i += 26) bevel(p, i, rail - 2, 3, 14, steel)
    snowcap(p, 0, rail + 11, w)
    asphalt(p, floor, night)
    cabin(p, m)
    const beamHeight = front ? 22 : 16
    const cols = [Math.round(w * 0.055), booth - 7, w - 9]
    if (w - booth > 140) cols.push(booth + 134)
    for (const x of cols) {
      bevel(p, x - 7, 0, 13, floor + 2, '#374558')
      rect(x - 4, 0, 6, floor, navy)
      rect(x - 3, 0, 1, floor, '#5a6b7d')
      rect(x + 3, 0, 2, floor, '#687487')
      bevel(p, x - 9, floor - 13, 17, 14, '#424c5e')
      hazard(p, x - 7, floor - 42, 13, 31)
      for (let j = 6; j < floor - 40; j += 32) bolt(p, x + 2, j)
      bevel(p, x - 10, floor - 3, 21, 5, steel)
      rect(x - 8, floor + 5, 20, 3, '#06122866')
    }
    rect(0, 0, w, beamHeight + 8, ink)
    rect(0, 1, w, beamHeight, '#1d2a42')
    for (let x = 0; x < w; x += 41) {
      line(x, beamHeight, x + 22, 1, '#435166', 3)
      line(x + 22, 1, x + 41, beamHeight, '#37506b', 3)
      line(x + 1, beamHeight, x + 23, 1, '#152239')
    }
    rect(0, beamHeight, w, 6, '#2b3a4f')
    rect(0, beamHeight + 1, w, 1, '#7a8491')
    rect(0, beamHeight + 5, w, 1, '#945742')
    patch(0, 0, w, beamHeight + 5, salt, w * 0.7, 5)
    for (let x = 0; x < w; x += 84) {
      bevel(p, x, beamHeight - 5, 13, 12, '#41495a')
      bolt(p, x + 3, beamHeight - 2)
      bolt(p, x + 9, beamHeight + 4)
      if (x > 4)
        path([x - 72, beamHeight + 5, x - 55, beamHeight + 10, x - 23, beamHeight + 12, x, beamHeight + 5], ink)
    }
    if (front) {
      const x = Math.floor(booth * 0.66)
      for (const i of [-17, 17]) line(x + i, beamHeight, x + i, beamHeight + 12, ink, 2)
      bevel(p, x - 24, beamHeight + 11, 48, 22, '#274d5f')
      p.label(x, beamHeight + 22, 'B ' + String(zone + 1).padStart(2, '0'), 17, '#fbde96')
      bolt(p, x - 21, beamHeight + 15)
      bolt(p, x + 20, beamHeight + 29)
    }
    for (const i of [0.13, 0.47, 0.91]) {
      lamp(p, i * w, beamHeight + 16 + rand(7), portrait ? 8 : 12)
      if (front) p.halo(i * w, floor + 5, 86, '#ffb0512f')
    }
    if (front) {
      line(w * 0.16, floor + 4, -22, h - 20, '#f1aa4c81', 4)
      line(w * 0.68, floor + 4, w * 0.86, h - 30, '#f1aa4cac', 3)
      patch(0, floor, w, h - floor, salt, w * 1.4, 4)
    }
    p.fade(0, 0, w, h, '#0a143910', '#120e2750')
    p.fade(0, 0, w * 0.09, h, '#0a0d236c', '#17224100', false)
    p.fade(w * 0.91, 0, w * 0.09, h, '#17224100', '#0a0d236c', false)
    if (W.minute(s) < 475 || W.minute(s) > 1020)
      p.halo(w * 0.12, floor * 0.47, 95, night ? '#78a0f223' : '#ff97521a')
  }
  function air(p, m, t) {
    if (!m.wet) return
    const { w, rect, line } = p
    const { floor, booth, snowing } = m
    for (let i = 0; i < w * 0.19; i++) {
      const x = ((i * 97 + (t + i) * ((i % 2) + 1)) % (booth - 22)) + 11,
        y = (i * 71 + t * (1 + (i % 3)) * (snowing ? 1 : 4)) % floor
      if (y < 30) continue
      if (snowing) rect(x, y, (i % 2) + 1, (i % 2) + 1, '#c6e4ffb5')
      else line(x, y, x - 2, y + 5, '#a9cdf67c')
    }
  }
  function person(p, x, y, k, t, kind, talking) {
    const { rect, shape, line, ellipse, path } = p
    p.placed(x, y, k, () => {
      const arm = Math.floor(t / 7) % 3
      const glance = Math.floor(t / 32) % 2
      const vest = kind ? '#277278' : '#b7562b'
      const coat = kind ? '#2f5164' : '#3d4662'
      const trim = kind ? '#79beb1' : '#f9843d'
      const visor = kind ? '#72c4c2' : '#ffb338'
      ellipse(0, 2, 26, 4, '#09152889')
      shape([-22, 0, -22, -14, -17, -25, -9, -29, 11, -29, 18, -24, 22, -14, 23, 0], ink)
      shape([-20, -2, -20, -14, -16, -23, -9, -27, 12, -27, 16, -23, 20, -14, 21, -2], coat)
      shape([-17, -4, -15, -22, -10, -27, 10, -27, 16, -22, 16, -4], vest)
      for (const i of [-11, 10]) {
        rect(i, -24, 4, 18, trim)
        rect(i, -17, 4, 6, '#eeda9b')
        rect(i, -17, 4, 2, light)
      }
      rect(-1, -21, 2, 17, ink)
      rect(0, -19, 1, 13, tin)
      p.placed(-1, -29 + Number(t % 19 > 16), 1, () => {
        shape([-14, -14, -9, -19, 9, -19, 14, -13, 14, -1, 9, 6, 1, 8, -9, 6, -14, 0], ink)
        rect(-16, -7, 31, 7, ink)
        ellipse(-1, -5, 12, 11, '#ba6552')
        ellipse(-2, -6, 11, 10, '#f1a575')
        ellipse(-3, -7, 9, 9, '#ffd199')
        rect(-10, -10, 17, 5, '#ffd199')
        rect(9, -11, 4, 11, '#4c2930')
        rect(12, -5, 2, 4, '#dd8061')
        rect(-14, -5, 2, 4, '#dd8061')
        rect(-11, -3, 4, 2, '#ed845a')
        rect(3, -3, 4, 2, '#e3875e')
        for (const i of [-9, 2]) {
          rect(i - 1, -9, 5, 1, '#50252e')
          rect(i + glance, -6, 2, t % 41 === 7 ? 1 : 3, '#341d29')
        }
        rect(-5, -3, 2, 2, '#d67c5d')
        rect(-4, -1, 2, 1, '#b15c43')
        rect(-6, 1, 6, talking ? 2 : 1, '#8a4236')
        if (!kind) path([-8, 0, -5, -1, 0, 0, 1, 1], '#623634', 2)
        shape([-14, -7, -14, -14, -10, -20, -6, -23, 7, -23, 12, -19, 15, -12, 15, -7], ink)
        shape([-12, -11, -11, -16, -7, -20, -4, -21, 6, -21, 11, -18, 13, -11], '#ad5025')
        shape([-12, -12, -9, -18, -5, -20, 4, -20, 8, -17, 10, -12], visor)
        rect(-4, -21, 4, 10, trim)
        rect(-3, -20, 1, 8, light)
        rect(-9, -17, 3, 2, light)
        rect(-17, -12, 32, 4, ink)
        rect(-16, -12, 30, 2, visor)
        rect(-14, -12, 22, 1, '#ffe39d')
        rect(-13, -9, 22, 1, '#734637')
        rect(-14, 4, 26, 5, ink)
        rect(-13, 4, 24, 3, kind ? '#bf4638' : '#2e6874')
        rect(-12, 5, 21, 1, kind ? '#f67e44' : '#51a1ac')
      })
      bevel(p, -5, -14, 14, 14, '#864d34', 1)
      rect(-4, -13, 12, 12, paper)
      for (let j = -10; j < 0; j += 3) rect(-3, j, 7, 1, '#a78672')
      rect(-1, -15, 6, 3, tin)
      for (const i of [-15, 12]) {
        const yy = i < 0 ? -6 - arm : -5
        line(i < 0 ? -19 : 18, -13, i, yy, ink, 9)
        line(i < 0 ? -19 : 18, -13, i, yy, coat, 6)
        ellipse(i, yy, 5, 4, ink)
        ellipse(i - 1, yy - 1, 4, 3, '#c77845')
        rect(i - 3, yy - 3, 5, 1, '#f3b474')
        rect(i - 3, yy, 4, 1, '#8d493a')
      }
      line(-13, -7 - arm, -8, -14 + arm, '#522533', 2)
      line(-13, -8 - arm, -8, -14 + arm, gold)
    })
  }
  function cat(p, x, y, k, t, touched) {
    const { ellipse, rect, shape, path } = p
    p.placed(x, y, k, () => {
      const tail = Math.floor(t / 3) % 8
      const a = tail < 4 ? tail : 7 - tail
      const points = [7, -4, 14, -5, 17, -8, 18 + a, -11 - a, 16 + a, -13 - a]
      path(points, ink, 6)
      path(points, '#df873f', 3)
      rect(15 + a, -15 - a, 3, 3, paper)
      ellipse(0, -7, 11, 8, ink)
      ellipse(0, -7, 10, 7, '#c36d37')
      ellipse(2, -5, 8, 4, paper)
      rect(3, -8, 2, 4, '#994132')
      rect(6, -7, 2, 3, '#994132')
      p.placed(-5, -11 - (touched ? 2 : 0), 1, () => {
        shape([-8, 2, -8, -10, -3, -6, 3, -6, 8, -10, 8, 2, 5, 6, -5, 6], ink)
        shape([-7, 2, -7, -8, -3, -5, 3, -5, 7, -8, 7, 2, 4, 5, -4, 5], '#f49946')
        rect(-2, -5, 1, 3, '#aa5033')
        rect(1, -5, 1, 3, '#aa5033')
        ellipse(-1, 2, 6, 2, light)
        rect(-2, 1, 2, 1, '#a54935')
        for (const i of [-5, 2]) rect(i, -1, 2, touched || t % 33 === 9 ? 1 : 2, ink)
      })
      rect(-7, -2, 4, 2, snow)
      rect(-2, -2, 4, 2, paper)
    })
  }
  function thermos(p, x, y, k) {
    p.placed(x, y, k, () => {
      p.ellipse(0, 1, 13, 3, '#0c162a80')
      bevel(p, 5, -20, 7, 13, steel)
      p.rect(6, -18, 4, 8, ink)
      bevel(p, -7, -24, 14, 24, '#147476')
      p.rect(-5, -22, 2, 20, '#77c5aa')
      p.rect(-7, -4, 13, 2, tin)
      p.rect(-5, -18, 10, 11, '#f3d0a1')
      p.label(0, -12, '水', 10, '#653237')
      bevel(p, -6, -28, 12, 4, chrome, 1)
      p.rect(-5, -27, 8, 2, steel)
      bevel(p, -14, -9, 9, 9, '#d77337', 1)
      p.rect(-13, -8, 7, 1, light)
    })
  }
  function wheel(p, x, y, w, h) {
    const { ellipse, rect } = p
    ellipse(x + 4, y, w + 2, h + 1, ink)
    ellipse(x, y, w + 1, h + 1, '#060e1a')
    ellipse(x, y, w, h, '#172133')
    ellipse(x - 1, y, w - 1, h - 2, '#263445')
    ellipse(x - 1, y, w - 2, h - 4, ink)
    ellipse(x - 1, y, w - 3, h - 5, steel)
    ellipse(x - 1, y, w - 4, h - 6, chrome)
    ellipse(x - 1, y, w - 5, h - 7, '#788791')
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18
      rect(x + Math.cos(a) * (w - 1), y + Math.sin(a) * (h - 1), 1, 1, '#536070')
      if (i % 6 === 0) rect(x - 2 + Math.cos(a) * (w - 6), y - 1 + Math.sin(a) * (h - 8), 2, 2, ink)
    }
    ellipse(x - 1, y, 3, 4, navy)
    rect(x - 3, y - 3, 4, 3, tin)
    rect(x - 3, y - 3, 3, 1, light)
  }
  function side(p, m) {
    const { paint: v } = m
    const { rect, shape, line, patch, ellipse } = p
    const { x: rx, y: ry, h: height, w: width } = m.door
    const bottom = ry + height
    const long = v.type === 'long',
      cold = v.type === 'insulated',
      ev = v.drive === 'electric'
    const cab = '#' + v.cab,
      stripe = '#' + v.stripe,
      box = '#' + v.box
    const sideX = 76,
      top = ry + 14,
      leftBottom = bottom - 25
    ellipse(rx * 0.66, bottom + 23, rx * 0.66, 11, '#08122658')
    shape(
      [
        7,
        leftBottom + 12,
        rx - 7,
        bottom + 26,
        rx + width + 14,
        bottom + 25,
        rx + width - 74,
        bottom + 13,
        rx * 0.65,
        bottom,
        33,
        leftBottom + 6,
      ],
      '#061127a6'
    )
    shape(
      [
        13,
        leftBottom - 18,
        rx + width + 6,
        bottom - 7,
        rx + width + 5,
        bottom + 19,
        rx - 8,
        bottom + 20,
        11,
        leftBottom + 7,
      ],
      ink
    )
    line(sideX, leftBottom + 5, rx, bottom + 6, steel, 3)
    line(sideX, leftBottom + 10, rx, bottom + 12, navy, 4)
    line(80, leftBottom + 6, rx - 53, bottom - 4, '#c2ced4')
    if (ev) {
      bevel(p, 78, leftBottom - 3, rx - 119, 15, steel)
      for (let x = 81; x < rx - 44; x += 4) rect(x, leftBottom, 2, 8, navy)
    } else {
      bevel(p, 78, leftBottom - 4, 37, 16, '#515f69')
      rect(81, leftBottom, 31, 2, '#778892')
      line(120, leftBottom + 5, rx - 54, bottom + 2, tin, 3)
    }
    wheel(p, rx - 28, bottom + 8, 13, 16)
    bevel(p, rx + width - 25, bottom + 6, 19, 22, navy)
    for (let i = 0; i < 4; i++) rect(rx + width - 22 + i * 4, bottom + 12, 2, 15, ink)
    const cy = leftBottom - 66
    shape(
      [5, leftBottom + 5, 4, cy + 34, 10, cy + 31, 19, cy + 5, 26, cy, 64, cy, 72, cy + 5, 75, leftBottom + 10],
      ink
    )
    shape(
      [
        6,
        leftBottom + 2,
        6,
        cy + 35,
        12,
        cy + 32,
        21,
        cy + 6,
        27,
        cy + 2,
        63,
        cy + 2,
        70,
        cy + 6,
        72,
        leftBottom + 8,
      ],
      cab
    )
    shape([9, cy + 37, 25, cy + 6, 66, cy + 6, 68, cy + 37], ink)
    shape([14, cy + 30, 23, cy + 8, 29, cy + 8, 23, cy + 32], steel)
    shape([26, cy + 32, 32, cy + 8, 63, cy + 8, 65, cy + 34], navy)
    shape([28, cy + 32, 35, cy + 9, 61, cy + 9, 58, cy + 22, 41, cy + 26], '#315475')
    rect(54, cy + 17, 7, 16, '#0d1d2f')
    rect(53, cy + 16, 8, 6, '#192c41')
    rect(54, cy + 16, 5, 1, steel)
    line(37, cy + 33, 31, cy + 24, ink, 2)
    line(28, cy + 28, 35, cy + 22, tin)
    shape([39, cy + 8, 50, cy + 8, 33, cy + 32, 28, cy + 32], '#8dccf534')
    line(56, cy + 9, 40, cy + 32, '#b8deff27', 2)
    line(30, cy + 5, 62, cy + 5, paper)
    line(14, cy + 37, 65, cy + 39, chrome)
    line(7, cy + 44, 71, cy + 48, stripe, 5)
    line(8, cy + 47, 70, cy + 51, '#6131387e')
    line(66, cy + 7, 69, leftBottom + 4, '#1a263b72')
    line(25, cy + 38, 24, leftBottom - 10, '#21324c7d')
    rect(54, cy + 40, 10, 3, ink)
    rect(55, cy + 40, 7, 1, tin)
    rect(6, cy + 34, 7, 17, '#263247bf')
    for (let i = 0; i < 4; i++) rect(6, cy + 36 + i * 4, 6, 1, tin)
    bevel(p, 5, cy + 53, 13, 8, paper, 1)
    rect(7, cy + 54, 9, 3, light)
    rect(5, cy + 51, 12, 2, amber)
    bevel(p, 3, cy + 62, 19, 7, steel, 1)
    line(20, cy + 32, 17, cy + 20, ink, 2)
    bevel(p, 13, cy + 17, 7, 14, navy)
    rect(14, cy + 18, 2, 9, steel)
    bevel(p, 31, cy - 3, 14, 4, amber, 1)
    if (long) {
      shape([17, cy, 29, top + 7, 51, top + 1, 71, top, 71, cy], ink)
      shape([21, cy - 1, 31, top + 9, 51, top + 4, 69, top + 2, 69, cy - 1], cab)
      line(36, cy - 7, 61, cy - 8, stripe, 3)
      line(30, top + 10, 52, top + 4, paper)
    }
    if (cold) {
      bevel(p, 57, top + 2, 20, 24, chrome)
      for (let j = 0; j < 6; j++) rect(60, top + 5 + 3 * j, 13, 2, '#324861')
      rect(60, top + 22, 6, 2, teal)
      rect(67, top + 22, 4, 2, red)
    }
    ellipse(43, leftBottom + 4, 18, 16, ink)
    wheel(p, 41, leftBottom + 5, 12, 14)
    p.halo(7, cy + 57, 23, '#ffde7e63')
    patch(24, cy + 39, 43, 12, salt, 17)
    shape([sideX - 2, top, rx + 1, ry - 3, rx + 1, bottom + 2, sideX - 2, leftBottom + 1], ink)
    shape([sideX, top + 1, rx, ry, rx, bottom, sideX, leftBottom - 2], box)
    const yAt = (t, f) => top + f * (leftBottom - top) + t * (-14 + 39 * f)
    const sideLine = (f, color, n) => line(sideX + 2, yAt(0, f), rx - 2, yAt(1, f), color, n)
    sideLine(0.04, steel, 4)
    sideLine(0.03, light, 1)
    sideLine(0.095, '#74482b55', 2)
    if (v.style % 3 === 0) sideLine(0.14, stripe, 5)
    sideLine(0.69, stripe, v.style % 4 === 1 ? 8 : 5)
    if (v.style % 3 === 1) sideLine(0.61, stripe, 2)
    if (v.style % 4 === 2) sideLine(0.76, stripe, 2)
    for (let i = sideX + 5; i < rx - 7; i += 17) {
      const f = (i - sideX) / (rx - sideX),
        u = yAt(f, 0.07),
        b = yAt(f, 0.94)
      line(i, u, i, b, '#151e3557')
      line(i + 1, u, i + 1, b, '#ffeacc5e')
      for (let j = 0; j < 3; j++) bolt(p, i, yAt(f, [0.11, 0.56, 0.89][j]))
    }
    Motorpool.paintEmblem(p.ctx, v, sideX + (rx - sideX) * 0.54, yAt(0.54, 0.39), 2)
    patch(sideX + 2, top + 7, rx - sideX - 5, leftBottom - top - 10, salt, 90, 2, 3)
    sideLine(0.94, steel, 7)
    sideLine(0.945, chrome, 3)
    for (let i = 0; i < 7; i++)
      line(
        sideX + 4 + (i * (rx - sideX)) / 7,
        yAt(i / 7, 0.945),
        sideX + 9 + (i * (rx - sideX)) / 7,
        yAt((i + 0.38) / 7, 0.945),
        red,
        3
      )
    bevel(p, sideX - 1, top + 1, 4, leftBottom - top, steel)
    rect(sideX, top + 3, 1, leftBottom - top - 4, chrome)
    shape([sideX, top + 3, rx, ry, rx, bottom, sideX, leftBottom], '#0d21433c')
    for (const u of [sideX + 5, rx - 9]) {
      const f = (u - sideX) / (rx - sideX)
      bevel(p, u, yAt(f, 0.875), 5, 3, amber, 1)
    }
    bevel(p, rx - 5, ry - 3, width + 10, height + 9, '#627486')
    rect(rx, ry, width, height, ink)
    rect(rx + 4, ry + 4, width - 8, height - 8, '#17263b')
    bevel(p, rx - 7, bottom + 6, width + 14, 9, '#54647a', 1)
    bevel(p, rx - 3, bottom + 16, width + 7, 5, steel, 1)
    for (let i = 0; i < width - 5; i += 17) rect(rx + i, bottom + 17, 8, 2, red)
    for (const u of [rx - 5, rx + width]) {
      rect(u, ry, 4, height + 3, steel)
      rect(u, ry + 3, 1, height - 5, chrome)
      for (const j of [7, 21, height - 30, height - 6]) bolt(p, u + 2, ry + j)
      bevel(p, u - 1, ry - 2, 6, 4, red, 1)
      bevel(p, u - 1, bottom - 23, 7, 18, ink, 1)
      for (let i = 0; i < 3; i++) {
        rect(u, bottom - 22 + i * 5, 5, 4, [amber, red, chrome][i])
        rect(u, bottom - 22 + i * 5, 3, 1, light)
      }
    }
    const center = rx + width / 2
    bevel(p, center - 19, ry - 4, 38, 4, red, 1)
    for (let i = 0; i < 8; i++) rect(center - 15 + 4 * i, ry - 3, 2, 2, '#ff8766')
    const electric = m.paint.drive === 'electric'
    bevel(p, center - 21, bottom + 5, 42, 11, electric ? '#aeecba' : '#224574', 1)
    p.label(center, bottom + 11, m.plate, 10, electric ? ink : snow)
    for (const i of [rx + 8, rx + width - 20]) bevel(p, i, bottom + 7, 13, 4, red, 1)
    rect(rx + 5, bottom + 2, width - 9, 2, ink)
    if (m.snowing) snowcap(p, rx - 4, ry - 3, width + 8)
    p.halo(rx + width - 2, bottom - 14, 17, '#fd623930')
  }
  function shutter(p, m, lift) {
    const { door: r, paint: v } = m
    const { x, y, w, h } = r,
      { rect } = p
    const u = Math.round(lift * (h - 14))
    const a = y - u
    p.clip([x, y, x + w, y, x + w, y + h, x, y + h], () => {
      rect(x, a, w, h, '#' + v.box)
      for (let i = 0; i < h - 8; i += 15) {
        rect(x, a + i, w, 1, '#16223179')
        rect(x, a + i + 1, w, 1, '#ffebc984')
      }
      rect(x, a + h - 25, w, 5, '#' + v.stripe)
      Motorpool.paintEmblem(p.ctx, v, x + w / 2, a + h * 0.34, 2)
      for (const i of [x + 4, x + w - 9]) {
        bevel(p, i, a, 5, h - 3, steel, 1)
        rect(i + 1, a + 1, 2, h - 6, chrome)
        for (let j = a + 7; j < a + h - 4; j += 21) bolt(p, i + 2, j)
      }
      for (let i = 0; i < 62; i++)
        rect(
          x + 13 + ((i * 89) % (w - 24)),
          a + ((i * i * 77) % h),
          1,
          1 + (i % 3),
          i % 2 ? '#fff9e04b' : '#44281729'
        )
      rect(x, a, w, 3, '#1a203988')
      rect(x + 9, a, 5, h - 3, '#08132728')
      rect(x + w - 17, a, 8, h - 3, '#08132728')
      rect(x, a + h - 5, w, 5, steel)
      rect(x, a + h - 4, w, 1, chrome)
      bevel(p, x + w / 2 - 20, a + h - 21, 40, 17, navy, 1)
      bevel(p, x + w / 2 - 16, a + h - 18, 32, 6, gold, 1)
      rect(x + w / 2 - 12, a + h - 12, 24, 6, ink)
      for (const k of [x + w / 2 - 16, x + w / 2 + 15]) bolt(p, k, a + h - 16)
    })
    if (lift > 0.72) {
      p.path([x + 1, y + 14, x + 9, y + 40, x + 9, y + 50], chrome, 2)
      p.path([x + w - 2, y + 14, x + w - 9, y + 40, x + w - 9, y + 50], chrome, 2)
    }
  }
  function latch(p, m, f) {
    const { x, y, w, h } = m.door
    const a = x + w * 0.5,
      b = y + h - 33
    const u = a - 20 + 30 * f
    bevel(p, a - 38, b - 7, 75, 15, navy, 1)
    p.rect(a - 36, b - 5, 68, 10, ink)
    bevel(p, u - 10, b - 3, 35, 6, chrome, 1)
    bevel(p, a + 24, b - 7, 7, 15, steel, 1)
    p.rect(a + 25, b - 5, 2, 10, chrome)
    for (const j of [a - 34, a + 34]) for (const k of [b - 4, b + 4]) bolt(p, j, k)
    bevel(p, u - 1, b - 7, 12, 14, red, 1)
    p.rect(u + 1, b - 6, 3, 11, '#ff9870')
    if (f < 0.8) p.path([a + 14, b - 3, a + 17, b, a + 14, b + 3], paper, 2)
  }
  globalThis.DockYard = Object.freeze({
    latch,
    ink,
    navy,
    steel,
    tin,
    chrome,
    snow,
    paper,
    light,
    gold,
    amber,
    red,
    teal,
    salt,
    bevel,
    bolt,
    bench,
    hazard,
    shed,
    air,
    person,
    cat,
    thermos,
    side,
    shutter,
  })
})()

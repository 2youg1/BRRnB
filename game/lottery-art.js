;(() => {
  'use strict'
  const ink = '#201c2c',
    night = '#101524',
    brass = '#c58248',
    glint = '#ffde95',
    ivory = '#ffefc8',
    red = '#ac382b',
    jade = '#237470'
  const { min, max, floor, round, sin, cos, PI } = Math
  const scuff = ['#ffcf7850', '#2c1c3044', '#ffd78f26', '#180e192b']
  function band(p, x, y, w, h, colors) {
    const d = h / colors.length
    colors.forEach((c, i) => p.rect(x, y + floor(i * d), w, Math.ceil(d), c))
  }
  function pin(p, x, y) {
    p.ellipse(x, y + 1, 2, 2, '#431e1e')
    p.ellipse(x, y, 2, 2, brass)
    p.rect(x - 1, y - 2, 3, 1, glint)
    p.line(x - 1, y + 1, x + 1, y - 1, '#684647')
  }
  function frame(p, x, y, w, h, metal = false) {
    const { rect, fade } = p
    rect(x - 2, y - 2, w + 4, h + 5, ink)
    fade(x, y, w, h, metal ? '#978777' : '#c76d3a', metal ? '#59414a' : '#5f3024')
    rect(x, y, w, 1, metal ? '#fff5cf' : '#ffb164')
    rect(x + 2, y + 2, w - 4, h - 4, metal ? '#c4b58f' : '#81382b')
    rect(x + 4, y + 4, w - 8, h - 8, '#311f28')
  }
  function paper(p, x, y, w, h, tone = ivory) {
    const { rect, patch } = p
    rect(x + 2, y + 4, w, h, '#150f2599')
    rect(x - 1, y - 1, w + 2, h + 3, '#60362b')
    rect(x, y + 2, w, h, '#a88961')
    rect(x, y, w, h, tone)
    rect(x, y, w, 1, '#ffffec')
    patch(x + 1, y + 1, w - 2, h - 2, ['#82532e14', '#fffcde80', '#dc81422c'], (w * h) / 36, 2)
  }
  function shelf(p, x, y, w, h) {
    const { rect, fade, patch, rand, pick } = p
    fade(x, y, w, h, '#1f1725', '#7a3630')
    for (let i = 0; i < 3; i++) {
      const line = y + h - i * 39
      for (let k = x + 3; k < x + w - 11;) {
        const width = 6 + rand(11),
          height = 19 + rand(16)
        const c = pick(['#8a4541', '#6e6567', '#c69761', '#425860', '#a05432', '#c3733f', '#395760'])
        rect(k, line - height, width, height, ink)
        rect(k + 1, line - height + 1, width - 2, height - 2, c)
        rect(k + 1, line - height + 1, 2, height - 2, '#ffd88b4d')
        rect(k + 2, line - height + 4, width - 4, 7, '#ffdd9e8c')
        rect(k + 2, line - height + 7, width - 4, 1, '#331e29b8')
        rect(k + 2, line - 6, width - 4, 1, '#ffda92')
        k += width
      }
      band(p, x, line, w, 6, ['#d18149', '#71332a', '#281c29'])
      patch(x, line, w, 6, scuff, w / 4, 4)
    }
  }
  function lantern(p, x, y, off) {
    const { ellipse, rect, halo, line } = p
    line(x, -2, x, y, ink, 2)
    rect(x - 5, y - 4, 11, 5, brass)
    rect(x - 4, y - 3, 7, 1, glint)
    for (let i = -3; i <= 3; i += 3) {
      line(x + i, y + 30, x + i, y + 41 + Math.abs(i), '#752227', 2)
      line(x + i, y + 32, x + i, y + 41, brass)
    }
    ellipse(x, y + 13, 14, 15, '#471a24')
    ellipse(x, y + 12, 13, 14, off ? '#7b2524' : '#ed4d19')
    ellipse(x, y + 12, 10, 14, off ? '#953829' : '#ff8324')
    for (const d of [9, 4]) {
      for (let i = -13; i <= 13; i++) {
        const dx = round(d * Math.sqrt(1 - (i * i) / 196))
        rect(x - dx, y + 12 + i, 1, 1, '#882528')
        rect(x + dx, y + 12 + i, 1, 1, '#882528')
      }
    }
    rect(x - 7, y - 2, 15, 2, ink)
    rect(x - 6, y + 26, 13, 3, ink)
    rect(x - 5, y + 26, 11, 1, glint)
    if (!off) {
      halo(x, y + 12, 58, '#ff882560')
      halo(x, y + 12, 14, '#ffe464cb')
      rect(x - 2, y, 3, 22, '#fff0ae87')
    }
  }
  function street(p, s, d) {
    const { w, h, rect, fade, line, patch, halo, rand } = p
    const { base, cx, compact } = d
    const day = W.minute(s) >= 420 && W.minute(s) < 1020
    const stop = cx - (compact ? 68 : 106)
    const stop2 = cx + (compact ? 68 : 106)
    const awning = compact ? 14 : 28
    fade(0, 0, w, h, day ? '#6697bd' : '#222a4f', '#b2bfe4')
    const art = CampPixel.image(4)
    if (art.naturalWidth) {
      const sw = floor(art.naturalWidth / 2),
        sh = floor(art.naturalHeight / 2)
      const target = max(base * 2.05, w * 0.66)
      const dy = min(floor(sh * 0.86), round((base * sw) / target))
      const sy = max(0, floor(sh * 0.67 - dy * 0.78))
      const src = round(sw * min(1, w / target))
      p.ctx.drawImage(art, 0, sy, src, dy, 0, 0, min(w, target), base)
      if (target < w) p.ctx.drawImage(art, sw * 0.5, sy, sw * 0.5, dy, floor(target), 0, w - target, base)
    }
    fade(0, 0, w, base, day ? '#90cfff4f' : '#11154425', day ? '#fff3d63b' : '#17203546')
    const face = round(min(w, max(base * 2.05, w * 0.66)) * 0.161)
    const radius = round(max(base * 2.05, w * 0.66) * 0.029)
    const height = min(404, round((base * 836) / max(base * 2.05, w * 0.66)))
    const top = max(0, floor(470 * 0.67 - height * 0.78))
    const cy = round(((186 - top) * base) / height)
    if (art.naturalWidth && face + radius < stop && cy > radius) clock(p, face, cy, s.t, radius)
    for (let i = 0; i < w; i += 45) {
      const t = round(sin(i * 0.012) * 9)
      line(i, 40 + t, i + 45, 40 + round(sin((i + 45) * 0.012) * 9), '#1e1835', 2)
      rect(i, 40 + t, 3, 5, ink)
      rect(i, 44 + t, 3, 3, glint)
      halo(i, 46 + t, 8, '#ffb15194')
    }
    for (let x = 24; x < w; x += 126) {
      rect(x, 0, 5, base, ink)
      rect(x + 1, 0, 3, base, '#674c4b')
      rect(x, 0, 1, base, '#c98150')
      rect(x + 5, 0, 3, base, '#1b192b5e')
      rect(x - 1, base - 32, 7, 32, ink)
      rect(x, base - 30, 5, 29, '#5c4a4b')
      pin(p, x + 2, base - 24)
    }
    band(p, 0, base - 17, w, 17, ['#372430', '#ad613d', '#4d2330', '#2e1b28'])
    patch(0, base - 19, w, 3, ['#dfeef9', '#adbcd6', '#fffdec'], w / 1.4, 5, 2)
    frost(p, 0, base - 22, max(stop - 19, 1), round(w / 10))
    rect(stop - 20, 0, stop2 - stop + 40, base, '#49242b')
    for (let x = stop - 19; x < stop2 + 19; x += 12) {
      rect(x, 0, 10, base, '#84382d')
      rect(x, 0, 1, base, '#d0613f')
    }
    frame(p, stop - 7, 22, stop2 - stop + 14, base - 24)
    shelf(p, stop, base - 147, stop2 - stop, 138)
    fade(stop, 22, stop2 - stop, base - 27, '#20132170', '#ff892815')
    halo(cx, base - 85, 118, '#ff9c393d')
    for (const x of [stop - 7, stop2 + 6]) {
      rect(x - 3, 0, 7, base, ink)
      rect(x - 1, 0, 4, base, '#c7743e')
      rect(x, 0, 3, base, '#77332a')
    }
    band(p, 0, 0, w, awning, ['#151524', '#6e2b2e', '#bd4932', '#e36d39', '#924033', '#24172b'])
    for (let i = 0; i < w; i += 24) {
      rect(i, 4, 20, awning - 8, i % 48 ? '#bb452f' : '#d39c63')
      rect(i, awning - 5, 22, 2, i % 48 ? '#ef7853' : '#ffe0ac')
    }
    patch(0, 0, w, awning, scuff, w, 3)
    lantern(p, stop - 17, compact ? 57 : 49, d.closed)
    if (stop2 + 20 < w - 20) lantern(p, stop2 + 17, compact ? 60 : 49, d.closed)
    if (!day) {
      fade(0, 0, w, base, '#191a4d55', '#12144919')
      halo(stop2 + 18, 72, 92, '#ff882a47')
      halo(stop - 16, 66, 80, '#ff9a2a4b')
    }
    if (d.closed) {
      for (let y = 28; y < base; y += 9) {
        band(p, stop, y, stop2 - stop, 9, ['#2f3547', '#606880', '#535467', '#353342'])
        patch(stop + 2, y, stop2 - stop - 4, 7, scuff, 18, 6)
      }
    }
    for (let i = 0; i < 32; i++) {
      const x = rand(w)
      rect(x, base - 7, 1 + rand(3), 1, '#fff9c263')
    }
  }
  function wood(p, y) {
    const { rect, fade, w, h, patch, rand, ellipse } = p
    fade(0, y, w, h - y, '#b86436', '#401f29')
    for (let j = y; j < h; j += 34) {
      rect(0, j, w, 1, '#391a23')
      rect(0, j + 1, w, 1, '#f79b6078')
      rect(0, j + 2, w, 31, j % 3 ? '#ff8a2d0b' : '#48182719')
      const x = rand(w)
      rect(x, j, 1, 34, '#3316299c')
      rect(x + 1, j, 1, 34, '#ef944959')
      for (let i = 0; i < 5; i++) {
        const a = rand(w),
          b = j + rand(20) + 6
        ellipse(a, b, 10 + rand(31), 1 + rand(2), '#35122225')
        ellipse(a, b, 8 + rand(17), 1, '#ffdf6910')
      }
      patch(0, j + 1, w, 32, ['#ffc97c29', '#521f1d44', '#3a162447', '#ff9d4623'], w / 2.6, 21)
    }
    patch(0, y, w, h - y, scuff, (w * (h - y)) / 84, 3)
    band(p, 0, y, w, 7, ['#281426', '#f1933d', '#ffcc83', '#8c4224', '#451b22', '#241423'])
    fade(0, y, w, 12, '#180d2545', '#180d2500')
    fade(0, y, w * 0.21, h - y, '#0f12205e', '#11132900', false)
    fade(w * 0.74, y, w * 0.26, h - y, '#11132900', '#0e132160', false)
    fade(0, h - 43, w, 43, '#10082100', '#180d2050')
    for (const a of [0.08, 0.88]) {
      const b = round(a * w)
      for (let i = 0; i < 11; i++) {
        p.line(b - 11 + rand(6), y + 21 + i * 2, b + rand(51), y + 21 + i * 2, '#ffba5b17')
      }
    }
    band(p, 0, h - 8, w, 8, ['#e29e4e', '#8e502c', '#341122', '#22162b'])
  }
  function clerk(p, x, y, k, pose, beat, look = 0) {
    const { rect, ellipse, line, path, shape, placed } = p
    const skin = '#f5ba83',
      shadow = '#bd7053',
      edge = '#3e2030',
      hair = '#302134'
    placed(x, y, k, () => {
      const nod = pose === 'pay' || pose === 'claim' ? 2 : 0
      const blink = beat % 53 === 7 || (beat + 1) % 53 === 7
      const breathe = round(sin(beat * 0.15))
      shape([-57, 1, -55, -18, -46, -33, -24, -43, 24, -43, 46, -33, 55, -18, 57, 1], ink)
      shape([-54, 0, -52, -18, -43, -32, -23, -40, 23, -40, 43, -31, 52, -16, 54, 0], '#164552')
      shape([-50, -4, -50, -18, -40, -31, -19, -38, 13, -32, 3, -6], '#337d76')
      for (let i = -43; i < 46; i += 11) {
        line(i, -24, i + 9, -12, '#193946')
        line(i, -13, i + 9, -25, '#55a087')
      }
      rect(-5, -21, 12, 22, '#112e36')
      rect(-2, -20, 2, 19, '#4c8382')
      for (let i = 0; i < 3; i++) rect(2, -18 + i * 7, 3, 3, brass)
      placed(0, nod + breathe, 1, () => {
        ellipse(22, -85, 14, 14, ink)
        ellipse(23, -86, 11, 11, hair)
        ellipse(24, -91, 7, 4, '#63404b')
        path([14, -91, 23, -98, 30, -98], '#93615a', 2)
        ellipse(0, -67, 35, 30, ink)
        ellipse(-1, -68, 32, 28, hair)
        ellipse(-4, -72, 28, 21, '#563645')
        path([-28, -72, -19, -86, -8, -90, 6, -91], '#805261', 4)
        path([-29, -72, -23, -80, -13, -88, 3, -91], '#d89373', 1)
        path([-25, -75, -18, -83, -7, -86], '#c29c8a', 2)
        path([7, -90, 18, -85, 28, -75], '#6e4151', 3)
        for (const a of [-1, 1]) {
          ellipse(a * 30, -56, 6, 8, ink)
          ellipse(a * 30, -56, 4, 6, shadow)
          rect(a * 32 - 1, -57, 2, 5, skin)
          rect(a * 31 - 1, -50, 2, 5, glint)
          ellipse(a * 31, -44, 2, 3, '#82e2b2')
        }
        ellipse(0, -58, 30, 28, edge)
        ellipse(0, -58, 28, 26, shadow)
        ellipse(-2, -59, 26, 24, skin)
        ellipse(-4, -62, 22, 19, '#ffce94')
        shape(
          [
            -31, -72, -19, -83, 0, -86, 19, -84, 30, -72, 30, -59, 22, -66, 14, -76, 6, -71, -6, -68, -18, -67,
            -27, -61, -30, -55,
          ],
          hair
        )
        path([-26, -71, -13, -73, 1, -78, 10, -84], '#8b5760', 2)
        path([-25, -67, -12, -70, -3, -73], '#bf9790', 2)
        rect(20, -79, 9, 4, red)
        rect(22, -80, 5, 5, '#ef5736')
        rect(23, -78, 2, 2, glint)
        rect(-2, -53, 4, 3, '#b96851')
        rect(-1, -54, 3, 2, '#ffe7af')
        for (const i of [-1, 1]) {
          const ex = i * 14
          rect(ex - 5, -67 + Number(pose === 'miss') * i * 2, 10, 2, '#713636')
          rect(ex - 11, -63, 22, 13, edge)
          rect(ex - 9, -65, 17, 17, edge)
          rect(ex - 9, -62, 18, 11, '#e3a971')
          rect(ex - 8, -63, 16, 11, '#ffe0ae')
          rect(ex + look - 3, blink ? -56 : -60, 5, blink ? 2 : 7, ink)
          if (!blink) rect(ex + look - 2, -60, 2, 2, ivory)
          line(ex - 9, -56, ex - 4, -62, '#fff8dc', 2)
          rect(ex - 5, -50, 11, 1, brass)
          rect(ex - 4, -48, 10, 2, '#eb8467')
          rect(ex - 2, -47, 1, 2, '#c96c4f')
          rect(ex + 2, -47, 1, 2, '#c96c4f')
        }
        rect(-5, -61, 9, 3, ink)
        rect(-29, -61, 6, 3, edge)
        rect(23, -61, 6, 3, edge)
        if (pose === 'miss') path([-5, -41, -2, -43, 4, -43, 6, -42], edge, 2)
        else if (pose === 'say' && beat % 6 < 3) ellipse(0, -43, 5, 3, edge)
        else {
          path([-7, -45, -4, -42, 3, -42, 7, -45], edge, 2)
          rect(-2, -43, 5, 1, ivory)
        }
        shape([-28, -41, -13, -34, 2, -32, 25, -39, 31, -30, 17, -21, -11, -20, -28, -26, -32, -34], ink)
        shape([-27, -38, -10, -31, 4, -29, 25, -36, 26, -29, 14, -23, -8, -22, -26, -27, -29, -33], '#b63128')
        path([-27, -35, -15, -29, -2, -27, 12, -28, 24, -33], '#fa7a3c', 3)
        path([-18, -32, -14, -26, -9, -25], '#ffab54', 2)
        shape([4, -26, 20, -29, 32, -9, 22, -5, 12, -13], '#942530')
        line(11, -25, 26, -10, '#e9542e', 4)
        for (let i = 0; i < 4; i++) line(20 + i * 3, -8 - i, 22 + i * 3, -4 - i, glint)
      })
      for (const i of [-1, 1]) {
        const a = i * 36
        const lift = i === 1 && (pose === 'say' || pose === 'claim' || pose === 'miss') ? 7 + breathe * 2 : 0
        ellipse(a, -6, 18, 11, ink)
        ellipse(a, -6, 15, 9, '#1a5557')
        rect(a - 12, -13, 24, 13, '#619988')
        rect(a - 12, -12, 24, 2, '#c1c479')
        ellipse(a, -5 - lift, 13, 8, ink)
        ellipse(a, -5 - lift, 11, 6, shadow)
        ellipse(a - 2, -7 - lift, 9, 5, skin)
        rect(a - 6, -11 - lift, 8, 2, '#ffe4ae')
        for (let b = -5; b < 8; b += 5) rect(a + b, -6 - lift, 1, 5, shadow)
        if (lift) {
          line(a - 12, -6 - lift, a + 20, -35 - lift, ink, 4)
          line(a - 12, -6 - lift, a + 20, -35 - lift, '#f59a31', 2)
          line(a - 15, -4 - lift, a - 11, -7 - lift, ivory, 2)
        }
      }
    })
  }
  function mug(p, x, y, k) {
    const { rect, ellipse, placed } = p
    placed(x, y, k, () => {
      ellipse(3, 1, 21, 4, '#19142496')
      ellipse(14, -14, 8, 9, ink)
      ellipse(14, -14, 7, 7, ivory)
      ellipse(14, -14, 4, 5, '#492736')
      rect(-14, -29, 29, 29, ink)
      rect(-12, -26, 25, 24, '#bfb598')
      rect(-10, -27, 20, 23, ivory)
      ellipse(0, -27, 15, 4, ink)
      ellipse(0, -27, 13, 3, '#81848b')
      ellipse(0, -26, 11, 2, '#5a3124')
      rect(-12, -24, 25, 2, '#a52c28')
      rect(-10, -6, 21, 1, '#c0442e')
      ellipse(0, -14, 5, 5, red)
      rect(-1, -17, 3, 6, glint)
      rect(-3, -15, 7, 2, glint)
      rect(-9, -20, 2, 10, '#fff')
    })
  }
  function sparrow(p, x, y, k, beat, nibbling) {
    const { placed, ellipse, line, rect, shape } = p
    const head = nibbling ? 5 + round(4 * sin(beat * 0.9)) : 0
    placed(x, y, k, () => {
      ellipse(0, 1, 18, 3, '#130f2387')
      for (const i of [-4, 4]) {
        line(i, -8, i - 3, 0, '#752426', 2)
        rect(i - 6, -1, 7, 2, '#e7873a')
      }
      shape([6, -18, 25, -15, 20, -10, 6, -8], ink)
      line(10, -14, 20, -13, '#995142', 2)
      ellipse(0, -13, 15, 11, ink)
      ellipse(0, -14, 13, 10, '#d69755')
      ellipse(-3, -11, 9, 6, '#ffe3a6')
      ellipse(6, -15, 7, 5, '#783e39')
      line(3, -16, 10, -14, '#f3be75', 2)
      ellipse(-7 - head / 2, -22 + head, 10, 10, ink)
      ellipse(-7 - head / 2, -22 + head, 8, 8, '#9b5540')
      ellipse(-6 - head / 2, -20 + head, 7, 5, '#ffdda4')
      rect(-13 - head / 2, -24 + head, 10, 4, ink)
      rect(-11 - head / 2, -24 + head, 2, 2, '#fff')
      shape([-15 - head / 2, -23 + head, -21 - head / 2, -20 + head, -15 - head / 2, -19 + head], '#f29436')
      rect(-5 - head / 2, -20 + head, 3, 3, '#452536')
    })
  }
  function lamp(p, x, y, k, on) {
    const { placed, ellipse, line, rect, shape, halo } = p
    placed(x, y, k, () => {
      ellipse(0, 0, 42, 8, '#241828a6')
      ellipse(0, -4, 33, 8, night)
      ellipse(0, -6, 32, 6, '#ad713f')
      ellipse(0, -8, 29, 5, glint)
      ellipse(0, -9, 27, 5, '#204c42')
      rect(-6, -67, 12, 56, night)
      rect(-4, -67, 8, 57, brass)
      rect(-3, -67, 2, 57, glint)
      rect(-9, -27, 18, 11, '#573439')
      rect(-8, -25, 16, 5, brass)
      rect(-8, -25, 12, 2, '#ffe7a3')
      line(32, -57, 32, -29, brass)
      ellipse(32, -28, 2, 3, glint)
      for (const i of [-38, 38]) {
        line(0, -41, i, -57, ink, 4)
        line(0, -42, i, -58, brass, 2)
      }
      ellipse(0, -65, 42, 15, ink)
      ellipse(0, -65, 40, 14, '#175453')
      ellipse(-3, -69, 35, 10, '#348e72')
      rect(-40, -67, 81, 12, '#185250')
      rect(-38, -67, 77, 6, '#2f8d70')
      rect(-33, -72, 47, 2, '#7bc694')
      rect(-32, -69, 4, 9, '#b4daad')
      rect(-42, -58, 85, 5, night)
      rect(-40, -57, 81, 3, brass)
      rect(-39, -56, 79, 1, glint)
      rect(-33, -53, 66, 3, on ? '#fffddc' : '#ccb07b')
      if (on) {
        shape([-32, -51, 32, -51, 96, 30, -79, 30], '#fff3762c')
        halo(2, -49, 73, '#ffd55f7a')
        halo(0, -50, 31, '#ffff9fe5')
      }
    })
  }
  function print(p, x, y, w, h, price, light = false) {
    const { rect, ellipse, line, clip } = p
    const blue = price === 20,
      dark = light ? '#326164' : blue ? '#194558' : '#7f2a29'
    const mid = light ? '#79b75f' : blue ? '#408789' : '#c9592a'
    const pale = light ? '#f7f786' : blue ? '#9ad6bf' : '#ffb55c'
    const snow = '#fff0b8'
    clip([x, y, x + w, y, x + w, y + h, x, y + h], () => {
      rect(x, y, w, h, pale)
      ellipse(x + w * 0.81, y + h * 0.33, h * 0.26, h * 0.26, snow)
      for (let i = 0; i < w; i += 7) {
        const dy = ((i * i + 3 * i + 7) % 13) + h * 0.15
        rect(x + i, y + h - dy, 6, dy, mid)
        rect(x + i + 2, y + h - dy + 1, 2, 2, snow)
        rect(x + i + 1, y + h - dy - 2, 3, 2, mid)
      }
      const bottom = round(y + h * 0.78)
      if (blue) {
        for (const a of [x + w * 0.21, x + w * 0.66]) {
          rect(a - 2, y + 2, 4, h, dark)
          rect(a - 4, y + 7, 8, 2, dark)
          for (let i = -3; i <= 3; i++) line(a, y + 6, a + i * 9, bottom, dark)
          rect(a - 4, y + 2, 8, 1, snow)
        }
        rect(x, bottom - 3, w, 3, dark)
      } else {
        const cx = x + round(w * 0.18)
        rect(cx - 24, y + 11, 48, h, dark)
        ellipse(cx, y + 12, 14, 10, dark)
        rect(cx - 1, y, 2, 6, dark)
        ellipse(cx, y + 12, 8, 8, snow)
        line(cx, y + 6, cx, y + 12, dark)
        line(cx, y + 12, cx + 4, y + 14, dark)
        for (let i = -4; i <= 4; i++) rect(cx + i * 5 - 1, y + 23, 3, h, snow)
        const tx = cx + 26
        rect(tx, y + 11, w * 0.53, 10, dark)
        rect(tx + 2, y + 9, w * 0.49, 4, dark)
        rect(tx + w * 0.51, y + 14, 8, 7, dark)
        rect(tx, y + 18, w * 0.53, 1, pale)
        for (let i = 1; i < w * 0.51; i += 8) rect(tx + i, y + 12, 6, 4, snow)
        rect(tx, y + 22, w, 2, dark)
        for (let i = 5; i < w * 0.65; i += 18) rect(tx + i, y + 22, 3, h, dark)
      }
      rect(x, bottom + 2, w, h, dark)
      for (let i = 0; i < w; i += 8) rect(x + i, bottom + 3 + (i % 5), 2 + (i % 4), 1, mid)
      if (light) {
        for (let i = 0; i < w; i += 15) {
          line(x + i, y + h, x + i + 19, y, snow)
          line(x + i + 3, y + h, x + i + 22, y, snow)
        }
      }
    })
  }
  function machine(p, x, y, selected, closed) {
    const { rect, fade, ellipse, line, patch, shape } = p
    const w = 310,
      h = 210
    ellipse(x + 154, y + h, 166, 11, '#110b1f84')
    rect(x - 3, y - 1, w + 6, h + 3, ink)
    rect(x, y - 6, w, h + 8, ink)
    shape([x - 1, y - 2, x + 8, y - 10, x + w - 8, y - 10, x + w + 2, y - 2], ink)
    shape([x + 1, y - 2, x + 9, y - 8, x + w - 10, y - 8, x + w - 1, y - 2], '#ff9d57')
    fade(x, y, w, h, '#e76135', '#692132')
    rect(x, y, 2, h, '#ffad5e')
    rect(x + w - 4, y, 4, h, '#511928')
    rect(x + 2, y + 2, w - 6, 2, '#ff9e58')
    patch(x + 1, y + 2, w - 4, h - 5, scuff, 790, 3)
    band(p, x + 2, y + h - 8, w - 6, 9, ['#eda750', '#b37643', '#662933', '#2c1c2c'])
    for (const a of [x + 8, x + w - 10]) {
      pin(p, a, y + 8)
      pin(p, a, y + h - 14)
    }
    for (const a of [x + 15, x + w - 76]) {
      for (let i = 0; i < 4; i++) {
        rect(a, y + 7 + i * 4, 59, 2, '#661a27')
        rect(a, y + 8 + i * 4, 59, 1, '#f57a45')
      }
    }
    rect(x + 87, y + 3, 136, 24, '#66212b')
    rect(x + 88, y + 4, 134, 21, '#ffe39b')
    rect(x + 89, y + 5, 132, 19, '#83232a')
    for (let i = 0; i < 2; i++) {
      const a = x + 8 + i * 149,
        b = y + 30,
        c = i ? jade : red
      frame(p, a, b, 143, 93, true)
      paper(p, a + 6, b + 6, 131, 79, i ? '#eef1d3' : ivory)
      rect(a + 7, b + 7, 129, 19, c)
      print(p, a + 7, b + 26, 129, 32, i ? 20 : 10)
      for (let j = 0; j < 6; j++) {
        rect(a + 8, b + 87 + (j % 2), 126, 1, '#966345')
        line(a + 8 + j * 21, b + 81, a + 8 + j * 21, b + 86, '#976349')
      }
      for (let j = 0; j < 3; j++) {
        const u = a + 2 + j * 47,
          z = 3 * i + j === selected
        rect(u, b + 101, 44, 28, ink)
        rect(u + 2, b + 99, 40, 25, '#441828')
        band(p, u + 3, b + 99 + (z ? 3 : 0), 38, 25, ['#f8be6d', '#be7944', '#733436'])
        rect(u + 4, b + 98 + (z ? 3 : 0), 36, 21, z ? '#ffd374' : '#dcba8f')
        rect(u + 4, b + 98 + (z ? 3 : 0), 36, 2, '#ffedc1')
        rect(u + 5, b + 102 + (z ? 3 : 0), 2, 14, '#f7d9a3')
        rect(u + 6, b + 120 + (z ? 3 : 0), 32, 1, '#7d4035')
        rect(u + 14, b + 125, 14, 2, z ? '#a8ffd0' : '#49212e')
      }
    }
    frame(p, x + 16, y + 164, 174, 31, true)
    rect(x + 20, y + 168, 166, 22, '#15232a')
    rect(x + 25, y + 183, 156, 4, night)
    rect(x + 26, y + 188, 154, 1, brass)
    rect(x + 197, y + 164, 96, 31, ink)
    band(p, x + 199, y + 166, 92, 27, ['#bf823f', '#755154', '#412335'])
    rect(x + 201, y + 167, 88, 21, '#263740')
    for (let i = 0; i < 4; i++) rect(x + 205 + i * 5, y + 171, 3, 12, selected >= 0 ? '#8ff2ac' : '#6e6862')
    if (closed) rect(x, y, w, h, '#111d3d72')
  }
  function tool(p, x, y, id, k = 1) {
    const { placed, ellipse, line, rect, path } = p
    placed(x, y, k, () => {
      if (id === 'coin') {
        ellipse(1, 4, 18, 16, '#19152571')
        ellipse(0, 1, 17, 16, night)
        ellipse(0, 2, 15, 14, '#7089a1')
        for (let i = -12; i <= 12; i += 3) rect(i, 12 - (i * i) / 32, 1, 4, '#37485b')
        ellipse(0, -1, 16, 15, '#fff5d3')
        ellipse(0, -1, 14, 13, '#7089a1')
        ellipse(0, 0, 13, 12, '#d3d8cc')
        for (let j = 0; j < 16; j++) rect(11 * cos((j * PI) / 8), 10 * sin((j * PI) / 8), 1, 1, '#596583')
        path([-3, -4, 0, -7, 0, 6, -4, 6, 4, 6], '#606e84', 2)
        line(1, -6, 1, 4, '#fff5d8')
      } else if (id === 'key') {
        for (let i = 0; i < 2; i++) {
          const c = i ? '#ffc970' : ink,
            t = i ? 0 : 3
          line(-19, 8 + t, 15, -7 + t, c, 7)
          for (let j = 0; j < 3; j++) line(-20 + j * 5, 8 - j * 2 + t, -17 + j * 5, 14 - j * 2 + t, c, 4)
          ellipse(18, -8 + t, 11, 10, c)
        }
        ellipse(18, -8, 7, 6, '#a15330')
        ellipse(19, -8, 5, 5, ink)
        line(-21, 7, 11, -7, '#fff9b9', 2)
        line(-20, 10, 10, -4, '#b35b25', 2)
        line(17, -17, 23, -16, '#fff6b6', 2)
        rect(23, -15, 3, 2, '#fff6b6')
      } else {
        line(-23, 16, 25, -11, ink, 7)
        line(-23, 15, 25, -12, '#e2a04e', 6)
        line(-22, 14, 23, -12, '#ffdf8b', 2)
        line(-19, 16, 25, -10, '#97242d', 2)
        line(20, -9, 26, -12, '#c44736', 5)
        line(17, -8, 20, -10, '#c5c5bb', 5)
        line(-27, 18, -24, 16, ink, 2)
      }
    })
  }
  function note(p, x, y, ten = true, k = 1) {
    const c = ten ? '#345874' : '#814c41',
      bg = ten ? '#b5d2ca' : '#ebc297'
    p.placed(x, y, k, () => {
      paper(p, -35, -18, 70, 36, bg)
      p.rect(-33, -16, 66, 32, c)
      p.rect(-32, -15, 64, 30, bg)
      for (let i = 0; i < 25; i++) p.line(-30 + i * 2, 14, -20 + i * 2, -15, c)
      p.ellipse(0, 0, 18, 13, c)
      p.ellipse(0, 0, 16, 11, bg)
      p.label(0, 1, ten ? '10' : '20', 14, c)
      for (const a of [-26, 26]) {
        p.ellipse(a, 0, 5, 10, bg)
        p.ellipse(a, 1, 3, 5, c)
      }
    })
  }
  function phone(p, x, y, on, k = 1) {
    p.placed(x, y, k, () => {
      p.rect(-20, -32, 44, 70, '#1c0f2485')
      p.rect(-21, -36, 42, 71, night)
      p.rect(-19, -35, 38, 68, '#675260')
      p.rect(-18, -34, 35, 66, ink)
      p.rect(-16, -28, 32, 51, on ? '#ffedba' : '#161a26')
      p.rect(-6, -32, 9, 1, '#928578')
      p.rect(-3, 27, 7, 2, '#928578')
      if (on) {
        p.rect(-16, -28, 32, 10, jade)
        p.rect(-11, -24, 14, 2, ivory)
        for (let i = 0; i < 11; i++)
          for (let j = 0; j < 11; j++)
            if ((i * i + j * j * i + i * j + 3 * i) % 13 < 6) p.rect(i * 2 - 11, j * 2 - 12, 2, 2, night)
        p.rect(-12, 14, 24, 4, jade)
      }
    })
  }
  function pad(p, x, y, width, height) {
    const { rect, fade, line, patch } = p
    rect(x - 3, y - 3, width + 6, height + 9, '#24132590')
    rect(x - 2, y - 2, width + 4, height + 6, '#1a1826')
    fade(x, y, width, height, '#326466', '#163240')
    for (let i = 0; i < height; i += 4) line(x, y + i, x + width, y + i, '#8cb0881d')
    patch(x, y, width, height, ['#c9b48320', '#100f231f'], (width * height) / 35, 3)
    for (const z of [y + 3, y + height - 4]) line(x + 3, z, x + width - 4, z, '#d6bc6d', 1, 3)
    for (const z of [x + 3, x + width - 4]) line(z, y + 3, z, y + height - 4, '#d6bc6d', 1, 3)
  }
  function barcode(p, x, y, width, h, number) {
    for (let i = 0; i < width - 3; i += 4) {
      const a = (number + i * i + 3 * i) % 7
      p.rect(x + i, y, 1 + (a % 3), h, ink)
      if (a === 3) p.rect(x + i + 2, y, 1, h, ink)
    }
  }
  function foil(p, x, y, w, h, mask, lit) {
    const { rect, patch, ctx } = p
    const cw = w / 3
    for (let c = 0; c < 3; c++) {
      const a = x + c * cw
      const gradient = ctx.createLinearGradient(a, y, a + cw, y + h * 0.5)
      const colors = lit
        ? ['#678b9b', '#a8e3cb', '#e9ffc9', '#86bbbc', '#aacfb2']
        : ['#7f8e9e', '#bbcccf', '#f5ece0', '#8d9fae', '#c4c9c9']
      colors.forEach((color, i) => gradient.addColorStop(i / 4, color))
      for (let j = 0; j < 18; j++) {
        const row = mask[c * 18 + j]
        for (let i = 0; i < 32; i++) {
          if (row & (1 << i)) continue
          const u = round(a + 2 + (i * (cw - 4)) / 32),
            v = round(y + (j * h) / 18)
          rect(u, v, round(a + 2 + ((i + 1) * (cw - 4)) / 32) - u, round(y + ((j + 1) * h) / 18) - v, gradient)
          const z = (i * i + j * 61 + 3 * i * j) % 29
          if (z < 18) rect(u, v, 1 + (z % 2), 1, z % 3 ? '#1125413b' : '#fffce698')
          if (j > 0 && mask[c * 18 + j - 1] & (1 << i)) rect(u, v, 3, 1, '#596272')
          if (j < 17 && mask[c * 18 + j + 1] & (1 << i)) {
            rect(u, v + 2, 2, 1, '#f7f2d9')
            rect(u + 1, v + 4, 2, 1, '#5a6974')
          }
        }
      }
      patch(
        a + 3,
        y + h + 2,
        cw - 6,
        2,
        ['#63758490', '#ccd6d2c4'],
        mask.slice(c * 18, c * 18 + 18).filter(Boolean).length * 2,
        3
      )
    }
  }
  function journal(p, x, y, w, h) {
    const { rect, line, patch } = p
    rect(x + 3, y + 6, w, h, '#1a1028bc')
    rect(x - 1, y - 1, w + 2, h + 3, night)
    rect(x, y, w, h, '#863932')
    rect(x + 2, y + 2, w - 4, h - 4, '#d7a967')
    rect(x + 3, y + 3, w - 6, h - 6, '#752c2a')
    patch(x + 3, y + 3, w - 6, h - 6, scuff, (w * h) / 62)
    rect(x + 6, y, w * 0.1, h, '#461b27')
    for (let i = 0; i < 4; i++) {
      const b = y + round(((i + 0.6) * h) / 4.2)
      line(x - 3, b, x + 8, b, night, 4)
      line(x - 3, b - 1, x + 7, b - 1, glint)
    }
  }
  function hands(p, x, y, k, open) {
    p.placed(x, y, k, () => {
      const { rect, ellipse, shape, line, path } = p
      shape([3, 9, 11, -6, 26, -14, 56, -6, 68, 14, 68, 58, 19, 58, 15, 26], ink)
      shape([6, 9, 13, -4, 26, -11, 55, -3, 64, 14, 63, 37, 22, 34, 18, 24], '#c87e54')
      for (let i = 3; i >= 0; i--) {
        const a = 15 + i * 9,
          b = -8 + Math.abs(i - 1) * 4
        ellipse(a, b, 9, 13, ink)
        ellipse(a, b, 7, 11, '#cc8156')
        ellipse(a - 1, b - 3, 6, 8, '#ffbd7e')
      }
      ellipse(16, 7, 15, 12, ink)
      ellipse(16, 7, 13, 10, '#dfa06a')
      ellipse(14, 4, 11, 7, '#ffc290')
      rect(5, 1, 9, 6, '#ffe1af')
      if (open) line(20, 13, 30, 10, '#96422f', 2)
      rect(20, 29, 47, 15, night)
      rect(22, 31, 43, 12, '#535f72')
      for (let i = 23; i < 63; i += 5) rect(i, 31, 2, 11, '#2a384b')
      const hem = max(94, round((p.h - y) / k) + 4)
      const drift = round((hem - 92) * 0.36)
      shape([16, 42, 69, 42, 95, 90, drift + 105, hem, drift + 9, hem, 20, 87], night)
      shape([19, 44, 67, 44, 92, 91, drift + 102, hem, drift + 12, hem, 23, 86], '#384557')
      shape([63, 45, 90, 92, drift + 100, hem, drift + 67, hem, 76, 99], '#273449')
      path([32, 59, 38, 77, 53, 86, 40, 85, 49, 113], '#526177', 3)
      line(51, 103, drift + 34, hem, '#465268', 3)
      rect(23, 45, 43, 2, '#6f7786')
    })
  }
  function stamp(p, x, y, k = 1) {
    p.placed(x, y, k, () => {
      p.ellipse(0, 3, 19, 5, '#1b0f21ac')
      p.rect(-16, -9, 32, 11, ink)
      band(p, -15, -8, 30, 7, ['#e48442', '#a52b26', '#79242a'])
      p.rect(-14, -3, 28, 1, glint)
      p.rect(-7, -22, 14, 13, ink)
      p.rect(-5, -20, 10, 11, '#863325')
      p.rect(-4, -20, 3, 11, '#e36d34')
      p.ellipse(0, -24, 11, 9, ink)
      p.ellipse(0, -25, 10, 7, '#bc3c22')
      p.ellipse(-2, -27, 7, 4, '#e8581e')
      p.rect(-6, -30, 6, 2, '#ffb570')
    })
  }
  function crumbs(p, x, y, seed, amount = 21) {
    for (let i = 1; i <= amount; i++) {
      const a = x + ((i * i * 29 + seed * i) % 77) - 38,
        b = y + ((i * seed * 13) % 17) - 8
      p.rect(a, b + 1, (i % 3) + 1, 1, '#321f357c')
      p.rect(a, b, (i % 3) + 1, 1, ['#e9d7b8', '#848b93', '#adb9b3'][i % 3])
    }
  }
  function cashBundle(p, x, y, paid) {
    const color = paid >= 100 ? '#af4640' : paid >= 50 ? '#39675a' : paid === 10 ? '#42617c' : '#67476b'
    const tone = paid >= 100 ? '#fdbe99' : paid >= 50 ? '#afd29e' : paid === 10 ? '#cbdab7' : '#e6b99b'
    for (let i = 0; i < min(4, Math.ceil(paid / 100)); i++) {
      const u = x + i * 4,
        v = y - i * 3
      paper(p, u - 30, v - 15, 60, 30, tone)
      p.rect(u - 28, v - 13, 56, 26, color)
      p.rect(u - 27, v - 12, 54, 24, tone)
      for (let i = -14; i < 14; i++) p.line(u + i * 1.6 - 4, v + 11, u + i * 1.6 + 4, v - 12, color)
      p.ellipse(u, v, 15, 10, color)
      p.ellipse(u, v, 14, 9, tone)
      p.label(u, v + 1, String(min(paid, 100)), 13, color)
    }
  }
  function clip(p, x, y) {
    p.rect(x - 9, y - 4, 18, 11, ink)
    band(p, x - 8, y - 3, 16, 9, ['#f1d482', '#945334', '#642534'])
    p.rect(x - 5, y - 6, 10, 3, ink)
    p.rect(x - 3, y - 7, 6, 2, '#c7ada0')
  }
  function frost(p, x, y, w, n) {
    for (let i = 0; i < n; i++) {
      const a = x + ((i * i * 131 + 3 * i) % w)
      const b = y + ((i * 7) % 5)
      p.rect(a, b, 3 + (i % 6), 1, '#d1e9ff98')
      p.rect(a, b - 1, 2, 2, '#f4f6fec7')
      p.line(a, b, a + 3, b - 6 - (i % 9), '#f2f8ff4e')
      if (i % 2 === 0) p.line(a + 2, b - 5, a - 4, b - 9, '#d0d4ff6b')
    }
  }
  function clock(p, x, y, t, r = 13) {
    p.ellipse(x, y, r + 2, r + 2, ink)
    p.ellipse(x, y, r + 1, r + 1, brass)
    p.ellipse(x, y, r, r, ivory)
    for (let i = 0; i < 12; i++) {
      const a = (PI * i) / 6
      p.rect(x + sin(a) * (r - 2), y - cos(a) * (r - 2), i % 3 ? 1 : 2, 1, ink)
    }
    const angle = (PI * 2 * (t % 3600)) / 3600,
      hour = (PI * 2 * (t % 43200)) / 43200
    p.line(x, y, x + sin(hour) * (r - 6), y - cos(hour) * (r - 6), ink, 2)
    p.line(x, y, x + sin(angle) * (r - 3), y - cos(angle) * (r - 3), ink)
    p.ellipse(x, y, 1, 1, red)
  }

  globalThis.LotteryArt = Object.freeze({
    stamp,
    crumbs,
    cashBundle,
    clip,
    paper,
    pin,
    frame,
    band,
    street,
    wood,
    clerk,
    mug,
    sparrow,
    lamp,
    print,
    machine,
    tool,
    note,
    phone,
    pad,
    barcode,
    foil,
    journal,
    hands,
  })
})()

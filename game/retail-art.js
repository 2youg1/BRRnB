;(() => {
  'use strict'
  const ink = '#101528',
    night = '#1b2135',
    wine = '#512634',
    wood = '#793c31',
    rust = '#bb5837',
    copper = '#dc8550',
    honey = '#ffbd68',
    paper = '#fff1c9',
    white = '#fffce8',
    jade = '#358489',
    mint = '#9ee9cc',
    steel = '#526076',
    ice = '#c2dce3',
    lead = '#2f3f52'
  const col = [
    '#d05a34',
    '#edaa4e',
    '#9bb65d',
    '#448982',
    '#358eb6',
    '#c95e60',
    '#e7d6a4',
    '#f6b35a',
    '#73adb1',
    '#9b5653',
    '#7f8cb9',
    '#ecc8ab',
  ]
  const by = (i) => col[Math.abs(i) % col.length]
  function paint(root, s, mode, street) {
    const c = root.querySelector('.rt-art'),
      p = s.retailShift
    const px = Math.max(1, Math.round(Math.min(root.offsetWidth / 550, root.offsetHeight / 340)))
    const w = (c.width = Math.round(root.offsetWidth / px)),
      h = (c.height = Math.round(root.offsetHeight / px))
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    const style = p.store === 'depot' ? 2 : p.store === 'mart' ? 1 : 0
    const trim = [jade, '#38639b', '#ae4938'][style]
    const dark = W.minute(s) < 390 || W.minute(s) > 1010
    let seed = 371 + s.loc * 301 + W.day(s) * 114
    const rand = (n) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % Math.max(1, Math.floor(n))
    const R = (x, y, a, b, color) => {
      g.fillStyle = color
      g.fillRect(
        Math.round(x),
        Math.round(y),
        Math.round(x + a) - Math.round(x),
        Math.round(y + b) - Math.round(y)
      )
    }
    const E = (x, y, rx, ry, color) => {
      const r = Math.round(ry)
      for (let j = -r; j <= r; j++) {
        const m = Math.round(rx * Math.sqrt(1 - (j * j) / ((r + 0.4) * (r + 0.4))))
        R(x - m, y + j, m * 2 + 1, 1, color)
      }
    }
    function L(x, y, a, b, color, t = 1) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - a), Math.abs(y - b))))
      for (let j = 0; j <= n; j++) R(x + ((a - x) * j) / n, y + ((b - y) * j) / n, t, t, color)
    }
    function T(x, y, top, bottom, height, color) {
      for (let j = 0; j < height; j++) {
        const a = top + (j / height) * (bottom - top)
        R(x - a / 2, y + j, a, 1, color)
      }
    }
    function edge(x, y, a, b, color, hi, lo, t = 1) {
      R(x, y, a, b, lo)
      R(x, y, a - t, b - t, hi)
      R(x + t, y + t, a - 2 * t, b - 2 * t, color)
    }
    function grad(x, y, a, b, hi, lo) {
      const f = g.createLinearGradient(0, y, 0, y + b)
      f.addColorStop(0, hi)
      f.addColorStop(1, lo)
      R(x, y, a, b, f)
    }
    function glow(x, y, r, color, alpha = 0.55) {
      const f = g.createRadialGradient(x, y, 0, x, y, r)
      f.addColorStop(0, color)
      f.addColorStop(1, color + '00')
      g.save()
      g.globalAlpha = alpha
      g.globalCompositeOperation = 'screen'
      R(x - r, y - r, 2 * r, 2 * r, f)
      g.restore()
    }
    function grain(x, y, a, b, n, length = 4) {
      for (let i = 0; i < n; i++)
        R(x + rand(a), y + rand(b), 1 + rand(length), 1, rand(2) ? '#33162944' : '#fff9c22e')
    }
    function boxes(what, draw) {
      for (const el of root.querySelectorAll('[data-draw="' + what + '"]')) {
        let left = 0,
          top = 0
        for (let node = el; node !== root && node; node = node.offsetParent) {
          left += node.offsetLeft
          top += node.offsetTop
        }
        draw(
          Math.round(left / px),
          Math.round(top / px),
          Math.round(el.offsetWidth / px),
          Math.round(el.offsetHeight / px),
          el
        )
      }
    }
    function sprite(draw, x, y, z) {
      g.save()
      g.translate(Math.round(x), Math.round(y))
      g.scale(z, z)
      draw()
      g.restore()
    }
    function city(x, y, a, b) {
      g.save()
      g.beginPath()
      g.rect(x, y, a, b)
      g.clip()
      grad(x, y, a, b, dark ? '#151a39' : '#668bb4', '#9fb3c3')
      if (street?.naturalWidth) {
        const width = street.naturalWidth / 2,
          height = Math.floor(street.naturalHeight / 2)
        const scale = Math.max(a / width, b / height)
        g.drawImage(
          street,
          (s.loc % 2) * width,
          Math.floor((s.loc % 4) / 2) * height,
          width,
          height,
          Math.round(x + (a - width * scale) / 2),
          Math.round(y + (b - height * scale) / 2),
          Math.ceil(width * scale),
          Math.ceil(height * scale)
        )
      }
      R(x, y, a, b, dark ? '#10224446' : '#c1e5fb47')
      grad(x, y, a, b, '#09295475', '#4e93bd11')
      for (let i = 0; i < 24; i++) {
        const xx = x + rand(a)
        L(xx, y, xx - b * 0.33, y + b, '#d8f3ff17', 1 + rand(8))
      }
      for (let i = 0; i < (a * b) / 240; i++) R(x + rand(a), y + rand(b), 1 + rand(2), 1, '#e2eeff80')
      for (let xx = x; xx < x + a; xx += Math.max(48, a / 3)) {
        edge(xx, y, 7, b, lead, ice, ink, 2)
        R(xx + 3, y, 1, b, '#727f91')
      }
      const sill = y + b * 0.38
      edge(x, sill, a, 6, steel, ice, night)
      edge(x, y + b - 8, a, 8, lead, ice, ink, 2)
      for (let i = 0; i < a; i += 3) {
        const lip = rand(7)
        R(x + i, y + b - 9 - lip, 3, lip + 2, '#b3dcef66')
        R(x + i, y + b - 8, 4, rand(2) + 1, '#ffe8ba8a')
      }
      g.restore()
    }
    function bulb(x, y, z = 1) {
      R(x - 1, 0, 2, y, ink)
      R(x, 0, 1, y, '#da996888')
      sprite(
        () => {
          edge(-5, -6, 10, 6, wood, copper, ink)
          T(0, -2, 11, 34, 12, ink)
          T(0, -1, 9, 30, 10, rust)
          T(-2, 0, 5, 14, 8, '#f9a94b')
          edge(-18, 9, 36, 4, wood, honey, ink)
          R(-15, 12, 30, 2, white)
          R(-6, 14, 12, 2, white)
        },
        x,
        y,
        z
      )
      T(x, y + 15 * z, 24 * z, 146 * z, 79 * z, '#ffebae0b')
      glow(x, y + 13 * z, 48 * z, '#ff9b45', 0.7)
      glow(x, y + 13 * z, 13 * z, '#fff1c6', 0.98)
    }
    function truss() {
      edge(0, -2, w, 14, night, lead, ink)
      R(0, 9, w, 2, '#916a59')
      for (let i = 0; i < w; i += 60) {
        R(i, 0, 9, 14, lead)
        R(i + 1, 2, 1, 10, '#998a76')
        R(i + 4, 5, 2, 2, ice)
      }
      for (let i = 0; i < w; i++) {
        const y = 14 + Math.round(8 * Math.sin(i / 63))
        R(i, y, 1, 2, ink)
        if (i % 15 === 1) {
          R(i, y, 2, 4, ink)
          R(i - 1, y + 3, 4, 3, i % 3 ? honey : mint)
          R(i, y + 3, 2, 2, white)
          glow(i, y + 4, 9, '#ffb759')
        }
      }
    }
    function tins(x, y, a, b, k = 0) {
      let tone = by(rand(9) + k)
      for (let xx = x; xx < x + a - 3;) {
        const unit = Math.max(4, Math.round(b * (0.26 + rand(30) / 100)))
        const width = Math.min(unit, a - xx + x)
        const high = Math.round(b * (0.61 + rand(36) / 100))
        if (rand(3) === 0) tone = by(rand(12) + k)
        const t = rand(5)
        const u = y + b - high
        if (t === 1 && unit > 5) {
          E(xx + width * 0.5, y + b - unit * 0.43, unit * 0.48, unit * 0.47, night)
          E(xx + width * 0.5, y + b - unit * 0.43, unit * 0.42, unit * 0.36, tone)
          R(xx + 2, y + b - unit * 0.63, unit * 0.3, 1, paper)
        } else {
          const neck = t === 3 || t === 0 ? Math.ceil(high * 0.25) : 0
          if (neck) {
            R(xx + width * 0.3, u, width * 0.4, neck + 1, tone)
            R(xx + width * 0.24, u, width * 0.52, 2, rand(2) ? rust : paper)
          }
          edge(xx, u + neck, width - 1, high - neck, tone, '#fff0bb90', night)
          R(xx + 1, u + neck + 2, width - 3, Math.max(2, high * 0.22), rand(2) ? '#fff9d398' : '#27304c88')
          R(xx + 2, u + neck + 3, width * 0.32, 1, ink)
          R(xx + width * 0.65, u + neck + 1, width * 0.26, high - neck - 2, '#511e332e')
          if (width > 10) R(xx + 2, y + b - 5, width - 6, 2, paper)
        }
        xx += unit
      }
    }
    function shelves(x, y, a, b, across, down) {
      R(x, y, a, b, night)
      for (let i = 0; i < down; i++) {
        const z = b / down,
          yy = y + i * z
        grad(x, yy, a, z, ink, '#69433d')
        for (let j = 0; j < across; j++) {
          const dx = a / across,
            xx = x + j * dx
          tins(xx + 4, yy + 4, dx - 7, z - 9, i + j)
          edge(xx, yy, 4, z, wood, copper, ink)
          R(xx + 2, yy + 6, 1, 2, paper)
          edge(xx, yy + z - 6, dx, 6, '#7a4837', honey, ink)
          for (let k = 0; k < 3; k++) R(xx + 7 + (k * dx) / 3, yy + z - 4, 11, 3, k === 1 ? honey : paper)
        }
        R(x, yy + z - 7, a, 1, '#fff0b5')
        glow(x + a * 0.35, yy + z, a * 0.25, '#ffb250', 0.22)
      }
      grad(x, y, a, b, '#130e3594', '#12081920')
    }
    function planks(y, front = false) {
      const z = front ? 27 : 18
      grad(0, y, w, h - y, front ? '#b87243' : '#96634b', front ? '#542836' : '#422638')
      for (let yy = y; yy < h; yy += z) {
        R(0, yy, w, 2, wine)
        R(0, yy + 2, w, 1, '#ffde958c')
        for (let xx = rand(146); xx < w; xx += 152) {
          R(xx, yy, 1, z, '#271a36ac')
          R(xx + 1, yy + 1, 1, z - 1, '#ffe3aa4a')
          R(xx - 4, yy + 4, 2, 1, night)
          R(xx + 5, yy + z - 5, 2, 1, night)
        }
        for (let i = 0; i < w / 5; i++) {
          const x = rand(w)
          R(x, yy + rand(z - 4) + 3, rand(39), 1, rand(2) ? '#ffcf8232' : '#3b152a40')
        }
      }
      grain(0, y, w, h - y, w * 1.6, 5)
      R(0, y, w, 2, honey)
      R(0, y + 3, w, 1, '#fff5cd83')
      for (const x of [0.12, 0.5, 0.86]) {
        glow(w * x, y + 3, h * 0.3, '#ffad56', 0.26)
        for (let i = 0; i < 70; i++) R(w * x + rand(60) - 30, y + rand(h - y), rand(20), 1, '#ffe2a523')
      }
    }
    function basket(x, y, a, b, wheel, stack = 0) {
      const mid = x + a / 2,
        body = wheel ? b * 0.54 : b * 0.51,
        top = y + b * (wheel ? 0.15 : 0.38)
      const color = wheel ? '#596d82' : '#c24231',
        shade = wheel ? '#2a3a52' : '#712133',
        edgeColor = wheel ? '#d0e5dc' : '#ff9661'
      E(mid, y + b - 2, a * 0.49, b * 0.073, '#25142998')
      E(mid, y + b - 4, a * 0.41, b * 0.052, '#191124a1')
      if (wheel) {
        for (let j = 0; j < 2; j++) {
          const cx = x + a * (j ? 0.84 : 0.16)
          edge(cx - 4, y + b - 16, 9, 11, steel, ice, ink)
          E(cx, y + b - 5, 6, 6, ink)
          E(cx, y + b - 5, 4, 4, lead)
          E(cx, y + b - 6, 2, 2, ice)
          L(cx, top + body * 0.79, cx + (j ? -8 : 8), y + b - 18, ink, 6)
          L(cx + 1, top + body * 0.79, cx + (j ? -7 : 9), y + b - 18, ice, 3)
        }
        edge(x + a * 0.13, y + b - 20, a * 0.74, 6, steel, ice, ink)
      }
      for (let j = stack; j >= 0; j--) {
        const t = top + j * b * 0.047
        const bw = a * 0.81
        T(mid, t, a * 0.97, bw, body + 1, ink)
        T(mid, t + 2, a * 0.95, bw - 4, body - 4, shade)
        T(mid, t + 4, a * 0.91, a * 0.8, body * 0.28, night)
        T(mid, t + 6, a * 0.88, a * 0.76, body * 0.18, '#140f20')
        const front = t + body * 0.25
        const low = t + body - 3
        for (let i = 0; i <= 18; i++) {
          const f = (i - 9) / 18
          const left = mid + f * a * 0.91,
            end = mid + f * a * 0.79
          L(left, front, end, low, color, wheel ? 3 : 4)
          L(left, front, end, low, edgeColor, 1)
        }
        for (let i = 0; i <= 4; i++) {
          const ratio = i / 4,
            width = a * (0.925 - ratio * 0.12)
          edge(
            mid - width / 2,
            front + ratio * (low - front) - 1,
            width,
            i === 0 || i === 4 ? 5 : 3,
            color,
            edgeColor,
            shade
          )
        }
        edge(x, t, a, 5, color, edgeColor, ink)
        R(x + 5, t + 1, a * 0.65, 1, paper)
        if (!wheel) {
          for (let k = 0; k < 2; k++) {
            const cx = mid + (k ? 1 : -1) * a * 0.285
            L(cx, t + body * 0.29, mid + (k ? 1 : -1) * a * 0.2, y + 3, ink, 5)
            L(cx + 1, t + body * 0.29, mid + (k ? 1 : -1) * a * 0.2 + 1, y + 3, steel, 2)
            E(cx + 2, t + body * 0.33, 4, 4, night)
            R(cx + 1, t + body * 0.33 - 2, 2, 2, ice)
          }
          edge(mid - a * 0.205, y, a * 0.41 + 6, 8, lead, ice, ink, 2)
        }
      }
      if (wheel) {
        for (let j = 0; j < 2; j++) {
          const xx = mid + (j ? 1 : -1) * a * 0.42
          L(xx, top, xx, y + 4, ink, 5)
          L(xx + 1, top, xx + 1, y + 4, ice, 2)
        }
        edge(x + a * 0.04, y, a * 0.92, 9, trim, mint, night, 2)
        R(x + a * 0.12, y + 2, a * 0.72, 1, '#ddffcf79')
        for (let i = 0; i < 7; i++) R(x + a * 0.11 + i * 4, y + 2, 1, 5, lead)
      }
      edge(mid - a * 0.102, top + body * 0.49, a * 0.204, body * 0.33, wheel ? trim : rust, paper, ink)
      R(mid - 5, top + body * 0.65, 11, 2, white)
      R(mid - 1, top + body * 0.57, 3, body * 0.17, white)
    }
    function clerk() {
      const hair = '#4e2934',
        face = '#f3b585',
        shade = '#be7056',
        cheek = '#d7785b'
      E(-8, -56, 28, 26, ink)
      E(-10, -55, 26, 23, hair)
      E(-29, -55, 11, 13, ink)
      E(-30, -55, 8, 10, '#653636')
      R(-36, -60, 5, 2, rust)
      E(0, -18, 34, 23, ink)
      E(0, -17, 31, 21, '#d78344')
      R(-24, -28, 5, 28, '#f4b355')
      R(-18, -34, 6, 26, night)
      R(14, -34, 6, 26, night)
      R(-17, -31, 4, 26, trim)
      R(15, -31, 4, 26, trim)
      R(-21, -23, 44, 24, night)
      R(-19, -21, 40, 22, trim)
      R(-16, -20, 3, 13, '#f2b762')
      edge(1, -18, 15, 7, paper, white, lead)
      R(3, -16, 3, 3, rust)
      R(7, -15, 7, 1, ink)
      E(-22, -49, 7, 7, ink)
      E(-22, -49, 5, 5, shade)
      E(-23, -52, 2, 2, face)
      E(-21, -44, 2, 2, honey)
      E(1, -34, 25, 8, ink)
      E(1, -35, 23, 7, '#be4431')
      R(-16, -32, 25, 2, '#f38a47')
      E(3, -53, 24, 21, ink)
      E(3, -53, 22, 19, shade)
      E(4, -55, 21, 19, face)
      E(7, -56, 18, 17, '#ffd2a0')
      E(-11, -47, 5, 2, cheek)
      E(19, -47, 4, 2, cheek)
      R(5, -50, 2, 3, shade)
      L(3, -44, 7, -43, wood)
      L(7, -43, 11, -45, wood)
      for (const k of [-6, 15]) {
        edge(k - 9, -58, 17, 10, ink, night, ink, 2)
        R(k - 7, -56, 13, 6, '#ffd3a6')
        R(k, -55, 3, 5, ink)
        R(k, -55, 1, 1, white)
        L(k - 7, -54, k - 4, -56, white, 1)
        R(k - 5, -61, 7, 1, hair)
      }
      R(1, -56, 7, 2, ink)
      R(-22, -58, 9, 2, ink)
      for (let i = 0; i < 10; i++) {
        const xx = -21 + i * 5
        L(xx, -70, xx - (i < 7 ? 7 : -2), -65 + (i % 3 === 0 ? 5 : 1), hair, 3)
      }
      R(-22, -65, 5, 13, hair)
      E(0, -72, 27, 14, ink)
      E(0, -73, 25, 11, '#ac4132')
      E(0, -74, 21, 9, '#d95432')
      for (let i = -16; i <= 20; i += 4) L(i, -79, i - 4, -72, '#f68345', 1)
      edge(-28, -73, 56, 10, '#cc4730', '#ff9e56', ink, 2)
      R(-26, -69, 52, 2, honey)
      edge(9, -72, 11, 8, paper, white, wine)
      R(13, -71, 2, 5, trim)
      R(11, -69, 6, 1, trim)
      for (let i of [-1, 1]) {
        E(27 * i, -6, 10, 8, ink)
        E(27 * i, -7, 8, 6, rust)
        E(22 * i, -4, 8, 6, ink)
        E(22 * i, -4, 6, 4, face)
        R(22 * i - 4, -7, 7, 2, '#ffdaa0')
        for (let j = 0; j < 3; j++) R(22 * i + j * 3 - 3, -4, 1, 3, shade)
      }
    }
    function lampBar(y, len = w) {
      edge(0, y, len, 9, lead, ice, night, 2)
      for (let x = 4; x < len; x += 76) {
        R(x, y + 4, 67, 2, white)
        glow(x + 30, y + 5, 32, '#ffd480', 0.39)
      }
    }
    function person(x, y, z, color, n = 0) {
      sprite(
        () => {
          E(0, 0, 11, 3, '#14203070')
          for (let i of [-1, 1]) {
            R(i * 5 - 3, -9, 6, 9, ink)
            R(i * 5 - 2, -9, 3, 5, steel)
            R(i * 5 - 4, -2, 8, 2, night)
          }
          edge(-10, -24, 20, 17, color, '#f4bf84', ink, 2)
          R(-8, -11, 16, 3, '#1c1f3e66')
          R(1, -20, 1, 11, night)
          for (let i of [-1, 1]) {
            R(10 * i - 2, -22, 5, 12, ink)
            R(10 * i - 1, -21, 3, 9, color)
            E(10 * i, -11, 2, 2, '#ffb978')
          }
          E(0, -29, 11, 10, ink)
          E(0, -29, 9, 8, '#fac08b')
          for (let i of [-1, 1]) R(i * 4, -29, 2, 3, ink)
          E(0, -34, 11, 6, n % 2 ? wood : night)
          R(-11, -35, 22, 4, by(n + 5))
          R(-10, -34, 20, 1, paper)
          R(-7, -22, 14, 3, by(n + 2))
        },
        x,
        y,
        z
      )
    }
    function cupboard(x, y, a, b) {
      edge(x, y, a, b, lead, '#f8deac', ink, 3)
      grad(x + 5, y + 5, a - 10, b - 9, '#5cabc3', night)
      for (let j = 0; j < 3; j++) {
        const dy = (b - 11) / 3
        tins(x + 6, y + 7 + dy * j, a - 12, dy - 4, j + 4)
        R(x + 5, y + 4 + dy * (j + 1), a - 10, 2, ice)
      }
      for (let i = 0; i < 4; i++) L(x + 8 + i * a * 0.18, y + b - 7, x + 16 + i * a * 0.18, y + 9, '#99e9ff33', 4)
      R(x + 5, y + 5, a - 10, 2, white)
      R(x + a - 6, y + b * 0.4, 3, b * 0.3, ink)
      glow(x + a * 0.5, y + 7, a * 0.64, '#9eeafa')
    }
    function counter(d) {
      const win = w * 0.595
      shelves(0, 0, win, d, Math.max(2, Math.round(win / 84)), 5)
      city(win, 0, w - win, d)
      const thick = Math.min(w * 0.14, d * 0.5)
      cupboard(win - thick, 18, thick, d - 18)
      for (let j = 0; j < 4; j++) {
        const x = w * 0.17 + j * 19
        T(x, d - 11, 9, 14, 11, ink)
        T(x, d - 10, 8, 12, 9, by(j + 3))
        R(x - 3, d - 17, 5, 9, ice)
        R(x - 3, d - 18, 6, 2, rust)
      }
      truss()
      bulb(w * 0.14, Math.max(28, d * 0.18))
      bulb(w * 0.84, Math.max(26, d * 0.22))
      const z = Math.min((d - h * 0.17) / 88, w / 197)
      const cx = w * 0.495
      R(0, d - 13, w, 17, night)
      edge(0, d - 11, w, 14, wood, honey, ink)
      planks(d, true)
      sprite(clerk, cx, d, z)
      edge(cx + z * 46, d - z * 16, 10 * z, 17 * z, '#963f39', paper, ink, 1)
      R(cx + z * 45, d - z * 16, z * 12, z * 2, white)
      R(cx + z * 46, d - z * 10, 10 * z, z * 3, honey)
      for (let i = 0; i < 16; i++) R(cx + z * 51 + Math.sin(i * 0.6) * z, d - z * 18 - i, z * 2, 1, '#fff9ef70')
    }
    function door() {
      counter(h * 0.56)
      const z = Math.min(w / 350, h / 226)
      sprite(
        () => {
          edge(-40, -17, 80, 20, wine, copper, ink, 2)
          for (let i = 0; i < 10; i++) {
            E(-34 + i * 7, -17 - rand(8), 6, 5, by(i % 3))
            R(-35 + i * 7, -24, 3, 2, by(2))
          }
          edge(-41, -14, 82, 6, wood, copper, ink)
          edge(-41, -7, 82, 6, wood, copper, ink)
          for (let i of [-1, 1]) edge(i * 35 - 3, -14, 6, 14, rust, honey, ink)
        },
        w * 0.12,
        h * 0.57,
        z
      )
      boxes('hand', (x, y, a, b) => basket(x, y, a, b, false, 2))
      boxes('wheel', (x, y, a, b) => basket(x, y, a, b, true))
      if (!Retail.store(s).open) {
        for (let i = 0; i < h * 0.51; i += 12) edge(0, i, w, 12, '#354459', steel, ink)
        grain(0, 0, w, h * 0.5, w * h * 0.01)
      }
    }
    function tiles() {
      grad(0, 0, w, h, '#554452', '#ad9078')
      const u = Math.max(23, Math.round(w / 19))
      for (let i = 0; i <= w / u; i++)
        for (let j = 0; j <= h / u; j++) {
          const x = i * u,
            y = j * u
          R(x + 1, y + 1, u - 1, u - 1, (i + j) % 2 ? '#dfc09c43' : '#322b4531')
          R(x + 1, y + 1, u - 1, 1, '#ffefbe2e')
          if (rand(8) === 1) R(x + 5, y + 4, 7, 2, '#34253424')
        }
      grain(0, 0, w, h, w * h * 0.009)
      city(0, 0, w, h * 0.135)
      lampBar(h * 0.112)
      for (const x of [0.12, 0.37, 0.61, 0.87]) {
        glow(w * x, h * 0.24, h * 0.29, '#ffe1ad', 0.49)
        for (let j = 0; j < 50; j++) R(w * x + rand(26), rand(h), 1 + rand(17), 1, '#ffe59b24')
      }
    }
    function floor() {
      tiles()
      boxes('shelf', (x, y, a, b, el) => {
        const i = +el.dataset.i
        const cold = [2, 3, 8, 9].includes(i)
        E(x + a * 0.5, y + b, a * 0.53, b * 0.13, '#26193259')
        R(x - 3, y + 4, a + 6, b - 2, ink)
        edge(x - 2, y + 2, a + 4, b - 6, cold ? '#78a8b3' : '#6f4642', paper, night)
        grad(x, y + 3, a, b - 6, cold ? '#a4ded9' : '#6a373a', night)
        const height = Math.max(8, Math.floor((b - 7) / 2))
        for (let r = 0; r < 2; r++) {
          tins(x + 1, y + r * height + 1, a - 2, height, i + r)
          R(x, y + (r + 1) * height, a, 2, cold ? ice : honey)
          R(x, y + (r + 1) * height + 2, a, 2, ink)
        }
        edge(x - 2, y + b - 6, a + 4, 6, by(i), paper, night)
        for (let j = 4; j < a - 4; j += 10) R(x + j, y + b - 4, 6, 2, j % 20 === 4 ? honey : paper)
        if (cold) glow(x + a * 0.4, y + 4, b, '#65dcdc', 0.45)
      })
      const z = Math.min(h / 405, w / 535)
      for (const x of [0.015, 0.982]) person(w * x, h * (x < 0.5 ? 0.58 : 0.37), z, by(1 + rand(9)), rand(5))
    }
    function rack() {
      const cold = [2, 3, 8, 9].includes(p.rack) && p.store !== 'depot'
      shelves(0, 0, w, h, 8, 4)
      grad(0, 0, w, h, '#13203984', '#0a0f24e0')
      boxes('display', (x, y, a, b, el) => {
        const rows = Number(el.dataset.rows)
        edge(x - 7, y - 8, a + 14, b + 17, lead, ice, ink, 2)
        for (let j = 0; j < rows; j++) {
          const dy = b / rows,
            yy = y + j * dy
          grad(x, yy, a, dy, cold ? '#557789' : '#382437', cold ? '#7cafb5' : '#a16949')
          for (let i = 0; i < a; i += 11) for (let u = 2; u < dy - 24; u += 9) R(x + i, yy + u, 2, 1, '#11152877')
          for (let i = 0; i < a; i += a / 5) {
            R(x + i, yy, 3, dy, lead)
            R(x + i + 1, yy, 1, dy, steel)
            glow(x + i + a / 10, yy + 2, dy * 0.92, cold ? '#86efff' : '#fdbd5c', 0.45)
          }
          const lip = Number(el.dataset.lip) / px
          grad(x, yy + dy - lip - 12, a, lip + 12, '#dbbd8c', '#60323d')
          edge(x - 3, yy + dy - lip - 3, a + 6, lip + 3, trim, ice, ink, 2)
          R(x - 2, yy + dy - lip - 4, a + 4, 2, white)
          R(x - 2, yy + dy + 1, a + 4, 4, ink)
          R(x + 2, yy + 2, a - 4, 2, cold ? '#a9fbff' : paper)
          grain(x, yy + dy - lip, a, lip, a * 0.33)
        }
        for (const xx of [x - 7, x + a]) {
          edge(xx, y - 8, 7, b + 16, steel, ice, night)
          for (let i = 0; i < b; i += 7) R(xx + 2, y + i, 2, 4, ink)
        }
      })
      truss()
    }
    function queue() {
      tiles()
      boxes('line', (x, y, a, b, el) => {
        const i = +el.dataset.i
        const lane = Retail.queues(s)[i]
        const z = Math.min(a / 114, b / 172)
        edge(x - 2, y + a * 0.025, a + 4, b, '#533846', night, ink, 2)
        for (let yy = y + 6; yy < y + b; yy += 8) R(x, yy, a, 1, '#ab766048')
        edge(x + 3, y, a * 0.42, b, steel, ice, ink)
        for (let yy = y; yy < y + b; yy += 6) R(x + 7, yy, a * 0.42 - 8, 2, lead)
        edge(x, y, a, 24 * z, trim, ice, ink, 2)
        edge(x + 5, y + 4, a * 0.31, 14 * z, night, ice, ink)
        for (let k = 0; k < 8; k++) R(x + 8 + k * 3, y + 7, 1, 7, mint)
        person(x + a * 0.73, y + 22 * z, z, trim, i)
        lane.customers.forEach((n, j) => {
          const yy = y + (49 + 29 * j) * z
          tins(x + 6, yy - 15 * z, a * 0.36, 14 * z, n)
          person(x + a * 0.71, yy + 5 * z, z * 0.87, by(n), j + n)
          basket(x + a * 0.47, yy - 10 * z, 27 * z, 17 * z, n >= 5)
        })
      })
    }
    function bag(x, y, a, b, cold) {
      const mid = x + a / 2
      const color = cold ? '#4b939f' : '#c98249',
        shade = cold ? '#235168' : '#743e2e'
      E(mid, y + b, a * 0.5, 4, '#170d2699')
      T(mid, y + 5, a, a * 0.83, b - 5, ink)
      T(mid, y + 7, a - 5, a * 0.83 - 5, b - 10, shade)
      T(mid, y + 10, a * 0.93, a * 0.81, b * 0.34, night)
      T(mid, y + b * 0.33, a * 0.92, a * 0.81, b * 0.64, color)
      edge(x + a * 0.038, y + b * 0.32, a * 0.924, 5, color, cold ? ice : honey, shade)
      for (const i of [-1, 1]) {
        L(mid + i * a * 0.43, y + b * 0.35, mid + i * a * 0.37, y + b * 0.95, shade, 2)
        L(mid + i * a * 0.27, y + b * 0.35, mid + i * a * 0.33, y + b * 0.95, '#fffbc35c')
        L(mid + i * a * 0.1, y + b * 0.53, mid + i * a * 0.21, y + b * 0.27, shade, 2)
      }
      E(mid, y + b * 0.53, a * 0.097, a * 0.045, shade)
      R(mid - a * 0.12, y + b * 0.5, a * 0.24, 2, paper)
      grain(x + a * 0.2, y + b * 0.55, a * 0.6, b * 0.34, a * 0.32)
    }
    function till() {
      shelves(0, 0, w, h * 0.3, 6, 2)
      planks(h * 0.14, true)
      boxes('belt', (x, y, a, b) => {
        edge(x - 6, y - 4, a + 12, b + 9, steel, ice, ink, 2)
        edge(x, y, a, b, night, lead, ink, 2)
        for (let i = 0; i < b; i += 5) {
          R(x + 1, y + i, a - 2, 1, '#424157')
          R(x + 1, y + i + 1, a - 2, 1, ink)
        }
        grain(x, y, a, b, w * 0.5)
      })
      boxes('glass', (x, y, a, b) => {
        edge(x - 3, y - 4, a + 6, b + 11, lead, ice, ink, 3)
        edge(x + 2, y + 1, a - 4, b, steel, paper, night)
        edge(x + 6, y + 5, a - 12, b - 10, night, ink, ice, 2)
        grad(x + 10, y + 10, a - 20, b - 20, '#26425a', '#102136')
        for (let j = 0; j < 6; j++)
          L(x + 10 + j * a * 0.13, y + b - 10, x + a * 0.22 + j * a * 0.13, y + 12, '#76dffd12', 2 + rand(7))
        R(x + 8, y + b * 0.49, a - 16, 2, p.read ? mint : '#ff5046')
        R(x + 8, y + b * 0.49 + 1, a - 16, 1, p.read ? white : '#ffcab1')
        for (let j = 0; j < 3; j++)
          glow(x + ((j + 1) * a) / 4, y + b * 0.49, a * 0.31, p.read ? '#63ffcf' : '#ff3339', 0.6)
        for (const xx of [x + 3, x + a - 5]) for (const yy of [y + 3, y + b - 5]) R(xx, yy, 2, 2, ice)
      })
      boxes('bag', (x, y, a, b, el) => bag(x, y, a, b, !!+el.dataset.i))
      boxes('pos', (x, y, a, b) => {
        edge(x - 6, y - 7, a + 12, b + 18, lead, ice, ink, 2)
        edge(x - 4, y - 5, a + 8, b + 10, night, steel, ink, 2)
        edge(x - 2, y - 3, a + 4, b + 6, '#0e282b', ink, steel)
        R(x + 1, y + b + 7, 13, 2, mint)
        R(x + a - 15, y + b + 7, 8, 2, honey)
        glow(x + 8, y + b + 8, 12, mint)
      })
    }
    function receipt() {
      counter(h * 0.41)
      basket(w * 0.02, h * 0.53, w * 0.27, h * 0.32, false)
      bag(w * 0.71, h * 0.42, w * 0.27, h * 0.44, true)
    }
    ;({
      door,
      floor,
      rack,
      queue,
      till,
      receipt,
      inspect: () => counter(h * 0.34),
      basket: () => {
        shelves(0, 0, w, h * 0.3, 6, 3)
        planks(h * 0.25, true)
      },
    })[mode]()
    const vignette = g.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.26,
      w / 2,
      h / 2,
      Math.hypot(w / 2, h / 2)
    )
    vignette.addColorStop(0, '#0c133000')
    vignette.addColorStop(1, '#100c2c73')
    R(0, 0, w, h, vignette)
  }
  function tool(canvas, id) {
    const g = canvas.getContext('2d')
    const R = (x, y, a, b, c) => {
      g.fillStyle = c
      g.fillRect(x, y, a, b)
    }
    const box = (x, y, a, b, c) => {
      R(x - 1, y - 1, a + 2, b + 2, ink)
      R(x, y, a, b, c)
      R(x + 1, y, a - 2, 1, paper)
      R(x, y + b - 2, a, 2, '#37223a61')
    }
    if (['tool', 'coldbag', 'drybox', 'heat', 'meals'].includes(id)) {
      const c = id === 'tool' ? rust : id === 'heat' ? copper : id === 'meals' ? wood : jade
      box(11, 6, 14, 6, steel)
      R(13, 8, 10, 4, ink)
      box(3, 11, 30, 16, c)
      box(2, 10, 32, 5, c)
      for (const x of [8, 25]) box(x, 14, 3, 5, honey)
      R(13, 18, 10, 6, paper)
      R(17, 19, 2, 4, c)
      R(15, 20, 6, 2, c)
    } else if (id === 'gloves') {
      for (let k = 0; k < 2; k++) {
        const x = 4 + 14 * k
        box(x, 12, 12, 12, '#df9958')
        for (let j = 0; j < 4; j++) box(x + j * 3, 6 + Math.abs(2 - j), 2, 8, honey)
        box(x, 24, 12, 4, rust)
        box(x - 3, 14, 4, 7, honey)
      }
    } else if (W.shop[id]?.[2] === 'coat') {
      const c = by(id.length)
      box(9, 7, 18, 21, c)
      box(4, 9, 6, 16, c)
      box(26, 9, 6, 16, c)
      box(13, 5, 10, 5, wood)
      R(17, 9, 2, 18, paper)
      R(11, 19, 4, 3, night)
      R(21, 19, 4, 3, night)
      for (let i = 0; i < 4; i++) R(18, 11 + i * 4, 1, 1, ink)
    } else {
      for (let i = 0; i < 3; i++) {
        box(4 + i, 20 - i * 6, 27 - i, 6, by(id.length + i))
        R(9, 21 - i * 6, 19, 1, paper)
      }
      R(12, 7, 3, 19, night)
      R(24, 7, 3, 19, night)
    }
  }
  globalThis.RetailArt = { paint, tool }
})()

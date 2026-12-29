;(() => {
  'use strict'

  const soot = '#10192b',
    deep = '#17223c',
    navy = '#233655',
    steel = '#475c81',
    tin = '#8094b8',
    ice = '#b9d2f6',
    snow = '#e8f5ff',
    mint = '#73f8f4'
  function pen(canvas, seed = 5311) {
    const ctx = canvas.getContext('2d'),
      w = canvas.width,
      h = canvas.height
    ctx.imageSmoothingEnabled = false
    let state = seed | 0
    const noise = () => {
      state = (Math.imul(state, 1664525) + 1013904223) | 0
      return (state >>> 0) / 4294967296
    }
    const pick = (n) => Math.floor(noise() * n)
    const one = (colors) => colors[pick(colors.length)]
    const round = Math.round
    const box = (x, y, width, height, color) => {
      if (width <= 0 || height <= 0) return
      ctx.fillStyle = color
      ctx.fillRect(round(x), round(y), Math.max(1, round(width)), Math.max(1, round(height)))
    }
    const line = (x, y, X, Y, c, k = 1) => {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y))))
      for (let i = 0; i <= n; i++) box(x + ((X - x) * i) / n, y + ((Y - y) * i) / n, k, k, c)
    }
    const poly = (points, c) => {
      const ys = points.filter((_, i) => i % 2)
      const edges = []
      for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2)
        if (points[i + 1] !== points[j + 1]) edges.push([points[i], points[i + 1], points[j], points[j + 1]])
      for (let y = Math.ceil(Math.min(...ys)); y < Math.max(...ys); y++) {
        const a = []
        for (const [x0, y0, x1, y1] of edges) {
          if (y < Math.min(y0, y1) || y >= Math.max(y0, y1)) continue
          a.push(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0))
        }
        a.sort((a, b) => a - b)
        for (let i = 1; i < a.length; i += 2) box(a[i - 1], y, a[i] - a[i - 1], 1, c)
      }
    }
    const ellipse = (x, y, rx, ry, c) => {
      rx = Math.max(1, rx)
      ry = Math.max(1, ry)
      for (let i = -round(ry); i <= round(ry); i++) {
        const r = round(rx * Math.sqrt(Math.max(0, 1 - (i * i) / (ry * ry))))
        box(x - r, y + i, r * 2 + 1, 1, c)
      }
    }
    const dot = (x, y, r, c) => ellipse(x, y, r, r, c)
    const shade = (x, y, width, height, top, bottom, across = false) => {
      const gradient = ctx.createLinearGradient(x, y, x + (across ? width : 0), y + (across ? 0 : height))
      gradient.addColorStop(0, top)
      gradient.addColorStop(1, bottom)
      box(x, y, width, height, gradient)
    }
    const halo = (x, y, r, c, alpha = 0.36) => {
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      ctx.globalAlpha = alpha
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, c)
      g.addColorStop(1, c + '00')
      box(x - r, y - r, r * 2, r * 2, g)
      ctx.restore()
    }
    const speck = (x, y, width, height, n, colors, size = 1, length = 1) => {
      for (let i = 0; i < n; i++)
        box(x + pick(width), y + pick(height), 1 + pick(length), 1 + pick(size), one(colors))
    }
    const rivet = (x, y) => {
      box(x - 1, y - 1, 3, 3, soot)
      box(x, y - 1, 1, 2, tin)
      box(x + 1, y + 1, 1, 1, ice)
    }
    const bevel = (x, y, width, height, light, dark, fill) => {
      box(x, y, width, height, dark)
      box(x, y, width - 1, height - 1, light)
      box(x + 1, y + 1, width - 2, height - 2, fill)
    }
    const text = (x, y, str, size, color, align = 'center') => {
      ctx.font = '400 ' + size + 'px "Fusion Pixel SC", monospace'
      ctx.textAlign = align
      ctx.textBaseline = 'middle'
      ctx.fillStyle = color
      ctx.fillText(str, round(x), round(y))
    }
    const curve = (x, y, X, Y, bend, c, k = 1) => {
      const n = Math.max(8, Math.ceil(Math.hypot(X - x, Y - y)))
      for (let i = 0; i <= n; i++) {
        const t = i / n
        box(x + t * (X - x), y + t * (Y - y) + bend * 4 * t * (1 - t), k, k, c)
      }
    }
    const cap = (x, y, width, height = 3, icicles = 5) => {
      for (let i = 0; i < width; i += 2) {
        const n = height + pick(Math.max(2, height / 2))
        const z = pick(4)
        box(x + i, y - n, 2, n + 1 + (z % 2), '#91aad5')
        box(x + i, y - n - 1, 2, n - 1, z === 0 ? '#c8dcfb' : snow)
        if (icicles && !pick(6)) {
          const depth = 1 + pick(icicles)
          box(x + i, y, 1, depth, '#8dabd3')
          box(x + i + 1, y, 1, Math.ceil(depth * 0.6), '#cee8ff')
        }
      }
    }
    const grain = (amt = 12) => {
      const data = ctx.getImageData(0, 0, w, h)
      const bytes = data.data
      for (let i = 0; i < bytes.length; i += 4) {
        if (!bytes[i + 3]) continue
        const u = pick(2 * amt + 1) - amt
        bytes[i] += u
        bytes[i + 1] += u
        bytes[i + 2] += u
      }
      ctx.putImageData(data, 0, 0)
    }
    return {
      ctx,
      w,
      h,
      noise,
      pick,
      one,
      box,
      line,
      poly,
      ellipse,
      dot,
      shade,
      halo,
      speck,
      rivet,
      bevel,
      text,
      curve,
      cap,
      grain,
    }
  }

  function skyline(p, night, horizon) {
    const { w, pick, box, dot, shade, line, poly, speck, one, ellipse, halo } = p
    shade(0, 0, w, horizon, night ? '#0c1533' : '#304c7c', night ? '#365781' : '#93b2df')
    for (let i = 0; i < w * 0.055; i++) {
      let x = pick(w),
        y = pick(horizon * 0.43)
      for (let j = 0; j < 65; j++) {
        ellipse(
          x + pick(100) - 50,
          y + pick(14) - 7,
          2 + pick(14),
          1 + pick(3),
          night ? '#6973ad11' : '#a4bcdf13'
        )
      }
    }
    if (night) speck(0, 0, w, horizon * 0.4, w * 0.18, ['#bbc8fba8', '#f0d8bb7c'])
    for (let z = 0; z < 3; z++) {
      let x = 0
      const paints = night ? ['#273b61', '#202d4c', '#121c32'] : ['#5979a4', '#435e85', '#2f466a']
      while (x < w) {
        const width = 10 + pick(29)
        const height = 24 + pick(horizon * (0.59 - z * 0.12))
        const y = horizon - height
        const f = paints[z]
        box(x, y, width, height, f)
        box(x + width - 6, y, 6, height, '#10172a40')
        box(x, y - 1, width, 2, '#9eb6d487')
        if (!pick(3)) {
          box(x + 5, y - 7, 8, 7, f)
          line(x + 9, y - 7, x + 9, y - 18, f)
          box(x + 9, y - 18, 1, 1, '#ffc22e')
        }
        for (let u = 3; u < width - 3; u += 5) {
          for (let v = 4; v < height; v += 6) {
            const c =
              pick(9) > (night ? 4 : 6)
                ? one(['#ffc479', '#e67541', '#88c7e7', '#efd399'])
                : one(['#10132980', '#aec6e128'])
            box(x + u, y + v, 2 + pick(2), 2, c)
          }
        }
        x += width - 2
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = w * (i < 3 ? 0.09 + i * 0.057 : 0.765 + (i - 3) * 0.065)
      const y = 13 + pick(horizon * 0.18)
      for (let j = 0; j < 85; j++) {
        const a = pick(68)
        const q = pick(2) ? '#8ca0cd2e' : '#b6bed727'
        ellipse(
          x + a + pick(9) - 4,
          y - 3 - a * 0.5 + pick(a / 2 + 4) - a / 4,
          1 + pick(1 + a / 12),
          1 + pick(1 + a / 13),
          q
        )
      }
      poly([x - 4, y, x + 4, y, x + 9, horizon, x - 9, horizon], deep)
      for (let j = 0; j < horizon - y; j += 12) {
        const r = 3 + Math.floor((j / (horizon - y)) * 3)
        box(x - r, y + j, 2 * r, 12, j % 24 ? '#9e5357' : '#8595b3')
        box(x - r, y + j, 2, 12, '#cad9f24a')
        box(x + r - 2, y + j, 2, 12, '#16284e62')
      }
      box(x - 5, y - 2, 10, 4, deep)
      dot(x, y - 3, 1, '#fe8659')
      halo(x, y - 4, 6, '#fb5035', 0.3)
    }
  }

  function powerLine(p, x, y, X, Y) {
    const { curve, box, line } = p
    for (let t = 0; t < 2; t++) {
      const a = t ? X : x,
        b = t ? Y : y
      box(a - 2, b, 4, 130, soot)
      line(a, b, a, b + 110, '#7c8cab')
      for (let j = 0; j < 2; j++) {
        box(a - 11, b + 5 + j * 9, 23, 2, soot)
        box(a - 11, b + 4 + j * 9, 23, 1, ice)
        for (let m = 0; m < 4; m++) box(a - 10 + 6 * m, b + 1 + j * 9, 2, 3, navy)
      }
    }
    for (let i = 0; i < 5; i++) curve(x - 8 + 4 * i, y + i * 2, X - 9 + 4 * i, Y + i * 2, 8 + (i % 3) * 5, soot)
  }

  function storefront(p, horizon) {
    const { w, pick, box, shade, line, speck, one, bevel, cap, halo, poly, text } = p
    const height = Math.min(102, Math.round(horizon * 0.46)),
      top = horizon - height
    const mid = w / 2,
      left = mid - height * 0.98
    for (let x = -60; x < w; x += 75) {
      const base = top + 14 + pick(19)
      box(x, base, 78, horizon - base, deep)
      const wall = one(['#385378', '#69484f', '#595264'])
      box(x + 2, base + 1, 73, horizon - base - 4, wall)
      for (let a = 0; a < 72; a += 5) box(x + a, base + 2, 1, horizon - base - 4, '#17234050')
      poly([x, base, x + 36, base - 14, x + 78, base], wall)
      line(x, base, x + 36, base - 14, ice, 2)
      line(x + 36, base - 14, x + 78, base, ice, 2)
      box(x, base + 6, 76, 3, soot)
      cap(x, base + 6, 76, 2, 5)
      for (let j = 0; j < 3; j++) {
        const x1 = x + 5 + j * 22,
          y1 = base + 17
        bevel(x1, y1, 18, 21, navy, tin, soot)
        shade(x1 + 2, y1 + 2, 14, 16, j === 1 ? '#eaa55d' : '#587199', j === 1 ? '#fecc80' : '#30496a')
        line(x1 + 9, y1 + 1, x1 + 9, y1 + 20, deep)
        box(x1, y1 + 7, 18, 1, deep)
        box(x1 - 1, y1 + 20, 20, 2, ice)
        if (j === 1) halo(x1 + 8, y1 + 7, 15, '#ff9636', 0.34)
      }
    }
    const width = Math.round(height * 1.96)
    box(left - 2, top, width + 4, height, soot)
    shade(left, top, width, height - 4, '#904f43', '#4e3134')
    for (let y = top + 2; y < horizon - 4; y += 4) {
      box(left, y, width, 1, '#41283484')
      for (let x = left + (y % 8 === 0 ? 4 : 0); x < left + width; x += 8) box(x, y, 1, 4, '#40252d86')
    }
    const ceiling = top + height * 0.33
    const windowH = height * 0.57
    for (let i = 0; i < 5; i++) {
      const x = left + 5 + (i * (width - 9)) / 5
      const bw = (width - 12) / 5
      bevel(x, ceiling, bw, windowH, navy, tin, soot)
      shade(x + 2, ceiling + 2, bw - 4, windowH - 5, '#eca145', '#884032')
      box(x + 6, ceiling + 3, bw - 12, 2, '#fff1ad')
      for (let j = 0; j < 3; j++) {
        const y = ceiling + windowH * (0.4 + 0.25 * j)
        box(x + 3, y, bw - 7, 2, deep)
        for (let n = x + 4; n < x + bw - 5; n += 5) {
          const h = 3 + pick(5)
          box(n, y - h, 4, h, one(['#974231', '#55464c', '#f29a38', '#e17030', '#663d38', '#9e6a38', '#fbce79']))
          box(n, y - h + 1, 3, 1, '#faba6d')
        }
      }
      box(x + 2, ceiling + windowH * 0.24, bw - 4, 1, deep)
      box(x + bw * 0.55, ceiling + 2, 2, windowH - 5, deep)
      poly([x + 3, ceiling + 3, x + bw - 3, ceiling + 3, x + 3, ceiling + windowH * 0.64], '#fff1c128')
      halo(x + bw * 0.5, ceiling + 6, bw, '#ffb646', 0.54)
    }
    box(left - 6, top + 6, width + 12, 7, soot)
    cap(left - 6, top + 6, width + 12, 4, 6)
    box(left - 3, ceiling - 4, width + 6, 4, soot)
    cap(left - 3, ceiling - 4, width + 6, 2, 5)
    for (let i = 0; i < width; i += 9) {
      box(left + i, ceiling - 8, 9, 5, i % 2 ? '#8b3534' : '#c85139')
      box(left + i, ceiling - 8, 9, 1, '#ffac5a')
    }
    const x = mid - 13,
      door = windowH + 11
    bevel(x, ceiling - 1, 26, door, navy, steel, soot)
    shade(x + 2, ceiling + 1, 22, door - 4, '#f5b550', '#815040')
    box(x + 4, ceiling + 13, 16, 8, '#f9d48d')
    box(x + 4, ceiling + 16, 16, 2, '#bd5537')
    box(x + 21, ceiling + 24, 2, 9, deep)
    box(x + 1, ceiling + door - 15, 22, 14, navy)
    box(left - 2, horizon - 4, width + 4, 4, '#868aaa')
    speck(left, top + 4, width, height, 470, ['#561a0f17', '#fdd48730'])
    if (height > 64) text(mid, top + height * 0.19, '值 班 室', 11, '#ffe9ac')
  }

  function pavement(p, horizon, night) {
    const { w, h, ctx, pick, one, box, ellipse, shade, poly, speck, line } = p
    const depth = h - horizon
    shade(0, horizon, w, depth, night ? '#273350' : '#506492', night ? '#0b1326' : '#101e37')
    ctx.save()
    ctx.translate(0, horizon * 2)
    ctx.scale(1, -1)
    ctx.globalAlpha = 0.35
    ctx.drawImage(ctx.canvas, 0, horizon * 0.1, w, horizon * 0.9, 0, horizon * 0.1, w, horizon * 0.9)
    ctx.restore()
    for (let i = 0; i < w * depth * 0.19; i++) {
      let x = pick(w),
        y = pick(depth)
      const v = y / depth
      const size = pick(2 + v * 8)
      const col = one(['#19284454', '#0d19377c', '#53649056', '#8996be39', '#7287ac24'])
      box(x, horizon + y, 1 + size, 1, col)
    }
    const lamps = [
      [0.095, '#ffa74c'],
      [0.346, '#ffb452'],
      [0.438, '#ffb354'],
      [0.511, '#fff494'],
      [0.569, '#fe9740'],
      [0.654, '#ffba65'],
      [0.89, '#67e4f5'],
    ]
    for (const [u, c] of lamps) {
      let x = Math.round(w * u)
      for (let i = 0; i < 460; i++) {
        const v = pick(depth * 0.99)
        const a = pick(15 + v * 0.2) - 7 - v * 0.1
        box(
          x + a + pick(12) - 6,
          horizon + v,
          2 + pick(v * 0.04 + 2),
          1,
          c + one(['3d', '26', '3d', '16', '0f', '65'])
        )
      }
    }
    for (const s of [-1, 1]) {
      const edge = s < 0 ? 0 : w
      for (let i = 0; i < 400; i++) {
        const y = pick(depth)
        const x = edge - (pick(26) + 12 * (1 - y / depth)) * s
        ellipse(x, horizon + y, 1 + pick(8), 1 + pick(3), one([tin, '#7b9ac8', '#7285b0', '#b9c9e3']))
      }
      const x = edge - s * 44
      poly([x, horizon, edge - s * 13, horizon, edge - s * 18, h, edge - s * 69, h], '#aac4e337')
      for (let j = 0; j < 7; j++) line(x - s * j, horizon, edge - s * (60 + j), h, '#1b2f4a69')
    }
    for (let i = 0; i < 4; i++) {
      const x = ((i + 0.5) / 4) * w
      line(x, horizon, x + 35, h, '#10214049', 3)
      line(x - 2, horizon, x + 31, h, '#8ba6c236')
    }
    for (let i = 0; i < w; i += 3) ellipse(i, horizon, 2 + pick(6), 1 + pick(4), one([tin, ice, '#9cadd0']))
    speck(0, horizon - 1, w, 8, w * 0.8, ['#8daacf', '#d0e1ff', '#889fc5'], 1, 3)
  }

  function roof(p, horizon) {
    const { w, h, box, shade, cap, poly, pick, line, one, speck, bevel, halo, rivet, curve } = p
    const front = Math.round(h * 0.145)
    const deepEdge = front + Math.min(38, Math.round(h * 0.084))
    const back = front + Math.min(78, Math.round(h * 0.18))
    const inset = w * 0.105
    for (const corner of [inset, w - inset]) {
      const x = corner - 7
      box(x - 3, back - 2, 19, horizon - back + 16, soot)
      shade(x, back, 13, horizon - back + 12, '#fcdab0', '#565875', true)
      for (let i = 0; i < 4; i++) {
        const y = horizon - 36 + i * 12
        poly([x - 1, y, x + 14, y - 6, x + 14, y, x - 1, y + 6], '#252932')
        poly([x - 1, y + 6, x + 14, y, x + 14, y + 6, x - 1, y + 12], '#db8734')
      }
      line(x + 1, back, x + 1, horizon - 35, '#ffedc7')
      speck(x, back, 13, horizon - back, 100, ['#343f5852', '#fddcab77'])
      box(x - 4, horizon + 10, 21, 7, soot)
      cap(x - 4, horizon + 11, 21, 2, 1)
      box(x - 2, back + 10, 17, 13, deep)
      box(x, back + 12, 12, 8, '#c4472d')
      box(x + 2, back + 15, 8, 2, '#ffe5a7')
    }
    poly([0, deepEdge - 7, w, deepEdge - 7, w - inset, back, inset, back], soot)
    poly([6, deepEdge, w - 6, deepEdge, w - inset, back - 3, inset, back - 3], '#46506a')
    for (let x = 4; x < w; x += 14) {
      const X = x + (w * 0.5 - x) * 0.21
      line(x, deepEdge, X, back, deep, 2)
      line(x + 3, deepEdge, X + 2, back, '#c9bda87c')
    }
    for (let t = 0; t < 3; t++) {
      const y = deepEdge + ((back - deepEdge) * t) / 3
      const x = (inset * t) / 3
      box(x, y, w - x * 2, 2, deep)
    }
    for (let j = 0; j < 6; j++) {
      const x = (0.091 + j * 0.164) * w
      const width = Math.min(49, Math.round(w * 0.086))
      const y = deepEdge + 5
      box(x - width / 2 - 3, y - 3, width + 5, 10, soot)
      box(x - width / 2 - 2, y - 2, width + 3, 7, steel)
      box(x - width / 2, y, width, 5, '#ffc979')
      box(x - width / 2, y + 1, width, 3, '#fff4cf')
      halo(x, y, width * 0.78, '#fd9f36', 0.44)
      for (let i = 0; i < horizon - y; i++) {
        const n = width / 2 + i * 0.59
        box(x - n, y + 5 + i, n * 2, 1, '#ffcc6e' + (i < 28 ? '17' : i < 60 ? '0f' : '08'))
      }
    }
    box(0, front, w, deepEdge - front, soot)
    shade(0, front + 1, w, deepEdge - front - 4, '#496080', '#15283e')
    box(0, front + 5, w, 8, '#bc4b3d')
    box(0, front + 6, w, 2, '#ff8850')
    box(0, front + 13, w, 2, '#ffc366')
    box(0, deepEdge - 11, w, 4, '#187e8b')
    box(0, deepEdge - 10, w, 1, mint)
    box(0, deepEdge - 5, w, 1, '#8eabc7')
    for (let i = 0; i < w; i += 24) {
      box(i, front, 1, deepEdge - front - 4, '#1322468c')
      box(i + 1, front, 1, deepEdge - front - 4, '#cddcf423')
      if (i % 48 === 0) rivet(i + 3, deepEdge - 14)
    }
    speck(0, front, w, deepEdge - front, w * 1.5, ['#241b312f', '#edb76648', '#8fbbce3f'])
    cap(0, front + 2, w, 4, 9)
    for (let i = 0; i < w; i += 5) {
      if (!pick(4)) box(i, deepEdge + 1, 1, pick(7) + 1, one([tin, ice]))
    }
    for (const x of [w * 0.28, w * 0.72]) {
      curve(x, deepEdge + 2, x + 23, back, 4, soot, 2)
      bevel(x + 17, back - 2, 15, 6, steel, soot, navy)
      box(x + 19, back + 1, 7, 1, '#ff7835')
    }
    const x = w / 2,
      y = front - 6,
      sw = Math.min(w * 0.42, 176)
    box(x - sw / 2 - 3, y - 3, sw + 6, deepEdge - y + 11, soot)
    bevel(x - sw / 2, y, sw, deepEdge - y + 5, tin, steel, '#0e2938')
    bevel(x - sw / 2 + 3, y + 3, sw - 6, deepEdge - y - 1, '#565957', '#69787c', '#142137')
    box(x + sw * 0.26, y + 8, sw * 0.18, deepEdge - y - 11, '#ae3929')
    box(x + sw * 0.26, y + 8, sw * 0.18, 1, '#ffc780')
    for (let i = 0; i < 6; i++) box(x - sw * 0.43 + pick(sw * 0.75), y + pick(20), 1, 1, '#8bb5cd69')
    cap(x - sw / 2 - 3, y - 1, sw + 6, 4, 6)
    const cx = x - sw * 0.35,
      cy = (y + deepEdge) / 2
    poly(
      [
        cx - 15,
        cy + 10,
        cx - 3,
        cy - 5,
        cx + 5,
        cy,
        cx + 17,
        cy - 11,
        cx + 6,
        cy + 7,
        cx - 3,
        cy + 2,
        cx - 9,
        cy + 11,
      ],
      '#ff9333'
    )
    line(cx - 13, cy + 8, cx - 3, cy - 5, '#ffec89', 2)
    line(cx + 5, cy, cx + 16, cy - 11, '#ffdc68')
  }

  function groundMarks(p) {
    const { w, h, box, line, poly, pick, one, ellipse } = p
    const base = h * 0.57
    const d = h * 0.44
    for (let i = 0; i < 4; i++) {
      const r = i / 3 - 0.5
      const x = w * (0.5 + r * 0.84),
        X = w * (0.5 + r * 1.25)
      line(x, base, X, h, '#0c213d', 4)
      line(x, base, X, h, '#d9decc', 2)
      for (let j = 0; j < 58; j++) {
        const f = pick(d * 0.77)
        box(x + ((X - x) * f) / d - 1, base + f, 1 + pick(4), 1, '#172140a1')
      }
    }
    for (let i = 0; i < 3; i++) {
      const x = w * (0.5 + (i - 1) * 0.317)
      const y = h * 0.747
      const width = Math.min(30, w * 0.044)
      poly(
        [
          x - width,
          y,
          x,
          y - 13,
          x + width,
          y,
          x + width * 0.35,
          y,
          x + width * 0.51,
          y + 13,
          x - width * 0.51,
          y + 13,
          x - width * 0.35,
          y,
        ],
        '#b7c5c9bb'
      )
      for (let j = 0; j < 38; j++)
        box(x + pick(width) - width / 2, y + pick(20) - 8, pick(6), 1, one(['#e7e3d895', '#182c536c']))
    }
    for (let i = 0; i < 50; i++) {
      const x = pick(w),
        y = base + pick(17)
      ellipse(x, y, 2 + pick(8), 1, '#bacae030')
    }
  }

  function landscape(canvas, seed, night, yard = true) {
    const p = pen(canvas, seed)
    const { h, w } = p
    const horizon = Math.round(h * 0.52)
    skyline(p, night, horizon)
    powerLine(p, -5, h * 0.068, w * 0.4, h * 0.125)
    powerLine(p, w * 0.73, h * 0.053, w * 0.981, h * 0.086)
    storefront(p, horizon)
    roof(p, horizon)
    pavement(p, horizon, night)
    if (yard) groundMarks(p)
    p.grain(10)
  }
  globalThis.ForecourtPixels = Object.freeze({ pen, landscape })
})()

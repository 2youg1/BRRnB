;(() => {
  'use strict'
  function create(canvas, seed, w = 768, h = 432) {
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingEnabled = false
    const round = Math.round
    let state = seed | 0
    function rand(n) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0
      return Math.floor((state / 4294967296) * n)
    }
    const pick = (palette) => palette[rand(palette.length)]
    const rect = (x, y, dx, dy, ink) => {
      ctx.fillStyle = ink
      ctx.fillRect(round(x), round(y), round(dx), round(dy))
    }
    const dot = (x, y, ink) => rect(x, y, 1, 1, ink)
    function line(x, y, x2, y2, ink, thick = 1, gap = 0) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y))))
      const offset = (thick - 1) >> 1
      ctx.fillStyle = ink
      for (let i = 0; i <= n; i++) {
        if (gap && Math.floor(i / gap) % 2) continue
        ctx.fillRect(round(x + (i * (x2 - x)) / n) - offset, round(y + (i * (y2 - y)) / n) - offset, thick, thick)
      }
    }
    function path(pts, ink, thickness = 1) {
      for (let j = 2; j < pts.length; j += 2) line(pts[j - 2], pts[j - 1], pts[j], pts[j + 1], ink, thickness)
    }
    function shape(pts, ink) {
      let lo = Infinity,
        hi = -Infinity
      for (let i = 1; i < pts.length; i += 2) {
        lo = Math.min(lo, round(pts[i]))
        hi = Math.max(hi, round(pts[i]))
      }
      ctx.fillStyle = ink
      for (let y = lo; y < hi; y++) {
        const xs = []
        for (let i = 0, prev = pts.length - 2; i < pts.length; prev = i, i += 2) {
          const a = pts[i + 1],
            b = pts[prev + 1]
          if (a < y + 0.5 !== b < y + 0.5)
            xs.push(round(pts[i] + ((pts[prev] - pts[i]) * (y + 0.5 - a)) / (b - a)))
        }
        xs.sort((a, b) => a - b)
        for (let i = 0; i < xs.length - 1; i += 2) ctx.fillRect(xs[i], y, xs[i + 1] - xs[i], 1)
      }
    }
    function ellipse(x, y, a, b, ink) {
      ctx.fillStyle = ink
      for (let j = -b; j <= b; j++) {
        const radius = round(a * Math.sqrt(Math.max(0, 1 - (j / b) ** 2)))
        ctx.fillRect(round(x) - radius, round(y + j), radius * 2 + 1, 1)
      }
    }
    function patch(x, y, width, height, palette, amount, size = 2, depth = 1) {
      for (let i = 0; i < amount; i++) {
        const a = rand(width),
          b = rand(height)
        rect(
          x + a,
          y + b,
          Math.min(width - a, 1 + rand(size)),
          Math.min(height - b, 1 + rand(depth)),
          pick(palette)
        )
      }
    }
    function fade(x, y, dx, dy, a, b, vertical = true) {
      const tint = ctx.createLinearGradient(x, y, vertical ? x : x + dx, vertical ? y + dy : y)
      tint.addColorStop(0, a)
      tint.addColorStop(1, b)
      rect(x, y, dx, dy, tint)
    }
    function halo(x, y, radius, color) {
      const hot = ctx.createRadialGradient(x, y, 0, x, y, radius)
      hot.addColorStop(0, color)
      hot.addColorStop(1, color.slice(0, 7) + '00')
      rect(x - radius, y - radius, radius * 2, radius * 2, hot)
    }
    function label(x, y, text, size, ink, align = 'center') {
      ctx.save()
      ctx.font = size + 'px "Fusion Pixel SC",monospace'
      ctx.fillStyle = ink
      ctx.textAlign = align
      ctx.textBaseline = 'middle'
      ctx.fillText(text, round(x), round(y))
      ctx.restore()
    }
    function placed(x, y, k, fn) {
      ctx.save()
      ctx.translate(round(x), round(y))
      ctx.scale(k, k)
      fn()
      ctx.restore()
    }
    function clip(pts, fn) {
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(pts[0], pts[1])
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
      ctx.closePath()
      ctx.clip()
      fn()
      ctx.restore()
    }
    return {
      ctx,
      w,
      h,
      rand,
      pick,
      rect,
      dot,
      line,
      path,
      shape,
      ellipse,
      patch,
      fade,
      halo,
      label,
      placed,
      clip,
    }
  }
  const districts = new Map()
  function image(loc) {
    const n = Math.floor(loc / 4)
    if (!districts.has(n)) {
      const backdrop = new Image()
      backdrop.src = 'art/streets' + n + '.png'
      districts.set(n, backdrop)
    }
    return districts.get(n)
  }
  function district(p, s, x, y, w, h, day = false) {
    const art = image(s.loc)
    if (!art.naturalWidth) return
    const sw = Math.floor(art.naturalWidth / 2),
      sh = Math.floor(art.naturalHeight / 2)
    const sx = sw * (s.loc % 2),
      sy = sh * Number(s.loc % 4 >= 2)
    p.ctx.drawImage(art, sx + 1, sy + 1, sw - 2, Math.floor(sh * 0.86), x, y, w, h)
    p.fade(x, y, w, h, day ? '#96c7f27d' : '#0c1a4c2c', day ? '#e6e6e83d' : '#131a3731')
  }
  globalThis.CampPixel = Object.freeze({ create, district, image })
})()

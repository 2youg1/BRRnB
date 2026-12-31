import { canvas as getCanvas, element } from './room-elements.ts'
import { context2d } from './camp-pixel.ts'
type Road = [number, number, number, number, number]
type ImageFrame = { key: string; focus: number }
type Sky = { stage: string; sky: string; still: boolean; reduced: boolean }
type Dependencies = {
  Atlas: { paint(ctx: CanvasRenderingContext2D, t: number, sky: string): void }
  Masthead?: { current(): (ImageFrame & { sky: string; wind: number }) | null | undefined }
  Coda?: { current(): ImageFrame | null | undefined }
}
export function createAmbient(deps: Dependencies) {
  const canvas = getCanvas(document, '#ambient'),
    g = context2d(canvas)
  const q = (n: number) => (((Math.sin(n * 137.82) * 3802) % 1) + 1) % 1
  const pixels = Array.from({ length: 420 }, (_, i) => [q(i + 2), q(i + 23), q(i + 74), q(i + 12)])
  let w = 0,
    h = 0,
    time = 0,
    last = 0,
    key = 0,
    wind = 0,
    goal = 0
  function resize() {
    w = canvas.width = Math.floor(innerWidth / 2)
    h = canvas.height = Math.floor(innerHeight / 2)
  }
  addEventListener('resize', resize)
  resize()
  window.addEventListener('pointermove', (e) => {
    goal = (16 * e.clientX) / innerWidth - 8
  })
  const lights = new Map<string, HTMLCanvasElement>()
  function flare(x: number, y: number, r: number, c: string, v: number) {
    if (v <= 0) return
    if (r === 4 || r === 5) {
      const k = r + c
      let lamp = lights.get(k)
      if (!lamp) {
        lamp = document.createElement('canvas')
        lamp.width = lamp.height = 2 * r
        const ctx = context2d(lamp)
        const f = ctx.createRadialGradient(r, r, 0, r, r, r)
        f.addColorStop(0, c)
        f.addColorStop(1, 'transparent')
        ctx.fillStyle = f
        ctx.fillRect(0, 0, 2 * r, 2 * r)
        lights.set(k, lamp)
      }
      g.globalAlpha = v
      g.drawImage(lamp, Math.round(x - r), Math.round(y - r))
      return
    }
    const f = g.createRadialGradient(x, y, 0, x, y, r)
    f.addColorStop(0, c)
    f.addColorStop(1, 'transparent')
    g.globalAlpha = v
    g.fillStyle = f
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function traffic(t: number, roads: Road[]) {
    for (const [x, y, b, c, n] of roads) {
      for (let i = 0; i < n; i++) {
        const forward = i % 2 === 0
        const u = (t / (8 + q(i) * 11) + q(i + 3)) % 1
        if (u > 0.85) continue
        const f = forward ? u / 0.85 : 1 - u / 0.85
        const px = Math.floor((x + (b - x) * f) * w),
          py = Math.floor((y + (c - y) * f) * h) + (forward ? 1 : -1)
        const color = forward ? '#ffe7bb' : '#ff7051'
        g.globalAlpha = 0.84
        g.fillStyle = '#344560'
        g.fillRect(px - 2, py - 1, 5, 2)
        g.fillStyle = color
        g.fillRect(px + (forward ? 2 : -2), py, 2, 1)
        flare(px + (forward ? 2 : -2), py, 5, color, 0.48)
      }
    }
  }
  const lightMap: Record<string, number[]> = {
    title: [0.674, 0.514, 0.63, 0.657],
    arrival: [0.521, 0.377],
    port: [0.675, 0.494],
    alley: [0.674, 0.523, 0.63, 0.656],
    built: [0.718, 0.526],
    empty: [0.724, 0.454],
    freeze: [0.88, 0.138],
    electric: [0.67, 0.525, 0.624, 0.651],
    school: [0.653, 0.521],
    rail: [0.674, 0.512, 0.628, 0.645],
    neon: [0.69, 0.523, 0.654, 0.641],
  }
  const highways: Record<string, Road[]> = {
    title: [[0.551, 0.4, 0.966, 0.323, 8]],
    port: [[0.797, 0.206, 0.968, 0.143, 5]],
    built: [[0.552, 0.412, 0.964, 0.341, 8]],
    empty: [[0.555, 0.394, 0.966, 0.322, 8]],
    freeze: [[0.655, 0.405, 0.96, 0.332, 4]],
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  function masthead(t: number, m: ImageFrame) {
    const sw = Math.max(w, (h * 1672) / 941),
      sh = (sw * 941) / 1672
    const x0 = ((w - sw) * m.focus) / 100,
      y0 = (h - sh) / 2
    const roads = highways[m.key]
    if (roads) {
      g.save()
      g.translate(x0, y0)
      g.scale(sw / w, sh / h)
      traffic(t, roads)
      g.restore()
    }
    const [x, y, cup, height] = lightMap[m.key] || lightMap.title
    const pulse = 0.09 + 0.017 * Math.sin(t * 2.1) + 0.011 * Math.cos(t * 3.7)
    flare(x0 + x * sw, y0 + y * sh, sw * 0.082, '#ffc361', pulse)
    if (cup)
      for (let i = 0; i < 4; i++) {
        const a = (t * 0.32 + i * 0.25) % 1
        const dx = Math.sin(2 * t + a * 7) * a * 3 - 4 * a
        const size = sw * (0.003 + 0.009 * a)
        flare(x0 + cup * sw + dx, y0 + (height - 0.064 * a) * sh, size, '#ffe3c7', 0.185 * Math.sin(a * Math.PI))
      }
    if (m.key === 'electric') {
      flare(x0 + 0.959 * sw, y0 + 0.641 * sh, sw * 0.019, '#76fcf3', 0.23 + 0.19 * Math.cos(t * 1.7))
    }
    if (m.key === 'port' || m.key === 'empty') {
      g.fillStyle = '#ffbc6e'
      for (let i = 0; i < 55; i++) {
        const a = q(i)
        const fx = m.key === 'port' ? 0.347 + 0.169 * a : 0.425 + 0.101 * a
        const fy = (m.key === 'port' ? 0.486 : 0.475) + q(i + 27) * 0.111
        const flicker = (1 + Math.sin(t * 2.8 + i * 9)) / 2
        g.globalAlpha = 0.38 * flicker
        g.fillRect(
          Math.round(x0 + sw * fx + 3 * flicker),
          Math.round(y0 + sh * fy),
          1 + Math.floor(4 * flicker),
          1
        )
      }
    }
    if (m.key === 'rail') {
      const x = 0.385 + 0.272 * ((t / 14) % 1)
      if (x < 0.546)
        for (let k = 0; k < 3; k++) {
          flare(x0 + sw * (x - 0.0075 * k), y0 + sh * (0.383 - (x - 0.385) * 0.205), 3, '#ffe2a2', 0.38)
        }
    }
  }
  const lastLamps: Record<string, [number, number, number, string]> = {
    lost: [0.759, 0.531, 0.073, '#ffb366'],
    frost: [0.754, 0.296, 0.086, '#ffc785'],
    hunger: [0.701, 0.23, 0.09, '#ff8043'],
    fatigue: [0.758, 0.212, 0.08, '#ff944f'],
    air: [0.894, 0.367, 0.055, '#ff9740'],
    health: [0.526, 0.067, 0.075, '#b1ffed'],
    spring: [0.404, 0.284, 0.12, '#ffbc68'],
  }
  function closeup(t: number, m: ImageFrame) {
    const compact = w / h <= 0.8 || (w <= 390 && w / h <= 1.2)
    const hh = compact ? h * 0.62 : h
    const sw = Math.max(w, (hh * 1672) / 941),
      sh = (sw * 941) / 1672
    const x0 = ((w - sw) * m.focus) / 100,
      y0 = (hh - sh) / 2
    const [fx, fy, r, color] = lastLamps[m.key]
    const point = (x: number, y: number, size: number, c: string, a: number) =>
      flare(x0 + x * sw, y0 + y * sh, size, c, a)
    const breath = (1 + Math.sin(t * 0.77)) / 2
    point(fx, fy, r * sw, color, 0.073 + 0.058 * breath)
    if (m.key === 'air') {
      const sweep = Math.max(0, Math.cos(t * 2.5)) ** 6
      point(fx, fy, sw * 0.038, color, 0.21 * sweep)
      point(0.727, 0.514, sw * 0.048, '#86cee0', 0.074 + 0.025 * breath)
      point(0.738, 0.87, sw * 0.063, '#68b4ce', 0.032 + 0.012 * breath)
    }
    if (m.key === 'health') {
      for (let i = 0; i < 3; i++) {
        point(0.461 - i * 0.017, 0.278 + 0.102 * i, sw * (0.027 - 0.003 * i), color, 0.045 + 0.06 * breath)
      }
    }
    if (m.key === 'lost' || m.key === 'frost') {
      const rain = m.key === 'lost'
      g.fillStyle = rain ? '#cadcf5' : '#c0d7ee'
      for (let j = 0; j < (rain ? 156 : 60); j++) {
        const [a, b, z] = pixels[j]
        const x = (a + t * (rain ? 0.026 : 0.011) * (z + 0.2)) % 1
        const y = (b + t * (rain ? 0.52 : 0.034) * (z + 0.32)) % 1
        if (!rain && x > 0.42) continue
        const xs = x0 + x * sw,
          ys = y0 + y * sh
        if (ys > hh * 0.85 || xs < w * 0.32) continue
        g.globalAlpha = (rain ? 0.095 : 0.24) * Math.min(1, z + 0.14)
        g.fillRect(xs | 0, ys | 0, 1, rain ? 5 : 1)
      }
    }
    if (m.key === 'hunger' || m.key === 'spring') {
      const spring = m.key === 'spring'
      for (let i = 0; i < 6; i++) {
        const rise = (t * 0.23 + i / 6) % 1
        const dx = (Math.cos(2 * t + rise * 5) * 0.007 - 0.017) * rise
        point(
          (spring ? 0.697 : 0.683) + dx,
          (spring ? 0.54 : 0.548) - rise * 0.098,
          sw * (0.005 + rise * 0.009),
          '#fff3ce',
          0.138 * Math.sin(Math.PI * rise)
        )
      }
    }
    if (m.key === 'spring' || m.key === 'fatigue') {
      const spring = m.key === 'spring'
      for (let j = 0; j < 60; j++) {
        const [a, b, z] = pixels[j]
        const x = spring ? 0.422 + 0.215 * a : 0.364 + 0.195 * a
        const y = spring ? 0.441 + 0.158 * b : 0.482 + 0.146 * b
        const v = (Math.sin(t * (0.7 + 2 * z) + j * 45) + 1) / 2
        g.globalAlpha = 0.47 * v
        g.fillStyle = spring ? '#ffd29a' : '#cfeadb'
        g.fillRect((x0 + sw * x + v * 4) | 0, (y0 + y * sh) | 0, 1 + Math.floor(4 * v), 1)
      }
    }
  }
  const scene = element(document, '#scene')
  let data: Sky = { stage: '', sky: '', still: false, reduced: false }
  function paint(now: number) {
    key = 0
    if (document.hidden) return
    if (!data.still) key = requestAnimationFrame(paint)
    if (data.stage === 'city' && scene.inert && !data.still) return
    if (now - last < (scene.inert ? 100 : 32) && !data.still) return
    time += Math.min(0.13, (now - last) / 1000)
    last = now
    const { stage, sky, still } = data
    g.clearRect(0, 0, w, h)
    if (!stage || still) return
    wind += (goal - wind) * 0.03
    const t = time
    const opening = stage === 'title' ? deps.Masthead?.current() : null
    if (opening) masthead(t, opening)
    if (stage === 'end') {
      const last = deps.Coda?.current()
      if (last) closeup(t, last)
      return
    }
    if (stage === 'city') {
      g.save()
      g.globalAlpha = 1
      deps.Atlas.paint(g, t, sky)
      g.restore()
      return
    }
    if (stage === 'porch') {
      const sw = Math.max(w, (h * 1672) / 941),
        sh = (sw * 941) / 1672
      const x = (w - sw) / 2 + 0.567 * sw,
        y = (h - sh) / 2 + 0.49 * sh
      flare(x, y, sw * 0.037, '#ff9c31', 0.25 + 0.05 * Math.sin(t * 1.6))
      flare(x - 2, (h - sh) / 2 + 0.858 * sh, sw * 0.034, '#ffa04d', 0.16 + 0.043 * Math.sin(t * 1.2))
    }
    const office = stage === 'office'
    let count = 185
    if (opening) {
      const frozen = opening.key === 'freeze'
      count = sky === '冻雨' ? 285 : sky === '小雪' ? (frozen ? 246 : 160) : frozen ? 51 : 0
    } else if (office) count = 52
    else if (stage === 'porch') count = sky === '冻雨' ? 355 : sky === '小雪' ? 225 : 0
    const rain = (stage === 'porch' || !!opening) && sky === '冻雨'
    const drift = opening ? Math.min(24, opening.wind * 1.8) : 0
    for (let i = 0; i < count; i++) {
      const [a, b, z, v] = pixels[i],
        size = office ? 1 : 1 + Math.floor(z * z * 2.1)
      const dx = (office ? 2 : 10) * Math.sin(t * 0.62 + v * 31) + wind * z
      const x = Math.floor((a * w + t * (office ? 1 : rain ? 35 : 5 + 12 * v + drift * z) + dx + w) % w)
      const y = Math.floor((b * h + (office ? 1.7 + v : rain ? 230 + v * 62 : 8 + z * z * 34) * t) % h)
      g.fillStyle = office ? '#ffeebc' : '#e1f4ff'
      g.globalAlpha = (0.21 + z * 0.52) * (0.73 + Math.sin(t + i) * 0.24)
      if (rain) {
        g.fillRect(x, y, 1, 3)
        g.fillRect(x + 1, y + 3, 1, 3)
      } else g.fillRect(x, y, size, size)
    }
  }
  calm.addEventListener('change', () => {
    if (data.stage === 'title' || data.stage === 'end') animateCity(data.stage, data.sky, data.reduced)
  })
  document.addEventListener('visibilitychange', () => {
    if (!key) paint(performance.now())
  })
  function animateCity(stage: string, sky: string, still: boolean) {
    const opening = stage === 'title' ? deps.Masthead?.current() : null
    data = {
      stage,
      sky: opening?.sky || sky,
      still: still || ((!!opening || stage === 'end') && calm.matches),
      reduced: still,
    }
    if (key) cancelAnimationFrame(key)
    paint(performance.now())
  }

  return animateCity
}

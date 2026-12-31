import { context2d, type Ink } from './camp-pixel.ts'
import type { WorldState } from './state'
type State = Pick<WorldState, 'seed' | 'loc' | 't'>
export type Brush = ReturnType<typeof brush>

const i = Math.round
const noise = (n: number) => {
  n = n ^ 61 ^ (n >>> 16)
  n = Math.imul(n ^ (n >>> 11), 0x85ebca6b)
  n = Math.imul(n ^ (n >>> 5), 0x27d4eb2d)
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296
}
const random =
  (seed = 331) =>
  (max = 1) =>
    Math.floor(noise(++seed) * max)
const off = (w: number, h: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = i(w)
  canvas.height = i(h)
  return canvas
}
function brush(canvas: HTMLCanvasElement) {
  const c = context2d(canvas)
  c.imageSmoothingEnabled = false
  function r(x: number, y: number, w: number, h: number, color: Ink = c.fillStyle) {
    if (color) c.fillStyle = color
    c.fillRect(i(x), i(y), Math.max(1, i(w)), Math.max(1, i(h)))
  }
  function l(x: number, y: number, u: number, v: number, color: Ink, size = 1) {
    c.fillStyle = color
    const n = Math.max(Math.abs(u - x), Math.abs(v - y))
    if (n < 1) return r(x, y, size, size)
    const dx = (u - x) / n,
      dy = (v - y) / n
    for (let j = 0; j <= n; j++) r(x + dx * j, y + dy * j, size, size)
  }
  function strip(color: Ink, points: number[], width = 1) {
    for (let j = 2; j < points.length; j += 2)
      l(points[j - 2], points[j - 1], points[j], points[j + 1], color, width)
  }
  function p(color: Ink, ...points: number[]) {
    c.fillStyle = color
    c.beginPath()
    for (let j = 0; j < points.length; j += 2) c.lineTo(i(points[j]), i(points[j + 1]))
    c.closePath()
    c.fill()
  }
  function oval(x: number, y: number, a: number, b: number, color: Ink) {
    c.fillStyle = color
    a = Math.max(1, i(a))
    b = Math.max(1, i(b))
    for (let k = -b; k <= b; k++) {
      const half = i(a * Math.sqrt(1 - (k * k) / (b + 0.23) ** 2))
      r(x - half, y + k, half * 2 + 1, 1)
    }
  }
  function ring(x: number, y: number, a: number, b: number, width: number, color: Ink) {
    c.fillStyle = color
    a = Math.max(1, i(a))
    b = Math.max(1, i(b))
    for (let k = -b; k <= b; k++) {
      const outer = i(a * Math.sqrt(1 - (k * k) / (b + 0.23) ** 2))
      const inner =
        Math.abs(k) > b - width ? 0 : i((a - width) * Math.sqrt(1 - (k * k) / (b - width + 0.23) ** 2))
      if (inner <= 0) r(x - outer, y + k, outer * 2 + 1, 1)
      else {
        r(x - outer, y + k, outer - inner + 1, 1)
        r(x + inner, y + k, outer - inner + 1, 1)
      }
    }
  }
  function glow(x: number, y: number, radius: number, color: string, strength = 0.5) {
    c.save()
    c.globalAlpha = strength
    const shade = c.createRadialGradient(i(x), i(y), 0, i(x), i(y), radius)
    shade.addColorStop(0, color)
    shade.addColorStop(1, color + '00')
    r(x - radius, y - radius, radius * 2, radius * 2, shade)
    c.restore()
  }
  function grad(x: number, y: number, w: number, h: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, y, 0, y + h)
    colors.forEach((color, j) => g.addColorStop(j / (colors.length - 1), color))
    r(x, y, w, h, g)
  }
  function grit(
    x: number,
    y: number,
    w: number,
    h: number,
    n: number,
    tint = '#cee5ff1e',
    shade = '#00163724',
    size = 1
  ) {
    const rand = random(i(x) + 31 * i(y))
    for (let j = 0; j < n; j++) r(x + rand(w), y + rand(h), 1 + rand(size), 1, j % 2 ? tint : shade)
  }
  function ink(str: string, x: number, y: number, size: number, color: Ink, align: CanvasTextAlign = 'center') {
    c.fillStyle = color
    c.font = 'bold ' + Math.max(6, i(size)) + 'px monospace'
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillText(str, i(x), i(y))
  }
  function image(img: HTMLCanvasElement | HTMLImageElement, x: number, y: number, w = img.width, h = img.height) {
    c.drawImage(img, i(x), i(y), Math.max(1, i(w)), Math.max(1, i(h)))
  }
  return { c, r, l, p, oval, ring, glow, grad, strip, grit, ink, image }
}
const dusk = (s: State) => s.t % 86400 > 56600 || s.t % 86400 < 26800
function skyline(s: State, w: number, h: number) {
  const canvas = off(w, h),
    { r, strip, l, grad, grit, glow, oval } = brush(canvas)
  const night = dusk(s)
  const rng = random(typeof s.seed === 'string' ? Number(s.seed + s.loc) : s.seed + s.loc)
  const sky = night ? ['#132446', '#274377', '#6976a9', '#e08489'] : ['#3f6c9c', '#719dbf', '#cfced4', '#ffc491']
  grad(0, 0, w, h, ...sky)
  for (let x = -60; x < w; x += 52 + rng(52)) {
    const y = rng(h * 0.53)
    for (let k = 0; k < 56; k++) {
      const scale = rng(h * 0.07) + 2
      const x0 = x + rng(106),
        y0 = y + Math.sin(x0 * 0.042) * h * 0.07 + rng(8)
      oval(x0, y0, scale * 1.4 + 4, scale * 0.7, night ? '#c8dcff0f' : '#fdf7e520')
    }
  }
  grit(0, 0, w, h, w * h * 0.12, '#d8eaff15', '#2b355513', 3)
  for (let x = 0; x < w;) {
    const base = h * 0.78,
      y = h * (0.19 + rng(32) / 100),
      wid = 7 + rng(16)
    const wall = night ? '#26355b' : '#7890aa'
    r(x, y, wid, h, wall)
    r(x, y, wid * 0.35, h, night ? '#334471' : '#91a1b3')
    if (!rng(3)) {
      r(x + 3, y - 4, wid * 0.4, 5, wall)
      r(x + 4, y - 12, 1, 10, wall)
      r(x + 4, y - 12, 1, 2, '#ff9684')
    }
    for (let a = x + 2; a < x + wid - 1; a += 3)
      for (let b = y + 2; b < base; b += 3) {
        if (!rng(4))
          r(
            a,
            b,
            1 + rng(2),
            1,
            (night ? ['#c8e8ff', '#fff3b3', '#ffc878'] : ['#8494b5', '#b5ccda', '#fcce92'])[rng(3)]
          )
      }
    x += wid + 1 + rng(11)
  }
  grad(0, h * 0.35, w, h * 0.58, '#c9c3d800', night ? '#596195aa' : '#f9b49585')
  let peak = 0
  for (let x = 0; x < w; x++) {
    peak += rng(3) - 1
    const y = h * (0.59 + Math.sin(x * 0.014) * 0.068 + Math.sin(x * 0.053) * 0.054) + peak * 0.53
    r(x, y, 1, h, night ? '#31436b' : '#657b99')
    if (!rng(3)) r(x, y + 1, 2, 1, night ? '#6578a3' : '#aabdd1')
    if (!rng(4)) r(x, y + rng(h * 0.16), 1, 1, '#ffda87')
  }
  const line = night ? '#19263e' : '#455977'
  for (let j = 54; j < w; j += 302) {
    const a = j + 89,
      y = i(h * 0.67),
      top = i(h * 0.19)
    r(a, y, 35, h * 0.22, line)
    r(a + 13, top, 8, y - top + 3, line)
    r(a + 13, top, 2, y - top + 3, '#a77670')
    for (let k = top + 5; k < y; k += 14) r(a + 13, k, 8, 5, night ? '#8087a7' : '#dbcec1')
    r(a + 12, top - 2, 10, 2, line)
    for (let k = 0; k < 38; k++) {
      const b = k * 0.95
      oval(
        a + 17 + b + rng(5),
        top - 4 - k * 0.88 + rng(5),
        2 + b * 0.19,
        2 + b * 0.12,
        night ? '#ccd6ff2b' : '#f5eff12d'
      )
    }
    const low = h * 0.75
    strip(line, [j, low, j, low - 26, j + 35, low - 50, j + 57, low - 46], 2)
    strip(line, [j + 7, low, j + 7, low - 27, j + 35, low - 50])
    l(j + 41, low - 48, j + 41, low - 21, line)
    for (let k = 0; k < 5; k++) l(j + 5 * k, low - 26 - k * 3.6, j + 6 + 5 * k, low - 24 - k * 3.6, line)
    r(j - 12, low - 24, 25, 6, line)
    r(j + 39, low - 23, 4, 5, line)
    r(j + 34, low - 51, 2, 2, '#ff5352')
    const x = j + 185
    r(x, h * 0.42, 3, h * 0.4, line)
    r(x + 56, h * 0.42, 3, h * 0.4, line)
    r(x - 32, h * 0.69, 144, 2, line)
    for (let k = -32; k < 112; k += 5) {
      const top = h * 0.42 + Math.min(Math.abs(k), Math.abs(56 - k)) * 0.75
      l(x + k, h * 0.69, x + (k < 28 ? 1 : 57), top, '#6b7894')
      r(x + k, h * 0.69 - 1, 2, 1, '#ffe8a7')
    }
  }
  for (let x = -8; x < w;) {
    const width = rng(42) + 16,
      y = h * (0.64 + rng(23) / 100)
    r(x, y, width, h, line)
    if (!rng(4)) r(x + 8, y - 5, 7, 6, line)
    r(x, y - 1, width, 1, '#bcd1e7')
    r(x, y + 2, width * 0.37, h, night ? '#2b3957' : '#536989')
    for (let a = x + 3; a < x + width - 3; a += 5)
      for (let b = y + 3; b < h; b += 5) {
        const lit = !rng(night ? 2 : 6)
        r(a, b, 3, 3, lit ? '#f8a85e' : night ? '#172438' : '#31435c')
        if (lit) {
          r(a, b, 2, 1, '#ffecac')
          glow(a, b, 5, '#ff9958', 0.25)
        }
      }
    x += width + 1
  }
  return canvas
}
function store(s: State, w: number, h: number, n = 0) {
  const canvas = off(w, h),
    { r, l, glow, grit, grad, ink } = brush(canvas)
  const rng = random(44 + s.loc + n * 241)
  const wall = ['#455d80', '#8f534f', '#36666e', '#766260', '#37455c'][n % 5]

  r(0, 7, w, h, '#192339')
  r(2, 10, w - 4, h - 12, wall)
  for (let j = 3; j < w - 1; j += 4) {
    r(j, 10, 1, h - 12, '#13243f62')
    r(j + 1, 10, 1, h - 12, '#ffdbbe29')
  }
  r(0, h * 0.28, w, 6, '#22344b')
  r(0, h * 0.28 + 4, w, 1, '#111930')
  r(2, h * 0.28 - 2, w - 4, 2, '#acc2dc')
  r(0, 3, w, 8, '#253451')
  r(0, 8, w, 1, '#111729')
  for (let j = 0; j < w; j += 3) {
    r(j, rng(3), 3, 5, '#9ab6d9')
    r(j, rng(3), 3, 3, '#deedfa')
    if (!rng(8)) r(j, 4, 1, 2 + rng(5), '#ccdff2')
    if (!rng(4)) r(j, h * 0.28, 2, 1 + rng(4), '#d2e6ff')
  }
  const big = n % 2 === 0
  const right = w * (big ? 0.64 : 0.39),
    y = h * 0.38
  r(8, y, right - 8, h - y, '#172138')
  grad(10, y + 3, right - 12, h - y - 5, '#304159', big ? '#7e889e' : '#171e33')
  for (let j = y + 5; j < h - 4; j += 4) r(10, j, right - 12, 1, '#191f397b')
  for (let x = right + 4; x < w - 15; x += 14) {
    r(x, y, 14, h * 0.29, '#172138')
    grad(x + 2, y + 2, 11, h * 0.29 - 4, '#784643', '#ff9952', '#ffdb82')
    for (let j = 0; j < 7; j++) r(x + 2 + rng(8), y + h * 0.24 - rng(3), 2, 2 + rng(3), '#64363599')
    r(x + 6, y, 1, h * 0.29, '#26324e')
    r(x, y + h * 0.13, 13, 1, '#172138')
    glow(x + 6, y + h * 0.19, 16, '#ff9145', 0.35)
  }
  if (big) ink('0' + (n + 1), right * 0.5 + 5, h * 0.69, h * 0.18, '#e9d9bb')
  else ink('24H', w * 0.62, h * 0.19, h * 0.11, '#ffe693')
  for (let x = 18; x < w; x += 48) {
    r(x, h * 0.32, 7, 4, '#223042')
    r(x + 1, h * 0.32 + 3, 5, 2, '#ffdd8b')
    glow(x + 3, h * 0.32 + 5, 19, '#ff9b47', 0.6)
  }
  for (let x = 3; x < w; x += w - 9) {
    r(x, h - 24, 5, 24, '#151f35')
    for (let j = 0; j < 3; j++) l(x, h - 19 + j * 6, x + 4, h - 22 + j * 6, '#fba350', 2)
  }
  grit(0, 9, w, h - 9, w * h * 0.13)
  for (let j = 0; j < w; j += 5) r(j, h - 3 - rng(3), 6, 6, '#b3cbe0')
  return canvas
}
function flakes(g: Brush, w: number, h: number, t: number, count = 115) {
  for (let k = 0; k < count; k++) {
    const depth = noise(k * 37 + 4) + 0.4
    const x = (noise(k * 139 + 81) * w + t * depth * 19) % w
    const y = (noise(k + 71) * h + t * depth * 28) % h
    g.r(x, y, depth, depth, depth > 1.2 ? '#e9f6ffbf' : '#d7ebff66')
  }
}
export const MotorsArt = Object.freeze({ off, brush, dusk, random, noise, skyline, store, flakes })

export type MotorsArtApi = typeof MotorsArt

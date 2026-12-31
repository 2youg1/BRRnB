import { MotorsArt as A, type Brush } from './motors-art.ts'
import { DrivePixels as P, type RoadFrame } from './drive-pixels.ts'
import { CampPixel } from './camp-pixel.ts'
import { canvas as getCanvas } from './room-elements.ts'
import type { MotorsRoadApi } from './motors-road'
import type { MotorpoolApi } from './motorpool'
import type { JourneyApi } from './journey'
import type { WorldState as State } from './state'
import type { Axle } from './driving'
type Motion = ReturnType<JourneyApi['motion']> | null
type Paint = NonNullable<ReturnType<MotorpoolApi['paintwork']>>
type Projection = ReturnType<typeof project>
type Environment = {
  key: string
  type: ReturnType<typeof P.type>
  sky: HTMLCanvasElement
  fronts: HTMLCanvasElement[]
  water: HTMLCanvasElement | null
  asphalt: HTMLCanvasElement
}
type Dependencies = {
  Motorpool: {
    paintwork(s: State): Paint | null
    paintEmblem(ctx: CanvasRenderingContext2D, p: Paint, x: number, y: number, k: number): void
  }
  MotorsRoad: Pick<MotorsRoadApi, 'cone' | 'pedal' | 'dial' | 'steer'>
}
const dark = '#0d1629',
  ink = '#14243b',
  blue = '#577391',
  silver = '#9cb4c7',
  light = '#ffedb3',
  white = '#e6f0ff'
const mix = (x: number, y: number, k: number) => x + (y - x) * k
const clamp = (a: number, b: number, v: number) => Math.max(a, Math.min(b, v))
function project(w: number, h: number, a: Axle, q: RoadFrame, type: string) {
  const small = w / h < 1.35
  const horizon = h * (small ? 0.55 : 0.47)
  const f = Math.min(w * (small ? 0.92 : 0.73), 1.67 * h)
  const fy = Math.max(1.14 * h, Math.min(1.59 * h, f * 1.06))
  const x0 = w * 0.5 - a.drift * f * 0.00044
  const rise = type === 'ridge' ? 0.004 : 0
  const curve = type === 'ramp' ? 1 : type === 'ridge' ? -0.55 : 0
  const bend = (d: number) => curve * Math.min(8, Math.max(0, d - 8) ** 2 * 0.004)
  const X = (x: number, z: number) => x0 + ((x - a.x / 100 + bend(z)) * f) / z
  const Y = (y: number, z: number) => horizon + ((2.1 - y) * fy) / z - rise * fy
  const Z = (z: number) => 5.3 + (z - a.z / 100) * 0.64
  const patch = (g: Brush, pts: readonly [number, number][], color: string) =>
    g.p(color, ...pts.flatMap(([x, z]) => [X(x, Z(z)), Y(0, Z(z))]))
  return { w, h, X, Y, Z, patch, horizon, f, fy, x0, small }
}
let cache: Environment | undefined
function environment(s: State, q: RoadFrame, w: number, h: number, art: HTMLImageElement) {
  const type = P.type(q)
  const k = [w, h, q.night, q.w.storm, q.ice, q.zone, type, P.ready(art), Math.floor(s.t / 3600)].join('|')
  if (cache?.key === k) return cache
  cache = {
    key: k,
    type,
    sky: P.skyline(s, q, Math.ceil(1.25 * w), Math.ceil(h * 0.57), art),
    fronts: Array.from({ length: 6 }, (_, i) => P.frontage(art, q.zone, i)),
    water: ['port', 'bridge', 'ramp'].includes(type)
      ? P.riverside(Math.ceil(w * 1.2), Math.ceil(h * 0.29), q.night)
      : null,
    asphalt: P.road(q),
  }
  return cache
}
function tarmac(g: Brush, p: Projection, b: Environment, a: Axle, q: RoadFrame) {
  const { w, h, fy, X, Y, Z, horizon, f } = p
  const { r, c, grad, glow } = g
  const night = q.night
  const bridge = b.type === 'bridge' || b.type === 'ramp'
  const tunnel = b.type === 'tunnel'
  const ice = night ? '#789ac3' : '#b9d3e6'
  const shift = Y(0, Infinity)
  grad(0, horizon - 3, w, h, night ? '#475a77' : '#a3b0c8', bridge ? '#284363' : '#9cb1ce', '#202f48')
  if (b.water) g.image(b.water, p.x0 - b.water.width * 0.5, shift)
  for (let y = Math.ceil(shift + 1); y < h; y++) {
    const z = (fy * 2.1) / (y - shift)
    const x = Math.floor(X(-5.62, z))
    const span = Math.ceil((f * 11.24) / z)
    const row = Math.floor(((z - 5.3) / 0.64 + a.z / 100) * 17) & 511
    c.drawImage(b.asphalt, 0, row, 640, 1, x, y, span, 1)
    for (const side of [-1, 1]) {
      const gutter = X(side * 5.58, z)
      if (gutter < 0 || gutter > w) continue
      const tail = Math.ceil((f * (bridge ? 0.87 : 8)) / z)
      const path = side < 0 ? gutter - tail : gutter
      r(path, y, tail, 1, row % 47 < 10 ? '#7c93b4' : ice)
      r(side < 0 ? gutter - (f * 0.33) / z : gutter, y, (f * 0.33) / z, 1, row % 35 < 17 ? light : '#677c92')
      if (!bridge && !tunnel) {
        const scuff = A.noise(row) * tail * 0.38
        r(path + scuff, y, 2 + scuff * 0.7, 1, '#e3edff72')
        if (row % 3 === 0) r(path + scuff, y, 12, 1, '#41648e6a')
      }
    }
  }
  grad(0, horizon - 1, w, (h - horizon) * 0.38, night ? '#8e9ed886' : '#eadfda88', '#acc7e000')
  if (night || tunnel) {
    grad(0, horizon, w, h - horizon, '#15234d11', '#050c2066')
    for (const d of [-1, 1]) {
      const x = w * 0.5 + d * f * 0.115
      const top = h * (q.c.beam ? 0.535 : 0.645)
      for (let y = Math.ceil(top); y < h; y++) {
        const amount = (y - top) / (h - top)
        const spread = f * (0.052 + 0.09 * amount)
        for (let i = 0; i < 5; i++) {
          const size = spread * (0.5 + i * 0.21)
          const dim = clamp(0, 1, amount * 5) * (0.015 + (4 - i) * 0.009) + (q.c.beam ? 0.021 : 0)
          r(x - size, y, size * 2, 1, 'rgba(249,216,138,' + dim + ')')
        }
      }
      glow(x, h * 0.93, h * 0.38, '#f8d789', 0.19)
    }
  }
  for (const d of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const z = Z(5 + j * 14)
      if (z < 2) continue
      const x = X(4.62 * d, z),
        y = Y(0, z)
      const size = Math.min(165, (f * 1.26) / z)
      if (x < 0 || x > w) continue
      glow(x, y, size, '#ffae59', night ? 0.34 : 0.22)
      for (let k = 0; k < 28; k++) {
        const u = (A.noise(k + j) - 0.5) * size * 0.53
        r(
          x + u,
          y + size * (k * 0.033 - 0.22),
          1 + size * 0.23 * A.noise(k),
          1,
          k % 3 ? '#ffc26752' : '#fcdec561'
        )
      }
    }
  }
  if (q.ice) {
    for (let j = 0; j < 51; j++) {
      const z = Z(6 + A.noise(j * 51) * 42)
      if (z < 4) continue
      const x = X(9 * A.noise(j * 11) - 4.5, z),
        y = Y(0, z)
      r(x, y, 1 + (f / z) * 0.6, 1, '#a2e0ff76')
      r(x + 3, y - 2, 2 + (f / z) * 0.27, 1, '#ecffff82')
    }
  }
}
function buildings(
  g: Brush,
  p: Projection,
  env: Environment,
  side: number,
  index: number,
  z: number,
  q: RoadFrame
) {
  const { X, Y, f, w } = p
  const { c, r, l } = g
  const img = env.fronts[(index * 5 + 3 + side + q.zone) % 6]
  if (!img) return
  const near = Math.max(z, 3)
  const far = z + 6.45
  const x = side * 8.55
  const first = X(x, near),
    last = X(x, far)
  if (Math.max(first, last) < 0 || Math.min(first, last) > w) return
  const count = Math.min(180, Math.ceil(Math.abs(first - last)))
  const rise = env.type === 'street' ? 7.2 : 6
  const base = Y(0.18, near),
    roof = Y(rise, near)
  for (let i = 0; i < count; i++) {
    const t = i / count
    const d = 1 / mix(1 / near, 1 / far, t)
    const xx = Math.round(mix(first, last, t))
    const ww = Math.ceil(Math.abs((first - last) / count))
    if (xx + ww < 0 || xx > w) continue
    const sx = Math.floor(((d - z) / 6.45) * (img.width - 1))
    c.drawImage(
      img,
      sx,
      0,
      Math.max(1, Math.min(img.width - sx, Math.ceil(img.width / count))),
      img.height,
      xx,
      Math.round(Y(rise, d)),
      ww + 1,
      Math.ceil(Y(0.18, d) - Y(rise, d))
    )
  }
  const unused = side < 0 ? first - (f * 2.6) / near : first
  r(unused, roof, (f * 2.6) / near, base - roof, q.night ? '#1c2d49' : '#3d4e65')
  for (let n = 0; n < 6; n++) r(unused + (f * 0.38 * n) / near, roof, (f * 0.04) / near, base - roof, '#c5ddff26')
  l(first, roof, last, Y(rise, far), white, 2)
  l(first, base, last, Y(0.18, far), silver, 2)
}
function supports(g: Brush, p: Projection, b: Environment, q: RoadFrame, t: number) {
  const { X, Y, Z, w, f, horizon } = p
  const { r, l, glow, strip } = g
  if (b.type === 'bridge' || b.type === 'ramp') {
    for (const side of [-1, 1]) {
      const x = side * 6.48
      const d = Z(35)
      const top = Y(9, d),
        px = X(x, d)
      for (let i = 0; i < 10; i++) {
        const z = Z(3 + 3 * i)
        if (z < 4) continue
        l(px, top, X(x, z), Y(0.74, z), '#41566a', 1)
        l(px + 1, top, X(x, z) + 1, Y(0.74, z), silver)
      }
      r(px - 5, top, 11, Y(0, d) - top, ink)
      r(px - 3, top, 6, Y(0, d) - top, '#6b7d93')
      r(px - 2, top, 2, Y(0, d) - top, '#b3bfca')
      r(px - 1, top - 4, 3, 3, '#fb583b')
      glow(px, top, 9, '#ff502c', 0.45 + 0.2 * Math.sin(t * 4.6))
      for (let m = 0; m < 6; m++) {
        const y = Y(1.1 + m * 1.34, d)
        r(px - 5, y, 13, 2, dark)
        r(px - 4, y, 2, 1, light)
      }
    }
    r(X(-6.48, Z(35)), Y(8, Z(35)), (f * 12.96) / Z(35), 8, ink)
    r(X(-6.48, Z(35)), Y(8, Z(35)), (f * 12.96) / Z(35), 2, silver)
  }
  if (b.type === 'tunnel') {
    g.grad(0, 0, w, horizon, '#0b1121', '#23304a', '#0b152cb9')
    for (const side of [-1, 1]) {
      const far = Z(119)
      for (let n = 0; n < 18; n++) {
        const yy = n * 0.39
        const band = (z: number) => [X(6 * side, z), Y(yy, z), X(6 * side, z), Y(yy + 0.4, z)]
        const near = 3.1
        const [x, y, x2, y2] = band(far)
        g.p(
          n === 4 ? '#b77253' : n === 5 ? '#c3b194' : n > 10 ? '#273754' : n % 2 ? '#3c5069' : '#364a65',
          ...band(near),
          x2,
          y2,
          x,
          y
        )
        l(x, y, band(near)[0], band(near)[1], '#1524408a')
      }
      for (let j = 1; j < 29; j++) {
        const z = Z(j * 4)
        if (z < 4) continue
        const x = X(6 * side, z)
        l(x, Y(0, z), x, Y(6, z), '#111f39ba')
        if (j % 5 === 0) {
          const size = f / z
          r(x - size * 0.12, Y(3.65, z), size * 0.32, size * 0.61, '#65be93')
          glow(x, Y(3.4, z), size * 0.48, '#55ecb9', 0.3)
          r(x - size * 0.08, Y(3.49, z), size * 0.19, size * 0.04, white)
        }
      }
    }
    const beam = Z(87)
    g.glow(X(0, beam), Y(1.3, beam), (f * 6.8) / beam, '#d4e8ff', 0.85)
    for (let j = 8; j >= 0; j--) {
      const d = Z(4 + 11 * j)
      if (d < 4) continue
      strip(
        '#33415d',
        [
          X(-6, d),
          Y(0, d),
          X(-6, d),
          Y(5, d),
          X(-4, d),
          Y(7, d),
          X(4, d),
          Y(7, d),
          X(6, d),
          Y(5, d),
          X(6, d),
          Y(0, d),
        ],
        Math.min(16, Math.ceil((f * 0.3) / d))
      )
      for (const side of [-1, 1]) {
        const x = X(3.3 * side, d),
          top = Y(6.8, d),
          size = f / d
        r(x, top, size * 0.7, size * 0.14, light)
        glow(x, top, size, '#ffc974')
      }
    }
  }
}
function rows(g: Brush, p: Projection, b: Environment, q: RoadFrame, t: number) {
  const { X, Y, Z, w, f } = p
  const { l, r, glow, strip } = g
  for (const side of [-1, 1]) {
    for (let j = 10; j >= 0; j--) {
      const d = Z(4 + 10 * j)
      if (d + 6.4 < 4.2) continue
      if (b.type === 'street' || (b.type === 'port' && j % 4 === 1)) buildings(g, p, b, side, j, d, q)
      if (d < 3) continue
      const size = f / d
      const pole = side * 6.02
      const x = X(pole, d),
        y = Y(0, d)
      if (x < -2 * size || x > w + 2 * size) continue
      if (b.type === 'ridge' || (b.type === 'port' && j % 2 === 0)) {
        for (let a = 0; a < 3; a++) {
          const xx = X((7.2 + a * 1.17) * side, d + a * 1.47),
            yy = Y(0.06, d + a * 1.47)
          const height = ((4.5 + A.noise(a * 127 + j + side * 13) * 2.8) * f) / (d + a * 1.47)
          g.image(P.evergreen(j + side + 12 + a, q.night), xx - height * 0.29, yy - height, height * 0.59, height)
        }
      }
      if (b.type === 'port' || b.type === 'ridge') {
        const img = P.drift(q.night)
        g.image(img, X(7.34 * side, d) - size * 1.55, Y(0.82, d), size * 3.1, size * 0.87)
        if (j % 3 === 2 && b.type === 'port') {
          g.image(P.crates(q.night), X(7.25 * side, d) - size * 0.7, Y(1.71, d), size * 1.61, size * 1.73)
        }
      }
      const post = side * 5.64
      const next = d + 6.4
      if (b.type !== 'street') {
        for (const h of [0.42, 0.84]) {
          l(X(post, d), Y(h, d), X(post, next), Y(h, next), dark, Math.max(2, Math.floor(size * 0.1)))
          l(X(post, d), Y(h, d), X(post, next), Y(h, next), silver)
        }
        l(X(post, d), Y(0.94, d), X(post, next), Y(0.94, next), white, 2)
      } else if (j % 2 === 0) {
        const img = P.walker(j + side + 2, Math.floor(t * 3 + j) % 4)
        g.image(img, X(side * 7.15, d) - size * 0.58, Y(1.76, d), size, 1.71 * size)
      }
      for (let k = 0; k < 3; k++) {
        const z = d + 2.14 * k
        const bx = X(post, z),
          by = Y(0.88, z)
        const v = f / z
        r(bx, by, v * 0.112, v * 0.83, dark)
        r(bx, by, v * 0.098, v * 0.122, k % 2 ? '#f4aa38' : '#e89041')
        r(bx, by - 1, v * 0.12, 1, white)
      }
      if (j % 2 || b.type === 'tunnel') continue
      const top = Y(6.85, d),
        lamp = X(4.41 * side, d),
        bar = Math.max(2, Math.round(size * 0.086))
      r(x, top, bar, y - top, ink)
      r(x + 1, top, 1, y - top, silver)
      strip(dark, [x, Y(5.78, d), X(5.45 * side, d), top, lamp, top], bar)
      l(x, top, lamp, top, '#93aabf')
      r(lamp - 0.32 * size, top, 0.73 * size, 0.18 * size, dark)
      r(lamp - 0.29 * size, top + 0.14 * size, 0.64 * size, 0.08 * size, light)
      glow(lamp, top + 0.18 * size, Math.max(7, size * 0.92), '#ffae44', q.night ? 0.7 : 0.35)
      glow(lamp, top + 0.13 * size, Math.max(4, size * 0.31), '#ffdf85', 0.81)
      for (let u = 0; u < 4; u++) r(x, Y(1.5 - u * 0.23, d), bar * 1.5, size * 0.11, '#f7ad46')
      if (b.type === 'port' || b.type === 'street') {
        for (let a = 0; a < 3; a++) {
          const height = 6.2 - a * 0.31
          strip(ink, [
            x,
            Y(height, d),
            X(pole, d + 3),
            Y(height - 0.42, d + 3),
            X(pole, d + 7.2),
            Y(height - 0.53, d + 7.2),
            X(pole, d + 12.8),
            Y(height, d + 12.8),
          ])
        }
      }
    }
  }
}
function driveBy(g: Brush, p: Projection, q: RoadFrame, a: Axle, t: number, motion: Motion, k: number) {
  if (q.kind === 'bay') return
  const { X, Y, Z, w, f } = p
  const { glow, r, image } = g
  function draw(name: string, x: number, z: number, front: boolean, wide = 2.25) {
    if (z < 2) return
    const cx = X(x, z),
      size = (f * wide) / z
    if (cx + size < 0 || cx - size > w) return
    const img = P.car(name, front)
    const y = Y(0, z)
    const tall = (size * img.height) / img.width
    image(img, cx - size * 0.5, y - tall * 0.86, size, tall)
    for (const side of [-1, 1]) {
      const xx = cx + side * size * 0.315
      const tint = front ? '#ffe9a8' : '#ff5541'
      if (q.night) glow(xx, y - size * 0.27, size * 0.28, tint, 0.42)
      for (let j = 0; j < 9; j++)
        r(
          xx - size * 0.08 + size * 0.1 * A.noise(j),
          y + j * size * 0.032,
          size * 0.1 * A.noise(j + 22),
          1,
          tint + '60'
        )
    }
  }
  const phase = (a.pulse + q.c.step) % 5
  for (let j = 4; j >= 0; j--) {
    const x = j % 3 === 1 ? 3.55 : j % 3 === 2 ? -3.56 : 0
    draw(['甲', '夜班', '小面包', '冷藏车', '黄顶出租'][j], x, Z(45 + j * 13 + phase * 2.1), false, 2.62)
  }
  if (q.kind === 'sign' && q.joining) draw('甲', -3.8 + Math.min(4, a.pulse) * 0.72, Z(34), true, 2.7)
  if (motion?.passed && k < 1) {
    const side = motion.prior.c.mirror === 'left' ? -1 : 1
    draw(motion.prior.passing, side * 3.65, 3.1 + k * 31, false, 2.5)
  }
}
export function createDriveArt(deps: Dependencies) {
  function roadworks(g: Brush, p: Projection, q: RoadFrame, a: Axle, t: number, k: number, motion: Motion) {
    const { X, Y, Z, f, fy, patch } = p
    const { r, l, oval, glow, strip } = g
    const z = Z(29),
      y = Y(0, z),
      scale = f / z
    const cx = X(0, z)
    if (q.kind === 'bay') {
      const { w, f } = p
      const far = Z(38),
        front = Z(29)
      const xx = X(0, far)
      const width = (f * 2.42) / far
      const x = X(-3.66, far)
      const label = q.goal
      const size = Math.min(29, Math.max(12, (f * 0.46) / far))
      g.image(P.car('冷藏车', false), x - width * 0.5, Y(0, far) - width * 0.89, width, width)
      g.image(P.car('甲', false), X(3.58, far) - width * 0.5, Y(0, far) - width * 0.65, width, width * 0.74)
      patch(
        g,
        [
          [-1.68, 29],
          [1.68, 29],
          [1.68, 29.32],
          [-1.68, 29.32],
        ],
        '#ffca56'
      )
      patch(
        g,
        [
          [-1.68, 23],
          [1.68, 23],
          [1.68, 23.22],
          [-1.68, 23.22],
        ],
        '#ffca5680'
      )
      for (const d of [-1, 1]) {
        patch(
          g,
          [
            [d * 1.55, 23],
            [d * 1.69, 23],
            [d * 1.69, 29],
            [d * 1.55, 29],
          ],
          '#ffd669'
        )
        deps.MotorsRoad.cone(g, X(d * 1.81, front), Y(0.05, front), (fy * 0.77) / front)
        const pole = X(1.43 * d, far)
        r(pole - 2, Y(2.2, far), 4, (fy * 2.2) / far, ink)
        for (let a = 0; a < 3; a++) r(pole - 2, Y(0.2 + a * 0.41, far), 4, (fy * 0.21) / far, light)
      }
      const panel = Math.min(w * 0.52, size * (label.length + 1.22))
      const top = Y(2.53, far) - size * 0.7
      r(xx - panel * 0.5 - 3, top - 3, panel + 6, size * 1.67 + 6, ink)
      r(xx - panel * 0.5 - 1, top - 1, panel + 2, size * 1.67 + 2, white)
      r(xx - panel * 0.5, top, panel, size * 1.67, '#155876')
      g.c.font = Math.floor(Math.min(size, panel / label.length)) + 'px "Fusion Pixel SC", sans-serif'
      g.c.fillStyle = white
      g.c.textAlign = 'center'
      g.c.textBaseline = 'middle'
      g.c.fillText(label, Math.round(xx), Math.round(top + size * 0.81))
      const human = (fy * 1.78) / far
      g.image(P.walker(q.zone, 0), X(1.97, far) - human * 0.27, Y(0.06, far) - human, human * 0.55, human)
      return
    }
    if (q.kind === 'cross') {
      for (let n = -7; n <= 7; n++)
        patch(
          g,
          [
            [n * 0.67 - 0.21, 29],
            [n * 0.67 + 0.21, 29],
            [n * 0.67 + 0.21, 34],
            [n * 0.67 - 0.21, 34],
          ],
          '#e2e8e7dd'
        )
      patch(
        g,
        [
          [-5, 27],
          [5, 27],
          [5, 27.43],
          [-5, 27.43],
        ],
        white
      )
      const lit = q.red || (motion?.prior.red && k < 0.75)
      const pole = Math.min(p.w * 0.907, X(4.82, z))
      const top = Math.max(p.h * 0.225, Y(4.16, z))
      const lamps = clamp(5, p.h * 0.043, scale * 0.31)
      r(pole - 2, top, 4, y - top, ink)
      r(pole - 1, top, 1, y - top, silver)
      r(pole - lamps * 1.5, top - lamps * 1.65, lamps * 3, lamps * 7.4, dark)
      r(pole - lamps * 1.5, top - lamps * 1.65, lamps * 3, 2, silver)
      r(pole - lamps * 1.5, top - lamps * 1.65, 2, lamps * 7.4, '#48607b')
      for (const d of [-1, 1]) r(pole + d * lamps * 1.26, top - lamps * 1.36, 2, 2, silver)
      for (let m = 0; m < 3; m++) {
        const cy = top + m * lamps * 2.06
        const color = lit ? (m ? '#442e39' : '#ff4933') : m !== 2 ? '#24364a' : '#53ffc2'
        oval(pole, cy - 1, lamps + 1, lamps + 2, '#060d1e')
        oval(pole, cy, lamps, lamps, color)
        for (let i = -2; i <= 2; i++) r(pole - lamps * 0.76, cy + lamps * i * 0.26, lamps * 1.51, 1, '#1420334d')
        r(pole - lamps * 0.53, cy - lamps * 0.49, lamps * 0.44, 1, '#eff9ff65')
        if ((lit ? 0 : 2) === m) glow(pole, cy, lamps * 3, color, 0.58)
      }
      const advance = q.red ? 0 : motion?.prior.red ? k : 1
      for (let i = 0; i < 3; i++) {
        const v = mix(Math.min(4, a.pulse * 0.79) - 2.61 + i * 1.23, 6.2 + i * 0.8, advance)
        const d = Z(30 + 2 * i)
        const width = (1.14 * fy) / d
        const h = width * (i === 2 ? 1.32 : 1.72)
        const img = P.walker(i + q.zone, Math.floor(t * (q.red ? 2 : 5) + i) % 4)
        g.image(img, X(v, d) - width * 0.5, Y(0.02, d) - h * 0.91, width, h)
      }
    }
    if (q.kind === 'merge' || q.kind === 'hole') {
      if (q.blocked) {
        const side = q.blocked === 'left' ? -1 : 1
        for (let i = 0; i < 7; i++) {
          const z = Z(32 - i * 2.04)
          if (z < 3.2) continue
          const xx = X((1.7 + i * 0.42) * side, z)
          deps.MotorsRoad.cone(g, xx, Y(0.08, z), Math.min(86, (fy * 0.91) / z))
          glow(xx, Y(0.52, z), Math.max(3, scale * 0.42), '#ff9b4d', 0.28)
        }
      }
      if (q.kind === 'merge') {
        for (const d of [-1, 1]) {
          r(cx + scale * d, y - 1.2 * scale, scale * 0.12, 1.2 * scale, ink)
          const xx = cx + scale * 1.04 * d
          oval(xx, y - 1.28 * scale, scale * 0.113, scale * 0.113, '#ff5e35')
          glow(xx, y - 1.28 * scale, scale * 0.68, '#ff6c25', 0.5 + 0.25 * Math.sin(t * 6))
        }
        const x = cx - 1.3 * scale
        r(x, y - 1.06 * scale, 2.6 * scale, 0.63 * scale, dark)
        for (let i = 0; i < 5; i++) {
          const xx = x + (i * 0.49 + 0.08) * scale,
            top = y - scale * 0.48
          g.p(
            '#ffe085',
            xx,
            top,
            xx + 0.21 * scale,
            top,
            xx + 0.4 * scale,
            top - scale * 0.51,
            xx + 0.19 * scale,
            top - scale * 0.51
          )
        }
        l(x, y - 1.06 * scale, x + 2.58 * scale, y - 1.06 * scale, white)
      } else if (!q.unlit) {
        const sy = scale * 0.37
        oval(cx, y, scale * 1.15, sy, '#b5c3c6')
        oval(cx, y, scale * 1.08, sy * 0.9, '#0b1223')
        oval(cx, y + sy * 0.23, scale * 0.86, sy * 0.54, '#293e59')
        for (let i = 0; i < 23; i++)
          r(
            cx + (A.noise(i) - 0.5) * 1.45 * scale,
            y + sy * (A.noise(i + 9) - 0.24),
            0.16 * scale,
            1,
            i % 3 ? '#7891ab' : '#172840'
          )
        for (const d of [-1, 1]) {
          const xx = cx + d * 0.95 * scale
          strip(
            '#152338',
            [
              xx,
              y,
              xx + d * 0.4 * scale,
              y + sy,
              xx + d * 0.3 * scale,
              y + sy * 1.43,
              xx + 0.61 * d * scale,
              y + sy * 2,
            ],
            2
          )
        }
      }
    }
    if (q.kind === 'sign') {
      for (const lane of [-1, 0, 1]) {
        const x = lane * 3.58
        for (const z of [22, 31]) {
          if (Z(z) < 3.9) continue
          patch(
            g,
            [
              [x - 0.22, z - 3],
              [x + 0.22, z - 3],
              [x + 0.22, z + 1],
              [x - 0.22, z + 1],
            ],
            white
          )
          if (lane)
            patch(
              g,
              [
                [x, z + 1],
                [x + lane * 0.66, z + 1],
                [x + lane * 0.66, z + 2.2],
                [x + lane * 1.3, z + 0.65],
                [x + lane * 0.66, z - 1.1],
                [x + lane * 0.66, z + 0.23],
                [x, z + 0.23],
              ],
              white
            )
          else
            patch(
              g,
              [
                [x - 0.85, z + 1],
                [x + 0.85, z + 1],
                [x, z + 3.35],
              ],
              white
            )
        }
      }
      for (const dir of [-1, 1]) {
        const px = X(5.4 * dir, z)
        r(px - 2, 0, 5, y, ink)
        r(px, 0, 2, y, silver)
        r(px - 3, y - 1.6 * scale, 8, 0.7 * scale, '#e6ae55')
        for (let j = 0; j < 3; j++) r(px - 3, y - (1.62 - j * 0.23) * scale, 8, 0.09 * scale, ink)
      }
    }
    if (q.kind === 'sign' && q.a.z === q.gate - 1 && !q.a.v) {
      const d = Z(35)
      const unit = f / d
      const xx = X(a.x / 100, d)
      const rail = Y(1.03, d)
      const dx = unit * 0.22
      const pin = xx + dx * 7
      const tilt = motion?.key === 'brake' ? (1 - k) * 0.46 : 0
      const drop = dx * 0.81
      const shade = q.night ? '#25314a' : '#374a65'
      r(pin - dx * 0.61, rail - dx, dx * 1.22, Y(0, d) - rail + dx, shade)
      r(pin - dx * 0.52, rail - dx * 0.86, dx * 0.94, Y(0, d) - rail + dx * 0.68, '#d88a42')
      for (let j = 0; j < 3; j++)
        r(pin - dx * 0.48, rail + dx * (1.32 + 0.33 * j), dx * 0.85, dx * 0.17, '#704136')
      for (let j = 0; j < 14; j++) {
        const x = pin - j * dx
        const y = rail - j * dx * tilt
        const end = y - tilt * dx
        g.p(j % 2 ? '#e7553f' : '#ffe7be', x, y, x - dx - 1, end, x - dx - 1, end + drop, x, y + drop)
        l(x, y, x - dx, end, '#fff2d6', 2)
        l(x, y + drop, x - dx, end + drop, ink, 2)
        l(x, y + drop - 2, x - dx, end + drop - 2, '#64182352', 1)
      }
      oval(pin, rail + dx * 0.3, dx * 0.44, dx * 0.44, ink)
      oval(pin, rail + dx * 0.3, dx * 0.22, dx * 0.22, silver)
      r(pin - dx * 0.52, rail - dx * 1.18, dx * 1.06, dx * 0.23, dark)
      oval(pin, rail - dx * 1.47, dx * 0.41, dx * 0.47, '#ff7031')
      glow(pin, rail - dx * 1.47, dx * 1.8, '#ff7629', 0.48 + Math.sin(t * 6) * 0.2)
    }
    if (q.gust) {
      const x = X(-4.45, z),
        top = Y(3.5, z)
      r(x, top, 2, y - top, silver)
      for (let i = 0; i < 8; i++) {
        const v = top + i * Math.sin(t * 4 + i * 0.3) * scale * 0.014
        r(
          x + q.wind * scale * i * 0.23,
          v,
          scale * 0.26,
          scale * (0.51 - i * 0.028),
          i % 2 ? '#f7e9cb' : '#ff7755'
        )
      }
    }
  }
  function mirror(
    g: Brush,
    body: Paint,
    b: Environment,
    q: RoadFrame,
    a: Axle,
    side: number,
    k: number,
    motion: Motion
  ) {
    const { r, l, p, c, image, glow } = g
    const w = c.canvas.width,
      h = c.canvas.height
    const seen = q.c.mirror === (side === 1 ? 'right' : 'left')
    const x0 = w * (0.5 - side * (seen ? 0.11 : 0.21) + a.drift * 0.0004)
    const sun = h * 0.36
    image(b.sky, x0 - w, -h * 0.05, w * 2, h * 0.44)
    r(0, sun, w, h - sun, q.night ? '#35496e' : '#95b0cc')
    if (b.water) image(b.water, 0, sun, w, h * 0.43)
    for (let y = Math.ceil(sun + 1); y < h; y++) {
      const z = (1.25 * h) / (y - sun)
      const x = x0 - ((5.6 + a.x * 0.01 + side) * w * 0.68) / z
      c.drawImage(
        b.asphalt,
        0,
        Math.floor((a.z * 0.01 - z) * 23) & 511,
        640,
        1,
        Math.round(x),
        y,
        Math.ceil((w * 7.62) / z),
        1
      )
    }
    for (let i = 0; i < 6; i++) {
      const z = 4 + i * 6.4 + ((a.z * 0.01) % 6.4),
        x = x0 + (side * (3.08 + a.x * 0.01) * w * 0.64) / z
      const top = sun - (h * 2.1) / z,
        size = (w * 0.36) / z
      r(x, top, size * 0.27, (3.34 * h) / z, ink)
      r(x - size * 0.51, top, size, 1, light)
      glow(x, top, size, '#ff9e42', 0.63)
    }
    const passed = motion?.passed && motion.prior.c.mirror === q.c.mirror && seen && k < 1
    const car = q.traffic[Number(side === 1)]
    const motor = P.car(car || (passed ? motion.prior.passing : '夜班'), true)
    const size = w * (car || passed ? (seen ? 0.57 : 0.36) : 0.14)
    const width = size * (passed ? 1 + k * 0.49 : 1)
    const offset = passed ? k * 0.55 : 0
    const center = w * (0.5 + side * (0.092 + offset))
    if (!seen || car || passed)
      image(
        motor,
        center - width * 0.5,
        h * (car || passed ? 0.76 : 0.48) - width * 0.55,
        width,
        (width * motor.height) / motor.width
      )
    for (let k = 5; k >= 0; k--) {
      const z = 4 + k * 3.9 + ((a.z / 100) % 3.9)
      const x = x0 + (side * (4.6 - (side * a.x) / 100) * w * 0.69) / z
      const y = sun + (h * 1.25) / z
      const size = w / z
      r(x, y - size * 0.85, size * 0.1, size * 0.85, dark)
      r(x, y - size * 0.83, size * 0.11, 1, light)
      if (b.type === 'tunnel') {
        r(x, 0, size * 0.4, y - size * 0.86, '#233354')
        r(x, size * 0.16, size * 0.4, size * 0.13, light)
      } else if (b.type === 'street' && b.fronts[k]) {
        const xx = x + side * size * 0.31
        image(b.fronts[k], xx - (side === -1 ? size : 0), y - size * 2.08, size, size * 2.04)
      } else if (b.type === 'port' || b.type === 'ridge') {
        image(P.evergreen(k, q.night), x - size * 0.74, y - size * 2.7, size * 1.47, size * 2.7)
      }
    }
    const base = side < 0 ? w : 0
    const extent = body.type === 'long' ? 0.33 : body.type === 'insulated' ? 0.285 : 0.23
    const edge = base + side * w * extent
    const roof = h * (body.type === 'thin' ? 0.17 : 0.03)
    p('#' + body.box, base, 0, edge, roof, edge, h * 0.76, base, h * 0.93)
    p('#' + body.stripe, base, h * 0.66, edge, h * 0.5, edge, h * 0.57, base, h * 0.77)
    l(edge, roof, base, 0, white, 2)
    l(edge, roof, edge, h * 0.77, ink, 2)
    l(edge, h * 0.76, base, h * 0.92, blue, 2)
    const sideAt = (pos: number) => base + pos * side * w * extent
    for (let i = 1; i <= 8; i++) {
      const line = sideAt(i * 0.108)
      const end = h * (0.91 - i * 0.019)
      l(line, roof * i * 0.108 + 1, line, end, i % 3 === 0 ? '#06163640' : '#17315418')
      if (i % 3 === 0) l(line + 1, roof * i * 0.108 + 1, line + 1, end - 1, '#eeffff4b')
    }
    l(base, h * 0.83, edge, h * 0.68, '#29385675')
    l(base, h * 0.83 + 1, edge, h * 0.68 + 1, '#e8f0ff66')
    deps.Motorpool.paintEmblem(c, body, sideAt(0.58), h * 0.345, w * extent * 0.034)
    p('#' + body.cab, base, h * 0.36, base + w * 0.093 * side, h * 0.51, base + w * 0.096 * side, h, base, h)
    p('#09254666', base, h * 0.68, base + side * w * 0.095, h * 0.71, base + side * w * 0.095, h, base, h)
    l(base + side * w * 0.096, h * 0.51, base + side * w * 0.096, h, dark, 1)
    r(base + side * w * 0.041 - 2, h * 0.79, 4, 2, '#171f32')
    l(edge, roof, edge, h * 0.75, dark)
    r(edge - 1, h * 0.58, 2, 3, '#e94f40')
    if (body.type === 'insulated') {
      r(sideAt(0.43) - w * 0.055, 0, w * 0.11, h * 0.17, white)
      for (let i = 1; i < 4; i++) r(sideAt(0.43) - w * 0.05, i * h * 0.035, w * 0.1, 1, ink)
    }
    p('#e4f2ff23', w * 0.44, 0, w * 0.55, 0, w * 0.28, h, w * 0.23, h)
    r(0, 0, w, h, '#4c76a222')
  }
  function glass(
    g: Brush,
    q: RoadFrame,
    p: Projection,
    t: number,
    k: number,
    motion: Motion,
    wipe: number,
    body: Paint
  ) {
    const { w, h } = p
    const { r, l, glow, grad, strip, oval } = g
    if (q.w.storm || q.w.precip > 0 || q.w.sky === '小雪') {
      if (!q.w.storm) A.flakes(g, w, h, t, 185)
      else
        for (let i = 0; i < 220; i++) {
          const dx = A.noise(i + 673),
            x = (A.noise(i * 11) * w + 17 * t) % w,
            y = (A.noise(i * 5 + 84) * h + t * (65 + dx * 120)) % h
          l(x, y, x + 1, y + 2 + 6 * dx, '#cbddfb70')
        }
    }
    if (q.spray || q.c.blade) {
      const drop = A.noise
      for (let k = 0; k < (q.spray ? 470 : 75); k++) {
        const x = drop(k + 174) * w,
          y = drop(k + 561) * h
        if (!q.spray && y > h * 0.21 && x > w * 0.1 && x < w * 0.96) continue
        const size = drop(k + 48) * 2.2 + 0.47
        oval(x, y, size, size * 1.3, '#06163775')
        l(x - size * 0.65, y - size, x, y - size * 0.82, '#f7ffffaf')
        r(x + 1, y + size, 1, 2, '#eefbff6a')
      }
    }
    if (q.fog) {
      g.c.save()
      if (wipe) {
        g.c.beginPath()
        g.c.rect(0, 0, w, h)
        g.c.ellipse(
          w * (0.5 + wipe * 0.27),
          h * 0.53,
          18 + w * Math.abs(wipe) * 0.28,
          h * 0.12,
          -0.04,
          0,
          Math.PI * 2
        )
        g.c.clip('evenodd')
      }
      grad(0, 0, w, h, '#d3e3ebeb', '#d8e3ee79', '#becfdae0')
      for (let n = 0; n < 146; n++)
        glow(w * A.noise(n * 101 + 82), h * A.noise(n + 103), 12 + A.noise(n * 3) * 34, '#f4f8ff', 0.22)
      g.c.restore()
    }
    if (wipe || (motion?.key === 'cloth' && k < 1)) {
      const amount = wipe || k
      const x = w * (0.5 + amount * 0.53)
      g.strip('#b7c9d3', [x, h * 0.46, x - 19, h * 0.66, x + 28, h * 0.67, x + 37, h * 0.48, x, h * 0.46], 7)
      g.p('#8aa8ba', x, h * 0.46, x - 19, h * 0.66, x + 28, h * 0.67, x + 37, h * 0.48)
      l(x, h * 0.49, x + 34, h * 0.51, '#e6f4f8', 2)
    }
    grad(0, 0, w, h * 0.17, '#08142f9f', '#1f376900')
    for (const d of [-1, 1]) {
      const x = d === -1 ? 0 : w
      const side = -d
      const a = x + w * 0.041 * side,
        b = x + w * 0.012 * side
      g.p(dark, x, 0, a, 0, b, h * 0.73, x + w * 0.082 * side, h, x, h)
      strip('#' + body.cab, [a, 0, b, h * 0.73, x + w * 0.082 * side, h], 3)
      strip('#34455d', [a - side * 5, 0, b - side * 5, h * 0.73, x + w * 0.077 * side, h], 3)
      strip('#060c19', [a, 0, b, h * 0.73, x + w * 0.082 * side, h])
      strip('#6d849c', [a - side * 3, 0, b - side * 3, h * 0.73, x + w * 0.073 * side, h])
    }
    r(0, 0, w, 3, dark)
    l(0, h - 4, w, h - 4, '#697e92', 2)
    l(0, h - 3, w, h - 3, dark, 4)
    const sweep =
      motion?.key === 'blade' ? Math.sin(Math.PI * k) : q.c.blade ? Math.max(0, Math.sin(t * 1.32)) ** 24 : 0
    for (const start of [0.051, 0.512]) {
      const x = w * start,
        y = h - 3
      const angle = 0.057 + sweep * 1.1,
        dx = Math.cos(angle) * w,
        dy = Math.sin(angle) * Math.min(w, 1.9 * h)
      l(x, y, x + dx * 0.23, y - dy * 0.23, dark, 4)
      l(x + dx * 0.08, y - dy * 0.08 - 2, x + dx * 0.4, y - dy * 0.4 - 2, ink, 4)
      l(x + dx * 0.08, y - dy * 0.08 - 3, x + dx * 0.4, y - dy * 0.4 - 3, '#536878')
    }
  }
  function dash(g: Brush, body: Paint) {
    const { r, grad, grit, l, c } = g
    const w = c.canvas.width,
      h = c.canvas.height
    grad(0, 0, w, h, '#374861', '#1b2940', '#0b1122')
    r(0, 0, w, 3, dark)
    r(0, 3, w, 1, '#98b0c5')
    r(0, 5, w, 1, '#102032')
    r(w * 0.3, h * 0.4, w * 0.7, 4, '#071321')
    r(w * 0.3, h * 0.4, w * 0.7, 2, '#' + body.stripe)
    for (let a = 0; a < 19; a++) r(w * 0.806 + w * 0.0093 * a, 7, w * 0.005, h * 0.068, dark)
    for (let a = 0; a < 25; a++) r(w * 0.038 + w * 0.009 * a, 6, w * 0.005, h * 0.044, dark)
    l(w * 0.771, 6, w * 0.771, h, dark, 2)
    l(w * 0.771 + 2, 6, w * 0.771 + 2, h, blue)
    grit(0, 0, w, h, w * h * 0.17, '#aac8e916', '#05091a35', 2)
  }
  function switches(root: HTMLElement, fit: (canvas: HTMLCanvasElement) => Brush) {
    for (const button of root.querySelectorAll<HTMLButtonElement>('.dc-switch')) {
      const g = fit(getCanvas(button, 'canvas'))
      const { r, grad, glow, c, oval, grit } = g
      const w = c.canvas.width,
        h = c.canvas.height
      const id = button.dataset.go?.slice(6) ?? ''
      const on = button.classList.contains('dc-lit')
      const cost = button.querySelector('small')
      r(0, 0, w, h, '#060d1a')
      grad(2, 2, w - 4, h - 6, '#566b80', '#233344', '#122136')
      r(3, 2, w - 6, 1, '#99acbd')
      r(4, 5, w - 8, 2, '#132232')
      grit(2, 2, w - 4, h - 6, w * h * 0.12, '#bbd4f11f', '#0309183d', 1)
      for (let i = 1; i < 5; i++) r(w - 6, 4 + i * 7, 2, 3, '#7389a433')
      for (let i = 0; i < 7; i++) r(5 + (w - 13) * A.noise(i + id.length), 2, 2, 1, '#14243bd3')
      const tint = on ? '#6ee2b2' : button.disabled ? '#7892a5' : light
      if (on) glow(w * 0.5, 6, w * 0.48, '#7edcbd', 0.34)
      if (!cost) {
        const x = w * 0.5,
          y = h * 0.37
        if (id === 'beam') {
          oval(x + 4, y, 5, 5, tint)
          r(x - 2, y - 5, 3, 12, ink)
          for (let j = -1; j <= 1; j++) r(x - 8, y + 3 * j, 6, 1, tint)
        } else if (id === 'blade') {
          g.strip(tint, [x - 5, y + 4, x - 8, y - 3, x, y - 5, x + 8, y - 3, x + 5, y + 4, x - 5, y + 4])
          g.l(x - 3, y + 4, x + 4, y - 3, tint, 2)
        } else {
          g.p(tint, x - 6, y - 4, x + 8, y - 4, x + 4, y + 4, x - 9, y + 4)
          g.l(x - 4, y + 1, x + 6, y + 1, ink)
        }
      } else {
        r(w * 0.3, 5, w * 0.4, 2, tint)
        if (h > 48)
          for (const dx of [-6, 0, 6])
            g.strip(tint, [w * 0.5 + dx, 17, w * 0.5 + dx - 1, 14, w * 0.5 + dx + 1, 11, w * 0.5 + dx, 9])
      }
    }
  }
  function lanes(g: Brush, q: RoadFrame, a: Axle, body: Paint) {
    const { r, l, c, strip } = g
    const w = c.canvas.width,
      h = c.canvas.height
    r(0, 0, w, h, dark)
    r(1, 1, w - 2, h - 2, '#415d6b')
    r(2, 2, w - 4, h - 4, '#112632')
    const at = (v: number) => w * (0.5 + v / 1140)
    for (const dir of [-1, 1]) {
      for (let j = 0; j < 3; j++) r(at(dir * 180), h * (0.1 + j * 0.3), 1, h * 0.16, '#96b1be')
      r(at(dir * 536), 2, 1, h - 4, '#deb761')
    }
    for (let j = -10; j <= 10; j++) {
      r(at(j * 48), 3, 1, j % 5 ? 1 : 3, '#829686')
      r(at(j * 48), h - 4, 1, j % 5 ? 1 : 2, '#789492')
    }
    for (const dir of [-1, 1]) {
      const x = at(dir * 360)
      const tint =
        q.c.mirror === (dir === -1 ? 'left' : 'right') ? (q.passing ? '#fe7658' : '#81d3c9') : '#79909d'
      const hidden = q.c.mirror !== (dir === -1 ? 'left' : 'right')
      if (hidden || q.passing)
        for (let j = -2; j <= 2; j++) {
          l(x + w * 0.036 * j - 2, h * 0.44, x + w * 0.036 * j + 2, h * 0.72, tint + '76')
        }
      if (!hidden) {
        l(x - w * 0.113, h * 0.36, x - w * 0.113, h * 0.69, tint, 2)
        l(x + w * 0.113, h * 0.36, x + w * 0.113, h * 0.69, tint, 2)
      }
    }
    const cx = at(a.x)
    const x = Math.min(w * 0.063, h * 0.305)
    const y = h * 0.47
    const box = body.type === 'long' ? 0.61 : body.type === 'insulated' ? 0.56 : 0.49
    r(cx - x - 1, y - h * 0.125, x * 2 + 2, h * box + 1, dark)
    r(cx - x, y - h * 0.12, x * 2, h * box, '#' + body.box)
    r(cx - x + 1, y + h * 0.18, 1, h * (box - 0.35), white)
    r(cx + x - 1, y + h * 0.18, 1, h * (box - 0.35), blue)
    r(cx - x - 1, y - h * 0.1, x * 2 + 2, 1, light)
    r(cx - x, y - h * 0.12, x * 2, h * 0.22, '#' + body.cab)
    r(cx - x, y + h * 0.1, x * 2, 1, '#' + body.stripe)
    r(cx - x * 0.79, y, x * 1.58, 1, dark)
    for (const dir of [-1, 1]) r(cx + dir * x - 1, y + h * (box - 0.14), 2, 1, '#ff7e54')
    const tip = cx + a.angle * w * 0.036
    strip('#9ed7c0', [tip - x * 0.47, y - h * 0.26, tip, y - h * 0.41, tip + x * 0.47, y - h * 0.26])
    l(tip, y - h * 0.41, cx, y - h * 0.16, light)
  }
  function pace(q: RoadFrame) {
    const caution = q.caution || q.passing || q.obscured || q.tipsy || q.a.bay
    const interval = q.short ? (caution ? 258 : 212) : caution ? 365 : 296
    return {
      interval,
      press: caution ? 330 : 270,
      change: caution ? 460 : 370,
      move: interval - (q.short ? 42 : 50),
    }
  }
  function mount(root: HTMLElement, s: State, q: RoadFrame, motion: Motion, still: boolean) {
    const timing = pace(q)
    let paused = false,
      frame = 0,
      absolute = performance.now(),
      last = 0,
      angle = q.a.angle,
      wipe = 0
    const canvases = new Map<HTMLCanvasElement, Brush>()
    function fit(canvas: HTMLCanvasElement) {
      const previous = canvases.get(canvas)
      if (previous) return previous
      const ratio = window.innerWidth < 600 ? 1.1 : Math.max(1.44, window.innerWidth / 910)
      canvas.width = Math.max(1, Math.round(canvas.clientWidth / ratio))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight / ratio))
      const g = A.brush(canvas)
      canvases.set(canvas, g)
      return g
    }
    const paintwork = deps.Motorpool.paintwork(s)
    if (!paintwork) throw new Error('驾驶位没有车辆')
    const body = paintwork
    const art = CampPixel.image(q.zone)
    const glassPane = getCanvas(root, '.dc-pane canvas')
    const wheel = root.querySelector<HTMLCanvasElement>('.dc-wheel canvas')
    const gauges = getCanvas(root, '.dc-meter canvas')
    const display = getCanvas(root, '.dc-lanes canvas')
    const wings = [
      root.querySelector<HTMLCanvasElement>('.dc-port canvas'),
      root.querySelector<HTMLCanvasElement>('.dc-starboard canvas'),
    ]
    function preview(value?: number | null) {
      angle = value ?? q.a.angle
      if (wipe) {
        wipe = 0
        if (!paused) paint(performance.now())
      }
      if (!wheel) return
      const g = fit(wheel),
        w = wheel.width
      g.c.clearRect(0, 0, w, w)
      deps.MotorsRoad.steer(g, w * 0.5, w * 0.49, w * 0.448, angle * 29)
      lanes(fit(display), q, { ...q.a, angle }, body)
    }
    function instruments() {
      dash(fit(getCanvas(root, '.dc-dash')), body)
      switches(root, fit)
      for (const el of root.querySelectorAll<HTMLCanvasElement>('.dc-pedal canvas')) {
        const g = fit(el)
        const gas = !!el.parentElement?.classList.contains('dc-gas')
        const w = el.width,
          h = el.height
        deps.MotorsRoad.pedal(g, w * (gas ? 0.21 : 0.08), h * 0.11, w * (gas ? 0.56 : 0.85), h * 0.95, false, gas)
      }
      preview()
    }
    function paint(time: number) {
      const surface = fit(glassPane),
        w = glassPane.width,
        h = glassPane.height
      const k =
        !motion || still
          ? 1
          : clamp(0, 1, (time - absolute) / (motion.passed || motion.moved ? timing.change : timing.move))
      const t = still ? 1.9 : time / 1000
      const from = motion?.prior
      const bend = motion?.moved || (q.c.missed && !from?.c.missed) || (q.a.bay && !from?.a.bay)
      const part = from && bend && k < 0.53 ? from : q
      const a = { ...q.a }
      if (from && k < 1) {
        for (const property of ['x', 'v', 'z', 'drift', 'pulse'] as const) {
          const start = from.a[property]
          a[property] = bend
            ? k < 0.53
              ? property === 'z'
                ? mix(start, 3150, k / 0.53)
                : start
              : q.a[property]
            : mix(start, q.a[property], k)
        }
      }
      const background = environment(s, part, w, h, part === q ? art : CampPixel.image(part.zone))
      const p = project(w, h, a, part, background.type)
      const sky = background.sky
      surface.image(sky, p.x0 - sky.width * 0.5, p.horizon - sky.height + 2)
      tarmac(surface, p, background, a, part)
      supports(surface, p, background, part, t)
      rows(surface, p, background, part, t)
      driveBy(surface, p, part, a, t, motion, k)
      roadworks(surface, p, part, a, t, k, motion)
      glass(surface, part, p, t, k, motion, wipe, body)
      if (bend && k < 1)
        surface.r(0, 0, w, h, 'rgba(6,16,34,' + (1 - Math.min(1, Math.abs(k - 0.53) * 3.1)) + ')')
      for (const [n, wing] of wings.entries())
        if (wing) mirror(fit(wing), body, background, q, a, n ? 1 : -1, k, motion)
      const dial = fit(gauges)
      if (gauges.width > 20)
        deps.MotorsRoad.dial(
          dial,
          gauges.width * 0.5,
          gauges.height * 0.5,
          Math.min(gauges.width, gauges.height) * 0.44,
          a.v,
          60,
          10,
          '',
          white,
          true
        )
      lanes(fit(display), q, { ...a, angle }, body)
    }
    function tick(time: number) {
      if (paused || !root.isConnected) return
      if (root.offsetWidth && time - last > (time - absolute < 535 ? 24 : 125)) {
        last = time
        paint(time)
      }
      if (!still) frame = requestAnimationFrame(tick)
    }
    const stop = () => {
      paused = true
      cancelAnimationFrame(frame)
      watch.disconnect()
      art.removeEventListener('load', resize)
    }
    function resize() {
      if (paused || !root.offsetWidth) return
      canvases.clear()
      instruments()
      paint(performance.now())
    }
    function resume() {
      if (!paused || !root.isConnected) return
      paused = false
      if (!art.complete) art.addEventListener('load', resize, { once: true })
      watch.observe(root)
      resize()
      if (!still) frame = requestAnimationFrame(tick)
    }
    const watch = new ResizeObserver(() => {
      if (
        root.offsetWidth &&
        Math.abs(glassPane.width / glassPane.height - glassPane.clientWidth / glassPane.clientHeight) > 0.01
      )
        resize()
    })
    paused = true
    resume()
    return {
      stop,
      resume,
      preview,
      wipe: (value: number) => {
        wipe = value
        paint(performance.now())
      },
      replay: () => {
        absolute = performance.now()
      },
    }
  }
  return Object.freeze({ mount, pace })
}
export type DriveArtApi = ReturnType<typeof createDriveArt>

import { MotorsArt as A, type Brush } from './motors-art.ts'
import { required, type GarageState as State, type MotorsShift } from './garage-state.ts'
import type { MotorsApi } from './motors'
type Detail = ReturnType<MotorsApi['detail']>
import { TestTrack as T } from './test-track.ts'
type Trial = NonNullable<MotorsShift['trial']>
type Route = ReturnType<MotorsApi['route']>
import type { TrackCar } from './test-track'
type Dependencies = { Motors: MotorsApi }
type Assets = {
  s: State
  sky: HTMLCanvasElement
  depot: HTMLCanvasElement
  road: HTMLCanvasElement
  shops: HTMLCanvasElement[]
}

export function createMotorsRoad(deps: Dependencies) {
  const dark = '#10192b',
    ink = '#080f1e',
    cold = '#7894ad',
    gold = '#ffd486',
    warm = '#f68847',
    mint = '#9de4c6',
    white = '#ebf6ec'
  function asphalt() {
    const texture = A.off(512, 512)
    const { r, grit } = A.brush(texture)
    const n = A.random(413)
    r(0, 0, 512, 512, '#425169')
    for (let x = 0; x < 512; x++) {
      const k = Math.min(x, 511 - x),
        t = k < 25 ? 1 : k < 82 ? 0.4 : 0
      if (t) r(x, 0, 1, 512, k < 25 ? '#59637954' : '#29394c40')
      const f = Math.min(...[120, 190, 255, 320, 390].map((b) => Math.abs(x - b)))
      if (f < 10) r(x, 0, 1, 512, '#18253835')
      for (let p = 0; p < 42; p++) {
        const z = n(512)
        r(x, z, n(3) + 1, 1, p % 2 ? '#b8d9f528' : '#06112829')
        if (k < 9 + n(60)) r(x, z, 2 + n(6), 1, k < 14 ? '#deeaffae' : '#bcd6ee40')
        if (k < 40 && !n(6)) r(x, z, n(8) + 1, 2, '#ffc46e5f')
      }
    }
    grit(0, 0, 512, 512, 35000, '#c6e5ff20', '#08132034', 3)
    for (let x = 0; x < 512; x += 511) r(x, 0, 1, 512, '#e9d1a3')
    for (let z = 0; z < 512; z += 64) {
      r(30, z, 3, 49, '#eabb70')
      r(479, z, 3, 49, '#eabb70')
      r(254, z, 4, 25, '#ced9d98c')
    }
    return texture
  }
  function roadside(
    s: State,
    g: Brush,
    perspective: ReturnType<typeof projection>,
    z: number,
    side: number,
    shop: HTMLCanvasElement
  ) {
    const { r, p, l, glow, strip, c } = g
    const { X, Y, S } = perspective
    const near = z - 4300,
      far = z + 4300
    const x = side * 7870,
      x0 = X(x, far),
      x1 = X(x, near)
    const y0 = Y(0, far),
      y1 = Y(0, near),
      top0 = Y(5900, far),
      top1 = Y(5900, near)
    if (Math.min(x0, x1) < g.c.canvas.width && Math.max(x0, x1) > 0 && near > 0) {
      const count = Math.min(112, Math.ceil(Math.abs(x1 - x0)))
      for (let k = 0; k < count; k++) {
        const d = k / count,
          v = 1 - d,
          dx = 1 / ((1 / near) * v + (1 / far) * d)
        const a = (dx - near) / 8600
        const left = x1 + (x0 - x1) * d
        const h = (y1 - top1) * v + (y0 - top0) * d
        c.drawImage(
          shop,
          Math.floor(a * shop.width),
          0,
          Math.min(shop.width, Math.max(2, Math.ceil(shop.width / count))),
          shop.height,
          Math.round(left),
          Math.round(top1 * v + top0 * d),
          Math.ceil(Math.abs(x1 - x0) / count) + 1,
          Math.ceil(h)
        )
      }
      l(x0, top0, x1, top1, '#d8e7f6', 2)
    }
    if (near <= 0) return
    const xL = X(side * 5900, near),
      xF = X(side * 5900, far)
    const c0 = Y(500, near),
      c1 = Y(500, far)
    p('#8297af', xL, y1, xL, c0, xF, c1, xF, y0)
    p('#c9d9ec', xL, c0, xF, c1, X(x, far), y0, X(x, near), y1)
    l(xL, c0, xF, c1, '#e3f5ff', 2)
    for (let b = 0; b < 5; b++) {
      const d = near + 1700 * b
      const q = X(side * 6020, d),
        y = Y(520, d),
        size = S(220, d)
      r(q, y - size * 3, size, size * 3, '#262e43')
      r(q, y - size * 2.74, size, size * 0.89, '#ffbe60')
      r(q, y - size * 3, size, size * 0.2, '#c4cedb')
    }
    for (const m of [1600, 2610]) l(X(side * 6550, near), Y(m, near), X(side * 6550, far), Y(m, far), '#172336')
    const k = X(side * 6510, z),
      y = Y(0, z),
      w = S(136, z),
      top = Y(5960, z),
      litX = X(side * 5310, z)
    if (Math.max(k, litX) < -80 || Math.min(k, litX) > c.canvas.width + 80) return
    r(k, top, w, y - top, dark)
    r(k, top, w * 0.35, y - top, '#8390a5')
    strip(dark, [k, Y(4650, z), litX, top, litX, top + w * 2], Math.max(1, w))
    r(k - w, top, w * 3, w, dark)
    r(k - w, Y(2000, z), w * 3, w * 5, '#263a56')
    r(k - w, Y(2000, z), w * 3, w * 0.7, '#d29d60')
    r(litX - w * 2, top + w * 1.65, w * 4, w * 1.4, ink)
    r(litX - w * 1.6, top + w * 3, w * 3, w * 0.75, '#ffe8a3')
    glow(litX, top + w * 3, Math.max(4, w * 8), '#ff9947', 0.66)
    const hue = A.dusk(s) ? '#ff9d58' : '#f6d88d'
    glow(litX, y, w * 6, hue, 0.28)
    for (let n = 0; n < 7; n++) r(litX - w * (n % 3), y + w * (n - 1), w * (2 + (n % 3)), 1, '#ffc4775c')
  }
  function projection(w: number, H: number, c: TrackCar, back: boolean) {
    const h = back ? H : H * 0.53
    const horizon = h * (back ? 0.4 : 0.43)
    const f = Math.min(w * (back ? 0.58 : 0.74), h * 1.34)
    const fy = back ? h * 0.97 : h * 1.64
    const shift = w * 0.5 - ((f * c.heading) / 1000) * (back ? -0.52 : 0.73)
    const X = (x: number, z: number) => shift + ((x - c.x) * (back ? -f : f)) / Math.max(1200, z)
    const Y = (y: number, z: number) => horizon + ((1990 - y) * fy) / Math.max(1200, z)
    const Z = (z: number) => (z - c.z) * (back ? -1 : 1) + (back ? 600 : 3600)
    const S = (size: number, z: number) => (size * fy) / Math.max(1200, z)
    return { X, Y, Z, S, h, horizon, f, fy, shift }
  }
  function cone(g: Brush, x: number, y: number, q: number, bent = false) {
    const { r, p, l, oval } = g
    oval(x + q * 0.21, y, q * 0.64, q * 0.09, '#0a18289c')
    if (bent) {
      p('#fe6d36', x - q * 0.38, y - q * 0.36, x + q * 0.7, y - q * 0.1, x - q * 0.38, y)
      r(x - q * 0.47, y - q * 0.5, q * 0.15, q * 0.5, ink)
      r(x + q * 0.14, y - q * 0.25, q * 0.2, q * 0.18, white)
      return
    }
    r(x - q * 0.44, y - q * 0.12, q * 0.88, q * 0.18, dark)
    p('#ba4233', x - q * 0.06, y - q, x + q * 0.09, y - q, x + q * 0.34, y - q * 0.1, x - q * 0.35, y - q * 0.1)
    p('#ff7d39', x - q * 0.06, y - q, x + q * 0.02, y - q, x + q * 0.09, y - q * 0.1, x - q * 0.35, y - q * 0.1)
    r(x - q * 0.12, y - q * 0.84, q * 0.24, q * 0.13, '#fff5cd')
    r(x - q * 0.2, y - q * 0.51, q * 0.41, q * 0.15, '#e7eeee')
    l(x - q * 0.09, y - q * 0.7, x - q * 0.22, y - q * 0.2, '#ffbb68')
  }
  function track(
    g: Brush,
    assets: Assets,
    c: TrackCar,
    p: ReturnType<typeof projection>,
    route: Route,
    back: boolean
  ) {
    const { r, ink: label, image, oval, glow } = g
    const { X, Y, Z, S, h, horizon, f, fy, shift } = p
    const w = g.c.canvas.width
    const sky = assets.sky
    image(sky, shift - w, horizon - h * 0.48, w * 2, h * 0.52)
    r(0, horizon, w, h, '#a8b9d0')
    for (let y = Math.ceil(horizon + 1); y < h + 1; y++) {
      const z = (fy * 1990) / (y - horizon)
      const texY = Math.floor((z * (back ? -1 : 1) + c.z - 3600) / 29) & 511
      const x = X(back ? 5920 : -5920, z)
      g.c.drawImage(assets.road, 0, texY, 512, 1, Math.round(x), y, Math.max(1, Math.round((f * 11840) / z)), 1)
    }
    const patch = (x0: number, x1: number, z0: number, z1: number, color: string) => {
      const near = Z(z0),
        far = Z(z1)
      if (Math.min(near, far) < 1200) return
      g.p(color, X(x0, near), Y(0, near), X(x1, near), Y(0, near), X(x1, far), Y(0, far), X(x0, far), Y(0, far))
    }
    const bayX = 2170
    for (const z of [T.bay - 3230, T.bay + 3010]) patch(-bayX, bayX, z, z + 230, white)
    for (const x of [-bayX, bayX - 167]) patch(x, x + 167, T.bay - 3230, T.bay + 3140, white)
    for (let k = -9; k < 9; k++)
      patch(k * 590, (k + 1) * 590, T.hump - 310, T.hump + 330, k % 2 ? '#ffe381' : '#161e2d')
    for (const z of [T.hump - 350, T.hump + 350]) patch(-5310, 5310, z, z + 142, '#0a1728')
    for (const [at, side] of [
      [T.gate, route.side],
      [T.turn, -route.side],
      [T.bay, 0],
    ]) {
      const x = side * T.lane
      for (const cut of [-1650, 1430]) patch(x + cut, x + cut + 220, at - 2560, at + 1500, '#e1eacace')
      const z = Z(at - 3680)
      if (z > 3500 && !back) {
        const y = Y(0, z)
        g.p('#a7ebda', X(x - 930, z), y, X(x, z), Y(0, z + 1840), X(x + 930, z), y, X(x, z), Y(0, z + 1030))
      }
    }
    const wall = Z(back ? -5900 : 83700)
    if (wall > 1370) {
      const x = X(0, wall),
        y = Y(0, wall),
        hh = S(6950, wall)
      image(assets.depot, x - hh * 0.9, y - hh, hh * 1.8, hh)
      if (!back) {
        r(x - hh * 0.13, y - hh * 0.87, hh * 0.26, hh * 0.22, '#2c7776')
        label('P', x, y - hh * 0.756, hh * 0.21, '#fff8c8')
      }
    }
    for (let k = 10; k >= 0; k--) {
      const i = back ? 10 - k : k
      const d = Z(i * 8600)
      if (d < 4300 || d > 78000) continue
      for (const side of [-1, 1]) {
        if (back) {
          const x = X(side * 5950, d)
          r(x, Y(2800, d), S(350, d), S(2800, d), dark)
          continue
        }
        roadside(assets.s, g, p, d, side, assets.shops[(i + (side > 0 ? 2 : 0)) % 5])
      }
    }
    if (!back) {
      for (let n = 0; n < 3; n++) {
        const z = Z(T.bay + 4800)
        if (z > 2380) {
          const x = X((n - 1) * 2740, z)
          const high = Y(1200, z),
            q = S(300, z)
          r(x - q * 0.45, high, q * 0.9, q * 4, '#b74038')
          r(x - q * 0.45, high + q * 0.8, q * 0.9, q, '#eefbff')
          r(x - q * 0.45, high, q * 0.9, q * 0.5, '#ffcb7a')
          glow(x, high, q * 1.5, '#ff8336', 0.8)
        }
      }
      const z = Z(T.hump)
      if (z > 2370 && z < 38500) {
        const x = X(-4960, z),
          y = Y(1870, z),
          size = S(650, z)
        r(x, y, 2, size * 2.8, ink)
        oval(x, y, size, size, '#aa3d37')
        oval(x, y, size * 0.79, size * 0.79, '#f5ebd6')
        label('10', x, y, size * 0.97, dark)
      }
    }
    for (let i = 0; i < 2; i++) {
      const d = back ? i : 1 - i
      const z = Z(d ? T.turn : T.gate)
      if (z < 2660) continue
      const side = d ? -route.side : route.side
      const center = side * T.lane
      for (let n = -5; n <= 5; n++) {
        const x = 1060 * n
        if (Math.abs(x - center) < 1700) continue
        cone(g, X(x, z), Y(0, z), S(1030, z), c.hit === 'cone' && Math.abs(x - c.x) < 1280 && z < 4000)
      }
      if (back) continue
      for (const n of [-1, 1]) {
        const x = X(center + 1920 * n, z),
          y = Y(1910, z),
          q = S(150, z)
        r(x, y, q, q * 9, '#354253')
        r(x, y, q, q * 3.2, '#ffda72')
        glow(x, y, q * 2.8, '#ffb754', 0.48)
        g.p('#ffdd7e', x, y, x + q * 4 * n, y + q * 1.3, x, y + q * 2.8)
      }
    }
    if (A.dusk(assets.s)) {
      r(0, horizon, w, h - horizon, '#0a164b44')
      glow(shift, h * 0.94, w * 0.44, '#ffe591', 0.24)
    }
  }
  function dial(
    g: Brush,
    x: number,
    y: number,
    q: number,
    value: number,
    max: number,
    step: number,
    units: string,
    color: string,
    on: boolean
  ) {
    const { l, oval, ink: label, ring, glow } = g
    const point = (n: number, k: number): [number, number] => [x + Math.cos(n) * q * k, y + Math.sin(n) * q * k]
    const angle = (n: number) => 0.78 * Math.PI + (1.45 * Math.PI * n) / max
    oval(x, y, q + 2, q + 2, ink)
    ring(x, y, q + 1, q + 1, 1, '#55627a')
    oval(x, y, q - 1, q - 1, '#132332')
    ring(x, y, q - 3, q - 3, 2, '#081322')
    if (on) glow(x, y, q, '#355e62', 0.48)
    for (let j = 0; j <= (max * 4) / step; j++) {
      const n = (j * step) / 4
      const a = angle(n)
      const tint = on ? (n >= max * 0.85 ? '#ff785d' : j % 4 ? '#679898' : color) : '#466178'
      l(...point(a, 0.91), ...point(a, j % 4 ? 0.845 : 0.78), tint)
      if (j % 4 === 0 && q >= 27) label(String(n), ...point(a, 0.61), q * 0.19, tint)
    }
    label(units, x, y + q * 0.36, q * 0.17, on ? mint : cold)
    l(...point(angle(value), -0.11), ...point(angle(value), 0.82), on ? '#ff8055' : '#984537', q > 47 ? 2 : 1)
    oval(x, y, q * 0.1, q * 0.1, ink)
    ring(x, y, q * 0.083, q * 0.083, 1, cold)
  }
  function steer(g: Brush, x: number, y: number, q: number, position: number) {
    const { r, p, l, strip, oval, ring, grit } = g
    const point = (theta: number, a: number): [number, number] => [
      x + Math.cos(theta) * q * a,
      y + Math.sin(theta) * q * a,
    ]
    const turn = position * 0.0142
    oval(x, y + q * 0.13, q * 0.34, q * 0.29, '#090f19')
    for (const offset of [0, Math.PI, Math.PI * 0.5]) {
      const theta = offset + turn
      p(
        '#0a1121',
        ...point(theta - 0.11, 0.95),
        ...point(theta + 0.11, 0.95),
        ...point(theta + 0.52, 0.23),
        ...point(theta - 0.52, 0.23)
      )
      strip(
        '#394457',
        [
          ...point(theta - 0.08, 0.84),
          ...point(theta - 0.19, 0.35),
          ...point(theta + 0.1, 0.45),
          ...point(theta + 0.06, 0.86),
        ],
        q * 0.05
      )
      l(...point(theta - 0.087, 0.84), ...point(theta - 0.19, 0.37), '#74869c')
    }
    ring(x, y + 2, q, q, q * 0.171, '#080d16')
    ring(x, y, q - 1, q - 1, q * 0.143, '#192436')
    ring(x, y, q - 2, q - 2, q * 0.05, '#344359')
    ring(x, y, q * 0.98, q * 0.98, 1, '#566981')
    ring(x, y, q * 0.862, q * 0.862, 1, '#273548')
    for (let k = 0; k < 104; k++) {
      const a = k * 0.060415 + turn
      const mark = k === 78
      l(...point(a, 0.873), ...point(a + 0.022, 0.902), mark ? gold : '#746054', 1)
      if (mark) l(...point(a, 0.86), ...point(a, 0.999), gold, q * 0.044)
      if (k % 2) r(...point(a, 0.961), 1, 1, '#8ba3c844')
    }
    oval(x, y, q * 0.34, q * 0.32, '#081324')
    oval(x, y - 1, q * 0.314, q * 0.295, '#273547')
    ring(x, y - 1, q * 0.314, q * 0.295, 1, '#536173')
    grit(x - q * 0.21, y - q * 0.21, q * 0.42, q * 0.42, q * q * 0.06, '#91a7c51b', '#04091329')
    strip('#c5b9a3', [x - q * 0.116, y - q * 0.051, x, y + q * 0.061, x + q * 0.116, y - q * 0.051], q * 0.026)
    for (const sign of [-1, 1]) {
      const a = (sign < 0 ? Math.PI : 0) + turn * 0.72
      const [bx, by] = point(a, 0.93)
      const t = q / 80
      const at = (xx: number, yy: number): [number, number] => [bx + xx * t * sign, by + yy * t]
      p('#0c1830', ...at(-9, 5), ...at(-2, 31), ...at(19, 93), ...at(58, 93), ...at(14, 0))
      p('#30405b', ...at(-6, 8), ...at(-1, 28), ...at(24, 94), ...at(53, 97), ...at(13, 4))
      strip('#6c778a', [...at(-5, 20), ...at(15, 26), ...at(8, 37)], t * 2)
      p(
        '#663f3a',
        ...at(-9, 12),
        ...at(-12, -9),
        ...at(-4, -14),
        ...at(11, -10),
        ...at(17, 8),
        ...at(12, 21),
        ...at(-3, 22)
      )
      p(
        '#b27952',
        ...at(-7, 9),
        ...at(-12, -9),
        ...at(-4, -14),
        ...at(8, -11),
        ...at(13, 5),
        ...at(8, 15),
        ...at(-4, 17)
      )
      for (let k = 0; k < 4; k++) {
        const [x0, y0] = at(k * 1.3 - 6, k * 5 - 11)
        oval(x0, y0, t * (6 - k * 0.55), t * 3, '#754834')
        oval(x0, y0 - 1, t * (6 - k * 0.55), t * 2.6, '#c38a5b')
        l(...at(k - 8, k * 5 - 13), ...at(k - 4, k * 5 - 13), '#fcbd7e')
      }
      strip('#6f493e', [...at(12, 3), ...at(11, 13), ...at(2, 18)], t * 2)
      strip('#ffd28f', [...at(-8, -11), ...at(1, -13), ...at(6, -10)], t)
      strip('#ceb48d', [...at(-6, 9), ...at(-4, 12), ...at(-2, 12)], t)
      strip('#e7a566', [...at(2, 4), ...at(8, -6), ...at(8, -9)], 3 * t)
      strip('#deab71', [...at(-3, 16), ...at(10, 14), ...at(15, 10)], t)
    }
  }
  function pedal(g: Brush, x: number, y: number, w: number, h: number, pushed: boolean, throttle: boolean) {
    const { r, p, l } = g
    const dy = pushed ? h * 0.126 : 0
    r(x + w * 0.44, y - h * 0.07, w * 0.15, h * 0.55, '#44536a')
    p('#060d1b', x, y + h * 0.18, x + w * 0.96, y + h * 0.09, x + w, y + h, x + w * 0.1, y + h)
    p('#6c8294', x, y + dy, x + w * 0.92, y + dy, x + w, y + h * 0.82, x + w * 0.1, y + h * 0.82)
    p(
      '#223145',
      x + 2,
      y + dy + 3,
      x + w * 0.92 - 2,
      y + dy + 2,
      x + w - 2,
      y + h * 0.82 - 2,
      x + w * 0.1 + 1,
      y + h * 0.82 - 2
    )
    const tint = throttle ? '#67b79b' : '#cc6764'
    r(x + w * 0.1, y + dy + 2, w * 0.68, 2, tint)
    if (pushed) r(x + w * 0.08, y + dy + 3, w * 0.79, h * 0.69, tint + '88')
    for (let k = 0; k < 6; k++) {
      const y0 = y + dy + h * (k * 0.098 + 0.13)
      l(x + w * 0.1, y0, x + w * 0.83, y0 - 1, '#718295')
      l(x + w * 0.1, y0 + 2, x + w * 0.83, y0 + 1, ink)
    }
  }
  function cup(g: Brush, x: number, y: number, q: number, t: number, c: TrackCar) {
    const { r, l, ink: label, oval, ring, grad } = g
    const k = Math.sin(t * 10) * q * 0.044
    const lean = ((c.wheel * c.speed) / 560000) * (t ? 1 : 0)
    if (c.spill) {
      oval(x - q * 0.12, y + q * 0.73, q * 0.72, q * 0.168, '#62362eba')
      l(x - q * 0.52, y + q * 0.75, x - q * 0.22, y + q * 0.82, '#c78857')
    }
    oval(x, y + q * 0.68, q * 0.64, q * 0.2, ink)
    ring(x + q * 0.4, y + q * 0.05, q * 0.26, q * 0.33, q * 0.08, '#97a5ae')
    r(x - q * 0.42, y - q * 0.44, q * 0.84, q * 1.04, '#ccc7a9')
    r(x - q * 0.42, y - q * 0.44, q * 0.12, q * 1.04, '#f0e6cc')
    r(x + q * 0.22, y - q * 0.4, q * 0.2, q * 0.97, '#9196a1')
    r(x + q * 0.29, y - q * 0.4, q * 0.12, q * 0.92, '#697485')
    oval(x, y - q * 0.42, q * 0.44, q * 0.13, '#3a566e')
    oval(x, y - q * 0.43, q * 0.38, q * 0.082, '#844329')
    if (!c.spill) {
      oval(x + k * 2 + lean * q * 0.11, y - q * 0.4 + lean * q * 0.021, q * 0.26 + k, q * 0.032, '#de8842')
      l(x - q * 0.17, y - q * 0.39, x + q * 0.14, y - q * 0.42 + k * 0.5, '#ffe095')
    }
    if (c.spill) {
      oval(x, y - q * 0.437, q * 0.37, q * 0.071, '#334055')
      l(x - q * 0.18, y - q * 0.384, x + q * 0.23, y - q * 0.38, '#a25733')
      for (let j = 0; j < 3; j++)
        r(x - q * 0.31 + j * q * 0.083, y - q * 0.371, 2, q * (0.24 + 0.25 * j), '#9f643e')
    }
    label('平安', x - q * 0.04, y, q * 0.24, '#a74936')
    l(x - q * 0.29, y + q * 0.29, x + q * 0.14, y + q * 0.29, '#bc614b')
    grad(x - q * 0.39, y + q * 0.44, q * 0.78, q * 0.2, '#27334922', '#182839bb')
  }
  function wheelhouse(g: Brush, route: Route, w: number, h: number, small: boolean) {
    const { r, l, p, grad, grit, oval, strip } = g
    const y = h * 0.51
    for (const sign of [-1, 1]) {
      const a = sign === -1 ? 1 : 0,
        x = a * w
      p('#122237', x, 0, x + w * 0.062 * sign, 0, x + w * 0.013 * sign, y, x, y)
      l(x + w * 0.061 * sign, 0, x + w * 0.012 * sign, y, '#65778b', 2)
      l(x + w * 0.056 * sign, 0, x + w * 0.004 * sign, y, '#0b1526', 3)
      for (let j = 0; j < 14; j++)
        l(x + w * 0.052 * sign + sign * j, 0, x + w * 0.012 * sign, y * (0.49 + j * 0.017), '#c1d5eb0b')
    }
    grad(0, 0, w, h * 0.082, '#0a1228bf', '#233d5300')
    r(0, 0, w, h * 0.022, ink)
    l(0, y, w, y, '#93acca', 2)
    r(0, y + 2, w, h - y, dark)
    for (const x of [0.022, 0.47]) {
      const a = w * x
      strip('#0c182a', [a, y - 4, a + w * 0.24, y - 8, a + w * 0.39, y - 9], 2)
      l(a + w * 0.18, y, a + w * 0.235, y - 7, '#0c182a', 3)
      l(a + w * 0.04, y - 6, a + w * 0.39, y - 11, '#658198')
    }
    grad(0, y + 5, w, h * 0.11, '#5c748e', '#3c4b65', '#1b293f')
    grit(0, y, w, h * 0.094, w * h * 0.016, '#c3e3ff0e', '#07112422', 3)
    for (let j = 0; j < 16; j++) r(w * (0.649 + j * 0.018), y + 7, w * 0.014, 3, '#182739')
    strip(
      '#0a1325',
      [
        0,
        h * 0.72,
        w * 0.044,
        h * 0.609,
        w * 0.1,
        h * 0.56,
        w * 0.486,
        h * 0.56,
        w * 0.567,
        h * 0.591,
        w * 0.64,
        h * 0.71,
      ],
      h * 0.063
    )
    oval(w * 0.29, h * 0.688, w * 0.31, h * 0.155, '#0b1427')
    const x = w * (small ? 0.56 : 0.695)
    grad(x, h * 0.631, w - x, h * 0.305, '#2e394d', '#0d1729')
    r(x, h * 0.724, w - x, 2, '#674339')
    r(x, h * 0.724 + 2, w - x, 2, '#ad7752')
    r(x, h * 0.724 + 4, w - x, 3, '#58413a')
    l(x, h * 0.75, x, h, dark, 2)
    grit(x, h * 0.75, w - x, h * 0.24, w * h * 0.008, '#32405a62', '#0711246c', 2)
    for (let j = 0; j < 11; j++) r(w * (0.031 + j * 0.043), h * 0.92 + 4, w * 0.021, 1, '#2d394c')
    if (!small) {
      r(w * 0.025, h * 0.625, w * 0.048, h * 0.123, '#060e1c')
      for (let j = 0; j < 9; j++) r(w * 0.028, h * (0.632 + j * 0.013), w * 0.041, 2, '#43516a')
      r(w * 0.024, h * 0.673, w * 0.041, 4, '#737e91')
      r(w * 0.024, h * 0.676, w * 0.041, 2, '#303c4c')
      const cord = w * 0.046
      l(cord, h * 0.778, cord, h, '#88674c', 2)
      l(cord + 3, h * 0.778, cord + 3, h, '#3c302e', 1)
    }
  }
  function guide(g: Brush, x: number, y: number, w: number, h: number, c: TrackCar, t: Trial, route: Route) {
    const { r, l } = g
    const end = t.road === 3
    const side = t.road < 2 ? route.side : -route.side
    const goal = end ? 0 : side * T.lane
    const d = end ? 940 : T.gap
    const at = (xx: number) => x + w * (0.5 + xx / (T.edge * 2.3))
    r(x, y, w, h, '#080f19')
    r(x + 2, y + 2, w - 4, h - 4, '#193139')
    r(x + 3, y + h * 0.5, w - 6, 1, '#496c71')
    if (t.road !== 1) {
      r(at(goal - d), y + 3, at(d) - at(-d), h - 6, '#41897c')
      for (const n of [-1, 1]) r(at(goal + n * d), y + 3, 1, h - 6, mint)
    } else {
      for (let k = 1; k < 13; k += 2) r(x + (w * k) / 14, y + h * 0.3, w / 14, h * 0.4, gold)
    }
    const z = at(c.x)
    r(z - w * 0.021, y + h * 0.34, w * 0.042, h * 0.47, gold)
    l(z, y + h * 0.47, z + c.heading * 0.031, y + h * 0.17, white, 2)
  }
  function gear(g: Brush, x: number, y: number, w: number, h: number, c: TrackCar, horizontal: boolean) {
    const { r, oval, ring, l, grit } = g
    const index = 'PRND'.indexOf(c.gear) + 0.5
    r(x, y, w, h, ink)
    r(x + 1, y + 1, w - 2, h - 2, '#596985')
    r(x + 2, y + 2, w - 4, h - 4, '#233249')
    grit(x + 2, y + 2, w - 4, h - 4, w * h * 0.1)
    if (horizontal) r(x + 4, y + h * 0.22, w - 8, h * 0.24, ink)
    else r(x + w * 0.14, y + 3, w * 0.33, h - 6, ink)
    const a = x + (horizontal ? w * index * 0.25 : w * 0.295),
      b = y + (horizontal ? h * 0.32 : h * index * 0.25)
    const q = horizontal ? h * 0.205 : w * 0.228
    oval(a, b + 4, q + 2, q, ink)
    oval(a, b, q, q, '#152135')
    ring(a, b, q, q, 1, '#758ca3')
    oval(a, b - q * 0.16, q * 0.8, q * 0.74, '#344054')
    l(a - q * 0.53, b - q * 0.51, a + q * 0.41, b - q * 0.56, '#7d8492')
    l(a - q * 0.37, b - q * 0.15, a + q * 0.31, b - q * 0.16, '#deb273')
  }
  function key(g: Brush, x: number, y: number, q: number, angle: number) {
    const { oval, ring, r, l, p } = g
    oval(x, y, q, q, ink)
    ring(x, y, q * 0.947, q * 0.947, 2, '#778b9e')
    oval(x, y, q * 0.681, q * 0.681, '#565966')
    ring(x, y, q * 0.688, q * 0.688, 1, '#e2c68e')
    const at = (a: number, b: number) => [
      x + q * (Math.cos(angle) * a - Math.sin(angle) * b),
      y + q * (Math.sin(angle) * a + Math.cos(angle) * b),
    ]
    for (let k = -1; k < 2; k++)
      l(x + q * Math.sin(k), y - q * Math.cos(k), x + q * 0.8 * Math.sin(k), y - q * 0.8 * Math.cos(k), gold, 2)
    p('#c48949', ...at(-0.21, -0.78), ...at(0.22, -0.78), ...at(0.22, 0.47), ...at(-0.21, 0.47))
    p('#253544', ...at(-0.14, -0.71), ...at(0.15, -0.71), ...at(0.15, 0.43), ...at(-0.14, 0.43))
    const [u, v] = at(0, 0.42)
    ring(u, v + q * 0.24, q * 0.24, q * 0.27, 1, gold)
    r(u - q * 0.29, v + q * 0.45, q * 0.57, q * 0.58, '#d05943')
    r(u - q * 0.17, v + q * 0.55, q * 0.3, 1, gold)
  }
  function wing(g: Brush, assets: Assets, c: TrackCar, side: number, body: Detail['p'], route: Route) {
    const { r, p, l, image, glow } = g
    const w = g.c.canvas.width,
      h = g.c.canvas.height
    const head = c.heading * 0.001
    const vanishing = w * ((side < 0 ? 0.84 : 0.16) + head * 0.62)
    const horizon = h * 0.231
    const eye = c.x + side * 1100
    const X = (x: number, z: number) => vanishing + (w * 0.7 * (x - eye)) / Math.max(1250, z)
    const Y = (z: number) => horizon + (h * 1280) / Math.max(1250, z)
    const Z = (z: number) => c.z + 730 - z
    image(assets.sky, side < 0 ? -w : 0, 0, w * 2, h * 0.34)
    for (let y = Math.ceil(horizon); y < h; y++) {
      const z = (h * 1280) / Math.max(0.1, y - horizon)
      const row = Math.floor((c.z - z) / 45) & 511
      r(0, y, w, 1, '#9ab2d3')
      g.c.drawImage(assets.road, 0, row, 512, 1, Math.floor(X(-5500, z)), y, Math.ceil((7700 * w) / z), 1)
      const curb = X(side * 5520, z)
      if (curb >= 0 && curb <= w) r(curb, y, 2, 1, '#d7ebff')
      if (z > 1100 && z < 35600 && Math.floor(z * 0.001) % 3 === 0) r(curb + side * 4, y, 2, 1, '#788ba1')
      if (Math.abs(z - Z(T.bay)) < 3150) {
        r(X(side * 2130, z), y, Math.max(1, (w * 145) / z), 1, '#faebc6')
        if (Math.abs(z - Z(T.bay - 3180)) < 196 || Math.abs(z - Z(T.bay + 2950)) < 196) {
          const x = X(-2150, z)
          r(x, y, Math.max(1, X(2150, z) - x), 2, white)
        }
      }
    }
    for (let z = -2; z < 20; z++) {
      const at = Z(z * 3990)
      if (at < 1450 || at > 34200) continue
      const x = X(side * 6010, at),
        q = (h * 730) / at
      r(x, Y(at) - q * 2, q * 0.36, q * 2, ink)
      r(x, Y(at) - q * 1.88, q * 0.36, q * 0.51, gold)
      if (z % 3 === 1) {
        r(x, Y(at) - q * 5, q * 0.19, q * 3.1, dark)
        r(x - 1, Y(at) - q * 5, q * 0.51, 2, '#ffe98b')
        glow(x, Y(at) - q * 5, 3, '#ffb757')
      }
    }
    for (const [at, gap] of [
      [T.gate, route.side],
      [T.turn, -route.side],
    ]) {
      const z = Z(at)
      if (z < 1400 || z > 23800) continue
      for (let n = -5; n <= 5; n++) {
        const x = n * 1060
        if (Math.abs(x - gap * T.lane) < 1700) continue
        cone(g, X(x, z), Y(z), Math.max(2, (h * 712) / z))
      }
    }
    const inner = side > 0 ? 0 : w
    p('#' + body.box, inner, 0, inner + w * 0.17 * side, h * 0.03, inner + w * 0.25 * side, h, inner, h)
    p(
      '#' + body.stripe,
      inner,
      h * 0.65,
      inner + w * 0.21 * side,
      h * 0.48,
      inner + w * 0.24 * side,
      h * 0.59,
      inner,
      h * 0.83
    )
    l(inner + w * 0.16 * side, 0, inner + w * 0.25 * side, h, ink)
    l(inner + w * 0.14 * side, 0, inner + w * 0.22 * side, h, cold)
    r(inner + w * 0.109 * side, h * 0.13, 2, h * 0.18, dark)
    r(inner + w * 0.088 * side, h * 0.55, 2, h * 0.122, c.gear === 'R' ? white : '#b63834')
    if (c.gear === 'R') glow(inner + w * 0.09 * side, h * 0.55, 7, '#fff7d0')
  }
  function draw(s: State, canvas: HTMLCanvasElement, route: Route, small: boolean) {
    const w = canvas.width,
      h = canvas.height,
      g = A.brush(canvas)
    const { r, l, oval, p, image, glow } = g
    const mirror = A.off(w * (small ? 0.46 : 0.247), h * (small ? 0.077 : 0.1))
    const side = A.off(w * (small ? 0.149 : 0.093), h * 0.109)
    const sideg = A.brush(side)
    const assets = {
      s,
      sky: A.skyline(s, w * 2, h * 0.28),
      road: asphalt(),
      depot: A.store(s, 172, 94, 1),
      shops: Array.from({ length: 5 }, (_, i) => A.store(s, 138, 92, i)),
    }
    const interior = A.off(w, h)
    wheelhouse(A.brush(interior), route, w, h, small)
    const idle = T.fresh()
    const d = deps.Motors.detail(s, required(s.motorsShift).id)
    const rear = A.brush(mirror)
    const lower = h * 0.51
    const mx = w * (small ? 0.61 : 0.53),
      my = h * 0.042
    function glass(img: HTMLCanvasElement, x: number, y: number, on: boolean) {
      const q = img.width,
        v = img.height
      r(x - 3, y - 3, q + 6, v + 7, ink)
      r(x - 4, y - 2, q + 8, v + 4, '#142136')
      r(x - 2, y - 3, q + 3, 1, '#8da3be')
      r(x - 2, y + v + 1, q + 4, 1, '#3d485a')
      r(x - 1, y - 2, q * 0.45, 1, '#bd9874')
      r(x - 1, y - 1, q + 2, v + 2, on ? gold : '#677786')
      image(img, x, y)
      r(x, y, q, v, '#45768c26')
      p('#e6fbff27', x + q * 0.22, y, x + q * 0.28, y, x + q * 0.14, y + v, x + q * 0.08, y + v)
    }
    return (
      t: Trial,
      seconds: number,
      angle: number | null | undefined,
      pedalDown: string,
      wheel: number,
      blink: boolean
    ) => {
      const c = t.car || idle
      const on = !!t.notch,
        live = t.notch === 2
      const road = projection(w, h, c, false)
      const buzz = live && d.noise !== 'quiet' ? Math.max(0, Math.sin(seconds * 11)) ** 3 : 0
      const bump = blink && c.bounce ? Math.sin(c.bounce * 0.91) * c.bounce * h * 0.001 : 0
      road.horizon += bump
      g.c.save()
      g.c.translate(0, Math.round(bump))
      track(g, assets, c, road, route, false)
      g.c.restore()
      if (route.snow) A.flakes(g, w, lower, seconds, 155)
      if (c.spill === 1) {
        for (let k = 0; k < 98; k++) {
          const x = w * (0.31 + A.noise(k) * 0.55),
            y = h * (0.21 + A.noise(k + 414) * 0.298),
            q = A.noise(k + 191) * w * 0.017
          oval(x, y, q, q * 0.79, '#af642c9c')
          l(x - q * 0.6, y - q * 0.3, x - q * 0.25, y - q * 0.61, '#fff09f99')
        }
      }
      image(interior, 0, 0)
      track(rear, assets, c, projection(mirror.width, mirror.height, c, true), route, true)
      if (!small) {
        r(w * 0.654, 0, w * 0.01, my + 3, ink)
        glass(mirror, mx, my, c.gear === 'R')
      } else if (c.gear === 'R') glass(mirror, w * 0.28, h * 0.154, true)
      for (const sign of [-1, 1]) {
        wing(sideg, assets, c, sign, d.p, route)
        glass(side, sign < 0 ? 2 : w - side.width - 3, h * 0.366, c.gear === 'R')
      }
      const x = w * (small ? 0.285 : 0.31)
      const size = Math.min(h * 0.106, w * (small ? 0.094 : 0.104))
      const y = h * (small ? 0.611 : 0.684)
      dial(g, w * (small ? 0.112 : 0.144), y, size, c.speed * 0.0036, 30, 5, 'km/h', white, on)
      dial(
        g,
        w * (small ? 0.452 : 0.48),
        y,
        size,
        live ? 0.69 + buzz * 0.4 + c.speed / 2450 : 0,
        5,
        1,
        route.heavy ? 'x1000' : 'kW x10',
        gold,
        on
      )
      if (!small) {
        for (let k = 0; k < 5; k++) {
          const light =
            on &&
            ((k === 4 && c.hit) || (k === 2 && c.gear === 'P') || (k === 1 && c.foot === 'b') || t.notch === 1)
          const a = w * (0.268 + k * 0.021)
          r(a, h * 0.673, w * 0.012, h * 0.012, light ? (k % 2 ? warm : gold) : '#2c3440')
          if (light) glow(a, h * 0.67, w * 0.02, '#ffac43', 0.43)
        }
      }
      const q = Math.min(w * (small ? 0.229 : 0.154), h * 0.206)
      steer(g, x, h * (small ? 0.817 : 0.828), q, wheel)
      if (t.car && t.road !== 4) {
        if (small) gear(g, w * 0.553, h * 0.577, w * 0.424, h * 0.119, c, true)
        else gear(g, w * 0.59, h * 0.617, w * 0.097, h * 0.345, c, false)
        if (!small) guide(g, w * 0.724, h * 0.633, w * 0.164, h * 0.065, c, t, route)
      } else {
        const a = angle ?? (t.notch - 1) * 0.98
        key(g, w * (small ? 0.714 : 0.631), h * (small ? 0.625 : 0.746), Math.min(w * 0.086, h * 0.074), a)
      }
      if (small) {
        pedal(g, w * 0.547, h * 0.776, w * 0.206, h * 0.15, pedalDown === 'b', false)
        pedal(g, w * 0.802, h * 0.76, w * 0.142, h * 0.174, pedalDown === 'g', true)
      } else {
        pedal(g, w * 0.731, h * 0.819, w * 0.111, h * 0.152, pedalDown === 'b', false)
        pedal(g, w * 0.881, h * 0.768, w * 0.073, h * 0.207, pedalDown === 'g', true)
      }
      if (!small) {
        cup(g, w * 0.938, h * 0.6 + Math.sin(seconds * 11) * buzz, h * 0.102, seconds, c)
        if (on) glow(w * 0.32, h * 0.624, w * 0.06, '#4bbc9a', 0.095)
      } else cup(g, w * 0.919, h * 0.495 + Math.sin(seconds * 11) * buzz, h * 0.052, seconds, c)
    }
  }
  return Object.freeze({ draw, steer, dial, pedal, cone })
}
export type MotorsRoadApi = ReturnType<typeof createMotorsRoad>

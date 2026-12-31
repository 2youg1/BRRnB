import { CampPixel as C, type Pixels } from './camp-pixel.ts'
import type { BathApi } from './bath'
import { H } from './calendar.ts'
import type { Weather } from './climate'
export type State = Parameters<BathApi['current']>[0]
type Active = Parameters<BathApi['flow']>[1]
export type Model = Active | ({ stage: 'entry' } & Partial<Record<Exclude<keyof Active, 'stage'>, never>>)
export type Point = { x: number; y: number }
export type Dial = Point & {
  a: 'heat' | 'valve' | 'red' | 'blue' | 'left' | 'right' | 'sweep'
  start: number
  max: number
  len: number
  vertical?: boolean
}
export type Target = Point & {
  go: string
  item: string
  accept: string
  dial?: Dial
  width: number
  height: number
  n?: string
}
export type Drag = Target & {
  origin: Point
  id: number
  button: HTMLButtonElement
  moved: boolean
  value?: number
}
type Latch = { X: number; base: number; shelf: number; k: number; a: number; green: string; frost: boolean }
export type Lock = Latch & { image: HTMLCanvasElement }
export type Scene = {
  s: State
  m: Model
  q: NonNullable<ReturnType<BathApi['profile']>>
  chat: number
  wx: Weather
  latch?: Lock
}
type Stream = Point & { base: number; k: number; on: boolean; f: { rate: number; temp: number } }
export type Frame = Omit<Scene, 'latch'> & {
  w: number
  h: number
  small: boolean
  targets: Target[]
  latch?: Latch
  windows: (Point & { w: number; h: number })[]
  streams: Stream[]
  drops: (Point & { span: number })[]
  water: number
  spot: (
    go: string,
    x: number,
    y: number,
    width: number,
    height: number,
    name: string,
    cap: string,
    item?: string,
    accept?: string,
    style?: string,
    dial?: Dial
  ) => void
  label: (x: number, y: number, width: number, height: number, lines: string[], style: string) => void
}
type Dependencies = { Bath: BathApi; W: { daylight(s: State): boolean } }
const ink = '#151728',
  brass = '#d89045',
  cream = '#ffdfa1',
  snow = '#ecf8ed',
  ice = '#9acecf',
  rust = '#823731'
export function createBathArt(deps: Dependencies) {
  const B = deps.Bath
  const int = Math.round
  const rim = (
    p: Pixels,
    x: number,
    y: number,
    w: number,
    h: number,
    base: string,
    top: string,
    shade: string
  ) => {
    p.rect(x - 1, y - 1, w + 2, h + 3, ink)
    p.rect(x, y, w, h, base)
    p.rect(x, y, w - 1, 1, top)
    p.rect(x, y, 1, h - 1, top)
    p.rect(x, y + h - 2, w, 2, shade)
    p.rect(x + w - 2, y + 1, 2, h - 1, shade)
  }
  function planks(p: Pixels, x: number, y: number, w: number, h: number, dark = false, size = 17) {
    const { rect, rand, pick, patch, fade } = p
    rect(x, y, w, h, '#231626')
    for (let j = 0; j < h; j += size) {
      const a = Math.min(size - 1, h - j)
      if (a < 2) continue
      const base = pick(dark ? ['#633337', '#5e3232', '#592b2b'] : ['#af5d3e', '#b76943', '#aa5a38', '#a95938'])
      rect(x, y + j, w, a, base)
      rect(x, y + j, w, 1, dark ? '#a25a43' : '#e99a61')
      rect(x, y + j + a - 1, w, 1, '#4e2730')
      for (let i = 0; i < w / 5; i++) {
        const k = rand(w)
        rect(
          x + k,
          y + j + 1 + rand(a - 2),
          Math.min(w - k, 2 + rand(38)),
          1,
          pick(['#42172b35', '#ffa56938', '#321d2921', '#ffcf8324'])
        )
      }
      patch(x, y + j + 1, w, a - 1, ['#fada901e', '#33132538'], w / 3, 3)
    }
    fade(x, y, w, h, '#3d1d2624', '#2113298c')
  }
  function pipe(p: Pixels, x: number, y: number, len: number, wide = 8, across = false, old = false) {
    const { rect } = p
    const box = (u: number, v: number, w: number, h: number, c: string) =>
      across ? rect(x + v, y + u, h, w, c) : rect(x + u, y + v, w, h, c)
    const pal = old
      ? ['#5a2e31', '#b26135', '#f7bd6c', '#fed18b', '#853e2e']
      : ['#293246', '#687987', '#b4d0c9', '#f2ecc5', '#3c455c']
    box(-1, 0, wide + 2, len, ink)
    box(0, 0, wide, len, pal[0])
    box(1, 0, wide - 3, len, pal[1])
    box(2, 0, Math.max(1, wide * 0.22), len, pal[2])
    box(2, 0, 1, len, pal[3])
    for (let i = 0; i < len / 6; i++) box(1 + p.rand(wide - 3), p.rand(len - 4), 1, 2 + p.rand(3), '#2b1a3038')
    for (const i of [4, len - 8]) {
      box(-2, i - 1, wide + 4, 6, ink)
      box(-1, i, wide + 2, 4, pal[4])
      box(1, i, wide - 2, 3, pal[1])
      box(2, i, 2, 3, pal[3])
    }
  }
  function lamp(p: Pixels, x: number, y: number) {
    const { rect, ellipse, halo, shape, line } = p
    line(x, 0, x, y, ink, 2)
    rect(x - 4, y - 11, 8, 10, '#3d2830')
    rect(x - 3, y - 10, 3, 5, '#956043')
    shape([x - 4, y - 7, x + 5, y - 7, x + 17, y + 2, x - 17, y + 2], ink)
    shape([x - 4, y - 6, x + 4, y - 6, x + 14, y + 1, x - 14, y + 1], '#476263')
    line(x - 8, y - 2, x - 3, y - 5, ice, 2)
    rect(x - 17, y + 1, 34, 2, '#ce894c')
    shape([x - 15, y + 3, x + 15, y + 3, x + 72, y + 130, x - 72, y + 130], '#ffbd5421')
    halo(x, y + 3, 85, '#ffa6385f')
    halo(x, y + 3, 32, '#ffbc5bc3')
    ellipse(x, y + 3, 14, 2, '#ffe18a')
    ellipse(x, y + 4, 7, 2, '#fff8d0')
  }
  function tiles(p: Pixels, g: Frame, x: number, y: number, w: number, h: number) {
    const { rect, rand, patch, pick, fade } = p
    const pan = g.q.pan,
      pool = g.q.pool
    const sx = pool ? 29 : pan ? 27 : 16,
      sy = pool ? 13 : pan ? 12 : 16
    rect(x, y, w, h, pool ? '#342930' : pan ? '#542f37' : '#304559')
    for (let dy = 0; dy < h; dy += sy) {
      for (let dx = dy % (sy * 2) && sx > 16 ? -int(sx / 2) : 0; dx < w; dx += sx) {
        const X = x + dx,
          Y = y + dy
        const c = pick(
          pool
            ? ['#726059', '#654e4b', '#66504c', '#765649']
            : pan
              ? ['#a75643', '#b96649', '#934539', '#9f5042']
              : ['#448391', '#4e8c97', '#478593', '#5a9597', '#498999']
        )
        rect(X, Y, sx - 1, sy - 1, c)
        rect(X, Y, sx - 1, 1, '#ffebbf54')
        rect(X, Y, 1, sy - 2, '#ffd49938')
        rect(X + 1, Y + sy - 2, sx - 2, 1, '#151d3240')
        if (rand(7) === 0) rect(X + 1, Y + 1, 2 + rand(5), 1, '#ffe7bc55')
        if (rand(13) === 0) p.path([X + 4, Y, X + 6, Y + 3, X + 5, Y + 4, X + 10, Y + 8], '#1c2e4659')
        patch(X, Y, sx - 1, sy - 1, ['#fee6ba2a', '#29344532'], 10, 2, 2)
      }
    }
    fade(x, y, w, h, '#12143075', '#9bf8ed05')
  }
  function glass(p: Pixels, g: Frame, x: number, y: number, w: number, h: number) {
    const { rect, line, fade, rand } = p
    const { s, wx } = g
    rect(x - 5, y - 4, w + 10, h + 12, ink)
    rect(x, y, w, h, '#477da3')
    const img = C.image(s.loc)
    const sw = Math.floor(img.naturalWidth / 2),
      sh = Math.floor(img.naturalHeight / 2)
    if (sw) {
      const crop = Math.min(sw - 4, int(2.75 * w), int((sh * 0.8 * w) / h))
      const ht = Math.min(sh - 4, int((h * crop) / w))
      const sx = sw * (s.loc % 2) + int((sw - crop) * 0.5),
        sy = sh * Number(s.loc % 4 >= 2) + 2
      p.ctx.drawImage(img, sx, sy, crop, ht, x, y, w, h)
    }
    const day = deps.W.daylight(s),
      sunset = (s.t / H) % 24 >= 16 && (s.t / H) % 24 < 18
    fade(x, y, w, h, sunset ? '#ff94595e' : day ? '#97deff75' : '#08294c30', day ? '#d9fbeba4' : '#567b938b')
    g.windows.push({ x, y, w, h })
    if (g.q.pool && h > 95) {
      const X = x + w * 0.67,
        Y = y + h * 0.65
      p.shape([X - 8, Y, X - 4, Y - 46, X + 4, Y - 46, X + 8, Y], '#c8d6cc')
      p.shape([X - 8, Y, X - 4, Y - 46, X, Y - 46, X + 1, Y], '#798fa7')
      for (let j = 0; j < 2; j++) rect(X - 5, Y - 38 + j * 17, 10, 5, '#954335')
      rim(p, X - 6, Y - 54, 12, 11, '#f9c26a', '#fee7a7', '#88494a')
      p.shape([X - 9, Y - 54, X, Y - 61, X + 9, Y - 54], '#713439')
      rect(X - 1, Y - 59, 1, 22, '#3c4155')
      p.halo(X, Y - 49, 28, '#ffcd7999')
      p.shape([X, Y - 50, x + w, Y - 70, x + w, Y - 41], '#ffe8b338')
    }
    for (let i = 0; i < w / 2; i++) {
      const X = x + rand(w)
      const H = rand(Math.max(1, h * 0.22)) + 1
      rect(X, y + h - H, 1, H, '#d6f8fb55')
      if (i % 3 === 1) rect(X, y + rand(h * 0.72), 1, 1 + rand(7), '#e2f7ff63')
    }
    if (wx.precip || wx.temp < 0) p.patch(x, y, w, h, ['#d4e9fc55', '#fffbef75'], (w * h) / 83, 2)
    for (let i = x + int(w / 4); i < x + w - 2; i += int(w / 4)) {
      rect(i - 2, y, 5, h, ink)
      rect(i - 1, y, 2, h, '#8a5442')
      rect(i + 2, y, 1, h, '#e7bb80')
      line(i - 4, y, i - 4, y + h, '#acc9df4a')
    }
    rect(x, y + h * 0.46, w, 3, ink)
    rect(x, y + h * 0.46 + 2, w, 1, '#a96547')
    rim(p, x - 6, y + h, w + 12, 7, '#7d402f', '#e39b62', '#533233')
  }
  function dial(p: Pixels, x: number, y: number, k: number, value = 0.69) {
    const { ellipse, line } = p
    for (const [r, c] of [
      [19, ink],
      [18, '#814331'],
      [16, '#e3a55e'],
      [14, ink],
      [13, '#ffdf9e'],
    ] as const)
      ellipse(x, y, int(r * k), int(r * k), c)
    for (let n = 0; n < 13; n++) {
      const a = (n * Math.PI) / 9 + Math.PI * 0.85
      line(
        x + Math.cos(a) * 11 * k,
        y + Math.sin(a) * 11 * k,
        x + Math.cos(a) * 9 * k,
        y + Math.sin(a) * 9 * k,
        n > 8 ? rust : ink
      )
    }
    const a = Math.PI * (0.85 + (value * 4) / 3)
    line(x, y, x + Math.cos(a) * 10 * k, y + Math.sin(a) * 10 * k, '#9f342e', 2)
    ellipse(x, y, 2, 2, ink)
  }
  function bottle(p: Pixels, x: number, y: number, k: number, shade: string) {
    stamp(p, 'soap' + shade, x, y, k, (p) => {
      p.ellipse(0, 0, 11, 3, '#121426a8')
      rim(p, -4, -25, 8, 8, shade, cream, '#303347')
      rim(p, -7, -20, 14, 19, shade, '#ffdf8d', '#2b3148')
      p.rect(-5, -19, 2, 14, '#ffffff4a')
      p.rect(-5, -16, 10, 10, '#f4d598')
      p.ellipse(0, -11, 3, 3, shade)
      p.rect(-3, -30, 3, 5, '#c7d3b2')
      rim(p, -11, -32, 14, 3, '#dee2bd', snow, '#5e6f81')
    })
  }
  function wall(p: Pixels, g: Frame, deck: number) {
    const { w, ellipse, path, rect, line } = p
    for (const X of [w * 0.355, w * 0.645]) {
      if (g.q.pan && g.m.tag !== undefined) {
        pipe(p, X - 4, deck * 0.37, deck * 0.59, 8, false, true)
        const f = B.flow(g.q, g.m)
        dial(p, X, deck * 0.659, g.small ? 0.72 : 1, X < w / 2 ? f.rate / 4 : f.temp / 56)
      } else if (g.q.pool) {
        const x = X - 7
        line(x, deck * 0.94, x + 15, deck * 0.526, '#2b332d', 3)
        line(x, deck * 0.94, x + 15, deck * 0.526, '#ac9568')
        for (let j = 0; j < 6; j++) {
          const y = deck * (0.85 - j * 0.056)
          const d = j % 2 ? 1 : -1
          line(x + j * 2, y, x + j * 2 + d * 14, y - 17, '#2c4a42', 4)
          line(x + j * 2, y - 2, x + j * 2 + d * 14, y - 18, '#88aa72', 2)
          line(x + j * 2, y, x + j * 2 + d * 19, y - 9, '#749056', 2)
        }
        stone(p, x - 15, deck * 0.86, 40, 22)
      } else {
        const y = deck * 0.698
        ellipse(X, y, 15, 8, '#174b6388')
        p.shape([X - 11, y, X - 24, y - 7, X - 22, y + 7], '#174b6399')
        ellipse(X + 7, y - 1, 2, 2, cream)
        path([X - 12, y + 3, X - 5, y + 7, X + 5, y + 7, X + 10, y + 5], '#8cd1ce9c')
        for (let a = 0; a < 3; a++) ellipse(X + 17 + a * 3, y - 3 - 5 * a, 2, 2, '#b1e3de75')
        for (let i = -2; i <= 2; i++) rect(X + i * 2, y - 2, 1, 5, '#87c7c78c')
      }
    }
    if (g.q.pool) for (let x = -10; x < w; x += 32) stone(p, x, deck - 16, 32, 17)
  }
  function foot(p: Pixels, x: number, y: number, k: number, dir: number, snowy = false) {
    stamp(p, 'trail' + dir + snowy, x, y, k, (p) => {
      const c = snowy ? '#deeafdac' : '#1a283672'
      p.ellipse(0, 0, 7, 5, c)
      p.ellipse(dir * 4, -9, 9, 5, c)
      for (let i = 0; i < 5; i++) p.line(-3 + i * 3, -7, 1 + i * 3, -12, '#68afc055')
      p.patch(-11, -17, 24, 25, ['#e1edfb55', '#22374b88'], 25)
    })
  }
  function room(p: Pixels, g: Frame, deck: number) {
    const { w, h, rect, fade, line, patch, rand } = p
    const { q } = g
    tiles(p, g, 0, 0, w, deck)
    if (q.pool) for (let x = 0; x < w; x += 43) rim(p, x, 0, 4, deck, '#553531', '#8e5841', '#321d26')
    rect(0, deck - 9, w, 9, '#26243a')
    rect(0, deck - 7, w, 3, '#7da7a6')
    fade(0, deck, w, h - deck, q.pool ? '#6b5753' : '#628593', '#1f223b')
    for (let x = -w; x < w * 2; x += 32) line(x, deck, (x - w / 2) * 3 + w / 2, h, '#223552', 2)
    for (let y = deck, step = 8; y < h; y += step, step += 5) {
      rect(0, y, w, 2, '#233044')
      rect(0, y + 2, w, 1, '#94d5d74a')
    }
    patch(0, deck, w, h - deck, ['#f3d5992a', '#cfedef36', '#0a13273b'], w * 2, 12)
    for (let j = 0; j < 100; j++) {
      const x = rand(w),
        y = deck + rand(h - deck)
      rect(x, y, rand(20) + 1, 1, '#eafaf957')
    }
  }
  function beams(p: Pixels) {
    const { w, h } = p
    planks(p, 0, 0, w, 23, true, 10)
    for (const x of [-1, w - 16]) {
      rim(p, x, 0, 16, h * 0.7, '#7e4036', '#a86443', '#472332')
      p.patch(x, 0, 16, h * 0.65, ['#f1ae6530', '#1f102a3a'], 110, 1, 11)
    }
    pipe(p, 0, 21, w, 5, true, true)
  }
  function cloth(p: Pixels, x: number, y: number, w: number, h: number, c = '#aa3a3a') {
    const { rect, shape, line, rand } = p
    rect(x + 2, y + 3, w, h, ink)
    rect(x, y, w, h, c)
    for (let i = 2; i < w - 3; i += 2 + rand(7)) {
      rect(x + i, y, 1 + rand(2), h, '#27132635')
      rect(x + i + 2, y, 2, h, '#ffbc7735')
    }
    for (let i = 0; i < 3; i++) {
      const X = x + int((i * w) / 3)
      rect(X + 1, y + h - 4, w / 3 - 2, 1, '#dc9653')
      if (i) shape([X, y + 5, X + 1, y + h * 0.82, X + 3, y + h + 2, X - 2, y + h], ink)
    }
    line(x, y + 3, x + w, y + 3, '#edb67578')
  }
  const sprites = new Map<string, HTMLCanvasElement>()
  function stamp(p: Pixels, id: string, x: number, y: number, k: number, draw: (brush: Pixels) => void) {
    let canvas = sprites.get(id)
    if (!canvas) {
      canvas = document.createElement('canvas')
      const brush = C.create(canvas, 7192 + id.length, 144, 192)
      brush.ctx.translate(72, 96)
      draw(brush)
      sprites.set(id, canvas)
    }
    p.ctx.drawImage(canvas, int(x - 72 * k), int(y - 96 * k), int(144 * k), int(192 * k))
  }
  function bathMark(p: Pixels, x: number, y: number, k: number) {
    stamp(p, 'steam', x, y, k, (p) => {
      const { path } = p
      for (const i of [-7, 0, 7]) path([i, -12, i - 2, -9, i - 2, -6, i + 1, -2, i, 1, i - 2, 3], cream, 2)
      path([-13, 0, -17, 3, -15, 6, -10, 9, -5, 10, 6, 10, 12, 8, 16, 5, 16, 2, 13, 0], cream, 3)
      path([-10, 3, -6, 5, 6, 5, 10, 3], cream, 2)
    })
  }
  function towels(p: Pixels, x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const X = x + p.rand(4) - 2,
        Y = y - 8 * i
      rim(p, X - 25, Y - 8, 50, 9, i % 2 ? '#88bfc0' : '#edd5a7', snow, i % 2 ? '#427684' : '#ad7857')
      p.rect(X - 15, Y - 8, 2, 7, '#b74e43')
      p.rect(X - 11, Y - 8, 1, 7, '#b74e43')
      p.patch(X - 23, Y - 6, 46, 4, ['#fffdc033', '#53333124'], 30)
    }
  }
  function keeper(p: Pixels, g: Frame, x: number, y: number, k: number) {
    const { pan, pool } = g.q
    const coat = pool ? '#535991' : pan ? '#3b667c' : '#176b66',
      lit = pool ? '#939ad1' : pan ? '#719aa2' : '#50aba1'
    const hair = pool ? '#4a3746' : pan ? '#333040' : '#452337'
    const skin = '#eeaf7f',
      light = '#ffcf96'
    stamp(p, 'keeper' + g.s.loc + '-' + (g.chat % 2), x, y, k, (p) => {
      const { rect, ellipse, path, shape, line, patch } = p
      const body = [-42, -4, -39, -24, -32, -33, -21, -39, 18, -39, 31, -34, 39, -24, 43, -4, 38, 1, -39, 1]
      shape(body, coat)
      path([...body, -42, -4], ink, 3)
      for (const i of [-1, 1]) {
        line(i * 22, -24, i * 22, -3, '#1c3547', 3)
        path([i * 20, -37, i * 22, -23, i * 22, -12], lit, 2)
        path([i * 24, -34, i * 33, -29, i * 37, -21], lit, 2)
        rect(i * 31 - 7, -12, 14, 5, lit)
      }
      shape([-16, -28, 16, -28, 23, 0, -22, 0], '#d59b68')
      rect(-17, -15, 35, 13, '#f6ce92')
      patch(-15, -13, 29, 8, ['#ae623c33', '#ffe6be99'], 26)
      path([-17, -33, -15, -17, 16, -17, 16, -33], cream, 3)
      if (!pan) {
        ellipse(pool ? 18 : -18, -73, 12, 12, ink)
        ellipse(pool ? 18 : -18, -74, 10, 9, hair)
        rect(pool ? 12 : -25, -79, 14, 2, '#9c5248')
        line(pool ? 22 : -21, -66, pool ? 33 : -32, -78, '#ffd378', 2)
      }
      ellipse(0, -54, 28, 26, ink)
      ellipse(0, -55, 26, 24, hair)
      for (const i of [-24, 24]) {
        ellipse(i, -47, 4, 6, ink)
        ellipse(i, -47, 3, 4, '#c27355')
      }
      ellipse(0, -50, 22, 19, '#b16b56')
      ellipse(0, -52, 21, 19, skin)
      ellipse(0, -54, 20, 15, light)
      shape(
        [
          -22, -52, -24, -65, -16, -73, 8, -75, 20, -68, 23, -52, 17, -56, 13, -66, 6, -60, -8, -57, -4, -62, -15,
          -59, -16, -55,
        ],
        hair
      )
      path([-20, -62, -16, -68, -7, -71, 2, -71], '#825058', 2)
      if (pan) {
        ellipse(0, -71, 22, 10, ink)
        ellipse(0, -71, 20, 8, '#b85730')
        for (let i = -15; i <= 16; i += 5) line(i, -73, i, -68, '#eb8c49', 2)
        rim(p, -24, -69, 49, 8, '#c16132', '#ffac5e', '#a13d29')
      }
      for (const i of [-1, 1]) {
        const X = i * 10
        line(X - 4, -55, X + 3, -56, '#674034', 2)
        if (g.chat % 2) path([X - 3, -49, X, -52, X + 2, -49], ink, 2)
        else {
          rect(X - 1, -52, 3, 5, ink)
          rect(X, -52, 1, 1, snow)
        }
        rect(X + i * 4 - 3, -44, 6, 2, '#e38261')
        if (pan || pool) {
          path([X - 8, -53, X + 7, -53, X + 7, -47, X + 4, -44, X - 5, -44, X - 7, -47, X - 8, -53], '#472d35', 2)
          line(X - 6, -52, X - 5, -50, snow)
          rect(-3, -51, 6, 1, ink)
        }
      }
      rect(-1, -46, 3, 2, '#ca7954')
      if (pan) {
        ellipse(0, -41, 9, 3, hair)
        rect(-4, -40, 8, 2, cream)
      } else path([-4, -40, -2, -38, 3, -38, 5, -40], '#a4403d', 2)
      const scarf = pool ? '#5fb4b0' : pan ? '#983e32' : '#cb4e33'
      path([-21, -33, -15, -29, -4, -25, 10, -25, 20, -32], ink, 9)
      path([-21, -34, -15, -30, -4, -26, 10, -26, 20, -33], scarf, 6)
      path([-18, -34, -5, -29, 6, -29, 13, -32], pool ? ice : '#f39252', 2)
      rect(8, -27, 9, 17, scarf)
      rect(9, -27, 2, 16, pool ? ice : '#fc9359')
      for (const X of [-29, 30]) {
        ellipse(X, -3, 11, 7, ink)
        ellipse(X, -4, 9, 5, skin)
        rect(X - 6, -8, 12, 3, light)
        for (let j = -5; j < 7; j += 4) rect(X + j, -4, 1, 5, '#ad6456')
      }
    })
  }
  function duck(p: Pixels, x: number, y: number, k: number, white: boolean, feel = 0) {
    stamp(p, 'duck' + white + feel, x, y, k, (p) => {
      const { ellipse, rect } = p
      ellipse(0, 2, 13, 3, '#22162c88')
      ellipse(0, -4, 12, 7, ink)
      const neck = feel < 0 ? 3 : feel > 0 ? -2 : 0
      ellipse(5, -12 + neck, 7, 7, ink)
      const c = white ? '#f3e9c9' : '#ffd457'
      ellipse(0, -4, 10, 5, c)
      ellipse(5, -12 + neck, 6, 6, c)
      ellipse(-3, -4, 6, 3, white ? '#afc8c5' : '#ed9636')
      rect(7, -14 + neck, 2, 3, ink)
      rect(10, -11 + neck, 5, 3, feel > 0 ? snow : '#e26c2e')
      if (feel > 0) rect(10, -9 + neck, 5, 1, ink)
      rect(-4, -6, 5, 1, snow)
    })
  }
  function fob(p: Pixels, x: number, y: number, k: number, i: number, dim = false) {
    stamp(p, 'fob' + i + '-' + dim, x, y, k, (p) => {
      const { rect, ellipse, path, line, patch } = p
      const c = ['#b13537', '#27888a', '#5369a3'][i]
      ellipse(2, 24, 24, 4, '#15132566')
      for (const [r, color] of [
        [13, ink],
        [11, c],
        [9, cream],
        [8, ink],
      ] as const) {
        const pts = []
        for (let n = 0; n <= 18; n++)
          pts.push(Math.cos((n * Math.PI) / 9) * r, -14 + Math.sin((n * Math.PI) / 9) * r)
        path(pts, color, 2)
      }
      line(9, -10, 22, 11, ink, 6)
      line(9, -10, 22, 11, brass, 4)
      line(10, -10, 22, 10, cream)
      rect(18, 9, 8, 4, '#f6cc75')
      rect(21, 4, 5, 4, brass)
      rim(p, -15, -9, 31, 32, '#d19148', '#ffd281', '#7f3c26')
      rect(-13, -7, 26, 24, '#edac5a')
      patch(-12, -6, 24, 22, ['#7d382629', '#ffe4a52a'], 54, 5)
      rim(p, -6, -12, 13, 6, c, '#f5be76', ink)
      rect(-12, 13, 24, 3, c)
      if (dim) rect(-16, -8, 33, 32, '#17203d6b')
    })
  }
  function press(p: Pixels, x: number, y: number, k: number, tag: number) {
    stamp(p, 'press' + tag, x, y, k, (p) => {
      const { rect, ellipse, line, patch } = p
      ellipse(0, 13, 61, 8, '#20112499')
      rim(p, -51, -7, 103, 22, '#46515f', '#9ebdba', '#23253b')
      rim(p, -48, -11, 96, 20, '#65838a', '#e2d5a6', '#293849')
      rim(p, -39, -8, 74, 12, '#38212c', '#1b1626', '#a4b494')
      if (tag >= 0) {
        rect(-42, -14, 54, 22, '#f0d19e')
        for (let i = 0; i < 6; i++) rect(-38, -11 + i * 3, 45, 1, '#8c493563')
        patch(-39, -11, 44, 17, ['#c37e4c4c', '#fff0ac67'], 50)
        fob(p, -24, -10, 0.84, tag)
      }
      rim(p, 18, -30, 19, 31, '#9d4133', '#f48957', '#562436')
      line(27, -22, -3, -34, ink, 9)
      line(27, -22, -3, -34, '#bd4f38', 6)
      line(27, -25, -3, -37, '#fba15f', 2)
      rim(p, -18, -39, 25, 12, '#384158', '#a69c8a', '#202238')
      ellipse(27, -21, 5, 5, ink)
      ellipse(27, -22, 3, 3, brass)
    })
  }
  function lobby(p: Pixels, g: Frame) {
    const { q, m, s, w, h, small, spot, label } = g
    const deck = int(h * (small ? 0.49 : 0.572)),
      k = Math.min(small ? 1.48 : 1.72, deck / 116, w / (small ? 240 : 370))
    room(p, g, deck + 24)
    glass(p, g, int(w * (small ? 0.29 : 0.25)), 8, int(w * (small ? 0.69 : 0.565)), deck - 18)
    const cx = w * (small ? 0.734 : 0.602)
    const left = w * (small ? 0.02 : 0.045),
      width = w * (small ? 0.45 : 0.233)
    const py = deck * (small ? 0.39 : 0.334),
      ph = deck - py - 12
    cloth(
      p,
      0,
      24,
      int(w * (small ? 0.412 : 0.31)),
      deck - 10,
      q.pool ? '#325572' : q.pan ? '#147573' : '#992f3d'
    )
    if (!small) {
      pipe(p, w * 0.818, 12, deck, 10, false, true)
      pipe(p, w * 0.844, 10, deck, 7, false)
      for (let j = 0; j < 3; j++) {
        const y = deck - 5 - j * 51
        rim(p, w * 0.867, y, w * 0.13, 6, '#7a402e', '#eab076', '#482736')
        towels(p, w * 0.93, y - 1, 4 - (j % 2))
      }
    }
    beams(p)
    const signX = small ? w * 0.236 : w * 0.407,
      signY = small ? py * 0.78 : deck * 0.34
    if (!small) {
      cloth(
        p,
        int(w * 0.305),
        16,
        int(w * 0.206),
        int(deck * 0.53),
        q.pool ? '#2b7067' : q.pan ? '#7d3943' : '#274565'
      )
      bathMark(p, signX, signY, 1.75)
    } else bathMark(p, signX, signY, 1.26)
    planks(p, int(left), int(py), int(width), int(ph), true, 12)
    rim(p, left + 5, py + 5, width - 10, ph - 9, '#183b3b', '#592d2b', '#331d2b')
    p.patch(left + 6, py + 6, width - 13, ph - 13, ['#bad6a512', '#081b272b'], (width * ph) / 9, 3)
    label(
      left + width / 2,
      py + ph / 2,
      width - 12,
      ph - 10,
      [
        q.sign,
        '08:00–23:00',
        '¥' + q.plan.fee + ' · ' + q.plan.min + '分',
        q.plan.reason ? '停 水' : !q.plan.open ? '打 烊' : q.repair ? '管网抢修' : '工装随洗',
      ],
      'board'
    )
    if (!small) lamp(p, w * 0.167, 39)
    lamp(p, w * (small ? 0.575 : 0.723), int(40 + deck * 0.08))
    if (!small) {
      const x = w * 0.36,
        Y = deck - 1
      if (q.pan) {
        pipe(p, x - 6, Y - 42, 43, 12, false, true)
        dial(p, x, Y - 39, 1.18)
        basin(p, x + 44, Y - 4, 0.61, '#2b596d')
      } else if (q.pool) {
        stone(p, x - 20, Y - 21, 48, 22)
        bottle(p, x + 28, Y - 2, 1.07, '#426553')
        bottle(p, x + 46, Y - 1, 0.91, '#8c513f')
      } else {
        bottle(p, x, Y - 2, 1.27, '#37716e')
        bottle(p, x - 19, Y - 2, 1.04, '#a3493e')
        towels(p, x + 35, Y - 1, 2)
      }
    }
    keeper(p, g, cx, deck, k)
    spot('bathview:talk', cx, deck - 41 * k, 78 * k, 80 * k, q.keeper, '')
    planks(p, 0, deck, w, h - deck, false, small ? 19 : 22)
    rim(p, 0, deck - 3, w, 6, '#985137', '#ffca7e', '#542b2e')
    p.halo(cx, deck + 9, w * 0.25, '#ffd05d38')
    const y = small ? h * 0.585 : h * 0.725
    const xs = small ? [0.185, 0.5, 0.815] : [0.117, 0.298, 0.479]
    const kw = Math.min(small ? w * 0.282 : w * 0.165, h * (small ? 0.139 : 0.308))
    const scale = Math.min(kw / 65, (h * (small ? 0.12 : 0.235)) / 65)
    const panelW = small ? w * 0.94 : w * 0.545
    const panelX = small ? w * 0.03 : w * 0.026
    const tagY = y + (small ? -3 : 3)
    planks(p, int(panelX), int(y - kw * 0.44), int(panelW), int(kw * 0.91), true, 15)
    rim(p, panelX, y - kw * 0.45, panelW, 4, '#a96843', '#ebbb6f', '#5b2c2f')
    for (let i = 0; i < 3; i++) {
      const x = xs[i] * w,
        held = m.tag === i
      p.ellipse(x, y - kw * 0.291, 6, 5, ink)
      p.ellipse(x, y - kw * 0.301, 4, 4, brass)
      if (i === q.blocked) {
        p.path([x, y - kw * 0.29, x - 8, y - 4, x + 7, y - 4, x, y - kw * 0.29], '#e1c89a')
        rim(p, x - kw * 0.28, y - 7, kw * 0.56, kw * 0.29, '#7a4134', '#c07a50', '#472832')
        label(x, y + kw * 0.057, kw * 0.7, kw * 0.24, ['有人'], 'muted')
        spot('bathview:neighbor', x, y, kw, kw * 0.85, '隔壁柜', '')
      } else {
        if (!held) {
          fob(p, x, tagY, scale, i)
          label(x, tagY + 3 * scale, kw * 0.7, kw * 0.29, [q.number(i)], 'stamp')
        } else {
          p.ellipse(x, tagY, kw * 0.22, kw * 0.15, '#190f2099')
          label(x, tagY, kw * 0.78, kw * 0.24, [m.stage === 'change' ? '还牌' : '已取'], 'muted')
        }
        const back = m.stage === 'change'
        spot(
          'bath:' + (back ? 'return' : 'tag') + ':' + i,
          x,
          y,
          kw,
          kw * (small ? 1.14 : 0.9),
          back ? '还到' + q.number(i) : '拿' + q.number(i) + '柜牌',
          back ? q.number(i) : B.rack[i],
          !back && !held ? 'tag' : '',
          back ? 'key' : ''
        )
      }
    }
    const px = w * (small ? 0.636 : 0.735),
      ty = h * (small ? 0.823 : 0.765)
    const ratio = Math.min((w * (small ? 0.42 : 0.245)) / 112, (h * (small ? 0.154 : 0.248)) / 59)
    press(p, px, ty, ratio, m.tag ?? -1)
    if (m.tag !== undefined) {
      label(px - 24 * ratio, ty - 8 * ratio, 40 * ratio, 16, [q.number(m.tag)], 'stamp')
      if (m.stamp) {
        p.ellipse(px - 6, ty + 2, 9, 5, rust)
        for (let i = 0; i < 3; i++) p.ellipse(px - 11 + 5 * i, ty - 4, 2, 2, rust)
      }
    }
    if (m.stage === 'ticket')
      spot(
        'bath:punch:' + m.tag,
        px,
        ty - 5 * ratio,
        116 * ratio,
        72 * ratio,
        '剪票付款 ¥' + q.plan.fee,
        '剪票付 ¥' + q.plan.fee,
        '',
        'tag'
      )
    else if (m.stage === 'change')
      spot(
        'bathview:key',
        px,
        ty - 5 * ratio,
        116 * ratio,
        72 * ratio,
        '拿回柜牌',
        '交还 ' + q.number(m.tag),
        'key'
      )
    else spot('bathview:price', px, ty - 5 * ratio, 116 * ratio, 72 * ratio, '看票价', '剪票台')
    const dx = w * (small ? 0.18 : 0.915),
      dy = h * (small ? 0.835 : 0.755)
    towels(p, dx, dy, 3)
    duck(p, dx, dy - 25, 1.6, m.stamp || q.prior || g.chat % 2 === 1)
    spot('bathview:duck', dx, dy - 22, 56, 71, '毛巾上的小鸭', '')
    const tip =
      m.stage === 'change'
        ? '已付 ¥' + q.plan.fee + '　工装已干'
        : m.stage === 'ticket'
          ? '「' + q.number(m.tag) + '」工装随洗 · 出票不退'
          : s.l.cash < q.plan.fee * 100
            ? '零钱不够'
            : q.rush
              ? '晚班下工 · 共管水弱'
              : '空柜牌在木架上'
    if (!small) label(w * 0.495, deck + 6, w * 0.4, 17, [tip], 'voice')
  }
  function boots(p: Pixels, x: number, y: number, k: number, snowy: boolean, slippers = false) {
    stamp(p, 'boots' + !!snowy + '-' + slippers, x, y, k, (p) => {
      const { ellipse, rect, line, path, shape } = p
      for (let i = 0; i < 2; i++)
        p.placed(i ? 9 : -10, i ? 0 : -6, 1, () => {
          ellipse(0, 0, 22, 4, '#161428a1')
          if (slippers) {
            ellipse(0, -6, 16, 6, ink)
            ellipse(0, -7, 15, 5, '#eccb91')
            ellipse(4, -9, 9, 7, ink)
            ellipse(4, -10, 8, 6, '#3f9a91')
            path([0, -13, 2, -15, 7, -15, 9, -12], ice, 2)
            rect(-12, -4, 25, 2, '#b38455')
            return
          }
          const outline = [
            -17, -5, -17, -30, -13, -34, 1, -34, 4, -19, 8, -14, 17, -12, 21, -8, 21, -3, 14, 0, -14, 0, -17, -5,
          ]
          shape(outline, '#713933')
          path(outline, ink, 2)
          shape([-14, -29, 1, -29, 1, -19, 6, -13, 15, -11, 18, -7, -11, -7], '#b76739')
          rect(-17, -34, 19, 8, '#4d2d2f')
          rect(-16, -34, 16, 3, '#ce9963')
          rect(-14, -32, 2, 20, '#e1904c')
          path([-15, -5, 16, -5, 19, -7], '#ffbd6a', 2)
          for (let j = 0; j < 5; j++) line(-5 + j, -25 + j * 3, 1 + j, -26 + j * 3, '#efcb8c', 2)
          rect(-16, -4, 36, 4, '#201c2c')
          for (let j = -14; j < 18; j += 5) rect(j, -3, 3, 2, '#684537')
          if (snowy) {
            rect(8, -13, 8, 3, '#c7eafa')
            rect(6, -14, 7, 2, snow)
            for (let j = 0; j < 12; j++) rect(p.rand(42) - 23, p.rand(8) - 4, 3, 1, '#acd4e2')
          }
        })
    })
  }
  function coat(p: Pixels, x: number, y: number, k: number, i: number, wet: boolean) {
    stamp(p, 'coat' + i + '-' + wet, x, y, k, (p) => {
      const { shape, path, line, rect } = p
      const lit = ['#739aab', '#60999b', '#a96f5a'][i],
        body = ['#416481', '#386c73', '#864b3e'][i]
      path([-2, -43, -4, -46, -2, -49, 2, -49, 4, -46, 0, -41, 0, -38, -20, -29, 20, -29, 0, -38], cream, 2)
      const points = [
        -20, -29, -9, -34, 8, -34, 21, -28, 29, 3, 26, 10, 19, 10, 16, 1, 17, 22, -17, 22, -16, 1, -19, 10, -27,
        10, -29, 4, -20, -29,
      ]
      shape(points, body)
      path(points, ink, 2)
      for (const d of [-1, 1]) {
        path([d * 24, 5, d * 18, -25, d * 9, -30], lit, 3)
        line(d * 15, -19, d * 16, 18, '#293548', 2)
        line(d * 14, -11, d, -11, '#efd7ac', 3)
        line(d * 23, -11, d * 18, -11, '#efd7ac', 3)
        rect(d * 9 - 4, -3, 7, 7, lit)
        rect(d * 9 - 4, -2, 7, 1, ink)
      }
      rect(-14, 17, 30, 3, '#2c3a4b')
      line(0, -28, 0, 19, ink, 2)
      path([-10, -35, -4, -24, 0, -28, 5, -23, 10, -35], lit, 4)
      for (let j = -16; j < 19; j += 5) rect(0, j, 2, 2, '#d7be75')
      if (wet) {
        shape([-16, 5, -13, 11, -10, 8, -6, 15, 0, 9, 6, 14, 16, 6, 16, 19, -16, 19], '#182944a4')
        for (const pos of [-12, -4, 11]) {
          rect(pos, 22, 1, 5, '#83d5d8')
          rect(pos - 1, 26, 3, 3, '#7ac0d4')
          rect(pos - 1, 26, 1, 2, snow)
        }
      }
    })
  }
  function locker(p: Pixels, g: Frame) {
    if (g.m.tag === undefined) return
    const { w, h, q, m, small, spot, label } = g
    const row = m.stage === 'rack'
    const deck = int(h * 0.645),
      top = int(h * (small ? 0.227 : 0.177))
    room(p, g, deck)
    glass(p, g, 11, 0, w - 22, int(top + 13))
    beams(p)
    const width = int(Math.min(w * (small ? 0.309 : 0.228), h * 0.452)),
      start = int((w - width * 3) / 2)
    if (!small) {
      for (let i = 0; i < 2; i++) {
        const x = i ? w - start + 12 : 17
        pipe(p, x, 9, deck, 9, false, true)
        pipe(p, x + 17, 8, deck, 6, false)
        lamp(p, i ? w - start / 2 : start / 2, 55)
      }
    }
    planks(p, start - 5, top, 3 * width + 10, deck - top + 4, true)
    for (let j = 0; j < 3; j++) {
      const x = start + j * width + 3,
        y = top + 4,
        a = width - 6,
        b = deck - top - 7,
        X = x + a / 2
      const i = row ? q.hooks[j] : (j + q.order) % 3
      const busy = !row && i === q.blocked
      const wet = row && (i === m.tag ? !m.aired && q.damp(i) : !!((i + q.register) % 2))
      const green = q.pan ? '#6e4040' : q.pool ? '#4b5576' : '#3f727a'
      rim(p, x, y, a, b, green, q.pool ? '#99adc1' : '#96bfb7', '#25293a')
      p.patch(x + 1, y + 2, a - 3, b - 4, ['#d5e6b82e', '#0b243825'], (a * b) / 27, 2)
      for (const u of [y + 6, y + b - 23]) {
        rim(p, x, u, 5, 13, '#ad714a', '#f6d486', '#372334')
        p.rect(x + 1, u + 3, 2, 2, ink)
      }
      for (let n = 0; n < 3; n++) {
        p.rect(x + a * 0.29, y + 5 + n * 4, a * 0.42, 2, ink)
        p.rect(x + a * 0.29, y + 7 + n * 4, a * 0.42, 1, '#92b8a3')
      }
      const py = y + b * 0.21
      rim(p, X - a * 0.28, py - 10, a * 0.56, 21, '#f2d597', cream, '#aa6f44')
      label(X, py, a * 0.6, 21, [q.number(i)], 'stamp')
      const shelf = y + b * 0.328
      rim(p, x + 9, shelf, a - 18, b * 0.615, ink, '#13192a', '#c68a61')
      p.fade(x + 10, shelf + 2, a - 20, b * 0.59, '#111a2d', '#60373a')
      if (row) {
        const k = Math.min(a / 77, (b * 0.6) / 84)
        pipe(p, x + 10, shelf + 6, a - 20, 5, true)
        coat(p, X, shelf + 8 + 49 * k, k, i, wet)
        if (wet) g.drops.push({ x: X, y: shelf + 8 + 72 * k, span: k * 22 })
      } else {
        const k = Math.min(a / 72, (b * 0.52) / 49)
        boots(p, X, y + b * 0.84, k, q.frost, !busy)
        if (i === m.tag) g.latch = { X, base: y + b * 0.84, shelf, k, a, green, frost: q.frost }
        p.rect(x + 9, y + b * 0.867, a - 18, b * 0.055, '#825139')
        p.rect(x + 9, y + b * 0.867, a - 18, 2, '#cc8c52')
        if (busy)
          p.path(
            [
              X - 6,
              y + b * 0.47,
              X - 6,
              y + b * 0.43,
              X,
              y + b * 0.405,
              X + 6,
              y + b * 0.43,
              X + 6,
              y + b * 0.47,
            ],
            brass,
            3
          )
        if (busy) rim(p, X - 8, y + b * 0.47, 16, 11, '#d39445', cream, rust)
      }
      spot(
        'bath:' + (row ? 'dress' : 'boots') + ':' + i,
        X,
        y + b * 0.52,
        a,
        b,
        row ? '取' + q.number(i) + '工装' : '靴子放进' + q.number(i),
        row ? (wet ? '滴水' : '干衣') : busy ? '锁着' : '',
        row ? 'coat' : '',
        row ? 'key' : 'boots'
      )
    }
    for (let j = 0; j < 4; j++)
      foot(p, w * (0.18 + 0.2 * j), h * (0.69 + 0.026 * (j % 2)), 0.91, j % 2 ? 1 : -1, !row && q.cool)
    const Y = h * 0.812
    planks(p, 0, int(h * 0.74), w, int(h * 0.26 + 1), false, 17)
    rim(p, 0, h * 0.736, w, 6, '#8d5037', '#f8cd7e', '#623132')
    const X = w * (small ? 0.72 : 0.65)
    const k = Math.min(w / 185, h / 260)
    if (row) {
      const x = w * (small ? 0.28 : 0.35),
        y = h * 0.775
      const tone = m.aired ? '#e0763c' : '#344353'
      rim(p, x - 32 * k, y - 20 * k, 64 * k, 40 * k, '#b69c78', '#e4ddad', '#555162')
      rim(p, x - 27 * k, y - 16 * k, 54 * k, 30 * k, tone, ink, '#6c5256')
      for (let i = -12; i <= 12; i += 4) p.rect(x - 26 * k, y + i * k, 52 * k, 2, '#94776a')
      p.halo(x, y, 45 * k, m.aired ? '#ff973390' : '#ffd28533')
      spot('bath:fan', x, y + 6 * k, 72 * k, 63 * k, '吹干我的工装', m.aired ? '吹干了' : '暖风口', '', 'coat')
    } else {
      const x = w * (small ? 0.28 : 0.35)
      boots(p, x, Y, Math.min(w / 151, h / 253), q.frost || !!q.wx.precip)
      spot('bathview:boots', x, Y - 10 * k, 79 * k, 58 * k, '拿靴子', '提靴带', 'boots')
    }
    fob(p, X, Y - 10, k, m.tag)
    label(X, Y - 10 + 3 * k, 54 * k, 16, [q.number(m.tag)], 'stamp')
    spot('bathview:key', X, Y - 4, 56 * k, 66 * k, '看腕牌', '柜牌', 'key')
    const dx = small ? w * 0.5 : w * 0.88,
      dy = small ? h * 0.727 : Y - 25
    if (!small) towels(p, w * 0.88, Y, 3)
    const bird = m.duck ? X + (small ? 16 : 24) * k : dx
    duck(p, bird, dy, 1.15, m.stamp)
    spot(row || m.duck ? 'bathview:duck' : 'bath:borrow', bird, dy - 8, 45, 44, '小鸭' + q.mascot, '')
  }
  function palm(p: Pixels, x: number, y: number, k: number, d = 1, grip = false) {
    stamp(p, 'palm' + d + '-' + grip, x, y, k, (p) => {
      const { shape, line, path, rect } = p
      const outline = grip
        ? [-30, 15, -27, 0, -21, -8, -7, -17, 4, -17, 14, -12, 16, 0, 11, 10, 4, 12, -7, 11, -19, 24]
        : [
            -34, 9, -20, 0, -17, -13, -7, -22, -3, -21, -3, -17, -8, -10, 19, -18, 25, -17, 26, -13, 17, -8, 29,
            -10, 32, -7, 30, -4, 25, -2, 27, 1, 22, 5, 20, 9, 1, 15, -9, 15, -23, 25,
          ]
      p.ctx.scale(d, 1)
      shape(outline, '#d98d61')
      path([...outline, ...outline.slice(0, 2)], ink, 2)
      if (grip) {
        for (let i = 0; i < 4; i++) {
          rim(p, -12 + i * 6, -13 + Math.abs(2 - i), 7, 16, '#eda570', '#ffd092', '#aa5742')
        }
        path([-22, -1, -11, -10, 3, -9, 2, -5, -8, 1], '#fabe85', 5)
        line(-12, -12, -4, -11, '#ffe0a2', 2)
      } else {
        shape(
          [
            -20, 1, -12, -11, -5, -19, -7, -8, 19, -16, 24, -15, 9, -6, 28, -8, 27, -5, 14, -1, 23, 2, 9, 7, -5,
            10, -19, 12,
          ],
          '#f6b983'
        )
        for (let i = 0; i < 3; i++) line(6 - i * 3, -3 + i * 6, 20, -8 + i * 6, '#b0654c')
        line(-12, 3, -8, 5, '#bc714e')
      }
      const cuff = [-37, 9, -26, 3, -17, 22, -29, 28, -37, 9]
      shape(cuff, '#508d91')
      path(cuff, ink, 2)
      for (let j = 0; j < 3; j++) rect(-29 + j * 3, 8 + j * 4, 2, 5, ice)
    })
  }
  function ladle(p: Pixels, x: number, y: number, k: number, full: boolean) {
    stamp(p, 'ladle' + full, x, y, k, (p) => {
      const { ellipse, rect, line } = p
      line(3, 1, 47, -11, ink, 7)
      line(4, 0, 47, -12, '#a9582f', 5)
      line(4, -1, 47, -13, cream, 2)
      rim(p, -13, -1, 26, 12, '#a05937', '#e2ac5f', '#482332')
      ellipse(0, 9, 13, 4, ink)
      ellipse(0, 8, 12, 4, '#b86a37')
      for (let j = -10; j <= 10; j += 5) rect(j, 0, 2, 10, '#f2bb66')
      rect(-13, 5, 25, 2, '#424042')
      rect(-11, 5, 17, 1, '#878880')
      ellipse(0, -2, 14, 6, ink)
      ellipse(0, -2, 13, 5, '#f3cd7c')
      ellipse(0, -2, 10, 4, '#713a2c')
      if (full) {
        ellipse(0, -1, 10, 3, '#8ce2d4')
        rect(-6, -2, 10, 1, snow)
      }
    })
  }
  function basin(p: Pixels, x: number, y: number, k: number, c: string, level = 1) {
    stamp(p, 'basin' + c + '-' + level, x, y, k, (p) => {
      const { ellipse, rect, shape, path } = p
      ellipse(0, 7, 52, 7, '#0b102688')
      ellipse(0, 1, 36, 7, ink)
      ellipse(0, 0, 34, 6, '#91adb0')
      shape([-46, -24, 46, -24, 36, 2, -36, 2], ink)
      shape([-44, -24, 44, -24, 34, 2, -34, 2], '#a9c4bd')
      shape([-39, -21, 24, -21, 19, -2, -29, -2], '#edf0d4')
      rect(-23, -15, 4, 10, snow)
      ellipse(0, -24, 46, 10, ink)
      ellipse(0, -25, 44, 9, c)
      ellipse(0, -25, 41, 7, '#faf1cb')
      ellipse(0, -24, 39, 6, '#5e999e')
      ellipse(0, -23, 35 + level * 2, 3 + level * 2, '#a1dbce')
      rect(-16, -25, 19, 1, snow)
      rect(15, -23, 13, 1, snow)
      path([-7, -11, -4, -14, 4, -14, 10, -8, 8, -14, 4, -10, -4, -10, -7, -11], c, 2)
    })
  }
  function rail(
    p: Pixels,
    g: Frame,
    a: Dial['a'],
    x: number,
    y: number,
    w: number,
    k: number,
    value: number,
    max: number,
    start: number,
    desc: string
  ) {
    const { rect, ellipse } = p
    rim(p, x - w / 2 - 8, y - 16 * k, w + 16, 32 * k, '#6a5250', '#eca460', '#302536')
    rim(p, x - w / 2 - 4, y - 13 * k, w + 8, 22 * k, '#273749', '#aab4a7', '#2d1e2e')
    const hot = a === 'heat'
    for (let i = 0; i <= max - start; i++) {
      const X = x - w / 2 + (w * i) / (max - start)
      rect(X, y - 10 * k, 1, 4 * k, '#eec87b')
      if (i < max - start)
        rect(X, y - 4 * k, w / (max - start) + 1, 5 * k, hot ? (i < 5 ? '#73cfe2' : '#ec7051') : '#b4d4b8')
    }
    const X = x - w / 2 + (w * (value - start)) / (max - start)
    ellipse(X, y, 10 * k, int(11 * k), ink)
    ellipse(X, y - 1, 9 * k, int(9 * k), hot ? '#bf5734' : '#39777f')
    ellipse(X, y - 3 * k, 8 * k, int(6 * k), hot ? '#ef9660' : '#78c5c4')
    rect(X - 2, y - 8 * k, 4, 9 * k, cream)
    g.spot('bathview:' + a, x, y, w + 20, 40 * k, desc, '', 'dial', '', '', {
      a,
      start,
      max,
      x: x - w / 2,
      y,
      len: w,
      vertical: false,
    })
    g.label(x, y + 23 * k, w + 35, 15, [desc], 'knob')
  }
  function rose(p: Pixels, x: number, y: number, k: number, selected: boolean, old: boolean) {
    stamp(p, 'rose' + selected + '-' + old, x, y, k, (p) => {
      const { ellipse, rect, line, patch } = p
      ellipse(2, -22, 13, 12, '#14192d69')
      ellipse(0, -25, 12, 12, ink)
      ellipse(0, -25, 10, 10, '#879f9a')
      ellipse(0, -25, 8, 8, '#364b5c')
      pipe(p, -4, -34, 29, 9, false, old)
      pipe(p, -5, -32, 19, 9, true, old)
      pipe(p, 6, -31, 28, 9, false, old)
      ellipse(10, -4, 23, 12, ink)
      ellipse(10, -4, 21, 10, old ? '#aa5934' : '#477078')
      ellipse(10, -5, 18, 8, old ? '#d58946' : '#87b1b1')
      line(-4, -8, 2, -12, '#f0e2b1', 2)
      rect(-11, -5, 42, 4, '#c6cec1')
      ellipse(10, 1, 24, 7, ink)
      ellipse(10, 0, 22, 6, selected ? cream : ice)
      ellipse(10, 1, 20, 4, '#254456')
      patch(-6, -1, 32, 4, ['#72bcbb', '#e1f7d9'], 39, 1)
      if (selected) p.halo(10, 0, 42, '#9affff48')
    })
  }
  function jets(p: Pixels, g: Frame) {
    if (g.m.tag === undefined) return
    const { w, h, small, q, m, spot, label } = g
    const deck = int(h * (small ? 0.512 : 0.523))
    room(p, g, deck)
    glass(p, g, 19, 0, w - 38, int(deck * 0.316))
    beams(p)
    pipe(p, 0, deck * 0.35, w, 9, true, true)
    wall(p, g, deck)
    for (let i = 0; i < 5; i++)
      foot(p, w * (0.2 + i * 0.116), h * (0.648 - i * 0.016 + (i % 2) * 0.026), 0.84, i % 2 ? 1 : -1)
    const k = Math.min(w / (small ? 245 : 381), h / 273),
      y = h * (small ? 0.317 : 0.341)
    for (let i = 0; i < 3; i++) {
      const X = w * ((small ? 0.18 : 0.215) + (small ? 0.32 : 0.285) * i),
        on = i === m.head
      const f = B.flow(q, m, i),
        type = q.heads[i]
      pipe(p, X - 14 * k, deck * 0.36, y - deck * 0.36, 7, false, true)
      rose(p, X - 10 * k, y, k, on, q.pan)
      const top = y - 21 * k
      spot('bath:head:' + i, X, top, Math.min(w * 0.284, k * 76), 56 * k, B.names[type] + '喷头', '', 'head')
      const txt = B.names[type] + (on ? ' ◆' : '')
      label(X, y - 33 * k, 79 * k, 20, [txt], on ? 'active' : 'voice')
      label(
        X,
        y + 16 * k,
        Math.min(92 * k, w * 0.303),
        18,
        [f.low ? '回水凉了' : B.heights[f.rate]],
        on ? 'active' : 'voice'
      )
      p.ellipse(X, deck + 10, w * 0.117, 9, '#99dce74a')
      p.patch(X - w * 0.12, deck + 4, w * 0.24, 12, ['#bce7e83d', '#eafbe873'], 43, 6)
      g.streams.push({ x: X, y: y + 6 * k, base: deck + 10, k, on, f })
    }
    for (let i = 0; i < 2; i++) {
      const x = i ? w * 0.936 : w * 0.049
      if (!small) {
        pipe(p, x - 5, 0, deck, 9, false)
        lamp(p, x, 48)
        towels(p, x, deck + 12, 3)
        const X = w * (i ? 0.919 : 0.079)
        bottle(p, X + 11, deck + 25, 1.11, i ? '#c15536' : '#b67f2e')
        bottle(p, X - 8, deck + 28, 0.94, '#1e655e')
      }
    }
    const brown = int(h * (small ? 0.745 : 0.69))
    planks(p, 0, brown, w, h - brown, true, 20)
    pipe(p, 0, brown - 6, w, 11, true, true)
    const f = B.flow(q, m),
      pan = m.stage === 'pan' || m.stage === 'spill'
    const val = pan ? '勺水' : m.stage === 'foam' ? '冲洗' : '混水'
    const read =
      m.head < 0
        ? '挑个喷头'
        : f.low
          ? '咚、咚 · 回水凉了'
          : f.rate
            ? pan
              ? val + ' ' + f.temp + '° · ' + (f.rate > 2 ? '水太急' : B.grade(f.temp))
              : val + '　' + f.temp + '° · ' + B.grade(f.temp)
            : '管里没水'
    label(
      w / 2,
      h * (small ? 0.5 : 0.547),
      w * 0.69,
      22,
      [read],
      m.head < 0 ? 'voice' : (pan ? !f.low && f.rate > 0 && f.rate <= 2 : B.warm(f)) ? 'active' : 'alert'
    )
    const dx = w * (small ? 0.107 : 0.254),
      dy = h * (small ? 0.61 : 0.636)
    if (m.duck) {
      const test = m.stage === 'jet' && !m.stamp
      const feel = test && f.rate > 1 && f.rate < 4 ? (f.temp > 40 ? 1 : f.temp < 36 ? -1 : 0) : 0
      duck(p, dx, dy, small ? 1.25 : 1.37, m.stamp, feel)
      spot(
        test ? 'bath:float:' + m.head : 'bathview:duck',
        dx,
        dy - 9,
        49,
        44,
        q.mascot + '试水',
        '',
        test ? 'duck' : ''
      )
    }
    const mid = h * (small ? 0.65 : 0.8),
      center = w / 2
    const K = Math.min(w / (small ? 206 : 467), h / (small ? 320 : 302))
    if (m.stage === 'jet') {
      palm(p, center, mid - 4, K * 1.28)
      spot('bath:wet', center, mid - 3, 118 * K, 74 * K, '伸手试水冲淋', '试水冲淋', 'palm', 'head')
    } else if (pan) {
      basin(p, center, mid + 4, K, '#205481', Number(m.stage === 'spill'))
      const spill = m.stage === 'spill'
      ladle(p, center - 24 * K, mid - 35 * K, K * 0.94, !spill && f.rate > 0)
      label(
        center,
        mid - 17 * K,
        96 * K,
        18,
        [(spill ? '盆水 ' + B.basin(q, m) : '盆底 ' + q.bowl) + '°'],
        'voice'
      )
      spot(
        spill ? 'bath:dump' : 'bath:scoop',
        center,
        mid - 8 * K,
        109 * K,
        84 * K,
        spill ? '倒回这一勺' : '添一勺水',
        spill ? '倒回一勺' : '添一勺',
        spill ? '' : 'spoon',
        'head'
      )
    } else {
      const L = 110 * K
      rim(p, center - L / 2, mid - 23 * K, L, 35 * K, '#d5b994', '#fff4c9', '#975a46')
      p.patch(center - L / 2, mid - 21 * K, L, 26 * K, ['#ffdfa5', '#f8ecd6', '#9b593e39'], 180, 2)
      for (const i of [-1, 1]) p.rect(center + i * L * 0.391, mid - 23 * K, 3 * K, 33 * K, '#2b969f')
      for (let i = 0; i < 2; i++) {
        const x = center - L / 2 + L * (1 + q.loose + i * 7) * 0.1
        if (!(m.clean & (i + 1)))
          for (let j = 0; j < 39; j++) {
            const X = x + p.rand(20 * K) - 10 * K,
              Y = mid - 10 * K + p.rand(15 * K) - 9 * K,
              r = 3 + p.rand(5 * K)
            p.ellipse(X, Y, r, r, '#93c7d6')
            p.ellipse(X, Y - 1, r - 1, r - 1, snow)
          }
      }
      spot('bathview:sweep', center, mid, L, 66 * K, '横移，冲净两端泡沫', '横冲泡沫', 'sweep', '', '', {
        a: 'sweep',
        x: center - L / 2,
        y: mid,
        len: L,
        start: 0,
        max: 10,
      })
    }
    const rw = small ? w * 0.341 : w * 0.23,
      ry = h * (small ? 0.805 : 0.78)
    const kr = Math.min(w / 330, h / 286, 1.53)
    for (const [i, a] of (['valve', 'heat'] as const).entries()) {
      rail(
        p,
        g,
        a,
        w * (i ? (small ? 0.74 : 0.807) : small ? 0.26 : 0.193),
        ry,
        rw,
        kr,
        m[a],
        i ? 10 : 4,
        i ? 0 : 1,
        i ? '冷　混水　热' : '小　水量　大'
      )
    }
    if (q.repair && !small) label(w * 0.805, h * 0.617, w * 0.33, 21, ['管线抢修 · 高箱存热水'], 'alert')
  }
  function stone(p: Pixels, x: number, y: number, w: number, h: number) {
    const { rect, shape, path, patch } = p
    const a = [
      x,
      y + 4,
      x + 5,
      y,
      x + w - 4,
      y,
      x + w,
      y + 5,
      x + w - 1,
      y + h - 3,
      x + w - 6,
      y + h,
      x + 5,
      y + h,
      x,
      y + h - 3,
      x,
      y + 4,
    ]
    shape(a, p.pick(['#5f5a57', '#80736a', '#78655a', '#6e6563']))
    path(a, ink, 2)
    path([x + 2, y + 4, x + 7, y + 2, x + w - 5, y + 2, x + w - 3, y + 5], '#bea286', 2)
    rect(x + 5, y + h - 3, w - 10, 2, '#3c3941')
    patch(x + 3, y + 4, w - 6, h - 8, ['#18172c56', '#fce3c539'], (w * h) / 11, 3)
  }
  function pool(p: Pixels, g: Frame) {
    if (g.m.tag === undefined) return
    const { q, w, h, m, spot, label } = g
    const y = int(h * 0.42),
      total = m.red + m.blue,
      Y = int(h * (0.623 - 0.023 * total))
    room(p, g, y)
    glass(p, g, 15, 0, w - 30, y - 8)
    beams(p)
    for (let x = 0; x < w; x += 42) stone(p, x, y - 10, 42, 35)
    p.fade(0, Y, w, h - Y, '#62baa9', '#123854')
    p.patch(0, Y, w, h - Y, ['#b3fee651', '#1a48536e', '#edfee94d'], (w * h) / 154, 14)
    p.rect(0, Y, w, 2, '#d1f8ca')
    g.water = Y
    for (let i = 0; i < 2; i++) {
      const a = i ? 'blue' : 'red',
        X = w * (i ? 0.815 : 0.185)
      const top = y * 0.657,
        H = h * 0.254
      const R = Math.min(w * 0.132, h * 0.148)
      lamp(p, X, y * 0.31)
      rim(p, X - R * 0.62, top - 8, R * 1.24, H + 14, '#4f3232', '#c7763b', '#341e2b')
      rim(p, X - R * 0.5, top - 3, R, H + 8, '#253236', ink, '#583531')
      const amount = m[a],
        bar = top + H - (H * (amount - 1)) / 3
      const tint = i ? '#aeeef8' : '#fde3ba'
      p.fade(X - R * 0.35, bar, R * 0.7, Math.max(6, Y + 15 - bar), tint, '#6fd6c5')
      g.streams.push({
        x: X,
        y: bar,
        base: Y + 13,
        k: R / 48,
        f: { rate: amount, temp: i ? q.brook : q.spring },
        on: true,
      })
      planks(p, int(X - R * 0.48), int(top), int(R * 0.96), int(Math.max(4, bar - top)), false, 10)
      for (let j = 0; j < 4; j++) p.rect(X + R * 0.6, top + (H * j) / 3, 5, 2, cream)
      rim(p, X - R * 0.68, bar - 6, R * 1.36, 12, i ? '#2c6880' : '#9e4434', tint, ink)
      p.ellipse(X, bar, 8, 8, ink)
      p.ellipse(X, bar, 6, 6, brass)
      spot('bathview:' + a, X, top + H / 2, R * 1.65, H + 25, i ? '溪水闸' : '热泉闸', '', 'dial', '', '', {
        a,
        start: 1,
        max: 4,
        x: X,
        y: top + H,
        len: H,
        vertical: true,
      })
      label(X, top + H + 29, w * 0.31, 21, [(i ? '溪水 ' + q.brook : '热泉 ' + q.spring) + '°'], 'voice')
    }
    const x = w * 0.5
    const kh = Math.min(w / 355, h / 259)
    duck(p, x, Y + 16, 1.45 * kh, true)
    spot('bathview:duck', x, Y + 4, 38 * kh, 35 * kh, '白鸭', '')
    const scale = h * 0.023
    for (let j = 2; j <= 8; j++) {
      const X = x + w * 0.076,
        Y0 = h * 0.623 - j * scale
      p.rect(X, Y0, 6, 2, j >= 3 && j <= 5 ? '#ffe396' : '#c26545')
    }
    label(
      x,
      h * 0.339,
      w * 0.297,
      40,
      ['池水 ' + B.spring(q, m) + '°', total < 3 ? '太浅' : total > 5 ? '漫水' : B.grade(B.spring(q, m))],
      'voice'
    )
    for (let X = -5; X < w; X += 54) stone(p, X, h * 0.792, 54, 35)
    if (!g.small) {
      for (const i of [-1, 1]) {
        const u = x + i * w * 0.422,
          v = h * 0.828
        if (i === 1) {
          towels(p, u - 17, v, 2)
          bottle(p, u + 16, v, 1.2, '#39665b')
        } else {
          basin(p, u, v, 1.05, '#376d82')
          ladle(p, u - 5, v - 30, 1.2, false)
        }
      }
    }
    planks(p, 0, int(h * 0.875), w, int(h * 0.13), false)
    towels(p, x + 15 * kh, h * 0.829, 2)
    palm(p, x - 10, h * 0.773, kh)
    spot('bath:dip', x, h * 0.79, 113 * kh, 56 * kh, '扶石入池', '扶石入池')
  }
  function wring(p: Pixels, g: Frame) {
    if (g.m.tag === undefined) return
    const { w, h, small, q, m, spot, label } = g
    const deck = int(h * 0.688)
    room(p, g, deck)
    glass(p, g, int(w * 0.08), 0, int(w * 0.84), int(h * 0.318))
    beams(p)
    for (const x of [w * 0.066, w * 0.927]) {
      pipe(p, x - 6, 0, deck, 10, false, true)
      lamp(p, x, h * 0.17)
    }
    pipe(p, 0, h * 0.32, w, 8, true)
    for (const X of [w * 0.135, w * 0.86]) {
      const width = w * 0.085
      rim(p, X - width / 2, h * 0.306, width, h * 0.127, '#eee0be', snow, '#9d8066')
      p.rect(X - width / 2, h * 0.412, width, 4, '#8a433d')
      p.patch(X - width / 2, h * 0.31, width, h * 0.095, ['#a2b8b433', '#b5875747'], 125, 2)
    }
    const dry = B.dry(q, m)
    spot('bath:hang', w / 2, h * 0.327, w * 0.47, h * 0.115, '把拧干的毛巾挂回杆上', '挂回横杆', '', 'roll')
    planks(p, 0, deck, w, h - deck, false, 20)
    const k = Math.min(w / 182, h / 117)
    basin(p, w / 2, h * 0.868, k, q.pan ? '#354e9d' : rust, 1)
    const y = h * 0.547,
      L = w * (small ? 0.623 : 0.595),
      x = (w - L) / 2
    const diff = m.left - m.right
    const end = (side: number) => y + (3 - side) * h * 0.032
    const center = (end(m.left) + end(m.right)) / 2
    const thick = Math.min(w * 0.072, h * 0.091)
    const step = 0.38
    for (let j = 0; j < L; j++) {
      const t = j / L,
        s = Math.sin(t * Math.PI)
      const r = thick * (1 - (0.69 * s * Math.abs(diff)) / 6)
      const Y = end(m.left) * (1 - t) + end(m.right) * t
      const a = Math.sin((t * diff + m.left) * Math.PI)
      p.rect(x + j, Y - r - 1, 1, r * 2 + 3, ink)
      p.rect(x + j, Y - r, 1, r * 2, '#b08768')
      p.rect(x + j, Y - r, 1, r * 1.66, '#ebd69f')
      p.rect(x + j, Y - r * 0.81, 1, r * 0.37, '#fff4d1')
      if (t < 0.124 || t > 0.876) {
        if (t < 0.062 || t > 0.938 || (t > 0.083 && t < 0.103) || (t > 0.897 && t < 0.917))
          p.rect(x + j, Y - r + 1, 1, r * 2 - 2, '#489895')
      }
      const fold = Y + r * a * 0.78
      p.rect(x + j, fold - r * 0.13, 1, Math.max(2, r * step), '#89533f80')
      p.rect(x + j, fold - r * 0.17, 1, Math.max(1, r * 0.129), snow)
      for (let n = 0; n < 4; n++)
        p.rect(x + j, Y - r + 1 + p.rand(2 * r - 2), 1, 1, p.pick(['#fffa9c5c', '#53212843']))
    }
    for (const [i, a] of (['left', 'right'] as const).entries()) {
      const X = x + i * L,
        Y = end(m[a])
      palm(p, X + (i ? 1 : -1) * 6, Y, Math.min(w / 261, h / 196), i ? -1 : 1, true)
      const bar = X + (i ? 1 : -1) * w * 0.108
      for (let j = 0; j < 7; j++) {
        const yy = end(j)
        p.rect(bar - 3, yy, 6, 2, '#182739')
        p.rect(bar - 3, yy, 6, 1, cream)
      }
      p.ellipse(bar, Y, 4, 4, ink)
      p.ellipse(bar, Y, 3, 3, cream)
      spot(
        'bathview:' + a,
        X,
        y,
        w * 0.27,
        h * 0.286,
        i ? '拧右边' : '拧左边',
        i ? '右手' : '左手',
        'roll',
        '',
        '',
        { a, start: 0, max: 6, x: X, y: end(0), len: h * 0.192, vertical: true }
      )
    }
    label(
      w / 2,
      h * 0.79,
      w * 0.54,
      21,
      [dry ? '不滴了' : Math.abs(diff) < 2 ? '滴滴答答' : '还在滴水'],
      dry ? 'active' : 'voice'
    )
    if (!dry) g.drops.push({ x: w * 0.5, y: center + thick * 0.6, span: L * (0.35 - 0.035 * Math.abs(diff)) })
  }
  function draw(p: Pixels, g: Frame) {
    const { w, h, m } = g
    const stage = m.stage
    g.streams = []
    g.drops = []
    g.windows = []
    g.water = 0
    if (['entry', 'ticket', 'change'].includes(stage)) lobby(p, g)
    else if (stage === 'shoes' || stage === 'rack') locker(p, g)
    else if (stage === 'pool') pool(p, g)
    else if (stage === 'towel') wring(p, g)
    else jets(p, g)
    const { fade, patch } = p
    fade(0, 0, w, h * 0.14, '#08152d99', '#15122000')
    fade(0, h * 0.84, w, h * 0.16, '#100d2300', '#100e29aa')
    fade(0, 0, w * 0.07, h, '#0b102540', '#09122d00', false)
    fade(w * 0.93, 0, w * 0.07, h, '#09122d00', '#0b102540', false)
    patch(0, 0, w, h, ['#d4e0eb0e', '#130a280e'], (w * h) / 12, 1)
  }
  function mist(p: Pixels, x: number, y: number, s: number, t: number, j: number) {
    const { ellipse } = p
    for (let a = 0; a < 15; a++) {
      const v = ((t / 145 + j * 11 + a * 13) % 143) / 143
      const d = Math.round((3 + v * 15) * s)
      ellipse(
        x + Math.sin(j + a + v * 5) * s * 16,
        y - v * s * 73,
        d,
        Math.ceil(d * 0.73),
        v > 0.73 ? '#fbf7e708' : '#e7fbef13'
      )
    }
  }
  function animate(p: Pixels, g: Frame, t: number) {
    const { w, h, rect, ellipse } = p
    p.ctx.clearRect(0, 0, w, h)
    if (g.wx.precip || g.wx.temp < 0)
      for (const f of g.windows)
        for (let j = 0; j < Math.floor(f.w / 4); j++) {
          const v = (j * 77 + t / 24) % f.h
          rect(f.x + ((j * 43 + v * 0.14) % f.w), f.y + v, 1, g.wx.temp < 0 ? 1 : 3, '#faffffaa')
        }
    for (const [j, f] of g.streams.entries()) {
      const { x, y, k, base, on } = f,
        rate = f.f.rate
      if (on && rate) {
        if (!g.water)
          for (let n = 0; n < 32; n++) {
            rect(x + Math.sin(n * 3.3 + t * 0.002) * 33, base + 3 + (n % 19), 4 + (n % 8), 1, '#d3eaee45')
          }
        for (let i = 0; i < rate * 5; i++) {
          const side = (i / (rate * 5 - 1) - 0.5) * k
          const v = ((t / 14 + i * 12) % 32) / 32
          const X = x + side * 19
          const spread = side * (rate * 12)
          p.line(X, y, X + spread, base, '#c6fffe82')
          p.line(
            X + v * spread,
            y + v * (base - y),
            X + Math.min(1, v + 0.2) * spread,
            y + Math.min(1, v + 0.2) * (base - y),
            '#f8ffeebc'
          )
          rect(X + spread + Math.sin(t / 91 + i) * 6, base - Math.sin(v * Math.PI) * 7, 2, 2, '#fbffffc2')
        }
        if (f.f.temp >= 34) mist(p, x, base, k * 1.2, t, j)
        ellipse(x, base, 21 * k, 2, '#c5f3ff70')
      } else if (rate) {
        const v = ((t / 9 + j * 38) % 125) / 125
        rect(x, y + v * v * (base - y), 1, 3, '#dbfffc')
      }
    }
    for (const d of g.drops)
      for (let i = 0; i < 7; i++) {
        const v = ((t / 8 + i * 20) % 134) / 134
        const X = d.x + Math.sin(i * 8.7) * d.span
        const Y = d.y + v * v * h * 0.17
        rect(X, Y, 2, 4, '#57afcd')
        rect(X, Y, 1, 3, snow)
      }
    if (g.water) {
      for (let j = 0; j < 160; j++) {
        const y = g.water + ((j * 37) % (h * 0.759 - g.water))
        rect((j * 97 + t / 124) % w, y, 2 + (j % 11), 1, j % 4 ? '#ecf8e84b' : '#c9ffea28')
      }
      for (let j = 0; j < 3; j++) {
        const d = ((t / 31 + j * 21) % 63) / 63
        const r = (18 + d * 34) * Math.min(w / 357, h / 297)
        for (let i = 0; i < 24; i++) {
          const u = (i * Math.PI) / 12
          if ((i + j) % 4)
            rect(
              w / 2 + Math.cos(u) * r,
              g.water + 14 + Math.sin(u) * r * 0.138,
              3,
              1,
              d < 0.65 ? '#c6f0dcaa' : '#badfd680'
            )
        }
      }
      for (let j = 0; j < 12; j++) mist(p, (w * (j + 0.5)) / 12, g.water + 34, 1.93, t, j)
    }
    if (['jet', 'foam', 'pan', 'spill'].includes(g.m.stage) && g.q.pool)
      for (let j = 0; j < 6; j++) mist(p, (w * (j + 0.49)) / 6, h * 0.574, 0.96, t, j)
    if (g.m.stage === 'entry' || g.m.stage === 'ticket' || g.m.stage === 'change')
      mist(p, w * (g.small ? 0.17 : 0.918), h * (g.small ? 0.82 : 0.728) - 39, 0.65, t, 2)
  }
  function lock(p: Pixels, { image, X, base, shelf, k, a, green, frost }: Lock, t: number) {
    const { ctx, w, h, rect, ellipse } = p
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(image, 0, 0)
    const left = X - a / 2 + 10,
      width = a - 20,
      height = base - shelf + 3
    p.fade(left, shelf + 2, width, height - 2, '#111a2d', '#60373a')
    boots(p, X, base - Math.max(0, 1 - t * 5) * 9, k, frost)
    const cover = Math.min(1, 0.15 + t * t * 3.6)
    rim(p, left, shelf, width * cover, height, green, '#94b2ad', '#213445')
    rect(left + 2, shelf + 1, width * cover - 4, 1, '#ddd49e79')
    for (let i = 0; i < 3; i++)
      rect(left + width * cover * 0.2, shelf + height * 0.72 + 4 * i, width * cover * 0.6, 2, '#152439')
    const y = shelf + height * 0.39,
      x = left + width * cover - 13
    rim(p, x - 6, y - 6, 12, 17, '#b9804b', cream, '#633834')
    if (cover >= 1) {
      rim(p, x + 8, y - 3, 11, 12, '#956039', brass, '#532b29')
      rim(p, x - 2 + 8 * Math.min(1, (t - 0.48) * 5), y, 12, 5, brass, cream, rust)
      if (t > 0.66)
        for (const d of [-1, 1]) {
          p.line(x + 14 + d * 3, y - 7, x + 14 + d * 9, y - 16, cream, 2)
          p.line(x + 14 + d * 5, y + 9, x + 14 + d * 11, y + 15, cream, 2)
        }
    }
    ellipse(x - 1, y, 3, 3, ink)
    rect(x - 2, y, 2, 7, ink)
    const step = Math.min(1, t * 2.2)
    const u = w * (w / h < 1.14 ? 0.28 : 0.35),
      v = h * 0.812
    planks(p, 0, int(h * 0.748), u * 1.97, int(h * 0.14), false, 17)
    boots(p, u, h * 0.87 - step * h * 0.053, Math.min(w / 151, h / 253), false, true)
    for (let i = 0; i < 9; i++)
      rect(u + Math.sin(i * 4.9) * w * 0.113, v - 4 - 6 * Math.sin((t + i) * Math.PI), 2, 2, '#e2f8ff91')
  }
  function ghost(p: Pixels, g: Frame, drag: Drag) {
    const { x, y, item } = drag
    const scale = Math.min(g.w / 225, g.h / 219)
    if (item === 'boots') boots(p, x, y + 11, scale, g.q.frost)
    if (item === 'key' || item === 'tag') fob(p, x, y, scale, Number(drag.n ?? g.m.tag))
    if (item === 'head') rose(p, x, y, scale, true, false)
    if (item === 'coat') coat(p, x, y, scale, Number(drag.n), true)
    if (item === 'palm') palm(p, x, y, scale)
    if (item === 'spoon') ladle(p, x, y, scale, true)
    if (item === 'duck') duck(p, x, y, scale, false)
    if (item === 'sweep' && drag.dial) {
      const y = drag.dial.y
      for (let i = -4; i <= 4; i++) p.line(x + i * 2, y - 43, x + i * 5, y + 6, '#ccfbffd9', 2)
      p.ellipse(x, y - 45, 12, 4, '#49677c')
      p.ellipse(x, y - 46, 11, 2, '#afddcc')
      p.ellipse(x, y + 6, 19, 2, '#def6fff0')
    }
  }
  return Object.freeze({ draw, animate, ghost, lock })
}
export type BathArtApi = ReturnType<typeof createBathArt>

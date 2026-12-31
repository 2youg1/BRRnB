import { CampPixel, type Pixels } from './camp-pixel.ts'
import { required } from './garage-state.ts'
import { minute } from './calendar.ts'
import type { TransitApi, TransitShift } from './transit'
import type { Box } from './room-elements'
type Dependencies = { Transit: TransitApi }
type Bus = Extract<TransitShift, { kind: 'bus' }>
type Foot = NonNullable<TransitShift['foot']>
export type Service = ReturnType<TransitApi['service']>
export type Stops = ReturnType<TransitApi['stops']>
export type State = Parameters<TransitApi['crossing']>[0]
export type Weather = {
  sky: string
  gust: number
  feel: number
  temp: number
  precip: number
  visibility: number
  storm: boolean
}
export type Motion = { previous?: TransitShift; action: string; z: number }
export type Controls = {
  s: State
  u: TransitShift
  mode: string
  card: boolean
  motion: Motion | null
  z: number
  stops: Stops
  plans: (Service & {
    line: Stops
    rest: Stops
    cross: boolean
    next: Service | null
    arrival: number
    current: boolean
  })[]
  q?: Service
  other?: Service
  c?: ReturnType<TransitApi['crossing']>
  notes: number
  token: string
  dark?: boolean
  issue?: string
}
export type Scene = Controls & { w: Weather; title: string }
type Position = Box & { c: number; cy: number }
type View = Scene & { sun: boolean; dawn: boolean; scale: number; thin: boolean; box: Record<string, Position> }
type Point = { x: number; y: number }
export type Drag = Point & {
  id: number
  kind: string
  start: Point
  moved: boolean
  pull: number
  ready?: boolean
  lane: number
  retreat?: boolean
  progress: number
  steps: number
}
function riding(u: TransitShift): Bus {
  if (u.kind !== 'bus') throw Error('尚未乘车')
  return u
}

export function createTransitArt(deps: Dependencies) {
  const night = '#10172c',
    ink = '#091322',
    steel = '#4c6571',
    pale = '#c8dbe7',
    gold = '#ffc270'
  const round = Math.round
  const wrap = (n: number, m: number) => ((n % m) + m) % m
  const tiles = new Map<string, HTMLCanvasElement>()
  function sprite(
    p: Pixels,
    key: string,
    x: number,
    y: number,
    k: number,
    w: number,
    h: number,
    cx: number,
    cy: number,
    draw: (p: Pixels) => void
  ) {
    let canvas = tiles.get(key)
    if (!canvas) {
      canvas = document.createElement('canvas')
      const block = CampPixel.create(canvas, 234, w, h)
      block.placed(cx, cy, 1, () => draw(block))
      if (tiles.size >= 100) tiles.delete(required(tiles.keys().next().value))
      tiles.set(key, canvas)
    }
    p.ctx.drawImage(canvas, round(x - cx * k), round(y - cy * k), round(w * k), round(h * k))
  }
  function bolt(p: Pixels, x: number, y: number) {
    p.ellipse(x, y, 3, 3, '#533e36')
    p.ellipse(x, y - 1, 2, 2, '#a7a18f')
    p.rect(x - 1, y - 2, 2, 1, '#f6e3b1')
    p.line(x - 1, y + 1, x + 1, y - 1, '#4d463b')
  }
  function rim(
    p: Pixels,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    light = '#869798',
    shade = '#192b3c',
    d = 2
  ) {
    const r = p.rect
    r(x, y, w, h, shade)
    r(x, y, w - d, h - d, light)
    r(x + d, y + d, w - 2 * d, h - 2 * d, fill)
  }
  function tube(p: Pixels, x: number, y: number, h: number, width = 7, brass = false) {
    const r = p.rect
    r(x - width / 2, y, width, h, brass ? '#582e22' : '#15212f')
    r(x - width / 2 + 1, y, width - 3, h, brass ? '#bf732d' : '#5a7284')
    r(x - width / 2 + 1, y, width * 0.3, h, brass ? '#f5b954' : '#a0b3bd')
    r(x - width / 2 + 2, y, 1, h, brass ? '#ffed97' : '#f4e5bf')
  }
  function snowcap(p: Pixels, x: number, y: number, width: number, size = 3) {
    p.rect(x, y, width, size + 2, '#7793bb')
    p.rect(x, y - 1, width, size, '#c2d8ef')
    p.patch(x, y - 2, width, size, ['#f8f6e9', '#cbdafa', '#fff6e8'], width / 3, 10, 2)
    for (let k = 0; k < width / 10; k++)
      p.rect(x + p.rand(width), y + size, 1 + p.rand(3), p.rand(5), '#bbd7f3bb')
  }
  function enamel(p: Pixels, b: Position, color: string, post = false, cap = true) {
    if (!b) return
    const { x, y, w, h, c } = b,
      r = p.rect
    if (post) {
      tube(p, c, y, h * 2.2, Math.max(5, w * 0.04))
      r(c - w * 0.07, y + h * 2.15, w * 0.14, h * 0.14, steel)
    }
    rim(p, x - 4, y - 3, w + 8, h + 7, '#1a303c', '#799298', ink)
    rim(p, x - 2, y - 2, w + 4, h + 4, color, '#e6ebd4', '#a6bcba')
    p.patch(x, y, w, h, ['#02091820', '#e0efdc0f'], (w * h) / 96, 3, 1)
    for (const dx of [4, w - 5])
      for (const dy of [4, h - 5]) {
        r(x + dx, y + dy, 2, 2, '#04121d')
        r(x + dx, y + dy, 1, 1, pale)
      }
    if (cap) snowcap(p, x - 3, y - 5, w + 6)
  }
  function lamp(p: Pixels, x: number, y: number, k: number, lit = true) {
    p.placed(x, y, k, () => {
      const r = p.rect
      tube(p, 0, -140, 140, 6)
      rim(p, -5, -28, 11, 28, '#263844')
      p.path([0, -127, 15, -149, 45, -149, 48, -141], ink, 3)
      p.path([1, -130, 16, -151, 44, -151], steel, 2)
      r(40, -142, 16, 4, ink)
      r(43, -139, 10, 2, lit ? '#fff6d9' : '#8694a1')
      if (lit) {
        p.halo(48, -138, 48, '#ffb85a86')
        p.halo(48, -138, 16, '#ffdf8fd4')
        r(42, -139, 12, 2, '#ffffdc')
        p.shape([40, -137, 56, -137, 110, -15, -13, -15], '#ffd69010')
      }
    })
  }
  function person(p: Pixels, x: number, y: number, k: number, style = 0, step = 0, flip = false) {
    const coats = ['#40587b', '#a55835', '#657c70', '#95634c', '#446979', '#71607a']
    const scarf = ['#ed9f39', '#53708f', '#e2c493', '#aa3930', '#fac858', '#e1845e']
    const tint = style % coats.length
    const move = round(step * 3)
    sprite(p, 'person' + style + '-' + move + flip, x, y, k, 36, 55, 17, 50, (p) => {
      const c = p.ctx
      if (flip) c.scale(-1, 1)
      const r = p.rect
      p.ellipse(0, 0, 13, 2, '#06112287')
      for (const i of [-1, 1]) {
        const d = i * (3 + move)
        r(d - 2, -16, 5, 15, ink)
        r(d - 1, -14, 3, 10, '#39485f')
        r(d - 2, -4, 7, 3, '#432e2e')
        r(d - 2, -1, 8, 2, ink)
        r(d, -3, 4, 1, '#956444')
      }
      r(-8, -31, 16, 20, ink)
      r(-9, -26, 19, 11, ink)
      r(-7, -30, 14, 18, coats[tint])
      r(-6, -29, 11, 2, '#f0c18c4d')
      r(3, -28, 2, 15, '#213450')
      r(-5, -22, 8, 1, '#131c336e')
      r(-5, -18, 7, 1, '#131c336e')
      r(-7, -14, 13, 2, '#192b42')
      r(-9 + move, -25, 7, 10, night)
      r(-8 + move, -26, 5, 10, coats[tint])
      r(-7 + move, -17, 4, 4, '#865238')
      r(-7 + move, -17, 4, 2, '#f7b476')
      r(7 - move, -22, 3, 6, '#22314a')
      r(-7, -43, 13, 14, '#241e29')
      r(-4, -41, 11, 10, '#cb8154')
      r(0, -40, 7, 8, '#ffca88')
      r(5, -37, 1, 2, '#372733')
      r(-4, -37, 2, 3, '#a7583c')
      r(6, -35, 3, 2, '#dda061')
      r(-5, -34, 3, 4, '#633939')
      if (style) {
        r(-8, -44, 15, 7, ink)
        r(-6, -46, 11, 4, scarf[tint])
        r(-7, -44, 13, 4, scarf[tint])
        r(-8, -41, 16, 3, '#daceb0')
      } else {
        r(-6, -44, 10, 3, '#503438')
        r(-4, -43, 11, 2, '#6d4442')
        r(-7, -42, 12, 3, '#402a34')
        r(-7, -40, 6, 4, '#462e30')
        r(-10, -23, 4, 11, '#6e4328')
        r(-11, -22, 3, 9, '#a06e49')
        r(-11, -19, 4, 1, '#deb369')
      }
      r(-8, -31, 16, 4, '#572d2a')
      r(-7, -31, 15, 3, scarf[tint])
      r(-6, -30, 7, 1, '#fff0c477')
      r(-9, -29, 4, 7, scarf[tint])
      r(-9, -24, 4, 1, '#6b3631')
      r(-6, -27, 7, 1, '#ffce975b')
      r(2, -26, 1, 11, '#162833')
      r(1, -26, 1, 10, '#f2c2785e')
      for (let i = 0; i < 3; i++) r(4, -25 + i * 4, 1, 1, '#c0a374')
      r(-7 + move, -23, 1, 6, '#fce2a942')
      r(-7 + move, -19, 5, 1, '#254556')
      r(-6 + move, -16, 2, 1, '#ffd390')
      if (style === 3 || style === 2) {
        r(-11, -45, 6, 6, '#283448')
        r(-10, -46, 4, 4, '#f4dbb4')
      }
      if (style === 1 || style === 4) {
        r(7 - move, -15, 5, 4, '#482d30')
        r(6 - move, -14, 8, 8, '#b98652')
        r(6 - move, -14, 8, 2, '#daa567')
        r(12 - move, -13, 2, 7, '#815434')
      }
    })
  }
  function breathe(p: Pixels, x: number, y: number, k: number, time: number) {
    const f = (time % 2600) / 2600
    if (f < 0.06 || f > 0.6) return
    p.ctx.globalAlpha = (0.63 - f) * 0.72
    for (let i = 0; i < 4; i++)
      p.ellipse(
        x + k * (i * 2 + f * 14),
        y - k * (i + f * 11),
        round(k * (2 + f * 4)),
        round(k * (2 + f * 3)),
        pale
      )
    p.ctx.globalAlpha = 1
  }
  function panorama(p: Pixels, t: View, z: number, x: number, y: number, w: number, h: number) {
    const a = CampPixel.image(z)
    if (!a.naturalWidth) return
    const sw = Math.floor(a.naturalWidth / 2),
      sh = Math.floor(a.naturalHeight / 2)
    const span = Math.max(w, h * 1.68)
    const dh = Math.max(h, span * 0.34)
    const off = Math.max(0, (span - w) * (((z * 7) % 11) / 11))
    p.ctx.save()
    p.ctx.beginPath()
    p.ctx.rect(round(x), round(y), round(w), round(h) + 1)
    p.ctx.clip()
    p.ctx.drawImage(
      a,
      sw * (z % 2) + 1,
      sh * Number(z % 4 >= 2) + 1,
      sw - 2,
      Math.floor(sh * 0.817),
      round(x - off),
      round(y + h - dh),
      round(span),
      round(dh)
    )
    if (t.sun) p.fade(x, y, w, h, t.dawn ? '#ed995d60' : '#b6d7ff53', t.dawn ? '#ffd9a122' : '#e5f9ff14')
    else p.fade(x, y, w, h, '#0210384d', '#19224714')
    if (t.w.visibility < 3) p.fade(x, y, w, h, '#d3daf167', '#9cacdb4a')
    p.ctx.restore()
  }
  function sidewalk(p: Pixels, y: number, h: number) {
    const r = p.rect,
      w = p.w
    p.fade(0, y, w, h, '#7086a1', '#304055')
    for (let i = 0; i < 5; i++) {
      const b = y + Math.floor((i * h) / 5),
        dy = h / 5
      r(0, b, w, 1, '#b0b9bd')
      r(0, b + 1, w, 1, '#162937')
      for (let a = 0; a < w; a += 82) {
        const u = a + (i % 2) * 41
        r(u, b, 1, dy, '#243746')
        r(u + 1, b, 1, dy, '#9fabb6')
      }
    }
    p.patch(0, y, w, h, ['#0f1d2c42', '#989fa649', '#abc4e04e'], w * h * 0.036, 4, 2)
    snowcap(p, 0, y, w, 4)
    for (let i = 0; i < w / 6; i++) {
      const x = p.rand(w),
        dy = p.rand(10)
      r(x, y + dy, 2 + p.rand(10), 1 + p.rand(3), p.pick(['#d4e5f5', '#c0c9d4', '#858faa']))
    }
  }
  function asphalt(p: Pixels, t: View, y: number, end: number) {
    const h = end - y,
      w = p.w
    p.fade(0, y, w, h, t.sun ? '#535e70' : '#233054', t.sun ? '#29384b' : '#141f36')
    p.patch(0, y, w, h, ['#969da742', '#8498b737', '#faf0bf19', '#01122d4b', '#01172b64'], w * h * 0.05, 4, 2)
    for (let i = 0; i < w; i += w / 13) {
      const x = i + p.rand(20)
      const colors = p.pick([
        ['#ffa5455c', '#ffbb8770'],
        ['#5fd2d648', '#c5e5ff5a'],
        ['#86a0df55', '#39578557'],
      ])
      for (let j = 0; j < 52; j++) {
        p.rect(
          x - 10 + p.rand(31),
          y + p.rand(Math.floor(h * 0.94)),
          p.rand(12) + 1,
          p.rand(2) + 1,
          p.pick(colors)
        )
      }
    }
    for (let i = 0; i < 4; i++) {
      const b = y + (h * (i + 0.5)) / 4
      p.rect(0, b, w, 4, '#1018324a')
      p.rect(0, b + 6, w, 2, '#08152531')
    }
    p.line(0, y + h * 0.5, w, y + h * 0.5, '#ccb582', 2)
    p.line(0, y + h * 0.5 + 4, w, y + h * 0.5 + 4, '#e3c883', 1)
    for (const d of [0.25, 0.75]) for (let x = 12; x < w; x += 72) p.rect(x, y + h * d, 40, 2, '#b8c2cb91')
  }
  function street(p: Pixels, t: View, top = 0.34, base = 0.79) {
    const { w, h } = p
    panorama(p, t, t.z, 0, 0, w, h * top)
    asphalt(p, t, h * top, h * base)
    sidewalk(p, h * base, h * (1 - base))
    p.rect(0, h * top - 3, w, 4, '#8292a7')
    for (let i = 0; i < w; i += w / 5) {
      lamp(p, i + 7, h * top - 3, Math.min(0.93, (h * top) / 171), !t.sun || t.dawn)
      person(p, i + w / 13, h * top - 3, 0.67, 1 + ((i % 5) | 0))
    }
  }
  function wheel(p: Pixels, x: number, y: number, a: number) {
    p.ellipse(x, y, a, a, '#0a101b')
    p.ellipse(x, y, a - 2, a - 2, '#313844')
    p.ellipse(x, y, a - 4, a - 4, '#172238')
    const b = round(a * 0.57)
    p.ellipse(x, y, b, b, '#687a88')
    p.ellipse(x - 1, y - 1, b - 2, b - 2, '#b6c2c7')
    p.ellipse(x, y, b - 4, b - 4, '#293742')
    p.rect(x - 2, y - 2, 5, 5, '#75819a')
  }
  function car(p: Pixels, x: number, y: number, k: number, left = false) {
    sprite(p, 'car' + left, x, y, k, 233, 65, 116, 54, (p) => {
      if (left) p.ctx.scale(-1, 1)
      const r = p.rect
      p.ellipse(0, -1, 60, 4, '#06122387')
      p.shape([-52, -8, -52, -27, -31, -31, -21, -45, 14, -45, 35, -30, 53, -25, 55, -8], ink)
      p.shape(
        [-50, -13, -50, -25, -29, -28, -19, -43, 13, -43, 34, -27, 51, -22, 52, -13],
        left ? '#b75e47' : '#648496'
      )
      p.shape([-27, -29, -18, -41, 10, -41, 29, -29], night)
      p.shape([-3, -30, -4, -40, 9, -40, 25, -30], '#35526b')
      r(-48, -25, 92, 2, pale)
      r(-50, -17, 101, 3, '#334051')
      for (const a of [-23, -4, 23]) {
        r(a, -28, 1, 15, '#1423339a')
        r(a + 2, -23, 7, 2, '#363841')
        r(a + 3, -23, 4, 1, '#bcb49f')
      }
      r(-17, -44, 27, 1, '#e0e8ec')
      r(11, -36, 5, 7, '#172536')
      r(13, -34, 4, 3, '#db9a61')
      r(19, -29, 7, 3, '#bdb5a3')
      r(34, -26, 12, 2, '#dec697')
      for (const x of [-32, 31]) wheel(p, x, -10, 10)
      r(-51, -25, 7, 4, '#e16946')
      r(46, -23, 8, 4, '#f8f4b9')
      p.halo(53, -21, 21, '#ffdb69a4')
      p.shape([54, -20, 99, -15, 113, -6, 54, -16], '#fae59837')
    })
  }
  function secondBus(p: Pixels, t: View) {
    const b = t.box.across
    if (!b || t.other?.closed || t.other?.idle) return
    const { rect: r, w } = p
    const right = Math.min(w + 3, b.x + b.w + Math.max(15, w * 0.035))
    const left = Math.max(8, b.x - w * (t.thin ? 0.26 : 0.407))
    const roof = b.y - 9
    const base = Math.max(b.y + b.h + 9, t.thin ? t.box.front.y + 4 : p.h * 0.35)
    const width = right - left
    const tall = base - roof
    const cabin = left + Math.max(12, width * 0.06)
    const doorWidth = Math.max(14, tall * 0.37)
    const mid = base - tall * 0.24
    p.ellipse(left + width * 0.5, base + 2, round(width * 0.53), 5, '#10172a91')
    r(left - 2, roof + 7, width + 4, tall - 11, ink)
    r(left, roof + 3, width, tall - 5, '#ded4b0')
    r(left, roof + 6, width, mid - roof - 6, '#15253a')
    r(left, mid + 3, width, base - mid - 5, t.other?.special ? '#bd7d34' : '#9c483e')
    r(left, mid + 5, width, 2, '#de8460')
    r(left + 3, roof + 11, cabin - left - 6, mid - roof - 15, '#537283')
    r(left + 2, mid + 5, 7, 4, '#fff5d3')
    p.halo(left + 4, mid + 6, 22, '#ffc96484')
    r(cabin - 2, roof + 8, doorWidth + 4, tall - 9, ink)
    p.fade(cabin, roof + 10, doorWidth, tall - 13, '#caab78', '#585363')
    r(cabin + 2, roof + 11, doorWidth - 4, 2, '#fffac6')
    r(cabin + doorWidth * 0.6, roof + 10, 2, tall - 20, '#d3a555')
    for (let i = 0; i < 3; i++) r(cabin, base - 12 + i * 4, doorWidth, 2, '#c5b28a')
    for (let x = cabin + doorWidth + 4; x < right - 16; x += 29) {
      r(x, roof + 10, 25, mid - roof - 13, '#415d74')
      r(x + 1, roof + 11, 23, 2, '#ede6ca')
      r(x + 5, roof + 14, 1, mid - roof - 17, '#967857')
      p.ellipse(x + 12, mid - 13, 4, 6, '#1d2c3a')
      r(x + 12, mid - 16, 5, 5, '#ae7956')
      r(x + 5, mid - 8, 16, 5, '#2a3d53')
      p.shape([x + 10, roof + 11, x + 21, roof + 11, x + 9, mid - 5, x, mid - 5], '#dae7ec20')
    }
    for (const dx of [0.21, 0.85]) wheel(p, left + dx * width, base - 1, Math.max(6, round(tall * 0.11)))
    for (let i = 0; i < 2; i++)
      person(p, cabin + doorWidth * (0.3 + i * 0.9), base - 7 + i * 8, Math.min(1, tall / 70), i + 2, 0.4, true)
    r(left - 5, roof + 10, 12, 2, ink)
    r(left - 7, roof + 11, 5, 10, ink)
    const lamp = left + 4
    r(lamp, mid + 5, 5, 5, '#fffadd')
    p.halo(lamp, mid + 7, 30, '#ffcf7c68')
    r(lamp + 4, mid + 7, 6, 2, '#ffd263')
    r(left + 3, base - 5, cabin - left - 3, 5, '#112033')
    r(left + 5, roof + 12, 1, mid - roof - 17, '#f1dda66a')
    snowcap(p, left + 1, roof, width - 2, 4)
    rim(p, b.x - 3, b.y - 2, b.w + 6, b.h + 4, '#182128', '#899da3', '#0d182b', 2)
    for (let i = 2; i < b.h; i += 3) r(b.x, b.y + i, b.w, 1, '#cd765833')
  }
  function emptyStop(p: Pixels, t: View) {
    const { rect: r, h } = p
    const { door: d, front: b } = t.box
    tube(p, b.c, b.y, h * 0.74 - b.y, 9)
    enamel(p, b, '#303e4a')
    const y = d.y + d.h * 0.66
    for (const x of [d.x + 3, d.x + d.w - 8]) tube(p, x, y, 22, 6)
    for (let i = 0; i < 3; i++) rim(p, d.x - 7, y - 21 + i * 9, d.w + 14, 9, '#8f593c', '#c68865', night)
    snowcap(p, d.x - 6, y - 22, d.w + 10)
    const top = b.y + b.h + 5
    const k = Math.max(9, Math.min(d.w * 0.52, (y - 33 - top) * 0.5))
    const a = top + 6 + k
    p.ellipse(d.c, a, round(k) + 3, round(k) + 3, night)
    p.ellipse(d.c, a, round(k), round(k), '#efe0b6')
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6
      r(d.c + Math.sin(angle) * (k - 3) - 1, a + Math.cos(angle) * (k - 3) - 1, 2, 2, night)
    }
    if (k >= 22) {
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI * 0.5
        p.label(
          d.c + Math.sin(angle) * (k - 10),
          a - Math.cos(angle) * (k - 10),
          String(i === 0 ? 12 : i * 3),
          9,
          night
        )
      }
    }
    const m = t.s.t / 60
    p.line(
      d.c,
      a,
      d.c + Math.sin((m * Math.PI) / 360) * k * 0.5,
      a - Math.cos((m * Math.PI) / 360) * k * 0.5,
      ink,
      3
    )
    p.line(
      d.c,
      a,
      d.c + Math.sin((m * Math.PI) / 30) * k * 0.8,
      a - Math.cos((m * Math.PI) / 30) * k * 0.8,
      '#953b25',
      2
    )
  }
  function bus(p: Pixels, t: View) {
    const b = t.box.front,
      d = t.box.door
    const { rect: r, w, h } = p
    const k = (h * 0.42) / 161
    const edge = Math.min(w + 2, Math.max(b.x + b.w + 31, d.x + d.w * 1.72))
    const roof = b.y - 14,
      base = h * 0.695
    const start = t.thin ? Math.min(-5, edge - k * 620) : Math.max(w * 0.265, edge - k * 464)
    const width = edge - start
    const bh = base - roof
    const hue = required(t.q).special ? '#df7c37' : t.u.at ? '#517bac' : '#368883'
    const lite = required(t.q).special ? '#f0b36e' : t.u.at ? '#93b5d9' : '#79bfad'
    const mid = base - bh * 0.34
    p.ellipse((start + edge) / 2, base + 3, round(width * 0.53), 9, '#0d1625bf')
    r(start, roof + 5, width, bh - 10, ink)
    r(start + 4, roof + 1, width - 12, bh - 2, night)
    r(start + 4, roof + 4, width - 9, bh - 10, '#cfcbad')
    r(start + 3, roof + 9, width - 5, mid - roof - 5, '#0a1d30')
    r(start + 3, roof + 12, width - 8, 3, hue)
    r(start + 3, mid, width - 6, 4, '#fef2c7')
    r(start + 3, mid + 9, width - 6, 6, lite)
    r(start + 3, mid + 16, width - 6, base - mid - 20, hue)
    p.patch(
      Math.max(start, 0),
      mid + 13,
      Math.min(width, w),
      base - mid - 17,
      ['#101d3038', '#edddbb20', '#c2dee422'],
      width * 0.5,
      4,
      2
    )
    const unit = Math.max(55, round(bh * 0.42))
    for (let x = d.x - 9 - unit; x > start; x -= unit) {
      const top = roof + 20
      r(x, top, unit - 5, mid - top - 6, '#233e51')
      p.fade(x + 1, top + 1, unit - 7, mid - top - 9, '#142642', '#6b8693')
      r(x, top + 2, unit - 5, 3, '#bdd3cd')
      r(x + 1, top + 6, unit - 7, 1, '#e5e2a6')
      r(x + 2, top + 10, unit - 7, 6, '#374954')
      r(x + unit * 0.42, top + 2, 2, mid - top - 10, '#9c8053')
      for (let j = 0; j < 2; j++) {
        const a = round(x + unit * (0.23 + j * 0.49)),
          y = mid - 19 - p.rand(13)
        const cap = p.pick(['#b57247', '#213246', '#8d4f4a', '#9f8f74'])
        const coat = p.pick(['#354357', '#3e4c47', '#59434a', '#334357'])
        p.ellipse(a, y - 4, 8, 10, '#151f2c')
        r(a - 7, y - 10, 12, 3, '#65463e')
        r(a + 1, y - 8, 6, 9, '#bd8a64')
        r(a + 6, y - 4, 3, 3, '#d19c6c')
        r(a + 5, y - 5, 1, 2, ink)
        r(a - 8, y - 13, 15, 6, cap)
        r(a - 9, y - 9, 18, 3, '#b3b19e')
        r(a - 6, y - 5, 4, 4, '#62443e')
        p.shape([a - 12, mid - 7, a - 8, y + 1, a + 8, y + 2, a + 13, mid - 7], coat)
        r(a - 7, y + 2, 16, 3, '#bf875a')
        r(a - 6, y + 5, 3, mid - y - 13, '#a8785254')
        const cx = a - 5
        p.path([cx, top + 7, cx, top + 16, cx - 3, top + 22, cx + 4, top + 22, cx, top + 16], '#e5d7ad', 1)
        r(a - 7, mid - 12, 13, 5, '#24394b')
        r(a - 6, mid - 12, 11, 1, '#536c77')
      }
      p.shape([x + 11, top, x + 29, top, x + 13, mid - 7, x, mid - 7], '#bedfea29')
      p.patch(x, top + 2, unit - 5, mid - top - 11, ['#deeff63d', '#91c4cd3f'], unit / 3, 2, 2)
      r(x - 3, top, 2, mid - top - 3, '#4f6065')
      r(x, mid + 6, 1, bh * 0.28, '#132f3e9a')
    }
    if (start > 0) {
      const tail = d.x - 9 - unit * Math.floor((d.x - 9 - start) / unit)
      if (tail - start > 19) {
        r(start + 7, roof + 22, tail - start - 11, mid - roof - 31, '#314b60')
        r(start + 7, roof + 24, tail - start - 13, 2, '#dad6b4')
      }
      for (let i = 0; i < 6; i++) r(start + 12, mid + 18 + 3 * i, 29, 1, '#183945')
      r(start + 1, mid + 9, 5, 17, '#ea7150')
      p.halo(start + 3, mid + 13, 23, '#ff61483f')
    }
    for (const z of [edge - width * 0.81, Math.min(d.x - bh * 0.26, edge - bh * 0.23)]) {
      const a = round(bh * 0.132)
      p.ellipse(z, base - 10, a + 3, a + 4, '#2c3740')
      wheel(p, z, base - 7, a)
    }
    const x = d.x - 5,
      y = d.y - 4
    r(x, y - 5, d.w + 12, base - y, ink)
    p.fade(x + 3, y, d.w + 5, base - y - 6, '#978c6d', '#343949')
    r(x + 5, y + 7, d.w + 1, 3, '#fae0a2')
    for (let i = 0; i < 3; i++) {
      r(x + 7, base - 23 + i * 7, d.w - 3, 5, '#1b2d36')
      r(x + 7, base - 23 + i * 7, d.w - 3, 2, '#ffe293')
    }
    r(x + 5, y + 10, d.w * 0.32, base - y - 42, '#344451')
    r(x + 8, y + 13, d.w * 0.25, base - y - 57, '#52616b')
    r(x + d.w * 0.84, y + 7, d.w * 0.14, base - y - 40, '#372e29')
    r(x + d.w * 0.83, y + 8, 3, base - y - 41, '#d4a75b')
    for (let i = 0; i < 3; i++) r(x + d.w * 0.85, base - 41 - 8 * i, d.w * 0.13, 2, '#94714a')
    tube(p, x + d.w * 0.73, y + 2, base - y - 28, 4, true)
    const height = Math.min(1.45, (base - y - 30) / 52)
    person(p, d.c - 5, base - 24, height, 5, 1)
    r(d.c + d.w * 0.31, y + 16, 5, 14, '#45576a')
    r(d.c + d.w * 0.31, y + 18, 4, 4, '#9ce49c')
    r(x + 2, y + 2, 5, base - y - 5, hue)
    r(x + 6 + d.w, y, 3, base - y - 2, '#e1d1ac')
    const dx = d.x + d.w + 12
    if (edge - dx > 15) {
      p.fade(dx, y + 4, edge - dx - 6, mid - y - 7, '#365765', '#213143')
      p.shape([dx + 5, y + 6, edge - 8, y + 6, edge - 14, mid - 6, dx + 2, mid - 6], '#8bdbef35')
      if (edge - dx > 33) {
        p.clip([dx, y + 6, edge - 7, y + 6, edge - 7, mid - 6, dx, mid - 6], () => {
          person(p, dx + (edge - dx) * 0.54, mid + 17, Math.min(1.3, (mid - y + 8) / 48), 1)
          r(dx + 4, mid - 19, edge - dx - 6, 4, '#516573')
          r(dx + 4, mid - 17, edge - dx - 6, 11, night)
        })
      }
      r(dx + 5, mid - 16, edge - dx - 8, 12, night)
      r(edge - 8, roof + 35, 11, 4, ink)
      r(edge - 3, roof + 38, 8, 16, ink)
    }
    snowcap(p, start + 5, roof, width - 17, 4)
    for (const x of [edge - 19, edge - 32]) {
      r(x, base - 25, 10, 7, ink)
      r(x + 1, base - 24, 8, 4, '#fffad2')
      p.halo(x + 4, base - 23, 26, '#ffc56799')
    }
    r(edge - 48, base - 9, 46, 6, '#202e38')
    r(edge - 24, base - 12, 24, 2, '#a5bac2')
    for (let j = 0; j < 5; j++) r(edge - 35, mid + 17 + j * 3, 20, 1, '#112934')
    for (let j = 0; j < 3; j++) r(edge - 5, mid + 17 + j * 3, 3, 2, '#ee9158')
    for (let i = 0; i < 4; i++) r(edge + i * 9, base + 4 + i * 2, 16, 1, '#ffd97951')
    for (let j = 0; j < 8; j++) r(x - 47, mid + 18 + j * 2, 28, 1, '#0e283957')
    if (!(required(t.q).closed || required(t.q).idle)) {
      p.halo(d.c, base - 48, 64, '#ffd17b59')
      p.shape([x + 2, base, x + d.w + 6, base, x + d.w + 57, base + 29, x - 43, base + 29], '#f8bf6819')
    }
    rim(p, b.x - 5, b.y - 2, b.w + 10, b.h + 5, '#141e24', '#59685c', '#080f1a')
    for (let n = 0; n < b.h; n += 3) r(b.x, b.y + n, b.w, 1, '#81573b36')
  }
  function kettle(p: Pixels, b: Position) {
    const { c, y, h } = b
    const r = p.rect
    const a = h * 0.57
    r(c - a * 0.93, y + h - 3, a * 1.86, 7, '#493130')
    r(c - a * 0.93, y + h - 5, a * 1.86, 3, '#bb7952')
    tube(p, c - a * 0.66, y + h + 3, 15, 4)
    tube(p, c + a * 0.66, y + h + 3, 15, 4)
    p.path([c - 5, y + h - a, c - 5, y + h - a - 7, c + 7, y + h - a - 7, c + 7, y + h - a], ink, 3)
    rim(p, c - a * 0.37, y + h - a - 6, a * 0.74, a, '#a35d43', '#e0a56d', '#443034')
    r(c - a * 0.27, y + h - a - 4, a * 0.19, a - 7, '#e5b776')
    r(c - a * 0.33, y + h - a * 1.1, a * 0.69, 4, '#533735')
    rim(p, c + a * 0.44, y + h - 17, 9, 12, '#bbb5a4')
  }
  function shelter(p: Pixels, t: View) {
    const { box: b } = t
    const a = b.poster || b.lostboard
    const { w, h, rect: r } = p
    const top = a.y - 28,
      left = 0,
      right = b.warm ? b.warm.c + b.warm.w * 0.66 : Math.min(w * 0.53, a.x + a.w + 100)
    const bottom = h * 0.88
    r(left, top, right, bottom - top, '#18334291')
    p.fade(left, top, right, bottom - top, '#0819297f', '#47648255')
    for (let i = 10; i < right - 13; i += 65) {
      r(i, top, 2, bottom - top, '#a5c6d848')
      p.shape([i + 3, top, i + 55, top, i + 23, bottom, i, bottom], '#b3dcf519')
    }
    for (const x of [9, right - 6]) {
      tube(p, x, top, bottom - top, 10)
      r(x - 6, bottom - 10, 13, 13, night)
    }
    r(left, top - 6, right + 11, 19, ink)
    r(left, top - 5, right + 9, 8, '#4c8581')
    r(left, top + 7, right, 3, '#244c5b')
    r(left + 7, top + 11, right - 19, 2, '#e3f3d2')
    snowcap(p, left, top - 11, right + 9, 6)
    for (let i = 5; i < right; i += 50) {
      p.halo(i, top + 15, 36, '#ffecaa47')
      r(i, top - 2, 25, 1, '#c0d4c488')
    }
    for (let i = 0; i < 3; i++) r(0, bottom - 28 + i * 5, right - 19, 4, i === 1 ? '#925342' : '#72402f')
    r(0, bottom - 10, right - 19, 2, '#b27149')
    for (let i = 18; i < right; i += 58) r(i, bottom - 8, 4, 13, ink)
    const color = '#174d54'
    enamel(p, a, color, false, false)
    r(a.x + 2, a.y + a.h * 0.68, a.w - 4, 1, '#bfc8ab6b')
    r(a.x + 4, a.y + a.h * 0.72, a.w - 8, a.h * 0.25, '#0d2e3b84')
    if (b.warm) kettle(p, b.warm)
    if (b.foot) {
      const f = b.foot
      enamel(p, f, '#17584f', true)
      if (!b.lostboard) {
        const x = f.c,
          y = f.cy
        const d = Math.min(20, f.h * 0.3)
        p.shape(
          [
            x - 2 * d,
            y - d * 0.42,
            x + 0.4 * d,
            y - d * 0.42,
            x + 0.4 * d,
            y - d,
            x + 2 * d,
            y,
            x + 0.4 * d,
            y + d,
            x + 0.4 * d,
            y + d * 0.42,
            x - 2 * d,
            y + d * 0.42,
          ],
          '#faf0ca'
        )
        for (let i = 0; i < 3; i++) r(f.x + 6, y - 8 + i * 7, f.w * 0.15, 2, '#abcfc1')
      }
    }
  }
  function zebra(p: Pixels, x: number, y: number, end: number, width: number) {
    const { rect: r } = p
    const h = end - y
    const n = Math.max(5, round(width / 19))
    const part = width / n
    for (let i = 0; i < n; i++) {
      const a = x - width * 0.5 + part * i
      p.shape([a, y, a + part * 0.61, y, a + part * 0.61, end, a, end], '#bcc8d0')
      p.patch(a, y, part * 0.61, h, ['#3f5365b8', '#8398a3', '#eae3ca'], h * 0.5, 3, 2)
      r(a + part * 0.61 - 1, y, 1, h, '#faeee5ad')
    }
    for (const i of [-1, 1]) for (let e = y; e < end; e += 12) r(x + i * width * 0.56, e, 3, 6, '#e9c881')
  }
  function light(p: Pixels, x: number, y: number, stop: boolean, a = 1) {
    p.placed(x, y, a, () => {
      tube(p, 0, -45, 45, 5)
      rim(p, -10, -58, 21, 29, '#0b1521', '#41525d', night, 2)
      p.rect(-12, -60, 25, 4, '#223849')
      p.rect(-10, -61, 19, 2, pale)
      const c = stop ? '#ff6445' : '#80ffb7'
      p.halo(0, -44, 19, stop ? '#fc543d69' : '#36fe9b6a')
      p.rect(-2, -52, 5, 4, c)
      p.rect(-2, -47, 5, 7, c)
      if (stop) {
        p.rect(-6, -46, 13, 2, c)
        p.rect(-3, -40, 2, 6, c)
        p.rect(2, -40, 2, 6, c)
      } else {
        p.path([-5, -43, -3, -47, 3, -44, 7, -45], c, 2)
        p.path([-5, -35, 0, -41, 6, -36], c, 2)
      }
      p.rect(-4, -6, 9, 6, '#343c49')
    })
  }
  function barrier(p: Pixels, x: number, y: number, k: number, which: string) {
    p.placed(x, y, k, () => {
      const r = p.rect
      if (which === 'van') {
        p.ellipse(1, 0, 35, 4, '#0e19259e')
        for (const z of [-16, 13]) wheel(p, z, -5, 7)
        rim(p, -23, -14, 46, 8, '#b8c4cf')
        p.path([19, -14, 23, -37, 31, -40], ink, 3)
        r(26, -41, 7, 4, '#974c30')
        for (let i = 0; i < 4; i++) {
          const z = -25 + 21 * (i % 2),
            a = -29 - 15 * Math.floor(i / 2)
          rim(p, z, a, 21, 16, '#af7944', '#d8a864', '#533a2b')
          r(z + 9, a, 4, 14, '#e7c47c')
          r(z + 1, a + 5, 6, 3, pale)
        }
        person(p, 33, 3, 1.21, 2, 0, true)
      } else if (which === 'cones') {
        for (const x of [-26, 26]) {
          r(x - 4, -27, 7, 25, night)
          r(x - 10, -5, 20, 4, ink)
          r(x - 4, -34, 8, 7, '#b0502f')
          r(x - 2, -33, 4, 3, '#ffcd78')
        }
        rim(p, -33, -25, 66, 15, '#be6235', '#e3b688', '#6f3f38')
        for (let i = -28; i < 31; i += 12) p.line(i, -13, i + 5, -23, '#ffe4bd', 4)
      } else if (which === 'ice') {
        p.ellipse(0, -3, 39, 12, '#a0e1f3bb')
        p.ellipse(-11, -7, 30, 6, '#c6dffbbb')
        p.path([-27, -7, -6, -6, -10, -3, 10, -4, 5, 4], pale, 2)
        r(17, -10, 1, 8, '#ffffef')
        r(13, -7, 9, 1, '#ffffef')
      }
    })
  }
  function crossing(p: Pixels, t: View) {
    const { w, h, rect: r } = p
    const b = t.box,
      c = required(t.c)
    street(p, t)
    const mid = h * 0.555,
      a = h * 0.34,
      d = h * 0.79
    for (const x of [w * 0.25, w * 0.75]) {
      const width = w * (t.thin ? 0.25 : 0.165)
      zebra(p, x, a + 2, mid - 7, width)
      zebra(p, x, mid + 8, d - 5, width)
      r(x - width * 0.6, mid - 5, width * 1.2, 13, '#33424f')
      r(x - width * 0.6, mid - 7, width * 1.2, 11, '#d1ad60')
      p.patch(x - width * 0.6, mid - 6, width * 1.2, 7, ['#5a4527', '#eed186'], width * 0.8, 2, 1)
    }
    for (let i = 0; i < 2; i++) {
      const n = b['sign' + i]
      const x = i ? w * 0.75 : w * 0.25
      const { issue } = c.lanes[i]
      const where = c.far ? a : mid
      const k = t.scale
      tube(p, x + (i ? 1 : -1) * n.w * 0.38, n.y, n.h * 1.7, 6)
      enamel(p, n, '#194867')
      light(p, x + (i ? 1 : -1) * w * (t.thin ? 0.19 : 0.174), where + 8, issue === 'red', c.far ? k * 0.75 : k)
      if (issue) barrier(p, x, where + h * 0.095, k, issue)
    }
    for (const b of [w * 0.045, w * 0.41, w * 0.586, w * 0.95]) {
      for (const y of [d + 2, mid + 1]) {
        tube(p, b, y - 25, 26, 5)
        r(b - 3, y - 21, 6, 5, '#fcac47')
        r(b - 4, y, 9, 3, night)
        r(b - 3, y - 26, 6, 2, '#ffdc93')
      }
    }
    if (b.signal) {
      const { x, y, h, w, c } = b.signal
      tube(p, c, y, h * 1.6, 5)
      rim(p, x + 3, y + 3, w - 6, h - 6, '#db9637', '#efc569', '#422f2c')
      p.ellipse(c, y + h * 0.5, 10, 10, ink)
      p.ellipse(c, y + h * 0.5 - 1, 7, 7, '#e6be66')
      r(c - 3, y + h * 0.5 - 4, 6, 5, '#fff6d9')
    }
    const boot = b.pace
    p.placed(boot.c, boot.cy, Math.min(1.5, boot.h / 29), () => {
      p.shape([-22, 2, -17, -13, -4, -10, 1, -5, 11, -3, 20, 1, 20, 9, -16, 9], '#0f1f34')
      r(-17, -7, 14, 11, '#9d5830')
      r(-15, -9, 9, 3, '#d19764')
      r(-1, -2, 12, 6, '#a36440')
      r(6, 0, 11, 5, '#b57e44')
      r(-15, 6, 33, 2, '#ecd79d')
      for (let i = 0; i < 3; i++) r(-5 + i * 3, -6 + i * 2, 4, 2, '#e4d4a3')
    })
    if (t.u.which === 'porch') {
      const color = '#274355'
      for (const x of [0, w - 14]) {
        tube(p, x + 7, 0, h, 14)
        r(x, 0, 14, h, '#19283785')
      }
      r(0, 0, w, h * 0.095, color)
      for (let x = 0; x < w; x += 11) r(x, 0, 2, h * 0.085, '#526474')
      r(0, h * 0.088, w, 5, '#101d2e')
      for (let x = 0; x < w; x += w / 3) {
        r(x + 15, h * 0.09, w * 0.22, 3, '#ffeac1')
        p.halo(x + w * 0.13, h * 0.09, 64, '#ffd39044')
      }
    }
  }
  function map(p: Pixels, t: View) {
    const { w, h, rect: r } = p
    street(p, t)
    const d = t.thin ? 0.025 : 0.08
    const left = w * d,
      right = w * (1 - d),
      width = right - left
    for (const x of [left + 18, right - 18]) tube(p, x, 0, h, 16)
    rim(p, left - 5, h * 0.112, width + 10, h * 0.765, '#192d39', '#425566', ink, 5)
    rim(p, left, h * 0.12, width, h * 0.738, '#e6d4ab', '#ecdfbf', '#a89673', 3)
    p.patch(left, h * 0.12, width, h * 0.738, ['#66472f10', '#ffffe624', '#d6af8d26'], width * h * 0.04, 4, 2)
    for (let x = left + 12; x < right; x += 18) p.line(x, h * 0.13, x, h * 0.84, '#84543a19', 1, 2)
    for (let y = h * 0.14; y < h * 0.835; y += 18) r(left + 2, y, width - 4, 1, '#84543a19')
    snowcap(p, left - 7, h * 0.108, width + 15, 5)
    for (const x of [left + 11, right - 11])
      for (const y of [h * 0.13, h * 0.835]) {
        p.ellipse(x, y, 5, 5, '#6b5c48')
        p.ellipse(x + 1, y - 1, 4, 4, '#bdb6a2')
        r(x - 3, y, 6, 1, '#484544')
      }
    for (let i = 1; i < 47; i++) {
      const x = left + (width * i) / 47
      r(x, h * 0.125, 1, i % 5 === 0 ? 7 : 3, '#896d5094')
      r(x, h * 0.84, 1, i % 5 === 0 ? 5 : 3, '#a4886574')
    }
    for (let i = 0; i < t.plans.length; i++) {
      const b = t.box['route' + i]
      const q = t.plans[i]
      const y = h * (0.326 + i * 0.35)
      const color = i === 0 ? '#1c655c' : '#a7462d'
      const a = left + width * 0.16,
        c = right - width * 0.16
      const stop = (x: number, size: number, solid = false) => {
        p.ellipse(x, y, size, size, color)
        p.ellipse(x, y, size - 3, size - 3, '#f4e6bb')
        if (solid) p.ellipse(x, y, size - 6, size - 6, color)
      }
      const span = (ls: Stops, x: number, end: number) => {
        p.line(x, y, end, y, color, 5)
        const step = (end - x) / ls.length
        for (let j = 0; j < ls.length; j++) {
          const u = x + j * step
          if (step > 35) {
            const m = u + step * 0.52
            p.shape([m - 5, y - 6, m + 6, y, m - 5, y + 6], color)
          }
          if (j) stop(u, t.thin ? 5 : 6)
        }
      }
      span(q.line, a, q.next ? w * 0.5 : c)
      if (q.next) {
        span(q.rest, w * 0.5, c)
        stop(w * 0.5, 11, true)
      }
      stop(a, 9)
      stop(c, 9)
      if (q.current) {
        p.ellipse(a, y, 4, 4, '#983123')
        r(b.c - b.w * 0.17, b.y + b.h, b.w * 0.34, 2, color)
      }
      const top = h * (0.151 + i * 0.35)
      if (!t.thin) {
        for (let j = 0; j < 10; j++) r(left + width * 0.03 + j * 5, top, 2, 5, color)
        const x = right - width * 0.11
        r(x - 15, top + 1, width * 0.115 + 2, h * 0.093, '#5d402134')
        r(x - 16, top, width * 0.115, h * 0.09, '#f5dfa4')
        p.patch(x - 16, top, width * 0.115, h * 0.09, ['#8b632334', '#fffce633'], width * 0.16, 2, 2)
        r(x - 10, top - 3, 18, 7, '#cdb68e9e')
      }
      if (i) p.line(left + 10, h * 0.492, right - 10, h * 0.492, '#75583873', 1, 4)
    }
    if (t.plans.length === 1) {
      const x = left + width * 0.07,
        y = h * 0.525
      const span = width * 0.86
      r(x + 2, y + 6, span, h * 0.265, '#7745324f')
      r(x, y, span, h * 0.265, '#f3e9c5')
      p.patch(x, y, span, h * 0.265, ['#d6b89440', '#fffee75a'], width, 3, 1)
      for (const i of [0.08, 0.9]) r(x + i * span - 13, y - 6, 29, 16, '#c7a6799a')
      for (const i of [0.1, 0.88]) r(x + span * 0.045, y + h * 0.265 * i, span * 0.91, 1, '#b3855e')
    }
    p.halo(w * 0.33, h * 0.1, h * 0.61, '#fff3c92c')
  }
  function reader(p: Pixels, t: View) {
    const { w, h, rect: r } = p
    const b = t.box,
      m = b.fare,
      d = b.pad
    panorama(p, t, t.z, 0, 0, w, h * 0.64)
    p.fade(0, 0, w, h * 0.72, '#06224395', '#06223334')
    r(0, 0, w, h * 0.09, '#212e3e')
    for (let i = 0; i < 5; i++) r(0, h * 0.02 + 5 * i, w, 2, '#1e2432')
    r(0, h * 0.092, w, 5, ink)
    const edge = Math.min(w - 12, m.x + m.w + 57)
    r(edge, 0, w, h, night)
    r(edge + 8, h * 0.14, w, h * 0.43, '#46566a')
    r(edge + 12, h * 0.15, w, h * 0.4, '#1f3444')
    if (w - edge > 58) {
      panorama(p, t, t.z, edge + 17, h * 0.16, w - edge, h * 0.34)
      p.fade(edge + 17, h * 0.16, w - edge, h * 0.34, '#1833589f', '#3a559364')
      r(edge + 10, h * 0.51, w - edge, 4, '#879498')
      tube(p, edge + 13, h * 0.13, h * 0.79, 10, true)
      rim(p, edge + 24, h * 0.52, w - edge - 35, h * 0.066, '#8e4631', '#daa16c', '#46342c')
      p.label((edge + w) * 0.5 + 5, h * 0.553, '当心台阶', Math.min(14, (w - edge - 37) / 4), '#ffe6bb')
    }
    const x = w * (t.thin ? 0.21 : 0.17)
    tube(p, x, 0, h * 0.65, 11)
    tube(p, w * 0.02, 0, h * 0.65, 8, true)
    p.shape([0, h * 0.55, x, h * 0.5, w * 0.36, h * 0.58, w, h * 0.6, w, h, 0, h], '#182737')
    for (let i = 0; i < 4; i++) {
      const y = h * (0.69 + i * 0.093)
      r(0, y, w, 6, '#344457')
      r(0, y - 2, w, 2, '#bd8744')
      for (let j = 2; j < w; j += 9) r(j, y + 12, 5, 2, '#2a3749')
    }
    sprite(p, 'driver' + t.thin, x, h * 0.57, Math.min(h / 310, w / 420), 211, 154, 109, 102, (p) => {
      const r = p.rect
      rim(p, -73, -15, 154, 48, '#364756', '#5c6a77', night)
      r(-58, -9, 98, 10, '#0f1b2d')
      p.ellipse(-7, 0, 33, 12, ink)
      p.ellipse(-7, 0, 27, 7, '#314353')
      r(-36, -3, 60, 4, night)
      r(-16, -6, 17, 18, ink)
      for (let i = 0; i < 5; i++) r(32 + i * 7, -8, 4, 4, i === 3 ? '#efa851' : '#85debe')
      r(56, 8, 9, 13, '#223549')
      if (!t.thin) {
        rim(p, 5, -61, 49, 36, night, '#65707b', '#101523')
        p.label(30, -45, '票', 17, gold)
        r(29, -25, 4, 16, '#112033')
      }
      p.shape([-95, 32, -92, -37, -69, -53, -47, -51, -37, -22, -31, 36], '#112331')
      p.shape([-86, -35, -64, -49, -47, -44, -24, 30, -87, 30], '#344e64')
      r(-71, -52, 15, 10, '#b9754b')
      r(-73, -79, 27, 28, '#342f36')
      r(-59, -75, 16, 20, '#bf7e58')
      r(-52, -75, 11, 18, '#e4a86b')
      r(-46, -67, 8, 4, '#f9c289')
      r(-47, -72, 3, 4, ink)
      r(-66, -67, 7, 7, '#c7865f')
      r(-75, -82, 33, 7, '#304659')
      r(-72, -86, 22, 5, '#355a6e')
      r(-74, -79, 42, 3, night)
      r(-68, -81, 17, 2, '#a5b8ab')
      r(-58, -60, 16, 3, '#8e5d48')
      r(-54, -62, 12, 2, '#644742')
      r(-73, -42, 21, 4, '#212c42')
      p.path([-74, -34, -50, -9, -21, -9], '#182939', 18)
      p.path([-74, -35, -50, -13, -21, -13], '#425b6d', 13)
      r(-27, -20, 14, 12, '#b66e45')
      r(-28, -19, 17, 5, '#efb876')
      r(-79, -28, 5, 2, '#e5a146')
      r(-72, -24, 4, 17, '#152837')
      p.halo(-10, -14, 39, '#efce7a24')
    })
    const a = m.x - 12,
      end = m.x + m.w + 12,
      top = m.y - 22,
      base = d.y + d.h + 40
    const body = end - a
    tube(p, d.c, 0, h, 17, true)
    for (const y of [h * 0.11, base + 15]) rim(p, d.c - 14, y, 28, 9, '#445969')
    rim(p, a - 5, top - 2, body + 10, base - top + 8, '#304253', '#72848b', ink, 4)
    rim(p, a, top, body, base - top, '#df932e', '#ffe0a1', '#8f4f24', 4)
    p.patch(a + 3, top + 3, body - 7, base - top - 7, ['#79391e30', '#f9e0a340'], body * 1.5, 5, 2)
    r(a + 8, top + 4, body - 17, 2, '#ffe3a4')
    r(a + 6, base - 14, body - 13, 6, '#bd6a26')
    rim(p, m.x - 4, m.y - 5, m.w + 8, m.h + 10, '#0e1f29', '#5e462f', '#fff0bb', 3)
    for (let i = 0; i < 14; i++) r(m.c - 45 + i * 7, top + 10, 4, 5, i < 3 ? '#7df7c7' : '#543b32')
    rim(p, d.x - 4, d.y - 4, d.w + 8, d.h + 8, '#223945', '#9f572b', '#f1ba6e', 3)
    r(d.x, d.y, d.w, 2, t.issue ? '#fa7552' : '#91f6d6')
    const k = Math.min(d.h * 0.45, d.w * 0.32)
    if (t.token === '现钞') {
      rim(p, d.x + 5, d.cy - 10, d.w - 10, 21, '#55625f', '#b6c2b7', '#121e2c', 2)
      rim(p, d.x + 8, d.cy - 5, d.w - 16, 9, ink, '#263038', '#9fa793')
      for (const side of [-1, 1]) {
        const x = d.c + side * d.w * 0.29
        p.path([x - 6, d.cy - 22, x, d.cy - 16, x + 6, d.cy - 22], gold, 2)
      }
      for (let i = 0; i < 8; i++) r(d.x + 8 + i * 6, d.cy + 8, 3, 2, '#1c2c3b')
      p.label(d.c, d.cy + 21, '现钞', 13, pale)
    } else
      for (let i = 1; i <= 3; i++) {
        const u = (k * i) / 4
        p.path([d.c - u, d.cy - u * 0.7, d.c - u * 1.2, d.cy, d.c - u, d.cy + u * 0.7], pale, 2)
        p.path([d.c + u, d.cy - u * 0.7, d.c + u * 1.2, d.cy, d.c + u, d.cy + u * 0.7], pale, 2)
      }
    for (const dir of [-1, 1]) {
      const side = dir < 0 ? a + 6 : end - 8
      r(side, top + 6, 2, base - top - 9, dir < 0 ? '#ffffae57' : '#6c392953')
      r(side + dir * 3, top + 21, 2, base - top - 26, '#fcf1bd45')
      for (let j = 0; j < 3; j++) bolt(p, side - dir * (j === 1 ? 2 : 1), [top + 8, m.y + m.h + 11, base - 7][j])
      for (let j = 0; j < 24; j++) {
        const y = top + 6 + p.rand(base - top - 16)
        r(
          side - dir * p.rand(6),
          y,
          2 + p.rand(5),
          1 + p.rand(3),
          p.pick(['#66452b63', '#fbd89185', '#b86d388d'])
        )
      }
      for (let i = 0; i < 8; i++) {
        const x = side - dir * 11
        if (Math.abs(d.c - x) > d.w * 0.5 + 9) {
          r(x - 3, d.cy - 14 + i * 4, 9, 2, '#a8592c')
          r(x - 3, d.cy - 14 + i * 4, 9, 1, '#754931')
        }
      }
    }
    p.patch(d.x + 2, d.y + 2, d.w - 4, d.h - 4, ['#dbeae831', '#0d1e2b4d'], d.w * 0.35, 4, 2)
    p.shape(
      [
        d.x + d.w * 0.3,
        d.y + 3,
        d.x + d.w * 0.53,
        d.y + 3,
        d.x + d.w * 0.3,
        d.y + d.h - 2,
        d.x + 3,
        d.y + d.h - 2,
      ],
      '#dceafd0f'
    )
    r(d.x + 5, d.y + d.h - 5, 14, 1, '#56727c')
    r(d.x + d.w - 14, d.y + d.h - 5, 9, 1, '#56727c')
    const ledY = d.y - 10
    r(d.c - 14, ledY, 28, 3, '#2d413f')
    r(d.c - 13, ledY + 1, t.card ? 26 : 12, 2, t.card ? '#8fffc5' : '#617d8e')
    for (let y = m.y + 2; y < m.y + m.h - 3; y += 4) r(m.x + 2, y, m.w - 3, 1, '#36807419')
    if (base - d.y - d.h > 30 && body > 150) {
      const x = end - 43
      r(x, base - 24, 32, 15, '#8b5f3e')
      r(x + 1, base - 25, 31, 14, '#d7d4ae')
      for (let i = 0; i < 12; i++) r(x + 3 + i * 2, base - 22, 1 + Number(i % 3 === 0), 5, '#403e3b')
      r(x + 3, base - 15, 22, 1, '#7e6c56')
      r(a + 16, base - 27, 17, 12, '#7f442b')
      for (let i = 0; i < 4; i++) p.line(a + 17 + i * 4, base - 17, a + 20 + i * 4, base - 25, '#fbda81', 2)
    }
    if (t.card) p.halo(d.c, d.cy, d.w * 0.7, '#67ffda61')
    p.halo(m.c, m.y + m.h / 2, m.w * 0.75, '#ffd36512')
  }
  function hand(p: Pixels, t: View, drag: Drag | null) {
    const b = t.box.card
    const { w, h } = p
    const x = drag?.kind === 'card' && drag.moved ? drag.x * w : b.c
    const y = drag?.kind === 'card' && drag.moved ? drag.y * h : b.cy
    const k = Math.min(b.w * 0.012, b.h * 0.01)
    const X = x - 28 * k,
      Y = y + 39 * k
    p.shape([0, h, w * 0.34, h, X + 19 * k, Y + 28 * k, X - 29 * k, Y], ink)
    p.shape([0, h, w * 0.29, h, X + 8 * k, Y + 23 * k, X - 24 * k, Y + 4 * k], '#405879')
    p.line(X - 33 * k, Y + 9 * k, X + 4 * k, Y + 31 * k, '#7585a0', Math.max(2, round(7 * k)))
    for (let i = 0; i < 9; i++) {
      const dx = X - (30 - i * 3.7) * k,
        dy = Y + (10 + i * 2.2) * k
      p.line(dx, dy, dx - 4 * k, dy + 6 * k, '#22384b', Math.max(1, round(2 * k)))
    }
    p.line(X - 26 * k, Y + 20 * k, X - 12 * k, Y + 27 * k, '#566e90', round(3 * k))
    sprite(p, t.token === '现钞' ? 'note' + t.notes : t.token + t.dark, x, y, k, 130, 134, 65, 65, (p) => {
      const r = p.rect
      p.shape([-47, -15, -25, -32, 27, -14, 33, 18, 9, 49, -19, 59, -53, 45, -53, 8], '#663a32')
      p.shape([-45, -13, -23, -29, 24, -11, 31, 17, 7, 47, -17, 56, -49, 43, -49, 9], '#c37e50')
      if (t.token === '换乘票' || t.token === '现钞') {
        const ticket = t.token === '换乘票'
        rim(p, -34, -34, 72, 54, ticket ? '#edd6a5' : '#82a486', '#ffffdb', '#645447')
        rim(p, -30, -30, 64, 45, ticket ? '#e9cf93' : '#a8caa6', '#76664d', '#7c7660', 1)
        p.label(1, -16, ticket ? '联程票' : '¥' + t.notes / 100, 14, '#663932')
        for (let i = 0; i < 17; i++) r(-22 + 3 * i, -4, 1 + (i % 2), 8, '#383c39')
        r(-27, 6, 53, 3, '#a86947')
      } else {
        rim(p, -31, -52, 62, 100, '#181f2c', '#74828e', '#080e19')
        r(-27, -46, 54, 84, '#e3dbb5')
        r(-27, -46, 54, 14, '#166674')
        r(-9, -50, 18, 2, '#344451')
        r(-6, 41, 12, 3, '#587080')
        for (let i = 0; i < 17; i++)
          for (let j = 0; j < 17; j++) {
            if ((i * i + j * 7 + i * j + 5) % 11 < 5) r(-24 + i * 3, -29 + j * 3, 3, 3, '#153342')
          }
        p.label(0, 29, t.notes ? '混合付' : '乘车码', 10, '#245354')
        if (t.dark) {
          r(-27, -46, 54, 84, '#101828')
          p.shape([-12, -46, 8, -46, -16, 37, -27, 37], '#203248')
          p.shape([23, -46, 27, -46, 27, -28, 9, 37, 1, 37], '#17263a')
        }
        if (t.notes) rim(p, -44, -21, 13, 44, '#82977c')
      }
      for (let i = 0; i < 3; i++) {
        rim(p, 22 - i * 2, -9 + i * 11, 18, 11, '#b26c42', '#ffc68b', '#68352a')
        r(23 - i * 2, -7 + i * 11, 6, 5, '#dfa574')
      }
      p.shape([-48, 7, -26, -2, -14, 0, -12, 7, -26, 19, -32, 34, -49, 36], '#713e31')
      p.shape([-49, 10, -25, 0, -16, 1, -15, 6, -29, 17, -34, 34, -49, 33], '#edab71')
      r(-24, 3, 6, 5, '#ffdaa8')
      r(-45, 13, 9, 3, '#d18c5a')
      p.line(-42, 26, -35, 20, '#c07346', 2)
    })
  }
  function saloon(p: Pixels, t: View) {
    const { rect: r, w, h } = p,
      b = t.box
    const bottom = h * 0.775,
      top = h * 0.235
    p.fade(0, 0, w, top, '#1c2d3c', '#6c7985')
    for (let i = 0; i < 16; i++) r(0, top - 4 - i * 7, w, i % 4 === 0 ? 3 : 1, '#1623328c')
    for (const start of [w * 0.04, w * 0.68]) {
      rim(p, start, h * 0.05, w * 0.25, 13, '#ffffde', '#9d9989', '#182433')
      r(start + 4, h * 0.05 + 6, w * 0.25 - 9, 1, '#dfdabb')
      p.halo(start + w * 0.12, h * 0.05, 104, '#ffd1864d')
    }
    r(0, top - 13, w, 18, ink)
    r(0, top - 10, w, 2, '#8d9493')
    r(0, top - 6, w, 4, '#425968')
    r(0, top - 1, w, 2, '#bbb3a1')
    p.fade(0, bottom, w, h - bottom, '#1e2d3d', '#0c1220')
    p.patch(0, bottom, w, h - bottom, ['#66859742', '#b8c7cb2c'], w * h * 0.004, 4, 1)
    r(0, bottom - 6, w, 8, '#132033')
    r(0, bottom - 6, w, 3, '#849e9d')
    r(0, bottom + 4, w, 3, '#3b515c')
    const d = b.display
    rim(p, d.x - 6, d.y - 8, d.w + 12, d.h + 14, '#182329', '#c6c3ac', '#0b1623', 3)
    rim(p, d.x, d.y, d.w, d.h, '#0e1c24', '#141924', '#505c61', 1)
    for (let i = 0; i < d.h; i += 3) r(d.x + 1, d.y + i, d.w - 2, 1, '#25373b5a')
    const door = b.out
    if (door) {
      const left = door.x - 6,
        right = door.x + door.w + 6
      r(left - 8, top, 19, h - top, '#1b2d35')
      r(right - 10, top, 19, h - top, '#1b2d35')
      tube(p, left, top, h - top, 6, true)
      tube(p, right, top, h - top, 6, true)
      r(left, top, right - left, 9, '#182332')
      r(left, bottom - 14, right - left, 22, '#202b37')
      for (let i = 0; i < 4; i++) {
        const y = bottom + i * 11
        r(left - 3, y, right - left + 6, 4, i === 0 ? '#ffbd59' : '#596868')
        for (let j = left; j < right - 12; j += 17) p.line(j, y, j + 6, y + 4, '#9d7735', 3)
      }
    } else {
      for (const v of [0.14, 0.63]) {
        tube(p, w * v, top, bottom - top, 11)
        r(w * v + 5, top, 5, bottom - top, '#1d2e3a')
      }
    }
    for (const v of [w * 0.04, b.bell.c]) {
      tube(p, v, top - 8, h - top + 10, 12, true)
      for (let j = 0; j < 3; j++) rim(p, v - 9, top + 5 + j * (h - top) * 0.355, 18, 9, '#52616a')
    }
    const { c, cy } = b.bell
    const size = round(Math.min(b.bell.w * 0.35, b.bell.h * 0.42))
    rim(p, c - size - 5, cy - size - 9, size * 2 + 10, size * 2 + 17, '#b2a987', '#ffdfaa', '#293344', 3)
    p.ellipse(c, cy, size + 2, size + 2, night)
    p.ellipse(c, cy, size, size, '#781f21')
    p.ellipse(c - 1, cy - 3, size - 3, size - 3, riding(t.u).bell ? '#ffca47' : '#d93f33')
    r(c - size * 0.5, cy - size * 0.68, size, 2, '#ffd8a2')
    p.label(c, cy - 1, '停', Math.floor(size * 1.1), '#fff3c1')
    if (riding(t.u).bell) p.halo(c, cy, size * 2.75, '#ffd5538c')
    const k = Math.max(0.55, Math.min(1.6, w / 550, h / 330))
    for (const x of [-13, w]) {
      const dir = x < 0 ? 1 : -1
      sprite(p, 'seat' + dir, x, h * 0.9, k, 186, 201, 93, 103, (p) => {
        const r = p.rect
        if (dir < 0) p.ctx.scale(-1, 1)
        p.shape([0, -74, 53, -71, 70, -60, 82, -15, 84, 80, 0, 80], '#0b1b2c')
        p.shape([1, -70, 52, -67, 67, -58, 75, -14, 78, 80, 1, 80], '#385175')
        r(1, -65, 54, 3, '#557394')
        for (let i = 0; i < 16; i++)
          for (let j = 0; j < 7; j++) {
            r(9 * j + (i % 2) * 4, -56 + 8 * i, 5, 2, i % 3 ? '#426484' : '#627fa0')
            r(9 * j + (i % 2) * 4, -54 + 8 * i, 2, 2, '#597598')
          }
        r(3, -39, 58, 4, '#273b5a')
        p.path([1, -63, 22, -88, 47, -88, 60, -65], ink, 9)
        p.path([1, -63, 22, -88, 47, -88, 60, -65], '#8f9fa2', 5)
      })
    }
  }
  function passengers(p: Pixels, t: View, yaw: number) {
    const { w, h } = p
    const a = t.thin ? Math.min(1.38, w / 310) : Math.min(2, h / 215)
    const x = w * (t.thin ? 0.097 : 0.12)
    sprite(p, 'passenger' + yaw, x, h * (t.thin ? 0.828 : 0.956), a, 128, 172, 56, 110, (p) => {
      const r = p.rect
      const dx = round(yaw * 1.6)
      p.shape([-40, 0, -34, -40, -20, -58, 12, -58, 24, -38, 38, -3], '#132332')
      r(-31, -6, 66, 42, '#15283c')
      r(-25, -2, 59, 2, '#344f5f')
      r(-26, -5, 6, 23, '#263c51')
      r(-24 + dx, -91, 38, 39, '#231d2a')
      r(-20 + dx, -97, 32, 7, '#57362e')
      r(-15 + dx, -89, 35, 29, '#bd794f')
      r(3 + dx, -84, 16, 19, '#d3905a')
      r(-20 + dx, -94, 36, 18, '#834132')
      r(-25 + dx, -88, 44, 12, '#a85835')
      r(-21 + dx, -80, 44, 8, '#65332c')
      r(-22 + dx, -78, 42, 3, '#c37748')
      r(-18 + dx, -85, 15, 1, '#d5905d')
      r(4 + dx, -73, 19, 7, '#192533')
      r(7 + dx, -72, 12, 4, '#507183')
      r(19 + dx, -67, 5, 4, '#bf784e')
      r(-21 + dx, -62, 40, 10, '#b08e58')
      r(-27 + dx, -59, 50, 6, '#d3ad6b')
      r(-26 + dx, -54, 42, 4, '#7b623d')
      r(-25, -50, 30, 39, '#385364')
      r(-21, -48, 23, 2, '#567785')
      r(-29, -38, 26, 3, '#172439')
      p.path([6, -34, 25, -13, 43, -40], '#163247', 13)
      p.path([4, -34, 25, -17, 43, -41], '#284453', 9)
      r(39, -50, 10, 14, '#cc8859')
      r(42, -63, 11, 21, ink)
      r(43, -63, 9, 15, '#b0be99')
      r(40, -51, 8, 4, '#e9ad70')
      p.halo(40, -52, 20, '#bbd19148')
      r(-20 + dx, -91, 29, 1, '#d97f4b')
      for (let i = 0; i < 9; i++) {
        r(-22 + dx + i * 5, -86, 2, 5, '#cc7540')
        r(-18 + dx + i * 4, -59, 2, 4, '#bb8e5d')
      }
      r(-17 + dx, -81, 21, 2, '#d5814a')
      r(-12 + dx, -71, 7, 9, '#ab704a')
      r(-10 + dx, -70, 4, 6, '#da925c')
      r(-5 + dx, -72, 12, 2, '#1a2636')
      r(6 + dx, -73, 17, 1, '#beac79')
      r(8 + dx, -72, 4, 1, '#fff4c4')
      r(9 + dx, -71, 2, 2, '#cfe6de')
      r(20 + dx, -65, 3, 1, '#f5c789')
      r(14 + dx, -63, 6, 1, '#723a30')
      p.path([-20, -51, -27, -45, -28, -40], '#547384', 2)
      for (let i = 0; i < 4; i++) {
        r(-24, -35 + i * 6, 28, 1, '#11283c')
        r(-22, -34 + i * 6, 25, 1, '#527183')
      }
      r(-22, -44, 14, 2, '#283f54')
      r(-17, -42, 2, 4, '#cfab66')
      r(-3, -48, 3, 39, '#142735')
      r(-4, -47, 1, 38, '#878069')
      r(-17, -8, 6, 19, '#1b3443')
      r(5, -7, 5, 27, '#233448')
      r(43, -62, 9, 3, '#326455')
      for (let i = 0; i < 3; i++) r(44, -58 + i * 3, 5 + i, 1, '#4d736e')
      r(45, -45, 4, 1, '#7b817d')
      r(40, -51, 5, 2, '#fac07c')
      r(47, -49, 4, 4, '#ba7956')
      p.path([1, -31, 22, -12, 28, -14], '#0c2436', 2)
      r(32, -35, 7, 2, '#65838b')
      p.patch(-19, -47, 18, 34, ['#9eabac33', '#192c3a33'], 36, 3, 1)
    })
    if (!t.thin)
      sprite(p, 'paper' + yaw, w * 1.006, h * 0.95, a * 0.93, 103, 152, 92, 113, (p) => {
        const r = p.rect
        const dx = -yaw
        p.shape([0, 44, -32, 44, -47, -13, -27, -49, 0, -57], '#17293a')
        p.shape([2, 41, -25, 41, -40, -12, -21, -46, 1, -51], '#726454')
        r(-28 + dx, -86, 35, 39, '#392f35')
        r(-31 + dx, -80, 23, 25, '#ce8650')
        r(-28 + dx, -79, 11, 23, '#e5a66b')
        r(-25 + dx, -77, 15, 8, '#633a31')
        r(-31 + dx, -69, 4, 2, ink)
        r(-30 + dx, -71, 6, 1, '#794838')
        r(-34 + dx, -65, 6, 4, '#edb476')
        r(-11 + dx, -70, 6, 9, '#cd8358')
        r(-28 + dx, -92, 40, 14, '#314958')
        r(-31 + dx, -84, 42, 8, '#597376')
        r(-26 + dx, -86, 33, 3, '#a8a88b')
        r(-34 + dx, -81, 34, 2, '#415c63')
        r(-27 + dx, -54, 35, 11, '#703233')
        r(-28 + dx, -51, 33, 3, '#bd5544')
        for (let i = 0; i < 5; i++) r(-23 + i * 5, -52, 2, 9, '#a5483e')
        const u = yaw * 2
        p.shape([-77, -38 + u, -53, -33 + u, -40, -35 + u, -30, -7, -65, -6], '#d2c5a4')
        p.path([-74, -36 + u, -56, -31 + u, -40, -33 + u], '#75524a', 2)
        p.line(-56, -31 + u, -49, -7, '#977d60')
        for (let i = 0; i < 7; i++) {
          r(-72 + i, -27 + i * 3, 15, 1, '#847f72')
          r(-52 + i, -28 + i * 3, 12, 1, '#7a7972')
        }
        r(-47, -18, 11, 9, '#cf8856')
        r(-49, -18, 8, 4, '#eaaa71')
        p.path([2, -29, -23, -7, -34, -12], '#202434', 16)
        p.path([2, -32, -22, -11, -35, -16], '#836b54', 12)
        p.path([2, -37, -24, -16, -32, -19], '#a98e69', 2)
        r(-36, -23, 3, 12, '#56493e')
      })
  }
  function handle(p: Pixels, t: View, time: number, drag: Drag | null) {
    const b = t.box.rail
    const r = p.rect
    const shift = drag?.kind === 'rail' ? drag.pull : 0
    const h = p.h,
      w = p.w
    const moving = ['tap', 'roll'].includes(t.motion?.action ?? '')
    const braking = t.mode === 'doors' ? 1 : -1
    const kick = moving ? Math.exp(-time / 530) * Math.sin(time * 0.0105) * 0.39 * braking : 0
    const angle = Math.sin(time * 0.0029) * 0.068 + kick
    const draw = (x: number, y: number, size: number, off: number) => {
      const top = Math.max(0.218 * h, t.box.display.y + t.box.display.h + 6)
      const pull =
        off === 0 && drag?.kind === 'rail' ? Math.max(-0.42, Math.min(0.42, (drag.x - drag.start.x) * 2.9)) : 0
      const swing = angle + off * Math.sin(time * 0.003 + x) + pull
      const dx = round(x + Math.sin(swing) * (y - top))
      y -= round((1 - Math.cos(swing)) * (y - top))
      p.line(x, top, dx, y - size, '#081322', 8)
      p.line(x - 2, top, dx - 2, y - size, '#4a5f69', 2)
      rim(p, x - 8, top - 4, 16, 11, '#627887', '#a6b5b7', '#122334')
      const g = [
        dx - size * 0.47,
        y - size,
        dx + size * 0.47,
        y - size,
        dx + size,
        y + size * 0.53,
        dx - size,
        y + size * 0.53,
        dx - size * 0.47,
        y - size,
      ]
      p.path(g, ink, 10)
      p.path(g, '#e2dac4', 6)
      p.line(dx - size, y + size * 0.53, dx + size, y + size * 0.53, '#e9a83d', 6)
      p.line(dx - size, y + size * 0.53 - 2, dx + size, y + size * 0.53 - 2, '#fff9ce', 2)
      r(x - 2, top + 2, 4, 4, '#304652')
      const grip = y + size * 0.53
      for (let i = 0; i < 5; i++) r(dx + size * (0.5 + i * 0.07), grip - 1, 1, 3, '#946028')
      r(dx - size * 0.5, grip + 2, size * 0.97, 2, '#a96428')
      if (shift > 0 && off === 0) {
        const k = Math.max(0.85, size / 16)
        const bottom = h + 3
        const elbow = Math.min(dx + 91 * k, p.w * 0.89)
        p.shape(
          [
            dx - 11 * k,
            grip + 4 * k,
            dx + 13 * k,
            grip + 2 * k,
            dx + 19 * k,
            grip + 22 * k,
            elbow + 43 * k,
            bottom,
            elbow - 16 * k,
            bottom,
            dx - 7 * k,
            grip + 24 * k,
          ],
          ink
        )
        p.shape(
          [
            dx - 10 * k,
            grip + 5 * k,
            dx + 11 * k,
            grip + 3 * k,
            dx + 17 * k,
            grip + 22 * k,
            dx - 6 * k,
            grip + 23 * k,
          ],
          '#b46a4b'
        )
        p.shape(
          [dx - 6 * k, grip + 17 * k, dx + 12 * k, grip + 10 * k, elbow + 38 * k, bottom, elbow - 14 * k, bottom],
          '#415b80'
        )
        p.shape(
          [dx + 7 * k, grip + 13 * k, dx + 14 * k, grip + 11 * k, elbow + 39 * k, bottom, elbow + 20 * k, bottom],
          '#223952'
        )
        p.shape(
          [
            dx - 9 * k,
            grip + 15 * k,
            dx + 15 * k,
            grip + 10 * k,
            dx + 20 * k,
            grip + 23 * k,
            dx - 5 * k,
            grip + 30 * k,
          ],
          '#273e5b'
        )
        p.line(dx - 8 * k, grip + 17 * k, dx + 15 * k, grip + 11 * k, '#8092a8', round(3 * k))
        p.line(dx - 5 * k, grip + 28 * k, dx + 19 * k, grip + 22 * k, '#a99772', round(3 * k))
        for (let i = 0; i < 9; i++)
          p.line(
            dx + (-6 + i * 2.4) * k,
            grip + (19 - i * 0.62) * k,
            dx + (-3 + i * 2.4) * k,
            grip + (26 - i * 0.62) * k,
            '#596d83',
            1
          )
        for (let j = 0; j < 3; j++) {
          const y = grip + (38 + j * 14) * k
          p.line(dx + (j * 6 + 1) * k, y, dx + (j * 6 + 15) * k, y + 5 * k, '#72849a', 2)
          p.line(dx + (j * 6 + 2) * k, y + 2, dx + (j * 6 + 16) * k, y + 6 * k, '#223854', 3)
        }
        for (let i = 0; i < 4; i++) {
          const x = dx + (i - 2) * 6 * k
          rim(p, x, grip - 7 * k, 7 * k, 16 * k, '#ce7d49', '#ffcd8c', '#764332', 1)
          r(x + k, grip - 4 * k, 4 * k, 3 * k, '#fed399')
          r(x + k, grip + 4 * k, 3 * k, 1, '#944b32')
        }
        p.line(dx - 10 * k, grip + 10 * k, dx + 2 * k, grip + 4 * k, '#894627', round(8 * k))
        p.line(dx - 11 * k, grip + 9 * k, dx + 2 * k, grip + 4 * k, '#df9b68', round(6 * k))
        r(dx - k, grip + 2 * k, 4 * k, 2 * k, '#fed399')
      }
    }
    const k = Math.min(b.h * 0.41, b.w * 0.39)
    draw(b.c, b.cy + k * 0.96 * shift, k, 0)
    if (!t.thin) for (const x of [w * 0.12, w * 0.26, w * 0.915]) draw(x, b.cy - k * 0.45, k * 0.7, 0.05)
  }
  function scenery(p: Pixels, t: View, span: number) {
    const { w, h, rect: r } = p
    const a = span
    const b = round(-w * (1 - a))
    const loc = t.z
    if (a > 0) panorama(p, t, t.motion?.z ?? loc, b, h * 0.17, w, h * 0.64)
    panorama(p, t, loc, b + w, h * 0.17, w, h * 0.64)
    p.fade(0, h * 0.19, w, h * 0.61, '#1b314b46', '#224c5624')
    for (let x = w * 0.07 + wrap(-a * w * 0.11, w * 0.22) - w * 0.21; x < w; x += w * 0.22)
      p.shape(
        [x, h * 0.23, x + w * 0.025, h * 0.23, x - w * 0.074, h * 0.77, x - w * 0.125, h * 0.77],
        '#f5f2db13'
      )
    const z = t.stops[riding(t.u).cursor]
    const sign = riding(t.u).over ? deps.Transit.street(z.z, (z.z + 3) % 6) : z.name
    const x = w * (t.mode === 'doors' ? (t.thin ? 0.32 : 0.38) : 0.42) + a * w
    const y = h * 0.47
    const width = Math.min(155, w * 0.32)
    tube(p, x, y, h * 0.31, 7)
    rim(p, x - width * 0.5, y - 14, width, 30, '#1b5c5a', '#dae3d2', night)
    r(x - width * 0.5, y + 15, width, 2, '#66838b')
    p.label(x, y, sign, Math.min(17, Math.floor(width / (sign.length + 1))), '#fff4c5')
    for (let i = 0; i < 6; i++) {
      const n = wrap(i * w * 0.224 + a * w * 1.34, w * 1.2) - w * 0.06
      tube(p, n, h * 0.73, h * 0.06, 5)
      r(n - 3, h * 0.73, 6, 3, '#f4b65d')
    }
  }
  function create(root: HTMLElement, scene: Scene, still: boolean) {
    const box: Record<string, Position> = {}
    const t = { ...scene, box, sun: false, dawn: false, scale: 1, thin: false }
    const c = required(root.querySelector('canvas'))
    const scale = Math.max(1, Math.min(2, Math.max(root.clientWidth / 815, root.clientHeight / 640)))
    const w = round(root.clientWidth / scale),
      h = round(root.clientHeight / scale)
    const hour = minute(t.s) / 60
    t.sun = hour >= 6.8 && hour < 17.4
    t.dawn = t.sun && (hour < 8 || hour > 16)
    t.scale = Math.min(1.6, Math.max(0.8, Math.min(h / 364, w / 365)))
    t.thin = w / h < 1.22

    const host = root.getBoundingClientRect()
    for (const item of root.querySelectorAll<HTMLElement>('[data-part]')) {
      const b = item.getBoundingClientRect()
      const x = round((b.left - host.left) / scale),
        y = round((b.top - host.top) / scale),
        dx = round(b.width / scale),
        dy = round(b.height / scale)
      t.box[required(item.dataset.part)] = { x, y, w: dx, h: dy, c: x + dx * 0.5, cy: y + dy * 0.5 }
    }
    const p = CampPixel.create(c, 9250, w, h)
    const make = () => document.createElement('canvas')
    const layer = make()
    const mist = make()
    const glass = CampPixel.create(mist, 825, w, h)
    const cabin = ['ride', 'doors'].includes(t.mode)
    const platform = ['stop', 'lost'].includes(t.mode)
    const wind = t.w.gust
    const a = CampPixel.image(t.z)
    let waiting = false
    const draw = () => {
      const q = CampPixel.create(layer, 11171 + t.z, w, h)
      waiting = !a.naturalWidth
      if (platform) {
        street(q, t, 0.38, 0.716)
        const other = t.box.across
        if (other && (!t.other || t.other?.closed || t.other?.idle)) {
          tube(q, other.c, other.y, h * 0.38 - other.y, 7)
          enamel(q, other, '#834437')
        }
        if (t.mode === 'stop') {
          secondBus(q, t)
          if (required(t.q).closed || required(t.q).idle) emptyStop(q, t)
          else bus(q, t)
        }
        shelter(q, t)
      }
      if (t.mode === 'street') crossing(q, t)
      if (t.mode === 'map') map(q, t)
      if (t.mode === 'reader') reader(q, t)
      if (cabin) saloon(q, t)
    }
    draw()
    const powder = t.w.precip > 0.02 || t.w.storm
    if (cabin) {
      const haze = t.w.temp < 0 ? '#b1cfe1b0' : '#b1cfe143'
      glass.ctx.save()
      glass.ctx.globalAlpha = t.sun ? 0.105 : 0.17
      for (const x of [w * 0.11, w * 0.67, w * 0.95]) {
        const dx = x + w * 0.087
        glass.rect(x, h * 0.264, w * 0.09, 3, '#fff3ca')
        glass.rect(x + 1, h * 0.273, w * 0.09, 1, '#efd99b')
        glass.rect(x, h * 0.316, 2, h * 0.38, '#f3c188')
        glass.path([dx, h * 0.23, dx, h * 0.29, dx - 9, h * 0.328, dx + 9, h * 0.328, dx, h * 0.29], '#ffffff', 3)
      }
      glass.clip([0, h * 0.27, w, h * 0.27, w, h * 0.75, 0, h * 0.75], () => {
        person(glass, w * 0.195, h * 0.84, h / 109, 4, 0, true)
        person(glass, w * 0.7, h * 0.83, h / 107, 3)
      })
      glass.ctx.restore()
      glass.fade(0, h * 0.23, w, h * 0.44, haze, '#aac4df0b')
      glass.fade(0, h * 0.59, w, h * 0.2, '#c2ddea03', haze)
      glass.patch(0, h * 0.24, w, h * 0.53, ['#aec3d31d', '#dce6f135', '#f9f9e40e'], w * h * 0.008, 4, 2)
      for (let i = 0; i < w / 4; i++) {
        const x = glass.rand(w)
        const y = 0.24 * h + glass.rand(h * 0.53)
        glass.rect(x, y, 1, 2 + glass.rand(6), '#cfddeb8a')
      }
    }
    const wipe = (d: Point) => {
      glass.ctx.clearRect(round(w * d.x) - 24, round(h * d.y) - 18, 48, 36)
      glass.rect(round(w * d.x) - 24, round(h * d.y) + 18, 48, 1, '#c3d6d84b')
    }
    function paint(ms: number, drag: Drag | null, over: string) {
      if (waiting && a.naturalWidth) draw()
      const time = still ? 0 : ms
      const { ctx, rect: r } = p
      const b = t.box
      const action = t.motion?.action
      const span = still ? 0 : Math.max(0, 1 - time / 1080)
      const bump = ['tap', 'roll'].includes(action ?? '') ? span : 0
      if (cabin) {
        const dx = round(Math.sin(time * 0.018) * bump * 3)
        const dy = round(Math.cos(time * 0.022) * bump * 2)
        r(0, 0, w, h, ink)
        ctx.save()
        ctx.translate(dx, dy)
        scenery(p, t, bump * bump)
        ctx.drawImage(mist, 0, 0)

        ctx.restore()
      }
      ctx.drawImage(layer, 0, 0)
      if (cabin) {
        if (!t.thin || t.mode !== 'doors') passengers(p, t, round(bump * 2 * Math.cos(time * 0.013)))
        handle(p, t, time, drag)
      }
      if (t.mode === 'street') {
        const k = t.scale
        const c = required(t.c)
        const x = b.walker.c
        const y = b.walker.y + b.walker.h
        const f = required(t.u.foot)
        const old = t.motion?.previous?.foot
        const active = drag?.kind === 'walk' && drag.moved
        const moved = (action === 'step' || action === 'retreat') && old && !active
        const rate = t.u.pace === 1 ? 1.76 : t.u.pace === -1 ? 0.73 : 1
        const ease = moved && !still ? Math.max(0, 1 - (time * rate) / 430) : 0
        const initial = (n: Foot) => (n.step % 2 ? 0.565 : 0.92)
        const base = (n: Foot) => (n.step % 2 ? 0.222 : 0.358) * (n.progress || 0) * 0.25
        const offset = (n: Foot) => (n.progress ? required(n.side) : n.step % 2 ? n.lane : -1)
        const at = (i: number) => (i === -1 ? 0.5 : i ? 0.75 : 0.25)
        let xx = x,
          yy = y
        if (active) {
          const start = at(offset(f)) * w
          const target = at(drag.retreat ? (c.far ? f.lane : -1) : drag.lane) * w
          const a = Math.max(
            0,
            Math.min(1, drag.retreat ? 1 : Math.abs(drag.x - drag.start.x) * 4 + drag.progress * 2)
          )
          xx = start + (target - start) * a
          yy = h * (initial(f) - (c.far ? 0.222 : 0.358) * drag.progress)
        } else if (ease > 0 && old) {
          const dx = at(offset(old)) * w
          const dy = h * (initial(old) - base(old))
          const route = old.step !== f.step && !c.far
          xx = x + ease * ease * (dx - x)
          yy = route ? y : y + ease * (dy - y)
        }
        const go = !!ease || active
        if (f.progress || active || c.far) {
          const start = c.far ? h * 0.566 : h * 0.919
          const length = round(Math.max(0, start - yy) / 9)
          for (let i = 0; i < length; i++) {
            const step = (i % 2 ? 1 : -1) * 4
            r(xx + step - 2, start - i * 9, 4, 7, '#203246a6')
            r(xx + step - 1, start - i * 9, 3, 1, '#394d5d')
          }
        }
        const red = c.lanes.findIndex((l) => l.issue === 'red')
        const flow = wrap(time * 0.117, w + 260) - 120
        car(p, flow, c.far ? 0.737 * h : 0.492 * h, k * 0.88, c.far)
        if (red >= 0) car(p, w * (red === 0 ? 0.25 : 0.75), h * (c.far ? 0.496 : 0.735), k * 1.09, !c.far)
        const height = k * (c.far ? 1.04 : 1.34)
        person(p, xx, yy, height, 0, go ? Math.sin((time * 0.025 + yy * 0.2) * rate) : 0, xx > w * 0.52)
        breathe(p, xx + (xx > w * 0.52 ? -10 : 10) * height, yy - 33 * height, height, time)
        if (active) {
          const color = c.lanes[drag.lane].blocked ? '#ee8d5c' : '#ffdc8e'
          const tx = xx - 20,
            ty = yy + 7
          const dots = drag.steps + (drag.lane === f.side ? (f.progress ?? 0) : 0)
          for (let i = 0; i < 4; i++) rim(p, tx + i * 10, ty, 9, 5, i < dots ? color : steel, ink, night, 1)
        }
        for (let i = 0; i < 2; i++)
          if (over === 'lane' + i || (drag?.kind === 'walk' && drag.lane === i)) {
            const lane = b['lane' + i]
            const color = c.lanes[i].blocked ? '#ff9864' : '#ffdf95'
            p.line(xx, yy, lane.c, lane.cy, color, 2, 5)
            r(lane.x, lane.y, lane.w, 2, color)
          }
      }
      if (platform) {
        const k = Math.min(1.83, h / 298, w / 190)
        const x = w * (t.mode === 'lost' ? 0.36 : t.thin ? 0.507 : 0.545),
          y = h * 0.89
        person(p, x, y, k)
        breathe(p, x + 10 * k, y - 33 * k, k, time)
        if (t.mode === 'stop' && !(required(t.q).closed || required(t.q).idle)) {
          const a = still ? 0.4 : Math.max(0, Math.min(1, (time - 220) / 2300))
          if (!t.thin) {
            const dx = w * (0.62 + 0.069 * a)
            const dy = h * (0.832 - 0.087 * a)
            person(p, dx, dy, k * 0.92, 2, a === 1 ? 0 : Math.sin(time * 0.018))
            if (time > 1250 || still)
              person(
                p,
                w * (0.876 - 0.059 * Math.min(1, (time - 1250) / 3000)),
                h * 0.718,
                k * 0.85,
                4,
                -0.56,
                true
              )
          } else person(p, w * 0.581, h * 0.735, k * 0.76, 2, -0.55)
        }
        if (b.warm) breathe(p, b.warm.c, b.warm.y + 3, 1.1, time + 920)
        if (t.mode === 'lost') car(p, wrap(time * 0.123, w + 180) - 90, h * 0.55, t.scale, true)
        if (b.door && !(required(t.q).closed || required(t.q).idle)) {
          const a = still ? 0.6 : 0.42 + 0.29 * Math.cos(time * 0.004)
          ctx.globalAlpha = a
          p.halo(b.door.c, b.door.y + b.door.h, 50, '#ffdf935e')
          ctx.globalAlpha = 1
        }
      }
      if (t.mode === 'reader') {
        if (drag?.ready) p.halo(b.pad.c, b.pad.cy, b.pad.h, t.issue ? '#ff704ba8' : '#90ffb3b0')
        hand(p, t, drag)
        if (!t.issue && t.token !== '现钞' && (t.card || drag?.ready)) {
          const y = b.pad.y + 8 + wrap(time * 0.053, b.pad.h - 16)
          r(b.pad.x + 8, y, b.pad.w - 16, 1, '#83f7ca')
          r(b.pad.x + 8, y + 1, b.pad.w - 16, 4, '#60dfc233')
        }
      }
      if (!cabin && t.mode !== 'reader' && t.mode !== 'map') {
        if (powder || wind > 6)
          for (let i = 0; i < (powder ? w / 3 : w / 16); i++) {
            const a = (i % 3) + 1
            const x = wrap(i * 7919.21 + time * wind * 0.0027 * a, w)
            const y = wrap(i * 274.51 + time * 0.027 * a, h)
            p.line(x, y, x + wind * 0.11, y + Number(t.w.storm) * 3, '#dce8f3a8', a === 2 ? 2 : 1)
          }
        if (!t.sun) p.fade(0, 0, w, h, '#0912361a', '#0011392b')
      }
      if (b[over] && !drag) {
        const m = b[over]
        r(m.x, m.y, 7, 2, gold)
        r(m.x, m.y, 2, 7, gold)
        r(m.x + m.w - 7, m.y + m.h - 2, 7, 2, gold)
        r(m.x + m.w - 2, m.y + m.h - 7, 2, 7, gold)
      }
    }
    return { paint, wipe }
  }
  return Object.freeze({ create })
}
export type TransitArtApi = ReturnType<typeof createTransitArt>

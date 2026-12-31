import { CampPixel, type Pixels } from './camp-pixel.ts'
import { required } from './garage-state.ts'
import { minute, day as dayOf, clock as clockAt } from './calendar.ts'
import type { PostApi, PostShift } from './post'
import type { DispatchApi, Trade } from './dispatch'
import type { Box } from './room-elements'
type Dependencies = {
  Post: PostApi
  W: { zones: readonly (readonly [string, ...unknown[]])[] }
  Trades: { all: Record<number, Trade> }
}
export type State = Parameters<PostApi['form']>[0]
export type Form = ReturnType<PostApi['form']>
type Offer = ReturnType<DispatchApi['offers']>[number]
export type Meta = { drag?: string; drop?: string; on?: boolean }
export type Target = Meta & Box & { go: string }
type Point = { x: number; y: number }
export type Grab = Point & { start: Point; id: number; target: Target; el: Element; moving?: boolean }
export type Desk = {
  s: State
  p?: PostShift
  q: Form | null
  snow: boolean
  storm: boolean
  active: boolean
  action: string
  w: number
  h: number
  d: number
  bottom: number
  small: boolean
  scale: number
  targets: Target[]
  held: boolean
  waiting: number
  shut: boolean
  pal: string[]
  sign: string
  offers: Offer[]
  speaking: boolean
  depart: boolean
  board: string[]
  sheet?: Box
  seam?: Point & { h: number }
  hit: (go: string, x: number, y: number, b: number, l: number, label: string, meta?: Meta) => void
  print: (x: number, y: number, b: number, l: number, lines: (string | number)[], style: string) => void
}
type Bench = Desk & { p: PostShift; q: Form }

export function createPostArt(deps: Dependencies) {
  const ink = '#171c33',
    oak = '#754334',
    rice = '#ffeab9',
    gold = '#e9a34c',
    brass = '#bf7542',
    plum = '#482337',
    rust = '#a63530',
    jade = '#286461',
    mist = '#9fd3bd',
    slate = '#34495e',
    red = '#ce4833'
  const palettes: Record<number, string[]> = {
    0: ['#275055', '#497772', '#71aba2', '#633636', '#443349', '#d47f3d'],
    4: ['#3b4360', '#587c8f', '#7eabbe', '#6b3532', '#50405a', '#d18e46'],
    5: ['#6f3a32', '#925239', '#cc834a', '#412839', '#373246', '#84aaa3'],
    8: ['#3f4751', '#608281', '#a2ad82', '#78412a', '#403145', '#ed9758'],
    15: ['#3d4053', '#5d6783', '#8e9fb2', '#553143', '#643241', '#9abdb5'],
    17: ['#33515b', '#567982', '#9bb4b5', '#513131', '#523544', '#f09250'],
  }
  const round = Math.round
  function panel(
    c: Pixels,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    lit = '#f4ca83',
    dark = '#623735',
    rim = ink
  ) {
    c.rect(x - 1, y - 1, w + 2, h + 3, rim)
    c.rect(x, y, w, h, fill)
    c.rect(x, y, w - 1, 1, lit)
    c.rect(x, y, 1, h - 1, lit)
    c.rect(x + w - 2, y + 1, 2, h - 1, dark)
    c.rect(x, y + h - 2, w, 2, dark)
  }
  function shadow(c: Pixels, x: number, y: number, w: number, h: number) {
    c.rect(x + 2, y + 4, w + 1, h, '#1a102877')
    c.rect(x + 3, y + 6, w + 3, h + 1, '#22163244')
  }
  function rivet(c: Pixels, x: number, y: number) {
    c.ellipse(x, y, 2, 2, ink)
    c.ellipse(x, y - 1, 1, 1, '#c6bbb1')
    c.line(x - 1, y, x + 1, y - 2, slate)
  }
  function lamp(c: Pixels, x: number, y: number, k: number) {
    c.line(x, 0, x, y, ink, 3)
    c.line(x, 0, x, y, '#976347')
    c.placed(x, y, k, () => {
      panel(c, -4, -4, 9, 9, '#a97038')
      c.shape([-10, 1, 10, 1, 24, 14, -24, 14], ink)
      c.shape([-9, 2, 9, 2, 20, 12, -20, 12], '#215259')
      c.shape([-9, 2, -3, 2, -9, 12, -20, 12], '#568678')
      c.rect(-23, 13, 46, 3, '#bd8349')
      c.rect(-20, 14, 40, 1, '#ffda8f')
      c.ellipse(0, 17, 11, 3, '#ffffc5')
      c.halo(0, 20, 48, '#ffb64188')
      c.halo(0, 16, 20, '#ffdc6fa0')
    })
  }
  function cabinets(c: Pixels, g: Desk, x: number, y: number, w: number, h: number) {
    const { rect, patch, pick, rand, fade } = c
    const [dark, mid, lit, wall] = g.pal
    panel(c, x, y, w, h, wall, '#bb7847', plum)
    for (let a = x + 4; a < x + w - 10; a += 35) {
      for (let b = y + 5; b < y + h - 8; b += 23) {
        const gap = rand(8) < 2
        panel(c, a, b, 31, 20, gap ? '#2a1b27' : mid, lit, dark)
        if (gap) {
          for (let n = 0; n < 3 + rand(3); n++) {
            const l = 21 + rand(9),
              u = b + 16 - n * 3
            rect(a + 2, u, l, 3, pick(['#c28156', '#9d6246', '#e5b674']))
            rect(a + 2, u, l, 1, rice)
            rect(a + 5, u, 2, 3, rust)
          }
        } else {
          patch(a + 2, b + 1, 26, 16, ['#fff3bb23', '#09153235'], 20)
          panel(c, a + 7, b + 3, 16, 7, brass)
          rect(a + 9, b + 5, 11, 3, '#fae0ad')
          rect(a + 11, b + 6, rand(6) + 2, 1, oak)
          rect(a + 10, b + 14, 11, 3, ink)
          rect(a + 10, b + 14, 11, 1, '#d69959')
        }
      }
    }
    fade(x, y, w, h, '#0b132567', '#4c29252f')
  }
  function clock(c: Pixels, x: number, y: number, s: State, k: number) {
    c.placed(x, y, k, () => {
      for (const [r, color] of [
        [23, ink],
        [21, brass],
        [19, rice],
        [18, plum],
        [16, '#ffe2a8'],
      ] as const)
        c.ellipse(0, 0, r, r, color)
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        c.line(13 * Math.cos(a), 13 * Math.sin(a), 15 * Math.cos(a), 15 * Math.sin(a), plum)
      }
      for (const [f, l] of [
        [minute(s) / 720, 9],
        [minute(s) / 60, 12],
      ])
        c.line(0, 0, Math.sin(f * 6.283) * l, -Math.cos(f * 6.283) * l, ink, 2)
      c.ellipse(0, 0, 2, 2, rust)
    })
  }
  function wood(c: Pixels, g: Desk) {
    const { w, h, d } = g
    const { rect, fade, rand, patch } = c
    rect(0, d, w, h - d, ink)
    for (let y = d + 2; y < h; y += 35) {
      const pole = rand(9)
      fade(0, y, w, 33, '#ac6c43', '#804031')
      rect(0, y, w, 1, '#f3bb73')
      rect(0, y + 33, w, 2, '#451e26')
      for (let x = -60 + pole * 23; x < w; x += 219) {
        c.line(x, y, x - 4, y + 33, '#65372d')
        c.line(x + 1, y, x - 3, y + 33, '#e58a53')
        rivet(c, x + 9, y + 12)
        rivet(c, x - 12, y + 23)
        if (rand(3)) {
          c.ellipse(x + 59, y + pole + 10, rand(5) + 5, 3, '#57352a5e')
          c.ellipse(x + 59, y + pole + 10, rand(5) + 3, 2, '#a45a3d')
          rect(x + 56, y + pole + 10, 6, 1, '#41253478')
        }
      }
      patch(0, y, w, 31, ['#46263242', '#ffc48239', '#ffdd951d', '#481e2929'], w / 3, 11)
      patch(0, y, w, 32, ['#442b3463', '#fee3a845'], w / 2)
    }
    fade(0, d, w, h - d, '#411c2303', '#240e25b5')
    fade(0, d, w, h - d, '#21335954', '#ffe49808', false)
    c.halo(w * 0.74, d, 193, '#ffba4f31')
  }
  function board(c: Pixels, g: Desk) {
    const { small, w, d, print, board: lines } = g
    const x = small ? 7 : w * 0.24,
      y = small ? 58 : 36,
      b = small ? w * 0.5 : w * 0.275,
      h = d - y - (small ? 6 : 18)
    for (const u of [x + 13, x + b - 14]) {
      c.line(u, 0, u, y, ink, 2)
      c.line(u, 1, u, y, brass, 1, 3)
    }
    shadow(c, x, y, b, h)
    panel(c, x, y, b, h, '#9b5435', '#f4b470', '#4c2330')
    panel(c, x + 3, y + 3, b - 6, h - 6, '#203d42', '#552835', '#e6a256')
    c.fade(x + 5, y + 5, b - 11, h - 11, '#193f45', '#172935')
    c.patch(x + 5, y + 5, b - 11, h - 11, ['#addaab12', '#b9cda30d'], b * h * 0.055, 4)
    for (const u of [x + 6, x + b - 8]) for (const v of [y + 7, y + h - 9]) rivet(c, u, v)
    c.line(x + 14, y + h * 0.29, x + b - 15, y + h * 0.29, '#d1b4738a')
    print(x + 6, y + 4, b - 12, h * 0.25, [lines[0]], 'sign')
    print(x + 5, y + h * 0.32, b - 10, h * 0.61, lines.slice(1), 'chalk')
  }
  function scene(c: Pixels, g: Desk) {
    const { rect, patch, fade, line } = c
    const { w, h, d, s, small, pal } = g
    const [dark, mid, lit, wall] = pal
    const day = minute(s) >= 420 && minute(s) < 1020
    rect(0, 0, w, h, dark)
    const windowW = round(small ? w : w * 0.695)
    const skyHeight = d - 17
    const farX = round(windowW * 0.7)
    CampPixel.district(c, s, -14, -3, Math.max(windowW + 14, skyHeight * 2.28), skyHeight + 7, day)
    fade(0, 0, windowW, skyHeight, '#14223f40', day ? '#b9edff55' : '#50213c24')
    for (let j = 0; j < 11; j++) {
      const a = (j * 109 + 31) % windowW
      line(a, 0, a - 72, skyHeight, '#d9f8f41e', j % 3 ? 2 : 8)
    }
    for (let x = 12; x < windowW; x += 75) {
      panel(c, x, -1, 6, skyHeight, '#64433b', '#c49b65', '#392836')
      rect(x + 3, 1, 1, skyHeight, '#0d2138')
    }
    for (const y of [skyHeight * 0.34, skyHeight * 0.67, skyHeight - 7])
      panel(c, 0, y, windowW, 5, '#6a5144', '#c99972', '#392836')
    for (let i = 0; i < windowW * 1.5; i++) {
      const x = c.rand(windowW),
        y = skyHeight - 10 - c.rand(15)
      rect(x, y, 1, 1 + c.rand(8), '#e6eaf54a')
    }
    if (!small) {
      cabinets(c, g, windowW - 3, -8, w - windowW + 24, d)
      panel(c, windowW - 9, 0, 10, d, wall, '#bf8453', '#442634')
      panel(c, w - 24, 0, 14, d, mid, lit, dark)
      clock(c, w * 0.766, 52, s, 1)
      for (let i = 0; i < 6; i++) {
        panel(c, w * 0.704 + i * 12, 106 - (i % 2) * 3, 10, 35, [jade, rust, oak][i % 3])
        rect(w * 0.704 + i * 12 + 3, 111 - (i % 2) * 3, 4, 15, rice)
      }
      panel(c, 0, d - 40, windowW, 7, wall)
      for (let x = 0; x < windowW; x += 24) panel(c, x, d - 32, 23, 31, dark, mid, ink)
    } else {
      cabinets(c, g, w - 42, 0, 52, d)
      panel(c, w - 48, 0, 7, d, mid, lit, dark)
    }
    panel(c, 0, -4, w, 20, wall, '#cb855b', plum)
    patch(0, 0, w, 15, ['#200d2227', '#dfaa6459'], w * 0.25, 5)
    rect(0, 8, w, 1, '#bd7d57')
    fade(0, 0, w, 36, '#120f246d', '#07132e00')
    for (let i = 0; i < 4; i++) {
      const step = w / 4
      for (let n = 0; n < step; n++) rect(i * step + n, 13 + Math.sin((n / step) * Math.PI) * 10, 2, 2, ink)
      rivet(c, i * step, 13)
    }
    if (!small) {
      lamp(c, w * 0.545, 19, 0.88)
      lamp(c, w * 0.912, 38, 1.06)
      lamp(c, w * 0.174, 27, 0.78)
    } else lamp(c, w * 0.53, 35, 0.67)
    board(c, g)
    if (!small) {
      const bx = w * 0.025,
        by = 43,
        bw = w * 0.195
      panel(c, bx, by, bw, 21, '#162436', lit, slate)
      rect(bx + 3, by + 3, bw - 7, 14, '#1c222e')
      patch(bx + 3, by + 3, bw - 7, 14, ['#f28c2a28'], bw * 0.85, 1)
      g.print(bx + 4, by + 2, bw - 8, 16, [g.sign], 'amber')
      g.hit('postview:bus', bx, by, bw, 22, '查公交到站')
      if (s.loc === 8) {
        line(farX, 69, farX + 14, 69, plum)
        rect(farX + 1, 70, 12, 23, rice)
        line(farX + 3, 74, farX + 9, 74, brass)
      }
    }
    wood(c, g)
    panel(c, 0, d - 11, w, 14, wall, '#f5bf80', ink)
    rect(0, d - 6, w, 1, brass)
    rect(0, d - 1, w, 1, '#3c2130')
    for (let x = 10; x < w; x += 48) rivet(c, x, d - 7)
    if (!g.active) {
      const y = d - 15
      for (let x = w * 0.025; x < w * 0.74; x += 6) line(x, y, x + 6, y, '#fff1d689')
    }
  }
  function sleeve(c: Pixels, x: number, y: number, k: number, tint: string, cuff: string, reach: number) {
    c.placed(x, y, 1, () => {
      c.ctx.scale(k, 1)
      const ex = 19 + reach,
        ey = 25 + reach * 0.6
      c.path([0, 0, 20, 19, ex, ey], ink, 18)
      c.path([0, 0, 20, 19, ex, ey], tint, 14)
      c.path([2, -3, 21, 15, ex + 3, ey - 2], cuff, 3)
      c.path([1, 7, 13, 20, ex - 2, ey + 4], '#0c26394c', 3)
      panel(c, ex - 9, ey - 3, 14, 9, cuff, '#add4c6', ink)
      c.ellipse(ex - 6, ey + 5, 9, 6, plum)
      c.ellipse(ex - 6, ey + 4, 8, 5, '#c36f51')
      c.ellipse(ex - 7, ey + 3, 7, 4, '#ffcf8f')
      for (let i = 0; i < 3; i++) c.rect(ex - 10 + i * 4, ey + 4, 1, 4, '#b4614b')
    })
  }
  const sprites = new WeakMap<Pixels, Pixels>()
  function sprite(c: Pixels, x: number, y: number, k: number, draw: (p: Pixels) => void) {
    let art = sprites.get(c)
    if (!art) {
      art = CampPixel.create(document.createElement('canvas'), 726, 136, 140)
      sprites.set(c, art)
    }
    art.ctx.clearRect(0, 0, art.w, art.h)
    art.placed(68, 120, 1, () => draw(art))
    c.ctx.drawImage(art.ctx.canvas, round(x - 68 * k), round(y - 120 * k), round(art.w * k), round(art.h * k))
  }
  function clerk(c: Pixels, g: Desk, t: number, e: number) {
    const { pal, small, d, w } = g
    const [dark, mid, lit, , hair, scarf] = pal
    const x = w * (small ? 0.706 : 0.618),
      k = g.scale
    const blink = t && t % 3730 < 135
    const reach = e < 375 ? Math.sin((e * Math.PI) / 375) : 0
    const tilt = round(Math.sin(t * 0.003))
    const talk = g.speaking && e < 1200 && round(e / 110) % 2
    sprite(c, x, d - 3, k, (c) => {
      c.ellipse(-30, -61, 18, 26, ink)
      c.ellipse(-30, -60, 16, 22, hair)
      c.shape([-29, -48, -43, -37, -44, 0, 44, 0, 42, -36, 30, -49], ink)
      c.shape([-24, -46, -39, -35, -41, -3, 41, -3, 39, -34, 26, -46], dark)
      c.shape([-24, -46, -33, -36, -30, -4, 17, -4, 15, -32, 24, -46], mid)
      c.path([-27, -40, -20, -23, -24, -21, -3, -4], ink, 3)
      c.path([26, -40, 19, -23, 23, -21, 4, -4], ink, 3)
      c.shape([-19, -39, 20, -39, 4, -4, -4, -4], plum)
      c.path([-23, -29, -18, -19, -22, -18, -5, -5], lit, 2)
      c.path([19, -29, 15, -19, 19, -18, 5, -6], lit, 2)
      c.shape([-19, -30, -7, -22, -8, -13, -14, -17], rice)
      c.shape([16, -31, 5, -22, 6, -13, 12, -17], rice)
      for (let i = 0; i < 3; i++) c.rect(-4, -16 + i * 5, 3, 2, gold)
      c.path([-14, -31, 2, -20, 14, -31], scarf, 5)
      c.path([-23, -39, -10, -27, 10, -27, 24, -37], scarf, 10)
      c.path([-25, -38, -11, -30, 6, -29, 18, -33], gold, 2)
      c.path([-9, -25, -2, -23, 10, -26], brass, 2)
      panel(c, 13, -24, 16, 10, rice)
      c.rect(15, -21, 6, 3, rust)
      c.rect(21, -21, 5, 1, oak)
      c.path([-42, -4, -25, -7, 25, -7, 37, -4], ink, 2)
      c.shape([-29, -4, 11, -4, 29, 2, -25, 2], rice)
      c.path([-21, -1, -7, -1, -6, -2, -5, -1, 5, -1], oak)
      sleeve(c, -27, -28, -1, mid, dark, reach * 5)
      sleeve(c, 25, -29, 1, mid, dark, -reach * 14)
      c.path([35 - reach * 15, -7, 28 - reach * 17, -1, 17 - reach * 13, -1], oak, 1)
      c.line(34 - reach * 14, 0 - reach * 9, 45 - reach * 14, -17 - reach * 9, ink, 3)
      c.line(34 - reach * 14, 0 - reach * 9, 45 - reach * 14, -17 - reach * 9, gold)
      c.placed(-2, -68 + tilt + reach * 3, 1, () => {
        c.ellipse(22, -22, 17, 16, ink)
        c.ellipse(22, -22, 14, 14, hair)
        c.path([18, -30, 25, -33, 33, -27], '#b87967', 2)
        c.ellipse(0, -1, 33, 34, ink)
        c.ellipse(0, -2, 31, 31, hair)
        for (const u of [-1, 1]) {
          c.ellipse(u * 28, 9, 6, 9, ink)
          c.ellipse(u * 28, 8, 4, 6, '#cf7855')
          c.ellipse(u * 28, 14, 2, 2, gold)
        }
        const face = [-27, -4, -7, -12, 10, -20, 25, -3, 24, 16, 17, 27, 4, 32, -8, 32, -22, 22, -27, 15]
        c.shape(face, '#dc885f')
        c.shape([-26, -4, -7, -11, 10, -20, 22, -3, 21, 13, 12, 24, -6, 26, -20, 20, -25, 13], '#ffca88')
        c.path([-24, -1, -13, -4, 4, -15, -2, -6, 10, -14, 16, -7, 25, 0], hair, 5)
        c.path([-22, -3, -14, -6, 0, -16], '#b26551', 2)
        c.line(-22, 17, -18, 20, '#ce6957', 2)
        c.line(19, 18, 14, 20, '#ce6957', 2)
        c.path([-24, 0, -29, -5, -29, -12], hair, 4)
        c.path([22, -3, 25, 2, 27, 10], hair, 3)
        c.path([-17, -1, -9, -2, -6, -1], oak, 2)
        c.path([6, -1, 11, -2, 17, 0], oak, 2)
        c.line(-27, 5, 26, 5, ink, 2)
        for (const u of [-13, 12]) {
          c.ellipse(u, 10, 11, 9, ink)
          c.ellipse(u, 10, 9, 7, '#ffe4b5')
          c.ellipse(u, 10, 7, 5, '#ffeaba')
          c.rect(u - 3, blink ? 10 : 6, blink ? 7 : 5, blink ? 2 : 8, ink)
          if (!blink) c.rect(u - 3, 6, 2, 3, '#fffbea')
          c.line(u + 3, 10, u + 6, 6, '#fff8e3', 2)
          c.rect(u - 4, 19, 7, 2, '#e18062')
        }
        c.rect(-3, 14, 3, 2, '#b76349')
        c.path([-5, 22, -3, 23, 2, 23, 4, 21], plum, 2)
        if (talk) c.rect(-4, 22, 7, 4, plum)
        c.shape([-30, -16, -34, -31, -19, -41, 16, -40, 34, -31, 29, -16], ink)
        c.shape([-29, -19, -31, -30, -18, -38, 16, -37, 30, -30, 27, -17], mid)
        c.path([-28, -30, -17, -36, 15, -35], lit, 2)
        c.shape([-28, -22, -6, -27, 26, -22, 32, -18, 13, -12, -26, -12, -35, -15], ink)
        c.shape([-29, -19, -8, -24, 23, -21, 27, -18, 10, -16, -28, -15], dark)
        c.path([-27, -22, -6, -26, 23, -22], gold, 2)
        c.path([-14, -29, -9, -29, -5, -26, -1, -29, 5, -29], rice, 2)
        c.line(-12, -27, -9, -27, rice)
        c.rect(-7, -32, 5, 3, gold)
        c.line(12, -30, 18, -32, '#f8cf8447', 2)
        c.line(-26, -17, -10, -19, '#fff3ac66')
      })
    })
  }
  function neighbor(
    c: Pixels,
    x: number,
    y: number,
    k: number,
    coat: string,
    cap: string,
    scarf: string,
    blink: boolean
  ) {
    sprite(c, x, y, k, (c) => {
      c.shape([-29, 0, -28, -27, -19, -43, 13, -50, 27, -38, 34, -19, 35, 0], ink)
      c.shape([-26, 0, -25, -26, -18, -40, 12, -46, 24, -38, 31, -18, 32, 0], coat)
      c.path([-16, -28, -19, -21, -19, -3], ink, 2)
      c.path([-23, -8, -17, -24, -7, -22], '#bfc8c940', 4)
      c.path([17, -26, 25, -13, 41, -15], ink, 13)
      c.path([17, -26, 25, -13, 41, -15], coat, 9)
      c.ellipse(40, -17, 6, 6, ink)
      c.ellipse(40, -17, 4, 4, '#eaad75')
      panel(c, 41, -32, 10, 14, rice)
      c.rect(43, -29, 6, 1, rust)
      c.rect(43, -26, 4, 1, brass)
      c.ellipse(0, -56, 24, 24, ink)
      c.ellipse(2, -55, 20, 20, '#dd966b')
      c.ellipse(5, -55, 17, 17, '#ffc486')
      c.ellipse(-9, -58, 12, 17, plum)
      c.ellipse(-1, -50, 5, 6, '#d08f6e')
      c.rect(14, blink ? -51 : -55, 3, blink ? 1 : 6, ink)
      c.rect(20, -49, 6, 4, '#d7805a')
      c.ellipse(-4, -74, 24, 15, ink)
      c.ellipse(-4, -73, 22, 13, cap)
      for (let i = -2; i <= 2; i++) c.line(-6 + i * 5, -84, -6 + i * 8, -68, '#ffdeb046', 2)
      panel(c, -27, -72, 52, 11, cap, '#fecc83', plum)
      for (let i = -23; i <= 21; i += 5) c.rect(i, -70, 1, 6, '#43132863')
      c.path([-19, -45, -1, -37, 18, -39, 24, -34], ink, 15)
      c.path([-19, -45, -1, -37, 18, -39, 24, -34], scarf, 11)
      c.path([-21, -48, 4, -39, 18, -42], '#ffdc985e', 3)
      c.rect(-22, -39, 9, 27, scarf)
      for (let i = 0; i < 2; i++) c.rect(-22, -20 + i * 4, 9, 2, gold)
    })
  }
  function people(c: Pixels, g: Desk, t: number, e: number) {
    const { s, d, w, small, waiting, scale } = g
    c.ctx.clearRect(0, 0, c.w, c.h)
    if (g.snow) {
      for (let i = 0; i < (g.storm ? 48 : 21); i++) {
        const a = (i * 103 + t * 0.017) % (w * (small ? 0.82 : 0.226)),
          b = ((i * 47 + t * 0.021) % Math.max(1, d - 61)) + 27
        if (!small && b > 71) c.rect(a, b, 1 + (i % 2), 1, '#fff8eac6')
        if (small && a > w * 0.53 && b > 66) c.rect(a, b, 1, 1, '#fff8eac6')
      }
    }
    if (!small) {
      const stride = e < 520 && g.depart ? Math.floor(30 * (1 - e / 520)) : 0
      if (waiting > 1)
        neighbor(c, w * 0.058 - stride, d - 10, scale * 0.62, '#4d687f', '#41766c', '#dbab50', t % 4120 < 140)
      if (waiting > 0)
        neighbor(
          c,
          w * 0.143 - stride,
          d - 10,
          scale * (g.active ? 0.66 : 0.86),
          '#625567',
          '#c25e2b',
          '#2e8081',
          !!t && t % 2740 < 100
        )
      if (waiting > 2)
        neighbor(c, -3 - stride, d, scale * (g.active ? 0.71 : 0.9), '#334355', '#486594', '#a94838', false)
      if (!waiting) {
        for (let j = 0; j < 7; j++) {
          const a = w * 0.14 + Math.cos(j * 1.1) * 20,
            b = d - 32 - j * 6
          c.line(w * 0.144, d - 24, a, b, '#476149', 2)
          c.shape([a, b, a - 9, b - 9, a - 2, b - 7, a, b, a + 4, b - 10, a + 8, b - 11, a + 5, b - 3], '#57815f')
          c.ellipse(a, b - 3, 3, 3, '#e47e37')
        }
        panel(c, w * 0.144 - 12, d - 28, 24, 16, brass)
      }
    }
    if (!small) {
      if (s.loc === 0 && !waiting) {
        for (let j = 0; j < 6; j++) {
          const a = w * 0.025 + j * 8,
            y = d - 63 + (j % 3) * 2
          c.line(a, y - 15, a, y - 2, plum, 2)
          panel(c, a - 3, y, 6, 10, j === 5 ? rice : slate, '#ae9567', '#392835')
          if (j === 5) c.rect(a - 1, y + 3, 2, 3, rust)
        }
      }
      if (s.loc === 17) {
        c.shape([w * 0.188, 74, w * 0.192, 74, w * 0.209, 68, w * 0.209, 88, w * 0.192, 81, w * 0.188, 81], slate)
        c.line(w * 0.19, 73, w * 0.207, 86, rust, 2)
      }
    }
    if (!g.shut) clerk(c, g, t, e)
    else {
      const x = w * (small ? 0.53 : 0.528),
        u = w * (small ? 0.334 : 0.17)
      panel(c, x, 28, u, d - 38, slate, '#ccc491', ink)
      for (let y = 31; y < d - 16; y += 7) panel(c, x + 1, y, u - 2, 6, '#455563', '#818990', ink)
      c.rect(x + 4, d - 19, u - 8, 4, brass)
      c.rect(x + u * 0.4, d - 21, u * 0.2, 3, ink)
    }
    if (!small) {
      const x = w * 0.716,
        y = d - 15
      for (let i = 0; i < 4; i++)
        panel(c, x - 19 + (i % 2) * 4, y - i * 5 - 4, 37, 5, [jade, '#e5bc7d', '#612833', '#a36849'][i])
      panel(c, x - 8, y - 40, 17, 20, '#d6dbc7', rice, '#8aa29c')
      c.ellipse(x + 1, y - 40, 8, 2, ink)
      c.ellipse(x + 1, y - 40, 6, 1, oak)
      c.rect(x - 4, y - 34, 8, 2, rust)
      c.rect(x - 4, y - 29, 8, 2, rust)
      for (let i = 0; i < 14; i++)
        c.rect(x - 3 + Math.sin(i * 0.54 + t * 0.004) * 2, y - 43 - i, 3, 1, '#fffff247')
    }
  }
  function paper(c: Pixels, x: number, y: number, w: number, h: number, fill = rice, fold = false) {
    shadow(c, x, y, w, h)
    panel(c, x, y, w, h, fill, '#fff5cf', '#bb8760', plum)
    c.patch(x + 2, y + 2, w - 6, h - 5, ['#94391519', '#fffce954', '#552d2012'], (w * h) / 38, 2)
    if (fold) {
      c.shape([x + w - 15, y + h, x + w, y + h - 15, x + w, y + h], oak)
      c.shape([x + w - 14, y + h - 1, x + w - 2, y + h - 13, x + w - 12, y + h - 10], '#b67852')
      c.shape([x + w - 13, y + h - 1, x + w - 1, y + h - 13, x + w - 13, y + h - 13], '#fff7cc')
    }
  }
  function seal(c: Pixels, x: number, y: number, k: number, full: boolean) {
    c.placed(x, y, k, () => {
      if (full) {
        c.ellipse(0, 0, 16, 16, '#b42529')
        c.ellipse(0, 0, 14, 14, '#f3cc92')
        c.ellipse(0, 0, 13, 13, '#ba302c')
        c.ellipse(0, 0, 12, 12, '#ffdda5')
        c.path([-9, 2, -3, 8, 9, -6], rust, 3)
        c.patch(-11, -11, 22, 22, ['#ffebad66', '#971e1c77'], 75)
      } else {
        for (let n = 0; n < 36; n++)
          if (n % 3 !== 2) c.rect(16 * Math.sin(n * 0.17453), 16 * Math.cos(n * 0.17453), 2, 2, rust)
        c.line(-11, 0, 11, 0, '#ac382f9e')
        c.line(0, -10, 0, 10, '#ac382f9e')
        c.ellipse(0, 0, 3, 3, red)
      }
    })
  }
  function tool(c: Pixels, x: number, y: number, k: number, held: boolean) {
    c.placed(x, y, k, () => {
      c.ellipse(0, 8, 24, 7, '#1911238d')
      panel(c, -21, -4, 42, 9, plum, '#dec692', ink)
      c.rect(-19, 2, 38, 2, red)
      panel(c, -18, -11, 36, 9, '#c17139', '#ffce77', oak)
      c.rect(-15, -7, 29, 2, gold)
      panel(c, -9, -17, 18, 6, brass)
      c.rect(-5, -28, 11, 12, ink)
      c.rect(-3, -26, 6, 11, '#80352a')
      for (const [a, b, u, v, f] of [
        [0, -31, 13, 13, ink],
        [0, -32, 11, 11, plum],
        [-1, -34, 10, 8, rust],
        [-4, -36, 6, 4, '#e66d39'],
        [-6, -37, 3, 2, '#ffc374'],
      ] as const)
        c.ellipse(a, b, u, v, f)
      if (held) c.halo(-4, -34, 23, '#ffbf4a73')
    })
  }
  function emblem(c: Pixels, x: number, y: number, k: number, type: string | undefined, color: string) {
    c.placed(x, y, k, () => {
      if (type === 'gloves') {
        c.shape(
          [-7, -5, -7, -9, -5, -11, 4, -11, 7, -8, 7, 4, 4, 8, 4, 11, -5, 11, -5, 7, -11, -1, -11, -5],
          color
        )
        for (let i = 0; i < 3; i++) c.line(-4 + i * 4, -10, -4 + i * 4, -4, rice)
        c.line(-4, 7, 3, 7, rice)
      } else if (type === 'tool') {
        for (const [x, y] of [
          [-7, 7],
          [7, -7],
        ]) {
          c.ellipse(x, y, 5, 5, color)
          c.ellipse(x, y, 2, 2, rice)
        }
        c.line(-4, 4, 5, -5, color, 5)
      } else if (type === 'experience' || type === 'badge') {
        c.rect(-10, -8, 21, 17, color)
        c.rect(-2, -11, 5, 5, color)
        c.ellipse(-4, -2, 3, 3, rice)
        c.ellipse(-4, 4, 4, 2, rice)
        for (let i = 0; i < 3; i++) c.rect(2, -2 + i * 3, 6, 1, rice)
      } else if (type === 'jacket') {
        c.shape(
          [-5, -10, 4, -10, 11, -6, 13, 4, 9, 6, 6, 0, 7, 10, -8, 10, -7, 0, -10, 6, -14, 4, -11, -6],
          color
        )
        c.line(0, -8, 0, 9, rice, 2)
      } else {
        for (let i = 0; i < 8; i++) c.rect(Math.cos(i * 0.785) * 9 - 2, Math.sin(i * 0.785) * 9 - 2, 5, 5, color)
        c.ellipse(0, 0, 10, 10, color)
        c.ellipse(0, 0, 5, 5, rice)
        c.ellipse(0, 0, 3, 3, color)
      }
    })
  }
  function tag(c: Pixels, g: Desk, o: Offer, x: number, y: number, b: number, h: number, i: number) {
    const { p, print, hit, small } = g
    const id = 'book-' + o.zone,
      on = p?.key === id
    const color = [jade, '#8b3430', '#335477'][i]
    const u = x + b / 2
    const top = y + (on ? -5 : (i % 2) * 3)
    shadow(c, x, top, b, h)
    c.rect(x + 2, top + 4, b, h, '#b87348')
    c.rect(x + 1, top + 3, b, h, rice)
    paper(c, x, top, b, h, on ? '#ffecbd' : ['#f3ddb1', '#f2c793', '#cdddd2'][i], true)
    c.rect(x + 3, top + 2, b - 6, h * 0.24, color)
    c.patch(x + 4, top + 3, b - 9, h * 0.23, ['#edcd8533', '#ffedac33'], b * 0.4, 2)
    c.ellipse(u, top + 6, 5, 5, gold)
    c.ellipse(u, top + 6, 3, 3, ink)
    c.path([u - 3, top + 6, u - 4, y - 7, u + 3, y - 9, u + 3, top + 6], ink, 3)
    c.path([u - 4, top + 6, u - 4, y - 8, u + 3, y - 9, u + 3, top + 4], '#c3c1b5', 1)
    c.ellipse(u, y - 10, 4, 4, ink)
    c.ellipse(u, y - 11, 3, 3, '#c7ac7a')
    c.rect(x + 4, top + h * 0.76, b - 9, 1, '#8844289c')
    c.line(x + 4, top + h * 0.76, x + b - 7, top + h * 0.76, '#e3b575', 1, 2)
    const title = o.j.name
    print(x + 2, top + 10, b - 4, h * 0.26 - 10, [deps.W.zones[o.zone][0]], 'ivory')
    if (on) {
      print(
        x + 3,
        top + h * 0.29,
        b - 6,
        h * 0.43,
        [title, o.j.start + '–' + o.j.finish + ' 时', '扣 ¥' + o.fee],
        'black'
      )
      print(x + 5, top + h * 0.77, b - 11, h * 0.21, ['翻回 ↶'], 'price')
    } else {
      emblem(c, u, top + h * 0.43, Math.min(1.65, h * 0.011), o.j.need, color)
      print(x + 4, top + h * 0.58, b - 8, h * 0.15, [title], 'black')
      print(x + 2, top + h * 0.77, b - 6, h * 0.2, ['约 ¥' + o.net], 'price')
    }
    hit(on ? 'post:back' : 'post:pick:' + id, x - 1, top - 2, b + 2, h + 3, (on ? '放回' : '翻工牌') + title, {
      drag: on ? 'slip' : 'turn',
      on,
    })
    if (on && !small) c.line(x + b - 16, top + h - 16, x + b - 7, top + h - 16, rust, 1)
  }
  function letter(c: Pixels, g: Desk, x: number, y: number, w: number, h: number) {
    const { s, p, hit, print, small } = g
    const on = p?.key === 'mail'
    const due = s.access?.addressUntil ?? 14
    y -= on ? 6 : 0
    paper(c, x, y, w, h, on ? '#ffecbb' : '#efcf99', true)
    for (let i = 1; i < w - 9; i += 14) {
      c.shape([x + i, y + 1, x + i + 6, y + 1, x + i + 3, y + 5, x + i - 1, y + 5], rust)
      c.shape([x + i + 7, y + 1, x + i + 13, y + 1, x + i + 10, y + 5, x + i + 6, y + 5], slate)
    }
    for (let i = 0; i < 6; i++) {
      c.rect(x + 8 + 7 * i, y + 9, 6, 7, rust)
      c.rect(x + 9 + 7 * i, y + 10, 4, 5, rice)
    }
    const n = Math.min(w * 0.15, h * 0.36)
    c.rect(x + w - n - 9, y + 7, n + 3, n + 2, '#faf2ce')
    c.rect(x + w - n - 8, y + 8, n, n, jade)
    c.shape([x + w - n - 8, y + n + 6, x + w - n * 0.5 - 8, y + 9, x + w - 8, y + n + 6], mist)
    for (let i = 0; i < 3; i++) c.line(x + w - n - 20, y + 16 + 3 * i, x + w - 6, y + 13 + 3 * i, '#5c343c8c')
    if (!small) {
      c.line(x + 4, y + h - 5, x + 25, y + h - 23, '#9a6a49')
      c.line(x + w - 5, y + h - 5, x + w - 25, y + h - 23, '#9a6a49')
    }
    print(x + 3, y + h * 0.25, w - n - 14, h * 0.39, [on ? '享平 收' : '改收信地址'], 'black')
    c.line(x + 7, y + h * 0.62, x + w - 9, y + h * 0.62, '#b77956')
    print(
      x + 6,
      y + h * 0.67,
      w - 12,
      h * 0.26,
      [deps.Post.short(due) + (due < dayOf(s) ? ' 已退回' : ' 到期')],
      'red'
    )
    hit(on ? 'post:back' : 'post:pick:mail', x, y, w, h, (on ? '放回' : '拆看') + '转信封', {
      drag: on ? 'slip' : 'turn',
      on,
    })
  }
  function ledger(c: Pixels, g: Desk, x: number, y: number, w: number, h: number) {
    const { s, p, hit, print } = g
    const list = deps.Post.reports(s)
    const chosen = p?.key.startsWith('audit-')
    const z = chosen ? required(g.q).z : list[0]
    if (chosen) y -= 4
    shadow(c, x, y, w, h)
    panel(c, x, y, w, h, '#83312b', '#c08954', plum)
    panel(c, x + 5, y + 3, w - 8, h - 8, '#dbaf6d', rice, oak)
    panel(c, x, y - 1, w, h - 10, '#8c3b2e', '#d47747', '#551c28')
    c.patch(x + 1, y, w - 6, h - 12, ['#ffd39819', '#2011242a'], w * h * 0.04, 3)
    c.rect(x + 6, y, 2, h - 10, brass)
    c.rect(x + 12, y, 1, h - 10, plum)
    if (list.length) {
      c.rect(x + w - 13, y - 6, 8, h + 8, red)
      c.rect(x + w - 12, y - 6, 2, h + 8, '#ee8a54')
    }
    const lines = list.length
      ? ['复核 ' + deps.W.zones[z][0], deps.Post.short(required(s.reports)[z].day) + ' 退件']
      : ['退件簿 · 空']
    print(x + 15, y + 1, w - 27, h - 12, lines, 'ivory')
    hit(
      list.length ? (chosen ? 'post:back' : 'post:pick:audit-' + z) : 'postview:empty',
      x,
      y - 2,
      w,
      h + 1,
      '退件簿',
      { drag: chosen ? 'slip' : 'turn', on: chosen }
    )
  }
  function punch(c: Pixels, g: Desk, x: number, y: number, b: number, h: number) {
    const { q, hit, print, s } = g
    const active = !!q && !deps.Post.reason(s, required(g.p).key)
    shadow(c, x, y, b, h)
    panel(c, x, y, b, h, '#294a53', '#9bbfb1', '#152838')
    panel(c, x + 4, y + 3, b - 8, h - 12, '#477576', '#b5cdb3', '#183845')
    c.patch(x + 5, y + 6, b - 14, h - 17, ['#cfe5ba13', '#0c223333'], b * h * 0.04, 3)
    panel(c, x + b * 0.11, y + h * 0.4, b * 0.78, h * 0.32, ink, '#102439', '#91b6a6')
    c.rect(x + b * 0.15, y + h * 0.45, b * 0.68, 3, active ? '#ffcb59' : '#081124')
    c.halo(x + b * 0.5, y + h * 0.48, b * 0.32, active ? '#ffcd6a48' : '#10112104')
    for (const u of [x + 6, x + b - 9]) rivet(c, u, y + 6)
    if (active) {
      paper(c, x + b * 0.21, y + h * 0.52, b * 0.58, h * 0.44)
      print(x + b * 0.22, y + h * 0.53, b * 0.56, h * 0.42, ['取号 ↓'], 'red')
    } else {
      for (let i = 0; i < 5; i++) c.rect(x + b * 0.31 + i * 6, y + h * 0.75, 3, h * 0.1, ink)
    }
    print(
      x + 8,
      y + 3,
      b - 16,
      h * 0.35,
      [q ? (active ? q.minutes + q.lunch + ' 分钟' : '未受理') : '取号机'],
      'ivory'
    )
    hit(active ? 'post:queue' : 'postview:slit', x, y, b, h + 4, '递联取号', { drop: 'slot' })
  }
  function hall(c: Pixels, g: Desk) {
    const { s, w, bottom, d, small, print, hit } = g
    const x = small ? 7 : w * 0.034,
      y = d + 14
    const b = small ? w - 14 : w * 0.565
    const h = small ? (bottom - y) * 0.51 : bottom - y - 6
    const tickets = g.offers
    shadow(c, x, y, b, h)
    panel(c, x, y, b, h, '#324752', '#af9473', '#18233b')
    panel(c, x + 4, y + 5, b - 8, h - 9, '#62544c', '#583422', '#a27850')
    c.patch(x + 6, y + 7, b - 12, h - 13, ['#c8966728', '#21172b4d'], b * h * 0.065, 4)
    panel(c, x + 2, y + 4, b - 4, 9, '#9c6037', '#f4b46d', '#432736')
    for (const u of [x + 6, x + b - 9]) rivet(c, u, y + 8)
    if (tickets.length) {
      const col = (b - 14) / 3
      tickets.forEach((o, i) => tag(c, g, o, x + 10 + col * i, y + 20, col - 6, h - 29, i))
      if (tickets.length < 3) print(x + 13 + col * tickets.length, y + 18, col - 16, h - 25, ['已领完'], 'ivory')
    } else {
      const ticket = deps.Post.ticket(s)
      const t = ticket && deps.Trades.all[ticket.zone]
      const lines =
        ticket && t
          ? [
              '派工联　' + t.name,
              deps.Post.date(ticket.day) + '　' + t.start + '–' + t.finish + ' 时',
              deps.W.zones[ticket.zone][0] + '　扣 ¥' + ticket.fee,
            ]
          : !deps.Post.open(s)
            ? ['受理时间　' + deps.Post.hours(s.loc), '轮休　12:00–12:20']
            : ['明日工牌', '本批已收簿']
      paper(c, x + 14, y + 19, b - 28, h - 31, '#f2dba9', true)
      print(x + 23, y + 25, b - 46, h - 45, lines, 'black')
      if (ticket)
        hit(g.p ? 'postview:ticket' : 'nav:trade:' + ticket.zone, x + 13, y + 21, b - 26, h - 34, '查报到地点')
    }
    if (small) {
      const a = y + h + 12,
        l = bottom - a
      letter(c, g, x + 4, a, b * 0.585, l * 0.5)
      ledger(c, g, x + 7, a + l * 0.565, b * 0.57, l * 0.425)
      punch(c, g, x + b * 0.64, a + l * 0.13, b * 0.348, l * 0.67)
    } else {
      letter(c, g, w * 0.628, y + 4, w * 0.274, h * 0.534)
      ledger(c, g, w * 0.665, y + h * 0.609, w * 0.277, h * 0.4)
      punch(c, g, w * 0.795, d - 67, w * 0.151, 67)
      panel(c, w * 0.942, y + 17, 6, h * 0.49, brass)
      c.rect(w * 0.943, y + 15, 5, 6, red)
      c.shape(
        [w * 0.942, y + 16 + h * 0.49, w * 0.942 + 6, y + 16 + h * 0.49, w * 0.942 + 3, y + 26 + h * 0.49],
        rice
      )
      c.rect(w * 0.942 + 2, y + 24 + h * 0.49, 2, 4, ink)
    }
  }
  function dates(c: Pixels, g: Bench, x: number, y: number, b: number, h: number) {
    const { print, p, q, hit } = g
    panel(c, x, y, b, h, '#26384b', '#98a896', '#142033')
    const u = (b - 16) / 5
    deps.Post.wheel(q).forEach((day, i) => {
      const v = x + 8 + u * i,
        on = p.day === i
      panel(c, v, y + 4, u - 2, h - 8, on ? gold : '#c09b69', on ? rice : '#dbba82', '#714731')
      c.rect(v + 2, y + 5, u - 7, h - 13, on ? '#ffdf8d' : '#f8dfab')
      c.rect(v + 2, y + h - 10, u - 7, 1, on ? rust : '#af8659')
      for (let n = 0; n < 4; n++) c.rect(v + u * 0.5 - 8 + n * 4, y + 5, 2, 3, oak)
      print(v + 2, y + 8, u - 7, h - 18, [deps.Post.short(day)], on ? 'red' : 'black')
      hit('post:wheel:' + i, v - 1, y, u, h, '调日期轮 ' + deps.Post.date(day), { drag: 'wheel', on })
    })
    if (p.day >= 0) {
      const mid = x + 7 + u * (p.day + 0.5)
      c.shape([mid - 7, y - 3, mid + 7, y - 3, mid, y + 5], red)
    }
    for (const a of [x + 4, x + b - 6]) rivet(c, a, y + h * 0.5)
  }
  function copy(c: Pixels, g: Bench, x: number, y: number, b: number, h: number) {
    const { q, p, s, print, hit, small } = g
    const mid = x + b / 2
    const slipW = b * 0.393
    const right = mid + b * 0.067
    paper(c, x, y, b, h, '#f5e0b0')
    c.rect(x + 4, y + 4, b * 0.49, 3, jade)
    c.line(mid, y + 1, mid, y + h - 2, '#75452c', 1, 3)
    c.line(x + 6, y + h * 0.33, mid - 8, y + h * 0.33, '#ad784d')
    c.line(x + 6, y + h * 0.77, mid - 8, y + h * 0.77, '#ad784d')
    const audit = q.kind === 'audit',
      mail = q.kind === 'mail'
    const code = audit ? '退件原单' : mail ? '邮局收信' : '派班底联'
    const left = mail
      ? [deps.Post.name(s.loc), deps.Post.box(s, s.loc) + ' 箱']
      : audit
        ? [deps.W.zones[q.z][0], deps.Post.date(q.stamp)]
        : [deps.W.zones[q.z][0], '№' + q.serial]
    print(x + 5, y + 8, slipW + 7, h * 0.25 - 4, [code + ' · ' + q.number + ' 号'], 'red')
    if (mail && !p.lift) {
      panel(c, x + 6, y + h * 0.38, slipW, h * 0.34, '#dab17a', rice, '#91613a')
      c.shape([x + 6, y + h * 0.39, x + 22, y + h * 0.39, x + 6, y + h * 0.39 + 16], rice)
      print(x + 8, y + h * 0.39, slipW - 3, h * 0.32, [deps.Post.address(s), '↖ 揭旧签'], 'black')
      hit('post:lift', x + 4, y + h * 0.36, slipW + 5, h * 0.39, '揭下旧地址', { drag: 'peel' })
    } else {
      if (mail) {
        c.rect(x + 6, y + h * 0.36, slipW, h * 0.37, p.choice < 0 ? '#cbb38a' : '#edd8a3')
        if (p.choice >= 0) paper(c, x + 6, y + h * 0.36, slipW, h * 0.37, '#fff0be')
        hit('postview:address', x + 4, y + h * 0.32, slipW + 5, h * 0.44, '信封地址栏', { drop: 'address' })
      }
      print(
        x + 7,
        y + h * 0.375,
        slipW - 1,
        h * 0.355,
        mail && p.choice >= 0 ? deps.Post.pieces(s, q)[p.choice] : left,
        'black'
      )
    }
    const day = mail ? '用至' : audit ? '退件日' : '报到日'
    print(x + 4, y + h * 0.78, b * 0.48 - 3, h * 0.2, [day + ' ' + deps.Post.short(q.stamp)], 'red')
    const list = deps.Post.pieces(s, q)
    const cols = audit ? 2 : 1
    const rows = list.length / cols
    const ww = slipW / cols,
      hh = (h - 12) / rows
    panel(c, right - 4, y + 3, slipW + 9, h - 6, audit ? '#664339' : '#305352', '#492334', '#c78c55')
    list.forEach(([district, num], i) => {
      const vx = right + (i % cols) * ww,
        vy = y + 6 + Math.floor(i / cols) * hh
      const on = p.choice === i
      c.rect(vx, vy, ww - 1, hh - 1, on ? '#ffe195' : audit ? '#e3bb87' : mail ? '#fff1c4' : '#e5e1c2')
      c.line(vx + 1, vy + hh - 2, vx + ww - 1, vy + hh - 2, oak, 1, 3)
      if (on) {
        c.rect(vx, vy, ww - 1, 2, rust)
        c.rect(vx, vy + hh - 3, ww - 1, 2, rust)
        c.rect(vx, vy, 2, hh - 1, rust)
        c.rect(vx + ww - 2, vy, 2, hh - 1, rust)
      }
      if (!audit) {
        c.ellipse(vx + 5, vy + hh * 0.5, 2, 2, ink)
        c.ellipse(vx + ww - 6, vy + hh * 0.5, 2, 2, ink)
      }
      const tiny = small && audit
      print(
        vx + (audit ? 2 : 8),
        vy + 1,
        ww - (audit ? 4 : 16),
        hh - 3,
        audit || small ? [tiny ? district.slice(0, 2) : district, num] : [district + '  ' + num],
        on ? 'red' : 'black'
      )
      hit(
        'post:piece:' + i,
        vx,
        vy,
        ww,
        hh,
        (audit ? '套框查底簿 ' : mail ? '贴箱签 ' : '拉联单 ') + district + ' ' + num,
        { drag: mail ? 'label' : 'piece', on }
      )
    })
    for (let i = 0; i < 2; i++)
      panel(c, right - 3, y + (i ? h - 5 : 1), slipW + 7, 4, '#6d7b78', '#cfbc8c', '#423338')
    if (!mail && p.choice >= 0) {
      const off = (Math.floor(p.choice / cols) + 0.5) * hh
      const y1 = y + h * 0.57
      c.path([x + b * 0.422, y1, mid - 8, y1, mid + 7, y + off + 6, right - 1, y + off + 6], '#984335', 2)
    }
    g.sheet = { x, y, w: b, h }
    const [sx, sy] = deps.Post.spot(q)
    const cy = y + (h * sy) / 100
    const k = small ? 0.86 : 1.16
    seal(c, mid, cy, k, false)
    hit(
      g.held ? 'post:stamp:' + sx + ',' + sy : 'postview:ring',
      mid - 18 * k,
      cy - 18 * k,
      36 * k,
      36 * k,
      '骑缝红圈',
      { drop: 'ring' }
    )
  }
  function watermark(c: Pixels, x: number, y: number, k: number) {
    c.placed(x, y, k, () => {
      for (let i = 0; i < 2; i++) {
        const side = i ? -1 : 1
        for (let m = 0; m < 3; m++)
          c.path([side * 7, 0, side * 14, -8 + m * 5, side * (31 - m * 4), -8 + m * 5], '#ae603527', 3)
      }
      c.path([-10, -5, 10, -5, 10, 7, -10, 7, -10, -5, 0, 2, 10, -5], '#aa523335', 2)
    })
  }
  function duplicate(c: Pixels, g: Bench, x: number, y: number, w: number, h: number) {
    const { s, p, q, print, hit, small } = g
    const done = p.stage === 'stub',
      closed = p.stage === 'closed'
    const mid = x + w * 0.5
    const cost = q.cost ? '¥' + q.cost : '派遣扣 ¥' + required(q.offer).fee
    const title = closed
      ? '重排已收号'
      : q.kind === 'book'
        ? '派工联'
        : q.kind === 'mail'
          ? '信箱回执'
          : '复岗回单'
    const place =
      q.kind === 'mail' ? deps.Post.name(s.loc) + ' ' + deps.Post.box(s, s.loc) + ' 箱' : deps.W.zones[q.z][0]
    const extra = q.kind === 'book' ? required(q.offer).j.name : q.kind === 'mail' ? '信件代收 21 天' : '退件复核'
    const foot =
      q.kind === 'book'
        ? required(q.offer).j.start + '–' + required(q.offer).j.finish + ' 时报到'
        : q.kind === 'mail'
          ? '末班投递'
          : '原退件日'
    const a = done ? mid - w * 0.33 : x
    const b = done ? w * 0.66 : w
    paper(c, a + 1, y + 1, b, h, '#c78459', true)
    paper(c, a, y, b, h, '#f3d9a3', true)
    if (!done) {
      c.rect(x + 3, y + 8, w * 0.5 - 4, h - 10, '#59878716')
      c.rect(mid + 2, y + 8, w * 0.5 - 6, h - 10, '#ff863b0e')
    }
    for (let u = a + 5; u < a + b - 11; u += 7) c.rect(u, y + h - 5, 4, 1, '#bc795668')
    for (let i = 0; i < 2; i++) {
      const left = i === 0
      if (done && left) continue
      const u = done ? a : left ? x : mid
      const v = done ? b : w * 0.5
      watermark(c, u + v * 0.5, y + h * 0.54, Math.min(v / 86, h / 51))
      c.rect(u + 4, y + 4, v - 9, 4, left ? jade : rust)
      for (let n = 0; n < 15; n++) c.rect(u + 8 + 2 * n, y + h - 16, 1 + (n % 5 === 1 ? 1 : 0), 8, '#6e382793')
      for (const j of [0.31, 0.73]) c.line(u + 7, y + h * j, u + v - 8, y + h * j, '#945934')
      print(u + 7, y + 9, v - 14, h * 0.26 - 8, [left ? '柜台存根' : title + '　' + q.number + ' 号'], 'red')
      print(
        u + 9,
        y + h * 0.33,
        v - 18,
        h * 0.38,
        left ? [deps.Post.name(s.loc), extra, cost] : [place, deps.Post.date(q.stamp), foot],
        'black'
      )
      print(
        u + 7,
        y + h * 0.77,
        v - 14,
        h * 0.19,
        [left ? '享 平' : done ? '已签收　' + clockAt(s.t) : closed ? '作废' : '本人留存'],
        'red'
      )
    }
    if (!closed)
      c.clip([a, y, a + b, y, a + b, y + h, a, y + h], () => {
        seal(c, done ? a : mid, y + (h * deps.Post.spot(q)[1]) / 100, small ? 1.07 : 1.6, true)
      })
    if (done) for (let v = y + 4; v < y + h - 4; v += 6) c.rect(a - 1, v, 2, 3, '#22473d')
    if (closed) c.line(x + 16, y + 21, x + w - 16, y + h - 21, '#b82c2477', 4)
    if (!done && !closed) {
      c.line(mid, y, mid, y + h, plum, 1, 3)
      c.shape([mid - 12, y + 1, mid + 12, y + 1, mid, y + 16], rust)
      c.shape([mid - 5, y + 3, mid + 5, y + 3, mid, y + 10], rice)
      g.seam = { x: mid, y, h }
      const grip = small ? 23 : 26
      for (let i = 0; i < 2; i++)
        c.path([mid - 6, y + 18 + i * 6, mid, y + 21 + i * 6, mid + 6, y + 18 + i * 6], rust, 2)
      hit('post:tear', mid - grip, y - 6, grip * 2, 52, '沿虚线撕下并签收' + cost, { drag: 'tear' })
    } else hit('post:back', a, y, b, h, done ? '收好回执' : '收起废联', { drag: 'keep' })
  }
  function bench(c: Pixels, g: Bench) {
    const { s, w, d, bottom, small, p, q, print, hit } = g
    const x = small ? 6 : w * 0.044,
      y = d + 9,
      b = small ? w - 12 : w * 0.724,
      h = bottom - y
    const rail = small ? 53 : 42
    const toolH = small ? Math.min(h * 0.257, 94) : 0
    const working = p.stage === 'bench'
    const handX = small ? w * 0.84 : w * 0.874
    const handY = small ? bottom - toolH * 0.35 : d + h * 0.63
    const k = small ? 1.14 : 1.38
    const body = h - toolH
    panel(c, x, y, b, body, '#21534e', '#c7a266', '#142f39')
    c.patch(x + 2, y + 2, b - 5, body - 5, ['#acd6a117', '#061c351c'], (b * body) / 19)
    for (let u = x + 12; u < x + b - 6; u += 14) c.line(u, y + 4, u, y + body - 4, '#efddae16')
    for (let v = y + 14; v < y + body - 6; v += 14) c.line(x + 4, v, x + b - 5, v, '#efddae16')
    const px = x + (small ? 6 : 17),
      py = y + 8,
      pb = b - 2 * (px - x)
    if (working) {
      copy(c, g, px, py, pb, body - rail - 21)
      dates(c, g, px, py + body - rail - 15, pb, rail)
    } else duplicate(c, g, px, py, pb, body - 18)
    if (working) {
      panel(c, handX - 34, handY - 3, 68, 22, '#582439', '#b9926b', ink)
      panel(c, handX - 29, handY - 1, 58, 11, '#ab282d', '#612238', '#ef7851')
      if (!g.held) tool(c, handX, handY, k, false)
      else tool(c, handX, handY - 6, k, true)
      hit('postview:stamp', handX - 34, handY - k * 46, 68, k * 46 + 23, '取章，盖在骑缝红圈', {
        drag: 'stamp',
        on: g.held,
      })
    } else {
      const a = small ? handX : w * 0.875,
        u = small ? handY - 12 : d + h * 0.54
      const b = small ? 65 : w * 0.134
      panel(c, a - b * 0.5, u - 26, b, 62, plum, '#bc6b3a', ink)
      panel(c, a - b * 0.5 + 3, u - 23, b - 6, 30, '#d99e67', rice, oak)
      panel(c, a - b * 0.5 + 1, u - 9, b - 3, 40, '#823d31', '#efb16d', plum)
      c.line(a - b * 0.5 + 3, u + 27, a + b * 0.5 - 4, u + 27, '#e8b465', 1, 2)
      c.line(a - b * 0.5 + 3, u - 6, a + b * 0.5 - 4, u - 6, '#c48457', 1, 2)
      c.rect(a - 8, u - 22, 16, 15, oak)
      c.rect(a - 7, u - 20, 14, 7, brass)
      rivet(c, a, u - 16)
      print(a - b * 0.5, u - 7, b, 31, [p.stage === 'signed' ? '随身夹' : '收好'], 'ivory')
      hit(p.stage === 'signed' ? 'postview:seam' : 'post:back', a - b * 0.5, u - 26, b, 62, '随身包', {
        drop: 'pocket',
      })
    }
    const r = small ? 8 : w * 0.8,
      t = small ? bottom - toolH + 6 : d + 12,
      bw = small ? w * 0.665 : w * 0.152,
      bh = small ? toolH - 14 : h * 0.29
    paper(c, r, t, bw, bh, '#efd283', true)
    const ticket = q.kind === 'mail' ? deps.Post.box(s, s.loc) + ' 箱' : q.kind === 'audit' ? '复核' : '派班'
    const lines = [
      q.number + ' 号  ' + ticket,
      p.stage === 'stub' ? '办妥 ' + clockAt(s.t) : '取号 ' + clockAt(p.at),
    ]
    print(r + 2, t + 2, bw - 5, bh - 5, lines, 'red')
    if (!small && working) print(handX - 48, handY + 23, 96, 24, ['骑缝章'], 'ivory')
  }
  function effects(c: Pixels, g: Desk, drag: Grab | null | undefined, e: number) {
    c.ctx.clearRect(0, 0, g.w, g.h)
    if (g.action === 'stamp' && e < 320 && g.seam) {
      const u = g.seam
      tool(c, u.x, u.y + (u.h * deps.Post.spot(required(g.q))[1]) / 100 - 27 * Math.abs(1 - e / 148), 1.25, false)
    }
    if (!drag?.moving) return
    const { x, y, target: t } = drag
    if (t.drag === 'stamp') {
      seal(c, x, y, 0.7, false)
      tool(c, x, y - 10, 1, true)
    } else if (t.drag === 'tear') {
      const u = required(g.seam),
        yy = Math.max(u.y, Math.min(u.y + u.h, y))
      c.shape([u.x, u.y, u.x + 16, u.y, u.x, yy], '#183533')
      c.line(u.x + 16, u.y, u.x, yy, rice, 2, 2)
      c.line(u.x, yy, u.x + 20, yy - 9, red, 2)
    } else if (t.drag === 'peel') {
      c.shape([t.x, t.y, t.x + t.w, t.y, x, y], rice)
      c.line(t.x + t.w, t.y, x, y, brass)
    } else if (['slip', 'label', 'keep'].includes(t.drag ?? '')) {
      paper(c, x - 38, y - 24, 77, 36, rice, true)
      c.rect(x - 33, y - 21, 63, 4, jade)
      for (let i = 0; i < 3; i++) c.rect(x - 33, y - 11 + i * 6, 46 - i * 3, 2, oak)
      c.ellipse(x + 22, y - 3, 6, 6, rust)
    } else if (t.drag === 'wheel' || t.drag === 'piece') {
      c.rect(x - 15, y - 5, 30, 8, '#e39023b8')
      c.rect(x - 13, y - 4, 26, 1, rice)
    }
  }
  return Object.freeze({ palettes, scene, hall, people, bench, effects })
}
export type PostArtApi = ReturnType<typeof createPostArt>

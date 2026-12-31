import * as time from './calendar.ts'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import type { HavenApi, HavenShift } from './haven'
import type { LocalHeatState } from './local-heat'
import type { FrostState } from './frost'
import { reachableFlask } from './luggage.ts'
export type State = Parameters<HavenApi['signal']>[0] & {
  frost?: FrostState
  localHeat?: LocalHeatState
  packUntil?: number
}
export type Point = { x: number; y: number }
type Dial = { values: readonly number[]; value: number; dial: string; format: (n: number) => string }
export type Options = { accept?: Record<string, string>; drag?: string } & (Dial | { values?: never })
export type Target = Point & Options & { id: string; key: string; label: string; b: number; d: number }
export type Drag = Point & {
  id: number
  start: Point
  t: Target
  node: HTMLElement
  moved: boolean
  value?: number
}
export type Frame = {
  s: State
  p: HavenShift
  w: number
  h: number
  small: boolean
  safe: number
  end: number
  targets: Target[]
  held: string
  action: string
  calm: boolean
  steam: [number, number][]
  twitch: (Point & { k: number; staff: boolean })[]
  glass: number[][]
  flutter: number[][]
  knit?: Point & { k: number }
  hint: string
  write: (x: number, y: number, b: number, d: number, text: string | string[], cl?: string) => void
  hit: (id: string, x: number, y: number, b: number, d: number, go: string, label: string, opt?: Options) => void
}
type Dependencies = {
  Haven: HavenApi
  W: { daylight(s: State): boolean; zones: readonly (readonly [string, ...unknown[]])[] }
  Winter: {
    status(s: State): {
      room: boolean
      open: boolean
      name: string
      night: number
      price: number
      transfer: boolean
      reason: string
    }
    emergency(s: State): { open: boolean; zone: number; price: number }
    utility(s: State): { cold: number; tap: string; water: number }
    districts: readonly number[]
    title(z: number): string
  }
  AtlasArt: { places: readonly (readonly number[])[]; river(x: number): number; coast(y: number): number }
  LocalHeat: { effect(s: State): { until: number }; options(s: State): { notice: string } }
  Repose: { drive(s: State): { feel: string } }
  Frost: { summary(s: State): string }
}
export function createHavenArt(deps: Dependencies) {
  const ink = '#11172a',
    slate = '#25344a',
    dusk = '#392232',
    dark = '#45293a',
    oak = '#7c3f35',
    tan = '#c37041',
    brass = '#f7a743',
    gold = '#ffda83',
    cream = '#ffefbf',
    white = '#fff9df',
    ice = '#b3d7e1',
    aqua = '#74b4b9',
    deep = '#144355',
    jade = '#23616a',
    teal = '#388d89',
    red = '#a4362e',
    rust = '#dd5931',
    pale = '#f4d8a5'
  function board(c: Pixels, x: number, y: number, b: number, d: number, face = jade) {
    const { rect: r, patch } = c
    r(x - 2, y - 2, b + 5, d + 7, ink)
    r(x - 1, y - 1, b + 2, d + 3, oak)
    r(x, y, b, d, face)
    r(x, y, b, 1, '#ffebae90')
    r(x, y, 2, d, '#ffebae45')
    r(x + b - 2, y, 2, d, '#280f2e62')
    r(x, y + d - 2, b, 2, '#280f2e65')
    patch(x + 2, y + 2, b - 4, d - 4, ['#ffd5aa22', '#07182f35', '#ffd4a417'], (b * d) / 28, 3)
    for (const a of [x + 3, x + b - 5])
      for (const z of [y + 3, y + d - 4]) {
        r(a, z, 2, 2, ink)
        r(a, z, 1, 1, '#e1b183')
      }
  }
  function paper(c: Pixels, x: number, y: number, b: number, d: number, title = '') {
    const { rect: r, patch, shape, label } = c
    r(x + 3, y + 5, b, d, '#160f238c')
    r(x - 1, y + 1, b + 2, d + 1, '#643230')
    r(x, y, b, d, '#e0ae78')
    r(x, y, b, d - 3, '#edcb93')
    r(x, y, b, d - 5, '#fdead0')
    r(x + 2, y + 2, b - 4, 2, '#fff6ce')
    patch(x + 2, y + 3, b - 6, d - 7, ['#91523225', '#e7a96545', '#fffbe68f'], (b * d) / 22, 2)
    shape([x + b - 8, y + d - 5, x + b, y + d - 5, x + b, y + d - 13], '#bd8759')
    shape([x + b - 10, y + d - 6, x + b - 2, y + d - 6, x + b - 2, y + d - 14], white)
    r(x + 4, y + 6, b - 9, 2, red)
    if (title) label(x + b / 2, y + 17, title, 12, red)
  }
  function table(c: Pixels, y: number) {
    const { w, h, rect: r, fade, patch, line, rand, ellipse: e } = c
    const b = h - y
    r(0, y - 5, w, b + 5, ink)
    fade(0, y, w, b, '#ba7149', '#492433')
    for (let j = 0; j < b; j += 31) {
      r(0, y + j, w, 1, '#fdb672b8')
      r(0, y + j - 1, w, 1, '#62322c')
      r(0, y + j - 2, w, 1, '#461e2c')
      const x = rand(w)
      r(x, y + j, 1, 29, '#48212ec7')
      r(x + 1, y + j, 1, 29, '#fdaf7648')
      for (let i = 0; i < 90; i++) {
        const u = rand(w),
          v = y + j + rand(27)
        line(u, v, u + rand(19), v, rand(2) ? '#62283145' : '#ffdb941f')
      }
      for (let i = 0; i < 4; i++) {
        const u = rand(w),
          v = y + j + rand(21) + 3
        e(u, v, 5, 2, '#38122938')
        e(u, v, 4, 1, '#ed9d5243')
        r(u - 1, v, 3, 1, '#3815309c')
      }
    }
    patch(0, y, w, b, ['#43172333', '#fff5cd36', '#6d382d50'], (b * w) / 29, 3)
    r(0, y - 3, w, 2, '#f5b765')
    r(0, y - 1, w, 1, '#f9d8a3')
    fade(0, y, w, b, '#ffde9610', '#15102c70')
  }
  function lamp(c: Pixels, x: number, y: number, on = true) {
    const { rect: r, ellipse: e, shape, halo } = c
    r(x - 1, 0, 3, y, ink)
    r(x, 0, 1, y, '#9b7059')
    r(x - 4, y - 3, 9, 10, ink)
    r(x - 3, y - 2, 7, 8, '#a46738')
    shape([x - 10, y + 2, x + 10, y + 2, x + 21, y + 13, x - 21, y + 13], dark)
    shape([x - 8, y + 3, x + 6, y + 3, x + 16, y + 12, x - 18, y + 12], oak)
    r(x - 14, y + 9, 15, 2, tan)
    r(x - 20, y + 12, 41, 3, '#c97c42')
    r(x - 18, y + 15, 37, 2, on ? white : '#8e6652')
    if (on) {
      e(x, y + 17, 8, 3, white)
      halo(x, y + 20, 69, '#ffab337d')
      halo(x, y + 16, 24, '#ffdd889e')
      shape([x - 16, y + 18, x + 17, y + 18, x + 58, y + 97, x - 52, y + 97], '#ffe39710')
    }
  }
  function wall(c: Pixels, g: Frame, y: number) {
    const { s } = g,
      { w, rect: r, fade, rand, patch, line, halo } = c
    const day = deps.W.daylight(s)
    fade(0, 0, w, y + 4, '#1d222e', day ? '#784945' : '#462838')
    for (let z = 2; z < y; z += 13) {
      for (let x = (z % 2) * 19 - 40; x < w; x += 39) {
        r(x, z, 37, 11, c.pick(['#854839', '#61363a', '#6a3830', '#754333', '#562d34']))
        r(x, z, 37, 1, '#daa27642')
        r(x, z + 10, 37, 1, '#260e2383')
        patch(x, z, 36, 10, ['#fda96e2e', '#30182b77'], 13, 2)
      }
    }
    const a = Math.round(w * 0.12),
      b = w - 2 * a,
      top = g.small ? 34 : 18
    board(c, a - 8, top - 6, b + 16, y - top - 4, '#54343a')
    r(a - 2, top - 2, b + 4, y - top - 12, ink)
    CampPixel.district(c, s, a, top, b, y - top - 16, day)
    fade(a, top, b, y - top - 16, day ? '#9be8f33e' : '#19245026', '#7fd7ef38')
    for (let x = a + 15; x < w - a - 30; x += 95) {
      const u = rand(14)
      line(x + 20, top + 5, x, top + 31 + u, '#eefaff28', 4)
      line(x + 28, top + 3, x + 7, top + 29 + u, '#ffffff27', 1)
    }
    for (let j = 0; j < b; j++) {
      const d = rand(4) + Math.sin(j * 0.071) * 2 + 3
      r(a + j, top, 1, d, '#d9f4fcb7')
      r(a + j, y - 16 - d, 1, d, '#d9f4fcca')
      if (!rand(17)) r(a + j, top, 1, rand(19), '#d9f4fc81')
    }
    g.glass.push([a, top, b, y - top - 16])
    for (let j = 0; j <= 6; j++) {
      const x = a + (b * j) / 6
      r(x - 3, top, 6, y - top - 14, ink)
      r(x - 2, top, 3, y - top - 14, '#583f44')
      r(x - 2, top, 1, y - top - 14, '#b7815c')
    }
    r(a, top + (y - top) * 0.32, b, 4, '#242136')
    r(a, top + (y - top) * 0.32, b, 1, '#8b6553')
    r(a - 14, y - 15, b + 28, 6, '#482333')
    r(a - 14, y - 15, b + 28, 2, '#e49b53')
    for (const x of [w * 0.052, w * 0.95]) {
      r(x - 8, 0, 15, y, ink)
      r(x - 6, 0, 12, y, '#853e32')
      r(x - 5, 0, 4, y, '#b87843')
      r(x - 3, 0, 1, y, '#ffbd6d')
      for (let j = 9; j < y; j += 62) {
        r(x - 9, j, 18, 9, ink)
        r(x - 8, j + 1, 16, 6, '#af6340')
        r(x - 8, j + 1, 16, 2, '#fac383')
      }
    }
    r(0, 0, w, 16, ink)
    r(0, 7, w, 7, oak)
    r(0, 8, w, 1, '#bb7551')
    r(0, 15, w, 1, '#da8a4a')
    halo(w / 2, y - 16, 142, '#ffb05438')
    fade(0, 0, w, y, '#0e102841', '#07142a00')
  }
  function watcher(c: Pixels, g: Frame, x: number, y: number, k = 1, staff = true, tint = 0) {
    const { rect: r, shape: S, path: L, ellipse: E, patch: P } = c
    c.placed(x, y, k, () => {
      const coat = staff ? jade : ['#993b2d', '#35496b', '#665342'][tint],
        light = staff ? teal : ['#cf6934', '#4e6992', '#976843'][tint]
      const skin = staff ? '#f7ba87' : '#d68b5c',
        shadow = staff ? '#be6950' : '#a14e38'
      S([-51, 0, -50, -32, -40, -46, -21, -55, 21, -55, 41, -45, 51, -30, 54, 0], ink)
      S([-47, 0, -46, -30, -35, -45, -17, -50, 13, -50, 38, -43, 48, -27, 51, 0], coat)
      S([-46, 0, -44, -26, -35, -39, -29, -40, -32, -12, -19, -2], light)
      S([13, -48, 34, -42, 43, -26, 42, -20, 33, -26, 28, -13, 19, -7], light)
      for (const n of [-1, 1]) {
        L([29 * n, -38, 32 * n, -24, 27 * n, -17, 29 * n, -4], deep, 2)
        for (let j = -26; j < 0; j += 10) L([28 * n, j, 38 * n, j - 2, 46 * n, j + 1], deep, 1)
      }
      r(-5, -41, 7, 43, ink)
      for (let j = -28; j < 0; j += 5) r(-3, j, 3, 2, '#bbac8a')
      r(10, -25, 16, 9, ink)
      r(11, -24, 14, 7, cream)
      r(13, -21, 9, 1, oak)
      S([-27, -58, -34, -45, -16, -32, -3, -30, 21, -43, 35, -55, 24, -64], ink)
      S([-24, -58, -29, -46, -11, -34, 2, -36, 28, -52, 19, -61], rust)
      L([-25, -48, -8, -39, 7, -40, 26, -53], brass, 3)
      S([-24, -49, -7, -40, -10, -3, -20, -8], red)
      for (let j = -38; j < 0; j += 5) r(-19, j, 9, 2, rust)
      E(0, -78, 35, 33, ink)
      E(-1, -75, 32, 32, dusk)
      for (const n of [-1, 1]) {
        E(n * 30, -66, 7, 10, ink)
        E(n * 30, -66, 5, 7, skin)
        r(n * 30 - 2, -67, 4, 5, shadow)
      }
      E(0, -70, 29, 26, shadow)
      E(-2, -73, 27, 26, skin)
      r(-18, -65, 33, 12, skin)
      r(-11, -56, 20, 6, skin)
      for (const n of [-1, 1]) {
        r(n * 19 - 4, -63, 9, 3, '#eb8261')
        r(n * 12 - 6, -78, 11, 2, oak)
        if (staff) {
          L([n * 6, -74, n * 15, -76, n * 20, -74], '#845447', 2)
          L([n * 15, -69, n * 20, -68, n * 22, -70], shadow)
          L([n * 18, -65, n * 23, -63], shadow)
          L([n * 9, -69, n * 14, -70, n * 16, -68], ink, 2)
          if (deps.W.daylight(g.s)) r(n * 12 - 1, -69, 3, 4, ink)
          E(n * 31, -58, 2, 3, brass)
          r(n * 31 - 1, -61, 2, 2, cream)
        } else {
          r(n * 11 - 1, -71, 3, 6, ink)
          if (tint === 1) r(n * 11 - 5, -77, 11, 3, ink)
        }
      }
      L([-3, -66, -5, -62, 0, -61], shadow)
      L([-5, -57, -3, -56, 3, -56, 6, -58], dark, 2)
      if (staff) {
        E(-6, -112, 17, 11, ink)
        E(-6, -112, 14, 9, '#8c695f')
        E(-8, -116, 10, 4, '#bca284')
        S(
          [
            -33, -71, -36, -90, -30, -103, -18, -110, 13, -110, 27, -104, 34, -91, 32, -72, 22, -84, 2, -94, -14,
            -81, -25, -78, -28, -68,
          ],
          ink
        )
        S(
          [-31, -80, -31, -92, -23, -103, -10, -107, 14, -105, 25, -99, 30, -84, 14, -89, 1, -98, -13, -85],
          '#806a64'
        )
        L([-28, -88, -19, -98, -9, -102, 7, -102, 20, -97, 27, -90], '#cfb08e', 3)
        L([-26, -85, -18, -87, -9, -95], '#b09886', 2)
        L([-31, -94, -26, -106, -14, -111, -9, -110], '#e6d3ac', 2)
        for (let j = 0; j < 4; j++) {
          L([-23 + j * 5, -104, -30 + j * 5, -97, -31 + j * 5, -88 + j], j % 2 ? '#b8aaa2' : '#dcd2c1', 2)
          L([2 + j * 4, -104, 13 + j * 4, -99, 23 + j * 3, -88], j % 2 ? '#c6b6a4' : '#e3d4b5', 2)
        }
        L([14, -101, 29, -105, 39, -112], ink, 4)
        L([14, -101, 29, -105, 39, -112], brass, 2)
        E(38, -111, 4, 4, red)
        E(38, -111, 2, 2, gold)
        r(23, -98, 11, 4, red)
        r(27, -101, 4, 10, rust)
      } else {
        E(0, -96, 32, 18, ink)
        E(0, -95, 29, 16, coat)
        r(-32, -98, 63, 12, ink)
        r(-32, -95, 63, 8, light)
        for (let j = -30; j < 31; j += 5) r(j, -94, 2, 7, coat)
        if (tint === 1) {
          L([-27, -64, -19, -56, -8, -60, 6, -60, 19, -55, 28, -66, 23, -51, 11, -43, -8, -45, -24, -50], dark, 5)
          L([-12, -58, -5, -60, 5, -60, 13, -58], ink, 3)
          r(-20, -88, 40, 4, ice)
        } else {
          r(-12, -94, 19, 9, pale)
          for (const n of [-1, 1]) {
            E(n * 29, -75, 7, 15, ink)
            E(n * 29, -75, 5, 12, '#995b45')
          }
        }
      }
      for (const n of [-1, 1]) {
        E(26 * n, -4, 17, 8, ink)
        E(26 * n, -6, 14, 6, shadow)
        E(26 * n, -8, 13, 5, skin)
        for (let j = -6; j < 8; j += 5) r(26 * n + j, -7, 1, 5, shadow)
      }
      P(-46, -25, 14, 22, ['#fcffd045', '#030b3135'], 23)
    })
    g.twitch.push({ x, y, k, staff })
  }
  function gauge(c: Pixels, x: number, y: number, r: number, n: number, active = true) {
    const { ellipse: e, line: l, rect: b, halo } = c
    e(x + 2, y + 3, r + 4, r + 4, '#141325b0')
    e(x, y, r + 3, r + 3, ink)
    e(x, y, r + 1, r + 1, '#cc8546')
    e(x, y, r, r, cream)
    e(x, y, r - 2, r - 2, slate)
    e(x, y, r - 4, r - 4, active ? '#ffeac2' : '#91a0aa')
    const dot = (d: number, m: number): [number, number] => [x + Math.cos(d) * m, y + Math.sin(d) * m]
    for (let i = 0; i <= 18; i++) {
      const a = -3.66 + i * 0.232
      l(...dot(a, r - 6), ...dot(a, r - 7 - (i % 3 ? 0 : 3)), i < 5 ? red : deep, i % 3 ? 1 : 2)
    }
    if (active) l(x, y, ...dot(-3.66 + n * 4.18, r - 9), red, 2)
    e(x, y, 3, 3, ink)
    e(x, y, 2, 2, brass)
    b(x - r * 0.55, y - r * 0.27, 2, 4, '#fff9ec84')
    if (active && n < 0.4) halo(x, y, r, '#ff63274e')
  }
  function radiator(c: Pixels, x: number, y: number, b: number, d: number, hot: boolean) {
    const { rect: r, halo, patch } = c
    r(x - 5, y + 3, b + 10, d, ink)
    r(x - 8, y + 8, b + 16, 6, oak)
    for (let j = 0; j < b - 4; j += 9) {
      r(x + j, y, 8, d, '#7c564f')
      r(x + j + 1, y - 1, 6, d - 2, hot ? '#c4784e' : '#627288')
      r(x + j + 1, y, 2, d - 5, hot ? '#ffd790' : '#9cb6c2')
      r(x + j + 4, y + 5, 1, d - 12, hot ? '#eda765' : '#8699ab')
    }
    patch(x, y, b, d, ['#3415265d', '#120b2538', '#fffcce21'], (b * d) / 17)
    if (hot) halo(x + b * 0.5, y + 10, b * 0.66, '#ff913f59')
  }
  function flask(
    c: Pixels,
    g: Pick<Frame, 'steam'>,
    x: number,
    y: number,
    k: number,
    sips: number,
    warm: boolean
  ) {
    const { rect: r, ellipse: e, path: line } = c
    c.placed(x, y, k, () => {
      e(2, 0, 22, 4, '#1f13258a')
      line([10, -46, 20, -46, 23, -42, 22, -20, 12, -15], ink, 5)
      line([10, -46, 20, -46, 21, -42, 21, -20, 12, -16], '#ce8658', 2)
      r(-14, -47, 28, 46, ink)
      r(-12, -49, 24, 50, ink)
      r(-12, -46, 24, 44, teal)
      r(-12, -44, 6, 40, aqua)
      r(-10, -42, 2, 33, '#dce6c0')
      r(7, -45, 4, 42, deep)
      r(-12, -30, 24, 14, pale)
      r(-12, -30, 24, 1, brass)
      for (let i = 0; i < 2; i++) {
        r(i * 8 - 7, -27, 6, 7, ink)
        r(i * 8 - 6, -26, 4, 5, i < sips ? (warm ? rust : teal) : '#80655c')
      }
      for (const j of [-8, -45]) {
        r(-13, j, 26, 5, ink)
        r(-12, j + 1, 24, 3, '#ac8761')
        r(-9, j + 1, 10, 1, white)
      }
      r(-11, -57, 22, 11, ink)
      r(-9, -56, 18, 8, red)
      r(-8, -55, 4, 6, rust)
      r(-9, -50, 18, 1, brass)
    })
    if (warm && sips) g.steam.push([x, y - 57 * k])
  }
  function cup(c: Pixels, g: Pick<Frame, 'steam'>, x: number, y: number, k: number, hot = true) {
    const { ellipse: e, rect: r } = c
    c.placed(x, y, k, () => {
      e(0, -1, 18, 3, '#1c112696')
      e(12, -12, 8, 8, ink)
      e(12, -12, 6, 6, pale)
      e(12, -12, 4, 4, oak)
      r(-14, -24, 28, 23, ink)
      r(-12, -22, 24, 19, pale)
      r(-11, -20, 6, 16, white)
      r(7, -21, 4, 17, '#bc947a')
      r(-14, -22, 27, 2, teal)
      r(-5, -15, 10, 3, red)
      r(-2, -18, 4, 9, red)
      e(0, -23, 13, 3, ink)
      e(0, -23, 11, 2, hot ? '#b15638' : '#9baeb1')
    })
    if (hot) g.steam.push([x, y - 23 * k])
  }
  function blanket(c: Pixels, x: number, y: number, k: number, redCloth = false) {
    const { rect: r, ellipse: e, path: line, patch } = c
    c.placed(x, y, k, () => {
      const a = redCloth ? red : jade,
        b = redCloth ? '#cc5542' : teal,
        l = redCloth ? '#ee9061' : aqua
      e(1, 0, 48, 6, '#2113298c')
      for (let j = 0; j <= 2; j++) {
        const v = -j * 13 - 17
        r(-44, v, 87, 16, ink)
        r(-47, v + 3, 94, 11, ink)
        r(-44, v + 2, 88, 12, a)
        r(-41, v + 1, 82, 12, b)
        r(-40, v + 1, 81, 3, l)
        r(-42, v + 8, 84, 2, '#11244374')
        for (let i = -40; i <= 36; i += 11) {
          r(i, v + 2, 3, 9, '#ffdb882c')
          line([i + 2, v + 4, i + 5, v + 7, i + 8, v + 4], pale)
        }
        patch(-41, v + 1, 80, 8, ['#12234241', '#ffe69238'], 44)
      }
      for (const i of [-28, 19]) {
        r(i, -44, 9, 43, dusk)
        r(i + 1, -43, 7, 41, '#dd9358')
        r(i + 2, -42, 2, 38, '#fed68a')
        r(i - 1, -25, 11, 8, ink)
        r(i, -24, 9, 6, brass)
        r(i + 2, -23, 5, 4, oak)
      }
    })
  }
  function stamp(c: Pixels, x: number, y: number, k: number, n = '', tone = red) {
    const { rect: r, ellipse: e } = c
    c.placed(x, y, k, () => {
      e(1, 1, 19, 4, '#15122277')
      r(-17, -14, 34, 15, ink)
      r(-15, -13, 30, 11, tone)
      r(-15, -11, 30, 2, '#f99a5e')
      r(-8, -24, 16, 12, ink)
      r(-6, -24, 12, 12, oak)
      r(-4, -23, 3, 11, tan)
      e(0, -28, 12, 11, ink)
      e(0, -28, 10, 9, red)
      e(-2, -30, 7, 6, rust)
      r(-7, -34, 4, 3, gold)
      r(-14, -3, 28, 3, '#efa851')
      if (n) c.label(0, -6, n, 10, white)
    })
  }
  function packet(c: Pixels, x: number, y: number, k: number, open = false) {
    const { rect: r, line: l, patch, label } = c
    c.placed(x, y, k, () => {
      r(-22, -38, 45, 42, ink)
      r(-21, -37, 43, 38, red)
      r(-20, -35, 40, 33, open ? '#b7815e' : rust)
      r(-19, -34, 37, 3, gold)
      r(-20, -9, 40, 7, pale)
      for (let i = -18; i < 17; i += 3) r(i, -7, 1, 3, dusk)
      patch(-17, -29, 35, 18, ['#ffefa34f', '#6b28174f'], 62, 2)
      for (let i = -8; i <= 8; i += 8) {
        l(i, -22, i - 2, -25, cream, 2)
        l(i - 2, -25, i, -29, cream, 2)
      }
      label(0, -15, '暖贴', 11, white)
    })
  }
  function sketch(c: Pixels, x: number, y: number, b: number, d: number) {
    const { rect: r, line: l, ellipse: e, patch, rand, shape: S } = c
    r(x, y, b, d, '#edcf96')
    const X = (v: number) => x + (b * v) / 1420,
      Y = (v: number) => y + (d * v) / 968
    for (let i = 0; i < 440; i++) {
      const a = rand(b - 8) + x,
        v = rand(d - 5) + y
      r(a, v, rand(7) + 1, rand(4) + 1, c.pick(['#bc7a514a', '#b4794342', '#7459523b', '#fff7c041']))
    }
    for (let i = 0; i <= b; i += 16) l(x + i, y, x + i, y + d, '#7d3e2d28')
    for (let i = 0; i <= d; i += 16) l(x, y + i, x + b, y + i, '#7d3e2d28')
    for (let i = 0; i < b; i++) {
      const v = Y(deps.AtlasArt.river((i / b) * 1420))
      r(x + i, v - 3, 1, 6, '#487985')
      r(x + i, v - 2, 1, 4, '#7caaa6')
    }
    for (let i = 0; i < d; i++) {
      const a = X(deps.AtlasArt.coast((i / d) * 968))
      r(x, y + i, a - x, 1, '#689397')
      r(a, y + i, 1, 1, deep)
    }
    const map = deps.AtlasArt.places.map(([u, v]) => [X(u), Y(v)] as const)
    for (let i = 0; i < 24; i++) {
      const [u, v] = map[i]
      if (i % 6 !== 5) l(u, v, ...map[i + 1], '#8754458f')
      if (i + 6 < 24) l(u, v, ...map[i + 6], '#8754455e')
      e(u, v, 2, 2, oak)
      e(u, v, 1, 1, white)
    }
    const cx = x + b - 15,
      cy = y + 16
    S([cx, cy - 12, cx - 5, cy + 5, cx, cy + 1, cx + 5, cy + 5], red)
    patch(x, y, b, d, ['#42152626', '#fff4c333'], (b * d) / 80)
    return map
  }
  function pin(c: Pixels, x: number, y: number, color = red, selected = false) {
    const { ellipse: e, line: l, rect: r } = c
    if (selected) {
      e(x, y, 9, 4, '#ffee9450')
      e(x, y, 7, 3, red)
      e(x, y, 5, 2, cream)
    }
    l(x, y, x + 3, y - 8, dark, 2)
    e(x + 3, y - 10, 6, 6, ink)
    e(x + 3, y - 10, 5, 5, color)
    r(x + 1, y - 13, 3, 2, white)
  }
  function hall(c: Pixels, g: Frame) {
    const { s, w, small, safe, end, hit, write } = g
    const { rect: r, line: l, patch } = c
    const q = deps.Winter.status(s),
      f = deps.Winter.emergency(s),
      u = deps.Winter.utility(s)
    const active = deps.Haven.own(s)
    const transfer = f.open && f.zone === s.loc
    const shift = active?.kind || (q.open ? 'berth' : q.room && !s.berth ? 'register' : transfer ? 'refuge' : '')
    const title = shift === 'refuge' ? '急转床' : q.name || '宿舍问路'
    const shelf = small ? safe + (end - safe) * 0.46 : (end + safe) * 0.49
    const rank = Math.min(1.38, (shelf - safe - 3) / 122, w / 371)
    wall(c, g, shelf)
    const gx = w * 0.161,
      gy = safe + (shelf - safe) * 0.41,
      rad = Math.min(w * 0.068, (shelf - safe) * 0.25)
    const cold = u.cold >= 2
    const dial = small ? Math.min(w * 0.257, 117) : w * 0.268
    board(c, gx - dial / 2, safe + 7, dial, shelf - safe - 16, deep)
    gauge(c, gx, gy, rad, 0.79 - 0.21 * u.cold)
    radiator(c, gx - dial * 0.45, shelf - 43, dial * 0.86, 35, !cold)
    write(gx, shelf - 20, dial + 7, 22, '暖管 · ' + ['热', '微热', '间歇', '抢修'][u.cold], 'tag')
    hit('pipes', gx, (shelf + safe) / 2, dial, shelf - safe, '@pipes', '摸暖气管，核实本区供热')
    const nx = w * 0.834,
      nw = w * 0.265
    board(c, nx - nw / 2, safe + 7, nw, shelf - safe - 17, dark)
    for (let i = 0; i < 4; i++) {
      const d = (shelf - safe - 23) / 4,
        v = safe + 9 + i * d
      r(nx - nw / 2 + 3, v, nw - 6, d - 2, '#734338')
      r(nx - nw / 2 + 4, v, nw - 8, 1, tan)
      for (let j = 0; j < 2; j++) {
        const x = nx - nw / 2 + 5 + j * (nw / 2 - 5)
        r(x, v + 3, nw / 2 - 6, d - 6, '#392639')
        for (let k = 0; k < Math.floor((nw / 2 - 12) / 7); k++) {
          const z = d - 8 - c.rand(7)
          r(x + 3 + 7 * k, v + d - z - 4, 6, z, c.pick([red, teal, slate, '#a57550']))
          r(x + 3 + 7 * k, v + d - z - 2, 5, 4, pale)
        }
      }
    }
    board(c, nx - nw * 0.52, safe + 10, nw * 1.04, small ? 35 : 29, red)
    write(nx, safe + (small ? 28 : 24), nw, 24, '值班簿')
    hit('news', nx, safe + 31, nw, 48, 'leave:news', '看预警、退登和投递记录')
    const cx = w * 0.498
    if (transfer && shift !== 'refuge') {
      paper(c, nx - nw * 0.42, shelf - 65, nw * 0.84, 54)
      write(nx, shelf - 38, nw, 42, ['急转床', '¥' + f.price], 'red')
      hit(
        'urgent',
        nx,
        shelf - 38,
        nw,
        68,
        'queue:refuge',
        '急转床 · 本季剩' + (2 - (s.refuges?.length || 0)) + '次'
      )
    } else {
      paper(c, nx - nw * 0.4, shelf - 66, nw * 0.8, 51)
      const cap = s.berth ? (s.t < s.berth.ready ? '回执审核' : '回执已到') : '冬季收件'
      write(
        nx,
        shelf - 40,
        nw * 0.82,
        42,
        [cap, s.berth ? deps.W.zones[s.berth.zone][0].slice(0, small ? 4 : undefined) : '06—18时'],
        'red'
      )
      hit('paper', nx, shelf - 43, nw, 61, s.berth ? 'leave:news' : '@read', '看当日公告')
    }
    lamp(c, w * 0.323, safe - 2)
    lamp(c, w * 0.677, safe - 4)
    table(c, shelf)
    watcher(c, g, cx, shelf + 6, rank)
    const night = !deps.W.daylight(s)
    c.placed(cx, shelf, rank, () => {
      const wool = night ? '#b74a30' : '#d79134'
      c.ellipse(-18, -6, 12, 9, dark)
      c.ellipse(-18, -7, 11, 7, wool)
      for (let j = 0; j < 4; j++) l(-25 + j * 3, -4, -21 + j * 3, -13, gold)
      c.path([-18, -7, 1, -3, 7, -6, 12, -4, 21, -7], wool, 2)
      r(10, -10, 15, 13, wool)
      for (let j = 11; j < 25; j += 4) r(j, -10, 1, 11, cream)
    })
    g.knit = { x: cx, y: shelf, k: rank }
    hit('staff', cx, shelf - rank * 52, 90 * rank, 115 * rank, '@talk', '听秦姨说两句')
    cup(c, g, cx + rank * 65, shelf + 8, 0.84 * rank)
    r(cx - 19, shelf - 1, 38, 13, ink)
    r(cx - 18, shelf, 36, 10, red)
    c.label(cx, shelf + 5, '秦姨', 10, cream)
    const h = end - shelf
    const b = small ? w * 0.8 : w * 0.347,
      d = small ? h * 0.395 : h * 0.684
    const x = small ? w * 0.5 : w * 0.215,
      y = shelf + (small ? h * 0.295 : h * 0.486)
    paper(c, x - b / 2 - 4, y - d / 2 + 4, b, d)
    paper(c, x - b / 2, y - d / 2, b, d)
    const map = sketch(c, x - b / 2 + 6, y - d / 2 + 9, b - 12, d - 18)
    const dest = s.coldRoute?.zone ?? s.berth?.zone ?? deps.Winter.districts[0]
    l(...map[s.loc], ...map[dest], red, 2)
    for (const z of deps.Winter.districts) pin(c, ...map[z], jade)
    pin(c, ...map[s.loc], rust)
    pin(c, ...map[dest], red, true)
    hit('map', x, y + 6, b + 8, d + 19, 'page:map', '路线图 · 查断水和供热预报')
    write(x, y + d / 2 + 1, b + 20, 22, small ? '预警 · 路线图' : '停水预警 · 路线图', 'pick')
    const by = small ? shelf + h * 0.83 : shelf + h * 0.79
    const ax = small ? w * 0.227 : w * 0.514
    const k = Math.min(1.37, small ? (h * 0.27) / 60 : (h * 0.59) / 60, w * 0.0027)
    if (reachableFlask(s) && s.flask)
      flask(
        c,
        g,
        ax - 10 * k,
        by - 13,
        k,
        reachableFlask(s)?.sips || 0,
        s.flask && s.t - s.flask.filled < 6 * time.H
      )
    packet(c, ax + 21 * k, by - 9, k * 0.8)
    write(ax, by + 5, small ? w * 0.45 : w * 0.25, 22, '水与暖贴', 'tag')
    hit(
      'pack',
      ax,
      by - 23 * k,
      small ? w * 0.435 : w * 0.224,
      k * 65 + 22,
      'page:pack',
      '铺开行囊，分饮水和暖贴'
    )
    const tx = small ? w * 0.741 : w * 0.806,
      scale = Math.min(small ? 1.35 : 1.7, small ? w / 306 : w / 422, (by - shelf) / 67)
    blanket(c, tx, by - 10, scale)
    const paperW = small ? w * 0.444 : w * 0.275
    r(tx - paperW / 2, by - 8, paperW, 19, ink)
    r(tx - paperW / 2 + 1, by - 7, paperW - 2, 17, brass)
    write(
      tx,
      by + 2,
      paperW,
      21,
      active
        ? '凭卡回房'
        : shift === 'register'
          ? '登记 ¥' + q.price
          : shift === 'refuge'
            ? '急转 ¥' + f.price
            : shift === 'berth'
              ? '入住 ¥' + q.night
              : s.berth
                ? '回执 · 找床位'
                : '找床位',
      'ink'
    )
    write(tx, by - scale * 36, paperW, 25, title, 'tag')
    hit(
      'queue',
      tx,
      by - 20 * scale,
      paperW,
      scale * 50 + 20,
      shift ? 'queue:' + shift : 'page:map',
      title + ' · ' + (q.reason || '排队留位')
    )
    patch(w * 0.02, end + 3, w * 0.97, 7, ['#eca78225', '#fff1a22d'], w / 8)
    g.hint = deps.Haven.signal(s)
      ? '秦姨　手都僵了，先来我这边求助。'
      : active
        ? '秦姨　上铺还给你留着。房卡到 ' + time.when(active.until) + '。'
        : transfer && !q.room
          ? '秦姨　今天急转床在这儿。全季限转两次。'
          : q.open
            ? '秦姨　带着回执，把手边的铺盖抱过来。'
            : s.berth && s.berth.zone !== s.loc
              ? '秦姨　' +
                deps.Winter.title(s.berth.zone) +
                '在' +
                deps.W.zones[s.berth.zone][0] +
                '。摊开图再赶路。'
              : q.room && !s.berth
                ? q.reason || '秦姨　留上铺就把被卷拿来。先摸摸水管也行。'
                : u.water
                  ? '秦姨　' + u.tap + '。掀开图，看下个街口。'
                  : '秦姨　先摊开图找住处，红钉子在图上。'
  }
  function wheel(
    c: Pixels,
    g: Frame,
    id: string,
    x: number,
    y: number,
    b: number,
    values: readonly number[],
    value: number,
    format: (n: number) => string
  ) {
    const { rect: r, ellipse: e } = c
    const i = values.indexOf(value)
    r(x - b / 2 - 4, y - 3, b + 8, 8, ink)
    r(x - b / 2 - 2, y - 1, b + 4, 3, oak)
    for (let j = 0; j < values.length; j++) {
      const u = x - b / 2 + (b * j) / (values.length - 1 || 1)
      r(u - 1, y - 6, 2, 13, j === i ? gold : pale)
      if (j === i) {
        e(u, y, 10, 10, ink)
        e(u, y, 8, 8, rust)
        e(u, y - 1, 6, 5, brass)
        r(u - 3, y - 6, 6, 3, cream)
      }
    }
    const next = values[(i + 1) % values.length]
    g.hit(id, x, y, b, g.small ? 44 : 29, id + ':' + next, format(value) + ' · 拖动或按方向键', {
      values,
      value,
      dial: id,
      format,
    })
  }
  function chart(c: Pixels, g: Frame) {
    const { s, p, small, w, end, safe, write, hit, held } = g
    const { rect: r, line: l } = c
    const q = deps.Haven.report(s, p.focus, p.offset),
      f = deps.Winter.emergency(s)
    const x = small ? w * 0.5 : w * 0.31,
      y = small ? safe + (end - safe) * 0.255 : (end + safe) * 0.5
    const b = small ? w * 0.93 : w * 0.566,
      d = (end - safe) * (small ? 0.46 : 0.87)
    table(c, 0)
    board(c, x - b / 2 - 6, y - d / 2 - 6, b + 12, d + 12, oak)
    paper(c, x - b / 2, y - d / 2, b, d)
    const map = sketch(c, x - b / 2 + 9, y - d / 2 + 9, b - 18, d - 19)
    const on = s.coldRoute?.zone
    if (on !== undefined) l(...map[s.loc], ...map[on], red, 2)
    l(...map[s.loc], ...map[p.focus], deep, 1, 3)
    const spots = deps.Haven.zones(s)
    for (const z of spots) {
      const [u, v] = map[z],
        urgent = f.open && z === f.zone
      if (z === s.loc) {
        c.ellipse(u, v, 9, 6, red)
        c.ellipse(u, v, 7, 4, gold)
      }
      pin(c, u, v, z === on || urgent ? red : z === p.focus ? brass : teal, p.focus === z)
      const name = z === s.loc ? '本站' : deps.W.zones[z][0].slice(0, 2)
      const cx = u + (z === 19 ? -8 : z === 7 ? 12 : 0)
      const up = [19, 2, 14].includes(z)
      const yy = up ? v - 25 : v + 14
      write(
        cx,
        yy,
        small ? 61 : 55,
        18,
        (urgent ? (small ? '急' : '急·') : '') + name,
        z === p.focus ? 'pick' : urgent ? 'danger' : 'tag'
      )
      hit(
        'zone' + z,
        cx,
        (v + yy) / 2,
        small ? 53 : 41,
        small ? 42 : 33,
        (held === 'pin' ? 'pin:' : 'spot:') + z,
        '查' + deps.W.zones[z][0],
        { accept: { pin: 'pin:' + z } }
      )
    }
    const text = on !== undefined ? '已钉 · ' + deps.W.zones[on][0] : '红钉 · 钉到住处'
    const px = x - b * 0.24,
      py = y + d * (small ? 0.39 : -0.37)
    pin(c, px - b * 0.13, py + 6, rust)
    write(px, py, b * 0.54, 22, text, 'tag')
    hit('route', px, py, b * 0.49, 32, '@hold:pin', text, { drag: 'pin' })
    const cx = small ? w * 0.5 : w * 0.795,
      bw = small ? w * 0.93 : w * 0.355
    const top = small ? y + d / 2 + 21 : y - d / 2
    const bh = end - top - 8
    board(c, cx - bw / 2, top, bw, bh, deep)
    const hh = bh * 0.29,
      rad = Math.min(hh * 0.33, bw * 0.113)
    const mx = cx - bw * 0.322,
      my = top + hh * 0.54
    gauge(c, mx, my, rad, 0.88 - 0.21 * (q.dry ?? 0), q.dry !== null)
    gauge(c, cx + bw * 0.322, my, rad, 0.86 - 0.21 * (q.cold ?? 0), q.cold !== null)
    write(cx, top + hh * 0.44, bw * 0.44, hh * 0.9, [time.date((q.day - 1) * time.D).md, q.path], 'yellow')
    write(mx, top + hh * 0.88, bw * 0.28, 16, '水压', 'tag')
    write(cx + bw * 0.322, top + hh * 0.88, bw * 0.28, 16, '暖管', 'tag')
    const off = deps.Haven.horizon(s)
    if (off)
      wheel(
        c,
        g,
        'day',
        cx,
        top + hh + 8,
        bw * 0.76,
        Array.from({ length: off + 1 }, (_, i) => i),
        p.offset,
        (n) => '公报 · ' + time.date((time.day(s) + n - 1) * time.D).md
      )
    const high = top + hh + 25,
      low = end - 51
    paper(c, cx - bw * 0.463, high, bw * 0.926, low - high)
    const title = q.name + ' · ' + (q.room.name || (q.refuge ? '急转床' : '联络亭'))
    const line = q.refuge
      ? '急转 ¥' + f.price + ' · 本季余 ' + (2 - (s.refuges?.length || 0)) + ' 次'
      : q.room.room
        ? '登记 ¥' + q.room.price + ' · 现价 ¥' + q.room.night + '/日'
        : '值守员全天在站'
    const lines = [
      title,
      (q.east ? '东站洗衣房停水' : q.water) + (q.delay ? ' · 多等 ' + q.delay + ' 分' : ''),
      q.heat,
      line,
    ]
    write(cx, (low + high) / 2 + 1, bw * 0.89, low - high - 7, lines, 'ink')
    for (const side of [-1, 1]) {
      const xx = cx + side * bw * 0.235
      const go = side === -1 ? 'page:pack' : p.focus === s.loc ? 'page:hall' : 'leave:area'
      board(c, xx - bw * 0.195, end - 44, bw * 0.39, 28, side === -1 ? jade : red)
      const label = side === -1 ? '收拾行囊' : p.focus === s.loc ? '回站厅' : '看路线'
      write(xx, end - 30, bw * 0.39, 26, label)
      hit(side === -1 ? 'pack' : 'travel', xx, end - 30, bw * 0.43, 40, go, label)
    }
    r(x - b / 2, y + d / 2 - 6, b, 2, '#83513f')
    g.hint =
      held === 'pin'
        ? '把红钉落到地图上的站牌。'
        : q.alert ||
          (!q.read
            ? '外区热网要到现场看，或查沧讯全城公报。'
            : off
              ? '按站牌查水暖，拨动双表下的铜钮换日期。'
              : '按住红钉，别让风把纸卷走。')
  }
  function parka(c: Pixels, x: number, y: number, k: number, h?: LocalHeatState) {
    const { rect: r, path: L, shape: S, ellipse: E, patch: P } = c
    c.placed(x, y, k, () => {
      E(0, -39, 27, 26, ink)
      E(0, -38, 24, 24, '#d6af7e')
      E(0, -39, 17, 18, '#705046')
      S(
        [
          -48, 18, -42, -25, -21, -41, -12, -42, 0, -30, 12, -42, 21, -41, 42, -25, 49, 21, 33, 28, 29, 13, 27,
          43, -28, 43, -30, 15, -34, 28,
        ],
        ink
      )
      S(
        [
          -45, 16, -39, -23, -21, -37, -12, -39, 0, -28, 12, -39, 21, -37, 39, -23, 46, 19, 35, 23, 27, -9, 24,
          39, -25, 39, -28, -10, -36, 23,
        ],
        teal
      )
      for (let v = -15; v < 38; v += 12) {
        L([-25, v, 0, v + 3, 25, v], jade, 2)
        L([-24, v + 1, 0, v + 5, 24, v + 1], aqua)
      }
      r(-3, -31, 6, 71, slate)
      for (let j = -28; j < 32; j += 4) r(-1, j, 2, 2, cream)
      for (const j of [-1, 1]) {
        L([30 * j, -24, 36 * j, 10, 43 * j, 8], jade, 3)
        r(j * 15 - 7, 14, 15, 15, deep)
        r(j * 15 - 8, 12, 17, 4, '#7cb8bf')
      }
      P(-24, -24, 48, 62, ['#fffccf43', '#11233733'], 80)
      if (h?.liner) L([-18, -40, -7, -28, 13, -44], cream, 6)
    })
  }
  function pack(c: Pixels, g: Frame) {
    const { s, w, small, end, safe, hit, write, held } = g,
      { rect: r, ellipse: e, shape: S, patch } = c
    const u = deps.Winter.utility(s),
      h = s.localHeat
    const mid = safe + (end - safe) * (small ? 0.385 : 0.48)
    wall(c, g, mid)
    lamp(c, w * 0.27, safe - 8)
    lamp(c, w * 0.74, safe - 8)
    table(c, mid)
    const sz = Math.min(w / 405, (mid - safe) / 125)
    const ax = w * 0.193,
      by = mid - 18
    board(c, ax - w * 0.15, safe + 4, w * 0.3, mid - safe - 14, deep)
    r(ax - 6, safe + 9, 13, mid - safe - 37, ink)
    r(ax - 4, safe + 11, 7, mid - safe - 38, '#b99977')
    r(ax - 3, safe + 11, 2, mid - safe - 38, cream)
    const t = safe + (mid - safe) * 0.46
    e(ax, t, 30, 30, ink)
    e(ax, t, 27, 27, '#bb603c')
    e(ax, t, 23, 23, slate)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      c.line(ax, t, ax + Math.cos(a) * 24, t + Math.sin(a) * 24, rust, 4)
    }
    e(ax, t, 10, 10, ink)
    e(ax, t, 7, 7, brass)
    const gear = !!s.flask && !!reachableFlask(s) && !s.flask.sips
    write(ax, by, w * 0.31, 31, held === 'flask' && gear ? '开水 ¥2' : '公共水台', 'tag')
    hit(
      'water',
      ax,
      t,
      w * 0.3,
      mid - safe - 3,
      held === 'flask' && gear ? 'tap:refill' : 'tap:water',
      '水台 · ' + u.tap,
      { accept: { flask: 'tap:refill', cup: 'tap:water' } }
    )
    parka(c, w * 0.513, mid - 54 * sz, sz, h)
    write(w * 0.51, by, w * 0.3, 26, (s.packUntil ?? 0) > s.t ? '暖贴发热' : '衣襟', 'tag')
    const use: Record<string, string> = {
      patch: 'pack:jacket',
      cloth: 'pack:' + (h?.liner ? 'bare' : 'liner'),
      hand: 'pack:palm',
    }
    hit(
      'coat',
      w * 0.51,
      (mid + safe) / 2,
      w * 0.28,
      mid - safe - 2,
      use[held] || '@gear',
      '衣襟 · 加隔层或暖贴',
      { accept: use }
    )
    blanket(c, w * 0.833, mid - 36, sz * 0.82, true)
    if (s.bedPatch) packet(c, w * 0.82, mid - 33, sz * 0.67)
    write(w * 0.83, by, w * 0.3, 27, s.bedPatch ? '取出暖贴' : '床袋', 'tag')
    hit(
      'bed',
      w * 0.833,
      mid - 45,
      w * 0.29,
      98,
      s.bedPatch || held === 'patch' ? 'pack:save' : '@gear',
      '整片暖贴留给床铺',
      { accept: { patch: 'pack:save' } }
    )
    const hgt = end - mid,
      k = Math.min(1.41, w * 0.00255, hgt / 101)
    const target = (id: string, x: number, y: number, txt: string, go: string, props = {}) => {
      const b = small ? w * 0.319 : w * 0.154
      write(x, y + 13, b + 6, 27, txt, held === id ? 'pick' : 'tag')
      hit(id, x, y - 17, b, k * 62 + 33, go, txt, props)
    }
    const col = (i: number) => w * (small ? ((i % 3) + 0.5) / 3 : (i + 0.5) / 6)
    const row = (i: number) => mid + hgt * (small ? (i < 3 ? 0.315 : 0.796) : 0.686)
    const warm = !!reachableFlask(s)?.sips && !!s.flask && s.t - s.flask.filled < 6 * time.H
    const sip = !!reachableFlask(s)?.sips
    if (reachableFlask(s) && s.flask) {
      flask(c, g, col(0), row(0), k, s.flask.sips, warm)
      target(
        'flask',
        col(0),
        row(0),
        sip ? (warm ? '热' : '凉') + ' · ' + s.flask.sips + '杯' : '空壶 ¥2',
        '@hold:flask',
        { drag: 'flask' }
      )
    } else {
      paper(c, col(0) - 31, row(0) - 48, 62, 53, '壶')
      c.label(col(0), row(0) - 15, '缺', 15, red)
      target('flask', col(0), row(0), '找保温壶', 'leave:shop')
    }
    cup(c, g, col(1), row(1), k * 1.23, false)
    target(
      'cup',
      col(1),
      row(1),
      held === 'flask' ? '喝一杯' : '接杯水',
      held === 'flask' ? 'pack:drink' : 'tap:water',
      { drag: 'cup', accept: { flask: 'pack:drink' } }
    )
    if (h?.bottle) {
      const x = col(2),
        y = row(2)
      r(x - 8, y - 53, 16, 16, ink)
      r(x - 7, y - 51, 14, 4, pale)
      r(x - 20, y - 43, 40, 46, ink)
      r(x - 18, y - 40, 36, 40, red)
      r(x - 13, y - 38, 4, 33, rust)
      patch(x - 15, y - 40, 32, 38, ['#fbb36a55', '#691e304f'], 200)
      r(x - 16, y - 24, 32, 6, cream)
      if (h.filled != null) g.steam.push([x, y - 51])
    } else {
      paper(c, col(2) - 32, row(2) - 48, 64, 50, '热水袋')
      c.label(col(2), row(2) - 15, '柜台', 12, oak)
    }
    target(
      'bottle',
      col(2),
      row(2),
      h?.bottle ? (h.filled != null ? '水袋热着' : '空水袋') : '买暖具',
      h?.bottle ? (held === 'flask' ? 'pack:pour' : '@gear') : 'leave:care',
      { accept: h?.bottle ? { flask: 'pack:pour' } : {} }
    )
    if (s.heat) packet(c, col(3), row(3), k)
    else {
      r(col(3) - 24, row(3) - 18, 48, 22, oak)
      r(col(3) - 22, row(3) - 17, 44, 17, dark)
    }
    target(
      'patch',
      col(3),
      row(3),
      s.heat ? '暖贴 ×' + s.heat : '补暖贴',
      s.heat ? '@hold:patch' : 'leave:depot',
      { drag: s.heat ? 'patch' : '' }
    )
    const x = col(4),
      y = row(4)
    for (let j = 0; j < 3; j++) {
      S([x - 34, y - j * 9, x - 21, y - 13 - j * 9, x + 32, y - 13 - j * 9, x + 22, y - j * 9], slate)
      S(
        [x - 30, y - 2 - j * 9, x - 20, y - 12 - j * 9, x + 29, y - 12 - j * 9, x + 20, y - 2 - j * 9],
        j === 2 ? cream : ice
      )
      r(x - 12, y - 12 - j * 9, 3, 10, red)
      r(x - 7, y - 12 - j * 9, 1, 10, rust)
    }
    target('cloth', x, y, h?.liner ? '撤隔层' : '干布', '@hold:cloth', { drag: 'cloth' })
    const l = col(5),
      v = row(5)
    const hot = deps.LocalHeat.effect(s).until
    r(l - 22, v - 38, 44, 42, ink)
    r(l - 20, v - 36, 40, 37, red)
    r(l - 20, v - 24, 40, 22, oak)
    r(l - 19, v - 23, 38, 1, tan)
    r(l - 15, v - 34, 30, 8, pale)
    r(l - 4, v - 28, 8, 16, ink)
    r(l - 3, v - 27, 6, 13, brass)
    target(
      'hand',
      l,
      v,
      hot ? '收暖具' : h?.cell != null ? '暖手宝' : '暖具柜台',
      hot ? 'pack:empty' : h?.cell != null ? '@hold:hand' : 'leave:care',
      { drag: !hot && h?.cell != null ? 'hand' : '' }
    )
    const current = deps.Haven.report(s, s.loc, 0)
    g.hint =
      {
        patch: '拆封贴衣襟，或整片塞进床袋。',
        flask: sip ? '给杯子倒一杯，或倒满一袋。水袋用掉两杯热水。' : '把空壶送到红阀水台，续两杯 ¥2。',
        cloth: '把干布搭在衣襟，隔一道热气。',
        hand: '把暖手宝放进大衣，开省电档。',
      }[held] ||
      deps.LocalHeat.options(s).notice ||
      current.alert ||
      '拉动暖贴分给衣襟或床袋。水台接水，也能按物件再按去处。'
  }
  function visitor(c: Pixels, x: number, y: number, k: number, n: number) {
    const { rect: r, ellipse: e, path: L, shape: S } = c
    const a = ['#764445', '#324769', '#1c5153', '#bd6725', '#5d3653'][n],
      b = ['#af6256', '#577798', '#368781', '#e8a64b', '#945378'][n]
    c.placed(x, y, k, () => {
      S([-38, 0, -36, -32, -26, -43, -17, -46, 17, -46, 32, -40, 37, -26, 39, 0], ink)
      S([-35, 0, -32, -31, -23, -41, 14, -43, 30, -37, 34, -29, 36, 0], a)
      for (let i = -35; i < 0; i += 9) L([-30, i, -16, i + 4, 11, i + 4, 32, i], b, 3)
      e(0, -59, 27, 27, ink)
      e(0, -59, 24, 25, n === 2 ? '#815849' : dark)
      e(0, -73, 27, 20, ink)
      e(0, -73, 24, 17, b)
      if (n === 0 || n === 4) {
        e(0, -91, 9, 9, ink)
        e(0, -92, 7, 7, gold)
        for (let j = -16; j < 22; j += 6) L([j, -83, j - 2, -72, j + 1, -67], a, 2)
      }
      r(-28, -73, 56, 12, ink)
      r(-26, -71, 52, 8, a)
      for (let i = -25; i < 25; i += 5) r(i, -71, 2, 7, b)
      if (n === 3 || n === 1)
        for (const i of [-1, 1]) {
          e(i * 21, -60, 6, 15, dark)
          e(i * 22, -60, 5, 13, n === 3 ? pale : '#b8855b')
        }
      L([-23, -48, -11, -40, 11, -40, 23, -48], ink, 12)
      L([-23, -48, -11, -40, 11, -40, 23, -48], n % 2 ? rust : '#ca9c68', 8)
      if (n === 4) L([8, -60, 16, -54, 23, -37, 19, -29, 26, -17], dusk, 10)
      if (n === 3 || n === 0) {
        L([-23, -39, -18, -15, 18, -15, 22, -38], ink, 6)
        r(-20, -30, 40, 34, ink)
        r(-17, -28, 34, 32, n ? deep : oak)
        r(-17, -26, 34, 9, n ? teal : tan)
        r(-9, -21, 18, 7, pale)
        r(-15, -10, 30, 7, slate)
      }
    })
  }
  function queue(c: Pixels, g: Frame) {
    const { s, end, safe, w, hit, write, p } = g
    const q = deps.Haven.ticket(s)
    const middle = safe + (end - safe) * 0.53
    wall(c, g, middle)
    const coat = Math.min(w / 490, (middle - safe - 34) / 126)
    const shelf = middle - 9
    for (let id = 0; id < 2; id++) {
      const x = w * (id ? 0.744 : 0.256),
        bw = w * 0.425
      watcher(c, g, x + 11, shelf, coat, false, 1 - id)
      board(c, x - bw / 2, safe + 5, bw, 34, q.lane === id ? jade : deep)
      const low = id === q.lane ? q.first : q.first + 7
      const text = low + ' — ' + (low + 6) + ' 号'
      write(x, safe + 21, bw, 29, text, 'yellow')
      g.hit(
        'line' + id,
        x,
        (safe + shelf) / 2,
        bw,
        shelf - safe,
        g.held === 'ticket' ? 'lane:' + id : '@hold:ticket',
        text + '排队口',
        { accept: { ticket: 'lane:' + id } }
      )
    }
    lamp(c, w * 0.5, safe + 1)
    const y = middle + (end - middle) * 0.47
    c.rect(0, middle - 11, w, 12, ink)
    c.rect(0, middle - 10, w, 6, tan)
    c.rect(0, middle - 8, w, 2, brass)
    c.fade(0, middle, w, end - middle + 120, '#78453a', '#362130')
    for (let j = 0; j < w; j += 23) {
      c.rect(j, middle, 2, end - middle, oak)
      c.rect(j + 1, middle, 1, end - middle, '#b0775055')
    }
    const k = Math.min((end - middle) / 118, w / 505)
    for (let id = 0; id < 2; id++) {
      const x = w * (id ? 0.795 : 0.205)
      visitor(c, x + (id ? -20 : 20), y - 15, k * 0.88, id + 1)
      visitor(c, x + (id ? 17 : -17), y + 26, k * 1.08, id ? 3 : 0)
      if (q.number - q.first === 2 && q.lane === id) visitor(c, x + (id ? -32 : 32), y + 33, k * 0.91, 4)
      c.rect(x - 38, y + 20, 77, 8, slate)
      c.rect(x - 38, y + 23, 77, 2, brass)
    }
    table(c, y + 29)
    const d = Math.min(end - middle - 13, 98),
      b = Math.min(w * 0.345, 141)
    paper(c, w / 2 - b / 2, end - d, b, d)
    write(w * 0.5, end - d * 0.51, b, d - 14, [q.name + ' · ' + q.seal, '我的 ' + q.number + ' 号'], 'red')
    hit('ticket', w * 0.5, end - d / 2, b, d, '@hold:ticket', '号纸 ' + q.number, { drag: 'ticket' })
    g.hint = '把号纸递给对应号段的值班员。' + (p.kind === 'register' ? '签字后收件核验要 45 分钟。' : '')
  }
  function desk(c: Pixels, g: Frame) {
    const { s, p, w, small, end, safe, hit, write, held } = g
    const rec = p.stage === 'receipt',
      cancel = p.kind === 'release'
    const y = safe + (end - safe) * (small ? 0.344 : 0.404)
    const z = rec ? null : deps.Haven.ticket(s)
    const bill = rec ? null : deps.Haven.invoice(s)
    const k = Math.min(1.18, (y - safe) / 122, w / 362)
    wall(c, g, y)
    lamp(c, w * 0.32, safe - 5)
    lamp(c, w * 0.664, safe - 7)
    table(c, y)
    watcher(c, g, w * 0.5, y + 1, k)
    const title = !z ? (cancel ? '注销联' : '回执联') : z.name + ' · ' + z.seal
    board(c, w * 0.046, safe + 12, w * 0.275, 52, red)
    write(w * 0.185, safe + 38, w * 0.26, 50, small && z ? [z.name, z.seal] : title, 'yellow')
    const side = w * 0.835
    board(c, side - w * 0.126, safe + 12, w * 0.252, 52, deep)
    write(
      side,
      safe + 38,
      w * 0.24,
      51,
      rec
        ? '收件完毕'
        : p.kind === 'register'
          ? deps.Winter.status(s).transfer
            ? '旧名册'
            : s.access?.addressUntil
              ? '邮局寄存'
              : '宿舍转信'
          : '凭联办事'
    )
    const h = end - y
    if (!z || !bill) {
      const b = Math.min(280, w * 0.85),
        d = h * 0.84
      paper(c, w * 0.5 - b / 2, y + h * 0.095, b, d)
      if (!cancel && !s.berth) return
      const done =
        cancel || !s.berth
          ? ['回执已注销', '登记款不退', '旧床位已让出']
          : [
              deps.Winter.title(s.berth.zone),
              '登记费 ¥' + s.berth.paid + ' · 已收',
              time.when(s.berth.ready) + ' 启用',
              '房费另付',
            ]
      write(w * 0.5, y + h * 0.463, b - 15, d * 0.72, done, 'ink')
      c.rect(w * 0.5 - b / 2 + 10, y + h * 0.78, b - 20, 2, teal)
      write(w * 0.5, y + h * 0.9, b, 22, '折好收起', 'pick')
      hit('fold', w * 0.5, y + h * 0.5, b, d, 'page:hall', '折起回执')
      g.hint = cancel
        ? '秦姨　在队尾排着的人一听有空床，把帽子摘了。'
        : '秦姨　蓝折子别弄湿了。启用以后拿它换房卡。'
      return
    }
    const cx = small ? w * 0.5 : w * 0.3,
      cy = y + h * (small ? 0.327 : 0.52),
      b = small ? w * 0.882 : w * 0.492,
      d = h * (small ? 0.536 : 0.873)
    paper(c, cx - b / 2, cy - d / 2, b, d)
    const v = cy - d * 0.16
    write(
      cx,
      v,
      b - 16,
      d * 0.61,
      [bill.title + ' · ' + (cancel ? '退册' : '¥' + bill.fee), bill.contract, bill.time, bill.detail],
      'ink'
    )
    c.line(cx - b * 0.42, cy + d * 0.18, cx + b * 0.41, cy + d * 0.18, '#9a4b3663')
    const tx = cx,
      ty = cy + d * 0.308
    if (p.stamp) {
      c.ellipse(tx, ty, 23, 11, red)
      c.ellipse(tx, ty, 21, 9, pale)
      write(tx, ty, b * 0.78, 23, '已核 · ' + z.seal, 'red')
    } else write(tx, ty, b * 0.76, 24, '联单落戳　□ ' + z.tag, 'red')
    const accept = Object.fromEntries([1, 2, 3].map((i) => ['stamp' + i, 'stamp:' + i]))
    hit('form', cx, cy, b, d, p.stamp ? '@read' : accept[held] || '@hold:form', '联单 · ' + z.seal, { accept })
    const rx = small ? w * 0.5 : w * 0.765,
      ry = small ? y + h * 0.8 : y + h * 0.45
    const spread = small ? w * 0.262 : w * 0.125
    if (!p.stamp) {
      for (let i = 1; i <= 3; i++) {
        const x = rx + (i - 2) * spread,
          letter = ['梅', '竹', '松'][i - 1]
        stamp(c, x, ry + 7, Math.min(1.46, spread / 50), '', i === 1 ? jade : i === 2 ? red : deep)
        write(x, ry + 22, spread, 25, letter + '戳', 'tag')
        hit(
          'stamp' + i,
          x,
          ry - 6,
          spread * 0.85,
          73,
          held === 'form' ? 'stamp:' + i : '@hold:stamp' + i,
          letter + '戳',
          { drag: 'stamp' + i, accept: { form: 'stamp:' + i } }
        )
      }
    } else {
      const wid = small ? w * 0.204 : w * 0.091
      const cut = cancel ? 'cut' : 'pay:' + bill.fee
      const pos = rx - spread * 0.71,
        to = rx + spread * 0.64
      if (cancel) paper(c, pos - wid / 2, ry - 38, wid, 55, '旧回执')
      else {
        board(c, pos - wid * 0.55, ry - 34, wid * 1.1, 48, oak)
        for (let j = 0; j < 3; j++) {
          c.rect(pos - wid * 0.44, ry - 43 + j * 6, wid * 0.89, 17, j % 2 ? '#669c86' : '#9bb998')
          c.rect(pos - wid * 0.39, ry - 41 + j * 6, wid * 0.79, 1, jade)
        }
        c.rect(pos - wid * 0.55, ry - 14, wid * 1.1, 24, '#5b3333')
        c.rect(pos + 4, ry - 12, wid * 0.39, 10, tan)
        c.ellipse(pos + 12, ry - 7, 3, 3, brass)
      }
      write(pos, ry + 28, spread + 17, 22, cancel ? '交旧回执' : '付 ¥' + bill.fee, 'pick')
      hit('wallet', pos, ry - 3, spread * 1.12, 87, '@hold:wallet', cancel ? '旧回执' : '钱包 ¥' + bill.fee, {
        drag: 'wallet',
      })
      board(c, to - wid * 0.637, ry - 32, wid * 1.275, 48, cancel ? red : jade)
      c.rect(to - wid * 0.55, ry - 16, wid * 1.1, 14, ink)
      c.rect(to - wid * 0.55, ry - 1, wid * 1.1, 2, gold)
      write(to, ry + 27, spread + 20, 21, cancel ? '注销口' : '收款口', cancel ? 'danger' : 'tag')
      hit(
        'slot',
        to,
        ry - 1,
        spread * 1.13,
        80,
        held === 'wallet' ? cut : '@hold:wallet',
        cancel ? '注销登记费不退' : '收款口',
        { accept: { wallet: cut } }
      )
    }
    g.hint = !p.stamp
      ? '秦姨　看你那张号纸的字，把同名戳盖到联单上。'
      : cancel
        ? '秦姨　旧回执投进红口就作废。钱不退，床不留。'
        : (bill.cash ? '现钞 ¥' + bill.cash / 100 + '　' : '') +
          (bill.scan ? '扫码 ¥' + bill.scan / 100 + '。' : '') +
          '把钱包递进收款口。'
  }
  function cot(c: Pixels, g: Frame) {
    const { s, p, w, small, end, safe, hit, write } = g
    const { rect: r, ellipse: e, shape: S, line: l, patch, halo } = c
    const bed = deps.Haven.cot(s)
    if (!bed) return
    const { conditions, blind, rolled, r: card } = bed
    const h = end - safe,
      tableY = safe + h * (small ? 0.708 : 0.756)
    const loft = safe + h * (small ? 0.421 : 0.451)
    const corner = Math.floor(w * 0.12),
      wide = w - 2 * corner
    wall(c, g, loft + 12)
    const rail = w * 0.62,
      top = safe + 15
    r(corner - 3, top - 6, wide + 7, 9, ink)
    r(corner - 2, top - 4, wide + 5, 3, '#9c8067')
    const pos = (i: number) => w * 0.5 + ((i - 3) * rail) / 4
    for (let i = 1; i <= 5; i++) {
      const x = pos(i),
        flap = bed.gap === i && !bed.plugged
      r(x - 3, top - 8, 7, 13, ink)
      r(x - 2, top - 6, 5, 8, tan)
      r(x - 1, top - 5, 2, 4, gold)
      if (i !== blind) {
        l(x, top + 4, x + (flap ? 18 : 1), top + (flap ? 11 : 25), cream, 3)
        if (flap) g.flutter.push([x, top + 4])
      }
    }
    const x = blind ? pos(blind) : corner - 3
    const blanketW = rail * 0.199
    r(x - blanketW / 2, top + 2, blanketW, loft - top + 4, ink)
    for (let j = -blanketW / 2 + 2; j < blanketW / 2 - 3; j += 6) {
      const v = loft - top + 1 - Math.sin(j * 0.4) * 3
      r(x + j, top + 4, 6, v, red)
      r(x + j, top + 4, 3, v, rust)
      r(x + j + 2, top + 5, 1, v, '#faa259')
      r(x + j, top + 12, 6, 4, '#ffda8566')
      r(x + j, top + v - 7, 6, 4, '#ffda8566')
    }
    for (let i = 1; i <= 5; i++) {
      const cx = pos(i)
      if (i === blind) continue
      hit(
        'gap' + i,
        cx,
        top + 22,
        rail * 0.196,
        56,
        'blind:' + i,
        '第' + i + '道窗缝' + (i === bed.gap && !bed.plugged ? '，纸条在飘' : '，纸条垂下'),
        {
          accept: { blind: 'blind:' + i },
        }
      )
    }
    hit('curtain', x, (top + loft) / 2, blanketW, loft - top, '@hold:blind', '挡风帘', { drag: 'blind' })
    write(x, loft - 17, blanketW + 29, 20, bed.plugged ? '帘子' : '挡风帘', 'tag')
    const mx = w * 0.873
    radiator(c, mx - w * 0.077, loft - 52, w * 0.155, 51, conditions.severity < 2)
    write(
      mx,
      loft - 3,
      w * 0.248,
      26,
      conditions.comfort + '℃ · ' + ['常供', '间歇', '备用', '分时'][conditions.severity],
      'tag'
    )
    hit('pipes', mx, loft - 10, w * 0.22, 45, '@pipes', '摸窗下暖气')
    const foot = tableY - 7,
      bedH = foot - loft
    r(0, loft, w, bedH + 23, dark)
    r(0, loft, w, 8, oak)
    r(0, loft, w, 2, tan)
    const start = w * 0.254
    const left = w * 0.087,
      right = w * 0.91
    const pole = (x: number, y: number, d: number) => {
      r(x - 5, y, 10, d, ink)
      r(x - 3, y + 2, 6, d - 3, '#546878')
      r(x - 2, y + 1, 2, d - 2, ice)
      e(x, y, 5, 4, ink)
      e(x - 1, y - 1, 3, 2, brass)
      for (const i of [y + 13, y + d - 8]) {
        r(x - 6, i, 12, 6, ink)
        r(x - 5, i + 1, 10, 3, '#88776b')
        r(x - 2, i + 2, 3, 2, cream)
      }
    }
    for (const n of [-1, 1]) {
      const x = n < 0 ? left : right
      pole(x, loft - 40, bedH + 56)
      l(x, loft - 35, x + n * w * 0.082, loft - 7, ink, 7)
      l(x, loft - 35, x + n * w * 0.082, loft - 7, '#83959c', 3)
    }
    const bagX = w * 0.602
    r(bagX - 23, loft - 22, 46, 24, ink)
    r(bagX - 21, loft - 20, 42, 21, oak)
    r(bagX - 21, loft - 20, 42, 7, tan)
    for (const n of [-1, 1]) r(bagX + n * 13 - 2, loft - 21, 4, 22, pale)
    c.path([bagX - 8, loft - 21, bagX - 8, loft - 27, bagX + 8, loft - 27, bagX + 8, loft - 21], ink, 3)
    hit('luggage', bagX, loft - 16, 55, 37, '@gear', '摸行囊里的暖具')
    const fx = w * 0.389
    if (reachableFlask(s) && s.flask) flask(c, g, fx, loft, 0.73, s.flask.sips, s.t - s.flask.filled < 6 * time.H)
    else cup(c, g, fx, loft, 0.93, false)
    hit('kettle', fx, loft - 16, 49, 41, '@bottle', '查床头水量')
    S([left, loft + 4, right, loft + 4, w - 12, foot + 6, 10, foot + 6], ink)
    S([left + 3, loft + 7, right - 2, loft + 7, w - 21, foot - 11, 19, foot - 11], '#8293a5')
    for (let j = loft + 9; j < foot - 10; j += 6) {
      const a = left - (j - loft) * 0.45
      l(Math.max(20, a), j, w - Math.max(20, a), j, '#adc8ce66')
    }
    patch(left + 4, loft + 12, w - 2 * left - 8, bedH - 25, ['#1c275f42', '#eaffffad'], 220)
    r(15, foot - 12, w - 29, 14, slate)
    r(15, foot - 12, w - 29, 3, '#abc8cd')
    r(13, foot - 4, w - 24, 8, ink)
    r(13, foot - 3, w - 24, 3, '#8a6b60')
    const px = w * 0.159,
      py = loft + bedH * 0.43,
      pr = w * 0.097,
      ph = Math.round(bedH * 0.31)
    e(px, py + 6, pr + 4, ph, slate)
    S(
      [
        px - pr,
        py + ph,
        px - pr + 5,
        py - 5,
        px - pr + 12,
        py - ph - 5,
        px + pr - 5,
        py - ph,
        px + pr + 3,
        py + ph,
      ],
      oak
    )
    e(px, py, pr, ph, '#c3926e')
    e(px - 1, py - 4, pr - 3, ph - 4, pale)
    e(px, py - 8, pr - 7, ph - 6, cream)
    for (const i of [-1, 1]) {
      c.path([px + i * (pr - 8), py - 12, px + i * (pr - 18), py - 10, px + i * (pr - 25), py - 6], '#d8af77', 2)
      c.path([px + i * (pr - 6), py + 10, px + i * (pr - 20), py + 4], '#eebc85', 2)
    }
    l(px - pr * 0.65, py + ph - 6, px + pr * 0.7, py + ph - 9, white, 2)
    const ux = rolled ? start : w * 0.683,
      uw = w - ux - 18
    const quilt = [
      ux + 3,
      loft + 2,
      right - 7,
      loft - 3,
      w - 17,
      foot - 10,
      w - 19,
      foot + 1,
      ux - 10,
      foot,
      ux - 11,
      foot - 19,
    ]
    S(quilt, ink)
    c.clip(quilt, () => {
      r(ux - 9, loft - 1, uw, bedH + 3, teal)
      for (let i = 0; i < uw + 22; i += 16) {
        const n = ux - 9 + i
        const shift = (n / w - 0.5) * w * 0.172
        l(n, loft, n + shift, foot, '#175665', 6)
        l(n + 3, loft, n + 3 + shift, foot, '#7ec4b9', 2)
      }
      for (let j = 0; j < bedH; j += 15) {
        r(ux - 11, loft + 3 + j, uw + 12, 4, '#ffefb942')
        r(ux - 11, loft + 1 + j, uw + 12, 1, '#fbd58293')
      }
      for (let i = 0; i < uw; i += 33) {
        const xx = ux + i
        S([xx, loft + 4, xx + 7, loft + 1, xx + 16, foot - 8, xx + 12, foot + 1], '#00163845')
        l(xx + 8, loft + 2, xx + 17, foot - 12, '#e7fcdc4e', 2)
      }
      c.fade(ux - 10, loft, uw + 10, bedH, '#f6d38656', '#031a3896')
      r(ux - 6, foot - 14, uw + 9, 3, '#85bdac')
      r(ux - 6, foot - 8, uw + 9, 3, deep)
      l(ux + 8, loft + 1, ux - 6, foot - 7, cream, 10)
      l(ux + 11, loft + 1, ux - 3, foot - 7, tan, 2)
      patch(ux, loft + 7, uw - 8, bedH - 12, ['#10133a36', '#ffebbc41'], 150)
    })
    for (const n of [11, w - 12]) pole(n, loft - 7, bedH + 20)
    if (!rolled) {
      for (let i = 0; i < 3; i++) {
        const rx = ux + 7 + i * 5,
          ry = foot - 10 - i * 10
        e(rx, ry, 21, 9, ink)
        e(rx, ry - 1, 19, 6, i % 2 ? teal : jade)
        e(rx + 2, ry - 2, 13, 4, aqua)
        e(rx + 3, ry - 2, 8, 3, deep)
        l(rx + 5, ry - 6, w - 22 - i * 4, ry - 7, '#baf1d657')
      }
      write(start * 0.56, foot - 17, start, 18, '枕头', 'tag')
      write(ux + uw * 0.5, foot - 17, uw, 23, '拉开被卷', 'pick')
      hit('roll', ux + uw * 0.5, loft + bedH * 0.5, uw + 9, bedH, '@hold:roll', '被卷，拉到枕头', {
        drag: 'roll',
      })
      hit(
        'pillow',
        w * 0.217,
        loft + bedH * 0.51,
        w * 0.39,
        bedH,
        g.held === 'roll' ? 'spread' : '@hold:roll',
        '枕头',
        { accept: { roll: 'spread' } }
      )
    }
    if (conditions.supplement) {
      const px = rolled ? w * 0.77 : w * 0.523
      packet(c, px, foot - 17, 0.88)
      write(px, foot - 9, 110, 20, p.patch ? '取回暖贴' : '拆一片预热', 'tag')
      hit('patch', px, foot - 28, small ? 85 : 69, 58, 'patch', p.patch ? '取回暖贴' : '拆一片预热')
    }
    table(c, tableY)
    const by = tableY + (end - tableY) * 0.525
    const knob = small ? w * 0.19 : w * 0.135,
      lampLeft = w * 0.31,
      mid = w * 0.625
    const face = (
      xx: number,
      ww: number,
      v: number,
      id: string,
      values: readonly number[],
      format: (n: number) => string
    ) => {
      board(c, xx - ww * 0.46, by - 29, ww * 0.92, 55, deep)
      write(xx, by - 14, ww * 0.95, 24, format(v), 'mint')
      wheel(c, g, id, xx, by + 11, ww * 0.69, values, v, format)
    }
    const alarm = (n: number) => (n ? (n < 120 ? n + ' 分钟' : n / 60 + ' 小时') : '自然醒')
    face(knob, small ? w * 0.34 : w * 0.233, p.alarm, 'alarm', deps.Haven.alarms(), alarm)
    const lampX = small ? w * 0.465 : lampLeft
    l(lampX, by - 35, lampX, by - 13, ink, 3)
    e(lampX, by - 6, 13, 14, ink)
    e(lampX, by - 7, 11, 11, brass)
    e(lampX - 2, by - 9, 5, 5, white)
    halo(lampX, by - 7, 31, '#ffce6658')
    hit('lights', lampX, by, small ? w * 0.183 : 70, 69, 'lights', '熄灯睡觉')
    write(lampX, by + 23, 74, 20, '熄灯', bed.plugged && rolled ? 'pick' : 'tag')
    const timer = small ? w * 0.754 : mid
    face(timer, small ? w * 0.34 : w * 0.252, p.wait, 'timer', deps.Haven.waits, (n) => '坐 ' + n + ' 分')
    const seatX = small ? timer : w * 0.835,
      seatY = small ? end - 11 : by
    r(seatX - 22, seatY - 21, 45, 34, ink)
    r(seatX - 20, seatY - 19, 41, 29, tan)
    r(seatX - 20, seatY - 13, 41, 18, oak)
    r(seatX - 24, seatY + 4, 49, 7, '#d78e52')
    write(seatX, seatY + 6, 94, 23, '坐下', 'tag')
    hit('sit', seatX, seatY, small ? w * 0.32 : 64, small ? 35 : 66, 'sit', '坐下清醒休息')
    if (small) {
      const holdY = end - 28
      write(
        w * 0.289,
        holdY,
        w * 0.56,
        42,
        ['房卡 · ' + time.clock(card.until) + ' 退', deps.Repose.drive(s).feel],
        'tag'
      )
    } else
      write(w * 0.461, by, w * 0.181, 56, [time.clock(card.until) + ' 退', deps.Repose.drive(s).feel], 'yellow')
    g.hint = !bed.plugged
      ? '看窗上纸条。把红帘拖到漏风的缝。'
      : !rolled
        ? '握住被卷，往枕头拉。'
        : '拧闹钟，拉绳熄灯。' +
          (conditions.reason || '') +
          '　' +
          (p.patch ? '拆一片暖贴预热。' : deps.Repose.drive(s).feel)
  }
  function relief(c: Pixels, g: Frame) {
    const { s, w, end, safe, small, write, hit } = g
    const y = safe + (end - safe) * 0.58
    wall(c, g, y)
    table(c, y)
    lamp(c, w * 0.35, safe - 1)
    const k = Math.min(w / 293, (y - safe - 14) / 124)
    watcher(c, g, w * 0.54, y + 2, k)
    radiator(c, w * 0.041, y - 95, w * 0.28, 90, true)
    cup(c, g, w * 0.21, y + 52, k * 1.36)
    const b = Math.min(w * 0.58, 246),
      d = (end - y) * 0.81
    paper(c, w * 0.626 - b / 2, y + 13, b, d)
    write(
      w * 0.626,
      y + 12 + d / 2,
      b - 18,
      d,
      [
        g.p.kind === 'clinic' ? '急诊 ¥186 · 105 分钟' : '避寒点 · 接应两小时',
        deps.Frost.summary(s),
        '收好值班联',
      ],
      'ink'
    )
    hit('fold', w * 0.626, y + 12 + d / 2, b, d, 'page:hall', '收好值班联')
    hit('cup', w * 0.21, y + 28, small ? w * 0.25 : 76, 72, '@body', '摸摸手背')
    g.hint = '秦姨　慢一点，先看看手背。'
  }
  function draw(c: Pixels, g: Frame) {
    const stage = g.p.stage
    const scenes: Record<string, typeof hall> = {
      hall,
      map: chart,
      pack,
      queue,
      desk,
      receipt: desk,
      cot,
      relief,
    }
    const scene = scenes[stage]
    scene(c, g)
  }
  function animate(c: Pixels, g: Frame, t: number, elapsed: number, drag: Drag | null) {
    const { w, h, rect: r, ellipse: e, ctx, line: l } = c
    ctx.clearRect(0, 0, w, h)
    for (const [x, y] of g.steam) {
      for (let j = 0; j < 3; j++) {
        const off = (j * 37 + Math.floor(t / 60)) % 29
        for (let k = 0; k < 9; k++)
          r(x - 5 + j * 5 + Math.sin((k + off) * 0.4 + j) * 2, y - k - off, 2, 1, '#fff7d33c')
      }
    }
    if (t && t % 3900 > 3730)
      for (const { x, y, k, staff } of g.twitch)
        if (!staff)
          for (const n of [-1, 1]) {
            r(x + (n * 11 - 2) * k, y - 71 * k, 5 * k, 6 * k, '#ffdfa2')
            r(x + (n * 11 - 2) * k, y - 68 * k, 5 * k, k, ink)
          }
    if (g.knit) {
      const { x, y, k } = g.knit
      const lift = Math.round(Math.sin(t / 360) * 4)
      for (const n of [-1, 1]) {
        l(x + (17 + n * 8) * k, y - 6 * k, x + (17 - n * 10) * k, y - (22 + n * lift) * k, ink, 3)
        l(x + (17 + n * 8) * k, y - 6 * k, x + (17 - n * 10) * k, y - (22 + n * lift) * k, pale)
        e(x + (17 - n * 10) * k, y - (22 + n * lift) * k, 2, 2, rust)
      }
    }
    for (const [x, y] of g.flutter) {
      l(x + 14, y + 6, x + 29, y + Math.sin(t * 0.009) * 4 + 7, white, 3)
      l(x + 30, y + 6, x + 39, y + 2, '#fffde2af')
    }
    if (drag?.moved) {
      const { x, y, t: obj } = drag
      if (obj.values) {
        const u = Math.max(obj.x - obj.b / 2, Math.min(obj.x + obj.b / 2, x))
        e(u, obj.y, 12, 12, ink)
        e(u, obj.y, 10, 9, brass)
        return
      }
      if (!obj.drag) return
      e(x + 2, y + 5, 19, 5, '#130e2780')
      const mo = { steam: [] }
      if (obj.drag === 'patch') packet(c, x, y, 0.9)
      else if (obj.drag === 'roll') blanket(c, x, y, 0.68)
      else if (obj.drag === 'flask') flask(c, mo, x, y, 0.9, 1, false)
      else if (obj.drag === 'cup') cup(c, mo, x, y, 1)
      else if (obj.drag === 'pin') pin(c, x, y, rust, true)
      else if (obj.drag.startsWith('stamp')) stamp(c, x, y, 1)
      else if (obj.drag === 'blind') {
        const z = g.safe + 10
        r(x - 20, z, 40, 84, red)
        for (let i = -15; i <= 15; i += 6) r(x + i, z, 3, 84, rust)
      } else {
        paper(c, x - 20, y - 34, 40, 35)
        const tags: Record<string, string> = {
          ticket: g.p.kind ? deps.Haven.ticket(g.s).seal : '',
          wallet: '钱夹',
          form: '联单',
          cloth: '隔布',
          hand: '护套',
        }
        c.label(x, y - 17, tags[obj.drag] || '', 10, red)
      }
    } else if (elapsed < 260 && g.action) {
      const a = elapsed / 260
      if (['page', 'queue', 'lane', 'enter'].includes(g.action)) {
        r(0, 0, w, h, a < 0.35 ? '#33102439' : '#33102411')
      }
      if (g.action === 'lights') r(0, 0, w, h, '#0b193b60')
    }
  }
  return Object.freeze({ draw, animate })
}
export type HavenArtApi = ReturnType<typeof createHavenArt>

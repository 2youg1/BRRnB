import * as time from './calendar.ts'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import type { WaterpostApi, WaterpostShift } from './waterpost'
import type { Weather } from './climate'
export type State = Parameters<WaterpostApi['price']>[0]
type Point = { x: number; y: number }
export type Drag = Point & {
  start: Point
  id: string
  a: HTMLButtonElement
  pointer: number
  route: string
  time: number
  running: boolean
  moved?: boolean
}
export type Model = {
  s: State
  p: WaterpostShift
  title: string
  weather: Weather
  nudge: string
  held: string
  meter: ReturnType<WaterpostApi['pressure']>
  match: boolean
  quote: ReturnType<WaterpostApi['price']>
}
export type Frame = Model & {
  g: ReturnType<typeof geometry>
  hit: (Point & { id: string; width: number; height: number; a: HTMLButtonElement })[]
  drag: Drag | null
  preview: WaterpostShift | null
  digits: HTMLElement | null
  elapsed: number
  effect: string
  press: string
}
type Dependencies = { Waterpost: WaterpostApi; Purse: { notes(s: State): number } }
const ink = '#111b2e',
  night = '#081324',
  ice = '#c4dfed',
  pearl = '#fff3cd',
  lamp = '#ffbf59',
  bronze = '#82462e',
  rust = '#ad4930',
  green = '#6fffd2',
  red = '#ff856d',
  steel = '#586f84'
const round = Math.round,
  min = Math.min,
  max = Math.max
function geometry(width: number, height: number) {
  const portrait = width < height
  const scale = portrait ? min(width / (width < 540 ? 345 : 496), height / 555) : min(width / 695, height / 392)
  const unit = max(0.67, min(max(1, scale), height / (portrait ? 483 : 392)))
  const w = round(width / unit),
    h = round(height / unit),
    tall = w / h < 1.18 && h >= 465,
    slim = w < 535
  const short = height <= 415 && !tall
  const desk = h - (tall ? 170 : short ? 145 : 124),
    wall = round(min(w - (slim ? 92 : 144), w * 0.66))
  const middle = round(wall * 0.5)
  const sign = slim ? 90 : short ? 71 : 60
  const top = sign + 25,
    hook = round((top + desk) / 2) + 8
  const elbow = round(wall * 0.823),
    cash = round(w * 0.84),
    phone = round(w * 0.665),
    bag = round(w * 0.2)
  const clerk = round((w + wall) / 2)
  const bowl = round(w * 0.345),
    soap = round(w * 0.118),
    wind = round(w * 0.68),
    rack = round(w * 0.88)
  const tap = round(w * 0.49),
    gap = round(min(76, w * 0.126))
  const counter = h - (tall ? 168 : 107)
  const valve = counter - (slim && tall ? 140 : 116)
  const head = max(slim ? 72 : 42, valve - 127)
  const bird = tap + round(min(w * 0.29, 188) * 0.765)
  const swap = slim ? min(counter - 97, max(183, head + 40)) : head + 108
  return {
    w,
    h,
    tall,
    slim,
    desk,
    wall,
    middle,
    sign,
    top,
    hook,
    elbow,
    cash,
    phone,
    bag,
    clerk,
    bowl,
    soap,
    wind,
    rack,
    tap,
    gap,
    counter,
    valve,
    unit,
    short,
    swap,
    head,
    bird,
  }
}
function bolt(p: Pixels, x: number, y: number) {
  p.rect(x - 2, y - 2, 5, 5, ink)
  p.rect(x - 1, y - 2, 3, 4, '#8f9ba0')
  p.rect(x - 2, y, 5, 1, '#382935')
  p.rect(x - 1, y - 2, 2, 1, pearl)
}
function plate(
  p: Pixels,
  x: number,
  y: number,
  w: number,
  h: number,
  dark = '#16434f',
  body = '#166375',
  edge = '#91c4be'
) {
  const { rect, patch } = p
  rect(x - 2, y - 2, w + 4, h + 6, night)
  rect(x, y, w, h + 2, dark)
  rect(x, y, w, h, body)
  rect(x, y, w, 2, edge)
  rect(x, y, 2, h, edge)
  rect(x + 1, y + h - 2, w - 1, 2, dark)
  rect(x + w - 2, y + 2, 2, h - 1, dark)
  patch(x + 2, y + 2, w - 4, h - 4, ['#fff7b937', '#08152d31', '#2613211c'], (w * h) / 46, 3)
  for (const dx of [x + 5, x + w - 6]) for (const dy of h < 28 ? [y + h / 2] : [y + 5, y + h - 6]) bolt(p, dx, dy)
}
function chrome(p: Pixels, x: number, y: number, w: number, h: number, vertical = false) {
  const { rect } = p
  rect(x - 1, y - 1, w + 2, h + 2, night)
  for (const [k, c] of [
    [0, '#344660'],
    [0.08, '#a3c2cb'],
    [0.18, '#fff3ce'],
    [0.27, '#c9dcea'],
    [0.39, '#7292a8'],
    [0.55, '#465c72'],
    [0.71, '#263751'],
    [0.86, '#788996'],
    [0.93, '#3b5162'],
  ] as const) {
    const pos = round(k * (vertical ? w : h))
    rect(x + (vertical ? pos : 0), y + (vertical ? 0 : pos), vertical ? w - pos : w, vertical ? h : h - pos, c)
  }
}
function wood(p: Pixels, x: number, y: number, w: number, h: number) {
  const { rect, rand, patch, line, pick } = p
  rect(x, y - 3, w, h + 8, ink)
  for (let j = 0; j < h; j += 23) {
    rect(x, y + j, w, 22, pick(['#804635', '#844e3c', '#905338', '#8d4d34']))
    rect(x, y + j, w, 1, '#dd925e')
    rect(x, y + j + 21, w, 1, '#552934')
    for (let n = 0; n < w / 4; n++) {
      const a = x + rand(w)
      rect(
        a,
        y + j + 1 + rand(21),
        min(x + w - a, rand(32) + 2),
        1,
        pick(['#2f152731', '#270f1f21', '#ffcb8620', '#f5863d23'])
      )
    }
    patch(x, y + j + 1, w, 20, ['#40253459', '#ffd38742', '#59222a73'], w / 4, 3)
    for (let q = 0; q < w / 178; q++) {
      const spot = x + 9 + rand(w - 20),
        a = y + j + 4 + rand(12)
      line(spot - 5, a, spot + 8, a, '#4e2a2b82')
      line(spot - 3, a + 1, spot + 5, a + 1, '#ffd5933c')
    }
  }
  p.fade(x, y, w, h, '#ed8a4022', '#110d27a0')
  rect(x, y, w, 2, '#ecb674')
}
function tiles(p: Pixels, x: number, y: number, w: number, h: number, style = 0) {
  const { rect, patch, fade, pick, rand } = p
  const palette = [
    ['#43787a', '#447274', '#467978', '#41716f'],
    ['#875241', '#81493b', '#864839', '#864d41'],
    ['#416884', '#4d6b84', '#456882', '#526e88'],
  ][style]
  rect(x, y, w, h, '#263844')
  for (let j = 0; j < h; j += 15) {
    const m = min(14, h - j)
    for (let i = -(j % 2 ? 15 : 0); i < w; i += 31) {
      const off = max(0, -i),
        start = x + i + off,
        end = y + j,
        span = min(30 - off, w - i - off)
      rect(start, end, span, m, pick(palette))
      rect(start, end, span, 1, '#d4edd747')
      rect(start, end, 1, m, '#d6dfc244')
      rect(start, end + m - 1, span, 1, '#0e253d52')
      patch(start, end, span, m, ['#010b2240', '#ffefb42a', '#af977636'], 7, 3, 2)
      if (!rand(13) && m > 7) rect(start + rand(span), end + 1, 1, 3 + rand(m - 4), '#171a294f')
    }
  }
  fade(x, y, w, h, '#09213786', '#10233805')
}
function spot(p: Pixels, x: number, y: number, k = 1) {
  p.placed(x, y, k, () => {
    const { rect, ellipse, shape, halo, line } = p
    rect(-2, -122, 4, 116, night)
    line(-1, -122, -1, -5, '#79604c')
    rect(-6, -21, 12, 14, night)
    rect(-4, -19, 7, 10, bronze)
    rect(-3, -19, 2, 10, '#e99842')
    shape([-19, 0, -7, -12, 7, -12, 19, 0], night)
    shape([-16, 0, -6, -10, 6, -10, 16, 0], rust)
    shape([-14, -1, -5, -9, -2, -9, -5, -2], lamp)
    rect(-20, -2, 40, 4, night)
    rect(-18, -1, 36, 2, '#c26b39')
    ellipse(0, 3, 15, 3, lamp)
    ellipse(0, 3, 11, 2, pearl)
    shape([-16, 5, 16, 5, 64, 110, -65, 110], '#ffbd470e')
    halo(0, 5, 84, '#ed842948')
    halo(0, 5, 35, '#ffbc53ad')
    rect(-9, 3, 18, 2, '#ffffcc')
  })
}
export function createWaterpostArt(deps: Dependencies) {
  function street(p: Pixels, m: Frame) {
    const { s, weather } = m,
      { w, h, desk } = m.g
    const { rect, fade, patch, rand, line, pick } = p
    const hr = time.minute(s) / 60,
      day = hr >= 7 && hr < 16,
      dusk = (hr >= 16 && hr < 18) || (hr >= 5 && hr < 7)
    const ground = round(desk - 9)
    rect(0, 0, w, h, night)
    const art = CampPixel.image(s.loc)
    if (art.naturalWidth) {
      const sw = Math.floor(art.naturalWidth / 2),
        sh = Math.floor(art.naturalHeight / 2)
      const span = round(min(sw - 3, (sh * w) / ground))
      p.ctx.drawImage(
        art,
        sw * (s.loc % 2) + round((sw - span) / 2),
        sh * Number(s.loc % 4 >= 2) + 1,
        span,
        sh - 2,
        0,
        0,
        w,
        ground
      )
    }
    fade(
      0,
      0,
      w,
      ground,
      day ? '#a9dffa67' : dusk ? '#ff9f642f' : '#08163159',
      day ? '#f9dfb536' : dusk ? '#f799613d' : '#0d12355f'
    )
    rect(0, ground - 13, w, 14, day ? '#90b6d3' : '#52698b')
    patch(0, ground - 15, w, 15, ['#c9e0fb', '#f1ecef', '#728cad', '#bfd4ef'], w / 2, 10, 2)
    fade(0, ground, w, h - ground, day ? '#555b68' : '#303852', '#0e1729')
    for (let i = 0; i < w * 1.6; i++) {
      const x = rand(w),
        y = ground + rand(h - ground)
      line(x, y, x + rand(13), y, pick(['#eea05231', '#c9e1ff32', '#e4874b33', '#060e237a']))
    }
    if (weather.temp < 0 || weather.precip > 0)
      patch(0, 0, w, ground, ['#ffeff782', '#dae2fa66', '#d0e0f76b'], w / 2, 1, 2)
    rect(0, ground - 65, w, 4, ink)
    rect(0, ground - 66, w, 1, ice)
    rect(0, ground - 37, w, 2, ink)
    for (let x = 13; x < w; x += 29) {
      rect(x, ground - 61, 3, 62, ink)
      rect(x, ground - 61, 1, 62, '#688097')
    }
  }
  function beam(p: Pixels, x: number, y: number, w: number, h: number) {
    p.rect(x - 2, y, w + 4, h, night)
    p.rect(x, y, w, h, '#2e4558')
    p.rect(x, y, 2, h, '#778e9a')
    p.rect(x + w - 4, y, 4, h, '#202f45')
    p.patch(x + 1, y, w - 2, h, ['#fff0b230', '#09142955', '#cf53273c'], h / 3, 1, 7)
    for (let i = 9; i < h; i += 55) bolt(p, x + round(w / 2), y + i)
  }
  function eaves(p: Pixels, m: Frame) {
    const { w } = m.g
    const { rect, patch, line, path, rand } = p
    rect(0, 0, w, 23, night)
    for (let x = -4; x < w; x += 28) {
      rect(x, 0, 25, 17, '#283849')
      rect(x, 1, 2, 17, '#586578')
      rect(x + 2, 14, 22, 2, '#12192b')
    }
    rect(0, 16, w, 4, '#465d6d')
    rect(0, 18, w, 1, steel)
    patch(0, 16, w, 5, ['#150e1c66', '#a9b3ac3c'], w / 5, 5)
    for (let x = 0; x < w; x += 119) {
      const d = rand(10) + 26
      path([x, 18, x + 21, d - 3, x + 46, d, x + 70, d - 1, x + 93, d - 5, x + 118, 18], ink, 2)
      line(x + 23, d - 2, x + 45, d + 1, '#9a756e')
    }
  }
  function frost(p: Pixels, x: number, y: number, w: number, level: boolean) {
    const { rect, patch, rand, line } = p
    rect(x, y, w, 4, '#6685a8')
    patch(x, y - 2, w, 5, ['#cfddfa', '#f1ebef', '#b1ccef'], w / 2, 10, 2)
    for (let j = 0; j < w / 13; j++) {
      const u = x + rand(w),
        n = 4 + rand(level ? 18 : 8)
      line(u, y + 3, u, y + n, '#c3d9f4d3', 2)
      line(u + 1, y + 3, u + 1, y + n - 1, '#fff5da90')
    }
  }
  function sparrow(p: Pixels, x: number, y: number, t: number, hop: boolean) {
    const { ellipse, shape, rect, line } = p
    p.placed(x, y - (hop ? round(Math.abs(Math.sin(t * 0.012)) * 6) : 0), 1, () => {
      line(-2, -4, -2, -1, bronze, 2)
      line(4, -4, 4, -1, bronze, 2)
      rect(-4, -1, 4, 1, ink)
      rect(2, -1, 4, 1, ink)
      shape([5, -13, 23, -17, 19, -10, 8, -7], ink)
      shape([5, -11, 21, -16, 17, -12, 7, -8], '#715041')
      ellipse(0, -12, 12, 10, ink)
      ellipse(0, -12, 10, 9, '#935332')
      ellipse(-3, -10, 8, 6, '#efc790')
      ellipse(-6, -19, 8, 7, ink)
      ellipse(-6, -19, 7, 6, '#be703a')
      rect(-13, -20, 13, 4, '#341f27')
      rect(-11, -16, 9, 3, pearl)
      rect(-11, -19, 2, 2, pearl)
      rect(-5, -16, 3, 2, ink)
      shape([-13, -19, -19, -17, -13, -15], lamp)
      ellipse(5, -11, 7, 4, '#5c382e')
      line(1, -14, 8, -13, '#f2b76c', 2)
      line(2, -12, 9, -11, '#be7a44')
      if (hop && t % 320 < 150) {
        shape([2, -13, 17, -29, 14, -15, 7, -11], '#7c4b34')
        line(3, -13, 15, -25, lamp)
      }
    })
  }
  function keeper(p: Pixels, x: number, y: number, k: number, m: Frame, t: number) {
    p.placed(x, y, k, () => {
      const { ellipse, rect, shape, path, line, halo } = p
      const blink = t % 3400 > 3230
      const chat = m.nudge === 'clerk'
      shape([-54, 7, -51, -26, -43, -40, -20, -49, 17, -49, 43, -40, 53, -17, 55, 7], night)
      shape([-50, 4, -47, -24, -39, -37, -23, -43, 15, -45, 40, -37, 49, -15, 51, 5], '#174045')
      shape(
        [-46, -24, -37, -37, -24, -42, 16, -42, 39, -36, 43, -24, 27, -33, 26, 2, -28, 2, -31, -32],
        '#2e7471'
      )
      path([-46, -19, -42, -31, -35, -36, -26, -40], '#80aea0', 2)
      path([32, -32, 40, -14, 44, -14, 37, -21, 33, -13, 47, -8], '#0d293c', 2)
      path([-33, -32, -38, -12, -44, -11, -36, -22, -35, -14, -45, -8], '#0d293c', 2)
      rect(1, -31, 2, 31, night)
      for (let j = -27; j < 0; j += 8) rect(3, j, 3, 3, '#d2b77e')
      rect(-24, -24, 19, 12, ink)
      rect(-23, -23, 17, 9, '#edc78a')
      rect(-20, -20, 10, 2, '#945044')
      rect(-20, -17, 12, 1, bronze)
      shape([-28, -52, 25, -52, 30, -38, 14, -26, -14, -27, -31, -40], night)
      shape([-27, -50, 21, -50, 26, -40, 13, -29, -13, -29, -28, -40], rust)
      path([-23, -40, -10, -33, 9, -33, 23, -43], '#e7833e', 3)
      rect(12, -37, 14, 30, ink)
      rect(14, -36, 10, 26, rust)
      for (let j = -29; j < -11; j += 6) rect(14, j, 10, 2, lamp)
      ellipse(-1, -67, 34, 30, night)
      ellipse(-3, -65, 28, 27, '#a85336')
      ellipse(-4, -68, 26, 24, '#e58e5c')
      ellipse(-7, -67, 21, 21, '#ffc888')
      for (const i of [-1, 1]) {
        const xx = 28 * i
        ellipse(xx, -64, 6, 7, night)
        ellipse(xx, -64, 4, 5, '#d47953')
        rect(xx - 2, -65, 4, 3, '#9c4932')
        rect(xx - 5, -82, 10, 15, ink)
        rect(xx - 4, -77, 7, 13, '#7a6765')
        rect(xx - 2, -78, 3, 10, '#d2be99')
      }
      const u = m.nudge === 'bird' || m.match ? -1 : 1
      for (const a of [-17, 9]) {
        path([a - 5, -76, a + 1, -78, a + 9, -77], '#443338', 3)
        rect(a - 6, -71, 19, 13, ink)
        rect(a - 4, -69, 15, 9, '#e69960')
        rect(a - 4, -69, 15, 6, '#ffe0a0')
        line(a - 3, -69, a - 3, -62, '#fff6c2', 2)
        rect(a + 2 + u, blink ? -65 : -68, 4, blink ? 2 : 6, night)
        rect(a - 4, -56, 13, 3, '#c9694d')
      }
      rect(-6, -68, 10, 3, ink)
      shape([-7, -65, -2, -66, 1, -60, -2, -57, -8, -59], bronze)
      rect(-7, -62, 6, 3, '#f38f58')
      ellipse(-3, -50, 16, 6, '#3d2b2d')
      ellipse(-3, -49, 6, chat && t % 340 < 170 ? 4 : 1, chat ? '#f69a6d' : ink)
      shape(
        [-21, -48, -17, -54, -9, -55, -5, -58, 1, -55, 8, -56, 16, -50, 17, -46, 4, -51, -3, -51, -13, -49],
        '#fae2b4'
      )
      path([-12, -43, -5, -40, 4, -41, 9, -46], '#dbb485', 3)
      ellipse(-1, -91, 33, 18, night)
      ellipse(-1, -92, 30, 18, '#a43628')
      ellipse(-4, -94, 26, 15, '#ce522e')
      for (let u = -26; u < 27; u += 6) line(u, -91, round(u * 0.73), -101, '#962f28', 2)
      path([-24, -99, -13, -106, 0, -108, 11, -106], '#fc9950', 2)
      rect(-37, -93, 72, 14, night)
      rect(-34, -91, 66, 10, '#772d26')
      rect(-33, -90, 62, 7, '#d65d30')
      for (let u = -31; u < 31; u += 4) rect(u, -89, 1, 6, '#f59b48')
      rect(-36, -82, 67, 2, '#4e262c')
      rect(8, -92, 15, 12, ink)
      rect(10, -91, 11, 9, '#dbbc78')
      rect(12, -89, 6, 3, rust)
      rect(13, -86, 4, 2, rust)
      for (const i of [-1, 1]) {
        const xx = i * 28
        ellipse(xx, -3, 19, 10, night)
        ellipse(xx, -4, 16, 8, '#965236')
        ellipse(xx - 2, -5, 13, 6, '#d98c54')
        rect(xx - 14, -6, 12, 3, '#f7b968')
        for (let j = -9; j <= 9; j += 6) rect(xx + j, -4, 1, 5, '#76402f')
      }
      halo(-20, -100, 63, '#ffbf510c')
    })
  }
  function bag(p: Pixels, x: number, y: number, k: number, open: boolean, paper: boolean) {
    p.placed(x, y, k, () => {
      const { rect, ellipse, path, line, shape, patch } = p
      ellipse(2, 33, 50, 6, '#0b122395')
      path([-24, -17, -20, -36, -13, -43, 8, -43, 18, -39, 25, -18], night, 9)
      path([-24, -17, -20, -36, -13, -43, 8, -43, 18, -39, 25, -18], '#64382e', 5)
      path([-25, -18, -21, -36, -13, -44, 8, -44, 18, -40, 25, -18], '#e09758', 2)
      rect(-46, -18, 91, 50, night)
      rect(-41, -22, 81, 58, night)
      rect(-44, -16, 87, 45, '#84402c')
      rect(-39, -20, 77, 53, '#b16031')
      rect(-35, -17, 67, 46, '#dc8e3a')
      rect(-34, 7, 64, 21, '#bd652e')
      patch(-32, 4, 60, 18, ['#5b211d33', '#ffd57543'], 32, 3)
      if (paper) {
        rect(-32, -34, 28, 17, '#cec6b4')
        ellipse(-18, -34, 14, 5, pearl)
        ellipse(-18, -34, 6, 3, bronze)
        rect(-26, -31, 5, 14, '#fff7df')
      }
      if (open) {
        rect(7, -29, 20, 11, ink)
        for (let i = 0; i < 4; i++) rect(9, -27 + i * 3, 16 + 3 * i, 2, i % 2 ? ice : '#3a7c8d')
      }
      shape([-42, -20, 36, -20, 35, -4, 24, 7, -28, 7, -41, -4], ink)
      shape([-40, -18, 34, -18, 33, -5, 23, 4, -26, 4, -38, -5], '#e69d36')
      path([-39, -16, 32, -16, 31, -7], '#ffd677', 2)
      line(-27, 1, 24, 1, '#815335', 1, 2)
      for (const x of [-28, 18]) {
        rect(x, -20, 9, 49, '#562b24')
        rect(x + 2, -19, 5, 44, '#965032')
        rect(x + 2, -17, 2, 40, '#bf7742')
        rect(x - 1, 2, 11, 9, ink)
        rect(x, 3, 9, 6, lamp)
        rect(x + 2, 4, 5, 3, '#87412d')
        rect(x + 4, 4, 1, 4, pearl)
        rect(x + 2, 17, 5, 1, '#331f23')
      }
      rect(-14, -10, 22, 9, ink)
      rect(-13, -9, 20, 7, '#ffdb97')
      rect(-10, -7, 4, 3, rust)
      rect(-4, -7, 8, 1, bronze)
      rect(-4, -5, 6, 1, bronze)
      rect(-9, 12, 14, 14, night)
      rect(-8, 13, 12, 12, '#47758c')
      rect(-5, 16, 2, 6, pearl)
      rect(-3, 20, 5, 2, pearl)
    })
  }
  function change(p: Pixels) {
    const { ellipse, rect } = p
    for (const [i, j] of [
      [-11, 0],
      [11, 4],
    ] as const) {
      ellipse(i, j + 2, 15, 14, ink)
      ellipse(i, j + 1, 14, 13, bronze)
      ellipse(i, j, 14, 13, '#eb9e35')
      ellipse(i, j - 1, 12, 11, '#ffe88c')
      ellipse(i, j, 10, 10, '#b2672b')
      ellipse(i, j + 1, 10, 9, '#f1b138')
      rect(i - 2, j - 6, 5, 13, '#aa5922')
      rect(i - 5, j - 4, 3, 2, '#aa5922')
      rect(i - 5, j + 6, 11, 2, '#aa5922')
      rect(i - 2, j - 6, 3, 11, pearl)
      rect(i - 5, j - 5, 4, 2, pearl)
      rect(i - 5, j + 5, 9, 1, pearl)
      rect(i - 9, j - 10, 6, 2, pearl)
    }
  }
  function money(p: Pixels, x: number, y: number, k: number, id: string, active: boolean) {
    p.placed(x, y, k, () => {
      const { rect, ellipse, line, shape, halo } = p
      if (id === 'mobile') {
        ellipse(1, 29, 28, 6, '#090e2171')
        rect(-19, -34, 38, 70, night)
        rect(-22, -31, 44, 64, night)
        rect(-20, -30, 40, 61, '#485564')
        rect(-17, -29, 34, 56, ink)
        rect(-16, -26, 32, 50, active ? '#abecdc' : '#21354e')
        if (active) {
          rect(-16, -26, 32, 9, '#118777')
          rect(-12, -23, 13, 2, pearl)
          rect(7, -23, 6, 2, pearl)
          rect(-13, -13, 26, 26, pearl)
          for (let i = -10; i <= 10; i += 2)
            for (let j = -10; j <= 10; j += 2)
              if (((i + 17) * 33 + j * 17 + i * j) % 11 < 5) rect(i, j, 2, 2, ink)
          for (const [a, b] of [
            [-11, -11],
            [4, -11],
            [-11, 4],
          ] as const) {
            rect(a, b, 7, 7, ink)
            rect(a + 1, b + 1, 5, 5, pearl)
            rect(a + 2, b + 2, 3, 3, ink)
          }
          for (let i = -11; i < 12; i += 3) rect(i, 16, i % 2 ? 1 : 2, 5, ink)
          halo(0, 0, 36, '#7fffe126')
        } else {
          rect(-8, -4, 16, 9, ice)
          rect(-6, -2, 12, 5, ink)
          rect(-6, -2, 2, 5, rust)
        }
        rect(-4, 29, 8, 1, ice)
        rect(-5, -32, 10, 1, steel)
      } else {
        ellipse(0, 24, 40, 6, '#090e2188')
        shape([-37, -17, -34, -22, 34, -22, 37, -16, 37, 19, 33, 24, -34, 24, -37, 20], night)
        rect(-34, -19, 67, 40, '#61352f')
        rect(-34, -18, 67, 2, '#cb8049')
        line(-31, 18, 29, 18, '#f1b675', 1, 2)
        rect(-34, -7, 67, 5, '#311c24')
        rect(-30, -25, 57, 15, ink)
        rect(-28, -24, 53, 12, '#6e927e')
        rect(-28, -22, 51, 2, '#e7d6aa')
        rect(-27, -16, 8, 5, pearl)
        for (let j = -1; j < 2; j++) rect(12 + j * 3, -20, 1, 8, '#18545a')
        rect(-29, -9, 55, 1, '#d79c5d')
        if (active) change(p)
      }
    })
  }
  function cabinet(p: Pixels, m: Frame) {
    const { desk, sign, w, wall, top, clerk, slim } = m.g
    const { rect, patch, line, ellipse } = p
    beam(p, wall - 4, 0, 10, desk)
    beam(p, w - 12, 0, 11, desk)
    chrome(p, wall + 8, desk - 73, w - wall - 23, 6)
    wood(p, wall, desk - 52, w - wall, 55)
    if (slim) {
      plate(p, wall + 7, desk - 46, w - wall - 14, 30)
    } else {
      plate(p, wall + 21, desk - 45, w - wall - 41, 30)
      for (let q = wall + 11; q < w - 8; q += 9) rect(q, desk - 8, 5, 7, bronze)
      const x = w - 25
      rect(x - 21, desk - 108, 22, 4, ink)
      rect(x - 26, desk - 110, 6, 31, night)
      rect(x - 26, desk - 80, 18, 4, night)
      rect(x - 15, desk - 125, 29, 74, ink)
      rect(x - 13, desk - 119, 25, 65, rust)
      rect(x - 12, desk - 123, 23, 8, '#cfb17a')
      rect(x - 11, desk - 116, 3, 56, '#f58843')
      rect(x - 6, desk - 115, 3, 56, '#de6341')
      rect(x + 5, desk - 115, 6, 56, '#7d2626')
      rect(x - 13, desk - 97, 25, 17, '#ffdf90')
      rect(x - 12, desk - 58, 24, 3, '#e5b679')
      ellipse(x, desk - 89, 5, 6, rust)
      bolt(p, x, desk - 89)
      const shelf = wall + 13
      plate(p, shelf, desk - 90, 43, 32, '#3e2925', '#905441', '#dbaa7c')
      for (const [q, n] of [
        [11, 16],
        [20, 34],
        [27, 23],
      ] as const) {
        rect(shelf + q, desk - 89 - n, 4, n, night)
        rect(shelf + q + 1, desk - 88 - n, 2, n - 2, n === 34 ? lamp : ice)
      }
      line(shelf, desk - 76, shelf + 42, desk - 76, '#873b26', 3)
      patch(shelf + 4, desk - 70, 31, 6, ['#cd7c48c4', '#321b2561'], 20, 3)
    }
    spot(p, clerk, top - 21, slim ? 0.76 : 1.2)
    frost(p, wall + 5, sign - 24, w - wall - 15, m.weather.temp < 0)
  }
  function clerkArt(p: Pixels, m: Frame, t: number) {
    const { desk, clerk, slim, w, wall, sign } = m.g
    const k = min((w - wall - 12) / 110, 1.35, (desk - sign - 85) / 111)
    keeper(p, clerk, desk - 57, k, m, t)
    sparrow(p, clerk + (m.nudge === 'bird' ? -11 : 10), desk - 57 - 109 * k, t, m.nudge === 'bird')
    p.rect(wall + 1, desk - 55, w - wall - 2, 3, ink)
    p.rect(wall + 1, desk - 53, w - wall - 2, 2, '#e3a66a')
    if (!slim) {
      p.rect(clerk - 29, desk - 58, 47, 5, ink)
      p.rect(clerk - 28, desk - 57, 45, 3, pearl)
    }
  }
  function doors(p: Pixels, m: Frame) {
    const { w, h, desk, wall, top, sign, middle, slim, elbow } = m.g
    const { rect, fade, rand, patch, ellipse, path, halo, line } = p
    const tone = [1, 13, 2, 6, 18, 9, 17, 21, 7].includes(m.s.loc) ? 1 : m.s.loc % 2 ? 0 : 2
    tiles(p, 0, 0, wall, desk + 16, tone)
    const dx = round(wall * 0.37)
    for (const [id, i] of [
      ['A', -1],
      ['B', 1],
    ] as const) {
      const cx = middle + i * round(wall * 0.195),
        x = cx - round(dx / 2)
      const tall = desk - top + 13
      const free = deps.Waterpost.free(m.s, m.p, id)
      const shades =
        tone === 2
          ? ['#1e4653', '#296779', '#3a8990', '#b0ccbe']
          : tone === 0
            ? ['#4f2b29', '#714338', '#ac5939', '#eb9e64']
            : ['#123446', '#215362', '#2e7782', '#86a3a2']
      rect(x - 3, top - 4, dx + 6, tall + 2, night)
      rect(x - 1, top - 4, dx + 1, 5, '#86796d')
      rect(x, top + 2, dx, tall, shades[0])
      rect(x + 4, top + 4, dx - 9, tall - 4, shades[2])
      rect(x + 5, top + 5, dx - 12, 2, shades[3])
      rect(x + 6, top + 6, 2, tall - 6, shades[3])
      for (let j = x + 9; j < x + dx - 11; j += 6) {
        rect(j, top + 8, 2, tall - 8, '#15273b36')
        rect(j + 2, top + 8, 1, tall - 8, '#b6ded220')
      }
      patch(x + 4, top + 10, dx - 12, tall - 11, ['#091c343b', '#fff8c238', '#c06d4954'], (dx * tall) / 52, 2, 4)
      const upper = top + 33,
        bottom = round(max(upper + 23, m.g.hook - 16))
      rect(x + 12, upper, dx - 24, bottom - upper, night)
      fade(
        x + 15,
        upper + 2,
        dx - 30,
        bottom - upper - 4,
        free ? '#bdccc1' : '#839db0',
        free ? '#f7c68c' : '#62798a'
      )
      patch(x + 15, upper + 2, dx - 30, bottom - upper - 4, ['#fff3ca35', '#1217391f', '#d2e8ef3c'], dx * 2, 2, 2)
      for (let j = x + 16; j < x + dx - 16; j += 6) {
        rect(j, upper + 2, 2, bottom - upper - 4, '#fff1b44b')
        rect(j + 3, upper + 2, 1, bottom - upper - 4, '#0a183e36')
      }
      for (const z of [upper + 3, bottom - 4]) rect(x + 14, z, dx - 28, 1, '#191b2c9e')
      const r = cx - dx * 0.315
      rect(r - 2, top + 8, dx * 0.63 + 4, 22, night)
      rect(r, top + 9, dx * 0.63, 18, free ? '#0f634f' : '#682e36')
      const led = free ? green : red
      rect(r + 1, top + 10, dx * 0.63 - 2, 1, led)
      rect(r + 1, top + 25, dx * 0.63 - 2, 1, free ? '#378580' : '#994031')
      halo(cx, top + 19, dx * 0.43, free ? '#39ffb427' : '#ff61581a')
      const x1 = cx + round(i * dx * 0.414)
      for (const j of [top + 35, desk - 43]) {
        rect(x1 - 6, j, 11, 14, ink)
        chrome(p, x1 - 4, j + 1, 7, 12, true)
        bolt(p, x1, j + 5)
      }
      for (let j = 0; j < 6; j++) {
        const a = cx + rand(dx * 0.5) - dx * 0.25,
          b = top + 76 + rand(15)
        line(a, b, a + 3, b + 1, '#e1c78666')
      }
      fade(x + 2, top + 43, dx - 4, tall - 44, '#0f173006', '#0c132a96')
      const box = round(m.g.hook)
      rect(x + 10, box + 2, dx - 21, 44, shades[0])
      rect(x + 13, box + 5, dx - 27, 38, shades[1])
      rect(x + 11, box + 2, dx - 22, 2, shades[3])
      rect(x + 11, box + 41, dx - 22, 2, shades[0])
      rect(cx - 8, box - 11, 16, 14, night)
      rect(cx - 6, box - 10, 12, 11, free ? '#e9b357' : steel)
      bolt(p, cx, box - 6)
      path([cx, box, cx - 1, box + 8, cx + 7, box + 11, cx + 10, box + 5], night, 6)
      path([cx, box, cx - 1, box + 8, cx + 7, box + 11, cx + 10, box + 5], free ? '#fdcc63' : ice, 3)
      if (!free) {
        rect(cx - 15, box + 11, 33, 19, ink)
        rect(cx - 13, box + 13, 29, 15, '#92362d')
        rect(cx - 11, box + 19, 25, 3, pearl)
      } else if (m.p.hook === id) bag(p, cx, box + 28, min(dx / 102, 0.65), true, m.p.kind === 'paper')
      else halo(cx, box + 6, 34, '#ffcb5a44')
      const knob = cx - i * round(dx * 0.302)
      rect(knob - 4, box + 9, 9, 21, night)
      chrome(p, knob - 2, box + 11, 5, 17, true)
      chrome(p, i === 1 ? knob : knob - 11, box + 16, 13, 5)
      ellipse(knob, box + 18, 2, 2, lamp)
    }
    beam(p, 0, 0, slim ? 5 : 12, desk)
    if (!slim) {
      const mop = round(wall * 0.051)
      line(mop - 4, desk - 4, mop + 7, desk - 107, ink, 5)
      line(mop - 4, desk - 4, mop + 7, desk - 107, '#b7794c', 3)
      rect(mop - 3, desk - 53, 6, 12, '#a24837')
      for (let i = -7; i <= 7; i++)
        line(mop - 4 + i, desk - 19, mop - 5 + i * 2, desk + rand(6), i % 2 ? ice : steel)
      chrome(p, mop - 13, desk - 22, 19, 5)
    }
    cabinet(p, m)
    eaves(p, m)
    plate(p, middle - min(133, round(wall * 0.4)), sign - 15, min(266, round(wall * 0.4) * 2), 31)
    if (!slim) for (const x of [wall * 0.114, wall * 0.88]) spot(p, x, sign - 14, 0.84)
    wood(p, 0, desk + 10, w, h - desk)
    const wide = round(min(elbow - 28, wall * 0.66))
    const x = elbow - wide
    rect(x - 11, desk - 18, 19, 46, night)
    chrome(p, x - 9, desk - 13, 15, 37, true)
    ellipse(x - 1, desk - 14, 9, 4, ink)
    ellipse(x - 1, desk - 15, 7, 3, '#bfcbd0')
    rect(elbow - 32, desk - 39, 64, 64, night)
    chrome(p, elbow - 30, desk - 35, 60, 57, true)
    rect(elbow - 24, desk - 36, 48, 51, '#214158')
    for (let i = -16; i <= 16; i += 5) rect(elbow + i, desk + 1, 3, 11, night)
    rect(elbow - 35, desk - 60, 70, 53, night)
    rect(elbow - 32, desk - 58, 64, 48, '#375267')
    rect(elbow - 32, desk - 58, 64, 3, '#acc2cc')
    rect(elbow - 29, desk - 53, 58, 18, night)
    rect(elbow - 26, desk - 31, 52, 15, m.p.fare ? '#4de2b4' : '#e3a459')
    rect(elbow - 23, desk - 29, 46, 10, bronze)
    rect(elbow - 21, desk - 27, 42, 6, night)
    rect(elbow - 16, desk - 23, 32, 1, '#647a88')
    if (m.p.fare === 'paper') ellipse(elbow, desk - 25, 12, 3, lamp)
    if (m.p.fare === 'mobile') rect(elbow - 18, desk - 25, 36, 2, green)
    halo(elbow, desk - 26, 32, m.p.fare ? '#8affe034' : '#ffc86847')
    rect(elbow - 24, desk + 17, 48, 7, steel)
    bolt(p, elbow - 18, desk + 20)
    bolt(p, elbow + 18, desk + 20)
  }
  function tray(p: Pixels, m: Frame, t: number) {
    const { g, p: b } = m
    const { w, desk, slim } = g
    const { ellipse, rect, shape, line } = p
    const x = round(w * 0.431),
      y = desk + (slim ? 67 : 52)
    p.placed(x, y, slim ? 0.72 : 1, () => {
      ellipse(0, 13, 41, 9, '#140f2150')
      shape([-37, -19, 36, -19, 42, 18, 39, 24, -39, 24, -43, 18], night)
      shape([-35, -17, 34, -17, 40, 19, 37, 22, -37, 22, -40, 19], '#8f522d')
      shape([-35, -16, 34, -16, 39, 17, 36, 20, -37, 20, -39, 17], '#d5a058')
      shape([-31, -12, 30, -12, 34, 14, -35, 14], '#603c32')
      shape([-28, -7, 29, -7, 32, 13, -32, 13], '#85553a')
      line(-34, -16, 34, -16, '#f4cd85', 2)
      line(-32, 13, 29, 13, '#f4cd85')
      for (let j = 0; j < 24; j++)
        rect(-26 + ((j * 13) % 52), -6 + ((j * 3) % 17), 2, 1, j % 2 ? '#50292280' : '#f7dba650')
      if (b.hook) {
        rect(-23, -27, 25, 36, '#251d2e70')
        rect(-24, -29, 25, 36, '#ffdfab')
        rect(-23, -28, 23, 4, '#a45436')
        rect(-20, -21, 15, 1, bronze)
        for (let n = 0; n < 3; n++) rect(-20, -17 + 3 * n, 18 - n * 4, 1, '#ce925d')
        rect(-19, -5, 15, 8, '#37756a')
        rect(-17, -2, 10, 2, '#fff3bb')
      }
      if (b.fare) {
        const a = b.fare === 'mobile' ? '#3bbaa2' : '#f7b454'
        ellipse(14, -2, 12, 13, night)
        ellipse(14, -3, 11, 11, a)
        ellipse(14, -3, 9, 9, '#4b3033')
        ellipse(14, -3, 8, 8, a)
        p.path([9, -4, 13, -1, 19, -7], ink, 2)
        if (t % 2300 > 1870) {
          rect(4, -11, 8, 2, pearl)
          rect(7, -14, 2, 8, pearl)
        }
      }
    })
  }
  function turn(p: Pixels, m: Frame, a: number) {
    const { elbow, desk, wall } = m.g
    const { line, ellipse, path, rect } = p
    const wide = round(min(elbow - 28, wall * 0.66))
    const x = elbow - 30,
      y = desk + 1
    const end = x - round((wide - 35) * Math.cos(a)),
      dy = -round(Math.sin(a) * 55)
    line(x, y, end, y + dy, night, 17)
    line(x, y, end, y + dy, '#292936', 14)
    for (let i = 8; i < x - end - 7; i += 21) {
      const n = round((dy * i) / (x - end))
      for (let j = 0; j < 8; j++) line(x - i - j, y + n - 6, x - i - j - 6, y + n + 5, '#e99a3d', 2)
    }
    line(x, y - 6, end, y - 6 + dy, '#ffeba288', 2)
    line(x, y + 6, end, y + 6 + dy, '#121626a4', 2)
    rect(end - 4, y + dy - 8, 7, 16, ink)
    rect(end - 2, y + dy - 7, 3, 14, ice)
    ellipse(x, y, 16, 16, ink)
    ellipse(x, y, 14, 14, steel)
    ellipse(x, y, 11, 11, night)
    bolt(p, x, y)
    if (m.p.hook && m.p.fare) {
      const g = (x + end) / 2
      path([g - 6, y - 11 + dy / 2, g, y - 17 + dy / 2, g + 6, y - 11 + dy / 2], green, 3)
      p.halo(g, y, 35, '#4dffc135')
    }
  }
  function foreground(p: Pixels, m: Frame, t: number) {
    const { desk, bag: x, cash, phone, slim } = m.g
    const k = slim ? 0.8 : 1,
      y = desk + (slim ? 63 : 52)
    const grab = m.drag?.id
    tray(p, m, t)
    if (!m.p.hook && grab !== 'bag') bag(p, x, y, k, true, m.p.kind === 'paper')
    if (grab !== 'mobile') money(p, phone, y, k, 'mobile', deps.Waterpost.payment(m.s, 'mobile'))
    money(p, cash, y, k, 'paper', grab !== 'paper' && deps.Purse.notes(m.s) >= 200 && m.p.fare !== 'paper')
    turn(
      p,
      m,
      m.drag?.id === 'push' ? max(0, min(1.28, (m.drag.start.y - m.drag.y) / 42)) : m.press === 'push' ? 0.14 : 0
    )
    clerkArt(p, m, t)
    if (m.drag) {
      const { x, y, id } = m.drag
      const { wall, hook, elbow, middle } = m.g
      if (id === 'bag') {
        const at = middle + round(wall * 0.195) * (x < middle ? -1 : 1)
        const lock = Math.abs(x - at) < wall * 0.12 && Math.abs(y - hook) < 40
        bag(p, lock ? at : x, lock ? hook + 29 : y + 16, lock ? min(k, 0.68) : k, true, m.p.kind === 'paper')
      } else if (id === 'paper' || id === 'mobile') {
        const valid = deps.Waterpost.payment(m.s, id)
        const near = Math.abs(x - elbow) < 49 && Math.abs(y - desk + 34) < 40
        if (id === 'paper' && valid) {
          p.placed(near ? elbow : x, near ? desk - 25 : y, k, () => change(p))
        } else money(p, x, y, k, id, valid)
        if (near && valid) {
          const scan = desk - 30 + round(Math.sin(t / 87) * 6)
          p.halo(elbow, scan, 42, '#68ffc75e')
          p.rect(elbow - 22, scan, 44, 2, green)
        }
      }
    }
  }
  function hands(p: Pixels, x: number, y: number, k: number, phase: string, open: boolean, t: number) {
    const { ellipse, rect, shape, path, placed } = p
    for (const side of [-1, 1])
      placed(x + side * 17 * k, y, k, () => {
        p.ctx.scale(side, 1)
        shape([-10, 17, 8, 15, 22, 24, 44, 100, -1, 100], night)
        shape([-8, 29, 10, 20, 18, 25, 40, 100, 2, 100], '#27506a')
        path([10, 22, 16, 28, 22, 47, 24, 65, 29, 70, 31, 85], '#638ca1', 4)
        path([1, 33, 15, 48, 1, 41, 9, 56], '#162f4b', 3)
        rect(-8, 20, 25, 18, ink)
        rect(-6, 23, 22, 13, '#496278')
        for (let i = -4; i < 15; i += 4) rect(i, 23, 2, 12, '#7f94a2')
        rect(-6, 33, 22, 2, '#d88338')
        const skin = open ? '#d58148' : '#e79566'
        for (let i = 0; i < 4; i++) {
          const a = -13 + i * 8,
            z = -[31, 36, 33, 26][i] + (open ? 4 : 0)
          rect(a, z, 10, 36, ink)
          rect(a + 1, z - 2, 8, 3, ink)
          rect(a + 1, z + 1, 8, 37, skin)
          rect(a + 2, z, 6, 19, '#fbc38c')
          rect(a + 3, z + 2, 4, 4, '#ffe0a2')
          rect(a + 2, z + 11, 5, 1, '#bd6749')
        }
        shape([-13, -11, 21, -11, 20, 8, 13, 23, -8, 23, -16, 15, -24, 0, -21, -7], ink)
        shape([-12, -13, 19, -13, 18, 8, 12, 21, -7, 21, -14, 14, -22, 0, -20, -5], skin)
        shape([-11, -11, 15, -11, 14, 8, 9, 15, -9, 14, -21, 0, -19, -5, -10, 0], '#f2b07c')
        path([-12, 9, -4, 2, 4, 0, 11, 1], '#c06d4d', 2)
        path([-21, -3, -16, -1, -10, 4], '#ffe6a6', 2)
        if (phase === 's')
          for (let i = 0; i < 16; i++) {
            const dx = ((i * 9) % 23) - 10,
              dy = ((i * 13) % 37) - 23,
              r = (i % 5) + 2
            ellipse(dx, dy, r, r, '#8fb9bd')
            ellipse(dx, dy - 1, r - 1, r - 1, '#cbe6dc')
            rect(dx - 1, dy - 2, 2, 2, pearl)
          }
        else if (phase === 'w')
          for (let i = 0; i < 7; i++) {
            rect(((i * 17) % 23) - 12, ((round(t / 55) + i * 7) % 35) - 23, 2, 4, '#fff3cea8')
          }
      })
  }
  function stream(p: Pixels, x: number, y: number, end: number, t: number, mist = 0) {
    const { rect, line, ellipse } = p
    const n = round(t / 34)
    for (let i = -4; i <= 4; i++) {
      line(x + i, y, x + i + round(Math.sin(i + n) * 2), end, i % 2 ? '#9cfff9a1' : '#399fc4bc')
      const a = y + ((i * 29 + n * 6 + 930) % max(1, end - y - 8))
      rect(x + i, a, 2, 5, i % 2 ? ice : '#b6ffef')
    }
    ellipse(x, end, 13, 3, '#aeffff93')
    for (let i = 0; i < 12 + mist; i++) {
      const u = ((n + 15 * i) % 21) / 21
      rect(
        x + (i % 2 ? -1 : 1) * (4 + u * ((i % 7) + 2) * 4),
        end - 58 * u * (1 - u) + u * u * 15,
        2,
        2,
        i % 3 ? ice : '#61c2d0'
      )
    }
  }
  function washing(p: Pixels, m: Frame) {
    const { rect, patch, ellipse, path, line, fade, shape, halo } = p
    const { s, g } = m,
      { w, h, desk, wind, rack, bowl, soap, slim, top } = g
    tiles(p, 0, 0, w, desk + 65, s.loc % 3)
    const far = round(w * 0.545)
    plate(p, 4, top - 26, far - 8, desk - top - 30, '#303a51', '#897457', '#cfba87')
    const x = 12,
      y = top - 19,
      r = far - 23,
      b = desk - 65
    p.clip([x, y, r + x, y, r + x, b, x, b], () => {
      CampPixel.district(p, s, x, y, r, b - y, time.minute(s) < 990)
      fade(x, y, r, b - y, '#99bed354', '#153c53cb')
      shape([r * 0.35, y, r * 0.61, y, r * 0.32, b, 0, b], '#eafff020')
      line(x + round(r * 0.29), y, x + 5, b, '#eefaff4c', 4)
      patch(x, y, r, b - y, ['#bfe2ffff', '#fbf8f338', '#1413244f'], r, 2)
      for (const q of [round(r * 0.37), round(r * 0.8)]) beam(p, q, 0, 6, h)
      if (s.loc % 3 === 2) frost(p, x, y, r, true)
    })
    const mtop = top - 10
    const xx = round(w * 0.562)
    for (const [q, n] of [
      [xx, desk - 121],
      [rack, desk - 127],
    ] as const) {
      chrome(p, q - 5, 14, 10, n, true)
      for (let j = 0; j < 2; j++) chrome(p, q - 8, mtop + 28 * j, 16, 8)
    }
    wood(p, 0, desk + 47, w, h - desk)
    const left = 12,
      right = round(w * 0.56),
      span = right - left
    rect(0, desk - 9, w, 52, ink)
    fade(0, desk - 7, w, 52, '#ab8a74', '#544458')
    patch(0, desk - 5, w, 47, ['#39233550', '#fbbd892d', '#e2ceae4f'], w, 6)
    shape(
      [
        left,
        desk - 17,
        right,
        desk - 17,
        right + 9,
        desk + 32,
        right - 2,
        desk + 42,
        left + 2,
        desk + 42,
        left - 7,
        desk + 31,
      ],
      ink
    )
    shape(
      [
        left + 2,
        desk - 15,
        right - 2,
        desk - 15,
        right + 7,
        desk + 30,
        right - 3,
        desk + 40,
        left + 3,
        desk + 40,
        left - 5,
        desk + 30,
      ],
      '#93b0be'
    )
    rect(left - 3, desk + 28, span + 6, 6, '#607f92')
    rect(left, desk + 33, span, 4, '#324a65')
    rect(left, desk + 23, span, 4, '#dfdfd6')
    fade(left, desk - 15, span, 38, '#edede2', '#b0c5ce')
    const a = round((left + right) / 2)
    ellipse(a, desk + 6, round(span * 0.475), 17, pearl)
    ellipse(a, desk + 5, round(span * 0.46), 14, '#475e74')
    ellipse(a, desk + 8, round(span * 0.447), 12, '#708c9d')
    ellipse(a, desk + 12, round(span * 0.389), 7, '#b7cecd')
    ellipse(a, desk + 11, 11, 4, steel)
    ellipse(a, desk + 10, 9, 3, ink)
    for (let j = 0; j < 5; j++) rect(a - 6 + j * 3, desk + 9, 1, 4, ice)
    chrome(p, bowl + 10, desk - 71, 16, 59, true)
    chrome(p, bowl + 5, desk - 21, 26, 7)
    chrome(p, bowl - 9, desk - 78, 38, 16)
    chrome(p, bowl - 8, desk - 63, 16, 10, true)
    rect(bowl - 4, desk - 55, 10, 3, ink)
    rect(bowl - 3, desk - 55, 6, 2, green)
    plate(p, soap - 23, desk - 118, 46, 68, '#764023', '#e89335', '#fddf92')
    rect(soap - 14, desk - 104, 28, 37, ink)
    rect(soap - 12, desk - 102, 24, 32, '#ffd582')
    rect(soap - 11, desk - 94, 21, 23, '#f08334')
    for (let i = 0; i < 7; i++) ellipse(soap - 8 + i * 3, desk - 93 + (i % 3), 2, 2, pearl)
    rect(soap - 8, desk - 52, 17, 8, ink)
    rect(soap - 5, desk - 51, 11, 6, ice)
    const d = min(60, round(w * 0.102))
    plate(p, wind - d, desk - 129, d * 2, 102, '#3e586f', '#a7bac0', '#d6e1cf')
    rect(wind - d + 4, desk - 46, d * 2 - 8, 12, night)
    for (let q = wind - d + 6; q < wind + d - 6; q += 5) rect(q, desk - 45, 3, 10, steel)
    for (let i = 0; i < 6; i++) {
      const off = i < 3 ? i : 5 - i
      const width = d - 16 + off * 2
      rect(wind - width, desk - 98 + i * 5, width * 2, 3, '#445a6a')
      rect(wind - width, desk - 96 + i * 5, width * 2, 1, '#ecf2dd')
    }
    rect(wind - 10, desk - 63, 20, 6, night)
    rect(wind - 8, desk - 61, 16, 2, red)
    halo(wind, desk - 59, 22, '#f58c425e')
    const hook = desk - 89
    wood(p, rack - (slim ? 23 : 42), hook - 22, slim ? 46 : 84, 33)
    bolt(p, rack, hook - 12)
    path([rack, hook - 8, rack, hook + 4, rack + 6, hook + 4, rack + 9, hook], night, 5)
    path([rack, hook - 8, rack, hook + 4, rack + 6, hook + 4, rack + 9, hook], lamp, 2)
    bag(p, rack, hook + (slim ? 30 : 37), slim ? 0.56 : 0.85, true, false)
    eaves(p, m)
    for (const q of [w * 0.07, w * 0.49, w * 0.94]) spot(p, q, top - 45, slim ? 0.65 : 1)
    plate(p, round(w * 0.75) - min(84, round(w * 0.199)), top - 16, min(168, round(w * 0.398)), 29)
    if (!slim)
      for (let i = 0; i < 4; i++) {
        const a = 10 + i * 17,
          n = 24 + (i % 2) * 11
        rect(a, desk - n - 14, 14, n + 2, ink)
        rect(a + 1, desk - n - 12, 12, n - 2, i % 2 ? '#a45135' : '#298377')
        rect(a + 3, desk - n - 20, 8, 6, ice)
        rect(a + 1, desk - n + 1, 12, 7, pearl)
      }
  }
  function rinse(p: Pixels, m: Frame, t: number) {
    const { g, drag } = m,
      { w, desk, slim, soap, bowl, wind } = g
    const c = drag?.route?.at(-1) || m.p.hands
    const areas: Record<string, number> = { s: soap, w: bowl, d: wind }
    const x = drag?.id === 'palms' ? drag.x : areas[c] || round(w * 0.215)
    const y = drag?.id === 'palms' ? drag.y : desk + (c ? 9 : 56)
    const k = slim ? 0.74 : 1.35
    if (c === 'w') {
      stream(p, bowl, desk - 52, desk + 7, t)
      p.halo(bowl, desk - 25, 50, '#96f6ff43')
    } else if (c === 'd') {
      p.halo(wind, desk - 12, 58, '#ffbe573e')
      for (let i = -2; i < 3; i++) {
        const z = desk - 28 + ((round(t / 30) + i * 9 + 90) % 45)
        p.path(
          [wind + i * 9, z, wind + i * 10 + 3, z + 7, wind + i * 11 - 2, z + 15, wind + i * 12, z + 24],
          '#ffdd929e',
          2
        )
      }
    } else if (c === 's') p.ellipse(soap, desk - 40, 3, 4, pearl)
    hands(p, x, y, k, c, false, t)
    if (c === 'd') {
      p.rect(wind - 8, desk - 61, 16, 2, green)
      p.halo(wind, desk - 58, 24, '#58ffc747')
      for (let j = 0; j < 7; j++) {
        const r = (t / 35 + j * 13) % 50
        p.rect(wind - 25 + j * 9, desk - 34 + r, 1, 7, '#ffe7b484')
      }
    }
    if (c === 'w')
      for (let i = 0; i < 8; i++)
        p.rect(bowl - 22 + i * 6, y - 19 + ((round(t / 27) + i * 7) % 35), 2, 4, '#d3f5ffb8')
    sparrow(p, round(w * 0.68) - 6, desk - 132, t, m.nudge === 'bird')
  }
  function vessel(
    p: Pixels,
    x: number,
    y: number,
    k: number,
    ml: number,
    maxMl: number,
    flask: boolean,
    own: boolean,
    t: number,
    closed = false
  ) {
    const { rect, ellipse, line, patch } = p
    p.placed(x, y, k, () => {
      const w = flask ? 22 : 26,
        h = flask ? 73 : 44
      const base = 23,
        lip = base - h
      const level = round(((h - 7) * ml) / maxMl)
      const blue = flask ? '#358d82' : own ? '#5599ae' : '#e5dfc4'
      ellipse(2, base + 2, 38, 5, '#07112896')
      if (!flask) {
        ellipse(w + 3, 1, 19, 17, ink)
        ellipse(w + 3, 1, 16, 14, blue)
        ellipse(w + 3, 1, 13, 11, ink)
        ellipse(w + 3, 1, 11, 9, '#55433d')
      }
      rect(-w - 2, lip, w * 2 + 4, h, night)
      ellipse(0, base, w + 2, 5, night)
      ellipse(0, base - 2, w, 5, blue)
      rect(-w, lip, w * 2, h - 2, blue)
      rect(-w, lip, 4, h - 1, '#23344a69')
      rect(-w + 6, lip, 4, h + 1, '#ffffe468')
      rect(w - 10, lip, 5, h + 2, '#353a592b')
      rect(w - 6, lip, 6, h, '#1b2c4879')
      patch(-w + 2, lip + 3, w * 2 - 4, h - 5, ['#10112330', '#ffffcc48'], 65, 2)
      if (flask) {
        chrome(p, -w, lip - 4, w * 2, 8)
        chrome(p, -w - 1, base - 4, w * 2 + 2, 6)
        rect(w - 12, lip + 6, 5, h - 12, ink)
        rect(w - 11, lip + 6, 3, h - 12, bronze)
      } else {
        rect(-w, lip + 5, w * 2, 3, own ? '#f7c447' : '#b44d38')
        rect(-w, base - 4, w * 2, 2, own ? '#f7c447' : '#b44d38')
      }
      const a = flask ? 15 : w
      ellipse(0, lip - 3, a + 2, 6, night)
      ellipse(0, lip - 4, a, 5, flask ? steel : own ? lamp : rust)
      ellipse(0, lip - 4, a - 2, 4, pearl)
      ellipse(0, lip - 3, a - 4, 3, '#52647a')
      if (ml) ellipse(0, lip - 2, a - 6, 2, '#63cdde')
      const d = flask ? 6 : 10
      rect(-d - 1, lip + 6, d * 2 + 2, h - 10, ink)
      rect(-d, lip + 7, d * 2, h - 12, '#283b54')
      if (ml) {
        const height = min(h - 12, level)
        rect(-d, base - 5 - height, d * 2, height, '#309cb9')
        rect(-d, base - 5 - height, d * 2, 2, '#b8f3e7')
        rect(-d, base - 5 - height, 3, height, '#caffff56')
        for (let i = 0; i < 4; i++) {
          const ay = base - 6 - ((round(t / 50) + 5 * i) % max(1, height - 1))
          rect(((i * 7) % max(1, d * 2 - 3)) - d + 1, ay, 1, 1, pearl)
        }
      }
      for (let j = 0; j <= 4; j++) {
        const z = lip + 7 + round((j * (h - 13)) / 4)
        line(-d, z, -d + 3 + (j % 2 ? 0 : 2), z, pearl)
      }
      if (closed) {
        rect(-18, lip - 19, 36, 19, ink)
        rect(-16, lip - 18, 32, 16, '#984130')
        for (let i = -14; i < 15; i += 4) rect(i, lip - 16, 2, 12, '#d5673c')
        chrome(p, -17, lip - 4, 34, 5)
      }
    })
  }
  function dial(p: Pixels, x: number, y: number, r: number, n: number) {
    const { ellipse, line, rect } = p
    for (const [dx, c] of [
      [0, night],
      [2, steel],
      [4, ink],
      [6, '#efe2ba'],
    ] as const)
      ellipse(x, y, r - dx, r - dx, c)
    for (let i = 0; i < 11; i++) {
      const a = (i / 10 - 0.5) * 4.6
      const mark = r - 8
      line(
        x + mark * Math.sin(a),
        y - mark * Math.cos(a),
        x + (mark - 3) * Math.sin(a),
        y - (mark - 3) * Math.cos(a),
        i >= 8 ? rust : ink
      )
    }
    rect(x - 5, y + 7, 10, 2, steel)
    line(x, y, x + round((r - 11) * Math.sin(n)), y - round((r - 11) * Math.cos(n)), rust, 2)
    ellipse(x, y, 3, 3, ink)
    rect(x - 1, y - 2, 2, 2, pearl)
  }
  function valveArt(p: Pixels, x: number, y: number, warm: boolean, on: boolean) {
    const { rect, ellipse, path, halo, line } = p
    const c = warm ? rust : '#205d98',
      lit = warm ? '#fc9b4b' : '#67e4fb'
    ellipse(x, y, 23, 23, night)
    ellipse(x, y - 1, 21, 21, '#b77a44')
    ellipse(x, y, 19, 19, ink)
    ellipse(x, y - 1, 17, 17, c)
    ellipse(x, y, 12, 12, '#523634')
    chrome(p, x - 10, y + 4, 20, 29, true)
    chrome(p, x - 12, y + 26, 24, 7)
    rect(x - 8, y + 34, 16, 3, ink)
    const up = on ? 5 : -6
    path([x - 26, y + up, x, y, x + 26, y + up], ink, 14)
    path([x - 26, y + up, x, y, x + 26, y + up], c, 10)
    path([x - 26, y + up - 3, x, y - 3, x + 26, y + up - 3], lit, 2)
    ellipse(x, y, 10, 9, night)
    ellipse(x, y - 1, 8, 8, c)
    line(x - 5, y - 6, x + 4, y - 6, lit, 2)
    bolt(p, x, y)
    if (on) halo(x, y, 32, lit + '4b')
  }
  function boiler(p: Pixels, m: Frame) {
    const { rect, patch, shape, line, ellipse, path, halo, fade } = p
    const { g, s } = m,
      { counter, w, h, slim, gap, tap, valve } = g
    const side = round(min(w * 0.29, 188)),
      x = tap - side,
      right = tap + side
    const { head } = g
    const meter = m.meter
    const high = counter - 90
    const street = tap + side + (w - right) / 2
    tiles(p, 0, 0, x - 19, counter, s.loc % 3)
    beam(p, x - 21, 0, 13, counter)
    beam(p, w - 10, 0, 10, counter)
    for (let i = 0; i < 2; i++) {
      chrome(p, x - 3 - 12 * i, head + 14, 10, high - head + 77, true)
      chrome(p, x - 6 - 12 * i, head + 11, 15, 8)
      chrome(p, x - 6 - 12 * i, valve + 14, 15, 8)
    }
    rect(right, 0, 8, counter, ink)
    beam(p, right + 5, 0, 10, counter)
    wood(p, 0, counter, w, h - counter)
    eaves(p, m)
    const trim = slim ? 4 : 11
    rect(x - 4, head - 9, side * 2 + 8, counter - head + 15, night)
    rect(x + 1, head - 7, side * 2 - 2, counter - head + 7, '#356f70')
    fade(x + 3, head - 6, side * 2 - 6, counter - head - 11, '#46908e', '#193c51')
    shape([x + 9, head - 6, x + side * 0.54, head - 6, x + side * 0.24, high, x + 10, high], '#afdfc315')
    patch(x + 5, head - 6, side * 2 - 8, counter - head, ['#03163232', '#ffd89e2f', '#fc70371f'], side * 5, 3, 2)
    for (const a of [x + 2, right - trim - 1]) {
      chrome(p, a, head - 7, trim, counter - head - 4, true)
      for (let y = head + 7; y < counter - 10; y += 44) bolt(p, a + round(trim * 0.5), y)
    }
    chrome(p, x - 4, head - 11, side * 2 + 8, 9)
    chrome(p, x - 2, counter - 6, side * 2 + 4, 10)
    const narrow = side < 125
    const ww = narrow ? round(side * 0.855) : round(side * 0.71)
    plate(p, tap - ww, head + 3, ww * 2, 25, '#4b241f', '#98392b', '#e39354')
    const panel = valve - 64
    const block = round(min(90, side - (narrow ? 12 : 58)))
    plate(p, tap - block, panel, block * 2, 30, '#1a283a', ink, '#496b7a')
    if (!narrow) {
      dial(p, tap - side + 36, panel + 7, 21, (meter.pressure - 210) / 40)
      dial(p, tap + side - 36, panel + 7, 21, (meter.hot - 32) / 35)
    }
    for (const i of [-1, 1]) {
      const a = tap + i * gap
      const LED = i > 0 ? '#ff7338' : '#55bdeb'
      rect(a - 26, valve - 30, 52, 12, ink)
      rect(a - 25, valve - 29, 50, 10, LED + 'a4')
      rect(a - 20, valve - 28, 40, 1, pearl)
      const ww = round(gap * 0.93)
      rect(a - ww, valve + 28, 2 * ww, counter - valve - 30, ink)
      fade(a - ww + 2, valve + 30, 2 * ww - 4, counter - valve - 34, '#0c1e2e', '#254355')
      for (let j = 0; j < 5; j++) line(a - ww + 5, valve + 37 + 7 * j, a + ww - 5, valve + 37 + 7 * j, '#0e2034')
      for (const edge of [-1, 1]) {
        const bx = a + edge * (ww - 6)
        line(bx, valve + 33, bx, counter - 8, '#133146', 3)
        line(bx - 1, valve + 33, bx - 1, counter - 8, '#7d939937')
        for (let i = 0; i < 5; i++) rect(bx - 1, valve + 38 + i * 11, 2, 5, '#07183077')
      }
      patch(
        a - ww + 4,
        valve + 32,
        2 * ww - 8,
        counter - valve - 37,
        ['#c3ece71a', '#02091d29', '#07254253'],
        ww * 2,
        2,
        3
      )
      shape(
        [a - 9, valve + 29, a + 11, valve + 29, a + ww - 8, counter - 10, a - ww + 8, counter - 10],
        LED + '09'
      )
      halo(a, valve + 33, 45, LED + '2b')
    }
    const rightX = round((x - 21) / 2)
    if (!slim) {
      const tags = ['#7a412d', '#aa6b43', '#d79552']
      const hooks = Math.floor((x - 26) / 23)
      for (let i = 0; i < 3; i++) {
        const y = counter - 135 + i * 31
        rect(0, y, x - 23, 31, tags[0])
        rect(0, y, x - 23, 3, tags[2])
        rect(0, y + 26, x - 23, 4, '#221625')
        line(1, y + 21, x - 23, y + 21, '#4b2524', 2)
        for (let j = 0; j < hooks; j++) {
          const n = (i * hooks + j + s.loc * 2) % 12
          const a = round(((j + 0.5) * (x - 25)) / hooks)
          rect(a - 1, y + 3, 2, 7, '#231d29')
          rect(a, y + 5, 2, 3, lamp)
          if (n === 2 || n === 7) continue
          const body = ['#e1d8b9', '#ecddbf', '#899e99', '#dab888'][n % 4]
          ellipse(a + 2, y + 19, 11, 4, '#180f2380')
          ellipse(a + 7, y + 13, 5, 5, night)
          ellipse(a + 7, y + 13, 4, 4, body)
          ellipse(a + 7, y + 13, 2, 2, bronze)
          rect(a - 8, y + 6, 16, 15, night)
          rect(a - 7, y + 7, 14, 13, body)
          rect(a - 6, y + 8, 2, 11, pearl)
          rect(a + 4, y + 8, 3, 11, '#55353655')
          rect(a - 7, y + 16, 14, 2, n % 3 === 0 ? '#346a7d' : rust)
          ellipse(a, y + 7, 8, 3, night)
          ellipse(a, y + 7, 7, 2, pearl)
          ellipse(a, y + 7, 5, 1, '#846050')
          rect(a - 2, y + 11, 4, 3, n % 3 === 0 ? '#346a7d' : rust)
        }
        for (let b = 5; b < x - 30; b += 43) bolt(p, b, y + 26)
      }
      const plantX = x - 45
      const by = counter - 138
      for (let i = -2; i <= 2; i++) {
        const xx = plantX + 7 * i
        const yy = by - 26 - 9 * (i % 2)
        line(plantX, by - 5, xx, yy, night, 3)
        line(plantX, by - 5, xx, yy, '#749951')
        ellipse(xx, yy, 7, 4, night)
        ellipse(xx - 1, yy - 1, 6, 3, i % 2 ? '#4a8655' : '#789d4d')
        line(xx - 3, yy - 1, xx + 2, yy - 1, '#abc572')
        if (i === 1) ellipse(xx + 1, yy - 3, 2, 2, lamp)
      }
      rect(plantX - 13, by - 14, 26, 15, night)
      rect(plantX - 11, by - 14, 22, 13, '#bf643d')
      rect(plantX - 10, by - 14, 6, 13, '#e49152')
      rect(plantX - 15, by - 17, 30, 6, night)
      rect(plantX - 14, by - 16, 28, 4, '#eb9b64')
      for (let i = 0; i < 2 && x > 110; i++) {
        const u = plantX - 34 - i * 17
        rect(u - 7, by - 24, 14, 25, night)
        rect(u - 4, by - 28, 8, 5, ink)
        rect(u - 3, by - 29, 6, 4, ice)
        rect(u - 5, by - 22, 10, 21, i ? '#932f2a' : '#398478')
        rect(u - 4, by - 22, 2, 21, '#fff7cf48')
        rect(u - 5, by - 16, 10, 8, pearl)
        rect(u - 3, by - 13, 7, 1, bronze)
      }
      spot(p, rightX, head + 3, 0.91)
    }
    plate(p, 5, slim ? 80 : head + 27, x - 18, slim ? 47 : 49, '#523321', '#b8743c', '#efba6b')
    for (let i = 0; i < 2; i++) {
      const a = i === 0 ? tap + side + 29 : w - 14
      path([a, -3, a, 40, a - 3, 52, a + 2, 54], night, 3)
    }
    spot(p, street, head - 15, slim ? 0.7 : 1)
    wood(p, right + 8, counter - 69, w - right, 72)
    if (m.p.stage === 'tap' && (m.p.kind === 'refill' || (s.flask && !s.flask.sips))) {
      const cx = round((x - 7) * 0.5),
        cy = g.swap
      const width = slim ? min(24, cx - 3) : 38
      rect(cx - width, cy + 6, width * 2, 8, night)
      rect(cx - width + 1, cy + 7, width * 2 - 2, 3, '#de8752')
      rect(cx - width + 3, cy + 10, width * 2 - 6, 2, bronze)
      const flask = m.p.kind !== 'refill'
      vessel(p, cx - (flask ? 0 : 3), cy - 4, flask ? 0.405 : 0.49, 0, 1, flask, s.items.cup, 0, flask)
    }
    const pixel = round((right + w + 10) / 2)
    plate(p, pixel - round((w - right - 22) / 2), counter - 60, w - right - 22, 36)
    rect(tap - side - 5, counter + 4, 2 * side + 10, 21, night)
    rect(tap - side - 2, counter + 5, 2 * side + 4, 17, steel)
    for (let i = tap - side + 1; i < tap + side - 2; i += 5) rect(i, counter + 7, 3, 13, night)
    chrome(p, tap - side - 6, counter + 21, 2 * side + 12, 7)
    for (const i of [-1, 1]) {
      ellipse(tap + i * gap, counter + 9, round(min(gap - 5, 41)), 7, '#6c8ca2')
      ellipse(tap + i * gap, counter + 9, round(min(gap - 7, 39)), 6, night)
      ellipse(tap + i * gap, counter + 9, round(min(gap - 10, 35)), 4, steel)
    }
  }
  function tapArt(p: Pixels, m: Frame, t: number) {
    const { g, drag } = m,
      { w, slim, counter, tap, gap, valve } = g
    const { rect, ellipse, patch, halo, line } = p
    const b = m.preview || m.p,
      maxMl = deps.Waterpost.capacity(b),
      flask = b.kind === 'refill',
      done = b.stage === 'served'
    const target = tap + (b.tap === 'warm' ? gap : -gap)
    const dropped = b.tap && !done
    const handle = drag?.id === 'cup' || drag?.id === 'back'
    const owed = done && !flask && !m.s.items.cup
    const size = slim ? 0.78 : 1
    const xx = handle ? drag.x : dropped ? target : done ? w * 0.86 : w * 0.112
    const lift = done && !flask && m.effect === 'serve' ? 14 * Math.max(0, 1 - m.elapsed / 330) : 0
    const yy = handle
      ? drag.y
      : dropped
        ? counter - 17 * size
        : counter + (slim ? 33 : 23) + (done && flask ? 20 : 0) - lift
    const right = tap + round(min(w * 0.29, 188))
    const a = (right + w + 10) / 2
    keeper(p, a, counter - 73, min(g.short ? 1 : 1.2, (w - right - 10) / 115), m, t)
    const px = a - 5,
      py = counter - 75 - 109 * min(g.short ? 1 : 1.2, (w - right - 10) / 115)
    if (m.preview && right - tap >= 125) {
      const drop = 0.42 + 0.14 * Math.sin(t / 79)
      dial(p, tap - (right - tap) + 36, valve - 57, 21, (m.meter.pressure - 210) / 40 - drop)
    }
    if (m.match) {
      const jump = m.effect === 'pour' ? min(1, m.elapsed / 390) : 1
      const fly = round(4 * jump * (1 - jump) * 38)
      sparrow(
        p,
        px + (g.bird - px) * jump,
        py + jump * (g.head - 11 - py) - fly,
        t,
        jump < 1 || m.nudge === 'bird'
      )
      for (let i = 0; i < 2; i++) {
        const twinkle = round(2 * Math.sin(t / 300 + i * 3))
        const x = g.bird - 26 - i * 8,
          y = g.head - 26 + 7 * i
        rect(x - 3, y, 7, 2, lamp)
        rect(x, y - 4 + twinkle, 2, 10 - 2 * twinkle, pearl)
      }
    } else sparrow(p, px, py, t, m.nudge === 'bird')
    rect(right + 6, counter - 71, w - right - 6, 4, ink)
    rect(right + 6, counter - 70, w - right - 6, 2, '#bf7e4b')
    for (const i of [-1, 1]) {
      const x = tap + i * gap
      const running = (m.preview || (m.effect === 'pour' && m.elapsed < 230)) && x === target
      valveArt(p, x, valve, i > 0, running)
      if (running) stream(p, x, valve + 37, counter - (flask ? 49 : 26), t, b.spill ? 6 : 0)
      else if (t % 2300 < 390) ellipse(x, valve + 37 + round((t % 2300) / 9), 1, 2, ice)
    }
    if (owed) {
      const x = round(w * 0.112),
        y = counter + (slim ? 34 : 22)
      const r = slim ? 31 : 51
      ellipse(x, y, r, 17, night)
      ellipse(x, y - 1, r - 2, 15, ice)
      ellipse(x, y - 1, r - 6, 12, steel)
      ellipse(x, y + 1, r - 9, 9, '#183a52')
      ellipse(x, y + 4, r - 12, 6, '#6fbcbf')
      chrome(p, x - 7, y - 59, 13, 36, true)
      chrome(p, x - 14, y - 60, 28, 9)
      chrome(p, x - 14, y - 55, 8, 8, true)
      const hitting = handle && Math.abs(x - xx) < r + 3 && Math.abs(yy - y) < 54
      if (hitting) stream(p, x - 10, y - 47, y + 5, t)
      else ellipse(x - 10, y - 44 + (round(t / 29) % 41), 1, 2, ice)
    }
    if (b.tap && !done && !flask && !b.spill) {
      const px = w * 0.112
      ellipse(px, counter - 39, 16, 9, night)
      ellipse(px, counter - 41, 13, 7, '#b35a30')
      ellipse(px, counter - 43, 12, 5, '#fbaf55')
      rect(px - 5, counter - 44, 11, 2, pearl)
      if (b.ml) {
        ellipse(px, counter + (slim ? 33 : 23), slim ? 25 : 38, 14, night)
        ellipse(px, counter + (slim ? 33 : 23), slim ? 24 : 36, 12, ice)
        ellipse(px, counter + (slim ? 33 : 23), slim ? 20 : 31, 10, steel)
      }
    }
    if (b.spill) {
      ellipse(target, counter + 24, 46, 8, '#406d8ec5')
      ellipse(target - 9, counter + 25, 30, 4, '#73c5d293')
      patch(target - 31, counter + 19, 63, 12, ['#a7edff', '#498692', '#d8c793'], 23, 7)
      for (let i = 0; i < 4; i++) {
        const x = target - 23 + i * 13
        line(x, counter + 25, x, counter + 36 + (i % 3) * 6, '#a2f7ee', 2)
      }
    }
    const x = drag?.id === 'rag' ? drag.x : tap
    const y = drag?.id === 'rag' ? drag.y : counter + (slim ? 55 : 37)
    rect(x - 30, y - 10, 61, 23, night)
    rect(x - 27, y - 12, 55, 23, '#a64639')
    rect(x - 28, y - 11, 56, 17, '#cb5f47')
    for (let i = 0; i < 4; i++) rect(x - 24, y - 9 + i * 4, 48, 1, '#f3a370')
    for (let i = -1; i < 2; i++) rect(x + i * 17 - 1, y - 11, 3, 19, pearl)
    if (!slim || !done) hands(p, w * 0.863, counter + 27 + (flask && done ? 8 : 0), size * 0.92, '', true, t)
    if (done && slim) hands(p, w * 0.863, counter + 43, 0.77, '', true, t)
    vessel(p, xx, yy, size, done && !flask ? 0 : b.ml, maxMl, flask, m.s.items.cup, t, done && flask)
    if (dropped && !handle) halo(target, counter - 13, 47, '#95fdf224')
    if (!done && b.warm) {
      const r = flask ? 55 : 26
      for (let i = 0; i < 8; i++) {
        const d = (round(t / 37) + i * 6) % 37
        const a = xx + round(Math.cos(d / 7 + i) * 4) + i * 4 - 14
        rect(a, yy - r * size - d, 2, 5, d > 26 ? '#d7ebee22' : '#faffec5c')
      }
    }
    if (handle) p.halo(xx, yy, 40, '#ffdc7736')
  }
  function background(p: Pixels, m: Frame) {
    street(p, m)
    if (m.p.stage === 'gate') doors(p, m)
    else if (m.p.stage === 'wash') washing(p, m)
    else boiler(p, m)
  }
  function foregroundArt(p: Pixels, m: Frame, t: number) {
    const { w, h, desk, wall } = m.g
    if (m.weather.precip && m.p.stage !== 'wash') {
      const x0 = m.p.stage === 'gate' ? wall : m.g.tap + min(w * 0.29, 188)
      const cold = m.weather.temp <= 0
      for (let i = 0; i < 67; i++) {
        const x = x0 + ((i * 31 + round(t / 65)) % (w - x0))
        const y = (i * 77 + round(t / (cold ? 22 : 5))) % (desk - 75)
        p.line(x, y, x - 1, y + (cold ? 1 : 4), '#e7f2ff9e')
      }
    }
    if (m.p.stage === 'gate') foreground(p, m, t)
    else if (m.p.stage === 'wash') rinse(p, m, t)
    else tapArt(p, m, t)
    p.fade(0, 0, w, 36, '#05142e86', '#1c213000')
    p.fade(0, h - 37, w, 37, '#0b122400', '#0b152677')
  }
  return Object.freeze({ geometry, background, foreground: foregroundArt })
}
export type WaterpostArtApi = ReturnType<typeof createWaterpostArt>

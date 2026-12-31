import { context2d, type Ink } from './camp-pixel.ts'
import { canvas as findCanvas } from './room-elements.ts'
import { minute } from './calendar.ts'
import type { ProduceShift, createProduce } from './produce'
type Produce = ReturnType<typeof createProduce>
type State = Parameters<Produce['shop']>[0] & { produceShift: ProduceShift }
type Weather = { storm: boolean; sky: string }
type Env = {
  step: number
  closed: boolean
  rain: boolean
  storm: boolean
  visitor: [number, number, number, number, number] | null
}
export function createProduceArt(services: { Produce: Produce; W: { weather(s: State): Weather } }) {
  const ink = '#13152a',
    coal = '#30243a',
    gold = '#fbb65b',
    cream = '#ffedb1',
    snow = '#def4ff',
    steel = '#8abacc',
    shadow = '#11142895'
  const colors = [
    ['#1c3441', '#1d6564', '#308f7c', '#7fcf95'],
    ['#222e50', '#245684', '#3581ae', '#97e5ed'],
    ['#552139', '#9b3942', '#da5c3e', '#ffa667'],
    ['#603238', '#ac5b32', '#d58839', '#fed373'],
    ['#3b2547', '#763a62', '#af5574', '#f8a483'],
    ['#2b304d', '#39546f', '#48878a', '#6dc6ad'],
    ['#593040', '#983139', '#bb6041', '#ffad50'],
  ]
  function brush(c: HTMLCanvasElement, w: number, h: number, seed: number) {
    const g = context2d(c)
    c.width = Math.round(w)
    c.height = Math.round(h)
    g.imageSmoothingEnabled = false
    const rand = (n: number) =>
      Math.floor((((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n)
    const R = (x: number, y: number, a: number, b: number, col: Ink) => {
      g.fillStyle = col
      g.fillRect(
        Math.round(x),
        Math.round(y),
        Math.round(x + a) - Math.round(x),
        Math.round(y + b) - Math.round(y)
      )
    }
    const E = (x: number, y: number, a: number, b: number, col: Ink) => {
      b = Math.max(1, Math.round(b))
      for (let i = -b; i <= b; i++) {
        const d = Math.round(a * Math.sqrt(1 - (i * i) / ((b + 0.3) * (b + 0.3))))
        R(x - d, y + i, d * 2 + 1, 1, col)
      }
    }
    const L = (x: number, y: number, x2: number, y2: number, col: Ink, t = 1) => {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y))))
      for (let i = 0; i <= n; i++) R(x + ((x2 - x) * i) / n, y + ((y2 - y) * i) / n, t, t, col)
    }
    const T = (x: number, y: number, a: number, b: number, h: number, col: Ink) => {
      for (let i = 0; i < Math.ceil(h); i++) {
        const d = a + ((b - a) * i) / h
        R(x - d / 2, y + i, d, 1, col)
      }
    }
    const box = (x: number, y: number, a: number, b: number, col: Ink, line = ink, hi = cream) => {
      R(x, y, a, b, line)
      R(x + 1, y + 1, a - 2, b - 2, col)
      R(x + 1, y + 1, a - 2, 1, hi)
      R(x + 1, y + 2, 1, b - 3, '#ffc17d66')
      R(x + a - 3, y + 2, 2, b - 3, '#13162655')
    }
    const fade = (x: number, y: number, a: number, b: number, hi: string, lo: string) => {
      const f = g.createLinearGradient(0, y, 0, y + b)
      f.addColorStop(0, hi)
      f.addColorStop(1, lo)
      R(x, y, a, b, f)
    }
    const light = (x: number, y: number, r: number, col: string, alpha = 1) => {
      const f = g.createRadialGradient(x, y, 0, x, y, r)
      f.addColorStop(0, col)
      f.addColorStop(1, col + '00')
      g.save()
      g.globalCompositeOperation = 'screen'
      g.globalAlpha = alpha
      R(x - r, y - r, r * 2, r * 2, f)
      g.restore()
    }
    function grit(x: number, y: number, a: number, b: number, n: number, len = 3) {
      for (let i = 0; i < n; i++)
        R(x + rand(a), y + rand(b), 1 + rand(len), 1, rand(3) ? '#170e2f33' : '#fff9c247')
    }
    function lamp(x: number, y: number, d = 1, from = 0) {
      L(x, from, x, y - 7 * d, ink, 1)
      R(x - 2 * d, y - 9 * d, 5 * d, 5 * d, coal)
      T(x, y - 6 * d, 8 * d, 21 * d, 7 * d, '#472433')
      T(x, y - 5 * d, 6 * d, 18 * d, 5 * d, '#bd5736')
      L(x - 4 * d, y - 5 * d, x - 8 * d, y - 1, d > 1 ? gold : cream, d)
      R(x - 11 * d, y, 22 * d, 2 * d, ink)
      R(x - 9 * d, y + d, 18 * d, d, gold)
      E(x, y + 2 * d, 6 * d, 2 * d, '#ffffba')
      light(x, y + 5 * d, 24 * d, '#ff8a2b', 0.74)
      light(x, y + 13 * d, 52 * d, '#fc7b23', 0.35)
    }
    function timber(x: number, y: number, a: number, b: number, dark = false) {
      const h = Math.ceil(b / Math.max(1, Math.floor(b / 23)))
      for (let i = 0; i < b; i += h) {
        const v = Math.min(h, b - i)
        fade(x, y + i, a, v, dark ? '#75413c' : '#b97047', dark ? '#493041' : '#844937')
        R(x, y + i, a, 1, dark ? '#ac5e42' : '#e59359')
        R(x, y + i + v - 1, a, 1, '#382334')
        grit(x, y + i, a - 10, v, Math.floor((a * v) / 40), 11)
        for (let j = 0; j < a - 60; j += 90 + rand(65)) {
          const xx = x + j + rand(38)
          L(xx, y + i, xx, y + i + v, '#412438aa')
          R(xx + 3, y + i + 3, 2, 2, coal)
          R(xx + 4, y + i + 3, 1, 1, gold)
        }
      }
    }
    function fish(x: number, y: number, d: number, red = false) {
      const skin = red ? '#bd493d' : '#236089'
      const mid = red ? '#f98750' : '#589cb9'
      const hi = red ? '#ffbd71' : '#a5deee'
      for (let j = 0; j < 6; j++) R(x + (8 + j) * d, y - (1 + j * 0.65) * d, d, 2 * (1 + j * 0.65) * d, skin)
      E(x, y, 10 * d, 4 * d, ink)
      E(x, y, 9.6 * d, 3.7 * d, mid)
      R(x - 7 * d, y - 3 * d, 13 * d, 2 * d, skin)
      R(x - 8 * d, y + d, 15 * d, 2 * d, hi)
      R(x - 6 * d, y + 2 * d, 10 * d, d, cream)
      R(x - 4 * d, y - 4 * d, 9 * d, d, hi)
      for (let j = 0; j < 5; j++) L(x - 3 * d + 2 * d * j, y - 2 * d, x - 2 * d + 2 * d * j, y - d, hi)
      E(x - 6 * d, y - d, 1.6 * d, 1.5 * d, cream)
      R(x - 7 * d, y - d, 1.5 * d, 1.5 * d, ink)
      L(x - 3 * d, y + d, x + 1 * d, y + 2 * d, skin, d)
      R(x - 1 * d, y - 5 * d, 4 * d, d, skin)
      R(x - 9 * d, y + 1 * d, 3 * d, d, skin)
    }
    function fruit(x: number, y: number, d: number, v: number) {
      const [a, b, c, e] = [
        ['#883034', '#d44832', '#f67c39', '#ffd276'],
        ['#af4823', '#e67422', '#ffa339', '#ffeb88'],
        ['#345433', '#73923d', '#b5c94c', '#fff58c'],
        ['#743145', '#b63e4d', '#e0544e', '#ffbf76'],
      ][v % 4]
      E(x, y, 4.5 * d, 4.2 * d, a)
      E(x - 0.35 * d, y - d * 0.7, 4 * d, 3.5 * d, b)
      E(x - d, y - d, 2.8 * d, 2.4 * d, c)
      R(x - 2 * d, y - 2.5 * d, 1.5 * d, d, e)
      R(x, y - 5 * d, d, 2 * d, '#38253b')
      L(x + d, y - 4 * d, x + 3 * d, y - 5 * d, '#66804a', 1.3 * d)
    }
    function leaf(x: number, y: number, d: number) {
      E(x, y, 6 * d, 5 * d, '#213c34')
      for (let l = 0; l < 7; l++) {
        const xx = x + (l - 3) * 1.7 * d,
          yy = y - d * (l % 2 ? 0 : -1) + d * rand(2)
        const cap = yy - d * (4 + rand(3))
        E(xx, cap, 2.6 * d, 3 * d, l % 2 ? '#337442' : '#5a983e')
        E(xx - d * 0.45, cap - d * 0.9, 1.8 * d, 1.8 * d, l % 2 ? '#669950' : '#98ba48')
        L(xx, cap, x + (l - 3) * d * 0.5, y + d * 4, l % 2 ? '#bcda68' : '#efe9ad', d)
      }
      R(x - 2 * d, y + 3 * d, 5 * d, 1.4 * d, '#e2cd8c')
    }
    function crate(x: number, y: number, a: number, b: number, v: number, full = true) {
      const blue = v === 1
      const pale = blue ? '#c7e6ea' : '#f0b264',
        frame = blue ? '#407593' : '#ad6240'
      R(x + 2, y + 3, a, b, shadow)
      box(x, y, a, b, frame, ink, pale)
      box(x + 2, y + 2, a - 4, b * 0.66, blue ? '#425b77' : '#52303a', coal, '#261c30')
      for (let j = 0; j < 5; j++) R(x + 3, y + b * 0.1 + j * b * 0.1, a - 6, 1, '#09091b44')
      if (full) {
        const size = Math.max(0.54, Math.min(b / 22, a / 39))
        if (v === 1) {
          for (let i = 0; i < (a * b) / 23; i++)
            R(x + 3 + rand(a - 8), y + rand(b * 0.57), 1 + rand(5), 1 + rand(2), rand(2) ? '#d8e8f8' : '#8ab5d4')
          const cols = Math.max(1, Math.floor(a / (size * 23)))
          for (let i = 0; i < cols; i++)
            for (let j = 0; j < 3; j++)
              fish(x + ((i + 0.46) * a) / cols + rand(4) - 2, y + j * b * 0.235, size * 0.9, j === 1)
        } else if (v < 3) {
          const green = v === 0 && rand(4)
          const cols = Math.max(2, Math.floor(a / (size * (green ? 13 : 9))))
          for (let j = 0; j < 3; j++)
            for (let i = 0; i < cols; i++) {
              const xx = x + ((i + 0.48) * a) / cols + rand(4) - 2,
                yy = y + j * b * 0.23 + rand(4) - 1
              if (green) leaf(xx, yy, size * 0.85)
              else fruit(xx, yy, size * (0.85 + rand(5) * 0.06), v === 0 ? 0 : rand(4))
            }
        } else {
          const cols = Math.max(2, Math.round(a / (size * 9)))
          for (let j = 0; j < 2; j++)
            for (let i = 0; i < cols; i++) {
              const xx = x + 2 + (i * (a - 4)) / cols
              const yy = y + b * 0.28 * j - rand(4)
              const color = colors[(i + v * 2 + j) % 7]
              if (v === 5) box(xx + 1, yy - b * 0.16, a / cols - 5, b * 0.2, color[3])
              box(xx, yy, a / cols - 2, b * 0.43, color[2], color[0], color[3])
              R(xx + 2, yy + b * 0.12, a / cols - 5, b * 0.12, '#ffe7ad')
            }
        }
      }
      R(x + 1, y + b * 0.64, a - 2, b * 0.35, frame)
      R(x, y + b * 0.64, a, 1, ink)
      R(x + 1, y + b * 0.64 + 1, a - 2, 1, pale)
      for (let i = 4; i < a - 5; i += 6) R(x + i, y + b * 0.74, 3, b * 0.13, blue ? '#153462' : '#4b2934')
      R(x + 2, y + b - 3, a - 4, 1, blue ? '#7192ad' : '#743731')
      grit(x + 2, y + b * 0.67, a - 6, b * 0.26, Math.floor((a * b) / 127))
    }
    function vendor(x: number, y: number, d: number, v: number) {
      g.save()
      g.beginPath()
      g.rect(0, 0, w, y + 74 * d)
      g.clip()
      const [edge, base, jacket, trim] = colors[v]
      const face = v === 1 ? '#d38b64' : v === 3 ? '#e79a65' : '#ffbb83'
      const cheek = v === 1 ? '#a75e45' : '#d97b56'
      const hair = ['#352235', '#352432', '#552a33', '#342537', '#291b31', '#6e5650', '#402030'][v]
      const hat = [colors[2], colors[3], colors[0], colors[1], colors[5], colors[0], colors[4]][v]
      const knit = v === 1 || v === 3 || v === 6
      const specs = v === 0 || v === 5
      const X = (k: number) => x + k * d,
        Y = (k: number) => y + k * d
      const r = (a: number, b: number, c: number, e: number, k: string) => R(X(a), Y(b), c * d, e * d, k)
      const e = (a: number, b: number, c: number, f: number, k: string) => E(X(a), Y(b), c * d, f * d, k)
      const l = (a: number, b: number, c: number, f: number, k: string, n = 1) =>
        L(X(a), Y(b), X(c), Y(f), k, n * d)
      const t = (a: number, b: number, c: number, f: number, h: number, k: string) =>
        T(X(a), Y(b), c * d, f * d, h * d, k)
      if (v === 0 || v === 2 || v === 4) {
        e(12, 12, 8, 9, ink)
        e(12, 12, 6, 8, hair)
        l(11, 6, 16, 10, '#8c4e45', 2)
        r(10, 17, 7, 2, hat[2])
      }
      e(0, 24, 21, 21, ink)
      e(0, 24, 19.5, 20, hair)
      e(0, 64, 32, 25, ink)
      e(0, 65, 30, 24, base)
      e(0, 65, 27, 23, jacket)
      for (let j = 0; j < 4; j++) {
        l(-26, 54 + j * 5, -18, 57 + j * 5, base, 1.4)
        l(17, 57 + j * 5, 26, 54 + j * 5, base, 1.4)
      }
      l(-25, 51, -15, 44, trim, 2)
      l(-28, 56, -25, 51, trim)
      l(15, 45, 23, 49, base, 3)
      r(-15, 47, 3, 25, coal)
      r(13, 47, 3, 25, coal)
      r(-15, 48, 1, 17, '#f4d099')
      r(13, 48, 1, 17, '#f4d099')
      r(-16, 55, 33, 20, edge)
      r(-15, 56, 30, 18, v === 1 ? '#53667b' : '#d9a06b')
      r(-15, 56, 30, 1, '#f7da92')
      r(-10, 61, 20, 12, v === 1 ? '#364462' : '#9f5943')
      r(-9, 62, 18, 1, '#ecc38b')
      r(4, 58, 2, 6, coal)
      r(7, 59, 1, 5, cream)
      e(-17, 27, 4, 5, ink)
      e(17, 27, 4, 5, ink)
      e(-17, 27, 3, 4, cheek)
      e(17, 27, 3, 4, cheek)
      e(0, 26, 17, 17, ink)
      e(0, 27, 15.8, 14.5, cheek)
      e(-1, 26, 14.7, 13.3, face)
      e(-9, 30, 3, 1.5, '#e68667')
      e(9, 30, 3, 1.5, '#e68667')
      r(-13, 24, 1, 5, cream)
      r(0, 26, 2, 4, cheek)
      r(-1, 29, 3, 1, '#bd6345')
      r(-2, 27, 2, 1, '#ffe0a5')
      if (specs) {
        for (const a of [-13, 2]) {
          r(a, 22, 12, 8, ink)
          r(a + 1, 23, 10, 6, '#f4c690')
          l(a + 2, 26, a + 5, 23, snow, 1)
          l(a + 7, 28, a + 10, 25, '#ffe4ac', 1)
          r(a + 2, 29, 8, 1, '#67433d')
        }
        r(-1, 24, 4, 2, ink)
      }
      for (const a of [-8, 7]) {
        r(a - 2, 20, 6, 1, coal)
        r(a - 1, 24, 3, 4, ink)
        r(a, 24, 1, 1, snow)
        if (!specs) r(a - 2, 23, 5, 1, coal)
      }
      if (v === 1 || v === 5) {
        e(0, 38, 9, 4, hair)
        r(-6, 32, 13, 3, hair)
        r(-3, 35, 7, 1, face)
        l(-15, 29, -9, 38, hair, 3)
        l(14, 29, 8, 38, hair, 3)
        r(-3, 39, 3, 1, '#9d684c')
      } else {
        r(-3, 34, 7, 1, '#934138')
        r(3, 33, 2, 1, '#934138')
        r(-1, 35, 3, 1, cream)
      }
      if (knit) {
        g.save()
        g.beginPath()
        g.rect(0, 0, w, Y(17))
        g.clip()
        e(0, 13, 19, 13, ink)
        e(0, 13, 17.8, 11.5, hat[1])
        e(-1, 13, 16.5, 10, hat[2])
        for (let j = -14; j < 15; j += 4) l(j, 15, j * 0.75, 5, hat[1], 1.4)
        g.restore()
        r(-20, 13, 40, 6, ink)
        r(-19, 14, 38, 4, hat[2])
        r(-18, 14, 30, 1, hat[3])
        for (let j = -17; j < 18; j += 3) r(j, 15, 1, 3, hat[1])
        r(8, 14, 6, 4, cream)
        r(10, 15, 3, 2, hat[0])
      } else {
        e(-4, 12, 15, 9, hair)
        l(-17, 18, -10, 8, '#75403a', 2)
        l(-13, 15, -6, 9, '#ae5c45')
        l(-8, 18, 1, 10, '#713839', 2)
        l(6, 11, 14, 18, hair, 3)
        l(7, 13, 14, 20, '#814738')
        if (v === 2 || v === 4) {
          t(-2, 9, 32, 38, 4, hat[2])
          l(-13, 10, 9, 10, hat[3])
          r(10, 10, 3, 4, cream)
        }
      }
      t(0, 39, 40, 30, 9, ink)
      t(0, 40, 37, 28, 7, hat[1])
      t(-1, 40, 32, 25, 5, hat[2])
      l(-15, 41, -5, 44, hat[3])
      l(17, 41, 11, 45, hat[0])
      r(7, 44, 6, 11, hat[1])
      r(8, 44, 4, 10, hat[2])
      for (let j = 0; j < 3; j++) r(7, 49 + j * 2, 6, 1, hat[0])
      for (let j = -1; j <= 1; j += 2) {
        e(j * 22, 67, 9, 7, ink)
        e(j * 22, 67, 8, 6, base)
        e(j * 19, 68, 7, 5, ink)
        e(j * 19, 68, 6, 4, v === 1 ? '#b45434' : cheek)
        e(j * 19 - 1, 67, 5, 3, v === 1 ? '#e58b44' : face)
        for (let t = -2; t <= 2; t += 2) r(j * 19 + t, 68, 1, 2, v === 1 ? '#884134' : cheek)
      }
      g.restore()
    }
    function neighbor(x: number, y: number, a: number, b: number, i: number, frame: number) {
      const d = Math.min(a / 40, b / 69)
      const rise = Math.sin(frame * 0.29) > 0 ? 1 : 0
      const [trim, base, coat, bright] = colors[i]
      const [edge, thread, hat, glow] = colors[(i + 3) % 6]
      const scarf = colors[(i + 2) % 6]
      const m = x + a * 0.48
      const t = y + b * 0.51 - d * 34
      const r = (u: number, v: number, w: number, h: number, c: string) =>
        R(m + u * d, t + v * d, w * d, h * d, c)
      const e = (u: number, v: number, w: number, h: number, c: string) =>
        E(m + u * d, t + v * d, w * d, h * d, c)
      const l = (u: number, v: number, w: number, h: number, c: string, n = 1) =>
        L(m + u * d, t + v * d, m + w * d, t + h * d, c, Math.max(1, n * d))
      const pot = m + 14 * d
      e(2, 66, 18, 3, shadow)
      r(-8, 48, 16, 12, ink)
      for (const k of [-8, 2]) {
        r(k, 56, 6, 9, ink)
        r(k + 1, 55, 3, 7, '#45384d')
        r(k, 63, 10, 4, ink)
        r(k + 1, 63, 7, 2, '#8b5347')
      }
      e(-1, 42, 12, 15, ink)
      e(-1, 42, 11, 14, base)
      e(0, 39, 10, 12, coat)
      r(-12, 43, 24, 10, ink)
      r(-11, 43, 22, 9, base)
      r(-10, 43, 18, 7, coat)
      for (let j = 34; j < 52; j += 5) r(-10, j, 19, 1, trim)
      r(4, 31, 2, 21, trim)
      r(5, 34, 1, 14, bright)
      e(-3, 37, 6, 9, trim)
      e(-4, 36, 4, 8, base)
      e(-4, 34, 4, 6, coat)
      l(-7, 35, -4, 31, bright)
      e(5, 44 - rise, 6, 4, trim)
      e(6, 44 - rise, 5, 3, base)
      e(-1, 20 + rise, 11.5, 12, ink)
      e(-1, 20 + rise, 10, 10.5, '#442c38')
      e(3, 22 + rise, 7, 8, '#d27b57')
      e(4, 21 + rise, 6, 7, '#ffb676')
      r(9, 21 + rise, 3, 3, '#bb6e51')
      r(9, 21 + rise, 2, 2, '#ffd390')
      r(5, 18 + rise, 3, 1, ink)
      r(6, 20 + rise, 2, frame % 29 ? 3 : 1, ink)
      r(3, 24 + rise, 4, 1, '#d87558')
      r(7, 26 + rise, 2, 1, '#7c433a')
      e(-2, 21 + rise, 3, 3, '#b55f43')
      e(-1, 21 + rise, 2, 2, '#ed9460')
      e(-2, 12 + rise, 12, 9, ink)
      e(-2, 12 + rise, 11, 8, thread)
      e(-2, 11 + rise, 10, 6, hat)
      for (let j = -10; j < 8; j += 4) l(j, 13 + rise, j * 0.65, 6 + rise, thread)
      r(-14, 11 + rise, 26, 6, ink)
      r(-13, 12 + rise, 24, 4, hat)
      r(-12, 12 + rise, 21, 1, glow)
      for (let j = -11; j < 8; j += 3) r(j, 14 + rise, 1, 2, thread)
      e(-6, 4 + rise, 4, 4, edge)
      e(-6, 4 + rise, 3, 3, glow)
      r(-12, 27, 22, 6, scarf[0])
      r(-11, 28, 21, 4, scarf[2])
      r(-10, 28, 14, 1, scarf[3])
      const puff = Math.round(Math.sin(frame * 0.4) * 1.6)
      l(-10, 29, -15, 35 + puff, scarf[0], 4)
      l(-10, 29, -15, 35 + puff, scarf[2], 3)
      r(-16, 35 + puff, 5, 2, scarf[3])
      l(4, 42 - rise, 12, 52 - rise, cream)
      l(4, 42 - rise, 20, 50 - rise, gold)
      if (i % 2) leaf(pot, t + (49 - rise) * d, 0.58 * d)
      else fish(pot, t + (50 - rise) * d, 0.4 * d)
      T(pot, t + (49 - rise) * d, 15 * d, 11 * d, 10 * d, ink)
      T(pot, t + (50 - rise) * d, 12 * d, 10 * d, 8 * d, '#ca7d40')
      for (let j = 0; j < 3; j++) r(9, 51 + j * 2 - rise, 10, 1, j % 2 ? '#854138' : gold)
      e(2, 42 - rise, 4, 3, ink)
      e(2, 42 - rise, 3, 2, scarf[2])
      r(0, 41 - rise, 4, 1, scarf[3])
    }
    function stand(
      x: number,
      y: number,
      a: number,
      b: number,
      v: number,
      closed: boolean,
      late: boolean,
      frost: boolean
    ) {
      const [low, base, mid, hi] = colors[v]
      const m = x + a / 2
      const stage = y + b * 0.72
      E(m, y + b, a * 0.55, 6, shadow)
      for (const xp of [x + 4, x + a - 11]) {
        box(xp, y, 7, b, low, ink, mid)
        for (let j = 0; j < b; j += 24) R(xp, y + j, 6, 2, '#f3a55399')
      }
      fade(x + 8, y + b * 0.14, a - 16, b * 0.57, '#140e26dd', '#48323a55')
      for (let row = 0; row < 2; row++) {
        crate(x + 7, y + b * (0.49 + row * 0.12), a * 0.24, b * 0.13, v, !late || row === 1)
        crate(x + a * 0.7, y + b * (0.47 + row * 0.12), a * 0.24, b * 0.13, v, !late || row === 1)
      }
      for (let j = 0; j < 2; j++) {
        const xx = x + (j ? 0.85 : 0.14) * a
        L(xx, y, xx, stage * 0.82, coal)
        if (v === 1) {
          for (let k = -1; k <= 1; k++) {
            const ax = xx + k * 5
            const yy = y + b * 0.42 + rand(10)
            E(ax, yy, 2.3, 9, coal)
            E(ax, yy, 1.7, 8, steel)
            L(ax - 3, yy - 12, ax + 2, yy - 9, '#618899', 2)
            R(ax, yy + 4, 1, 2, ink)
          }
        } else {
          for (let i = 0; i < 5; i++) {
            const yy = y + b * 0.34 + rand(b * 0.16)
            const ax = xx + rand(12) - 6
            L(xx, y + b * 0.28, ax, yy, '#55312d')
            fruit(ax, yy, 0.66, v === 0 ? 3 : v)
          }
        }
      }
      timber(x + 4, stage, a - 8, b * 0.28, true)
      R(x + 4, stage, a - 9, 2, gold)
      for (let j = 0; j < 3; j++)
        box(x + 4 + (j * (a - 10)) / 3, stage + 4, (a - 10) / 3 - 1, b * 0.24, base, low, hi)
      if (!closed) vendor(m, stage - b * 0.435, Math.min(a / 86, b * 0.0062), v)
      else for (let j = y + b * 0.1; j < stage; j += 5) box(x + 7, j, a - 14, 6, '#555365', '#2f3048', '#888b99')
      const seg = Math.floor(a / 12)
      for (let j = 0; j < 12; j++) {
        const xx = x + (j * a) / 12
        const c = j % 2 ? base : mid
        R(xx, y, a / 12 + 0.3, b * 0.18, ink)
        R(xx + 1, y + 1, a / 12, b * 0.14, c)
        R(xx + 1, y + 2, 2, b * 0.12, hi + '88')
        R(xx + 2, y + b * 0.17, seg - 2, b * 0.053, low)
        E(xx + a / 24, y + b * 0.211, seg * 0.45, 3, low)
        R(xx + 1, y + b * 0.132, seg, b * 0.068, c)
        E(xx + a / 24, y + b * 0.195, seg * 0.47, 3, c)
        R(xx + 1, y + b * 0.145, seg - 1, 1, hi)
        R(xx, y + b * 0.155, seg, 1, low)
        R(xx, y - 2, seg + 1, 1 + rand(3), snow)
        R(xx + rand(seg), y, 1, 4 + rand(5), steel)
      }
      grit(x, y, a, b * 0.14, a * 0.55)
      for (const k of [0.145, 0.855]) lamp(x + a * k, y + b * 0.29, Math.min(1.3, a / 146), y + b * 0.2)
      if (frost) {
        for (let j = 1; j < a - 1; j++) {
          const ice = Math.round(4 + Math.sin(j * 0.31) * 2)
          R(x + j, y - ice, 1, ice + 3, '#d5e8ef')
          R(x + j, y - ice, 1, 1, '#f1fffa')
          if (j % 13 === 0) T(x + j, y, 4, 0.4, 5 + rand(8), '#adc7d8')
        }
      }
      if (!closed) {
        for (let j = 0; j < 3; j++) {
          const xx = x + 4 + (j * (a - 8)) / 3
          crate(xx, stage + b * 0.013, (a - 8) / 3, b * 0.16, v)
        }
        crate(x - 7, stage + b * 0.156, a * 0.31, b * 0.13, v, !late)
        crate(x + a * 0.773, stage + b * 0.138, a * 0.28, b * 0.15, v, !late)
        if (late) {
          const xx = x + a * 0.918
          const yy = stage + b * 0.19
          L(xx - a * 0.09, stage - b * 0.17, xx, yy, ink, 3)
          L(xx - a * 0.09, stage - b * 0.17, xx, yy, '#d9ac76', 2)
          T(xx, yy - b * 0.041, 6, a * 0.138, b * 0.115, '#412635')
          T(xx, yy - b * 0.037, 4, a * 0.122, b * 0.102, '#e0a654')
          for (let j = -3; j <= 3; j++) L(xx + j * 0.6, yy, xx + j * a * 0.017, yy + b * 0.056, '#8c5033')
          R(xx - 4, yy - 3, 8, 3, '#b33e2d')
        }
        light(x + a * 0.51, stage - 13, a * 0.47, '#ff8e3e', 0.2)
      }
    }
    function tote(x: number, y: number, a: number, b: number, n: number) {
      const cx = x + a / 2
      E(cx, y + b - 4, a * 0.47, 4, shadow)
      E(cx, y + b * 0.43, a * 0.31, b * 0.4, ink)
      E(cx, y + b * 0.43, a * 0.29, b * 0.36, '#fec369')
      E(cx, y + b * 0.43, a * 0.25, b * 0.32, '#39222e')
      T(cx, y + b * 0.38, a, a * 0.8, b * 0.58, ink)
      T(cx, y + b * 0.395, a - 5, a * 0.8 - 4, b * 0.54, '#a45434')
      if (n) {
        fruit(cx + a * 0.22, y + b * 0.33, b * 0.019, 1)
        leaf(cx - a * 0.15, y + b * 0.28, b * 0.023)
        fruit(cx, y + b * 0.38, b * 0.021, 0)
      }
      for (let j = 0; j < 5; j++) {
        const wd = a * (0.97 - j * 0.04)
        R(cx - wd / 2, y + b * (0.42 + j * 0.099), wd, b * 0.045, j === 0 ? '#ffd473' : '#d48b4a')
        for (let l = 1; l < 9; l++)
          R(cx - wd / 2 + (wd * (l + (j % 2) * 0.5)) / 10, y + b * (0.42 + j * 0.1), 2, b * 0.07, '#633235')
      }
    }
    function sack(
      x: number,
      y: number,
      a: number,
      b: number,
      i: number,
      filled: number,
      tied: boolean,
      lined: boolean
    ) {
      const m = x + a / 2,
        c = i ? colors[1] : colors[3]
      E(m, y + b - 5, a * (filled ? 0.49 : 0.42), 6, shadow)
      const start = tied ? 0.195 : 0.265
      const rise = Math.round((0.952 - start) * b)
      for (let j = 0; j < rise; j++) {
        const r = j / rise
        const bottom = Math.max(0, (r - 0.8) * 5)
        const off = Math.sin(r * 6 + i) * a * 0.018
        const throat = tied ? 0.12 + 0.24 * Math.sin(Math.min(1, r * 2.7) * 1.57) : 0.354
        const curve = (filled ? 0.096 : 0.044) * Math.sin(r * 2.38)
        const half = a * (throat + curve - 0.119 * bottom * bottom)
        const x1 = m - half + off
        const x2 = m + half + off
        const yy = y + b * start + j
        R(x1, yy, 2 * half, 1, c[0])
        if (j > rise - 4) continue
        const s = bottom > 0.21
        R(x1 + 2, yy, 2 * half - 5, 1, c[1])
        R(x1 + half * 0.11, yy, half * 1.5, 1, s ? c[1] : c[2])
        R(x1 + half * 0.11, yy, half * 0.12, 1, s ? c[2] : c[3])
        R(x2 - half * 0.21, yy, half * 0.12, 1, j % 6 ? c[2] : c[3])
        for (let k = -2; k < 3; k++) {
          const f = m + off + half * 0.322 * k + Math.round(1.4 * Math.sin(r * 8 + k))
          const shadow = (1.1 + Math.cos(k * 6.2 + r * 9)) * (tied ? (1 - r) * 0.07 : 0.023) + 0.02
          R(f, yy, half * shadow, 1, '#341b3c5c')
          if ((j + k * 3) % 17 < 11) R(f + half * shadow, yy, half * 0.046, 1, '#ffeeb369')
        }
        if (j % 4 === 1) for (let k = 3; k < 2 * half - 4; k += 7) R(x1 + k, yy, rand(3) + 1, 1, '#ffefa13d')
      }
      grit(m - a * 0.3, y + b * 0.42, a * 0.6, b * 0.35, a * 0.62)
      for (let j = 0; j < 13; j++) {
        const l = m - a * 0.33 + j * a * 0.054
        const ty = y + b * (0.81 + 0.016 * Math.sin(j * 0.25))
        R(l, ty, Math.max(1, a * 0.026), 1, cream)
        if (j % 2) R(l, ty + 2, Math.max(1, a * 0.026), 1, c[0])
      }
      E(m, y + b * 0.57, a * 0.16, b * 0.127, c[0] + '66')
      E(m, y + b * 0.565, a * 0.143, b * 0.11, c[2])
      if (i) fish(m - a * 0.014, y + b * 0.57, 0.011 * a)
      else leaf(m, y + b * 0.57, Math.max(0.45, 0.013 * a))

      if (tied) {
        T(m, y + b * 0.015, a * 0.5, a * 0.23, b * 0.2, ink)
        T(m, y + b * 0.02, a * 0.46, a * 0.2, b * 0.2, c[1])
        for (let j = -2; j <= 2; j++) {
          L(m + j * a * 0.084, y + b * 0.03, m + j * a * 0.035, y + b * 0.18, c[2], 2)
          L(m + j * a * 0.084 - 1, y + b * 0.03, m + j * a * 0.035 - 1, y + b * 0.18, c[3])
        }

        R(m - a * 0.16, y + b * 0.18, a * 0.32, 5, ink)
        R(m - a * 0.16, y + b * 0.18 + 1, a * 0.32, 2, cream)
        for (const dir of [-1, 1]) {
          L(m, y + b * 0.2, m + dir * a * 0.23, y + b * 0.13, cream, 2)
          L(m + dir * a * 0.23, y + b * 0.13, m + dir * a * 0.19, y + b * 0.2, cream, 2)
          L(m + dir * a * 0.19, y + b * 0.2, m, y + b * 0.22, cream, 2)
          L(m, y + b * 0.2, m + dir * a * 0.17, y + b * 0.39, cream)
        }
      } else {
        E(m, y + b * 0.28, a * 0.42, b * 0.15, ink)
        E(m, y + b * 0.28, a * 0.4, b * 0.13, lined ? '#f8eac4' : c[3])
        E(m, y + b * 0.28, a * 0.36, b * 0.108, c[0])
        if (filled) E(m, y + b * 0.31, a * 0.32, b * 0.083, c[1])
        for (let k = 0; k < 21; k++) {
          const w = (k - 10) / 10
          const xx = m + w * a * 0.38
          const yy = y + b * (0.28 + 0.116 * Math.sqrt(1 - w * w))
          R(xx - 1, yy, 2, 1, cream)
          R(xx, yy + 2, 2, 1, c[1])
        }
        for (const dir of [-1, 1]) {
          const x = m + dir * a * 0.35
          L(x, y + b * 0.32, x + dir * a * 0.055, y + b * 0.42, ink, 2)
          L(x + dir * a * 0.055, y + b * 0.42, x + dir * a * 0.042, y + b * 0.59, ink, 2)
          L(x + dir * a * 0.042, y + b * 0.59, x + dir * a * 0.065, y + b * 0.58, cream, 2)
          L(x, y + b * 0.32, x + dir * a * 0.055, y + b * 0.42, cream)
          L(x + dir * a * 0.055, y + b * 0.42, x + dir * a * 0.042, y + b * 0.59, cream)
        }
      }
    }
    function pan(x: number, y: number, a: number, b: number) {
      const m = x + a / 2
      const d = b * 0.1
      E(m, y + b - d, a * 0.44, d * 0.63, shadow)
      box(m - a * 0.08, y + b * 0.51, a * 0.16, b * 0.34, '#697581', coal, snow)
      T(m, y + b * 0.77, a * 0.52, a * 0.72, d, '#323950')
      R(m - a * 0.35, y + b * 0.81, a * 0.7, 2, steel)
      T(m, y + b * 0.31, a, a * 0.59, b * 0.35, ink)
      T(m, y + b * 0.32, a - 4, a * 0.58, b * 0.32, '#6b93a5')
      T(m - a * 0.19, y + b * 0.34, a * 0.17, a * 0.08, b * 0.28, '#bcdce5')
      E(m, y + b * 0.32, a * 0.494, d * 1.45, coal)
      E(m, y + b * 0.32, a * 0.473, d * 1.29, snow)
      E(m, y + b * 0.32, a * 0.444, d * 0.97, '#405775')
      E(m, y + b * 0.34, a * 0.413, d * 0.81, '#dbc693')
      R(m - a * 0.31, y + b * 0.52, a * 0.62, 1, steel)
      R(m - a * 0.27, y + b * 0.61, a * 0.54, 1, coal)
    }
    function loom(x: number, y: number, a: number, b: number, dial: number, recoil: number) {
      const m = x + a / 2
      const d = Math.min(b * 0.47, a * 0.46)
      E(m, y + b / 2, d, d, ink)
      E(m, y + b / 2, d - 2, d - 2, '#916134')
      E(m, y + b / 2, d - 4, d - 4, '#f5ddb0')
      E(m, y + b / 2, d - 6, d - 6, '#fbeab8')
      for (let j = -6; j <= 6; j++) {
        const rad = j * 0.205
        L(
          m + Math.sin(rad) * d * 0.82,
          y + b / 2 - Math.cos(rad) * d * 0.82,
          m + Math.sin(rad) * d * 0.65,
          y + b / 2 - Math.cos(rad) * d * 0.65,
          j === 0 ? '#bb4032' : coal,
          j % 3 === 0 ? 2 : 1
        )
      }
      const rad = Math.atan(dial * 0.22) * 0.76 + recoil
      L(m, y + b * 0.59, m + Math.sin(rad) * d * 0.71, y + b * 0.54 - Math.cos(rad) * d * 0.74, '#a12d2c', 2)
      E(m, y + b * 0.59, d * 0.1, d * 0.1, ink)
      R(m - 1, y + b * 0.59 - 2, 2, 2, gold)
    }
    function purse(x: number, y: number, a: number, b: number) {
      E(x + a * 0.5, y + b * 0.88, a * 0.46, b * 0.09, shadow)
      box(x + a * 0.14, y + b * 0.05, a * 0.68, b * 0.42, '#527f68', ink, '#c5d293')
      box(x + a * 0.21, y + b * 0.11, a * 0.59, b * 0.52, '#ad7855', ink, '#ffe697')
      box(x + 1, y + b * 0.19, a - 3, b * 0.66, '#84352d', ink, '#df7a44')
      for (let j = 3; j < a - 8; j += 5) {
        R(x + j, y + b * 0.25, 3, 1, '#fbbe78')
        R(x + j, y + b * 0.78, 3, 1, '#d07540')
      }
      box(x + a * 0.73, y + b * 0.37, a * 0.25, b * 0.29, '#ae5836')
      E(x + a * 0.82, y + b * 0.5, 3, 3, gold)
    }
    return {
      g,
      R,
      E,
      T,
      L,
      box,
      fade,
      grit,
      rand,
      light,
      lamp,
      crate,
      timber,
      stand,
      vendor,
      tote,
      sack,
      pan,
      loom,
      neighbor,
      purse,
      fish,
      fruit,
      leaf,
    }
  }
  const harvest = new Map<string, string>()
  function garden(q: { id: string }) {
    if (!['f08', 'f17', 'f18', 'f19', 'f38', 'f42', 'f53'].includes(q.id)) return ''
    if (harvest.has(q.id)) return harvest.get(q.id)
    const canvas = document.createElement('canvas')
    const { R, L, E, rand } = brush(canvas, 68, 58, 271 + Number(q.id.slice(1)) * 317)
    const root = q.id === 'f17'
    if (root || q.id === 'f18') {
      if (root) {
        for (const [x, y] of [
          [41, 6],
          [51, 3],
          [54, 12],
          [61, 9],
          [57, 5],
        ] as const) {
          L(43, 18, x, y, ink, 4)
          L(44, 18, x + 1, y, '#468045', 2)
          L(45, 18, x + 1, y + 1, '#aaba3b')
          E(x, y + 1, 4, 3, ink)
          E(x, y + 1, 3, 2, '#2e7640')
          R(x - 1, y - 1, 3, 2, '#a4cb46')
        }
      }
      const body = root
        ? ['#632a30', '#a3462c', '#da5524', '#fc852c', '#ffb746', '#ffe780']
        : ['#123039', '#145242', '#25734a', '#64a842', '#88c44b', '#c2df57']
      for (let y = 0; y < 58; y++) {
        for (let x = 0; x < 68; x++) {
          const a = (42 - x) * 0.69 + (y - 19) * 0.72
          const z = (x - 42) * 0.72 + (y - 19) * 0.69 - Math.sin(a * 0.16) * 1.1
          const w = root ? Math.min(10.3, 11 - a * 0.217, Math.sqrt(Math.max(0, 101 - (a < 0 ? a * a : 0)))) : 8.3
          const edge = Math.max(Math.abs(z) - w, -a - 7.7, a - (root ? 44 : 42))
          if (edge > 1.3) continue
          const k = z / w
          const band = k < -0.88 ? 1 : k < -0.6 ? 4 : k < -0.21 ? 3 : k < 0.35 ? 3 : k < 0.75 ? 2 : 1
          const c = rand(19) ? band : Math.min(5, band + 1)
          R(x, y, 1, 1, edge > 0 ? ink : edge > -0.8 ? body[0] : body[c])
        }
      }
      if (root) {
        for (const [x, y, n] of [
          [35, 14, 5],
          [31, 18, 6],
          [28, 20, 5],
          [26, 25, 6],
          [20, 33, 4],
          [16, 41, 4],
        ] as const) {
          L(x, y, x + n, y + Math.ceil(n * 0.6), '#bc4b28')
          L(x, y - 1, x + n - 1, y + Math.ceil(n * 0.6) - 2, '#ffdf76')
        }
        for (const [x, y, n] of [
          [41, 21, 4],
          [37, 26, 6],
          [32, 32, 2],
          [25, 36, 3],
          [20, 42, 4],
        ] as const) {
          L(x, y, x + n, y + Math.ceil(n * 0.6), '#793037')
          R(x + 1, y - 1, 2, 1, '#ff9539')
        }
        L(33, 14, 40, 11, '#ffd781', 2)
        R(32, 15, 3, 2, '#ffe995')
        L(12, 51, 10, 55, '#722e30')
        L(15, 50, 14, 54, '#d76b2f')
      } else {
        L(32, 16, 14, 35, '#ccf772')
        L(42, 22, 22, 43, '#245d43', 2)
        for (let j = 0; j < 21; j++) {
          const y = 14 + rand(29)
          R(53 - y + rand(12), y, 2, 1, rand(2) ? '#c3de6b' : '#184336')
        }
      }
    } else if (q.id === 'f08') {
      for (const [x, y, d] of [
        [24, 26, 16],
        [41, 34, 18],
      ] as const) {
        E(x, y, d + 1, d * 0.84, ink)
        E(x, y, d, d * 0.77, '#7e4332')
        E(x - 1, y - 2, d - 1, d * 0.68, '#b7713a')
        E(x - 3, y - 3, d - 4, d * 0.58, '#db994c')
        E(x - 5, y - 5, d - 8, d * 0.4, '#efbf66')
        L(x - 11, y - 5, x - 6, y - 9, '#f7d786', 2)
        for (let j = 0; j < 13; j++) {
          const u = x - 10 + rand(21),
            v = y - 9 + rand(18)
          R(u, v, 2, 1, '#8e4c34')
          R(u + 1, v + 1, 1, 1, '#ffe28d')
        }
      }
    } else if (q.id === 'f19' || q.id === 'f42') {
      for (const [x, y, d] of q.id === 'f19'
        ? [
            [30, 17, 11],
            [44, 25, 13],
            [19, 33, 11],
            [37, 40, 12],
          ]
        : [[34, 32, 23]]) {
        E(x, y, d + 1, d * 0.88, ink)
        E(x, y, d, d * 0.81, '#a23333')
        E(x - 1, y - 2, d - 2, d * 0.67, '#ea4a29')
        E(x - d * 0.18, y - d * 0.19, d * 0.64, d * 0.49, '#ff7535')
        L(x - d * 0.7, y - d * 0.21, x - d * 0.44, y - d * 0.47, '#ffd17b', 2)
        for (let j = -1; j <= 1; j++) L(x, y - d * 0.66, x + d * 0.47 * j, y - d * (j ? 0.4 : 1.06), '#476c33', 2)
        L(x - d * 0.26, y - d * 0.65, x, y - d * 0.67, '#a8cd47', 2)
      }
    } else {
      for (const [x, y] of [
        [17, 39],
        [20, 44],
        [22, 47],
      ] as const) {
        for (let j = 0; j < 3; j++) {
          const v = 32 + j * 5 - rand(6)
          L(x, y, x + v, y - v, ink, 6)
          L(x + 1, y + 1, x + v + 1, y - v + 1, '#238858', 4)
          L(x + 1, y + 1, x + v, y - v + 1, '#9dc64b', 2)
        }
        L(x - 4, y + 5, x + 16, y - 14, '#e0e3a4', 5)
        L(x - 4, y + 5, x + 8, y - 8, '#fff6d0', 3)
        for (let j = 0; j < 3; j++) L(x - 4, y + 5, x - 10 + j * 3, y + 7, '#ad7b47')
      }
      L(27, 28, 40, 44, '#67252e', 4)
      L(26, 29, 39, 45, '#ce4a34', 2)
      R(31, 34, 3, 3, '#ffbc57')
    }
    const icon = '<img alt="" aria-hidden="true" class="al-print" src="' + canvas.toDataURL() + '">'
    harvest.set(q.id, icon)
    return icon
  }
  function paint(root: HTMLElement, s: State, street: HTMLImageElement): Env {
    const p = s.produceShift
    const lane = p.stage === 'lane'
    const step = Math.max(1, Math.round(Math.min(root.clientWidth / 570, root.clientHeight / 354)))
    const canvas = findCanvas(root, '.pm-scene')
    const w = Math.round(root.clientWidth / step),
      h = Math.round(root.clientHeight / step)
    const {
      g,
      R,
      E,
      T,
      L,
      box,
      fade,
      grit,
      rand,
      light,
      lamp,
      crate,
      timber,
      stand,
      vendor,
      tote,
      sack,
      purse,
      fruit,
      leaf,
    } = brush(canvas, w, h, 4702 + s.loc * 358)
    const dark = minute(s) < 410 || minute(s) > 1010
    const sky = services.W.weather(s)
    const horizon = Math.round(h * (lane ? 0.67 : 0.365))
    const v = p.rack < 0 ? 0 : p.rack
    const closed = !services.Produce.shop(s)?.open
    const [night, tint, trim, hi] = colors[v]
    fade(0, 0, w, h, dark ? '#202841' : '#6c94c8', '#453243')
    if (street?.naturalWidth) {
      const a = Math.floor(street.naturalWidth / 2),
        b = Math.floor(street.naturalHeight / 2)
      const sw = Math.min(a, (w / horizon) * b)
      g.drawImage(street, a * (s.loc % 2) + (a - sw) / 2, b * (s.loc % 4 > 1 ? 1 : 0), sw, b, 0, 0, w, horizon)
    }
    R(0, 0, w, horizon, dark ? '#0d153983' : sky.storm ? '#94a2c675' : '#b5d8ef33')
    fade(0, horizon, w, h - horizon, '#455574', '#1e233a')
    for (let j = 0; j < 720; j++) {
      const y = horizon + rand(h - horizon)
      R(rand(w), y, 2 + rand(39), 1, rand(3) ? '#7a9fca33' : '#0c163860')
    }
    for (let x = -32; x < w + 24; x += 74) {
      R(x, 0, 4, horizon, ink)
      R(x + 3, 0, 2, horizon, '#70474a')
      R(x, 0, 1, horizon, '#de9957')
      L(x, 17, x + 38, 44, coal, 2)
      L(x + 74, 17, x + 38, 44, coal, 2)
      R(x + 3, 45, 74, 2, ink)
      for (let j = 0; j < 2; j++) {
        const a = x + rand(50),
          b = horizon - rand(16) - 16
        E(a, b - 8, 4, 5, '#29213a')
        R(a - 4, b - 12, 9, 2, rand(2) ? '#b6553f' : '#566b98')
        T(a, b - 4, 10, 16, 15, colors[rand(6)][1])
        R(a - 4, b + 11, 3, 7, coal)
        R(a + 2, b + 11, 3, 7, ink)
      }
    }
    R(0, 0, w, 10, ink)
    R(0, 10, w, 3, '#ac6144')
    R(0, 13, w, 3, '#332237')
    for (let j = 0; j < w; j++) {
      const y = 18 + Math.round((Math.sin(j / 32) + 1) * 6)
      R(j, y, 1, 2, ink)
      if (j % 14 === 0) {
        R(j, y + 2, 2, 2, '#fff6b4')
        light(j, y + 3, 9, '#ffc161', 0.68)
      }
    }
    if (lane) {
      for (let i = 0; i < 4; i++) {
        const y = horizon + Math.floor(h * (0.054 * i + 0.012 * i * i))
        R(0, y, w, 1, '#18182e')
        R(0, y + 1, w, 1, '#8e9dc266')
        for (let x = 60 - i * 28; x < w; x += 118 + i * 17)
          L(x, y, x + (x - w / 2) * 0.1, y + h * 0.08, '#171832aa')
      }
      for (let j = 0; j < 5; j++) {
        const x = (w * (j + 0.4)) / 5
        for (let i = 0; i < 35; i++)
          R(
            x + rand(36) - 23,
            horizon + rand(h - horizon),
            1 + rand(20),
            1,
            (i % 2 ? '#ff9247' : '#ffd587') + '54'
          )
      }
      for (let i = 0; i < w / 3; i++) {
        const x = rand(w)
        const y = horizon + rand(h * 0.14)
        E(x, y, 2 + rand(13), rand(4), i % 3 ? '#adbfde' : '#e0e5f3')
        R(x, y - 2, 3 + rand(8), 1, snow)
      }
      for (const x of [2, w - 28]) lamp(x, h * 0.122, 1.5)
      if (w > 410) {
        for (let j = 0; j < 3; j++) crate(-15, h * 0.705 + j * 19, 48, 22, 1, j === 0)
        crate(w - 43, h * 0.81, 48, 25, 2)
      }
    } else {
      const top = horizon - 7
      R(0, 0, w, top, shadow)
      for (let x = -15; x < w; x += 23) {
        const a = rand(5)
        const y = 23 + rand(4)
        if (x < w * 0.35 || x > w * 0.77) {
          const b = 6 + a * 2
          for (let j = 0; j < 3; j++) {
            const xx = x + rand(10)
            R(xx, 0, 1, y + b + 14, ink)
            if (v === 1) {
              E(xx, y + b + 9, 2, 9, '#879aaa')
              E(xx - 1, y + b + 11, 1, 5, '#dfd3b4')
            } else fruit(xx, y + b + 12, 0.84, v + j)
          }
        }
      }
      for (let j = 0; j < 2; j++) {
        const x = j ? w * 0.72 : 0
        for (let i = 0; i < 4; i++) crate(x + i * w * 0.07, top - h * 0.075 - rand(5), w * 0.071, h * 0.08, v)
      }
      const slat = 19
      for (let x = 0; x < w; x += slat) {
        const c = (x / slat) % 2 ? tint : trim
        const end = 17 + rand(4)
        R(x, 0, slat, end, c)
        R(x, 0, 2, end, night)
        R(x + 2, 0, 1, end, hi)
        E(x + 9, end, 9, 4, night)
        E(x + 9, end - 2, 9, 4, c)
        R(x + 1, end - 5, slat - 1, 2, hi)
      }
      for (const x of [0.052, 0.44, 0.87]) lamp(w * x, h * (x === 0.44 ? 0.12 : 0.151), Math.max(1, h / 270))
      timber(0, top, w, h - top)
      R(0, top, w, 2, ink)
      R(0, top + 2, w, 2, '#fcb96a')
      fade(0, top, w, h - top, '#4b1b1900', '#160f2d91')
      for (let j = 0; j < 4; j++) {
        const x = (w * (j + 0.37)) / 4,
          y = top + rand(h * 0.36)
        light(x, y, w * 0.18, '#f7843c', 0.22)
      }
      if (p.stage === 'beam') {
        R(0, h * 0.361, w, h * 0.354, '#112235')
        fade(0, h * 0.367, w, h * 0.342, '#547e83', '#224049')
        R(0, h * 0.7, w, 1, '#f9cb7e')
        for (let j = 0; j < 18; j++) {
          const x = (w * (j + 0.5)) / 18
          const y = h * (j % 2 ? 0.381 : 0.683)
          E(x, y, 2.3, 2.3, ink)
          E(x, y - 1, 1.9, 1.9, '#789597')
          R(x - 1, y - 1, 3, 1, '#314052')
        }
        for (const k of [0.04, 0.962]) {
          const x = w * k
          for (let j = 0; j < 6; j++) R(x - 3, h * (0.456 + 0.019 * j), 6, 2, '#20333db5')
        }
        R(0, h * 0.376, w, 1, '#aec6ab66')
        R(0, h * 0.686, w, 1, '#15273999')
        grit(0, h * 0.37, w, h * 0.33, (w * h) / 90)
      }
    }
    function draw(el: HTMLElement) {
      const b = el.getBoundingClientRect()
      const r = root.getBoundingClientRect()
      const x = ((b.x - r.x) * w) / r.width,
        y = ((b.y - r.y) * h) / r.height,
        a = (b.width * w) / r.width,
        z = (b.height * h) / r.height
      const k = el.dataset.ink
      const i = Number(el.dataset.i) || 0
      if (k === 'stand') stand(x, y, a, z, i, closed, services.Produce.closing(s), sky.storm)
      if (k === 'vendor') {
        const d = Math.min(a / 68, z / 75)
        const top = horizon - 7
        vendor(x + a * 0.5, top - 72 * d, d, v)
      }
      if (k === 'basket') tote(x, y, a, z, p.lines.length)
      if (k === 'crate') crate(x + 2, y + 1, a - 5, z - 3, v, false)
      if (k === 'pan') {
        const c = findCanvas(el, 'canvas')
        brush(c, a, z, 93).pan(0, 0, a, z)
      }
      if (k === 'sack') sack(x, y, a, z, i, p.bags[i]?.length, p.tied[i], p.lined[i])
      if (k === 'purse') purse(x, y, a, z)
      if (k === 'tray') {
        E(x + a * 0.5, y + z * 0.7, a * 0.44, z * 0.18, shadow)
        E(x + a * 0.5, y + z * 0.64, a * 0.45, z * 0.17, '#aec4c1')
        E(x + a * 0.5, y + z * 0.61, a * 0.41, z * 0.14, '#466172')
      }
      if (k === 'line') {
        E(x + a * 0.5, y + z * 0.45, a * 0.4, z * 0.4, ink)
        for (let j = 0; j < 5; j++)
          E(
            x + a * 0.5,
            y + z * 0.45,
            a * (0.365 - 0.056 * j),
            z * (0.37 - 0.056 * j),
            ['#a76439', '#ffc87e'][j % 2]
          )
      }
      if (k === 'side') {
        const m = x + a * 0.5
        E(m, y + 0.56 * z, a * 0.355, z * 0.22, shadow)
        E(m, y + z * 0.5, a * 0.36, z * 0.2, steel)
        E(m, y + z * 0.45, a * 0.36, z * 0.2, snow)
        E(m, y + z * 0.45, a * 0.31, z * 0.135, '#803f32')
        const d = Math.max(0.8, Math.min(a / 57, z / 34))
        for (let j = 0; j < 10; j++) {
          const xx = m + rand(a * 0.38) - a * 0.19,
            yy = y + z * 0.31 + rand(z * 0.16)
          if (i === 2) fruit(xx, yy, d, 3)
          else if (i === 1) {
            E(xx, yy, 4 * d, 5 * d, '#83432d')
            E(xx - d * 0.45, yy - 0.7 * d, 3.5 * d, 4 * d, '#d58944')
            R(xx - d * 2, yy - 3 * d, 2 * d, d, '#ffe1a6')
          } else {
            for (let k = 0; k < 9; k++)
              L(
                xx + rand(8),
                yy + rand(6),
                xx + rand(14) - 7,
                yy - rand(10),
                ['#295744', '#cfd978', '#fce0a7', '#3a8363', '#f8894c'][rand(5)],
                2
              )
          }
        }
      }
      if (k === 'slat') {
        const cx = x + a / 2
        box(x, y, a, z, tint, ink, hi)
        R(cx - a * 0.4, y + z - 4, a * 0.8, 1, hi)
        for (const xx of [x + 4, x + a - 6]) R(xx, y + z * 0.5, 2, 2, gold)
      }
      if (k === 'stamp') {
        const m = x + a * 0.5
        E(m, y + z * 0.76, a * 0.44, z * 0.105, shadow)
        T(m, y + z * 0.38, a * 0.36, a * 0.72, z * 0.16, ink)
        box(x + a * 0.11, y + z * 0.51, a * 0.78, z * 0.2, '#b04a2d')
        R(m - a * 0.35, y + z * 0.56, a * 0.7, z * 0.1, '#7d2e2b')
        for (let n = -3; n <= 3; n++) {
          R(m + n * a * 0.087 - 1, y + z * (n % 2 ? 0.59 : 0.57), 2, z * 0.05, '#dd8d53')
          if (n % 2) R(m + n * a * 0.087 - 3, y + z * 0.6, 5, 1, '#f4c477')
        }
        R(m - a * 0.34, y + z * 0.69, a * 0.68, 3, ink)
        R(m - a * 0.34, y + z * 0.7, a * 0.68, 2, '#c7332e')
        E(m, y + z * 0.29, a * 0.15, z * 0.23, ink)
        E(m, y + z * 0.26, a * 0.126, z * 0.18, '#df6742')
        E(m + a * 0.015, y + z * 0.325, a * 0.11, z * 0.125, '#9f352c')
        E(m - a * 0.018, y + z * 0.23, a * 0.102, z * 0.134, '#dc5a37')
        E(m - a * 0.046, y + z * 0.185, a * 0.05, z * 0.055, '#fa9c56')
        R(m - a * 0.075, y + z * 0.19, 2, 3, cream)
        R(m - a * 0.12, y + z * 0.427, a * 0.24, 2, gold)
      }
      if (k === 'chute') {
        const add = i === 1
        E(x + a / 2, y + 0.82 * z, 0.42 * a, 0.1 * z, shadow)
        E(x + a / 2, y + 0.66 * z, 0.44 * a, 0.22 * z, ink)
        E(x + a / 2, y + 0.64 * z, 0.43 * a, 0.2 * z, steel)
        E(x + a / 2, y + 0.62 * z, 0.39 * a, 0.155 * z, '#39536a')
        L(x + a * 0.53, y + 0.53 * z, x + a * 0.73, y + 0.21 * z, ink, 5)
        L(x + a * 0.53, y + 0.53 * z, x + a * 0.73, y + 0.21 * z, add ? '#5ba980' : '#c86038', 4)
        L(x + a * 0.56, y + 0.52 * z, x + a * 0.74, y + 0.23 * z, cream)
        if (!p.beam) return
        const count = add ? 4 - Math.max(0, p.beam.trim) : 2 - Math.min(0, p.beam.trim)
        for (let j = 0; j < count; j++) {
          const xx = x + a * (0.28 + 0.13 * (j % 4)),
            yy = y + z * (0.49 + 0.11 * Math.floor(j / 4))
          const v = services.Produce.goods(s, p.beam.id)
          const col = services.Produce.wet(v)
            ? '#fd9475'
            : /胡萝卜|南瓜|橘|甜椒/.test(v.name)
              ? '#ff933c'
              : '#a5cd5c'
          E(xx, yy, a * 0.088, a * 0.07, '#453239')
          E(xx - 1, yy - 1, a * 0.07, a * 0.057, col)
          R(xx - a * 0.036, yy - 2, 2, 1, cream)
        }
      }
      if (k === 'rack') {
        box(x, y + 0.43 * z, a, 0.19 * z, '#a96037', ink, '#f8c088')
        for (let j = 0; j <= 20; j++) {
          const xx = x + 4 + ((a - 8) * j) / 20
          const high = j % 5 === 0 ? 0.21 : 0.34
          R(xx, y + z * high, 1, (0.49 - high) * z, j % 5 === 0 ? cream : '#ffc57a')
          R(xx, y + z * 0.47, 1, z * 0.1, ink)
        }
      }
    }
    for (const el of root.querySelectorAll<HTMLElement>('[data-ink]')) draw(el)
    if (!lane && w > 480) {
      leaf(4, h - 9, 2)
      fruit(w - 2, h - 9, 2, 0)
    }
    if (closed && p.stage === 'lane') R(0, 0, w, h, '#10173151')
    const foreground = root.querySelector<HTMLElement>('.pm-neighbor')
    const person = foreground?.getBoundingClientRect()
    return {
      step,
      closed,
      rain: sky.sky.includes('雨'),
      storm: sky.storm || /雪|雨/.test(sky.sky),
      visitor:
        person && foreground
          ? [
              person.x / step,
              person.y / step,
              person.width / step,
              person.height / step,
              Number(foreground.dataset.i),
            ]
          : null,
    }
  }
  function weather(root: HTMLElement, frame: number, env: Env) {
    const canvas = findCanvas(root, '.pm-air')
    const w = Math.round(root.clientWidth / env.step)
    const h = Math.round(root.clientHeight / env.step)
    const { E, R, L, rand, neighbor } = brush(canvas, w, h, 273)
    const lane = root.classList.contains('pm-lane')
    if (env.visitor) neighbor(...env.visitor, frame)
    if (env.storm) {
      for (let i = 0; i < w * 0.58; i++) {
        const y = (rand(h) + frame * 2) % h
        const x = (rand(w) + Math.floor(Math.sin(frame * 0.17 + i) * 3) + w) % w
        if (lane || y < h * 0.35) {
          if (env.rain) L(x, y, x - 2, y + 5, '#ccd8f26e')
          else R(x, y, 1 + rand(2), 1 + rand(2), '#e6f5ff87')
        }
      }
    }
    if (lane && env.closed) return
    for (const el of root.querySelectorAll('[data-ink="vendor"],[data-ink="stand"]')) {
      const r = el.getBoundingClientRect()
      const x = (r.x + r.width * 0.54) / env.step
      const y = (r.y + r.height * (lane ? 0.5 : 0.48)) / env.step
      for (let i = 0; i < 7; i++) {
        const j = (frame + i) % 39
        if (j < 19)
          E(x + j * 0.93, y - Math.floor(j * 0.5) + Math.sin(i) * 2, 2 + j * 0.36, 1 + j * 0.18, '#e4edff12')
      }
    }
  }
  function dial(root: HTMLElement, env: Env, diff: number, recoil = 0) {
    const canvas = findCanvas(root, '.pm-dial canvas')
    const a = canvas.offsetWidth / env.step,
      b = canvas.offsetHeight / env.step
    brush(canvas, a, b, 11).loom(0, 0, a, b, diff, recoil)
  }
  return Object.freeze({ paint, weather, dial, garden })
}

import { CampPixel, type Pixels } from './camp-pixel.ts'
import { minute } from './calendar.ts'
import type { WorldState as State } from './state'
type Dependencies = { W: { weather(s: State): { precip: number } } }
export function createTellerArt(deps: Dependencies) {
  const ink = '#101728',
    black = '#091221',
    sea = '#1f7276',
    spruce = '#133e4d',
    emerald = '#4eb5a6',
    cyan = '#8bf5d0',
    brass = '#c78a4f',
    gold = '#ffd586',
    cream = '#fff3cc',
    red = '#b34438',
    hair = '#251e30',
    skin = '#ec9f70',
    peach = '#ffd398'
  const round = Math.round
  function shadow(p: Pixels, x: number, y: number, w: number, h = 5) {
    p.ellipse(x, y, w, h, '#140e2066')
    p.ellipse(x, y, w * 0.79, Math.max(1, round(h * 0.58)), '#120e22aa')
  }
  function edge(
    p: Pixels,
    x: number,
    y: number,
    w: number,
    h: number,
    fill = sea,
    top = emerald,
    bottom = spruce
  ) {
    p.rect(x - 1, y - 1, w + 2, h + 3, ink)
    p.rect(x, y, w, h + 1, bottom)
    p.rect(x, y, w - 2, h - 2, fill)
    p.rect(x, y, w, 1, top)
    p.rect(x, y, 1, h - 1, top)
    p.patch(x + 1, y + 1, w - 3, h - 3, ['#ffffff18', '#0c13212d'], (w * h) / 54, 3)
  }
  function bolt(p: Pixels, x: number, y: number) {
    p.ellipse(x, y, 2, 2, ink)
    p.rect(x - 1, y - 1, 3, 3, '#94a8ae')
    p.rect(x - 1, y - 1, 2, 1, cream)
    p.dot(x, y, ink)
  }
  function chrome(p: Pixels, x: number, y: number, w: number, h: number, vertical = false) {
    p.rect(x - 1, y - 1, w + 2, h + 2, ink)
    for (const [i, c] of [
      '#405068',
      '#89abbc',
      '#fae5c2',
      '#b0bfd1',
      '#71869a',
      '#38475d',
      '#273753',
      '#506178',
    ].entries()) {
      const d = round(((vertical ? w : h) * i) / 8)
      p.rect(x + (vertical ? d : 0), y + (vertical ? 0 : d), vertical ? w - d : w, vertical ? h : h - d, c)
    }
  }
  function wood(p: Pixels, y: number) {
    const { rect, fade, line, patch, pick, rand, w, h } = p
    const browns = ['#e6a15a3d', '#dd804022', '#27142747', '#7d42282e']
    for (let j = y; j < h; j += 32) {
      fade(0, j, w, 32, '#a55c39', '#784332')
      rect(0, j, w, 1, '#371e2d')
      rect(0, j + 1, w, 1, '#f7b876')
      for (let k = 0; k < w / 6; k++) {
        const x = rand(w),
          r = j + 2 + rand(29)
        line(x, r, x + rand(32), r, pick(browns))
      }
      patch(0, j, w, 31, browns, w * 1.1, 5)
    }
    fade(0, y, w, h - y, '#f0b0532b', '#240f289e')
    p.halo(w * 0.48, y + 45, round(w * 0.33), '#ffb95150')
    chrome(p, 0, y - 5, w, 5)
  }
  function mat(p: Pixels, x: number, y: number, w: number, h: number) {
    edge(p, x, y, w, h, '#235451', '#799476', '#1c2a39')
    p.fade(x + 3, y + 2, w - 6, h - 5, '#173f4200', '#102634ac')
    p.patch(x + 2, y + 2, w - 4, h - 4, ['#9fbe9331', '#0f243744', '#34717158'], (w * h) / 14, 2)
    for (const j of [y + 4, y + h - 6]) p.line(x + 4, j, x + w - 5, j, '#e4b562', 1, 2)
    for (const j of [x + 4, x + w - 6]) p.line(j, y + 4, j, y + h - 5, '#e4b562', 1, 2)
  }
  function city(p: Pixels, s: State, base: number) {
    const { w, h, rect, fade, line, rand, patch } = p
    const daylight = minute(s) >= 390 && minute(s) < 1040
    rect(0, 0, w, h, daylight ? '#97b4d6' : '#22426b')
    const span = Math.max(w, round(base * 2.09))
    CampPixel.district(p, s, (w - span) / 2, 0, span, base, daylight)
    fade(0, 0, w, base, daylight ? '#78bbf536' : '#0c19494e', '#0c284a32')
    if (deps.W.weather(s).precip > 0) patch(0, 0, w, base, ['#fff5', '#eeec', '#fffa'], (w * base) / 640)
    for (let x = 0; x < w; x += Math.max(72, round(w * 0.158))) {
      rect(x - 2, 0, 8, base, '#182435')
      rect(x, 0, 2, base, '#406279')
      line(x + 4, 0, x + 4, base, '#809aaa')
      const h1 = rand(20) + 16
      for (let i = 0; i < 4; i++) line(x + 10 + i * 4, h1, x + 25 + i * 4, h1 - 15, '#d5feff35', i === 2 ? 4 : 1)
    }
    for (let x = 0; x < w; x += 5) {
      const k = rand(6) + 1
      rect(x, base - k, 5, k, '#a9c4e0')
      rect(x, base - k, 5, 1, '#f0f5ff')
    }
    chrome(p, 0, base - 2, w, 7)
    const dy = (h - base) * 0.11
    fade(0, base + 6, w, h - base, '#a99283', '#504052')
    for (let x = -w; x < 2 * w; x += Math.max(37, w / 11)) {
      const target = (x - w / 2) * 3 + w / 2
      line(x, base + 6, target, h, '#35283c88')
      line(x + 1, base + 6, target + 1, h, '#c9b8a35c')
    }
    for (let i = 1; i <= 3; i++) {
      const y = base + 5 + dy * i * i
      rect(0, y, w, 1, '#443449')
      rect(0, y + 1, w, 1, '#d4aa8c')
    }
    patch(0, base + 6, w, h - base, ['#efcca226', '#24152f2e'], w * 0.78, 12)
    rect(0, 0, w, 19, black)
    rect(0, 5, w, 7, '#354554')
    rect(0, 11, w, 1, '#7c6448')
    chrome(p, 0, 18, w, 4)
  }
  function lamp(p: Pixels, x: number, y: number) {
    const { rect, shape, halo, ellipse } = p
    rect(x - 1, 0, 3, y, ink)
    rect(x, 0, 1, y, '#b77a46')
    rect(x - 4, y - 7, 8, 6, ink)
    rect(x - 2, y - 6, 4, 4, brass)
    shape([x - 6, y - 3, x + 6, y - 3, x + 19, y + 9, x + 19, y + 13, x - 19, y + 13, x - 19, y + 9], ink)
    shape([x - 5, y - 2, x + 5, y - 2, x + 15, y + 9, x - 15, y + 9], '#a76c38')
    shape([x - 3, y - 2, x + 1, y - 2, x + 5, y + 9, x - 10, y + 9], '#ebae54')
    rect(x - 19, y + 10, 38, 2, '#ffd678')
    ellipse(x, y + 13, 15, 2, '#fff4b4')
    halo(x, y + 17, 58, '#ffb4449e')
    halo(x, y + 13, 21, '#fff09c9a')
    rect(x - 11, y + 12, 22, 2, '#ffffee')
  }
  function plant(p: Pixels, x: number, y: number, k = 1) {
    const { shape, rect, line, pick, rand } = p
    p.placed(x, y, k, () => {
      shadow(p, 0, 0, 23, 4)
      for (let i = 0; i < 24; i++) {
        const a = rand(64) - 32,
          b = -rand(40) - 33
        const c = pick(['#204c45', '#3f7249', '#1d6352', '#598459'])
        line(0, -14, a, b, '#2c412e')
        shape([a * 0.22, -31, a - 7, b + 6, a, b - 10, a + 6, b + 6], ink)
        shape([a * 0.26, -31, a - 5, b + 5, a, b - 8, a + 5, b + 5], c)
        line(a * 0.25, -31, a, b - 7, '#92ac5b')
      }
      shape([-19, -23, 19, -23, 13, 1, -13, 1], ink)
      shape([-17, -22, 17, -22, 12, -2, -12, -2], '#904532')
      rect(-11, -19, 10, 16, '#c57044')
      rect(-18, -23, 36, 5, '#73392c')
      rect(-16, -23, 32, 2, '#ecac64')
      rect(-11, -8, 23, 2, brass)
    })
  }
  function tao(p: Pixels, look: boolean) {
    const { ellipse, rect, line, shape, path } = p
    const shadow = '#b76f53',
      face = '#e6a76d',
      bright = '#ffd094',
      grey = '#829598',
      white = '#d0cbb2',
      deep = '#364456'
    shape([-45, 0, -43, -17, -35, -23, -22, -26, -15, -30, 18, -30, 25, -25, 38, -21, 44, -13, 45, 0], ink)
    shape([-41, -1, -40, -15, -34, -20, -14, -27, 15, -27, 36, -19, 41, -12, 41, -1], '#273f65')
    for (let i = -32; i <= 32; i += 4) line(i, -17, i + 2, -1, '#344f71')
    shape([-20, -24, 18, -24, 13, -7, 1, 0, -14, -8], white)
    shape([-14, -22, 14, -22, 10, -14, 1, -7, -10, -15], cream)
    shape([-5, -17, 6, -17, 3, -10, 6, -1, -3, 0, -2, -10], '#173052')
    line(-2, -11, 4, -14, brass)
    line(-2, -4, 3, -7, gold)
    for (const d of [-1, 1]) {
      shape([d * 17, -24, d * 28, -19, d * 21, -15, d * 24, -10, d * 11, -1, d * 5, -1], '#476486')
      line(d * 17, -24, d * 6, -2, '#7492a5')
      line(d * 31, -11, d * 30, -1, ink, 2)
      rect(d * 22 - 5, -14, 9, 3, '#20334c')
      if (d < 0) for (let i = 0; i < 3; i++) rect(-26 + i * 3, -14, 2, 4, gold)
      else {
        rect(20, -16, 9, 4, brass)
        rect(21, -16, 7, 2, cream)
      }
      ellipse(d * 24, -39, 5, 7, ink)
      ellipse(d * 24, -39, 3, 5, shadow)
      ellipse(d * 24, -40, 2, 3, face)
    }
    shape(
      [
        -26, -49, -23, -62, -19, -67, -10, -65, -5, -70, 13, -70, 20, -65, 24, -65, 27, -56, 23, -32, 14, -21, 7,
        -18, -13, -18, -23, -27,
      ],
      ink
    )
    shape(
      [-24, -54, -22, -62, -15, -64, -11, -61, -4, -67, 11, -68, 18, -63, 23, -63, 25, -54, 22, -36, -20, -34],
      deep
    )
    shape([-22, -53, -21, -59, -15, -61, -9, -58, -3, -64, 11, -65, 18, -61, 23, -57, 21, -40, -19, -39], grey)
    shape(
      [-19, -49, -16, -56, -7, -54, 9, -60, 18, -57, 21, -49, 21, -32, 13, -23, 6, -20, -12, -20, -21, -28],
      shadow
    )
    shape([-19, -45, -15, -54, -9, -53, 8, -58, 15, -57, 18, -47, 18, -32, 10, -25, -8, -24, -18, -31], face)
    path([-22, -53, -21, -59, -15, -61, -9, -58, -3, -64, 11, -65, 18, -61], white, 2)
    path([-7, -60, 0, -63, 8, -63], cream)
    path([2, -60, 9, -62, 16, -59], white)
    path([-9, -51, 0, -52, 8, -52], shadow)
    rect(-3, -49, 12, 1, '#c58560')
    for (const d of [-1, 1]) {
      const a = d * 10
      line(a + 6 * d, -45, a + 4 * d, -47, deep, 2)
      line(a + 4 * d, -47, a - 5 * d, -44, deep, 3)
      line(a + 4 * d, -48, a - 5 * d, -45, grey)
      rect(a - 4, -41, 9, 3, cream)
      line(a - 5, -42, a + 4, -42, hair, 2)
      rect(a - 2, -41, 3, 4, hair)
      rect(a - 6, -36, 8, 1, shadow)
      line(a + 4 * d, -35, a + 7 * d, -33, shadow)
      line(d * 21, -52, d * 21, -39, white, 2)
      rect(a - 6, -33, 3, 1, '#ffd097')
    }
    shape([-1, -42, -5, -34, 1, -33, 5, -35, 1, -36], shadow)
    rect(-2, -36, 5, 2, bright)
    shape([-15, -26, -9, -32, -4, -34, 2, -32, 7, -33, 14, -28, 16, -25, 6, -27, 1, -29, -3, -28, -9, -27], deep)
    line(-10, -30, -3, -33, grey, 2)
    line(4, -32, 11, -29, white)
    path([-5, -26, -2, -25, 4, -26], '#703e38')
    rect(-4, -22, 10, 2, white)
    for (const d of [-1, 1]) {
      const x = d * (look ? 16 : 21)
      ellipse(x, -3, 9, 6, ink)
      ellipse(x, -3, 7, 5, shadow)
      rect(x - 6, -7, 11, 5, face)
      for (let i = -4; i <= 4; i += 3) rect(x + i, -4, 1, 4, '#af6345')
    }
    if (look) {
      rect(-13, -10, 26, 10, '#ebdaa9')
      rect(-10, -8, 15, 1, '#6a6761')
      rect(-10, -5, 8, 1, '#8b7a66')
      rect(6, -6, 4, 4, red)
    } else {
      rect(-8, -8, 20, 7, '#552b34')
      rect(-6, -7, 15, 4, '#ae4835')
      rect(-3, -13, 8, 7, '#7a3743')
      rect(-5, -16, 12, 5, red)
      rect(-4, -16, 8, 1, '#e98c54')
    }
  }
  function folder(p: Pixels, x: number, y: number, w: number, h: number) {
    const { rect, line, shape, ellipse } = p
    edge(p, x - 5, y - 5, w + 10, h + 11, '#733339', '#f5bd72', '#2e2636')
    rect(x - 3, y - 2, w + 5, h + 6, '#c48858')
    for (let j = 3; j >= 1; j--) {
      rect(x + 1 - j, y + j, w + 2, h, '#986649')
      rect(x + 1 - j, y + j, w, h - 1, '#ffc886')
    }
    paper(p, x, y, w, h)
    p.fade(x + 1, y + 1, w * 0.075, h - 4, '#6f32414b', '#dfb77500', false)
    p.fade(x + w * 0.88, y + 2, w * 0.117, h - 6, '#d6955300', '#99552b38', false)
    for (let j = y + 11; j < y + h - 4; j += 16) {
      ellipse(x + 6, j, 2, 2, '#713e39')
      rect(x - 7, j - 1, 14, 3, ink)
      rect(x - 6, j - 1, 13, 1, '#ebc281')
      rect(x - 5, j, 11, 1, '#875f43')
    }
    line(x + 13, y + 3, x + 13, y + h - 6, '#b1423d68')
    line(x + 15, y + 3, x + 15, y + h - 6, '#b1423d44')
    const f = Math.min(w * 0.11, h * 0.16)
    shape([x + w - f, y, x + w, y, x + w, y + f], '#6b4131')
    shape([x + w - f, y, x + w, y + f, x + w - f, y + f], '#dda96b')
    shape([x + w - f + 2, y, x + w - 1, y + f - 1, x + w - f + 2, y + f - 2], cream)
  }
  function form(p: Pixels, x: number, y: number, w: number, h: number) {
    paper(p, x + 3, y + 3, w, h, 'red')
    paper(p, x - 2, y + 2, w, h, 'blue')
    paper(p, x, y, w, h, 'blue')
    const { line, ellipse, rect } = p
    for (const i of [x + 6, x + w - 6]) {
      for (let j = y + 8; j < y + h - 4; j += 10) {
        ellipse(i, j + 1, 2, 2, '#f7d7aa')
        ellipse(i, j, 2, 2, '#815540')
      }
    }
    for (const i of [x + 11, x + w - 11]) line(i, y + 1, i, y + h - 4, '#1d64658f', 1, 2)
    for (const j of [y + 4, y + h - 6]) rect(x + 11, j, w - 22, 1, '#33747494')
    p.fade(x + w * 0.45, y + 1, w * 0.06, h - 4, '#e1f9c700', '#8fb7a762', false)
    rect(x + w * 0.51, y + 1, 1, h - 4, '#ffffff5a')
    rect(x + 19, y - 3, 7, 9, '#795b3d')
    rect(x + 20, y - 3, 5, 8, '#d7b57a')
    rect(x + 20, y - 3, 5, 1, cream)
    rect(x + 21, y - 1, 2, 6, '#938554')
  }
  function clip(p: Pixels, x: number, y: number, w: number, h: number) {
    const { rect, line, ellipse } = p
    const m = x + w * 0.5
    rect(x + 2, y + 5, w, h - 3, '#222d3d76')
    rect(x, y, w, h - 3, '#e9d5a1')
    rect(x, y, w, 2, '#d29253')
    line(x + 3, y + h - 7, x + w - 4, y + h - 7, '#ae724d', 1, 2)
    for (const i of [x + 8, x + w - 8]) ellipse(i, y + h * 0.41, 2, 2, '#a56e42')
    edge(p, m - 18, y - 6, 36, 10, '#46596b', '#d0dfdd', '#2c3246')
    chrome(p, m - 17, y, 34, 5)
    for (const j of [-1, 1]) line(m + j * 9, y - 6, m + j * 11, y - 13, ink, 2)
    rect(m - 10, y - 14, 21, 2, ink)
    rect(m - 10, y - 14, 17, 1, '#a7bbbe')
  }
  function autograph(p: Pixels, x: number, y: number, k: number) {
    p.placed(x, y, k, () => {
      const strokes = [
        [11, 0, 15, 2],
        [0, 7, 30, 4],
        [6, 10, 7, 16, 19, 13, 22, 8, 6, 11],
        [3, 20, 23, 16, 14, 24, 15, 31, 9, 29],
        [0, 25, 28, 21, 37, 19, 40, 13, 36, 12],
        [34, 8, 56, 4],
        [43, 8, 46, 25, 44, 32],
        [54, 9, 50, 16],
        [31, 23, 59, 17, 68, 19],
      ]
      for (const stroke of strokes) p.path(stroke, '#123967', 2)
    })
  }
  function hand(p: Pixels, x: number, y: number, k: number, grip = false) {
    p.placed(x, y, k, () => {
      const { shape, rect, ellipse, line } = p
      const shade = '#b76747'
      shape([4, 6, 7, -7, 16, -13, 29, -11, 38, -4, 47, 11, 69, 31, 47, 55, 28, 33, 17, 28, 6, 17], ink)
      shape([6, 5, 8, -5, 18, -11, 27, -9, 35, -2, 45, 12, 65, 31, 48, 51, 31, 31, 18, 26, 8, 16], shade)
      shape([7, 4, 9, -5, 18, -10, 26, -8, 34, -1, 44, 11, 30, 24, 18, 21, 8, 13], skin)
      for (let j = 0; j < 4; j++) {
        const fy = grip ? 1 + j * 6 : 2 + j * 5
        const fx = grip ? j * 3 : -4 + j * 4
        line(fx, fy, fx + 17, fy - 5, ink, 8)
        line(fx, fy, fx + 17, fy - 5, shade, 6)
        line(fx, fy - 1, fx + 15, fy - 6, peach, 4)
      }
      ellipse(8, 6, 10, 7, ink)
      line(7, 6, 23, -3, ink, 12)
      ellipse(8, 6, 8, 5, peach)
      line(8, 6, 23, -3, skin, 9)
      line(5, 5, 20, -4, peach, 5)
      rect(3, 2, 7, 4, '#fff0c3')
      const reach = Math.max(120, Math.ceil((p.h - y) / k) + 58)
      shape([23, 31, 46, 9, 72, 22, 103, 46, reach + 67, reach, reach - 27, reach, 46, 78, 35, 58], ink)
      shape([26, 32, 46, 12, 69, 24, 101, 48, reach + 62, reach, reach - 17, reach, 50, 77, 39, 56], '#365574')
      shape([46, 12, 66, 24, 96, 44, reach + 58, reach, reach + 38, reach, 70, 43, 49, 29], '#597a8c')
      shape([44, 60, 72, 83, 66, 73, 106, 111, reach + 5, reach, reach - 20, reach, 50, 78], '#253a58')
      shape([77, 36, 105, 56, 92, 57, 134, 92, 101, 70, 78, 62, 111, 78], '#446481')
      shape([59, 67, 79, 77, 85, 87, 64, 72], '#192b4a')
      line(27, 32, 46, 14, '#a4aaaa', 3)
      line(37, 48, 61, 22, ink, 3)
      line(41, 49, 64, 23, '#789aaa', 2)
      ellipse(62, 34, 3, 3, ink)
      rect(61, 32, 3, 2, brass)
    })
  }
  function speaker(p: Pixels, x: number, y: number, k = 1) {
    p.placed(x, y, k, () => {
      p.ellipse(0, 0, 21, 21, ink)
      p.ellipse(0, 0, 20, 20, '#78909a')
      p.ellipse(0, 0, 18, 18, '#293a4b')
      for (let i = -4; i <= 4; i++)
        for (let j = -4; j <= 4; j++) if (i * i + j * j < 17) p.rect(4 * i - 1, 4 * j - 1, 2, 2, black)
      p.path([-16, -10, -8, -17, 4, -19, 10, -17], '#b7c4bc', 2)
      bolt(p, -18, 0)
      bolt(p, 18, 0)
    })
  }

  function banker(p: Pixels, x: number, y: number, k: number, second: boolean, look = false) {
    const { ellipse, rect, line, path, shape } = p
    if (second) return p.placed(x, y, k, () => tao(p, look))
    const jacket = '#286067',
      lit = '#479591'
    p.placed(x, y, k, () => {
      ellipse(0, -34, 26, 31, ink)
      ellipse(14, -61, 10, 10, ink)
      ellipse(14, -61, 8, 8, '#432733')
      rect(6, -62, 10, 2, '#815043')
      line(4, -60, 26, -71, '#cd894a', 2)
      ellipse(26, -71, 3, 3, red)
      shape([-39, 1, -36, -16, -29, -23, -9, -30, 8, -30, 31, -22, 38, -13, 40, 1], ink)
      shape([-36, 0, -34, -15, -26, -21, -8, -28, 8, -28, 28, -21, 36, -14, 37, 0], jacket)
      shape([-18, -24, -7, -28, 7, -28, 17, -24, 0, 0], '#d8c4a5')
      shape([-13, -24, 13, -24, 0, -11], cream)
      for (const d of [-1, 1]) {
        shape([d * 17, -25, d * 26, -19, d * 18, -15, d * 21, -11, d * 7, -1, d * 2, -1], lit)
        rect(d === 1 ? 18 : -25, -12, 8, 3, d === 1 ? gold : jacket)
        rect(d * 32 - 1, -12, 2, 11, ink)
        ellipse(d * 20, -36, 5, 7, ink)
        ellipse(d * 20, -36, 4, 5, skin)
        ellipse(d * 20, -35, 2, 3, '#ad5842')
      }
      shape([-12, -15, 0, -12, 10, -15, 10, -8, 2, -8, 4, 0, -2, 0, -5, -8, -12, -7], '#862639')
      rect(-10, -14, 4, 5, '#e84938')
      rect(-1, -12, 3, 4, '#ffba58')
      ellipse(0, -44, 23, 23, ink)
      ellipse(0, -44, 21, 21, '#3d2732')
      ellipse(0, -40, 19, 21, skin)
      ellipse(-1, -41, 17, 19, peach)
      shape(
        [
          -21, -39, -21, -55, -13, -63, 3, -66, 16, -61, 22, -49, 19, -39, 10, -49, 6, -52, -6, -46, -15, -46, -3,
          -52, -17, -48,
        ],
        hair
      )
      path([-19, -51, -14, -58, -9, -60, 0, -62, 7, -60], '#6f453d', 2)
      path([-17, -49, -10, -53, -5, -58], '#53313b', 2)
      path([9, -59, 13, -57, 17, -50], '#845440', 2)
      for (const d of [-1, 1]) {
        const xx = d * 10
        line(xx - 5, -43, xx + 3, -44, hair, 2)
        rect(xx - 8, -41, 16, 11, ink)
        rect(xx - 6, -39, 12, 7, '#f4c695')
        rect(xx - 5, -39, 4, 6, '#ffecbe')
        rect(xx - 2, -37, 3, 5, ink)
        rect(xx - 2, -38, 1, 1, '#fff')
        line(xx + 1, -33, xx + 5, -38, '#fff9d695', 2)
        rect(xx - 4, -29, 7, 2, '#de785a')
      }
      rect(-4, -38, 7, 2, ink)
      rect(-1, -33, 2, 3, '#d58150')
      ellipse(-19, -30, 2, 2, gold)
      rect(-20, -29, 2, 1, cream)
      path([-4, -27, -2, -25, 3, -25, 5, -27], '#823336')
      for (const d of [-1, 1]) {
        const f = d * (look ? 15 : 23)
        ellipse(f, -3, 9, 7, ink)
        ellipse(f, -3, 7, 5, skin)
        rect(f - 5, -7, 9, 5, peach)
        for (let i = -3; i <= 4; i += 3) rect(f + i, -3, 1, 4, '#bd674a')
      }
      if (look) {
        rect(-12, -11, 24, 11, '#efe4b9')
        rect(-9, -8, 18, 1, '#607177')
        rect(-8, -5, 9, 1, '#607177')
      }
    })
  }
  function logo(p: Pixels, x: number, y: number, k = 1) {
    p.placed(x, y, k, () => {
      p.shape([-14, -4, 0, -12, 14, -4, 14, -2, -14, -2], gold)
      p.rect(-11, -1, 22, 2, brass)
      for (let i = -9; i <= 10; i += 6) p.rect(i - 1, 1, 3, 9, cream)
      p.rect(-12, 10, 24, 1, brass)
      p.rect(-14, 11, 28, 2, gold)
    })
  }
  function windowBay(p: Pixels, x: number, y: number, w: number, h: number, off: boolean) {
    const { rect, line, patch, fade, rand } = p
    edge(p, x, y, w, h, '#22435b', '#93aab7', ink)
    fade(x + 3, y + 4, w - 6, h - 6, off ? '#181f30' : '#b6784b', off ? '#0e1b29' : '#48364a')
    for (let i = y + 12; i < y + h - 4; i += 23) {
      rect(x + 3, i + 19, w - 6, 3, '#3e2f39')
      rect(x + 3, i + 19, w - 6, 1, '#d19a52')
      for (let u = x + 6; u < x + w - 12; u += 8) {
        const h1 = rand(6) + 12
        rect(u, i + 19 - h1, 7, h1, p.pick(['#a06b4a', '#3e686c', '#353a4c', '#866046']))
        rect(u + 1, i + 22 - h1, 4, 3, '#e0b984')
      }
    }
    patch(x + 4, y + 6, w - 8, h - 12, ['#fff2', '#100f2130'], (w * h) / 60)
    if (off) {
      for (let i = y + 2; i <= y + h - 6; i += 6) {
        rect(x + 3, i, w - 6, 6, '#38475b')
        rect(x + 3, i, w - 6, 1, '#63748a')
        rect(x + 3, i + 5, w - 6, 1, '#1f2d40')
      }
      edge(p, x + w * 0.16, y + h * 0.34, w * 0.68, h * 0.27, '#7e3a3d', '#d4876c', '#51303b')
    }
    line(x + 2, y + 1, x + 2, y + h - 2, cream)
  }
  function glass(p: Pixels, x: number, y: number, w: number, h: number) {
    p.clip([x, y, x + w, y, x + w, y + h, x, y + h], () => {
      for (const [i, dx] of [
        [0.22, 0.1],
        [0.37, 0.03],
        [0.96, 0.06],
      ]) {
        const a = x + w * i,
          b = w * dx
        p.shape([a, y, a + b, y, a + b - h * 0.6, y + h, a - h * 0.6, y + h], '#baddf31c')
      }
      p.fade(x, y, w, h, '#b3e2ff14', '#9bd8ff00')
    })
  }
  function screen(p: Pixels, x: number, y: number, w: number, h: number, on = true) {
    const { rect, fade, line } = p
    edge(p, x - 3, y - 3, w + 6, h + 6, '#2b3e4f', '#516878', '#a4b7ad')
    rect(x - 1, y - 1, w + 2, h + 2, black)
    fade(x, y, w, h, on ? '#10424b' : '#142333', on ? '#082937' : '#0c1321')
    for (let i = y + 2; i < y + h; i += 3) line(x + 1, i, x + w - 1, i, '#080b1a2c')
    if (on) {
      rect(x + 2, y + 1, w - 5, 1, '#70edbf5c')
      p.halo(x + w * 0.33, y + h * 0.36, Math.min(h, w) * 0.7, '#6bfec822')
    }
  }
  function counter(
    p: Pixels,
    x: number,
    y: number,
    w: number,
    h: number,
    off: boolean,
    second: boolean,
    looking: boolean
  ) {
    const bottom = y + h
    windowBay(p, x, y, w, h, off)
    if (!off) {
      const k = Math.min(h / 79, w / 89)
      banker(p, x + w * 0.49, bottom, k, second, looking)
      const top = bottom - h * 0.28
      const left = second ? x + w * 0.69 : x + 3
      edge(p, left, top, w * 0.28, h * 0.23, '#263345', '#43596f', black)
      p.rect(left + w * 0.09, bottom - h * 0.08, w * 0.1, h * 0.08, ink)
      p.rect(left + 2, top + 2, w * 0.08, 1, '#c9d4c8')
      p.rect(left + w * 0.12, top + h * 0.075, 3, 4, '#586976')
      glass(p, x, y, w, h)
    }
    chrome(p, x - 4, y - 6, 6, h + 8, true)
    chrome(p, x + w - 2, y - 6, 6, h + 8, true)
    edge(p, x - 5, bottom, w + 10, 10, '#975137', '#f2cb8c', '#633836')
    edge(p, x - 5, bottom + 11, w + 10, 30, '#245959', '#75a69b', spruce)
    for (let j = x; j < x + w - 1; j += 6) p.rect(j, bottom + 13, 2, 26, '#153444')
    chrome(p, x + w * 0.28, bottom + 4, w * 0.44, 7)
    p.rect(x + w * 0.32, bottom + 5, w * 0.36, 4, black)
  }
  function paper(p: Pixels, x: number, y: number, w: number, h: number, kind = 'cream') {
    const colors: Record<string, [string, string]> = {
      cream: ['#fff0c9', '#d7ac7d'],
      blue: ['#d8e8ce', '#91b8b3'],
      red: ['#f6caac', '#c98d77'],
      white: ['#fff6da', '#e6dfba'],
    }
    const [a, b] = colors[kind]
    p.rect(x + 2, y + 4, w + 1, h + 1, '#160e1ebf')
    p.rect(x - 1, y - 1, w + 2, h + 2, ink)
    p.rect(x, y, w, h, a)
    p.rect(x + 1, y + h - 3, w - 2, 3, b)
    p.rect(x + 1, y + 1, w - 2, 1, '#fffdf0')
    p.rect(x + w - 2, y + 1, 2, h - 2, b)
    p.patch(x + 1, y + 2, w - 3, h - 4, ['#9553301a', '#ffffff45', '#3768750a'], (w * h) / 15, 2)
    p.shape([x + w - 8, y + h, x + w, y + h - 8, x + w, y + h], '#836953')
    p.line(x + w - 8, y + h - 1, x + w - 1, y + h - 8, '#fefde8')
  }
  function slip(p: Pixels, x: number, y: number, w: number, h: number, kind = 'white') {
    paper(p, x, y, w, h, kind)
    for (let j = x + 3; j < x + w - 4; j += 5) p.rect(j, y - 1, 2, 3, '#533b36')
    p.line(x + 3, y + 6, x + w - 5, y + 6, '#9a7061', 1, 2)
    p.line(x + 3, y + h - 7, x + w - 5, y + h - 7, '#9a7061', 1, 2)
  }
  function book(p: Pixels, x: number, y: number, w: number, h: number) {
    p.rect(x + 1, y + 4, w + 3, h + 5, '#140d19a4')
    edge(p, x, y, w, h, '#75353b', '#efb465', '#4d2234')
    for (let i = 0; i < 2; i++)
      paper(p, x + 4 + i * (w - 6) * 0.5, y + 2, w / 2 - 5, h - 5, i ? 'cream' : 'white')
    const cx = x + w * 0.5
    p.rect(cx - 2, y + 3, 3, h - 7, '#855c46')
    p.rect(cx - 7, y + 3, 5, h - 8, '#35645826')
    p.rect(cx + 1, y + 3, 5, h - 8, '#ae816336')
    for (let j = y + 10; j < y + h - 5; j += 13) {
      p.rect(cx - 3, j, 7, 3, ink)
      p.rect(cx - 3, j, 6, 1, '#8b795c')
    }
  }
  function bird(p: Pixels, x: number, y: number, k = 1, tilt = 0) {
    p.placed(x, y, k, () => {
      const { rect, ellipse, line, shape } = p
      shadow(p, 0, 0, 27, 5)
      edge(p, -22, -6, 44, 6, '#642f33', '#ff9d50', '#471e28')
      ellipse(-2, -12, 18, 8, ink)
      ellipse(-2, -13, 16, 6, '#ad7138')
      ellipse(-4, -13, 13, 5, '#e5ac4d')
      shape([-13, -14, -30, -22, -29, -18, -16, -8], ink)
      shape([-13, -14, -27, -20, -23, -15, -12, -10], '#ce783a')
      ellipse(-3, -22, 15, 13, ink)
      ellipse(-3, -22, 13, 11, '#f4a64c')
      ellipse(-7, -22, 9, 7, '#ac5631')
      ellipse(-7, -23, 8, 5, '#e18134')
      line(-12, -23, -6, -21, gold, 2)
      p.placed(4, -31 + tilt, 1, () => {
        ellipse(0, 0, 12, 12, ink)
        ellipse(-1, -1, 10, 10, '#f6b64b')
        ellipse(1, 2, 8, 6, '#fff1a0')
        ellipse(3, -1, 3, 3, hair)
        rect(2, -3, 2, 2, '#ffffec')
        shape([9, -3, 18, 2, 9, 5], ink)
        shape([10, -1, 15, 2, 10, 3], '#d96a22')
        rect(-7, -8, 7, 2, '#ffffbc')
      })
      rect(2, -13, 4, 5, brass)
      rect(-14, -37, 7, 5, red)
      line(-14, -36, -18, -29, '#d3513c', 2)
      ellipse(-11, -36, 2, 2, gold)
    })
  }
  function slot(p: Pixels, x: number, y: number, w: number, h: number, light = cyan) {
    edge(p, x, y, w, h, '#43566b', '#92acb7', black)
    p.rect(x + 4, y + 3, w - 8, h - 6, black)
    p.rect(x + 7, y + 4, w - 14, 2, '#1e323e')
    p.rect(x + 7, y + h - 5, w - 14, 1, light)
    p.rect(x + 4, y + 2, w * 0.2, 1, light)
    p.halo(x + w * 0.15, y + 1, 10, light + '58')
  }
  function cabinet(p: Pixels, x: number, y: number, w: number, h: number, thick = false) {
    const { rect, shape, patch } = p
    const cut = Math.min(round(w * 0.09), 14)
    shadow(p, x + w / 2, y + h, w * 0.58, 7)
    shape(
      [x - 3, y + h, x - 3, y + cut, x + cut, y - 3, x + w - cut, y - 3, x + w + 3, y + cut, x + w + 3, y + h],
      ink
    )
    shape([x, y + h, x, y + cut, x + cut, y, x + w - cut, y, x + w, y + cut, x + w, y + h], '#63758b')
    shape(
      [x + 1, y + h, x + 1, y + cut, x + cut, y + 1, x + w - cut, y + 1, x + w - 7, y + cut, x + w - 7, y + h],
      '#c3c2ac'
    )
    p.line(x + cut, y + 1, x + w - cut, y + 1, cream, 2)
    p.line(x + 1, y + cut, x + cut, y + 1, cream, 2)
    rect(x + 2, y + cut, 3, h - cut, cream)
    rect(x + 5, y + cut, w - 12, h - cut, '#938e86')
    rect(x + 6, y + cut, w - 14, h - cut, '#b7b3a0')
    patch(x + 7, y + cut, w - 16, h - cut, ['#50505b24', '#fff8d025'], (w * h) / 35, 2)
    for (const i of [x + 9, x + w - 12]) for (const j of [y + cut + 3, y + h - 9]) bolt(p, i, j)
    if (thick) {
      edge(p, x - 2, y + h * 0.8, w + 4, h * 0.26, '#384c5c', '#708599', '#1e293b')
      for (let i = x + 6; i < x + w - 9; i += 7) rect(i, y + h * 0.83, 3, h * 0.15, '#152133')
    }
  }
  function atm(p: Pixels, x: number, y: number, w: number, h: number, narrow: boolean) {
    const { rect } = p
    cabinet(p, x, y, w, h, true)
    edge(p, x + 3, y + h * 0.078, w - 6, h * 0.18, sea, cyan, spruce)
    edge(p, x + 6, y + h * 0.28, w - 14, h * 0.41, '#566371', '#8f928f', '#334557')
    screen(p, x + w * 0.12, y + h * (narrow ? 0.315 : 0.295), w * 0.59, h * (narrow ? 0.195 : 0.237))
    for (let i = 0; i < 3; i++)
      edge(p, x + w * 0.79, y + h * (0.315 + 0.064 * i), w * 0.09, h * 0.04, '#98a999', '#f5e1b6', '#4d5963')
    slot(p, x + w * 0.55, y + h * 0.57, w * 0.36, Math.max(10, h * 0.07))
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++)
        rect(
          x + w * (0.135 + i * 0.079),
          y + h * (0.55 + j * 0.04),
          w * 0.06,
          h * 0.025,
          i === 3 ? (j === 0 ? '#ea6551' : j === 1 ? gold : cyan) : '#c5c3af'
        )
    slot(p, x + w * 0.17, y + h * 0.715, w * 0.66, h * 0.105)
    p.halo(x + w * 0.4, y + h * 0.18, w * 0.47, '#a3f5ca1e')
  }
  function dispenser(p: Pixels, x: number, y: number, w: number, h: number) {
    cabinet(p, x, y, w, h)
    edge(p, x + 2, y + 7, w - 5, h * 0.21, '#a3372e', '#ffb767', '#622841')
    screen(p, x + w * 0.11, y + h * 0.315, w * 0.78, h * 0.37)
    slot(p, x + w * 0.15, y + h * 0.753, w * 0.7, h * 0.14, gold)
    p.rect(x + 4, y + h - 3, w - 8, 3, brass)
  }
  function card(p: Pixels, x: number, y: number, w: number, h: number) {
    edge(p, x, y, w, h, '#14616d', '#94c8bc', '#0c3d52')
    p.fade(x + 1, y + 1, w - 4, h - 4, '#75b0a522', '#1418354b')
    p.shape([x + w * 0.44, y + h - 3, x + w * 0.84, y + 2, x + w - 3, y + 2, x + w * 0.6, y + h - 3], '#5b9eb344')
    const cw = w * 0.22,
      ch = h * 0.33
    edge(p, x + w * 0.09, y + h * 0.31, cw, ch, brass, cream, '#8d5240')
    for (let j = 1; j < 3; j++) p.rect(x + w * 0.09, y + h * 0.31 + (ch * j) / 3, cw - 1, 1, '#8e5331')
    p.rect(x + w * 0.19, y + h * 0.32, 1, ch - 1, '#99613b')
    p.rect(x + 3, y + h - 5, w - 7, 1, brass)
    logo(p, x + w * 0.76, y + h * 0.31, Math.min(w / 116, h / 60))
  }
  function wad(p: Pixels, x: number, y: number, w: number, h: number, i: number, n = 1, bent = false) {
    const palette = [
      ['#bf5346', '#ffcab0', '#80273c'],
      ['#338373', '#bde5b2', '#1a5458'],
      ['#b28146', '#ffe4ac', '#7a4326'],
      ['#4d6c9b', '#ceddeb', '#344466'],
    ][i]
    const [a, b, c] = palette
    const { rect, line, ellipse } = p
    for (let j = Math.min(n - 1, 4); j > 0; j--) {
      rect(x + j - 1, y + 2 * j, w + 1, h + 1, ink)
      rect(x + j, y + 2 * j, w - 1, h, b)
      rect(x + j, y + 2 * j + h - 2, w - 1, 2, c)
    }
    rect(x - 1, y - 1, w + 2, h + 2, ink)
    rect(x, y, w, h, a)
    rect(x + 1, y + 1, w - 2, h - 2, b)
    rect(x + 3, y + 3, w - 6, h - 6, a)
    rect(x + 4, y + 4, w - 8, h - 8, b)
    const cx = x + w * 0.77,
      cy = y + h * 0.49
    for (let j = 0; j < 5; j++) line(x + w * 0.62 + 3 * j, y + 4, x + w * 0.49 + 3 * j, y + h - 5, a + 'a1')
    ellipse(cx, cy, round(h * 0.33), round(h * 0.35), a)
    ellipse(cx, cy, round(h * 0.25), round(h * 0.28), b)
    const k = Math.max(0.37, h / 75)
    p.placed(cx, cy, k, () => {
      p.shape([-17, 4, -14, -1, -10, -2, -4, -8, 1, -6, 4, -9, 15, -1, 18, 7, -12, 7], a)
      for (const [u, v] of [
        [-9, -7],
        [-5, -6],
        [1, -12],
        [6, -8],
        [9, -11],
      ]) {
        rect(u, v, 3, 13, a)
        rect(u, v, 2, 2, c)
      }
      line(-15, 8, 15, 8, c)
      line(-13, 12, 8, 12, a)
      line(-9, 14, 11, 14, a)
      if (h > 45) ellipse(-6, -13, 3, 3, a)
    })
    if (h > 45) {
      for (let k = 0; k < 4; k++)
        line(x + w * 0.48 + 3 * k, y + 1, x + w * 0.48 + 3 * k, y + h - 3, a + '73', 1, 2)
      for (let j = 0; j < 27; j++) {
        const o = Math.sin(j * 0.54) * h * 0.024
        line(x + w * 0.032 + j * w * 0.013, y + h * 0.8 + o, x + w * 0.037 + j * w * 0.013, y + h * 0.8 + o, c)
        line(x + w * 0.032 + j * w * 0.013, y + h * 0.84 + o, x + w * 0.037 + j * w * 0.013, y + h * 0.84 + o, a)
      }
    }
    line(x + w * 0.42, y + 1, x + w * 0.42, y + h - 2, c, 1, 1)
    p.patch(x + 2, y + 2, w - 4, h - 4, [a + '36', b + '4f'], (w * h) / 28)
    if (bent) {
      p.shape([x + w - 16, y, x + w - 16, y + 15, x + w, y + 15], c)
      p.shape([x + w - 14, y, x + w - 14, y + 13, x + w, y + 13], cream)
      p.shape([x + w - 14, y - 1, x + w + 1, y - 1, x + w + 1, y + 13], ink)
    }
  }
  function inkpad(p: Pixels, x: number, y: number, k: number) {
    p.placed(x, y, k, () => {
      edge(p, -26, -6, 53, 11, '#714334', '#d8a064', '#352537')
      edge(p, -23, -4, 47, 7, '#ae453e', '#cc735d', '#591d29')
      p.patch(-21, -3, 43, 4, ['#7f302b', '#ca725c'], 30)
      p.rect(-5, 3, 11, 3, ink)
      p.rect(-4, 3, 9, 2, brass)
      p.rect(-3, 3, 4, 1, cream)
    })
  }
  function underleaf(p: Pixels, x: number, y: number, w: number, h: number) {
    slip(p, x + 2, y + 2, w, h, 'blue')
    const mid = x + w / 2
    p.label(mid, y + h * 0.247, '泽行　空白联', Math.round(Math.min(11, h * 0.145)), '#45736b')
    for (let i = 0; i < 4; i++) {
      const top = y + h * (0.39 + i * 0.146)
      p.line(x + 12, top, x + w - 10, top, '#48757565')
      p.rect(x + 14, top - 5, 18, 3, '#38645d55')
    }
    p.rect(x + w * 0.731, y + h * 0.737, w * 0.21, 1, '#48757585')
    p.rect(x + w * 0.731, y + h * 0.737, 1, h * 0.098, '#48757585')
  }
  function cradle(p: Pixels, x: number, y: number, w: number, h: number) {
    const a = x + 6,
      b = y + h - 4,
      u = x + w - 4,
      v = y + 5
    p.line(a + 1, b + 3, u + 2, v + 2, '#13203269', 15)
    p.line(a, b, u, v, ink, 14)
    p.line(a, b, u, v, '#a16a42', 12)
    p.line(a, b - 1, u, v - 1, '#efb878', 10)
    p.line(a + 1, b - 1, u, v, '#574033', 8)
    p.line(a + 2, b, u, v + 1, '#6d4933', 6)
    p.line(a - 3, b - 1, a + 3, b + 4, brass, 3)
    p.line(u - 4, v - 5, u + 3, v, brass, 3)
  }
  function tether(p: Pixels, ax: number, ay: number, tx: number, ty: number) {
    const chain = []
    for (let j = 0; j <= 38; j++) {
      const t = j / 38
      const slack = Math.max(3, 14 - Math.hypot(tx - ax, ty - ay) * 0.06)
      chain.push(ax + (tx - ax) * t, ay + (ty - ay) * t + Math.sin(Math.PI * t) * slack)
    }
    p.path(chain, '#52362b', 2)
    p.path(chain, '#c08d52', 1)
    p.ellipse(ax, ay, 3, 3, ink)
    p.ellipse(ax, ay, 2, 2, brass)
    p.rect(ax - 1, ay - 1, 2, 1, cream)
  }
  function pen(p: Pixels, x: number, y: number, w: number, h: number) {
    const { line, rect, shape } = p
    const a = x + 6,
      b = y + h - 3,
      u = x + w - 5,
      v = y + 3
    line(a, b, u, v, ink, 7)
    line(a, b, u, v, '#195485', 5)
    line(a, b - 1, u, v - 1, '#639abc', 1)
    line(u - 14, v + ((h - 6) * 14) / (w - 11) - 2, u - 2, v - 3, gold, 2)
    rect(u - 2, v - 4, 5, 5, '#c26840')
    shape([a - 7, b + 5, a + 1, b - 4, a + 4, b + 1], cream)
    rect(a - 7, b + 4, 2, 2, ink)
  }
  function seal(p: Pixels, x: number, y: number, r: number) {
    p.ellipse(x, y, r, r, '#ae3d31')
    p.ellipse(x, y, r - 1, r - 1, '#ffdfad')
    p.ellipse(x, y, r - 3, r - 3, '#b23327')
    p.ellipse(x, y, r - 4, r - 4, '#f5cc9c')
    p.patch(x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5, ['#9a433b74', '#feda8e9e'], r * 2)
  }
  return Object.freeze({
    folder,
    form,
    clip,
    autograph,
    hand,
    inkpad,
    underleaf,
    cradle,
    tether,
    speaker,
    edge,
    bolt,
    shadow,
    chrome,
    wood,
    mat,
    city,
    lamp,
    plant,
    banker,
    logo,
    screen,
    counter,
    paper,
    slip,
    book,
    bird,
    slot,
    cabinet,
    atm,
    dispenser,
    card,
    wad,
    pen,
    seal,
  })
}
export type TellerArtApi = ReturnType<typeof createTellerArt>

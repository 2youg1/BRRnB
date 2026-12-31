import { CampPixel, type Pixels } from './camp-pixel.ts'
import type { CampApi, CampShift } from './camp'
export type Parked = Parameters<CampApi['layout']>[0] & { campShift: CampShift }
type State = Parked
type Layout = ReturnType<CampApi['layout']>
type Dependencies = { Camp: CampApi; W: { daylight(s: State): boolean } }
const shade = '#0b1426',
  shadow = '#111e35',
  soft = '#526f9a',
  ice = '#bed3ec',
  white = '#ecf5fe',
  sun = '#ffd28c',
  red = '#b34327'
const bayX = (i: number) => 384 + (i - 2) * 109
const stopX = (i: number) => 384 + (i - 2) * 134
function snow(p: Pixels, x: number, y: number, width: number, drift = 4) {
  const { rand, rect, patch } = p
  rect(x, y, width, 3, '#557199')
  for (let i = 0; i < width; i += 3) {
    const n = rand(drift)
    rect(x + i, y - n, 4, n + 2, ice)
    rect(x + i, y - n, 4, 1, white)
    if (!rand(7)) rect(x + i, y + 1, 1, 1 + rand(6), '#a4c9ec')
  }
  patch(x, y, width, 2, [white, '#91b3dd'], width / 3)
}
function lamp(p: Pixels, x: number, y: number, length: number) {
  const { rect, line, shape, halo, ellipse } = p
  rect(x - 3, y, 6, length, shade)
  rect(x - 2, y, 2, length, '#465779')
  rect(x + 1, y, 1, length, '#8f653e')
  rect(x - 5, y + length - 20, 10, 22, shadow)
  rect(x - 4, y + length - 18, 2, 19, '#3d5271')
  for (let i = 0; i < 3; i++) line(x - 4, y + length - 4 - i * 5, x + 3, y + length - 7 - i * 5, '#cd9148', 2)
  for (const d of [-1, 1]) {
    const u = x + d * 20
    line(x, y + 10, u, y, shade, 2)
    line(x, y + 3, u, y, shade, 2)
    shape([u - 7, y - 3, u + 7, y - 3, u + 10, y + 1, u + 10, y + 3, u - 10, y + 3, u - 10, y + 1], shade)
    rect(u - 7, y - 4, 14, 1, ice)
    shape([u - 6, y + 4, u + 6, y + 4, u + 49, y + length, u - 49, y + length], '#ffe9a009')
    halo(u, y + 4, 50, '#ff873443')
    halo(u, y + 4, 22, '#ffae337d')
    halo(u, y + 4, 10, '#ffe07fd3')
    rect(u - 7, y + 3, 14, 3, sun)
    rect(u - 6, y + 3, 12, 2, '#fffcee')
    ellipse(u, y + length, 35, 5, '#ffd59218')
  }
}
function post(p: Pixels, x: number, y: number, k = 1) {
  p.placed(x, y, k, () => {
    const { rect, ellipse, shape, line } = p
    ellipse(1, 0, 10, 2, '#07142abb')
    rect(-8, -3, 16, 3, shade)
    rect(-7, -4, 14, 2, '#4c4e65')
    shape([-6, -3, -2, -20, 2, -20, 6, -3], '#c94326')
    shape([-3, -11, -2, -16, 2, -16, 3, -11], ice)
    line(-4, -5, -1, -19, '#ffa65d')
    line(-2, -5, -2, -8, '#f17a41', 2)
    rect(-2, -21, 4, 1, '#fff2dd')
  })
}
function guard(p: Pixels) {
  const { rect, line, patch, label, ellipse, halo, shape } = p
  rect(1, 120, 119, 98, shade)
  rect(9, 129, 109, 80, '#164454')
  for (let i = 0; i < 24; i++) rect(10 + 4 * i, 166, 2, 39, '#153744')
  rect(10, 123, 98, 39, '#3e353d')
  rect(14, 127, 90, 31, '#f1963e')
  rect(14, 127, 90, 19, '#ffbd59')
  rect(14, 142, 90, 4, '#ffdf83')
  rect(19, 133, 33, 27, '#854533')
  rect(20, 134, 31, 2, '#ca8650')
  rect(22, 137, 15, 9, '#3d4a57')
  rect(24, 139, 11, 4, '#172335')
  rect(41, 138, 7, 8, '#f4d29f')
  for (let i = 0; i < 4; i++) rect(22 + i * 7, 151 - 2 * i, 5, 9 + i, '#642f2b')
  rect(84, 133, 16, 16, '#fff0d0')
  rect(85, 134, 14, 3, red)
  label(92, 143, '12', 8, red)
  rect(55, 125, 3, 36, '#643834')
  ellipse(70, 158, 13, 11, '#213756')
  rect(59, 151, 23, 11, '#363b50')
  rect(62, 140, 16, 14, '#d6844b')
  rect(63, 141, 12, 9, '#ffc678')
  rect(65, 145, 2, 2, shadow)
  rect(72, 145, 2, 2, shadow)
  rect(68, 149, 4, 1, '#7d4035')
  rect(61, 136, 17, 8, shadow)
  rect(64, 133, 11, 5, '#21374d')
  rect(61, 138, 18, 2, '#50678b')
  rect(66, 135, 4, 2, '#e3a275')
  rect(62, 152, 17, 3, '#c34c31')
  rect(61, 157, 17, 2, '#edac51')
  rect(0, 161, 116, 4, shade)
  rect(8, 160, 105, 2, '#ffd97b')
  rect(0, 89, 121, 34, shade)
  rect(4, 92, 113, 27, '#872d23')
  rect(6, 94, 108, 23, '#ac432d')
  rect(6, 95, 108, 1, '#e59258')
  label(68, 106, '车场值班', 14, '#ffe2ab')
  for (const x of [9, 111]) {
    rect(x, 123, 6, 88, '#0e2135')
    rect(x, 123, 1, 79, '#bf7451')
  }
  snow(p, 0, 89, 122, 6)
  rect(34, 173, 44, 22, shade)
  rect(35, 174, 42, 20, '#15586b')
  label(56, 184, '24 H', 13, '#91e5d2')
  halo(65, 144, 60, '#ffac4229')
  halo(28, 139, 24, '#ffbf4c2c')
  rect(21, 205, 92, 9, '#405472')
  snow(p, 20, 205, 93)
  shape([86, 197, 101, 196, 106, 220, 78, 220], '#bb7140')
  for (let i = 0; i < 11; i++) line(88 + i, 198, 79 + i * 2.5, 220, p.pick(['#895137', '#e8ad69', '#9b6335']))
  line(93, 198, 113, 137, shade, 3)
  line(93, 197, 113, 137, '#d8a36b')
  rect(87, 198, 13, 3, '#833835')
  patch(18, 169, 13, 28, ['#214655', '#537677'], 20, 2, 2)
}
function coach(p: Pixels, x: number, y: number, k: number, light = true) {
  p.placed(x, y, k, () => {
    const { rect, line, shape, label, ellipse, fade, halo } = p
    ellipse(0, -1, 48, 5, '#061127d4')
    rect(-34, -17, 10, 18, shade)
    rect(24, -17, 10, 18, shade)
    rect(-39, -69, 78, 61, shadow)
    rect(-36, -76, 72, 67, shade)
    rect(-34, -78, 68, 65, '#cb7f32')
    fade(-37, -69, 74, 54, '#f5bd5a', '#c96827')
    rect(-35, -69, 70, 32, '#102139')
    rect(-32, -66, 64, 26, '#2b4051')
    rect(-32, -66, 64, 10, light ? '#deb16f' : '#406080')
    for (let i = 0; i < 5; i++) {
      rect(-30 + i * 13, -58, 10, 18, '#17263a')
      rect(-29 + i * 13, -59, 8, 3, '#87503a')
    }
    shape([-21, -67, 1, -67, -19, -41, -31, -41, -31, -56], '#b4d9f32e')
    rect(-1, -68, 2, 30, shadow)
    line(-24, -36, 5, -53, shade, 2)
    rect(-24, -35, 47, 2, '#fff7ca')
    rect(-37, -31, 74, 4, '#ddc67e')
    rect(-37, -27, 74, 2, '#a44d2a')
    rect(-14, -24, 28, 10, shade)
    label(0, -19, '南 泽', 8, sun)
    rect(-36, -12, 72, 5, '#26374b')
    for (const i of [-33, 26]) {
      rect(i - 1, -31, 9, 15, '#501a22')
      rect(i, -30, 7, 7, '#fe6741')
      rect(i, -23, 7, 3, '#edb070')
      rect(i, -19, 7, 2, '#ac3b2f')
      if (light) halo(i + 3, -25, 18, '#ff531c5d')
      rect(i, -67, 6, 2, '#ffbf60')
    }
    snow(p, -33, -77, 66)
  })
}
function bayObjects(p: Pixels, b: Layout['bays'][number], l: Layout) {
  const x = bayX(b.id)
  const { rect, line, ellipse, label, patch, halo, rand, pick } = p
  if (b.type === 'wall') {
    rect(x - 52, 155, 105, 54, shade)
    for (let row = 0; row < 7; row++)
      for (let i = 0; i < 8; i++) {
        const start = x - 51 + i * 14 - (row % 2 ? 7 : 0)
        rect(start, 158 + row * 7, 13, 6, pick(['#663e44', '#784447', '#804b4e', '#694245', '#563643']))
        rect(start, 158 + row * 7, 13, 1, '#94605c')
      }
    rect(x - 55, 151, 110, 7, '#3e4653')
    snow(p, x - 56, 151, 112, 5)
    patch(x - 50, 162, 96, 43, ['#bf7e603e', '#240e223d'], 95, 3)
    label(x, 174, '当 心 落 冰', 12, '#e5c9ac')
    for (let i = 0; i < 6; i++) rect(x - 49 + rand(94), 152, 1, 4 + rand(7), '#c2d8e2')
  }
  if (b.type === 'beam') {
    for (const pos of [x - 49, x + 46]) {
      rect(pos, 126, 6, 91, shade)
      rect(pos + 1, 129, 2, 87, soft)
      for (let i = 0; i < 5; i++) line(pos, 198 - i * 6, pos + 5, 194 - i * 6, '#f4aa32', 2)
    }
    rect(x - 54, 124, 109, 12, shade)
    for (let i = 0; i < 13; i++) line(x - 52 + i * 8, 132, x - 47 + i * 8, 126, '#d78a36', 4)
    snow(p, x - 53, 123, 109)
    rect(x - 33, 128, 66, 22, '#6f2b28')
    rect(x - 32, 129, 64, 20, '#bf472d')
    label(x, 139, (b.limit / 100).toFixed(2) + ' m', 14, '#ffebbc')
    halo(x - 43, 142, 17, '#ff9f4161')
    rect(x - 46, 136, 6, 3, '#fff9b9')
  }
  if (b.type === 'bus' && !l.gone) coach(p, x, 207, 1)
  if (b.type === 'open' || (b.type === 'bus' && l.gone)) {
    for (const sign of [-1, 1]) {
      const pos = x + sign * 33
      line(pos, 214, pos + sign * 5, 236, '#141b35ae', 5)
      for (let y = 217; y < 238; y += 4)
        line(pos + sign * (y - 216) * 0.25 - 3, y, pos + sign * (y - 215) * 0.25 + 2, y, '#6579999c')
    }
  }
  const start = x - 33
  rect(start, 215, 65, 5, shade)
  rect(start, 214, 65, 2, '#707581')
  for (let i = 0; i < 4; i++) rect(start + i * 16 + 4, 215, 8, 3, '#ffa53d')
  if (b.type === 'lock') {
    const a = stopX(b.id) * 0.6 + x * 0.4
    ellipse(a, 267, 33, 5, '#040e21b7')
    rect(a - 27, 262, 54, 5, shade)
    rect(a - 13, 261, 25, 8, '#4a3e31')
    rect(a - 10, 260, 21, 7, '#e79529')
    for (const sign of [-1, 1]) {
      line(a + sign * 22, 263, a + sign * 15, 233, shade, 8)
      line(a + sign * 22, 263, a + sign * 15, 233, '#e3922d', 5)
    }
    rect(a - 18, 232, 37, 12, '#794226')
    rect(a - 17, 232, 35, 10, '#ffbd43')
    rect(a - 14, 234, 29, 6, '#b6412c')
    rect(a - 11, 236, 22, 2, white)
    rect(a - 14, 231, 29, 2, '#ffdf80')
  }
}
function sky(p: Pixels, s: State, day: boolean) {
  const { line, rect, ellipse, halo, patch, shape } = p
  p.fade(0, 0, 768, 193, day ? '#4e83ac' : '#14224b', day ? '#c1d3d7' : '#516f9f')
  CampPixel.district(p, s, 0, -73, 768, 276, day)
  p.fade(0, 0, 768, 130, day ? '#0e23313e' : '#0d1b41be', '#26386300')
  p.fade(0, 117, 768, 85, '#18213900', day ? '#47618357' : '#141830be')
  for (let n = 0; n < 3; n++) {
    const pts = []
    for (let x = 0; x <= 770; x += 4) {
      const z = (x + 66) % 313
      pts.push(x, 49 - 9 * n + Math.floor(0.00083 * z * (313 - z)))
    }
    p.path(pts, '#0c1429ce')
  }
  for (let i = 0; i < 2; i++) {
    const x = 247 + i * 313
    rect(x - 2, 8, 6, 184, shadow)
    rect(x - 2, 6, 1, 160, '#8a8fa2')
    rect(x - 13, 21, 27, 3, shade)
    rect(x - 13, 20, 27, 1, ice)
    for (let j = 0; j < 3; j++) {
      rect(x - 10, 46 - j * 9, 22, 4, shade)
      rect(x + 5, 43 - j * 9, 3, 3, soft)
      rect(x - 9, 45 - j * 9, 18, 1, '#7992b6')
    }
  }
  shape([0, 0, 525, 0, 82, 69, 0, 77], '#0d152a')
  shape([0, 0, 409, 0, 0, 56], '#1c2d46')
  for (let i = 0; i < 5; i++) line(0, i * 12, 390 - 83 * i, 0, '#0d1d35', 3)
  line(0, 60, 412, 0, '#2d4863', 2)
  line(0, 78, 520, 0, '#657d9b', 2)
  for (let i = 0; i < 9; i++) rect(i * 53, 72 - i * 8, 20, 1, '#96aeca')
  rect(36, 56, 44, 53, '#192538')
  rect(73, 63, 6, 39, '#485672')
  patch(36, 60, 36, 42, ['#54678b55', '#5174933d'], 72, 2, 4)
  for (let i = 0; i < 5; i++) rect(47 + i * 4, 60, 2, 32, '#383d50')
  for (let i = 0; i < 21; i++) {
    rect(i * 39, 172, 3, 25, shadow)
    rect(i * 39, 170, 5, 3, ice)
  }
  for (const y of [174, 187]) {
    rect(0, y, 768, 3, shade)
    rect(0, y - 1, 768, 1, '#9fbfe9')
  }
  rect(0, 190, 768, 14, '#7391b8')
  for (let i = 0; i < 128; i++) {
    const x = p.rand(768),
      y = 193 + p.rand(8)
    ellipse(x, y, 3 + p.rand(14), 1 + p.rand(4), p.pick(['#6887ac', '#d3e3f6', '#adbddc', '#7f9dbf']))
  }
  patch(0, 190, 768, 14, ['#daebff', '#7798bf', '#586e93'], 620, 5)
  if (!day) {
    halo(648, 77, 45, '#80c0f22e')
    halo(341, 101, 75, '#ffe6971f')
  }
}
export function createCampArt(deps: Dependencies) {
  function lane(p: Pixels, s: State) {
    const { rand, rect, ellipse, line, fade, shape, patch, pick } = p
    const day = deps.W.daylight(s)
    sky(p, s, day)
    fade(0, 203, 768, 215, day ? '#516980' : '#3e506b', day ? '#35445b' : '#132038')
    for (let i = 0; i < 230; i++) {
      const x = rand(768),
        y = 204 + rand(143)
      ellipse(x, y, 6 + rand(32), 1 + rand(5), pick(['#6884ae12', '#24385831', '#07102320', '#a9c1da0d']))
    }
    patch(0, 202, 768, 153, ['#8296b12a', '#6a83ab33', '#090f2024', '#a4c2dc20'], 8400, 4, 2)
    for (let i = 0; i < 6; i++) {
      const dx = i - 2.5
      const x = 384 + dx * 109
      const end = 384 + dx * 139
      const c = day ? '#cfcdc3' : '#bdc3bd'
      line(x, 208, end, 299, '#2a3748', 4)
      line(x, 207, end, 298, c, 3)
      for (let n = 0; n < 22; n++) {
        const k = rand(90)
        rect(x + ((end - x) * k) / 90 + rand(4) - 2, 208 + k, rand(3) + 1, rand(3) + 1, '#17223a67')
      }
    }
    for (const [x, width] of [
      [85, 16],
      [152, 24],
      [257, 8],
      [435, 13],
      [607, 18],
      [711, 21],
    ] as const) {
      const color = pick(['#ef965b', '#f5b555', '#89b4da'])
      for (let n = 0; n < 150; n++) {
        const t = rand(126)
        const d = width + Math.floor(t / 6)
        rect(
          x + ((x - 384) * t) / 1600 + rand(d) - rand(d),
          205 + t,
          1 + rand(12),
          rand(2) + 1,
          color + pick(['18', '48', '35', '27', '33'])
        )
      }
    }
    for (const k of [0, 1]) {
      const y = 305 + k * 17
      for (let j = 0; j < 170; j++) {
        const x = j * 5
        const t = y + (x - 384) * 0.03 - Math.cos(x / 81) * 3
        rect(x, t, 5, 7, '#0c172880')
        line(x, t + 1, x + 3, t + 5, '#64769666')
        rect(x, t + 1, 5, 1, '#102039')
      }
    }
    shape([316, 339, 216, 202, 530, 202, 452, 339], '#ffdf9613')
    ellipse(379, 287, 228, 35, '#ffe0950c')
    for (let i = 0; i < 5; i++) {
      const x = stopX(i)
      line(bayX(i) - 48, 207, bayX(i) + 48, 207, '#d5d1bd', 2)
      const k = String(i + 1)
      p.label(x + 1, 284, '0' + k, 19, shade)
      p.label(x, 283, '0' + k, 19, '#e7dec9')
      patch(x - 12, 275, 24, 14, ['#0b18243a', '#38577a3e'], 19, 2)
    }
    for (const x of [125, 661]) lamp(p, x, 74, 137)
    const layout = deps.Camp.layout(s)
    for (const b of layout.bays) bayObjects(p, b, layout)
    guard(p)
    post(p, 84, 262, 1.35)
    post(p, 55, 271, 1.65)
    post(p, 718, 271, 1.6)
    rect(706, 109, 4, 115, '#0d2139')
    rect(707, 116, 1, 107, '#7484a0')
    rect(687, 116, 41, 42, '#172f44')
    rect(689, 118, 37, 38, '#cadaed')
    rect(691, 120, 33, 34, '#15598a')
    p.label(707, 138, 'P', 30, white)
    snow(p, 686, 115, 43, 4)
    rect(705, 99, 5, 13, '#172d3e')
    rect(704, 97, 7, 6, sun)
    p.halo(707, 99, 10, '#ffba4352')
    p.shape([0, 276, 33, 280, 48, 275, 55, 280, 88, 288, 137, 331, 0, 348], '#637b9d')
    for (let i = 0; i < 80; i++)
      ellipse(rand(80), 285 + rand(41), 4 + rand(17), 1 + rand(5), pick([ice, '#8cabcc', '#91a7bf', '#849dca']))
  }
  function cluster(p: Pixels, x: number, y: number, k: number) {
    const { rect, ellipse, line, label } = p
    p.placed(x, y, k, () => {
      ellipse(0, 0, 48, 48, '#010814')
      ellipse(0, 0, 44, 44, '#48576b')
      ellipse(0, 0, 42, 42, '#141e2b')
      ellipse(0, 0, 38, 39, '#0d1924')
      for (let i = 0; i <= 24; i++) {
        const a = 2.38 + i * 0.192
        const x = Math.cos(a),
          y = Math.sin(a)
        const b = i % 4 === 0
        line(x * 34, y * 34, x * (b ? 28 : 31), y * (b ? 28 : 31), i > 20 ? '#e26b44' : '#98bfc9', b ? 2 : 1)
        if (b) label(x * 20, y * 20, String(i * 5), 7, '#c2d6df')
      }
      line(0, 0, -24, 24, '#f9834b', 2)
      ellipse(0, 0, 5, 5, '#182b38')
      rect(-6, 12, 12, 7, shade)
      label(0, 16, '0', 9, '#ffda93')
    })
  }
  const roundArc = (x: number) => 340 + 105 * (1 - Math.sqrt(1 - ((x - 139) / 139) ** 2))
  function dash(p: Pixels, s: State, high = false) {
    const { rect, line, shape, patch, ellipse, fade, path, halo } = p
    for (const right of [false, true]) {
      p.ctx.save()
      if (right) {
        p.ctx.translate(768, 0)
        p.ctx.scale(-1, 1)
      }
      shape([0, 0, 27, 0, 9, 166, 23, 254, 94, 349, 0, 369], shade)
      path([29, 0, 12, 165, 26, 251, 97, 349], '#63768e', 3)
      path([28, 0, 11, 165, 25, 251, 96, 349], '#1c2a43', 3)
      shape([0, 215, 20, 232, 52, 304, 0, 317], '#233751')
      line(0, 308, 42, 298, '#576580', 3)
      p.ctx.restore()
    }
    shape([0, 317, 135, 324, 295, 329, 550, 329, 768, 317, 768, 432, 0, 432], '#111a29')
    path([0, 316, 140, 323, 295, 328, 516, 328, 768, 316], '#717e85', 3)
    shape([23, 316, 47, 308, 232, 316, 248, 326], '#090f1a')
    path([49, 308, 228, 316, 248, 325], '#3a485b', 2)
    path([160, 325, 265, 313, 399, 314, 438, 321], '#070f1c', 5)
    path([256, 311, 402, 312], '#435065', 2)
    path([401, 327, 532, 309, 707, 305], '#0b1120', 5)
    path([535, 307, 708, 303], '#556579', 2)
    fade(0, 330, 768, 102, '#23314a', '#090e1b')
    patch(0, 331, 768, 101, ['#7886a522', '#01081340'], 1950, 3)
    for (let i = 0; i < 2; i++) {
      const x = 282 + i * 103
      rect(x, 336, 95, 16, shade)
      for (let n = 0; n < 27; n++) rect(x + 3 + n * 3, 338, 1, 11, '#475770')
      rect(x + 1, 351, 94, 1, '#526076')
    }
    if (!high) {
      cluster(p, 149, 395, 1)
      cluster(p, 71, 405, 0.68)
      for (let x = 0; x < 278; x++) {
        const y = roundArc(x)
        rect(x, y, 1, 17, '#0c1421')
        rect(x, y + 2, 1, 12, '#26314a')
        rect(x, y + 2, 1, 2, '#56657d')
        if (x % 6 === 0) rect(x, y + 9, 1, 2, '#af916d')
      }
      rect(114, 339, 19, 6, '#9e542d')
      rect(114, 339, 19, 2, '#eda14b')
      line(111, 429, 87, 405, shade, 8)
      line(127, 429, 173, 403, shade, 8)
      ellipse(119, 440, 35, 21, shade)
      ellipse(119, 439, 31, 17, '#2a394c')
    }
    rect(575, 347, 189, 97, '#111927')
    rect(577, 347, 182, 2, '#58687b')
    for (let i = 0; i < 6; i++) rect(586, 356 + i * 5, 150, 2, '#2d3b52')
    rect(639, 358, 15, 20, '#20283f')
    rect(640, 359, 13, 6, '#788496')
    rect(706, 319, 26, 8, '#0a1727')
    ellipse(717, 318, 13, 8, '#9c681f')
    ellipse(717, 315, 12, 6, '#e4a536')
    ellipse(711, 309, 7, 7, '#fec953')
    rect(706, 307, 2, 2, shade)
    rect(701, 311, 6, 3, '#e46927')
    rect(718, 313, 7, 2, '#ffca5c')
    halo(716, 311, 19, '#ffb3471e')
    if (s.campShift.shade) rect(0, 0, 768, 115, '#10172ad4')
  }
  function lot(p: Pixels, s: State) {
    lane(p, s)
    dash(p, s)
  }
  return Object.freeze({ lot, sky, guard, post, lamp, snow, coach, cluster, dash, bayX, stopX })
}
export type CampArtApi = ReturnType<typeof createCampArt>

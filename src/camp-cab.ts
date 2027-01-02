import * as time from './calendar.ts'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import type { CampApi } from './camp'
import type { CampArtApi, Parked as State } from './camp-art'
import { Thermal } from './thermal.ts'
import { spread } from './handling.ts'
import type { MoistureApi } from './moisture'
type Dependencies = {
  Camp: CampApi
  CampArt: CampArtApi
  W: { daylight(s: State): boolean }
  Parking: { dayRate(s: State): number; hours(s: State): number }
  Moisture: { meter(s: State): ReturnType<MoistureApi['meter']> }
}
const dark = '#080f1d',
  navy = '#101e31',
  metal = '#384764',
  steel = '#6d7990',
  sun = '#ffc572',
  light = '#ffebbc'
function blanket(p: Pixels, near: boolean, stretch: boolean) {
  const { shape, clip, line, rect, patch, ellipse, rand, pick } = p
  const x = near ? 256 : 292
  shape([x, 199, 517, 199, 605, 362, 172, 362], dark)
  shape([x, 195, 508, 195, 597, 350, 180, 350], '#4b3853')
  shape([x, 195, 508, 195, 597, 343, 181, 343], '#b8906c')
  const edge = near ? 217 : 251
  const top = near ? 328 : 350
  const pts = [x + 1, edge, 505, edge, 586, top, 574, top + 7, 204, top + 7, 189, top - 1]
  shape(pts, '#8f4338')
  clip(pts, () => {
    for (let i = 0; i < 20; i++) {
      const y = 203 + i * 9
      const k = (y - 203) * 0.083
      const n = 18 + Math.floor(k)
      for (let j = -9; j <= 9; j++) {
        const left = 383 + j * n
        const x1 = left + j * 0.78
        shape(
          [left, y, x1, y + 9, x1 + n + 1, y + 9, left + n, y],
          i % 2 ? (j % 2 ? '#9f4c3e' : '#8c4237') : j % 2 ? '#8b4036' : '#713737'
        )
        if (i % 4 === 0) line(left, y, left + n, y, '#bb694f', 2)
        if (j % 2 === 0) line(left + 4, y, x1 + 4, y + 9, '#d5956691', 1)
      }
    }
    for (let r = 0; r < 16; r++) {
      const x = 187 + rand(395),
        y = edge + rand(top - edge)
      ellipse(x, y, 2 + rand(8), 1, pick(['#30193240', '#ffd8931f']))
    }
    for (let i = 0; i < 5; i++) {
      const x = 221 + i * 84
      const k = rand(10)
      line(x, edge + 13, x + k - 1, top - 6, '#4c253046', 6)
      line(x - 3, edge + 15, x + k - 4, top - 6, '#e99e7041', 2)
    }
    patch(190, 200, 392, 154, ['#ffe2a81a', '#4922315e'], 1470, 3)
  })
  for (let i = 1; i < 6; i++) {
    const x = 195 + 62 * i
    rect(x, top + 3, 3, 9, '#4a2735')
    rect(x + 3, top + 4, 3, 6, '#d0855d')
  }
  const end = stretch ? 18 : 10
  shape([x + 1, edge, 505, edge, 520, edge + end - 1, 401, edge + end + 3, x - 14, edge + end], '#d3b18a')
  line(x, edge + 1, 504, edge + 1, '#ffdc97', 2)
  line(x - 5, edge + 9, 505, edge + 11, '#f2d2a3')
  patch(x, edge, 230, 9, ['#f3e3b64a', '#81443840'], 80, 3)
  line(202, top - 4, 571, top - 4, '#dc7855', 2)
}
function pillow(p: Pixels, position: string) {
  const { rect, shape, line, patch } = p
  const x = position === 'rear' ? 390 : position === 'front' ? 384 : 485
  const y = position === 'rear' ? 321 : position === 'front' ? 219 : 272
  p.placed(x, y, position === 'rear' ? 1.3 : 1, () => {
    shape([-61, 17, -40, 22, 48, 22, 65, 11, 55, -11, -52, -6], '#2e2436bb')
    shape(
      [
        -59, -13, -61, -19, -39, -17, -17, -19, 42, -18, 60, -21, 58, -15, 63, 18, 43, 16, 4, 19, -48, 16, -63,
        18,
      ],
      '#aa896d'
    )
    shape(
      [-59, -16, -21, -19, 42, -17, 60, -19, 58, -8, 62, 12, 41, 14, -4, 16, -55, 12, -60, 14, -54, 4],
      '#e4c593'
    )
    shape([-55, -14, -20, -17, 41, -16, 56, -16, 47, -10, -33, -9, -54, 3], '#ffe7b5')
    line(-58, -12, -44, -7, '#996a53')
    line(-61, 16, -45, 10, '#916958', 2)
    line(61, 17, 47, 7, '#906750', 2)
    line(58, -16, 42, -9, '#b99676')
    for (const a of [-30, -26]) line(a, -17, a - 2, 13, '#497175', 2)
    patch(-44, -12, 84, 21, ['#fff1bc33', '#83543925'], 65, 2)
    rect(45, 9, 7, 3, '#ad4334')
  })
}
function packed(p: Pixels) {
  const { rect, ellipse, patch, shape } = p
  ellipse(384, 309, 153, 21, '#0b1224ab')
  rect(269, 256, 229, 60, '#523329')
  rect(267, 251, 233, 61, '#823630')
  shape([268, 253, 276, 245, 492, 245, 501, 254, 498, 282, 270, 282], '#ba5741')
  for (const x of [281, 324, 376, 432, 465]) {
    rect(x, 247, 3, 62, '#692b35')
    rect(x + 4, 247, 2, 51, '#e57143')
    rect(x + 3, 251, 3, 27, '#e89d5e')
  }
  rect(267, 283, 232, 3, '#632f33')
  rect(268, 286, 231, 2, '#ffab68')
  patch(269, 252, 228, 56, ['#511e2d45', '#ffa85949'], 560, 3)
  for (const x of [266, 502]) {
    ellipse(x, 280, 14, 33, '#683133')
    ellipse(x, 278, 12, 29, '#ab4637')
    ellipse(x, 278, 9, 24, '#702938')
    ellipse(x, 278, 7, 21, '#e7c69a')
    ellipse(x, 278, 5, 17, '#a88b74')
    ellipse(x, 278, 3, 13, '#624554')
  }
  for (let i = 0; i < 2; i++) {
    const x = 310 + 143 * i
    rect(x, 244, 13, 69, dark)
    rect(x + 2, 245, 10, 62, '#2c4048')
    rect(x + 3, 249, 1, 54, '#a49672')
    rect(x + 8, 249, 1, 54, '#968366')
    const y = 272
    rect(x - 3, y - 1, 20, 19, navy)
    rect(x - 2, y, 18, 15, steel)
    rect(x + 1, y + 3, 12, 10, dark)
    rect(x + 1, y + 4, 12, 3, sun)
  }
  rect(356, 269, 58, 23, '#612537')
  rect(358, 268, 55, 19, '#d5a160')
  p.label(385, 278, '朝 阳 牌', 10, '#663236')
}
function seat(p: Pixels, x: number, lean: boolean) {
  const { rect, line, shape, patch } = p
  const y = lean ? 215 : 147
  rect(x - 9, y - 21, 3, 28, metal)
  rect(x + 9, y - 21, 3, 28, metal)
  rect(x - 26, y - 33, 53, 27, dark)
  rect(x - 24, y - 32, 49, 23, '#544841')
  rect(x - 23, y - 31, 46, 6, '#a28360')
  rect(x - 16, y - 25, 31, 13, '#705544')
  shape([x - 47, 263, x - 43, y + 6, x - 31, y - 1, x + 34, y - 1, x + 45, y + 8, x + 55, 273], dark)
  shape([x - 42, 261, x - 40, y + 8, x - 32, y + 3, x + 33, y + 3, x + 41, y + 9, x + 49, 262], '#3a4052')
  shape([x - 32, y + 5, x + 32, y + 5, x + 30, 232, x - 29, 232], '#505465')
  for (let i = 0; i < 5; i++) {
    const a = x - 28 + i * 13
    line(a, y + 6, a - 3, lean ? 259 : 232, '#242f44', 2)
    line(a + 2, y + 6, a - 1, lean ? 259 : 232, '#9c8774')
  }
  line(x - 34, y + 5, x + 27, y + 4, '#ce9f70', 2)
  if (!lean) {
    rect(x - 31, 186, 65, 41, '#202b3d')
    rect(x - 29, 187, 61, 6, '#4c5365')
    rect(x - 28, 190, 58, 1, '#998261')
    rect(x - 21, 180, 26, 11, '#95614a')
    rect(x - 20, 181, 22, 9, '#c38d62')
    patch(x - 32, y + 5, 65, 90, ['#e7c49320', '#00021b35'], 460)
  }
}
function heater(p: Pixels, panel: NonNullable<ReturnType<CampApi['heater']>>) {
  const { rect, shape, line, path, halo } = p
  path([118, 234, 117, 252, 109, 260, 106, 288], dark, 5)
  path([119, 234, 118, 252, 110, 260, 107, 288], '#ad6633', 2)
  shape([99, 212, 164, 198, 185, 201, 185, 236, 121, 258, 99, 251], dark)
  shape([101, 213, 165, 200, 183, 202, 121, 217], '#b3a183')
  shape([101, 214, 121, 218, 121, 255, 101, 250], '#4d4950')
  shape([121, 218, 183, 203, 183, 234, 121, 255], '#77695b')
  line(121, 218, 182, 203, '#f0c082', 2)
  line(121, 219, 121, 252, '#ae9570')
  for (let i = 0; i < 3; i++) line(105, 224 + i * 4, 115, 226 + i * 4, navy, 2)
  shape([126, 222, 164, 212, 164, 236, 126, 248], dark)
  for (let i = 0; i < 5; i++) line(128, 224 + i * 5, 162, 215 + i * 4, '#606470', 2)
  rect(168, 213, 10, 18, navy)
  rect(170, 222, 6, 6, '#b0afb2')
  const led = panel.lamp === '断电' || panel.mode === 'off' ? '' : panel.lamp ? '#f36e48' : '#ffc66c'
  if (led) {
    rect(171, 215, 4, 3, led)
    halo(173, 216, 9, led + '58')
  }
}
export function createCampCab(deps: Dependencies) {
  function shell(p: Pixels, s: State) {
    const { rect, line, shape, patch, fade, halo, ellipse, path, clip, label } = p
    const c = s.campShift
    const meter = deps.Moisture.meter(s)
    fade(0, 0, 768, 432, '#142434', '#291e29')
    CampPixel.district(p, s, 0, -32, 768, 280, deps.W.daylight(s))
    rect(0, 0, 768, 253, '#13275047')
    if (deps.Camp.bay(s).type === 'bus' && !deps.Camp.layout(s).gone)
      (deps.Camp.curb(c.kind) ? deps.CampArt.delivery : deps.CampArt.coach)(p, 116, 235, 2)
    shape([0, 259, 170, 166, 595, 166, 768, 251, 768, 432, 0, 432], dark)
    rect(184, 93, 401, 128, dark)
    rect(196, 99, 376, 97, metal)
    CampPixel.district(p, s, 199, 104, 369, 90, deps.W.daylight(s))
    rect(199, 104, 369, 90, '#233f5260')
    if (meter.water > 20) {
      fade(199, 108, 372, 78, '#abbfd47c', '#abc2d4ab')
      patch(204, 109, 350, 70, ['#e7ecea47', '#93a9bb35'], 800, 3)
    }
    rect(179, 177, 409, 51, dark)
    rect(184, 180, 399, 27, '#273347')
    rect(194, 179, 381, 2, '#c0956a')
    rect(348, 188, 72, 22, navy)
    for (let i = 0; i < 2; i++) {
      rect(350 + i * 36, 189, 33, 10, dark)
      for (let j = 0; j < 4; j++) rect(352 + i * 36, 190 + j * 2, 29, 1, metal)
    }
    rect(357, 202, 55, 8, '#102627')
    label(385, 207, time.clock(s.t), 8, '#aed3a6')
    rect(381, 100, 6, 18, navy)
    rect(346, 112, 76, 20, dark)
    rect(349, 115, 70, 14, '#455872')
    rect(356, 123, 50, 5, '#91a5b552')
    rect(407, 130, 1, 16, '#a7764c')
    rect(403, 145, 9, 12, '#a23e2a')
    rect(405, 146, 5, 7, sun)
    const floor = [204, 221, 580, 221, 766, 432, 0, 432]
    shape(floor, '#654230')
    clip(floor, () => {
      for (let i = 0; i < 18; i++) {
        const x = i * 49
        line(384 + (x - 384) * 0.46, 211, x, 430, '#281d26', 3)
        line(386 + (x - 384) * 0.46, 211, x + 2, 430, '#936450', 2)
      }
      patch(80, 220, 654, 198, ['#d08c5132', '#18142536'], 2550, 3, 5)
      fade(0, 219, 768, 211, '#071126ae', '#20172519')
    })
    for (let d = 0; d < 2; d++) {
      p.ctx.save()
      if (d === 1) {
        p.ctx.translate(768, 0)
        p.ctx.scale(-1, 1)
      }
      shape([0, 0, 219, 76, 201, 118, 0, 82], '#172437')
      shape([0, 199, 187, 179, 223, 245, 0, 361], navy)
      shape([0, 209, 181, 193, 176, 249, 0, 318], '#384356')
      path([0, 206, 182, 185, 182, 100, 0, 67], dark, 12)
      path([0, 207, 183, 185, 185, 101, 0, 66], '#8b806e', 3)
      line(0, 226, 180, 204, '#7f7360', 2)
      line(0, 235, 176, 211, dark, 4)
      line(67, 78, 55, 203, dark, 9)
      line(66, 78, 54, 205, metal, 2)
      line(0, 69, 185, 101, '#403b3a', 5)
      for (let i = 0; i < 4; i++) {
        rect(96 + i * 6, 218 - i, 4, 15, navy)
        rect(97 + i * 6, 218 - i, 1, 14, '#475a6c')
      }
      rect(180, 94, 17, 158, '#283855')
      rect(186, 89, 3, 161, '#746456')
      shape([119, 246, 180, 227, 217, 243, 218, 265, 119, 320], dark)
      shape([119, 246, 179, 231, 213, 244, 160, 268], '#5a4949')
      shape([0, 295, 129, 237, 160, 263, 159, 353, 0, 420], '#2e2b39')
      line(3, 293, 141, 236, '#987456', 4)
      for (let j = 0; j < 6; j++) line(31 + j * 20, 286 - j * 8, 32 + j * 20, 381 - j * 8, '#111d30', 2)
      if (meter.water > 8) {
        shape([3, 83, 176, 111, 177, 181, 0, 200], '#bccde548')
        patch(4, 107, 169, 76, ['#b9c9da33', '#c2d5e95e'], 460, 2, 3)
      }
      p.ctx.restore()
    }
    shape([0, 0, 768, 0, 768, 40, 582, 108, 183, 108, 0, 39], dark)
    shape([0, 0, 768, 0, 768, 33, 577, 97, 190, 97, 0, 33], '#3f3941')
    for (let n = 0; n < 15; n++) {
      const x = n * 53
      line(x, 0, 384 + (x - 384) * 0.48, 96, '#191e2a', 3)
      line(x + 2, 0, 386 + (x - 384) * 0.48, 96, '#806350')
    }
    for (let i = 0; i < 4; i++) {
      const k = 5 + i * 26
      line(2 * k, k, 768 - 2 * k, k, '#151a29', 7)
      line(2 * k, k - 1, 768 - 2 * k, k - 1, '#72594e', 2)
      line(2 * k, k + 2, 768 - 2 * k, k + 2, '#b78f62')
    }
    rect(335, 39, 98, 31, navy)
    rect(338, 40, 91, 26, '#8e6842')
    rect(345, 43, 78, 19, '#f6b160')
    rect(349, 46, 70, 13, '#fff1bd')
    for (let i = 0; i < 10; i++) rect(350 + i * 7, 45, 1, 16, '#fffde5')
    halo(384, 51, 119, '#f6ad4b57')
    halo(384, 54, 43, '#facb7373')
    for (const x of [253, 511]) seat(p, x, c.rest === 'seat' && x === 511)
    for (let i = 0; i < 16; i++) {
      const x = 7 + i * 50,
        y = 41 + Math.abs(Math.sin(i * 0.64)) * 12
      line(x, y, x + 50, 41 + Math.abs(Math.sin((i + 1) * 0.64)) * 12, '#1b2234', 2)
      if (i === 7 || i === 8) continue
      rect(x - 2, y, 5, 4, navy)
      ellipse(x, y + 6, 2, 3, i % 4 === 0 ? '#e66c36' : '#ffce73')
      halo(x, y + 6, 15, '#ffb3387f')
      rect(x, y + 5, 2, 3, '#ffe398')
    }
    if (Thermal.info(s).hung) {
      for (const x of [0, 581]) {
        rect(x, 83, 186, 126, '#344451')
        for (let i = 0; i < 10; i++) {
          const dx = x + i * 18
          rect(dx, 84, 10, 122, '#465856')
          rect(dx + 2, 85, 3, 119, '#766b5b')
          p.line(dx, 206, dx + 9, 209, dark, 3)
        }
        line(x, 186, x + 186, 186, '#c48d53', 3)
        patch(x, 92, 184, 110, ['#ffe09e21', '#0b142e47'], 350, 3)
      }
    }
    if (Thermal.info(s).owned) {
      rect(91, 80, 13, 39, navy)
      rect(93, 79, 9, 33, '#9c714e')
      rect(91, 87, 13, 7, light)
      line(99, 108, 130, 178, sun, 2)
      ellipse(130, 181, 5, 7, '#c66637')
    }
    const panel = deps.Camp.heater(s)
    if (panel) heater(p, panel)
    const load = [268, 206, 501, 206, 628, 374, 145, 374]
    if (c.rest === 'bed' || spread(s.bed)) {
      shape(load, navy)
      blanket(p, c.head === 'rear', !!c.rest)
    } else if (!c.rest && s.bed !== 'removed') packed(p)
    if (c.rest) pillow(p, c.head)
    for (const x of [17, 629]) {
      rect(x, 298, 115, 57, dark)
      rect(x + 3, 298, 109, 54, '#543e33')
      rect(x - 2, 294, 120, 10, '#a26b45')
      rect(x, 293, 115, 3, '#df9f61')
      for (let i = 0; i < 3; i++) rect(x + 3, 310 + i * 14, 109, 11, '#865738')
      patch(x + 4, 315, 103, 33, ['#49262780', '#c97a4b80'], 170, 6)
      for (let i = 0; i < 2; i++) rect(x + 10 + i * 87, 299, 7, 56, '#302b33')
      rect(x + 42, 318, 29, 8, dark)
    }
    kettle(p, 682, 295)
    lantern(p, 72, 295)
    fade(0, 335, 768, 97, '#0f172800', '#060d17eb')
    rect(0, 374, 768, 58, '#0b1520b0')
  }
  function kettle(p: Pixels, x: number, y: number) {
    p.placed(x, y, 1, () => {
      const { ellipse, rect, fade, line, label } = p
      ellipse(0, 2, 36, 7, '#101322bb')
      rect(-8, -36, 36, 29, '#122337')
      rect(-8, -34, 33, 24, '#b4a589')
      rect(-10, -31, 31, 18, dark)
      fade(-20, -41, 38, 42, '#74665d', '#f2ddaa', false)
      rect(-14, -42, 20, 42, '#e2ca9e')
      rect(-17, -38, 3, 29, '#fff1bb')
      ellipse(-1, -42, 19, 5, navy)
      ellipse(-1, -42, 17, 3, '#7e4936')
      line(-13, -41, 12, -41, '#b78355')
      label(-2, -20, '热水', 12, '#995043')
      rect(-18, -5, 35, 3, '#7b5243')
    })
  }
  function lantern(p: Pixels, x: number, y: number) {
    const { halo, rect, line, ellipse, fade } = p
    ellipse(x, y, 36, 8, '#070c17bd')
    rect(x - 22, y - 12, 44, 14, dark)
    rect(x - 25, y - 9, 50, 7, '#9c623c')
    rect(x - 17, y - 62, 35, 51, '#503d3a')
    fade(x - 15, y - 53, 31, 39, '#fcce64', '#ffe799')
    rect(x - 9, y - 47, 18, 24, '#fff1b9')
    rect(x - 22, y - 64, 45, 13, dark)
    rect(x - 23, y - 61, 47, 5, '#79563f')
    line(x - 18, y - 62, x - 14, y - 82, dark, 3)
    line(x + 17, y - 62, x + 11, y - 82, dark, 3)
    line(x - 13, y - 82, x + 11, y - 82, dark, 3)
    for (let i = 0; i < 4; i++) rect(x - 16 + i * 10, y - 55, 2, 42, '#6d4e3c')
    halo(x, y - 32, 106, '#ff912456')
    halo(x, y - 32, 57, '#ffc35191')
  }
  function glass(p: Pixels, s: State) {
    const { rect, fade, line, patch, rand, label, halo, ellipse } = p
    const c = s.campShift,
      l = deps.Camp.layout(s),
      m = deps.Moisture.meter(s)
    deps.CampArt.sky(p, s, deps.W.daylight(s))
    fade(0, 193, 768, 145, '#526989', '#24324c')
    patch(0, 196, 768, 122, ['#cededc44', '#121d2e66', '#92aab63a'], 2300, 5)
    for (const x of [78, 602]) deps.CampArt.lamp(p, x, 56, 151)
    const roadside = deps.Camp.curb(c.kind)
    if (!roadside) line(14, 263, 710, 253, '#8c969c', 2, 27)
    if (deps.Camp.bay(s).type === 'bus') {
      if (l.gone) {
        for (const t of [153, 260])
          for (let i = -4; i < 44; i++) {
            const y = 223 + i * 4
            line(t + (i * i) / 10, y, t + 12 + (i * i) / 10, y, '#131d34b0', 3)
          }
      } else {
        ;(roadside ? deps.CampArt.delivery : deps.CampArt.coach)(p, 157, 283, 2.84)
        if (!roadside) {
          rect(87, 94, 146, 44, dark)
          rect(91, 98, 138, 36, '#413221')
          label(160, 116, time.clock(l.depart) + ' 发车', 18, '#ffce6a')
          halo(160, 115, 49, '#ffaf3419')
        }
      }
    }
    if (deps.Camp.bay(s).type === 'wall') {
      for (let i = 0; i < 16; i++)
        for (let j = 0; j < 29; j++)
          rect(j * 28 - (i % 2) * 12, 84 + i * 14, 27, 13, p.pick(['#563437', '#80453d', '#633838']))
      deps.CampArt.snow(p, 0, 84, 768)
      if (!roadside) label(374, 168, '车 入 库　人 入 梦', 33, '#deb7a1')
    }
    if (m.water >= 1)
      for (let i = 0; i < 3; i++) {
        if (c.wiped & (1 << i)) continue
        const x = 18 + i * 244
        rect(x, 0, 244, 326, '#b6cee3b5')
        fade(x, 0, 244, 324, '#c4deee98', '#bacee188')
        patch(x, 10, 244, 302, ['#51688731', '#e1fbff40', '#798eb847', '#cbe0ee4f'], 3600, 4, 3)
        for (let j = 0; j < 109; j++) {
          const t = x + 2 + rand(238),
            y = 30 + rand(281)
          rect(t, y, 2, rand(13) + 1, '#7189a359')
          rect(t, y + 2, 1, rand(9) + 1, '#e6f5ff94')
        }
        if (m.frost)
          for (let j = 0; j < 74; j++) {
            const t = x + 8 + rand(228),
              y = 326 - rand(42)
            line(t, y, t - 1, y - 12, '#deebf677')
            line(t - 1, y - 8, t + 3, y - 12, '#fffbee89')
            line(t - 2, y - 6, t - 6, y - 9, '#f2f9fc99')
          }
      }
    deps.CampArt.dash(p, s)
    rect(0, 0, 768, 29, dark)
    rect(353, 20, 62, 30, navy)
    rect(299, 47, 172, 43, dark)
    rect(302, 50, 166, 37, '#344961')
    rect(302, 53, 166, 27, '#1f3042')
    for (const x of [315, 434]) rect(x, 59, 21, 19, metal)
    rect(390, 58, 4, 16, steel)
    const y = c.shade ? 43 : 7
    rect(60, y, 205, c.shade ? 72 : 37, '#1b2638')
    rect(65, y + 4, 196, c.shade ? 62 : 29, metal)
    rect(108, y + 7, 64, c.shade ? 53 : 23, steel)
    rect(111, y + 8, 58, c.shade ? 46 : 20, '#bdb594')
    label(141, y + (c.shade ? 31 : 19), '平安', 11, '#835043')
    rect(508, 8, 180, 30, '#333c4c')
    rect(442, 87, 1, 38, sun)
    ellipse(442, 132, 7, 8, '#b4422e')
    rect(440, 139, 5, 14, '#852a20')
    for (const x of [575, 654]) {
      rect(x, 326, 72, 41, dark)
      for (let i = 0; i < 6; i++) rect(x + 4, 330 + i * 5, 63, 3, '#465977')
      rect(x + (m.vent ? 49 : 10), 330, 11, 29, '#9a9fa3')
      rect(x + (m.vent ? 50 : 11), 333, 9, 8, m.vent ? '#8fead5' : '#393d53')
    }
  }
  function counter(p: Pixels, s: State) {
    const { rect, patch, fade, shape, line, ellipse, label, halo } = p
    CampPixel.district(p, s, 0, -10, 768, 341, deps.W.daylight(s))
    rect(0, 0, 768, 360, '#18223986')
    fade(0, 236, 768, 196, '#714234', '#1b1d2a')
    patch(0, 239, 768, 181, ['#eda96536', '#40233161', '#c0945448'], 3800, 9)
    for (const x of [65, 619]) {
      rect(x, 6, 99, 242, navy)
      rect(x + 9, 3, 80, 238, '#174755')
      rect(x + 16, 3, 2, 238, '#54818c')
      rect(x + 61, 3, 2, 238, '#2a5265')
    }
    p.placed(-12, -178, 2, () => deps.CampArt.lamp(p, 246, 113, 76))
    rect(191, 167, 397, 98, navy)
    rect(203, 173, 376, 66, metal)
    rect(226, 182, 335, 24, dark)
    rect(236, 186, 315, 4, steel)
    rect(220, 215, 341, 5, '#182735')
    for (let i = 0; i < 8; i++) rect(242 + i * 36, 224, 25, 2, '#0d192c')
    ellipse(392, 333, 153, 21, '#1814248a')
    shape([261, 192, 517, 192, 541, 319, 518, 339, 232, 339], '#b09877')
    shape([261, 192, 517, 192, 525, 308, 533, 328, 238, 328], '#e8d5ae')
    rect(263, 195, 249, 3, '#8b764f')
    for (let i = 0; i < 33; i++) line(251 + i * 8, 316, 254 + i * 8, 316, '#876250')
    for (let i = 0; i < 29; i++) rect(325 + i * 4, 292, 1 + (i % 3), 17, '#3c3231')
    label(386, 218, '上 南 泽   /   临 停', 18, '#654738')
    if (s.campShift.kind === 'permit') {
      label(386, 245, '¥ ' + deps.Parking.dayRate(s) + '　　' + deps.Parking.hours(s) + ' 小时', 20, '#954236')
      label(386, 273, time.clock(s.t) + '  ·  本区可进出', 13, '#4d4b41')
    } else label(384, 253, '路 侧 临 停', 22, '#8d3930')
    halo(380, 195, 215, '#ffbb352b')
    kettle(p, 592, 337)
    lantern(p, 164, 286)
  }
  function paint(p: Pixels, s: State, tab: string) {
    if (tab === 'slip' && !deps.Camp.curb(s.campShift.kind)) counter(p, s)
    else if (tab === 'slip') glass(p, s)
    else if (tab === 'glass') glass(p, s)
    else shell(p, s)
  }
  return Object.freeze({ paint })
}
export type CampCabApi = ReturnType<typeof createCampCab>

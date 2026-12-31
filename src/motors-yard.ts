import { context2d } from './camp-pixel.ts'
import { bottleLabel, revealSeconds, stickerLens } from './milk-sticker.ts'
import { when } from './calendar.ts'
import { MotorsArt as A, type Brush } from './motors-art.ts'
import { required, type GarageState as State, type MotorsShift } from './garage-state.ts'
import type { MotorsApi } from './motors'
type Detail = ReturnType<MotorsApi['detail']>
import { canvas as findCanvas, element } from './room-elements.ts'
import type { MotorpoolApi } from './motorpool'
import type { GarageApi } from './garage'
type Dependencies = {
  Motors: MotorsApi
  Motorpool: MotorpoolApi
  Garage: GarageApi
  W: { forecast(s: State): { sky: string; storm: boolean } }
  Foreman: { paint(c: CanvasRenderingContext2D, x: number, y: number, size: number, frame: number): boolean }
}
type Vehicle = NonNullable<ReturnType<MotorpoolApi['paintwork']>> & {
  wear?: number
  trim?: number
  door?: number
  odor?: boolean | number
  i?: number
}
type Display = { p: Vehicle; ad?: unknown; patch?: boolean; plate?: string; code?: string }
export type Scan = HTMLElement & { aim: (x: number, y: number, zoom?: number) => string }

function grainFilm(...args: Parameters<Brush['grit']>) {
  const [x, y, width, height] = args
  let film: HTMLCanvasElement | undefined
  return (g: Brush, visible = height) => {
    if (!film) {
      film = A.off(x + width, y + height)
      A.brush(film).grit(...args)
    }
    const h = Math.min(height, Math.max(1, Math.round(visible)))
    g.c.drawImage(film, x, y, width, h, x, y, width, h)
  }
}

const dust = grainFilm(0, 0, 600, 330, 11093, '#eff9ff17', '#0b19302d', 3)
const felt = grainFilm(40, 12, 521, 290, 4700, '#bfceda5b', '#06132948', 2)

export function createMotorsYard(deps: Dependencies) {
  const M = deps.Motors
  const spots: Record<string, number[]> = M.spots,
    frames: Record<string, number[]> = M.frames
  const ink = '#0e192c',
    shadow = '#17253b',
    steel = '#4c617c',
    cool = '#9eb8d6',
    pale = '#ceebfe',
    light = '#fff1c5',
    gold = '#f5b665'

  const palette = ['#7c3c35', '#bc6142', '#e88e55', '#ffc17c', '#ffe2a8']
  function tyre(g: Brush, x: number, y: number, R: number) {
    const { oval, ring, l, r } = g
    oval(x + 6, y + R - 1, R + 13, R * 0.19, '#0b172cc9')
    oval(x - 5, y, R, R, ink)
    oval(x, y, R, R, '#0d1424')
    for (let j = 0; j <= R * 2; j++) {
      const a = (j * Math.PI) / R
      const at = (v: number): [number, number] => [x + R * Math.cos(a) * v, y + R * Math.sin(a) * v]
      l(...at(0.73), ...at(0.98), j % 3 ? '#2c3447' : '#1a263a', 2)
    }
    oval(x, y, R * 0.88, R * 0.88, '#161c2b')
    ring(x, y, R * 0.91, R * 0.91, 2, '#283043')
    ring(x, y, R * 0.77, R * 0.77, 1, '#39404c')
    ring(x, y, R * 0.68, R * 0.68, 1, '#39404c')
    oval(x, y, R * 0.599, R * 0.6, '#637691')
    oval(x + 1, y + 1, R * 0.51, R * 0.51, '#303d50')
    for (let j = 0; j < 6; j++) {
      const at = (q: number): [number, number] => [
        x + q * R * Math.cos((j * Math.PI) / 3),
        y + q * R * Math.sin((j * Math.PI) / 3),
      ]
      oval(...at(0.39), R * 0.09, R * 0.09, ink)
      r(...at(0.24), 3, 3, '#b1c4d4')
      r(...at(0.25), 1, 1, '#25364b')
    }
    oval(x, y, R * 0.19, R * 0.19, '#7e8ea1')
    ring(x, y, R * 0.56, R * 0.56, 1, '#a8bcd1')
    r(x - 7, y - R * 0.577, 15, 2, '#e4e0c2')
    r(x - 4, y - 4, 5, 1, pale)
  }
  function van(d: Display) {
    const canvas = A.off(600, 360),
      g = A.brush(canvas)
    const { r, p, strip, oval, ring, grit, grad, ink: label } = g
    const { p: v } = d,
      cab = '#' + v.cab,
      box = '#' + v.box,
      stripe = '#' + v.stripe
    const rng = A.random(v.style + 71)
    const long = v.type === 'long',
      insulated = v.type === 'insulated',
      top = long ? 58 : insulated ? 68 : 78
    oval(302, 300, 273, 20, '#0b1a3199')
    r(110, 201, 381, 62, ink)
    r(329, 246, 17, 29, '#08142a')
    r(283, 248, 108, 15, shadow)
    r(276, 234, 114, 22, '#324558')
    for (let j = 0; j < 6; j++) r(282 + j * 18, 237, 10, 13, ink)
    r(257, 256, 143, 5, '#757579')
    r(255, 265, 132, 4, '#27384d')
    r(226, 267, 23, 3, '#4c5c6f')
    r(221, 238, 12, 47, shadow)
    r(37, 240, 522, 14, '#26374c')
    r(39, 240, 522, 3, '#617288')
    r(41, 242, 93, 9, '#2b4054')
    r(222, top, 320, 238 - top, shadow)
    r(223, top + 4, 310, 227 - top, box)
    grad(224, top + 3, 307, 230 - top, '#fff4d580', '#ffeacf00', '#2333526d')
    r(227, top + 2, 300, 4, '#fff9dfb3')
    for (let x = 236; x < 533; x += long ? 39 : 58) {
      r(x, top + 6, 4, 215 - top, '#4c627652')
      r(x, top + 6, 1, 212 - top, '#fff5dbad')
      r(x + 3, top + 10, 1, 209 - top, '#111f3133')
      for (let y = top + 10; y < 222; y += 13) r(x, y, 2, 2, '#374f66ad')
    }
    if (v.style % 4 === 0) r(226, 182, 304, 5, stripe)
    if (v.style % 4 === 1) r(226, top + 6, 304, 7, stripe)
    if (v.style % 4 === 2) for (let j = 0; j < 4; j++) r(290 + j * 60, 186 - j * 5, 60, 6 + j * 5, stripe)
    if (v.style % 4 === 3) for (const x of [230, 506]) r(x, top + 7, 14, 186 - top, stripe)
    r(226, 191, 304, 27, stripe)
    r(226, 195, 304, 2, '#daf5ffc4')
    r(226, 202, 304, 2, '#f6deb4a0')
    r(226, 214, 304, 3, '#28334a70')
    r(225, 224, 311, 11, '#708397')
    r(225, 224, 311, 2, '#cee2fa')
    for (let x = 240; x <= 515; x += 32) r(x, 228, 23, 3, x % 64 === 16 ? '#ca6040' : '#f4d393')
    r(530, top + 6, 8, 228 - top, '#697f93')
    r(530, top + 6, 2, 221 - top, '#dee1ce')
    for (let y = top + 13; y < 226; y += 56) {
      r(519, y, 24, 8, shadow)
      r(518, y, 25, 5, '#687686')
      r(520, y + 1, 15, 1, pale)
      r(538, y - 1, 2, 6, light)
    }
    r(539, 157, 6, 60, '#304153')
    r(533, 189, 14, 12, '#9ba4ae')
    r(532, 191, 16, 3, '#e0d6c0')
    r(536, 217, 8, 14, '#ad3b2e')
    r(536, 219, 7, 3, '#ff7761')
    r(536, 227, 7, 4, gold)
    r(512, 247, 22, 39, '#192739')
    r(512, 251, 22, 2, '#344757')
    if (insulated) {
      r(230, top + 9, 37, 47, shadow)
      r(232, top + 10, 33, 42, '#aeb8b8')
      for (let j = 0; j < 7; j++) r(234, top + 12 + j * 5, 28, 3, '#455672')
      r(241, top + 51, 8, 13, steel)
    }
    deps.Motorpool.paintEmblem(g.c, v, 342, 118, 4)
    const name = v.style % 3
    r(401, 94, 69, 36, '#3b485569')
    r(401, 94, 67, 33, '#ead3a4')
    r(403, 96, 63, 29, '#96704a')
    r(405, 98, 59, 25, '#decaa5')
    label(['北泽', '装运', '小心'][name], 436, 111, 16, '#8d4334')
    if (d.patch) {
      p('#49607b25', 279, 148, 345, 129, 387, 162, 363, 190, 302, 190)
      for (let j = 0; j < 31; j++) r(303 + rng(67), 188 + rng(9), rng(3) + 1, 1, pale)
    }
    for (let x = 217; x < 543; x += 5) {
      r(x, top - 2 - rng(3), 6, 7, '#a2bfd5')
      r(x, top - 4 - rng(4), 6, 5, '#daedfa')
      if (!rng(5)) r(x, top, 2, 4 + rng(7), '#dde6f0db')
    }
    grit(225, top + 9, 307, 217 - top, 5300, '#fde7c61a', '#28345125', 3)
    p(ink, 46, 243, 44, 194, 57, 153, 95, 86, 117, 79, 211, 79, 220, 91, 219, 244)
    p(cab, 49, 232, 50, 194, 64, 153, 98, 89, 112, 83, 209, 83, 215, 95, 215, 237)
    p('#ffdfa94d', 67, 152, 104, 90, 212, 89, 212, 169, 59, 169)
    p('#2034524f', 50, 213, 212, 206, 212, 236, 50, 234)
    strip('#ede5c5', [49, 195, 62, 156, 104, 86, 208, 86], 3)
    p('#122238', 68, 156, 107, 93, 200, 93, 206, 159)
    p('#39566a', 77, 153, 111, 97, 194, 97, 198, 153)
    p('#5f7c91', 95, 126, 111, 97, 194, 97, 195, 124)
    p('#344863', 90, 138, 151, 123, 171, 134, 194, 118, 194, 152, 83, 152)
    p('#182a40', 83, 151, 119, 143, 194, 142, 199, 155)
    p('#c2def14a', 93, 148, 144, 97, 155, 97, 104, 148)
    p('#cdf4ff49', 110, 148, 159, 97, 163, 97, 115, 148)
    r(164, 128, 18, 24, '#273449')
    r(164, 120, 18, 13, '#1a283c')
    r(168, 121, 12, 3, '#46576a')
    r(51, 193, 163, 8, stripe)
    r(53, 193, 161, 1, light)
    r(49, 201, 166, 3, '#12203337')
    strip('#302c3988', [109, 88, 208, 88, 210, 225, 91, 222, 86, 168, 107, 92])
    strip('#f6f2cb75', [109, 91, 206, 91, 207, 223, 93, 221, 88, 168, 109, 91])
    r(211, 123, 3, 91, '#344159')
    r(157, 165, 22, 8, '#1d2b39')
    r(158, 165, 20, 2, '#cdcbab')
    r(185, 167, 22, 12, '#283049')
    r(186, 168, 20, 10, '#baced5')
    if (d.plate) {
      for (let j = 0; j < 22; j++) r(187 + rng(14), 169 + rng(7), rng(4) + 1, 2, j % 3 ? '#7f6658' : '#353749')
    } else label('BZ', 196, 173, 7, '#202d42')
    if (d.ad) {
      p('#21162b55', 108, 120, 165, 116, 168, 153, 109, 156)
      p('#fbe6ab', 105, 116, 162, 112, 165, 149, 108, 153)
      strip('#973e2e', [108, 119, 159, 115, 162, 146, 111, 149, 108, 119])
      label('寄售', 135, 133, 16, '#932e26')
      r(119, 110, 26, 7, '#cdbd88')
    }
    r(204, 175, 2, 5, '#d53f35')
    if (v.drive === 'electric') {
      p('#194750', 81, 190, 88, 173, 98, 173, 93, 181, 98, 181, 87, 194, 89, 185)
      p('#a7f2ce', 86, 182, 91, 175, 94, 175, 90, 181, 94, 181, 89, 190, 90, 182)
    }
    r(37, 235, 54, 19, '#1a283a')
    r(41, 237, 49, 6, '#69727f')
    r(44, 238, 42, 2, '#9aa9b4')
    r(44, 245, 22, 4, '#364259')
    r(52, 203, 22, 19, '#263347')
    r(54, 205, 15, 14, '#b5845a')
    r(54, 205, 13, 10, '#ffdb96')
    r(54, 206, 10, 6, '#fff6cf')
    r(54, 217, 14, 3, '#ec7642')
    r(55, 225, 18, 5, '#423740')
    r(44, 131, 8, 34, '#1a2233')
    r(43, 126, 16, 24, ink)
    r(45, 128, 12, 19, '#55708d')
    r(44, 128, 3, 13, '#a9bcd6')
    strip(ink, [53, 145, 53, 156, 78, 163, 92, 163], 3)
    grit(80, 165, 127, 52, 820, '#fffad51c', '#0b102522', 2)
    for (let n = 0; n < 84 + (v.wear || 0) * 124; n++) {
      const x = 55 + rng(466)
      r(x, 231 - rng(10), 1 + rng(4), 1, '#593b305c')
    }
    for (const x of [138, 444]) {
      g.c.save()
      g.c.beginPath()
      g.c.rect(x - 57, 185, 114, 66)
      g.c.clip()
      oval(x, 258, 54, 54, '#152139')
      ring(x, 258, 52, 52, 4, '#46546a')
      ring(x, 258, 52, 52, 1, '#86959f')
      g.c.restore()
      tyre(g, x, 259, 43)
    }
    if (d.code) {
      for (let j = 0; j < 4; j++) r(127 + j * 5, 226, 4, 5, '#41495a')
      if ((v.wear ?? 0) >= 0.5) {
        for (let j = 0; j < 7; j++) {
          const z = 4 + j * 0.266,
            x = 138 + Math.cos(z) * 34,
            y = 259 + Math.sin(z) * 34
          strip('#131a2a', [x, y, x + 1, y + 3, x - 2, y + 4, x, y + 8], 2)
          r(x + 1, y + 1, 1, 3, '#627284')
        }
      }
      if ((v.trim ?? 0) >= 52 || v.odor) {
        for (let j = 0; j < 26; j++) {
          const x = 399 + rng(30),
            y = 119 + rng(12)
          r(x, y, 2, 2 + rng(14), '#58453335')
        }
      }
      if ((v.door ?? 0) >= 4) {
        for (let j = 0; j < 12; j++) r(523 + rng(17), 170 + rng(33), 2 + rng(4), 2, '#9f5326ac')
        strip('#1b1a2a', [533, 202, 528, 213, 529, 223], 2)
      }
    }
    for (let j = 0; j < 90; j++) {
      const x = 55 + rng(442)
      r(x, 306 + rng(13), rng(20), 1, j % 3 ? '#6980973b' : '#030d1983')
    }
    return canvas
  }
  function face(tick: number, coat = 0, look: string | number = 0) {
    const canvas = A.off(126, 189)
    const { p, r, strip, l, oval, grit } = A.brush(canvas)
    const [deep, shade, skin, bright] =
      coat === 5
        ? ['#613638', '#ae6552', '#de8b6a', '#f8be90']
        : coat === 2
          ? ['#58313b', '#9a4c38', '#b96749', '#cf855d']
          : coat === 1
            ? ['#843b38', '#c58161', '#dd9070', '#ffcb91']
            : palette
    const clerk = coat === 5
    const annoyed = look === 'no'
    const nod = look === 'yes'
    if (clerk || coat === 1) {
      oval(90, 33, 17, 21, ink)
      oval(91, 33, 13, 17, '#392535')
      r(95, 24, 8, 3, '#754451')
    }
    const worker = coat === 0
    const pants = worker ? '#233451' : '#4d3441'
    const wool = ['#2c6264', '#6e4954', '#575167', '#465d7c', '#74604a', '#784047'][coat]
    const jacket = ['#cc5f3a', '#8a4755', '#5c7d89', '#676249', '#62677b', '#22505d'][coat]
    const jab = look ? Math.round(Math.sin(tick * 0.8) * 3) : 0
    r(35, 123, 55, 57, ink)
    r(36, 126, 24, 50, pants)
    r(65, 126, 24, 51, pants)
    r(39, 169, 18, 5, '#66718c')
    r(67, 170, 19, 4, '#66718c')
    r(27, 174, 30, 11, ink)
    r(65, 174, 31, 11, ink)
    r(34, 175, 18, 4, '#504443')
    r(68, 174, 18, 3, '#514143')
    p(
      ink,
      28,
      75,
      47,
      64,
      82,
      64,
      105,
      78,
      116,
      122,
      101,
      132,
      89,
      122,
      92,
      149,
      33,
      149,
      32,
      119,
      17,
      124,
      6,
      108
    )
    p(
      jacket,
      30,
      77,
      48,
      68,
      81,
      67,
      103,
      80,
      113,
      118,
      100,
      127,
      88,
      111,
      89,
      143,
      35,
      143,
      34,
      105,
      21,
      118,
      10,
      109
    )
    p('#16233968', 73, 69, 102, 80, 111, 110, 91, 95, 87, 115, 86, 143, 60, 143, 59, 91)
    strip('#e9a968', [10, 108, 29, 80, 47, 72], 2)
    r(38, 78, 8, 61, wool)
    r(76, 78, 8, 61, wool)
    r(38, 117, 47, 25, wool)
    r(39, 112, 45, 3, ink)
    r(59, 82, 3, 55, shadow)
    r(47, 89, 26, 15, '#efd18a')
    r(48, 91, 24, 10, '#81402e')
    l(50, 95, 69, 95, gold, 1)
    for (let j = 0; j < 4; j++) r(57, 111 + j * 7, 2, 2, light)
    r(90, 112, 19, 7, ink)
    r(95, 118, 13, 13, deep)
    r(97, 117, 9, 9, skin)
    r(8, 106, 13, 10, ink)
    r(4, 93 + jab, 13, 16, deep)
    r(6, 93 + jab, 10, 12, bright)
    r(14, 90 + jab, 5, 10, skin)
    if (look) {
      r(0, 91 + jab, 12, 4, bright)
      r(0, 90 + jab, 15, 1, deep)
    }
    for (let j = 0; j < 3; j++) r(5, 99 + j * 3 + jab, 7, 1, shade)
    p(ink, 39, 65, 83, 65, 87, 79, 66, 92, 39, 82)
    p(wool, 39, 63, 82, 64, 86, 76, 65, 88, 38, 79)
    l(39, 76, 60, 83, '#cf8550', 2)
    l(58, 84, 83, 73, '#deb16e', 2)
    if (clerk) {
      r(38, 75, 45, 65, '#28505b')
      r(56, 84, 4, 56, '#0b2537')
      p('#a43c31', 54, 83, 64, 82, 61, 87, 65, 103, 59, 108, 55, 104, 57, 86)
      r(67, 89, 16, 10, '#faf0ca')
      r(68, 90, 5, 6, steel)
      r(74, 91, 8, 1, shadow)
      r(74, 94, 7, 1, shadow)
      l(70, 78, 69, 87, gold, 1)
    }
    const ctx = context2d(canvas)
    ctx.save()
    ctx.translate(
      annoyed ? Math.round(Math.sin(tick * 1.1) * 2) : 0,
      nod ? Math.round(Math.abs(Math.sin(tick * 0.8)) * 4) : 0
    )
    p(ink, 29, 26, 41, 12, 82, 11, 92, 22, 92, 50, 83, 67, 69, 75, 46, 73, 32, 60)
    p(shade, 34, 32, 40, 23, 81, 23, 87, 48, 78, 64, 66, 71, 46, 68, 34, 56)
    p(bright, 35, 31, 74, 26, 77, 45, 68, 64, 44, 63, 36, 54)
    r(79, 38, 11, 14, shade)
    r(81, 38, 8, 9, skin)
    r(30, 36, 7, 19, '#33303a')
    r(76, 29, 12, 17, '#47313c')
    r(76, 36, 5, 16, ink)
    if (annoyed) {
      l(36, 32, 48, 36, deep, 2)
      l(58, 36, 70, 32, deep, 2)
    } else {
      r(37, 34, 14, clerk ? 2 : 3, deep)
      r(58, 33, 14, clerk ? 2 : 3, deep)
    }
    r(41, 40 + Number(!!look), 5, tick % 22 === 3 ? 1 : 6, ink)
    r(61, 40 + Number(!!look), 5, tick % 22 === 3 ? 1 : 6, ink)
    if (tick % 22 !== 3) {
      r(41, 40 + Number(!!look), 1, 2, '#f3e3c3')
      r(61, 40 + Number(!!look), 1, 2, '#f3e3c3')
    }
    if (clerk || coat === 2) {
      l(32, 40, 77, 40, ink)
      for (const x of [36, 56]) {
        r(x, 38, 15, 12, '#698cac50')
        strip(ink, [x, 37, x + 15, 37, x + 14, 47, x + 12, 50, x + 3, 50, x, 47, x, 37], 1)
        l(x + 2, 39, x + 5, 39, pale)
      }
    }
    r(52, 43, 3, 8, skin)
    r(51, 49, 6, 3, shade)
    r(40, 49, 7, 3, '#e9855e')
    r(64, 49, 7, 3, '#e9855e')
    if (worker) {
      p('#3f3038', 41, 60, 46, 54, 54, 54, 57, 55, 63, 54, 70, 60, 54, 58)
      r(48, 64, 13, 4, deep)
      r(49, 66, 10, 3, '#483039')
    }
    r(49, 59, 10, 2, deep)
    if (annoyed) strip(deep, [47, 62, 49, 59, 59, 59, 61, 62])
    else if (nod) strip(deep, [46, 57, 49, 60, 59, 60, 62, 57])
    else if (look && tick % 6 < 3) r(51, 60, 7, 2, deep)
    p(ink, 26, 29, 29, 15, 43, 5, 76, 5, 91, 14, 95, 28)
    p(wool, 30, 25, 33, 15, 45, 8, 74, 8, 88, 16, 91, 26)
    for (let j = 0; j < 12; j++) r(38 + j * 4, 12 + Math.abs(j - 6), 1, 11, '#97c3bf66')
    r(28, 21, 65, 10, ink)
    r(30, 21, 61, 7, wool)
    r(33, 21, 48, 1, '#86a9aa')
    if (worker) {
      r(25, 27, 49, 4, ink)
      r(44, 17, 21, 11, '#cca76a')
      r(46, 19, 17, 7, '#efd395')
      r(50, 20, 9, 4, '#7c493b')
    } else if (clerk) {
      p(ink, 27, 27, 29, 14, 43, 5, 74, 4, 89, 14, 94, 37, 80, 41, 68, 21, 47, 31, 33, 31)
      p('#3e2939', 31, 24, 33, 14, 47, 7, 74, 7, 86, 16, 91, 32, 82, 35, 67, 16, 48, 26, 32, 27)
      l(40, 16, 63, 9, '#68404c', 2)
      l(74, 11, 83, 20, '#68404c', 2)
      r(77, 21, 10, 2, '#dac186')
      r(79, 22, 4, 2, '#fff2c5')
      r(81, 52, 3, 3, '#fff4cf')
    } else if (coat === 2) {
      r(80, 26, 11, 26, ink)
      oval(89, 44, 7, 12, '#735442')
      l(78, 16, 84, 38, '#845848', 3)
      l(51, 55, 58, 55, deep)
    } else oval(63, 7, 7, 6, jacket)
    ctx.restore()
    grit(40, 82, 46, 56, 257, '#dfd2be21', '#0811262a')
    return canvas
  }
  function mug(g: Brush, x: number, y: number, h: number, t: number) {
    const { r, oval, ring, ink: label, l } = g
    oval(x + h * 0.16, y + h * 0.91, h * 0.68, h * 0.16, '#13183385')
    ring(x + h * 0.38, y + h * 0.46, h * 0.26, h * 0.27, h * 0.08, '#c7d1cc')
    r(x - h * 0.41, y, h * 0.84, h * 0.86, '#9da9ae')
    r(x - h * 0.38, y, h * 0.61, h * 0.86, '#deebd9')
    r(x - h * 0.26, y + 1, h * 0.12, h * 0.76, '#fff3d2')
    oval(x, y, h * 0.42, h * 0.1, '#27364b')
    oval(x, y, h * 0.34, h * 0.07, '#774938')
    label('劳 模', x - h * 0.05, y + h * 0.46, h * 0.19, '#a2473a')
    for (let j = 0; j < 3; j++) {
      const phase = (t * 0.55 + j * 0.3) % 1
      const a = x + Math.sin(phase * 5 + j * 4) * h * 0.13,
        b = y - phase * h * 0.65 - 2
      l(a, b, a + h * 0.056, b - h * 0.12, '#bed5ddaa', Math.max(1, h * 0.041))
    }
  }
  function timber(g: Brush, x: number, y: number, w: number, h: number) {
    const { r, grit, l } = g
    const n = A.random(233)
    r(x, y, w, h, '#70463d')
    for (let j = 0; j < 6; j++) {
      r(x, y + (h * j) / 6, w, 3, '#342638')
      r(x, y + (h * j) / 6 + 3, w, 1, '#bd7b4e')
      if (j % 3 === 1) r(x, y + (h * j) / 6 + 4, w, h / 6 - 5, '#794d3b')
    }
    for (let j = 0; j < h * 1.7; j++) r(x + n(w), y + n(h), n(32), 1, j % 3 ? '#55312f6f' : '#e49a6233')
    grit(x, y, w, h, w * h * 0.18, '#e8b5791a', '#2b182332', 3)
    for (let j = 0; j < 18; j++) {
      const a = x + n(w),
        b = y + n(h)
      l(a, b, a + n(14), b - n(7), '#ffa9603d')
    }
  }
  function street(s: State, w: number, h: number, H: number) {
    const canvas = A.off(w, h),
      g = A.brush(canvas)
    const { r, grad, grit, image, p, l, glow } = g
    const n = A.random(7097)
    image(A.skyline(s, w, H + 1), 0, 0)
    grad(0, H, w, h - H, '#65718c', '#42506b', '#22344d')
    grit(0, H, w, h - H, w * (h - H) * 0.27, '#cdd7e525', '#12274349', 5)
    for (let k = 0; k < 106; k++) {
      const x = n(w),
        y = H + n(h - H)
      r(x, y, 5 + n(23), 1, '#92aac72b')
      if (x > w * 0.48) r(x, y, 2 + n(9), 1, '#fca0636d')
    }
    for (let k = 0; k < 6; k++) {
      const x = w * k * 0.2
      p('#fcd99870', x, H, x + 2, H, x + w * (k - 2.5) * 0.08 + 7, h, x + w * (k - 2.5) * 0.08, h)
    }
    const height = H * 0.32
    for (let x = 0; x < w; x += height * 1.41)
      image(A.store(s, 152, 90, n(5)), x, H - height, height * 1.43, height)
    for (let x = 0; x < w; x += 4) {
      r(x, H - 3 - n(5), 5, 10, '#a5bbd5')
      if (!n(3)) r(x, H - 3, 9, 2, '#d0dfee')
    }
    for (const x of [w * 0.11, w * 0.53, w * 0.93]) {
      const y = H * 0.32
      r(x, y, 4, H - y, shadow)
      r(x, y, 1, H - y, cool)
      l(x - 5, y + 10, x + 10, y + 10, ink, 2)
      for (let j = 0; j < 3; j++) r(x - 5 + j * 7, y + 7, 2, 4, '#1c2843')
      l(x, y, x + 11, y - 7, ink, 2)
      l(x + 11, y - 7, x + 21, y - 6, ink, 2)
      r(x + 14, y - 5, 9, 3, light)
      glow(x + 18, y - 3, 31, '#ff994a', 0.83)
      glow(x + 13, H + 2, 32, '#ffaa57', 0.36)
    }
    for (let x = 0; x < w; x++) {
      const b = Math.sin((x / w - 0.11) * 7.6)
      const y = H * (0.32 + Math.abs(b) * 0.1)
      r(x, y, 1, 2, ink)
      r(x, y + 6, 1, 1, ink)
    }
    if (A.dusk(s)) r(0, 0, w, h, '#06134552')
    return canvas
  }
  function pennants(g: Brush, w: number, h: number, t: number) {
    const { r, p, l } = g
    const step = w > 520 ? 27 : 17
    const y = (x: number) => h * (0.19 + 0.067 * Math.sin((x / w) * 4.8 + 0.8))
    for (let x = 0; x < w; x++) r(x, y(x), 1, 2, ink)
    for (let x = 0; x < w; x += step) {
      const top = y(x),
        bottom = y(x + step * 0.71)
      const wind = Math.sin(t * 2.7 + x * 0.12) * 4
      p(
        ['#e75c44', '#ffeeab', '#f8ad48', '#6fbdbc'][Math.floor(x / step) % 4],
        x,
        top + 1,
        x + step * 0.72,
        bottom + 1,
        x + step * 0.56 + wind,
        bottom + step * 0.74 + wind * 0.6
      )
      l(x, top, x + step * 0.71, bottom, '#c9c9b4')
    }
  }
  function lobbyWall(canvas: HTMLCanvasElement, s: State, frame: number, small: boolean) {
    const w = canvas.width,
      h = canvas.height
    const g = A.brush(canvas),
      { r, l, oval, ring, grit, p, ink: label } = g
    const x = Math.round(w * 0.49) - 181
    const y = h - 351
    r(0, 0, w, h, '#08222b')
    if (!deps.Foreman.paint(g.c, x, y, 362, frame)) return false
    const anchor = Math.min(x + 27, w * 0.168)
    const right = x + 339
    const date = when(s.t)
    if (!small) {
      p('#12303b', 0, 0, anchor + 61, 0, anchor + 6, 98, 0, 229)
      p('#274147', 0, 0, anchor, 0, 0, 119)
      for (let a = 0; a < 7; a++) l(2, 64 + a * 5, anchor * 0.75, 6 + a * 5, '#cda78922', 2)
      r(0, 0, 10, h, '#30394a')
      r(9, 0, 3, h, '#748097')
      r(12, 0, 3, h, ink)
      r(21, 104, anchor + 10, 9, '#061722')
      r(18, 98, anchor + 9, 10, '#6d3f34')
      r(18, 98, anchor + 9, 2, '#b3744d')
      r(18, 106, anchor + 9, 2, '#542c2c')
      grit(19, 98, anchor + 6, 10, anchor * 0.33)
      for (let j = 0; j < 3; j++) {
        const a = 32 + (j * (anchor - 21)) / 2,
          b = j === 0 ? 117 : j === 1 ? 128 : 121
        r(a - 1, 100, 3, 11, ink)
        oval(a, 105, 3, 3, '#b59c74')
        r(a - 1, 103, 3, 2, light)
        ring(a, b, 7, b - 107, 1, '#8a9da5')
        r(a - 1, b + 8, 5, 30, ink)
        r(a - 3, b + 8, 4, 30, '#d59148')
        r(a - 2, b + 12, 2, 24, '#ffcb75')
        for (const z of [28, 33]) r(a + 1, b + z, 4, 3, '#cf8648')
        oval(a, b + 11, 7, 10, ink)
        oval(a, b + 10, 5, 7, j === 1 ? '#a65b31' : '#345168')
        l(a - 4, b + 7, a + 7, b + 12, '#df9957', 2)
        r(a + 7, b + 12, 10, 17, ['#ccb27a', '#508879', '#bc5335'][j])
        r(a + 9, b + 15, 3, 3, shadow)
      }
      const a = Math.min(w - 91, Math.max(right - 8, w * 0.808)),
        b = Math.max(72, h * 0.19)
      r(a + 5, b + 8, 76, 101, '#041520')
      r(a, b, 73, 103, '#89613d')
      r(a + 1, b + 19, 69, 81, '#d0b680')
      r(a + 1, b + 14, 70, 82, '#e9d6aa')
      r(a + 1, b + 12, 70, 19, '#91362a')
      label('北 泽 汽 修', a + 36, b + 22, 10, '#ffe1ab')
      label(date.slice(0, 3), a + 36, b + 42, 12, '#805440')
      label(date.slice(3, 5), a + 36, b + 65, 32, '#a23f30')
      for (let z = 0; z < 6; z++) r(a + 8 + z * 8, b + 86, 6, 4, z % 5 === 0 ? '#b16845' : '#71534b')
      p('#bc996f', a + 70, b + 73, a + 70, b + 98, a + 52, b + 97)
      p('#fff1bd', a + 70, b + 73, a + 51, b + 96, a + 48, b + 73)
      l(a + 51, b + 96, a + 70, b + 73, '#ebbd85')
      for (let i = 0; i < 6; i++) {
        r(a + 8 + i * 11, b - 2, 4, 10, ink)
        r(a + 8 + i * 11, b - 2, 1, 8, '#bcb2a7')
      }
      grit(a + 1, b + 7, 66, 88, 72)
    }
    const a = right - 5,
      b = h - 101
    r(a - 8, b + 40, 119, 57, ink)
    for (let i = 3; i >= 0; i--) {
      const left = a + i * 13,
        top = b - (i % 3) * 12
      r(left - 1, top - 1, 63, h - top, ink)
      r(left, top, 58, h - top, ['#9a643d', '#c3a468', '#713732', '#46818a'][i])
      r(left + 3, top + 3, 52, 4, i % 2 ? '#e9d8a1' : '#b57d49')
      r(left + 3, top + 7, 52, 3, '#6f4c33')
      r(left + 3, top + 18, 2, 58, '#775536')
      r(left + 8, top + 13, 38, 13, '#e5c796')
      grit(left, top, 57, 69, 63)
      if (!i) label('试车联', left + 27, top + 20, 10, '#604039')
    }
    r(a - 8, h - 62, 118, 58, '#273d54')
    r(a - 8, h - 63, 118, 4, '#507184')
    r(a - 8, h - 59, 4, 50, '#456179')
    r(a - 1, h - 53, 57, 37, '#162a41')
    r(a + 1, h - 50, 52, 31, '#768586')
    r(a + 4, h - 47, 46, 24, '#dac28e')
    label('留 存', a + 26, h - 35, 12, '#6d4231')
    for (let j = 0; j < 3; j++) r(a + 72 + j * 11, h - 47, 6, 25, ink)
    r(0, h - 11, w, 11, '#754537')
    r(0, h - 12, w, 3, '#b07b57')
    r(0, h - 15, w, 3, '#40262d')
    grit(0, h - 9, w, 9, w * 2)
    return true
  }
  function docket(g: Brush, w: number, h: number) {
    const { r, l, oval, ring, grit, p, ink: label } = g
    const x = w * 0.54,
      y = h * 0.555
    p('#2b1f2b80', x + 7, y + 14, x + 66, y + 17, x + 93, y + 67, x + 17, y + 66)
    p('#834a31', x, y, x + 69, y + 5, x + 83, y + 60, x + 9, y + 56)
    p('#ceb384', x, y - 5, x + 68, y, x + 78, y + 55, x + 8, y + 51)
    for (let i = 0; i < 4; i++) l(x + 8, y + 50 - i * 2, x + 77, y + 54 - i * 2, '#80573d')
    p('#3b5151', x, y - 9, x + 69, y - 5, x + 80, y + 46, x + 8, y + 43)
    p('#516755', x + 6, y - 7, x + 68, y - 3, x + 77, y + 42, x + 13, y + 40)
    l(x + 8, y - 7, x + 14, y + 41, '#293941', 2)
    r(x + 22, y, 37, 14, '#dcc78c')
    label('领牌', x + 41, y + 7, 12, '#3b3932')
    l(x + 10, y + 30, x + 78, y + 31, '#9b5f36', 2)
    l(x + 10, y + 31, x + 78, y + 32, '#efbd6b')
    grit(x + 11, y + 7, 55, 32, 87)
    l(x + 30, y + 24, x + 82, y + 9, '#233641', 4)
    l(x + 33, y + 24, x + 82, y + 10, '#75969b', 1)
    l(x + 49, y + 19, x + 53, y + 18, '#c9a564', 4)
    p('#f0c885', x + 27, y + 27, x + 37, y + 22, x + 38, y + 26)
    const a = x + Math.min(121, w * 0.16),
      b = y + 26
    oval(a + 5, b + 9, 27, 7, '#37212cb0')
    oval(a, b + 6, 26, 8, '#332134')
    oval(a, b + 4, 25, 8, '#ba7044')
    oval(a, b + 1, 26, 8, '#db9563')
    oval(a, b + 1, 21, 6, '#913328')
    ring(a, b + 1, 22, 7, 1, '#652929')
    r(a - 10, b - 10, 20, 10, ink)
    r(a - 10, b - 9, 20, 6, '#8f3630')
    r(a - 9, b - 12, 18, 5, '#ba5946')
    r(a - 6, b - 28, 12, 17, '#512938')
    r(a - 5, b - 24, 4, 14, '#a84736')
    oval(a, b - 29, 10, 10, '#5c2531')
    oval(a - 2, b - 31, 8, 7, '#b64632')
    oval(a - 5, b - 34, 3, 2, '#f69a60')
  }
  function office(s: State, w: number, h: number) {
    const canvas = A.off(w, h),
      g = A.brush(canvas)
    const { r, grad, grit, image, glow } = g
    r(0, 0, w, h, '#273249')
    for (let x = 0; x < w; x += 17) {
      r(x, 0, 13, h, '#364458')
      r(x + 13, 0, 2, h, '#15243a')
      r(x + 3, 0, 1, h, '#445268')
    }
    const top = h * 0.045,
      wide = w * 0.41
    image(street(s, wide, h * 0.34, h * 0.15), w * 0.53, top, wide, h * 0.4)
    for (const a of [0.51, 0.71, 0.93]) {
      r(w * a, top, 8, h * 0.42, '#1c2639')
      r(w * a + 1, top, 2, h * 0.42, '#73818a')
    }
    r(w * 0.51, h * 0.435, w * 0.47, 6, ink)
    r(w * 0.51, h * 0.435, w * 0.47, 2, '#aa7648')
    grad(0, 0, w, h * 0.61, '#11172a66', '#33324925', '#131621c9')
    for (let x = 4; x < w * 0.5; x += 27) {
      r(x, h * 0.147, 21, h * 0.127, '#99705d')
      r(x + 3, h * 0.154, 12, 4, '#e7c589')
      r(x + 3, h * 0.254, 8, 4, ink)
      r(x, h * 0.28, 18, h * 0.13, '#365f68')
      r(x + 3, h * 0.29, 10, 4, '#e7d6aa')
    }
    r(0, h * 0.27, w * 0.5, 5, '#5c3e3a')
    r(0, h * 0.406, w * 0.51, 8, ink)
    r(0, h * 0.41, w * 0.51, 3, '#936249')
    const x = w * 0.216
    r(x, 0, 2, h * 0.103, ink)
    g.p(shadow, x - 7, h * 0.08, x + 8, h * 0.08, x + 27, h * 0.138, x - 29, h * 0.138)
    r(x - 25, h * 0.136, 50, 3, '#86593e')
    r(x - 15, h * 0.142, 30, 4, light)
    glow(x, h * 0.15, w * 0.21, '#ffab55', 0.53)
    grit(0, 0, w, h * 0.58, w * h * 0.02)
    timber(g, 0, h * 0.485, w, h * 0.52)
    return canvas
  }
  function counter(g: Brush, w: number, h: number, small: boolean) {
    const { r, oval, ring } = g
    const y = h * (small ? 0.701 : 0.749)
    timber(g, 0, y, w, h - y)
    r(0, y, w, 2, '#c1815b')
    r(0, h - 7, w, 7, '#352637')
    const camera = (x: number, top: number, k: number) => {
      oval(x + k * 0.1, top + k * 0.64, k * 0.86, k * 0.19, '#0c192993')
      r(x - k * 0.71, top, k * 1.39, k * 0.66, ink)
      r(x - k * 0.31, top - k * 0.134, k * 0.71, k * 0.28, '#242e41')
      r(x - k * 0.68, top, k * 1.34, k * 0.157, '#8492a3')
      r(x - k * 0.49, top - k * 0.098, k * 0.17, k * 0.1, '#d65743')
      r(x + k * 0.3, top + k * 0.092, k * 0.27, k * 0.08, light)
      r(x - k * 0.63, top + k * 0.227, k * 0.22, k * 0.36, '#384253')
      oval(x, top + k * 0.357, k * 0.347, k * 0.347, '#0c1624')
      ring(x, top + k * 0.357, k * 0.297, k * 0.297, 2, '#677b93')
      oval(x, top + k * 0.357, k * 0.189, k * 0.189, '#295267')
      oval(x, top + k * 0.357, k * 0.15, k * 0.15, ink)
      oval(x - k * 0.082, top + k * 0.276, k * 0.051, k * 0.047, cool)
    }
    if (small) camera(w * 0.19, h * 0.759, w * 0.143)
    else camera(w * 0.13, h * 0.79, Math.min(h * 0.135, w * 0.093))
  }
  function emptyBay(g: Brush, s: State, w: number, h: number, H: number, small: boolean) {
    const { oval, r, l, strip, grit, ink: label, image } = g
    const n = A.random(8291)
    const X = w * (small ? 0.12 : 0.087),
      edge = w * 0.57
    for (let j = 0; j < 103; j++) {
      const x = X + n(w * 0.42),
        y = H + n(0.113 * h)
      r(x, y, n(23) + 5, 1, j % 2 ? '#bbcee577' : '#142236a0')
    }
    for (const x of [X, edge]) {
      const end = x === X ? x - w * 0.056 : x + w * 0.027
      l(x, H + 6, end, H + h * 0.136, '#fcedb87f', 2)
    }
    for (let j = 0; j < 15; j++) {
      const x = X + w * 0.21 + w * 0.019 * j,
        y = H + h * 0.086 + j * 2 + 5 * (j % 2)
      oval(x, y, 6, 3, '#202e40a8')
      oval(x + 2, y - 1, 4, 1, '#cee5f758')
      r(x + 4, y - 4, 4, 2, '#16293da5')
    }
    const x = w * 0.102,
      y = H + h * 0.132,
      L = Math.min(w * 0.255, h * 0.41)
    const rack = A.off(183, 152)
    const a = A.brush(rack)
    a.oval(93, 142, 88, 6, '#0b162e8a')
    a.r(12, 10, 152, 131, '#344254')
    a.r(21, 27, 129, 104, '#233049')
    for (let j = 0; j < 9; j++) a.r(25 + j * 14, 28, 2, 101, '#142132')
    for (const b of [12, 86, 154]) {
      a.r(b, 16, 9, 127, shadow)
      a.r(b + 1, 17, 5, 121, steel)
      a.r(b, 15, 1, 122, cool)
    }
    for (const b of [13, 76, 128]) {
      a.r(10, b, 158, 10, ink)
      a.r(11, b + 2, 155, 4, '#577280')
      a.r(12, b + 2, 155, 1, '#b7c8cb')
      for (let j = 0; j < 12; j++) a.r(j * 13 + 15, b + 4, 2, 2, ink)
    }
    const bundle = A.off(90, 50)
    goods(bundle, '铺盖')
    a.image(bundle, 16, 83, 72, 45)
    a.image(bundle, 91, 33, 62, 42)
    a.image(bundle, 22, 34, 62, 42)
    const saved = s.bed !== 'removed' || s.liner || s.items?.curtain
    if (saved) a.image(bundle, 91, 82, 66, 46)
    a.r(31, 3, 105, 22, '#5e3f33')
    a.r(33, 4, 100, 18, '#efcd89')
    a.ink('铺 盖 寄 存', 83, 14, 13, '#57302b')
    for (let b = 8; b < 172; b += 5) {
      a.r(b, 5 - n(3), 6, 4, '#b4cbdb')
      a.r(b, 3 - n(3), 6, 3, '#dbe7f1')
    }
    a.grit(19, 21, 143, 103, 1012)
    image(rack, x, y - L * 0.84, L, L * 0.84)
    const left = x + L,
      rim = y - 7
    strip(ink, [left + 2, rim - 24, left + 18, rim - 50, left + 34, rim - 24], 4)
    r(left + 9, rim - 38, 2, 12, cool)
    r(left, rim - 29, 38, 29, ink)
    r(left + 2, rim - 27, 33, 25, '#bb4f3a')
    r(left + 4, rim - 25, 4, 21, '#e57648')
    r(left + 8, rim - 5, 26, 3, '#762c2c')
    grit(left + 3, rim - 24, 25, 22, 72)
    label('砂', left + 21, rim - 16, 13, light)
  }
  function yard(s: State, d: Display, w: number, h: number, small: boolean) {
    const H = h * (small ? 0.428 : 0.521)
    const streetArt = street(s, w, h, H),
      g = A.brush(streetArt)
    const { r, image, glow } = g
    const empty = !M.meeting(s) && deps.Garage.model(s) === 'none'

    const storeX = small ? 0.393 : 0.589
    const hw = small ? 0.222 : 0.371
    image(A.store(s, 186, 121, 1), w * storeX, H - h * hw, w * (1 - storeX), h * hw)
    glow(w * 0.813, H - h * hw * 0.82, w * 0.13, '#ffc575', 0.38)
    const edge = small ? 0.578 : 0.688
    const wide = w * (small ? 0.881 : 0.624)
    const height = wide * 0.6
    const top = h * edge - height * 0.84
    if (empty) emptyBay(g, s, w, h, H, small)
    else image(van(d), -w * (small ? 0.076 : 0.014), top, wide, height)
    if (!M.opens(s)) {
      r(0, 0, w, h, '#0c13356b')
      const top = h * 0.56
      for (let x = 0; x < w; x += 14) {
        r(x, top, 7, h * 0.17, ink)
        r(x + 1, top, 2, h * 0.17, steel)
        g.p(shadow, x - 2, top, x + 4, top - 12, x + 10, top)
      }
      r(0, top + 4, w, 8, shadow)
      r(0, top + 5, w, 1, cool)
      r(w * 0.63, top - 13, 82, 32, '#644332')
      r(w * 0.63 + 2, top - 11, 78, 28, '#efcf82')
      g.ink('收 车', w * 0.63 + 41, top + 3, 18, '#8c382a')
    }
    return streetArt
  }
  function goods(canvas: HTMLCanvasElement, text: string) {
    const { r, l, p, oval, ring, grit, grad, ink: label } = A.brush(canvas)
    const rust = '#ad5735'
    if (text.includes('钥匙')) {
      const gift = text === '新钥匙'
      oval(53, 46, 37, 4, '#44271e55')
      ring(28, 19, 13, 13, 2, shadow)
      ring(28, 18, 13, 13, 1, pale)
      r(42, 24, 39, 8, ink)
      r(42, 25, 38, 5, '#ae8051')
      r(43, 25, 37, 2, '#eec986')
      for (const x of [56, 66, 72]) r(x, 30, 5, 5, ink)
      for (const x of [57, 67, 73]) r(x, 29, 3, 5, '#ca9a58')
      oval(40, 27, 12, 15, ink)
      oval(40, 26, 11, 12, '#354462')
      ring(40, 25, 10, 11, 1, '#617790')
      r(39, 21, 3, 4, ink)
      l(31, 10, 24, 35, '#d65b3d', 2)
      r(5, 22, 23, 27, ink)
      r(6, 23, 21, 24, gift ? '#36877f' : rust)
      r(14, 25, 4, 3, ink)
      label(gift ? '新' : '旧', 16, 38, 13, '#fce5a9')
      return
    }
    if (text.includes('铺盖')) {
      oval(45, 46, 37, 4, '#44271e55')
      r(9, 10, 59, 33, ink)
      grad(11, 12, 58, 30, '#8ca8ac', '#4b727f', '#294857')
      for (let x = 15; x < 69; x += 7) r(x, 13, 2, 26, '#b9c1ae33')
      for (let y = 15; y < 41; y += 5) r(12, y, 59, 1, '#21374a68')
      oval(70, 26, 13, 17, ink)
      oval(70, 26, 12, 15, '#73989d')
      for (let j = 0; j < 3; j++) ring(70, 26, 9 - j * 3, 12 - j * 3, 1, '#315969')
      for (const x of [20, 49]) {
        r(x, 10, 6, 34, '#a45636')
        r(x + 1, 11, 3, 32, '#e08b54')
        r(x - 1, 23, 8, 7, ink)
        r(x, 25, 6, 2, '#fce59e')
      }
      return
    }
    if (text.includes('改装')) {
      r(14, 9, 53, 36, ink)
      r(17, 11, 48, 31, steel)
      for (let j = 0; j < 9; j++) r(20 + j * 4, 13, 2, 20, shadow)
      r(59, 15, 12, 20, '#a34637')
      r(50, 37, 29, 6, shadow)
      r(61, 35, 13, 6, rust)
      return
    }
    r(29, 2, 28, 16, ink)
    r(32, 5, 22, 10, gold)
    r(9, 13, 69, 34, ink)
    grad(10, 15, 66, 30, '#b58453', '#885339', '#432839')
    p('#ac754a', 12, 15, 74, 15, 71, 30, 19, 30)
    r(12, 16, 61, 3, '#d19563')
    for (const x of [21, 61]) {
      r(x, 14, 5, 33, '#593d37')
      r(x - 1, 27, 7, 6, ink)
      r(x, 28, 5, 3, gold)
    }
    grit(11, 14, 64, 28, 191)
    r(35, 18, 17, 10, '#c69766')
    r(37, 21, 13, 2, '#8c5634')
  }
  function filed(root: HTMLElement) {
    for (const pic of root.querySelectorAll<HTMLCanvasElement>('[data-mx-goods]'))
      goods(pic, required(pic.dataset.mxGoods))
    for (const pic of root.querySelectorAll<HTMLCanvasElement>('[data-mx-copy]')) {
      const points = required(pic.dataset.mxCopy)
        .split('/')
        .flatMap((token) => token.split('.').map(Number))
      A.brush(pic).strip('#254663', points, 2)
    }
  }
  function booth(
    s: State,
    root: HTMLElement,
    canvas: HTMLCanvasElement,
    small: boolean,
    page: string,
    look: string | number
  ) {
    const w = canvas.width,
      h = canvas.height,
      g = A.brush(canvas)
    const u = s.motorsShift,
      id = u ? u.id : M.meeting(s)
    const d: Display = id
      ? M.detail(s, id)
      : {
          ad: !u && s.garage?.ad,
          p: deps.Motorpool.paintwork(s) || required(deps.Motorpool.batch('thin')),
        }
    const lobby = page === 'lobby',
      scan = page === 'scan' || page === 'photo'
    const bg = lobby
      ? yard(s, d, w, h, small)
      : scan
        ? street(s, w, h, h * (small ? 0.473 : 0.608))
        : office(s, w, h)
    const art = scan ? van(d) : null
    if (!small && ['sale', 'plans', 'receipt', 'paper'].includes(page)) docket(A.brush(bg), w, h)
    const counterArt = A.off(w, h)
    if (lobby) counter(A.brush(counterArt), w, h, small)
    if (scan) {
      const part = required(root.querySelector<Scan>('[data-mx-scan]'))
      const target = findCanvas(part, 'canvas')
      target.width = 600
      target.height = 360
      const plate = A.brush(target)
      const shade = A.off(600, 360)
      const mask = A.brush(shade)
      const sight = element(root, '[data-mx-sight]')
      const paint = (x: number, y: number, zoom = 1) => {
        plate.c.clearRect(0, 0, 600, 360)
        plate.image(required(art), 0, 0)
        if (page === 'scan') {
          mask.c.globalCompositeOperation = 'source-over'
          mask.c.clearRect(0, 0, 600, 360)
          mask.r(0, 0, 600, 360, '#07142ba7')
          mask.c.globalCompositeOperation = 'destination-out'
          mask.glow(x * 6, y * 3.6, 104, '#ffffff', 1)
          mask.oval(6 * x, y * 3.6, 57, 52, '#e5ebffc2')
          plate.c.globalCompositeOperation = 'source-atop'
          plate.image(shade, 0, 0)
          plate.glow(x * 6, y * 3.6, 105, '#ffd684', 0.16)
          plate.c.globalCompositeOperation = 'source-over'
        }
        sight.style.left = x + '%'
        sight.style.top = y + '%'
        sight.style.width = (page === 'scan' ? 21 : 88 / zoom ** 1.54) + '%'
        const known = M.locate(Math.round(x) + '.' + Math.round(y), page === 'photo')
        const focused = page === 'scan' || Math.abs(M.focus(known, Math.round(zoom * 100))) <= 14
        sight.classList.toggle('mx-found', !!(known && focused))
        return known
      }
      part.aim = paint
      const at = spots[required(u).spot] || (page === 'scan' ? [31, 48] : [52, 47])
      paint(at[0], at[1])
    }
    filed(root)
    const cast =
      page === 'contract'
        ? 5
        : id
          ? ((d.p.i ?? d.p.style) % 4) + 1
          : u?.kind === 'offer'
            ? required(s.garage?.ad).who + 1
            : 0
    const people = Array.from({ length: 6 }, (_, j) => face(j, cast, look))
    for (const image of root.querySelectorAll<HTMLCanvasElement>('[data-mx-print]')) {
      image.width = 155
      image.height = 86
      const k = required(image.dataset.mxPrint)
      const [x, y] = frames[k]
      const zoom = k === 'side' ? 1 : k === 'dash' ? 2.46 : 3.08
      const ctx = A.brush(image)
      ctx.image(bg, 0, 0, 155, 86)
      ctx.image(required(art), 77 - zoom * 1.55 * x, 43 - zoom * y * 0.86, 155 * zoom, 86 * zoom)
    }
    const cold = deps.W.forecast(s).sky === '小雪' || deps.W.forecast(s).storm
    return (t: number) => {
      g.image(bg, 0, 0)
      if (scan || lobby) pennants(g, w, h, t)
      if (lobby) {
        const top = small ? 0.37 : 0.318
        const y = small ? 0.727 : 0.805
        const hh = (h * (y - top)) / 0.686
        const ww = hh * 0.665
        const x = w * (small ? 0.851 : 0.748) - ww * 0.457
        const height = Math.sin(t * 2) * h * 0.003
        if (M.opens(s)) g.image(people[Math.floor(t * 3) % 6], x, h * top + height, ww, hh)
        g.image(counterArt, 0, 0)
        if (!M.opens(s)) g.r(0, h * 0.75, w, h * 0.25, '#1319395a')
        else if (!small) mug(g, w * 0.83, h * 0.8, h * 0.114, t)
        else mug(g, w * 0.86, h * 0.745, h * 0.079, t)
      } else if (!scan) {
        const hh = h * (small ? 0.56 : 0.679)
        g.image(
          people[Math.floor(t * 3) % 6],
          w * (small ? 0.735 : 0.737) - hh * 0.301,
          h * 0.506 - hh * 0.738 + Math.sin(t * 3),
          hh * 0.665,
          hh
        )
        const wood = A.brush(bg)
        g.c.drawImage(wood.c.canvas, 0, h * 0.484, w, h * 0.516, 0, h * 0.484, w, h * 0.516)
        mug(g, w * (small ? 0.88 : 0.919), h * 0.521, Math.min(w * 0.104, h * (small ? 0.074 : 0.1)), t)
      }
      if (cold && (scan || lobby)) A.flakes(g, w, h * 0.812, t, 180)
    }
  }
  function detail(
    d: Detail,
    spot: string,
    value: NonNullable<MotorsShift['tool']>,
    canvas: HTMLCanvasElement,
    elapsed = revealSeconds
  ) {
    const g = A.brush(canvas),
      { r, p, l, strip, ink: label, oval, ring, grit, grad, glow } = g
    const { x, y, progress: k } = value,
      done = M.reveal(spot, value)
    const lens = spot === 'lining' && value.sticker ? stickerLens(elapsed) : undefined
    if (lens) {
      g.c.save()
      g.c.translate(300, 165)
      g.c.scale(lens.zoom, lens.zoom)
      g.c.translate(-lens.x, -lens.y)
    }
    const n = A.random(42)
    const box = '#' + d.p.box
    grad(0, 0, 600, 330, '#202d49', '#4e5e72', '#263248')
    if (spot === 'plate') {
      r(0, 0, 600, 330, '#' + d.p.cab)
      grad(0, 0, 600, 330, '#0a244558', '#171a2a11', '#16284183')
      for (const a of [36, 532]) {
        r(a, 0, 29, 330, '#1320389c')
        r(a + 4, 0, 8, 330, '#101623')
        r(a + 23, 0, 2, 330, '#f6edc1a2')
      }
      r(85, 69, 427, 177, '#1a2534')
      grad(89, 71, 418, 169, '#d6dcd2', '#8e9eb0', '#c6cdcd')
      r(93, 76, 410, 158, '#27344a')
      r(96, 79, 404, 152, '#c3c4b6')
      r(101, 84, 392, 36, '#3a5262')
      label('北 泽    ·    车 架 识 别 号', 299, 102, 17, light)
      for (const a of [117, 478]) {
        oval(a, 158, 13, 13, ink)
        oval(a, 156, 11, 11, steel)
        ring(a, 156, 10, 10, 1, pale)
        l(a - 6, 162, a + 5, 151, ink, 3)
      }
      strip('#b4362a', [475, 167, 470, 188, 493, 198, 492, 207, 514, 214], 3)
      label('SNZ — ' + d.plate, 300, 157, 43, '#24364b')
      label('验　01　　　　随车存查　　　　冬季', 299, 211, 14, '#2b4656')
      for (let j = 0; j < 5; j++)
        if (!(k & (1 << j))) {
          const a = 166 + 66 * j
          r(a - 28, 130, 58, 58, '#675448')
          for (let b = 0; b < 240; b++)
            r(a - 34 + n(68), 125 + n(64), 5 + n(6), 7 + n(6), ['#745d47', '#56473f', '#604e42', '#6b5949'][n(4)])
        }
      if (!done) {
        const u = x * 6,
          v = y * 3.3
        p('#6f8890', u - 32, v - 14, u + 10, v - 18, u + 37, v + 46, u - 8, v + 56)
        for (let j = 0; j < 7; j++) l(u - 28 + j * 6, v - 8, u + j * 6, v + 42, '#98b9b0', 2)
      }
    }
    if (spot === 'tyre') {
      r(0, 0, 600, 330, '#19263d')
      oval(347, 435, 404, 404, '#0b1527')
      ring(347, 435, 391, 391, 44, '#233147')
      ring(347, 435, 385, 385, 2, '#445776')
      for (let j = 0; j < 39; j++) {
        const a = j * 0.057 + 3.72
        const at = (rad: number): [number, number] => [347 + Math.cos(a) * rad, 435 + Math.sin(a) * rad]
        l(...at(395), ...at(359), ink, 5)
      }
      for (const R of [325, 312, 247, 226]) ring(347, 435, R, R, 2, '#374862')
      oval(347, 435, 218, 218, '#708298')
      ring(347, 435, 207, 207, 8, pale)
      oval(347, 435, 188, 188, '#273b55')
      label('195  R 15C', 436, 284, 22, '#9daebc')
      const places = [
        [29, 57],
        [42, 50],
        [55, 45],
        [68, 44],
      ]
      for (let j = 0; j < 4; j++) {
        const [a, b] = places[j]
        label(d.code[j], a * 6, b * 3.3, 49, '#050914')
        label(d.code[j], a * 6 - 1, b * 3.3 - 2, 49, k & (1 << j) ? '#f2e2b1' : '#1b2534')
        if (k & (1 << j)) grit(a * 6 - 23, b * 3.3 - 24, 46, 45, 188, '#e5c894a6', '#070e2084', 2)
      }
      for (let j = 0; j < 12; j++) {
        const u = 455 + n(96),
          v = 125 + n(52)
        if (d.details.tyre[3]) strip('#050816', [u, v, u + 4, v + 6, u + 2, v + 11, u + 12, v + 17], 2)
        else l(u, v, u + 2, v + 4, '#374760')
      }
      if (!done) {
        const u = x * 6,
          v = y * 3.3
        l(u, v, u + 42, v + 41, '#c7b698', 12)
        l(u, v, u + 42, v + 41, '#fcf1d2', 7)
      }
    }
    if (spot === 'paint') {
      r(0, 0, 600, 330, box)
      grad(0, 0, 600, 330, '#28465988', '#25394a1a', '#0e263989')
      for (let j = 46; j < 600; j += 140) {
        r(j, 0, 6, 263, '#657887a0')
        r(j + 5, 0, 2, 265, '#f6f4d4b8')
      }
      r(0, 241, 600, 19, '#182636')
      r(0, 242, 600, 3, '#667478')
      r(0, 262, 600, 68, '#' + d.p.stripe)
      r(0, 269, 600, 6, light)
      if (d.patch) for (let j = 0; j < 58; j++) r(219 + n(134), 235 + n(25), n(5) + 1, n(4) + 1, '#fff5cc')
      const target = done ? 52 : x
      for (let a = 0; a < 242; a++) {
        const warp = d.patch && a > 66 && a < 189 ? Math.sin((a - 66) * 0.051) * 16 : 0
        const u = target * 6 + warp + a * 0.28 - 31
        r(u - 39, a, 78, 1, '#fff6cf4a')
        r(u - 8, a, 16, 1, '#fff9d4')
        r(u + 13, a, 4, 1, '#fcffeed6')
        r(u - 20, a, 5, 1, '#e9f4e87a')
      }
    }
    if (spot === 'seam') {
      r(0, 0, 600, 330, box)
      r(0, 0, 167, 330, '#' + d.p.stripe)
      p('#0f1d2a', 211, 0, 220, 0, 211 + d.seam * 3, 330, 211, 330)
      r(204, 0, 7, 330, '#5f6d79')
      l(221, 0, 213 + d.seam * 3, 330, pale, 2)
      for (const v of [47, 266]) {
        r(209, v, 154, 34, '#26384a')
        for (let j = 0; j < 49; j++) r(211 + j * 3, v, 1, j % 5 ? 6 : 12, '#d9eae5')
        for (let j = 0; j < 5; j++) label(String(j * 10), 211 + j * 30, v + 22, 11, light)
      }
      r(370, 54, 76, 214, shadow)
      r(376, 65, 65, 191, steel)
      r(389, 78, 41, 158, '#08162a')
      const down = done ? (d.p.door >= 4 ? 117 : 210) : k ? Math.max(84, Math.min(216, y * 3.3)) : 93
      r(376, down - 5, 69, 42, ink)
      grad(370, down - 10, 81, 34, '#c7dccd', '#768795', '#343947')
      r(379, down - 3, 54, 8, '#d0ad68')
      r(404, down + 14, 14, 14, '#996239')
      r(406, down + 16, 10, 10, done && d.p.door < 4 ? '#90e4bc' : '#f88249')
    }
    if (spot === 'lining') {
      r(0, 0, 600, 330, '#553e34')
      for (let j = 0; j < 9; j++) {
        const a = 60 + j * 55
        r(a, 31, 53, 288, '#bc895a')
        for (let k = 0; k < 32; k++) r(a + n(52), 31 + n(261), 1, 3 + n(38), '#75514174')
      }
      if (d.p.trim >= 52) {
        for (let j = 0; j < 41; j++) oval(246 + n(127), 164 + n(94), 15 + n(32), 7 + n(28), '#3748544b')
        ring(267, 201, 61, 32, 3, '#434e53bc')
        for (let j = 0; j < 24; j++) r(206 + n(140), 184 + n(38), n(8) + 1, 2, '#e3f5f487')
      }
      if (d.p.odor) {
        for (let j = 0; j < 7; j++) oval(306 + n(95), 206 + n(44), 9, 5, '#b9ba75')
        label('鱼市', 356, 223, 13, shadow)
      }
      dust(g)
      if (d.sticker) bottleLabel(g.c)
      const lid = d.sticker ? 132 : 88
      const open = lens?.edge ?? lid
      const last = done ? open : k ? Math.max(lid, Math.min(290, y * 3.3)) : 281
      if (d.sticker) {
        const shade = Math.min(294, last + 28)
        grad(57, last, 491, shade - last, '#261e32cf', '#39212300')
      }
      r(39, 12, 522, last, '#596274')
      r(52, last - 7, 489, 15, '#313b49')
      felt(g, last)
      for (let a = 55; a < 536; a += 12) r(a, last, 6, 1, '#bfb99a')
      r(279, last - 16, 43, 26, '#a46848')
      r(289, last - 8, 25, 12, '#d58e51')
      r(41, 293, 517, 18, steel)
      r(42, 296, 513, 2, cool)
    }
    if (spot !== 'lining') dust(g)
    if (lens) g.c.restore()
    else glow(x * 6, y * 3.3, 124, '#ffd38f', 0.22)
  }
  return Object.freeze({ van, booth, detail, lobbyWall })
}
export type MotorsYardApi = ReturnType<typeof createMotorsYard>

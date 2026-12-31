import { ForecourtPixels, type Pen } from './forecourt-pixels.ts'
import type { MotorpoolApi } from './motorpool'
type Model = {
  v: { ev: boolean }
  paint: NonNullable<ReturnType<MotorpoolApi['paintwork']>>
  phase: string
  serial: number
  held: string
  guns: string[]
}
type Dependencies = { Motorpool: MotorpoolApi }
export function createForecourtArt(deps: Dependencies) {
  const { pen } = ForecourtPixels
  const black = '#0b1122',
    ink = '#161f36',
    blue = '#2c3b55',
    lead = '#485e7e',
    gray = '#808eaa',
    frost = '#c2d5f6',
    white = '#f1f7ff',
    amber = '#ffb447',
    cream = '#fff3b5',
    fire = '#d04b2c',
    mint = '#72f6ed',
    teal = '#1e98a0'
  const paint: Record<string, string> = { p92: '#e07c28', d0: '#459256', ac: '#9472c2', dc: '#179a9c' }
  const accent: Record<string, string> = { p92: '#ffcb6e', d0: '#8bea89', ac: '#d9b7ff', dc: '#8afffc' }
  function tire(p: Pen, x: number, y: number, r: number) {
    const { dot, box, line, pick } = p
    dot(x, y, r + 1, black)
    dot(x, y - 1, r - 2, '#202535')
    dot(x, y, r * 0.82, '#303444')
    for (let i = 0; i < 48; i++) {
      const z = (i * Math.PI) / 24
      const X = x + Math.cos(z) * r * 0.87,
        Y = y + Math.sin(z) * r * 0.87
      line(X, Y, X - 1, Y + 1, i % 2 ? ink : blue, 2)
    }
    dot(x, y, r * 0.65, ink)
    dot(x, y, r * 0.59, gray)
    dot(x, y + 1, r * 0.53, frost)
    dot(x, y + 1, r * 0.46, lead)
    for (let i = 0; i < 8; i++)
      dot(x + Math.cos((i * Math.PI) / 4) * r * 0.33, y + Math.sin((i * Math.PI) / 4) * r * 0.33, r * 0.087, ink)
    dot(x, y, r * 0.19, gray)
    dot(x, y, r * 0.12, frost)
    for (let i = 0; i < r; i++)
      box(x - r * 0.75 + pick(1.5 * r), y + r * 0.59 + pick(r * 0.33), 2, 1, '#a5bfdf5f')
  }
  function panel(c: HTMLCanvasElement, p: Model) {
    const g = pen(c, 4503),
      { box, line, ellipse, dot, shade, speck, rivet, bevel, cap, halo, pick, one, grain } = g
    const ev = p.v.ev,
      stripe = '#' + p.paint.stripe,
      mark = ev ? mint : amber
    ellipse(124, 269, 162, 18, '#0b1024b0')
    box(0, 14, 244, 228, black)
    box(0, 10, 239, 222, ink)
    box(0, 19, 237, 201, '#' + p.paint.box)
    shade(0, 19, 237, 201, '#ecf4ff4a', '#29345566')
    shade(0, 17, 235, 6, '#ffffe6', '#d2c9bb')
    shade(229, 21, 9, 208, '#816e58', '#3b4356', true)
    box(0, 25, 229, 2, gray)
    box(0, 27, 227, 3, '#edede0')
    box(0, 33, 226, 2, '#607083')
    cap(0, 15, 239, 6, 10)
    for (const x of [0, 13, 21, 217, 227]) {
      box(x, 32, 2, 175, '#455771')
      box(x + 2, 32, 2, 175, '#e6edfb')
    }
    for (let i = 0; i < 2; i++) {
      bevel(34 + i * 78, 44, 72, 17, '#86919b', '#eee3cc', '#a8b3b8')
      box(36 + i * 78, 46, 68, 2, '#88909d')
    }
    for (const x of [28, 65, 111, 150, 187, 211]) {
      rivet(x, 39)
      rivet(x, 150)
    }
    box(0, 157, 226, 18, stripe)
    box(0, 157, 226, 2, '#ffffff63')
    if (p.paint.type === 'insulated') {
      for (let i = 0; i < 5; i++) box(18 + i * 3, 34, 1, 122, i % 2 ? lead : frost)
      bevel(37, 65, 31, 12, frost, blue, ink)
      for (let i = 0; i < 5; i++) box(44 + i * 4, 67, 1, 7, gray)
    }
    if (p.paint.type === 'long') {
      box(0, 33, 226, 4, stripe)
      for (let i = 0; i < 4; i++) box(27 + i * 48, 40, 3, 101, '#1420332c')
    }
    box(0, 176, 226, 4, mark)
    box(0, 184, 226, 1, ink)
    box(0, 186, 226, 2, frost)
    box(0, 189, 226, 9, lead)
    box(0, 204, 242, 18, black)
    box(0, 204, 228, 3, gray)
    box(0, 208, 227, 1, frost)
    bevel(207, 122, 33, 67, black, gray, ink)
    shade(210, 125, 27, 60, '#d15837', '#541931')
    for (let i = 0; i < 8; i++) {
      box(210, 125 + i * 6, 27, 2, '#fe572a6f')
      box(210 + i * 3, 125, 1, 58, '#fca16742')
    }
    box(210, 149, 27, 12, '#d79d62')
    for (let i = 0; i < 5; i++) box(211, 150 + i * 2, 25, 1, '#ffe6a0')
    box(214, 128, 12, 18, '#ff5827')
    box(216, 128, 4, 16, '#ffba52')
    halo(220, 135, 19, '#ff5120', 0.6)
    bevel(192, 203, 70, 26, gray, black, ink)
    box(196, 205, 63, 4, lead)
    box(196, 205, 56, 1, frost)
    box(234, 214, 18, 5, '#782638')
    box(241, 214, 8, 3, '#ff5528')
    dot(61, 228, 62, '#1b2030')
    dot(61, 229, 55, '#56617a')
    dot(61, 231, 54, black)
    tire(g, 61, 236, 47)
    speck(0, 23, 223, 167, 1604, ['#68443126', '#eef3ff59', '#57312120', '#8179691a'], 1, 2)
    for (let i = 0; i < 130; i++) {
      const x = pick(204),
        y = pick(146) + 40
      line(x, y, x + pick(12), y - 1, '#454d6e20')
      box(x, y + 1, 1 + pick(8), 1, '#fefaea32')
    }
    for (let i = 0; i < 380; i++) {
      const x = pick(196)
      if (x < 104) continue
      box(x, 201 - pick(20), 2, 1 + pick(5), one(['#754e3b72', '#57362351', '#d6e3eb6b']))
    }
    box(35, 69, 57, 66, '#5d545264')
    box(33, 68, 56, 65, '#e9d9b1')
    box(33, 131, 49, 2, '#b4ab9c')
    box(45, 65, 26, 7, '#bda37ba9')
    box(37, 80, 47, 1, '#9a5b4c')
    box(37, 116, 47, 1, '#9a5b4c')
    for (let i = 0; i < 4; i++) box(38, 120 + i * 2, 14 + pick(28), 1, '#9c7868a1')
    const shut = ['flap', 'exit', 'frozen'].includes(p.phase)
    bevel(114, 67, 84, 82, '#435067', '#f7eecc', ink)
    bevel(117, 70, 78, 76, '#181c28', '#586577', '#30394c')
    dot(156, 108, 35, black)
    dot(156, 107, 32, lead)
    dot(156, 108, 29, frost)
    dot(156, 108, 26, ink)
    if (ev) {
      dot(156, 108, 21, '#273152')
      for (const [x, y, r] of [
        [149, 101, 5],
        [163, 101, 5],
        [145, 113, 3],
        [167, 113, 3],
        [156, 110, 3],
        [151, 120, 2],
        [161, 120, 2],
      ]) {
        dot(x, y, r, black)
        dot(x, y, r - 1, '#c6ad85')
        dot(x, y, r - 2, ink)
      }
      box(149, 76, 14, 3, mint)
    } else {
      dot(156, 108, 23, '#12192c')
      dot(156, 108, 15, '#8196ad')
      dot(156, 108, 12, black)
      box(147, 81, 18, 4, amber)
      box(147, 132, 18, 3, '#d5692a')
    }
    if (shut) {
      bevel(117, 70, 78, 76, '#ebf5fb', '#506077', '#a9b7bd')
      box(123, 75, 57, 1, '#d8e1e9')
      bevel(181, 92, 8, 27, '#727885', '#eae4d1', lead)
      rivet(125, 78)
      rivet(125, 136)
      box(132, 94, 40, 28, ink)
      box(134, 96, 36, 24, stripe)
      box(134, 97, 34, 1, mark)
    } else {
      bevel(87, 70, 30, 76, '#d8e2e9', '#485469', gray)
      bevel(90, 76, 24, 65, ink, lead, blue)
      box(92, 79, 20, 17, mark)
      box(92, 104, 20, 20, black)
      box(112, 75, 7, 8, blue)
      box(112, 133, 7, 8, blue)
      if (!ev) {
        g.curve(104, 123, 133, 162, 15, black, 2)
        dot(134, 162, 14, ink)
        dot(134, 162, 10, lead)
        line(128, 165, 137, 158, black, 4)
      }
    }
    for (let i = 0; i < 100; i++)
      ellipse(pick(120), 277 + pick(12), 1 + pick(6), 1, one([gray, frost, '#7487a9']))
    grain(10)
  }

  function gun(c: HTMLCanvasElement, id: string, held = true, pressure = 0) {
    const p = pen(c, 454),
      { box, line, shade, poly, speck, grain } = p
    const ev = id === 'ac' || id === 'dc'
    const tint = paint[id],
      glow = accent[id]
    if (ev) {
      bevelBar(p, 1, 17, 26, 27, blue)
      shade(2, 19, 24, 23, gray, ink)
      box(1, 21, 3, 20, lead)
      box(5, 19, 2, 23, frost)
      box(16, 18, 8, 25, ink)
      box(18, 18, 3, 25, '#98adb6')
      box(20, 21, 7, 19, '#66788d')
      box(13, 14, 25, 5, black)
      box(13, 15, 23, 2, gray)
    } else {
      line(0, 28, 25, 16, black, 10)
      line(1, 29, 27, 17, gray, 7)
      line(1, 29, 26, 17, frost, 3)
      line(1, 34, 25, 22, lead, 2)
      box(25, 15, 28, 12, black)
      box(25, 17, 19, 7, lead)
      box(25, 17, 19, 2, frost)
      bevelBar(p, 28, 10, 8, 22, ink)
      box(31, 12, 2, 18, gray)
    }
    poly([22, 11, 56, 7, 70, 10, 96, 59, 77, 70, 58, 48, 38, 46, 20, 31], black)
    poly([33, 29, 57, 27, 66, 46, 43, 45], gray)
    poly([37, 31, 56, 30, 62, 43, 45, 42], black)
    poly([24, 14, 58, 9, 68, 13, 91, 57, 77, 64, 58, 25, 41, 26, 24, 24], tint)
    line(27, 15, 56, 11, glow, 3)
    line(57, 11, 64, 14, glow, 2)
    line(68, 16, 87, 54, glow, 2)
    line(62, 27, 74, 53, '#0c172b82', 3)
    box(42, 13, 14, 4, '#fff5d4')
    box(44, 14, 3, 2, ink)
    line(55, 29, 49 - pressure * 2, 38 - pressure * 4, cream, 2)
    line(50 - pressure * 2, 38 - pressure * 4, 46 - pressure * 2, 38 - pressure * 4, gray, 2)
    line(73, 56, 88, 49, black, 6)
    line(76, 59, 91, 52, lead, 4)
    speck(41, 12, 23, 12, 42, ['#111a3046', '#fff0c92f'])
    if (held) {
      poly([59, 52, 71, 52, 75, 73, 73, 78, 62, 78], black)
      box(62, 59, 11, 17, ink)
      box(64, 61, 3, 15, lead)
      box(66, 60, 2, 16, gray)
      for (let i = 0; i < 3; i++) {
        box(61, 64 + i * 4, 14, 3, black)
        box(62, 64 + i * 4, 12, 1, gray)
        box(65, 64 + i * 4, 4, 1, frost)
      }
      p.ctx.save()
      p.ctx.translate(-pressure, -pressure * 2)
      poly(
        [
          53, 34, 55, 25, 61, 25, 66, 28, 72, 25, 79, 29, 96, 51, 134, 60, 134, 95, 94, 83, 73, 68, 52, 61, 42,
          46,
        ],
        black
      )
      poly(
        [46, 46, 56, 37, 57, 28, 61, 28, 67, 33, 73, 28, 79, 33, 94, 54, 116, 66, 104, 85, 78, 65, 55, 59],
        '#9c6237'
      )
      poly([49, 45, 57, 39, 74, 43, 80, 54, 95, 59, 92, 67, 72, 55, 56, 55], '#d79350')
      line(54, 40, 67, 37, '#582d26', 2)
      line(56, 48, 69, 45, '#774026', 2)
      line(59, 55, 71, 52, '#744429', 2)
      line(61, 26, 66, 30, '#ecb773', 2)
      poly([97, 52, 136, 62, 134, 94, 89, 81], blue)
      line(96, 56, 132, 64, lead, 3)
      line(99, 54, 91, 79, amber, 4)
      for (let i = 0; i < 4; i++) line(109 + i * 6, 60 + i, 103 + i * 6, 77 + i, ink)
      speck(73, 40, 12, 18, 27, ['#491e324c', '#fff3903b'])
      if (!ev) {
        line(57, 39, 47, 39, ink, 6)
        line(55, 40, 48, 40, '#ec9957', 4)
        box(48, 40, 6, 1, '#ffcf87')
      }
      p.ctx.restore()
    }
    grain(9)
  }
  function bevelBar(p: Pen, x: number, y: number, w: number, h: number, fill: string) {
    p.bevel(x, y, w, h, '#8b9baf', black, fill)
  }

  function cabinet(c: HTMLCanvasElement, p: Model) {
    const g = pen(c, 555 + p.serial),
      { box, line, bevel, rivet, cap, shade, speck, halo, ellipse, poly, grain, pick } = g
    const tint = p.v.ev ? '#246570' : '#933933',
      mark = p.v.ev ? mint : amber
    ellipse(142, 334, 138, 14, '#1016299d')
    box(6, 8, 264, 330, black)
    shade(9, 9, 257, 321, '#b3b6b3', '#758095', true)
    box(11, 11, 241, 313, '#bac0bb')
    box(14, 13, 237, 309, '#879197')
    shade(253, 13, 15, 312, '#637282', '#2c4158', true)
    for (let i = 0; i < 4; i++) box(254 + i * 3, 40, 1, 267, '#111e3c78')
    shade(10, 12, 244, 30, tint, ink)
    box(14, 17, 234, 2, mark)
    box(14, 20, 234, 1, '#ffe3a7')
    box(14, 23, 234, 2, '#10152a55')
    cap(6, 10, 264, 6, 12)
    for (const x of [16, 246]) for (const y of [28, 196, 313]) rivet(x, y)
    bevel(19, 36, 224, 150, gray, black, ink)
    bevel(22, 39, 218, 144, black, lead, '#263647')
    bevel(27, 44, 208, 47, '#070d15', '#556d7a', '#101a2b')
    shade(29, 46, 203, 42, '#132638', '#111f2a')
    box(30, 66, 202, 1, '#476470')
    box(31, 48, 198, 1, '#2d4953')
    box(30, 87, 200, 1, '#5e7f774a')
    for (let y = 46; y < 88; y += 3) box(28, y, 205, 1, '#4bb4bf0c')
    bevel(27, 94, 208, 84, ink, lead, '#1a2436')
    box(19, 190, 224, 4, tint)
    box(19, 191, 224, 1, mark)
    for (let i = 0; i < 3; i++) {
      const x = 20 + i * 75
      const id = p.guns[i]
      bevel(x, 200, 72, 91, '#353b4b', frost, ink)
      bevel(x + 4, 205, 64, 69, black, lead, '#1f293c')
      bevel(x + 6, 208, 60, 32, ink, blue, black)
      box(x + 9, 211, 52, 1, lead)
      box(x + 11, 235, 48, 3, '#405071')
      box(x + 4, 275, 64, 13, paint[id])
      box(x + 4, 275, 64, 1, accent[id])
      if (id === p.held && !['hang', 'aim'].includes(p.phase)) {
        box(x + 18, 266, 36, 2, mark)
        halo(x + 35, 266, 13, mark, 0.39)
      }
    }
    bevel(18, 295, 226, 19, lead, frost, tint)
    for (const x of [55, 130, 205]) {
      bevel(x - 11, 297, 22, 14, black, lead, ink)
      ellipse(x, 304, 7, 5, black)
      box(x - 4, 299, 7, 1, gray)
    }
    bevel(94, 316, 72, 9, ink, frost, black)
    line(98, 318, 161, 318, lead)
    box(3, 326, 268, 9, ink)
    box(3, 326, 268, 2, gray)
    for (let i = 0; i < 17; i++)
      poly([6 + i * 15, 334, 12 + i * 15, 327, 17 + i * 15, 327, 11 + i * 15, 334], '#dea047')
    for (let i = 0; i < 290; i++) {
      const x = pick(240) + 12
      box(x, 324 - pick(17), 1 + pick(3), 1, '#54301954')
    }
    speck(10, 24, 239, 303, 2204, ['#171c3946', '#ffeac132', '#96c3d625'])
    grain(8)
  }
  function pistol(c: HTMLCanvasElement, id: string) {
    const g = pen(c, 441)
    const { curve, line, grain } = g
    curve(49, 40, 20, 64, 19, black, 6)
    curve(49, 40, 20, 64, 19, lead, 2)
    line(15, 59, 20, 69, ink, 6)
    line(15, 57, 20, 67, gray, 2)
    const ctx = g.ctx
    const art = document.createElement('canvas')
    art.width = 98
    art.height = 73
    gun(art, id, false)
    ctx.save()
    ctx.translate(23, -4)
    ctx.rotate(0.29)
    ctx.scale(0.53, 0.71)
    ctx.drawImage(art, 0, 0)
    ctx.restore()
    grain(6)
  }

  function clerk(c: HTMLCanvasElement, waving = false) {
    const g = pen(c, 181)
    const { box, line, dot, ellipse, poly, grain, speck } = g
    ellipse(31, 90, 27, 4, '#0b12258c')
    for (const x of [20, 34]) {
      box(x, 59, 11, 27, black)
      box(x + 1, 62, 8, 20, '#293656')
      box(x + 2, 74, 7, 2, '#636476')
      box(x - 3, 83, 15, 6, black)
      box(x - 4, 85, 15, 3, ink)
      box(x - 2, 90, 12, 1, gray)
    }
    poly([9, 39, 18, 31, 43, 31, 50, 44, 45, 66, 15, 65, 13, 50], black)
    poly([14, 39, 20, 34, 41, 35, 46, 44, 43, 64, 16, 63], '#a83c31')
    box(17, 38, 23, 10, '#d44932')
    box(18, 40, 23, 2, '#f66336')
    box(19, 51, 23, 5, '#ffbd57')
    box(19, 53, 23, 1, cream)
    box(28, 36, 2, 26, ink)
    box(30, 40, 1, 19, '#e9ad76')
    box(33, 43, 7, 6, ink)
    box(34, 44, 5, 3, cream)
    line(12, 42, 8, 55, black, 7)
    line(8, 55, 16, 59, ink, 7)
    line(13, 42, 9, 54, fire, 5)
    box(8, 53, 5, 3, amber)
    box(16, 56, 6, 6, blue)
    if (waving) {
      line(44, 41, 52, 46, ink, 7)
      line(53, 46, 55, 34, ink, 8)
      line(45, 42, 53, 46, '#cb3926', 4)
      line(55, 45, 56, 34, fire, 5)
      box(54, 37, 7, 3, amber)
      box(54, 25, 9, 10, ink)
      box(53, 26, 6, 6, blue)
      box(50, 28, 3, 6, ink)
      line(54, 26, 59, 26, gray)
    } else {
      line(44, 39, 48, 59, ink, 8)
      line(44, 40, 49, 57, fire, 5)
      box(48, 53, 6, 3, amber)
      box(47, 59, 8, 8, ink)
    }
    box(18, 26, 24, 10, '#143248')
    box(20, 31, 20, 3, teal)
    box(37, 33, 4, 12, '#126277')
    box(39, 35, 4, 10, '#208892')
    dot(29, 19, 14, black)
    dot(30, 20, 11, '#bd653b')
    box(21, 14, 17, 14, '#e89057')
    box(20, 16, 18, 9, '#f7b476')
    box(22, 21, 3, 4, '#dd7243')
    box(23, 18, 3, 4, ink)
    box(32, 18, 3, 4, ink)
    box(28, 24, 5, 1, '#9e4441')
    box(19, 6, 21, 11, ink)
    box(16, 10, 25, 5, '#c55236')
    box(20, 7, 18, 6, '#d9532d')
    box(19, 9, 18, 1, '#fc8c3c')
    box(13, 13, 26, 3, ink)
    box(14, 13, 21, 2, amber)
    box(26, 10, 4, 2, cream)
    speck(21, 6, 19, 7, 9, ['#fae1a7b2'])
    grain(11)
  }
  function cat(c: HTMLCanvasElement) {
    const { box, dot, line, poly, ellipse, grain } = pen(c, 139)
    ellipse(23, 23, 19, 3, '#101b2c87')
    line(20, 18, 32, 20, black, 4)
    line(32, 20, 39, 14, black, 4)
    line(39, 14, 37, 10, black, 4)
    ellipse(17, 17, 10, 7, black)
    dot(9, 12, 7, black)
    poly([3, 10, 2, 2, 9, 7, 15, 3, 16, 11], black)
    box(6, 11, 2, 2, mint)
    box(12, 11, 2, 2, mint)
    box(9, 16, 3, 3, white)
    box(8, 22, 4, 2, white)
    box(21, 22, 4, 2, white)
    grain(7)
  }
  function cone(g: Pen, x: number, y: number) {
    const { box, poly } = g
    box(x - 11, y - 3, 22, 4, black)
    poly([x - 7, y - 4, x - 2, y - 26, x + 2, y - 26, x + 7, y - 4], fire)
    box(x - 3, y - 20, 7, 4, cream)
    box(x - 5, y - 11, 10, 3, cream)
    box(x - 2, y - 25, 2, 19, '#ffe18578')
  }
  function marker(c: HTMLCanvasElement) {
    const g = pen(c, 542)
    g.ellipse(16, 33, 16, 4, '#080e21a8')
    cone(g, 16, 31)
    g.box(7, 29, 17, 1, '#976054')
    g.box(9, 30, 5, 1, '#c0976f')
    g.speck(8, 15, 14, 17, 20, ['#71381d4c', '#fff1da49'])
    g.grain(8)
  }
  function bay(c: HTMLCanvasElement, v: { ev: boolean; side: string }) {
    const g = pen(c, 11)
    const { box, curve, dot, poly, cap, bevel, speck, shade, line, halo, grain, ellipse } = g
    const col = v.ev ? '#226e7b' : '#a74131',
      mark = v.ev ? mint : amber
    ellipse(62, 154, 62, 10, '#08182d8f')
    box(11, 146, 99, 7, black)
    bevel(9, 139, 100, 10, lead, ink, gray)
    cap(9, 140, 100, 3, 2)
    box(21, 47, 80, 91, black)
    shade(24, 47, 74, 89, '#e2d9c0', '#87828a', true)
    box(29, 51, 63, 29, ink)
    bevel(32, 54, 57, 23, lead, black, '#152633')
    for (let x = 37; x < 83; x += 7) {
      box(x, 58, 5, 8, mark)
      box(x + 1, 59, 3, 6, ink)
      box(x, 70, 4, 1, gray)
    }
    box(27, 83, 68, 2, col)
    box(27, 86, 68, 2, mark)
    shade(27, 89, 68, 44, col, ink)
    for (let x = 32; x <= 76; x += 22) {
      bevel(x, 93, 17, 27, ink, gray, black)
      line(x + 3, 97, x + 9, 100, lead, 3)
      line(x + 8, 100, x + 11, 111, x > 67 ? mint : mark, 4)
      box(x + 3, 114, 8, 2, gray)
    }
    curve(83, 114, 103, 64, 32, black, 5)
    curve(83, 114, 103, 64, 32, gray)
    line(103, 121, 105, 65, black, 4)
    box(103, 99, 4, 19, blue)
    box(22, 123, 78, 5, mark)
    box(24, 124, 74, 1, cream)
    box(18, 45, 85, 4, ink)
    cap(18, 46, 85, 4, 9)
    box(54, 10, 11, 31, ink)
    bevel(35, 5, 49, 32, gray, black, ink)
    cap(35, 6, 49, 3, 4)
    if (v.ev) poly([61, 9, 50, 23, 58, 23, 54, 33, 69, 17, 61, 17, 66, 9], mark)
    else {
      dot(60, 23, 9, mark)
      poly([51, 21, 60, 9, 69, 21], mark)
    }
    halo(60, 23, 18, mark, 0.31)
    cone(g, v.side === '左' ? 17 : 106, 150)
    for (const x of [7, 111]) {
      box(x, 114, 6, 27, ink)
      box(x + 1, 115, 3, 24, amber)
      box(x + 1, 120, 4, 4, black)
      cap(x, 115, 6, 1, 1)
    }
    speck(24, 51, 72, 82, 192, ['#35181755', '#efda9f55'])
    grain(11)
  }
  function van(c: HTMLCanvasElement, p: Model) {
    const g = pen(c, 158)
    const { box, line, poly, shade, speck, bevel, rivet, cap, dot, ellipse, halo, grain } = g
    const ev = p.v.ev,
      { type, style, cab, box: coat, stripe } = p.paint,
      band = '#' + stripe,
      left = type === 'long' ? 5 : type === 'thin' ? 29 : 15,
      y = type === 'long' ? 3 : type === 'thin' ? 17 : 9,
      width = 188 - left
    ellipse(155, 119, 148, 12, '#080d20ae')
    box(left, y, width, 111 - y, black)
    box(left + 3, y + 2, width - 5, 105 - y, '#' + coat)
    shade(left + 3, y + 2, width - 5, 105 - y, '#fffbeb4a', '#13244672')
    for (const x of [left + 6, 178]) {
      box(x, y + 5, 5, 94 - y, lead)
      box(x + 1, y + 5, 2, 94 - y, frost)
      for (let j = 0; j < 5; j++) rivet(x + 2, y + 10 + j * 14)
    }
    for (let j = 0; j < 5; j++) {
      const x = left + 18 + (j * (width - 35)) / 5
      box(x, y + 7, 3, 70 - y, '#1c30453e')
      box(x + 3, y + 8, 1, 69 - y, '#fff8dcad')
    }
    box(left + 10, 80, width - 20, 12, band)
    box(left + 10, 80, width - 20, 1, '#f4f4eb62')
    if (style % 4 === 0) box(left + 10, 75, width - 20, 3, band)
    if (style % 4 === 1) box(left + 10, y + 6, width - 20, 5, band)
    if (style % 4 === 2) for (let j = 0; j < 3; j++) box(left + 10 + j * 32, 72 + j * 3, 32, 9, band)
    if (style % 4 === 3) for (const x of [left + 12, 167]) box(x, y + 6, 8, 74 - y, band)
    deps.Motorpool.paintEmblem(g.ctx, p.paint, Math.floor((left + 188) / 2) + 1, 47, 3)
    if (type === 'insulated') {
      bevel(146, y + 7, 26, 32, lead, frost, gray)
      for (let j = 0; j < 6; j++) box(149, y + 10 + j * 4, 20, 2, blue)
    }
    box(left + 10, 90, width - 20, 3, ev ? mint : amber)
    box(left, 99, width, 7, ink)
    box(left, 99, width, 2, frost)
    box(left, 109, width, 5, ink)
    box(left + 3, y - 1, width - 6, 3, gray)
    cap(left + 1, y, width - 2, 4, 4)
    poly([188, 18, 228, 18, 241, 24, 272, 65, 300, 73, 305, 96, 300, 107, 185, 107], black)
    poly([190, 21, 228, 21, 238, 26, 270, 68, 296, 75, 301, 96, 297, 104, 190, 104], '#' + cab)
    poly([191, 22, 226, 22, 234, 28, 258, 65, 264, 70, 193, 70], '#fffce767')
    poly([195, 25, 225, 25, 234, 30, 256, 64, 195, 64], blue)
    poly([197, 27, 224, 27, 236, 36, 250, 57, 213, 46, 197, 46], '#536882')
    poly([202, 28, 218, 28, 231, 34, 203, 44], '#7a94ae')
    line(241, 29, 266, 66, blue, 3)
    line(241, 27, 265, 63, frost)
    box(218, 42, 12, 14, '#1d2742')
    box(217, 40, 15, 6, '#9d442e')
    box(204, 70, 15, 4, ink)
    box(205, 70, 13, 1, frost)
    box(190, 80, 100, 10, band)
    box(190, 90, 100, 3, ev ? mint : amber)
    box(284, 77, 15, 12, ink)
    box(286, 79, 13, 7, cream)
    halo(296, 84, 15, amber, 0.61)
    box(279, 94, 24, 9, ink)
    box(282, 95, 19, 2, gray)
    bevel(240, 49, 12, 16, lead, black, ink)
    box(243, 51, 6, 10, gray)
    cap(189, 21, 42, 3, 0)
    box(left, 64, 8, 27, ink)
    box(left + 1, 66, 5, 18, '#ff4a2d')
    halo(left + 3, 71, 12, '#ff622c')
    box(left - 4, 102, 21, 7, black)
    for (const x of [left + 41, 249]) {
      dot(x, 109, 26, '#45546f')
      dot(x, 110, 24, black)
      tire(g, x, 110, 21)
    }
    for (let i = 0; i < 6; i++) line(left + 6 + i * 25, 98, left + 7 + i * 25, 102, '#ae855e99')
    speck(left + 2, y + 5, width - 5, 97 - y, 830, ['#1b31492d', '#78573e3a', '#e8e9ee6a'])
    speck(192, 72, 96, 32, 144, ['#211e3a33', '#ffead24a'])
    bevel(82, 63, 19, 18, lead, frost, '#c6cbca')
    box(84, 65, 15, 13, band)
    box(86, 68, 10, 7, ev ? mint : amber)
    grain(10)
  }
  function rear(c: HTMLCanvasElement, p: Model) {
    const g = pen(c, 82)
    const { box, line, poly, bevel, shade, speck, ellipse, halo, cap, rivet, grain } = g
    const ev = p.v.ev,
      trim = '#' + p.paint.stripe,
      shell = '#' + p.paint.box
    ellipse(74, 118, 69, 9, '#080b1eae')
    box(23, 87, 21, 33, black)
    box(108, 87, 21, 33, black)
    for (const x of [22, 109]) {
      for (let i = 0; i < 4; i++) box(x + i * 4 + 4, 103, 1, 17, '#28324c')
    }
    poly([16, 26, 27, 10, 121, 10, 135, 26, 140, 106, 11, 106], black)
    box(27, 12, 94, 13, '#' + p.paint.cab)
    box(29, 13, 90, 2, '#ffe7c08d')
    if (p.paint.type === 'long') bevel(19, 3, 112, 23, ink, frost, shell)
    if (p.paint.type === 'insulated') {
      bevel(47, 4, 58, 19, lead, frost, gray)
      for (let i = 0; i < 4; i++) box(51, 7 + i * 3, 50, 2, blue)
    }
    shade(18, 25, 115, 70, shell, lead)
    for (const x of [20, 76]) {
      bevel(x, 27, 54, 63, frost, blue, shell)
      shade(x + 2, 29, 50, 52, '#fbf0d824', '#2331544e')
      if (p.paint.type === 'thin') {
        bevel(x + 4, 32, 45, 24, ink, gray, blue)
        box(x + 7, 34, 39, 13, '#425475')
        line(x + 4, 49, x + 33, 35, gray, 2)
        for (let i = 0; i < 3; i++) box(x + 4, 39 + i * 5, 44, 1, '#1a2e4a70')
      } else {
        for (let i = 0; i < 3; i++) bevel(x + 5, 33 + i * 8, 43, 5, lead, frost, shell)
        for (const j of [0, 1]) {
          box(x + 10 + j * 29, 29, 4, 58, lead)
          box(x + 11 + j * 29, 29, 1, 58, frost)
        }
      }
      for (let i = 0; i < 3; i++) box(x + 5, 65 + i * 5, 42, 1, lead)
      box(x + 2, 81, 51, 7, trim)
      box(x + 2, 88, 51, 2, ev ? mint : amber)
      rivet(x + 2, 30)
      rivet(x + 48, 75)
    }
    box(77, 59, 8, 15, ink)
    box(79, 60, 4, 12, lead)
    for (const x of [13, 129]) {
      bevel(x, 64, 10, 32, black, lead, '#9c3829')
      box(x + 2, 66, 6, 12, '#ff5627')
      box(x + 1, 78, 7, 6, cream)
      halo(x + 4, 72, 16, '#fb572b', 0.88)
      box(x, 43, x === 13 ? 9 : 7, 3, ink)
      for (let i = 0; i < 13; i++) box(x - 6, 127 + i * 2, 1 + ((i * 5) % 15), 1, '#e6693659')
    }
    box(8, 95, 134, 13, black)
    box(10, 97, 129, 3, gray)
    box(10, 98, 129, 1, frost)
    bevel(55, 92, 40, 14, ink, lead, '#3866a2')
    for (let i = 0; i < 6; i++) box(58 + 6 * i, 96, 3, 5, '#e7eafa')
    cap(15, 25, 120, 5, 4)
    for (const x of [4, 138]) bevel(x, 30, 9, 16, gray, black, blue)
    speck(16, 31, 111, 61, 306, ['#e6eefa53', '#30353b42'])
    grain(8)
  }
  function bundle(c: HTMLCanvasElement, i: number) {
    const { box, line, poly, speck, grain } = pen(c, 988 + i)
    const colors = ['#ad6d42', '#8c4e37', '#9b674c', '#b78452']
    poly([2, 20, 21, 6, 91, 6, 91, 55, 72, 71, 2, 71], black)
    box(4, 21, 67, 48, colors[i % 4])
    poly([5, 19, 22, 7, 89, 7, 70, 19], '#d39d5f')
    poly([73, 21, 90, 9, 90, 54, 73, 68], '#704732')
    poly([29, 20, 48, 7, 59, 7, 42, 20, 42, 35, 29, 35], '#dbaf75')
    box(4, 22, 67, 1, '#f7ca8a')
    box(45, 30, 21, 26, '#e7dabf')
    box(47, 32, 17, 3, '#ba5344')
    for (let j = 0; j < 6; j++) box(48, 39 + 2 * j, 16 - (j % 2) * 4, 1, '#65524c')
    for (let j = 0; j < 2; j++) line(14 + j * 10, 56, 14 + j * 10, 44, ink, 2)
    for (let j = 0; j < 2; j++) poly([11 + j * 10, 47, 15 + j * 10, 41, 19 + j * 10, 47], ink)
    box(11, 60, 19, 2, ink)
    speck(5, 22, 66, 46, 207, ['#9c492653', '#f9c4824e'])
    grain(11)
  }
  function cart(c: HTMLCanvasElement, i: number) {
    const g = pen(c, 71 + i)
    const { box, bevel, line, speck, grain, ellipse } = g
    ellipse(78, 109, 75, 10, '#11182aa1')
    for (const x of [24, 122]) tire(g, x, 105, 8)
    bevel(9, 13, 135, 90, lead, ink, '#18253b')
    for (let j = 0; j < 5; j++) {
      const x = 12 + ((j * 46 + i * 7) % 96),
        y = 73 - j * 10
      bevel(x, y, 37, 23, '#ffd289', black, '#965836')
      box(x + 16, y, 5, 14, '#ddb074')
      box(x + 22, y + 6, 11, 10, '#ece0c9')
    }
    for (let k = 0; k < 12; k++) line(14 + k * 11, 14, 14 + k * 11, 99, lead, 2)
    for (const y of [12, 74, 95]) bevel(7, y, 139, 5, frost, ink, gray)
    bevel(13, 25, 127, 34, black, frost, ['#98462e', '#237684', '#733444'][i])
    speck(11, 13, 130, 86, 370, ['#e5efff45', '#22364e41'])
    grain(9)
  }
  function chute(c: HTMLCanvasElement) {
    const g = pen(c, 14)
    const { box, bevel, rivet, shade, speck, grain } = g
    shade(0, 0, c.width, c.height, blue, ink)
    bevel(0, 0, c.width, c.height, gray, black, blue)
    for (let x = 8; x < c.width; x += 20) bevel(x, 4, 12, c.height - 7, lead, ink, blue)
    for (const x of [4, c.width - 6]) rivet(x, 6)
    box(3, 3, c.width - 6, 2, gray)
    speck(0, 0, c.width, c.height, 430, ['#e7d58b31', '#05132649'])
    grain(10)
  }
  function dial(c: HTMLCanvasElement) {
    const { box, dot, line, grain } = pen(c, 441)
    dot(44, 44, 43, black)
    dot(44, 44, 40, gray)
    dot(44, 44, 39, lead)
    dot(44, 44, 36, ink)
    dot(44, 44, 34, '#10222f')
    for (let i = 0; i < 25; i++) {
      const a = (0.8 + (1.4 * i) / 24) * Math.PI
      const n = i % 4 ? 27 : 24
      line(
        44 + n * Math.cos(a),
        44 + n * Math.sin(a),
        44 + 31 * Math.cos(a),
        44 + 31 * Math.sin(a),
        i < 4 ? '#ff6231' : cream
      )
    }
    box(31, 59, 27, 8, black)
    for (let i = 0; i < 5; i++) box(33 + 5 * i, 60, 3, 6, gray)
    grain(6)
  }
  return Object.freeze({
    bay,
    marker,
    van,
    rear,
    bundle,
    cart,
    clerk,
    cat,
    gun,
    cabinet,
    panel,
    pistol,
    chute,
    dial,
  })
}
export type ForecourtArtApi = ReturnType<typeof createForecourtArt>

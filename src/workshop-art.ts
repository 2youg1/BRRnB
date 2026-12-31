import { CampPixel, type Pixels } from './camp-pixel.ts'
import { minute } from './calendar.ts'
import type { GarageState } from './garage-state'
type State = Omit<GarageState, 'workshopShift'>
import type { MotorpoolApi } from './motorpool'
import type { GarageApi } from './garage'
type Dependencies = { Motorpool: MotorpoolApi; Garage: GarageApi }
type Rig = NonNullable<ReturnType<MotorpoolApi['paintwork']>> & { owner?: boolean; id?: string }
type Workshop = { s: State; weather: { precip: number }; harbor: boolean; road: boolean }
type Shop = Pixels & { floor: number; small: boolean }
type View = Pixels & { m: { own: Rig | null } }

export function createWorkshopArt(deps: Dependencies) {
  const ink = '#0b1424',
    shadow = '#132038',
    steel = '#628198',
    ice = '#d7e7ed',
    sun = '#ffcc78',
    gold = '#d78736',
    fire = '#a4422b',
    mint = '#8af3cd',
    white = '#fff3cd'
  const grime = ['#000b1b36', '#bed8ff2b', '#f8c57723', '#1126442f']
  const bright = ['#ffebbc4d', '#fdf8db94', '#fff9cc5e']
  const bodies = [
    ['#634331', '#b26b2e', '#e99d39', '#ffc962', '#fff6ac'],
    ['#395270', '#6b8ea3', '#97bdc9', '#bdd8dc', '#fff5db'],
    ['#193844', '#256369', '#408789', '#76af9f', '#c3eddf'],
    ['#60303b', '#9a3e3a', '#ce6049', '#f28262', '#ffdfac'],
    ['#453245', '#75445a', '#a45c69', '#de8a81', '#f7c7af'],
    ['#222c42', '#354867', '#486489', '#6a93b2', '#add6e4'],
  ]
  const color = (skin: number) => bodies[[0, 1, 2, 4, 4, 3, 1, 0, 2, 0, 5, 1, 1, 5, 2, 3, 1][skin] ?? 1]
  const sedan = (skin: number) => [0, 5, 15].includes(skin)
  const pickup = (skin: number) => [2, 7, 14].includes(skin)
  function sheet(p: Pixels, x: number, y: number, w: number, h: number, c: string, depth = 3) {
    const { rect, patch } = p
    rect(x - 1, y - 1, w + 2, h + depth + 2, ink)
    rect(x, y, w, h + depth, '#192738')
    rect(x, y, w, h, c)
    rect(x, y, w, 1, '#ffe8cd73')
    rect(x, y + 1, 1, h - 1, '#e4f3fd4d')
    rect(x + w - 2, y + 1, 2, h - 1, '#0611284d')
    rect(x, y + h - 1, w, 1, '#05162f63')
    patch(x, y, w, h, grime, (w * h) / 61)
  }
  function hex(p: Pixels, x: number, y: number, r: number, c: string) {
    const { shape, line } = p
    const n = Math.round(r * 0.55)
    shape([x - r, y - n, x, y - r, x + r, y - n, x + r, y + n, x, y + r, x - r, y + n], c)
    line(x - r, y - n, x, y - r, '#fffedd89')
    line(x + r, y + n, x, y + r, '#06142a88')
  }
  function bolt(p: Pixels, x: number, y: number, r: number, tight = false, off = false) {
    const { ellipse, line } = p
    ellipse(x, y + 2, r + 3, r + 2, '#0b1526aa')
    ellipse(x, y, r + 2, r + 2, '#2f4051')
    ellipse(x, y, r + 1, r + 1, off ? '#697882' : '#a2b0b4')
    ellipse(x, y, r, r, ink)
    if (off) {
      for (let j = 0; j < 3; j++) line(x - r + 2, y + j * 2, x + r - 2, y + j * 2 - 4, '#acb2bc42')
      return
    }
    hex(p, x, y + 2, r, '#4e545a')
    hex(p, x, y, r, tight ? '#7b887c' : '#b5bfc0')
    hex(p, x, y, r * 0.6, '#65717d')
    hex(p, x, y, r * 0.4, '#364056')
    if (tight) line(x, y - 1, x + r + 3, y - 2, sun, 2)
  }
  function tag(p: Pixels, x: number, y: number, text: string, c = '#182331', fg = white, size = 12) {
    const w = Math.ceil(text.split('').reduce((t, v) => t + (v.charCodeAt(0) < 128 ? 0.58 : 1), 0) * size) + 10
    p.rect(x - w / 2, y - size / 2 - 2, w, size + 5, c)
    p.label(x, y, text, size, fg)
  }
  function wire(p: Pixels, points: number[], width = 3, c = ink) {
    p.path(points, c, width)
    p.path(
      points.map((n, i) => (i % 2 ? n - 1 : n)),
      '#c7d8df32',
      1
    )
  }
  function lamp(p: Pixels, x: number, y: number, r = 16) {
    const { line, rect, shape, ellipse, halo } = p
    line(x, 0, x, y - 12, ink, 2)
    rect(x - 4, y - 14, 8, 7, '#1c2738')
    rect(x - 2, y - 12, 2, 6, '#51617a')
    shape([x - r, y - 3, x - 6, y - 9, x + 6, y - 9, x + r, y - 3, x + r, y, x - r, y], ink)
    line(x - r + 1, y - 3, x - 6, y - 8, '#8f7a71')
    rect(x - r, y - 2, 2 * r, 1, '#69534c')
    ellipse(x, y, r - 2, 2, '#efa65f')
    shape([x - r, y, x + r, y, x + r * 4, y + 114, x - r * 4, y + 114], '#ffbf6611')
    halo(x, y + 18, r * 4, '#eb8f3539')
    halo(x, y + 3, r * 2, '#ff9b3659')
    halo(x, y + 1, r, '#ffc6439c')
    rect(x - r + 2, y, 2 * r - 4, 2, sun)
    rect(x - r + 5, y, 2 * r - 10, 2, '#fffdda')
  }
  function hoist(p: Pixels, x: number, y: number, level: number, color = '#943b36') {
    const { rect, patch, line } = p
    sheet(p, x - 12, y - 181, 24, 182, color)
    rect(x - 7, y - 177, 11, 177, '#1e2c3e')
    rect(x - 6, y - 174, 5, 174, '#566277')
    rect(x - 5, y - 172, 2, 172, '#9caeb2')
    for (let j = -170; j < 0; j += 9) rect(x + 6, y + j, 3, 3, ink)
    rect(x - 18, y - 4, 36, 7, ink)
    rect(x - 17, y - 4, 33, 3, '#536075')
    for (let j = -33; j < 0; j += 8) line(x - 12, y + j, x - 8, y + j - 4, '#f2b04e', 3)
    const h = y - 14 - level
    sheet(p, x - 15, h - 12, 30, 22, '#bd743c')
    rect(x - 20, h - 6, 40, 10, shadow)
    rect(x - 20, h - 6, 40, 6, '#717b82')
    patch(x - 12, y - 148, 22, 120, grime, 82)
  }
  function rack(p: Pixels, x: number, y: number, width: number, harbor: boolean) {
    const { rect, rand, patch, pick, ellipse, line } = p
    rect(x, y - 128, width, 129, ink)
    for (let i = 0; i < 3; i++) {
      const v = y - i * 42
      rect(x, v - 39, width, 34, '#1b2636')
      rect(x, v - 20, width, 16, '#313746')
      for (let j = 4; j < width - 16;) {
        const w = 10 + rand(18)
        if (i === 1 && w > 18) {
          ellipse(x + j + 9, v - 14, 10, 10, '#485061')
          ellipse(x + j + 9, v - 13, 9, 9, ink)
          ellipse(x + j + 9, v - 13, 6, 6, '#697180')
          ellipse(x + j + 9, v - 12, 5, 5, '#21293b')
          rect(x + j + 5, v - 22, 6, 1, steel)
          j += 22
        } else if (w > 16) {
          const h = 10 + rand(14)
          const c = harbor ? pick(['#2c4e59', '#745650', '#824c37']) : pick(['#77574b', '#936449', '#865944'])
          sheet(p, x + j, v - 4 - h, w, h, c, 1)
          rect(x + j + w * 0.4, v - 4 - h, 3, h, '#d9af7745')
          rect(x + j + 3, v - 10, 7, 4, '#ccb395')
          rect(x + j + 5, v - 9, 4, 1, '#665047')
          j += w + 2
        } else {
          const h = 14 + rand(13)
          sheet(p, x + j, v - 4 - h, 9, h, pick(['#345764', '#8f372e', '#ab7933', '#275061']), 1)
          rect(x + j + 1, v - 4 - h - 4, 4, 4, '#ba6642')
          rect(x + j + 1, v - 12, 7, 6, '#bba77a')
          j += 12
        }
      }
      rect(x, v - 4, width, 2, '#6a7882')
      rect(x, v - 2, width, 2, '#2a3344')
      patch(x, v - 5, width, 3, grime, width / 3)
    }
    for (let j = 0; j < width; j += 84) {
      rect(x + j, y - 130, 5, 130, '#35475c')
      rect(x + j, y - 130, 1, 130, '#77838a')
      for (let k = 8; k < 130; k += 8) rect(x + j + 2, y - k, 2, 3, ink)
    }
    line(x, y - 130, x + width, y - 130, '#8b7763')
  }
  function tyrePile(p: Pixels, x: number, y: number, n = 3) {
    const { rect, ellipse, rand, patch } = p
    ellipse(x, y, 38, 6, '#0c162bc4')
    for (let i = 0; i < n; i++) {
      const u = x + rand(6) - 3,
        v = y - i * 17
      ellipse(u, v - 3, 30, 5, ink)
      rect(u - 30, v - 17, 61, 14, ink)
      for (let j = 0; j < 3; j++) {
        rect(u - 29, v - 15 + j * 5, 57, 3, '#213047')
        rect(u - 20, v - 15 + j * 5, 9, 3, '#35445b')
        patch(u - 26, v - 15 + j * 5, 45, 2, grime, 10)
      }
      for (let j = -26; j <= 27; j += 5) p.line(u + j, v - 15, u + j + 3, v - 4, '#0c172b', 1, 3)
      ellipse(u, v - 17, 30, 5, '#455267')
      ellipse(u, v - 16, 28, 4, '#283449')
      ellipse(u, v - 17, 19, 3, ink)
      rect(u - 24, v - 20, 11, 1, '#77879b')
    }
  }
  function workshop(p: Shop, m: Workshop) {
    const { s, weather, harbor, road } = m
    const { w, h, rect, patch, line, rand, shape, fade, halo, ellipse } = p
    const floor = p.floor,
      day = minute(s) >= 426 && minute(s) < 1020
    const left = road ? 0 : Math.round(w * 0.08)
    const span = road ? w : Math.round(w * (harbor ? 0.62 : 0.52))
    const sky = Math.max(0, Math.min(floor - 0.59 * span, p.small ? Math.max(52, floor * 0.24) : floor))
    fade(0, 0, w, h, day ? '#24384b' : '#192737', '#413435')
    if (!road) {
      for (let x = 0; x < w; x += 13) {
        rect(x, 0, 3, floor, '#12203990')
        rect(x + 3, 0, 1, floor, '#8db5d937')
        rect(x + 5, 0, 4, floor, '#121c2b30')
      }
      rect(0, floor - 77, w, 77, harbor ? '#244759' : '#455660')
      rect(0, floor - 76, w, 3, harbor ? '#bd6538' : '#a77b55')
      for (let j = 0; j < 5; j++) {
        line(0, floor - 14 * j, w, floor - 14 * j, '#172a403f')
        for (let x = j % 2 ? 0 : 21; x < w; x += 42) line(x, floor - 14 * j, x, floor - 14 * j - 14, '#19293853')
      }
      patch(0, 0, w, floor, grime, (w * floor) / 68, 2, 4)
      for (let i = 0; i < 2; i++) {
        const v = floor - 143 - i * 11
        rect(0, v, w, 8, ink)
        rect(0, v + 1, w, 5, '#663734')
        rect(0, v + 2, w, 1, '#b66946')
        for (let x = 12; x < w; x += 83) sheet(p, x, v - 1, 5, 7, '#454f5f')
      }
    }
    rect(left - 7, sky - 4, span + 14, floor - sky + 4, ink)
    const frame = Math.max(span, Math.ceil((floor - sky) / 0.59))
    p.clip([left, sky, left + span, sky, left + span, floor, left, floor], () =>
      CampPixel.district(p, s, left + (span - frame) / 2, sky, frame, floor - sky, day)
    )
    if (!road) {
      const y = Math.max(22, sky + 7)
      for (let x = left; x <= left + span; x += Math.ceil(span / 6)) {
        rect(x, sky, 4, Math.max(0, floor - sky - 66), '#19293cd1')
        rect(x, sky, 1, Math.max(0, floor - sky - 66), '#9b9ca1be')
      }
      for (let i = 0; i < 3; i++) rect(left, y + i * 9, span, 8, '#2a3a4e')
      rect(left, y + 26, span, 4, ink)
      rect(left, y + 28, span, 1, '#9d9288')
      rect(left, floor - 68, span, 4, '#202f41')
      rect(left, floor - 69, span, 1, '#a3aeae')
      for (const x of [left - 8, left + span]) {
        sheet(p, x, sky - 4, 9, floor - sky, '#4b4d5a')
        for (let v = 0; v < 59; v += 12) line(x, floor - v, x + 7, floor - v - 8, '#d29643', 4)
      }
      if (harbor) {
        for (let j = 0; j < 7; j++) {
          const x = left + span - 28 + (j % 2),
            v = 42 + j * 7
          ellipse(x, v, 3, 6, '#0b1729')
          ellipse(x, v, 1, 4, '#5a646f')
        }
        p.path(
          [
            left + span - 27,
            89,
            left + span - 27,
            103,
            left + span - 34,
            109,
            left + span - 40,
            105,
            left + span - 40,
            100,
          ],
          '#302936',
          5
        )
      }
    }
    fade(0, floor, w, h - floor, road ? '#596c84' : '#686768', '#142339')
    for (let i = -8; i <= 8; i++) {
      const x = w * 0.4 + i * 64
      line(x, floor, x + i * 69, h, '#1a273a70')
      line(x + 1, floor, x + 1 + i * 69, h, '#d7c1a32b')
    }
    for (let i = 0; i < 7; i++) rect(0, floor + i * i * 8, w, 1, '#19202f49')
    for (let j = 0; j < 95; j++) {
      const x = rand(w),
        y = floor + rand(h - floor)
      ellipse(x, y, rand(30) + 2, rand(3) + 1, p.pick(['#19283c21', '#c79b7721', '#adcfff21']))
    }
    const end = left + span
    patch(0, floor, w, h - floor, grime, (w * (h - floor)) / 16, 5, 1)
    patch(left, floor, span, Math.min(90, h - floor), ['#9bc9ff33', '#c6dfff37', '#a9c9ea25'], span * 1.6, 12)
    shape([left, floor, end, floor, end + 37, h, 0, h], '#b9daff1c')
    rect(left, floor, span, 2, '#d9e4eeaf')
    for (let x = left; x < end; x += 3) rect(x, floor - 1, 4, rand(3) + 1, ice)
    if (road) return
    for (const x of [left - 30, end + 24]) line(x, floor, x + (x > w * 0.5 ? 106 : -106), h, '#df994a', 3, 17)
    rack(p, end + 14, floor, w - end, harbor)
    tyrePile(p, end + 48, floor + 14)
    if (w > 480) tyrePile(p, left - 17, floor + 22, 4)
    fade(0, 0, w, 82, '#0a1121c4', '#0e162500')
    for (let j = 0; j < w; j += 136) {
      shape([j - 4, 0, j + 4, 0, j + 68, 32, j + 124, 0, j + 136, 0, j + 68, 41], ink)
      line(j + 6, 1, j + 66, 32, '#435065')
      line(j + 70, 32, j + 123, 0, '#3a4553')
      wire(p, [j + 2, 24, j + 24, 38, j + 48, 44, j + 77, 47, j + 98, 44, j + 126, 33, j + 141, 24], 2)
    }
    for (const v of [4, 25]) {
      rect(0, v, w, 12, ink)
      rect(0, v + 2, w, 5, '#273348')
      rect(0, v + 8, w, 1, '#545663')
    }
    for (let j = 0; j < w; j += 136) {
      sheet(p, j, 23, 12, 14, '#304054')
      rect(j + 3, 26, 2, 2, '#0c1524')
      rect(j + 6, 33, 2, 2, '#ced3d4')
    }
    halo(w * 0.74, 94, 145, '#f5842c25')
    if (weather.precip) rect(left, 38, span, floor - 38, '#7596c334')
  }
  function tread(p: Pixels, x: number, y: number, r: number, angle = 0) {
    const { ellipse, line } = p
    ellipse(x, y + 1, r + 1, r + 1, '#0d1622')
    for (const [d, c] of [
      [1, '#344359'],
      [0.955, '#151f2e'],
      [0.9, '#212e40'],
      [0.83, '#111a27'],
      [0.79, '#293344'],
      [0.73, '#121e2e'],
      [0.68, '#607384'],
      [0.65, '#d0c7af'],
      [0.61, '#4a5361'],
      [0.56, '#202a35'],
    ] as const)
      ellipse(x, y, r * d, r * d, c)
    const radial = (a: number, r1: number, r2: number, c: string, b = 1) =>
      line(
        x + Math.cos(a) * r * r1,
        y + Math.sin(a) * r * r1,
        x + Math.cos(a) * r * r2,
        y + Math.sin(a) * r * r2,
        c,
        b
      )
    for (let j = 0; j < 84; j++) {
      const a = (j * Math.PI) / 42 + angle
      radial(a, 0.926, 1, j % 2 ? ink : '#445163', Math.max(1, (r / 42) | 0))
      if (j % 2 === 0) radial(a, 0.82, 0.88, '#374155', Math.max(1, (r / 44) | 0))
      if (j % 7 === 0) {
        radial(a, 0.24, 0.56, '#55616e', Math.max(2, (r * 0.11) | 0))
        radial(a + 0.05, 0.22, 0.55, '#a0a7a5', Math.max(1, (r * 0.064) | 0))
        radial(a + 0.08, 0.5, 0.55, ice, 1)
      }
    }
    ellipse(x, y, r * 0.32, r * 0.32, '#b3b5ae')
    ellipse(x, y, r * 0.28, r * 0.28, '#566273')
    ellipse(x, y, r * 0.16, r * 0.16, '#152437')
    ellipse(x, y, r * 0.12, r * 0.12, '#adb4b1')
    ellipse(x, y - 1, r * 0.07, r * 0.07, '#778691')
  }
  function glass(p: Pixels, pts: number[], x: number, y: number, w: number, h: number) {
    p.shape(pts, ink)
    p.clip(pts, () => {
      p.fade(x, y, w, h, '#112438', '#42607a')
      p.rect(x, y + h * 0.6, w, h * 0.4, '#273a4c')
      p.shape([x + 4, y + h - 4, x + 13, y + h - 21, x + 26, y + h - 21, x + 33, y + h, x + 4, y + h], shadow)
      p.rect(x + 13, y + h - 26, 12, 8, '#18273c')
      for (let i = 1; i <= 2; i++) {
        const j = x + w * 0.5 + i * 6
        p.shape([j, y, j + i * 5, y, j - 23 + i * 5, y + h, j - 23, y + h], '#afd9ef2b')
      }
      p.rect(x, y + 1, w, 2, '#58829e')
      p.rect(x, y + h - 2, w, 1, '#8da3ae')
    })
    p.path([...pts, pts[0], pts[1]], ink, 2)
  }
  function fleet(s: State) {
    const spec = deps.Motorpool.paintwork(s)
    if (!spec) return null
    return { ...spec, id: deps.Motorpool.current(s), name: deps.Garage.name(s), owner: true }
  }
  function freight(skin: number, own: Rig | null = null): Rig | null {
    if (skin === 16) return own
    if (![3, 4, 6, 9, 10].includes(skin)) return null
    const cold = skin === 10 || skin === 3
    const type = cold ? 'insulated' : skin === 6 ? 'thin' : 'long'
    const palette = color(skin)
    return {
      type,
      style: skin,
      cab: palette[2].slice(1),
      box: cold ? 'd2d9d6' : palette[3].slice(1),
      stripe: palette[0].slice(1),
      drive: 'petrol',
    }
  }
  function dims(rig: Rig | null) {
    const tall = rig?.type === 'long',
      cold = rig?.type === 'insulated'
    return {
      tall,
      cold,
      right: tall ? 330 : cold ? 308 : 285,
      height: tall ? 154 : cold ? 141 : 128,
      rear: tall ? 206 : cold ? 194 : 181,
    }
  }
  function truck(p: Pixels, x: number, y: number, k: number, rig: Rig, light: boolean) {
    const { placed, rect, line, patch, halo, ellipse, shape, path } = p
    const { right: r, height: h, tall, cold } = dims(rig)
    const cab = '#' + rig.cab,
      box = '#' + rig.box,
      band = '#' + rig.stripe
    const front = 55,
      rear = r - (tall ? 51 : 44),
      roof = -h
    placed(x + (334 - r) * k * 0.5, y, k, () => {
      rect(15, -45, r - 16, 21, ink)
      rect(30, -42, r - 40, 4, '#435161')
      rect(23, -35, r - 38, 2, '#576572')
      for (let j = 102; j < r - 32; j += 26) {
        rect(j, -43, 5, 20, '#313640')
        rect(j + 1, -43, 2, 20, '#656f74')
        rect(j + 1, -38, 2, 3, ink)
      }
      for (const a of [front, rear]) {
        if (tall && a === rear) tread(p, a - 6, -22, 22)
        rect(a + 21, -29, 6, 24, ink)
        rect(a + 23, -28, 3, 20, '#2c323e')
        ellipse(a, -25, 27, 27, ink)
        tread(p, a, -22, 22)
        ellipse(a, -22, 13, 13, '#87949e')
        ellipse(a, -22, 11, 11, '#475465')
        for (let j = 0; j < 8; j++) {
          const dx = Math.sin((j * Math.PI) / 4),
            dy = Math.cos((j * Math.PI) / 4)
          ellipse(a + 9 * dx, -22 + 9 * dy, 1.8, 1.8, ink)
          line(a + 6 * dx, -22 + 6 * dy, a + 7 * dx, -22 + 7 * dy, ice)
        }
        bolt(p, a, -22, 4, true)
      }
      sheet(p, 100, -39, tall ? 60 : 46, 22, '#596372', 1)
      rect(102, -35, tall ? 56 : 42, 3, '#8798a0')
      for (let i = 0; i < 2; i++) rect(107 + i * (tall ? 44 : 31), -38, 4, 21, '#263341')
      const end = rear - 33
      for (let j = -32; j < -15; j += 11) {
        rect(149, j, end - 149, 6, ink)
        rect(150, j + 1, end - 151, 3, '#bcbab0')
        rect(150, j + 3, end - 151, 1, '#69798a')
      }
      for (const i of [165, end - 8]) rect(i, -41, 4, 21, '#374353')
      if (rig.drive === 'electric') {
        sheet(p, 100, -40, end - 102, 16, '#425162')
        rect(102, -38, end - 107, 2, mint)
        for (let j = 108; j < end - 7; j += 7) rect(j, -34, 2, 8, shadow)
      }
      sheet(p, r - 13, -36, 11, 20, '#485668')
      sheet(p, r - 18, -18, 24, 5, '#a5b2b8', 1)
      rect(r - 14, -33, 16, 7, '#922532')
      rect(r - 13, -32, 13, 3, '#fa7b49')
      const outline = [
        9, -21, 6, -45, 8, -66, 17, -74, 31, -105, 39, -112, 90, -112, 97, -105, 98, -40, 92, -23, 82, -23, 77,
        -37, 69, -46, 53, -50, 40, -46, 30, -36, 26, -22,
      ]
      shape(outline, cab)
      path([...outline, 9, -21], ink, 3)
      p.clip(outline, () => {
        rect(9, -101, 11, 80, '#0a172944')
        rect(17, -71, 79, 3, '#f4ffdf7c')
        rect(15, -62, 83, 4, band)
        rect(14, -56, 85, 1, band)
        rect(6, -35, 93, 14, '#26364a59')
        rect(90, -104, 7, 90, '#18243642')
        patch(9, -58, 86, 38, grime, 161, 3)
        patch(72, -37, 19, 15, ['#4037316a', '#c1915c63', '#cc96554a'], 60, 3)
      })
      path([18, -73, 32, -105, 38, -111, 89, -111, 94, -107], '#fcf3c9d9', 2)
      path(
        [21, -71, 36, -104, 44, -106, 86, -106, 88, -101, 88, -39, 81, -35, 72, -46, 57, -52, 41, -49, 30, -40],
        '#262636ac'
      )
      glass(p, [24, -73, 37, -103, 43, -103, 32, -73], 24, -103, 21, 30)
      glass(p, [37, -73, 46, -103, 82, -103, 82, -73], 37, -104, 45, 30)
      rect(64, -101, 2, 28, '#17293b')
      rect(46, -102, 36, 2, '#b7d9e885')
      rect(69, -85, 9, 11, '#152232')
      line(45, -82, 51, -77, '#6a8594', 2)
      rect(24, -74, 66, 2, ink)
      rect(76, -68, 9, 4, '#293744')
      rect(77, -68, 7, 1, '#e8e5dc')
      rect(21, -70, 14, 2, ice)
      path([22, -92, 32, -91, 31, -75, 38, -69], ink, 3)
      sheet(p, 18, -91, 10, 18, '#1e2d40', 1)
      rect(19, -90, 3, 13, '#59748a')
      rect(21, -90, 4, 2, '#a4c4d6')
      rect(24, -76, 3, 7, '#404758')
      rect(6, -48, 19, 12, ink)
      rect(8, -47, 14, 7, light ? '#fff4b7' : '#bcc8c7')
      for (let j = 0; j < 4; j++) rect(9 + j * 3, -46, 1, 6, '#dbdcbe')
      rect(9, -39, 12, 3, gold)
      rect(8, -59, 9, 9, ink)
      for (let j = 0; j < 3; j++) rect(8, -58 + j * 3, 8, 1, '#727c88')
      sheet(p, 3, -32, 23, 11, '#57636e', 2)
      rect(5, -30, 19, 2, '#adb8bd')
      rect(4, -23, 17, 2, '#27313f')
      path([25, -22, 29, -37, 40, -47, 52, -51, 65, -49, 75, -43, 82, -33, 84, -23], '#31384a', 4)
      path([26, -24, 31, -38, 40, -46, 53, -50, 67, -47, 76, -40], '#bdc1b5')
      rect(84, -26, 12, 7, '#192435')
      rect(85, -26, 10, 2, ice)
      if (tall) {
        shape([42, -113, 57, -127, 78, -133, 96, -132, 96, -111], cab)
        path([43, -114, 59, -128, 79, -133, 97, -133], '#ffe8ba', 2)
        rect(64, -120, 31, 3, band)
        rect(74, -126, 19, 2, '#ffe6bf8f')
      } else {
        rect(46, -116, 38, 5, '#67717a')
        rect(48, -116, 34, 1, ice)
        rect(53, -121, 23, 5, band)
        rect(54, -121, 20, 2, sun)
      }
      for (let i = 0; i < 2; i++) {
        rect(98 + i * 3, -96, 2, 45, i ? steel : shadow)
        rect(98 + i * 3, -106, 2, 11, '#20283b')
      }
      const start = 105,
        width = r - start
      sheet(p, start, roof, width, h - 43, box, 3)
      const wall = h - 54
      rect(start + 5, roof + 5, width - 11, wall, box)
      rect(start + 6, roof + 6, width - 13, 6, '#faf8dd46')
      rect(start + 6, roof + 13, width - 12, 1, '#ffffff68')
      rect(start + 7, -73, width - 13, 21, '#1c293118')
      rect(start + 6, -56, width - 13, 5, '#1b273629')
      const stripe = rig.style % 4
      if (stripe === 0 || stripe === 2) {
        for (let i = 0; i < 4; i++) {
          const t = Math.ceil((width - 7) / 4),
            u = start + 4 + i * t
          rect(u, -73 - i * (stripe === 2 ? 4 : 0), t, 9, band)
          rect(u, -77 - i * (stripe === 2 ? 4 : 0), t, 2, band)
        }
      } else if (stripe === 1) {
        rect(start + 3, roof + 8, width - 6, 5, band)
        rect(start + 4, -68, 53, 6, band)
        rect(start + 66, -68, width - 75, 6, band)
      } else {
        for (const j of [start + 10, r - 21]) rect(j, roof + 7, 9, h - 67, band)
        rect(start + 8, -68, width - 14, 6, band)
      }
      for (let i = start + 31; i < r - 10; i += 30) {
        rect(i, roof + 6, 2, wall, '#52606927')
        rect(i + 2, roof + 7, 1, wall, '#eef4e744')
        for (let j = roof + 14; j < -52; j += 16) rect(i, j, 1, 1, '#28354b8f')
      }
      const mid = (r + start) / 2
      const emblemY = roof + (h - 71) * 0.43
      const sign = rig.owner
        ? ''
        : { 3: '鲜 花', 4: '剧 团', 6: '家 电', 9: '搬 家', 10: '冻 品' }[rig.style] || ''
      if (sign) {
        sheet(p, mid - 30, emblemY - 10, 60, 20, band, 1)
        p.label(mid, emblemY, sign, 13, white)
      } else deps.Motorpool.paintEmblem(p.ctx, rig, mid, emblemY, 2)
      const railColor = '#707c86'
      for (const j of [start, r - 6]) {
        rect(j, roof, 6, h - 45, railColor)
        rect(j + 1, roof, 2, h - 45, ice)
        rect(j + 4, roof, 1, h - 45, '#334256')
        for (let a = roof + 7; a < -45; a += 16) rect(j + 1, a, 2, 2, '#454957')
      }
      for (const j of [roof, -50]) {
        rect(start - 1, j, width + 2, 6, '#5a6472')
        rect(start, j, width, 2, '#bec8ca')
        rect(start + 1, j + 4, width - 2, 1, '#22303d')
        for (let a = start + 7; a < r; a += 25) rect(a, j + 1, 2, 2, '#3b4551')
      }
      for (let j = start + 8; j < r - 20; j += 33) {
        rect(j, -56, 16, 3, '#a04639')
        rect(j + 16, -56, 11, 3, '#eee7d0')
        rect(j + 8, -56, 5, 1, '#ffa97f')
      }
      for (const j of [roof + 20, -77]) {
        sheet(p, r - 10, j, 11, 7, '#929999', 1)
        rect(r - 6, j, 3, 6, '#415165')
      }
      for (const j of [roof + 4, -53]) {
        rect(r - 7, j, 8, 4, fire)
        rect(r - 6, j, 6, 2, '#ff763b')
      }
      patch(start + 2, roof + 5, width - 7, wall, ['#6b573628', '#8caebe1f', '#fffad649'], width * 0.94)
      patch(start + 6, -61, width - 11, 16, grime, width * 0.92, 2, 3)
      const rack = rig.style === 9 || rig.style === 1
      if (rack) {
        for (let j = start + 19; j < r - 16; j += 38) rect(j, roof - 9, 4, 10, '#495569')
        sheet(p, start + 17, roof - 10, width - 31, 4, '#80828a', 1)
        sheet(p, start + 26, roof - 19, 60, 10, '#834633', 1)
        rect(start + 33, roof - 19, 4, 10, '#d59c59')
        rect(start + 70, roof - 19, 4, 10, '#d59c59')
      }
      if (cold) {
        sheet(p, 86, roof + 4, 20, 34, '#c6d4d7', 1)
        for (let j = 0; j < 5; j++) rect(89, roof + 9 + j * 4, 14, 2, '#4a6975')
        wire(p, [89, roof + 39, 91, -94, 102, -80, 107, -80], 3)
        halo(90, roof + 34, 9, '#a6efff45')
      }
      if (light) {
        halo(12, -44, 32, '#ffd56078')
        halo(r, -31, 19, '#ff613539')
      }
    })
  }
  function car(p: View, x: number, y: number, k: number, skin: number, light = false) {
    const rig = freight(skin, p.m.own)
    if (rig) return truck(p, x, y, k, rig, light)
    const { placed, ellipse, rect, path, line, shape, patch, halo } = p
    placed(x, y, k, () => {
      const low = sedan(skin),
        bed = pickup(skin)
      const [a, b, c, d, e] = color(skin)
      const cut = low ? -86 : bed ? -108 : -119
      const roof = low
        ? [23, -57, 78, -63, 118, cut, 221, cut, 271, -60, 318, -55]
        : bed
          ? [18, -65, 62, -72, 92, cut, 193, cut, 198, -67, 326, -67]
          : [15, -68, 47, -76, 84, cut, 306, cut, 318, cut + 6, 325, -69]
      const body = [7, -25, 8, -48, ...roof, 328, -51, 330, -23, 321, -14, 18, -14, 7, -25]
      shape(body, c)
      path(body, ink, 3)
      rect(20, -24, 299, 12, '#151d28')
      rect(51, -18, 239, 4, '#384153')
      p.clip(body, () => {
        p.fade(5, cut + 3, 326, -cut - 24, '#e2e9c011', '#1623382b')
        rect(10, -58, 322, 26, c)
        rect(10, -56, 322, 3, d)
        rect(9, -52, 322, 1, e)
        rect(10, -49, 322, 2, '#fefdd449')
        rect(10, -38, 322, 6, b)
        rect(10, -36, 322, 4, '#162437cc')
        rect(16, -29, 313, 10, b)
        rect(14, -23, 311, 7, a)
        rect(18, -24, 305, 1, d)
        patch(14, -43, 306, 22, grime, 312, 3, 1)
        if (!low && !bed) {
          rect(162, cut + 7, 144, 50, b)
          rect(164, cut + 9, 140, 48, d)
          rect(164, cut + 9, 140, 46, c)
          for (let i = 0; i < 4; i++) {
            rect(179, cut + 14 + i * 9, 110, 2, b + '78')
            rect(181, cut + 16 + i * 9, 108, 1, d)
          }
          for (const j of [160, 308]) line(j, cut + 3, j, -23, a)
          if ([4, 8, 11, 13].includes(skin))
            for (let i = 0; i < 2; i++)
              glass(
                p,
                [170 + 67 * i, cut + 10, 229 + 67 * i, cut + 10, 229 + 67 * i, -66, 170 + 67 * i, -66],
                170 + 67 * i,
                cut + 10,
                61,
                43
              )
          else {
            rect(206, cut + 20, 60, 22, b)
            rect(207, cut + 21, 58, 19, a)
            p.label(
              236,
              cut + 30,
              ['', '晨食', '', '鲜花', '', '', '送装', '', '', '搬家', '冷运', '', '烤坊', '', '', '', '南泽'][
                skin
              ] || '货运',
              14,
              white
            )
          }
        }
        if (bed) {
          for (let j = 203; j <= 321; j += 14) {
            rect(j, -65, 4, 24, b)
            rect(j + 4, -65, 2, 22, d)
          }
          rect(199, -67, 131, 5, '#2e3949')
        }
        const l = low ? 111 : bed ? 106 : 87,
          r = low ? 166 : bed ? 182 : 149
        glass(p, [l - 23, -61, l + 5, cut + 5, r, cut + 5, r, -61], l - 22, cut + 5, r - l + 26, -cut - 65)
        if (low) glass(p, [r + 7, -61, r + 7, cut + 5, 219, cut + 5, 250, -61], r + 7, cut + 5, 77, 21)
        for (const j of [l - 24, r + 3, ...(low ? [242] : [])]) {
          line(j, -59, j, -24, a)
          line(j + 1, -57, j + 1, -24, d)
        }
        for (const j of [r - 17, ...(low ? [221] : [])]) {
          rect(j, -50, 15, 4, a)
          rect(j, -51, 14, 2, '#dfdbc8')
          rect(j + 2, -49, 13, 2, '#364556')
        }
        if (skin === 0) for (let i = 0; i < 21; i++) rect(97 + 6 * i, -44 + (i % 2) * 3, 6, 3, '#5c3e34')
      })
      path(roof, d, 2)
      path(
        roof.map((n, i) => n - (i % 2)),
        e
      )
      const mirror = low ? 95 : bed ? 86 : 66
      rect(mirror, -63, 15, 4, ink)
      shape([mirror - 5, -70, mirror + 8, -70, mirror + 10, -64, mirror + 4, -60, mirror - 6, -62], a)
      rect(mirror - 5, -70, 11, 6, b)
      rect(mirror - 4, -70, 10, 2, d)
      for (const xx of [61, 270]) {
        ellipse(xx, -20, 29, 29, a)
        ellipse(xx, -20, 27, 27, ink)
        rect(xx - 28, -19, 57, 8, '#101a29')
        tread(p, xx, -20, 22)
        line(xx - 22, -39, xx - 10, -47, d, 2)
        line(xx - 8, -48, xx + 10, -48, e)
        line(xx + 10, -47, xx + 21, -38, b, 2)
      }
      for (const xx of [6, 310]) {
        rect(xx, -30, 21, 12, ink)
        rect(xx, -29, 20, 5, '#56606a')
        rect(xx + 1, -29, 17, 2, '#b2bdbc')
      }
      rect(8, -47, 21, 10, ink)
      rect(10, -46, 18, 7, light ? '#fff8bc' : '#a1b6ba')
      for (let i = 0; i < 5; i++) rect(11 + i * 3, -45, 1, 6, '#e7e6b8ae')
      rect(10, -40, 6, 3, '#ff9e3d')
      rect(312, -56, 13, 20, '#692a32')
      rect(313, -55, 11, 9, '#e45332')
      rect(313, -52, 11, 2, '#ff8a45')
      rect(313, -44, 11, 4, '#f9d89f')
      if (skin === 0 || skin === 7) {
        sheet(p, 149, cut - 9, 29, 8, skin === 0 ? '#f7ddb0' : '#e07638', 1)
        rect(153, cut - 6, 21, 2, ink)
        halo(164, cut - 6, 21, '#ffa44348')
      }
      if (light) {
        halo(11, -44, 30, '#ffcc6c57')
        halo(320, -46, 18, '#ff59325c')
      }
    })
  }
  function freightRear(p: Pixels, x: number, y: number, k: number, rig: Rig, open: number, glow: boolean) {
    const { placed, ctx, rect, patch, path, label, halo } = p
    const { rear: h, tall, cold } = dims(rig)
    const roof = -h
    const cab = '#' + rig.cab,
      box = '#' + rig.box,
      band = '#' + rig.stripe
    const style = rig.style % 4
    placed(x, y, k, () => {
      for (const i of [-1, 1]) {
        const a = i * 77
        rect(a - 14, -39, 28, 39, ink)
        rect(a - 13, -20, 26, 18, '#1c2939')
        for (let j = -10; j <= 11; j += 5) rect(a + j, -18, 3, 16, '#0e1625')
        if (tall) rect(a - 3, -19, 5, 19, ink)
        const u = i * 109
        sheet(p, u - 8, -121, 16, 76, cab)
        rect(u - 6, -117, 12, 18, '#152435')
        rect(u - 5, -115, 11, 7, '#5b7991')
        rect(u - 7, -83, 14, 5, band)
        rect(u - 6, -70, 7, 15, '#20283e30')
        path([u, -100, u + 17 * i, -104, u + 17 * i, -130, u, -136], ink, 3)
        sheet(p, u + 16 * i - 8, -132, 16, 31, '#2f3c49', 1)
        rect(u + 16 * i - 6, -130, 12, 18, '#657c8c')
        rect(u + 16 * i - 5, -130, 10, 3, '#92a4b1')
        rect(u + 16 * i - 6, -110, 12, 6, '#46576b')
        rect(u + 16 * i - 6, -108, 12, 1, '#70849c')
      }
      sheet(p, -107, roof + 4, 214, h - 29, '#304459')
      rect(-104, roof + 6, 209, h - 43, '#111c2c')
      rect(-96, roof + 13, 192, h - 55, '#0b1929')
      for (let i = -88; i < 96; i += 11) rect(i, roof + 18, 4, h - 62, '#16283a')
      rect(-104, roof, 208, 11, steel)
      rect(-105, roof, 210, 3, ice)
      rect(-105, roof + 4, 210, 2, '#9facb4')
      rect(-104, roof + 9, 208, 1, '#a2b4bc')
      for (let a = -93; a < 96; a += 17) rect(a, roof + 4, 2, 2, ink)
      sheet(p, -21, roof + 4, 43, 6, '#932f29', 1)
      for (let a = -18; a < 20; a += 4) rect(a, roof + 5, 2, 3, glow ? sun : '#e65c3d')
      for (const i of [-1, 1]) {
        const pole = i * 100
        rect(pole - 5, roof + 10, 11, h - 45, '#536479')
        rect(pole - 5, roof + 11, 8, h - 50, '#9da7a5')
        rect(pole - 4, roof + 11, 2, h - 50, '#c9d9d6')
        for (let j = roof + 20; j < -47; j += 29) rect(pole - 2, j, 2, 3, '#323d52')
        rect(pole - 8, roof + 3, 17, 10, shadow)
        rect(pole - 7, roof + 4, 15, 8, '#a13135')
        rect(pole - 6, roof + 5, 13, 3, glow ? '#ffe375' : '#eb5943')
        ctx.save()
        if (i > 0 && open) {
          ctx.translate(92, 0)
          ctx.scale(1 - open / 90, 1)
          ctx.translate(-92, 0)
          rect(-4, roof + 14, 6, h - 55, '#192838')
          rect(-2, roof + 16, 3, h - 61, '#505c67')
        }
        const a = i < 0 ? -92 : 2
        sheet(p, a, roof + 13, 90, h - 52, '#71818a', 2)
        rect(a + 2, roof + 16, 86, h - 58, box)
        rect(a + 2, roof + 16, 86, 3, '#ffffff4d')
        rect(a + 3, -56, 83, 13, '#1a253525')
        const y = roof + 23
        if (cold) {
          for (let j = 0; j < 7; j++) {
            rect(a + 6 + 11 * j, y, 4, h - 92, '#2a415218')
            rect(a + 7 + 11 * j, y + 1, 1, h - 93, '#ffffff52')
          }
        } else {
          for (let j = 0; j < 3; j++) {
            rect(a + 6 + 26 * j, y + 6, 23, h - 105, '#3f484a38')
            rect(a + 7 + 26 * j, y + 8, 20, h - 109, box)
            rect(a + 27 + 26 * j, y + 7, 1, h - 107, '#ffffff7a')
          }
        }
        if (style === 1) rect(a + 2, roof + 19, 86, 6, band)
        if (style === 3) rect(a + (i < 0 ? 7 : 76), y - 1, 7, h - 74, band)
        const waist = style === 2 ? -92 : -77
        rect(a + 2, waist, 86, style === 0 || style === 2 ? 9 : 6, band)
        if (style === 0) rect(a + 2, -81, 86, 2, band)
        patch(a + 2, roof + 15, 84, h - 59, grime, 161, 2, 4)
        patch(a + 1, -58, 87, 15, ['#684c323d', '#23243044', '#ffe0ae4c'], 119, 3)
        for (let j = 0; j < 4; j++) rect(a + 5 + 20 * j, -49, 20, 4, j % 2 ? '#ab3832' : '#e7e5c9')
        for (let j = roof + 22; j < -44; j += 21) {
          rect(a + 4, j, 2, 2, '#34445872')
          rect(a + 83, j, 2, 2, '#34445872')
        }
        const rod = a + (i < 0 ? 64 : 30)
        rect(rod - 3, roof + 14, 9, h - 53, '#17243371')
        rect(rod - 3, roof + 13, 6, h - 52, '#435161')
        rect(rod - 2, roof + 13, 3, h - 52, '#c1cac7')
        rect(rod - 2, roof + 13, 1, h - 52, '#f1e5c6')
        for (const v of [roof + 18, -114, -61, -43]) {
          sheet(p, rod - 7, v - 3, 15, 6, '#828e95', 1)
          rect(rod - 2, v - 4, 4, 7, '#c2c6bf')
          rect(rod - 6, v, 2, 2, shadow)
          rect(rod + 4, v, 2, 2, shadow)
        }
        for (const v of [-135, -57]) {
          const u = i < 0 ? -89 : 83
          sheet(p, u - 8, v - 6, 24, 12, '#848e95', 1)
          rect(u - 5, v - 7, 6, 14, '#435167')
          rect(u - 4, v - 7, 2, 14, '#d6d1b7')
          rect(u + 4, v - 4, 9, 2, '#bfc3be')
          rect(u + 5, v, 2, 2, shadow)
          rect(u + 11, v, 2, 2, shadow)
        }
        ctx.restore()
        const lamp = pole - 7
        rect(lamp - 2, -90, 18, 32, ink)
        for (let j = 0; j < 3; j++) {
          rect(lamp, -89 + j * 10, 14, 9, ['#e26e2f', '#b12d31', '#cad1ca'][j])
          rect(lamp + 2, -89 + j * 10, 3, 8, '#fff3cd7d')
          for (let g = 2; g < 9; g += 3) rect(lamp + 1, -89 + j * 10 + g, 13, 1, '#4b253356')
        }
        if (glow) {
          halo(pole, -74, 31, '#ff42189f')
          rect(lamp + 1, -77, 12, 4, '#ffbd63')
        }
      }
      if (cold) {
        sheet(p, -56, roof + 30, 31, 22, '#334354')
        label(-40, roof + 41, '−18°', 10, mint)
      }
      sheet(p, -49, -94, 22, 8, shadow, 1)
      rect(-47, -93, 18, 2, ice)
      const offset = Math.round(open * 0.79)
      sheet(p, offset + 7, -90, 29, 10, shadow, 1)
      rect(offset + 8, -89, 25, 3, '#8b9da9')
      rect(offset + 10, -89, 16, 1, ice)
      rect(offset + 30, -90, 5, 9, '#75818a')
      rect(offset + 31, -87, 2, 2, ink)
      sheet(p, -80, -68, 42, 15, rig.drive === 'electric' ? '#286957' : '#203e68', 1)
      label(-59, -60, rig.owner ? (rig.id ? '北 ' + rig.id.slice(1) : '上南泽') : '厢 · ' + rig.style, 10, white)
      sheet(p, -109, -35, 218, 13, '#465262')
      rect(-107, -34, 213, 3, '#c2ccc4')
      for (let a = -102; a < 102; a += 7) rect(a, -30, 3, 4, shadow)
      for (const u of [-90, -48, 43, 85]) {
        rect(u - 2, -30, 10, 16, ink)
        rect(u, -30, 5, 14, '#84919c')
      }
      rect(-97, -20, 194, 8, ink)
      rect(-95, -19, 190, 5, '#8b96a3')
      for (let a = -91; a < 91; a += 24) rect(a, -18, 12, 3, '#a43f39')
      patch(-102, -31, 201, 12, grime, 151, 4)
    })
  }
  function passengerRear(p: Pixels, x: number, y: number, k: number, skin: number, glow: boolean) {
    const { placed, shape, ellipse, rect, patch, path, line, label, halo } = p
    const [a, b, c, d, e] = color(skin)
    const bed = pickup(skin)
    const high = bed ? -157 : -138
    placed(x, y, k, () => {
      for (const i of [-1, 1]) {
        const xx = i * 82
        rect(xx - 14, -52, 29, 52, ink)
        rect(xx - 12, -40, 25, 38, '#1e2c41')
        for (let j = -10; j < 12; j += 6) rect(xx + j, -22, 3, 19, '#101a2a')
        line(i * 90, -77, i * 113, -85, ink, 5)
        sheet(p, i * 115 - 10, -94, 20, 10, b, 2)
        rect(i * 115 - 9, -93, 18, 3, d)
      }
      path([-74, -16, -54, -31, 54, -31, 74, -16], '#1c2333', 7)
      rect(-74, -24, 149, 5, ink)
      if (bed) ellipse(0, -19, 13, 8, '#1e2a3e')
      const outline = bed
        ? [-100, -62, -88, -144, -73, high, 72, high, 88, -144, 100, -62]
        : [
            -108,
            -54,
            -102,
            -80,
            -83,
            -116,
            -74,
            -130,
            -57,
            high,
            58,
            high,
            74,
            -130,
            85,
            -116,
            102,
            -80,
            108,
            -54,
          ]
      shape(outline, c)
      path(outline, ink, 3)
      path([-83, high + 18, -70, high + 6, -55, high + 2, 56, high + 2, 71, high + 6, 82, high + 18], d, 3)
      const win = bed ? [-77, -105, -72, -143, 72, -143, 77, -105] : [-89, -90, -65, -127, 66, -127, 89, -90]
      glass(p, win, -90, high + 10, 180, 48)
      p.clip(win, () => {
        for (let j = 0; j < 7; j++) line(-90, high + 17 + j * 5, 90, high + 17 + j * 5, '#dba97530')
        for (const v of [-44, 44]) {
          sheet(p, v - 12, high + 31, 24, 11, '#192436')
          rect(v - 15, high + 43, 30, 10, '#152335')
        }
        if (bed) {
          rect(-32, -147, 3, 49, ink)
          rect(32, -147, 3, 49, ink)
        }
      })
      rect(-18, bed ? high + 6 : -95, 36, 4, '#74212b')
      rect(-16, bed ? high + 7 : -94, 32, 2, glow ? sun : '#c84b39')
      if (bed) {
        sheet(p, -104, -102, 209, 66, b, 2)
        rect(-98, -100, 197, 6, shadow)
        for (let j = -87; j < 90; j += 14) rect(j, -95, 8, 54, '#34293042')
        line(-107, -99, -90, -120, steel, 4)
        line(107, -99, 90, -120, steel, 4)
        line(-91, -121, 91, -121, '#92a3aa', 4)
      }
      const top = bed ? -93 : -84
      const boot = [
        -107,
        -34,
        -109,
        top + 13,
        -99,
        top + 4,
        -80,
        top,
        80,
        top,
        99,
        top + 4,
        109,
        top + 13,
        107,
        -34,
        90,
        -23,
        -90,
        -23,
      ]
      shape(boot, c)
      path([...boot, -107, -34], ink, 3)
      rect(-96, top + 4, 192, 4, d)
      rect(-94, top + 5, 188, 1, e)
      rect(-82, -44, 164, 10, b)
      for (const i of [-1, 1]) {
        const edge = bed ? 84 : 72
        path([i * (edge + 7), top + 1, i * edge, top + 12, i * edge, -38, i * (edge - 7), -34, 0, -34], a, 2)
        rect(i * edge - 1, top + 14, 2, 22, d)
        if (bed) {
          for (let j = 0; j < 6; j++) {
            rect(i * (31 + j * 8) - 3, -77, 5, 25, b)
            rect(i * (31 + j * 8) - 2, -76, 4, 24, d)
          }
          sheet(p, i * 96 - 9, -81, 19, 40, '#622431', 1)
          for (let j = 0; j < 3; j++) {
            rect(i * 96 - 7, -79 + j * 12, 15, 11, ['#c97337', '#be3033', '#f7d8af'][j])
            rect(i * 96 - 5, -77 + j * 12, 3, 9, '#ffdfa181')
          }
        } else {
          const v = i < 0 ? -105 : 55
          sheet(p, v - 1, -74, 52, 23, '#472137', 1)
          for (let j = 0; j < 3; j++) {
            const xx = i < 0 ? v + j * 16 : v + 34 - j * 16
            rect(xx, -72, 15, 18, ['#c25821', '#bb2d31', '#dfa78a'][j])
            for (let m = 0; m < 4; m++) rect(xx + 2 + m * 3, -71, 1, 15, '#ffb17d66')
            rect(xx, -70, 15, 2, '#ffd4a252')
            rect(xx, -58, 14, 2, '#53163256')
          }
        }
        if (glow) {
          halo(i * 92, -62, 29, '#ff502cde')
          rect(i * 92 - 7, -66, 13, 5, '#ffeabc')
        }
      }
      sheet(p, -17, top + 9, 34, 8, shadow, 1)
      rect(-14, top + 9, 28, 3, ice)
      if (!bed) {
        ellipse(0, -66, 7, 5, a)
        ellipse(0, -67, 6, 4, ice)
        rect(-4, -68, 9, 2, steel)
      }
      sheet(p, -31, -58, 62, 18, '#204375', 2)
      label(0, -49, bed ? '沿河 · 07' : '北岸 · 05', 11, white)
      sheet(p, -104, -36, 208, 14, a, 4)
      rect(-103, -36, 206, 3, d)
      for (const v of [-92, 68]) {
        rect(v, -31, 23, 5, '#752734')
        rect(v + 2, -30, 19, 2, '#d25939')
      }
      patch(-103, -46, 206, 21, grime, 165, 4)
      sheet(p, 46, -21, 19, 6, '#566174', 1)
      rect(47, -19, 17, 4, ink)
    })
  }
  function rear(p: View, x: number, y: number, k: number, skin: number, open = 0, glow = false) {
    const rig = freight(skin, p.m.own)
    if (rig) return freightRear(p, x, y, k, rig, open, glow)
    if (sedan(skin) || pickup(skin)) return passengerRear(p, x, y, k, skin, glow)
    const { placed, ellipse, rect, patch, line, path, halo } = p
    placed(x, y, k, () => {
      const [a, b, c, d, e] = color(skin)
      for (const i of [-1, 1]) {
        const xx = i * 81
        rect(xx - 13, -19, 26, 19, ink)
        rect(xx - 12, -25, 23, 23, '#1b293b')
        for (let j = 0; j < 4; j++) rect(xx - 10 + j * 6, -18, 3, 16, ink)
        rect(i * 98 - 21, -115, 41, 5, ink)
        sheet(p, i * 117 - 8, -129, 16, 30, '#273344')
        rect(i * 117 - 5, -126, 10, 24, '#64758b')
        rect(i * 117 - 5, -109, 10, 4, '#46556c')
      }
      sheet(p, -105, -175, 210, 155, a)
      rect(-103, -178, 206, 144, c)
      rect(-99, -180, 197, 4, d)
      rect(-92, -181, 183, 2, e)
      rect(-95, -170, 190, 140, ink)
      rect(-92, -166, 184, 132, '#152638')
      for (let j = -80; j <= 80; j += 16) rect(j, -162, 3, 119, '#304358')
      for (const i of [-1, 1]) {
        const xx = i < 0 ? -91 : 2 + open
        sheet(p, xx, -168, 89, 135, b)
        rect(xx + 1, -163, 86, 126, c)
        rect(xx + 2, -161, 83, 92, d)
        rect(xx + 3, -160, 80, 90, c)
        rect(xx + 2, -72, 84, 3, b)
        rect(xx + 2, -67, 84, 1, e)
        rect(xx + 3, -50, 82, 11, b)
        rect(xx + 3, -49, 82, 2, d)
        patch(xx + 2, -83, 83, 43, grime, 114, 4)
        glass(p, [xx + 8, -156, xx + 80, -156, xx + 80, -101, xx + 8, -101], xx + 8, -156, 72, 55)
        line(xx + 18, -109, xx + 61, -104, '#142133', 2)
        line(xx + 61, -104, xx + 62, -95, ink, 2)
        for (const v of [-135, -57]) {
          const u = i < 0 ? -91 : 83 + open
          sheet(p, u - 3, v - 5, 15, 10, '#687986', 1)
          rect(u, v - 6, 4, 11, '#394554')
          rect(u + 1, v - 6, 1, 11, '#bbc9d1')
          rect(u + 7, v - 2, 2, 2, ink)
        }
        const u = i * 99 - 6
        rect(u - 1, -88, 14, 47, ink)
        for (let j = 0; j < 4; j++) {
          rect(u, -87 + j * 11, 12, 10, ['#d6572d', '#a9272e', '#eecc97', '#ae3434'][j])
          rect(u + 1, -87 + j * 11, 2, 9, '#ffffff60')
          for (let g = 1; g < 8; g += 3) rect(u + 1, -87 + j * 11 + g, 9, 1, '#4b25333b')
        }
        if (glow) {
          halo(u + 6, -73, 30, '#f939218e')
          rect(u + 2, -74, 8, 4, '#ffefba')
        }
      }
      sheet(p, open + 7, -90, 27, 9, shadow, 1)
      rect(open + 9, -89, 22, 3, '#75818a')
      sheet(p, -58, -65, 42, 15, '#22416c', 1)
      p.label(-37, -57, '客 · ' + skin, 10, white)
      rect(-108, -32, 216, 20, ink)
      rect(-106, -31, 212, 11, '#3c4756')
      rect(-105, -31, 210, 3, '#798793')
      patch(-102, -31, 201, 12, grime, 112, 6)
      for (const v of [-98, 80]) rect(v, -26, 17, 4, '#b94335')
      path([-13, -172, -13, -175, 13, -175, 13, -172], '#ff7745', 3)
      for (const i of [-1, 1]) ellipse(i * 88, -171, 4, 2, sun)
    })
  }
  function worktop(p: Pixels, y: number, wood = false) {
    const { w, h, rect, patch, fade, line, rand } = p
    rect(0, y - 3, w, 4, ink)
    rect(0, y - 1, w, 1, '#bc9771')
    fade(0, y, w, h - y, wood ? '#ad704a' : '#475969', wood ? '#533537' : '#17273d')
    for (let i = 0; i < w; i += 41) {
      line(i, y, i + (i - w * 0.5) * 0.4, h, wood ? '#814b3930' : '#bac6d010')
    }
    for (let i = 0; i < h - y; i += 36) {
      rect(0, y + i, w, 2, wood ? '#502d2b' : '#18273c')
      rect(0, y + i + 2, w, 1, wood ? '#d59b67' : '#93aac2')
      for (let j = 0; j < 15; j++) rect(rand(w), y + i + rand(33), rand(72), 1, '#ebbe813a')
      for (const x of [9, w - 9]) bolt(p, x, y + i + 8, 3)
    }
    patch(0, y, w, h - y, grime, (w * (h - y)) / 31, wood ? 8 : 4)
    patch(0, y, w, 4, bright, w / 3, 5)
  }
  function keys(p: Pixels, x: number, y: number, k = 1) {
    const { placed, rect, ellipse } = p
    placed(x, y, k, () => {
      ellipse(1, 5, 27, 9, '#05102367')
      ellipse(-9, -4, 9, 9, ink)
      ellipse(-9, -5, 9, 9, '#e9ce99')
      ellipse(-9, -5, 7, 7, '#584230')
      ellipse(-9, -5, 6, 6, '#907050')
      rect(-1, -2, 29, 7, '#6d675f')
      rect(3, -3, 26, 4, '#eee2bf')
      rect(3, 0, 21, 2, '#a5a9a4')
      for (let i = 0; i < 3; i++) rect(13 + i * 5, 2, 3, 4, '#d7d1ae')
      sheet(p, -8, -7, 17, 15, '#242c3d', 1)
      rect(-5, -5, 11, 1, '#65788a')
      rect(-2, -2, 5, 6, '#bf6444')
      p.line(-15, -3, -20, 5, ink, 2)
      sheet(p, -29, 3, 17, 12, '#bf432e', 1)
      rect(-28, 7, 13, 2, '#e8bf84')
    })
  }
  function slip(p: Pixels, x: number, y: number, w: number, h: number, used = false) {
    const { rect, patch, line } = p
    rect(x + 3, y + 4, w + 1, h + 2, '#1d132475')
    rect(x, y, w, h, used ? '#aca496' : '#f2d7a0')
    rect(x, y, w, 2, '#fff2cc')
    rect(x + 2, y + 4, 1, h - 7, '#c0543671')
    patch(x, y, w, h, ['#5d45221a', '#fffffb22'], (w * h) / 52)
    for (let j = 16; j < h - 3; j += 14) rect(x, y + j, w, 1, '#302c531d')
    for (let j = 0; j < w; j += 5) rect(x + j, y + h - 1, 3, 2, '#d4b987')
    rect(x + w / 2 - 8, y - 2, 16, 6, '#3f3739')
    rect(x + w / 2 - 7, y - 3, 14, 3, '#718596')
    line(x + w / 2 - 4, y - 3, x + w / 2 - 5, y - 8, '#d8d8bd')
    line(x + w / 2 + 4, y - 3, x + w / 2 + 5, y - 8, '#d8d8bd')
    line(x + w / 2 - 5, y - 8, x + w / 2 + 5, y - 8, '#d8d8bd')
  }
  function tool(p: Pixels, x: number, y: number, id: string, k = 1, angle = 0) {
    const { ctx, rect, line, path, shape, ellipse, halo, placed } = p
    placed(x, y, k, () => {
      ctx.rotate(angle)
      ellipse(0, 6, 23, 5, '#0c122662')
      const bar = (x1: number, y1: number, x2: number, y2: number, c: string, w: number) => {
        line(x1, y1 + 2, x2, y2 + 2, '#101729', w + 1)
        line(x1, y1, x2, y2, c, w)
        line(x1, y1 - 1, x2, y2 - 1, '#ffffff60', 1)
      }
      if (id === 'hand') {
        for (let i = 0; i < 4; i++) bar(-10, -7 + 5 * i, 11 - Math.abs(i - 1) * 3, -7 + 5 * i, '#dbbd87', 5)
        bar(-9, 6, 1, 14, '#d1a571', 6)
        rect(-16, -10, 7, 22, '#8c3932')
        rect(-13, -9, 1, 18, '#d36f47')
      } else if (id === 'torch') {
        bar(-17, 0, 8, 0, '#bb5731', 11)
        for (let j = -17; j < 0; j += 4) rect(j, -5, 2, 10, '#582735')
        shape([4, -6, 13, -11, 20, -11, 20, 11, 13, 11, 4, 6], '#1a2533')
        rect(13, -9, 5, 5, '#506277')
        rect(19, -9, 2, 18, white)
        halo(21, 0, 15, '#ffe3878c')
        rect(0, -6, 5, 3, '#202838')
      } else if (id === 'rag' || id === 'paper') {
        const c = id === 'rag' ? '#b5523e' : '#faeacc'
        shape([-17, -10, 13, -10, 17, -5, 21, 9, 17, 11, -14, 8, -19, 7], c)
        path([-16, -8, -10, -5, 10, -4, 19, 7], '#65262362', 2)
        for (let j = -13; j < 12; j += 3) rect(j, 4, 1, 4, id === 'rag' ? '#dd7b54' : '#5a8ab3')
      } else if (id === 'stripe') {
        bar(-20, 0, 20, 0, '#243348', 13)
        for (let i = -4; i < 5; i++) rect(i * 4, -5, 2, 10, white)
        halo(0, 0, 23, '#f7ee9663')
      } else if (id === 'vibe' || id === 'meter') {
        wire(p, [-5, 6, -1, 12, 13, 14, 17, 8, 19, -8], 2, '#bc462f')
        sheet(p, -16, -14, 25, 28, '#dfa23c', 1)
        sheet(p, -13, -12, 19, 22, '#2b3746', 1)
        rect(-12, -10, 17, 8, '#b0d0b7')
        line(-7, -5, 1, -5, '#394e48')
        ellipse(-4, 4, 5, 5, steel)
        rect(-5, 0, 3, 8, ink)
        bar(18, -4, 18, -10, '#d64129', 4)
        line(18, -11, 18, -16, ice)
      } else if (['pliers', 'clip', 'pluck', 'crimp'].includes(id)) {
        for (const i of [-1, 1]) {
          bar(-20, i * 8, -4, i * 3, id === 'clip' ? '#e1862b' : id === 'pliers' ? '#c13e30' : '#237f81', 5)
          bar(-4, i * 3, 9, -i * 3, '#a7b4b9', 4)
          bar(8, -i * 3, 19, id === 'pluck' ? 0 : -i * 3, '#8499a7', 4)
        }
        bolt(p, 3, 0, 2)
      } else if (['sucker', 'buff'].includes(id)) {
        ellipse(8, 6, 16, 6, '#172132')
        ellipse(8, 4, 16, 6, id === 'buff' ? white : '#738090')
        ellipse(8, 2, 12, 5, '#233044')
        rect(3, -5, 11, 8, '#5c6971')
        bar(-16, -6, 11, -6, id === 'buff' ? '#2d7986' : '#d45f34', 7)
        rect(-13, -3, 6, 3, ink)
      } else if (id === 'blade' || id === 'driver') {
        bar(-4, 0, 18, 0, '#99a7ac', 3)
        bar(-18, 0, -5, 0, id === 'blade' ? '#309b9e' : '#bf492e', 9)
        if (id === 'blade') rect(13, -4, 9, 8, steel)
        else rect(18, -2, 4, 4, ice)
      } else {
        bar(-18, 0, 13, 0, '#a3b2be', 6)
        if (id === 'spanner') {
          for (const i of [-1, 1]) {
            ellipse(17 * i, 0, 8, 8, '#b9c5c9')
            rect(i === 1 ? 16 : -27, -4, 11, 8, '#263444')
            line(15 * i, -6, 21 * i, -6, ice)
          }
        } else {
          bar(-21, 0, -7, 0, id === 'torque' ? '#b5412c' : '#203743', 8)
          for (let j = -18; j < -8; j += 4) rect(j, -4, 1, 8, '#131e34')
          bolt(p, 14, 0, 6)
          rect(10, 4, 9, 7, '#a7b7bf')
          rect(11, 5, 3, 5, '#d4e3e3')
        }
      }
    })
  }
  function arm(p: Pixels, x: number, y: number, side: number, kind: string, k = 1) {
    const { ctx, placed, shape, path, patch, rect, line } = p
    placed(x, y, k, () => {
      if (side === 1) ctx.scale(-1, 1)
      shape([-264, 58, -147, 25, -81, 15, -46, -3, -27, -2, -15, 20, -43, 44, -74, 79, -147, 122, -264, 165], ink)
      shape(
        [-264, 61, -147, 27, -81, 17, -46, -1, -27, 0, -17, 20, -43, 42, -74, 77, -147, 119, -264, 162],
        '#2e475e'
      )
      shape([-264, 101, -147, 80, -59, 28, -89, 57, -42, 34, -71, 78, -147, 119, -264, 162], '#19293d')
      path([-264, 67, -147, 33, -83, 19, -48, 2, -38, 1], '#6d8591', 3)
      path([-177, 52, -150, 37, -132, 49, -142, 39, -120, 51], '#1c3046', 3)
      path([-98, 28, -65, 19, -72, 32, -53, 20, -48, 27], '#182c40', 4)
      for (let j = 0; j < 2; j++) line(-92 + j * 7, 21, -70 + j * 6, 74, '#c8753e', 4)
      patch(-129, 33, 72, 30, grime, 110)
      shape([-52, 2, -34, -10, -9, -7, 9, 15, -26, 31, -39, 32], '#9a633c')
      shape([-52, 1, -34, -11, -9, -8, -2, 7, -27, 25, -39, 29], '#cc9c62')
      patch(-37, -4, 23, 21, grime, 24)
      line(-46, -2, -31, 26, '#734332', 2)
      line(-49, 1, -36, 29, '#f1bc75', 2)
      tool(p, 2, -4, kind, 1.4, -0.53)
      for (let j = 0; j < 4; j++) {
        const a = -16 + j * 6,
          v = 7 - j * 4
        line(a, v, a + 6, v + 9, '#4c3433', 6)
        line(a, v, a + 6, v + 8, '#b97f4f', 5)
        line(a, v - 1, a + 5, v + 5, '#e9b471', 2)
      }
      line(-24, -7, -13, -14, '#654335', 10)
      line(-24, -8, -12, -15, '#e1ad69', 8)
      rect(-16, -18, 5, 1, '#f6d493')
    })
  }
  return Object.freeze({
    ink,
    shadow,
    steel,
    ice,
    sun,
    gold,
    fire,
    mint,
    white,
    grime,
    bright,
    color,
    fleet,
    freight,
    dims,
    sedan,
    pickup,
    sheet,
    hex,
    bolt,
    tag,
    wire,
    lamp,
    hoist,
    rack,
    tyrePile,
    workshop,
    tread,
    car,
    rear,
    worktop,
    keys,
    slip,
    tool,
    arm,
  })
}
export type WorkshopArtApi = ReturnType<typeof createWorkshopArt>

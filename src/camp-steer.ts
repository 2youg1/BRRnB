import { CampPixel, type Pixels } from './camp-pixel.ts'
import type { CampApi } from './camp'
import type { CampArtApi, Parked as State } from './camp-art'
import { guideRails } from './parking.ts'
import type { Paint } from './vehicle'
type Track = ReturnType<CampApi['track']>
type Dependencies = {
  Camp: CampApi
  CampArt: CampArtApi
  W: { daylight(s: State): boolean }
  Motorpool: { paintwork(s: State): Paint | null }
}
const ink = '#080f1f',
  ice = '#ddeffe',
  shade = '#152540',
  amber = '#ffb656',
  warm = '#ffefaa',
  soft = '#6585aa',
  mint = '#9befe3'
const center = 384
const scale = (q: Track) => 324 / q.rearLine
const xPos = (x: number, q: Track) => center + x * scale(q)
const yPos = (y: number, q: Track) => 44 + y * scale(q)
function lamp(p: Pixels, x: number, y: number) {
  const { rect, halo, line, ellipse } = p
  ellipse(x + 5, y + 8, 9, 5, '#081326aa')
  rect(x - 5, y - 6, 11, 12, ink)
  rect(x - 3, y - 4, 7, 8, soft)
  line(x, y, x - 14, y - 21, ink, 5)
  line(x, y, x - 14, y - 21, '#8f9ca7', 2)
  halo(x - 11, y - 20, 84, '#ffb54c40')
  halo(x - 11, y - 20, 41, '#ffbb503d')
  rect(x - 20, y - 24, 16, 8, ink)
  rect(x - 19, y - 22, 14, 6, '#d69442')
  rect(x - 18, y - 20, 12, 4, warm)
  halo(x - 11, y - 17, 22, '#ffa34593')
  rect(x - 17, y - 18, 10, 2, '#fffcdb')
}
export function createCampSteer(deps: Dependencies) {
  function street(p: Pixels, s: State, q: Track) {
    const { rand, rect, line, ellipse, fade, patch, pick } = p
    const roadside = deps.Camp.curb(s.campShift.kind)
    const k = scale(q),
      span = q.slot.width * k,
      lip = yPos(q.lip, q)
    fade(0, 0, 768, 432, deps.W.daylight(s) ? '#6f8592' : '#354464', deps.W.daylight(s) ? '#58627a' : '#182844')
    for (let i = 0; i < 560; i++)
      ellipse(rand(768), rand(432), 1 + rand(26), 1 + rand(8), pick(['#0c132217', '#9cbee910', '#070d150d']))
    patch(0, 0, 768, 432, ['#91a6b629', '#a6c2e222', '#0a1f3266', '#26304a44'], 14200, 3, 2)
    for (let y = 74; y <= 112; y += 36) {
      line(0, y, 767, y - 6, '#161b31a1', 7)
      line(0, y - 4, 767, y - 10, '#abaca423', 2)
      for (let i = 0; i < 177; i++)
        line(i * 5, y - 2 - (i % 80) * 0.035, i * 5 + 2, y + 2 - (i % 80) * 0.035, '#121d35a9', 2)
    }
    for (let i = 0; i < 15; i++) {
      const x = rand(760)
      rect(x, 0, 32, 38, '#354362')
      rect(x, 0, 20, 35, '#768594')
      rect(x, 0, 11, 29, '#a6bfdf')
    }
    for (const y of [38, 382]) {
      rect(0, y, 768, 10, shade)
      rect(0, y - 2, 768, 4, soft)
      for (let x = 0; x < 768; x += 22) {
        rect(x, y, 21, 3, '#96a8bb')
        if (rand(3)) rect(x, y + 4, 21, 3, '#d48a48')
        ellipse(
          x + rand(8),
          y + (y === 38 ? -3 : 17),
          8 + rand(16),
          5 + rand(12),
          pick([soft, '#7996bf', '#506a92'])
        )
        ellipse(x + rand(8), y + (y === 38 ? -9 : 24), 12 + rand(16), 5 + rand(12), '#adc3dd')
      }
    }
    for (let i = -5; i <= 5; i++) {
      const x = center + span * i
      const rail = x - span / 2
      if (!roadside) {
        rect(rail, lip, 3, 377 - lip, shade)
        rect(rail + 1, lip, 2, 377 - lip, i === 0 || i === 1 ? '#f9e7b9' : '#929eaa')
        for (let j = 0; j < 27; j++) rect(rail + rand(3), lip + rand(371 - lip), rand(3), rand(5), '#354764b6')
        rect(x - span * 0.33, 367, span * 0.66, 8, '#0f172e')
        rect(x - span * 0.33, 366, span * 0.66, 3, '#576176')
        for (let j = -2; j <= 2; j++) rect(x + span * 0.13 * j, 366, Math.floor(span * 0.07), 5, '#eba54f')
        rect(rail - 3, lip, 9, 7, '#050e22ad')
        rect(rail - 2, lip - 1, 6, 5, amber)
        rect(rail - 1, lip - 2, 4, 4, '#b5c2cd')
        rect(x - span * 0.12, lip + 4, span * 0.24, 1, '#b5bac1')
      } else if (i === 0 || i === 1) {
        for (let y = lip + rand(10); y < 376; y += 9 + rand(16))
          ellipse(rail + rand(5) - 2, y, 4 + rand(4), 3 + rand(4), pick(['#9eafbf', '#627b98', '#758da9']))
      }
      if (i !== 0) {
        if (Math.abs(i) < 4) {
          const colors = ['#61748a', '#6c4244', '#414a66', '#98a7ab', '#2d4867', '#6c764b']
          const bus = i === 1 && q.slot.type === 'bus' && !deps.Camp.layout(s).gone
          const width = Math.round((bus && !roadside ? 224 : 181) * k)
          const height = Math.round((bus && !roadside ? 600 : 416) * k)
          parked(
            p,
            Math.round(x - width / 2),
            356 - height,
            width,
            height,
            bus ? (roadside ? '#a99b83' : '#d29643') : pick(colors),
            bus && !roadside
          )
        }
      }
    }
    if (q.line)
      line(
        center - span,
        yPos(q.line, q),
        center + span,
        yPos(q.line, q),
        roadside ? '#172638' : '#76d4e6bd',
        2,
        roadside ? 0 : 7
      )
    if (q.slot.type === 'wall') {
      rect(center + span / 2 + 3, lip + 12, 12, 371 - lip, ink)
      for (let j = lip; j < 373; j += 9) rect(center + span / 2 + 5, j, 8, 8, '#955651')
    }
    if (q.slot.type === 'beam') {
      for (const d of [-1, 1])
        for (let y = lip; y < 370; y += 14)
          rect(center + d * (span / 2 + 1) - 2, y, 5, 5, roadside ? '#564749' : amber)
    }
    if (!roadside)
      for (let i = 0; i < 18; i++) {
        const x = rand(748)
        rect(x, 385, 3, 34, '#0d1831')
        rect(x, 399, 4, 16, soft)
      }
    rect(0, 390, 768, 4, '#0c182d')
    rect(0, 389, 768, 2, ice)
    for (const x of [198, 559]) lamp(p, x, 385)
    lamp(p, 511, 52)
    if (!roadside) {
      for (const x of [256, 279, 301]) deps.CampArt.post(p, x, 55, 0.7)
      p.label(384, 347, '0' + (q.slot.id + 1), 31, '#ffebc793')
    }
    fade(0, 0, 210, 432, '#050f23a6', '#0e273100', false)
    fade(558, 0, 210, 432, '#0b193000', '#070e22ab', false)
    fade(0, 386, 768, 46, '#0a142400', '#060d1bcc')
  }
  function parked(p: Pixels, x: number, y: number, w: number, h: number, color: string, bus = false) {
    const { rect, patch, shape, line } = p
    rect(x + 1, y + 5, w + 7, h + 2, '#0610218c')
    rect(x - 1, y + 2, w + 2, h - 4, ink)
    rect(x + 2, y - 1, w - 4, h + 2, ink)
    rect(x + 1, y + 1, w - 2, h - 2, color)
    rect(x + 4, y + 1, w - 8, 1, '#b7c5d8')
    rect(x + 2, y + h - 3, w - 4, 2, '#0a152c')
    for (const i of [x + 2, x + w - 8]) {
      rect(i, y + 2, 6, 3, '#b0b698')
      rect(i, y + h - 5, 6, 3, '#983e30')
    }
    const z = bus ? 6 : 12
    shape([x + 3, y + z, x + w - 3, y + z, x + w - 5, y + z + 16, x + 5, y + z + 16], shade)
    line(x + 4, y + z, x + w - 3, y + z, ink, 2)
    for (let i = 0; i < 3; i++) line(x + 6 + i * 3, y + z + 11, x + 15 + i * 3, y + z + 2, '#6494b342', 2)
    for (const side of [x + 2, x + w - 5]) {
      rect(side, y + z + 6, 3, h - z - 16, '#0b1728')
      for (let j = y + z + 17; j < y + h - 4; j += 14) rect(side, j, 3, 2, color)
    }
    rect(x + 6, y + z + 16, w - 12, h - z - 23, '#b2c4cf')
    patch(x + 5, y + z + 16, w - 10, h - z - 21, ['#e6f0ff', '#8ea1ba', '#d7e7ef', '#a3b5c5'], (w * h) / 15, 4, 2)
    for (let i = 0; i < 4; i++) rect(x + 9 + (i * (w - 17)) / 4, y + z + 21, 1, h - z - 32, '#46598166')
    if (bus) {
      rect(x + w / 2 - 12, y + 48, 24, 44, '#d6dedc')
      for (let i = 0; i < 6; i++) rect(x + w / 2 - 9, y + 56 + 4 * i, 18, 2, '#587795')
    }
  }
  function van(p: Pixels, q: Track, c: State['campShift'], pose: Track['car'], paint: Paint) {
    const { rect, ellipse, line, shape, halo, patch } = p
    const k = scale(q),
      x = xPos(pose.x, q),
      y = yPos(pose.y, q)
    const w = Math.round((q.width * k) / 2),
      f = Math.round(q.front * k),
      r = Math.round(q.rear * k)
    p.ctx.save()
    p.ctx.translate(Math.round(x), Math.round(y))
    p.ctx.rotate(-pose.a)
    for (const d of [-1, 1]) {
      shape([d * (w - 11), -f, d * (w - 4), -f, d * (w + 31), -f - 80, d * (w - 38), -f - 80], '#ffeb9821')
      halo(d * (w - 6), -f - 6, 44, '#ffe9ac46')
      halo(d * (w - 7), r + 6, 24, '#fc593a68')
    }
    rect(-w - 1, -f + 4, w * 2 + 5, f + r, '#020916aa')
    for (const d of [-1, 1]) {
      rect(d * w - 3, -7, 5, 14, ink)
      p.ctx.save()
      p.ctx.translate(d * w, -Math.round(q.rear * k * 2.5))
      p.ctx.rotate(-c.steer * 0.21)
      rect(-2, -7, 5, 14, ink)
      rect(-1, -6, 1, 12, '#667888')
      p.ctx.restore()
    }
    rect(-w, -f + 2, w * 2, f + r - 6, ink)
    rect(-w + 3, -f, w * 2 - 6, f + r, ink)
    rect(-w + 1, -f + 3, w * 2 - 2, f + r - 6, '#' + paint.stripe)
    rect(-w + 3, -f + 1, w * 2 - 6, 13, '#' + paint.cab)
    rect(-w + 4, -f + 2, w * 2 - 8, 2, '#ddedd8')
    shape([-w + 6, -f + 13, w - 6, -f + 13, w - 2, -f + 32, -w + 2, -f + 32], ink)
    rect(-w + 6, -f + 15, w * 2 - 12, 14, '#1c3850')
    shape([-w + 5, -f + 20, -w + 12, -f + 14, -1, -f + 14, -14, -f + 29, -w + 5, -f + 29], '#3c5768')
    for (const d of [-1, 1]) {
      rect(d * w - 4, -f + 25, 8, 5, ink)
      rect(d * w - 3, -f + 24, 6, 3, '#' + paint.cab)
      rect(d * (w - 4) - 1, -f + 31, 3, f + r - 38, shade)
      rect(d * (w - 7) - 4, -f + 1, 8, 3, warm)
      rect(d * (w - 7) - 4, r - 5, 8, 3, '#ff7751')
      rect(d * (w - 7) - 4, r - 3, 8, 1, '#ffedb3')
      halo(d * (w - 7), -f + 1, 13, '#ffec8273')
    }
    rect(-w + 5, -f + 31, w * 2 - 10, f + r - 39, '#' + paint.box)
    patch(-w + 6, -f + 32, w * 2 - 12, f + r - 41, ['#cae6d237', '#d4efe44a', '#46576d1c'], 80, 2)
    for (let z = -w + 8; z < w - 7; z += 6) {
      line(z, -f + 35, z, r - 13, '#15203363')
      line(z + 1, -f + 36, z + 1, r - 14, '#fffce074')
    }
    if (paint.type === 'insulated') {
      rect(-13, -f + 40, 26, 18, ink)
      rect(-12, -f + 41, 24, 15, '#c2cad5')
      for (let j = 0; j < 4; j++) rect(-10, -f + 43 + j * 3, 20, 2, shade)
    }
    rect(-w + 5, r - 8, w * 2 - 10, 2, '#d2e6cf')
    rect(-6, r - 3, 12, 2, '#efa55f')
    ellipse(0, 0, 1, 1, '#97b7ad')
    p.ctx.restore()
  }
  function guides(p: Pixels, q: Track, steer: number) {
    const rails = guideRails(q, q.car, steer)
    p.clip([0, 45, 768, 45, 768, 375, 0, 375], () => {
      for (const rail of rails) {
        for (let i = 1; i < rail.length; i++) {
          if (i % 3 === 0) continue
          const a = rail[i - 1],
            b = rail[i]
          const segment: [number, number, number, number] = [
            xPos(a.x, q),
            yPos(a.y, q),
            xPos(b.x, q),
            yPos(b.y, q),
          ]
          p.line(...segment, '#4a291d8a', 4)
          p.line(...segment, amber, 2)
        }
      }
    })
  }
  function mirror(p: Pixels, q: Track, side: number, s: State) {
    const { rect, line, shape, clip, fade, ellipse, patch } = p
    p.ctx.save()
    if (side === 1) {
      p.ctx.translate(768, 0)
      p.ctx.scale(-1, 1)
    }
    const x = 21,
      y = 56
    rect(x + 122, y + 52, 37, 25, ink)
    rect(x + 128, y + 54, 29, 4, '#5d6374')
    const outline = [
      x + 3,
      y + 2,
      x + 130,
      y,
      x + 142,
      y + 16,
      x + 142,
      y + 88,
      x + 131,
      y + 102,
      x + 16,
      y + 97,
      x - 1,
      y + 81,
      x - 4,
      y + 14,
    ]
    shape(outline, ink)
    p.path([x + 1, y + 6, x + 7, y + 1, x + 129, y - 1, x + 136, y + 7], '#95aac0', 3)
    p.path([x, y + 5, x - 4, y + 17, x, y + 83, x + 15, y + 98, x + 132, y + 102, x + 141, y + 93], '#354664', 3)
    const glass = [
      x + 10,
      y + 7,
      x + 127,
      y + 6,
      x + 134,
      y + 16,
      x + 134,
      y + 83,
      x + 126,
      y + 93,
      x + 17,
      y + 89,
      x + 7,
      y + 78,
      x + 3,
      y + 19,
    ]
    clip(glass, () => {
      const horizon = y + 37
      const d = q.car.x * side
      const a = side * q.car.a
      const bayDistance = Math.max(0, q.back)
      const depth = Math.max(0.22, Math.min(1.25, 160 / (bayDistance + 80)))
      const cx = x + 82 + Math.max(-100, Math.min(70, (d + a * 300) * 0.2))
      const curb = horizon + depth * 40
      CampPixel.district(p, s, 0, y - 5, 154, 47, deps.W.daylight(s))
      fade(x, y, 134, 44, '#18335044', '#7f9ba950')
      fade(x, horizon, 140, 64, '#526782', '#19283d')
      patch(x, horizon, 138, 57, ['#dfedff1f', '#14223c4d'], 320, 3)
      const roadside = deps.Camp.curb(s.campShift.kind)
      line(cx - 5, curb, cx - 37 + a * 86, y + 96, roadside ? '#647b95' : '#939fae', roadside ? 7 : 3)
      line(cx + 8, curb, cx + 41 + a * 84, y + 96, roadside ? '#8195ab' : '#c6c4ad', roadside ? 7 : 3)
      line(cx - 27, curb - 1, cx + 35, curb - 1, ink, 3)
      if (!roadside) for (let i = -2; i < 3; i++) rect(cx + i * 12, curb - 2, 6, 2, amber)
      if (q.slot.type === 'bus' && side === 1 && !deps.Camp.layout(s).gone)
        (roadside ? deps.CampArt.delivery : deps.CampArt.coach)(p, cx - 28, curb, 0.5)
      const post = cx + 3
      const amt = Math.min(30, 5 + depth * 22)
      if (!roadside) {
        rect(post, curb - amt, 4, amt, ink)
        rect(post + 1, curb - amt, 2, amt * 0.75, amber)
      }
      const coat = deps.Motorpool.paintwork(s)
      if (!coat) return
      shape([x + 104, y + 2, x + 147, y + 4, x + 143, y + 99, x + 116, y + 99, x + 109, y + 64], '#' + coat.cab)
      line(x + 106, y + 6, x + 115, y + 93, '#b3e3e4', 3)
      rect(x + 119, y + 9, 18, 39, '#14273b')
      rect(x + 119, y + 49, 18, 5, '#' + coat.stripe)
      rect(x + 116, y + 60, 8, 11, ink)
      rect(x + 117, y + 61, 8, 4, soft)
      ellipse(x + 112, y + 70, 6, 2, '#ff835e42')
      line(x + 11, y + 67, x + 72, y + 8, '#e2faff22', 3)
      line(x + 11, y + 72, x + 74, y + 11, '#e2faff1a')
    })
    p.ctx.restore()
  }
  function rim(p: Pixels, steer: number) {
    const { ellipse, rect, line, path, shape } = p
    const x = 98,
      y = 316
    ellipse(x, y, 80, 80, '#020c18be')
    p.ctx.save()
    p.ctx.translate(x, y)
    p.ctx.rotate(steer * 1.02)
    for (const [r, color, width] of [
      [76, ink, 13],
      [74, '#2d384a', 10],
      [79, '#546375', 2],
      [68, '#415269', 2],
      [70, '#142138', 2],
    ] as const) {
      const pts = []
      for (let i = 0; i <= 126; i++) pts.push(Math.cos(i / 20) * r, Math.sin(i / 20) * r)
      path(pts, color, width)
    }
    for (let i = 0; i < 100; i++) {
      const a = (i * Math.PI) / 50
      line(73 * Math.cos(a), 73 * Math.sin(a), 75 * Math.cos(a), 75 * Math.sin(a), '#8190a083')
    }
    for (const sign of [-1, 1]) {
      shape([sign * 76, -6, sign * 16, 1, sign * 17, 18, sign * 61, 19, sign * 75, 11], ink)
      shape([sign * 68, -4, sign * 23, 3, sign * 24, 14, sign * 63, 14, sign * 70, 9], '#485362')
      line(sign * 67, -3, sign * 26, 3, '#828898', 2)
      line(sign * 15, 18, sign * 23, 65, ink, 11)
      line(sign * 15, 18, sign * 23, 65, '#4a5364', 4)
    }
    ellipse(0, 0, 32, 27, ink)
    ellipse(0, -3, 29, 25, '#394253')
    ellipse(0, -2, 27, 22, '#242f42')
    path([-11, -1, 0, -8, 11, -1, 6, 4, 0, 1, -6, 4, -11, -1], '#a8b8be', 2)
    rect(-6, -81, 13, 12, amber)
    rect(-6, -81, 13, 2, warm)
    p.ctx.restore()
  }
  function controls(p: Pixels, c: State['campShift']) {
    const { rect, line, ellipse, label } = p
    for (const y of [245, 310]) {
      rect(615, y, 78, 49, ink)
      rect(619, y - 4, 71, 46, '#536178')
      rect(619, y - 4, 71, 3, '#8593a4')
      rect(623, y + 1, 62, 33, '#253146')
      for (let x = 629; x < 683; x += 7) rect(x, y + 3, 2, 26, '#0c1828')
      rect(695, y, 31, 45, ink)
      rect(697, y - 2, 26, 43, '#35415b')
      rect(698, y - 2, 23, 2, '#8e919f')
      line(627, y + 37, 681, y + 37, y === 245 ? mint : amber)
    }
    rect(583, 226, 19, 138, '#263247')
    rect(586, 229, 13, 131, ink)
    rect(591, 240, 3, 114, '#7c8491')
    ellipse(592, 296, 14, 28, '#030914')
    ellipse(592, 292, 12, 24, '#42546a')
    ellipse(592, 289, 11, 22, '#202e45')
    line(586, 274, 597, 274, '#7b8a99', 2)
    label(592, 288, (c.moves.at(-1) ?? 0) < 0 ? 'D' : 'R', 13, '#efddad')
    rect(607, 375, 130, 38, ink)
    rect(610, 371, 124, 35, '#69454a')
    rect(610, 371, 124, 2, '#bb7464')
    rect(616, 375, 111, 26, '#442430')
    ellipse(622, 387, 3, 3, '#e46249')
    rim(p, c.steer)
  }
  function base(p: Pixels, s: State, q: Track) {
    street(p, s, q)
    mirror(p, q, -1, s)
    mirror(p, q, 1, s)
    guides(p, q, s.campShift.steer)
    controls(p, s.campShift)
  }
  function paint(p: Pixels, s: State) {
    const q = deps.Camp.track(s)
    base(p, s, q)
    const coat = deps.Motorpool.paintwork(s)
    if (coat) van(p, q, s.campShift, q.car, coat)
  }
  return Object.freeze({ base, paint, van, rim })
}
export type CampSteerApi = ReturnType<typeof createCampSteer>

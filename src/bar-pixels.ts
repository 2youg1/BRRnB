import { D, H } from './calendar.ts'
import { CampPixel, context2d, type Pixels } from './camp-pixel.ts'
import type { createMixology, Cup } from './mixology'
import type { WorldState as State } from './state'
type Mixology = ReturnType<typeof createMixology>
export type Ticket = NonNullable<ReturnType<Mixology['ticket']>>
type Scene = { q: Ticket | null; cup: Cup | null; mood: string }
type Services = { Mixology: Mixology; W: { weather(s: State): { precip: unknown; temp: number } } }
export function createBarPixels({ Mixology, W }: Services) {
  const backdrops = new WeakMap<HTMLCanvasElement, string>()
  const bottles = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()
  const dark = '#130f21',
    ice = '#e1ffff',
    gold = '#ffcd73',
    snow = '#abc6e9'
  const tint = (hex: string, f: number) => {
    const n = parseInt(hex.slice(1), 16)
    return (
      '#' +
      [16, 8, 0]
        .map((shift) =>
          Math.round(Math.min(255, ((n >> shift) & 255) * f))
            .toString(16)
            .padStart(2, '0')
        )
        .join('')
    )
  }
  function windowView(p: Pixels, s: State, x: number, y: number, b: number, h: number, roof: boolean) {
    const { rect, patch, rand, pick, ctx, halo, fade, ellipse, shape } = p
    const sky = W.weather(s)
    const art = CampPixel.image(s.loc)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, y, b, h)
    ctx.clip()
    fade(x, y, b, h, roof ? '#14213d' : '#1d3156', roof ? '#995680' : '#7ba1cf')
    patch(x, y, b, h, ['#c4c2fa9b', '#a0a4dd70', '#ffffef'], b / 4, 1)
    const sy = y + Math.round(h * (roof ? 0.36 : 0.26))
    if (art.naturalWidth) {
      const ratio = roof ? 0.19 : 0.3
      const ah = Math.min(150, Math.round(h * (roof ? 0.54 : 0.48)))
      const aw = Math.round(ah / ratio)
      for (let dx = x; dx < x + b; dx += aw) {
        ctx.drawImage(art, roof ? 837 : 1, 472, 833, Math.round(ratio * 833), dx, sy, aw, ah)
      }
      fade(x, sy, b, ah, '#242e5bce', '#23244d32')
      fade(x, sy - 2, b, Math.floor(ah * 0.33), roof ? '#412f50' : '#334975', '#303a6a00')
    }
    const moon = x + b * (roof ? 0.59 : 0.43)
    halo(moon, y + h * 0.21, 32, '#c2c7f457')
    ellipse(moon, y + h * 0.21, 7, 7, '#fff2c8')
    for (let j = 0; j < 16; j++) rect(moon - 20 + rand(28), y + h * 0.21 + rand(8), 10 + rand(33), 1, '#96afd887')
    const river = Math.round(y + h * (roof ? 0.82 : 0.69))
    if (roof) {
      for (let i = x - 5; i < x + b; i += 18 + rand(22)) {
        const bw = 15 + rand(19),
          bh = Math.floor(h * (0.18 + rand(52) * 0.01))
        const yy = river - bh + rand(28)
        rect(i, yy, bw, bh + 40, pick(['#1a2446', '#303761', '#1d2c54']))
        rect(i + 2, yy - 4, bw - 5, 4, '#2b3861')
        rect(i, yy, 3, bh + 33, '#615071')
        const tube = pick(['#76b2d7', '#8b6eaa', '#4cd6ed', '#ffd8a0'])
        rect(i + 1, yy, 1, bh, tube)
        rect(i + 1, yy, bw - 2, 1, tube)
        for (let k = 3; k < bh + 22; k += 4)
          for (let j = 5; j < bw - 2; j += 5)
            rect(i + j, yy + k, 3, 2, pick(['#41547f', '#29437c', '#64a3b1', '#ffbc70', '#fff5af', '#373e5e']))
        if (rand(3) === 0) {
          rect(i + 8, yy - 16, 1, 16, '#b2d1ec')
          rect(i + 8, yy - 17, 2, 2, '#ffc6b5')
          halo(i + 8, yy - 16, 7, '#ff6b92b0')
        }
      }
      shape([x, river + 10, x + b, river - 16, x + b, y + h, x, y + h], '#181c36')
      for (let i = x; i < x + b; i += 4)
        rect(i, river + 8 - (26 * (i - x)) / b, 3, 1, pick(['#f4c896', '#e76755', '#68e0fa']))
    } else {
      rect(x, river - 6, b, h, '#182342')
      for (let i = x; i < x + b; i += 18) {
        rect(i, river - 23, 4, 22, '#192136')
        rect(i + 1, river - 18, 1, 20, '#717695')
        rect(i - 2, river - 26, 8, 4, '#16233d')
        rect(i - 1, river - 24, 6, 2, '#fff1bc')
        halo(i + 1, river - 22, 18, '#ffae45b0')
        for (let j = 3; j < 42; j += 2)
          rect(i + rand(8) - 5, river + j, rand(7) + 1, 1, pick(['#ffc775', '#dc734f', '#b5807a']))
      }
      rect(x, river - 16, b, 4, '#2b3454')
      rect(x, river - 17, b, 1, '#8b90ae')
      rect(x, river - 6, b, 1, '#ba827d')
      patch(x, river, b, h * 0.29, ['#99bade83', '#274983', '#41669c', '#ffd7964b'], b * 0.63, 11)
      for (let i = x + 7; i < x + b; i += 62) {
        rect(i, river - 15, 6, 21, '#181930')
        rect(i + 1, river - 13, 1, 16, '#936867')
        rect(i - 1, river + 6, 10, 2, '#1a1c36')
      }
      for (let i = x; i < x + b; i += 22 + rand(12)) {
        const level = river + 9 + rand(Math.round(h * 0.16))
        rect(i, level, 16, 2, '#7b98c4')
        rect(i + 5, level - 1, 12, 1, '#c8daf4')
      }
    }
    if (sky.precip) patch(x, y, b, h, ['#bcd8ff', '#c5edff', '#d1e6f5b5'], b / 1.4, 1, sky.temp > 0 ? 4 : 2)
    for (let i = x; i < x + b; i += roof ? 88 : 72) {
      rect(i, y, 6, h, dark)
      rect(i + 1, y, 1, h, '#6b5d75')
      rect(i + 5, y, 1, h, '#45577a')
      shape([i + 7, y, i + 31, y, i - 12, y + h, i - 24, y + h], '#e3e6ff10')
      if (!roof) {
        const top = y + h * 0.32
        rect(i, top, 72, 4, '#151527')
        rect(i, top, 72, 1, '#6b678b')
      }
      for (let j = 0; j < 30; j++) rect(i + rand(60), y + h - rand(6), 1, 5 + rand(15), '#d3e4ff73')
    }
    for (let i = x; i < x + b; i += 2 + rand(3)) rect(i, y + h - 4 - rand(3), 5, 8, snow)
    rect(x, y + h - 3, b, 3, '#44384b')
    if (s.t % D >= 6 * H && s.t % D < 17 * H) fade(x, y, b, h, '#d5ecff8a', '#ffdda342')
    ctx.restore()
  }
  function shelves(p: Pixels, x: number, y: number, w: number, h: number, rows: number, roof: boolean) {
    const { rect, rand, pick, patch, halo, fade, ellipse } = p
    const led = roof ? '#fb8fbb' : gold
    rect(x, y, w, h, dark)
    const height = Math.floor(h / rows)
    for (let j = 0; j < rows; j++) {
      const sy = y + height * (j + 1)
      fade(x + 3, sy - height, w - 6, height, roof ? '#2f1836' : '#301a29', roof ? '#914874' : '#954633')
      rect(x + 4, sy - 8, w - 8, 1, led)
      rect(x, sy - 6, w, 3, roof ? '#553449' : '#7f3931')
      patch(x, sy - 6, w, 3, ['#f4b0745e', '#160f2259'], w / 4, 5)
      rect(x + 1, sy - 3, w - 2, 3, dark)
      rect(x + 1, sy - 2, w - 2, 1, '#e2856163')
      for (let i = x + 5; i < x + w - 14;) {
        const wide = 6 + rand(7)
        const high = height - 11 - rand(Math.round(height * 0.32))
        const yy = sy - high - 7
        const throat = 2 + rand(4)
        const shoulder = yy + Math.ceil(high * 0.33)
        const c = pick([
          '#c16335',
          '#338676',
          '#908349',
          '#ad4836',
          '#d88145',
          '#9e383f',
          '#93b4bd',
          '#be8942',
          '#6b4e8e',
        ])
        const nx = i + Math.round((wide - throat) / 2)
        rect(nx - 1, yy, throat + 2, high, dark)
        rect(nx, yy, throat, high, tint(c, 0.7))
        rect(nx - 1, yy, throat + 2, 2, rand(3) ? '#dcab70' : '#be4840')
        rect(nx, yy + 3, 1, shoulder - yy - 2, '#f9d5b4a4')
        rect(i + 1, shoulder - 1, wide - 2, 4, dark)
        rect(i, shoulder + 1, wide, sy - shoulder - 8, dark)
        rect(i + 1, shoulder + 1, wide - 2, sy - shoulder - 9, c)
        rect(i + wide - 4, shoulder + 2, 3, sy - shoulder - 11, tint(c, 0.55))
        const ty = shoulder + Math.floor((sy - shoulder - 7) / 3)
        rect(i + 1, ty, wide - 3, 4, rand(2) ? '#efc183' : '#351b34')
        rect(i + 3, ty + 1, wide - 6, 2, rand(2) ? '#8a3937' : '#e59959')
        rect(i + 2, shoulder + 1, 1, sy - shoulder - 11, '#fff5d173')
        if (wide > 8) ellipse(i + 2, shoulder + 2, 1, 1, '#fff2c093')
        rect(i + 2, sy - 10, wide - 5, 1, tint(c, 1.4))
        i += wide + rand(5)
      }
      halo(x + w / 2, sy - 9, w * 0.52, roof ? '#d43f711c' : '#ff952e1c')
    }
    for (const xx of [x, x + w - 5]) {
      rect(xx, y, 5, h, dark)
      rect(xx + 1, y, 1, h, roof ? '#bc6691' : '#995545')
    }
  }
  function lamp(p: Pixels, x: number, y: number, r: number, roof: boolean) {
    const { rect, line, ellipse, halo, shape } = p
    rect(x - 1, 0, 3, y, dark)
    rect(x, 0, 1, y, '#906551')
    const c = roof ? '#f7859f' : '#e9a74e'
    halo(x, y + 8, r * 3.5, roof ? '#ff6f975b' : '#ffa43967')
    shape([x - r, y + 8, x + r, y + 8, x + r * 2.3, y + 72, x - r * 2.3, y + 72], '#ffcd7d0e')
    if (roof) {
      for (let i = 0; i < 4; i++) {
        ellipse(x, y - 1 + i * 5, Math.round(r * (0.43 + 0.17 * (i % 2))), 5, '#421c35')
        ellipse(x, y + i * 5, Math.round(r * (0.36 + 0.16 * (i % 2))), 4, c)
        ellipse(x, y + i * 5, Math.round(r * 0.34), 3, '#ffe2b5')
      }
      rect(x - 3, y + 18, 7, 3, dark)
    } else {
      ellipse(x, y + 9, 7, 5, '#fffbd2')
      shape(
        [
          x - r - 2,
          y + 12,
          x - r + 2,
          y + 6,
          x - 5,
          y - 3,
          x - 5,
          y - 7,
          x + 5,
          y - 7,
          x + 5,
          y - 3,
          x + r - 2,
          y + 6,
          x + r + 2,
          y + 12,
        ],
        dark
      )
      shape([x - r + 2, y + 8, x - 4, y - 1, x + 4, y - 1, x + r - 2, y + 8], '#702e28')
      line(x - r + 4, y + 6, x - 4, y, c, 2)
      rect(x + 1, y + 1, 2, 3, c)
      rect(x - r - 1, y + 9, 2 * r + 3, 2, gold)
      rect(x - r + 3, y + 11, 2 * r - 6, 1, '#fffbcc')
    }
    halo(x, y + 11, r * 2, '#ffbb635c')
  }
  function leaves(p: Pixels, x: number, y: number, r: number) {
    const { shape, rand, pick, line } = p
    for (let j = 0; j < 12; j++) {
      const ex = x + rand(r * 2) - r,
        ey = y - rand(r) - r / 2
      line(x, y, ex, ey, '#455442')
      for (let i = 0; i < 3; i++) {
        const tx = ex + (x - ex) * 0.2 * i,
          ty = ey + (y - ey) * 0.2 * i
        const dx = rand(20) - 10,
          dy = -rand(10) - 5
        shape(
          [tx, ty, tx + dx / 2 - 2, ty + dy / 2, tx + dx, ty + dy, tx + dx / 2 + 3, ty + dy / 2],
          pick(['#264338', '#346354', '#688054', '#23665d'])
        )
        line(tx, ty, tx + dx - 1, ty + dy + 2, '#ffdb8c38')
      }
    }
    shape([x - 11, y - 5, x + 11, y - 5, x + 7, y + 9, x - 7, y + 9], '#772f35')
    p.rect(x - 12, y - 6, 25, 3, '#d16d45')
    p.rect(x - 7, y - 2, 2, 9, '#b95837')
  }
  function counter(p: Pixels, y: number, roof: boolean, work: boolean) {
    const { w, h, rect, patch, rand, pick, line, ellipse, halo, fade, shape } = p
    const b = h - y
    fade(0, y, w, b, roof ? '#77415e' : '#99543c', roof ? '#21172e' : '#391d29')
    for (let j = 0; j < 7; j++) {
      const yy = y + Math.round(b * (j / 8) ** 1.25)
      rect(0, yy, w, 1, '#110c1c9e')
      rect(0, yy + 1, w, 1, '#ffa97750')
      for (let i = 0; i < w / 75; i++) {
        const x = rand(w)
        rect(
          x,
          yy + rand(Math.round(b * 0.092)) + 3,
          rand(77) + 8,
          1,
          pick(['#2e112a29', '#feaa731c', '#ffedd41b'])
        )
      }
    }
    patch(0, y, w, b, ['#ffdfab12', '#ff995624', '#130c213d', '#1c162429', '#ffae7d14'], (w * b) / 32, 9)
    for (const [x, c] of [
      [0.12, '#ffb5492b'],
      [0.64, '#fe885434'],
      [0.84, roof ? '#85e6ff5e' : '#8bdcfa37'],
    ] as const) {
      halo(w * x, y, b * 0.8, c)
      for (let j = 0; j < 85; j++) rect(w * x + rand(63) - 32, y + rand(b * 0.67), rand(28) + 3, 1, c)
    }
    const mat = (x: number, z: number, a: number, b: number) => {
      const pts = [x + 7, z, x + a - 7, z, x + a, z + b, x, z + b]
      shape(pts, dark)
      p.clip(pts, () => {
        rect(x, z + 2, a, 1, roof ? '#e875ab' : '#e9a668')
        for (let j = 6; j < b - 4; j += 4) {
          rect(x, z + j, a, 2, '#31263b')
          rect(x, z + j, a, 1, '#5d4554')
          for (let i = 0; i < a; i += 9) rect(x + i, z + j, 2, 2, '#23182b')
        }
        rect(x, z + b - 3, a, 1, '#ba7c61')
      })
    }
    if (work) mat(w * 0.27, y + b * 0.53, w * 0.7, b * 0.35)
    else mat(w * 0.31, y + b * 0.12, w * 0.38, b * 0.32)
    for (let i = 0; i < w / 180; i++) {
      const x = rand(w),
        yy = y + rand(b)
      ellipse(x, yy, 22, 7, '#ffc79124')
      ellipse(x, yy, 19, 6, '#32132548')
      for (let j = 0; j < 12; j++) rect(x + rand(45) - 23, yy + rand(20) - 10, 1 + rand(3), 1, '#f8e1a95e')
    }
    for (let i = 0; i < 3; i++) {
      const yy = i === 0 ? y : i === 1 ? h - 13 : h - 6
      rect(0, yy, w, 6, dark)
      rect(0, yy + 1, w, 3, roof ? '#81435f' : '#8f4435')
      rect(0, yy + 1, w, 1, roof ? '#ffa1bb' : '#ffc076')
      patch(0, yy + 2, w, 2, ['#fdc6725a', '#ffdeb983', '#42182f83'], w / 6, 11)
      for (let j = 5; j < w; j += 48) line(j, yy + 2, j, yy + 3, '#ffd894')
    }
  }
  let scenery: string | undefined, plate: HTMLCanvasElement | undefined
  function interior(el: HTMLCanvasElement, s: State, work: boolean) {
    const roof = s.loc === 3
    const size = el.getBoundingClientRect()
    const px = Math.max(1.22, Math.min(size.height / 408, size.width / 668))
    const w = Math.round(size.width / px),
      h = Math.round(size.height / px)
    if (!w || !h) return
    const y = Math.round((h * parseFloat(getComputedStyle(el).getPropertyValue('--sill'))) / 100)
    const sky = W.weather(s)
    const day = s.t % D >= 6 * H && s.t % D < 17 * H
    const key = [s.loc, w, h, y, !!work, day, sky.precip, sky.temp > 0, CampPixel.image(s.loc).naturalWidth].join(
      '/'
    )
    if (backdrops.get(el) === key) return
    el.width = w
    el.height = h
    if (!plate || scenery !== key) {
      plate ??= document.createElement('canvas')
      paintRoom(CampPixel.create(plate, roof ? 2031 : 2030, w, h), s, work, roof, w, h, y)
      scenery = key
    }
    context2d(el).drawImage(plate, 0, 0)
    backdrops.set(el, key)
  }
  function paintRoom(p: Pixels, s: State, work: boolean, roof: boolean, w: number, h: number, y: number) {
    const { rect, pick, patch, line, shape, halo, fade } = p
    const wide = w / h > 1.06
    rect(0, 0, w, h, dark)
    fade(0, 0, w, y, roof ? '#1b1734' : '#271624', roof ? '#623050' : '#6d342e')
    if (roof) {
      const x = wide ? w * 0.16 : 0
      windowView(p, s, x, 2, w - x, y - 6, true)
      for (let i = 0; i < 2; i++) {
        const x = Math.round(w * (i ? 0.87 : 0.15))
        rect(x, 0, 9, y, dark)
        rect(x + 1, 0, 2, y, '#755276')
        line(x + 5, 0, x + 5, y, '#d79592')
      }
      if (wide) {
        shelves(p, 0, 12, w * 0.15, y - 12, 3, true)
        shelves(p, w * 0.88, y * 0.35, w * 0.12, y * 0.65, 2, true)
      }
      rect(0, y - 12, w, 12, dark)
      rect(0, y - 12, w, 1, '#e68f9d')
      rect(0, y - 9, w, 1, '#764470')
      leaves(p, w * 0.77, y - 10, Math.min(42, y * 0.24))
    } else {
      for (let i = 0; i < y; i += 10)
        for (let j = i % 20 ? -18 : 0; j < w; j += 32) {
          rect(j, i, 31, 9, pick(['#512131', '#6c3430', '#432032', '#613038']))
          patch(j, i, 30, 9, ['#fac39f18', '#0b102626'], 8, 4)
          rect(j, i, 29, 1, '#ff98723a')
        }
      const wx = Math.round(w * (wide ? 0.595 : 0.57)),
        wy = Math.round(y * 0.09)
      windowView(p, s, wx, wy, w - wx, y - wy - 14, false)
      for (let i = 0; i < 4; i++) {
        line(wx - 8 + i, wy - 3, wx - 8 + i, y - 8, i === 1 ? '#c87f59' : dark, 2)
        line(wx - 8, wy - i - 2, w, wy - i - 2, i === 1 ? '#c87f59' : dark)
      }
      for (let i = 0; i < 15; i++) {
        const x = wx + 4 * i
        const a = wy + Math.round(y * 0.38 * (1 - Math.sqrt(1 - ((15 - i) / 15) ** 2)))
        rect(x, wy, 4, a - wy, dark)
        rect(x, a, 4, 3, '#9b604b')
      }
      rect(wx, y - 16, w, 3, '#4e2940')
      rect(wx, y - 14, w, 1, gold)
      rect(wx, y - 12, w, 6, dark)
      shelves(p, wide ? w * 0.25 : 6, 15, w * (wide ? 0.33 : 0.52), y - 17, 3, false)
      if (wide) shelves(p, 4, y * 0.44, w * 0.24, y * 0.55, 2, false)
      leaves(p, w * 0.93, y - 17, Math.min(35, y * 0.24))
      halo(w * 0.16, y * 0.3, w * 0.15, '#fa325755')
    }
    for (let j = 0; j < w; j += 21) {
      const l = Math.round(10 + 8 * Math.sin((j / w) * 4 * Math.PI))
      const r = Math.round(10 + 8 * Math.sin(((j + 21) / w) * 4 * Math.PI))
      line(j, l + 8, j + 21, r + 8, dark)
      rect(j - 1, l + 8, 3, 4, dark)
      const c = roof ? pick(['#58dcff', '#ffaec6', '#ffc070']) : pick(['#ffb15a', '#fea56e', '#f9dd8d'])
      rect(j - 1, l + 12, 3, 3, c)
      rect(j, l + 12, 1, 2, ice)
      halo(j, l + 13, 7, c + '92')
    }
    rect(0, 0, w, 8, dark)
    rect(0, 6, w, 2, roof ? '#a2466f' : '#984735')
    for (const xx of roof ? [0.18, 0.32, 0.72, 0.85] : [0.246, 0.59, 0.925]) {
      lamp(p, w * xx, y * (xx < 0.4 ? 0.22 : 0.17), wide ? 14 : 9, roof)
    }
    if (wide) {
      const cx = w * 0.062
      shape([cx - 15, y, cx - 15, y - 24, cx + 11, y - 24, cx + 11, y], '#8e4735')
      leaves(p, cx, y - 9, Math.min(y * 0.48, 46))
    }
    counter(p, y, roof, work)
    fade(0, 0, w * 0.13, h, '#100f239c', '#18132700', false)
    fade(w * 0.89, 0, w * 0.11, h, '#17122600', '#100f2394', false)
  }
  const cast = [
    ['#203248', '#266682', '#fda639', '#e0a270'],
    ['#593044', '#526441', '#e58a87', '#efaf85'],
    ['#19233d', '#32314d', '#76b5bc', '#f4b589'],
    ['#462533', '#286c6c', '#ef7050', '#f3b891'],
    ['#57353c', '#2d446b', '#e5a24b', '#c08767'],
    ['#232039', '#665682', '#7bc6d3', '#f5bf98'],
    ['#4d2941', '#983545', '#f6a781', '#df9871'],
    ['#914041', '#3a3256', '#70d4ce', '#ffc999'],
    ['#272636', '#56647a', '#ee9349', '#ce8c6a'],
    ['#26374f', '#476374', '#e66a79', '#ecad80'],
  ]
  function patron(el: HTMLCanvasElement, n: number, mood: string) {
    const p = CampPixel.create(el, n + 21, 104, 108)
    const { line, shape, rect, path, ellipse, patch, pick, rand } = p
    const [hair, coat, scarf, skin] = cast[n]
    const cheek = tint(skin, 0.92),
      shade = tint(skin, 0.69),
      light = tint(skin, 1.17)
    const female = [1, 3, 5, 7].includes(n)
    const smile = mood === 'cheer',
      angry = mood === 'oops' || mood === 'spill'
    const hat = [0, 4, 6, 9].includes(n)
    if (n === 2) {
      ellipse(14, 62, 12, 32, dark)
      rect(10, 18, 9, 26, dark)
      rect(12, 22, 1, 36, gold)
      rect(9, 30, 10, 2, '#97554a')
    }
    if (n === 3 || n === 1) {
      ellipse(32, 25, 13, 13, dark)
      ellipse(32, 25, 11, 11, hair)
      path([22, 21, 27, 17, 33, 16], '#d99877')
    }
    if (female) {
      ellipse(53, 42, 25, 28, dark)
      ellipse(53, 42, 23, 27, hair)
      rect(28, 40, 50, 37, dark)
      rect(30, 40, 46, 39, hair)
      rect(32, 43, 4, 16, tint(hair, 1.6))
    }
    shape([6, 108, 11, 82, 18, 75, 36, 67, 41, 58, 62, 58, 66, 67, 85, 74, 93, 81, 99, 108], dark)
    shape([9, 108, 14, 83, 20, 76, 39, 69, 42, 61, 61, 61, 65, 70, 84, 76, 91, 82, 96, 108], coat)
    const high = tint(coat, 1.46),
      low = tint(coat, 0.64)
    for (let j = 0; j < 2; j++) {
      p.ctx.save()
      if (j) {
        p.ctx.translate(104, 0)
        p.ctx.scale(-1, 1)
      }
      shape([8, 107, 18, 81, 26, 77, 31, 95, 38, 101, 41, 108], low)
      path([11, 97, 16, 83, 21, 78, 33, 74, 39, 70], j ? high : '#f5b665', 2)
      path([20, 88, 27, 90, 32, 98], high)
      shape([33, 71, 40, 69, 50, 91, 44, 105, 29, 85, 35, 82], low)
      path([31, 73, 35, 81, 32, 85, 44, 99], high, 2)
      if (n === 0 || n === 4) {
        rect(13, 89, 18, 4, gold)
        rect(14, 89, 16, 2, ice)
      }
      p.ctx.restore()
    }
    rect(51, 90, 3, 18, low)
    for (let j = 0; j < 3; j++) rect(52, 92 + j * 6, 2, 2, '#e5af7b')
    shape([41, 56, 64, 56, 63, 71, 56, 79, 41, 73], shade)
    rect(43, 62, 15, 10, skin)
    const neck = tint(scarf, 0.52)
    shape([34, 62, 49, 68, 60, 66, 68, 61, 76, 68, 73, 77, 61, 84, 47, 84, 31, 78, 29, 69], dark)
    shape([34, 65, 49, 70, 62, 68, 68, 64, 74, 69, 70, 76, 60, 82, 48, 82, 33, 76, 31, 70], neck)
    shape([33, 69, 41, 73, 55, 73, 71, 66, 73, 70, 63, 76, 53, 78, 37, 75], scarf)
    path([38, 69, 49, 72, 56, 72, 69, 65], tint(scarf, 1.25))
    shape([56, 78, 63, 77, 67, 99, 57, 98], scarf)
    for (let i = 0; i < 4; i++) rect(57 + i * 2, 96, 1, 3 + rand(4), neck)
    for (let i = 0; i < 3; i++) rect(58, 82 + i * 5, 6, 2, neck)
    const cx = 53
    ellipse(cx, 39, 22, 26, dark)
    for (let i = 0; i < 2; i++) {
      ellipse(33 + i * 39, 47, 5, 7, dark)
      ellipse(33 + i * 39, 47, 4, 5, shade)
      rect(31 + i * 39, 45, 2, 4, skin)
      if (female) rect(33 + i * 39, 51, 2, 5, gold)
    }
    const jaw = female ? 6 : 10
    shape([34, 30, 43, 22, 62, 22, 72, 31, 70, 53, 65, 60, 53 + jaw, 64, 53 - jaw, 64, 37, 56], dark)
    shape([35, 31, 43, 23, 62, 24, 70, 31, 69, 52, 65, 58, 53 + jaw, 63, 53 - jaw, 63, 38, 55], shade)
    shape([37, 32, 43, 26, 62, 27, 67, 34, 66, 51, 62, 58, 56, 61, 46, 60, 39, 54], skin)
    path([36, 41, 38, 49, 40, 52, 43, 54], light, 2)
    shape(
      [
        33, 45, 30, 34, 32, 23, 39, 17, 49, 13, 60, 14, 69, 17, 75, 24, 76, 38, 69, 47, 66, 35, 62, 33, 56, 37,
        58, 32, 49, 36, 44, 33, 37, 39, 37, 44,
      ],
      dark
    )
    shape(
      [
        33, 40, 32, 32, 34, 24, 39, 19, 49, 15, 60, 16, 69, 19, 73, 26, 74, 37, 70, 42, 67, 33, 62, 29, 57, 33,
        58, 29, 49, 34, 44, 31, 36, 36,
      ],
      hair
    )
    const highlight = tint(hair, 1.65)
    for (let i = 0; i < 5; i++) line(35 + i * 6, 29 - i, 40 + i * 5, 23 - (i % 4), highlight, 2)
    path([32, 33, 34, 25, 41, 19, 48, 17, 55, 17], n >= 5 ? '#efa1c0' : '#ffc269', 2)
    if (!hat && female) {
      shape([36, 28, 46, 21, 57, 22, 67, 29, 71, 49, 66, 40, 62, 32, 49, 37, 56, 30, 37, 41, 34, 52], hair)
      path([36, 33, 45, 27, 54, 25], highlight, 2)
      rect(65, 28, 3, 4, scarf)
      rect(68, 26, 3, 4, gold)
    }
    if (hat) {
      const cloth = n === 0 ? '#e08723' : n === 6 ? '#b03648' : scarf
      shape([28, 33, 30, 24, 35, 17, 43, 11, 62, 11, 72, 18, 76, 24, 77, 33], dark)
      shape([30, 31, 32, 24, 37, 18, 45, 13, 61, 13, 70, 19, 74, 24, 75, 31], cloth)
      path([32, 25, 39, 17, 48, 13, 57, 13], tint(cloth, 1.4), 2)
      rect(28, 29, 50, 6, dark)
      rect(30, 29, 46, 4, tint(cloth, 0.7))
      rect(30, 30, 46, 1, tint(cloth, 1.4))
      if (n === 0 || n === 6) {
        rect(38, 32, 37, 4, dark)
        rect(48, 17, 9, 9, dark)
        rect(49, 18, 7, 6, gold)
        rect(51, 19, 3, 4, ice)
      } else {
        for (let i = 0; i < 9; i++) rect(35 + i * 4, 21, 1, 9, tint(cloth, 0.65))
        if (n === 9) ellipse(49, 11, 7, 6, tint(cloth, 0.72))
      }
    }
    for (let j = 0; j < 2; j++) {
      const x = 43 + j * 17
      const level = angry ? (j ? 38 : 40) : 39
      line(x - 4, level, x + 3, angry ? (j ? 40 : 42) : level - 1, hair, 2)
      if (smile) path([x - 4, 46, x - 2, 44, x + 2, 44, x + 4, 46], dark, 2)
      else {
        rect(x - 4, 43, 8, 3, light)
        rect(x - 3, 43, 5, 5, dark)
        rect(x - 4, 42, 8, 2, dark)
        rect(x - 2, 43, 2, 2, ice)
        rect(x - 1, 46, 2, 1, '#b26745')
      }
      rect(x - 4, 49, 8, 2, cheek)
      rect(x - 4, 49, 6, 1, '#e3805f')
      if ([2, 3, 5, 8].includes(n)) {
        path([x - 6, 42, x - 5, 48, x - 3, 50, x + 2, 50, x + 5, 47, x + 6, 42, x - 6, 42], '#4f3241')
        rect(x - 4, 43, 8, 5, '#94e1fb36')
        rect(x - 4, 43, 2, 1, ice)
        rect(49, 43, 5, 1, dark)
      }
    }
    path([51, 46, 50, 51, 53, 51], shade)
    rect(51, 49, 2, 1, light)
    if ([4, 8].includes(n)) {
      shape([40, 52, 47, 58, 56, 60, 67, 51, 65, 60, 59, 65, 47, 65, 41, 59], hair)
      patch(46, 58, 14, 5, [highlight, '#995243'], 14)
      rect(47, 53, 11, 2, hair)
    }
    if (smile) path([47, 54, 49, 57, 54, 57, 58, 54], '#6b2630', 2)
    else if (angry) path([47, 58, 50, 55, 55, 55, 58, 58], '#782835', 2)
    else rect(48, 55, 8, 2, '#963739')
    if (n === 7) {
      rect(25, 37, 9, 17, dark)
      rect(26, 39, 6, 13, '#5a527e')
      rect(70, 36, 9, 16, dark)
      rect(72, 38, 4, 12, '#74678b')
      rect(72, 41, 2, 6, '#e8a5c9')
      path([29, 38, 32, 24, 40, 15, 57, 13, 69, 20, 74, 38], dark, 3)
      path([28, 38, 31, 24, 40, 15, 57, 13, 69, 20, 74, 38], scarf)
    }
    for (const x of [12, 68]) {
      shape([x, 107, x + 2, 98, x + 8, 94, x + 25, 94, x + 31, 100, x + 31, 107], dark)
      shape([x + 2, 106, x + 4, 99, x + 9, 96, x + 24, 96, x + 28, 101, x + 28, 106], shade)
      rect(x + 6, 97, 18, 6, skin)
      for (let j = 0; j < 4; j++) {
        rect(x + 7 + j * 5, 98 + (j % 2), 4, 6, light)
        rect(x + 7 + j * 5, 101 + (j % 2), 4, 4, skin)
      }
    }
    if (n === 9 || n === 5) {
      rect(38, 89, 28, 19, dark)
      rect(40, 90, 24, 15, '#6e6d80')
      for (let i = 0; i < 3; i++) ellipse(52, 97, 8 - 2 * i, 8 - 2 * i, [dark, '#42566a', '#243353'][i])
      rect(49, 94, 2, 2, '#b4fffb')
      rect(42, 92, 3, 3, gold)
    } else if (n === 1) {
      for (let i = 0; i < 6; i++) {
        const x = 10 + rand(24),
          y = 74 + rand(14)
        line(x, y, 25, 105, '#74914c', 2)
        ellipse(x, y, 5, 5, pick(['#ed89af', '#fed9c0', '#df454a']))
        rect(x - 1, y - 1, 3, 3, gold)
      }
    } else if (n === 3) {
      for (let i = 0; i < 3; i++) {
        rect(69 + i * 2, 90 + i * 4, 26, 5, ['#72adc1', '#f3c69a', '#f19377'][i])
        rect(71 + i * 2, 90 + i * 4, 21, 1, '#fff5d5')
      }
    }
    if (mood === 'spill') {
      ellipse(74, 85, 8, 7, '#190c219e')
      patch(65, 75, 17, 24, ['#160d218a', '#592b37a1', '#d3896099'], 21, 2, 3)
      rect(73, 84, 1, 5, '#fce9cf')
      rect(79, 76, 1, 2, ice)
    }
  }
  function bottle(p: Pixels, k: string) {
    const { rect, ellipse, shape, patch, path, halo } = p
    const [, c, unit] = Mixology.bottles[k]
    const i = Object.keys(Mixology.bottles).indexOf(k)
    const tone = tint(c, 0.49)
    const foot = 78
    const thick = i % 5 === 1 || i % 5 === 3
    const r = thick ? 18 : 14
    const top = thick ? 10 : 3
    const shoulder = unit ? 41 : 23 + (i % 4) * 3
    const left = 32 - r
    ellipse(32, 78, r + 4, 4, '#04091981')
    if (unit && ['sugar', 'cube', 'mint'].includes(k)) {
      rect(11, 39, 42, 39, dark)
      rect(13, 40, 38, 36, '#798497')
      rect(16, 41, 32, 32, '#3f4860')
      patch(16, 47, 31, 26, [tint(c, 0.8), c, '#fff1cb'], 131, k === 'cube' ? 8 : 4, 5)
      if (k === 'mint') {
        for (let j = 0; j < 10; j++) {
          const x = 15 + p.rand(37),
            y = 15 + p.rand(29)
          p.line(x, y, 31, 57, '#476f45', 2)
          ellipse(x, y, 5, 8, '#205435')
          ellipse(x, y, 4, 6, c)
          p.line(x, y - 4, x + 1, y + 4, '#4b9254')
        }
      } else {
        rect(12, 36, 40, 5, '#945144')
        rect(11, 36, 42, 2, gold)
      }
      rect(15, 51, 33, 18, '#e6c9a1')
      rect(16, 52, 31, 2, '#84394b')
      rect(18, 55, 3, 12, '#fff5d0')
      p.label(32, 61, k === 'cube' ? '方糖' : k === 'mint' ? '薄荷' : '砂糖', 11, dark)
      return
    }
    const outline = [
      25,
      top,
      39,
      top,
      39,
      shoulder - 5,
      46,
      shoulder,
      32 + r,
      shoulder + 6,
      32 + r,
      foot - 3,
      32 + r - 2,
      foot,
      left + 2,
      foot,
      left,
      foot - 3,
      left,
      shoulder + 6,
      20,
      shoulder,
      25,
      shoulder - 4,
    ]
    shape(outline, dark)
    rect(27, top + 2, 10, shoulder, tone)
    rect(28, top + 5, 2, shoulder - top, c)
    rect(31, top + 5, 2, shoulder - top, tint(c, 0.73))
    rect(25, top + 1, 14, 7, i % 4 === 0 ? '#8b3243' : '#4c3945')
    rect(25, top + 2, 14, 2, i % 4 === 0 ? '#e48355' : gold)
    rect(25, top + 7, 14, 1, '#c39a64')
    rect(28, top + 1, 2, 7, '#ffedbb92')
    shape(
      [
        27,
        shoulder - 5,
        37,
        shoulder - 5,
        44,
        shoulder + 1,
        30 + r,
        shoulder + 6,
        30 + r,
        75,
        left + 2,
        75,
        left + 2,
        shoulder + 6,
        22,
        shoulder,
      ],
      tone
    )
    rect(left + 3, shoulder + 5, r * 2 - 6, 68 - shoulder, tint(c, 0.82))
    rect(left + 4, shoulder + 5, r * 2 - 8, 1, tint(c, 1.2))
    rect(left + 7, shoulder + 7, 4, 65 - shoulder, c)
    rect(24 + r, shoulder + 5, 6, 68 - shoulder, '#190c2383')
    rect(left + 5, 73, r * 2 - 11, 2, c)
    rect(left + 1, 75, 2 * r - 2, 1, '#ffffff51')
    path([left + 3, 70, left + 3, shoulder + 7, 22, shoulder + 1, 28, shoulder - 3], '#fffeebbb', 2)
    path([36, shoulder - 3, 42, shoulder + 2, 29 + r, shoulder + 7, 29 + r, 72], '#ffefbb62')
    const ty = unit ? 50 : 43
    const paper = i % 4 === 3 ? '#361d38' : '#f1d0a0'
    const ink = paper === '#361d38' ? gold : tone
    rect(left + 3, ty - 1, r * 2 - 6, 23, dark)
    rect(left + 3, ty, r * 2 - 6, 21, paper)
    rect(left + 4, ty + 2, r * 2 - 8, 1, ink)
    rect(left + 4, ty + 18, r * 2 - 8, 1, ink)
    rect(left + 5, ty + 4, 2, 15, '#ffffe878')
    ellipse(32, ty + 10, 6, 6, ink)
    p.label(32, ty + 10, k[0].toUpperCase(), 10, paper)
    rect(left + 5, ty + 17, r * 2 - 10, 1, ink)
    halo(27, shoulder + 2, 14, '#ffe3b321')
  }
  function garnish(p: Pixels, k: string) {
    const { rect, ellipse, line, shape, patch, rand } = p
    rect(3, 50, 58, 28, dark)
    rect(5, 52, 54, 24, '#ac775c')
    rect(5, 53, 54, 6, '#ebc18b')
    rect(7, 55, 50, 3, '#452638')
    rect(8, 60, 48, 14, '#794038')
    patch(9, 61, 46, 14, ['#9b5445', '#502735'], 46, 7)
    rect(13, 64, 38, 1, '#ffce82')
    if (k === 'salt' || k === 'celery') {
      shape([10, 54, 17, 40, 32, 34, 48, 42, 54, 54], k === 'salt' ? ice : '#c6b07c')
      patch(20, 39, 23, 16, k === 'salt' ? ['#a7d9e3', ice] : ['#695835', '#524134'], 50)
    } else if (k === 'cherry' || k === 'olive') {
      for (let j = 0; j < 4; j++) {
        const x = j * 10 + 16,
          y = j % 2 ? 43 : 37
        const c = k === 'cherry' ? '#da304a' : '#88983a'
        line(x, y, x + 10, 16, gold, 2)
        ellipse(x, y, 9, 10, dark)
        ellipse(x, y, 8, 9, tint(c, 0.68))
        ellipse(x - 1, y - 1, 7, 7, c)
        rect(x - 4, y - 5, 4, 2, '#ffffce')
        if (k === 'olive') ellipse(x, y, 2, 3, '#ad3b2e')
      }
    } else if (k === 'sprig') {
      for (let j = 0; j < 8; j++) {
        const x = 15 + rand(32),
          y = 29 + rand(16)
        line(x, y, 32, 54, '#73a453', 2)
        ellipse(x, y, 7, 10, '#2e613a')
        ellipse(x - 1, y - 2, 6, 8, '#7aba4a')
        line(x, y - 5, x, y + 6, '#d6e87a')
      }
    } else {
      const color = k === 'lime' ? '#9acc3c' : k === 'lemon' || k === 'pineapple' ? '#fbda54' : '#ff8e32'
      for (let j = 0; j < 3; j++) {
        const x = 19 + j * 12,
          y = j === 1 ? 35 : 40
        ellipse(x, y, 14, 15, tint(color, 0.54))
        ellipse(x, y, 13, 14, color)
        ellipse(x, y, 11, 12, '#fff5ba')
        ellipse(x, y, 10, 11, color)
        for (let i = 0; i < 8; i++)
          line(x, y, x + Math.cos((i * Math.PI) / 4) * 10, y + Math.sin((i * Math.PI) / 4) * 10, '#fff7c9')
      }
    }
  }
  function beaker(p: Pixels, model: Scene, gauge: boolean) {
    const { rect, line, ellipse, shape, patch, rand } = p
    const { cup, q } = model
    if (!cup || !q) return
    const dose = Mixology.dose(cup.gauge)
    const layers: [string, number][] = gauge ? (dose ? [[dose.key, dose.n]] : []) : Object.entries(cup.poured)
    const cap = gauge ? (dose && Mixology.bottles[dose.key][2] ? 10 : 60) : 200
    const amount = layers.reduce((sum, [, n]) => sum + n, 0)
    const left = gauge ? 12 : 7
    const right = 64 - left
    const top = gauge ? 7 : 16
    ellipse(32, 78, 29, 4, '#150e23a3')
    const points = [left, top, right, top, right - 5, 76, right - 8, 78, left + 8, 78, left + 5, 76]
    shape(points, dark)
    p.clip([left + 2, top + 1, right - 2, top + 1, right - 7, 74, left + 7, 74], () => {
      rect(0, 0, 64, 76, '#385477')
      rect(14, top, 25, 61, '#455a74')
      rect(22, top, 19, 57, '#313854')
      const bottom = 72,
        span = bottom - top - 3
      let y = bottom
      if (!gauge && cup.phase === 'top') rect(0, 41, 64, 31, q.recipe.color)
      for (const [k, n] of layers) {
        const high = Math.max(2, Math.round((span * n) / Math.max(cap, amount)))
        y -= high
        const c = Mixology.bottles[k][1]
        rect(0, y, 64, high, c)
        rect(0, y, 64, 1, ice)
        rect(15, y + high - 2, 39, 2, '#46213b3d')
      }
      const prep = !gauge && q.recipe.prep && cup.phase !== 'prep' ? q.recipe.prep : {}
      const pieces = [...layers, ...Object.entries(prep)]
      for (const [k, n] of pieces) {
        const ground = !gauge && (cup.power || prep[k])
        if (k === 'cube' && !ground) {
          for (let i = 0; i < Math.min(5, n); i++) {
            const x = 18 + (i % 2) * 13,
              z = 58 - Math.floor(i / 2) * 12
            shape([x, z + 4, x + 4, z, x + 15, z, x + 15, z + 11, x + 11, z + 15, x, z + 15], '#84a5ca')
            rect(x, z + 4, 11, 11, '#e7ebec')
            shape([x, z + 4, x + 4, z, x + 15, z, x + 11, z + 4], '#fffccd')
            patch(x, z + 5, 10, 8, ['#b4bfd6', '#f8ffff'], 7)
          }
        } else if (k === 'sugar' || k === 'cube') {
          patch(16, Math.max(top + 3, y - 5), 31, 8, [ice, '#ddedf0', '#fff6cb'], 40, 3, 3)
        } else if (k === 'mint') {
          for (let i = 0; i < Math.min(30, n * (ground ? 4 : 2)); i++) {
            const x = 16 + rand(28),
              z = Math.min(69, Math.max(top + 5, y - 10 + rand(13)))
            if (ground) rect(x, z, 3, 3, rand(2) ? '#78a450' : '#506332')
            else {
              shape([x - 3, z + 5, x - 5, z, x - 1, z - 5, x + 4, z - 6, x + 5, z - 1, x + 3, z + 2], '#649749')
              line(x - 3, z + 4, x + 2, z - 4, '#bfef75')
            }
          }
        }
      }
      if (!gauge && cup.ice) {
        const chips = cup.ice === 'chips'
        const high = Math.max(top + 6, y - (chips ? 9 : 16))
        if (cup.power) {
          rect(0, y, 64, bottom - y, q.recipe.color + (cup.power > 2 ? 'ce' : '6e'))
          patch(12, high - 6, 40, 6, [ice, '#e3f2ff', '#fffdee99'], cup.power * 9, 3, 2)
        }
        if (chips) patch(12, high - 4, 41, 19, ['#ecf6ff90', '#94c5ebc3', ice], 96, 5, 5)
        else {
          for (let i = 0; i < 4; i++) {
            const x = 11 + ((i * 9 + cup.power * 3) % 32),
              ly = high - 5 + rand(10)
            shape([x, ly + 3, x + 4, ly, x + 13, ly, x + 13, ly + 10, x + 10, ly + 14, x, ly + 14], '#c1e8f6ad')
            rect(x + 1, ly + 4, 9, 2, '#edffff')
            rect(x + 2, ly + 6, 2, 5, '#ffffff8a')
            rect(x + 10, ly + 4, 2, 7, '#5690ad92')
          }
        }
      }
      rect(left + 5, top + 3, 3, 65, '#edffffa8')
      rect(right - 11, top + 3, 3, 67, '#12395f6b')
      for (let i = 0; i <= cap; i += cap > 10 ? (gauge ? 5 : 20) : 1) {
        const mark = bottom - (i * span) / cap
        line(right - 8, mark, right - (i % (gauge ? 10 : 40) ? 11 : 16), mark, ice)
      }
    })
    line(left + 1, top, left + 6, 76, ice)
    line(right - 1, top, right - 6, 76, '#b6e0ef')
    rect(left - 2, top - 2, 68 - left * 2, 4, '#acc5df')
    rect(left, top - 1, 64 - left * 2, 2, ice)
    rect(left + 7, 74, 50 - left * 2, 2, '#c6f6fc')
  }
  function tool(p: Pixels, k: string) {
    const { rect, line, shape, path, ellipse, patch, halo } = p
    const steel = '#83a6bd',
      shade = '#364263'
    if (k === 'return') {
      ellipse(32, 69, 30, 10, dark)
      ellipse(32, 67, 29, 9, steel)
      ellipse(32, 65, 27, 8, shade)
      shape([13, 63, 22, 38, 41, 38, 49, 63], dark)
      shape([15, 62, 24, 40, 39, 40, 47, 62], '#b5564d')
      path([16, 57, 27, 44, 38, 54, 43, 59], gold, 2)
      rect(17, 36, 30, 5, dark)
      rect(18, 37, 28, 3, '#fa9671')
      rect(22, 63, 20, 2, ice)
    } else if (k === 'shake') {
      shape([9, 26, 16, 19, 23, 16, 23, 3, 41, 3, 41, 16, 48, 19, 55, 26, 48, 78, 16, 78], dark)
      shape([11, 26, 18, 20, 25, 17, 25, 5, 39, 5, 39, 17, 46, 20, 53, 26, 46, 76, 18, 76], '#ac5339')
      shape([12, 26, 25, 16, 25, 5, 36, 5, 36, 18, 42, 22, 44, 31, 39, 76, 18, 76], '#ec9941')
      shape([16, 27, 27, 16, 27, 5, 31, 5, 31, 20, 25, 24, 25, 76, 20, 76], gold)
      path([29, 6, 29, 18, 18, 26, 23, 73], '#fff5c2', 2)
      for (const y of [7, 13, 26, 31, 35, 69, 74]) {
        const r = y < 17 ? 8 : y > 67 ? 15 : 21
        rect(32 - r, y, r * 2, 2, '#7f3731')
        rect(32 - r, y - 1, r * 2, 1, gold)
      }
      halo(26, 29, 17, '#fff3b244')
    } else if (k === 'build' || k === 'stir') {
      rect(16, 38, 32, 39, dark)
      rect(18, 39, 28, 36, steel)
      rect(20, 41, 24, 31, '#496780')
      for (let i = 0; i < 4; i++) {
        const x = 21 + 8 * (i % 2),
          y = 45 + i * 5
        rect(x, y, 12, 9, '#b7e9f4a6')
        rect(x, y, 12, 2, ice)
        rect(x, y, 2, 8, '#ffffffb6')
      }
      rect(21, 41, 2, 29, ice)
      if (k === 'stir') {
        line(46, 9, 28, 68, dark, 5)
        line(46, 9, 28, 68, steel, 3)
        for (let i = 0; i < 13; i++) line(45 - i * 1.3, 13 + i * 4, 48 - i * 1.3, 14 + i * 4, ice)
        ellipse(46, 8, 4, 6, dark)
        ellipse(46, 8, 3, 5, ice)
      } else {
        const cube = (x: number, y: number) => {
          rect(x - 1, y - 1, 16, 16, dark)
          rect(x, y, 14, 14, steel)
          rect(x + 2, y + 2, 12, 10, '#c5f2ff')
          rect(x, y, 14, 2, ice)
          rect(x + 1, y + 2, 2, 8, ice)
        }
        cube(19, 22)
        cube(35, 11)
      }
    } else if (k === 'crush') {
      line(44, 11, 21, 66, dark, 17)
      line(44, 11, 21, 66, '#a65e39', 13)
      line(41, 11, 18, 66, '#eeac63', 3)
      line(39, 12, 17, 64, '#fdd291')
      ellipse(44, 11, 8, 7, '#c87948')
      ellipse(44, 8, 6, 3, gold)
      ellipse(21, 68, 12, 7, dark)
      ellipse(21, 66, 11, 6, '#804036')
      rect(16, 63, 4, 6, '#ffaf6a')
    } else if (k === 'blend') {
      shape([13, 14, 51, 14, 46, 54, 18, 54], dark)
      shape([15, 16, 49, 16, 44, 52, 20, 52], steel)
      shape([19, 20, 46, 20, 42, 50, 23, 50], '#4c6787')
      patch(22, 33, 19, 15, ['#bbdeed', ice, '#8da2bc'], 25, 6, 6)
      path([49, 22, 58, 22, 56, 39, 47, 43], steel, 4)
      rect(11, 10, 42, 7, shade)
      rect(12, 11, 40, 1, ice)
      rect(26, 6, 12, 5, dark)
      rect(12, 52, 40, 26, dark)
      rect(14, 54, 36, 21, '#a53449')
      rect(17, 55, 5, 19, '#df515f')
      rect(14, 55, 36, 2, '#fe9878')
      ellipse(32, 65, 7, 7, dark)
      ellipse(32, 65, 5, 5, steel)
      rect(32, 61, 1, 4, gold)
    } else if (k === 'towel') {
      for (let i = 0; i < 3; i++) {
        const y = 59 - i * 9
        rect(2 + i * 2, y, 57, 13, dark)
        rect(4 + i * 2, y + 2, 53, 9, steel)
        rect(5 + i * 2, y + 2, 51, 4, '#cee6e4')
        rect(9 + i * 2, y + 2, 5, 9, '#9e3a49')
        rect(45 + i * 2, y + 2, 2, 9, '#338992')
      }
    } else if (k === 'screen') {
      for (let i = 0; i < 3; i++) {
        const x = 5 + 18 * i,
          y = i % 2 ? 19 : 14
        rect(x, y, 19, 62, dark)
        rect(x + 2, y + 2, 15, 58, steel)
        rect(x + 4, y + 4, 11, 53, shade)
        for (let j = 0; j < 5; j++) rect(x + 4, y + 6 + j * 10, 11, 2, '#85a8c3')
        line(x, y, x, y + 61, gold)
      }
    } else if (k === 'wash') {
      rect(7, 34, 50, 40, dark)
      rect(8, 36, 48, 35, steel)
      rect(11, 39, 42, 25, shade)
      rect(13, 49, 38, 14, '#3594a2')
      patch(14, 49, 36, 14, ['#86d9dc', '#aed3fd'], 27, 4)
      path([14, 40, 14, 16, 19, 10, 28, 10, 34, 15, 34, 26], dark, 8)
      path([14, 40, 14, 16, 19, 10, 28, 10, 34, 15, 34, 26], steel, 5)
      path([13, 38, 13, 16, 19, 9, 28, 9, 33, 15, 33, 24], ice)
      rect(34, 32, 2, 10, '#97ecfe')
      rect(36, 46, 2, 4, '#eafdfa')
      rect(10, 65, 44, 2, ice)
    } else if (k === 'bell') {
      ellipse(32, 67, 30, 10, dark)
      ellipse(32, 64, 28, 9, '#a85435')
      ellipse(32, 62, 26, 8, gold)
      ellipse(32, 60, 24, 8, '#542037')
      rect(29, 24, 6, 13, '#e49b3f')
      ellipse(32, 24, 8, 4, '#a26038')
      ellipse(32, 23, 8, 3, gold)
      ellipse(32, 53, 23, 22, dark)
      ellipse(32, 53, 21, 20, '#a65733')
      ellipse(29, 49, 17, 16, '#e79e3c')
      ellipse(25, 45, 10, 10, gold)
      rect(19, 40, 4, 8, '#fff6cc')
      rect(23, 37, 5, 4, ice)
      rect(6, 55, 52, 14, dark)
      rect(7, 56, 50, 2, gold)
      rect(12, 59, 40, 2, '#7a4337')
    } else if (k === 'apron') {
      path([23, 23, 22, 13, 26, 7, 38, 7, 42, 13, 41, 23], dark, 6)
      path([23, 23, 22, 13, 26, 7, 38, 7, 42, 13, 41, 23], '#ce8954', 3)
      ellipse(32, 7, 4, 4, gold)
      shape([21, 17, 43, 17, 47, 37, 57, 42, 59, 76, 5, 76, 7, 42, 16, 38], dark)
      shape([22, 19, 42, 19, 46, 39, 55, 44, 57, 74, 7, 74, 9, 44, 18, 39], '#284860')
      shape([22, 19, 42, 19, 47, 42, 54, 48, 49, 72, 12, 72, 9, 44, 18, 39], '#33718a')
      shape([13, 44, 19, 38, 15, 72, 8, 73], '#23546f')
      path([25, 20, 40, 20, 45, 42, 53, 44], '#95bfd0')
      rect(16, 48, 32, 20, '#22435c')
      rect(17, 49, 30, 17, '#3a637e')
      rect(16, 48, 32, 2, '#a0cae0')
      rect(21, 18, 4, 4, gold)
      rect(39, 18, 4, 4, gold)
      rect(8, 40, 48, 4, '#9d5331')
      rect(8, 41, 48, 2, '#fabe79')
      path([26, 26, 38, 26, 32, 32, 26, 26], ice)
      rect(32, 32, 1, 5, ice)
      rect(29, 36, 7, 1, ice)
      p.label(32, 58, '夜班', 11, '#fce9c0')
    } else if (k === 'coaster') {
      for (let i = 0; i < 3; i++) {
        const x = 2 + i * 8,
          y = 24 + i * 7
        shape([x + 4, y, x + 38, y, x + 44, y + 33, x, y + 33], dark)
        shape([x + 5, y + 1, x + 37, y + 1, x + 42, y + 31, x + 2, y + 31], i === 2 ? '#437f8e' : '#b36148')
        rect(x + 6, y + 3, 29, 2, gold)
        rect(x + 4, y + 28, 36, 1, gold)
        rect(x + 5, y + 20, 34, 4, '#292235')
        rect(x + 9, y + 11, 23, 10, '#ed9b4d')
        rect(x + 10, y + 12, 21, 4, '#ffdb8c')
        for (let j = 0; j < 3; j++) rect(x + 14 + j * 6, y + 12, 2, 4, dark)
        ellipse(x + 13, y + 20, 2, 2, dark)
        ellipse(x + 28, y + 20, 2, 2, dark)
      }
    } else if (k === 'glass') {
      path([14, 32, 50, 32, 34, 54, 32, 55, 14, 32], ice, 2)
      shape([19, 37, 45, 37, 32, 52], '#f56578')
      rect(32, 53, 2, 20, ice)
      rect(22, 72, 20, 2, ice)
      ellipse(43, 31, 6, 7, '#afd567')
      ellipse(43, 31, 4, 5, '#fff69f')
    }
  }
  function hand(p: Pixels, small = false) {
    const { shape, path, rect } = p
    const skin = '#e79b69',
      shade = '#ac5847',
      light = '#ffcf91'
    if (small) {
      shape([0, 12, 13, 7, 29, 4, 44, 7, 50, 13, 47, 26, 37, 33, 27, 32, 18, 26, 8, 34, 0, 35], dark)
      shape([0, 14, 14, 9, 29, 6, 43, 9, 48, 13, 45, 24, 36, 31, 27, 30, 18, 24, 6, 33, 0, 33], skin)
      for (let i = 0; i < 4; i++) {
        rect(30 + i * 4, 11 + i * 2, 5, 6, light)
        rect(30 + i * 4, 16 + i * 2, 5, 2, shade)
      }
      path([13, 17, 22, 12, 30, 13, 33, 16, 38, 17], light, 4)
      path([15, 20, 23, 18, 28, 20, 35, 21], shade)
      shape([0, 8, 11, 5, 21, 28, 11, 38, 0, 41], dark)
      shape([0, 10, 9, 7, 18, 27, 8, 36, 0, 39], '#274262')
      path([8, 10, 14, 28, 7, 31], '#7296ae', 3)
      rect(5, 19, 3, 3, gold)
      return
    }
    shape(
      [0, 56, 7, 51, 14, 43, 24, 40, 33, 43, 34, 49, 29, 52, 23, 54, 21, 62, 26, 67, 23, 75, 15, 80, 0, 80],
      dark
    )
    shape(
      [0, 58, 7, 53, 15, 45, 24, 42, 31, 44, 32, 48, 29, 50, 22, 52, 19, 62, 23, 68, 21, 73, 13, 78, 0, 78],
      shade
    )
    shape([3, 59, 13, 48, 22, 43, 30, 45, 29, 49, 21, 50, 16, 58, 18, 62, 21, 68, 15, 74, 8, 73], skin)
    path([6, 55, 15, 47, 22, 44, 30, 46], light, 2)
    rect(26, 45, 4, 3, '#ffe0ad')
    path([11, 59, 15, 58, 19, 62], '#c57951')
    path([15, 67, 17, 70, 24, 71], shade)
    for (let i = 0; i < 4; i++) {
      const x = 46 - i,
        y = 43 + i * 7
      shape(
        [x - 2, y, x + 7, y - 2, x + 10, y + 1, x + 10, y + 5, x + 5, y + 8, x - 3, y + 7, x - 6, y + 4],
        dark
      )
      shape([x - 1, y + 1, x + 6, y, x + 8, y + 2, x + 7, y + 5, x - 1, y + 6, x - 4, y + 4], skin)
      rect(x - 1, y + 1, 6, 2, light)
      rect(x - 2, y + 4, 8, 1, shade)
    }
    shape([0, 54, 8, 54, 21, 76, 18, 82, 0, 82], dark)
    shape([0, 56, 6, 56, 18, 77, 15, 82, 0, 82], '#243956')
    path([2, 56, 15, 78, 12, 82], '#7895ab', 3)
    rect(4, 69, 3, 4, gold)
  }
  function frost(p: Pixels, k: string) {
    const { rect, path, shape, ellipse, patch, rand } = p
    ellipse(32, 73, 28, 6, '#1c142795')
    shape([2, 44, 59, 44, 54, 75, 8, 75], dark)
    shape([4, 45, 57, 45, 52, 72, 10, 72], '#39536d')
    rect(7, 54, 49, 2, '#b4cfde')
    for (let j = 0; j < 3; j++) rect(10, 59 + j * 4, 42, 1, '#7ca1c3')
    if (k === 'block') {
      for (let j = 0; j < 3; j++) {
        const a = 6 + j * 13,
          b = j === 1 ? 18 : 27
        shape([a, b + 6, a + 6, b, a + 22, b, a + 22, b + 18, a + 16, b + 23, a, b + 23], dark)
        rect(a + 1, b + 7, 15, 15, '#98bde1')
        shape([a + 1, b + 7, a + 7, b + 1, a + 21, b + 1, a + 15, b + 7], ice)
        shape([a + 16, b + 7, a + 21, b + 2, a + 21, b + 17, a + 16, b + 22], '#4e789d')
        rect(a + 2, b + 8, 11, 2, ice)
        rect(a + 2, b + 10, 2, 8, ice)
        path([a + 8, b + 19, a + 12, b + 15], '#ddf8ff', 2)
      }
    } else {
      shape([5, 44, 9, 32, 24, 23, 41, 28, 57, 43], ice)
      for (let i = 0; i < 60; i++) {
        const x = 7 + rand(46),
          y = 25 + Math.abs((x - 30) * 0.42) + rand(14)
        rect(x, y, 5, 6, '#6288b9')
        rect(x, y, 5, 3, ice)
        rect(x + 1, y + 2, 3, 2, '#a9d8ef')
      }
    }
    patch(13, 59, 37, 10, ['#cde9ee83', '#334c725a'], 17)
  }
  function stream(
    root: HTMLElement,
    canvas: HTMLCanvasElement,
    key: string,
    tilt: number,
    t: number,
    foam: boolean,
    still: boolean,
    ratio: number
  ) {
    let el = root.querySelector<HTMLCanvasElement>('.br-jet')
    if (!el) {
      el = document.createElement('canvas')
      el.className = 'br-jet'
      el.setAttribute('aria-hidden', 'true')
      root.append(el)
    }
    const r = root.getBoundingClientRect()
    const scale = Math.max(1.5, Math.min(2.7, r.width / 480))
    const p = CampPixel.create(el, 341, Math.round(r.width / scale), Math.round(r.height / scale))
    const { ctx, rect, line, ellipse } = p
    const cup = canvas.getBoundingClientRect()
    const h = Math.min(cup.height, (cup.width * 82) / 64)
    const x = (cup.left + cup.width / 2 - r.left) / scale
    const y = (cup.bottom - h * 0.93 - r.top) / scale
    const solid = !!Mixology.bottles[key][2]
    const c = Mixology.bottles[key][1]
    const size = Math.min(1.5, Math.max(0.64, h / (scale * 84)))
    const cy = y - 19 * size
    const sink = y + (h / scale) * (0.81 - 0.76 * ratio)
    const dir = x * scale < r.width * 0.42 ? -1 : 1
    const v = still ? 0 : Math.floor(t / 32)
    let sprite = bottles.get(el)
    if (!sprite) {
      sprite = document.createElement('canvas')
      bottles.set(el, sprite)
      const f = CampPixel.create(sprite, 11, 64, 82)
      bottle(f, key)
      f.ctx.translate(64, 0)
      f.ctx.scale(-1, 1)
      hand(f)
    }
    ctx.save()
    ctx.translate(x - 2 * dir, cy)
    ctx.scale(dir, 1)
    ctx.rotate(((101 + tilt * 12) * Math.PI) / 180)
    ctx.scale(size, size)
    ctx.drawImage(sprite, -32, solid ? -20 : -4)
    ctx.restore()
    if (solid) {
      for (let i = 0; i < 6; i++) rect(x + (i % 3) - 1, cy + (((v + i * 4) % 24) / 24) * (sink - cy), 2, 2, c)
    } else {
      const width = 1 + Math.round(tilt * 2)
      line(x - 2 * dir, cy, x, y + 1, c, width)
      line(x, y + 1, x, sink, c + 'a0', width)
      line(x - 2 * dir, cy, x - dir, sink, '#ffffff9a')
      for (let j = 0; j < 3; j++) rect(x + 1, cy + ((v + j * 6) % 18) * size, 1, 2, ice)
      ellipse(x, sink, 5, 1, '#ffffffe0')
      for (let j = 0; j < 3; j++) {
        const k = (v + j * 4) % 12
        rect(x + ((j === 1 ? -1 : 1) * (k + 1)) / 2, sink - Math.sin((k * Math.PI) / 12) * 3, 1, 1, ice)
      }
    }
    if (foam) {
      for (let i = 0; i < 8; i++) {
        const dy = (v * 2 + i * 7) % 35
        rect(x - 8 + i * 2, y + 4 - dy / 5, 2, 1, ice)
        rect(x + size * (19 + dy * 0.3), y + dy, 2, 3, c)
      }
    }
  }
  function track(el: HTMLCanvasElement, q: Ticket, cup: Cup) {
    const p = CampPixel.create(el, 773, 380, 142)
    const { rect, ellipse, patch, shape, line, halo, rand } = p
    const { roof } = q
    if (roof) {
      ellipse(190, 92, 187, 47, '#160f21')
      ellipse(190, 88, 186, 47, '#914d62')
      ellipse(190, 84, 184, 47, gold)
      ellipse(190, 83, 181, 45, '#422e48')
      ellipse(190, 80, 173, 43, '#162038')
      ellipse(190, 78, 150, 35, '#3b4663')
      ellipse(190, 77, 148, 34, '#2b2844')
      ellipse(190, 76, 134, 31, '#171a34')
      ellipse(190, 74, 32, 11, '#7f405a')
      ellipse(190, 73, 29, 9, gold)
      ellipse(190, 72, 25, 7, '#4e3a4f')
      for (let j = 0; j < 21; j++) {
        const theta = Math.PI * (j / 20)
        const x = 190 - 167 * Math.cos(theta)
        const y = 80 + 40 * Math.sin(theta)
        line(x - 4 * Math.cos(theta), y, x + 4 * Math.cos(theta), y - 4, ice, j % 5 ? 1 : 2)
      }
      if (!cup.prepared) {
        rect(190, 23, 2, 49, dark)
        rect(190, 23, 1, 49, ice)
        const d = q.drift < 0 ? -1 : 1
        shape([191, 24, 191, 38, 191 + d * 30, 32], '#ff8384')
        rect(190 + d * 6, 25, 3, 11, ice)
      }
    } else {
      shape([13, 64, 367, 64, 379, 115, 1, 115], dark)
      shape([15, 66, 365, 66, 376, 112, 4, 112], '#7a3b2e')
      shape([15, 67, 365, 67, 376, 101, 4, 101], '#bb7650')
      patch(17, 70, 343, 30, ['#ffe19e56', '#58202e79', '#ffb8464a'], 230, 17)
      rect(13, 66, 354, 2, gold)
      rect(3, 111, 374, 2, '#f8be6b')
      for (let j = 0; j < 21; j++) {
        const x = 23 + 16.7 * j
        rect(x, 105, 1, j % 5 ? 4 : 7, ice)
        if (!(j % 5)) rect(x - 1, 104, 3, 2, gold)
      }
      if (!cup.prepared)
        for (let j = 0; j < 17; j++) {
          const x = 20 + rand(332),
            y = 70 + rand(31)
          ellipse(x, y, 1 + rand(12), 1 + rand(2), '#b3e0ff72')
          rect(x - 1, y - 1, 3, 1, ice)
        }
    }
    const d = point(q, q.goal)
    const x = 3.8 * d.x,
      y = 1.42 * d.y
    halo(x, y, 29, '#ffe2ac59')
    ellipse(x, y, 24, 9, dark)
    ellipse(x, y - 1, 23, 8, '#c47352')
    ellipse(x, y - 2, 21, 7, gold)
    ellipse(x, y - 2, 18, 6, roof ? '#993a5c' : '#235875')
    ellipse(x, y - 3, 13, 4, roof ? '#b2686b' : '#32828e')
    rect(x - 7, y - 3, 14, 1, ice)
  }
  function point(q: Ticket, n: number | null) {
    const z = Math.max(0, Math.min(100, n ?? 0))
    const angle = (z * Math.PI) / 100
    return q.roof ? { x: 50 - 44 * Math.cos(angle), y: 56 + 28 * Math.sin(angle) } : { x: 6 + z * 0.88, y: 60 }
  }
  function paint(stage: Element, model: Scene) {
    for (const el of stage.querySelectorAll<HTMLCanvasElement>('canvas[data-art]')) {
      const [type, k] = (el.dataset.art ?? '').split('.')
      if (type === 'patron') patron(el, +k, model.mood)
      else if (type === 'lane') {
        if (model.q && model.cup) track(el, model.q, model.cup)
      } else {
        const p = CampPixel.create(el, 11, 64, 82)
        if (type === 'bottle') bottle(p, k)
        else if (type === 'rim') garnish(p, k)
        else if (type === 'gauge' || type === 'bowl') beaker(p, model, type === 'gauge')
        else if (type === 'block' || type === 'chips') frost(p, type)
        else tool(p, type)
        if (el.closest('.br-hand, .br-bigtool') && type !== 'blend')
          hand(p, type !== 'bottle' && type !== 'shake')
      }
    }
  }
  return Object.freeze({ interior, paint, beaker, stream, point })
}

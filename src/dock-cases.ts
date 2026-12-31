import { DockYard } from './dock-yard.ts'
import type { Pixels } from './camp-pixel'
import type { DockPlan } from './dock-state'
type Manifest = { s: { job: { type: string } }; q: DockPlan }
export type Gauge = { x: number; y: number; r: number; stops: readonly { x: number; y: number }[] }
const { ink, navy, steel, tin, chrome, snow, paper, light, gold, amber, red, teal, bevel, bolt } = DockYard
const palettes = {
  fish: ['#21446a', '#367d9b', '#71bbc2', '#bde6eb'],
  case: ['#3f4f62', '#8192a0', '#acbec6', '#e1ebeb'],
  move: ['#68362f', '#af6340', '#ce8453', '#f1b768'],
  bag: ['#3d3947', '#776072', '#9c7c80', '#d0a593'],
  apple: ['#31534b', '#437e61', '#61a479', '#96cb87'],
  box: ['#773f36', '#a76242', '#c18951', '#eabc78'],
  linen: ['#395368', '#5c8e99', '#86bec3', '#c7e5df'],
}
function wood(p: Pixels, x: number, y: number, w: number, h: number, closed: boolean) {
  const { rect, line } = p
  bevel(p, x, y, w, h, '#a56743')
  rect(x + 1, y + 1, w - 2, 3, '#f2b475')
  for (let i = x + 6; i < x + w - 2; i += 11) {
    rect(i, y + 3, 1, h - 5, '#42273794')
    rect(i + 1, y + 3, 1, h - 5, '#ffcc9247')
    rect(i - 3, y + 6, 2, Math.max(1, h - 12), '#743b323f')
  }
  if (closed) {
    line(x + 4, y + h - 4, x + w - 6, y + 4, '#673932', 5)
    line(x + 4, y + h - 5, x + w - 6, y + 3, '#e8a15e', 3)
  }
  rect(x, y + h - 5, w - 1, 4, '#704139')
  rect(x, y + h - 5, w - 2, 2, '#d7924c')
  for (const k of [x + 3, x + w - 5]) {
    bolt(p, k, y + 2)
    bolt(p, k, y + h - 3)
  }
}
function frost(p: Pixels, x: number, y: number, w: number, h: number, index: number, edge: boolean) {
  let seed = (index + 1) * 2887
  const draw = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed * n) / 4294967296)
  }
  for (let j = 0; j < (w * h) / (edge ? 65 : 14); j++) {
    const a = x + 3 + draw(w - 7),
      b = y + 3 + draw(h - 7),
      size = 1 + draw(4)
    if (edge && a > x + 14 && a < x + w - 14 && b > y + 10 && b < y + h - 10) continue
    p.rect(a, b + 1, size, 2, edge ? '#70adb56c' : '#468298')
    p.rect(a, b, size, 1 + draw(2), [snow, '#b3d8e8', '#e4f2fa', '#87c2df'][draw(4)])
    p.dot(a, b, light)
    if (draw(14) === 0) p.rect(a + 1, b - 2, 1, 5, '#ffffffa5')
  }
}
function puddle(p: Pixels, x: number, y: number, w: number, j: number) {
  const { ellipse, rect } = p
  for (let i = 0; i < 8; i++) {
    const a = x + Math.sin(i * 17 + j * 3) * w * 0.42,
      b = y + Math.cos(i * 9 + j) * 4
    ellipse(a, b, w * 0.17, 2 + (i % 3), '#0a183387')
    rect(a - w * 0.12, b, w * 0.18, 1, '#82c4e472')
    rect(a + 2, b + 2, w * 0.08, 1, '#9cbde1a2')
  }
  for (let i = 0; i < 13; i++)
    rect(x - w * 0.5 + Math.sin(i * 9 + j) * w * 0.12, y + i, 1 + (i % 4), 1, '#a6d6ebaa')
}
function fish(p: Pixels, x: number, y: number, k: number, flipped = false) {
  const { shape, rect, line, ellipse } = p
  p.placed(x, y, k, () => {
    if (flipped) p.ctx.scale(-1, 1)
    ellipse(1, 1, 11, 4, '#073150a6')
    shape([-11, -1, -6, -4, 0, -4, 8, 0, 13, -3, 12, 3, 8, 1, -1, 4, -9, 2], ink)
    shape([-10, -1, -5, -3, 1, -3, 8, 0, 12, -2, 11, 2, 8, 1, -2, 3, -8, 2], chrome)
    shape([-10, -1, -5, -3, 1, -3, 7, 0, -5, 0], '#3e748e')
    line(-5, -2, 2, -2, teal)
    line(-4, 1, 4, 1, light)
    rect(-8, -1, 2, 2, ink)
    rect(-5, 0, 1, 2, '#cb705e')
    rect(8, -1, 2, 1, '#5791a0')
  })
}
function towel(p: Pixels, x: number, y: number, w: number, h: number, c: string) {
  bevel(p, x, y, w, h, c, 1)
  p.rect(x + 1, y + h - 3, w - 3, 1, '#48698368')
  p.rect(x + 2, y + 2, w - 4, 1, '#f5ffff96')
  p.rect(x + w - 6, y + 1, 3, h - 2, '#d7805d91')
}
function top(
  p: Pixels,
  kind: keyof typeof palettes,
  x: number,
  y: number,
  w: number,
  h: number,
  i: number,
  closed: boolean
) {
  const { rect, line, ellipse, shape } = p
  const [shade, base, mid, hi] = palettes[kind]
  bevel(p, x, y, w, h, mid, 3)
  rect(x + 2, y + 2, w - 4, h - 4, shade)
  rect(x + 2, y + 2, w - 4, 2, '#0b193978')
  if (closed) {
    rect(x + 3, y + 3, w - 6, h - 6, hi)
    if (kind === 'case') {
      bevel(p, x + 5, y + 4, w - 10, h - 9, mid, 1)
      for (let j = x + 10; j < x + w - 7; j += 7) {
        rect(j, y + 7, 2, h - 15, base)
        rect(j + 2, y + 7, 1, h - 15, chrome)
      }
      rect(x + 4, y + h * 0.5 - 3, w - 9, 6, red)
      for (let j = x + 7; j < x + w - 8; j += 6) rect(j, y + h * 0.5, 3, 1, paper)
    } else if (kind === 'move') {
      wood(p, x + 2, y + 2, w - 4, h - 6, true)
      for (const a of [x + 1, x + w - 9])
        for (const b of [y + 1, y + h - 7]) {
          bevel(p, a, b, 8, 6, amber, 1)
          bolt(p, a + 3, b + 2)
        }
    } else if (kind === 'fish') {
      rect(x + 4, y + 4, w - 8, h - 8, '#61949d')
      rect(x + 5, y + 6, w - 10, h - 11, i % 2 ? '#b3d7da' : '#c4e1e6')
      p.fade(x + 6, y + 6, w - 11, h - 11, '#eaf6ee61', '#527c9954', false)
      for (let k = 0; k < 3; k++) {
        const yh = y + h * (0.25 + k * 0.22)
        rect(x + w * 0.17, yh, w * 0.66, 3, '#6fadb6')
        rect(x + w * 0.17, yh + 1, w * 0.65, 2, '#e6f4f0')
      }
      frost(p, x, y, w, h, i, true)
      for (const a of [x + 3, x + w - 9]) {
        rect(a, y + 2, 5, h - 5, i % 2 ? '#276d84' : '#306696')
        rect(a, y + 2, 1, h - 5, '#a6e3db')
        for (const v of [y + 2, y + h - 8]) bevel(p, a - 1, v, 7, 5, i % 2 ? amber : '#446779', 1)
      }
      const lip = x + w * (i % 2 ? 0.22 : 0.72)
      rect(lip, y + h - 7, Math.min(13, w * 0.2), 6, navy)
      rect(lip + 1, y + h - 6, Math.min(10, w * 0.17), 4, i % 2 ? '#ff9062' : teal)
    } else if (kind === 'linen') {
      towel(p, x + 2, y + 1, w - 4, h - 4, '#e1dfcd')
      for (let j = 5; j < h - 5; j += 6) rect(x + 4, y + j, w - 11, 2, '#90b6c264')
    } else if (kind === 'bag') {
      rect(x + 3, y + 4, w - 6, h - 8, mid)
      rect(x + w * 0.4, y + 2, w * 0.2, h - 4, base)
      rect(x + w * 0.46, y + 2, 2, h - 4, '#d1975d')
      bevel(p, x + w * 0.43, y + h * 0.35, 5, 5, chrome, 1)
    } else {
      rect(x + 2, y + 2, w - 4, h - 4, mid)
      rect(x + 2, y + h * 0.48, w - 5, 2, shade)
      rect(x + 2, y + h * 0.48 - 3, w - 5, 7, '#ffda8f88')
      rect(x + w * 0.36, y + 1, w * 0.18, h - 2, '#ffe29a69')
    }
  } else if (kind === 'fish') {
    rect(x + 3, y + 4, w - 6, h - 8, '#478ba5')
    frost(p, x, y, w, h, i, false)
    for (let j = 0; j < 3; j++) {
      const dx = w * (i % 2 ? 0.29 : 0.37)
      fish(
        p,
        x + dx + Math.cos(i * 7 + j) * 6,
        y + h * (0.235 + j * 0.245),
        Math.min(w / 62, h / 34),
        !!((j + i) % 2)
      )
      if (w > 62 && !(i === 1 && j === 1))
        fish(
          p,
          x + w * 0.724 + Math.sin(i + j) * 5,
          y + h * (0.28 + j * 0.22),
          Math.min(w / 68, h / 37),
          !(i % 2)
        )
    }
    if (i === 1) frost(p, x + w * 0.53, y + h * 0.32, w * 0.42, h * 0.36, i + 3, false)
    for (let j = 0; j < 9; j++) {
      const a = x + 3 + ((j * 59 + i * 21) % (w - 8))
      const h2 = y + h - 4
      rect(a, h2 - 1, 2 + (j % 4), 4, '#abd9df')
      rect(a, h2 - 1, 3, 1, snow)
    }
  } else if (kind === 'apple') {
    for (let j = 0; j < 3; j++)
      for (let l = 0; l < 6; l++) {
        const a = x + (w * (l + 1)) / 7,
          b = y + (h * (j + 1)) / 4,
          r = Math.min(w / 14, h / 8)
        ellipse(a, b, r, r, ink)
        ellipse(a, b, r - 1, r - 1, (l + j + i) % 4 ? '#c63c31' : '#e98b3b')
        rect(a - 2, b - 2, 2, 1, paper)
        rect(a, b - r, 2, 2, '#87b478')
      }
  } else if (kind === 'linen') {
    for (let k = 0; k < 4; k++) {
      const t = y + 3 + (k * (h - 7)) / 4
      towel(p, x + 3, t, w * 0.46, (h - 9) / 4, k % 2 ? chrome : '#f3ebd6')
      towel(p, x + w * 0.51, t, w * 0.43, (h - 9) / 4, k % 2 ? snow : '#b9d4d9')
    }
  } else if (kind === 'case') {
    rect(x + 3, y + 4, w - 6, h - 8, mid)
    for (let j = 7; j < w - 6; j += 7) {
      rect(x + j, y + 6, 3, h - 13, base)
      rect(x + j + 3, y + 6, 1, h - 13, hi)
    }
    rect(x + w * 0.46, y + 2, w * 0.08, h - 4, steel)
    for (const a of [x + 3, x + w - 9]) for (const b of [y + 2, y + h - 8]) bevel(p, a, b, 6, 6, navy, 1)
    bevel(p, x + w * 0.23, y + h * 0.4, w * 0.4, Math.max(6, h * 0.21), paper, 1)
    for (let a = 0; a < w * 0.31; a += 3) rect(x + w * 0.26 + a, y + h * 0.43, 1, h * 0.15, navy)
  } else if (kind === 'move') {
    wood(p, x + 2, y + 2, w - 4, h - 4, true)
    rect(x + w * 0.27, y + 2, 3, h - 3, '#502d3875')
    rect(x + w * 0.72, y + 2, 3, h - 3, '#502d3875')
  } else if (kind === 'bag') {
    for (let j = 0; j < 3; j++) {
      const a = x + 3 + (j * (w - 6)) / 3
      bevel(p, a, y + 3, (w - 10) / 3, h - 6, ['#be7054', '#68788d', '#9f9494'][j], 1)
      for (let n = 0; n < 2; n++) rect(a + 2, y + h * (0.3 + 0.37 * n), (w - 19) / 3, 3, shade)
      rect(a + 4, y + 4, 4, h * 0.16, paper)
    }
  } else {
    for (let j = 0; j < 3; j++) {
      const a = x + 3 + (j * (w - 6)) / 3
      bevel(p, a, y + 3, (w - 9) / 3, h - 6, j % 2 ? '#c78e54' : '#dcaf72', 1)
      rect(a + 1, y + h * 0.44, (w - 15) / 3, 3, '#ffe4a4')
      rect(a + 3, y + 6, (w - 18) / 4, 5, paper)
    }
  }
  line(x + 3, y + h - 2, x + w - 3, y + h - 2, hi)
  for (const k of [x + 2, x + w - 5]) {
    shape([k, y + 2, k + 3, y + 2, k + 3, y + 6, k, y + 5], hi)
    rect(k, y + h - 4, 3, 3, base)
  }
}
function tarp(p: Pixels, x: number, y: number, w: number, h: number, i: number, folded: boolean) {
  const { rect, shape, line } = p
  const edge = i % 2 ? '#27516c' : '#225763'
  const base = i % 2 ? '#427c95' : '#367e84'
  const lip = i % 2 ? '#86b1c3' : '#7eb9ae'
  if (w < 14 || h < 12) {
    rect(x, y, w, h, base)
    return
  }
  const tail = x + w - 1,
    bottom = y + h - 1
  if (folded) {
    bevel(p, x + 1, y + 5, w - 2, h - 5, edge, 1)
    rect(x + 4, bottom - 4, w - 8, 1, lip)
    rect(x + 5, bottom - 2, w - 10, 1, '#478999')
  }
  const rim = bottom - (folded ? 6 : 1)
  shape([x + 2, y + 1, tail - 4, y, tail - 1, y + 3, tail, rim - 1, x + 1, rim, x, y + 6], ink)
  shape([x + 4, y + 2, tail - 4, y + 1, tail - 2, y + 4, tail - 1, rim - 3, x + 2, rim - 1, x + 1, y + 6], base)
  rect(x + 3, y + 2, w - 8, 1, lip)
  for (let j = 0; j < 5; j++) {
    const a = x + 3 + (w - 6) * ((j + 0.5) / 5)
    const t = (((j + i) % 3) - 1) * w * 0.08
    const b = y + (rim - y) * (0.24 + ((i + 2 * j) % 4) * 0.12)
    shape([a - 2, rim - 4, a + t, b, a + 3, rim - 4], edge)
    line(a - 2, rim - 4, a + t, b, lip)
    line(a - 7, rim - 4, a + t - 6, b + 5, '#95d9d560')
  }
  rect(x + 2, rim - 4, w - 5, 3, edge)
  for (let a = x + 5; a < tail - 4; a += 6) rect(a, rim - 3, 2, 1, lip)
  for (const u of [x + 4, tail - 4]) bolt(p, u, rim - 3)
  if (!folded && w > 38 && h > 21) {
    const a = x + w * (i % 2 ? 0.82 : 0.17)
    const b = y + 6 + h * 0.13
    rect(a - 1, b - 1, 12, 11, edge)
    rect(a, b, 10, 9, paper)
    rect(a + 2, b + 3, 6, 2, edge)
    rect(a + 3, b + 2, 4, 1, edge)
    rect(a + 5, b + 1, 1, 7, edge)
    rect(a + 4, b + 7, 1, 1, edge)
  }
  if (folded && w > 38 && h > 15) {
    const a = x + w * (i % 2 ? 0.28 : 0.7)
    rect(a - 6, y + 2, 12, rim - y - 4, ink)
    rect(a - 5, y + 2, 10, rim - y - 5, '#d7812a')
    rect(a - 4, y + 2, 6, rim - y - 6, gold)
    rect(a - 1, y + 2, 1, rim - y - 5, light)
    bevel(p, a - 5, y + (rim - y) * 0.5 - 2, 10, 6, steel, 1)
    rect(a - 3, y + (rim - y) * 0.5, 6, 2, chrome)
  }
}
function crate(
  p: Pixels,
  m: Manifest,
  x: number,
  y: number,
  w: number,
  h: number,
  i: number,
  closed = false,
  dolly = false
) {
  const material = m.q.kit[2]
  const cover = material === 'cover'
  const kind = cover ? 'box' : material
  const [shade, base, mid, hi] = palettes[kind]
  const { rect, ellipse } = p
  const r = dolly ? 9 : 1
  const wall = Math.max(6, Math.round(h * (dolly ? 0.38 : 0.16)))
  const face = y + h - wall - r
  ellipse(x + w / 2, y + h - 1, w * 0.57, 5, '#060d2199')
  if (dolly && kind === 'fish') puddle(p, x + w * 0.5, y + h + 3, w, i)
  if (dolly) {
    bevel(p, x - 4, y + h - 10, w + 8, 4, amber, 1)
    for (const j of [x + 3, x + w - 7]) {
      rect(j, y + h - 5, 4, 3, tin)
      ellipse(j + 2, y + h - 2, 3, 3, ink)
      rect(j + 1, y + h - 3, 2, 2, tin)
    }
    p.path([x - 3, y + h - 11, x - 6, y + 5, x, y + 1, x + w - 4, y + 1], ink, 4)
    p.path([x - 3, y + h - 11, x - 6, y + 5, x, y + 1, x + w - 4, y + 1], tin, 2)
  }
  bevel(p, x, face, w, wall, base, 1)
  rect(x + 2, face + 3, w - 4, wall - 5, shade)
  if (kind === 'move' || kind === 'box') {
    for (let j = x + 2; j < x + w - 5; j += 8) {
      rect(j, face + 3, 6, wall - 5, mid)
      rect(j, face + 4, 1, wall - 7, hi)
    }
  } else if (kind === 'case' || kind === 'linen') {
    rect(x + 2, face + 3, w - 4, wall - 4, mid)
    for (const a of [x + 5, x + w - 9]) {
      bevel(p, a, face + 2, 4, Math.max(3, wall - 4), steel, 1)
      rect(a, face + 2, 2, 4, hi)
    }
  } else for (let j = x + 4; j < x + w - 4; j += 5) rect(j, face + 3, 3, wall - 4, mid)
  rect(x, face + wall - 3, w - 1, 2, mid)
  rect(x + 1, face + wall - 3, w - 3, 1, hi)
  if (kind === 'fish' && wall > 8) {
    for (const a of [x + 3, x + w - 10]) {
      bevel(p, a, face + 1, 6, wall - 3, i % 2 ? '#bb5937' : '#235573', 1)
      bolt(p, a + 2, face + 4)
    }
    for (let k = 0; k < 7; k++)
      rect(x + 8 + ((i * 5 + k * 37) % (w - 15)), face + 4, 1, 2 + ((i * 7 + k * 3) % (wall - 5)), '#e7faff66')
  }
  if (dolly) {
    rect(x + w * 0.38, face + 5, w * 0.25, 4, ink)
    rect(x + w * 0.37, face + 9, w * 0.26, 1, hi)
  }
  top(p, kind, x, y, w, h - wall - r, i, closed)
  if (cover && closed) tarp(p, x, y, w, h - wall - r + Math.min(5, wall * 0.33), i, false)
}
function topper(p: Pixels, m: Manifest, i: number, x: number, y: number, w: number, h: number) {
  const kind = m.q.kit[2],
    { rect, ellipse, line } = p
  ellipse(x + w / 2, y + h + 1, w * 0.54, 5, '#060f258c')
  if (kind === 'case') {
    const a = x + w * 0.17
    ellipse(a, y + h * 0.46, h * 0.53, h * 0.53, ink)
    ellipse(a, y + h * 0.46, h * 0.5, h * 0.5, '#96302d')
    rect(a, y + h * 0.5, w * 0.79, h * 0.45, '#ca4536')
    rect(a + 1, y + h * 0.52, w * 0.75, h * 0.24, '#ef654d')
    for (let j = 2; j < w * 0.6; j += 6) line(a + j, y + h * 0.5, a + 4 + j, y + h * 0.88, '#f9d69a')
    ellipse(a, y + h * 0.43, h * 0.36, h * 0.36, chrome)
    ellipse(a, y + h * 0.43, h * 0.23, h * 0.23, '#422233')
    ellipse(a, y + h * 0.43, h * 0.16, h * 0.16, ink)
    rect(a + w * 0.65, y + h * 0.49, 7, h * 0.46, paper)
  } else if (kind === 'move') {
    for (let j = 0; j < 4; j++) {
      const left = x + (j % 2 === 0 ? 0 : w * 0.53),
        high = y + (j < 2 ? 0 : h * 0.57)
      const sw = w * 0.41,
        sh = h * 0.43
      const u = left + (j % 2 ? sw - 6 : 0),
        v = high + (j < 2 ? 0 : sh - 6)
      bevel(p, u, high, 6, sh, '#d78a40', 1)
      bevel(p, left, v, sw, 6, '#ffb148', 1)
      for (const a of [left + 3, left + sw - 4]) bolt(p, a, v + 3)
    }
  } else if (kind === 'fish') {
    top(p, kind, x, y, w, h, m.q.load[i].lid, true)
    fish(p, x + w * 0.5, y + h * 0.51, 1, !!(i % 2))
  } else if (kind === 'cover') tarp(p, x, y, w, h, m.q.load[i].lid, true)
  else top(p, kind, x, y, w, h, i, m.s.job.type !== 'supply')
}
function drawBand(p: Pixels, x: number, y: number, a: number, b: number, n = 5) {
  p.line(x, y, a, b, ink, n + 2)
  p.line(x, y, a, b, '#da7627', n)
  p.line(x - 1, y, a - 1, b, '#ffcb67', Math.max(1, n - 3))
  p.line(x + 1, y, a + 1, b, '#a34a2377', 1, 3)
}
function buckle(p: Pixels, x: number, y: number, k = 1) {
  p.placed(x, y, k, () => {
    bevel(p, -6, -8, 12, 16, steel, 1)
    p.rect(-4, -6, 8, 12, ink)
    p.rect(-3, -6, 6, 12, amber)
    bevel(p, -5, -4, 10, 4, chrome, 1)
    p.rect(-2, -3, 5, 2, '#87533f')
    p.rect(-3, 3, 6, 2, light)
    for (const dx of [-5, 4]) bolt(p, dx, -2)
  })
}
function ring(p: Pixels, x: number, y: number, r: number, mark: boolean) {
  const { ellipse, rect } = p
  bevel(p, x - r - 3, y - 6, 2 * r + 6, 11, steel, 1)
  for (const i of [-r - 1, r + 1]) bolt(p, x + i, y - 2)
  ellipse(x, y + 2, r + 1, r + 1, ink)
  ellipse(x, y + 1, r, r, chrome)
  ellipse(x, y + 2, r - 2, r - 2, steel)
  ellipse(x, y + 2, r - 4, r - 4, ink)
  if (mark) {
    rect(x - 3, y - r - 5, 7, 6, light)
    rect(x - 3, y + r - 1, 7, 5, light)
  }
}
function gauge(p: Pixels, g: Gauge, slot: number, pressure: number, swing: number | undefined) {
  const { ellipse, line, rect } = p
  const { x, y, r } = g
  ellipse(x, y, r + 8, r + 8, '#08172a97')
  ellipse(x, y, r + 6, r + 6, ink)
  ellipse(x, y, r + 5, r + 5, steel)
  ellipse(x, y, r + 3, r + 3, navy)
  ellipse(x, y, r + 1, r + 1, ink)
  ellipse(x, y, r * 0.72, r * 0.72, '#3e4d5c')
  const rot = swing ?? (pressure < 0 ? -1.86 : (pressure - 1) * 0.94)
  for (let i = 0; i < 17; i++) {
    const a = rot + (i * Math.PI * 2) / 17
    const at = (n: number) => [x + Math.cos(a) * r * n, y + Math.sin(a) * r * n] as const
    line(...at(0.34), ...at(0.6), ink, Math.round(r * 0.21))
    line(...at(0.33), ...at(0.56), '#d09045', Math.round(r * 0.13))
    line(...at(0.39), ...at(0.54), gold, 1)
  }
  ellipse(x, y, r * 0.45, r * 0.45, '#92502c')
  ellipse(x, y, r * 0.39, r * 0.39, ink)
  for (const dx of [-1, 1]) bolt(p, x + r * dx * 0.65, y + r * 0.76)
  p.shape([x + r * 0.37, y + r * 0.41, x + r * 0.71, y + r * 0.36, x + r * 0.76, y + r * 0.67], chrome)
  bolt(p, x + r * 0.64, y + r * 0.5)
  for (let k = 0; k < 21; k++) {
    const a = (k - 10) * 0.135
    const l = k % 5 === 0 ? 6 : 3
    line(x + Math.sin(a) * (r - l), y - Math.cos(a) * (r - l), x + Math.sin(a) * r, y - Math.cos(a) * r, tin)
  }
  for (const [k, t] of g.stops.entries()) {
    if (k === slot) {
      const dx = t.x - x,
        dy = t.y - y
      line(x + dx * 0.18, y + dy * 0.18, t.x + dx * 0.1, t.y + dy * 0.1, light, 3)
      line(x + dx * 0.4, y + dy * 0.4, t.x, t.y, '#604c3d', 1, 3)
    }
    ellipse(t.x, t.y, 8, 8, ink)
    ellipse(t.x, t.y, 7, 7, k === slot ? light : steel)
    ellipse(t.x, t.y, 6, 6, '#40506b')
    p.label(t.x, t.y + 1, String(k + 1), 11, snow)
  }
  const tip =
    swing === undefined
      ? g.stops[pressure] || { x: x - r * 0.79, y: y + r * 0.24 }
      : { x: x + Math.sin(swing) * r, y: y - Math.cos(swing) * r }
  line(x, y, tip.x, tip.y, ink, 10)
  line(x, y, tip.x, tip.y, tin, 6)
  line(x, y - 1, tip.x, tip.y - 1, chrome, 2)
  ellipse(x, y, 8, 8, ink)
  ellipse(x, y, 7, 7, tin)
  ellipse(x, y, 4, 4, steel)
  bolt(p, x, y)
  ellipse(tip.x, tip.y, 9, 9, ink)
  ellipse(tip.x, tip.y, 8, 8, '#8a462d')
  ellipse(tip.x, tip.y, 7, 7, amber)
  rect(tip.x - 4, tip.y - 4, 7, 3, gold)
  rect(tip.x - 2, tip.y - 4, 3, 1, paper)
  rect(x - 6, y + r - 5, 12, 2, '#655451')
}
function hand(p: Pixels, x: number, y: number, k: number, held: boolean) {
  p.placed(x, y, k, () => {
    const { path, shape, rect, line } = p
    shape([5, 1, 11, 2, 46, 33, 25, 47, 9, 26, -4, 12], ink)
    shape([5, 3, 11, 4, 44, 33, 26, 44, 10, 24, -2, 12], '#304a61')
    line(5, 13, 27, 42, '#517081', 3)
    line(13, 10, 40, 33, '#233245', 3)
    path([15, 28, 27, 17], ink, 6)
    path([15, 27, 27, 16], amber, 3)
    shape([-8, -8, 0, -9, 7, -6, 13, 2, 13, 9, 3, 16, -6, 11, -10, 2], ink)
    shape([-7, -6, 0, -7, 7, -4, 12, 3, 11, 9, 3, 14, -5, 10, -8, 2], '#c87939')
    for (let j = 0; j < 4; j++) {
      const a = -9 + j * 4,
        b = -7 + Math.abs(2 - j) * 2
      line(a + 4, 4, a, b, '#713933', 5)
      line(a + 4, 3, a, b, '#ffb357', 3)
      rect(a - 1, b - 2, 2, 2, paper)
    }
    if (held) {
      line(8, 3, -1, 6, ink, 5)
      line(8, 3, -1, 6, '#eca151', 3)
    }
    line(-1, 13, 11, 6, '#9f572e', 3)
    line(0, 12, 10, 6, gold)
  })
}
export const DockCases = Object.freeze({ wood, crate, topper, drawBand, buckle, ring, gauge, hand })

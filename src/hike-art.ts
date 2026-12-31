import { context2d } from './camp-pixel.ts'
import type { HikeApi } from './hike'
type State = Parameters<HikeApi['air']>[0]
type Air = ReturnType<HikeApi['air']> & { subject?: string[] }
type Subject = ReturnType<HikeApi['viewfinder']>
type Dependencies = { Hike: HikeApi }
const { sin, cos, round, floor, abs, min, max } = Math
const ink = '#101d31',
  red = '#c94732',
  yellow = '#ffb54c',
  cream = '#fff1ba',
  teal = '#288997'
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
function paint(c: HTMLCanvasElement, seed: number) {
  const g = context2d(c)
  g.imageSmoothingEnabled = false
  function r(n = 1) {
    seed = (1664525 * seed + 1013904223) >>> 0
    return (seed / 4294967296) * n
  }
  function b(x: number, y: number, w: number, h: number, k: string) {
    g.fillStyle = k
    g.fillRect(round(x), round(y), round(w), round(h))
  }
  function l(x: number, y: number, u: number, v: number, k: string, d = 1) {
    const n = max(1, abs(round(u - x)), abs(round(v - y)))
    for (let i = 0; i <= n; i++) b(x + ((u - x) * i) / n, y + ((v - y) * i) / n, d, d, k)
  }
  function dot(x: number, y: number, w: number, h: number, k: string) {
    for (let i = -floor(h); i <= h; i++) {
      const a = round(w * Math.sqrt(1 - (i / h) ** 2))
      b(x - a, y + i, a * 2 + 1, 1, k)
    }
  }
  function halo(x: number, y: number, t: number, k = '#ffb455') {
    const grad = g.createRadialGradient(x, y, 0, x, y, t)
    grad.addColorStop(0, k + 'a9')
    grad.addColorStop(0.32, k + '4c')
    grad.addColorStop(1, k + '00')
    g.fillStyle = grad
    g.fillRect(round(x - t), round(y - t), 2 * t, 2 * t)
  }
  return { b, l, dot, r, halo, g }
}
export function createHikeArt(deps: Dependencies) {
  function palette(z: number, a: Air, at: number) {
    const h = (at / 3600) % 24,
      dark = deps.Hike.night(at),
      dusk = !dark && (h > 15.4 || h < 8)
    const snowy = a.w.visibility < 4 || a.w.precip > 0.15
    const hill = deps.Hike.kind(z) === 'hill',
      rail = deps.Hike.kind(z) === 'rail',
      city = deps.Hike.kind(z) === 'city'
    const sky = dark
      ? ['#0a1433', '#213d77', '#6776ab']
      : dusk
        ? ['#444d8e', '#ba7892', '#ffcb83']
        : snowy
          ? ['#68799e', '#a6b9ce', '#dfdee1']
          : ['#3979bb', '#81b5dc', '#ffebcb']
    const snow = dark ? '#9cbae5' : dusk ? '#ffdcbb' : '#f5fbff'
    const shade = dark ? '#465e92' : dusk ? '#a28eae' : '#96b9dc'
    return { dark, dusk, hill, rail, city, sky, snow, shade, snowy }
  }
  function pine(p: ReturnType<typeof paint>, x: number, y: number, h: number, t: ReturnType<typeof palette>) {
    const { b, r, l } = p
    const { dark, snow, shade } = t
    b(x - 2, y - h, 4, h, ink)
    b(x, y - h, 1, h, '#694141')
    for (let i = h * 0.31; i < h; i += h * 0.064) {
      const w = (h - i) * 0.45
      for (let j = -w; j <= w; j++) {
        const a = y - i + abs(j) * 0.64 + sin(j) * 1.3
        b(x + j, a, 1, r(h * 0.09) + h * 0.05, dark ? '#111e3d' : '#19384b')
        b(x + j, a - 1, 1, r(4) + 1, dark ? '#1d3553' : '#235666')
        if (r() < 0.67) b(x + j, a - r(3) - 1, 1, r(3) + 1, r() < 0.51 && j < 0.3 * w ? snow : shade)
      }
    }
    l(x, y - h, x + 1, y - h * 0.93, shade)
  }
  function lamp(p: ReturnType<typeof paint>, x: number, y: number, h: number, t: ReturnType<typeof palette>) {
    const { b, l, dot, halo } = p
    b(x - 4, y - 5, 9, 6, ink)
    b(x - 2, y - h, 4, h, ink)
    b(x, y - h, 1, h - 4, '#73829b')
    l(x, y - h + 12, x + 9, y - h, ink, 2)
    b(x - 2, y - h - 1, 18, 2, ink)
    b(x + 12, y - h, 2, 6, ink)
    dot(x + 13, y - h + 6, 6, 3, ink)
    b(x + 6, y - h + 7, 15, 2, '#422b2f')
    b(x + 8, y - h + 5, 9, 1, t.snow)
    if (t.dark || t.dusk || t.snowy) {
      halo(x + 13, y - h + 9, 33)
      b(x + 8, y - h + 8, 10, 2, yellow)
      b(x + 10, y - h + 9, 6, 2, cream)
    }
  }
  function house(
    p: ReturnType<typeof paint>,
    x: number,
    y: number,
    w: number,
    h: number,
    t: ReturnType<typeof palette>
  ) {
    const { b, r } = p
    const wall = t.dark ? '#22365a' : '#63809e'
    b(x, y - h, w, h, wall)
    b(x + w * 0.7, y - h, w * 0.3, h, t.dark ? '#172440' : '#41597c')
    b(x - 1, y - h - 2, w + 2, 2, t.shade)
    b(x + 1, y - h - 3, w - 4, 1, t.snow)
    if (r() < 0.48) b(x + 4, y - h - 5, w * 0.42, 3, wall)
    for (let i = 4; i < h - 1; i += 5)
      for (let j = 2; j < w - 2; j += 4) {
        b(
          x + j,
          y - h + i,
          2,
          2,
          r() < 0.27 ? (r() < 0.7 ? '#ffc172' : cream) : r() < 0.72 ? '#182a4c9a' : '#a6ddff91'
        )
      }
    if (r() < 0.24) {
      b(x + 2, y - h - 10, 1, 8, ink)
      b(x + 2, y - h - 11, 1, 2, red)
    }
  }
  function beacon(p: ReturnType<typeof paint>, x: number, y: number, h: number, t: ReturnType<typeof palette>) {
    const { l, b, halo } = p
    const w = max(4, h * 0.13)
    for (let i = 0; i < h; i++) {
      const v = w * (1 - (0.46 * i) / h)
      const k = i / h > 0.53 && i / h < 0.68
      b(x - v, y - i, 2 * v, 1, k ? '#b74240' : t.dark ? '#708aba' : '#ddd3b7')
      b(x - v, y - i, 0.61 * v, 1, k ? '#ea6241' : '#fff4cb')
      b(x + v * 0.42, y - i, 0.58 * v, 1, k ? '#802b39' : '#465982')
    }
    b(x - 2, y - h * 0.15, 4, h * 0.15, ink)
    for (let j = 0.3; j < 0.91; j += 0.2) b(x - 1, y - h * j, 2, 4, ink)
    b(x - w, y - h - 2, 2 * w, 4, ink)
    b(x - w * 0.66, y - h - w, 1.32 * w, w, red)
    b(x - w * 0.57, y - h - w + 1, 1.14 * w, w - 4, cream)
    b(x, y - h - w, 1, w, ink)
    l(x, y - h - w - 6, x - w, y - h - w, ink, 2)
    l(x, y - h - w - 6, x + w, y - h - w, ink, 2)
    b(x - w, y - h - w, 2 * w, 2, red)
    b(x, y - h - w - 12, 1, 8, ink)
    if (t.dark || t.dusk) halo(x, y - h - w * 0.6, h * 0.53, '#ffe094')
  }
  function boat(p: ReturnType<typeof paint>, x: number, y: number, w: number, t: ReturnType<typeof palette>) {
    const { b, l, r, halo } = p
    const h = w * 0.2
    l(x - w * 0.27, y - h * 2.1, x - w * 0.27, y, ink)
    l(x - w * 0.27, y - h * 2.1, x + w * 0.3, y - h * 0.6, ink)
    b(x - w * 0.31, y - h * 1.9, w * 0.08, 3, t.snow)
    b(x - w * 0.4, y - h * 1.5, w * 0.32, h, '#e0d7b5')
    b(x - w * 0.42, y - h * 1.48, w * 0.36, 2, ink)
    for (let i = 0; i < w * 0.3; i += 5) b(x - w * 0.39 + i, y - h * 1.35, 3, h * 0.27, t.dark ? yellow : ink)
    b(x - w * 0.02, y - h * 1.7, w * 0.16, h * 1.2, red)
    b(x - w * 0.025, y - h * 1.73, w * 0.18, 3, ink)
    b(x - w * 0.02, y - h * 1.31, w * 0.16, 3, cream)
    for (let i = 0; i <= h * 0.55; i++) {
      const size = w * 0.4 + i * 0.78
      b(x - size, y - i, 2 * size, 1, i < 0.18 * h ? '#ad483d' : '#132c45')
    }
    b(x - w * 0.46, y - h * 0.62, w * 0.92, 2, yellow)
    for (let i = 0; i < 6; i++) b(x - w * 0.43 + i * w * 0.135, y - h * 0.41, 2, 2, t.snow)
    for (let i = 0; i < 21; i++) b(x - w * 0.5 + r(w), y + r(5), r(6), 1, t.snow)
    if (t.dark) halo(x - w * 0.25, y - h * 1.1, h * 1.45)
  }
  function bridge(p: ReturnType<typeof paint>, x: number, y: number, w: number, t: ReturnType<typeof palette>) {
    const { b, l } = p
    for (let i = -w; i <= w; i++) {
      const a = y - w * 0.42 + (i * i * 0.42) / w
      b(x + i, a, 1, 4, ink)
      b(x + i, a, 1, 2, '#4ba4d1')
      if (i % 6 === 0) l(x + i, a, x + i, y, ink)
      if (i % 3 === 0 && t.dark) b(x + i, a, 2, 1, cream)
    }
    b(x - w, y, 2 * w, 5, ink)
    b(x - w, y, 2 * w, 1, t.snow)
    for (let i = -w; i < w; i += 11) b(x + i, y - 1, 2, 1, yellow)
  }
  function reef(
    p: ReturnType<typeof paint>,
    x: number,
    y: number,
    w: number,
    h: number,
    t: ReturnType<typeof palette>
  ) {
    const { b, r, dot } = p
    for (let i = -w; i <= w; i++) {
      const f = 1 - (i / w) ** 2
      const height = max(1, f * h * (0.72 + sin(i * 0.22) * 0.09 + sin(i * 0.08) * 0.12) + r(2))
      b(x + i, y - height, 2, height, ink)
      b(x + i, y - height, 2, height * 0.52, '#394760')
      b(x + i, y - height, 2, r(2), t.shade)
    }
    for (let j = 0; j < w * 0.63; j++) {
      const d = (r() - 0.5) * w * 1.9
      const f = (1 - (d / w) ** 2) * h
      const size = 1 + r(min(w * 0.105, 9))
      const v = y - max(size * 0.4, r(f * 0.71))
      dot(x + d, v, size, max(1, size * 0.48), ink)
      dot(x + d + 1, v - 2, size * 0.83, max(1, size * 0.38), t.dark ? '#3b5067' : '#628098')
      b(x + d - size * 0.5, v - size * 0.45 - 2, size * r(1.16), 1, r() < 0.34 ? t.snow : t.shade)
      b(x + d, y + r(4), r(5), 1, t.shade)
    }
  }
  function landscape(
    p: ReturnType<typeof paint>,
    z: number,
    w: number,
    h: number,
    m: number,
    a: Air,
    t: ReturnType<typeof palette>,
    at: number
  ) {
    const { r, b, dot, g, halo, l } = p
    const { dark, dusk, sky, shade, hill, rail, city } = t
    const grad = g.createLinearGradient(0, 0, 0, m)
    sky.forEach((k, i) => grad.addColorStop(i * 0.5, k))
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    if (dark) for (let i = 0; i < w * 0.3; i++) b(r(w), r(m), 1, 1, r() < 0.7 ? '#ffffff86' : '#f8efde')
    const sun = w * (0.18 + 0.65 * (((at / 3600 + 18) % 12) / 12))
    const rise = m * (dusk ? 0.66 : 0.34)
    halo(sun, rise, 52, dark ? '#8597ff' : '#ffd27b')
    dot(sun, rise, 11, 11, dark ? '#fdedc5' : '#fff7cf')
    for (let i = 0; i < w / 20; i++) {
      const x = r(w),
        y = r(m * 0.68),
        n = r(43) + 16
      for (let j = 0; j < n; j++) {
        const dx = r(n * 2) - n
        dot(
          x + dx,
          y + sin(dx * 0.08) * 2 - r((n - abs(dx)) * 0.18),
          r(12) + 3,
          r(3) + 1,
          dark ? '#788acf19' : dusk ? '#ffd5ae23' : '#fff5e92b'
        )
      }
    }
    for (let k = 0; k < 3; k++) {
      let v = 0
      for (let x = 0; x < w; x++) {
        v = v * 0.92 + r(2) - 1
        const incline = hill || rail ? 0.57 : 0.19
        const y =
          m -
          max(
            0,
            incline * m * (sin(x * 0.013 + k * 3.8 + z) + sin(x * 0.026 - k) * 0.43 + 1.4) * (0.52 - k * 0.13) +
              v +
              sin(x * 0.1 + k) * 1.3
          )
        b(
          x,
          y,
          1,
          m - y + 1,
          dark
            ? ['#404e82', '#243c69', '#1a2e55'][k]
            : dusk
              ? ['#b28299', '#866f92', '#4d5680'][k]
              : ['#93aed1', '#678cb6', '#446c8c'][k]
        )
        if (y < m - 4 && r() < 0.18) b(x, y, 3, 1, k === 2 && r() < 0.3 ? yellow : shade)
        if (hill || rail) {
          if (k > 0 && r() < 0.45) b(x, y - r(8), 2, 10, k === 1 ? '#365878' : '#253d59')
        }
      }
    }
    for (let x = 0; x < w;) {
      const width = r(20) + 8
      if (city || x < w * 0.34 || x > w * 0.83 || hill || rail) {
        const height = (r() + 0.15) * (city ? m * 0.73 : hill || rail ? m * 0.17 : m * 0.14)
        house(p, x, m, width, height, t)
      }
      x += width + 1
    }
    if (hill || rail) {
      b(0, m, w, h, dark ? '#3b527b' : '#7799bd')
      for (let row = 0; row < 4; row++) {
        const height = m + (h - m) * (0.13 + row * 0.22)
        for (let x = 0; x < w; x++) {
          const y = height + sin(x * 0.014 + row) * 18 + sin(x * 0.037 - z) * 3
          b(x, y, 1, h - y, row % 2 ? t.shade : dark ? '#677e9e' : '#b0c9de')
          b(x, y, 1, r(2) + 2, t.snow)
          if (r() < 0.4) b(x, y + r(9), r(8), 1, '#cce2f9b3')
        }
        if (hill)
          for (let i = 0; i < w / 21; i++) {
            const x = r(w)
            pine(p, x, height + sin(x * 0.014 + row) * 18, r(16) + 22, t)
          }
      }
      for (let i = 0; i < 560; i++) b(r(w), m + r(h - m), r(25), r(4), r() < 0.5 ? shade : '#2542664d')
      if (rail && z === 12) {
        for (let j = 0; j < 2; j++) b(0, m + j * 11, w, 2, ink)
        for (let x = 0; x < w; x += 53) {
          b(x, m - 13, 52, 15, red)
          b(x, m - 16, 51, 4, shade)
          b(x, m - 4, 51, 3, dusk ? yellow : cream)
          for (let n = 0; n < 5; n++) b(x + 4 + n * 9, m - 10, 7, 5, dark ? yellow : ink)
        }
      }
      if (z === 16) {
        b(0, m, w, 25, '#344256')
        for (let i = 0; i < w; i += 17) b(i, m + 16, 10, 1, '#f5cc73')
        for (let x = 0; x < w; x += 107) {
          b(x, m - 10, 86, 23, ink)
          b(x + 1, m - 9, 84, 21, x % 2 ? '#dd8c38' : teal)
          for (let i = 0; i < 7; i++) b(x + 3 + i * 11, m - 7, 9, 10, dark ? yellow : ink)
          b(x + 1, m + 6, 83, 2, cream)
          dot(x + 12, m + 12, 4, 4, ink)
          dot(x + 71, m + 12, 4, 4, ink)
        }
      }
      for (let i = 0; i < w / 14; i++) pine(p, r(w), m + 19 + r(15), r(29) + 15, t)
    } else {
      const sea = g.createLinearGradient(0, m, 0, h)
      sea.addColorStop(0, dark ? '#405788' : dusk ? '#d89584' : '#588baa')
      sea.addColorStop(0.47, dark ? '#162f57' : dusk ? '#4b5682' : '#245271')
      sea.addColorStop(1, '#142844')
      g.fillStyle = sea
      g.fillRect(0, m, w, h - m)
      for (let i = 0; i < (w * h) / 34; i++) {
        const y = r(h - m)
        b(r(w), m + y, 1 + r(3 + (13 * y) / h), r() < 0.91 ? 1 : 2, r() < 0.57 ? '#99c8ff49' : '#070e3148')
      }
      for (let j = 0; j < 28; j++) {
        const x = j ? r(w) : sun
        for (let i = 0; i < (j ? 20 : 190); i++) {
          const y = r((h - m) * (j ? 0.13 : 0.64))
          b(
            x + (r() - 0.5) * (y * 0.4 + 4),
            m + y,
            2 + r(y * 0.11),
            1,
            j ? (r() < 0.6 ? '#ffc38998' : '#96dbffb6') : '#ffdfa599'
          )
        }
      }
      const photo = a.subject?.[0] ?? ''
      if (city && !photo) bridge(p, w * 0.69, m + 4, w * 0.19, t)
      else if (!city && !['灯塔', '合影', '拖船', '风机'].includes(photo)) {
        boat(p, w * 0.32, m + 21, min(w * 0.16, 75), t)
        reef(p, w * 0.81, m + 8, w * 0.09, 19, t)
        beacon(p, w * 0.815, m - 5, min(m * 0.5, w * 0.115), t)
        for (let i = 0; i < 32; i++) b(w * 0.81 + r(13) - 7, m + 7 + r(30), r(6), 1, '#ffc995b8')
      }
    }
    const haze = max(0, 0.46 - a.w.visibility * 0.045)
    if (haze) {
      g.fillStyle = 'rgba(184,207,221,' + haze + ')'
      g.fillRect(0, 0, w, m + 15)
    }
    if (z === 1) {
      for (let j = 0; j < 2; j++) {
        const x = w * (0.12 + j * 0.066)
        b(x - 1, m - 60, 4, 60, ink)
        l(x - 19, m - 31, x, m - 50, ink, 2)
        l(x - 13, m - 51, x + 36, m - 68, ink, 2)
        l(x, m - 59, x + 36, m - 68, ink)
        l(x + 34, m - 66, x + 34, m - 36, ink)
        b(x - 7, m - 54, 14, 7, red)
        b(x - 6, m - 52, 4, 3, cream)
      }
    }
  }
  function person(
    p: ReturnType<typeof paint>,
    x: number,
    y: number,
    color: string,
    side = 1,
    step = 0,
    player = false
  ) {
    const { b, dot, l } = p
    dot(x, y, 12, 2, '#081a30a6')
    for (const i of [-1, 1]) {
      const d = i * step
      l(x + 3 * i - 2, y - 11, x + 3 * i + d - 2, y - 4, ink, 5)
      b(x + 3 * i + d - 3, y - 2, 7, 3, ink)
      b(x + 3 * i + d - 3, y - 2, 4, 1, '#965142')
    }
    dot(x, y - 15, 8, 10, ink)
    b(x - 7, y - 19, 15, 10, ink)
    b(x - 6, y - 20, 13, 10, color)
    b(x - 5, y - 20, 3, 9, '#ffecb568')
    b(x + 2 * side, y - 20, 1, 10, ink)
    b(x + 2 * side, y - 15, 1, 2, cream)
    b(x - 9 * side - 2, y - 20, 5, 10, ink)
    b(x - 9 * side - 1, y - 19, 3, 7, '#86654a')
    l(x - 4 * side - 2, y - 18, x - 5 * side - step - 2, y - 13, ink, 5)
    l(x - 4 * side - 1, y - 18, x - 5 * side - step - 1, y - 15, color, 3)
    b(x - 6, y - 22, 14, 4, ink)
    b(x - 6, y - 22, 13, 3, player ? '#3aa997' : '#cd522d')
    b(x - 6, y - 31, 14, 10, ink)
    b(x - 3 + side * 2, y - 30, 8, 8, '#efb071')
    b(x + side * 7, y - 26, 2, 3, '#eda477')
    b(x + side * 4, y - 28, 1, 3, ink)
    b(x + side * 5, y - 24, 2, 1, '#cc6852')
    dot(x, y - 32, 7, 5, ink)
    dot(x, y - 32, 6, 4, color)
    b(x - 8, y - 33, 17, 4, ink)
    b(x - 7, y - 32, 15, 2, color)
    for (let i = -6; i < 7; i += 3) b(x + i, y - 32, 1, 2, '#fff7bf75')
    if (player) {
      b(x - 2, y - 39, 4, 3, ink)
      b(x - 1, y - 39, 2, 2, cream)
      b(x - 1, y - 29, 8, 4, ink)
      b(x + 1, y - 28, 4, 2, cream)
      b(x - 4, y - 16, 8, 5, ink)
      dot(x + 1, y - 14, 2, 2, '#6999a0')
    }
  }
  const contours: Record<number, number[]> = {
    1: [0.69, 0.37, 0.44, 0.47, 0.736, 0.61],
    7: [0.646, 0.454, 0.502, 0.518, 0.793, 0.607],
    9: [0.71, 0.4, 0.46, 0.57, 0.772, 0.356],
    11: [0.55, 0.54, 0.43, 0.62, 0.79, 0.59],
    12: [0.697, 0.4, 0.43, 0.548, 0.78, 0.51],
    15: [0.62, 0.56, 0.482, 0.422, 0.79, 0.54],
    16: [0.597, 0.44, 0.438, 0.55, 0.747, 0.62],
    19: [0.554, 0.381, 0.45, 0.602, 0.79, 0.57],
    21: [0.62, 0.52, 0.409, 0.38, 0.76, 0.35],
    23: [0.687, 0.52, 0.498, 0.59, 0.76, 0.55],
  }
  function nodes(z: number, w: number, h: number) {
    const [e, u, uy, d, dy, f] = contours[z]
    const narrow = w < 467
    return [
      [0.119, e],
      [narrow ? 0.461 : u, narrow ? max(0.445, uy) : uy],
      [narrow ? 0.526 : d, dy],
      [0.865, narrow ? max(f, 0.47) : f],
    ].map(([x, y]) => [round(x * w), round(y * h)])
  }
  function path(z: number, w: number, h: number, start: number, finish: number, f: number) {
    const points = nodes(z, w, h),
      [x, y] = points[start],
      [u, v] = points[finish]
    const low = start === 2 || finish === 2
    const k = sin(f * Math.PI)
    return [
      round(x + (u - x) * f),
      round(
        y +
          (v - y) * f +
          k * (low ? 0.038 : -0.028) * h +
          k * 3 * sin(f * Math.PI * 2) * (start > finish ? -1 : 1)
      ),
    ]
  }
  function board(
    p: ReturnType<typeof paint>,
    z: number,
    w: number,
    h: number,
    a: Air,
    t: ReturnType<typeof palette>,
    i: number,
    j: number
  ) {
    const { r, b, dot } = p
    const low = i === 2 || j === 2
    const stairs = i === 1 && j === 2
    const points = nodes(z, w, h)
    const dx = points[j][0] - points[i][0]
    if (stairs) {
      const dy = points[j][1] - points[i][1]
      for (let y = 0; y < dy; y++) {
        const [x, v] = path(z, w, h, i, j, y / dy)
        b(x - 16, v, 33, 6, ink)
        b(x - 14, v, 29, 5, y % 5 === 1 ? t.snow : y % 5 < 3 ? t.shade : '#465672')
        b(x - 6, v, 2, 1, '#484c6388')
        if (y % 20 === 1) b(x - 15, v - 7, 2, 14, ink)
      }
      return
    }
    for (let x = 0; x <= dx; x++) {
      const [u, v] = path(z, w, h, i, j, x / dx)
      const deep = low && !t.hill && !t.rail
      if (!deep) {
        const d = 22 + max(0, round(sin((x + z * 2) * 0.052) * 8)) + round(2 + sin(x * 0.41) * 1.8)
        b(u, v - 4, 1, d + 7, ink)
        for (let row = 0; row < 4; row++) {
          const block = floor((x + row * 9) / 18)
          const offset = (x + row * 9) % 18
          const height = min(5, d - 11 - row * 6)
          if (height > 0) {
            b(
              u,
              v + 16 + row * 6,
              1,
              height,
              offset === 0 ? ink : (block * 11 + row * 7) % 5 === 1 ? '#3a485d' : '#2d3d54'
            )
            if (offset && r() > 0.17) b(u, v + 16 + row * 6, 1, 1, '#7583a189')
            if (r() > 0.8) b(u, v + 17 + row * 6, 1, 1, '#132338')
          }
        }
        if (r() < 0.2) b(u, v + d + 4, r(6), 1, t.hill ? t.snow : '#a1ccef92')
      } else if (x % 30 < 7) {
        b(u, v, 1, 40, ink)
        if (x % 30 === 2) b(u, v, 1, 36, '#6c5360')
        if (x % 30 === 4) b(u - 3, v + 32, 11, 1, t.shade)
      }
      b(u, v - 11, 1, 27, ink)
      b(u, v - 9, 1, 20, x % 9 === 0 ? '#473c43' : low ? '#986555' : '#717689')
      b(u, v + 10, 1, 3, low ? '#563841' : '#464962')
      b(u, v + 6, 1, 4, t.shade)
      b(u, v - 12, 1, r(6) + 2, t.shade)
      b(u, v - 12 - r(2), 1, r(4) + 1, t.snow)
      if (r() < 0.66) b(u, v + 6 + r(2), 1, 2, t.snow)
      if (x % 24 === 0) {
        b(u - 1, v - 27, 3, 20, ink)
        b(u - 1, v - 26, 1, 17, '#b99a7d')
        b(u - 2, v - 27, 5, 2, t.snow)
      }
      b(u, v - 23 + sin(((x % 24) / 24) * Math.PI) * 4, 1, 2, ink)
      if (x % 38 === 5) {
        b(u, v - 18, 4, 4, ink)
        b(u + 1, v - 17, 2, 2, yellow)
      }
      if (r() < 0.65) b(u, v + r(14) - 8, r(7), 1, r() > 0.5 ? '#1824486a' : '#ffdfb975')
      if (x % 8 === 2) b(u, v - 7, 1, 14, '#161d3244')
      if (low && a.high) {
        b(u, v - 5, 1, 21, '#204d73cd')
        b(u, v + r(14) - 5, r(5), 1, '#a0daed')
      }
    }
    if (!t.rail && !t.hill && dx > 130) {
      const [x, y] = path(z, w, h, i, j, i ? 0.29 : 0.72)
      dot(x, y + 16, 8, 8, ink)
      dot(x, y + 16, 7, 7, '#c75330')
      b(x - 2, y + 10, 4, 13, cream)
      b(x - 6, y + 14, 13, 4, cream)
      dot(x, y + 16, 4, 4, ink)
      b(x - 2, y + 12, 5, 1, '#6b3f4e')
      b(x - 8, y + 10, 2, 11, '#936b54')
    }
    if (low && a.block) {
      for (const f of [0.23, 0.77]) {
        const [x, y] = path(z, w, h, i, j, f)
        b(x - 12, y - 14, 3, 18, ink)
        b(x + 10, y - 14, 3, 18, ink)
        for (let n = 0; n < 6; n++) b(x - 14 + n * 5, y - 14, 5, 5, n % 2 ? cream : red)
      }
    }
    if (!low && dx > 150) {
      const [x, y] = path(z, w, h, i, j, 0.56)
      lamp(p, x, y - 9, 41, t)
    }
  }
  function hut(p: ReturnType<typeof paint>, x: number, y: number, t: ReturnType<typeof palette>) {
    const { b, r, halo } = p
    b(x - 31, y - 38, 63, 40, ink)
    for (let i = 0; i < 12; i++) b(x - 29 + i * 5, y - 37, 4, 37, i % 2 ? '#804239' : '#924f39')
    b(x - 31, y - 24, 63, 3, ink)
    b(x - 28, y - 31, 57, 21, ink)
    for (let j = 0; j < 5; j++) {
      b(x - 26 + j * 11, y - 29, 9, 17, '#dc7940')
      b(x - 26 + j * 11, y - 29, 9, r(8) + 6, '#ffc164')
      b(x - 26 + j * 11, y - 27, 9, 4, '#ffdda0')
    }
    b(x - 30, y - 14, 60, 2, ink)
    b(x - 30, y - 10, 60, 1, t.snow)
    b(x - 20, y - 12, 6, 2, red)
    for (let i = 0; i < 12; i++) {
      b(x - 39 + i * 2, y - 36 - i, 79 - 4 * i, 2, ink)
      b(x - 37 + i * 2, y - 37 - i, 75 - 4 * i, 1, i < 4 ? '#2b4e66' : t.shade)
    }
    for (let i = -35; i < 35; i++) b(x + i, y - 49 + max(0, (abs(i) - 14) * 0.52), 1, 2 + r(3), t.snow)
    b(x - 25, y - 58, 7, 15, ink)
    b(x - 26, y - 58, 9, 3, t.shade)
    halo(x, y - 25, 36)
    b(x - 13, y - 57, 28, 12, ink)
    b(x - 12, y - 56, 26, 10, teal)
    b(x - 6, y - 54, 13, 6, cream)
    b(x - 4, y - 55, 5, 2, cream)
    p.dot(x, y - 51, 2, 2, teal)
  }
  function tripod(p: ReturnType<typeof paint>, x: number, y: number) {
    const { b, l, dot } = p
    l(x, y - 17, x - 6, y - 1, ink, 2)
    l(x, y - 17, x + 7, y - 1, ink, 2)
    b(x - 1, y - 17, 2, 18, ink)
    b(x - 8, y - 26, 18, 12, ink)
    b(x - 7, y - 25, 16, 4, '#a9d2db')
    b(x - 5, y - 28, 6, 3, ink)
    b(x + 5, y - 24, 3, 2, yellow)
    dot(x, y - 20, 5, 5, '#b5854e')
    dot(x, y - 20, 4, 4, ink)
    dot(x, y - 20, 2, 2, teal)
    b(x - 2, y - 22, 2, 2, cream)
  }
  function shore(s: State, w: number, h: number) {
    const z = s.loc,
      a = deps.Hike.air(s)
    const t = palette(z, a, s.t)
    const c = canvas(w, h),
      p = paint(c, 981 + 53 * z)
    const { b, r, dot, l } = p
    const m = round(h * 0.338)
    landscape(p, z, w, h, m, a, t, s.t)
    const points = nodes(z, w, h)
    const [[ex, ey], [ux, uy], [dx, dy], [fx, fy]] = points
    function rocks(x: number, y: number, width: number, height: number) {
      const base = y + height
      reef(p, x, base, width, height * 1.36, t)
      for (let i = 0; i < width * 0.075; i++) {
        const q = (r() - 0.5) * width
        const size = 3 + r(12)
        reef(p, x + q, base - r(height * 0.5), size, size, t)
      }
    }
    rocks(ex - 6, ey + 16, ex + 28, 64)
    rocks(fx + 13, fy + 7, w - fx + 17, 56)
    rocks(ux, uy + 6, min(w * 0.13, 70), 35)
    if (t.hill || t.rail) rocks(dx, dy + 10, 70, 42)
    for (let i = 0; i < 8; i++) {
      pine(p, r(ex), ey - 6, r(52) + 35, t)
      pine(p, fx + 12 + r(w - fx), fy - 13, r(64) + 41, t)
    }
    if (t.hill) {
      for (let i = 0; i < w / 15; i++) {
        const x = r(w)
        if (abs(x - dx) < 25) continue
        pine(p, x, dy + 23 - r(30), r(51) + 27, t)
      }
      if (z === 9) {
        l(0, m - 4, w, m - 71, ink)
        for (const x of [w * 0.22, w * 0.655]) {
          const y = m - 4 - (x / w) * 67
          b(x - 1, y, 2, 11, ink)
          b(x - 10, y + 8, 20, 13, ink)
          b(x - 9, y + 9, 18, 10, '#e98a3e')
          b(x - 8, y + 10, 16, 5, t.dark ? yellow : '#364a67')
          b(x, y + 10, 1, 5, ink)
        }
      }
    } else if (a.tidal) {
      for (let i = 0; i < 24; i++) {
        const x = r(w),
          v = m + 28 + r(h * 0.32)
        if (i < 12 && a.level < 0.72) reef(p, x, v, r(18) + 12, 16 * (1 - a.level), t)
        if (i % 3 === 1) {
          b(x, v - 6, 3, 8, ink)
          dot(x + 1, v - 3, 3, 2, i % 2 ? red : yellow)
          b(x - 3, v + 1, 8, 1, t.snow)
        }
      }
      if (z === 11)
        for (let j = 0; j < 3; j++) {
          const x = w * (0.37 + j * 0.14),
            y = m - (2 - j) * 7 - 24
          b(x - 1, y, 2, m - y, t.snow)
          for (let n = 0; n < 3; n++) l(x, y, x + sin(n * 2.094 + j) * 22, y + cos(n * 2.094 + j) * 22, t.snow, 2)
          dot(x, y, 2, 2, red)
        }
      if (z === 19)
        for (let j = 0; j < 5; j++) {
          const x = w * 0.32 + j * 16
          dot(x, m + 42, 7, 5, ink)
          b(x - 5, m + 37, 11, 2, t.shade)
          b(x - 3, m + 34, 6, 4, cream)
        }
    }
    for (const [i, j] of deps.Hike.routes) board(p, z, w, h, a, t, i, j)
    for (let i = 0; i < 4; i++) {
      const [x, y] = points[i]
      const size = min(43, w * 0.094)
      dot(x, y + 8, size, 13, ink)
      dot(x, y + 3, size, 13, '#675146')
      dot(x, y, size, 13, t.shade)
      dot(x, y - 2, size - 1, 11, t.snow)
      for (let j = -size + 4; j < size - 5; j += 5) b(x + j, y + 3, 4, 2, '#3d526486')
      if (i) tripod(p, x + 13, y - 1)
    }
    hut(p, ux - 7, uy - 12, t)
    if (z === 1 || z === 11 || z === 23) {
      const x = ux - 47
      b(x, uy - 76, 2, 72, ink)
      if (z === 1) {
        for (let i = 0; i < 29; i++) {
          const a = abs(cos(i * 0.073)) * 6
          b(x - i, uy - 68 - a, 1, 2 * a, ink)
          b(x - i, uy - 67 - a, 1, max(1, 2 * a - 2), i % 8 === 1 ? cream : teal)
        }
        dot(x - 4, uy - 69, 2, 2, cream)
      } else {
        b(x - 12, uy - 74, 25, 15, ink)
        b(x - 11, uy - 73, 23, 13, teal)
        const d = a.west ? -1 : 1
        l(x - d * 7, uy - 67, x + d * 6, uy - 67, cream, 2)
        for (const side of [-1, 1]) l(x + d * 4, uy - 67 + 4 * side, x + d * 8, uy - 67, cream, 2)
      }
    }
    if (t.hill || t.rail) {
      b(ux - 47, uy - 15, 21, 8, '#694136')
      b(ux - 50, uy - 17, 24, 3, yellow)
      b(ux - 45, uy - 10, 3, 9, ink)
      b(ux - 31, uy - 10, 3, 9, ink)
      if (t.hill) for (let i = 0; i < 5; i++) dot(ux - 44 + i * 4, uy - 19, 2, 2, i % 2 ? cream : red)
      if (t.rail) {
        b(ux - 44, uy - 57, 2, 41, ink)
        dot(ux - 43, uy - 52, 9, 9, ink)
        dot(ux - 43, uy - 52, 7, 7, cream)
        l(ux - 43, uy - 52, ux - 41, uy - 57, ink)
        l(ux - 43, uy - 52, ux - 47, uy - 52, ink)
      }
    }
    if (z === 7 || z === 19 || z === 15) {
      const pole = dx - 39
      const height = z === 15 ? 41 : round(50 - a.level * 16)
      b(pole - 2, dy - height, 6, height, ink)
      for (let i = 0; i < height - 3; i += 5) b(pole - 1, dy - height + i, 4, 5, i % 10 === 0 ? red : cream)
      b(pole - 4, dy - height, 10, 2, t.snow)
      b(pole - 9, dy, 17, 2, t.snow)
    }
    lamp(p, ex - 22, ey - 8, 58, t)
    lamp(p, fx + 16, fy - 13, 59, t)
    b(ex + 16, ey - 54, 3, 54, ink)
    b(ex + 17, ey - 53, 1, 53, '#8f7772')
    b(ex + 10, ey - 31, 25, 9, ink)
    b(ex + 11, ey - 30, 23, 7, teal)
    l(ex + 16, ey - 27, ex + 28, ey - 27, cream)
    l(ex + 25, ey - 30, ex + 29, ey - 27, cream)
    l(ex + 25, ey - 24, ex + 29, ey - 27, cream)
    if (w > 420) {
      person(p, ux - 29, uy - 6, '#9d4441', 1)
      person(p, fx + 40, fy, '#267b88', -1)
      b(fx + 46, fy - 12, 10, 9, '#ac5538')
      b(fx + 46, fy - 11, 10, 2, '#f1d398')
    }
    const bottom = h * 0.98
    for (let j = 0; j < w; j += 46) rocks(j, bottom + sin(j) * 13, 42, 49)
    for (let j = 0; j < 38; j++) {
      const x = r(w),
        y = h - r(h * 0.055)
      for (let i = 0; i < 9; i++) l(x, y, x - 15 + r(26), y - 7 - r(28), r() < 0.5 ? '#172438' : '#594444')
    }
    pine(p, 6, h + 23, min(h * 0.34, w * 0.21), t)
    pine(p, w - 8, h + 21, min(h * 0.4, w * 0.21), t)
    return { c, p, t, a, z, w, h, points }
  }
  function flakes(p: ReturnType<typeof paint>, a: Air, w: number, h: number, t: number) {
    const { r, b } = p
    const snow = a.w.precip > 0.05
    if (!snow) return
    const count = min(1250, ((w * h) / 790) * (1 + a.w.precip))
    for (let i = 0; i < count; i++) {
      const y = r(h),
        x = r(w),
        rate = 0.4 + r()
      const v = (y + rate * t * 19) % h
      const u = (x + (a.west ? -1 : 1) * rate * t * (9 + a.w.gust * 4) + w * 99) % w
      b(
        u,
        v,
        rate > 0.98 ? 2 : 1,
        a.w.temp > 2 ? 4 : rate > 0.98 ? 2 : 1,
        rate > 0.92 ? '#ffffffcc' : '#d9eaff88'
      )
    }
  }
  function animate(
    c: HTMLCanvasElement,
    map: ReturnType<typeof shore>,
    pos: number[],
    phase: number,
    step: number,
    direction: number,
    peek = ''
  ) {
    const p = paint(c, 835)
    const { a, t, w, h, points } = map
    const { b, r, l, dot, g } = p
    g.drawImage(map.c, 0, 0)
    if (!(t.rail || t.hill)) {
      for (let i = 0; i < 80; i++) {
        const x = r(w),
          y = h * (0.34 + r(0.092))
        b(x + sin(phase + i) * 5, y, r(9), 1, '#ffeaba81')
      }
      if (t.dark && !t.city) {
        const x = w * 0.815,
          y = h * 0.338 - 5 - min(h * 0.169, w * 0.115) * 1.07
        for (let i = 2; i < 150; i++) {
          const d = round(i * (0.2 * sin(phase * 0.68)))
          b(x - i, y + d - i * 0.051, 1, 1 + i * 0.102, '#fffac21c')
        }
      }
    }
    const [[ex, ey], [ux, uy], [dx, dy]] = points
    const wind = a.west ? -1 : 1
    for (let j = 0; j < 24; j++) {
      const off = sin(j * 0.24 + phase * 6) * (2 + j * 0.075)
      b(
        ex + 17 + wind * j,
        ey - 54 + off + j * (0.22 - min(0.22, a.w.wind * 0.035)),
        2,
        6 - j * 0.079,
        j % 10 < 6 ? red : cream
      )
    }
    for (let i = 0; i < 13; i++) {
      const dr = (i * 3 + phase * 9) % 42
      dot(ux - 29 + wind * dr, uy - 70 - dr, 3 + dr * 0.17, 3 + dr * 0.18, '#d6ddf340')
    }
    for (let i = 0; i < 3; i++) {
      const x = dx - 22 - i * 11 + round(2 * cos(phase + i))
      const y = dy - 4 + i * 2 - (peek === 'bird' ? (i + 1) * 5 + sin(phase * 5) * 2 : 0)
      if (peek === 'bird') {
        l(x, y, x - 4, y - 6, t.snow, 2)
        l(x, y, x + 1, y - 8, t.snow, 2)
      }
      b(x - 2, y + 2, 1, 3, yellow)
      b(x + 1, y + 2, 1, 3, yellow)
      dot(x, y, 4, 2, ink)
      dot(x, y - 1, 4, 2, t.snow)
      dot(x + 3, y - 4, 2, 2, t.snow)
      b(x + 3, y - 5, 1, 1, ink)
      b(x + 5, y - 4, 3, 1, yellow)
    }
    for (let j = 0; j < 4; j++) {
      const x = (w * 0.61 + wind * phase * 7 + j * 14 + w * 100) % w,
        y = h * 0.175 + sin(j) * 10 + sin(phase + j) * 2
      const d = 2 + round(sin(phase * 5 + j) * 2)
      l(x - 4, y - d, x, y, ink)
      l(x, y, x + 5, y - d, ink)
    }
    if (peek === 'guide') {
      b(ux - 32, uy - 46, 2, 10, ink)
      b(ux - 31, uy - 46, 14, 9, cream)
      b(ux - 28, uy - 43, 9, 1, red)
      b(ux - 28, uy - 41, 5, 1, ink)
    }
    person(p, pos[0] - 6, pos[1] + 3, '#e57631', direction, step, true)
    if (a.w.temp < 4)
      dot(pos[0] + direction * 8 - 6 + sin(phase * 2) * 4, pos[1] - 22 + cos(phase * 2) * 2, 4, 2, '#e6fbff92')
    flakes(p, a, w, h, phase)
  }
  function detail(p: ReturnType<typeof paint>, q: Subject, x: number, y: number, t: ReturnType<typeof palette>) {
    const { b, l, dot, halo } = p
    const key = q.subject[0]
    switch (key) {
      case '灯塔':
        reef(p, x, y + 66, 56, 22, t)
        for (let i = 0; i < 36; i++) b(x - 49 + p.r(96), y + 51 + p.r(11), p.r(8), 2, t.shade)
        b(x + 11, y + 38, 22, 13, '#944432')
        b(x + 8, y + 36, 28, 3, ink)
        b(x + 10, y + 35, 22, 2, t.snow)
        b(x + 21, y + 42, 7, 5, yellow)
        beacon(p, x, y + 54, 52, t)
        if (t.dark) {
          for (let i = 1; i < 122; i++)
            b(x + i, y - 1 - i * 0.2, 1, 1 + i * 0.124, 'rgba(255,239,172,' + (122 - i) * 0.0018 + ')')
          halo(x, y - 1, 24, '#ffc856')
          for (let i = 0; i < 74; i++) b(x + p.r(14) - 7, y + 68 + p.r(32), p.r(6), 1, '#ffd76c90')
        }
        break
      case '拖船':
        boat(p, x, y + 29, 109, t)
        b(x - 2, y + 6, 18, 1, ink)
        b(x + 23, y + 11, 12, 3, t.shade)
        for (let i = 0; i < 4; i++) {
          b(x + i * 9, y + 10, 1, 6, ink)
          dot(x + i * 9, y + 18, 2, 2, ink)
        }
        for (let j = 0; j < 13; j++) {
          const dx = j * (q.west ? -1 : 1) * 2
          dot(x + 5 + dx, y - 10 - j * 1.2, 1 + j * 0.39, 1 + j * 0.24, '#dbddf037')
        }
        for (let j = 0; j < 96; j++)
          b(x - 42 + p.r(77), y + 30 + p.r(17), p.r(10), 1, j % 3 ? '#1f2b475d' : '#fa9f7166')
        if (t.dark) {
          b(x - 30, y - 18, 2, 2, yellow)
          halo(x - 29, y - 17, 11)
        }
        break
      case '拱桥':
        bridge(p, x, y + 34, 91, t)
        break
      case '水尺':
        for (let i = -4; i <= 5; i++) {
          b(x - 7, y + i * 9, 15, 10, ink)
          b(x - 6, y + i * 9, 13, 9, i % 2 ? red : cream)
          b(x - 6, y + i * 9 + 4, 4, 1, ink)
        }
        b(x - 14, y + 2, 9, 2, yellow)
        b(x + 10, y + 32, 28, 2, t.snow)
        break
      case '索道':
        l(x - 310, y - 78, x + 310, y + 27, ink, 2)
        b(x - 2, y - 29, 4, 18, ink)
        b(x - 23, y - 15, 46, 33, ink)
        b(x - 21, y - 13, 42, 29, '#e66b2a')
        b(x - 18, y - 9, 36, 14, '#274159')
        b(x - 14, y - 9, 4, 13, '#738dae')
        b(x, y - 9, 2, 14, ink)
        b(x - 22, y + 9, 44, 2, yellow)
        b(x - 22, y - 17, 44, 3, t.snow)
        break
      case '风机':
        b(x - 2, y, 5, 97, t.snow)
        for (let n = 0; n < 3; n++) {
          const angle = (2 * Math.PI * n) / 3
          l(x, y, x + 49 * cos(angle), y + 49 * sin(angle), ink, 4)
          l(x, y, x + 49 * cos(angle), y + 49 * sin(angle), t.snow, 3)
          l(x + 44 * cos(angle), y + 44 * sin(angle), x + 50 * cos(angle), y + 50 * sin(angle), red, 3)
        }
        dot(x, y, 5, 5, ink)
        dot(x, y, 4, 4, cream)
        break
      case '苹果':
        l(x - 164, y + 14, x + 92, y - 60, ink, 5)
        l(x - 12, y - 27, x, y, ink, 2)
        l(x - 38, y - 17, x - 31, y - 43, ink, 2)
        dot(x, y, 9, 8, '#91283c')
        dot(x - 2, y - 2, 7, 6, red)
        b(x - 5, y - 5, 3, 2, cream)
        dot(x, y - 10, 3, 4, ink)
        dot(x + 2, y - 14, 2, 2, ink)
        b(x + 3, y - 14, 3, 1, yellow)
        break
      case '手套':
        l(x - 220, y - 13, x + 190, y - 9, ink, 3)
        for (let i = 0; i < 2; i++) {
          const a = x + 28 * i - 16
          b(a - 4, y - 17, 9, 7, ink)
          b(a - 6, y - 9, 13, 21, red)
          b(a - 6, y - 8, 13, 3, cream)
          b(a + 4, y + 1, 6, 7, red)
          dot(a, y + 11, 6, 4, red)
        }
        break
      case '球门':
        for (const i of [-1, 1]) {
          b(x + 34 * i - 7, y - 12, 14, 27, ink)
          b(x + 34 * i - 6, y - 9, 12, 20, i === 1 ? teal : red)
          l(x + 34 * i - 8, y - 8, x + 34 * i - 10, y + 11, ink, 4)
          l(x + 34 * i + 5, y - 8, x + 34 * i + 8, y + 11, ink, 4)
        }
        dot(x, y + 9, 8, 8, ink)
        dot(x, y + 9, 7, 7, cream)
        dot(x, y + 10, 3, 3, ink)
        break
      case '鱼旗':
        b(x - 41, y - 42, 3, 120, ink)
        for (let i = 0; i < 60; i++) {
          const d = 11 * abs(cos(i * 0.034)) + 1
          b(x - 31 + i, y - d, 1, d * 2, ink)
          b(x - 31 + i, y - d + 1, 1, d * 2 - 2, i % 10 < 2 ? cream : teal)
        }
        dot(x - 24, y - 2, 4, 4, cream)
        dot(x - 25, y - 2, 2, 2, ink)
        l(x - 38, y, x - 31, y - 9, ink)
        l(x - 38, y, x - 31, y + 9, ink)
        break
      case '站钟':
      case '楼钟':
        b(x - 5, y, 10, 96, ink)
        dot(x, y, 22, 22, ink)
        dot(x, y, 19, 19, cream)
        for (let i = 0; i < 12; i++) b(x + 16 * sin(i * 0.5236), y + 16 * cos(i * 0.5236), 2, 2, ink)
        for (const [angle, size] of [
          [((q.w.at / 3600) * Math.PI) / 6, 9],
          [((q.w.at / 60) * Math.PI) / 30, 14],
        ]) {
          l(x, y, x + size * sin(angle), y - size * cos(angle), ink, 2)
        }
        dot(x, y, 2, 2, red)
        break
      case '列车':
      case '巴士':
        b(x - 70, y - 20, 110, 45, ink)
        b(x - 68, y - 18, 106, 39, red)
        b(x - 68, y - 14, 106, 21, '#203953')
        b(x + 5, y - 14, 2, 21, cream)
        for (let i = -65; i < 5; i += 12) b(x + i, y - 10, 9, 10, yellow)
        b(x - 69, y + 9, 107, 3, cream)
        b(x + 25, y + 15, 10, 4, cream)
        halo(x + 30, y + 17, 24)
        for (let i = -55; i < 29; i += 79) dot(x + i, y + 24, 6, 6, ink)
        break
      case '翻牌':
      case '零牌':
        b(x - 2, y - 14, 5, 67, ink)
        b(x - 25, y - 16, 50, 32, ink)
        b(x - 23, y - 14, 46, 28, teal)
        b(x - 23, y - 17, 46, 2, t.snow)
        if (key === '零牌') {
          dot(x, y, 8, 11, cream)
          dot(x, y, 5, 8, teal)
        } else {
          const wind = q.west ? -1 : 1
          l(x - 16 * wind, y, x + 13 * wind, y, cream, 3)
          for (const i of [-1, 1]) l(x + 7 * wind, y + 8 * i, x + 15 * wind, y, cream, 3)
        }
        break
      case '雪橇':
      case '藤椅':
      case '棋桌':
        for (let j = 0; j < 2; j++) {
          b(x - 19 + j * 34, y, 4, 19, ink)
          b(x - 23, y + 17, 49, 3, ink)
        }
        if (key === '藤椅')
          for (let i = 0; i < 12; i++) l(x - 18 + i * 3, y - 31, x - 13 + i * 3, y, '#ac6438', 2)
        else if (key === '棋桌') {
          for (let i = -18; i < 19; i += 8) dot(x + i, y - 4, 4, 4, i === 6 ? red : cream)
        } else {
          b(x - 15, y - 19, 29, 19, red)
          b(x - 11, y - 17, 21, 15, '#8d3332')
          b(x - 15, y - 13, 29, 2, cream)
        }
        b(x - 25, y, 50, 6, '#bc743b')
        b(x - 25, y + 5, 50, 2, ink)
    }
  }
  function paired(
    s: State,
    z: number,
    at: number,
    q: Subject,
    t: ReturnType<typeof palette>,
    c: HTMLCanvasElement,
    p: ReturnType<typeof paint>,
    x: number,
    y: number
  ) {
    const special = z === 7
    const distant = deps.Hike.subject(z, special ? 1 : 3, at)
    const close = deps.Hike.subject(z, z === 16 ? 2 : special ? 3 : 1, at)
    const m = y + (z === 1 ? 4 : special ? 25 : 31)
    landscape(p, z, 640, 400, m, q, t, at)
    detail(p, { ...q, subject: distant }, x - 54, y - 16, t)
    const next = canvas(640, 400),
      front = paint(next, z * 33)
    const { b, r } = front
    if (special) {
      for (let i = 0; i < 100; i++) b(x + r(100), y + 46 + r(30), r(7), 1, r() > 0.72 ? '#ffab5481' : '#7498cf75')
    } else {
      for (let i = 0; i < 640; i++) {
        b(i, y + 43 + sin(i * 0.03) * 3, 1, 160, '#333c55')
        b(i, y + 40 + sin(i * 0.03) * 3, 1, r(6) + 5, t.shade)
        b(i, y + 39 + sin(i * 0.03) * 3, 1, 2 + r(3), t.snow)
      }
    }
    detail(front, { ...q, subject: close }, x + 54, y + 14, t)
    flakes(front, q, 640, 400, 2)
    return { c, q, next }
  }
  function panorama(s: State, z: number, node: number, at: number) {
    const q = deps.Hike.viewfinder(s, node, at, z)
    const c = canvas(640, 400),
      p = paint(c, 571 + z * 7 + node)
    const t = palette(z, q, at),
      x = q.x + 320,
      y = q.y + 200
    if (node === 4) return paired(s, z, at, q, t, c, p, x, y)
    const key = q.subject[0]
    const m = key === '灯塔' ? y + 57 : key === '拖船' ? y - 8 : node === 1 ? y + 36 : 149
    landscape(p, z, 640, 400, m, q, t, at)
    const { b, r, dot, l } = p
    if (node === 2 || !['灯塔', '拖船', '拱桥', '风机', '索道'].includes(key)) {
      for (let i = 0; i < 640; i++) {
        const height = y + 16 + (sin(i * 0.023) + 1) * 6
        b(i, height, 1, 400 - height, t.shade)
        b(i, height, 1, 7 + r(4), t.snow)
        if (r() < 0.6) b(i, height + r(20), r(5), 1, t.snow)
        if (r() < 0.12) b(i, height + r(6), r(4), 1, ink)
      }
      if (node === 2)
        for (let j = 0; j < 38; j++) {
          const a = r(640)
          if (abs(a - x) < 55) continue
          const v = y + 25 + r(70)
          dot(a, v, 8 + r(8), 3 + r(5), ink)
          b(a - 6, v - 4, 13, 3, t.snow)
        }
      if (key === '雪橇' || key === '手套') person(p, x - 52, y + 16, teal, 1)
    }
    detail(p, q, x, y, t)
    for (let j = 0; j < 4; j++) {
      const k = x - 67 + j * 12,
        v = y - 45 - r(13)
      l(k - 5, v - 2, k, v, ink)
      l(k, v, k + 4, v - 3, ink)
    }
    if (key === '灯塔' || key === '风机' || key === '拖船') {
      const side = x < 320 ? 1 : -1
      for (let j = 0; j < 6; j++) reef(p, x + side * (104 + j * 17), y + 104 + r(8), 25, 20, t)
      for (let i = 0; i < 34; i++) b(x + side * (65 + r(86)), y + 69 + r(35), r(6), 1, t.snow)
    }
    flakes(p, q, 640, 400, 4)
    return { c, q }
  }
  function expose(
    c: HTMLCanvasElement,
    pan: { c: HTMLCanvasElement; q: Subject; next?: HTMLCanvasElement },
    lens: readonly number[]
  ) {
    const [x, y, f, ev, rail] = lens
    const p = paint(c, 0)
    const { g, b } = p
    const d = abs(pan.q.focus - f)
    const size = d < 6 ? 1 : 1 + min(4, d / 14)
    const w = round(320 / size),
      h = round(200 / size)
    g.drawImage(pan.c, x + 160, y + 100, 320, 200, 0, 0, w, h)
    if (pan.next)
      g.drawImage(pan.next, x + 160 + round((pan.q.slide - rail) * 1.33), y + 100, 320, 200, 0, 0, w, h)
    if (d >= 6) {
      g.drawImage(c, 0, 0, w, h, 0, 0, 320, 200)
      g.globalAlpha = 0.4
      g.drawImage(c, 0, 100, 320, 100, d * -0.063, 100, 320, 100)
      g.globalAlpha = 1
    }
    const diff = ev - pan.q.light
    if (diff)
      b(0, 0, 320, 200, 'rgba(' + (diff < 0 ? '4,9,28' : '255,245,213') + ',' + min(0.72, abs(diff) * 0.13) + ')')
  }
  function metal(c: HTMLCanvasElement) {
    const w = (c.width = round(c.clientWidth / 1.9))
    const h = (c.height = round(c.clientHeight / 1.9))
    const { b, dot, l, r } = paint(c, 891)
    function screw(x: number, y: number) {
      dot(x, y, 3, 3, '#08121c')
      dot(x, y - 1, 2, 2, '#9babb3')
      l(x - 1, y, x + 1, y - 2, '#20344b')
    }
    b(4, 3, w - 8, h - 3, ink)
    b(1, 6, w - 2, h - 11, '#070f1c')
    b(5, 1, w - 10, h - 5, '#405064')
    b(3, 4, w - 6, h - 9, '#5c6c79')
    b(6, 2, w - 12, 2, '#bdc3bb')
    b(3, 7, w - 6, h - 16, '#364358')
    b(3, 13, w - 6, h - 36, '#152031')
    b(4, h - 11, w - 8, 4, '#637080')
    b(5, h - 8, w - 10, 1, '#9ba5a2')
    b(4, h - 6, w - 8, 1, '#243142')
    for (let i = 0; i < w * h * 0.33; i++) {
      const x = r(w - 12) + 6,
        y = r(h - 14) + 6
      if (y < h - 24 && y > 12) b(x, y, 1 + r(1.1), 1, r() < 0.5 ? '#53667456' : '#050c1c70')
      else b(x, y, r(6), 1, r() < 0.65 ? '#fff2b626' : '#101a276b')
    }
    for (const x of [9, w - 10]) {
      screw(x, 9)
      screw(x, h - 14)
      b(x - 3, 17, 6, 3, '#07111c')
      b(x - 2, 18, 4, 1, '#65717b')
    }
    if (w > 282) {
      for (let j = 0; j < 9; j++) {
        b(16, h * 0.49 + j * 4, 22, 3, ink)
        b(16, h * 0.49 + j * 4, 22, 1, '#43536a')
        b(16, h * 0.49 + j * 4 + 2, 22, 1, '#05101c')
      }
      b(16, h * 0.33 - 15, 24, 29, '#22334a')
      b(17, h * 0.33 - 14, 22, 26, '#0b1320')
      dot(27, h * 0.33 - 2, 8, 8, '#344b65')
      dot(27, h * 0.33 - 3, 6, 6, '#15283f')
      dot(27, h * 0.33 - 3, 3, 3, '#cd5433')
      b(26, h * 0.33 - 5, 2, 1, cream)
      for (const x of [1, w - 4]) {
        b(x, 36, 3, h - 96, '#182232')
        for (let y = 37; y < h - 60; y += 3) b(x, y, 3, 1, '#668188')
      }
    }
  }
  function dial(c: HTMLCanvasElement, value: number, ok: boolean) {
    const { b, l, dot } = paint(c, 1)
    const mid = 34
    dot(mid, 36, 28, 28, '#050c19')
    dot(mid, 34, 27, 27, '#9e8d76')
    dot(mid, 34, 26, 26, ink)
    for (let i = 0; i < 84; i++) {
      const a = (i * Math.PI) / 42
      l(mid + 24 * sin(a), mid - 24 * cos(a), mid + 27 * sin(a), mid - 27 * cos(a), i % 2 ? '#6d716e' : '#101725')
    }
    dot(mid, 33, 23, 23, '#aaac9e')
    dot(mid, 34, 23, 22, '#434d60')
    dot(mid, 34, 20, 20, ink)
    dot(mid, 34, 19, 19, '#202f40')
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.54
      l(
        mid + 29 * sin(a),
        mid - 29 * cos(a),
        mid + 32 * sin(a),
        mid - 32 * cos(a),
        i === value ? yellow : '#93a7ae',
        i === 0 ? 2 : 1
      )
    }
    const a = value * 0.54
    l(mid + 12 * sin(a), mid - 12 * cos(a), mid + 22 * sin(a), mid - 22 * cos(a), ok ? '#78f3c5' : yellow, 2)
    b(mid - 1, 2, 3, 1, cream)
  }
  function gloves(c: HTMLCanvasElement, holder: HTMLElement) {
    const w = (c.width = round(c.clientWidth / 2))
    const h = (c.height = round(c.clientHeight / 2))
    const { b, dot, l, r } = paint(c, 739)
    const extent = min(h * 0.19, w * 0.12, 58)
    for (const sign of [-1, 1]) {
      const padding = min(w * 0.37, max(0, (c.clientWidth - holder.clientWidth) / 4 - extent * 1.1))
      const x = w * 0.5 + sign * (w * 0.5 - extent * 0.32 - padding),
        y = h - extent
      const tint = '#497481'
      const palm = sign === 1 ? '#355764' : '#30505d'
      const edge = extent * 0.055
      function wool(a: number, v: number, d: number, w: number, radius: number, color: string, trim = false) {
        for (let i = 0; i <= 32; i++)
          dot(
            x - sign * extent * (a + ((d - a) * i) / 32),
            y + extent * (v + ((w - v) * i) / 32),
            radius * extent,
            radius * extent,
            color
          )
        if (trim)
          l(
            x - sign * extent * (a + 0.05),
            y + extent * (v - radius + 0.04),
            x - sign * extent * (d + 0.05),
            y + extent * (w - radius + 0.04),
            '#71a1a1',
            max(1, round(edge))
          )
      }
      wool(0, 0.05, 0.3, 0.64, 0.49, ink)
      wool(0, 0.05, 0.3, 0.64, 0.435, palm)
      for (let i = 0; i < 3; i++) {
        wool(-0.34, -0.42 + i * 0.23, 0.2 - i * 0.07, -0.55 + i * 0.23, 0.151, ink)
        wool(-0.34, -0.42 + i * 0.23, 0.2 - i * 0.07, -0.55 + i * 0.23, 0.11, tint, true)
      }
      wool(0.23, 0.35, 0.71, -0.16, 0.275, ink)
      wool(0.23, 0.35, 0.71, -0.16, 0.225, tint, true)
      wool(0.18, 0.43, 0.53, 0.16, 0.172, palm)
      for (let i = 0; i < 120; i++)
        b(x + sign * (r(extent * 0.61) - extent * 0.42), y + r(extent * 0.57) + extent * 0.04, 1, 1, '#12274069')
      for (let j = 0; j < extent * 1.3; j++) {
        const xx = x - sign * (j - extent * 0.5)
        const yy = y + extent * 0.46 + j * 0.23
        b(xx, yy, 2, extent, ink)
        b(xx, yy + 3, 2, extent, j % 6 === 0 ? '#572f28' : '#884528')
        b(xx, yy + 9, 2, extent, '#c55b2c')
        b(xx, yy + 10, 2, 2, '#e48d45')
      }
    }
  }
  return { shore, nodes, path, animate, panorama, expose, metal, dial, gloves }
}
export type HikeArtApi = ReturnType<typeof createHikeArt>

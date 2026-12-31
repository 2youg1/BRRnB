import * as dates from './calendar.ts'
import { context2d } from './camp-pixel.ts'
import type { InnApi } from './inn'
import type { Box } from './room-elements'
export type State = Parameters<InnApi['profile']>[0] & { dream?: { kind: string; at: number } }
export type Profile = ReturnType<InnApi['profile']>
export type Item = Box & { key: string; label: string; tool: string; active: boolean }
type Paint = {
  R: (x: number, y: number, w: number, h: number, col: string) => void
  path: (col: string, ...coords: number[]) => void
  box: (x: number, y: number, w: number, h: number, col: string) => void
}
export type Hand = { x: number; y: number; shade?: number; alarm?: number; ghost?: (draw: Paint) => void }
type Page = { name: string; date: string; zone: number; room: number; x: number; y: number; selected: boolean }
export type Details = {
  money: string
  tried: number
  number: number
  offer: ReturnType<InnApi['offer']>
  held: boolean
  price: string
  custody: string
  book: Page[]
  count: number
  doors: number[]
  side?: number
  room?: number
  receipt?: string
  temp?: number
  urge?: string
  frost?: boolean
  sit?: number
  water?: ReturnType<InnApi['supply']>
  receiver?: boolean
  display?: number
  story?: string
  drawer?: boolean
}
export type Frame = {
  s: State
  scene: string
  items: Item[]
  hot: Details
  model: Profile | null
  motion: string
  stage: boolean
}
type Dependencies = {
  Inn: InnApi
  W: {
    weather(s: State): { temp: number; precip: number; wind: number; sky: string }
    power(s: State): { percent: number }
    daylight(s: State): boolean
  }
  Repose: { presets: readonly number[] }
  Shangnanze: { lodging(z: number): string }
  StreetCat: { home(s: State): boolean }
}
const ink = '#141a2a',
  black = '#081628',
  coal = '#212638',
  plum = '#43303b',
  oak = '#713b32',
  pine = '#9f5538',
  honey = '#dc8147',
  sand = '#d2b08a',
  ivory = '#ffedbf',
  pale = '#fff8dd',
  brass = '#ffbd55',
  red = '#942f32',
  rust = '#c55432',
  pool = '#69b7bc',
  mint = '#94f0d3',
  sea = '#3d7682',
  jade = '#254854'
const wood = [oak, pine, '#b96539', '#824232', '#a95831']
const fabrics = [
  ['#212941', '#313654', '#594853', '#87645b'],
  ['#24354a', '#28505b', '#397374', '#609389'],
  ['#46233a', '#6b2c40', '#903a42', '#ce6142'],
]
const names = ['临街', '背街', '顶楼']
const hem = (value: number) => 139 + value * 23
const gate = (i: number) => [126, 283, 440][i]
const hook = (i: number) => 239 + 121 * i
const clockX = 381,
  clockY = 154
const dial = (n: number) => [143 + Math.floor((n - 1) % 3) * 43, 120 + Math.floor((n - 1) / 3) * 38]
export function createInnArt(deps: Dependencies) {
  const paint = (canvas: HTMLCanvasElement, s: State, view: Frame, street: HTMLImageElement) => {
    const base = document.createElement('canvas')
    const width = (base.width = canvas.width),
      extra = (width - 600) / 2
    base.height = canvas.height = 360
    const stage = context2d(canvas)
    let g = context2d(base)
    g.translate(extra, 0)
    const animate: ((t: number, hand: Hand | null) => void)[] = []
    let seed = 6721 + s.loc
    const random = (n: number) => {
      seed = (seed * 48271) % 2147483647
      return Math.floor((seed * n) / 2147483647)
    }
    const { scene, model: p, hot, items } = view
    const c = s.innShift,
      r = s.innRoom
    const day = deps.W.daylight(s)
    const R = (x: number, y: number, w: number, h: number, col: string | CanvasGradient) => {
      g.fillStyle = col
      g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
    }
    const path = (col: string, ...coords: number[]) => {
      for (let j = 0; j < coords.length - 2; j += 2) {
        const [x, y, u, v] = coords.slice(j, j + 4),
          dx = u - x,
          dy = v - y,
          n = Math.max(Math.abs(dx), Math.abs(dy), 1)
        for (let i = 0; i <= n; i++) R(x + (dx * i) / n, y + (dy * i) / n, 1, 1, col)
      }
    }
    const polygon = (col: string, ...points: number[]) => {
      const n = points.length
      let low = 999,
        high = -999
      for (let i = 1; i < n; i += 2) {
        low = Math.min(low, points[i])
        high = Math.max(high, points[i])
      }
      for (let y = Math.floor(low); y <= Math.ceil(high); y++) {
        const hits = []
        for (let i = 0; i < n; i += 2) {
          const x1 = points[i],
            y1 = points[i + 1],
            x2 = points[(i + 2) % n],
            y2 = points[(i + 3) % n]
          if (y1 > y !== y2 > y) hits.push(Math.round(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)))
        }
        hits.sort((a, b) => a - b)
        for (let i = 0; i < hits.length; i += 2) R(hits[i], y, hits[i + 1] - hits[i] + 1, 1, col)
      }
    }
    const circle = (x: number, y: number, rx: number, ry: number, col: string) => {
      for (let v = -ry; v <= ry; v++) {
        const z = Math.round(rx * Math.sqrt(Math.max(0, 1 - (v * v) / (ry * ry))))
        R(x - z, y + v, 2 * z + 1, 1, col)
      }
    }
    const text = (
      x: number,
      y: number,
      str: string | number,
      col = ivory,
      size = 12,
      align: CanvasTextAlign = 'center'
    ) => {
      g.font = size + 'px "Fusion Pixel SC",sans-serif'
      g.fillStyle = col
      g.textAlign = align
      g.textBaseline = 'middle'
      g.fillText(String(str), x, y)
    }
    const box = (
      x: number,
      y: number,
      w: number,
      h: number,
      k: string,
      edge = ink,
      light = ivory,
      shade = coal
    ) => {
      R(x - 1, y - 1, w + 2, h + 2, edge)
      R(x, y, w, h, k)
      R(x, y, w, 1, light)
      R(x, y, 1, h, light)
      R(x + w - 2, y + 1, 2, h - 1, shade)
      R(x + 1, y + h - 2, w - 1, 2, shade)
    }
    const clip = (x: number, y: number, w: number, h: number, draw: () => void) => {
      g.save()
      g.beginPath()
      g.rect(x, y, w, h)
      g.clip()
      draw()
      g.restore()
    }
    const local = (x: number, y: number, zoom: number, draw: () => void) => {
      g.save()
      g.translate(x, y)
      g.scale(zoom, zoom)
      draw()
      g.restore()
    }
    const speck = (x: number, y: number, w: number, h: number, n: number, col: string, size = 1) => {
      for (let i = 0; i < n; i++) R(x + random(w), y + random(h), 1 + random(size), 1, col)
    }
    const shade = (x: number, y: number, w: number, h: number, col = '#08112365') => {
      for (let j = 0; j < h; j++) for (let i = j % 2; i < w; i += 2) R(x + i, y + j, 1, 1, col)
    }
    const glow = (x: number, y: number, r: number, color = '#ffc25230') => {
      const m = g.createRadialGradient(x, y, 0, x, y, r)
      m.addColorStop(0, color)
      m.addColorStop(1, color.slice(0, 7) + '00')
      R(x - r, y - r, 2 * r, 2 * r, m)
    }
    const beam = (x: number, y: number, w: number, h: number) => {
      polygon('#ffd78012', x - 13, y, x + 13, y, x + w, y + h, x - w, y + h)
      glow(x, y + 36, h, '#fea73432')
    }
    const plank = (x: number, y: number, w: number, h: number, vertical = false, kit = wood) => {
      box(x, y, w, h, kit[random(kit.length)], '#482838', '#fac47799', '#28162780')
      const n = Math.ceil((w * h) / 35)
      for (let i = 0; i < n; i++) {
        const u = x + random(w - 2) + 1,
          v = y + random(h - 2) + 1
        R(
          u,
          v,
          vertical ? 1 : Math.min(1 + random(25), w + x - u),
          vertical ? Math.min(1 + random(26), h + y - v) : 1,
          random(3) ? '#23153225' : '#ffcf8725'
        )
      }
      for (let i = 0; i < n / 15; i++) {
        const u = x + random(w - 4) + 2,
          v = y + random(h - 4) + 2
        circle(u, v, vertical ? 1 : 2, vertical ? 2 : 1, '#21142745')
        R(u, v, 1, 1, '#2718328c')
      }
    }
    const woodwork = (x: number, y: number, w: number, h: number, dx = 28, kit = wood) => {
      for (let a = 0; a < w; a += dx) plank(x + a, y, Math.min(dx, w - a), h, true, kit)
    }
    const boards = (x: number, y: number, w: number, h: number, dy = 24, kit = wood) => {
      for (let b = 0; b < h; b += dy) plank(x, y + b, w, Math.min(dy, h - b), false, kit)
    }
    const wall = (level = 216) => {
      R(-extra, 0, width, 360, '#764c40')
      const off = 20 * Math.ceil(extra / 20)
      for (let x = -off; x < 600 + extra; x += 20) {
        R(x, 0, 1, level, '#543237')
        R(x + 1, 0, 2, level, '#d0874d42')
        for (let y = x % 40 ? 6 : 17; y < level; y += 22) {
          path('#5b3538a6', x + 7, y, x + 10, y - 5, x + 13, y, x + 10, y + 5, x + 7, y)
          R(x + 9, y - 1, 3, 3, '#ffac6a48')
          path('#ffb35b49', x + 4, y - 5, x + 10, y - 10, x + 16, y - 5)
        }
      }
      speck(-extra, 0, width, level, width * 3, '#291b2945', 2)
      speck(-extra, 0, width, level, width, '#ffaf8030')
      R(-extra, 0, width, 14, '#17162490')
      R(-extra, 14, width, 11, '#18172959')
      shade(-extra, 25, width, 7, '#17122e50')
      plank(-extra, 0, width, 12)
      woodwork(-extra, level - 65, width, 65, 16)
      plank(-extra, level - 70, width, 8)
      plank(-extra, level - 8, width, 9)
      R(-extra, level - 65, width, 65, '#1b1a2a75')
      glow(305, 100, 271, '#ffb85549')
    }
    const floor = (level = 216) => {
      let y = level
      const colors = ['#3e2b34', '#563330', '#66382f', '#4a2f37']
      for (let i = 0; y < 360; i++) {
        const h = 7 + 3 * i
        plank(-extra, y, width, h, false, colors)
        for (let j = -8; j <= 8; j++) {
          const f = j + (i % 3) * 0.42
          const x = 300 + f * (78 + i * 15)
          path(ink, x, y, x + f * 15, y + h)
        }
        y += h
      }
      R(-extra, level, width, 12, '#0c102275')
      R(-extra, level + 12, width, 9, '#0c10223b')
      shade(-extra, level + 21, width, 4, '#130e2556')
    }
    function streetView(x: number, y: number, w: number, h: number, near: boolean, cols: number, part: number) {
      const z = s.loc
      const sw = street?.naturalWidth / 2,
        sh = Math.floor(street?.naturalHeight / 2)
      const u = sw * (z % 2),
        v = sh * ((z % 4) >> 1)
      R(x, y, w, h, '#294672')
      if (sw > 0) {
        const high = p && p.side === 2 && (near || scene === 'glass')
        const sourceH = high ? Math.floor(sh * 0.52) : near ? sh - 63 : sh - 2
        const sourceW = Math.min(sw - 3, Math.round((sourceH * w) / h))
        const offset = Math.max(
          0,
          Math.round((sw - sourceW) * (p?.side === 1 ? 0.16 : p?.side === 2 ? 0.75 : 0.55))
        )
        g.drawImage(street, u + offset, v + 1, sourceW, sourceH, x, y, w, h)
      }
      R(x, y, w, h, day ? '#bae7ff40' : '#04143347')
      if (!near) {
        R(x, y + h - 11, w, 11, '#202740')
        R(x, y + h - 12, w, 1, '#677ba6')
        speck(x, y + h - 11, w, 10, w * 0.3, '#febb6065', 4)
      }
      const inRoom = !!p && !!r && (scene === 'glass' || scene === 'chamber')
      if (inRoom && r.curtain) return
      const span = inRoom && p.side === 0 && z === 2 ? y + Math.round(h * 0.62) : 0
      const coach = inRoom && p.side === 0 && Math.abs(dates.minute(s) - p.min) < 17
      if (span) {
        const floor = y + h - 9
        for (const ratio of [0.32, 0.74]) {
          const a = x + Math.round(w * ratio)
          R(a - 6, span, 13, floor - span, '#252940')
          R(a - 4, span, 7, floor - span, '#4c5769')
          R(a - 4, span, 2, floor - span, '#87839a')
          polygon('#39435d', a - 16, span + 6, a + 16, span + 6, a + 8, span + 18, a - 8, span + 18)
          R(a - 13, span + 11, 26, 2, '#7d7c87')
          R(a - 6, span + 16, 13, 7, '#151e3270')
          for (let i = 0; i < 3; i++) R(a - 4, floor - 13 + i * 4, 7, 2, i % 2 ? ink : '#b88948')
        }
        R(x, span, w, 12, ink)
        R(x, span + 3, w, 2, '#5b6680')
        R(x, span + 5, w, 5, '#343e59')
        R(x, span + 8, w, 1, '#7786a1')
        R(x, span + 1, w, 2, sand)
        for (let i = 6; i < w - 4; i += 11) R(x + i, span - 6, 2, 7, coal)
        R(x, span - 6, w, 2, coal)
        R(x, span - 7, w, 1, '#c1cdec')
        for (let i = 3; i < w - 3; i += 16) R(x + i, span - 1, 6, 1, '#e4b374')
        for (const ratio of [0.21, 0.6]) {
          const a = x + Math.round(w * ratio)
          path(ink, a, span, a, span - 37, a + 4, span - 41, a + 18, span - 41)
          R(a + 7, span - 40, 12, 2, day ? sand : ivory)
          if (!day) glow(a + 13, span - 34, 22, '#ffb54392')
        }
        speck(x, span - 9, w, 3, w / 5, pale, 3)
      }
      if (inRoom && p.side === 1) {
        const room = scene === 'glass'
        const sy = y + Math.floor(h * 0.34)
        const dir = room ? 1 : 0.4
        path(ink, x, sy - 14 * dir, x + w * 0.38, sy, x + w * 0.72, sy - 2 * dir, x + w, sy - 15 * dir)
        for (let i = 0; i < 6; i++) {
          const u = x + Math.round(w * (0.17 + 0.13 * i))
          const v = sy - Math.round(Math.max(0, (i - 3) * 2, 7 - i * 3) * dir)
          const a = Math.round(31 * dir),
            b = Math.round((29 + random(18)) * dir)
          R(u, v, a, b, [jade, red, oak, sea, plum, sand][i])
          R(u + 2, v + 2, Math.round(a * 0.16), b - 4, '#ffeebe42')
          R(u + a - 5, v + 1, 3, b - 1, '#080d257a')
          R(u, v + b - 4, a, 2, '#d39f6186')
          R(u + 2, v - 3, 2, 5, sand)
          R(u + a - 6, v - 3, 2, 5, sand)
        }
        R(x, y, w, h, '#14244844')
      }
      if (inRoom && p.side === 2) {
        for (let j = 0; j < 3; j++) {
          const a = x + Math.floor(w * (0.28 + 0.29 * j))
          const b = y + h - Math.round(h * (0.5 + j * 0.11))
          const n = Math.round(w * 0.032)
          R(a, b, n, y + h - b, '#37415b')
          R(a + 2, b, Math.round(n * 0.42), y + h - b, '#9696a6')
          for (let i = 0; i < 2; i++) R(a, b + 5 + i * 12, n, 5, '#944349')
          R(a - 1, b, n + 2, 2, '#ddecff')
          glow(a, b, 24, '#fba58932')
        }
        R(x, y + h - 25, w, 25, '#20314c')
        R(x, y + h - 26, w, 4, '#abccf6')
        speck(x, y + h - 27, w, 5, w / 3, '#e5f9ff', 3)
      }
      const weather = deps.W.weather(s)
      const amount = weather.sky.includes('雪') ? 112 : weather.temp < 0 ? 212 : 490
      const flakes = Array.from({ length: Math.round((w * h) / amount) }, () => [
        random(w),
        random(h),
        1 + random(3),
      ])
      animate.push((t) =>
        clip(x + 1, y + 1, w - 2, h - 2, () => {
          g.beginPath()
          for (let i = 0; i < cols; i++) {
            const u = x + i * (part + 4)
            const l = Math.max(u + 2, scene === 'glass' ? 117 : scene === 'chamber' ? 353 : u)
            const end = Math.min(u + part - 2, scene === 'glass' ? 484 : scene === 'chamber' ? 458 : u + part)
            g.rect(l, y + 1, end - l, 19)
            g.rect(
              l,
              y + 23,
              end - l,
              scene === 'desk' || scene === 'phone' ? h * 0.35 : inRoom ? h - 31 : h - 81
            )
          }
          g.clip()
          if (span) {
            const q = x + w - ((Math.floor(t * 2.8) + Math.floor(w * 0.2)) % (w + 36))
            R(q, span - 10, 26, 7, '#35445e')
            R(q + 6, span - 13, 15, 5, '#41587b')
            R(q + 8, span - 12, 10, 3, '#cad7ce')
            R(q - 1, span - 8, 4, 2, ivory)
            R(q + 24, span - 8, 2, 2, red)
            glow(q - 4, span - 7, 11, '#ffe89d6b')
          }
          if (!near && coach) {
            const a = x + Math.floor(w * 0.49) - 88,
              b = y + h - 40
            box(a, b, 76, 29, '#305367', ink, '#cad9f1', black)
            R(a + 2, b + 1, 71, 3, '#a8bfe2')
            for (let i = 0; i < 6; i++) {
              R(a + 4 + i * 10, b + 6, 8, 11, i % 2 ? sand : '#ffde8b')
              R(a + 5 + i * 10, b + 11, 6, 6, '#39475996')
            }
            R(a + 65, b + 5, 8, 17, '#1e3144')
            R(a, b + 20, 65, 4, rust)
            R(a, b + 20, 65, 1, brass)
            R(a + 71, b + 22, 5, 3, ivory)
            for (const u of [a + 12, a + 58]) {
              circle(u, b + 29, 6, 6, ink)
              circle(u, b + 29, 3, 3, pool)
            }
            glow(a + 80, b + 23, 16, '#ffe89997')
            for (let j = 0; j < 5; j++) {
              const u = (t + 7 * j) % 28
              circle(a - u, b + 25 - Math.floor(u / 2), 2 + Math.floor(u / 5), 2 + Math.floor(u / 5), '#cdeaff36')
            }
          } else if (!near && inRoom && p.side === 0) {
            const a = x + ((Math.floor(t * 1.7) + Math.round(w * 0.52)) % (w + 42)) - 37,
              b = y + h - 19
            R(a, b, 32, 11, '#3a576c')
            R(a + 1, b - 1, 29, 2, '#c9ddef')
            for (let i = 0; i < 5; i++) R(a + 3 + i * 6, b + 2, 4, 4, i % 2 ? '#dbad6e' : '#ffe799')
            R(a, b + 7, 32, 2, '#d17337')
            R(a + 31, b + 7, 2, 1, pale)
            R(a + 4, b + 10, 4, 3, ink)
            R(a + 24, b + 10, 4, 3, ink)
            glow(a + 35, b + 8, 7, '#ffe99391')
          }
          if (inRoom && p.side === 2) {
            for (let i = 0; i < 3; i++) {
              const a = x + Math.round(w * (0.295 + 0.29 * i))
              const b = y + h - Math.round(h * (0.5 + i * 0.11))
              for (let j = 0; j < 7; j++) {
                const u = (t + j * 7) % 49
                const n = Math.round(2 + u * 0.18)
                circle(a + u * 0.8, b - u, n, n, '#b1cce952')
              }
            }
          }
          if (inRoom && p.side === 1 && r.hush < s.t && deps.Inn.noise(s, s.t)?.tag.startsWith('隔壁')) {
            glow(x + w * 0.34, y + h * 0.73, 60, ['#79dafa50', '#ffd1af40', '#b8d3ff37'][Math.floor(t / 5) % 3])
          }
          for (const [a, b, speed] of flakes) {
            const j = (b + t * speed * 0.75) % h
            const i = (((a + w + Math.sin((t + 2 * b) / 16) * 3 - t * speed * 0.32) % w) + w) % w
            R(x + i, y + j, speed > 2 ? 2 : 1, 1, speed > 1 ? '#effaffdb' : '#b3e1ff9f')
          }
        })
      )
    }
    function windowPane(x: number, y: number, w: number, h: number, cols = 2, near = false) {
      box(x - 7, y - 6, w + 14, h + 15, ink, black, honey)
      R(x, y, w, h, '#0d1b36')
      const gap = 4,
        part = Math.floor((w + gap) / cols) - gap
      streetView(x, y, w, h, near, cols, part)
      for (let i = 0; i < cols; i++) {
        const a = x + i * (part + gap)
        if (i) R(a - gap, y, gap, h, ink)
        R(a, y, 2, h, '#f3f9ff4d')
        R(a + part - 2, y, 2, h, '#05153480')
        R(a, y + h - 6, part, 6, '#c9e4fb6e')
        speck(a, y + h - 13, part, 12, Math.floor(w / 2), '#e4f1ffe5', 2)
        for (let j = 0; j < part / 5; j++) R(a + random(part), y, 1, 2 + random(8), '#fff8ec70')
        polygon('#d5f1ff18', a + 9, y + 8, a + 24, y + 8, a + 5, y + h - 20, a, y + h - 20)
        R(a, y + 20, part, 3, '#272737')
        R(a, y + 20, part, 1, '#7c8796')
        R(a + part, y, 1, h, '#a38b78')
      }
      plank(x - 10, y + h + 3, w + 20, 6)
      glow(x + w / 2, y + h, h, '#5d9fff2e')
    }
    function leaves(x: number, y: number, z = 1) {
      local(x, y, z, () => {
        for (let i = 0; i < 22; i++) {
          const h = 10 + random(28),
            a = random(47) - 23
          path('#262b29', 0, 0, a / 2, -h + 9, a, -h)
          polygon(
            ['#395234', '#64723c', '#3b6847', '#999944'][i % 4],
            a,
            -h - 6,
            a - 6,
            -h - 2,
            a - 5,
            -h + 6,
            a,
            -h + 3,
            a + 6,
            -h - 3
          )
          path('#e0ce6887', a - 4, -h + 5, a, -h - 2, a + 4, -h - 3)
        }
        box(-14, -4, 29, 6, rust, coal, honey, oak)
        box(-11, 2, 23, 16, pine, ink, sand, oak)
        R(-9, 3, 3, 12, '#c2764a')
        speck(-8, 4, 14, 10, 24, '#42223164')
      })
    }
    function enamel(x: number, y: number, k = rust) {
      circle(x + 6, y, 15, 3, '#0d102483')
      box(x + 6, y - 17, 12, 12, k, ink, ivory, plum)
      R(x + 10, y - 14, 5, 5, oak)
      box(x - 10, y - 20, 21, 20, k, ink, sand, plum)
      circle(x, y - 20, 10, 3, ivory)
      circle(x, y - 20, 8, 2, '#61352b')
      R(x - 7, y - 17, 3, 14, '#ffe6bf67')
      R(x - 7, y - 14, 1, 6, pale)
      R(x - 3, y - 9, 8, 1, '#ffce73')
      animate.push((t) => {
        for (let i = 0; i < 3; i++)
          for (let a = 0; a < 14; a++) {
            const b = (t * 0.75 + a + i * 9) % 26
            R(x - 6 + 6 * i + Math.sin((t * 0.4 + b + i * 2) / 4) * 2, y - 22 - b, 2, 2, '#f9efd327')
          }
      })
    }
    function hanging(x: number, y: number) {
      R(x - 1, 0, 3, y, ink)
      R(x, 0, 1, y, '#a98565')
      R(x - 5, y - 9, 11, 9, ink)
      beam(x, y, 65, 156)
      polygon(ink, x - 21, y + 8, x - 8, y - 4, x + 9, y - 4, x + 22, y + 8)
      polygon(jade, x - 19, y + 7, x - 8, y - 3, x + 8, y - 3, x + 19, y + 7)
      path(pool, x - 16, y + 6, x - 8, y - 2, x - 2, y - 2)
      R(x - 22, y + 7, 45, 3, coal)
      R(x - 20, y + 9, 41, 1, honey)
      R(x - 17, y + 10, 35, 2, pale)
      R(x - 6, y + 12, 13, 3, ivory)
      glow(x, y + 14, 44, '#ff9f4481')
      glow(x, y + 14, 21, '#fff1b56f')
    }
    function plaque(x: number, y: number, w: number, str: string | number, k = jade, size = 12) {
      box(x - w / 2 - 2, y - 12, w + 4, 26, plum, ink, honey)
      box(x - w / 2, y - 10, w, 21, k, oak, '#f6c27b', ink)
      R(x - w / 2 + 3, y - 1, 2, 2, sand)
      R(x + w / 2 - 6, y - 1, 2, 2, sand)
      text(x, y + 1, str, ivory, size)
    }
    function clock(x: number, y: number, r: number, m: number) {
      for (const [i, k] of [ink, pine, honey, plum, ivory].entries()) circle(x, y, r - i, r - i, k)
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        R(x + Math.sin(a) * (r - 6) - 1, y - Math.cos(a) * (r - 6) - 1, 2, 2, oak)
      }
      for (const [a, n, k] of [
        [(m * Math.PI) / 360, 0.48, red],
        [(m * Math.PI) / 30, 0.67, ink],
      ] as const) {
        const dx = n * r * Math.sin(a),
          dy = n * r * Math.cos(a)
        path(k, x, y, x + dx, y - dy)
        path(k, x - 1, y, x + dx - 1, y - dy)
      }
      R(x - 1, y - 1, 3, 3, ink)
    }
    function clerk(x: number, y: number, zoom = 1) {
      local(x, y, zoom, () => {
        const peach = '#eaab79',
          twilight = '#bc6a51',
          hair = '#212132',
          grey = '#504554'
        polygon(ink, -45, 104, -40, 58, -31, 47, -12, 41, 19, 41, 34, 47, 42, 64, 47, 104)
        polygon(jade, -42, 100, -38, 61, -30, 49, -11, 43, 19, 43, 33, 50, 39, 65, 44, 101)
        polygon('#39676a', -32, 65, -28, 49, -14, 43, 20, 43, 29, 49, 22, 97, -28, 98)
        polygon(sea, -40, 85, -36, 60, -28, 49, -20, 48, -26, 63, -30, 96)
        path(pool, -39, 73, -36, 57, -29, 49, -19, 46)
        path('#649894', 18, 44, 29, 48, 34, 55, 40, 80)
        for (let v = 61; v <= 93; v += 7) {
          path('#253f50', -24, v, -11, v + 4, 5, v, 19, v + 4, 29, v)
          path('#659990', -21, v + 1, -11, v + 5, 5, v + 1, 19, v + 5, 26, v + 2)
          R(6, v - 1, 2, 2, sand)
        }
        R(-3, 58, 2, 36, jade)
        polygon(ink, -22, 43, -13, 37, 14, 37, 25, 43, 16, 57, 4, 65, -16, 56)
        polygon('#852d3a', -20, 43, -11, 38, 12, 38, 23, 43, 16, 56, 5, 61, -15, 53)
        path('#ed8562', -17, 42, -10, 48, 9, 56, 20, 47)
        path(rust, -17, 45, -4, 52, 10, 59, 21, 47)
        polygon(rust, -18, 49, -10, 53, -16, 88, -30, 84)
        for (let a = 0; a < 4; a++) path('#f5aa66', -23 - a * 2, 63 + a * 6, -13 - a, 65 + a * 6)
        box(10, 66, 16, 7, sand, plum, ivory, oak)
        R(12, 68, 4, 3, red)
        R(18, 69, 5, 1, ink)
        circle(15, 1, 12, 11, ink)
        circle(14, -1, 10, 9, grey)
        path('#846673', 7, -5, 12, -8, 17, -8, 21, -6)
        circle(0, 19, 22, 24, ink)
        circle(-1, 18, 21, 22, hair)
        circle(-20, 24, 4, 6, twilight)
        circle(20, 24, 4, 6, twilight)
        circle(0, 27, 18, 18, twilight)
        circle(-1, 24, 17, 18, peach)
        polygon(hair, -21, 5, -9, -2, 11, -3, 19, 13, 18, 24, 7, 10, -1, 16, -14, 19, -18, 26)
        path(grey, -19, 15, -15, 7, -9, 3, 3, 1, 8, 1)
        path('#746374', -19, 20, -17, 12, -11, 7, 2, 4)
        path(grey, -18, 21, -12, 14, 1, 11, 7, 7, 12, 11, 16, 17)
        path('#a08a88', -17, 17, -15, 14, -11, 11, -6, 10)
        path(honey, -21, 9, -16, 2, -6, -3, 1, -4)
        path(ink, -14, 20, -7, 19, -4, 20)
        path(ink, 4, 19, 11, 19, 14, 21)
        for (const a of [-15, 2]) {
          box(a, 23, 13, 8, '#e9b589', coal, ink, oak)
          R(a + 1, 24, 3, 1, pale)
          R(a + 4, 25, 2, 4, ink)
          R(a + 4, 25, 1, 1, ivory)
          R(a + 2, 32, 6, 2, '#cd7661')
        }
        R(-3, 24, 5, 1, coal)
        R(-19, 24, 4, 2, coal)
        R(14, 24, 4, 2, coal)
        path('#b86551', -1, 28, -2, 32, 0, 32)
        path('#9c423e', -5, 35, -3, 36, 2, 36, 4, 34)
        R(-2, 38, 4, 1, '#ffcf9c')
        polygon(jade, -43, 80, -36, 78, -22, 89, -11, 92, -9, 101, -44, 101)
        polygon(jade, 42, 79, 35, 78, 23, 90, 13, 92, 10, 101, 43, 101)
        for (const a of [-17, 13]) {
          circle(a, 98, 10, 5, twilight)
          circle(a, 97, 9, 4, peach)
          R(a - 5, 97, 10, 1, '#d28766')
        }
      })
      animate.push((t) =>
        local(x, y, zoom, () => {
          if (t % 43 > 39) {
            for (const a of [-15, 2]) {
              R(a + 3, 25, 5, 4, '#e9b589')
              R(a + 3, 28, 5, 1, ink)
            }
          }
          if (
            (view.motion === 'clerk' || view.motion === 'bell' || view.motion === 'listen') &&
            t < 24 &&
            t % 6 < 3
          )
            R(-4, 35, 7, 4, oak)
          const u = Math.round(Math.sin(t / 5) * 2)
          path(ink, -9, 97, -6 + u, 84)
          path(brass, -8, 97, -5 + u, 84)
          R(-12 + u, 98, 9, 2, '#f2bc7d')
        })
      )
    }
    function lamp(x: number, y: number) {
      circle(x, y + 1, 22, 5, '#0c102275')
      box(x - 18, y - 4, 37, 5, jade, ink, pool)
      R(x - 2, y - 62, 5, 61, ink)
      R(x - 1, y - 59, 2, 55, brass)
      beam(x, y - 47, 42, 67)
      polygon(ink, x - 28, y - 42, x - 18, y - 70, x + 16, y - 70, x + 28, y - 42)
      polygon('#21514f', x - 25, y - 44, x - 16, y - 68, x + 15, y - 68, x + 25, y - 44)
      polygon('#397568', x - 23, y - 45, x - 16, y - 67, x - 5, y - 67, x - 8, y - 45)
      path(pool, x - 23, y - 45, x - 16, y - 67, x + 14, y - 67)
      R(x - 25, y - 46, 50, 2, brass)
      R(x - 28, y - 44, 57, 1, ivory)
      R(x - 21, y - 42, 43, 2, '#fff3af')
      R(x + 13, y - 40, 1, 20, plum)
      R(x + 12, y - 20, 3, 5, brass)
      glow(x, y - 34, 30, '#ffcf7085')
    }
    function fob(x: number, y: number, k: number, held = false) {
      const keep = k === 2
      circle(x, y, 7, 8, ink)
      circle(x, y, 6, 7, brass)
      circle(x, y, 4, 5, plum)
      if (keep) {
        R(x - 10, y - 2, 5, 33, ink)
        R(x - 9, y - 1, 3, 31, honey)
        R(x - 9, y - 1, 1, 30, brass)
        R(x - 14, y + 24, 5, 7, brass)
        R(x - 14, y + 26, 2, 2, oak)
      }
      box(x - 19, y + 6, 39, held ? 39 : 48, keep ? pine : k === 1 ? jade : red, ink, keep ? sand : brass, plum)
      R(x - 17, y + 9, 34, 1, '#ffdab87b')
      R(x - 17, y + (held ? 41 : 50), 34, 1, '#ffc26a99')
      R(x - 3, y + 8, 7, 2, brass)
      const q = deps.Inn.profile(s, k)
      text(x, y + 21, q.num, ivory, 18)
      text(x, y + 36, names[k], ivory)
      if (held) return
      R(x - 9, y + 45, 18, 2, brass)
    }
    function book(x: number, y: number) {
      polygon('#100f237e', x - 62, y + 11, x - 51, y - 14, x + 58, y - 15, x + 73, y + 23, x - 68, y + 24)
      for (const dir of [-1, 1]) {
        polygon('#6f212e', x, y - 19, x + dir * 49, y - 19, x + dir * 62, y + 14, x, y + 16)
        polygon(sand, x, y - 18, x + dir * 46, y - 18, x + dir * 57, y + 11, x, y + 13)
        polygon('#ebce94', x, y - 18, x + dir * 46, y - 19, x + dir * 56, y + 8, x, y + 11)
        for (let i = 0; i < 5; i++) {
          const j = y - 14 + i * 5
          path('#af7466', x + dir * 5, j, x + dir * (42 + i * 2), j - 1)
          path('#6d5550', x + dir * 10, j - 1, x + dir * (12 + random(25)), j - 2)
        }
      }
      path(oak, x, y - 19, x, y + 12)
      path(ink, x + 28, y + 4, x + 62, y - 12)
      path(black, x + 28, y + 5, x + 62, y - 11)
      path(brass, x + 27, y + 3, x + 61, y - 13)
    }
    function reception() {
      wall(226)
      floor(226)
      windowPane(14, 41, 134, 152, 3)
      R(5, 58, 153, 6, ink)
      R(19, 204, 139, 60, '#212631')
      for (let i = 0; i < 13; i++) box(19 + i * 11, 211, 8, 45, '#525462', ink, '#868384', coal)
      leaves(66, 188, 1.2)
      clock(202, 77, 26, dates.minute(s))
      plank(160, 134, 79, 5)
      for (let i = 0; i < 9; i++)
        box(166 + i * 7, 107 + (i % 3) * 5, 6, 27 - (i % 3) * 5, i % 3 ? jade : red, plum, sand, oak)
      plaque(299, 52, 119, deps.Shangnanze.lodging(s.loc), red, 18)
      box(386, 53, 180, 127, plum, ink, honey, oak)
      woodwork(390, 57, 172, 119, 19, ['#724033', '#592b2c', '#633238'])
      for (let j = 0; j < 3; j++) {
        const number = deps.Inn.profile(s, j).num
        const first = Math.max([201, 211, 301][j], number - 2)
        for (let i = 0; i < 5; i++) {
          const a = 405 + i * 35,
            b = 69 + j * 39
          const num = first + i
          const checkedOut = num === number && hot.held && r?.side === j && !(j === 2 && !c)
          box(a - 12, b - 9, 25, 11, '#e5be82', plum, ivory, oak)
          text(a, b - 4, num, ink)
          R(a - 1, b, 3, 6, ink)
          R(a, b + 1, 1, 4, brass)
          if (!checkedOut && (num === number || (i + j * 2 + dates.day(s)) % 4 !== 2)) {
            circle(a, b + 6, 4, 4, brass)
            circle(a, b + 6, 3, 3, plum)
            R(a, b + 8, 2, 8, brass)
            if (j === 2) {
              box(a - 5, b + 11, 12, 15, pine, ink, sand, oak)
              R(a + 6, b + 6, 2, 15, brass)
              R(a + 8, b + 17, 2, 4, honey)
            } else {
              box(a - 8, b + 10, 17, 16, j === 1 ? jade : red, plum, honey, ink)
              R(a - 6, b + 12, 12, 2, ivory)
              R(a - 6, b + 16, 12, 1, brass)
              R(a - 6, b + 20, 7, 1, brass)
            }
          }
        }
      }
      hanging(445, 35)
      if (scene === 'receipt') {
        const num = hot.room ?? 0
        const side = hot.side ?? 0
        const col = num - Math.max([201, 211, 301][side], num - 2)
        glow(405 + 35 * col, 81 + 39 * side, 21, '#ffe08490')
      }
      hanging(116, 27)
      R(178, 144, 74, 51, '#372c3a')
      box(187, 150, 57, 41, '#a57656', black, honey, oak)
      text(215, 164, '早班车', ivory)
      text(215, 180, dates.hm(deps.Inn.profile(s, 0).min), ink)
      R(152, 134, 90, 6, '#1c142763')
      R(183, 156, 67, 38, '#29172945')
      clerk(301, 76, 1.2)
      R(82, 194, 600 + extra, 164, plum)
      woodwork(84, 245, 520 + extra, 111, 23, ['#523039', '#642d30', '#7e4134'])
      for (let i = 0; i < 6; i++) {
        const a = 96 + i * 89
        box(a, 266, 73, 70, pine, ink, honey, oak)
        box(a + 5, 271, 63, 61, oak, plum, ink, honey)
        shade(a + 6, 272, 60, 8)
        path('#aa614494', a + 15, 302, a + 36, 283, a + 57, 302, a + 36, 321, a + 15, 302)
      }
      boards(79, 194, width - 79, 54, 14)
      R(80, 195, 515 + extra, 53, '#bc5d2031')
      plank(77, 248, width - 77, 11)
      R(81, 259, width - 81, 7, '#140e2188')
      polygon('#17142e54', 139, 211, 158, 211, 205, 228, 143, 222)
      circle(131, 218, 19, 4, '#150f2451')
      lamp(151, 216)
      book(222, 221)
      circle(373, 223, 20, 3, '#19122657')
      enamel(389, 219)
      if (scene === 'counter') {
        box(427, 192, 127, 49, oak, ink, brass, plum)
        box(434, 199, 113, 12, black, ink, pine, brass)
        text(491, 227, '交回钥匙', ivory, 15)
        plaque(491, 273, 88, '还卡退押', red)
        plaque(214, 273, 95, '办理续住')
        plaque(362, 273, 89, '回房间 ↑')
      } else if (scene === 'receipt') {
        box(257, 196, 119, 45, sand, plum, ivory, oak)
        text(318, 209, '退房收条', ink, 15)
        text(318, 228, hot.receipt ?? '', red)
        plaque(319, 273, 104, '手续已清')
      } else {
        box(195, 229, 55, 16, '#efd2a1', oak, ivory, pine)
        R(197, 230, 2, 14, red)
        text(224, 237, '留念簿', red)
        circle(312, 228, 33, 8, '#19152470')
        clip(277, 185, 64, 39, () => {
          circle(308, 216, 23, 21, plum)
          circle(308, 216, 22, 20, honey)
          circle(305, 213, 18, 17, brass)
          circle(297, 208, 4, 7, pale)
          R(285, 216, 46, 6, '#93482f')
          R(287, 215, 40, 1, ivory)
          R(319, 204, 2, 11, '#80342b79')
        })
        box(279, 222, 58, 7, brass, plum, ivory, oak)
        R(306, 190, 4, 8, oak)
        box(301, 187, 15, 4, brass, plum, ivory, oak)
        glow(303, 207, 52, '#ffc15445')
        plaque(308, 273, 100, hot.held ? '取回钥匙' : '按铃看房', red)
        plaque(479, 214, 107, hot.price, jade, 15)
        text(478, 239, hot.custody || '一日一结 · 含停车', ivory)
      }
      if (c && scene === 'counter' && p?.deposit === 0) plaque(491, 273, 88, '交还木牌', red)
      if (c) plaque(47, 237, 72, '← 出门', jade)
      glow(316, 182, 152, '#ffc06222')
    }
    function board() {
      if (!c || c.stage !== 'desk') return
      wall(246)
      floor(246)
      windowPane(-33, 36, 173, 173)
      box(157, 31, 413, 208, plum, ink, honey, oak)
      woodwork(162, 37, 403, 195, 26, ['#62312e', '#683330', '#5e2d2f'])
      plank(155, 31, 416, 12)
      for (let i = 0; i < 3; i++) {
        const x = hook(i),
          q = deps.Inn.profile(s, i, s.t)
        const selected = c.side === i
        box(x - 55, 49, 111, 172, '#342333', ink, honey, pine)
        box(x - 52, 52, 105, 35, '#cdad77', ink, ivory, oak)
        text(x, 63, q.name, ink)
        text(x, 78, i === 2 ? '木牌 · 免押' : '押金 ¥' + q.deposit, red)
        R(x - 2, 87, 5, 20, black)
        R(x - 1, 88, 3, 19, honey)
        R(x, 89, 1, 16, brass)
        circle(x, 102, 3, 3, ivory)
        R(x - 46, 95, 40, 105, '#1f172743')
        if (selected) glow(x, 123, 116, '#ffbc5d5f')
        if (!selected) local(x, 102, 1.75, () => fob(0, 0, i))
        else {
          R(x - 3, 105, 7, 2, ink)
          text(x, 136, '拿在手里', sand)
          text(x, 155, '↓', brass, 18)
        }
      }
      hanging(64, 34)
      clerk(92, 102, 1.38)
      boards(-extra, 236, width, 124, 20)
      enamel(160, 254)
      plaque(65, 262, 87, '问值夜员')
      if (p) {
        const x = 343
        box(x - 96, 221, 190, 72, '#2d1d27a1', ink, plum, ink)
        box(x - 101, 216, 190, 72, p.side === 2 ? pine : p.side === 1 ? jade : red, ink, brass, oak)
        text(x - 53, 239, p.num, ivory, 24)
        text(x - 53, 266, names[p.side], ivory, 18)
        R(x - 21, 225, 2, 52, '#f0d89958')
        text(x + 34, 240, '翻面看房价', ivory, 15)
        text(x + 34, 265, '↻', brass, 20)
        circle(x - 94, 224, 4, 4, plum)
        circle(x - 95, 224, 2, 2, brass)
      } else book(338, 267)
      plaque(512, 269, 89, '暂不登记', red)
      glow(357, 216, 183, '#f69d4e18')
    }
    function openBook() {
      boards(-extra, 0, width, 360, 32)
      R(-extra, 0, width, 360, '#21132369')
      glow(320, 96, 315, '#ffbe6325')
      box(77, 43, 451, 255, red, ink, honey, plum)
      for (let i = 0; i < 2; i++) {
        const x = 85 + i * 217
        box(x, 50, 216, 242, sand, plum, pale, oak)
        box(x + 2, 51, 212, 237, '#efd6a1', oak, pale, '#c29568')
        R(x + 4, 57, 207, 1, '#d09770')
        R(x + 4, 75, 207, 2, '#96393196')
        if (scene === 'album') {
          for (let j = 0; j < 5; j++) R(x + 4, 117 + j * 40, 206, 1, '#a3665869')
        } else for (let j = 0; j < 9; j++) R(x + 4, 98 + j * 22, 206, 1, '#a3665869')
        R(x + 19, 80, 1, 198, '#ba62549d')
        speck(x + 4, 54, 201, 229, 420, '#4d342a25', 2)
        shade(x + (i ? 3 : 206), 52, 6, 233, '#4828342c')
      }
      for (let i = 0; i < 10; i++) {
        const y = 63 + i * 23
        R(296, y, 12, 3, plum)
        R(297, y, 10, 1, brass)
      }
    }
    function album() {
      openBook()
      text(194, 65, '上南泽  ·  一夜留念', red, 15)
      text(411, 65, '旅店印记    ' + hot.count + ' / 10', red, 15)
      for (const q of hot.book) {
        const x = q.x + 14,
          y = q.y
        const color = q.date ? red : '#a16b5670'
        if (q.selected) {
          R(q.x - 4, y - 18, 186, 36, '#e19a4a58')
          path(red, q.x - 3, y + 15, q.x + 176, y + 15)
        }
        circle(x, y, 17, 17, color)
        circle(x, y, 15, 15, '#edcda1')
        circle(x, y, 13, 13, color)
        circle(x, y, 12, 12, '#efcfa2')
        const line = (...coords: number[]) => path(color, ...coords.map((v, i) => v + (i % 2 ? y : x)))
        if (q.zone === 2) {
          line(-9, 1, -6, -4, 6, -4, 9, 1)
          line(-8, 4, -4, 2, 0, 4, 4, 2, 8, 4)
          line(-5, 7, 0, 5, 5, 7)
        } else if (q.zone === 7) {
          line(-9, 3, 8, 3, 5, 7, -5, 7, -9, 3)
          line(-2, 0, -2, -8, 6, 0, -2, 0)
        } else if (q.zone === 8) {
          line(-9, 6, -3, -7, 3, 6, -9, 6)
          line(1, 1, 5, -5, 9, 6, 2, 6)
          line(-6, -1, -2, 0, 0, -2)
        } else if (q.zone === 10) line(0, 9, -1, 3, -9, 5, -9, 3, -1, -2, 0, -10, 1, -2, 9, 3, 9, 5, 1, 3, 0, 9)
        else if (q.zone === 12) {
          line(-6, -7, -4, -6, 4, 8)
          line(5, -7, 3, -6, -5, 8)
          line(-6, 4, -2, 7)
          line(6, 4, 2, 7)
        } else if (q.zone === 14) {
          line(-8, 6, -8, -6, 8, -6, 8, 6, -8, 6)
          for (let i = -2; i <= 2; i += 4) line(-8, i, 8, i)
          line(-3, -6, -3, -2)
          line(1, -2, 1, 2)
          line(-3, 2, -3, 6)
        } else if (q.zone === 16) {
          line(-7, 6, -7, -5, -5, -7, 5, -7, 7, -5, 7, 6, -7, 6)
          line(-7, 0, 7, 0)
          line(0, 0, 0, -7)
          for (const j of [-4, 4]) R(x + j - 1, y + 2, 3, 2, color)
        } else if (q.zone === 19) {
          line(-4, 8, -3, -4, 0, -9, 3, -4, 4, 8, -4, 8)
          for (const j of [-4, 0, 4]) line(-6, j, 6, j)
        } else if (q.zone === 20) {
          circle(x, y, 8, 8, color)
          circle(x, y, 7, 7, '#edcda1')
          line(0, -6, 0, 0, 5, 1)
        } else {
          line(-7, -6, -7, 6, 7, 6, 7, -6, -7, -6)
          line(0, -6, 0, 6)
          line(-7, -6, 7, 6)
          line(7, -6, -7, 6)
        }
        if (q.date) speck(x - 12, y - 12, 25, 24, 69, '#efc8969b')
        text(q.x + 42, y - 6, q.name, q.date ? red : oak, 12, 'left')
        text(
          q.x + 42,
          y + 8,
          q.date ? q.date + '   ' + q.room + ' 室' : '· · · · · · · · ·',
          q.date ? jade : pine,
          12,
          'left'
        )
      }
      const ribbon = hot.count === 10 ? red : jade
      polygon(ribbon, 313, 47, 323, 47, 323, 125, 318, 119, 313, 125)
      path('#f3d8a6', 315, 51, 315, 116)
    }
    function register() {
      if (!p) return
      openBook()
      const fresh = scene === 'ledger'
      const fee = hot.offer
      const total = fee.fee + (fresh ? p.deposit : 0)
      text(194, 65, '住宿登记簿', red, 15)
      text(411, 65, deps.Shangnanze.lodging(s.loc), red, 15)
      const line = (x: number, i: number, t: string, k = ink) => text(x, 89 + i * 22, t, k, 12, 'left')
      line(110, 0, p.num + ' 室　' + p.name)
      line(110, 1, (fresh ? '入住　' : '续住　') + dates.when(fee.start))
      line(110, 2, '退房　' + dates.when(fee.until), red)
      line(110, 3, hot.custody ? '含车位 · ' + hot.custody : '含停车 · 中途离开可再回', hot.custody ? red : ink)
      line(110, 4, '提早交钥匙不退剩余房费')
      line(110, 5, p.side === 2 ? '免押 · 出门请寄放木牌' : '退房或到期原路退还押金')
      line(
        110,
        6,
        p.side === 2
          ? '水压弱 · 留心窗缝'
          : p.side
            ? '隔壁电视 · 拨 0 找前台'
            : '头班车 ' + dates.hm(p.min) + ' 发车',
        red
      )
      line(110, 7, '一人一壶水 · 门内有浴巾')
      line(327, 0, '客房一天　　　  ¥' + fee.fee)
      line(327, 1, '钥匙押金　　　  ¥' + (fresh ? p.deposit : 0))
      line(327, 2, hot.money)
      line(327, 3, fee.open ? '合计应付　　　  ¥' + total : '暂不能登记', red)
      text(413, 184, '旅客签名', oak)
      R(341, 217, 134, 1, red)
      path(pine, 350, 208, 353, 201, 355, 211, 360, 206, 369, 210, 376, 201, 379, 209)
      text(413, 235, '横划签名线付款', red)
      path(ink, 350, 264, 474, 264, 478, 266, 474, 268, 350, 268, 344, 266, 350, 264)
      R(350, 264, 124, 5, jade)
      R(348, 265, 126, 1, sea)
      R(450, 263, 4, 7, brass)
      R(360, 263, 3, 7, brass)
      plaque(46, 266, 70, fresh ? '重选' : '取消', jade)
      enamel(556, 113)
    }
    function hallway() {
      if (!p) return
      wall(228)
      floor(228)
      R(-extra, 0, width, 34, '#13182e79')
      polygon('#27153179', 30, 0, 570, 0, 527, 35, 73, 35)
      polygon('#0d122171', -extra, 0, 48, 36, 48, 228, -extra, 319)
      polygon('#0d122171', 600 + extra, 0, 547, 36, 547, 228, 600 + extra, 319)
      polygon('#6e2633', 67, 228, 517, 228, 600, 360, -51, 360)
      for (let j = 0; j < 18; j++) {
        const x = j * 40 - 45
        path('#ae5347', x, 355, 291 + (x - 291) * 0.72, 230)
        path('#9d423f', x + 4, 355, 295 + (x - 291) * 0.72, 230)
      }
      for (let j = 0; j < 11; j++) {
        const y = 229 + j * 6 + j * j
        R(68 - j * 10, y, 449 + j * 16, 1, '#441f31')
      }
      path(brass, 72, 229, -25, 359)
      path(brass, 510, 229, 582, 359)
      for (let i = 0; i < 3; i++) {
        const x = gate(i),
          y = 66
        const q = hot.doors[i]
        box(x - 56, y - 9, 114, 174, oak, ink, brass, plum)
        woodwork(x - 51, y - 3, 104, 167, 13, ['#612e2d', '#65332c', '#712f2a'])
        box(x - 42, y + 1, 83, 87, pine, plum, honey, plum)
        box(x - 38, y + 5, 75, 79, oak, ink, plum, honey)
        box(x - 42, y + 95, 83, 61, pine, plum, honey, plum)
        box(x - 38, y + 99, 75, 53, oak, ink, plum, honey)
        shade(x - 37, y + 6, 71, 8, '#1e142864')
        shade(x - 37, y + 100, 71, 8, '#1e142864')
        plaque(x, 99, 58, String(q), jade, 18)
        circle(x, 134, 4, 4, ink)
        circle(x, 133, 2, 2, brass)
        box(x + 32, 148, 13, 22, coal, ink, honey, plum)
        R(x + 32, 152, 13, 1, black)
        R(x + 38, 157, 4, 2, red)
        box(x + 22, 164, 21, 4, brass, oak, ivory, plum)
        R(x - 49, 228, 100, 1, hot.doors[i] === p.num ? '#ffe29b' : '#150f1c')
        R(x - 49, 229, 100, 4, '#160c1f95')
        hanging(x, 40)
      }
      leaves(554, 210, 1.3)
      plaque(100, 267, 117, '← 前台 · 续退', jade)
      plaque(491, 267, 129, '外出留房 →', red)
    }
    function blanket(x: number, y: number, w: number, h: number, base = 0) {
      const tones = fabrics[base]
      R(x, y, w, h, tones[1])
      for (let i = 0; i < w; i += 6) R(x + i, y, 2, h, tones[2])
      for (let i = 0; i < h; i += 6) R(x, y + i, w, 2, '#f9d49235')
      for (let i = 0; i < h; i += 19) R(x, y + i, w, 1, brass)
      R(x, y, w, 2, tones[3])
      R(x, y + h - 3, w, 3, tones[0])
    }
    function feline(x: number, y: number) {
      circle(x, y, 22, 5, '#1013229c')
      circle(x, y - 6, 17, 8, honey)
      circle(x + 10, y - 11, 10, 8, brass)
      polygon(brass, x + 1, y - 14, x + 2, y - 23, x + 7, y - 18, x + 15, y - 17, x + 20, y - 22, x + 19, y - 12)
      path(oak, x + 3, y - 19, x + 4, y - 17, x + 5, y - 18)
      path(oak, x + 16, y - 17, x + 18, y - 19, x + 18, y - 17)
      R(x + 8, y - 11, 2, 2, coal)
      R(x + 15, y - 11, 2, 2, coal)
      R(x + 11, y - 8, 2, 2, red)
      for (let i = 0; i < 3; i++) R(x - 6 + i * 4, y - 13, 2, 5, pine)
      animate.push((t) => {
        const v = y + Math.floor(Math.sin(t / 5) * 4)
        for (let k = 0; k < 3; k++) path(k ? brass : honey, x - 10, y - 3 - k, x - 21, v - k, x - 25, v - 3 - k)
        if (t % 33 < 3) {
          R(x + 8, y - 11, 2, 1, brass)
          R(x + 15, y - 11, 2, 1, brass)
        }
      })
    }
    function vent(x: number, y: number, w: number, h: number) {
      R(x - 2, y + 4, w + 2, h, '#230f2455')
      box(x + 4, y + 6, w - 10, h - 14, '#66555b', ink, ivory, oak)
      for (let i = x + 5; i < x + w - 5; i += 10) {
        box(i, y, 8, h, '#ad907b', plum, '#ffe4b3', '#65424b')
        R(i + 2, y + 3, 1, h - 6, '#dec599')
        speck(i + 1, y + 3, 3, h - 6, 6, '#622b3195')
      }
      R(x - 6, y + 4, 10, 4, plum)
      R(x - 6, y + 4, 10, 1, sand)
    }
    function curtain(x: number, y: number, w: number, h: number, dir: number) {
      const tone = fabrics[s.loc % 3]
      for (let i = 0; i < w; i++) {
        const u = (i + 5) % 15,
          k = u < 3 ? 0 : u < 6 ? 1 : u < 11 ? 2 : u < 13 ? 1 : 0
        const v = h + Math.round(Math.sin(i / 4) * 2)
        R(x + dir * i, y, 1, v, tone[k])
        R(x + dir * i, y + v - 8, 1, 2, k ? brass : oak)
        R(x + dir * i, y + v - 12, 1, 1, k ? brass : oak)
        if (u === 8) R(x + dir * i, y + 2, 1, v - 17, tone[3])
      }
    }
    function chamber() {
      if (!r || !p) return
      wall(221)
      floor(221)
      box(15, 51, 86, 179, oak, ink, sand, plum)
      woodwork(19, 56, 77, 168, 11, ['#422938', '#573333', '#693735'])
      plaque(57, 103, 60, '走廊', jade)
      box(65, 151, 19, 5, brass, plum, ivory, oak)
      windowPane(338, 50, 138, 113, 3, true)
      for (let i = 0; i < 2; i++) curtain(i ? 481 : 329, 37, r.curtain ? 77 : 23, 146, i ? -1 : 1)
      R(321, 34, 169, 4, ink)
      R(320, 34, 171, 1, brass)
      vent(355, 177, 104, 41)
      box(496, 56, 94, 174, '#103047', ink, pool, plum)
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 10; j++) box(501 + i * 12, 63 + j * 12, 11, 11, i % 3 ? sea : jade, jade, pool)
      plaque(542, 106, 70, '盥洗室', jade)
      R(567, 151, 4, 21, brass)
      box(569, 151, 4, 19, sand, ink, ivory, oak)
      polygon('#692d37', 82, 261, 354, 261, 405, 332, 12, 332)
      polygon('#b68156', 83, 265, 352, 265, 391, 325, 26, 325)
      polygon('#702f42', 84, 269, 350, 269, 382, 320, 37, 320)
      for (let j = 0; j < 12; j++) path('#ac4e46', 64 + j * 26, 300, 88 + j * 23, 281, 113 + j * 24, 300)
      R(122, 119, 163, 83, '#1a102471')
      R(250, 71, 6, 46, '#22132964')
      polygon('#0616335c', 325, 220, 458, 220, 493, 260, 343, 252)
      for (let i = 0; i < 3; i++)
        polygon(
          r.curtain ? '#19203844' : day ? '#dcecff40' : '#86baf52a',
          356 + i * 34,
          220,
          386 + i * 34,
          220,
          534 + i * 53,
          360,
          489 + i * 53,
          360
        )
      hanging(176, 42)
      box(110, 127, 162, 80, oak, coal, honey, plum)
      woodwork(115, 132, 152, 65, 15)
      polygon('#1513239a', 72, 250, 281, 235, 352, 254, 349, 265, 55, 266)
      box(81, 227, 228, 34, oak, ink, honey, plum)
      box(88, 250, 13, 19, pine, ink, honey, plum)
      box(286, 250, 13, 19, pine, ink, honey, plum)
      for (let i = 0; i < 10; i++) R(86 + random(186), 242 + random(9), 9 + random(16), 1, '#c76c404d')
      polygon(sand, 116, 167, 263, 167, 304, 217, 295, 239, 87, 239, 84, 218)
      const u = r.pillow === 'window' ? 229 : r.pillow === 'wall' ? 151 : 188
      circle(u, 166, 37, 13, sand)
      circle(u - 2, 162, 36, 12, ivory)
      polygon('#b34e42', 111, 174, 269, 174, 305, 218, 301, 235, 84, 235, 84, 218)
      for (let j = 0; j < 10; j++) {
        path('#ec9279', 115 + j * 16, 177, 88 + j * 23, 218, 90 + j * 23, 233)
        for (let i = 0; i < 3; i++) R(114 - i * 8 + j * (16 + i * 2), 181 + i * 13, 5, 3, '#f7c384')
      }
      R(84, 218, 219, 17, '#4f193967')
      for (let i = 0; i < 36; i++) {
        const a = 91 + random(200)
        R(a, 221 + random(9), 4, 1, '#e9b5845f')
      }
      path('#d48959', 86, 218, 304, 218)
      R(104, 173, 166, 4, pale)
      for (let i = 0; i < 15; i++) R(111 + i * 11, 175, 5, 1, red)
      if (!r.pillow) polygon('#872e38', 104, 177, 270, 177, 259, 181, 189, 180, 159, 184)
      if (r.wool) blanket(81, 210, 225, 26, 1)
      box(273, 163, 74, 71, pine, ink, honey, plum)
      for (let i = 0; i < 2; i++) {
        const y = 170 + i * 30
        box(277, y, 65, 26, oak, plum, honey, plum)
        R(299, y + 9, 19, 5, plum)
        R(300, y + 9, 17, 3, brass)
      }
      plank(268, 155, 85, 10)
      lamp(310, 145)
      clock(286, 138, 17, dates.minute(s))
      const noisy = p.side === 1 && deps.Inn.noise(s, s.t)?.tag.startsWith('隔壁')
      box(306, 131, 42, 25, jade, black, pool, ink)
      R(309, 133, 35, 6, coal)
      for (let i = 0; i < 12; i++)
        R(321 + (i % 3) * 7, 141 + Math.floor(i / 3) * 3, 4, 2, i === 10 ? brass : sand)
      R(309, 143, 7, 10, ink)
      R(310, 145, 5, 5, noisy ? red : sea)
      for (let i = 0; i < 12; i++) {
        circle(351 + Math.round(Math.sin(i / 3) * 4), 143 + i * 4, 3, 3, black)
        circle(351 + Math.round(Math.sin(i / 3) * 4), 142 + i * 4, 2, 2, jade)
      }
      path(ink, 348, 188, 347, 191, 342, 191, 340, 187)
      animate.push((t) => {
        const dip = noisy && t % 27 < 7 && t % 2 ? -2 : 0
        box(302, 121 + dip, 49, 9, coal, black, sea, black)
        box(302, 120 + dip, 13, 13, jade, black, pool, coal)
        box(338, 120 + dip, 13, 13, jade, black, pool, coal)
        R(316, 124 + dip, 21, 1, sea)
        if (noisy && t % 27 < 10) {
          R(310, 145, 5, 5, brass)
          glow(312, 147, 9, '#ffb74273')
          path(brass, 347, 114 + dip, 350, 112 + dip, 351, 106 + dip)
          path(brass, 351, 117 + dip, 355, 113 + dip, 356, 108 + dip)
        }
      })
      if (deps.StreetCat.home(s)) feline(399, 233)
      else {
        for (let i = 0; i < 2; i++) {
          const a = 378 + i * 31
          circle(a + 3, 244, 15, 7, '#0d11247f')
          circle(a, 241, 13, 7, jade)
          circle(a, 239, 12, 5, sea)
          circle(a + 6, 239, 5, 3, coal)
          box(a - 7, 232, 10, 10, jade, ink, pool, jade)
          R(a - 5, 233, 2, 6, '#cfe5dc')
        }
      }
      box(185, 65, 61, 44, plum, ink, honey, oak)
      R(189, 69, 53, 36, sand)
      R(192, 72, 47, 30, '#46618a')
      polygon(ivory, 192, 92, 208, 82, 217, 87, 230, 79, 238, 86, 238, 101, 192, 101)
      R(192, 94, 47, 5, sea)
      circle(199, 77, 3, 3, pale)
      polygon('#0c112951', 334, 264, 365, 251, 387, 267, 356, 285)
      polygon('#171a33', 341, 259, 365, 251, 382, 265, 354, 281)
      polygon(jade, 342, 257, 364, 249, 380, 263, 354, 273)
      path('#b0a287', 347, 258, 364, 252, 376, 263)
      if (p.side === 1 && deps.Inn.noise(s, s.t)?.tag.startsWith('隔壁')) {
        animate.push((t) => {
          const b = 3 + Math.sin(t / 2) * 2
          for (let i = 0; i < 3; i++) {
            const a = 116 + i * 6
            path(i === 2 ? '#9ac4e380' : '#bddef7', a, 80 - b - i * 3, a + 4, 87, a, 96 + b + i * 3)
          }
        })
      }
      glow(298, 130, 106, '#ffb74536')
    }
    function bed() {
      if (!r || !p) return
      floor(0)
      R(-extra, 0, width, 360, '#1714285f')
      box(127, 25, 336, 310, oak, ink, honey, plum)
      woodwork(132, 30, 326, 45, 23)
      box(141, 62, 307, 268, sand, ink, ivory, oak)
      R(146, 68, 295, 251, '#e8cca9')
      speck(146, 68, 292, 241, 841, '#64494831', 2)
      for (let i = 0; i < 8; i++) {
        const a = 152 + i * 35
        path('#76545b3e', a, 75, a + 1, 135, a - 2, 183, a, 250)
        path('#fcf5d067', a + 2, 75, a + 3, 135, a, 183, a + 1, 250)
      }
      const x = r.pillow === 'window' ? 366 : r.pillow === 'wall' ? 218 : 292
      polygon('#78505067', x - 53, 83, x + 56, 88, x + 63, 135, x - 59, 129)
      polygon(
        '#ffebc0',
        x - 61,
        77,
        x - 57,
        72,
        x + 55,
        72,
        x + 61,
        76,
        x + 56,
        97,
        x + 61,
        121,
        x + 58,
        126,
        x - 55,
        126,
        x - 61,
        120,
        x - 56,
        98
      )
      path('#ae7e69', x - 59, 117, x - 52, 123, x + 54, 123, x + 58, 119)
      path('#ceae91', x - 57, 76, x - 49, 83, x - 52, 90)
      path('#ceae91', x + 57, 76, x + 49, 83, x + 52, 90)
      path(pale, x - 54, 76, x - 22, 75, x + 34, 75, x + 51, 77)
      for (let i = -30; i <= 30; i += 15) {
        path('#ddb592', x + i - 3, 99, x + i, 96, x + i + 3, 99, x + i, 102, x + i - 3, 99)
        R(x + i - 1, 98, 2, 2, '#b6776469')
      }
      if (!r.linen && p.fabric === 0 && r.inspected) {
        for (let i = 0; i < 41; i++)
          circle(232 + random(56), 128 + random(37), 3 + random(10), 3 + random(7), '#41678446')
      }
      const left = r.inspected ? hem(r.ends[0]) : 139,
        right = r.inspected ? hem(r.ends[1]) : 139
      R(147, 171, 293, 150, '#ad8b743c')
      for (let i = 0; i < 288; i++) {
        const t = i / 287,
          y = Math.round((1 - t) * left + t * right),
          a = 151 + i
        const z = r.inspected
          ? Math.abs(r.ends[0] - p.marks[0]) * (1 - t) + Math.abs(r.ends[1] - p.marks[1]) * t
          : 0
        const fold = Math.sin((i + 9) / 13) + Math.sin((i + 3) / 7) * z * 0.47
        const tone = Math.max(0, Math.min(5, Math.round(2 + fold * 1.5)))
        R(a, y, 1, 328 - y, ['#612d3a', '#82323e', '#993739', '#ac453d', '#bb5341', '#da7950'][tone])
        R(a, y - 2, 1, 13, fold < 0 ? sand : ivory)
        R(a, y + 11, 1, 3, oak)
        R(a, y + 14, 1, 1, honey)
        if (i % 5 < 3) R(a, y + 5, 1, 2, red)
        for (let j = y + 26; j < 300; j += 26) {
          const u = a % 26
          if (u < 2) R(a, j, 1, 22, '#712c3350')
          const dy = 6 - Math.abs(7 - (u % 13))
          R(a, j + dy, 1, 2, '#f5b866c9')
          R(a, j + 12 - dy, 1, 2, '#dda155c9')
          if (u % 13 > 4 && u % 13 < 8) R(a, j + 16, 1, 3, '#ffce7cac')
        }
      }
      shade(151, 287, 286, 15)
      if (r.inspected)
        for (let i = 0; i < 2; i++) {
          const x = i ? 445 : 145
          const signal = hem(p.marks[i])
          const at = hem(r.ends[i])
          for (let n = 0; n <= 4; n++) R(x + (i ? 10 : -13), hem(n), 4, 2, '#eed3a956')
          R(x + (i ? 8 : -13), signal + 3, 7, 4, mint)
          R(x + (i ? 15 : -24), signal + 4, 10, 2, mint)
          const match = p.marks[i] === r.ends[i]
          box(x - 9, at - 6, 18, 22, match ? jade : red, ink, match ? mint : brass, plum)
          R(x - 6, at + 4, 12, 2, match ? mint : pale)
          R(x - 5, at, 10, 1, '#ffdeb094')
          R(x - 5, at + 9, 10, 1, '#ffdeb094')
        }
      if (r.wool) blanket(146, 252, 298, 45, 1)
      box(484, 80, 105, 192, pine, ink, honey, plum)
      R(489, 86, 94, 178, '#321d29')
      for (let i = 0; i < 3; i++) {
        if (i === p.fold && r.linen) continue
        const dry = i === p.fold
        const damp = i === p.wet
        const back = r.rejected & (1 << i)
        const x = back ? 504 : 492
        const y = 108 + i * 19
        const w = dry || damp ? 82 : 57
        box(x, y, w, 18, damp ? '#b8a58c' : sand, plum, ivory, oak)
        R(x + 2, y + 2, w - 3, 4, dry ? '#ffe1b5' : '#eed4ac')
        path('#b8886c', x + 16, y + 9, x + w - 6, y + 9, x + w - 3, y + 12)
        path('#fcdbab', x + 16, y + 10, x + w - 6, y + 10, x + w - 4, y + 12)
        for (let j = 21; j < w - 2; j += 7) R(x + j, y + 13, 3, 1, pine)
        if (dry) {
          circle(x + 9, y + 8, 4, 4, rust)
          for (let j = 0; j < 8; j++)
            R(x + 8 + 6 * Math.sin((j * Math.PI) / 4), y + 7 + 6 * Math.cos((j * Math.PI) / 4), 2, 2, red)
        } else if (damp) {
          circle(x + 9, y + 10, 5, 4, '#3d647e80')
          circle(x + 15, y + 7, 4, 4, '#3d647e67')
          circle(x + 27, y + 6, 2, 3, '#3d647e67')
        } else {
          path(red, x + 4, y + 4, x + 4, y + 13, x + 12, y + 13, x + 12, y + 4, x + 4, y + 4)
        }
        if (back) {
          R(x, y, w, 18, '#18133180')
          path('#d79d71', 493, y + 6, 499, y + 12)
          path('#d79d71', 499, y + 6, 493, y + 12)
        }
      }
      plank(485, 165, 102, 7)
      text(536, 99, r.linen ? '已换好' : '备用床单', ivory)
      if (!r.wool) for (let i = 0; i < 3; i++) blanket(495, 200 + i * 19, 80, 19, 1)
      text(536, 186, r.wool ? '收回毯子' : '加毛毯', ivory)
      box(21, 101, 75, 146, pine, ink, honey, plum)
      boards(24, 105, 69, 137, 16)
      enamel(61, 156)
      lamp(58, 228)
      glow(144, 137, 184, '#ffae4928')
      glow(403, 166, 173, '#689fe522')
    }
    function glass() {
      if (!r || !p) return
      wall(235)
      floor(235)
      windowPane(80, 20, 440, 186, 2)
      R(297, 28, 7, 184, ink)
      R(299, 28, 3, 184, sand)
      box(293, 132, 16, 37, jade, ink, sea, black)
      if (r.sealed) box(274, 147, 50, 9, brass, plum, ivory, oak)
      else box(296, 115, 10, 45, brass, plum, ivory, oak)
      if (!r.curtain) {
        for (let i = 0; i < 4; i++) {
          const x = 132 + i * 105
          R(x - 1, 178, 2, 31, '#fff9dd9b')
          R(x - 6, 202, 12, 4, sand)
          const leak = deps.Inn.draft(s) && p.leak === i
          animate.push((t) => {
            const a = Math.round(Math.sin(t / 3 + i) * 2 + (leak ? 9 + 7 * Math.sin(t / 1.5) : 0))
            for (let k = 0; k < 5; k++)
              path(k > 2 ? '#fff8e3' : '#d79d77', x - 2 + k, 178, x + a / 2 + k, 189, x + a + k, 199)
          })
          if (r.strip === i) {
            R(x - 22, 194, 49, 10, '#dbb471')
            R(x - 22, 195, 49, 2, ivory)
            text(x, 200, '胶带', oak)
          }
        }
      }
      const span = r.curtain ? 243 : 59
      curtain(57, 15, span, 210, 1)
      curtain(543, 15, span, 210, -1)
      if (!r.curtain) {
        for (let i = 0; i < 2; i++) {
          const a = i ? 489 : 61
          R(a, 125, 51, 9, oak)
          R(a, 126, 51, 5, brass)
          R(a, 126, 51, 1, ivory)
        }
      }
      plank(53, 12, 495, 7)
      vent(166, 224, 238, 96)
      plaque(205, 256, 72, hot.sit + ' 分', jade)
      plaque(305, 256, 93, '坐一会儿', jade)
      if ((hot.temp ?? 0) > 15) glow(286, 246, 111, '#ff99582e')
      R(407, 241, 43, 6, ink)
      R(408, 242, 42, 3, sand)
      circle(422, 249, 19, 19, plum)
      circle(422, 249, 16, 16, red)
      circle(422, 249, 10, 10, oak)
      for (let n = 0; n < 6; n++) {
        const a = ((n + r.valve / 3) * Math.PI) / 3
        path(rust, 422, 249, 422 + Math.sin(a) * 16, 249 + Math.cos(a) * 16)
      }
      const angle = ((r.valve - 1) * Math.PI) / 3
      for (let n = -2; n <= 2; n++)
        path(brass, 422 + n, 249, 422 + n + Math.sin(angle) * 16, 249 - Math.cos(angle) * 16)
      circle(422, 249, 5, 5, ivory)
      text(422, 279, ['关阀', '半开', '开足'][r.valve])
      box(465, 233, 68, 44, jade, ink, pool)
      text(499, 247, '室温', mint)
      text(499, 264, hot.temp + '°C', ivory, 18)
      box(22, 212, 95, 92, pine, ink, brass, plum)
      boards(26, 217, 87, 82, 22)
      circle(70, 245, 24, 16, sand)
      circle(70, 245, 14, 9, plum)
      R(72, 254, 29, 6, ivory)
      text(70, 277, '封窗胶条')
      if (hot.frost && !r.curtain) {
        speck(80, 131, 438, 73, 1200, '#abc9eeb0', 2)
      }
    }
    function water() {
      if (!r || !hot.water) return
      for (let i = -1 - Math.floor(extra / 31); i < 21 + extra / 31; i++)
        for (let j = 0; j < 11; j++) {
          box(
            i * 31,
            j * 31,
            31,
            31,
            ['#36616a', '#38676e', '#396c70', '#487676'][random(4)],
            jade,
            '#80a89d',
            '#2c484f'
          )
          speck(i * 31, j * 31, 29, 27, 8, '#e2dbb036')
        }
      R(-extra, 183, width, 170, '#16253965')
      box(65, 25, 213, 102, '#406275', ink, ivory, '#745349')
      R(70, 29, 201, 91, '#779b9e')
      polygon('#a9c8ba', 93, 111, 147, 30, 192, 30, 139, 111)
      polygon('#95b7b3', 147, 112, 201, 30, 214, 30, 158, 112)
      speck(75, 32, 192, 83, r.washed ? 1620 : 153, '#eae9b49a', 2)
      if (r.washed) text(172, 76, '镜上有字', jade)
      boards(-extra, 209, width, 155, 27)
      R(-extra, 269, width, 2, ink)
      box(26, 215, 283, 81, '#b9b9a4', plum, pale, '#626476')
      circle(169, 239, 124, 31, ivory)
      circle(169, 239, 108, 25, '#a39883')
      circle(169, 243, 95, 19, '#c6d1bb')
      circle(166, 248, 11, 4, jade)
      circle(166, 248, 6, 2, ink)
      box(150, 148, 38, 72, '#687887', plum, ivory, coal)
      box(159, 140, 21, 80, '#7497a6', plum, ivory, jade)
      R(164, 147, 7, 67, '#b1bfb4')
      R(157, 217, 24, 3, coal)
      const tap = 80 + r.tap * 22
      for (let i = 0; i <= 8; i++) {
        const x = 80 + i * 22
        R(x - 9, 155, 19, 7, i < 4 ? pool : i === 4 ? sand : rust)
        R(x, 150, 1, 4, ivory)
      }
      box(tap - 8, 143, 17, 30, '#b4b1a1', ink, pale, jade)
      R(tap - 4, 149, 8, 9, r.tap > 5 ? rust : jade)
      plaque(
        169,
        104,
        96,
        hot.water.blocked ? '无热水' : hot.water.temperature + '°C',
        hot.water.reason ? red : jade,
        16
      )
      if (!hot.water.blocked) {
        R(162, 220, 12, 21, '#9be7f1b2')
        animate.push((t) => {
          for (let i = 0; i < 9; i++) {
            R(162 + i, 221 + ((t * 3 + i * 7) % 15), 1, 5, '#f0ffff94')
            R(161 + i * 2, 242 - Math.floor(Math.sin(t + i) * 3), 2, 1, '#f0f7fc')
          }
        })
      }
      R(337, 16, 7, 112, jade)
      R(338, 18, 2, 108, ivory)
      R(320, 21, 72, 7, coal)
      R(320, 22, 72, 2, ivory)
      if (!r.washed) {
        blanket(315, 27, 80, 94, 1)
        text(355, 53, '热水澡', ivory, 16)
        text(355, 75, hot.water.minutes + ' 分')
      } else {
        blanket(315, 27, 51, 115, 0)
        text(339, 82, '已用')
      }
      box(449, 34, 117, 86, pine, ink, brass, plum)
      woodwork(453, 39, 108, 76, 18)
      plaque(507, 74, 86, '卫生间 →')
      box(421, 166, 51, 67, sea, ink, ivory, jade)
      box(429, 158, 38, 54, plum, ink, sand, coal)
      box(343, 145, 96, 114, '#2c7474', plum, pale, jade)
      R(348, 148, 18, 105, '#549692')
      R(351, 151, 3, 100, '#a6b7a2')
      box(351, 126, 80, 20, ink, plum, ivory, jade)
      R(362, 120, 58, 8, sand)
      R(351, 149, 80, 5, brass)
      R(359, 229, 67, 1, sand)
      text(393, 195, '白开水')
      text(393, 214, r.jug + ' ml', ivory, 16)
      box(542, 213, 27, 32, sand, ink, ivory, oak)
      box(492, 200, 57, 61, ivory, ink, pale, '#75656a')
      circle(520, 201, 28, 6, sand)
      circle(520, 201, 24, 5, r.cup ? pool : '#b49076')
      R(494, 211, 52, 3, red)
      text(520, 231, r.cup + ' ml', oak)
      text(520, 248, r.cup ? '端起' : '水杯', jade)
      text(400, 279, '倒半杯')
      text(514, 279, '倒满杯')
      hanging(296, 17)
    }
    function bedside() {
      if (!r || !p) return
      wall(161)
      boards(-extra, 167, width, 193, 33, ['#764133', '#934f33', '#874438'])
      R(-extra, 166, width, 25, '#1b182645')
      glow(369, 189, 200, '#ffbf652c')
      for (let i = 0; i < 2; i++) {
        const x = 59 + i * 99
        box(x, 64, 78, 76, '#d9c89f', coal, pale, oak)
        box(x + 5, 69, 68, 65, sand, plum, ivory, oak)
        for (let n = 0; n < 2; n++) {
          R(x + 22 + 27 * n, 88, 6, 18, ink)
          R(x + 24 + 27 * n, 91, 2, 11, coal)
        }
        R(x + 35, 113, 8, 7, ink)
        const known = r.probes & (1 << i)
        const fine = i === p.slot
        if (known && !fine) {
          polygon(red, x + 7, 126, x + 11, 132, x + 70, 77, x + 66, 71)
          polygon(red, x + 7, 77, x + 11, 71, x + 70, 126, x + 66, 132)
        }
        if (known && fine) {
          R(x + 60, 79, 5, 5, mint)
          glow(x + 62, 81, 10, '#75ffd09a')
        }
        plaque(x + 39, 45, 78, known ? (fine ? '5 W 通电' : '已停用') : i ? '桌边' : '床头')
      }
      if (r.plug >= 0) {
        const x = 97 + r.plug * 99
        box(x - 24, 88, 50, 33, coal, ink, jade, black)
        for (let i = 0; i < 4; i++)
          path(i === 0 ? pool : ink, x + i, 119, x + i, 137, x - 20 + i, 162, 67 + i, 190, 64 + i, 209)
      } else {
        path(ink, 65, 209, 34, 185, 45, 165, 56, 163)
        box(52, 154, 31, 17, jade, ink, sea, black)
        R(82, 157, 8, 2, sand)
        R(82, 165, 8, 2, sand)
      }
      box(39, 201, 132, 54, ink, black, pool, black)
      R(43, 205, 123, 45, jade)
      text(101, 221, deps.W.power(s).percent + '%', mint, 20)
      text(103, 241, r.plug >= 0 ? '拔出插头' : '接线充电', ivory)
      enamel(222, 229)
      circle(clockX, 241, 106, 13, '#160f2695')
      for (const a of [-1, 1]) {
        circle(clockX + 58 * a, 87, 40, 34, ink)
        circle(clockX + 58 * a, 87, 38, 32, red)
        circle(clockX + 58 * a - 5, 85, 31, 30, rust)
        R(clockX + 58 * a - 16, 66, 14, 2, honey)
        box(clockX + 52 * a - 12, 224, 24, 21, brass, plum, ivory, oak)
      }
      R(clockX - 3, 43, 6, 23, brass)
      box(clockX - 9, 40, 18, 5, brass, plum, ivory, oak)
      for (const [i, k] of [ink, brass, pine, red, rust, honey, plum, sand, ivory].entries())
        circle(clockX, clockY, 91 - i, 91 - i, k)
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI) / 30
        const x = clockX + Math.sin(a) * 77,
          y = clockY - Math.cos(a) * 77
        R(x - 1, y - 1, i % 5 === 0 ? 3 : 1, i % 5 === 0 ? 3 : 1, oak)
        if (i % 5 === 0) text(clockX + Math.sin(a) * 65, clockY - Math.cos(a) * 65, i ? i / 5 : 12, ink, 15)
      }
      function hands(t: number) {
        const m = (t * Math.PI) / 30,
          h = (t * Math.PI) / 360
        for (let i = -1; i <= 1; i++) {
          path(ink, clockX + i, clockY, clockX + i + Math.sin(m) * 51, clockY - Math.cos(m) * 51)
          path(red, clockX, clockY + i, clockX + Math.sin(h) * 36, clockY + i - Math.cos(h) * 36)
        }
        circle(clockX, clockY, 5, 5, red)
        circle(clockX, clockY, 3, 3, brass)
        box(clockX - 31, clockY + 27, 62, 20, jade, ink, oak, pale)
        text(clockX, clockY + 36, dates.hm(t), mint, 16)
      }
      animate.push((t, hand) => {
        const set = hand?.alarm !== undefined || (typeof r.alarm === 'object' && !!r.alarm?.at)
        const time = hand?.alarm ?? hot.display ?? 0
        hands(set ? time : dates.minute(s))
        const note = set
          ? '响铃时刻'
          : typeof r.alarm === 'number' && r.alarm
            ? '睡足 ' + (r.alarm === 90 ? '90分' : r.alarm / 60 + '小时')
            : r.alarm === 0
              ? '自然醒'
              : '现在'
        text(clockX, clockY + 18, note, set ? red : jade)
      })
      box(245, 250, 264, 37, oak, ink, brass, plum)
      for (const [i, n] of [0, ...deps.Repose.presets].entries()) {
        const x = 267 + i * 43
        box(x - 18, 255, 38, 27, n === r.alarm ? jade : pine, ink, n === r.alarm ? mint : sand, plum)
        text(x, 269, n === 0 ? '自然' : n === 90 ? '90分' : n / 60 + '时', ivory)
      }
      box(24, 268, 186, 57, pine, ink, honey, plum)
      box(87, 276, 59, 9, brass, plum, ivory, oak)
      R(113, 268, 72, 6, sand)
      hanging(543, 36)
      R(557, 44, 2, 169, brass)
      for (let i = 0; i < 16; i++) circle(558, 56 + i * 10, 2, 2, ivory)
      circle(558, 220, 13, 15, ink)
      circle(558, 220, 11, 13, brass)
      circle(558, 220, 6, 8, plum)
      plaque(558, 267, 69, '熄灯', red)
      if (hot.drawer && hot.story) {
        box(28, 145, 231, 152, sand, oak, pale, pine)
        R(35, 153, 216, 138, '#f7dfad')
        for (let i = 0; i < 5; i++) R(43, 173 + i * 24, 198, 1, '#6c484b85')
        text(143, 163, '前一位房客留', red)
        for (let i = 0; i < hot.story.length; i += 15)
          text(52, 189 + Math.floor(i / 15) * 24, hot.story.slice(i, i + 15), ink, 12, 'left')
        if (r.stamp) {
          box(123, 241, 119, 38, sand, red, red, red)
          text(182, 252, dates.when(r.stamp).split(' ')[0], red)
          text(182, 270, deps.Shangnanze.lodging(s.loc), red)
        } else {
          circle(78, 253, 13, 13, red)
          R(74, 248, 9, 25, red)
          box(55, 269, 48, 9, red, plum, honey, oak)
          text(176, 260, '按一枚留念章', red)
        }
      }
    }
    function call() {
      if (!r || !p) return
      wall(126)
      boards(-extra, 132, width, 228)
      R(-extra, 132, width, 228, '#20122543')
      windowPane(356, 31, 174, 123, 3, true)
      box(91, 78, 193, 212, coal, black, pool, ink)
      box(98, 85, 178, 196, jade, black, sea, ink)
      R(112, 92, 146, 159, '#14303b')
      for (let i = 1; i <= 12; i++) {
        const [x, y] = dial(i)
        box(x - 17, y - 15, 34, 30, [10, 12].includes(i) ? red : sand, ink, ivory, oak)
        text(x, y, i === 10 ? '*' : i === 12 ? '#' : i === 11 ? 0 : i, [10, 12].includes(i) ? ivory : ink, 18)
      }
      text(183, 266, '前台 0　 查号 1', ivory)
      animate.push((t) => {
        const feedback = hot.number === 0 || hot.number > 0
        if (feedback && t < 4) {
          const [x, y] = dial(hot.number || 11)
          R(x - 17, y - 14, 34, 29, '#100e2654')
          R(x - 17, y - 15, 34, 2, ink)
        }
        if (hot.receiver) {
          R(257, 90, 8, 4, t % 11 < 7 ? brass : rust)
          for (let i = 0; i < 4; i++) R(286 + i * 5, 146, 2, Math.round(4 + Math.sin(t / 3 + i * 2) * 3), mint)
        }
      })
      const lift = hot.receiver
      const x = lift ? 34 : 91
      for (let i = 0; i < 8; i++) {
        circle(x + 8 * i, 286 + Math.sin(i / 2) * 4, 6, 7, ink)
        circle(x + 8 * i, 286 + Math.sin(i / 2) * 4, 4, 5, oak)
      }
      box(x - 11, 89, 23, 164, ink, black, jade, black)
      for (const y of [95, 235]) {
        box(x - 21, y - 9, 44, 44, coal, black, sea, black)
        for (let j = 0; j < 18; j++) R(x - 14 + (j % 6) * 5, y + 7 + Math.floor(j / 6) * 5, 3, 3, black)
      }
      box(329, 134, 206, 149, '#e9d19e', ink, pale, pine)
      text(435, 154, '客房通讯录', red, 16)
      text(435, 178, '0　值班室 · 找人', oak)
      text(435, 201, '1　问房号 · 失物招领', oak)
      text(435, 224, '2　报时 · 气温', oak)
      text(435, 247, '3　隔壁电视节目', oak)
      text(435, 270, '9　晚安留言', oak)
    }
    const render: Record<string, () => void> = {
      lobby: reception,
      album,
      counter: reception,
      receipt: reception,
      desk: board,
      ledger: register,
      renew: register,
      hall: hallway,
      chamber,
      bed,
      glass,
      sink: water,
      lamp: bedside,
      phone: call,
    }
    render[scene]()
    R(-extra, 0, width, 28, '#0c152845')
    R(-extra, 302, width, 58, '#0c152867')
    for (let i = 0; i < 4; i++) {
      const a = 14 + i * 11
      R(-extra, 0, a, 360, '#0913231f')
      R(600 + extra - a, 0, a, 360, '#0913231f')
    }
    speck(-extra, 0, width, 360, width * 10, '#160a1d13')
    speck(-extra, 0, width, 360, width * 8, '#fff6d611')
    const ceiling: Record<string, number[][]> = {
      lobby: [
        [114, 43, 153],
        [442, 48, 157],
        [150, 178, 122],
        [313, 174, 179],
      ],
      desk: [
        [70, 83, 152],
        [316, 86, 216],
        [482, 172, 154],
      ],
      ledger: [
        [176, 95, 232],
        [428, 166, 231],
      ],
      hall: [
        [126, 52, 124],
        [283, 52, 124],
        [440, 52, 124],
        [295, 288, 156],
      ],
      chamber: [
        [169, 56, 167],
        [298, 114, 148],
        [533, 93, 108],
      ],
      lamp: [
        [401, 152, 205],
        [551, 57, 151],
        [143, 115, 142],
      ],
      glass: [
        [218, 88, 174],
        [361, 88, 174],
        [303, 249, 173],
      ],
      bed: [
        [58, 183, 201],
        [271, 123, 208],
        [480, 153, 185],
      ],
      sink: [
        [295, 66, 214],
        [456, 192, 182],
        [133, 203, 174],
      ],
      phone: [
        [171, 126, 206],
        [428, 136, 160],
      ],
    }
    const lamps = ceiling[scene] || ceiling[scene === 'renew' || scene === 'album' ? 'ledger' : 'lobby']
    const mask = document.createElement('canvas')
    mask.width = width
    mask.height = 360
    const lighting = context2d(mask)
    const shadow = lighting.createImageData(width, 360)
    const reflected = lighting.createImageData(width, 360)
    const dusk = day ? 0.27 : 0.46
    for (let j = 0; j < 360; j++) {
      for (let i = 0; i < width; i++) {
        const x = i - extra
        const u = 4 * (j * width + i)
        let brightness = 0
        for (const [a, b, r] of lamps) {
          const d = (x - a) ** 2 + (j - b) ** 2 * 0.87
          if (d > r * r) continue
          brightness += 1 - d / (r * r)
        }
        const v = Math.max(0, 1 - brightness)
        const shade = Math.max(0, dusk * v + ((i + j) % 2 ? 0.012 : -0.012))
        shadow.data[u] = shadow.data[u + 1] = 255 * (1 - shade)
        shadow.data[u + 2] = 255 * (1 - shade * 0.7)
        reflected.data[u] = 5 * shade
        reflected.data[u + 1] = 13 * shade
        reflected.data[u + 2] = 38 * shade
        shadow.data[u + 3] = reflected.data[u + 3] = 255
      }
    }
    g.save()
    lighting.putImageData(shadow, 0, 0)
    g.globalCompositeOperation = 'multiply'
    g.drawImage(mask, -extra, 0)
    lighting.putImageData(reflected, 0, 0)
    g.globalCompositeOperation = 'lighter'
    g.drawImage(mask, -extra, 0)
    g.restore()
    function fingers(x: number, y: number) {
      const skin = '#f1b17d'
      polygon(
        ink,
        x - 24,
        y + 17,
        x - 16,
        y + 6,
        x - 4,
        y + 5,
        x + 11,
        y + 17,
        x + 34,
        y + 56,
        x + 12,
        y + 79,
        x - 21,
        y + 49
      )
      polygon(
        skin,
        x - 22,
        y + 17,
        x - 15,
        y + 7,
        x - 4,
        y + 7,
        x + 10,
        y + 19,
        x + 32,
        y + 55,
        x + 11,
        y + 75,
        x - 19,
        y + 49
      )
      polygon(
        '#b96958',
        x - 18,
        y + 27,
        x - 3,
        y + 27,
        x + 15,
        y + 43,
        x + 28,
        y + 56,
        x + 15,
        y + 68,
        x - 16,
        y + 46
      )
      for (let j = 0; j < 3; j++) {
        circle(x + 5 + j, y + 12 + j * 9, 14, 6, oak)
        circle(x + 5 + j, y + 12 + j * 9, 13, 5, skin)
        R(x - 4 + j, y + 10 + j * 9, 5, 2, '#ffe2ba')
      }
      polygon(ink, x - 22, y + 56, x + 30, y + 38, x + 64, y + 115, x + 4, y + 120)
      polygon(jade, x - 19, y + 58, x + 29, y + 41, x + 58, y + 110, x + 6, y + 110)
      path(pool, x - 20, y + 60, x + 29, y + 43)
      path('#669592', x - 17, y + 64, x + 31, y + 47)
      path(pool, x - 12, y + 78, x + 34, y + 59)
    }
    return (t: number, hand: Hand | null) => {
      g = stage
      g.drawImage(base, 0, 0)
      g.save()
      g.translate(extra, 0)
      for (const a of animate) a(t, hand)
      if (scene === 'hall' && hot.tried && t < 26) {
        const side = hot.doors.indexOf(hot.tried)
        if (side !== -1) {
          const x = gate(side) + 40
          glow(x, 158, 13, '#ff2636ba')
          R(x - 2, 157, 5, 3, t % 4 < 2 ? '#ff3646' : red)
        }
      }
      if (p && (scene === 'hall' || scene === 'counter')) {
        const a = hand?.x ?? 298,
          b = hand?.y ?? 257
        fingers(a + 15, b + 3)
        fob(a, b - 28, p.side, true)
        circle(a + 11, b + 13, 8, 6, '#efa575')
      } else if (hand) {
        fingers(hand.x, hand.y)
      }
      if (hand?.shade && r) {
        const swing = hand.shade
        if (!r.curtain) {
          curtain(57, 15, swing, 210, 1)
          curtain(543, 15, swing, 210, -1)
        } else {
          const span = Math.min(184, 243 - swing)
          if (street?.naturalWidth > 0) {
            const sw = street.naturalWidth / 2,
              sh = Math.floor(street.naturalHeight / 2)
            g.drawImage(
              street,
              sw * (s.loc % 2) + sw / 2 - span,
              sh * ((s.loc % 4) >> 1),
              span * 2,
              360,
              300 - span,
              22,
              span * 2,
              183
            )
            R(298, 25, 6, 181, ink)
          }
        }
      }
      if (hand?.ghost) hand.ghost({ R, path, box })
      if (t % 16 < 13) {
        for (const q of items) {
          if (!q.active) continue
          const x = q.x + q.w / 2,
            y = q.y - 6 + Math.round(Math.sin(t / 3) * 2)
          polygon(ink, x - 6, y - 7, x + 6, y - 7, x, y + 2)
          polygon(brass, x - 5, y - 6, x + 5, y - 6, x, y)
        }
      }
      g.restore()
    }
  }
  return Object.freeze({ paint, gate, hook, hem, clockX, clockY, dial })
}
export type InnArtApi = ReturnType<typeof createInnArt>

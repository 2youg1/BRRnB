import { CampPixel, type Pixels } from './camp-pixel.ts'
import { minute } from './calendar.ts'
import type { WorldState } from './state'
import type { MobileShift } from './mobile'
type State = WorldState & { mobileShift: MobileShift }
export type Rect = [number, number, number, number]
type Dependencies = { W: { weather(s: State): { precip: number; temp: number } } }
export function createMobileArt(deps: Dependencies) {
  const black = '#0e1221',
    ink = '#191b2b',
    rim = '#ffe5a3',
    light = '#fff6d5',
    mint = '#78f4d2',
    copper = '#d98652',
    rust = '#944a34',
    yellow = '#ffbc56',
    red = '#ea5636',
    iron = '#52677a',
    blue = '#263d55',
    jade = '#298589',
    ice = '#a0cede'
  const cache = new Map<string, HTMLCanvasElement>()
  function stamp(
    p: Pixels,
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    sw: number,
    sh: number,
    paint: (a: Pixels) => void
  ) {
    let c = cache.get(key)
    if (!c) {
      if (cache.size > 130) {
        const first = cache.keys().next()
        if (!first.done) cache.delete(first.value)
      }
      c = document.createElement('canvas')
      const a = CampPixel.create(c, 6738, sw, sh)
      paint(a)
      cache.set(key, c)
    }
    p.ctx.drawImage(c, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h))
  }
  function plate(
    p: Pixels,
    x: number,
    y: number,
    w: number,
    h: number,
    c: string,
    d: string,
    shine = ice,
    shadow = black
  ) {
    const { rect, fade, patch } = p
    rect(x - 2, y, w + 4, h, black)
    rect(x, y - 2, w, h + 4, black)
    rect(x, y + 2, w, h, shadow)
    fade(x, y, w, h - 1, c, d)
    rect(x, y, w, 1, shine)
    rect(x, y, 1, h - 1, '#fffde237')
    rect(x + w - 2, y + 1, 2, h - 1, '#0a0f223c')
    patch(x, y + 1, w, h - 2, ['#fff8d43d', '#0b152932', '#ffe3ba17'], (w * h) / 32, 3)
  }
  function screw(p: Pixels, x: number, y: number) {
    p.ellipse(x, y, 2, 2, black)
    p.ellipse(x, y, 1, 1, '#8a8c93')
    p.line(x - 1, y + 1, x + 1, y - 1, blue)
    p.dot(x - 1, y - 1, rim)
  }
  function bulb(p: Pixels, x: number, y: number, c: string, w = 5) {
    p.rect(x - 1, y - 1, w + 2, 5, black)
    p.rect(x, y, w, 3, c)
    p.rect(x, y + 1, w - 1, 1, light)
    p.halo(x + w / 2, y + 1, w * 2, c + '85')
  }
  function wire(p: Pixels, x: number, y: number, u: number, v: number, c = jade, thick = 4, bend = 14) {
    const path = []
    const low = Math.max(y, v) + bend
    for (let i = 0; i <= 45; i++) {
      const t = i / 45,
        r = 1 - t
      path.push(
        x * (r * r * r + 3 * t * r * r) + u * (t * t * t + 3 * r * t * t),
        y * r * r * r + low * 3 * t * r + v * t * t * t
      )
    }
    p.path(path, black, thick + 2)
    p.path(path, c, thick)
    p.path(
      path.map((a, i) => (i % 2 ? a - 1 : a)),
      '#fff3be65',
      1
    )
  }
  function wood(p: Pixels, y: number) {
    const { w, h, rect, fade, rand, patch, pick } = p
    rect(0, y, w, h - y, ink)
    for (let j = y; j < h; j += 30) {
      fade(0, j, w, 29, '#a66643', '#774234')
      rect(0, j, w, 1, '#dfa06a')
      for (let i = 0; i < w / 3; i++) {
        const x = rand(w)
        rect(x, j + 1 + rand(28), rand(39) + 1, 1, pick(['#ffd38f2b', '#33172a46', '#f2b45333', '#1c102239']))
      }
      patch(0, j, w, 29, ['#22132570', '#ffca7858', '#b0433036'], w, 4)
      for (let x = 15; x < w; x += 132) screw(p, x, j + 8)
    }
    fade(0, y, w, h - y, '#ef742115', '#220e2672')
    rect(0, y, w, 4, black)
    rect(0, y + 1, w, 1, rim)
  }
  function mat(p: Pixels, x: number, y: number, w: number, h: number) {
    const { rect, line, patch, fade } = p
    rect(x + 4, y + 4, w, h, '#100d1c83')
    plate(p, x, y, w, h, '#246266', '#143845', '#6bb19e')
    for (let dx = 5; dx < w - 4; dx += 10) line(x + dx, y + 4, x + dx, y + h - 4, '#b3e6cd19')
    for (let dy = 5; dy < h - 4; dy += 10) line(x + 5, y + dy, x + w - 5, y + dy, '#a2eddd12')
    for (let dx = 6; dx < w - 6; dx += 4) rect(x + dx, y + h - 7, 1, dx % 20 === 2 ? 5 : 2, '#ffe4a5b8')
    patch(x, y, w, h, ['#15283836', '#d4f6e121'], (w * h) / 19)
    fade(x, y, w, h, '#091e3692', '#40888a04', false)
    rect(x + 4, y + 3, w - 8, 1, '#9fdcc6a5')
  }
  function window(p: Pixels, s: State, y: number) {
    const { rect, w, fade, rand, halo } = p
    const day = minute(s) > 400 && minute(s) < 1020
    const size = Math.max(w * (s.mobileShift.plan === 'cell' || s.mobileShift.plan === 'port' ? 0.64 : 1), y * 2)
    fade(0, 0, w, p.h, day ? '#546d91' : '#101736', day ? '#c3dddf' : '#655469')
    for (let x = (w - size) / 2 - size; x < w; x += size) CampPixel.district(p, s, x, 0, size, y, day)
    fade(0, 0, w, y, '#0e14252e', '#21162a35')
    rect(0, y, w, p.h - y, '#344158')
    for (let i = 0; i < w; i++) {
      const x = rand(w),
        yy = y + rand(58)
      rect(x, yy, 1 + rand(11), 1, p.pick(['#769fd452', '#ffae795f', '#0a102535', '#92c7de59']))
    }
    const snow = deps.W.weather(s).precip > 0
    if (snow) for (let i = 0; i < w / 2; i++) rect(rand(w), rand(y), 1, 1 + rand(3), '#f4fbffaa')
    halo(w * 0.16, y - 25, 77, '#fc954b46')
    halo(w * 0.91, y - 21, 63, '#fba65a42')
  }
  function bins(p: Pixels, x: number, y: number, w: number, h: number) {
    const { rect, rand, pick, fade } = p
    rect(x, y, w, h, ink)
    const hs = Math.max(20, Math.round(h / 6))
    for (let j = 0; j < h; j += hs) {
      const by = y + j
      for (let i = 0; i < w; i += 22) {
        const bx = x + i
        rect(bx + 1, by, 21, hs - 2, pick(['#533841', '#624449', '#455063', '#344361', '#355764', '#2a4057']))
        rect(bx + 2, by + 2, 19, 2, '#b3b6b778')
        rect(bx + 3, by + 6, 16, 6, pick(['#ffdc9c', ice, '#aac6be', '#928280']))
        rect(bx + 5, by + 8, 3 + rand(10), 2, ink)
        rect(bx + 6, by + 14, 10, 3, black)
        rect(bx + 7, by + 14, 8, 1, '#d7c7b6')
        if (rand(4) === 1) rect(bx + 2, by + 13, 2, 4, red)
      }
      rect(x, by + hs - 2, w, 1, copper)
    }
    fade(x, y, w, h, '#15163274', '#15163223')
  }
  function clerk(p: Pixels, x: number, y: number, H: number, phase: string) {
    const busy = ['open', 'fit', 'verify'].includes(phase)
    const happy = phase === 'done'
    stamp(p, 'clerk' + busy + happy + (phase === 'intake'), x, y - H / 2, H * 1.1, H, 132, 120, (a) => {
      const { rect, ellipse, path, shape, line, patch, dot } = a
      const hair = '#3e2831',
        shadow = '#572c32',
        mid = '#be6449',
        skin = '#f2a36c',
        cheek = '#e48356',
        pale = '#ffd397'
      ellipse(91, 30, 21, 17, black)
      ellipse(91, 30, 18, 15, hair)
      path([98, 21, 106, 22, 110, 27, 110, 34, 104, 38], shadow, 3)
      path([95, 17, 100, 15, 107, 18], copper, 2)
      shape([13, 120, 17, 95, 25, 86, 55, 78, 78, 77, 109, 88, 116, 95, 125, 120], black)
      shape([17, 120, 19, 98, 27, 88, 52, 81, 74, 79, 105, 88, 113, 96, 121, 120], '#275465')
      shape([28, 88, 53, 80, 76, 80, 107, 89, 100, 95, 82, 89, 51, 89, 26, 95], '#46979a')
      path([30, 96, 23, 104, 19, 119], '#93c9b3', 2)
      rect(44, 88, 44, 34, '#223845')
      path([37, 86, 42, 103, 42, 120], black, 4)
      path([95, 86, 90, 102, 90, 120], black, 4)
      for (const q of [40, 88]) {
        rect(q, 98, 5, 7, '#b16a40')
        rect(q + 1, 99, 3, 3, '#ffe49a')
      }
      rect(49, 103, 31, 14, '#d9b574')
      rect(51, 104, 29, 11, rim)
      rect(52, 106, 6, 6, red)
      rect(62, 106, 13, 2, blue)
      rect(62, 110, 8, 1, iron)
      path([47, 78, 50, 87, 67, 95, 84, 86, 86, 76], black, 10)
      path([47, 78, 50, 87, 67, 95, 84, 86, 86, 76], rust, 7)
      path([48, 78, 52, 86, 67, 92, 83, 85, 85, 78], red, 4)
      const down = busy ? 6 : 1
      a.ctx.translate(0, down)
      ellipse(65, 48, 39, 38, black)
      ellipse(65, 46, 37, 36, hair)
      ellipse(65, 44, 34, 35, shadow)
      ellipse(65, 49, 35, 34, hair)
      ellipse(28, 58, 7, 10, black)
      ellipse(29, 58, 5, 7, cheek)
      ellipse(99, 58, 8, 10, ink)
      ellipse(98, 58, 6, 7, mid)
      ellipse(98, 63, 2, 2, rim)
      shape([32, 34, 91, 30, 97, 43, 93, 70, 82, 80, 71, 85, 54, 85, 42, 80, 32, 68], black)
      shape([34, 34, 90, 33, 94, 45, 91, 68, 81, 78, 70, 82, 54, 82, 44, 78, 35, 67], mid)
      shape([34, 38, 80, 36, 89, 45, 89, 67, 76, 79, 55, 79, 44, 74, 35, 66], skin)
      rect(36, 50, 51, 14, pale)
      rect(40, 62, 42, 9, '#ffb77d')
      rect(40, 44, 47, 5, '#ffbc78')
      shape(
        [
          31, 56, 27, 39, 33, 30, 53, 18, 87, 23, 96, 36, 98, 58, 84, 52, 74, 37, 76, 49, 64, 44, 57, 36, 55, 43,
          41, 49, 46, 43, 33, 51,
        ],
        hair
      )
      path([31, 46, 43, 37, 46, 29, 43, 37, 44, 42], rust, 2)
      path([76, 32, 83, 42, 94, 49], shadow, 4)
      path([53, 28, 63, 37, 68, 38], rust, 2)
      for (const q of [46, 75]) {
        path([q - 5, 49, q + 2, 48, q + 5, 49], hair, 2)
        rect(q - 8, 53, 19, 1, '#994944')
        rect(q - 4, 54, 9, 5, light)
        if (busy) path([q - 5, 55, q - 1, 57, q + 5, 56], black, 2)
        else {
          rect(q - 3, 53, 6, 8, ink)
          dot(q - 2, 54, light)
          rect(q - 1, 59, 2, 1, rust)
        }
        line(q - 8, 64, q + 3, 64, cheek, 2)
        for (let j = 0; j < 3; j++) line(q - 6 + 3 * j, 63, q - 7 + 3 * j, 65, '#c95849')
      }
      path([58, 60, 56, 64, 60, 64], mid)
      path(happy ? [54, 69, 58, 72, 65, 72, 68, 69] : [56, 71, 63, 71, 65, 70], shadow, 2)
      line(58, 73, 62, 73, pale)
      for (const q of [33, 64]) {
        path([q, 50, q + 23, 50, q + 24, 58, q + 19, 62, q + 6, 62, q + 1, 58, q, 50], ink, 2)
        path([q + 2, 52, q + 9, 52, q + 5, 56], light)
        rect(q + 2, 52, 20, 7, '#aed3e52e')
      }
      line(56, 52, 65, 52, ink, 2)
      line(89, 51, 96, 50, ink, 2)
      path([27, 37, 32, 26, 52, 20, 78, 20, 96, 27, 102, 39], black, 10)
      path([28, 37, 33, 26, 52, 21, 78, 21, 95, 28, 101, 39], '#397b78', 7)
      path([28, 35, 34, 26, 52, 20, 78, 20, 95, 26, 101, 38], mint, 2)
      rect(38, 15, 44, 12, black)
      rect(42, 17, 38, 10, iron)
      for (const q of [45, 65]) {
        ellipse(q + 6, 20, 9, 9, black)
        ellipse(q + 6, 20, 7, 7, iron)
        ellipse(q + 6, 20, 6, 6, ice)
        ellipse(q + 7, 21, 5, 5, '#326280')
        line(q + 2, 20, q + 7, 15, light, 2)
        dot(q + 7, 24, mint)
      }
      a.ctx.translate(0, -down)
      if (phase !== 'intake' && phase !== 'done') return
      for (const q of [12, 86]) {
        shape([q, 119, q + 1, 111, q + 10, 104, q + 27, 104, q + 36, 111, q + 36, 120], black)
        shape([q + 3, 118, q + 4, 111, q + 12, 106, q + 24, 106, q + 33, 112, q + 33, 119], '#5b8d9a')
        rect(q + 7, 111, 22, 6, '#98c4bd')
        rect(q + 13, 107, 9, 3, ice)
        for (let i = 0; i < 3; i++) rect(q + 10 + i * 8, 113, 2, 6, blue)
        patch(q + 8, 110, 20, 5, ['#f1ddab9a', mint], 8)
      }
      path([107, 108, 119, 82, 120, 78], black, 4)
      path([107, 107, 119, 82, 120, 78], yellow, 2)
      line(120, 79, 122, 73, ice)
    })
  }
  function lamp(p: Pixels, x: number, y: number, r: number, bottom: number) {
    const { line, path, ellipse, shape, halo } = p
    const pts = [x + r * 1.7, bottom - 7, x + r * 2.3, y - r * 1.3, x + r * 0.3, y - r * 0.7, x, y]
    for (let v = 0; v < 2; v++) {
      const a = pts.map((q, i) => (i % 2 === 0 ? q + v * 5 : q + v * 4))
      path(a, black, 4)
      path(a, iron, 2)
      path(a, '#9fb9bc', 1)
    }
    plate(p, pts[0] - 12, bottom - 6, 27, 5, iron, ink)
    screw(p, pts[0] + 2, bottom - 7)
    for (let i = 2; i < pts.length; i += 2) screw(p, pts[i], pts[i + 1])
    shape([x - r, y + 2, x - r * 0.4, y - r * 0.7, x + r * 0.35, y - r * 0.7, x + r, y + 2], black)
    shape([x - r + 4, y, x - r * 0.4, y - r * 0.6, x + r * 0.25, y - r * 0.6, x + r - 3, y], '#296863')
    path([x - r + 6, y - 2, x - r * 0.35, y - r * 0.5, x + r * 0.2, y - r * 0.5], '#89d6b7', 2)
    line(x - r, y, x + r, y, ink, 3)
    ellipse(x, y + 2, r - 3, 3, yellow)
    ellipse(x, y + 2, r - 7, 2, light)
    halo(x, y + 3, r * 2, '#ffb34893')
    shape([x - r + 2, y + 4, x + r - 2, y + 4, x + r * 2.5, y + r * 3, x - r * 2.5, y + r * 3], '#ffe99a15')
    halo(x, y + r * 2.4, r * 3, '#ffd8714c')
  }
  function monitor(p: Pixels, x: number, y: number, w: number, h: number, on: boolean) {
    const { rect, line, patch, fade, rand } = p
    rect(x + 5, y + h - 5, w, 12, black)
    plate(p, x, y, w, h, '#d7b382', '#815a4b', light)
    plate(p, x + 6, y + 7, w - 13, h - 19, '#364a50', ink, '#6c5346')
    fade(x + 10, y + 11, w - 21, h - 28, '#0b333e', '#174247')
    patch(x + 10, y + 11, w - 20, h - 28, ['#172d40b0', '#c7ffff25'], w * h * 0.06)
    for (let i = 12; i < h - 16; i += 3) rect(x + 10, y + i, w - 21, 1, '#130c2836')
    const mid = y + h - 23
    if (h > 82) {
      for (let i = 10; i < w - 11; i += 6) line(x + i, mid - 4, x + i, mid + 3, '#83e8d74a')
      let old = mid
      for (let i = 11; i < w - 11; i++) {
        const next = on ? mid + Math.round(Math.sin(i / 5) * 2) - ((i + 10) % 37 < 4 ? 5 : 0) : mid
        line(x + i - 1, old, x + i, next, mint)
        old = next
      }
    }
    for (let i = 16; i < w * 0.55; i += 3) rect(x + i, y + h - 8, 1, 4, ink)
    bulb(p, x + w - 25, y + h - 8, on ? mint : yellow, 9)
    screw(p, x + 6, y + h - 6)
    screw(p, x + w - 7, y + h - 6)
    for (let i = 0; i < 8; i++) rect(x + 9 + rand(w - 35), y + 1, rand(11), 2, '#fad67f4f')
  }
  function shop(p: Pixels, s: State, split: number, screen: Rect, portrait: boolean) {
    const { rect, line, fade, w, h, rand, patch, halo } = p
    window(p, s, split)
    const left = portrait ? w * 0.08 : w * 0.3,
      right = portrait ? w * 0.94 : w * 0.76
    for (const x of [left, w * 0.48, right]) {
      rect(x - 3, 0, 6, split, ink)
      rect(x, 0, 2, split, '#77969d')
    }
    rect(0, split * 0.36, w, 3, blue)
    line(0, split * 0.36 + 3, w, split * 0.36 + 3, ice)
    fade(0, 0, w, split, '#131428a4', '#48638224')
    if (!portrait) {
      bins(p, -15, 0, left + 16, split)
      bins(p, right, 0, w - right, split)
      plate(p, right + 4, split * 0.33, w - right - 8, split * 0.34, '#164955', '#18434a', '#ffc873')
      line(right + 10, split * 0.33 + 3, w - 12, split * 0.33 + 3, yellow)
      line(right + 10, split * 0.67 - 4, w - 12, split * 0.67 - 4, yellow)
      for (let i = 0; i < 8; i++) {
        const bx = right + 18 + i * 12,
          bh = 14 + rand(17)
        plate(p, bx, split - bh, 9, bh, p.pick([rust, jade, iron, '#be8546']), '#382d36')
        rect(bx + 1, split - bh + 7, 7, 6, '#f2dfaa')
        rect(bx + 2, split - bh + 8, 4, 1, '#b26542')
        rect(bx, split - bh - 3, 9, 2, black)
      }
      for (let i = 0; i < 3; i++)
        wire(p, left - 63 + i * 10, 0, left + 40 + i * 20, -5, [rust, ink, iron][i], 1, 68 - i * 12)
    }
    rect(0, 0, w, 9, ink)
    rect(0, 8, w, 2, '#9b5e42')
    rect(0, 10, w, 1, copper)
    for (let i = 0; i < w; i += 36) {
      rect(i, 11, 2, 6, ink)
      bulb(p, i - 1, 17, yellow, 4)
    }
    clerk(p, w * (portrait ? 0.697 : 0.607), split + 2, Math.min(split * 0.87, w * 0.47), s.mobileShift.phase)
    lamp(
      p,
      w * (portrait ? 0.475 : 0.392),
      split * (portrait ? 0.38 : 0.43),
      Math.max(13, Math.round(Math.min(split * 0.132, w * 0.048))),
      split
    )
    monitor(p, ...screen, !['intake', 'bench'].includes(s.mobileShift.phase))
    wood(p, split)
    const t = split + 8
    mat(p, w * 0.075, t, w * 0.85, h - t - 7)
    for (let i = 0; i < 9; i++) {
      const x = w * 0.015 + rand(w * 0.045),
        y = split + 12 + rand(h - split - 30)
      line(x, y, x + 4, y + 8, ink, 3)
      line(x, y, x + 4, y + 8, iron, 1)
      screw(p, x, y)
    }
    for (let i = 0; i < 3; i++) {
      const x = w - 9 - i * w * 0.019
      const y = split + 12 + i * 5
      const top = y + (h - split) * 0.44
      rect(x - 1, y, 3, top - y + 16, black)
      rect(x, y, 1, top - y + 16, ice)
      plate(p, x - 2, top, 6, (h - split) * 0.28, [red, yellow, jade][i], ink, rim)
      rect(x - 3, top + 6, 7, 3, rim)
    }
    patch(0, split, w, h - split, ['#10112827', '#fde8a424'], w * h * 0.008)
    halo(w * 0.398, split + 24, h * 0.37, '#ffe2a02c')
  }
  function cabinet(p: Pixels, s: State, y: number, split: number, area: Rect, screen: Rect, portrait: boolean) {
    const { w, h, rect, rand, patch, line, fade, shape, halo, pick } = p
    window(p, s, split + 30)
    const x = portrait ? 3 : Math.round(w * 0.085),
      width = w - 2 * x,
      height = split - y
    for (let i = 0; i < 2; i++) {
      const bx = i ? w - 8 : 8
      rect(bx, 0, 3, split, black)
      for (let j = 0; j < 6; j++) rect(bx - 1, j * 40, 5, 3, iron)
      halo(bx, split - 10, 30, '#ffab625a')
    }
    plate(p, x + 5, y + 2, width, height, '#1c4353', '#162f40', ice)
    plate(p, x, y, width, height, '#508c91', '#21415a', mint)
    for (let i = x + 7; i < w - x - 6; i += 7) line(i, y + 5, i, split - 5, '#abd4d520')
    patch(x, y, width, height, ['#1419275e', '#aee9eb38', '#ad8d5b44'], (width * height) / 18)
    rect(x + 2, split - 11, width - 4, 5, black)
    for (let i = x + 2; i < w - x - 12; i += 10) line(i, split - 7, i + 5, split - 11, yellow, 3)
    const signH = Math.round((screen[1] - y) * 0.68)
    if (signH > 9) {
      plate(p, x + 9, y + 5, width - 18, signH, '#185565', '#173544', ice)
      for (let i = 0; i < 3; i++) {
        const bx = x + 15 + i * 5
        const by = y + 8
        line(bx, by + signH - 7, bx + 6, by, copper, 2)
        line(w - bx, by + signH - 7, w - bx - 6, by, copper, 2)
      }
    }
    for (const bx of [x + 5, w - x - 5]) {
      screw(p, bx, y + 6)
      screw(p, bx, split - 20)
    }
    const [sx, sy, sw, sh] = screen
    plate(p, sx, sy, sw, sh, ink, blue, '#1a273c')
    fade(sx + 5, sy + 5, sw - 10, sh - 10, '#132739', '#09212e')
    for (let j = 8; j < sh - 5; j += 3) rect(sx + 6, sy + j, sw - 12, 1, '#367a822c')
    line(sx + 7, sy + 6, sx + sw - 7, sy + 6, '#87daca69')
    patch(sx + 5, sy + 6, sw - 11, sh - 16, ['#89d6da13', '#0000122c'], (sw * sh) / 11)
    const [ax, ay, aw, ah] = area
    plate(p, ax - 3, ay - 5, aw + 6, ah + 9, '#1a2e40', '#334e63', '#162334')
    for (let i = 0; i < aw; i += 3) rect(ax + i, ay + ah + 1, 1, 3, '#060f22')
    const indoor = deps.W.weather(s).temp >= 2
    rect(x - 3, y - 3, width + 6, 5, '#d2def0')
    rect(x - 3, y - 6, width + 6, 4, '#f2f4ff')
    for (let i = 0; i < width; i += 3) {
      const dx = x + i - 4,
        ht = rand(indoor ? 4 : 9)
      rect(dx, y - ht - 3, 8 + rand(8), ht, '#ebf2ff')
      rect(dx, y - ht - 4, 5 + rand(10), 1, '#fafdeb')
      if (rand(8) === 0) {
        const length = 4 + rand(indoor ? 6 : 16)
        line(dx, y + 1, dx, y + length, '#b1cced', 2)
        line(dx + 1, y, dx + 1, y + length - 1, '#e0ebff')
      }
    }
    patch(x - 2, y - 5, width + 5, 6, ['#91aad5a8', '#afcbd4', '#e6f1ff', '#fcfded'], width, 4, 2)
    const base = split
    plate(p, -3, base, w + 6, h - base + 6, '#5a5860', '#242236', '#c9c6b8')
    for (let j = 0; j < w; j += 40) {
      line(j, base + 2, j * 1.3 - w * 0.15, h, '#18213747')
      line(j + 1, base + 3, j * 1.3 - w * 0.15 + 1, h, '#a4c1d125')
    }
    for (let i = 0; i < w / 3; i++) {
      const xx = rand(w),
        yy = base + rand(h - base)
      rect(xx, yy, rand(17), 1, pick(['#fee7bf28', '#1d132853', '#cfe5ff27']))
    }
    const trayY = split + 10
    plate(p, x * 0.72, trayY, w - x * 1.44, h - trayY - 2, '#32394b', '#222935', iron)
    for (let j = 2; j < h - trayY - 6; j += 5) {
      rect(x * 0.72 + 3, trayY + j, w - x * 1.44 - 6, 1, '#111a28')
      rect(x * 0.72 + 3, trayY + j + 1, w - x * 1.44 - 6, 1, '#54667957')
    }
    for (let i = 0; i < w / 4; i++) {
      const xx = rand(w),
        yy = base + rand(h - base)
      if (xx < x * 0.94 || xx > w - x * 0.94) rect(xx, yy, rand(5), 1, pick(['#abbdce', '#566884', '#aecdd8']))
    }
    if (!portrait) {
      for (let j = 0; j < 4; j++) {
        const xx = w - x + 4 + rand(x - 8),
          yy = split + rand(h - split)
        shape([xx, yy, xx + 5, yy - 3, xx + 14, yy + 7, xx - 4, yy + 17], '#ede2c96c')
      }
      halo(x + 60, split + 6, 91, '#65dbce31')
    }
  }
  function bank(p: Pixels, x: number, y: number, w: number, h: number, level = 4, top = false) {
    stamp(p, 'bank' + level + top, x, y, w, h, 45, 72, (a) => {
      const { rect, line, patch, shape } = a
      rect(3, 4, 42, 65, black)
      rect(5, 1, 37, 71, black)
      plate(a, 4, 3, 36, 65, '#ffbb4f', '#ae502f', rim)
      rect(3, 6, 33, 59, '#d47536')
      rect(4, 7, 32, 55, '#f6a541')
      line(7, 4, 33, 4, light, 2)
      rect(8, 5, 2, 56, '#ffe28fa6')
      rect(37, 5, 2, 60, '#73312c')
      rect(7, 59, 27, 3, '#c45b2a')
      patch(5, 6, 31, 58, ['#d65a2946', '#ffd1837a', '#76312c37'], 155)
      plate(a, 11, 8, 19, 5, blue, ink, ice)
      for (let j = 0; j < 4; j++) rect(12 + j * 4, 9, 3, 3, j < level ? mint : iron)
      rect(6, 20, 28, 13, '#9b4f36')
      rect(7, 20, 27, 12, '#ffdf9b')
      if (top) rect(10, 23, 19, 1, rust)
      shape([21, 35, 30, 35, 23, 43, 29, 43, 14, 57, 18, 47, 12, 47], ink)
      shape([21, 36, 27, 36, 20, 44, 26, 44, 17, 52, 20, 46, 15, 46], light)
      rect(6, 64, 28, 3, black)
      rect(8, 65, 24, 1, iron)
      rect(11, 65, 8, 1, rim)
      if (!top) wire(a, 40, 12, 41, 51, ink, 1, 8)
    })
  }
  function bay(p: Pixels, rect: Rect, kind: string) {
    const [x, y, w, h] = rect
    const { line, fade, patch } = p
    const lamp = kind === 'jam' ? red : kind === 'low' || kind === 'half' ? yellow : kind === 'empty' ? ice : mint
    const cx = x + w / 2
    plate(p, x + 3, y + 2, w - 6, h - 5, '#446075', '#26314a', iron)
    p.rect(x + 6, y + 10, w - 12, h - 20, black)
    fade(x + 8, y + 13, w - 16, h - 24, '#090e1a', '#1e2838')
    for (const bx of [x + 7, x + w - 10]) {
      p.rect(bx, y + 16, 3, h - 29, iron)
      line(bx, y + 16, bx, y + h - 13, ice)
    }
    for (let i = 0; i < 4; i++) p.rect(cx - 7 + i * 4, y + 17, 2, 6, '#9a845e')
    bulb(p, cx - w * 0.18, y + 5, lamp, Math.max(7, Math.round(w * 0.36)))
    if (kind !== 'jam' && kind !== 'empty') {
      const dy = kind === 'half' ? 0.71 : kind === 'out' ? 0.603 : 0.494
      bank(p, cx - 1, y + h * dy, w * 0.8, h * 0.78, kind === 'low' ? 1 : 4, true)
    } else if (kind === 'jam') {
      line(x + 11, y + h * 0.6, x + w - 9, y + h * 0.35, black, 11)
      line(x + 10, y + h * 0.59, x + w - 10, y + h * 0.35, '#de6343', 8)
      patch(x + 12, y + h * 0.45, w - 24, h * 0.15, ['#ffbd6b73', '#73172046'], 16)
      line(cx - 6, y + 18, cx + 2, y + 26, copper, 3)
    } else {
      p.path([cx - 5, y + h * 0.58, cx, y + h * 0.52, cx + 5, y + h * 0.58], ice, 2)
      p.path([cx - 5, y + h * 0.66, cx, y + h * 0.6, cx + 5, y + h * 0.66], iron, 2)
    }
    if (kind !== 'half' && kind !== 'out') {
      p.rect(x + 5, y + h - 10, w - 10, 5, black)
      p.rect(x + 6, y + h - 10, w - 12, 1, iron)
    }
    if (kind === 'out' || kind === 'in') p.halo(cx, y + h * 0.18, w * 0.85, '#75e7af36')
  }
  function phone(p: Pixels, x: number, y: number, w: number, h: number, state: string, fill: number) {
    const open = ['open', 'fit', 'verify'].includes(state)
    stamp(p, 'phone' + state + fill, x, y, w, h, 60, 103, (a) => {
      const { rect, line, path, patch, shape, ellipse } = a
      rect(2, 5, 56, 95, '#0e1323')
      rect(5, 2, 50, 100, '#101524')
      plate(a, 5, 4, 50, 93, '#6c99a0', '#334055', ice)
      rect(4, 7, 51, 88, '#1c2b38')
      rect(6, 5, 47, 92, black)
      rect(2, 16, 1, 20, ice)
      rect(56, 26, 2, 12, iron)
      rect(22, 7, 14, 1, iron)
      rect(42, 6, 2, 2, blue)
      rect(23, 97, 14, 4, black)
      rect(24, 98, 12, 1, copper)
      if (open) {
        plate(a, 8, 9, 44, 83, iron, blue, ice)
        rect(9, 10, 42, 80, '#174b48')
        for (let i = 0; i < 11; i++) {
          const bx = 9 + a.rand(40),
            by = 11 + a.rand(11)
          path([bx, by, bx - 2, by + 3, bx - 2, by + 6], '#7dad86')
          rect(bx, by, 2, 2, copper)
        }
        plate(a, 11, 10, 11, 11, iron, ink)
        ellipse(16, 15, 4, 4, black)
        ellipse(16, 15, 2, 2, '#3b7a94')
        rect(15, 14, 1, 1, ice)
        for (let i = 0; i < 3; i++) plate(a, 29 + i * 7, 14, 4, 7, ink, black, iron)
        rect(12, 26, 36, 50, black)
        for (let j = 0; j < 12; j++) line(13, 28 + 4 * j, 45, 28 + 4 * j, blue)
        rect(16, 79, 27, 9, ink)
        rect(24, 87, 11, 5, iron)
        path([47, 23, 47, 80, 32, 80, 32, 88], copper, 3)
        path([46, 23, 46, 79, 31, 79, 31, 86], yellow)
        for (const bx of [10, 49]) for (const by of [11, 34, 78, 89]) screw(a, bx, by)
      } else {
        const on = state === 'wet' || state === 'on'
        a.fade(8, 11, 43, 78, on ? '#315e7a' : '#232b3c', on ? '#203a4b' : '#161b28')
        if (on) {
          a.fade(8, 42, 43, 32, '#376481', '#fb9963')
          ellipse(34, 65, 5, 5, '#ffce7b')
          rect(8, 73, 43, 16, blue)
          for (let j = 0; j < 42; j += 3) {
            const dy = a.rand(6)
            rect(8 + j, 70 - dy, 3, 6 + dy, '#1d2a43')
            if (a.rand(2) === 0) rect(9 + j, 72 - dy, 1, 1, rim)
          }
          patch(8, 76, 43, 11, ['#feb759a6', '#80bfca80', '#11142aaa'], 50, 4, 1)
          line(11, 81, 47, 80, '#1b243a', 2)
          rect(37, 18, 9, 4, ink)
          rect(38, 19, 1 + Math.floor(fill * 0.07), 2, fill < 12 ? red : mint)
        }
        shape([8, 11, 31, 11, 8, 58], '#a3d2ed18')
        shape([45, 12, 50, 12, 13, 87, 8, 87], '#d5fbff0c')
        rect(23, 91, 13, 1, iron)
        path([48, 89, 42, 83, 45, 78, 42, 72], '#c2e2f05f')
        line(43, 83, 49, 82, '#dccabf50')
        if (state === 'wet' || state === 'wetOff') {
          shape([30, 54, 36, 64, 36, 68, 31, 72, 26, 70, 24, 63], ice)
          rect(26, 65, 2, 3, light)
          bulb(a, 27, 92, red, 6)
        }
      }
    })
  }
  function cell(
    p: Pixels,
    x: number,
    y: number,
    w: number,
    h: number,
    side: string,
    fresh: boolean,
    port = false
  ) {
    stamp(p, 'cell' + side + fresh + port, x, y, w, h, 44, 62, (a) => {
      const { rect, patch, line } = a
      const bx = side === '左' ? 6 : 25
      plate(a, 3, 6, 38, 52, iron, black, ice)
      rect(4, 7, 36, 49, fresh ? '#268d84' : '#4d5062')
      rect(bx, 2, 13, 8, black)
      for (let i = 0; i < 3; i++) rect(bx + 2 + i * 4, 3, 2, 5, yellow)
      patch(5, 9, 33, 47, ['#f5dfbd35', '#20263a31'], 95)
      rect(6, 18, 32, 21, fresh ? '#ffedbd' : '#ada68e')
      rect(9, 20, 23, 2, blue)
      rect(9, 23, 14, 1, blue)
      for (let j = 0; j < 17; j++) rect(9 + a.rand(25), 34, 1, 4, ink)
      for (let j = 0; j < 4; j++) line(8, 43 + j * 2, 19 + a.rand(17), 43 + j * 2, ice)
      if (port) {
        rect(12, 12, 20, 6, black)
        rect(15, 13, 14, 2, copper)
        rect(9, 44, 26, 9, black)
        for (let j = 0; j < 6; j++) rect(11 + j * 4, 45, 2, 6, yellow)
      }
    })
  }
  function tip(p: Pixels, x: number, y: number, w: number, h: number, kind: string) {
    stamp(p, 'tip' + kind, x, y, w, h, 28, 42, (a) => {
      const { rect, line } = a
      const flat = kind === '扁口'
      const n = flat ? 5 : 8
      plate(a, 14 - n, 4, n * 2, 13, ice, iron, light)
      rect(14 - n, 4, n * 2, 2, ink)
      rect(14 - n + 2, 5, n * 2 - 4, 1, yellow)
      if (flat) for (let j = 0; j < 4; j++) rect(10 + 2 * j, 7, 1, 6, yellow)
      else {
        rect(8, 6, 3, 9, '#dce9e5')
        rect(18, 6, 2, 9, '#abbcb6')
      }
      plate(a, 4, 16, 20, 17, flat ? '#e18e54' : '#d8d8b5', flat ? rust : '#7c8d8a', light)
      rect(7, 18, 3, 11, '#ffeebc7d')
      for (let i = 0; i < 3; i++) rect(11, 22 + i * 3, 9, 1, '#25344692')
      rect(10, 35, 9, 7, blue)
      for (let i = 0; i < 3; i++) line(9, 35 + i * 2, 18, 35 + i * 2, ice)
      if (kind === '断线') {
        line(4, 29, 22, 23, red, 5)
        line(8, 33, 18, 29, red, 3)
        line(16, 36, 22, 41, copper, 2)
      }
    })
  }
  function paper(p: Pixels, x: number, y: number, w: number, h: number, old = false) {
    const { rect, patch, line } = p
    rect(x + 3, y + 5, w, h, '#0e121a95')
    rect(x, y, w, h, old ? '#e2b66f' : '#f5d79e')
    rect(x + 1, y + 1, w - 2, h - 3, old ? '#e7ce9d' : '#ffedc6')
    for (let i = 2; i < w - 1; i += 5) rect(x + i, y + h - 1, 2, 2, ink)
    patch(x, y, w, h, ['#ae71482d', '#fffcf28d', '#d186422f'], (w * h) / 14, 3)
    for (let j = 12; j < h - 6; j += 10) rect(x + 5, y + j, w - 10, 1, '#bb665325')
    line(x + 8, y + 1, x + 8, y + h - 7, '#ce786732')
    rect(x + w * 0.3, y - 2, w * 0.4, 6, '#bf875d85')
  }
  function item(p: Pixels, x: number, y: number, w: number, h: number, key: string) {
    stamp(p, 'item' + key, x, y, w, h, 70, 54, (a) => {
      const { rect, path, line, shape, patch } = a
      if (key === 'pocket') {
        shape([2, 5, 67, 5, 67, 41, 36, 53, 2, 41], black)
        shape([4, 7, 65, 7, 65, 39, 36, 50, 4, 39], '#813738')
        shape([7, 10, 62, 10, 62, 37, 36, 47, 7, 37], '#ac5940')
        for (let i = 0; i < 4; i++) rect(8, 14 + i * 6, 54, 2, '#57253045')
        patch(8, 10, 54, 27, ['#fdaa633a', '#49203c3c'], 161)
        rect(6, 8, 57, 7, ink)
        rect(4, 4, 60, 4, copper)
        path([5, 10, 5, 38, 36, 50, 64, 38, 64, 10], '#e4a468')
        for (let i = 0; i < 15; i++) rect(6 + i * 4, 5, 2, 1, rim)
        rect(26, 17, 19, 14, '#cf9966')
        line(28, 18, 40, 18, rim)
        rect(31, 22, 9, 3, rust)
      } else if (key === 'bin') {
        plate(a, 4, 8, 62, 42, '#627988', '#253e4c')
        rect(6, 8, 58, 17, black)
        rect(10, 13, 50, 11, blue)
        rect(8, 24, 54, 2, ice)
        for (let i = 0; i < 6; i++) line(9 + 9 * i, 31, 14 + 9 * i, 27, yellow, 3)
        line(14, 47, 54, 47, iron)
      } else if (key === 'pen') {
        path([11, 45, 21, 38, 56, 10], black, 8)
        path([22, 37, 56, 10], '#b64532', 5)
        path([22, 35, 55, 9], '#ffa164', 2)
        path([10, 46, 20, 38], ice, 3)
        path([49, 13, 58, 7], yellow, 6)
        path([41, 15, 53, 6], light, 2)
      } else if (key === 'card') {
        plate(a, 3, 7, 64, 40, '#466e89', '#1d374e')
        rect(5, 14, 60, 6, ink)
        plate(a, 11, 23, 10, 9, '#fcdc79', '#ab633d', rim)
        line(11, 27, 20, 27, rust)
        rect(13, 37, 39, 2, ice)
        rect(26, 24, 28, 2, rim)
      } else if (key === 'code') {
        plate(a, 12, 6, 44, 43, '#dbdfb4', '#9ba49b', light)
        for (let j = 0; j < 16; j++)
          for (let i = 0; i < 16; i++) if (a.rand(2)) rect(19 + i * 2, 11 + j * 2, 2, 2, ink)
        for (let i = 0; i < 3; i++) {
          const u = i === 1 ? 41 : 19,
            v = i === 2 ? 33 : 11
          rect(u, v, 10, 10, ink)
          rect(u + 2, v + 2, 6, 6, light)
          rect(u + 4, v + 4, 2, 2, black)
        }
      } else {
        for (let j = 0; j < 3; j++) {
          const u = 5 - j,
            v = 6 + 7 * j
          plate(a, u, v, 57, 26, '#bd9563', '#805231', rim)
          rect(u + 2, v, 54, 23, '#f1d095')
          rect(u + 5, v + 3, 46, 17, '#859c78')
          a.ellipse(u + 27, v + 11, 10, 9, '#ecd4a5')
          rect(u + 6, v + 4, 4, 4, rust)
          line(u + 25, v + 7, u + 29, v + 11, rust, 2)
          line(u + 33, v + 7, u + 29, v + 11, rust, 2)
          line(u + 29, v + 11, u + 29, v + 17, rust, 2)
          line(u + 24, v + 12, u + 34, v + 12, rust)
          line(u + 24, v + 14, u + 34, v + 14, rust)
        }
      }
    })
  }
  return Object.freeze({
    shop,
    cabinet,
    bay,
    plate,
    bulb,
    wire,
    bank,
    phone,
    cell,
    tip,
    paper,
    item,
    mat,
    screw,
  })
}
export type MobileArtApi = ReturnType<typeof createMobileArt>

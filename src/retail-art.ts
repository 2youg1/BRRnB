import { context2d, type Ink } from './camp-pixel.ts'
import { canvas as findCanvas } from './room-elements.ts'
import { minute, day } from './calendar.ts'
import type { createRetail, RetailShift } from './retail'
import type { createGrocer } from './grocer'
type Retail = ReturnType<typeof createRetail>
type State = Parameters<Retail['store']>[0] & { retailShift: RetailShift }
export type Mode = 'door' | 'floor' | 'rack' | 'queue' | 'till' | 'receipt' | 'inspect' | 'basket'
type Services = {
  Retail: Retail
  Grocer: ReturnType<typeof createGrocer>
  W: Parameters<typeof createRetail>[0]['W']
}
export function createRetailArt(services: Services) {
  const ink = '#101528',
    night = '#1b2135',
    wine = '#512634',
    wood = '#793c31',
    rust = '#bb5837',
    copper = '#dc8550',
    honey = '#ffbd68',
    paper = '#fff1c9',
    white = '#fffce8',
    jade = '#358489',
    mint = '#9ee9cc',
    steel = '#526076',
    ice = '#c2dce3',
    lead = '#2f3f52'
  const col = [
    '#d05a34',
    '#edaa4e',
    '#9bb65d',
    '#448982',
    '#358eb6',
    '#c95e60',
    '#e7d6a4',
    '#f6b35a',
    '#73adb1',
    '#9b5653',
    '#7f8cb9',
    '#ecc8ab',
  ]
  const by = (i: number) => col[Math.abs(i) % col.length]
  function paint(root: HTMLElement, s: State, mode: Mode, street: HTMLImageElement) {
    const c = findCanvas(root, '.rt-art'),
      p = s.retailShift
    const px = Math.max(1, Math.round(Math.min(root.offsetWidth / 550, root.offsetHeight / 340)))
    const w = (c.width = Math.round(root.offsetWidth / px)),
      h = (c.height = Math.round(root.offsetHeight / px))
    let g = context2d(c)
    g.imageSmoothingEnabled = false
    const style = p.store === 'depot' ? 2 : p.store === 'mart' ? 1 : 0
    const trim = [jade, '#38639b', '#ae4938'][style]
    const dark = minute(s) < 390 || minute(s) > 1010
    let seed = 371 + s.loc * 301 + day(s) * 114
    const rand = (n: number) =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % Math.max(1, Math.floor(n))
    const R = (x: number, y: number, a: number, b: number, color: Ink) => {
      g.fillStyle = color
      g.fillRect(
        Math.round(x),
        Math.round(y),
        Math.round(x + a) - Math.round(x),
        Math.round(y + b) - Math.round(y)
      )
    }
    const E = (x: number, y: number, rx: number, ry: number, color: string) => {
      const r = Math.round(ry)
      for (let j = -r; j <= r; j++) {
        const m = Math.round(rx * Math.sqrt(1 - (j * j) / ((r + 0.4) * (r + 0.4))))
        R(x - m, y + j, m * 2 + 1, 1, color)
      }
    }
    function L(x: number, y: number, a: number, b: number, color: string, t = 1) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - a), Math.abs(y - b))))
      for (let j = 0; j <= n; j++) R(x + ((a - x) * j) / n, y + ((b - y) * j) / n, t, t, color)
    }
    function T(x: number, y: number, top: number, bottom: number, height: number, color: string) {
      for (let j = 0; j < height; j++) {
        const a = top + (j / height) * (bottom - top)
        R(x - a / 2, y + j, a, 1, color)
      }
    }
    function edge(x: number, y: number, a: number, b: number, color: string, hi: string, lo: string, t = 1) {
      R(x, y, a, b, lo)
      R(x, y, a - t, b - t, hi)
      R(x + t, y + t, a - 2 * t, b - 2 * t, color)
    }
    function grad(x: number, y: number, a: number, b: number, hi: string, lo: string) {
      const f = g.createLinearGradient(0, y, 0, y + b)
      f.addColorStop(0, hi)
      f.addColorStop(1, lo)
      R(x, y, a, b, f)
    }
    function glow(x: number, y: number, r: number, color: string, alpha = 0.55) {
      const f = g.createRadialGradient(x, y, 0, x, y, r)
      f.addColorStop(0, color)
      f.addColorStop(1, color + '00')
      g.save()
      g.globalAlpha = alpha
      g.globalCompositeOperation = 'screen'
      R(x - r, y - r, 2 * r, 2 * r, f)
      g.restore()
    }
    function grain(x: number, y: number, a: number, b: number, n: number, length = 4) {
      for (let i = 0; i < n; i++)
        R(x + rand(a), y + rand(b), 1 + rand(length), 1, rand(2) ? '#33162944' : '#fff9c22e')
    }
    function boxes(what: string, draw: (x: number, y: number, a: number, b: number, el: HTMLElement) => void) {
      for (const el of root.querySelectorAll<HTMLElement>('[data-draw="' + what + '"]')) {
        let left = 0,
          top = 0
        for (
          let node: Element | null = el;
          node !== root && node instanceof HTMLElement;
          node = node.offsetParent
        ) {
          left += node.offsetLeft
          top += node.offsetTop
        }
        draw(
          Math.round(left / px),
          Math.round(top / px),
          Math.round(el.offsetWidth / px),
          Math.round(el.offsetHeight / px),
          el
        )
      }
    }
    function sprite(draw: () => void, x: number, y: number, z: number) {
      const dest = g,
        tile = document.createElement('canvas')
      tile.width = 128
      tile.height = 128
      g = context2d(tile)
      g.translate(64, 96)
      draw()
      g = dest
      g.drawImage(tile, Math.round(x - 64 * z), Math.round(y - 96 * z), Math.round(128 * z), Math.round(128 * z))
    }
    function city(x: number, y: number, a: number, b: number) {
      g.save()
      g.beginPath()
      g.rect(x, y, a, b)
      g.clip()
      grad(x, y, a, b, dark ? '#151a39' : '#668bb4', '#9fb3c3')
      if (street?.naturalWidth) {
        const width = street.naturalWidth / 2,
          height = Math.floor(street.naturalHeight / 2)
        const scale = Math.max(a / width, b / height)
        g.drawImage(
          street,
          (s.loc % 2) * width,
          Math.floor((s.loc % 4) / 2) * height,
          width,
          height,
          Math.round(x + (a - width * scale) / 2),
          Math.round(y + (b - height * scale) / 2),
          Math.ceil(width * scale),
          Math.ceil(height * scale)
        )
      }
      R(x, y, a, b, dark ? '#10224446' : '#c1e5fb47')
      grad(x, y, a, b, '#09295475', '#4e93bd11')
      for (let i = 0; i < 24; i++) {
        const xx = x + rand(a)
        L(xx, y, xx - b * 0.33, y + b, '#d8f3ff17', 1 + rand(8))
      }
      for (let i = 0; i < (a * b) / 240; i++) R(x + rand(a), y + rand(b), 1 + rand(2), 1, '#e2eeff80')
      for (let xx = x; xx < x + a; xx += Math.max(48, a / 3)) {
        edge(xx, y, 7, b, lead, ice, ink, 2)
        R(xx + 3, y, 1, b, '#727f91')
      }
      const sill = y + b * 0.38
      edge(x, sill, a, 6, steel, ice, night)
      edge(x, y + b - 8, a, 8, lead, ice, ink, 2)
      for (let i = 0; i < a; i += 3) {
        const lip = rand(7)
        R(x + i, y + b - 9 - lip, 3, lip + 2, '#b3dcef66')
        R(x + i, y + b - 8, 4, rand(2) + 1, '#ffe8ba8a')
      }
      g.restore()
    }
    function bulb(x: number, y: number, z = 1) {
      R(x - 1, 0, 2, y, ink)
      R(x, 0, 1, y, '#da996888')
      sprite(
        () => {
          edge(-5, -6, 10, 6, wood, copper, ink)
          T(0, -2, 11, 34, 12, ink)
          T(0, -1, 9, 30, 10, rust)
          T(-2, 0, 5, 14, 8, '#f9a94b')
          edge(-18, 9, 36, 4, wood, honey, ink)
          R(-15, 12, 30, 2, white)
          R(-6, 14, 12, 2, white)
        },
        x,
        y,
        z
      )
      T(x, y + 15 * z, 24 * z, 146 * z, 79 * z, '#ffebae0b')
      glow(x, y + 13 * z, 48 * z, '#ff9b45', 0.7)
      glow(x, y + 13 * z, 13 * z, '#fff1c6', 0.98)
    }
    function truss() {
      edge(0, -2, w, 14, night, lead, ink)
      R(0, 9, w, 2, '#916a59')
      for (let i = 0; i < w; i += 60) {
        R(i, 0, 9, 14, lead)
        R(i + 1, 2, 1, 10, '#998a76')
        R(i + 4, 5, 2, 2, ice)
      }
      for (let i = 0; i < w; i++) {
        const y = 14 + Math.round(8 * Math.sin(i / 63))
        R(i, y, 1, 2, ink)
        if (i % 15 === 1) {
          R(i, y, 2, 4, ink)
          R(i - 1, y + 3, 4, 3, i % 3 ? honey : mint)
          R(i, y + 3, 2, 2, white)
          glow(i, y + 4, 9, '#ffb759')
        }
      }
    }
    function tins(x: number, y: number, a: number, b: number, k = 0) {
      let tone = by(rand(9) + k)
      for (let xx = x; xx < x + a - 3;) {
        const unit = Math.max(4, Math.round(b * (0.26 + rand(30) / 100)))
        const width = Math.min(unit, a - xx + x)
        const high = Math.round(b * (0.61 + rand(36) / 100))
        if (rand(3) === 0) tone = by(rand(12) + k)
        const t = rand(5)
        const u = y + b - high
        if (t === 1 && unit > 5) {
          E(xx + width * 0.5, y + b - unit * 0.43, unit * 0.48, unit * 0.47, night)
          E(xx + width * 0.5, y + b - unit * 0.43, unit * 0.42, unit * 0.36, tone)
          R(xx + 2, y + b - unit * 0.63, unit * 0.3, 1, paper)
        } else {
          const neck = t === 3 || t === 0 ? Math.ceil(high * 0.25) : 0
          if (neck) {
            R(xx + width * 0.3, u, width * 0.4, neck + 1, tone)
            R(xx + width * 0.24, u, width * 0.52, 2, rand(2) ? rust : paper)
          }
          edge(xx, u + neck, width - 1, high - neck, tone, '#fff0bb90', night)
          R(xx + 1, u + neck + 2, width - 3, Math.max(2, high * 0.22), rand(2) ? '#fff9d398' : '#27304c88')
          R(xx + 2, u + neck + 3, width * 0.32, 1, ink)
          R(xx + width * 0.65, u + neck + 1, width * 0.26, high - neck - 2, '#511e332e')
          if (width > 10) R(xx + 2, y + b - 5, width - 6, 2, paper)
        }
        xx += unit
      }
    }
    function shelves(x: number, y: number, a: number, b: number, across: number, down: number) {
      R(x, y, a, b, night)
      for (let i = 0; i < down; i++) {
        const z = b / down,
          yy = y + i * z
        grad(x, yy, a, z, ink, '#69433d')
        for (let j = 0; j < across; j++) {
          const dx = a / across,
            xx = x + j * dx
          tins(xx + 4, yy + 4, dx - 7, z - 9, i + j)
          edge(xx, yy, 4, z, wood, copper, ink)
          R(xx + 2, yy + 6, 1, 2, paper)
          edge(xx, yy + z - 6, dx, 6, '#7a4837', honey, ink)
          for (let k = 0; k < 3; k++) R(xx + 7 + (k * dx) / 3, yy + z - 4, 11, 3, k === 1 ? honey : paper)
        }
        R(x, yy + z - 7, a, 1, '#fff0b5')
        glow(x + a * 0.35, yy + z, a * 0.25, '#ffb250', 0.22)
      }
      grad(x, y, a, b, '#130e3594', '#12081920')
    }
    function planks(y: number, front = false) {
      const z = front ? 27 : 18
      grad(0, y, w, h - y, front ? '#b87243' : '#96634b', front ? '#542836' : '#422638')
      for (let yy = y; yy < h; yy += z) {
        R(0, yy, w, 2, wine)
        R(0, yy + 2, w, 1, '#ffde958c')
        for (let xx = rand(146); xx < w; xx += 152) {
          R(xx, yy, 1, z, '#271a36ac')
          R(xx + 1, yy + 1, 1, z - 1, '#ffe3aa4a')
          R(xx - 4, yy + 4, 2, 1, night)
          R(xx + 5, yy + z - 5, 2, 1, night)
        }
        for (let i = 0; i < w / 5; i++) {
          const x = rand(w)
          R(x, yy + rand(z - 4) + 3, rand(39), 1, rand(2) ? '#ffcf8232' : '#3b152a40')
        }
      }
      grain(0, y, w, h - y, w * 1.6, 5)
      R(0, y, w, 2, honey)
      R(0, y + 3, w, 1, '#fff5cd83')
      for (const x of [0.12, 0.5, 0.86]) {
        glow(w * x, y + 3, h * 0.3, '#ffad56', 0.26)
        for (let i = 0; i < 70; i++) R(w * x + rand(60) - 30, y + rand(h - y), rand(20), 1, '#ffe2a523')
      }
    }
    function basket(x: number, y: number, a: number, b: number, wheel: boolean, stack = 0) {
      const mid = x + a / 2,
        body = wheel ? b * 0.54 : b * 0.51,
        top = y + b * (wheel ? 0.15 : 0.38)
      const color = wheel ? '#596d82' : '#c24231',
        shade = wheel ? '#2a3a52' : '#712133',
        edgeColor = wheel ? '#d0e5dc' : '#ff9661'
      E(mid, y + b - 2, a * 0.49, b * 0.073, '#25142998')
      E(mid, y + b - 4, a * 0.41, b * 0.052, '#191124a1')
      if (wheel) {
        for (let j = 0; j < 2; j++) {
          const cx = x + a * (j ? 0.84 : 0.16)
          edge(cx - 4, y + b - 16, 9, 11, steel, ice, ink)
          E(cx, y + b - 5, 6, 6, ink)
          E(cx, y + b - 5, 4, 4, lead)
          E(cx, y + b - 6, 2, 2, ice)
          L(cx, top + body * 0.79, cx + (j ? -8 : 8), y + b - 18, ink, 6)
          L(cx + 1, top + body * 0.79, cx + (j ? -7 : 9), y + b - 18, ice, 3)
        }
        edge(x + a * 0.13, y + b - 20, a * 0.74, 6, steel, ice, ink)
      }
      for (let j = stack; j >= 0; j--) {
        const t = top + j * b * 0.047
        const bw = a * 0.81
        T(mid, t, a * 0.97, bw, body + 1, ink)
        T(mid, t + 2, a * 0.95, bw - 4, body - 4, shade)
        T(mid, t + 4, a * 0.91, a * 0.8, body * 0.28, night)
        T(mid, t + 6, a * 0.88, a * 0.76, body * 0.18, '#140f20')
        const front = t + body * 0.25
        const low = t + body - 3
        for (let i = 0; i <= 18; i++) {
          const f = (i - 9) / 18
          const left = mid + f * a * 0.91,
            end = mid + f * a * 0.79
          L(left, front, end, low, color, wheel ? 3 : 4)
          L(left, front, end, low, edgeColor, 1)
        }
        for (let i = 0; i <= 4; i++) {
          const ratio = i / 4,
            width = a * (0.925 - ratio * 0.12)
          edge(
            mid - width / 2,
            front + ratio * (low - front) - 1,
            width,
            i === 0 || i === 4 ? 5 : 3,
            color,
            edgeColor,
            shade
          )
        }
        edge(x, t, a, 5, color, edgeColor, ink)
        R(x + 5, t + 1, a * 0.65, 1, paper)
        if (!wheel) {
          for (let k = 0; k < 2; k++) {
            const cx = mid + (k ? 1 : -1) * a * 0.285
            L(cx, t + body * 0.29, mid + (k ? 1 : -1) * a * 0.2, y + 3, ink, 5)
            L(cx + 1, t + body * 0.29, mid + (k ? 1 : -1) * a * 0.2 + 1, y + 3, steel, 2)
            E(cx + 2, t + body * 0.33, 4, 4, night)
            R(cx + 1, t + body * 0.33 - 2, 2, 2, ice)
          }
          edge(mid - a * 0.205, y, a * 0.41 + 6, 8, lead, ice, ink, 2)
        }
      }
      if (wheel) {
        for (let j = 0; j < 2; j++) {
          const xx = mid + (j ? 1 : -1) * a * 0.42
          L(xx, top, xx, y + 4, ink, 5)
          L(xx + 1, top, xx + 1, y + 4, ice, 2)
        }
        edge(x + a * 0.04, y, a * 0.92, 9, trim, mint, night, 2)
        R(x + a * 0.12, y + 2, a * 0.72, 1, '#ddffcf79')
        for (let i = 0; i < 7; i++) R(x + a * 0.11 + i * 4, y + 2, 1, 5, lead)
      }
      edge(mid - a * 0.102, top + body * 0.49, a * 0.204, body * 0.33, wheel ? trim : rust, paper, ink)
      R(mid - 5, top + body * 0.65, 11, 2, white)
      R(mid - 1, top + body * 0.57, 3, body * 0.17, white)
    }
    function clerk() {
      const hair = ['#352536', '#4e2934', '#66514d'][style],
        face = '#f3b585',
        shade = '#be7056',
        cheek = '#d7785b'
      E(-8, -56, 28, 26, ink)
      E(-10, -55, 26, 23, hair)
      if (style !== 2) {
        E(-29, -55, 11, 13, ink)
        E(-30, -55, 8, 10, hair)
        R(-36, -60, 5, 2, rust)
      }
      E(0, -18, 34, 23, ink)
      E(0, -17, 31, 21, '#d78344')
      R(-24, -28, 5, 28, '#f4b355')
      R(-18, -34, 6, 26, night)
      R(14, -34, 6, 26, night)
      R(-17, -31, 4, 26, trim)
      R(15, -31, 4, 26, trim)
      R(-21, -23, 44, 24, night)
      R(-19, -21, 40, 22, trim)
      R(-16, -20, 3, 13, '#f2b762')
      edge(1, -18, 15, 7, paper, white, lead)
      R(3, -16, 3, 3, rust)
      R(7, -15, 7, 1, ink)
      E(-22, -49, 7, 7, ink)
      E(-22, -49, 5, 5, shade)
      E(-23, -52, 2, 2, face)
      E(-21, -44, 2, 2, honey)
      E(1, -34, 25, 8, ink)
      E(1, -35, 23, 7, '#be4431')
      R(-16, -32, 25, 2, '#f38a47')
      E(3, -53, 24, 21, ink)
      E(3, -53, 22, 19, shade)
      E(4, -55, 21, 19, face)
      E(7, -56, 18, 17, '#ffd2a0')
      E(-11, -47, 5, 2, cheek)
      E(19, -47, 4, 2, cheek)
      R(5, -50, 2, 3, shade)
      L(3, -44, 7, -43, wood)
      L(7, -43, 11, -45, wood)
      for (const k of [-6, 15]) {
        if (style) {
          edge(k - 9, -58, 17, 10, ink, night, ink, 2)
          R(k - 7, -56, 13, 6, '#ffd3a6')
        } else {
          R(k - 1, -55, 4, 1, ink)
          R(k + 3, -56, 2, 1, ink)
        }
        R(k, -55, 3, 5, ink)
        R(k, -55, 1, 1, white)
        L(k - 7, -54, k - 4, -56, white, 1)
        R(k - 5, -61, 7, 1, hair)
      }
      if (style) {
        R(1, -56, 7, 2, ink)
        R(-22, -58, 9, 2, ink)
      }
      if (style === 2) {
        for (const i of [-1, 1]) {
          L(5, -47, 6 + i * 8, -46, hair, 3)
          L(11 + i * 3, -46, 6 + i * 10, -44, steel, 2)
          R(i * 16 - 2, -30, 4, 13, '#f1bf3f')
        }
        E(8, -39, 7, 2, hair)
      }
      for (let i = 0; i < 10; i++) {
        const xx = -21 + i * 5
        L(xx, -70, xx - (i < 7 ? 7 : -2), -65 + (i % 3 === 0 ? 5 : 1), hair, 3)
      }
      R(-22, -65, 5, 13, hair)
      E(0, -72, 27, 14, ink)
      const cap = ['#26696c', '#ac4132', '#3e526c'][style]
      const rim = ['#37917f', '#d95432', '#546e8d'][style]
      E(0, -73, 25, 11, cap)
      E(0, -74, 21, 9, rim)
      if (style === 0) {
        E(-10, -84, 6, 5, ink)
        E(-10, -84, 5, 4, paper)
      }
      for (let i = -16; i <= 20; i += 4) L(i, -79, i - 4, -72, style === 1 ? '#f68345' : ice, 1)
      edge(-28, -73, 56, 10, rim, style === 1 ? '#ff9e56' : ice, ink, 2)
      R(-26, -69, 52, 2, honey)
      edge(9, -72, 11, 8, paper, white, wine)
      R(13, -71, 2, 5, trim)
      R(11, -69, 6, 1, trim)
      for (const i of [-1, 1]) {
        E(27 * i, -6, 10, 8, ink)
        E(27 * i, -7, 8, 6, rust)
        E(22 * i, -4, 8, 6, ink)
        E(22 * i, -4, 6, 4, face)
        R(22 * i - 4, -7, 7, 2, '#ffdaa0')
        for (let j = 0; j < 3; j++) R(22 * i + j * 3 - 3, -4, 1, 3, shade)
      }
    }
    function lampBar(y: number, len = w) {
      edge(0, y, len, 9, lead, ice, night, 2)
      for (let x = 4; x < len; x += 76) {
        R(x, y + 4, 67, 2, white)
        glow(x + 30, y + 5, 32, '#ffd480', 0.39)
      }
    }
    function person(x: number, y: number, z: number, color: string, n = 0) {
      sprite(
        () => {
          E(0, 0, 11, 3, '#14203070')
          for (const i of [-1, 1]) {
            R(i * 5 - 3, -9, 6, 9, ink)
            R(i * 5 - 2, -9, 3, 5, steel)
            R(i * 5 - 4, -2, 8, 2, night)
          }
          edge(-10, -24, 20, 17, color, '#f4bf84', ink, 2)
          R(-8, -11, 16, 3, '#1c1f3e66')
          R(1, -20, 1, 11, night)
          for (const i of [-1, 1]) {
            R(10 * i - 2, -22, 5, 12, ink)
            R(10 * i - 1, -21, 3, 9, color)
            E(10 * i, -11, 2, 2, '#ffb978')
          }
          E(0, -29, 11, 10, ink)
          E(0, -29, 9, 8, '#fac08b')
          for (const i of [-1, 1]) R(i * 4, -29, 2, 3, ink)
          E(0, -34, 11, 6, n % 2 ? wood : night)
          R(-11, -35, 22, 4, by(n + 5))
          R(-10, -34, 20, 1, paper)
          R(-7, -22, 14, 3, by(n + 2))
        },
        x,
        y,
        z
      )
    }
    function cupboard(x: number, y: number, a: number, b: number) {
      edge(x, y, a, b, lead, '#f8deac', ink, 3)
      grad(x + 5, y + 5, a - 10, b - 9, '#5cabc3', night)
      for (let j = 0; j < 3; j++) {
        const dy = (b - 11) / 3
        tins(x + 6, y + 7 + dy * j, a - 12, dy - 4, j + 4)
        R(x + 5, y + 4 + dy * (j + 1), a - 10, 2, ice)
      }
      for (let i = 0; i < 4; i++) L(x + 8 + i * a * 0.18, y + b - 7, x + 16 + i * a * 0.18, y + 9, '#99e9ff33', 4)
      R(x + 5, y + 5, a - 10, 2, white)
      R(x + a - 6, y + b * 0.4, 3, b * 0.3, ink)
      glow(x + a * 0.5, y + 7, a * 0.64, '#9eeafa')
    }
    function fixtureAt(i: number, x: number, y: number, a: number, b: number) {
      const dest = g,
        tile = document.createElement('canvas')
      tile.width = 108
      tile.height = 58
      g = context2d(tile)
      fixture(i)
      g = dest
      g.drawImage(tile, Math.round(x), Math.round(y), Math.round(a), Math.round(b))
    }
    function windowStock(width: number, d: number) {
      const rows = 3,
        columns = Math.max(2, Math.round(width / (d * 0.62)))
      const a = width / columns,
        b = d / rows
      const mix = [
        [9, 5, 7, 0, 6, 9, 8, 7],
        [1, 5, 0, 9, 7, 10, 14, 11],
        [11, 13, 12, 13, 11, 10, 12, 13],
      ][style]
      for (let row = 0; row < rows; row++) {
        for (let j = 0; j < columns; j++) {
          const i = mix[(row * columns + j + s.loc) % mix.length]
          fixtureAt(i, j * a, row * b, a, b)
        }
        R(0, (row + 1) * b - 3, width, 4, night)
        R(0, (row + 1) * b - 3, width, 1, style === 2 ? steel : copper)
      }
      grad(0, 0, width, d, '#131334af', '#2d122d49')
      for (let j = 0; j < columns; j++) edge(j * a, 0, 4, d, style === 2 ? steel : wood, honey, night)
    }
    function urn(x: number, y: number, a: number, b: number) {
      const z = Math.min(a / 70, b / 64)
      sprite(
        () => {
          E(0, 0, 32, 4, '#200f2673')
          R(-21, -54, 40, 47, ink)
          grad(-19, -51, 36, 42, '#879797', '#384864')
          R(-14, -51, 4, 40, ice)
          R(-8, -51, 2, 40, white)
          R(10, -51, 4, 40, '#1626456f')
          edge(-21, -55, 41, 6, steel, paper, ink, 2)
          edge(-10, -59, 18, 5, rust, honey, ink)
          edge(-24, -13, 47, 12, steel, ice, ink, 2)
          edge(-18, -40, 21, 19, trim, paper, night)
          E(-9, -32, 6, 6, ice)
          L(-10, -34, -7, -31, rust, 2)
          R(-9, -36, 2, 5, rust)
          edge(-7, -17, 13, 7, night, white, steel)
          R(-3, -14, 5, 3, '#ff6329')
          glow(0, -14, 6, '#ff6d32')
          edge(6, -28, 14, 6, steel, white, ink)
          edge(16, -25, 6, 6, steel, ice, ink)
          edge(4, -30, 15, 4, rust, paper, ink)
          edge(10, -37, 5, 9, rust, honey, ink)
          for (const x of [-29, 20]) {
            T(x, -14, 14, 9, 13, ink)
            T(x, -14, 11, 7, 11, white)
            R(x - 6, -14, 12, 2, paper)
            R(x - 4, -10, 8, 4, rust)
          }
          const q = services.Grocer.water(s)
          for (let i = 0; i < 3; i++) R(-17 + 6 * i, -46, 4, 4, i < q.uses ? mint : ink)
          for (let j = 0; j < 18; j++) R(-20 + Math.sin(j * 0.48) * 2, -43 - j, 2, 1, '#fbf6d687')
        },
        x + a / 2,
        y + b - 4,
        z
      )
    }
    function stationProps() {
      boxes('extra', (x, y, a, b) => {
        if (style === 0) urn(x, y, a, b)
        if (style === 1) {
          const z = Math.min(a / 74, b / 57)
          sprite(
            () => {
              E(0, 0, 37, 4, '#20142a85')
              edge(-25, -8, 49, 10, steel, ice, ink, 2)
              edge(-17, -41, 17, 39, lead, paper, ink, 2)
              edge(-33, -46, 52, 28, trim, white, ink, 2)
              edge(-29, -42, 44, 20, '#0e2834', steel, ink, 2)
              R(-26, -39, 38, 2, mint)
              for (let j = 0; j < 4; j++) {
                edge(-24 + j * 7, -34, 6, 9, night, mint, jade)
                R(-24 + j * 7, -30, 5, 1, mint)
              }
              R(6, -35, 5, 10, honey)
              edge(-2, -20, 34, 18, lead, ice, ink, 2)
              edge(0, -18, 30, 5, night, steel, ink)
              edge(5, -30, 19, 14, white, paper, ink)
              for (let j = 0; j < 4; j++) R(7, -26 + j * 2, j < 3 ? 14 : 9, 1, wood)
              for (let j = 0; j < 5; j++) R(3 + j * 5, -9, 4, 2, j === 4 ? mint : ice)
              R(-21, -8, 9, 2, mint)
            },
            x + a / 2,
            y + b - 4,
            z
          )
        }
        if (style === 2) {
          const z = Math.min(a / 72, b / 58)
          sprite(
            () => {
              E(0, 0, 33, 4, '#24112985')
              carton(-28, -39, 48, 36)
              carton(-19, -55, 42, 21)
              edge(-17, -28, 48, 26, '#9e362a', copper, ink, 2)
              edge(-19, -28, 52, 9, rust, honey, ink, 2)
              for (const x of [-11, 17]) edge(x, -22, 6, 8, steel, paper, ink)
              edge(-3, -36, 19, 9, steel, ice, ink)
              R(0, -33, 13, 5, ink)
              E(-22, -14, 12, 12, ink)
              E(-22, -14, 10, 10, honey)
              E(-22, -14, 7, 7, copper)
              E(-22, -14, 5, 5, paper)
              edge(-31, -7, 54, 6, honey, paper, ink)
              for (let n = 0; n < 10; n++) R(-29 + n * 5, -6, 1, n % 2 ? 2 : 3, ink)
            },
            x + a / 2,
            y + b - 3,
            z
          )
        }
      })
    }

    function counter(d: number) {
      const win = w * 0.595
      shelves(0, 0, win, d, Math.max(2, Math.round(win / 84)), 5)
      city(win, 0, w - win, d)
      const thick = Math.min(w * 0.14, d * 0.5)
      windowStock(win - thick, d)
      if (style !== 2) cupboard(win - thick, 18, thick, d - 18)
      else {
        for (let i = 0; i < 4; i++) carton(win - thick + 1, d * (0.25 + i * 0.17), thick - 3, d * 0.17)
        fixtureAt(13, win - thick, d * 0.064, thick, d * 0.25)
      }
      for (let j = 0; j < 4; j++) {
        const x = w * 0.17 + j * 19
        T(x, d - 11, 9, 14, 11, ink)
        T(x, d - 10, 8, 12, 9, by(j + 3))
        R(x - 3, d - 17, 5, 9, ice)
        R(x - 3, d - 18, 6, 2, rust)
      }
      truss()
      bulb(w * 0.14, Math.max(28, d * 0.18))
      bulb(w * 0.84, Math.max(26, d * 0.22))
      const z = Math.min((d - h * 0.17) / 88, w / 197)
      const cx = w * 0.495
      R(0, d - 13, w, 17, night)
      edge(0, d - 11, w, 14, wood, honey, ink)
      planks(d, true)
      sprite(clerk, cx, d, z)
      edge(cx + z * 46, d - z * 16, 10 * z, 17 * z, '#963f39', paper, ink, 1)
      R(cx + z * 45, d - z * 16, z * 12, z * 2, white)
      R(cx + z * 46, d - z * 10, 10 * z, z * 3, honey)
      for (let i = 0; i < 16; i++) R(cx + z * 51 + Math.sin(i * 0.6) * z, d - z * 18 - i, z * 2, 1, '#fff9ef70')
    }
    function door() {
      counter(h * 0.56)
      const z = Math.min(w / 350, h / 226)
      if (style === 2) {
        carton(w * 0.04, h * 0.49, w * 0.17, h * 0.08)
        carton(w * 0.13, h * 0.45, w * 0.1, h * 0.065)
      } else
        sprite(
          () => {
            edge(-40, -17, 80, 20, wine, copper, ink, 2)
            for (let i = 0; i < 10; i++) {
              E(-34 + i * 7, -17 - rand(8), 6, 5, by(i % 3))
              R(-35 + i * 7, -24, 3, 2, by(2))
            }
            edge(-41, -14, 82, 6, wood, copper, ink)
            edge(-41, -7, 82, 6, wood, copper, ink)
            for (const i of [-1, 1]) edge(i * 35 - 3, -14, 6, 14, rust, honey, ink)
          },
          w * 0.12,
          h * 0.57,
          z
        )
      stationProps()
      boxes('hand', (x, y, a, b) => basket(x, y, a, b, false, 2))
      boxes('wheel', (x, y, a, b) => basket(x, y, a, b, true))
      if (!services.Retail.store(s)?.open) {
        for (let i = 0; i < h * 0.51; i += 12) edge(0, i, w, 12, '#354459', steel, ink)
        grain(0, 0, w, h * 0.5, w * h * 0.01)
      }
    }
    function tiles() {
      grad(0, 0, w, h, style === 1 ? '#435568' : '#63404a', style === 1 ? '#9fa8a3' : '#b78760')
      const u = Math.max(23, Math.round(w / 19))
      for (let i = 0; i <= w / u; i++)
        for (let j = 0; j <= h / u; j++) {
          const x = i * u,
            y = j * u
          R(x + 1, y + 1, u - 1, u - 1, (i + j) % 2 ? '#dfc09c43' : '#322b4531')
          R(x + 1, y + 1, u - 1, 1, '#ffefbe2e')
          if (rand(8) === 1) R(x + 5, y + 4, 7, 2, '#34253424')
        }
      grain(0, 0, w, h, w * h * 0.009)
      city(0, 0, w, h * 0.135)
      lampBar(h * 0.112)
      for (const x of [0.12, 0.37, 0.61, 0.87]) {
        glow(w * x, h * 0.24, h * 0.29, '#ffe1ad', 0.49)
        for (let j = 0; j < 50; j++) R(w * x + rand(26), rand(h), 1 + rand(17), 1, '#ffe59b24')
      }
    }
    function fixture(i: number) {
      const plum = '#702f3c'
      const leaf = '#487643'
      const lemon = '#ffdf65'
      const orange = '#ee663a'
      const cold = [2, 3, 8, 9].includes(i)
      const base = (tone = wood, x = 2, end = 106, y = 43) => {
        const n = end - x
        edge(x + 3, y, n - 6, 14, ink, lead, ink)
        edge(x, y, n, 54 - y, tone, cold ? ice : honey, night, 2)
        for (let xx = x + 4; xx < end - 6; xx += 9) {
          R(xx, y + 4, 4, 4, '#22162c6f')
          R(xx, y + 8, 5, 1, '#fff6c349')
        }
        R(x, y - 1, n, 2, ink)
        R(x + 1, y, n - 2, 2, cold ? white : paper)
      }
      const slats = (y: number, x = 3, end = 105) => {
        edge(x, y, end - x, 5, cold ? steel : wood, cold ? ice : honey, ink)
        for (let xx = x + 5; xx < end - 10; xx += 16) R(xx, y + 1, 7, 2, rand(3) ? paper : lemon)
      }
      const sticker = (x: number, y: number, tone = orange) => {
        R(x + 2, y + 2, 14, 9, ink)
        R(x, y, 15, 10, paper)
        R(x, y, 15, 3, tone)
        R(x + 3, y + 4, 2, 5, tone)
        R(x + 2, y + 5, 4, 2, tone)
        R(x + 8, y + 4, 5, 3, tone)
        R(x + 8, y + 8, 4, 1, tone)
      }
      const board = (tone = wood, x = 3, end = 106) => {
        edge(x, 5, end - x, 42, night, cold ? ice : honey, ink, 2)
        grad(x + 3, 8, end - x - 6, 36, tone, cold ? '#24506b' : wine)
        for (let y = 11; y < 41; y += 6) for (let j = x + 5; j < end - 4; j += 5) R(j, y, 1, 2, '#0f142a7f')
        edge(x - 1, 3, end - x + 2, 5, cold ? steel : tone, cold ? white : paper, ink)
        R(x + 2, 8, end - x - 4, 1, cold ? mint : honey)
        if (cold) glow((x + end) / 2, 10, 43, '#67e6ff')
      }
      const packet = (x: number, y: number, a: number, b: number, c: string, details = false) => {
        T(x, y + 1, a - 2, a + 2, b, ink)
        T(x, y + 2, a - 4, a, b - 2, c)
        R(x - a / 2, y, a, 3, ink)
        R(x - a / 2 + 1, y + 1, a - 2, 2, paper)
        R(x - a / 2 + 1, y + b - 4, a - 2, 3, '#42152d53')
        R(x + a / 2 - 4, y + 4, 2, b - 7, '#050f2c49')
        R(x - a / 2 + 3, y + 3, 1, b - 5, '#fff8c698')
        if (details) {
          E(x, y + b * 0.55, a * 0.29, b * 0.24, paper)
          E(x - 1, y + b * 0.6, a * 0.22, b * 0.16, by(1 + rand(3)))
          R(x - a * 0.17, y + b * 0.34, a * 0.34, 2, plum)
        }
      }
      const bottle = (x: number, y: number, a: number, b: number, c: string, neck = 5) => {
        edge(x - 3, y, 6, neck + 3, c, white, ink)
        R(x - 3, y, 6, 2, rand(3) ? by(i + 1) : rust)
        E(x, y + neck + 3, a / 2, 4, night)
        R(x - a / 2, y + neck + 3, a + 1, b - neck - 3, night)
        E(x, y + neck + 3, a / 2 - 1, 3, c)
        R(x - a / 2 + 1, y + neck + 3, a - 1, b - neck - 4, c)
        const label = Math.round(y + (b + neck) / 2) - 2
        R(x - a / 2 + 1, label, a - 1, 6, paper)
        R(x - a / 2 + 2, label + 2, a - 4, 2, by(i))
        R(x - a / 2 + 2, y + neck + 1, 2, b - neck - 3, '#efffff70')
        R(x + a / 2 - 3, y + neck + 2, 3, b - neck - 4, '#16294456')
      }
      const shine = (x: number, y: number, a: number, b: number) => {
        R(x, y, a, b, '#98ffff1b')
        for (let j = 0; j < 5; j++) {
          const left = x + 2 + rand(a - b * 0.4 - 6)
          L(left, y + b - 2, left + b * 0.4, y + 1, '#d0fdff45', 1 + rand(4))
        }
        R(x, y, a, 2, white)
        R(x, y + b - 2, a, 2, ice)
      }
      const crate = (x: number, y: number, a: number) => {
        edge(x, y, a, 12, wood, honey, ink)
        edge(x, y + 4, a, 5, rust, copper, wine)
        for (const xx of [x + 1, x + a - 5]) edge(xx, y - 1, 4, 13, copper, honey, wine)
        for (let j = 0; j < 5; j++) R(x + rand(a - 8) + 3, y + 2 + rand(7), rand(7), 1, '#ffca6f69')
      }
      if (i === 0) {
        edge(5, 8, 97, 41, wine, wood, ink, 2)
        grad(8, 12, 91, 34, '#ffb953', wood)
        for (const y of [18, 33]) {
          for (let j = 0; j < 4; j++) {
            const x = 10 + 22 * j
            edge(x, y, 20, 11, plum, paper, ink)
            R(x + 2, y + 2, 9, 6, white)
            E(x + 6, y + 4, 2, 2, orange)
            for (let k = 0; k < 4; k++) E(x + 13 + rand(4), y + 3 + rand(4), 2, 1, [leaf, honey, orange, wood][k])
            R(x + 2, y + 9, 10, 1, steel)
          }
          slats(y + 11, 6, 102)
        }
        for (const x of [17, 45, 82]) {
          E(x, 14, 10, 2, honey)
          glow(x, 14, 21, '#ffa844', 0.8)
          for (let j = 0; j < 13; j++) R(x + Math.cos(j * 0.7) * 2, 16 - j, 2, 1, '#fff6ba82')
        }
        for (const x of [4, 99]) edge(x, 11, 4, 35, copper, white, wine)
        edge(2, 5, 103, 7, orange, paper, ink)
        for (let x = 8; x < 100; x += 13) R(x, 6, 6, 5, lemon)
        base(plum, 2, 106, 44)
        sticker(84, 34)
      } else if (i === 1) {
        for (let j = 0; j < 2; j++) {
          const y = 13 + j * 18
          for (let k = 0; k < 3; k++) {
            const x = 6 + k * 32 - j * 2
            edge(x, y, 32, 17, wine, copper, ink)
            for (let m = 0; m < 10; m++) {
              const xx = x + 6 + (m % 3) * 10 + (m === 9 ? 15 : rand(4)),
                yy = y + Math.floor(m / 3) * 5 - 1
              const c = [leaf, orange, '#ecad35', orange, '#c5ce4e', leaf][j * 3 + k]
              if (c === leaf) {
                for (const n of [-1, 1, 0]) {
                  E(xx + 3 * n, yy - 2 + rand(3), 3, 5, n === 0 ? '#93bb53' : leaf)
                  L(xx - 1, yy + 4, xx + 3 * n, yy - 3, '#cfdb80')
                }
              } else {
                E(xx, yy, 5, 5, wine)
                E(xx, yy, 4, 4, c)
                R(xx - 2, yy - 2, 2, 2, lemon)
                R(xx, yy - 5, 4, 2, leaf)
              }
            }
            crate(x - 1, y + 9, 34)
          }
        }
        for (const x of [32, 81]) {
          R(x, 9, 2, 10, ink)
          sticker(x - 8, 3, leaf)
        }
      } else if (i === 2) {
        base('#2a77a1')
        edge(5, 17, 97, 27, ice, white, steel, 2)
        for (let j = 0; j < 90; j++) E(10 + rand(86), 19 + rand(21), 1 + rand(4), 2, rand(2) ? white : '#89dce9')
        for (const x of [22, 60]) {
          for (const j of [0, 1]) {
            const xx = x + j * 4,
              y = 23 + j * 10
            for (const d of [-1, 1]) L(xx + 10, y - 1, xx + 16, y + 4 * d, lead, 3)
            E(xx, y, 14, 6, lead)
            E(xx, y - 1, 12, 4, j ? jade : '#4b83a8')
            E(xx - 1, y + 2, 10, 2, white)
            E(xx - 8, y - 1, 2, 2, ice)
            R(xx - 9, y - 2, 2, 2, ink)
            for (let k = 0; k < 3; k++) R(xx + k * 3 - 2, y - 5, 2, 4, steel)
          }
        }
        for (let j = 0; j < 8; j++) E(88 + rand(9), 21 + rand(19), 3, 4, rand(2) ? honey : copper)
        R(83, 10, 3, 16, ink)
        edge(65, 3, 37, 10, night, white, ink)
        for (let j = 0; j < 4; j++) edge(69 + j * 6, 5, 4, 6, ink, mint, jade)
        shine(8, 34, 92, 9)
        sticker(9, 38)
      } else if (i === 3) {
        edge(5, 12, 99, 43, steel, ice, ink, 2)
        edge(3, 8, 103, 7, '#3277a4', white, night)
        grad(7, 15, 93, 21, '#4ba9bd', ice)
        for (let x = 15; x < 100; x += 16) packet(x, 20 + rand(5), 14, 16, by(2 + rand(5)), true)
        shine(6, 15, 95, 22)
        for (const x of [5, 50, 99]) edge(x, 13, 5, 26, steel, white, lead)
        for (const x of [35, 57]) edge(x, 19, 12, 4, ice, white, ink)
        edge(3, 35, 103, 20, '#32779b', ice, ink, 2)
        R(6, 39, 96, 3, white)
        for (let x = 81; x < 101; x += 4) R(x, 45, 2, 6, night)
        for (const d of [-1, 1, 0]) {
          L(18 - 6 * d, 40, 18 + 6 * d, 51, ice, 2)
          L(11, 46, 25, 46, white)
        }
        glow(23, 26, 38, '#7edbff', 0.5)
        R(94, 42, 5, 2, mint)
      } else if (i === 4) {
        board(wood, 52, 104)
        slats(25, 52)
        for (let x = 60; x < 100; x += 11) bottle(x, 8, 8, 17, rand(2) ? honey : copper, 4)
        base(wood)
        for (const x of [22, 43, 63]) {
          const y = x === 43 ? 4 : 14
          E(x, y + 6, 13, 5, wine)
          E(x, y + 5, 11, 4, paper)
          T(x, y + 5, 24, 30, 27, ink)
          T(x, y + 6, 22, 28, 25, x === 43 ? honey : '#e6c69c')
          R(x - 10, y + 9, 18, 2, rust)
          E(x, y + 21, 9, 7, white)
          L(x - 4, y + 25, x + 2, y + 15, leaf, 2)
          for (const d of [-1, 1]) {
            L(x + 1, y + 18, x + 4 * d, y + 15, copper, 2)
            L(x - 1, y + 21, x - 1 + 5 * d, y + 19, copper, 2)
          }
        }
        for (const x of [79, 93]) bottle(x, 20, 12, 25, '#f3a330')
        crate(5, 43, 98)
      } else if (i === 5) {
        board('#873532')
        for (let x = 13; x < 100; x += 16) {
          R(x, 6, 1, 6, steel)
          packet(x, 9, 15, 17, by(x % 3), true)
        }
        slats(25)
        for (const j of [0, 1]) {
          for (let x = 13 + j * 10; x < 99 - j * 10; x += 20) {
            const y = 35 - j * 10
            T(x, y, 21, 15, 11, ink)
            T(x, y, 18, 12, 9, j ? orange : lemon)
            E(x, y, 10, 3, ink)
            E(x, y, 9, 2, paper)
            R(x - 7, y, 10, 1, orange)
            R(x - 4, y + 4, 8, 3, j ? lemon : plum)
          }
        }
        base(rust, 1, 107, 46)
        sticker(9, 41)
      } else if (i === 6) {
        for (const x of [8, 97]) edge(x, 7, 4, 40, rust, honey, ink)
        edge(7, 15, 94, 30, wood, copper, ink)
        for (let j = 0; j < 4; j++) {
          const x = 20 + j * 21
          for (let k = 0; k < 4; k++) {
            const xx = x - 9 + k * 5,
              y = 15 + rand(7)
            L(xx + 1, y, xx - 3, 38, wine, 6)
            L(xx + 2, y, xx - 2, 38, '#eba049', 4)
            for (let m = 0; m < 3; m++) L(xx + 2 - m, y + 3 + m * 5, xx + 4 - m, y + 2 + m * 5, paper, 2)
          }
          edge(x - 11, 31, 24, 12, wood, copper, wine)
          E(x - 2, 37, 10, 5, honey)
          E(x - 1, 35, 8, 2, paper)
          for (let k = 0; k < 3; k++) R(x - 6 + 5 * k, 34, 2, 4, copper)
        }
        for (let x = 7; x <= 99; x += 10) {
          const c = x % 20 === 7 ? '#a9363a' : paper
          E(x, 10, 5, 5, ink)
          E(x, 9, 5, 5, c)
          T(x, 4, 9, 11, 7, c)
          R(x - 4, 5, 8, 2, '#fff4c06e')
        }
        R(5, 3, 98, 2, wood)
        crate(6, 42, 96)
        glow(40, 23, 32, '#ffa34b')
      } else if (i === 7) {
        base(plum)
        board('#482c48', 14, 94)
        for (let j = 0; j < 2; j++) {
          for (let k = 0; k < 5 + j; k++) {
            const x = 22 + k * 16 - j * 8,
              y = 6 + j * 19 + rand(4)
            packet(
              x,
              y,
              17,
              20,
              [orange, '#307797', '#d49c36', '#86a64d', plum, '#c26982'][(k + 2 * j) % 6],
              true
            )
          }
          slats(25 + 19 * j, 8 - j * 5, 100 + j * 5)
        }
        sticker(78, 19, rust)
      } else if (i === 8) {
        board('#4a91a6')
        for (const j of [0, 1]) {
          for (let x = 10; x < 102; x += 12) {
            const y = j * 18 + 10,
              c = [jade, '#3675ac', rust][((x + j) % 5) % 3]
            T(x, y, 5, 11, 5, lead)
            T(x, y + 1, 5, 9, 5, c)
            R(x - 3, y - 1, 5, 2, white)
            edge(x - 5, y + 5, 11, 10, paper, white, steel)
            R(x - 5, y + 6, 2, 8, '#54768c87')
            R(x - 2, y + 8, 6, 3, c)
          }
          slats(25 + j * 18)
        }
        shine(5, 8, 97, 36)
        edge(50, 7, 6, 39, steel, white, night)
        for (const x of [45, 58]) edge(x, 21, 3, 13, ice, white, lead)
        base(trim, 3, 105, 45)
      } else if (i === 9) {
        board('#366386', 4, 71)
        for (let x = 12; x < 68; x += 11) bottle(x, 9, 8, 17, x < 40 ? rust : jade, 4)
        slats(26, 4, 71)
        for (let x = 12; x < 68; x += 11) bottle(x, 27, 8, 18, x < 40 ? leaf : orange, 4)
        shine(6, 9, 63, 35)
        base('#2b586d', 4, 77)
        for (const x of [82, 68, 95]) {
          const y = x === 82 ? 6 : 17
          bottle(x, y, 20, 34, '#328eb9', 6)
          R(x - 8, y + 14, 16, 2, ice)
          R(x - 8, y + 26, 16, 2, '#74d6f2')
          R(x + 3, y + 4, 4, 2, ice)
          R(x + 5, y + 5, 2, 3, white)
        }
        sticker(12, 38)
      } else if (i === 10) {
        board(jade, 8, 98)
        for (let x = 16; x < 94; x += 14) {
          const y = 9 + rand(6)
          edge(x - 6, y, 14, 21, by(4 + (x % 4)), paper, night)
          R(x - 3, y + 1, 2, 18, '#ffffff8a')
          R(x + 2, y + 1, 3, 18, '#1630576c')
          R(x - 5, y + 15, 12, 2, paper)
        }
        slats(29, 8, 98)
        base('#215557', 2, 106, 45)
        for (let x = 11; x < 100; x += 14) {
          const y = 19 + rand(7)
          bottle(x, y, 12, 45 - y, by((x % 9) + 2), 8)
          R(x - 4, y - 4, 9, 3, night)
          R(x - 7, y - 3, 8, 2, by(x + 1))
          R(x - 1, y - 1, 3, 2, ice)
        }
        sticker(79, 35, jade)
      } else if (i === 11) {
        for (const x of [6, 98]) {
          edge(x, 9, 4, 46, steel, white, night)
          E(x + 2, 53, 6, 2, ink)
          E(x + 2, 53, 4, 1, ice)
        }
        edge(4, 6, 100, 4, steel, white, ink)
        for (let j = 0; j < 4; j++) {
          const x = 21 + j * 20,
            y = 15 + rand(5),
            c = ['#678ba0', orange, '#92914e', '#d7a454'][j],
            n = j % 2 ? 24 : 29
          edge(x - 3, 3, 5, y - 1, steel, ice, night)
          for (const d of [-1, 1]) {
            L(x, y - 4, x + 9 * d, y + 2, ink, 3)
            L(x, y - 3, x + 9 * d, y + 3, paper)
            L(x + 8 * d - 3, y + 2, x + 12 * d - 3, y + n - 8, ink, 8)
            L(x + 8 * d - 2, y + 3, x + 12 * d - 2, y + n - 9, c, 6)
          }
          edge(x - 9, y, 19, n, c, ink, ink, 2)
          R(x - 7, y + 3, 2, n - 6, '#fffcc055')
          R(x + 5, y + 3, 3, n - 5, '#3f153b75')
          if (j === 3) for (let k = 7; k < n; k += 5) R(x - 7, y + k, 15, 2, '#7b374478')
          R(x, y, 1, n, ink)
          R(x - 4, y + 14, 3, 3, wood)
          R(x + 2, y + 14, 4, 3, wood)
          T(x, y - 2, 14, 3, 8, ink)
          T(x, y - 2, 9, 1, 6, j === 3 ? white : by(j + 4))
        }
        for (const x of [82, 94]) {
          edge(x - 4, 38, 10, 15, wood, copper, ink)
          edge(x - 7, 48, 13, 6, wood, copper, ink)
          R(x - 8, 53, 15, 2, ink)
        }
      } else if (i === 12) {
        board('#4e3c46')
        for (const x of [18, 43, 68, 90]) {
          edge(x - 2, 4, 5, 13, ink, steel, ink)
          E(x, 22, 11, 10, ink)
          E(x, 21, 10, 9, ice)
          E(x, 21, 8, 8, steel)
          E(x + 1, 23, 6, 6, night)
          R(x - 6, 16, 3, 2, paper)
        }
        base(steel)
        edge(6, 36, 96, 8, night, ice, ink)
        for (const x of [19, 52, 84]) {
          const c = x === 52 ? orange : ice
          R(x - 16, 34, 33, 4, ink)
          T(x, 32, 28, 19, 10, ink)
          T(x, 33, 24, 17, 8, c)
          R(x - 8, 34, 4, 5, white)
          E(x, 31, 14, 5, ink)
          E(x, 31, 12, 3, c)
          R(x - 3, 26, 6, 4, ink)
          R(x - 9, 30, 7, 1, paper)
          E(x, 46, 3, 3, ink)
          R(x, 44, 1, 3, honey)
        }
      } else if (i === 13) {
        board(steel)
        for (const x of [13, 24, 35, 46]) {
          const n = x * 0.38
          edge(x - 2, 10, 5, 25 - n, steel, ice, ink)
          E(x, 10, 5, 5, ink)
          E(x, 10, 4, 4, ice)
          R(x - 2, 6, 4, 5, steel)
          E(x, 34 - n, 4, 4, ink)
          E(x, 34 - n, 3, 3, ice)
          R(x - 1, 33 - n, 2, 2, night)
        }
        for (let j = 0; j < 5; j++) {
          const x = 57 + j * 9
          edge(x - 1, 9, 3, 22, steel, ice, night)
          edge(x - 3, 16, 7, 14, j % 2 ? lemon : orange, paper, ink)
        }
        base(wood)
        edge(18, 27, 29, 9, ink, steel, night, 2)
        edge(6, 32, 53, 17, rust, honey, ink)
        edge(4, 32, 57, 7, orange, honey, ink)
        for (const x of [14, 43]) edge(x, 36, 6, 5, ice, paper, ink)
        E(82, 38, 19, 18, ink)
        E(82, 38, 14, 14, lead)
        E(82, 38, 12, 12, night)
        E(82, 38, 9, 9, ice)
        E(82, 38, 6, 6, steel)
        for (let j = 0; j < 12; j++) {
          E(82 + Math.cos(j * 0.524) * 16, 38 + Math.sin(j * 0.524) * 15, 1, 1, steel)
          if (!(j % 2)) E(82 + Math.cos(j * 0.524) * 5, 38 + Math.sin(j * 0.524) * 5, 1, 1, ink)
        }
      } else {
        base('#5a4258', 2, 105, 45)
        packet(22, 10, 32, 35, orange, true)
        packet(40, 6, 36, 40, '#489383')
        T(40, 7, 34, 26, 9, lemon)
        for (const d of [-1, 1]) {
          T(40 + 8 * d, 14, 2, 10, 13, ink)
          T(40 + 8 * d, 16, 1, 8, 9, paper)
        }
        E(40, 29, 13, 10, ink)
        E(40, 29, 12, 9, paper)
        for (const d of [-1, 1]) {
          R(39 + 5 * d, 26, 2, 5, ink)
          R(39 + 10 * d, 31, 7, 1, wood)
          R(34 + 10 * d, 33, 7, 1, wood)
        }
        R(38, 31, 4, 2, plum)
        R(39, 33, 2, 2, wood)
        for (let j = 0; j < 3; j++) {
          for (let k = 0; k < 3 - j; k++) {
            const x = 65 + 14 * k + j * 7,
              y = 36 - j * 11
            edge(x - 7, y, 14, 11, by(j + 3 * k), paper, ink)
            R(x - 4, y + 2, 9, 5, paper)
            E(x, y + 4, 3, 2, orange)
            R(x - 5, y + 4, 3, 2, orange)
            E(x, y, 6, 2, steel)
            E(x, y - 1, 5, 1, ice)
            R(x - 5, y + 8, 12, 1, ice)
          }
        }
      }
    }
    function actor(canvas: HTMLCanvasElement) {
      const dest = g
      g = context2d(canvas)
      g.clearRect(0, 0, 72, 52)
      E(38, 46, 33, 4, '#1a0d285e')
      person(17, 45, 1, trim, 0)
      edge(3, 6, 27, 7, '#e95339', honey, ink)
      R(7, 4, 18, 4, rust)
      R(11, 2, 13, 4, ink)
      R(10, 4, 14, 3, copper)
      R(9, 12, 18, 2, honey)
      R(5, 24, 23, 4, rust)
      R(8, 25, 19, 1, honey)
      R(6, 27, 4, 9, rust)
      R(7, 29, 2, 5, copper)
      L(23, 26, 32, 30, ink, 6)
      L(23, 27, 32, 31, trim, 4)
      E(33, 32, 3, 3, ink)
      E(33, 32, 2, 2, '#ffba85')
      if (p.handle === 'wheel') {
        L(31, 24, 37, 42, ink, 5)
        L(32, 24, 38, 41, ice, 2)
        edge(35, 39, 32, 4, steel, ice, ink)
        for (const x of [39, 61]) {
          E(x, 45, 3, 3, ink)
          E(x, 45, 1, 1, ice)
        }
        edge(26, 23, 8, 4, rust, honey, ink)
        edge(35, 24, 35, 3, ice, white, ink)
        T(52, 27, 34, 26, 11, ink)
        for (let x = 38; x <= 66; x += 4) L(x, 27, (x - 52) * 0.75 + 52, 36, steel, 2)
        R(37, 30, 30, 1, ice)
        R(38, 34, 27, 1, ice)
      } else {
        L(32, 31, 42, 20, ink, 3)
        L(42, 20, 52, 31, ink, 3)
        T(44, 31, 32, 24, 12, ink)
        T(44, 32, 28, 22, 9, rust)
        for (let x = 34; x <= 54; x += 4) R(x, 33, 2, 7, wine)
        edge(27, 30, 34, 4, rust, honey, ink)
      }
      g = dest
    }
    function carton(x: number, y: number, a: number, b: number) {
      edge(x, y, a, b, '#bf7544', honey, ink)
      R(x + 1, y + 2, a - 2, 1, wood)
      R(x + a * 0.42, y + 1, a * 0.17, b - 2, '#ffce7b76')
      R(x + 2, y + b * 0.54, a * 0.33, b * 0.26, paper)
      R(x + 3, y + b * 0.62, a * 0.19, 1, wood)
      R(x + a * 0.67, y + b * 0.6, 1, 3, wine)
      R(x + a * 0.76, y + b * 0.6, 1, 3, wine)
    }
    function floor() {
      tiles()
      const narrow = root.offsetWidth < 600
      const n = narrow ? 3 : 5
      const rects: { x: number; y: number; a: number; b: number; i: number; index: number }[] = []
      boxes('shelf', (x, y, a, b, el) =>
        rects.push({ x, y, a, b, i: Number(el.dataset.i), index: Number(el.dataset.order) })
      )
      rects.sort((a, b) => a.index - b.index)
      const lanes = rects.filter((_, i) => !(i % n))
      for (let j = 0; j < lanes.length; j++) {
        const { y, b } = lanes[j]
        const yy = y + b + 5
        R(0, yy, w, 2, style === 1 ? '#f3ecd558' : '#fbe09a56')
        R(0, yy + 2, w, 1, '#6a363044')
        R(0, yy + 4, w, 1, '#ffd3844a')
        for (let x = 10; x < w; x += 39) {
          const side = j % 2 ? 1 : -1
          R(x, yy + 8, 10, 1, '#fff2c660')
          for (const d of [-1, 1]) L(x + 5 + side, yy + 8 + d * 3, x + 5 + 5 * side, yy + 8, '#fff6c877', 2)
        }
      }
      for (let j = 0; j < rects.length; j++) {
        const { x, y, a, b, i } = rects[j]
        const col = j % n
        const gap = col ? x - rects[j - 1].x - rects[j - 1].a : x
        if (col && j < n) {
          R(x - gap * 0.5, y, gap * 0.23, h, '#ffe4ac21')
          R(x - gap * 0.3, y, gap * 0.25, h, '#fff6c11f')
        }
        E(x + a / 2 + 1, y + b - 1, a * 0.5, b * 0.1 + 2, '#110d2981')
        R(x + 6, y + b - 2, a - 12, 3, '#130d2299')
        fixtureAt(i, x, y, a, b)
        if ([2, 3, 8, 9].includes(i)) glow(x + a * 0.4, y + b * 0.5, b * 0.88, '#5ce9ff', 0.17)
        if (!narrow && col === 2 && j === 7) {
          const z = Math.min(1, gap / 21, b / 58)
          const at = x - gap * 0.55
          person(at, y + b * 0.57, z, trim, 1)
          carton(at - z * 10, y + b * 0.57 - z * 17, 21 * z, 13 * z)
          carton(at - z * 9, y + b * 0.77, 20 * z, 14 * z)
          carton(at - z * 10, y + b * 0.77 - z * 8, 20 * z, 10 * z)
        }
        if (col === 0 && j === n * 2) {
          const z = Math.min(1, (x + a) * 0.006)
          carton(x - 5, y + b * 0.55, z * 24, z * 18)
          carton(x + 1, y + b * 0.38, z * 18, z * 14)
        }
        if (col === n - 1 && j === n * 2 - 1) {
          const z = Math.min(0.9, b / 64)
          person(x + a - 2, y + b * 1.04, z, by(6 + (s.loc % 5)), 2)
          basket(x + a - 11 * z, y + b * 0.79, 23 * z, 14 * z, false)
        }
      }
      if (!narrow) {
        const side = style === 1 ? 0.953 : 0.042
        const z = Math.min(w / 674, h / 388)
        person(w * side, h * 0.895, z, by(10), 3)
        for (let j = 0; j < 5; j++) {
          const x = w * side - (j * 17 + 19) * z,
            y = h * 0.869 + (j % 2 ? 2 : -3) * z
          E(x, y, z * 4, z * 2, '#46264449')
          R(x + 5 * z, y - z, z * 2, z * 3, '#4c2e514d')
        }
      }
    }
    function rack() {
      const cold = [2, 3, 8, 9].includes(p.rack) && p.store !== 'depot'
      shelves(0, 0, w, h, 8, 4)
      grad(0, 0, w, h, '#13203984', '#0a0f24e0')
      boxes('display', (x, y, a, b, el) => {
        const rows = Number(el.dataset.rows)
        const columns = Number(el.style.getPropertyValue('--rt-columns')) || 5
        edge(x - 7, y - 8, a + 14, b + 17, lead, ice, ink, 2)
        for (let j = 0; j < rows; j++) {
          const dy = b / rows,
            yy = y + j * dy
          grad(x, yy, a, dy, cold ? '#557789' : '#382437', cold ? '#7cafb5' : '#a16949')
          for (let i = 0; i < a; i += 11) for (let u = 2; u < dy - 24; u += 9) R(x + i, yy + u, 2, 1, '#11152877')
          for (let i = 0; i < a; i += a / columns) {
            R(x + i, yy, 3, dy, lead)
            R(x + i + 1, yy, 1, dy, steel)
            glow(x + i + a / (columns * 2), yy + 2, dy * 0.92, cold ? '#86efff' : '#fdbd5c', 0.45)
          }
          const lip = Number(el.dataset.lip) / px
          grad(x, yy + dy - lip - 12, a, lip + 12, '#dbbd8c', '#60323d')
          edge(x - 3, yy + dy - lip - 3, a + 6, lip + 3, trim, ice, ink, 2)
          R(x - 2, yy + dy - lip - 4, a + 4, 2, white)
          R(x - 2, yy + dy + 1, a + 4, 4, ink)
          R(x + 2, yy + 2, a - 4, 2, cold ? '#a9fbff' : paper)
          grain(x, yy + dy - lip, a, lip, a * 0.33)
        }
        for (const xx of [x - 7, x + a]) {
          edge(xx, y - 8, 7, b + 16, steel, ice, night)
          for (let i = 0; i < b; i += 7) R(xx + 2, y + i, 2, 4, ink)
        }
      })
      truss()
    }
    function shopper(el: HTMLCanvasElement) {
      const dest = g,
        n = Number(el.dataset.n),
        j = Number(el.dataset.rank)
      g = context2d(el)
      g.clearRect(0, 0, 164, 48)
      const left = 9
      for (let k = 0; k < n; k++) {
        const x = left + (k % 5) * 11,
          y = k < 5 ? 29 : 16
        if ((k + n) % 3 === 0) {
          R(x + 2, y - 6, 5, 6, lead)
          R(x + 2, y - 6, 5, 2, by(n))
          edge(x, y - 2, 9, 14, by(n + j), ice, ink)
          R(x + 1, y + 1, 7, 5, paper)
          R(x + 2, y + 2, 4, 2, by(n + j))
        } else {
          edge(x - 1, y, 11, 11, by(n + k), paper, ink)
          R(x, y + 1, 9, 2, white)
          E(x + 4, y + 6, 3, 2, by(k))
          R(x + 1, y + 4, 1, 5, '#fff4bc88')
        }
      }
      R(6, 42, 62, 2, ink)
      edge(7, 42, 57, 3, by(n), honey, ink)
      person(119, 43, 1, by(n + j * 2), j + n)
      if (n > 4) {
        L(106, 21, 100, 22, ink, 3)
        T(86, 20, 34, 26, 14, ink)
        for (let x = 72; x < 101; x += 4) L(x, 22, x * 0.77 + 20, 32, ice)
        edge(69, 20, 35, 3, steel, white, night)
        R(72, 28, 28, 1, ice)
        edge(74, 35, 25, 4, lead, ice, night)
        for (const x of [78, 95]) {
          E(x, 41, 3, 3, ink)
          R(x - 1, 40, 2, 2, paper)
        }
      } else {
        L(97, 27, 86, 14, ink, 3)
        L(99, 27, 108, 17, ink, 3)
        T(96, 26, 27, 21, 13, ink)
        T(96, 27, 23, 17, 10, rust)
        for (let x = 89; x < 104; x += 3) R(x, 29, 1, 6, wine)
        R(83, 27, 26, 2, honey)
      }
      g = dest
    }
    function queue() {
      tiles()
      boxes('line', (x, y, a, b, el) => {
        const i = Number(el.dataset.i)
        const z = Math.min(a / 144, b / 170)
        E(x + a * 0.47, y + b, a * 0.58, 5, '#17122c59')
        edge(x - 2, y + 6, a + 4, b, lead, ice, ink, 2)
        edge(x + 4, y + 9, a - 8, b - 6, '#553441', '#b37150', wine)
        for (let yy = y + 16; yy < y + b; yy += 8) {
          R(x + 5, yy, a - 10, 1, '#b9795961')
          R(x + 5, yy - 1, a - 10, 1, '#24132672')
        }
        edge(x + 2, y, a * 0.44, b + 5, steel, ice, ink, 2)
        edge(x + 5, y + 4, a * 0.44 - 6, b - 3, night, lead, ink, 2)
        for (let yy = y + 8; yy < y + b; yy += 5) {
          R(x + 7, yy, a * 0.44 - 9, 1, steel)
          R(x + 7, yy + 1, a * 0.44 - 9, 1, ink)
        }
        for (let yy = y + b * 0.31; yy < y + b * 0.98; yy += b * 0.235) {
          for (const j of [-1, 1])
            for (const i of [-1, 1]) {
              const mid = x + a * 0.72 + j * a * 0.06
              L(mid, yy, mid + i * 6 * z, yy + 6 * z, '#ffdd9c65', 2)
            }
          R(x + a * 0.53, yy + 11 * z, a * 0.39, 1, '#ffd29b56')
        }
        person(x + a * 0.73, y + 16 * z, z * 1.1, trim, i)
        edge(x, y + 9 * z, a, 16 * z, trim, ice, ink, 2)
        edge(x + 5 * z, y + 3 * z, a * 0.33, 17 * z, night, ice, ink, 2)
        for (let k = 0; k < 6; k++) edge(x + (9 + k * 5) * z, y + 8 * z, 4 * z, 7 * z, night, mint, jade)
        edge(x + a * 0.42, y + 4 * z, a * 0.18, 16 * z, night, ice, ink, 2)
        R(x + a * 0.43, y + 12 * z, a * 0.16, 2, '#ff7675')
        glow(x + a * 0.51, y + 12 * z, a * 0.12, '#ff3f47')
        edge(x + a * 0.84, y + 3 * z, a * 0.14, 18 * z, steel, paper, ink)
        R(x + a * 0.86, y + 6 * z, a * 0.07, 11 * z, white)
        for (let xx = x + a * 0.62; xx < x + a * 0.81; xx += 3 * z) R(xx, y + 16 * z, z, z, white)
        if (w > 435) {
          const width = w * 0.063
          const sx = i ? w - width - 3 : 3
          shelves(sx, y + b * 0.14, width, b * 0.52, 1, 3)
          carton(sx + 1, y + b * 0.69, width - 3, width * 0.6)
          carton(sx + 2, y + b * 0.69 + width * 0.6, width - 3, width * 0.6)
        }
      })
      for (const el of root.querySelectorAll<HTMLCanvasElement>('.rt-customer')) shopper(el)
    }
    function unpacked() {
      shelves(0, 0, w, h * 0.28, 6, 2)
      planks(h * 0.21, true)
      const wheel = p.handle === 'wheel'
      const color = wheel ? '#507888' : '#bf3f2a',
        shade = wheel ? '#26334a' : '#561a27',
        rail = wheel ? '#b7c8cf' : '#f8854b'
      boxes('haul', (x, y, a, b) => {
        const off = Math.min(x * 0.62, b * 0.12)
        const mid = x + a * 0.5
        E(mid, y + b + off, a * 0.52, off * 0.75, '#281322a0')
        edge(x - off, y - off * 0.5, a + 2 * off, b + off, shade, rail, ink, 3)
        edge(x - 4, y - 3, a + 8, b + 6, ink, color, shade, 2)
        grad(x, y, a, b, '#271526', '#755449')
        for (let i = 0; i < a; i += wheel ? 12 : 18) {
          R(x + i, y, 3, b, shade)
          R(x + i + 1, y, 1, b, rail + '6f')
        }
        for (let j = 0; j < b; j += wheel ? 11 : 24) {
          R(x, y + j, a, 3, shade)
          R(x, y + j + 1, a, 1, rail + '7f')
        }
        for (const d of [-1, 1]) {
          const left = d < 0 ? x - off : x + a
          for (let j = 0; j < b - 4; j += 10) {
            L(left, y + j, left + off - 2, y + j - 4 * d, ink, 4)
            L(left, y + j, left + off - 2, y + j - 4 * d, rail, 1)
          }
          edge(left - 1, y - off * 0.5, 4, b + off, color, rail, ink)
          for (const j of [-1, 1]) edge(left - 1, y + b * (0.5 + j * 0.36) - 5, off + 3, 10, lead, ice, ink, 2)
        }
        for (const y0 of [y - off * 0.68, y + b - 1]) {
          edge(x - off - 3, y0, a + 2 * off + 6, off * 0.75 + 3, color, rail, ink, 2)
          for (let j = 0; j < 5; j++) R(mid - a * 0.44 + j * a * 0.175, y0 + 3, a * 0.081, 1, paper)
        }
        const handle = wheel ? trim : lead
        const edgeY = wheel ? y + b + off * 0.32 : y - off * 0.55
        for (const d of [-1, 1]) {
          const at = mid + d * a * 0.36
          edge(at - 5, edgeY - 4, 10, 10, steel, ice, ink, 2)
          edge(at - 3, edgeY + 1, 6, off * 0.83, lead, ice, ink)
        }
        edge(mid - a * 0.38, edgeY + off * 0.52, a * 0.76, 8, handle, ice, ink, 2)
        R(mid - a * 0.3, edgeY + off * 0.52 + 3, a * 0.54, 1, paper)
        for (const d of [-1, 1])
          for (let j = 0; j < 7; j++) R(mid + d * (a * 0.32 + j * 2), edgeY + off * 0.52 + 1, 1, 5, night)
      })
    }
    function grip(el: HTMLCanvasElement) {
      const dest = g
      g = context2d(el)
      const skin = '#ed9963',
        shade = '#af5c48'
      g.clearRect(0, 0, 88, 64)
      for (let k = 0; k < 4; k++) {
        const y = 27 + k * 7,
          x = 8 + Math.abs(1 - k) * 3
        L(x, y, x + 18, y + 4, ink, 8)
        L(x + 1, y + 1, x + 18, y + 5, skin, 6)
        R(x + 3, y + 1, 10, 1, paper)
      }
      E(27, 45, 16, 11, ink)
      E(27, 45, 15, 10, skin)
      for (let j = 0; j < 6; j++) R(14 + j, 45 + j, 2, 1, shade)
      L(21, 45, 8, 58, ink, 12)
      L(21, 45, 9, 58, skin, 10)
      L(6, 48, 18, 60, ink, 6)
      L(5, 49, 17, 61, trim, 5)
      L(3, 50, 15, 62, steel, 4)
      L(1, 52, 11, 62, lead, 5)
      L(0, 55, 6, 61, night, 6)
      g = dest
    }
    function bag(x: number, y: number, a: number, b: number, cold: boolean) {
      const mid = x + a / 2
      const color = cold ? '#4b939f' : '#c98249',
        shade = cold ? '#235168' : '#743e2e'
      E(mid, y + b, a * 0.5, 4, '#170d2699')
      T(mid, y + 5, a, a * 0.83, b - 5, ink)
      T(mid, y + 7, a - 5, a * 0.83 - 5, b - 10, shade)
      T(mid, y + 10, a * 0.93, a * 0.81, b * 0.34, night)
      T(mid, y + b * 0.33, a * 0.92, a * 0.81, b * 0.64, color)
      edge(x + a * 0.038, y + b * 0.32, a * 0.924, 5, color, cold ? ice : honey, shade)
      for (const i of [-1, 1]) {
        L(mid + i * a * 0.43, y + b * 0.35, mid + i * a * 0.37, y + b * 0.95, shade, 2)
        L(mid + i * a * 0.27, y + b * 0.35, mid + i * a * 0.33, y + b * 0.95, '#fffbc35c')
        L(mid + i * a * 0.1, y + b * 0.53, mid + i * a * 0.21, y + b * 0.27, shade, 2)
      }
      E(mid, y + b * 0.53, a * 0.097, a * 0.045, shade)
      R(mid - a * 0.12, y + b * 0.5, a * 0.24, 2, paper)
      grain(x + a * 0.2, y + b * 0.55, a * 0.6, b * 0.34, a * 0.32)
    }
    function till() {
      shelves(0, 0, w, h * 0.3, 6, 2)
      planks(h * 0.14, true)
      boxes('belt', (x, y, a, b) => {
        edge(x - 6, y - 4, a + 12, b + 9, steel, ice, ink, 2)
        edge(x, y, a, b, night, lead, ink, 2)
        for (let i = 0; i < b; i += 5) {
          R(x + 1, y + i, a - 2, 1, '#424157')
          R(x + 1, y + i + 1, a - 2, 1, ink)
        }
        grain(x, y, a, b, w * 0.5)
      })
      boxes('glass', (x, y, a, b) => {
        edge(x - 3, y - 4, a + 6, b + 11, lead, ice, ink, 3)
        edge(x + 2, y + 1, a - 4, b, steel, paper, night)
        edge(x + 6, y + 5, a - 12, b - 10, night, ink, ice, 2)
        grad(x + 10, y + 10, a - 20, b - 20, '#26425a', '#102136')
        for (let j = 0; j < 6; j++)
          L(x + 10 + j * a * 0.13, y + b - 10, x + a * 0.22 + j * a * 0.13, y + 12, '#76dffd12', 2 + rand(7))
        R(x + 8, y + b * 0.49, a - 16, 2, p.read ? mint : '#ff5046')
        R(x + 8, y + b * 0.49 + 1, a - 16, 1, p.read ? white : '#ffcab1')
        for (let j = 0; j < 3; j++)
          glow(x + ((j + 1) * a) / 4, y + b * 0.49, a * 0.31, p.read ? '#63ffcf' : '#ff3339', 0.6)
        for (const xx of [x + 3, x + a - 5]) for (const yy of [y + 3, y + b - 5]) R(xx, yy, 2, 2, ice)
      })
      boxes('bag', (x, y, a, b, el) => bag(x, y, a, b, !!Number(el.dataset.i)))
      boxes('pos', (x, y, a, b) => {
        edge(x - 6, y - 7, a + 12, b + 18, lead, ice, ink, 2)
        edge(x - 4, y - 5, a + 8, b + 10, night, steel, ink, 2)
        edge(x - 2, y - 3, a + 4, b + 6, '#0e282b', ink, steel)
        R(x + 1, y + b + 7, 13, 2, mint)
        R(x + a - 15, y + b + 7, 8, 2, honey)
        glow(x + 8, y + b + 8, 12, mint)
      })
    }
    function receipt() {
      counter(h * 0.41)
      boxes('ready', (x, y, a, b, el) => bag(x, y, a, b, !!Number(el.dataset.i)))
      if (!p.bags[0].length) basket(w * 0.04, h * 0.53, w * 0.24, h * 0.3, p.handle === 'wheel')
      if (!p.bags[1].length) basket(w * 0.72, h * 0.53, w * 0.24, h * 0.3, p.handle === 'wheel')
    }
    ;({
      door,
      floor,
      rack,
      queue,
      till,
      receipt,
      inspect: () => counter(h * 0.34),
      basket: unpacked,
    })[mode]()
    for (const el of root.querySelectorAll<HTMLCanvasElement>('.rt-actor > canvas')) actor(el)
    for (const el of root.querySelectorAll<HTMLCanvasElement>('.rt-grip')) grip(el)
    const vignette = g.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.26,
      w / 2,
      h / 2,
      Math.hypot(w / 2, h / 2)
    )
    vignette.addColorStop(0, '#0c133000')
    vignette.addColorStop(1, '#100c2c73')
    R(0, 0, w, h, vignette)
  }
  function tool(canvas: HTMLCanvasElement, id: string) {
    const g = context2d(canvas)
    const R = (x: number, y: number, a: number, b: number, c: string) => {
      g.fillStyle = c
      g.fillRect(x, y, a, b)
    }
    const box = (x: number, y: number, a: number, b: number, c: string, hi = paper) => {
      R(x - 1, y - 1, a + 2, b + 2, ink)
      R(x, y, a, b, c)
      R(x + 1, y, a - 2, 1, hi)
      R(x, y + b - 2, a, 2, '#24173962')
      R(x + a - 3, y + 1, 3, b - 2, '#36203949')
    }
    const orb = (x: number, y: number, r: number, c: string) => {
      for (let i = -r; i <= r; i++) {
        const a = Math.round(Math.sqrt((r + 0.4) ** 2 - i * i))
        R(x - a, y + i, a * 2 + 1, 1, c)
      }
    }
    const flap = (x: number, y: number, c: string) => {
      box(x, y, 4, 5, steel)
      R(x + 1, y, 2, 3, c)
      R(x + 1, y + 4, 2, 1, ice)
    }
    if (id === 'tool') {
      box(11, 6, 14, 6, steel)
      R(13, 8, 10, 4, ink)
      box(3, 11, 30, 16, '#bc4227')
      box(2, 10, 32, 5, '#eb5b36')
      for (const x of [7, 25]) flap(x, 14, honey)
      for (const x of [3, 30]) box(x, 22, 3, 5, lead)
      for (let k = 0; k < 7; k++) R(k + 14, 24 - k, 3, 2, ice)
      orb(21, 18, 2, ice)
      R(21, 16, 3, 2, rust)
      R(5, 12, 25, 1, '#ffd089')
    } else if (id === 'coldbag') {
      for (const x of [10, 22]) box(x, 4, 4, 10, lead)
      box(11, 3, 14, 3, steel)
      box(6, 11, 24, 17, jade)
      box(5, 9, 26, 4, '#5bb9cc')
      box(8, 15, 19, 11, '#3a8fb5')
      for (let k = 0; k < 7; k++) {
        R(14 + k, 17 + k, 2, 1, white)
        R(14 + k, 23 - k, 2, 1, white)
      }
      R(12, 20, 12, 1, white)
      R(17, 16, 2, 9, white)
      R(7, 12, 2, 4, honey)
      R(27, 12, 2, 12, '#216081')
    } else if (id === 'drybox') {
      box(4, 11, 28, 16, '#6b98a4')
      box(3, 8, 30, 5, steel)
      box(5, 7, 26, 3, ice)
      R(6, 14, 24, 9, '#afd4ca')
      for (let j = 0; j < 4; j++) R(7 + j * 6, 16, 2, 8, '#6999a3')
      box(10, 15, 16, 8, paper)
      for (let j = 0; j < 4; j++) R(12 + j * 3, 17, 2, 3, by(j + 1))
      for (const x of [3, 29]) flap(x, 11, honey)
      R(6, 24, 24, 1, steel)
    } else if (id === 'meals') {
      for (let j = 0; j < 2; j++) {
        const x = 7 - j * 4,
          y = 6 + j * 9
        box(x, y, 26, 12, steel)
        box(x, y, 26, 9, paper)
        R(x + 17, y + 1, 7, 6, by(2))
        R(x + 20, y + 1, 4, 4, rust)
        R(x + 15, y + 1, 2, 7, wood)
        R(x + 8, y + 3, 4, 3, '#e34226')
        for (let k = 0; k < 4; k++) R(x + 2 + k * 3, y + (k % 2) + 2, 1, 1, ink)
      }
      R(7, 11, 3, 17, copper)
      R(22, 5, 3, 23, copper)
    } else if (id === 'heat') {
      for (let j = 0; j < 3; j++) {
        const x = 2 + j * 8,
          y = 5 + j * 3
        box(x, y, 15, 17, '#e75931')
        R(x, y + 2, 15, 1, wine)
        R(x, y + 14, 15, 1, wine)
        R(x + 2, y + 4, 11, 9, paper)
        for (let k = 0; k < 3; k++) {
          R(x + 3 + k * 3, y + 7, 2, 4, copper)
          R(x + 4 + k * 3, y + 5, 2, 3, rust)
        }
      }
    } else if (id === 'curtain') {
      for (let j = 0; j < 2; j++) {
        const x = 4 + j * 16
        box(x, 6, 12, 22, '#3a6392')
        for (let k = 0; k < 3; k++) {
          R(x + 1 + k * 4, 7, 2, 19, '#274268')
          R(x + k * 4, 6, 1, 20, '#7795ae')
          R(x + 1 + k * 4, 3, 2, 4, ink)
          R(x + 1 + k * 4, 3, 1, 3, honey)
        }
        R(x, 24, 12, 1, copper)
      }
      box(2, 5, 32, 2, wood)
    } else if (id === 'liner') {
      box(4, 10, 28, 16, '#385376')
      for (let j = 0; j < 6; j++) R(4 + j * 4, 23 - j, 5, 1, j % 2 ? jade : ice)
      box(5, 8, 24, 8, '#447ea0')
      orb(28, 12, 5, ink)
      orb(28, 12, 4, ice)
      orb(28, 12, 3, lead)
      orb(28, 12, 1, ink)
      R(8, 10, 17, 2, ice)
      for (const x of [6, 28]) R(x, 23, 2, 2, steel)
      R(18, 9, 3, 17, '#e39b61')
    } else if (id === 'cloth') {
      for (let j = 0; j < 2; j++) {
        const x = 4 + j * 3,
          y = 16 - j * 8
        box(x, y, 25, 10, j ? '#64bdaa' : jade)
        for (let m = 0; m < 25; m++)
          R(x + 1 + ((m * 5 + Math.floor(m / 5)) % 22), y + 2 + (m % 5), 2, 1, m % 3 ? mint : '#31878d')
        R(x + 1, y + 8, 23, 1, paper)
        for (let k = 0; k < 4; k++) R(x + 22, y + 1 + k * 2, 3, 1, paper)
      }
    } else if (id === 'pouch') {
      box(8, 9, 20, 19, '#a1c2b2')
      for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) R(9 + i * 3 + (j % 2), 12 + j * 2, 1, 1, jade)
      box(6, 7, 24, 6, jade)
      box(12, 3, 12, 7, steel)
      R(14, 4, 8, 4, ink)
      box(14, 8, 8, 5, rust)
      R(15, 9, 6, 2, honey)
    } else if (id === 'mesh') {
      box(6, 6, 24, 22, steel)
      for (let j = 0; j < 9; j++)
        for (let k = 0; k < 6; k++) {
          R(7 + k * 4 + (j % 2), 8 + j * 2, 2, 1, ink)
          R(7 + k * 4 + (j % 2), 9 + j * 2, 2, 1, ice)
        }
      for (let j = 0; j < 3; j++) box(4, 17 + j * 4, 27, 3, jade)
      R(19, 17, 3, 12, rust)
    } else if (id === 'gloves') {
      for (let k = 0; k < 2; k++) {
        const x = 5 + 14 * k
        box(x, 12, 11, 12, '#df9958')
        for (let j = 0; j < 4; j++) box(x + j * 3, 6 + Math.abs(2 - j), 2, 8, honey)
        box(x, 24, 11, 4, rust)
        box(x + (k ? 10 : -3), 14, 4, 7, honey)
        R(x + 2, 17, 6, 4, copper)
        R(x + 3, 18, 4, 1, honey)
      }
    } else if (services.W.shop[id]?.[2] === 'coat') {
      const c =
        { jacket: '#518b94', quilted: '#838b4b', wool: '#44608b', down: '#e3573c', shell: '#eaa139' }[id] ?? steel
      const hoodie = id === 'shell'
      const long = ['quilted', 'wool'].includes(id)
      const ht = long ? 22 : 19
      if (hoodie) {
        orb(18, 9, 8, ink)
        orb(18, 9, 7, honey)
        orb(18, 10, 5, wood)
      }
      box(9, 7, 18, ht, c)
      for (const i of [0, 1]) {
        const x = 4 + 22 * i
        box(x, 9, 6, 16, c)
        R(x + 1, 23, 4, 3, lead)
        R(x + 1, 11, 2, 7, '#fffcb650')
        R(10 + i * 14, 10, 2, ht - 4, '#1b29453f')
        if (id === 'shell') R(x, 18, 6, 3, ice)
      }
      if (id === 'down')
        for (let k = 0; k < 4; k++) {
          R(4, 11 + k * 4, 28, 1, wine)
          R(4, 12 + k * 4, 28, 1, '#ff9a69')
        }
      if (!hoodie) box(13, 4, 10, 5, id === 'jacket' ? paper : lead)
      for (let j = 0; j < 6; j++) {
        R(12 + j, 7 + j, 2, 1, long ? steel : ice)
        R(22 - j, 7 + j, 2, 1, long ? lead : paper)
      }
      R(17, 12, 2, ht - 5, long ? ink : paper)
      R(11, 19, 4, 3, night)
      R(21, 19, 4, 3, night)
      if (long)
        for (let j = 0; j < 4; j++) {
          R(14, 13 + j * 4, 2, 2, honey)
          R(20, 13 + j * 4, 2, 2, honey)
        }
      if (id === 'jacket') R(9, 23, 18, 2, paper)
      if (hoodie) R(20, 11, 1, 5, ink)
    } else if (id === 'bag' || id === 'duvet') {
      const c = id === 'bag' ? jade : '#d56943'
      orb(18, 9, 8, ink)
      orb(18, 9, 7, c)
      box(10, 10, 16, 18, c)
      orb(18, 8, 5, ink)
      orb(18, 8, 4, paper)
      for (let j = 0; j < 5; j++) R(10, 13 + j * 3, 16, 1, id === 'duvet' ? wine : '#12727c')
      R(id === 'bag' ? 13 : 22, 12, 2, 15, paper)
      R(11, 24, 14, 2, steel)
    } else if (id === 'flat') {
      for (const x of [3, 30]) {
        box(x, 12, 3, 16, steel)
        box(x, 25, 3, 3, ink)
      }
      box(3, 16, 30, 5, lead)
      box(4, 12, 28, 5, paper)
      box(5, 8, 9, 6, ice)
      box(16, 10, 15, 9, by(5))
      R(18, 11, 2, 8, paper)
      R(21, 11, 1, 8, paper)
      for (const x of [6, 28]) R(x, 19, 2, 2, honey)
    } else if (id === 'mat' || id === 'felt') {
      const c = id === 'mat' ? by(4) : '#a58e77'
      box(3, 18, 30, 9, ice)
      box(4, 11, 28, 8, c)
      box(7, 6, 23, 6, c)
      if (id === 'mat') {
        for (let x = 7; x < 30; x += 6) R(x, 12, 2, 6, paper)
        R(5, 15, 26, 1, paper)
        R(12, 6, 3, 7, ice)
      } else {
        for (let x = 5; x < 30; x += 3) R(x, 16, 1, 6, wood)
        R(6, 12, 25, 2, wood)
        R(16, 6, 4, 22, lead)
      }
      R(4, 23, 27, 1, steel)
    }
  }
  return { paint, tool }
}

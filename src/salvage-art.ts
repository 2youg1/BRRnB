import { CampPixel, type Pixels } from './camp-pixel.ts'
import { minute } from './calendar.ts'
import type { State, Display, SalvageShift } from './resale-state'
import type { createResale } from './resale'
type Frame = {
  keeper: { x: number; y: number; k: number; east: boolean }
  desk: number
  narrow: boolean
  prev?: Display
  v?: SalvageShift
  racks: ReturnType<ReturnType<typeof createResale>['offers']>
  offer: number
  chunk: number
  hit(id: string, go: string, title: string, b: [number, number, number, number], to?: string): void
  text(x: number, y: number, b: number, d: number, value: string | number, c?: string, k?: number): void
}
export function createSalvageArt(services: { W: { weather(s: State): { precip: number } } }) {
  const ink = '#15182a',
    black = '#0b1222',
    hair = '#382438',
    red = '#a23731',
    rust = '#70323a',
    fire = '#e46938',
    rose = '#faad77',
    gold = '#e0a44c',
    light = '#ffe4a3',
    ivory = '#fff2c9',
    paper = '#edce93',
    brass = '#9a5839',
    wood = '#774435',
    steel = '#53647a',
    ice = '#9fbbcc',
    blue = '#2b4258',
    green = '#11625d',
    mint = '#52b6a0',
    teal = '#063746',
    skin = '#f6ae74',
    blush = '#d46d51'
  const { min, max, round, cos, sin, PI } = Math
  const shadow = (p: Pixels, x: number, y: number, w: number, h = 5) => {
    p.ellipse(x, y, w, h, '#220d215c')
    p.ellipse(x, y, w * 0.78, h * 0.65, '#100d2092')
  }
  function panel(
    p: Pixels,
    x: number,
    y: number,
    w: number,
    h: number,
    c: string,
    lit: string,
    dark: string,
    rim = 1
  ) {
    p.rect(x - rim, y - rim, w + rim * 2, h + rim * 2, ink)
    p.rect(x, y, w, h, dark)
    p.rect(x, y, w - 2, h - 2, c)
    p.rect(x, y, w - 1, 1, lit)
    p.rect(x, y, 1, h - 2, lit)
    p.patch(x + 2, y + 1, w - 5, h - 3, ['#ffffff1e', '#170c2935'], (w * h) / 60, 4)
  }
  function stud(p: Pixels, x: number, y: number) {
    p.ellipse(x, y, 2, 2, ink)
    p.rect(x - 1, y - 1, 3, 3, brass)
    p.rect(x - 1, y - 1, 3, 1, light)
    p.dot(x, y, ink)
  }
  function rod(p: Pixels, x: number, y: number, w: number, h: number, vertical = false, copper = false) {
    const colors = copper
      ? [hair, brass, gold, light, gold, brass, rust, hair]
      : [ink, steel, ice, ivory, ice, steel, blue, ink]
    for (let i = 0; i < colors.length; i++) {
      const a = round((i * (vertical ? w : h)) / 8)
      p.rect(
        x + (vertical ? a : 0),
        y + (vertical ? 0 : a),
        vertical ? w - a : w,
        vertical ? h : h - a,
        colors[i]
      )
    }
  }
  function felt(p: Pixels, x: number, y: number, w: number, h: number) {
    panel(p, x, y, w, h, '#236363', '#7aa18f', '#0c2938')
    p.fade(x + 2, y + 1, w - 5, h - 4, '#0c1f396a', '#0e273800')
    p.patch(x + 1, y + 1, w - 4, h - 4, ['#91e8cc27', '#122a3c4a', '#79aaa91f'], (w * h) / 10)
    for (const a of [x + 4, x + w - 6]) p.line(a, y + 4, a, y + h - 5, '#cab076', 1, 3)
    for (const b of [y + 4, y + h - 6]) p.line(x + 4, b, x + w - 6, b, '#cab076', 1, 3)
  }
  function sheet(p: Pixels, x: number, y: number, w: number, h: number, style = 'tag') {
    const dark = style === 'black'
    const base = dark ? '#173332' : style === 'blue' ? '#b0d3c8' : style === 'red' ? '#f0b182' : paper
    p.rect(x + 3, y + 4, w + 2, h + 1, '#15102286')
    panel(p, x, y, w, h, base, dark ? '#377371' : ivory, dark ? '#101f24' : '#97623e')
    p.patch(x + 1, y + 1, w - 3, h - 3, [dark ? '#a1bea818' : '#7e43251a', '#ffffff22'], (w * h) / 20, 3)
    if (dark) {
      for (const a of [x - 3, x + w]) panel(p, a, y - 2, 3, h + 4, wood, gold, hair)
      for (const b of [y - 3, y + h]) panel(p, x - 3, b, w + 6, 3, wood, gold, hair)
      return
    }
    for (let i = 4; i < w - 3; i += 6) p.dot(x + i, y + h - 3, '#98644199')
    if (style === 'tag') {
      p.ellipse(x + 6, y + 5, 2, 2, brass)
      p.dot(x + 6, y + 5, ink)
      p.line(x + 6, y + 4, x + 2, y - 8, light)
    }
  }
  function clock(p: Pixels, x: number, y: number, r: number, s: State) {
    const { ellipse, line } = p
    for (const [a, c] of [
      [0, ink],
      [2, brass],
      [4, gold],
      [5, hair],
      [7, paper],
    ] as const)
      ellipse(x, y, r - a, r - a, c)
    for (let i = 0; i < 12; i++) {
      const a = (PI * i) / 6
      line(
        x + sin(a) * (r - 8),
        y - cos(a) * (r - 8),
        x + sin(a) * (r - 11),
        y - cos(a) * (r - 11),
        hair,
        i % 3 ? 1 : 2
      )
    }
    for (const [l, d, c] of [
      [r - 13, 60, hair],
      [r * 0.34, 720, red],
    ] as const) {
      const a = (PI * 2 * (minute(s) % d)) / d
      line(x, y, x + l * sin(a), y - l * cos(a), c, 2)
    }
    stud(p, x, y)
  }
  function lamp(p: Pixels, x: number, y: number) {
    const { rect, shape, path, ellipse, halo } = p
    rod(p, x - 2, 0, 4, y, true)
    panel(p, x - 6, y - 8, 12, 9, green, mint, teal)
    shape([x - 7, y - 3, x + 7, y - 3, x + 19, y + 8, x + 19, y + 12, x - 19, y + 12, x - 19, y + 7], ink)
    shape([x - 6, y - 2, x + 6, y - 2, x + 17, y + 9, x - 17, y + 9], green)
    shape([x - 5, y - 2, x - 1, y - 2, x - 7, y + 8, x - 15, y + 8], mint)
    path([x + 2, y, x + 6, y + 7], '#4a9181', 2)
    rect(x - 19, y + 9, 38, 2, gold)
    ellipse(x, y + 12, 17, 3, light)
    halo(x, y + 16, 68, '#ffac4c80')
    halo(x, y + 17, 27, '#ffdf8394')
    ellipse(x, y + 13, 10, 2, '#ffffdf')
    p.fade(x - 17, y + 15, 34, 40, '#ffdc6331', '#ffb44700')
  }
  function radio(p: Pixels, x: number, y: number, k: number) {
    p.placed(x, y, k, () => {
      const { rect, ellipse, line } = p
      line(4, -24, 29, -49, ice)
      line(5, -24, 30, -49, ink)
      panel(p, 0, -28, 54, 28, rust, rose, hair, 2)
      panel(p, 3, -25, 48, 21, wood, gold, hair)
      ellipse(16, -14, 10, 10, ink)
      ellipse(16, -14, 8, 8, brass)
      for (let i = -7; i <= 7; i += 2) {
        const dx = Math.sqrt(65 - i * i)
        rect(16 - dx, -14 + i, dx * 2, 1, hair)
      }
      panel(p, 28, -23, 21, 8, teal, mint, ink)
      for (let i = 31; i < 49; i += 3) rect(i, -22, 1, 3, light)
      rect(38, -22, 1, 6, fire)
      for (const a of [33, 44]) {
        ellipse(a, -9, 4, 4, ink)
        ellipse(a, -10, 3, 3, gold)
        line(a, -10, a + 1, -12, ivory)
      }
      for (const a of [4, 43]) rect(a, -2, 8, 3, ink)
    })
  }
  function kettle(p: Pixels, x: number, y: number, k: number) {
    p.placed(x, y, k, () => {
      const { rect, path, shape, ellipse } = p
      path([-13, -17, -12, -28, -7, -35, 6, -35, 12, -30, 13, -18], ink, 3)
      rect(-7, -36, 13, 3, wood)
      rect(-6, -36, 9, 1, gold)
      path([-12, -9, -21, -12, -25, -21, -30, -21], ink, 8)
      path([-12, -9, -21, -12, -25, -21, -30, -21], steel, 5)
      path([-14, -10, -21, -14, -26, -23], ice, 2)
      shape([-14, -18, 13, -18, 18, -9, 17, -3, 13, 0, -13, 0, -17, -4, -17, -11], ink)
      shape([-12, -17, 12, -17, 16, -9, 15, -4, 12, -2, -12, -2, -15, -4, -15, -10], steel)
      rect(-13, -14, 6, 11, ice)
      rect(-11, -14, 2, 8, ivory)
      rect(-3, -15, 4, 11, blue)
      rect(-15, -8, 30, 3, '#d59b59a8')
      ellipse(0, -18, 15, 3, ink)
      ellipse(0, -19, 13, 2, ice)
      rect(-3, -23, 6, 4, ink)
      rect(-2, -23, 3, 1, gold)
    })
  }
  function shelf(p: Pixels, x: number, y: number, w: number, h: number, g: Frame) {
    const { rect, line, rand, pick, ellipse } = p
    rect(x - 4, y - 4, w + 8, h + 5, black)
    const colors = [rust, wood, steel, green, red, brass, '#625344', '#534159']
    for (let j = 0; j < 3; j++) {
      const sy = y + (h * (j + 1)) / 3
      const row = h / 3
      p.fade(x, sy - row, w, row, '#130f20', '#493445')
      for (let xx = x + 5; xx < x + w; xx += 13) {
        rect(xx, sy - row, 1, row, '#0f102888')
        rect(xx + 1, sy - row, 1, row, '#e29c6b18')
      }
      let start = x + 4
      if (j === 0) {
        const k = min(0.98, (row - 3) / 38, w / 82)
        radio(p, start + 3, sy - 3, k)
        start += 59 * k
      }
      const racks = g.racks
      const cols = g.narrow ? 1 : 2
      const per = cols * 2
      if (!j && g.prev && w > 88) {
        const y = sy - min(20, row * 0.42)
        const size = min(50, row * 1.08)
        product(p, g.prev.id, start + 23, y, size, 0, g.prev.condition < 60 ? 2 : 0)
        if (!g.v) g.hit('previous', '@previous', '上回留下的旧物', [start, y - size * 0.36, 46, size * 0.72])
        start += 51
      }
      if (j && racks.length) {
        const b = w / cols
        for (let i = 0; i < cols; i++) {
          const offset = (j - 1) * cols + i
          if (offset >= racks.length) break
          const idx = (g.chunk * per + offset) % racks.length
          const q = racks[idx]
          const a = x + b * (i + 0.5)
          const width = min(b * 0.89, row * 1.11)
          shadow(p, a, sy - 5, width * 0.4, 3)
          if (g.offer === idx) p.halo(a, sy - row * 0.38, width * 0.74, '#fbb14b6d')
          if (!q.gone) product(p, q.id, a, sy - row * 0.45, width, 0, q.checked && q.condition < 61 ? 2 : 0)
          else {
            line(a, sy - row * 0.7, a, sy - 7, hair, 2)
            p.path([a, sy - 10, a + 4, sy - 8, a + 6, sy - 14], steel, 2)
          }
          const cardW = min(b * 0.62, 38)
          const flip = i === 0 ? -1 : 1
          const tagX = a + flip * (b - cardW) * 0.335
          line(tagX - 6, sy - row * 0.4, tagX + 2, sy - 12, gold)
          panel(p, tagX - cardW * 0.5, sy - 16, cardW, 13, g.offer === idx ? gold : paper, light, brass)
          g.text(
            tagX,
            sy - 9,
            cardW - 2,
            12,
            q.gone ? '已售' : '¥' + q.asking,
            g.offer === idx ? ink : rust,
            0.93
          )
          g.hit(
            'lot' + offset,
            '@lot:' + idx,
            q.name + ' · ¥' + q.asking,
            [x + i * b, sy - row + 2, b, row - 3],
            'weigh'
          )
        }
        start = x + w
      } else if (j === 1) {
        const k = min(1.25, (row - 4) / 36, w / 59)
        if (g.prev && w <= 88)
          product(p, g.prev.id, start + 24 * k, sy - 3 - 17 * k, 48 * k, 0, g.prev.condition < 60 ? 2 : 0)
        else kettle(p, start + 29 * k, sy - 3, k)
        start += 49 * k
      }
      for (let a = start; a < x + w - 12;) {
        const k = min(rand(10) + 5, x + w - 6 - a)
        const b = rand(max(3, round(row * 0.54))) + row * 0.32
        if (j === 2 && k > 8) {
          const bx = sy - b
          panel(p, a, bx, k, b - 1, pick(colors), rose, hair)
          rod(p, a - 1, bx - 3, k + 2, 5)
          rect(a + 1, bx + 6, k - 3, b * 0.33, paper)
          line(a + 3, bx + 8, a + k - 4, bx + 8, rust)
          rect(a + 1, bx + 3, 1, b - 7, '#fffccb85')
        } else if (k > 10 && j === 1) {
          const x0 = a + k / 2
          for (const [r, c] of [
            [7, ink],
            [6, steel],
            [5, blue],
            [4, ink],
            [2, ice],
          ] as const)
            ellipse(x0, sy - 10, r, r, c)
        } else {
          panel(p, a, sy - b, k, b, pick(colors), brass, hair)
          for (const by of [sy - b + 3, sy - 8, sy - 6]) rect(a + 1, by, k - 3, 1, pick([paper, gold, hair]))
          rect(a + 2, sy - b + 6, k - 5, max(3, b * 0.21), pick([gold, paper, ice]))
        }
        a += k + 1
      }
      rect(x, sy - 4, w, 4, '#100f256b')
      panel(p, x - 2, sy - 2, w + 4, 5, wood, rose, ink)
    }
    for (const a of [x - 4, x + w - 3]) {
      panel(p, a, y - 3, 6, h + 7, blue, steel, ink)
      for (let b = y; b < y + h; b += 12) rect(a + 2, b, 1, 3, black)
    }
    panel(p, x - 7, y - 6, w + 14, 6, wood, rose, ink)
  }
  function table(p: Pixels, y: number) {
    const { w, h, rect, line, fade, patch, rand, pick } = p
    const span = min(43, max(26, (h - y) / 6))
    for (let j = y; j < h; j += span) {
      fade(0, j, w, span, pick(['#a85f3a', '#ac683e', '#9e5836']), '#623138')
      for (let i = 0; i < w / 3; i++) {
        const x = rand(w),
          v = j + rand(round(span) - 2)
        line(x, v, x + rand(40), v, pick(['#27122937', '#ea9b5040', '#ebc89829', '#47212f1c']))
      }
      patch(0, j, w, span, ['#f8bf7890', '#42213858', '#5d282c4c', '#f2a56727'], w * 0.98, 4)
      rect(0, j, w, 1, '#28192a')
      rect(0, j + 1, w, 1, '#f9ae6899')
      for (const x of [7, w - 7]) stud(p, x, j + 5)
      for (let i = 0; i < 4; i++) {
        const x = rand(w),
          a = j + round(span * 0.65)
        p.ellipse(x, a, 8, 2, '#5726365c')
        line(x - 12, a, x + 11, a - 1, '#2f162755')
        line(x - 4, a + 2, x + 7, a + 1, '#db8d506a')
      }
    }
    fade(0, y, w, h - y, '#ffa4581c', '#160f2b9b')
    rod(p, 0, y - 3, w, 5, false, true)
    rect(0, y + 2, w, 3, '#27172a87')
    p.halo(w * 0.44, y + 65, max(70, w * 0.32), '#ffc06645')
    for (let x = 1; x < w; x += 5) {
      const thick = x % 50 === 1 ? 8 : x % 10 === 1 ? 5 : 3
      rect(x, h - 8, 1, thick, '#ffcb755e')
    }
    rod(p, 0, h - 3, w, 4, false, true)
  }
  function store(p: Pixels, s: State, g: Frame) {
    const { w, rect, line, fade, shape, halo, rand, patch, ellipse, path } = p
    const { desk: y, narrow, keeper } = g
    const east = s.loc === 4
    const lightOn = minute(s) >= 405 && minute(s) < 1000
    const snow = services.W.weather(s).precip > 0
    rect(0, 0, w, y + 4, lightOn ? '#7d98b0' : '#233353')
    const width = max(y * 2.15, w * 0.8)
    if (CampPixel.image(s.loc).naturalWidth)
      CampPixel.district(p, s, (w - width) * 0.5, 0, width, y * 0.92, lightOn)
    else
      for (let i = 0; i < 12; i++) {
        const x = w * (0.15 + i * 0.06),
          h = y * (0.52 + sin(i * 11) * 0.15)
        rect(x, y - h, w * 0.06, h, '#324765')
        rect(x, y - h, w * 0.06, 3, ice)
        for (let l = 0; l < 3; l++)
          for (let j = 0; j < 4; j++)
            rect(
              x + l * w * 0.018 + 3,
              y - h + 8 + j * h * 0.17,
              w * 0.01,
              h * 0.09,
              (i + l * j) % 7 ? '#48607e' : '#f8c686'
            )
      }
    fade(0, 0, w, y * 0.95, lightOn ? '#c4d3df4c' : '#0918333a', snow ? '#dfe9ff99' : '#95bae844')
    fade(0, y * 0.875, w, y * 0.14, '#afc5d9', '#4f688d')
    patch(0, y * 0.88, w, y * 0.11, ['#eff4fb9a', '#83a5d477', '#cadcf6b5'], w, 9)
    const shelfW = round(w * (narrow ? 0.2 : 0.216))
    const right = w - shelfW
    for (const x of [0, right]) {
      rect(x, 0, shelfW, y, '#282338')
      for (let j = 0; j < y; j += 11)
        for (let i = x - (j % 2) * 13; i < x + shelfW; i += 29) {
          const c = p.pick(
            east ? ['#5d383a', '#72423c', '#72413b', '#56313d'] : ['#8c4232', '#61323a', '#753834', '#844338']
          )
          const h = min(28, x + shelfW - i)
          if (h < 1) continue
          rect(i, j, h, 10, c)
          rect(i, j, h, 1, '#fcb27e4c')
          patch(i, j, h, 9, ['#e591573b', '#140d2638'], 6, 3)
        }
      fade(x, 0, shelfW, y, '#070e26bd', '#0e112745')
    }
    const postRight = narrow ? right - 10 : right - 16
    for (const x of [shelfW, postRight]) {
      rod(p, x, 0, 8, y, true)
      panel(p, x - 3, 0, 14, 25, rust, brass, hair)
      for (let b = 28; b < y; b += 20) {
        rect(x, b, 7, 4, ink)
        rect(x + 1, b + 1, 5, 1, brass)
      }
    }
    for (let a = shelfW; a < postRight; a += 10) {
      const sy = y * 0.85
      rect(a, sy, 2, y * 0.13, blue)
      rect(a, sy, 1, y * 0.13, ice)
      rect(a, sy - 1, 4, 2, ivory)
    }
    rod(p, shelfW, y * 0.84, postRight - shelfW, 4)
    p.fade(shelfW, y * 0.85, postRight - shelfW, y * 0.12, '#7a97bf19', '#d9dcef52')
    for (let x = shelfW; x < postRight; x += 3) {
      const a = rand(4) + 1
      rect(x, y * 0.844 - a, 3, a, '#d4e5f8')
      rect(x, y * 0.844 - a, 3, 1, '#f7ffff')
    }
    if (!narrow || y > 183) shelf(p, 3, max(30, y * 0.21), shelfW - 10, y - max(30, y * 0.21) - 5, g)
    else {
      radio(p, 3, y - 3, min(1.3, shelfW / 56))
      clock(p, shelfW * 0.47, 68, 19, s)
    }
    if (!narrow) {
      clock(p, right + shelfW * 0.74, y * 0.385, max(17, min(28, y * 0.14)), s)
      const bx = right + shelfW * 0.42
      panel(p, right + 4, y * 0.22, shelfW * 0.56, y * 0.59, '#2c3241', steel, hair)
      for (let i = right + 8; i < bx + 16; i += 6)
        for (let j = y * 0.25; j < y * 0.78; j += 6) p.dot(i, j, '#070e20')
      for (const [i, id] of ['wrench', 'pliers'].entries()) {
        const xx = right + shelfW * (0.16 + i * 0.25)
        stud(p, xx, y * 0.3)
        line(xx, y * 0.305, xx, y * 0.41, gold)
        p.ctx.save()
        p.ctx.translate(round(xx), round(y * 0.5))
        p.ctx.rotate(-PI / 2)
        product(p, id, 0, 0, min(y * 0.44, shelfW * 0.57))
        p.ctx.restore()
      }
      for (let i = 0; i < 3; i++) {
        const a = right + shelfW * (0.64 + i * 0.1)
        const h = rand(12) + 20
        panel(p, a, y - h, 12, h, i ? green : red, gold, hair)
        rod(p, a, y - h - 2, 12, 4)
        rect(a + 1, y - h + 6, 9, 10, paper)
        rect(a + 2, y - h + 9, 7, 2, red)
      }
    } else clock(p, w - shelfW * 0.43, max(78, y * 0.48), min(23, shelfW * 0.32), s)
    const canopy = max(17, min(32, y * 0.15))
    const widthStripe = round(w / (narrow ? 13 : 25))
    for (let i = -1; i < w / widthStripe; i++) {
      const a = i * widthStripe
      const c = i % 2 ? (east ? red : green) : east ? '#db965c' : '#dca855'
      const d = i % 2 ? (east ? rust : teal) : brass
      rect(a, 0, widthStripe, canopy + 3, d)
      ellipse(a + widthStripe / 2, canopy + 1, widthStripe / 2, 7, ink)
      ellipse(a + widthStripe / 2, canopy, widthStripe / 2 - 1, 6, c)
      rect(a, 0, widthStripe - 1, canopy + 1, c)
      rect(a + 2, 0, 1, canopy, '#ffbf7699')
      rect(a + widthStripe - 4, 0, 2, canopy + 1, '#40182c4c')
      rect(a, canopy - 3, widthStripe, 1, light)
      patch(a, 0, widthStripe, canopy, ['#130d234a', '#f6aa6621'], 38)
      if (rand(4) === 0) shape([a + 3, canopy + 2, a + 8, canopy + 4, a + 5, canopy + rand(14) + 9], '#e3f3ffcf')
    }
    fade(0, 0, w, canopy + 2, '#160c21cb', '#24101410')
    const chain = Array.from({ length: 30 }, (_, i) => [
      (w * i) / 29,
      canopy + 6 + 8 * Math.abs(sin((i / 29) * PI * 3)),
    ]).flat()
    path(chain, ink, 2)
    for (let i = 1; i < 29; i += 2) {
      const x = chain[i * 2],
        b = chain[i * 2 + 1]
      rect(x - 1, b, 3, 4, brass)
      halo(x, b + 6, 11, '#ffbf4966')
      rect(x - 1, b + 3, 3, 4, light)
      p.dot(x, b + 5, ivory)
    }
    for (const x of narrow ? [w * 0.29] : [w * 0.268, w * 0.742]) lamp(p, x, canopy + 18)
    if (!narrow) {
      halo(shelfW * 0.55, y * 0.51, 110, '#ed90352f')
      halo(w - shelfW * 0.5, y * 0.58, 126, '#ffa45031')
    }
    table(p, y)
    shadow(p, keeper.x, y + 5, keeper.k * 54, 5)
  }
  function owner(p: Pixels, g: Frame, t: number, feel: string, eyes: number, talk: boolean) {
    const { x, y, k, east } = g.keeper
    const { shape, ellipse, rect, line, path, patch } = p
    const cap = east ? '#b74b28' : '#336e68',
      capLit = east ? '#ed8541' : '#67ac90',
      capDark = east ? rust : teal
    const coat = east ? '#27485d' : '#713044',
      seam = east ? '#47728a' : '#b6554e',
      scarf = east ? '#14837d' : '#c66232'
    const wool = east ? '#60b99a' : '#ed9950'
    const grey = east ? '#886158' : '#735044'
    const grin = feel === 'happy'
    const sour = feel === 'sour'
    const nod = round((grin ? 2 : 1) * sin(t / 524))
    const blink = t > 0 && t % 3680 < 122
    p.placed(x, y, k, () => {
      shape([-56, 2, -52, -18, -43, -31, -20, -42, 13, -44, 44, -33, 51, -22, 56, 3], ink)
      shape([-53, 0, -49, -17, -40, -29, -20, -38, 14, -41, 41, -31, 48, -21, 53, 1], coat)
      for (const side of [-1, 1]) {
        const x0 = side * 36
        path([x0 + side * 14, -13, x0 + side * 11, -21, x0 + side * 4, -28, x0 - side * 2, -30], seam, 3)
        path([x0 + side * 4, -21, x0 - side * 5, -19, x0 - side * 10, -5], ink, 2)
        line(x0 - side * 7, -27, x0 - side * 14, -1, seam, 3)
        shape([side * 24, -19, side * 20, -24, side * 13, -25, 0, -24, 0, -1, side * 24, -1], wood)
      }
      rect(-20, -16, 40, 16, '#996044')
      rect(-18, -14, 36, 1, gold)
      for (let j = -14; j < 16; j += 4) rect(j, -2, 2, 1, rose)
      rect(-1, -10, 17, 7, paper)
      rect(2, -8, 3, 3, red)
      rect(7, -8, 6, 1, brass)
      rect(7, -6, 5, 1, brass)
      p.placed(0, nod + (sour ? -2 : 0), 1, () => {
        if (!east) {
          ellipse(25, -78, 15, 17, ink)
          ellipse(25, -78, 12, 14, hair)
          path([22, -89, 29, -90, 33, -87, 36, -80], grey, 2)
          rect(15, -71, 20, 3, gold)
        }
        ellipse(0, -36, 33, 16, ink)
        ellipse(0, -36, 31, 14, scarf)
        path([-29, -32, -16, -25, -5, -23, 16, -26, 29, -33], wool, 2)
        shape([-11, -20, -18, -21, -24, -6, -11, -3, -3, -16], scarf)
        line(-20, -9, -11, -6, wool, 2)
        for (const d of [-1, 1]) {
          ellipse(d * 29, -57, 7, 10, ink)
          ellipse(d * 29, -57, 5, 8, skin)
          ellipse(d * 30, -57, 3, 4, blush)
        }
        ellipse(0, -63, 33, 34, ink)
        ellipse(0, -62, 31, 32, hair)
        ellipse(0, -58, 28, 27, blush)
        ellipse(-1, -59, 26, 26, skin)
        ellipse(-2, -59, 24, 23, '#ffcd8b')
        rect(-24, -67, 48, 4, '#c5684799')
        for (const d of [-1, 1]) {
          const a = d * 26
          path([a, -71, a - d * 6, -69, a - d * 4, -64, a, -61, a + d, -54], hair, 3)
          path([a, -64, a + d, -58, a, -54], grey, 2)
          rect(d * 19 - 4, -49, 9, 4, '#ef8b68')
          rect(d * 18 - 1, -48, 2, 3, '#ffb58a')
          rect(d * 22, -46, 3, 1, '#b85f49')
          const eye = d * 12
          line(eye - 7, -63 + (sour ? -2 * d : 0), eye + 5, -64 + (sour ? 2 * d : 0), hair, 2)
          rect(eye - 9, -61, 19, 13, ink)
          rect(eye - 7, -59, 15, 9, '#ffe3ab')
          rect(eye - 6, -58, 7, 7, '#fff2cf')
          line(eye + 5, -59, eye + 1, -54, ivory, 2)
          if (blink || grin) path([eye - 4, -54, eye - 2, -56, eye + 1, -56, eye + 3, -54], ink, 2)
          else {
            rect(eye + eyes - 2, -58, 4, sour ? 4 : 6, ink)
            p.dot(eye + eyes - 1, -57, ivory)
          }
        }
        rect(-4, -59, 8, 2, ink)
        rect(-3, -53, 7, 6, blush)
        rect(-2, -54, 4, 4, '#ed9961')
        rect(-1, -53, 3, 1, light)
        if (east) {
          shape([-14, -42, -8, -48, 0, -46, 8, -48, 15, -42, 10, -42, 3, -43, 0, -44, -6, -42], hair)
          rect(-9, -45, 4, 1, grey)
          rect(6, -45, 3, 1, grey)
          for (let i = -8; i <= 8; i += 4) rect(i, -35, 1, 2, brass)
        } else {
          ellipse(-24, -48, 2, 3, gold)
          rect(-24, -50, 1, 2, light)
          p.dot(14, -42, hair)
        }
        if (talk && (t % 295 < 145 || !t)) {
          ellipse(0, -40, 4, 3, hair)
          rect(-2, -39, 5, 1, '#fa7357')
        } else
          path(
            [-6, -40 - (grin ? 2 : sour ? -1 : 0), -3, -40, 3, -40, 6, -40 - (grin ? 2 : sour ? -1 : 0)],
            hair,
            2
          )
        p.clip([-36, -107, 35, -107, 35, -67, -36, -67], () => {
          ellipse(0, -80, 32, 24, ink)
          ellipse(0, -80, 30, 22, capDark)
          ellipse(-2, -80, 28, 21, cap)
          ellipse(-7, -87, 20, 13, capLit)
        })
        for (let i = -24; i <= 24; i += 5) line(i, -75, i * 0.63, -96, capDark, 1)
        shape([-35, -79, -30, -84, 27, -84, 35, -81, 35, -68, 28, -65, -29, -65, -35, -69], ink)
        rect(-32, -80, 64, 12, cap)
        rect(-30, -82, 59, 3, capLit)
        for (let i = -30; i < 32; i += 4) rect(i, -78, 2, 9, capDark)
        rect(-31, -71, 60, 2, '#4d152c40')
        panel(p, -11, -83, 22, 14, capDark, gold, ink)
        path([-7, -73, -4, -79, 0, -75, 4, -79, 7, -73], light, 2)
        rect(-7, -72, 15, 1, gold)
        if (east) {
          path([15, -79, 28, -88, 35, -87, 37, -83, 38, -79], ink, 3)
          ellipse(18, -79, 7, 7, ink)
          ellipse(18, -80, 5, 5, gold)
          ellipse(18, -80, 4, 4, blue)
          line(15, -79, 18, -83, ivory)
          line(18, -78, 20, -80, ice)
        } else {
          ellipse(14, -95, 9, 8, ink)
          ellipse(14, -96, 7, 7, paper)
          patch(10, -100, 8, 8, [ivory, gold], 14)
        }
      })
      for (const d of [-1, 1]) {
        const xx = d * 34,
          yy = d === 1 && talk ? -10 : 0
        p.placed(xx, yy, 1, () => {
          ellipse(0, -5, 17, 11, ink)
          ellipse(0, -6, 15, 9, coat)
          rect(-10, -13, 20, 11, seam)
          ellipse(-d * 3, -3, 12, 9, ink)
          ellipse(-d * 3, -3, 10, 7, blush)
          rect(-d * 3 - 9, -7, 18, 8, skin)
          for (let i = -6; i <= 6; i += 5) {
            rect(-d * 3 + i, -7, 3, 2, rose)
            rect(-d * 3 + i + 3, -4, 1, 5, blush)
          }
          rect(-8, 1, 14, 1, '#944642')
        })
      }
    })
  }
  function duck(p: Pixels, x: number, y: number, k: number, t: number, flap: boolean) {
    p.placed(x, y, k, () => {
      const { rect, line, ellipse, path } = p
      const b = flap ? round(3 * sin(t / 65)) : 0
      shadow(p, 0, 0, 19, 3)
      for (const a of [-8, 8]) {
        ellipse(a, -3, 4, 4, ink)
        ellipse(a, -3, 3, 3, red)
        p.dot(a, -4, light)
      }
      line(-4, -17, -8, -32, ink, 3)
      for (const a of [-12, -6]) {
        ellipse(a, -33, 4, 4, ink)
        ellipse(a, -33, 3, 3, gold)
        ellipse(a, -33, 1, 2, hair)
      }
      ellipse(0, -12, 16, 11, ink)
      ellipse(0, -12, 14, 9, gold)
      ellipse(-3, -11, 8, 5, red)
      rect(-12, -12, 17, 2, ivory)
      path([-7, -13, -18, -16 + b, -20, -21 + b], ink, 3)
      path([-6, -14, -18, -17 + b, -19, -21 + b], fire, 2)
      ellipse(10, -23 + b, 10, 10, ink)
      ellipse(10, -23 + b, 8, 8, '#f9c05d')
      rect(11, -25 + b, 3, 4, ink)
      p.dot(11, -25 + b, ivory)
      rect(16, -22 + b, 9, 4, ink)
      rect(16, -22 + b, 8, 2, fire)
      rect(2, -31 + b, 15, 4, green)
      rect(5, -33 + b, 10, 3, mint)
      stud(p, -4, -11)
    })
  }
  const stamps = new Map<string, HTMLCanvasElement>()
  function product(p: Pixels, id: string, x: number, y: number, w: number, back = 0, wear = 0) {
    const key = id + '-' + back + '-' + wear
    let el = stamps.get(key)
    if (!el) {
      el = document.createElement('canvas')
      const b = CampPixel.create(el, 1548, 112, 84)
      b.placed(56, 42, 1, () => drawProduct(b, id, back))
      b.ctx.globalCompositeOperation = 'source-atop'
      b.patch(0, 0, 112, 84, ['#ffe59937', '#14243430'], 195, 3)
      b.patch(0, 0, 112, 84, ['#8a342889', '#f9aa5aab', '#2b162995', '#a45b31bd'], wear * 85, 4, 2)
      if (wear >= 2) b.path([35, 17, 39, 25, 36, 30, 46, 38], hair, 2)
      stamps.set(key, el)
    }
    p.ctx.drawImage(el, round(x - w / 2), round(y - w * 0.375), round(w), round(w * 0.75))
  }
  function drawProduct(p: Pixels, id: string, back: number) {
    const { rect, shape, path, line, ellipse, patch } = p
    const tone = [green, red, blue, brass, '#4d4769', '#3e6487'][Number(id.slice(1)) % 6] || red
    const metal = (x: number, y: number, w: number, h: number) => panel(p, x, y, w, h, steel, ivory, blue, 2)
    const seam = (x: number, y: number, w: number) => line(x, y, x + w, y, light, 1, 3)
    const cable = (points: number[]) => {
      path(points, ink, 7)
      path(points, steel, 4)
      path(points, ice)
    }
    if (id === 'tool') {
      panel(p, -21, -37, 42, 20, hair, steel, black, 2)
      p.ctx.clearRect(-14, -30, 29, 13)
      panel(p, -48, -23, 96, 56, rust, rose, hair, 2)
      panel(p, -46, -23, 92, 17, red, rose, rust)
      rect(-45, -19, 87, 3, fire)
      rod(p, -49, -6, 98, 5)
      panel(p, -42, 2, 84, 26, red, fire, rust)
      for (const a of [-38, 26]) {
        metal(a, -12, 12, 21)
        panel(p, a + 2, -7, 8, 6, gold, light, brass)
        stud(p, a + 6, 5)
        rect(a, 33, 13, 3, ink)
      }
      if (!back) {
        panel(p, -17, 6, 34, 17, hair, brass, ink)
        path([-12, 18, -7, 10, 0, 17, 8, 10, 13, 18], gold, 2)
        rect(-12, 19, 25, 1, light)
      }
      patch(-47, -21, 90, 51, [brass, '#f4ab696d', '#2816245d'], 101, 5)
    } else if (id === 'wrench') {
      rod(p, -35, -8, 71, 16)
      rect(-30, -3, 57, 6, blue)
      for (const d of [-1, 1]) {
        ellipse(d * 34, 0, 18, 18, ink)
        ellipse(d * 34, -1, 16, 15, steel)
        ellipse(d * 35, -3, 14, 12, ice)
        if (d === 1) {
          path([40, -16, 29, -4, 39, 8, 51, -4], ink, 3)
          p.ctx.globalCompositeOperation = 'destination-out'
          shape([39, -16, 29, -4, 39, 8, 53, -5, 52, -18], ink)
          p.ctx.globalCompositeOperation = 'source-over'
        } else {
          ellipse(-34, 0, 9, 9, ink)
          p.ctx.clearRect(-40, -6, 12, 12)
        }
      }
    } else if (id === 'pliers' || id === 'd88') {
      for (const d of [-1, 1]) {
        const pts = [-46, d * 15, -33, d * 13, -18, d * 16, 4, d * 8, 19, -d * 4, 30, -d * 9, 47, -d * 5]
        path(pts, ink, 13)
        path(pts, steel, 9)
        path(pts, ice, 4)
        path(pts.slice(0, 8), red, 10)
        path(pts.slice(0, 8), fire, 4)
        if (id === 'd88') {
          ellipse(35, d * 9, 11, 11, ink)
          ellipse(35, d * 9, 9, 9, steel)
          stud(p, 35, d * 9)
        }
      }
      ellipse(13, 0, 10, 10, ink)
      ellipse(13, 0, 8, 8, ice)
      stud(p, 13, 0)
    } else if (id === 'oil') {
      path([-3, -17, 1, -31, 24, -32, 35, -23], ink, 7)
      path([-3, -17, 1, -31, 24, -32, 35, -23], gold, 4)
      metal(-9, -23, 20, 14)
      panel(p, -22, -14, 44, 44, red, rose, rust, 2)
      panel(p, -18, -8, 36, 27, paper, ivory, brass)
      ellipse(0, 7, 7, 8, hair)
      shape([-7, 5, 0, -6, 7, 5], hair)
      rect(-4, 5, 2, 5, ivory)
      rod(p, -22, 25, 44, 5)
    } else if (id === 'd08' || id === 'd17' || id === 'd83') {
      if (id === 'd17') {
        metal(-24, -37, 48, 17)
        p.ctx.clearRect(-16, -30, 32, 12)
      }
      panel(p, -45, -25, 90, 56, teal, ice, ink, 2)
      panel(p, -42, -23, 84, 48, green, mint, teal)
      if (!back) {
        panel(p, -33, -16, 38, 30, blue, steel, ink)
        for (let n = 0; n < 4; n++) rect(-30 + n * 8, -11, 5, 17, n < 2 ? mint : teal)
        if (id === 'd08') {
          rod(p, 14, -10, 9, 31, true)
          rod(p, 12, -16, 36, 10)
          panel(p, 37, -22, 13, 21, red, rose, rust)
        } else {
          ellipse(21, 2, 12, 12, ink)
          ellipse(21, 2, 9, 9, steel)
          rect(15, -2, 3, 7, ink)
          rect(23, -2, 3, 7, ink)
        }
      }
      for (let i = -37; i < 37; i += 6) rect(i, 18, 3, 5, teal)
      for (const a of [-39, 39]) stud(p, a, -19)
    } else if (id === 'd80') {
      metal(-49, -13, 75, 26)
      rod(p, -49, -13, 73, 26)
      panel(p, -32, -12, 47, 23, green, mint, teal)
      for (let x = -30; x < 14; x += 5) rect(x, -11, 1, 18, teal)
      metal(12, -19, 38, 38)
      rod(p, 15, -18, 34, 36)
      rect(42, -20, 6, 41, hair)
      rect(-3, -16, 11, 5, red)
    } else if (id === 'cord' || id === 'd68' || id === 'd69') {
      if (id === 'd69') {
        cable([-42, 20, 44, 20, 0, -13, -44, 19])
        cable([0, -13, 0, -23, 9, -28, 6, -36, -5, -36, -10, -31])
      } else {
        for (let n = 0; n < 3; n++) {
          ellipse(n * 5 - 9, 1, 29, 22, ink)
          ellipse(n * 5 - 9, 0, 27, 18, steel)
          ellipse(n * 5 - 9, 1, 26, 15, ink)
        }
        p.ctx.clearRect(-24, -10, 41, 22)
        cable([10, -15, 31, -24, 45, -10, 44, 9])
        metal(39, 6, 12, 20)
        rect(42, 26, 5, 7, ice)
        panel(p, -8, 8, 14, 23, red, rose, rust)
      }
    } else if (id === 'd13' || id === 'd32' || id === 'd14' || id === 'lid') {
      const pan = id === 'd14'
      const cx = pan ? -12 : 0
      const w = pan ? 36 : 45
      if (pan) {
        rod(p, 15, -6, 37, 12)
        panel(p, 27, -7, 25, 14, wood, gold, hair)
      }
      if (id === 'd13') for (const a of [-53, 38]) panel(p, a, -19, 15, 14, red, rose, rust)
      if (!pan && id !== 'lid') {
        shape([-45, -13, 45, -13, 35, 21, 27, 30, -29, 30, -39, 20], ink)
        shape([-42, -12, 42, -12, 33, 20, 26, 27, -27, 27, -36, 19], id === 'd13' ? green : ice)
        rect(-33, -8, 15, 28, id === 'd13' ? mint : ivory)
        rect(13, -8, 17, 31, id === 'd13' ? teal : steel)
        if (!back) {
          if (id === 'd13') {
            panel(p, -17, 2, 34, 20, blue, ice, ink)
            ellipse(0, 14, 6, 6, red)
            rect(-1, 9, 2, 4, ivory)
          } else rect(-31, 16, 62, 5, red)
        }
      }
      const cy = pan || id === 'lid' ? 0 : -14
      const h = pan || id === 'lid' ? 30 : 17
      for (const [off, c] of [
        [1, ink],
        [2, steel],
        [4, ivory],
        [6, blue],
        [8, back || id === 'lid' ? steel : pan ? ink : ice],
      ] as const)
        ellipse(cx, cy, w - off, h - off, c)
      if (id === 'lid') {
        ellipse(0, -5, 13, 8, ink)
        rect(-10, -15, 20, 10, hair)
        ellipse(0, -15, 11, 5, red)
      } else if (back || pan) {
        ellipse(cx, cy, w * 0.45, h * 0.53, steel)
        ellipse(cx, cy, w * 0.41, h * 0.45, pan ? blue : ice)
      }
    } else if (id === 'd15') {
      panel(p, -41, -19, 82, 45, green, mint, teal, 2)
      for (const [i, c] of [
        [27, ink],
        [24, steel],
        [20, hair],
        [17, brass],
        [12, ink],
      ] as const)
        ellipse(0, -8, i, i * 0.65, c)
      for (const d of [-1, 1])
        for (const b of [-1, 1]) {
          line(d * 14, -8 + b * 5, d * 29, -8 + b * 15, ink, 6)
          line(d * 14, -9 + b * 5, d * 29, -9 + b * 15, ice, 2)
        }
      ellipse(21, 15, 8, 8, ink)
      ellipse(21, 15, 6, 6, fire)
    } else if (id === 'd33' || id === 'stick' || id === 'd87' || id === 'spoon') {
      for (const y of id === 'd33' ? [-15, -5, 5, 15] : id === 'spoon' ? [0] : [-6, 6]) {
        rod(p, -47, y - 3, 94, 7, false, true)
        rect(-45, y - 3, 21, 6, red)
        rect(-29, y - 2, 3, 4, gold)
      }
      if (id === 'd87' || id === 'spoon') {
        ellipse(33, 10, 18, 10, ink)
        ellipse(33, 9, 16, 8, ice)
        ellipse(34, 9, 12, 6, steel)
      }
    } else if (['d27', 'd39', 'd78', 'd79'].includes(id)) {
      rod(p, -47, -6, 68, 12, false, true)
      panel(p, -49, -9, 25, 17, red, rose, rust)
      stud(p, -44, 0)
      metal(13, -24, 31, 49)
      if (id === 'd27' || id === 'd78') {
        for (let b = -23; b < 23; b += 3) line(29, b, 50 + p.rand(4), b, p.pick([light, gold, brass]), 2)
      } else {
        rect(18, -22, 21, 44, ice)
        rect(23, -21, 12, 41, steel)
        rect(43, -25, 4, 51, ink)
      }
    } else if (id === 'd51') {
      ellipse(0, -3, 40, 31, ink)
      ellipse(0, -3, 37, 29, red)
      for (let i = -26; i <= 26; i += 4) line(i, 0, i * 0.48, -27, rust, 2)
      for (const a of [-37, 22]) panel(p, a, -2, 15, 32, paper, light, brass, 2)
      panel(p, -40, -6, 80, 22, fire, rose, rust, 2)
      seam(-36, 11, 72)
      panel(p, -10, -4, 21, 14, wood, light, hair)
    } else if (pairsLike(id)) {
      for (const a of [-24, 17]) {
        const sock = ['d12', 'd46'].includes(id)
        const hand = ['d40', 'd53', 'd54'].includes(id)
        if (sock) {
          panel(p, a - 11, -31, 22, 51, tone, ice, ink, 2)
          panel(p, a - 11, 13, 36, 18, tone, ice, ink, 2)
          rect(a - 10, 7, 19, 14, tone)
          rect(a + 14, 14, 10, 15, gold)
        } else {
          ellipse(a, -4, 17, 30, ink)
          ellipse(a, -4, 15, 28, tone)
          if (hand) {
            line(a + 10, 4, a + 20, -12, ink, 12)
            line(a + 10, 4, a + 20, -12, tone, 8)
            for (let i = -9; i <= 10; i += 6) rect(a + i, -26, 1, 14, ink)
          }
          panel(p, a - 12, 14, 24, 16, tone, ice, hair)
        }
        rect(a - 10, sock ? -28 : 17, 20, 4, paper)
        seam(a - 10, sock ? -21 : 24, 21)
      }
    } else if (id === 'd47' || id === 'd49') {
      shape(
        [-21, -32, 21, -32, 44, -20, 51, 9, 34, 15, 26, -4, 29, 31, -29, 31, -26, -4, -34, 15, -51, 9, -44, -20],
        ink
      )
      shape(
        [
          -20, -30, 20, -30, 42, -18, 48, 6, 36, 10, 24, -12, 26, 28, -26, 28, -24, -12, -36, 10, -48, 6, -42,
          -18,
        ],
        tone
      )
      path([-15, -28, -9, -18, 0, -15, 10, -18, 15, -28], light, 3)
      seam(-24, 23, 48)
      rect(-1, -15, 2, 42, ink)
    } else {
      const hard = ['d11', 'd19', 'd20'].includes(id)
      panel(p, -44, -27, 88, 56, tone, light, ink, 2)
      panel(p, -40, -23, 80, 47, tone, ice, blue)
      if (hard) {
        rod(p, -45, -16, 90, 8)
        for (const a of [-36, 21]) metal(a, -18, 15, 21)
      } else {
        for (let y = -18; y < 21; y += 4) line(-38, y, 36, y, '#0b112141', 1, 3)
        rect(-29, -22, 10, 45, '#f3d99ba3')
        seam(-36, 19, 70)
      }
      if (!back) {
        panel(p, 2, 5, 22, 12, paper, ivory, gold)
        rect(7, 9, 12, 2, red)
      }
    }
  }
  const pairsLike = (id: string) => ['d12', 'd40', 'd45', 'd46', 'd48', 'd50', 'd53', 'd54'].includes(id)
  function rucksack(p: Pixels, x: number, y: number, w: number, h: number, open: boolean, tool: boolean) {
    const { rect, line, shape, path } = p
    const c = tool ? red : '#b67a45',
      lit = tool ? rose : '#f4c77b',
      dark = tool ? rust : '#74452e'
    shadow(p, x + w / 2, y + h, w * 0.52, 6)
    path([x + w * 0.25, y + 4, x + w * 0.34, y - 9, x + w * 0.63, y - 9, x + w * 0.72, y + 4], ink, 7)
    path([x + w * 0.25, y + 4, x + w * 0.34, y - 9, x + w * 0.63, y - 9, x + w * 0.72, y + 4], brass, 4)
    panel(p, x, y, w, h, dark, lit, hair, 2)
    panel(p, x + 3, y + 3, w - 7, h - 7, c, lit, dark)
    if (open) {
      panel(p, x + 6, y + 6, w - 12, h - 16, hair, dark, ink, 2)
      p.fade(x + 8, y + 9, w - 17, h - 21, '#151328', '#502735')
      for (let j = x + 13; j < x + w - 12; j += 7) rect(j, y + h - 8, 3, 1, light)
      for (const a of [x + w * 0.18, x + w * 0.72]) rod(p, a, y + h - 8, w * 0.11, 7)
    } else {
      shape(
        [x + 8, y + 7, x + w - 9, y + 7, x + w - 13, y + h * 0.6, x + w * 0.5, y + h * 0.72, x + 12, y + h * 0.6],
        dark
      )
      path([x + 12, y + h * 0.55, x + w * 0.5, y + h * 0.67, x + w - 13, y + h * 0.55], lit, 2)
      for (const a of [x + w * 0.18, x + w * 0.72]) {
        panel(p, a, y - 2, w * 0.11, h + 2, wood, gold, hair)
        line(a + 2, y + 3, a + 2, y + h - 2, paper, 1, 3)
        rod(p, a - 1, y + h * 0.54, w * 0.11 + 2, 8)
      }
      panel(p, x + w * 0.43, y + h * 0.46, w * 0.14, h * 0.28, gold, light, brass, 2)
      panel(p, x + w * 0.46, y + h * 0.5, w * 0.08, h * 0.14, hair, brass, ink)
    }
  }
  function scale(p: Pixels, cx: number, y: number, k: number) {
    p.placed(cx, y, k, () => {
      const { rect, shape, ellipse, line, path, fade } = p
      shadow(p, 0, 1, 95, 8)
      for (const d of [-1, 1]) {
        panel(p, d * 63 - 8, -11, 16, 12, hair, steel, ink, 2)
        panel(p, d * 47 - 5, -105, 10, 71, teal, mint, ink)
      }
      rod(p, -18, -136, 36, 63, true)
      rod(p, -52, -117, 104, 9)
      shape([-88, -144, 88, -144, 78, -127, 50, -121, -50, -121, -78, -127], ink)
      shape([-85, -141, 85, -141, 76, -129, 49, -123, -49, -123, -76, -129], steel)
      for (const [x, w, c] of [
        [-72, 33, ice],
        [-64, 7, ivory],
        [-27, 2, ice],
        [26, 35, blue],
        [57, 5, ice],
      ] as const)
        rect(x, -141, w, 13, c)
      rod(p, -91, -146, 182, 8)
      shape([-82, -9, -81, -27, -59, -45, -42, -98, 42, -98, 59, -45, 81, -28, 82, -9], ink)
      shape([-79, -12, -78, -26, -56, -43, -39, -96, 39, -96, 56, -43, 78, -26, 79, -12], green)
      path([-76, -24, -54, -41, -38, -94, 30, -94], mint, 3)
      path([74, -24, 52, -41, 38, -91], teal, 4)
      for (const a of [-49, 43]) for (let j = 0; j < 4; j++) rect(a, -49 + j * 4, 7, 1, teal)
      panel(p, -87, -25, 174, 17, green, mint, teal, 2)
      rod(p, -88, -12, 176, 6, false, true)
      for (const [r, c] of [
        [45, ink],
        [42, brass],
        [40, gold],
        [38, light],
        [36, ink],
        [34, paper],
        [32, ivory],
      ] as const)
        ellipse(0, -72, r, r, c)
      for (let i = -20; i <= 20; i++) {
        const a = (i * PI) / 28
        const r = i % 5 ? 27 : 23
        line(31 * sin(a), -72 - 31 * cos(a), r * sin(a), -72 - r * cos(a), i === 0 ? red : blue, i % 5 ? 1 : 2)
      }
      rect(-8, -102, 16, 3, green)
      path([-22, -68, -15, -68, -19, -64], rust, 2)
      rect(15, -68, 8, 2, teal)
      rect(18, -71, 2, 8, teal)
      fade(-20, -50, 40, 4, '#946b4280', '#dcaf6e00')
      for (const a of [-74, 74]) stud(p, a, -18)
    })
  }
  function needle(p: Pixels, x: number, y: number, k: number, r: number) {
    const a = max(-1.65, min(1.65, r * 0.138))
    p.placed(x, y, k, () => {
      const x0 = 30 * sin(a),
        y0 = -72 - 30 * cos(a)
      p.path([x0, y0, -0.28 * x0, -72 + 0.28 * 30 * cos(a)], rust, 3)
      p.line(x0, y0, 0, -72, fire, 2)
      p.ellipse(0, -72, 5, 5, ink)
      p.ellipse(0, -72, 3, 3, gold)
      p.dot(-1, -73, ivory)
    })
  }
  function rail(p: Pixels, x: number, y: number, w: number, n: number) {
    const { rect } = p
    panel(p, x - 4, y - 10, w + 8, 21, wood, gold, hair, 2)
    rod(p, x, y - 8, w, 15, false, true)
    for (let i = 0; i <= n; i++) rect(x + (w * i) / n, y - 7, 1, i % 5 ? 5 : 10, hair)
    for (const a of [x - 6, x + w - 1]) panel(p, a, y - 11, 6, 23, steel, ice, blue)
  }
  function poise(p: Pixels, x: number, y: number, price: boolean) {
    const c = price ? green : red
    p.rect(x - 8, y - 10, 20, 27, '#11122577')
    panel(p, x - 9, y - 13, 18, 26, c, light, hair, 2)
    for (const a of [-6, -3, 3, 6]) p.rect(x + a, y - 5, 1, 13, '#f4ae7873')
    p.rect(x - 1, y - 12, 3, 24, ivory)
    p.shape([x - 5, y - 13, x + 6, y - 13, x, y - 7], light)
    rod(p, x - 9, y + 8, 18, 4)
  }
  function stamp(p: Pixels, x: number, y: number, k: number) {
    p.placed(x, y, k, () => {
      p.ellipse(0, 21, 22, 6, '#100e2180')
      panel(p, -18, 7, 36, 12, red, rose, rust, 2)
      rod(p, -18, 15, 36, 6, false, true)
      panel(p, -6, -12, 12, 19, wood, gold, hair)
      p.ellipse(0, -14, 14, 13, ink)
      p.ellipse(0, -14, 12, 11, rust)
      p.ellipse(-2, -17, 9, 7, red)
      p.rect(-7, -20, 5, 3, rose)
    })
  }
  function notes(p: Pixels, x: number, y: number, w: number, num: number, scan = false) {
    if (scan) {
      const h = w * 1.2
      panel(p, x - w / 2, y - h / 2, w, h, blue, ice, ink, 2)
      p.rect(x - w * 0.42, y - h * 0.4, w * 0.84, h * 0.8, ivory)
      for (let i = 0; i < 11; i++)
        for (let j = 0; j < 11; j++)
          if (p.rand(2))
            p.rect(x - w * 0.35 + w * 0.065 * i, y - w * 0.36 + w * 0.065 * j, w * 0.07, w * 0.07, ink)
      p.rect(x - w * 0.12, y - h * 0.46, w * 0.24, 1, ice)
      return
    }
    for (let i = 0; i < num; i++) {
      const a = x - w / 2 + 2 * i - num,
        b = y - w * 0.23 - i * 2
      panel(p, a, b, w, w * 0.46, '#9bb794', '#fff8b9', '#285958')
      p.rect(a + 3, b + 3, w - 6, w * 0.46 - 6, '#3a7971')
      p.rect(a + 5, b + 4, w - 10, w * 0.46 - 8, '#c0cca8')
      p.ellipse(a + w * 0.65, b + w * 0.23, w * 0.12, w * 0.12, green)
      p.ellipse(a + w * 0.65, b + w * 0.23, w * 0.095, w * 0.095, mint)
      for (let j = 0; j < 3; j++) p.rect(a + 7, b + 6 + j * 3, w * 0.25, 1, teal)
      if (num === 9 && i === num - 1) {
        p.placed(a + w * 0.655, b + w * 0.226, w / 87, () => {
          p.line(-7, -2, -4, -5, ink, 2)
          p.rect(-5, -5, 2, 11, ink)
          p.rect(-7, 5, 6, 2, ink)
          p.path([2, -5, 6, -5, 7, -3, 7, 3, 5, 5, 2, 5, 1, 3, 1, -3, 2, -5], ink, 2)
        })
      }
      for (const dx of [5, w - 9]) p.rect(a + dx, b + w * 0.46 - 8, 5, 3, green)
    }
  }
  return Object.freeze({
    shadow,
    panel,
    stud,
    rod,
    felt,
    sheet,
    store,
    owner,
    duck,
    product,
    rucksack,
    scale,
    needle,
    rail,
    poise,
    stamp,
    notes,
  })
}

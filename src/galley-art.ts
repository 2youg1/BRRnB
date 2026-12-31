import { CampPixel, type Pixels } from './camp-pixel.ts'
import type { createGalley } from './galley'
type Galley = ReturnType<typeof createGalley>
type Pan = Parameters<Galley['target']>[0]
type Frame = {
  s: { loc: number; t: number }
  compact: boolean
  weather: { feel: number; temp: number; precip: number }
  glass?: { wx: number; reach: number; top: number }
}
type Pot = { x: number; y: number; w: number; sx: number; sy: number }
export function createGalleyArt(services: { Galley: Galley }) {
  const ink = '#131521',
    black = '#101222',
    rim = '#ffde94',
    milk = '#fff4dc',
    clay = '#843934',
    night = '#13263b',
    umber = '#492427'
  const sprites = new Map<string, HTMLCanvasElement>()
  function stamp(
    p: Pixels,
    id: string,
    x: number,
    y: number,
    w: number,
    sw: number,
    sh: number,
    fn: (p: Pixels) => void
  ) {
    let el = sprites.get(id)
    if (!el) {
      if (sprites.size > 176) {
        const k = sprites.keys().next().value
        if (k !== undefined) sprites.delete(k)
      }
      el = document.createElement('canvas')
      const brush = CampPixel.create(el, id.length * 831 + 1155, sw, sh)
      fn(brush)
      sprites.set(id, el)
    }
    p.ctx.drawImage(
      el,
      Math.round(x - w / 2),
      Math.round(y - (w * sh) / sw / 2),
      Math.round(w),
      Math.round((w * sh) / sw)
    )
  }
  function wood(p: Pixels, x: number, y: number, w: number, h: number, pale = false) {
    const { rect, rand, line, pick, patch } = p
    rect(x - 1, y - 1, w + 2, h + 3, ink)
    const dark = pale ? '#874431' : '#4e292a'
    for (let j = 0; j < h; j += 18) {
      const l = Math.min(18, h - j)
      rect(
        x,
        y + j,
        w,
        l - 1,
        pick(pale ? ['#c5804d', '#cf8e55', '#cc894e'] : ['#8c4736', '#954c38', '#9e5339', '#8b4a3b'])
      )
      rect(x, y + j, w, 1, pale ? '#f8c378' : '#ce7546')
      rect(x, y + j + l - 2, w, 1, dark)
      for (let i = 0; i < w / 4; i++) {
        const dx = rand(w),
          dy = rand(l)
        rect(
          x + dx,
          y + j + dy,
          Math.min(w - dx, 1 + rand(34)),
          1,
          pick(['#ffcc781c', '#31142a24', '#2b1a281f', '#ffc06614'])
        )
      }
      patch(x, y + j, w, l, ['#35192540', '#fde49a2b', '#e392593f'], w / 4, 4)
      for (let i = 0; i < Math.floor(w / 90); i++) {
        const dx = x + 8 + rand(w - 16),
          dy = y + j + rand(l)
        line(dx - 3, dy, dx + 3, dy, dark)
        line(dx - 6, dy + 1, dx + 5, dy + 1, '#fee2a32b')
      }
    }
    p.fade(x, y, w, h, '#100b2026', '#4c142619')
  }
  function metal(p: Pixels, x: number, y: number, w: number, h: number) {
    const { rect, patch, fade } = p
    rect(x - 2, y - 1, w + 4, h + 4, black)
    rect(x - 1, y, w + 2, h, '#46526a')
    fade(x, y, w, h, '#78676a', '#263044')
    rect(x, y, w, 2, '#cbab8c')
    patch(x, y + 1, w, h - 2, ['#201f3038', '#c7c6cb2c', '#ffe7c83d'], (w * h) / 13, 5)
    for (const xx of [x + 3, x + w - 6])
      for (const yy of [y + 4, y + h - 5]) {
        rect(xx, yy, 3, 3, black)
        rect(xx, yy, 2, 2, '#9d8f82')
        rect(xx, yy, 1, 1, '#e7d29f')
      }
  }
  function board(p: Pixels, x: number, y: number, w: number, h: number, paper = false) {
    const { rect, line, patch } = p
    rect(x + 4, y + 6, w, h, '#0c0e208c')
    if (paper) {
      rect(x, y, w, h, '#e8c28c')
      rect(x + 2, y + 1, w - 4, h - 4, '#ffebbd')
      for (let i = 1; i < w; i += 4) rect(x + i, y + h - 2, 2, 3, '#ecd7ab')
      for (let j = 16; j < h - 3; j += 10) rect(x + 2, y + j, w - 4, 1, '#bf756523')
      rect(x + 8, y + 3, 1, h - 7, '#c1605733')
      patch(x, y, w, h, ['#b87f6033', '#fffbd44b'], (w * h) / 14, 3)
      for (const k of [x + 5, x + w - 13]) {
        rect(k - 1, y - 4, 9, 9, ink)
        rect(k, y - 4, 6, 8, '#728495')
        rect(k, y - 4, 2, 6, milk)
        rect(k - 2, y + 3, 10, 2, '#484351')
      }
    } else {
      wood(p, x, y, w, h)
      rect(x + 5, y + 4, w - 10, h - 9, '#2d161f')
      rect(x + 6, y + 5, w - 12, h - 11, '#233735')
      patch(x + 6, y + 5, w - 12, h - 11, ['#7395731f', '#eaf4bf12', '#040d241e'], (w * h) / 6, 3)
      for (const xx of [x + 3, x + w - 4]) for (const yy of [y + 3, y + h - 4]) line(xx, yy, xx + 1, yy, rim)
    }
  }
  function lamp(p: Pixels, x: number, y: number, len: number, k: number) {
    const { rect, line, halo, ellipse, shape } = p
    line(x, -1, x, y, ink, 2)
    rect(x - 4, y - 9, 9, 10, black)
    rect(x - 2, y - 8, 2, 8, '#8d5140')
    ellipse(x, y, len, Math.floor(len / 2), ink)
    rect(x - len - 1, y, len * 2 + 3, 3, ink)
    ellipse(x, y - 2, len - 2, Math.floor(len / 2) - 2, k ? '#a03825' : '#234453')
    rect(x - len + 2, y - 2, len * 2 - 4, 2, k ? '#ee682a' : '#578184')
    shape([x - len, y + 3, x + len, y + 3, x + len * 4, y + 96, x - len * 4, y + 96], '#ffa94c0c')
    halo(x, y + 3, 80, '#ff882b55')
    halo(x, y + 2, 31, '#ffbe4eb0')
    ellipse(x, y + 3, len - 1, 3, '#ff9736')
    ellipse(x, y + 3, len - 4, 2, '#fff3ad')
    rect(x - 4, y + 4, 8, 3, milk)
    rect(x - len - 2, y + 1, len * 2 + 5, 1, rim)
  }
  function bottle(p: Pixels, x: number, y: number, h: number, color: string) {
    const { rect, ellipse } = p
    ellipse(x, y, 7, 2, '#120e2399')
    rect(x - 5, y - h + 6, 11, h - 6, ink)
    rect(x - 4, y - h + 6, 9, h - 8, color)
    rect(x - 2, y - h + 1, 5, 5, ink)
    rect(x - 1, y - h + 1, 3, 5, color)
    rect(x - 3, y - h, 7, 3, '#cb7250')
    rect(x - 3, y - h, 5, 1, rim)
    rect(x - 3, y - h + 7, 1, h - 10, '#ffebae9c')
    rect(x - 3, y - h + 9, 7, 6, '#e4c487')
    rect(x - 1, y - h + 10, 3, 4, '#af4230')
  }
  function shop(p: Pixels, m: Frame, top: number, work = false) {
    const { w, h, rect, rand, line, patch, fade, halo } = p
    const { s, weather: wthr, compact } = m
    const hour = (s.t / 3600) % 24
    const day = hour >= 7 && hour < 16,
      dusk = hour >= 16 && hour < 18
    const reach = compact ? w : Math.round(w * 0.84)
    const wx = Math.round((w - reach) / 2)
    rect(0, 0, w, h, night)
    const sky = CampPixel.image(s.loc)
    if (sky.naturalWidth) {
      const sw = Math.floor(sky.naturalWidth / 2),
        sh = Math.floor(sky.naturalHeight / 2)
      const sx = sw * (s.loc % 2),
        sy = sh * Number(s.loc % 4 >= 2)
      const crop = Math.min(sw - 4, Math.max(Math.round(top * 1.6), Math.round(sw * (compact ? 0.65 : 1)) - 4))
      const dh = Math.min(sh - 5, Math.round((crop * top) / reach))
      p.ctx.drawImage(
        sky,
        sx + Math.floor((sw - crop) / 2),
        sy + (s.loc === 1 ? 2 : Math.floor((sh - dh) * 0.44)),
        crop,
        dh,
        wx,
        0,
        reach,
        top
      )
    }
    fade(
      wx,
      0,
      reach,
      top,
      day ? '#82c3f954' : dusk ? '#e08c5455' : '#121e472c',
      day ? '#f5efe636' : dusk ? '#cf573447' : '#09193681'
    )
    m.glass = { wx, reach, top: top - 23 }
    if (wthr.feel < 0 || wthr.precip) {
      patch(wx, 0, reach, top, ['#dfefff7a', '#c4cbf078', '#b3d4e662'], (reach * top) / 83, 1, 2)
      const cold = wthr.temp <= 0
      const glaze = Math.min(0.32, 0.07 + Math.max(0, -wthr.temp) / 120)
      fade(wx, top * 0.47, reach, top * 0.53, '#c4e2ff00', cold ? '#b8d8f68e' : '#c3e7ff25')
      for (let i = 0; i < reach / 5; i++) {
        const a = wx + rand(reach - 10) + 5,
          b = top - 22 - rand(Math.floor(top * glaze))
        if (cold) {
          const l = rand(9) + 3
          line(a, b, a + l * 0.35, b - l, '#c8e2f973', 2)
          for (let j = 0; j < l; j += 3) {
            const dx = a + j * 0.35
            line(dx, b - j, dx + 3, b - j - 2, '#e2f7ff92')
            line(dx, b - j, dx - 3, b - j - 4, '#e8f1ff80')
          }
        } else {
          const y = 23 + rand(top - 60)
          line(a, y, a + 1, y + rand(9) + 3, '#ecf5ff6f')
          rect(a + 1, y + 7, 2, 3, '#97bfea89')
          rect(a + 1, y + 7, 1, 2, '#ffefdb')
        }
      }
    }
    const posts = compact ? [0, w - 2] : [wx, Math.floor(w * 0.32), Math.floor(w * 0.7), w - wx]
    for (const x of posts) {
      rect(x - 6, 0, 13, top, ink)
      rect(x - 4, 0, 10, top, '#563338')
      rect(x - 4, 0, 2, top, '#945644')
      rect(x + 4, 0, 1, top, '#cca77d')
      patch(x - 3, 0, 7, top, ['#211b2d63', '#eba0662f'], top / 2, 1, 13)
    }
    for (let i = 0; i < w; i += 2) {
      const n = rand(6) + (i % 20 === 0 ? rand(18) : 0)
      rect(i, top - 17 - n, 2, n + 2, '#bdd6f3ca')
      rect(i, top - 18 - n, 2, 1, '#f7f6ffdb')
    }
    rect(0, top - 16, w, 17, ink)
    rect(0, top - 15, w, 6, '#875345')
    rect(0, top - 15, w, 1, '#ffc58d')
    rect(0, top - 9, w, 2, '#352031')
    if (!compact) {
      for (const xx of [0, w - wx - 4]) {
        rect(xx, 0, wx + 3, top, '#3a232e')
        for (let i = 0; i < wx; i += 6) rect(xx + i, 0, 1, top, '#281d2d')
        for (let j = top - 10; j > 15; j -= 39) {
          for (let i = xx + 8; i < xx + wx; i += 13)
            bottle(p, i, j - 3, 20 + rand(12), p.pick(['#b03922', '#824337', '#997638', '#305854']))
          rect(xx, j, wx + 2, 4, '#7d453a')
          rect(xx, j, wx + 2, 1, '#efa55a')
          rect(xx, j + 4, wx + 2, 3, '#1b1724')
        }
        halo(xx + wx / 2, top - 30, 84, '#da552a4e')
      }
    }
    fade(0, 0, w, top * 0.42, '#11102ba0', '#14132600')
    wood(p, 0, -4, w, 16)
    rect(0, 11, w, 4, ink)
    for (let i = 0; i < w; i += compact ? 71 : 88) {
      const l = 12 + rand(work ? 10 : 19)
      const ww = (compact ? 71 : 88) - 3
      p.rect(i, 5, ww, l, '#461d26')
      p.rect(i + 1, 6, ww - 4, l - 3, s.loc % 3 === 1 ? '#8e3131' : '#294555')
      p.rect(i + 3, l, ww - 9, 1, '#f8ba7a80')
      for (let a = i + 6; a < i + ww; a += 10) p.rect(a, 6, 2, l - 6, '#100f241f')
    }
    lamp(p, compact ? 39 : Math.round(w * 0.34), work ? 30 : 37, compact ? 13 : 19, 0)
    lamp(p, compact ? w - 48 : Math.round(w * 0.69), work ? 38 : 48, compact ? 13 : 16, 1)
    if (!compact) lamp(p, Math.round(w * 0.53), work ? 18 : 26, 12, 1)
    wood(p, -1, top, w + 2, h - top)
    rect(0, top - 2, w, 3, '#d7884c')
    rect(0, top + 1, w, 2, umber)
    for (let i = 0; i < w; i += 30) rect(i, top - 2, rand(26) + 5, 1, '#ffe6ac56')
    fade(0, top, w, h - top, '#ff9a3218', '#24102345')
    fade(0, 0, w * 0.14, h, '#120e2957', '#140e2400', false)
    fade(w * 0.86, 0, w * 0.14, h, '#140e2400', '#120e2962', false)
    halo(w * 0.35, top + 12, 144, '#ffbc5836')
    halo(w * 0.66, top + 18, 100, '#ff88322b')
    if (!work) {
      for (let i = 0; i < 14; i++) {
        const x = rand(w),
          y = top + rand(h - top)
        line(x, y, x + rand(18), y, '#ffe48945')
      }
    }
  }
  const coats = [
    '#357582',
    '#df7840',
    '#955043',
    '#2c627f',
    '#92764d',
    '#557364',
    '#3c497b',
    '#a14a48',
    '#557082',
    '#336e85',
    '#8e5d62',
    '#d69239',
  ]
  function person(p: Pixels, x: number, y: number, w: number, n: number, mode = 'guest') {
    const chef = mode === 'chef' || mode === 'stir',
      grin = mode === 'happy' || mode === 'eat'
    stamp(p, 'face' + n + mode, x, y, w, 64, 74, (b) => {
      const { rect, line, ellipse, shape, patch } = b
      const coat = chef ? '#f4e4c6' : coats[n]
      const cap = chef ? '#ffeed2' : ['#df8551', '#48727a', '#88434a', '#827964', '#a65037', '#442e36'][n % 6]
      const light = '#ffcca0',
        shadow = '#b65c41',
        skin = '#ef9f6c',
        hair = n === 5 || n === 10 || n === 2 ? '#79717b' : n === 0 || n === 7 ? '#6e3137' : '#352233'
      const hood = n % 3 === 0
      shape([5, 74, 8, 56, 13, 49, 25, 44, 39, 44, 52, 49, 58, 56, 62, 74], ink)
      shape([7, 74, 10, 56, 16, 50, 30, 45, 39, 46, 52, 51, 56, 57, 60, 74], coat)
      shape([7, 74, 11, 58, 15, 53, 22, 51, 20, 72, 41, 73, 43, 51, 54, 55, 48, 64, 51, 74], '#21182c48')
      line(9, 69, 11, 56, '#ffe6b979', 2)
      line(12, 55, 19, 50, '#ffe7b779', 2)
      line(52, 54, 56, 60, '#5a303c6b', 2)
      line(32, 53, 32, 73, ink, 2)
      for (let i = 0; i < 3; i++) rect(35, 59 + i * 6, 2, 2, '#dfbf85')
      rect(25, 39, 15, 12, ink)
      rect(26, 42, 13, 10, shadow)
      if (hood && !chef) {
        ellipse(31, 36, 22, 19, ink)
        ellipse(31, 36, 21, 18, coat)
        ellipse(31, 35, 18, 16, '#29202b')
      }
      if (!chef) {
        const scarf = [
          '#cb5e38',
          '#264b54',
          '#c89343',
          '#29496e',
          '#4a7049',
          '#48858a',
          '#9a2e24',
          '#dd8146',
          '#393b53',
          '#bbc2bf',
          '#674467',
          '#aa3a49',
        ][n]
        shape([16, 45, 46, 46, 48, 51, 35, 58, 19, 51], ink)
        shape([17, 43, 44, 46, 46, 51, 36, 56, 18, 50], scarf)
        line(19, 47, 33, 51, '#fff1aa81')
        line(43, 49, 35, 54, '#4d203973')
        rect(39, 54, 5, 13, scarf)
        rect(39, 63, 5, 2, rim)
      } else {
        rect(20, 49, 4, 12, '#174058')
        rect(40, 49, 4, 12, '#174058')
        rect(19, 57, 27, 17, '#16415a')
        rect(22, 59, 19, 15, '#235969')
        rect(25, 63, 14, 7, '#d57745')
        line(26, 66, 37, 66, '#ffdf9a')
        shape([18, 47, 31, 51, 43, 47, 38, 54, 27, 54], clay)
      }
      ellipse(31, 27, 17, 19, ink)
      rect(15, 23, 33, 13, ink)
      ellipse(15, 32, 4, 5, ink)
      ellipse(47, 32, 4, 5, ink)
      ellipse(15, 32, 3, 4, shadow)
      ellipse(47, 32, 3, 4, skin)
      ellipse(32, 30, 15, 15, shadow)
      rect(18, 26, 27, 11, skin)
      shape([18, 26, 22, 20, 43, 19, 45, 35, 42, 41, 36, 45, 27, 45, 22, 41, 18, 37], skin)
      shape([19, 26, 24, 22, 39, 22, 42, 32, 39, 38, 34, 40, 24, 39, 20, 35], light)
      rect(19, 28, 2, 7, '#ffe0ae')
      rect(20, 34, 5, 2, '#f58962')
      rect(39, 34, 4, 2, '#e27e57')
      rect(30, 33, 2, 2, '#d88356')
      rect(31, 35, 3, 1, shadow)
      rect(29, 38, 6, 1, '#8c4336')
      if (grin || chef) {
        rect(28, 37, 1, 1, clay)
        rect(35, 37, 1, 1, clay)
      }
      for (const i of [23, 37]) {
        if (grin || chef) {
          line(i, 31, i + 2, 29, hair)
          line(i + 2, 29, i + 4, 31, hair)
        } else {
          rect(i, 30, 3, 4, ink)
          rect(i, 30, 1, 1, milk)
        }
        rect(i - 1, 26, 5, 1, hair)
        if ([4, 7, 8].includes(n) && !chef) {
          rect(i - 4, 28, 11, 1, '#563437')
          rect(i - 3, 34, 9, 1, '#563437')
          rect(i - 4, 29, 1, 5, '#563437')
          rect(i + 6, 29, 1, 5, '#563437')
          rect(i - 3, 29, 2, 2, milk)
          rect(29, 29, 6, 1, ink)
        }
      }
      if (n === 5 || n === 8 || n === 1 || n === 10 || chef) {
        rect(26, 36, 5, 2, hair)
        rect(33, 36, 6, 2, hair)
        rect(28, 42, 8, 3, hair)
      }
      if ([0, 2, 7, 11].includes(n) && !chef) {
        rect(15, 24, 3, 18, hair)
        rect(44, 22, 3, 21, hair)
      }
      rect(16, 19, 4, 11, hair)
      rect(42, 18, 4, 11, hair)
      for (let i = 0; i < 5; i++) rect(19 + i * 5, 17, 6, 5 + ((i * 7 + n) % 4), hair)
      ellipse(31, 16, 18, 13, ink)
      ellipse(31, 16, 17, 12, cap)
      if (chef) {
        for (const xx of [19, 29, 40]) {
          ellipse(xx, 10, 10, 9, ink)
          ellipse(xx, 10, 9, 8, cap)
        }
        rect(16, 9, 31, 9, cap)
        rect(26, 4, 2, 10, '#dcc3a5')
        rect(42, 5, 2, 10, '#dcc3a5')
        rect(28, 13, 8, 4, '#a43c32')
      } else {
        for (let i = 0; i < 7; i++) rect(17 + i * 4, 10, 2, 7, '#301b2742')
        patch(22, 7, 20, 8, ['#ffee9f56', '#090d284d'], 12)
        if (n % 3 === 0) {
          ellipse(31, 4, 4, 4, ink)
          ellipse(31, 4, 3, 3, rim)
        }
      }
      rect(12, 16, 39, 6, ink)
      rect(14, 17, 35, 4, cap)
      rect(14, 17, 27, 1, '#ffedbc94')
      rect(37, 18, 6, 3, chef ? '#b83e2f' : rim)
      rect(45, 17, 4, 4, '#2c19274f')
      if (!chef) {
        if (n === 1 || n === 9) {
          const tint = n === 1 ? '#f4a52c' : '#c4d2d8'
          ellipse(32, 16, 20, 14, ink)
          ellipse(32, 17, 19, 13, tint)
          rect(9, 17, 46, 5, ink)
          rect(10, 18, 44, 3, tint)
          rect(14, 18, 35, 1, milk)
          rect(28, 2, 7, 15, '#b06836')
          rect(29, 2, 4, 14, rim)
          line(15, 14, 21, 7, milk, 2)
          rect(17, 50, 6, 20, '#cd9c5f')
          rect(40, 52, 6, 17, '#cc955c')
          rect(10, 61, 44, 4, rim)
          if (n === 9) {
            rect(8, 22, 8, 15, ink)
            rect(48, 22, 8, 15, ink)
            rect(9, 23, 6, 12, '#a84439')
            rect(49, 23, 6, 12, '#a84439')
          }
        } else if (n === 3 || n === 6) {
          const tint = n === 6 ? '#274269' : '#748998'
          shape([10, 7, 31, 2, 53, 6, 48, 21, 16, 21], ink)
          shape([12, 8, 31, 3, 51, 7, 47, 16, 16, 16], tint)
          rect(12, 17, 39, 6, ink)
          rect(16, 17, 31, 2, rim)
          ellipse(31, 11, 4, 4, rim)
          rect(30, 8, 2, 6, ink)
          for (const u of [14, 40]) {
            rect(u, 50, 11, 4, ink)
            rect(u + 3, 50, 2, 4, rim)
          }
        } else if (n === 4) {
          ellipse(34, 13, 18, 10, '#50845a')
          rect(15, 14, 36, 5, '#9d7138')
          rect(5, 18, 53, 6, ink)
          rect(6, 19, 51, 3, '#859153')
          line(19, 47, 31, 62, ink, 2)
          line(44, 47, 33, 62, ink, 2)
        } else if (n === 10 || n === 5) {
          ellipse(32, 16, 18, 14, hair)
          ellipse(31, 15, 12, 11, n === 5 ? '#b8a397' : '#f4bd8c')
          rect(14, 17, 36, 6, hair)
          rect(20, 12, 24, 11, n === 5 ? '#b8a397' : '#f4bd8c')
          rect(26, 15, 12, 1, '#c17950')
          rect(25, 18, 14, 1, '#d79468')
          for (let j = 0; j < 12; j++) {
            const xx = 15 + j * 3
            rect(xx, 40 + Math.round(Math.sin(j * 0.31) * 5), 4, 4 + Math.round(Math.sin(j * 0.28) * 6), hair)
          }
          if (n === 5) {
            rect(13, 16, 37, 6, '#674635')
            rect(16, 17, 28, 2, '#996e43')
          } else {
            ellipse(31, 41, 12, 4, '#9d928b')
            line(27, 41, 36, 41, ink)
          }
        } else if (n === 7 || n === 11) {
          ellipse(32, 10, 10, 10, ink)
          ellipse(32, 9, 8, 8, hair)
          ellipse(31, 18, 19, 11, hair)
          for (const xx of [12, 44]) {
            rect(xx, 19, 6, 32, hair)
            rect(xx + 1, 30, 2, 16, '#a05945')
          }
          shape([19, 23, 25, 18, 39, 21, 46, 29, 41, 30, 36, 25, 20, 25], hair)
          rect(22, 6, 18, 3, n === 7 ? '#eea342' : '#e1b4aa')
          if (n === 7) {
            line(47, 30, 54, 16, '#cd6b26', 3)
            rect(53, 15, 2, 3, rim)
          } else {
            ellipse(17, 19, 5, 5, '#ce3c54')
            rect(16, 18, 3, 3, milk)
          }
        } else if (n === 2) {
          shape([9, 29, 11, 12, 27, 3, 46, 7, 53, 27, 58, 25, 53, 44, 44, 39, 44, 24, 23, 18], ink)
          shape([11, 27, 13, 13, 27, 5, 45, 9, 50, 26, 56, 28, 52, 41, 46, 37, 46, 22, 23, 16], '#99412d')
          line(14, 18, 23, 13, '#d9792b', 3)
          line(26, 13, 43, 19, '#f2a03e', 2)
          for (let j = 0; j < 9; j++) rect(18 + j * 3, 13 - (j % 3) * 2, 2, 2, '#ffdc8c')
          rect(18, 47, 4, 22, '#4c646c')
          rect(41, 48, 4, 21, '#60787d')
          rect(18, 55, 26, 16, '#749499')
          line(20, 58, 41, 58, '#bed8ce')
          rect(44, 35, 2, 3, rim)
        } else if (n === 0) {
          for (const u of [11, 47]) {
            rect(u, 17, 6, 25, coat)
            rect(u, 23, 6, 10, milk)
            rect(u + 1, 43, 5, 8, hair)
          }
          rect(13, 15, 37, 7, '#c5a783')
          patch(14, 16, 33, 6, [milk, '#f2c887'], 32)
        }
        if (mode === 'frown') {
          line(20, 25, 28, 28, ink, 2)
          line(42, 25, 34, 28, ink, 2)
          rect(29, 38, 6, 3, umber)
          rect(43, 31, 2, 4, '#99dfe2')
        }
      }
      if (mode === 'stir') {
        b.ctx.clearRect(48, 48, 16, 26)
        rect(47, 48, 1, 26, ink)
      }
      for (const i of [12, 49]) {
        if (i === 49 && (mode === 'eat' || mode === 'stir')) continue
        if (mode === 'guest' && (n === 0 || (n === 2 && i === 12))) continue
        const raised = !chef && (mode === 'frown' || grin) && i === 49
        const h = raised ? 48 : 68
        if (raised) {
          line(55, 66, 50, 49, ink, 12)
          line(55, 66, 50, 49, coat, 9)
          line(47, 49, 47, 41, skin, 4)
        }
        ellipse(i, h + 1, 8, 5, ink)
        ellipse(i, h, 7, 4, skin)
        rect(i - 5, h - 2, 8, 2, light)
        line(i - 2, h, i - 2, h + 2, shadow)
        line(i + 1, h, i + 1, h + 2, shadow)
      }
      if (!chef && mode === 'guest') {
        if (n === 4) {
          rect(17, 50, 29, 21, ink)
          rect(21, 48, 9, 4, '#535165')
          rect(18, 52, 27, 3, '#838695')
          ellipse(33, 60, 9, 9, '#ac936d')
          ellipse(33, 60, 8, 8, ink)
          ellipse(33, 59, 5, 5, '#174259')
          ellipse(35, 58, 2, 2, '#b5f3fb')
        }
        if (n === 10 || n === 7 || n === 11) {
          const c = n === 7 ? '#e8c274' : '#f3deb0'
          shape([12, 47, 33, 51, 50, 46, 48, 67, 29, 71, 14, 66], ink)
          shape([13, 48, 33, 52, 49, 47, 47, 66, 29, 70, 15, 65], c)
          line(32, 52, 29, 69, '#b99466')
          for (let j = 0; j < 3; j++) line(18, 52 + j * 4, 28, 54 + j * 4, '#b4734f')
          if (n === 10) b.path([34, 56, 40, 58, 40, 61, 46, 62], '#5284a8', 2)
          else rect(36, 54, 6, 7, '#b03931')
        }
        if (n === 2) {
          line(16, 67, 17, 45, ink, 12)
          line(16, 67, 17, 45, coat, 9)
          ellipse(17, 43, 7, 6, skin)
          rect(11, 41, 9, 2, light)
          line(15, 39, 14, 32, light, 4)
          rect(29, 37, 6, 3, '#9f4236')
        }
        if (n === 5) {
          b.path([8, 59, 15, 50, 23, 64, 34, 49, 42, 63, 51, 51, 56, 66], '#a09d78', 2)
          for (let j = 0; j < 4; j++) line(12 + j * 10, 54, 24 + j * 10, 68, '#caaa74')
          line(22, 65, 35, 52, '#ebe0ae', 2)
          line(14, 65, 19, 51, '#e57e34', 3)
        }
        if (n === 0) {
          line(12, 70, 23, 54, coat, 12)
          line(51, 70, 37, 54, coat, 12)
          rect(21, 48, 19, 16, ink)
          rect(22, 49, 17, 14, milk)
          ellipse(30, 49, 8, 2, '#84382c')
          ellipse(21, 55, 6, 5, skin)
          ellipse(39, 55, 6, 5, skin)
        }
      }
    })
  }
  function frozen(p: Pixels, x: number, y: number, w: number) {
    stamp(p, 'frozen', x, y, w, 109, 69, (b) => {
      const { rect, line, ellipse, patch, shape } = b
      rect(9, 5, 17, 60, ink)
      rect(7, 48, 96, 17, ink)
      rect(10, 6, 14, 57, '#6889a3')
      rect(16, 49, 86, 14, '#6889a3')
      rect(11, 6, 4, 53, '#acc9d8')
      rect(14, 50, 88, 3, '#b0cddb')
      for (const v of [31, 83]) {
        rect(v, 46, 8, 21, ink)
        rect(v + 1, 46, 6, 19, '#324968')
        rect(v + 2, 47, 3, 7, '#afd0e1')
      }
      for (let j = 0; j < 6; j++) {
        const h = 4 + b.rand(11)
        const u = 15 + b.rand(77)
        shape([u - 3, 53, u + 1, 53 + h, u + 4, 51], '#c4f3fc')
        line(u - 1, 53, u, 53 + h - 3, milk)
      }
      rect(52, 15, 9, 36, ink)
      rect(53, 17, 4, 34, '#a0b5be')
      ellipse(56, 24, 18, 17, '#231429')
      ellipse(56, 23, 16, 15, '#c54328')
      ellipse(56, 23, 12, 11, '#37283a')
      for (const d of [-1, 1]) line(46, 23 + d * 9, 66, 23 - d * 9, '#c44d34', 4)
      ellipse(56, 23, 6, 6, '#1f2031')
      ellipse(56, 22, 5, 5, '#e48c4d')
      rect(55, 21, 5, 2, rim)
      patch(9, 13, 15, 42, ['#e6feff9b', '#d4ecf087'], 69, 3, 4)
      patch(33, 46, 62, 9, ['#cee8f7ce', '#eff8f8d6'], 97, 5, 2)
      patch(38, 4, 32, 8, ['#e2f2fbad', '#f3ffffce'], 48, 4, 3)
    })
  }
  function gull(p: Pixels, x: number, y: number, w: number, stole: number | boolean) {
    stamp(p, 'gull' + stole, x, y, w, 58, 44, (b) => {
      const { ellipse, rect, shape, line } = b
      for (const i of [27, 33]) {
        rect(i, 32, 2, 9, '#ed8b2e')
        rect(i, 40, 7, 2, rim)
      }
      shape([0, 17, 25, 22, 42, 13, 42, 30, 35, 36, 21, 35, 12, 29], ink)
      shape([1, 18, 26, 23, 40, 16, 41, 29, 34, 34, 22, 34, 14, 29], milk)
      ellipse(39, 16, 10, 10, ink)
      ellipse(39, 16, 9, 9, milk)
      shape([47, 15, 57, 20, 46, 21], '#fe9930')
      rect(42, 14, 3, 3, black)
      rect(41, 15, 1, 1, '#f97629')
      shape([3, 18, 20, 19, 33, 23, 32, 28, 19, 29, 9, 24], '#788aa3')
      line(13, 22, 27, 25, '#b9cee0')
      line(4, 19, 14, 21, night, 2)
      rect(31, 9, 17, 3, clay)
      rect(35, 4, 10, 6, '#cc543b')
      if (stole) {
        line(51, 20, 54, 32, clay, 2)
        rect(48, 25, 9, 8, rim)
        rect(52, 27, 1, 5, umber)
      }
    })
  }
  function crockery(p: Pixels, x: number, y: number, w: number, deep = false, style = 0) {
    const { ellipse, rect, line } = p
    const r = Math.round(w / 2),
      h = Math.round(r * (deep ? 0.41 : 0.44)),
      drop = Math.round(w * (deep ? 0.23 : 0.07))
    const dark = style ? '#723023' : '#395170',
      pale = style ? '#b95534' : '#e8d8b7'
    ellipse(x + 3, y + drop, r + 2, h, '#2413249e')
    ellipse(x, y + drop, Math.round(r * 0.69), h, ink)
    for (let j = drop; j >= 0; j--) {
      const a = r - Math.round(j * 0.72)
      rect(x - a, y + j, a * 2 + 1, 1, ink)
      ellipse(x, y + j, a, h, j > drop * 0.82 ? dark : j > drop * 0.64 ? pale : j > drop * 0.48 ? dark : pale)
    }
    ellipse(x, y, r + 1, h + 1, ink)
    ellipse(x, y, r, h, style ? '#f8ae62' : milk)
    ellipse(x, y, r - 2, h - 2, dark)
    ellipse(x, y, r - 4, h - 3, style ? '#93462d' : '#f2d8b0')
    if (deep) {
      line(x - r * 0.78, y + h * 0.52, x - r * 0.57, y + h * 0.52 + drop * 0.58, '#fff1c1aa', 2)
      line(x + r * 0.79, y + h * 0.5, x + r * 0.57, y + h * 0.5 + drop * 0.68, '#521e3268', 2)
    }
  }
  function kitchen(p: Pixels, x: number, y: number, w: number, tag: string, color = 0) {
    stamp(p, 'tool' + tag + color, x, y, w, 64, 52, (b) => {
      const { rect, shape, line, ellipse, path, patch } = b
      const blade = '#92abb3'
      if (tag === 'rice' || tag === 'tea' || tag === 'pot' || tag === 'boil') {
        const tea = tag === 'tea'
        ellipse(31, 45, 29, 5, '#190e2083')
        rect(7, 15, 50, 24, black)
        ellipse(32, 38, 24, 8, black)
        ellipse(32, 37, 23, 8, '#617082')
        const dark = tea ? '#923531' : '#526071'
        rect(8, 16, 48, 20, dark)
        ellipse(32, 34, 24, 8, dark)
        rect(13, 18, 16, 20, tea ? '#d25335' : '#adb6ae')
        rect(18, 17, 4, 23, milk)
        rect(42, 18, 5, 20, '#2c2841')
        rect(8, 30, 48, 2, '#ffe5a273')
        rect(3, 18, 7, 4, black)
        rect(54, 18, 7, 4, black)
        ellipse(32, 15, 25, 10, black)
        ellipse(32, 15, 24, 9, rim)
        ellipse(32, 15, 22, 8, night)
        if (tag === 'boil') {
          ellipse(32, 15, 20, 7, '#ca752a')
        } else if (tag === 'rice') {
          ellipse(32, 13, 19, 8, '#f9d092')
          patch(17, 9, 30, 10, ['#efc082', milk, '#fff9df'], 90)
          ellipse(32, 13, 17, 5, '#ffedd1')
          patch(17, 10, 29, 7, [milk, '#ebbf8e'], 42)
          line(36, 14, 52, 2, ink, 5)
          line(36, 14, 52, 2, '#efb657', 3)
          ellipse(36, 14, 7, 3, umber)
        } else {
          ellipse(32, 13, 21, 8, blade)
          ellipse(32, 11, 20, 7, '#d5d8c0')
          rect(26, 2, 12, 5, black)
          rect(27, 3, 8, 1, '#946451')
          if (tea) {
            shape([8, 26, 1, 14, 2, 10, 15, 21], '#ec964f')
            path([56, 15, 62, 17, 62, 30, 54, 32], ink, 3)
            rect(30, 22, 9, 14, '#f8d291')
            rect(33, 25, 3, 8, clay)
          }
        }
      } else if (tag === 'lid') {
        ellipse(32, 39, 30, 8, ink)
        ellipse(32, 37, 29, 8, blade)
        ellipse(32, 32, 26, 11, night)
        ellipse(32, 29, 25, 13, '#84979c')
        ellipse(31, 24, 20, 10, '#bdc7b4')
        ellipse(25, 23, 10, 5, '#ede7c7')
        rect(25, 10, 13, 7, black)
        rect(26, 10, 8, 2, '#ac5f36')
      } else if (tag === 'cut') {
        shape([4, 23, 27, 5, 50, 30, 23, 49, 17, 46], ink)
        shape([6, 24, 27, 7, 48, 29, 23, 47, 18, 44], blade)
        shape([6, 24, 27, 7, 31, 11, 10, 29], milk)
        line(13, 23, 26, 13, '#d5dcbb', 2)
        line(22, 45, 43, 28, night)
        ellipse(28, 13, 2, 2, ink)
        line(39, 25, 58, 8, ink, 8)
        line(39, 25, 58, 8, '#9d4630', 6)
        line(38, 24, 57, 7, '#df975f', 2)
        for (const x of [43, 53]) rect(x, 61 - x + 3, 2, 2, rim)
      } else if (tag === 'shell') {
        for (const x of [19, 38]) {
          ellipse(x, 36, 10, 10, ink)
          ellipse(x, 36, 9, 9, clay)
          ellipse(x, 36, 5, 6, black)
        }
        for (const d of [-1, 1]) {
          line(29, 22, 29 + d * 15, 5, ink, 6)
          line(29, 22, 29 + d * 15, 5, blade, 4)
          line(29, 22, 29 + d * 15, 5, milk)
          line(29, 22, 29 - d * 9, 31, blade, 4)
        }
        ellipse(29, 23, 3, 3, ink)
        ellipse(29, 23, 2, 2, rim)
      } else if (tag === 'thread' || tag === 'sticks') {
        for (let i = 0; i < (tag === 'thread' ? 3 : 2); i++) {
          const dx = 8 * i
          line(6 + dx, 45, 41 + dx, 6, ink, 4)
          line(6 + dx, 45, 41 + dx, 6, '#dd7a38', 2)
          line(6 + dx, 44, 41 + dx, 5, rim)
          line(32 + dx, 16, 41 + dx, 6, clay, 3)
          line(33 + dx, 16, 41 + dx, 7, '#cd533a')
        }
      } else {
        const pan = tag === 'spatula'
        line(31, 27, 55, 5, ink, 8)
        line(31, 27, 55, 5, pan ? '#c1482e' : '#c48d50', 5)
        line(30, 26, 54, 4, rim)
        shape([4, 33, 24, 14, 42, 29, 22, 49], ink)
        shape([6, 33, 24, 16, 39, 29, 22, 47], pan ? blade : '#ce6b2e')
        for (let i = 0; i < 5; i++) line(8 + 3 * i, 33 + 3 * i, 20 + 3 * i, 21 + 3 * i, pan ? night : clay, 2)
        line(22, 18, 37, 31, milk, 2)
      }
    })
  }
  function food(p: Pixels, x: number, y: number, w: number, key: string, stage = 'raw', cut = false) {
    stamp(p, 'food' + key + stage + cut, x, y, w, 96, 56, (b) => {
      const { ellipse, line, shape, rect, patch, path, rand } = b
      const raw = stage === 'raw',
        burned = stage === 'burn',
        glaze = stage === 'glaze'
      const meat = burned
        ? '#452027'
        : raw
          ? key === 'salmon'
            ? '#ff8a60'
            : '#e99380'
          : glaze
            ? '#a3351d'
            : '#d7772b'
      const edge = burned ? '#211421' : raw ? '#934f55' : '#8f351e'
      const bright = burned ? '#8c4733' : raw ? '#ffdbc2' : glaze ? '#ec853a' : '#ffd078'
      const white = burned ? '#572e30' : raw ? '#fff5de' : '#fadd96'
      const rind = burned ? '#292132' : raw ? '#677390' : '#b6581f'
      if (['eel', 'salmon', 'mackerel'].includes(key)) {
        const salmon = key === 'salmon',
          eel = key === 'eel'
        const outline = salmon
          ? [9, 31, 16, 21, 45, 9, 64, 12, 87, 28, 85, 38, 57, 46, 24, 46, 9, 40]
          : eel
            ? [4, 34, 13, 25, 56, 10, 81, 10, 93, 20, 91, 30, 66, 37, 26, 47, 13, 44]
            : [4, 34, 24, 21, 54, 10, 82, 11, 93, 18, 91, 29, 66, 39, 37, 43, 8, 42]
        shape(outline, ink)
        b.clip(outline, () => {
          rect(0, 4, 96, 48, rind)
          for (let i = 0; i < 40; i++) line(4 + i * 3, 47, 9 + i * 3, 32, '#23152556')
          const top = outline.map((v, i) => (i % 2 ? v - 5 : v))
          shape(top, edge)
          shape(
            top.map((v, i) => (i % 2 ? v - 2 : v)),
            meat
          )
          if (!raw && !burned) {
            for (let i = 0; i < 29; i++) {
              const xx = 13 + rand(70),
                yy = 37 - 0.26 * xx + rand(10) - 6
              ellipse(xx, yy, rand(5) + 2, 2, rand(2) ? '#fc9936' : '#ad411e')
            }
          }
          if (salmon) {
            for (let i = 0; i < 5; i++) {
              const xx = i * 12 + 13
              path([xx, 7, xx + 3, 20 - i, xx + 13, 28 - i, xx + 19, 42 - i], bright, 3)
              path([xx, 7, xx + 3, 20 - i, xx + 13, 28 - i, xx + 19, 42 - i], white)
            }
          }
          if (cut || !raw)
            for (let i = 0; i < (eel ? 6 : 4); i++) {
              const a = i * (eel ? 12 : 15) + 16,
                yy = 31 - Math.floor(a * 0.25)
              line(a - 5, yy - 6, a + 6, yy + 6, edge, eel ? 3 : 2)
              line(a - 4, yy - 8, a + 7, yy + 4, bright, 2)
            }
          if (!eel && !salmon) {
            shape([3, 32, 30, 15, 70, 5, 88, 14, 42, 25], rind)
            line(6, 31, 82, 11, white)
            patch(18, 13, 51, 9, ['#fff5cb7f', '#132544bc'], 46, 2)
          }
          patch(15, 11, 67, 28, [bright, edge, white, '#ffe37951'], 43, 2)
          line(10, 32, 65, 10, bright, 2)
          line(65, 10, 82, 12, white)
        })
        path(outline, ink)
      } else if (key === 'prawns') {
        for (const [xx, yy] of [
          [31, 24],
          [66, 31],
        ] as const) {
          for (let i = 0; i < 9; i++) {
            const a = -0.2 + i * 0.55,
              u = xx + Math.cos(a) * 13,
              v = yy + Math.sin(a) * 11
            const r = Math.round(10 - i * 0.6)
            ellipse(u, v, r + 1, r, edge)
            ellipse(u, v, r, r - 1, raw ? '#bb8b85' : meat)
            ellipse(u - 2, v - 2, r - 3, r - 4, bright)
            line(u - 2, v - r + 2, u + 2, v - r + 2, white)
          }
          shape([xx, yy - 12, xx + 6, yy - 21, xx + 10, yy - 14, xx + 20, yy - 16, xx + 13, yy - 5], edge)
          line(xx, yy - 12, xx + 8, yy - 17, bright, 2)
          if (!cut) {
            ellipse(xx + 16, yy, 2, 2, ink)
            line(xx + 22, yy - 2, xx + 30, yy - 11, edge)
          }
        }
      } else if (key === 'squid') {
        if (!raw || cut) line(5, 44, 93, 10, '#ffd577', 3)
        for (let i = 0; i < 5; i++) {
          const xx = i * 13 + 19,
            yy = 35 - i * 4
          ellipse(xx, yy, 11, 12, edge)
          ellipse(xx, yy - 1, 10, 11, raw ? '#f2cdba' : meat)
          ellipse(xx + 2, yy, 5, 7, edge)
          ellipse(xx + 3, yy, 3, 6, ink)
          line(xx - 8, yy - 5, xx - 3, yy - 10, white, 3)
          line(xx - 7, yy + 3, xx - 3, yy + 7, bright, 2)
        }
        for (let i = 0; i < 5; i++) line(75, 13 + i * 3, 91, 18 + i * 4, meat, 2)
      } else if (key === 'shells') {
        for (const [xx, yy] of [
          [27, 33],
          [65, 23],
        ] as const) {
          for (let i = 0; i < 8; i++) {
            const a = (i / 7) * Math.PI
            const u = xx + Math.cos(a) * 15,
              v = yy - 10 * Math.sin(a)
            line(u, v, xx, yy + 12, ink, 9)
            line(u, v, xx, yy + 12, raw ? '#9099b0' : white, 7)
            line(u, v, xx, yy + 12, '#50344984', 2)
          }
          rect(xx - 10, yy + 11, 21, 5, rind)
          if (cut || !raw) {
            ellipse(xx, yy, 12, 8, edge)
            ellipse(xx - 1, yy - 1, 10, 7, bright)
            ellipse(xx - 3, yy - 3, 6, 4, white)
            rect(xx + 4, yy, 8, 3, meat)
          }
        }
      } else if (key === 'corn') {
        if (!raw || cut) line(4, 43, 92, 15, rim, 3)
        for (let i = 0; i < 12; i++) {
          for (let j = 0; j < 4; j++) {
            const xx = i * 5 + 16 + j * 2,
              yy = 27 + j * 6 - i * 1.5
            ellipse(xx, yy, 4, 4, edge)
            ellipse(xx, yy - 1, 3, 3, burned ? meat : raw ? '#e6b94a' : '#f9a932')
            rect(xx - 1, yy - 2, 3, 1, bright)
          }
        }
      } else {
        const potato = key === 'potato'
        for (let i = 0; i < 3; i++) {
          const xx = i * 24 + 23,
            yy = [33, 22, 29][i]
          const pts = potato
            ? [xx - 15, yy + 7, xx + 4, yy - 13, xx + 13, yy - 9, xx + 9, yy + 8, xx - 13, yy + 11]
            : [
                xx - 15,
                yy - 3,
                xx + 5,
                yy - 12,
                xx + 17,
                yy - 4,
                xx + 17,
                yy + 6,
                xx - 4,
                yy + 15,
                xx - 15,
                yy + 8,
              ]
          shape(pts, edge)
          shape(
            pts.map((v, i) => (i % 2 ? v - 3 : v)),
            raw ? '#e8ba74' : meat
          )
          shape([xx - 14, yy - 6, xx + 5, yy - 14, xx + 14, yy - 7, xx - 5, yy + 1], white)
          patch(xx - 6, yy - 8, 13, 10, [bright, rind], 7)
        }
      }
      if (!raw && !burned)
        for (let i = 0; i < 16; i++) {
          const xx = rand(56) + 20,
            yy = 34 - xx * 0.23 + rand(12) - 7
          line(xx, yy, xx + 2, yy - 1, i % 3 ? '#659444' : '#e0e964', 2)
          rect(xx, yy - 1, 1, 1, '#fff9bd')
        }
    })
  }
  function side(p: Pixels, x: number, y: number, w: number, key: string) {
    const palette = {
      kelp: ['#143c32', '#548441', '#95b944'],
      radish: ['#b8772d', '#f1c14b', '#fff3a8'],
      kimchi: ['#973320', '#e65827', '#fcaa52'],
    }[key]
    if (!palette) return
    crockery(p, x, y, w, true)
    const n = w / 2
    for (let i = 0; i < w; i++) {
      const dx = p.rand(Math.round(w * 0.7)) - n * 0.7
      const l = key === 'kelp' ? 1 : Math.max(2, Math.round(w / 15))
      const dy = (p.rand(Math.round(w * 0.24)) - n * 0.14) * Math.sqrt(1 - (dx / n) ** 2)
      const xx = x + dx,
        yy = y + dy - w * 0.07
      p.line(xx - l, yy + l, xx + l, yy - l, palette[i % 2], l + 1)
      p.rect(xx, yy - l, 2, 1, palette[2])
    }
  }
  function specialty(b: Pixels, zone: number) {
    const { ellipse, line, path, shape, patch, rect, rand, pick } = b
    const sauce = (dark: string, bright: string) => {
      ellipse(75, 35, 41, 17, dark)
      for (let i = 0; i < 38; i++) {
        const x = rand(67) - 33
        ellipse(75 + x, 33 + (rand(25) - 12) * Math.sqrt(1 - (x / 36) ** 2), 11, 7, bright)
      }
      patch(41, 24, 68, 16, ['#ffe79480', '#5e191b60'], 63, 3, 2)
    }
    const yolk = (x: number, y: number) => {
      ellipse(x, y + 2, 14, 11, '#c95414')
      ellipse(x, y, 14, 10, '#ff9315')
      ellipse(x - 4, y - 4, 7, 3, '#ffbc27')
      rect(x - 9, y - 5, 5, 2, milk)
      rect(x - 3, y - 7, 3, 2, milk)
    }
    const stew = [0, 7, 12, 14, 18, 21].includes(zone)
    if (stew) sauce('#a5471d', zone === 14 ? '#964321' : zone === 18 ? '#87512c' : '#dd872e')
    const meat = (x: number, y: number, lean: string, edge: string, fat: string) => {
      const slice = [x - 10, y - 3, x + 2, y - 10, x + 11, y - 6, x + 10, y + 4, x - 3, y + 10, x - 10, y + 6]
      shape(slice, edge)
      shape(
        slice.map((v, i) => (i % 2 ? v - 3 : v)),
        lean
      )
      shape([x - 9, y - 6, x + 2, y - 12, x + 10, y - 9, x - 2, y - 2], fat)
      line(x - 8, y - 1, x - 4, y + 1, fat, 2)
      line(x + 3, y - 1, x + 8, y - 4, edge)
      rect(x - 1, y - 9, 4, 2, rim)
    }
    if ([0, 18, 21].includes(zone)) {
      for (let i = 0; i < 33; i++) {
        const xx = 44 + rand(57),
          yy = 20 + rand(26)
        const kelp = zone === 18
        const leaf = kelp ? '#386040' : zone === 21 ? '#dbad31' : '#8f9b3a'
        path([xx - 7, yy + 2, xx - 4, yy - 3, xx + 4, yy + 3, xx + 8, yy], kelp ? '#113937' : '#966727', 7)
        path([xx - 7, yy, xx - 4, yy - 5, xx + 4, yy + 1, xx + 8, yy - 2], leaf, 5)
        line(xx - 3, yy - 6, xx + 4, yy, kelp ? '#789840' : milk, 2)
      }
      for (let i = 0; i < 5; i++) {
        const x = 47 + 13 * i,
          y = 26 + ((i + 1) % 2) * 13
        if (zone === 21) {
          path([x - 4, y + 8, x + 4, y, x, y - 7, x + 6, y - 10], '#b05538', 11)
          path([x - 4, y + 6, x + 4, y - 2, x, y - 9, x + 6, y - 12], '#ffd8a4', 10)
          line(x - 2, y + 5, x + 5, y - 1, '#d8885e', 3)
          line(x - 2, y - 8, x + 6, y - 12, milk, 3)
        } else meat(x, y, '#ae4928', '#6b271b', '#e98c44')
      }
    } else if ([1, 7, 12].includes(zone)) {
      const pot = zone === 12,
        fold = zone === 7
      if (fold) patch(32, 21, 79, 22, ['#271e32', '#343d3b', '#563941'], 86, 6, 4)
      if (pot) for (let i = 0; i < 6; i++) meat(53 + i * 8, 22 + rand(17), '#f4d597', '#cf8035', milk)
      for (let i = 0; i < (pot ? 4 : 7); i++) {
        const x = pot ? 40 + i * 20 : 72 + Math.cos(i * 0.91) * 31
        const y = pot ? 42 + Math.sin(i) * 3 : 32 + Math.sin(i * 0.91) * 15
        ellipse(x, y + 2, 15, 8, pot ? '#733021' : '#a76231')
        ellipse(x, y, 14, 8, pot ? '#e58224' : '#fdb76e')
        ellipse(x - 2, y - 3, 13, 7, pot ? '#ffcc6a' : milk)
        if (fold) {
          shape([x - 14, y, x - 12, y - 14, x + 1, y - 6, x + 14, y - 13, x + 12, y], rim)
          ellipse(x, y - 2, 7, 6, '#ef8660')
          ellipse(x - 1, y - 3, 5, 4, '#ffc47a')
          line(x - 14, y - 13, x - 5, y - 2, milk, 2)
        } else
          for (let j = 0; j < 5; j++)
            line(x - 7 + 4 * j, y - 4, x - 9 + 4 * j, y - 9, pot ? '#99431f' : '#c78a54')
      }
    } else if (zone === 14) {
      for (let i = 0; i < 10; i++) {
        const x = 40 + rand(69),
          y = 20 + rand(25)
        line(x, y, x + 5, y + 9, '#53201e', 8)
        line(x - 1, y, x + 4, y + 9, '#efb657', 6)
        ellipse(x, y, 12, 8, '#401a22')
        ellipse(x, y - 3, 11, 7, '#824125')
        ellipse(x - 2, y - 5, 8, 5, '#a55124')
        line(x - 4, y - 8, x + 4, y - 2, rim, 2)
        line(x + 1, y - 8, x - 4, y - 2, rim, 2)
      }
    } else if ([8, 20].includes(zone)) {
      for (let i = 0; i < 9; i++) ellipse(72 + Math.cos(i) * 22, 32 + Math.sin(i) * 9, 19, 10, '#ffba28')
      ellipse(69, 29, 30, 15, '#ffebbd')
      if (zone === 20) food(b, 84, 32, 69, 'tofu', 'raw', true)
      yolk(zone === 8 ? 63 : 53, 26)
    } else if ([6, 9, 15].includes(zone)) {
      const tomato = zone === 15
      sauce('#8d361f', tomato ? '#ca3420' : '#ad5528')
      for (let i = 0; i < 8; i++) {
        const x = 42 + 18 * (i % 4) + 6 * Math.floor(i / 4),
          y = 22 + Math.floor(i / 4) * 17 + rand(5)
        if (tomato && i % 3 === 1) {
          ellipse(x, y, 13, 9, '#8e2216')
          ellipse(x, y - 2, 12, 8, '#f6571d')
          line(x - 6, y - 3, x + 3, y - 5, '#ffb035', 4)
          patch(x - 6, y - 6, 10, 5, [rim, milk], 5)
        } else if (zone === 9 && i % 2 === 0) meat(x, y, '#e3a23a', '#a14926', '#ffe28a')
        else {
          meat(x, y, tomato ? '#973521' : '#9a4027', '#632320', '#c5743a')
          if (zone === 9) {
            ellipse(x - 5, y + 1, 5, 4, '#f6dfa4')
            ellipse(x - 5, y + 1, 3, 2, '#c79459')
          }
        }
      }
    } else if ([10, 11].includes(zone)) {
      if (zone === 10) sauce('#984620', '#d47b1c')
      for (let i = 0; i < 6; i++) {
        const xx = 28 + i * 13,
          yy = 31 + rand(8)
        const char = zone === 11 && i > 2
        const cut = [xx, yy, xx + 13, yy - 15, xx + 22, yy - 11, xx + 12, yy + 10, xx + 2, yy + 9]
        shape(cut, clay)
        shape(
          cut.map((v, j) => (j % 2 ? v - 3 : v)),
          char ? '#8d281e' : '#dd7a22'
        )
        line(xx + 3, yy - 3, xx + 13, yy - 14, char ? '#eb8556' : rim, 3)
        patch(xx + 8, yy - 7, 7, 8, ['#f7c449', '#953925'], 11, 2, 2)
      }
    } else if (zone === 13) {
      patch(39, 22, 68, 24, ['#87312d', '#6d353c', '#f2b352', '#b83c27'], 152, 3, 2)
      line(80, 32, 109, 19, '#712f1d', 8)
      line(80, 32, 109, 19, '#ffdc9d', 6)
      for (const dy of [-3, 3]) ellipse(108, 19 + dy, 5, 4, milk)
      ellipse(65, 33, 25, 16, '#6e271d')
      ellipse(72, 30, 26, 13, '#80351c')
      ellipse(66, 28, 24, 15, '#be4e16')
      ellipse(62, 24, 19, 10, '#d66f24')
      ellipse(56, 22, 7, 3, rim)
      patch(46, 19, 37, 14, ['#af4219', '#f39d36', '#fece7f'], 59, 3, 2)
    } else if (zone === 16) {
      ellipse(74, 35, 49, 22, '#732427')
      ellipse(74, 30, 49, 21, '#d45418')
      ellipse(74, 28, 47, 20, '#ffac34')
      patch(35, 19, 75, 19, ['#853922', '#e6510f', '#ea7924', '#a53319'], 97, 8, 4)
      for (const [x, y] of [
        [36, 16],
        [102, 11],
        [31, 40],
        [105, 42],
      ] as const) {
        line(72, 27, x, y, '#87301b', 2)
        line(72, 26, x, y - 1, '#ffe272')
      }
    } else if (zone === 17 || zone === 23) {
      const strips = [
        ['#1e4e29', '#5e9f2e', '#cee441'],
        ['#b25624', '#f49d31', '#fee784'],
        ['#87271c', '#d33920', '#ffa541'],
      ]
      for (let i = 0; i < 48; i++) {
        const j = zone === 17 ? rand(2) : i % 3
        const x = zone === 17 ? 43 + rand(59) : 42 + j * 23 + rand(13),
          y = 22 + rand(24)
        const [edge, skin, light] = strips[j]
        path([x - 6, y + 4, x + 3, y - 1, x + 6, y - 7], edge, 6)
        path([x - 6, y + 3, x + 3, y - 2, x + 6, y - 8], skin, 4)
        line(x - 6, y + 2, x + 2, y - 3, light)
      }
    } else if (zone === 19) food(b, 76, 28, 99, 'mackerel', 'gold', true)
    else if (zone === 22) {
      sauce('#b45b21', '#fbb339')
      for (let i = 0; i < 14; i++) {
        const x = 42 + rand(62),
          y = 19 + rand(25)
        ellipse(x, y, 10, 6, pick(['#993220', '#d86a1f', '#f28c20']))
        ellipse(x, y - 1, 8, 5, '#ffce67')
      }
      for (let i = 0; i < 23; i++) {
        const x = 34 + rand(57),
          y = 20 + rand(27)
        line(x, y, x + rand(14) + 13, y - 3, pick(['#ffe683', '#fff2bd', '#ffbf46']), 2)
      }
    }
  }
  function bowl(
    p: Pixels,
    x: number,
    y: number,
    w: number,
    key: string,
    veg?: string,
    spice?: string | null,
    zone = 1
  ) {
    const local = key === 'local',
      soup = key === 'soup',
      broth = soup || (local && [0, 7, 12, 14, 18, 21].includes(zone))
    stamp(
      p,
      'bowl' + key + veg + spice + (local ? zone : soup && zone === 1 ? 'fish' : ''),
      x,
      y,
      w,
      146,
      94,
      (b) => {
        const { ellipse, line, rand, patch } = b
        crockery(b, 72, 39, 123, true, Number(!broth))
        if (key === 'empty') {
          patch(51, 34, 35, 7, ['#c25c34', '#fffede', '#709938'], 10, 3)
          return
        }
        ellipse(72, 38, 55, 22, broth ? '#af5323' : '#dec07d')
        ellipse(72, 35, 53, 22, broth ? '#dc802c' : milk)
        if (soup) {
          for (let j = 0; j < 12; j++) {
            const xx = 34 + rand(44),
              yy = 30 + rand(16)
            b.path(
              [
                xx,
                yy,
                xx + 6,
                yy - 3,
                xx + 15,
                yy + 1,
                xx + 19,
                yy + 1,
                xx + 31,
                yy - 4,
                xx + 36,
                yy + 2,
                xx + 40,
                yy + 1,
              ],
              '#f8d573',
              2
            )
          }
          for (let i = 0; i < 3; i++) {
            const xx = [52, 79, 91][i],
              yy = [37, 42, 26][i]
            ellipse(xx, yy, 10, 8, clay)
            ellipse(xx, yy - 3, 10, 9, '#ffc773')
            ellipse(xx - 2, yy - 4, 8, 7, milk)
            if (zone !== 1) ellipse(xx - 2, yy - 4, 5, 4, '#fc8f23')
            else patch(xx - 6, yy - 7, 9, 6, ['#be9771', '#f9dab3'], 5)
          }
        } else {
          patch(36, 22, 72, 28, ['#ffe8b5', '#eed4ac', '#ffffff'], 181, 3)
          if (local) specialty(b, zone)
          else if (key !== 'rice') food(b, 70, 29, 91, key, 'gold', true)
        }
        for (let i = 0; i < 18; i++) {
          const xx = rand(27) + 30,
            yy = rand(15) + 18
          line(xx, yy, xx - 3, yy + 4, i % 2 ? '#256039' : '#74a436', 4)
          line(xx, yy, xx - 3, yy + 4, '#cce651')
        }
        if (veg) side(b, 115, 51, 45, veg)
        if (spice && spice !== 'plain')
          patch(
            46,
            21,
            49,
            21,
            [{ chili: '#ce2416', pepper: '#39242a', vinegar: '#81302b' }[spice] ?? clay],
            spice === 'vinegar' ? 14 : 38,
            2,
            2
          )
        patch(43, 19, 55, 24, ['#95aa35', '#338643', '#fbf1b0'], 33, 3, 2)
      }
    )
  }
  function pan(
    p: Pixels,
    x: number,
    y: number,
    w: number,
    pan: Pan | null,
    flame: number,
    slot: number | null,
    moving: boolean
  ) {
    const burnt = pan && services.Galley.burnt(pan)
    const k = w / 192
    const { ellipse, halo, line, path, rect, rand } = p
    const disk = (dx: number, dy: number, a: number, b: number, c: string) =>
      ellipse(x + dx * k, y + dy * k, Math.round(a * k), Math.round(b * k), c)
    disk(0, 28, 89, 48, '#160e1fbf')
    disk(0, 22, 82, 49, black)
    disk(0, 19, 81, 48, '#474b54')
    disk(0, 17, 78, 48, '#121322')
    if (flame) {
      halo(x, y + k * 42, 75 * k, flame === 2 ? '#ff64047d' : '#3589ea52')
      for (let i = -71; i <= 71; i += 5) {
        const dx = x + i * k,
          dy = y + k * (64 - i * i * 0.006)
        const h = flame === 2 ? 18 : 10
        line(dx, dy, dx - 2 * k, dy - h * k, flame === 2 ? '#ff6416' : '#399ee6', 3)
        line(dx, dy, dx + 1, dy - h * k * 0.6, flame === 2 ? '#ffdc55' : '#a2efff', 2)
      }
    }
    for (const d of [-1, 1]) {
      const handle = [
        x + d * w * 0.37,
        y - 13 * k,
        x + d * w * 0.49,
        y - 10 * k,
        x + d * w * 0.49,
        y + 5 * k,
        x + d * w * 0.38,
        y + 9 * k,
      ]
      path(handle, ink, 8)
      path(handle, '#804a39', 5)
      path(handle, '#ce9967')
    }
    disk(0, 8, 79, 47, ink)
    disk(0, 6, 78, 47, '#735342')
    disk(0, 2, 79, 47, '#312a34')
    disk(0, 0, 79, 47, '#bb9375')
    disk(0, -2, 77, 46, '#63585a')
    disk(0, -2, 75, 45, ink)
    disk(0, 0, 73, 42, '#2b2c37')
    disk(0, 4, 69, 39, '#41363a')
    disk(0, 5, 64, 35, pan ? '#675040' : '#393439')
    for (let i = 0; i < 340; i++) {
      const a = rand(628) / 100,
        r = Math.sqrt(rand(100) / 100)
      const xx = x + Math.cos(a) * k * r * 67,
        yy = y + 4 * k + Math.sin(a) * k * r * 36
      rect(
        xx,
        yy,
        1 + rand(4),
        1,
        p.pick(pan ? ['#ffcd7640', '#26192b61', '#ffc95651'] : ['#f9ca8822', '#16192771', '#dec08017'])
      )
    }
    for (const j of [-1, 1]) {
      disk(68 * j, -7, 3, 2, '#888382')
      disk(68 * j, -8, 2, 1, rim)
    }
    for (let a = 2.1; a < 3.07; a += 0.013)
      rect(x + Math.cos(a) * 76 * k, y - Math.sin(a) * 45 * k - 1, 1, 1, rim)
    if (!pan) return
    const upside = 1 - pan.face
    const stage = burnt
      ? 'burn'
      : pan.heat[upside] >= services.Galley.target(pan, upside)
        ? 'gold'
        : pan.heat[upside]
          ? 'glaze'
          : 'raw'
    const hot = pan.heat[pan.face] >= services.Galley.target(pan, pan.face)
    for (let i = 0; i < 80; i++) {
      const a = rand(314) / 50
      const dx = Math.cos(a) * (rand(6) + 53),
        dy = Math.sin(a) * (rand(10) + 16) + 4
      disk(dx, dy, rand(3) + 1, 1, burnt ? '#211625' : hot ? '#f7bd4c' : '#b57f43')
      rect(x + dx * k, y + dy * k, 1, 1, hot ? milk : rim)
    }
    disk(0, 6, 52, 18, '#2a14249e')
    if (!moving) food(p, x, y, w * 0.65, pan.key, stage, true)
    if (burnt)
      for (let i = 0; i < 31; i++)
        rect(x + (rand(70) - 36) * k, y + (rand(24) - 12) * k, rand(3) + 1, rand(2) + 1, ink)
    if (slot !== null && pan.face) line(x + 24 * k, y - 16 * k, x + 20 * k, y - 12 * k, rim)
  }
  function till(p: Pixels, x: number, y: number, w: number) {
    stamp(p, 'till', x, y, w, 116, 85, (b) => {
      const { rect, shape, line, patch } = b
      rect(4, 65, 108, 17, ink)
      rect(5, 66, 106, 11, '#913c2c')
      rect(9, 68, 95, 2, '#c77243')
      rect(43, 69, 27, 4, black)
      shape([6, 65, 13, 16, 26, 9, 87, 9, 102, 16, 110, 65], ink)
      shape([8, 63, 15, 17, 27, 11, 86, 11, 101, 17, 108, 63], '#bb5534')
      rect(19, 6, 78, 31, ink)
      rect(21, 8, 73, 27, '#724235')
      rect(23, 10, 69, 23, '#173439')
      line(24, 11, 90, 11, '#5b7871')
      rect(17, 39, 56, 23, '#451f27')
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 3; j++) {
          const xx = 20 + i * 9,
            yy = 41 + 7 * j
          rect(xx, yy, 7, 5, i === 5 ? '#f6a53d' : '#d6b490')
          rect(xx, yy, 7, 1, rim)
          rect(xx + 2, yy + 2, 3, 1, umber)
        }
      rect(77, 39, 22, 23, '#4b2325')
      rect(79, 43, 18, 16, '#ea932d')
      rect(80, 43, 17, 2, rim)
      patch(15, 24, 89, 50, ['#f7e98824', '#25102326'], 100, 2)
    })
  }
  function apron(p: Pixels, x: number, y: number, w: number) {
    stamp(p, 'apron', x, y, w, 86, 119, (b) => {
      const { rect, path, line, shape, patch, ellipse } = b
      ellipse(46, 5, 4, 4, ink)
      ellipse(45, 4, 2, 2, rim)
      path([22, 41, 27, 18, 42, 7, 49, 7, 60, 21, 64, 48], ink, 7)
      path([22, 41, 27, 18, 42, 7, 49, 7, 60, 21, 64, 48], '#e4a05e', 4)
      path([5, 43, 16, 47, 20, 80, 8, 84], ink, 4)
      path([79, 45, 72, 48, 68, 80, 78, 85], ink, 4)
      const pts = [18, 31, 65, 31, 68, 59, 75, 66, 79, 110, 45, 115, 8, 111, 11, 68, 17, 60]
      shape(pts, ink)
      shape(
        pts.map((v, i) => (i % 2 ? v - 3 : v)),
        '#286777'
      )
      shape([18, 35, 22, 81, 14, 109, 31, 107, 25, 58], '#13394b')
      shape([55, 40, 64, 61, 72, 110, 62, 109, 53, 84], '#1d4254')
      line(19, 31, 65, 31, '#89bebe', 2)
      line(18, 110, 68, 110, '#b9c5ad')
      rect(24, 66, 37, 31, '#103244')
      rect(26, 68, 33, 27, '#327784')
      rect(26, 69, 33, 2, '#d8b181')
      patch(21, 36, 43, 70, ['#81c2b63a', '#172a3b3b'], 92, 2, 7)
      ellipse(40, 49, 13, 8, rim)
      shape([50, 49, 61, 41, 61, 57], rim)
      ellipse(33, 48, 2, 2, ink)
      kitchen(b, 63, 75, 37, 'spatula')
    })
  }
  function bite(p: Pixels, x: number, y: number, k: number, n: number, phase: number) {
    const { line, ellipse } = p
    const lift = Math.max(0, Math.sin((phase - 6) * 0.13))
    const a = x + (16 - 3 * lift) * k,
      b = y + (21 - 15 * lift) * k
    const elbow = x + 20 * k,
      base = y + 22 * k
    line(elbow, base, a, b, ink, Math.round(11 * k))
    line(elbow, base, a, b, coats[n], Math.round(8 * k))
    line(a, b, x - 3 * k, b - 4 * k, '#4b2824', 2)
    line(a, b - 4 * k, x - 2 * k, b - 5 * k, '#e6ba75')
    ellipse(a, b, Math.round(6 * k), Math.round(5 * k), ink)
    ellipse(a, b, Math.round(5 * k), Math.round(4 * k), '#f2ae7e')
    if (lift > 0.1) ellipse(x, b - 5 * k, Math.round(3 * k), Math.round(2 * k), '#ffecb6')
  }
  function simmer(p: Pixels, pot: Pot, key: string, zone: number, t: number) {
    const { x, y, w, sx, sy } = pot
    const { ellipse, line, rect, path } = p
    const k = w / 96
    const soup = key === 'soup'
    const local = key === 'local'
    const height = Math.round((1 - Math.cos(t * 0.14)) * 12 * k)
    const lift = Math.round(y - 2 * k - height)
    const xx = Math.round(x + Math.cos(t * 0.21) * 8 * k)
    const side = local && [1, 7, 12, 14].includes(zone)
    ellipse(x, y, Math.round(w * 0.31), Math.round(w * 0.12), '#541e1f')
    ellipse(x, y - 1, Math.round(w * 0.3), Math.round(w * 0.1), soup || side ? '#c47c2e' : '#cc501e')
    for (let i = 0; i < 18; i++) {
      const dx = ((i * 19) % 48) - 24
      const dy = ((i * 13) % 11) - 5
      rect(x + dx * k, y + dy * k, 3, 1, (t + i) % 5 === 0 ? '#ffe899' : '#ee9a41')
      if (i % 4 === 0) rect(x + dx * k, y + dy * k - 2, 3, 2, '#659935')
    }
    if (soup) {
      for (let i = 0; i < 6; i++) {
        const xx1 = xx + (i - 2) * 3 * k,
          r = Math.sin(t * 0.5 + i) * 2
        path(
          [xx1, lift - 4, xx1 + r, lift + height * 0.4, xx1 - r, y + 1, xx1 + 3, y + 3],
          i % 2 ? '#ffc750' : '#ffeb91',
          2
        )
      }
      for (let i = 0; i < 2; i++) {
        line(xx + 16 * k, lift - 3 - i * 5, x - 55 * k, lift - 10 - i * 6, ink, 4)
        line(xx + 16 * k, lift - 4 - i * 5, x - 55 * k, lift - 11 - i * 6, '#e78743', 2)
        line(xx + 16 * k, lift - 5 - i * 5, x - 55 * k, lift - 12 - i * 6, rim)
      }
      for (let j = 0; j < 3; j++) {
        const u = x + (j - 1) * 17 * k,
          v = y - 3 + Math.round(Math.sin(t * 0.28 + j))
        ellipse(u, v, 5, 4, '#a35425')
        ellipse(u, v - 1, 4, 4, '#ffcf72')
        ellipse(u - 1, v - 2, 3, 2, milk)
      }
    } else {
      line(xx, lift - 2, x - 42 * k, lift - 19 * k, black, 6)
      line(xx, lift - 3, x - 42 * k, lift - 20 * k, '#b7c7be', 3)
      line(x - 34 * k, lift - 17 * k, x - 55 * k, lift - 27 * k, clay, 6)
      ellipse(xx, lift, Math.round(16 * k), Math.round(6 * k), ink)
      ellipse(xx, lift - 1, Math.round(15 * k), Math.round(5 * k), '#8f9c9c')
      ellipse(xx, lift - 2, Math.round(14 * k), Math.round(4 * k), '#50383c')
      if (!local) food(p, xx, lift - 5, 41 * k, key, 'gold', true)
      else if (side) {
        for (let i = 0; i < 3; i++) {
          const dx = xx + (i - 1) * 9 * k
          ellipse(dx, lift - 6, Math.round(7 * k), Math.round(5 * k), zone === 14 ? '#913c24' : '#e6a651')
          ellipse(dx - 2, lift - 8, Math.round(5 * k), Math.round(3 * k), zone === 14 ? '#db9148' : milk)
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const dx = xx + (((i * 9) % 23) - 11) * k
          ellipse(
            dx,
            lift - 6 - (i % 2) * 3,
            Math.round(6 * k),
            Math.round(4 * k),
            zone === 8 ? '#ffb122' : i % 3 ? '#d8701f' : '#6c8b33'
          )
          rect(dx - 2, lift - 10, 3, 1, rim)
        }
      }
      if (height > 6 && t % 7 < 5) rect(xx + 4, lift + 5 + (t % 7) * 2, 2, 3, '#ed8725')
    }
    const u = x - 39 * k,
      v = lift - (soup ? 12 : 20) * k
    const ex = sx + (u - sx) * 0.54 + (sy - v) * 0.18,
      ey = sy + (u - sx) * 0.4 - (sy - v) * 0.49
    const wristX = u + (ex - u) * 0.15,
      wristY = v + (ey - v) * 0.15
    const sleeve = [sx, sy, ex, ey, wristX, wristY]
    path(sleeve, ink, Math.round(22 * k))
    path(sleeve, '#ba967e', Math.round(18 * k))
    path([sx - 3 * k, sy - 2 * k, ex - k, ey - 2 * k, wristX - k, wristY], '#f4e4c6', Math.round(14 * k))
    line(sx - 3 * k, sy - 7 * k, ex - 3 * k, ey - 7 * k, milk, Math.round(4 * k))
    line(ex - 4 * k, ey - 6 * k, wristX - 4 * k, wristY, milk, Math.round(5 * k))
    line(ex - 6 * k, ey - 4 * k, ex - 7 * k, ey + 2 * k, '#c9aa93', Math.round(2 * k))
    const cx = u + (ex - u) * 0.34,
      cy = v + (ey - v) * 0.34
    line(cx - 8 * k, cy - 3 * k, cx + 7 * k, cy + 2 * k, '#987163', Math.round(5 * k))
    line(cx - 8 * k, cy - 4 * k, cx + 7 * k, cy + k, milk, Math.round(3 * k))
    ellipse(u, v, Math.round(10 * k), Math.round(9 * k), ink)
    ellipse(u, v - 1, Math.round(9 * k), Math.round(8 * k), '#eb996a')
    rect(u - 7 * k, v - 5 * k, 10 * k, 3 * k, '#ffdc9f')
    line(u + 1, v + 4, u + 3, v + 1, '#af5233', 2)
    line(u - 3, v + 4, u - 2, v + 1, '#b96446')
  }
  function shaker(p: Pixels, x: number, y: number, w: number, kind: string) {
    stamp(p, 'shaker' + kind, x, y, w, 52, 68, (b) => {
      const { rect, ellipse, patch, line, shape } = b
      ellipse(26, 60, 23, 5, '#160e2096')
      if (kind === 'plain') {
        crockery(b, 26, 48, 38, true)
        ellipse(26, 47, 13, 4, '#f7e2ba')
        line(38, 41, 13, 18, ink, 6)
        line(38, 40, 13, 17, '#fff4d1', 4)
        ellipse(34, 42, 9, 5, '#435f7a')
        ellipse(34, 40, 8, 4, milk)
        ellipse(34, 40, 6, 2, '#caa06f')
        line(11, 17, 25, 30, '#4798a1')
      } else if (kind === 'vinegar') {
        ellipse(26, 54, 16, 7, black)
        rect(10, 28, 33, 27, black)
        ellipse(26, 31, 16, 11, black)
        rect(12, 29, 29, 24, '#733021')
        ellipse(26, 52, 14, 6, '#542423')
        ellipse(26, 30, 14, 9, '#ae5326')
        rect(19, 9, 15, 17, ink)
        rect(21, 12, 11, 15, '#844025')
        rect(20, 22, 4, 12, '#ffaa43')
        rect(18, 6, 16, 6, ink)
        rect(18, 6, 16, 4, '#c2472c')
        rect(20, 6, 8, 2, rim)
        line(21, 8, 12, 3, ink, 4)
        line(21, 8, 12, 3, '#f17a38', 2)
        rect(12, 36, 29, 12, '#e8ba66')
        shape([26, 34, 33, 42, 26, 50, 19, 42], clay)
        rect(15, 29, 3, 23, '#ffe39a9e')
        rect(29, 14, 2, 7, '#e2b661')
        rect(34, 28, 4, 23, '#2710224a')
      } else if (kind === 'chili') {
        crockery(b, 26, 46, 42, true, 1)
        ellipse(26, 45, 17, 7, '#b0130a')
        patch(14, 41, 24, 8, ['#871414', '#ff790e', '#ffbe32'], 45, 3, 2)
        line(30, 43, 43, 19, ink, 5)
        line(30, 42, 43, 18, '#e99747', 3)
        line(29, 41, 42, 17, rim)
        ellipse(27, 41, 8, 4, clay)
        ellipse(27, 40, 7, 4, '#e5360d')
        patch(21, 38, 12, 4, ['#ff800c', rim], 11)
      } else {
        rect(9, 26, 34, 33, black)
        ellipse(26, 26, 16, 8, ink)
        rect(11, 28, 30, 29, '#afaba1')
        rect(13, 32, 26, 22, '#87765d')
        patch(14, 32, 24, 22, ['#ffe58783', '#231327bb'], 87, 2)
        rect(13, 35, 27, 4, '#ecd099')
        rect(13, 37, 27, 2, clay)
        rect(14, 29, 3, 25, '#fff1c480')
        rect(30, 31, 6, 23, '#27213938')
        rect(14, 16, 24, 9, ink)
        rect(16, 15, 20, 8, '#68808b')
        rect(17, 15, 7, 6, '#efd193')
        ellipse(26, 15, 11, 3, milk)
        for (let j = 0; j < 4; j++) rect(19 + j * 4, 14, 2, 2, ink)
      }
    })
  }
  return Object.freeze({
    wood,
    metal,
    board,
    shop,
    person,
    gull,
    frozen,
    crockery,
    kitchen,
    food,
    pan,
    bowl,
    side,
    till,
    apron,
    bite,
    simmer,
    shaker,
    bottle,
  })
}

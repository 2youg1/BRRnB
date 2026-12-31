const ink = '#18192d',
  cream = '#fff1c7',
  brass = '#bb6433',
  gold = '#ffbd36',
  red = '#e24234',
  rose = '#ff7b70'
const pink = '#ffd6ad',
  blue = '#458dd5',
  navy = '#224783',
  ice = '#9de5ed',
  snow = '#fffcf1',
  lilac = '#d1b5ff',
  purple = '#743f97'
const herb = '#2b8254',
  pea = '#81bb44',
  lime = '#d6e972',
  ocean = '#1b6572',
  mint = '#62d6ac',
  wine = '#8d3433',
  soy = '#833e26',
  tan = '#e8994c',
  ash = '#697890',
  smoke = '#b0c0cf'
const printCache = new Map<string, string>()
const rasterCache = new Map<string, string>()
const colors = new Map<string, number>()
let stamps: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; image: ImageData } | undefined
function gridToImage(grid: string[][]) {
  if (!stamps) {
    const canvas = document.createElement('canvas')
    canvas.width = 36
    canvas.height = 32
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return ''
    const image = ctx.createImageData(36, 32)
    stamps = { canvas, ctx, image }
  }
  const { canvas, ctx, image } = stamps
  const pixels = image.data
  pixels.fill(0)
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 36; x++) {
      const c = grid[y][x] || ((grid[y][x - 1] || grid[y][x + 1] || grid[y - 1]?.[x] || grid[y + 1]?.[x]) && ink)
      if (!c) continue
      let rgb = colors.get(c)
      if (rgb === undefined) {
        rgb = parseInt(c.slice(1), 16)
        colors.set(c, rgb)
      }
      const i = (y * 36 + x) * 4
      pixels[i] = rgb >> 16
      pixels[i + 1] = (rgb >> 8) & 255
      pixels[i + 2] = rgb & 255
      pixels[i + 3] = 255
    }
  ctx.putImageData(image, 0, 0)
  return '<img alt="" aria-hidden="true" class="al-print" src="' + canvas.toDataURL() + '">'
}
export const svg = (name: string, size: string, drawing: string) =>
  '<svg class="' +
  name +
  '" aria-hidden="true" viewBox="0 0 ' +
  size +
  '" shape-rendering="crispEdges">' +
  drawing +
  '</svg>'
export const rails = (x: number, y: number, w: number, h: number) =>
  'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'z'
export function art(item: { icon?: string; id: string } | null, quick = false) {
  if (!item) return ''
  const key = item.icon || item.id
  const raster = quick === true && typeof document !== 'undefined'
  const cached = (raster ? rasterCache : printCache).get(key)
  if (cached !== undefined) return cached
  const grid = Array.from({ length: 32 }, () => Array<string>(36))
  const r = (x: number, y: number, w: number, h: number, c: string | undefined) => {
    for (let k = Math.max(0, y); k < Math.min(y + h, 32); k++)
      grid[k].fill(c ?? '', Math.max(x, 0), Math.min(x + w, 36))
  }
  const b = (x: number, y: number, w: number, h: number, c: string | undefined, n = 1) => {
    r(x + n, y, w - 2 * n, h, c)
    r(x, y + n, w, h - 2 * n, c)
  }
  const o = (x: number, y: number, rx: number, ry: number, c: string | undefined) => {
    for (let j = -ry; j <= ry; j++) {
      const u = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.22)) ** 2))
      r(x - u, y + j, 2 * u + 1, 1, c)
    }
  }
  const dab = (c: string, ...points: number[][]) => {
    for (const [x, y, w = 1, h = 1] of points) r(x, y, w, h, c)
  }
  const box = (x: number, y: number, w: number, h: number, hi: string, c: string, lo: string) => {
    b(x, y, w, h, lo)
    b(x, y, w - 1, h - 2, c)
    r(x + 1, y, w - 2, 1, hi)
    r(x, y + 1, 1, h - 4, hi)
    r(x + 1, y + 1, 1, 2, hi)
  }
  const ball = (x: number, y: number, u: number, v: number, hi: string, c: string, lo: string) => {
    o(x, y, u, v, lo)
    o(x - 1, y - 1, u - 1, v - 1, c)
    dab(hi, [x - u + 1, y - 2, 1, 2], [x - u + 2, y - 3, 2])
  }
  const leaf = (x: number, y: number, dir = 1, c = pea) => {
    r(x, y, 1, 4, herb)
    for (let i = 1; i < 6; i++) {
      r(x + dir * i, y + 1 - i, 1, 4, herb)
      r(x + dir * i, y - i, 1, i < 5 ? 3 : 2, c)
    }
    r(x + dir * 6, y - 5, 1, 2, c)
    dab(lime, [x + dir * 2, y - 1], [x + dir * 3, y - 3])
  }
  const fleck = (x: number, y: number, c: string, n = 1) =>
    dab(c, [x, y, n, 2], [x + 2, y + 3, 2], [x + 5, y + 1, 2], [x + 7, y + 4, 1, 2], [x + 3, y + 5, n])
  const fried = (x: number, y: number) => {
    o(x, y, 6, 4, cream)
    b(x - 4, y - 5, 7, 4, snow)
    b(x - 5, y - 2, 10, 5, snow)
    b(x - 2, y - 3, 5, 5, tan)
    b(x - 2, y - 3, 5, 4, gold)
    r(x - 1, y - 3, 2, 1, cream)
  }
  const fish = (x: number, y: number, c = blue, color = ice) => {
    dab(c, [x + 6, y - 1, 3, 3], [x + 8, y - 2, 2, 5], [x + 10, y - 3, 1, 7], [x - 2, y - 5, 4, 3])
    o(x, y, 7, 4, navy)
    o(x, y, 7, 3, c)
    b(x - 6, y, 12, 4, color)
    dab(snow, [x - 5, y + 2, 8], [x - 6, y - 2, 3, 3], [x + 1, y - 2, 4])
    dab(ink, [x - 5, y - 2, 2, 2], [x - 2, y, 1, 2])
    r(x + 1, y, 3, 1, c)
  }
  const loaf = (x: number, y: number, c = tan, lo = soy) => {
    box(x, y, 20, 10, pink, c, lo)
    for (let i = 0; i < 3; i++) {
      dab(lo, [x + 4 + i * 5, y + 1, 2, 3], [x + 3 + i * 5, y + 3, 2, 2])
      dab(cream, [x + 2 + i * 5, y + 2], [x + 5 + i * 5, y + 6, 2])
    }
  }
  const tape = (x: number, y: number, w: number, c: string, strip = cream) => {
    r(x, y, w, 4, c)
    r(x + 1, y + 1, 3, 1, strip)
    r(x + 5, y + 1, w - 6, 1, strip)
  }
  const wrapped = (c: string, lo: string, hi: string, wide = 16) => {
    const x = 18 - wide / 2
    box(x, 4, wide, 24, hi, c, lo)
    for (const i of [3, 26]) {
      r(x - 1, i, wide + 2, 3, lo)
      r(x - 1, i, wide + 2, 1, hi)
      for (let j = x; j <= x + wide; j += 3) r(j, i, 1, 2, c)
    }
    dab(hi, [x + 2, 8, 1, 6], [x + 1, 21, 1, 3], [x + wide - 2, 19, 1, 5])
    b(13, 8, 10, 5, cream)
    r(15, 10, 6, 1, lo)
  }
  const jar = (c: string, lo: string, hi: string, width = 14, y = 9) => {
    const x = 18 - width / 2
    box(x, y, width, 29 - y, hi, c, lo)
    box(x + 1, y - 3, width - 2, 4, snow, hi, lo)
    r(x + 2, y + 3, width - 4, 13, cream)
    r(x + 3, y + 4, width - 6, 2, c)
    r(x + 4, y + 13, width - 8, 1, lo)
  }
  const bottle = (c: string, lo: string, hi: string, cap = red, w = 12) => {
    box(15, 2, 6, 4, cream, cap, lo)
    r(15, 6, 6, 4, hi)
    r(19, 6, 2, 3, c)
    b(13, 8, 10, 5, c)
    const x = 18 - w / 2
    box(x, 10, w, 19, hi, c, lo)
    r(x + 1, 14, w - 2, 10, cream)
    r(x + 1, 14, w - 2, 2, cap)
    r(x + 2, 22, w - 4, 1, c)
    dab(snow, [x + 2, 11, 2], [15, 7], [x + 1, 25, 1, 2])
  }
  const can = (c: string, lo: string, hi: string) => {
    box(11, 6, 14, 22, hi, c, lo)
    box(11, 5, 14, 4, snow, smoke, ash)
    b(12, 26, 12, 3, smoke)
    r(13, 26, 10, 1, snow)
    r(14, 6, 4, 1, ash)
    r(13, 10, 1, 14, hi)
    b(14, 11, 8, 4, cream)
    r(15, 12, 6, 1, lo)
  }
  const tray = (c: string, lo: string, hi: string) => {
    box(2, 10, 32, 19, hi, c, lo)
    b(3, 8, 30, 18, lo)
    b(4, 9, 28, 15, cream)
    b(5, 10, 14, 13, snow)
    for (const t of [0, 1]) fleck(6 + t * 4, 11 + t * 5, cream)
    b(19, 10, 12, 13, tan)
    r(18, 10, 1, 12, lo)
    dab(hi, [4, 25, 27], [5, 27, 7])
    b(21, 26, 8, 2, cream)
    r(23, 26, 4, 1, lo)
  }
  const greens = (x: number, y: number) => {
    for (const [u, v] of [
      [x - 3, y + 1],
      [x, y - 1],
      [x + 3, y + 1],
    ] as const) {
      b(u - 2, v - 2, 5, 6, herb)
      b(u - 2, v - 2, 4, 4, pea)
      r(u - 1, v - 2, 2, 1, lime)
    }
  }
  const stewed = (c: string, lo: string, hi: string) => {
    for (const [x, y] of [
      [23, 13],
      [28, 15],
      [23, 18],
      [27, 20],
      [21, 21],
    ] as const) {
      b(x - 2, y - 2, 5, 5, lo)
      b(x - 2, y - 2, 4, 4, c)
      r(x - 1, y - 2, 2, 1, hi)
    }
  }
  const belt = (c: string, lo: string) => {
    r(7, 8, 4, 18, c)
    r(7, 26, 4, 3, lo)
    r(7, 8, 1, 17, cream)
    dab(cream, [9, 10, 1, 3], [9, 15], [9, 17, 1, 2], [9, 22, 1, 2])
  }

  const triangle = (x: number, y: number, c = snow) => {
    for (let i = 0; i < 7; i++) {
      const u = 1 + Math.floor(i * 0.8)
      r(x - u, y + i, 1 + 2 * u, 2, cream)
      r(x - u, y + i, 2 * u, 1, c)
    }
    r(x - 2, y + 4, 5, 4, ink)
    r(x - 1, y + 5, 1, 2, ocean)
    r(x - 2, y + 2, 1, 1, smoke)
  }
  const mushroom = (x: number, y: number) => {
    b(x - 2, y, 5, 6, pink)
    b(x - 4, y - 3, 9, 6, soy, 2)
    b(x - 3, y - 4, 7, 5, brass)
    dab(cream, [x - 2, y - 2, 5], [x, y - 3, 1, 3], [x - 1, y + 3, 1, 2])
  }
  const bowl = (c: string, lo: string, hi: string, filling: string) => {
    box(9, 18, 18, 11, hi, c, lo)
    box(6, 15, 24, 10, hi, c, lo)
    b(4, 12, 28, 9, lo, 2)
    b(5, 12, 26, 7, hi, 2)
    b(6, 11, 24, 7, filling, 2)
    dab(hi, [10, 21, 3, 2], [14, 25, 5], [24, 22, 2])
  }
  const carton = (c: string, lo: string, hi: string) => {
    b(10, 9, 17, 20, lo)
    r(10, 9, 13, 19, c)
    b(12, 3, 11, 4, lo)
    r(13, 4, 9, 1, hi)
    r(12, 6, 12, 3, hi)
    r(11, 7, 14, 2, hi)
    r(24, 8, 2, 1, lo)
    r(11, 10, 11, 14, snow)
    r(13, 12, 7, 2, c)
    dab(hi, [11, 26, 5], [18, 26, 2], [24, 12, 2], [24, 14, 2], [24, 18, 2, 4])
  }
  const roll = (color: string, lo: string, hi: string) => {
    box(4, 11, 27, 15, hi, color, lo)
    r(3, 11, 2, 15, lo)
    r(31, 11, 2, 15, lo)
    for (let i = 12; i < 26; i += 3) dab(hi, [3, i, 2], [31, i, 2])
    b(7, 13, 12, 8, cream)
    dab(lo, [8, 15, 9, 2], [8, 18, 3], [12, 18, 4], [8, 22, 17])
    dab(hi, [11, 23, 16], [21, 13, 8])
  }
  const swatches: [string, string, string][] = [
    [red, wine, rose],
    [tan, brass, gold],
    [gold, tan, cream],
    [pea, herb, lime],
    [herb, ocean, mint],
    [mint, ocean, ice],
    [blue, navy, ice],
    [navy, ink, blue],
    [purple, navy, lilac],
    [wine, soy, red],
    [pink, rose, cream],
    [ice, blue, snow],
    [brass, soy, tan],
    [soy, ink, brass],
    [lilac, purple, snow],
    [rose, wine, pink],
    [cream, tan, snow],
    [ash, ink, smoke],
  ]
  const nr = Number(key.slice(1))
  const flakes = (x: number, y: number, c: string, hi: string) => {
    for (let i = 0; i < 7; i++) {
      const px = x + ((i * 7 + nr) % 10),
        py = y + ((i * 3 + nr) % 7)
      b(px, py, 4, 4, c)
      r(px + 1, py, 2, 1, hi)
    }
  }
  const drum = (x: number, y: number) => {
    ball(x, y, 4, 4, pink, tan, soy)
    r(x + 3, y - 3, 4, 2, cream)
    r(x + 6, y - 4, 2, 4, cream)
  }
  const bread = (x: number, y: number, c: string, lo: string) => {
    ball(x, y, 7, 5, cream, c, lo)
    r(x - 4, y - 2, 3, 1, cream)
    r(x + 1, y, 2, 1, cream)
  }
  const pouch = (c: string, lo: string, hi: string) => {
    box(6, 7, 24, 22, hi, c, lo)
    r(8, 9, 20, 2, hi)
    b(8, 12, 20, 12, snow)
    r(7, 26, 20, 1, lo)
  }
  const skewer = (c: string, hi: string) => {
    r(17, 2, 2, 28, tan)
    for (let i = 0; i < 3; i++) ball(18, 8 + i * 6, 4, 4, hi, c, brass)
  }
  const cup = (c: string, lo: string, hi: string) => {
    box(9, 10, 18, 19, hi, c, lo)
    box(7, 8, 22, 8, hi, c, lo)
    r(20, 2, 2, 8, lo)
    box(6, 7, 24, 5, snow, hi, lo)
    b(12, 14, 12, 7, cream)
    for (let i = 0; i < 5; i++) r(11 + i * 3, 23 + (i % 2), 2, 2, ink)
  }
  const winterEdition = () => {
    const pack = (ids: number[], start: number) => swatches[ids[nr - start]]
    const t = nr % 3
    const medallion = (x: number, y: number, c: string, lo: string, hi: string) => {
      b(x - 3, y - 3, 7, 7, lo, 2)
      b(x - 3, y - 3, 6, 6, c, 2)
      dab(hi, [x - 1, y - 2, 2], [x - 2, y - 1], [x + 1, y + 1])
    }
    const stripes = (x: number, y: number, c: string, n = 4) => {
      for (let i = 0; i < n; i++) dab(c, [x + i * 2, y + ((i + nr) % 3), 1, 3])
    }
    const cut = (x: number, y: number, c: string, lo: string, hi: string) => {
      for (let i = 0; i < 3; i++) {
        const v = x + i * 4,
          u = y + (i % 2) * 2
        box(v, u, 7, 9, hi, c, lo)
        dab(hi, [v + 1, u + 3, 2], [v + 2, u + 4, 3])
      }
    }
    const patty = (x: number, y: number, c: string, lo: string) => {
      ball(x, y, 6, 4, cream, c, lo)
      dab(lo, [x - 3, y, 2], [x - 1, y - 2, 2], [x + 2, y - 1, 1, 2])
    }
    const spiral = (x: number, y: number, c: string) => {
      dab(
        c,
        [x - 4, y - 3, 7],
        [x - 5, y - 2, 2, 5],
        [x - 4, y + 3, 8],
        [x + 3, y - 2, 2, 5],
        [x - 2, y - 1, 5],
        [x - 2, y, 2, 2],
        [x - 1, y + 1, 3]
      )
    }
    const citrus = (x: number, y: number, c: string, lo: string, hi: string) => {
      ball(x, y, 6, 6, hi, c, lo)
      dab(cream, [x - 4, y, 9], [x, y - 4, 1, 9], [x - 3, y - 3], [x + 3, y + 3], [x - 3, y + 3], [x + 3, y - 3])
    }
    const fresh = (hi = snow, c = smoke, lo = ash) => {
      box(3, 8, 30, 19, hi, c, lo)
      b(5, 10, 26, 14, ink)
    }
    const noodles = (x: number, y: number, c = gold) => {
      for (let i = 0; i < 4; i++) {
        r(x + (i % 2), y + i * 2, 12, 2, c)
        dab(cream, [x + 1 + (i % 2), y + i * 2, 4], [x + 6 + (i % 3), y + i * 2 + 1, 4])
      }
    }
    const bunch = (x: number, y: number, c: string, hi: string, lo: string) => {
      for (let i = 0; i < 3; i++) ball(x + i * 7, y + (i === 1 ? 3 : -2), 4, 4, hi, c, lo)
      dab(herb, [x, y - 6, 2, 2], [x + 6, y - 1, 3], [x + 14, y - 7, 2, 3])
    }
    const grains = (c: string, lo: string, hi: string) => {
      pouch(c, lo, hi)
      flakes(11, 14, lo, hi)
      fleck(16, 16, c, t + 1)
      tape(9, 9, 18, lo)
    }
    if (key[0] === 'b') {
      const [c, lo, hi] = pack(
        [13, 0, 6, 4, 7, 3, 4, 1, 2, 0, 5, 6, 9, 1, 12, 4, 7, 2, 0, 12, 16, 3, 10, 1, 0, 9, 4, 12, 8, 6, 5, 7],
        33
      )
      if ([36, 39, 41, 43, 44, 45, 46, 47, 53].includes(nr)) {
        bowl(c, lo, hi, nr === 41 ? gold : nr === 43 ? pink : cream)
        if (![39, 46, 47, 53].includes(nr)) noodles(12, 10)
        if (nr === 36) {
          flakes(9, 11, herb, pea)
          cut(14, 10, tan, soy, pink)
        }
        if (nr === 39) {
          cut(11, 9, brass, soy, tan)
          stripes(15, 12, ink)
        }
        if (nr === 41) {
          cut(9, 10, rose, wine, pink)
          greens(24, 12)
        }
        if (nr === 43) {
          ball(13, 12, 4, 4, cream, rose, wine)
          medallion(23, 12, pink, tan, snow)
        }
        if (nr === 44) bunch(11, 11, cream, ice, smoke)
        if (nr === 45) spiral(15, 13, brass)
        if (nr === 46) {
          cut(11, 9, soy, wine, tan)
          stripes(14, 9, gold)
        }
        if (nr === 47) {
          flakes(11, 10, navy, ink)
          fleck(14, 12, brass)
        }
        if (nr === 53) {
          greens(20, 11)
          fried(13, 12)
        }
        fleck(11, 12, herb)
        return
      }
      if (nr === 64) box(3, 4, 30, 14, cream, brass, soy)
      tray(c, lo, hi)
      if (nr === 33 || nr === 34 || nr === 58) {
        cut(17, 12, nr === 34 ? red : brass, nr === 58 ? wine : soy, pink)
        if (nr === 34) fried(13, 15)
        if (nr === 33) fleck(7, 14, brass)
        if (nr === 58) drum(14, 16)
      } else if (nr === 35 || nr === 62) {
        greens(26, 15)
        fish(15, 17, nr === 35 ? navy : smoke, nr === 35 ? ice : snow)
      } else if (nr === 37) {
        for (const x of [10, 18, 26]) for (const y of [13, 20]) medallion(x, y, snow, ink, gold)
      } else if (nr === 38 || nr === 40 || nr === 50 || nr >= 57) {
        stewed(nr === 50 ? gold : nr === 60 ? pink : tan, brass, cream)
        if (nr === 38) fleck(21, 13, herb, 2)
        if (nr === 40) {
          greens(12, 13)
          medallion(13, 19, tan, wine, lime)
        }
        if (nr === 50) {
          fleck(13, 11, gold, 2)
          stripes(18, 16, red)
        }
        if (nr === 57) {
          greens(12, 14)
          fleck(12, 15, red, 3)
          fried(19, 17)
        }
        if (nr === 59) {
          fried(21, 17)
          fleck(22, 12, herb, 2)
        }
        if (nr === 60) {
          cut(16, 14, pink, brass, gold)
          greens(14, 15)
        }
        if (nr === 61) {
          mushroom(23, 13)
          mushroom(17, 18)
        }
        if (nr === 63) {
          fleck(7, 13, purple)
          greens(24, 16)
        }
        if (nr === 64) {
          drum(23, 15)
          fried(12, 14)
          belt(red, wine)
        }
      } else if (nr === 42) {
        flakes(6, 11, cream, tan)
        flakes(19, 11, tan, pink)
        fleck(20, 12, red, 2)
      } else if (nr === 48) {
        for (let i = 0; i < 2; i++) {
          triangle(12 + i * 12, 12, lime)
          r(9 + i * 12, 18, 6, 3, herb)
        }
      } else if (nr === 49) {
        noodles(7, 13)
        patty(24, 16, tan, soy)
        fleck(21, 14, ink)
      } else if (nr === 51) {
        ball(17, 16, 12, 7, gold, tan, brass)
        fleck(11, 12, red, 2)
        fleck(17, 14, cream, 2)
        stripes(15, 13, pea)
      } else if (nr === 52) {
        patty(13, 14, tan, brass)
        patty(23, 17, tan, brass)
        cut(12, 16, rose, wine, pink)
      } else if (nr === 54) {
        cut(8, 12, rose, wine, cream)
        greens(26, 17)
      } else if (nr === 55) {
        patty(13, 17, gold, tan)
        patty(20, 14, gold, tan)
        r(26, 11, 3, 11, snow)
      } else if (nr === 56) {
        medallion(25, 15, gold, tan, cream)
        bread(13, 16, cream, brass)
      }
      return
    }
    if (key[0] === 'n') {
      const [c, lo, hi] = pack(
        [4, 3, 17, 16, 1, 12, 2, 0, 9, 5, 7, 0, 3, 0, 9, 5, 9, 0, 16, 2, 7, 1, 16, 6, 4, 13, 1, 0, 12, 8, 4, 9],
        33
      )
      if ([37, 42, 47, 48, 53, 57, 61].includes(nr)) {
        box(8, 9, 20, 20, hi, c, lo)
        box(6, 6, 24, 11, hi, c, lo)
        box(5, 5, 26, 5, snow, hi, lo)
      } else if ([36, 38, 43, 44, 45, 50, 56, 64].includes(nr)) {
        box(3, 9, 30, 18, hi, c, lo)
        tape(3, 8, 30, hi, lo)
      } else wrapped(c, lo, hi, 20 + t * 2)
      b(10, 13, 17, 12, lo, 2)
      noodles(11, 15, nr % 2 ? gold : tan)
      if ([33, 35, 46, 47, 49, 50, 58, 64].includes(nr)) cut(11, 12, brass, soy, pink)
      else if ([36, 38].includes(nr)) mushroom(19, 14)
      else if ([37, 39, 42].includes(nr)) fish(16, 16, nr === 39 ? blue : rose, pink)
      else if ([45, 48, 54, 56, 61].includes(nr)) fried(17, 15)
      else if ([34, 52, 57, 63].includes(nr)) greens(17, 15)
      else if ([40, 41, 44, 60, 62].includes(nr)) medallion(17, 15, red, wine, rose)
      else flakes(12, 11, lo, hi)
      stripes(15, 20, nr % 2 ? red : herb, 3)
      dab(hi, [9 + t, 9, 3], [18 + (nr % 5), 25, 4])
      return
    }
    if (key[0] === 'v') {
      const [c, lo, hi] = pack(
        [
          5, 11, 6, 11, 9, 8, 3, 14, 2, 9, 1, 10, 1, 12, 3, 2, 9, 3, 2, 0, 1, 2, 9, 0, 12, 4, 1, 14, 2, 16, 11, 6,
          4, 10, 16, 10, 1, 17, 12, 13, 9, 5, 15, 2, 7, 1, 16, 3,
        ],
        49
      )
      if ((nr >= 73 && nr <= 77) || (nr >= 82 && nr <= 87) || nr === 95) {
        cup(c, lo, hi)
        if (nr === 95) r(20, 2, 2, 5, undefined)
        if ([73, 75, 76, 85, 86, 87].includes(nr)) {
          r(11, 10, 14, 2, nr === 86 ? ink : soy)
          stripes(13, 15, lo, 5)
        } else if (nr === 77) citrus(17, 18, c, lo, hi)
        else if (nr === 84) {
          flakes(11, 14, pink, tan)
          r(20, 18, 4, 2, soy)
        } else medallion(17, 18, c, lo, hi)
      } else if ((nr >= 66 && nr < 72) || nr === 78 || nr === 80 || nr === 81) {
        carton(c, lo, hi)
        if (nr === 67) {
          ball(17, 19, 5, 6, cream, gold, tan)
          stripes(14, 15, brass, 4)
          leaf(16, 14)
        } else if (nr < 72) {
          citrus(17, 19, c, lo, hi)
          r(19, 12, 4, 2, herb)
        } else {
          r(11, 14, 12, 6, c)
          stripes(14, 14, hi)
        }
      } else if ((nr >= 53 && nr <= 59) || nr === 72 || nr === 89 || (nr >= 91 && nr <= 93)) {
        can(c, lo, hi)
        if (nr === 89) {
          medallion(18, 19, soy, ink, tan)
          spiral(18, 19, tan)
        } else if (nr === 92 || nr === 93) {
          tape(11, 13, 14, lo, cream)
          stripes(14, 17, gold, 5)
        } else if (nr === 53 || nr === 72) medallion(18, 19, c, lo, hi)
        else citrus(18, 19, c, lo, hi)
        dab(hi, [12, 10 + t, 3], [20, 22 - (nr % 4), 3])
      } else {
        bottle(c, lo, hi, [herb, navy, red, brass][nr % 4], 10 + t * 2)
        if (nr <= 52) stripes(14, 17, blue, 4)
        else if (nr >= 60 && nr <= 65) leaf(15, 20, 1, c)
        else medallion(18, 19, c, lo, hi)
        if (nr >= 94) tape(13, 10, 10, brass, snow)
      }
      return
    }
    if (key[0] === 'f') {
      if (nr === 101) {
        triangle(13, 13)
        triangle(23, 17)
        triangle(22, 7)
      } else if (nr === 102) {
        bowl(ice, navy, snow, cream)
        flakes(10, 10, pink, brass)
        fleck(17, 11, soy)
      } else if (nr === 103 || nr === 104) {
        const skin = nr === 103 ? brass : purple
        for (const [x, y] of [
          [11, 18],
          [21, 13],
          [23, 21],
        ] as const) {
          ball(x, y, 6, 5, pink, skin, soy)
          stripes(x - 3, y - 2, soy, 3)
        }
        o(25, 22, 4, 3, nr === 103 ? cream : lilac)
      } else if (nr <= 108) grains(...pack([2, 9, 1, 12], 105))
      else if (nr <= 114) {
        const [c, lo, hi] = pack([6, 4, 0, 2, 5, 8], 109)
        wrapped(c, lo, hi, 16 + t * 2)
        b(12, 12, 12, 12, cream)
        if (nr === 111 || nr === 112) flakes(11, 13, tan, gold)
        else for (let j = 0; j < 4; j++) r(13 + 3 * j, 12, 1 + (nr % 2), 12, nr === 109 ? tan : smoke)
      } else if (nr === 115) {
        jar(red, wine, gold, 20)
        medallion(18, 20, red, wine, rose)
        leaf(18, 17)
      } else if (nr <= 134) {
        const [c, lo, hi] = pack([2, 10, 1, 0, 9, 10, 15, 0, 15, 12, 9, 16, 11, 15, 10, 7, 16, 16, 11], 116)
        fresh(hi, nr % 2 ? ash : smoke, lo)
        if (nr === 125 || nr === 126) {
          for (let i = 0; i < 3; i++) drum(10 + i * 7, 15 + (i % 2) * 4)
          if (nr === 126) fleck(13, 13, wine, 3)
        } else if (nr === 130 || nr === 133 || nr === 134) {
          for (let j = 0; j < 2; j++)
            for (let i = 0; i < 3; i++)
              ball(10 + i * 8, 13 + j * 7, nr === 130 ? 3 : 4, nr === 130 ? 5 : 3, hi, c, lo)
        } else if (nr === 132) {
          for (const x of [11, 24]) {
            ball(x, 16, 6, 6, snow, cream, pink)
            o(x, 16, 3, 3, navy)
          }
        } else if (nr === 123) {
          for (let i = 0; i < 4; i++) medallion(10 + i * 5, 14 + (i % 2) * 5, cream, red, rose)
        } else if (nr === 124) {
          flakes(8, 12, rose, pink)
          flakes(16, 13, red, pink)
          stripes(10, 14, red, 8)
        } else {
          cut(6, 11, c, lo, hi)
          cut(14, 14, c, lo, hi)
          if (nr === 131 || nr === 128) stripes(6, 13, smoke, 10)
          if (nr === 129) stripes(8, 16, cream, 7)
        }
        b(23, 7, 8, 6, cream)
        r(24, 9, 6, 1, lo)
        r(24, 11, 2 + t, 1, lo)
      } else if (nr <= 138) {
        if (nr === 138) {
          fresh()
          flakes(9, 11, soy, brass)
          stripes(10, 12, navy, 8)
          flakes(15, 13, ink, ash)
        } else {
          for (let i = 0; i < 5; i++) {
            const x = 8 + i * 5,
              y = 10 + (i % 2) * 4
            box(x - 1, y + 1, 4, 26 - y, snow, cream, tan)
            ball(
              x,
              y,
              nr === 135 ? 2 : nr === 136 ? 5 : 3,
              3,
              cream,
              nr === 135 ? snow : nr === 136 ? ash : brass,
              soy
            )
          }
          if (nr === 135) tape(6, 19, 24, red)
        }
      } else if (nr <= 159) {
        const [c, lo, hi] = pack([4, 3, 5, 4, 16, 16, 15, 16, 4, 3, 3, 8, 5, 4, 3, 3, 4, 2, 4, 3, 4], 139)
        if (nr === 150) {
          for (const [x, y] of [
            [10, 12],
            [19, 17],
          ] as const) {
            ball(x + 5, y + 4, 7, 6, lilac, purple, navy)
            b(x - 3, y - 2, 8, 7, purple)
            dab(lilac, [x, y, 2], [x + 3, y + 1, 2])
            b(x - 4, y - 4, 6, 5, herb)
            leaf(x - 1, y - 4)
          }
        } else if ([144, 147, 148, 149, 151, 153].includes(nr)) {
          for (let i = 0; i < 2; i++) {
            const x = 12 + i * 11,
              y = 7 + i * 4
            if (nr === 147 || nr === 148 || nr === 153) {
              for (let j = 0; j < 16; j++) {
                const width = Math.min(nr === 153 ? 3 : 4, Math.floor((17 - j) / 2) + 1)
                const shift = nr === 148 ? Math.floor(j / 5) : 0
                r(x - width - shift, y + j, width * 2 + 1, 1, lo)
                r(x - width - shift, y + j, width * 2, 1, c)
                if (!(nr === 147 && j % 3)) r(x - width + 1 - shift, y + j, 1, 1, hi)
              }
            } else box(x - 5, y, 10, nr === 151 ? 12 : 17, hi, c, lo)
            leaf(x, y)
            if (nr === 147 || nr === 149 || nr === 153) stripes(x - 3, y + 2, lo, 3)
            if (nr === 144) r(x - 1, y + 17, 2, 3, cream)
          }
          if (nr === 151) citrus(16, 21, cream, herb, lime)
        } else if (nr === 145) bunch(11, 18, red, rose, wine)
        else if (nr === 146) {
          greens(12, 22)
          greens(24, 22)
          for (const [x, y] of [
            [11, 15],
            [25, 15],
            [18, 11],
            [18, 17],
          ] as const)
            ball(x, y, 6, 5, snow, cream, pink)
        } else if (nr === 152) {
          for (const x of [10, 18, 26]) ball(x, 17, 6, 9, mint, herb, ocean)
          for (const x of [11, 19, 27]) dab(pea, [x - 1, 10], [x - 2, 11, 1, 9], [x - 1, 20, 1, 3])
          b(16, 4, 4, 8, brass)
        } else if (nr === 156) {
          fresh()
          for (let i = 0; i < 4; i++) noodles(6 + i * 4, 11 + (i % 2) * 3)
        } else if (nr === 159) {
          pouch(c, lo, hi)
          fleck(10, 13, herb, 3)
          fleck(16, 15, pea, 2)
        } else {
          for (let i = 0; i < 5; i++) {
            const x = 11 + i * 4,
              y = 12 + ((i + nr) % 3) * 3
            b(x - 1, y, 3, nr === 157 ? 11 : 9, hi)
            leaf(x, y, i % 2 ? 1 : -1, c)
            if (nr % 2) o(x, y - 1, 2, 3, c)
          }
          if (nr === 158) {
            ball(17, 17, 9, 9, cream, lime, pea)
            stripes(13, 16, snow, 5)
          } else if (nr === 140) ball(17, 21, 6, 5, snow, lime, pea)
          else tape(9, 20, 20, [red, gold, mint, rose, blue][nr % 5])
        }
      } else if (nr <= 172) {
        const [c, lo, hi] = pack([0, 3, 3, 9, 10, 1, 8, 7, 9, 2, 2, 15, 1], 160)
        if (nr === 161) {
          ball(12, 16, 7, 10, pea, herb, ocean)
          ball(23, 17, 8, 10, lime, pea, herb)
          o(23, 17, 6, 8, lime)
          ball(23, 19, 4, 4, tan, brass, soy)
        } else if (nr === 164 || nr === 165 || nr === 170) {
          ball(13, 15, 8, 8, hi, c, lo)
          leaf(13, 9)
          citrus(23, 20, nr === 164 ? rose : c, lo, hi)
        } else if (nr === 162 || nr === 171) {
          ball(11, 15, 7, 7, hi, c, lo)
          leaf(11, 9)
          ball(23, 19, 7, 7, hi, c, lo)
          leaf(23, 13, -1)
        } else if (nr === 166 || nr === 167) {
          if (nr === 167) fresh()
          for (let i = 0; i < 3; i++)
            for (let j = i; j < 4; j++) medallion(9 + j * 6 - i * 3, 11 + i * 5, c, lo, hi)
          if (nr === 166) leaf(17, 9)
        } else if (nr === 169 || nr === 172) {
          bowl(mint, ocean, snow, pink)
          flakes(11, 9, c, hi)
          fleck(16, 11, lo, t + 1)
        } else {
          bunch(10, 17, c, hi, lo)
          if (nr === 160) ball(20, 10, 4, 4, cream, gold, tan)
          if (nr === 168) for (let i = 0; i < 7; i++) r(11 + i, 16 - i, 2, 2, herb)
        }
      } else if (nr <= 178) {
        const [c, lo, hi] = pack([12, 11, 1, 16, 1, 10], 173)
        if (nr === 176) {
          bowl(blue, navy, ice, snow)
          fleck(11, 12, smoke)
        } else {
          fresh(hi, c, lo)
          for (let i = 0; i < 4; i++) box(7 + 5 * i, 11 + (i % 2) * 3, 6, 9, hi, c, lo)
          if (nr === 178 || nr === 175) fleck(12, 14, brass, 2)
        }
      } else if (nr === 179) {
        can(herb, ocean, mint)
        fleck(14, 16, pea, 3)
      } else if (nr === 180) grains(tan, brass, cream)
      else if (nr === 181 || nr === 183) {
        for (let i = 0; i < (nr === 181 ? 4 : 2); i++) box(6 + i, 19 - 3 * i, 21, 7, cream, gold, tan)
        if (nr === 183) r(10, 13, 8, 12, snow)
      } else if (nr === 182) grains(gold, brass, cream)
      else if (nr === 184 || nr === 185) {
        bowl(nr === 184 ? blue : mint, navy, ice, snow)
        tape(9, 17, 18, cream, navy)
      } else if (nr === 186) {
        jar(tan, brass, snow, 18)
        fleck(14, 16, brass)
      } else if (nr <= 195) {
        const [c, lo, hi] = pack([13, 4, 1, 0, 11, 12, 16, 3, 6], 187)
        if (nr === 190) {
          bowl(cream, smoke, snow, red)
          flakes(11, 11, c, hi)
          fleck(13, 9, herb)
        } else if (nr === 191 || nr === 193) {
          fresh(hi, c, lo)
          bunch(11, 18, cream, snow, pink)
          if (nr === 193) stripes(10, 14, smoke, 7)
        } else if (nr === 192) {
          patty(13, 19, tan, soy)
          patty(22, 13, tan, brass)
          patty(22, 22, tan, soy)
        } else {
          pouch(c, lo, hi)
          if (nr === 194) {
            greens(14, 16)
            greens(21, 19)
          } else if (nr === 195) {
            flakes(11, 14, pea, gold)
            fleck(14, 15, red, 2)
          } else {
            flakes(11, 14, c, hi)
            stripes(12, 17, lo, 6)
          }
        }
      } else if (nr === 196) {
        carton(ice, navy, snow)
        medallion(16, 18, snow, herb, lime)
      } else if (nr === 200) {
        bottle(gold, brass, cream, herb, 16)
        leaf(16, 20)
      } else {
        const [c, lo, hi] = pack([9, 0, 12], 197)
        wrapped(c, lo, hi, 22)
        if (nr === 198) medallion(18, 18, tan, red, rose)
        else flakes(11, 15, hi, lo)
      }
      return
    }
    if (key[0] === 's') {
      if (nr <= 82) {
        const [c, lo, hi] = pack([2, 13, 4, 6, 17, 1], 77)
        roll(c, lo, hi)
        for (let i = 0; i < 2; i++) medallion(21 + i * 5, 17 + i * 3, nr === 78 ? soy : tan, brass, gold)
        fleck(19, 16, lo, t + 1)
      } else if (nr <= 95) {
        const [c, lo, hi] = pack([8, 3, 4, 0, 12, 15, 2, 9, 7, 1, 14, 13, 5], 83)
        wrapped(c, lo, hi, 18 + 2 * t)
        if (nr === 83 || nr === 95) {
          spiral(17, 17, cream)
          spiral(21, 21, hi)
        } else if (nr === 84 || nr === 87 || nr === 90) {
          for (let i = 0; i < 3; i++) patty(14 + i * 4, 16 + i * 2, gold, tan)
        } else if (nr === 89 || nr === 92 || nr === 93) {
          for (let i = 0; i < 5; i++)
            ball(13 + (i % 3) * 4, 17 + (i % 2) * 4, 3, 3, snow, cream, nr === 93 ? lilac : tan)
        } else {
          flakes(12, 15, nr === 91 ? ink : tan, cream)
          stripes(12, 18, lo, 6)
        }
      } else if (nr === 96) {
        bowl(cream, tan, snow, brass)
        box(11, 8, 14, 7, snow, tan, gold)
        tape(11, 7, 14, soy)
      } else if (nr < 101) {
        const [c, lo, hi] = pack([3, 10, 12, 9], 97)
        for (let i = 0; i < 3; i++) box(7 + i * 4, 16 - i * 4, 14, 10, hi, c, lo)
        if (nr === 98) medallion(21, 12, red, wine, rose)
        else stripes(17, 11, lo, 4)
      } else if (nr <= 113) {
        const [c, lo, hi] = pack([1, 2, 1, 16, 12, 8, 1, 12, 16, 4, 16, 0, 12], 101)
        if ([101, 104, 113].includes(nr)) {
          box(6, 11, 23, 14, hi, c, lo)
          ball(12, 17, 8, 7, hi, c, lo)
          spiral(12, 17, nr === 113 ? soy : cream)
          stripes(21, 13, hi, 3)
        } else if (nr === 102) {
          for (const x of [9, 15, 21, 27]) for (const y of [11, 17, 23]) medallion(x, y, gold, tan, cream)
        } else if (nr === 103) {
          patty(14, 21, brass, soy)
          box(10, 14, 18, 6, snow, cream, brass)
          bread(19, 12, tan, brass)
        } else if (nr === 105) {
          for (let i = 0; i < 5; i++) patty(7 + i * 5, 11 + Math.abs(i - 2) * 4, i % 2 ? gold : tan, brass)
        } else if (nr === 107) {
          for (const [x, y] of [
            [12, 15],
            [22, 19],
          ] as const) {
            ball(x, y, 8, 7, cream, tan, brass)
            o(x, y, 3, 2, soy)
            o(x, y - 1, 2, 2, undefined)
          }
        } else if (nr === 111 || nr === 112) {
          for (let i = 0; i < 12; i++) r(6 + i, 24 - i, 25 - i * 2, 3, nr === 111 ? cream : tan)
          if (nr === 112) {
            r(8, 23, 21, 2, brass)
            fleck(16, 16, red, 3)
            dab(herb, [11, 20, 2], [18, 19, 2], [23, 20])
          } else dab(pink, [12, 20, 5], [18, 16, 1, 6], [19, 22, 8])
        } else {
          bread(12, 14, c, lo)
          bread(22, 20, c, lo)
          fleck(9, 10, nr === 106 ? purple : nr === 109 ? pea : hi, t + 1)
          if (nr === 108) fleck(18, 16, cream, 2)
        }
      } else if (nr <= 117) {
        box(6, 18, 24, 7, cream, tan, brass)
        for (let i = 0; i < 4; i++)
          r(6 + (i % 2), 13 + i * 2, 24, 2, [pea, red, nr === 114 ? smoke : nr === 115 ? gold : soy, herb][i])
        if (nr === 114) {
          ball(17, 11, 12, 5, cream, tan, brass)
          fleck(13, 8, cream)
        } else if (nr === 117) {
          box(8, 9, 13, 16, cream, tan, brass)
          stripes(11, 15, brass, 3)
        } else box(6, 10, 24, 6, cream, nr === 115 ? snow : lime, brass)
      } else if (nr <= 119) {
        for (let i = 0; i < 7; i++) {
          const w = 3 + i
          r(18 - w, 9 + i * 2, w * 2, 3, i === 6 ? cream : snow)
        }
        b(11, 17, 14, 8, ink)
        b(8, 16, 20, 4, nr === 118 ? wine : rose)
        r(11, 17, 10, 1, snow)
        fleck(14, 10, nr === 118 ? red : tan)
      } else if (nr <= 126) {
        const [c, lo, hi] = pack([2, 4, 12, 1, 11, 1, 13], 120)
        if (nr === 123) {
          for (let i = 0; i < 3; i++) box(8 + 7 * i, 8 + i * 2, 6, 16, cream, gold, tan)
        } else {
          bowl(c, lo, hi, cream)
          if (nr === 120) flakes(11, 10, gold, lime)
          if (nr === 121) {
            greens(13, 12)
            drum(20, 15)
          }
          if (nr === 122) spiral(18, 13, tan)
          if (nr === 124) cut(10, 9, snow, smoke, cream)
          if (nr === 125) cut(11, 9, gold, tan, cream)
          if (nr === 126) flakes(11, 10, brass, gold)
        }
      } else if (nr <= 145) {
        const [c, lo, hi] = pack([13, 1, 12, 9, 0, 4, 2, 8, 9, 0, 3, 11, 1, 0, 12, 9, 0, 6, 7], 127)
        pouch(c, lo, hi)
        if (nr === 141 || nr === 142) {
          drum(16, 18)
          if (nr === 142) stripes(17, 14, tan, 3)
        } else if (nr === 144) fish(16, 18)
        else if (nr >= 140 || nr === 138) {
          for (let i = 0; i < 3; i++) box(10 + i, 13 + i * 3, 12 + t * 2, 4, hi, nr === 145 ? cream : c, lo)
          if (nr === 143) fleck(13, 15, gold, 2)
        } else {
          flakes(10, 13, nr === 132 ? herb : c, hi)
          if (nr === 136 || nr === 134) medallion(21, 20, red, lo, rose)
          else fleck(14, 16, lo, 1 + t)
        }
      } else {
        const [c, lo, hi] = pack([1, 7, 9, 2, 5, 4, 12], 146)
        can(c, lo, hi)
        r(11, 14, 14, 9, cream)
        if (nr === 147 || nr === 150) fish(16, 18, nr === 150 ? mint : blue)
        else if (nr === 149) medallion(17, 18, gold, tan, cream)
        else fleck(14, 15, c, t + 1)
      }
      return
    }
    if (nr === 45 || nr === 50) {
      for (let i = 0; i < 2; i++) {
        box(7 + i * 12, 8 - i * 3, 10, 21, smoke, nr === 45 ? tan : navy, ink)
        ball(12 + i * 12, 10 - i * 3, 5, 5, cream, nr === 45 ? brass : ash, ink)
        if (nr === 50) for (let j = 0; j < 3; j++) r(8 + i * 12, 8 + j * 7 - i * 3, 8, 3, gold)
      }
    } else if (nr === 46) {
      for (let i = 0; i < 2; i++) {
        const x = 7 + i * 11
        box(x, 5 + i * 2, 10, 19, ice, blue, navy)
        box(x - 4, 20 + i * 2, 14, 7, ice, blue, navy)
        for (const y of [7, 11, 21]) r(x, y + i * 2, 9, 2, cream)
      }
    } else if (nr === 47 || nr === 49) {
      const c = nr === 47 ? ice : gold
      box(10, 8, 16, 20, snow, c, ash)
      for (const x of [5, 25]) box(x, 9, 6, 16, snow, c, ash)
      b(14, 6, 8, 6, navy)
      if (nr === 49) {
        box(12, 3, 12, 8, cream, gold, tan)
        b(14, 6, 8, 4, soy)
        r(17, 12, 2, 15, navy)
      }
    } else if (nr === 48) {
      for (const x of [6, 19]) {
        box(x, 6, 11, 22, smoke, ash, navy)
        b(x + 1, 11, 9, 10, ink)
        stripes(x + 2, 14, ash)
      }
    } else if (nr === 51 || nr === 52) {
      if (nr === 51) {
        ball(18, 15, 12, 10, ice, blue, navy)
        b(5, 17, 6, 10, navy)
        b(25, 17, 6, 10, navy)
        ball(17, 5, 4, 4, snow, cream, smoke)
      } else box(6, 10, 24, 17, lilac, purple, navy)
      box(5, 15, 26, 7, nr === 51 ? snow : rose, nr === 51 ? ice : wine, navy)
      stripes(8, 17, cream, 10)
    } else if (nr === 53 || nr === 54) {
      const c = nr === 53 ? red : mint
      for (let i = 0; i < 2; i++) {
        const x = 6 + i * 13
        box(x, 11, 11, 17, ice, c, navy)
        for (let j = 0; j < 3; j++) b(x + 1 + j * 3, 6 + Math.abs(1 - j) * 2, 3, 8, c)
        b(i ? x + 9 : x - 2, 12, 4, 7, c)
        r(x, 22, 10, 2, cream)
      }
    } else if (nr === 55 || nr === 56) {
      if (nr === 55) box(14, 4, 8, 9, cream, pink, brass)
      box(6, 10, 24, 17, pink, nr === 55 ? red : tan, nr === 55 ? wine : soy)
      for (let i = 0; i < 4; i++) r(9, 13 + i * 3, 17, 1, cream)
    } else if (nr === 57 || nr === 58 || nr === 60) {
      const [c, lo, hi] = swatches[nr === 57 ? 15 : nr === 58 ? 5 : 6]
      const w = nr === 57 ? 8 : nr === 58 ? 16 : 12
      box(18 - w / 2, 9, w, 19, hi, c, lo)
      box(14, 5, 8, 7, snow, nr === 57 ? red : cream, ash)
      b(19 - w / 2, 15, w - 2, 7, cream)
      r(16, 17, 4, 1, lo)
    } else if (nr === 59 || nr === 64) {
      if (nr === 59) {
        for (const x of [9, 21]) {
          box(x, 6, 5, 22, ice, x === 9 ? mint : blue, navy)
          r(x, 6, 8, 8, snow)
          stripes(x, 7, smoke, 3)
        }
      } else {
        box(5, 10, 26, 8, ice, blue, navy)
        for (let i = 0; i < 9; i++) r(6 + i * 3, 15, 2, 9, blue)
      }
    } else if (nr <= 63) {
      bottle(nr === 61 ? mint : nr === 62 ? purple : ice, navy, snow, ice, 14)
      if (nr === 62) {
        box(14, 2, 14, 5, snow, lilac, purple)
        r(24, 5, 2, 6, lilac)
      } else stripes(14, 17, blue, 4)
    } else if (nr === 68 || nr === 82) {
      o(17, 16, 13, 10, nr === 68 ? red : smoke)
      o(17, 16, 10, 7, undefined)
      if (nr === 82) {
        box(12, 5, 7, 8, cream, snow, ash)
        box(13, 2, 5, 5, ice, smoke, ash)
        box(13, 19, 6, 8, snow, ice, navy)
      } else box(21, 15, 10, 14, cream, tan, brass)
    } else if (nr === 69) {
      ball(18, 7, 4, 4, ice, ash, navy)
      o(17, 7, 2, 2, undefined)
      r(17, 9, 2, 5, ash)
      for (let i = 0; i < 14; i++) for (const x of [17 - i, 17 + i]) r(x, 12 + Math.floor(i / 2), 2, 3, ash)
      box(3, 20, 30, 4, ice, ash, navy)
    } else if (nr === 70 || nr === 84) {
      box(7, 6, 22, 22, smoke, ice, ash)
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) r(9 + i * 4, 9 + j * 4, 3, 3, navy)
      r(7, 7, 21, 2, nr === 70 ? red : herb)
    } else if (nr === 76 || nr === 92 || nr === 93) {
      const [hi, c, lo] = nr === 76 ? [cream, tan, soy] : nr === 92 ? [smoke, ash, ink] : [ice, smoke, ash]
      if (nr === 93) ball(17, 20, 12, 10, hi, lo, ink)
      ball(17, 16, 12, 10, hi, c, lo)
      o(17, 16, 7, 5, cream)
      o(17, 16, 5, 4, undefined)
      b(23, 16, nr === 92 ? 5 : 8, 11, c)
      if (nr === 93) for (const y of [18, 21, 24]) r(25, y, 6, 1, ash)
    } else if (nr === 77 || nr === 85 || nr === 87) {
      for (let i = 0; i < (nr === 77 ? 5 : 2); i++)
        box(9 + i * 4, 6 + (i % 2), 3, 22, snow, nr === 77 ? navy : tan, ink)
      if (nr === 87) ball(23, 10, 4, 6, snow, smoke, ash)
      if (nr === 85) {
        box(5, 7, 26, 18, snow, ice, ash)
        tape(8, 14, 20, blue)
      } else tape(8, 16, nr === 77 ? 20 : 16, red)
    } else if (nr === 78 || nr === 79 || nr === 80) {
      box(15, 3, 6, 25, ice, nr === 80 ? gold : tan, soy)
      if (nr === 78) {
        box(5, 17, 26, 5, ice, blue, navy)
        for (let i = 0; i < 8; i++) r(6 + 3 * i, 21, 2, 6, smoke)
      }
      if (nr === 79) {
        box(8, 16, 20, 12, snow, smoke, ash)
        stripes(12, 19, ash, 6)
        box(12, 3, 12, 5, cream, red, wine)
      }
      if (nr === 80) {
        box(13, 12, 10, 16, gold, navy, ink)
        box(10, 5, 16, 11, smoke, ash, ink)
        box(10, 4, 16, 5, snow, cream, tan)
      }
    } else if (nr === 81) {
      for (let i = 0; i < 2; i++) {
        box(8 + i * 11, 7, 9, 21, gold, navy, ink)
        box(8 + i * 11, 7, 9, 7, cream, gold, tan)
        r(10 + i * 11, 4, 5, 3, smoke)
      }
    } else if (nr === 83) {
      box(7, 6, 22, 22, snow, ice, smoke)
      b(10, 8, 16, 7, navy)
      stripes(12, 10, mint, 6)
      dab(blue, [17, 16, 3, 6], [15, 19, 7, 2], [16, 21, 3, 4])
    } else if (nr === 89 || nr === 90) {
      if (nr === 89) wrapped(ocean, navy, mint, 22)
      else can(red, wine, rose)
      const y = nr === 89 ? 16 : 18
      dab(tan, [11, y - 6, 4, 5], [20, y - 6, 4, 5])
      o(17, y, 7, 5, gold)
      o(17, y + 2, 4, 2, cream)
      dab(ink, [13, y - 1, 2, 2], [20, y - 1, 2, 2], [16, y + 1, 3])
      dab(cream, [8, y + 1, 4], [23, y + 1, 4])
    } else if (nr === 88) {
      for (let i = 0; i < 13; i++)
        for (const x of [9 + Math.floor(i / 2), 24 - Math.floor(i / 2)]) r(x, 14 + i, 4, 3, red)
      ball(18, 11, 7, 7, snow, ash, ink)
      ball(18, 11, 3, 3, snow, smoke, navy)
    } else if (nr === 91) {
      b(4, 5, 22, 15, navy)
      b(7, 8, 16, 12, undefined)
      box(19, 3, 8, 8, snow, smoke, ash)
      dab(brass, [27, 4, 5, 2], [27, 8, 5, 2])
      box(3, 14, 30, 13, snow, cream, smoke)
      box(5, 17, 5, 7, rose, red, wine)
      for (const x of [13, 20, 27]) dab(ink, [x, 17, 2], [x - 1, 20, 1, 3], [x + 2, 20, 1, 3])
    } else if (nr === 94) {
      box(13, 11, 10, 18, gold, red, wine)
      box(12, 11, 12, 4, smoke, ash, ink)
      r(16, 2, 4, 10, smoke)
      dab(ink, [16, 2, 4, 2], [15, 18, 2, 8], [19, 18, 2, 8])
      box(25, 5, 4, 12, snow, smoke, ash)
    } else if (nr === 95) {
      for (let i = 0; i < 11; i++) {
        const d = Math.floor(i / 3)
        dab(smoke, [15 - d, i + 2, 2 + d, 2], [19, i + 2, 2 + d, 2])
        for (const x of [13 - d, 19 + d]) box(x, i + 15, 5, 5, rose, red, wine)
      }
      ball(18, 14, 6, 5, snow, smoke, ash)
      o(18, 14, 2, 2, ink)
    } else if (nr === 96) {
      box(13, 6, 19, 20, cream, gold, brass)
      ball(23, 15, 6, 6, ash, ink, brass)
      r(20, 14, 6, 2, gold)
      r(4, 22, 14, 4, cream)
      for (let x = 5; x < 18; x += 3) r(x, 22, 1, 2, ink)
      r(3, 21, 2, 7, ash)
    } else if (nr === 97) {
      box(15, 5, 6, 24, cream, tan, brass)
      box(14, 18, 8, 11, blue, navy, ink)
      box(6, 5, 24, 7, snow, smoke, ash)
      box(5, 4, 6, 9, ice, ash, ink)
      r(16, 7, 4, 3, ash)
    } else if (nr === 98) {
      box(5, 5, 26, 23, cream, tan, brass)
      tape(7, 7, 21, red)
      for (const x of [10, 17, 24]) {
        box(x - 2, 12, 6, 4, snow, smoke, ash)
        r(x, 15, 2, 9, ash)
        for (let y = 16; y < 24; y += 2) r(x - 1, y, 4, 1, smoke)
      }
    } else if (nr === 99) {
      for (const x of [4, 19]) {
        b(x, 10, 12, 13, snow, 3)
        b(x + 2, 14, 6, 11, undefined, 2)
        box(x + 9, 5, 4, 22, smoke, ash, ink)
        r(x + 8, 5, 6, 2, smoke)
      }
    } else if (nr === 100) {
      for (const x of [11, 24]) {
        o(x, 17, 8, 10, ash)
        o(x, 16, 8, 9, smoke)
        o(x, 16, 6, 7, ink)
        o(x, 16, 5, 6, undefined)
        box(x - 3, 5, 7, 6, cream, gold, brass)
      }
    } else if (nr === 101) {
      box(5, 3, 6, 25, snow, smoke, ash)
      dab(ink, [7, 6, 2, 2], [7, 24, 2, 2])
      for (let i = 0; i < 13; i++) r(11 + i, 23 - i, 3, 4, ash)
      box(9, 10, 23, 5, ice, smoke, ash)
      b(15, 6, 14, 8, brass)
      o(22, 6, 5, 5, undefined)
    } else {
      const [c, lo, hi] = swatches[{ 65: 5, 66: 14, 67: 6, 71: 9, 72: 3, 73: 11, 74: 1, 75: 17, 86: 6 }[nr] ?? 6]
      if (nr === 71) wrapped(c, lo, hi)
      else if (nr === 72) {
        box(6, 12, 24, 16, hi, c, lo)
        box(5, 10, 26, 6, cream, snow, ash)
        stripes(11, 17, lime, 6)
      } else if (nr === 86) {
        pouch(c, lo, hi)
        stripes(11, 16, ice, 7)
      } else {
        box(4, 11, 28, 16, hi, c, lo)
        box(6, 8, 24, 13, hi, c, lo)
        if (nr === 75) stripes(10, 12, smoke, 8)
        else tape(10, 13, 16, nr === 65 ? ocean : navy)
      }
    }
  }
  const product = () => {
    if (key[0] === 'b') {
      const [c, lo, hi] = swatches[[4, 6, 7, 0, 9, 3, 12, 10, 13, 5, 2, 1][nr - 21]]
      if ([22, 27, 30].includes(nr)) bowl(c, lo, hi, cream)
      else tray(c, lo, hi)
      switch (nr) {
        case 21:
          for (let i = 0; i < 4; i++) box(6 + i * 2, 10 + i * 3, 13, 5, cream, tan, brass)
          fried(23, 15)
          fleck(9, 13, herb)
          break
        case 22:
          fleck(18, 11, rose, 3)
          bread(13, 12, cream, pink)
          break
        case 23:
          triangle(11, 12)
          triangle(24, 12)
          fleck(15, 9, brass)
          break
        case 24:
          stewed(red, soy, tan)
          drum(15, 15)
          belt(red, wine)
          break
        case 25:
          stewed(brass, soy, tan)
          fish(13, 16)
          break
        case 26:
          stewed(cream, tan, snow)
          drum(16, 15)
          belt(pea, herb)
          break
        case 27:
          for (let i = 0; i < 3; i++) box(10 + i * 6, 9 + (i % 2) * 2, 6, 6, cream, tan, brass)
          break
        case 28:
          for (let i = 0; i < 4; i++) box(6 + i * 6, 11, 6, 11, snow, cream, pink)
          mushroom(15, 13)
          break
        case 29:
          stewed(pink, brass, cream)
          flakes(16, 11, soy, tan)
          belt(purple, ink)
          break
        case 30:
          greens(13, 12)
          flakes(16, 10, gold, cream)
          fleck(13, 10, rose)
          break
        case 31:
          stewed(tan, brass, lime)
          greens(16, 17)
          belt(pea, herb)
          break
        case 32:
          stewed(rose, red, gold)
          greens(10, 14)
          tape(15, 16, 16, red)
      }
      return
    }
    if (key[0] === 'v') {
      const [c, lo, hi] =
        swatches[
          [
            11, 6, 5, 11, 12, 4, 3, 9, 2, 12, 1, 8, 16, 9, 17, 1, 2, 5, 3, 1, 15, 11, 8, 0, 16, 17, 6, 13, 1, 10,
            13, 17, 12, 16, 8, 6, 4, 2, 0, 3, 2, 15, 4, 9, 1, 13, 16, 2,
          ][nr - 1]
        ]
      if (nr >= 45) {
        wrapped(c, lo, hi, 16 + (nr % 3) * 2)
        b(13, 17, 10, 6, snow)
        r(14, 17, 8, 2, lo)
        r(23, 18, 2, 3, snow)
        r(15 + (nr % 4), 14, 1, 3, hi)
      } else if (nr >= 10 && nr <= 13) {
        cup(c, lo, hi)
        fleck(14, 14, lo, (nr % 2) + 1)
      } else if ((nr >= 14 && nr <= 17) || (nr >= 31 && nr <= 35) || nr === 40 || nr === 41) {
        can(c, lo, hi)
        if (nr >= 31 && nr <= 34) {
          b(14, 16, 7, 8, soy)
          r(17, 17, 1, 3, hi)
          r(18, 20, 1, 3, hi)
        } else for (let i = 0; i < 10; i++) r(13 + i, 21 - Math.floor((i + (nr % 4)) / 2), 1, nr % 2 ? 2 : 3, hi)
        r((nr % 6) + 14, 12, 2, 2, c)
        if (nr === 41) {
          r(11, 9, 14, 5, herb)
          b(13, 11, 10, 5, snow)
          r(15, 13, 6, 1, herb)
          dab(herb, [13, 23, 10], [14, 24, 8])
        }
      } else if (nr >= 19 && nr <= 29) {
        carton(c, lo, hi)
        if (nr < 25) {
          ball(17, 19, 4, 4, hi, c, lo)
          r(17, 14, 4, 2, herb)
        } else fleck(12, 16, lo, (nr % 3) + 1)
      } else {
        bottle(c, lo, hi, [red, navy, herb, brass][nr % 4], nr === 3 ? 18 : nr === 1 ? 10 : nr % 2 ? 12 : 14)
        if ((nr >= 5 && nr <= 9) || nr === 18 || nr === 38) leaf(15, 20, 1, hi)
        else if (nr > 40) ball(18, 19, 3, 3, hi, c, lo)
        else b(15, 17, 6, 5, lo)
        r(15 + (nr % 4), 19, 2, 1, snow)
      }
      return
    }
    if (key[0] === 's') {
      if (nr < 37) {
        const [c, lo, hi] = swatches[[4, 12, 2, 1, 12, 1, 13, 9, 8, 2, 1, 16][nr - 25]]
        if ([25, 28, 29, 30].includes(nr)) {
          loaf(7, 12, c, lo)
          r(10 + (nr % 6), 12, 4, 10, hi)
          fleck(14, 13, lo)
        } else if ([26, 31, 32, 34, 35].includes(nr)) {
          for (let i = 0; i < 2; i++) box(7 + i * 3, 16 - i * 6, 19, 10, hi, c, lo)
          if (nr === 35) o(19, 12, 7, 4, gold)
          else fleck(12, 10, lo, (nr % 3) + 1)
        } else {
          bread(13, 14, c, lo)
          bread(23, 20, c, lo)
          fleck(15, 13, hi)
        }
      } else if (nr >= 55 && nr <= 61) {
        const [c, lo, hi] = swatches[[0, 6, 2, 8, 9, 3, 14][nr - 55]]
        if (nr < 58) jar(c, lo, hi, 22, 13)
        else can(c, lo, hi)
        if (nr === 56) fish(16, 19, navy, ice)
        else if (nr < 58) ball(18, 21, 5, 3, hi, c, lo)
        else flakes(12, 15, lo, hi)
      } else if (nr >= 69 && nr <= 72) {
        const [c, , hi] = swatches[[16, 10, 1, 2][nr - 69]]
        skewer(c, hi)
      } else if (nr >= 74) {
        const c = nr === 74 ? rose : nr === 75 ? pea : gold
        for (let i = 0; i < 3; i++)
          box(5 + i * 2, 19 - i * 5, 21, 7, snow, i === 1 ? c : cream, i === 1 ? herb : tan)
        if (nr > 74) tape(10, 14, 15, c, soy)
      } else {
        const [c, lo, hi] = swatches[(nr * 7 + 2) % swatches.length]
        const food =
          [
            tan,
            cream,
            ash,
            pink,
            brass,
            pea,
            tan,
            cream,
            pink,
            wine,
            purple,
            red,
            red,
            gold,
            cream,
            snow,
            soy,
            brass,
          ][nr - 37] || [tan, brass, cream, rose][nr % 4]
        if ([37, 38, 40, 51, 53, 54].includes(nr)) roll(c, lo, hi)
        else if (nr > 61) pouch(c, lo, hi)
        else wrapped(c, lo, hi, 16 + 2 * (nr % 4))
        if (nr % 4 === 0) ball(18, 18, 6, 4, cream, food, lo)
        else if (nr % 4 === 1) for (let i = 0; i < 3; i++) box(13 + i * 3, 14 + i, 5, 8, cream, food, lo)
        else flakes(12, 15, food, hi)
      }
      return
    }
    if (key[0] === 'd') {
      const [c, lo, hi] = swatches[(nr * 5) % swatches.length]
      switch (nr) {
        case 21:
        case 36:
          box(10, 10, 16, 18, snow, cream, nr === 21 ? pink : ice)
          o(18, 10, 8, 4, snow)
          o(18, 10, 4, 2, brass)
          if (nr === 36) r(11, 20, 14, 3, ice)
          break
        case 22:
        case 24:
        case 30:
        case 34:
        case 38:
          for (let i = 0; i < (nr === 22 ? 1 : 3); i++)
            box(6 + i, 15 - i * 4, 23, 11, hi, i === 1 ? cream : c, lo)
          r(12, 14, 3, 9, snow)
          if (nr === 22) tape(11, 18, 12, blue)
          break
        case 23:
        case 26:
        case 35:
          bottle(c, lo, hi, blue, 16)
          r(16, 2, 10, 2, cream)
          r(24, 2, 2, 4, blue)
          o(18, 19, 3, 3, lo)
          break
        case 25:
        case 40:
          for (let i = 0; i < 2; i++) {
            box(9 + i * 9, 5 + i * 2, 9, 21, hi, c, lo)
            b(11 + i * 9, 20, 6, 8, lo)
            if (nr === 40) r(7 + i * 9, 14, 3, 8, hi)
          }
          break
        case 27:
        case 39:
          box(15, 8, 6, 21, hi, c, lo)
          box(5, 6, 26, 7, snow, smoke, ash)
          if (nr === 27) for (let i = 0; i < 6; i++) r(7 + i * 4, 3, 3, 5, tan)
          else r(5, 4, 26, 3, ink)
          break
        case 28:
        case 33:
          for (let i = 0; i < (nr === 33 ? 2 : 1); i++)
            box(14 + 4 * i, 3, nr === 33 ? 3 : 7, 25, snow, nr === 33 ? tan : ice, brass)
          if (nr === 28) r(14, 3, 7, 8, red)
          break
        case 31:
          wrapped(c, lo, hi, 16)
          dab(cream, [14, 14, 2, 10], [18, 14, 3, 10])
          break
        case 32:
          bowl(blue, navy, ice, snow)
          r(7, 19, 22, 2, red)
          break
        case 37:
          box(4, 12, 28, 15, snow, smoke, ash)
          box(3, 10, 30, 9, snow, ice, smoke)
          break
        case 41:
        case 43:
          wrapped(c, lo, hi)
          tape(10, 16, 16, cream, lo)
          break
        case 42:
        case 44:
          jar(c, lo, hi, nr === 42 ? 10 : 16, nr === 42 ? 6 : 10)
          r(15, 17, 6, 2, lo)
          r(17, 15, 2, 6, lo)
          break
        default:
          pouch(c, lo, hi)
          fleck(14, 15, ice)
      }
      return
    }
    if (key[0] === 'f') {
      if (nr <= 64) {
        switch (nr) {
          case 49:
          case 51:
          case 53:
          case 59:
            for (let i = 0; i < 4; i++) {
              const x = 10 + i * 4
              box(x, 9, 4, 18, lime, nr === 59 ? pea : snow, herb)
              if (nr < 53) ball(x, 11 + (i % 2) * 2, 4, 7, lime, nr === 49 ? herb : pea, ocean)
              else r(x, 3 + (i % 3), 3, 10, nr === 53 ? herb : pea)
            }
            r(11, 21, 14, 3, red)
            break
          case 50:
            for (let i = 0; i < 2; i++) {
              ball(13 + i * 10, 14 + i * 6, 8, 8, cream, pink, brass)
              fleck(9 + i * 10, 11 + i * 6, brass, 2)
            }
            break
          case 52:
          case 58:
          case 61:
          case 63:
            for (let i = 0; i < 17; i++)
              box(
                7 + Math.floor(i * 0.7),
                23 - i,
                7 + Math.floor(i / 4),
                5,
                cream,
                nr === 61 ? pea : nr === 58 ? gold : pink,
                nr === 61 ? herb : tan
              )
            if (nr === 52) leaf(21, 8, 1)
            if (nr === 63) fleck(13, 14, tan)
            break
          case 54:
            for (let i = 0; i < 4; i++) {
              box(7 + i * 5, 9 + (i % 2) * 4, 5, 13, rose, red, wine)
              r(8 + i * 5, 6 + (i % 2) * 4, 2, 4, herb)
            }
            break
          case 55:
            fish(17, 13, ash, pink)
            fish(14, 22, brass, pink)
            break
          case 56:
          case 60:
          case 62:
            for (let i = 0; i < 4; i++)
              ball(
                11 + 5 * i,
                18 - (i % 3),
                5,
                9,
                nr === 62 ? lilac : cream,
                nr === 56 ? tan : nr === 60 ? snow : purple,
                nr === 62 ? navy : brass
              )
            r(17, 4, 3, 7, herb)
            break
          case 57:
            for (let i = 0; i < 3; i++) {
              box(8 + i * 8, 13 + (i % 2) * 5, 5, 10, snow, pink, tan)
              o(10 + i * 8, 13 + (i % 2) * 5, 6, 4, cream)
            }
            break
          case 64:
            pouch(pea, herb, lime)
            flakes(11, 13, red, gold)
            break
        }
      } else if (nr < 84) {
        const [c, lo, hi] = swatches[[1, 13, 15, 0, 12, 16, 15, 12, 0, 16, 16, 16, 2, 16, 1, 3, 4, 9, 2][nr - 65]]
        if (nr === 82) {
          can(red, wine, rose)
          flakes(12, 15, wine, rose)
          return
        }
        if (nr === 65 || nr === 66) {
          for (let i = 0; i < 3; i++)
            ball(10 + i * 8, 14 + (i % 2) * 6, 6, nr === 65 ? 8 : 6, cream, nr === 65 ? tan : pink, brass)
          if (nr === 66) for (let i = 0; i < 3; i++) fleck(7 + i * 8, 11 + (i % 2) * 6, soy)
          return
        }
        const frozen = [67, 70, 71, 74, 75, 76, 79].includes(nr)
        pouch(frozen ? ice : hi, frozen ? blue : lo, frozen ? snow : cream)
        if ([68, 69, 70, 73, 77, 78, 79, 80].includes(nr))
          for (let i = 0; i < 4; i++) box(9 + i * 4, 13 + (i % 2), 5, 9, hi, c, lo)
        else if (nr === 67) drum(16, 17)
        else if ([72, 74, 75, 76].includes(nr))
          for (let i = 0; i < 3; i++) ball(12 + i * 6, 16 + ((i + nr) % 2) * 3, (nr % 3) + 2, 4, snow, c, lo)
        else flakes(11, 13, c, hi)
        r(9 + (nr % 12), 9, 6, 2, lo)
      } else if (nr <= 92) {
        const [c, lo, hi] = swatches[[16, 2, 13, 12, 1, 10, 17, 3, 9][nr - 84]]
        if ([85, 86, 87, 91].includes(nr)) bottle(c, lo, hi, nr === 85 ? gold : red, 10)
        else if (nr === 84 || nr === 88) wrapped(c, lo, hi, 18)
        else jar(c, lo, hi, 14, 10)
        fleck(14, 15, c)
      } else {
        const [c, lo, hi] = swatches[[16, 17, 9, 2, 3, 1, 12, 13][nr - 93]]
        wrapped(c, lo, hi, nr < 97 ? 20 : 14)
        if (nr < 97) flakes(12, 14, c, hi)
        else for (let i = 13; i < 24; i += 2) r(i, 5, 1, 21, cream)
        tape(11, 15, 14, lo)
      }
    }
  }

  if (key[0] === 't' && /^t\d{2,3}$/.test(key)) {
    const from = Math.floor(nr / 10),
      recipe = nr % 10
    if (recipe === 4) {
      ball(18, 17, 10, 10, pink, red, wine)
      ball(13, 14, 6, 6, pink, red, wine)
      r(17, 5, 2, 7, soy)
      leaf(17, 9)
      dab(cream, [12, 9, 2], [10, 11, 2, 4], [23, 21, 2])
    } else if (recipe === 3) {
      ball(18, 17, 9, 11, pink, tan, brass)
      dab(soy, [16, 6, 1, 5], [17, 11, 3], [20, 12, 1, 5], [17, 17, 3], [15, 18, 2, 5], [13, 22, 3], [21, 15, 5])
      dab(cream, [12, 12, 2], [11, 14, 1, 3])
    } else if (recipe === 2) {
      bowl(ice, blue, snow, pea)
      for (let j = 0; j < 6; j++) {
        const x = 8 + j * 3,
          y = 12 + (j % 2) * 2
        box(x, y - 3, 3, 8, lime, j % 3 ? herb : snow, j % 3 ? ocean : smoke)
      }
      fleck(11, 11, rose)
    } else if (recipe === 1 || from === 2) {
      bowl(recipe === 1 ? red : blue, navy, snow, tan)
      for (let i = 0; i < 6; i++) {
        r(9 + (i % 2) * 3, 9 + i * 2, 16, 2, brass)
        r(9 + (i % 2) * 3, 9 + i * 2, 12, 1, cream)
      }
      fleck(13, 10, herb, 2)
      fleck(19, 12, red)
      for (let i = 0; i < 9; i++) r(19 + i, 12 - i, 4, 2, soy)
    } else {
      const [c, lo, hi] =
        swatches[[9, 6, 7, 0, 17, 12, 9, 4, 1, 2, 16, 7, 6, 13, 4, 0, 2, 3, 6, 11, 5, 12, 1, 0][from]]
      if ([0, 1, 5, 7, 12, 14, 18, 21].includes(from)) {
        bowl(c, lo, hi, from === 18 ? herb : cream)
        if (from === 1) for (let i = 0; i < 3; i++) ball(10 + i * 7, 12 + (i % 2) * 3, 4, 4, snow, cream, tan)
        else if (from === 14) {
          mushroom(12, 14)
          mushroom(22, 12)
        } else if (from === 5 || from === 12) {
          for (let i = 0; i < 3; i++) box(9 + i * 6, 9 + (i % 2), 6, 7, snow, from === 5 ? gold : tan, brass)
        } else if (from === 7) {
          flakes(10, 10, rose, pink)
          fleck(16, 11, ink, 2)
        } else {
          flakes(10, 10, brass, tan)
          greens(22, 13)
        }
        fleck(12, 13, herb)
      } else {
        tray(c, lo, hi)
        stewed(from === 10 ? gold : from === 15 ? red : brass, soy, tan)
        if ([3, 11, 13, 22].includes(from)) drum(14, 15)
        if ([4, 8, 20, 23].includes(from)) fried(12, 14)
        if (from === 16) {
          bread(13, 18, gold, brass)
          fleck(7, 14, red, 2)
        }
        if (from === 19) fish(14, 17)
        if (from === 6 || from === 9) fleck(9, 16, tan, 2)
        if (from === 17 || from === 23) greens(16, 19)
        greens(25, 13)
      }
    }
  } else if (['mat', 'bag', 'felt', 'duvet', 'flat'].includes(key)) {
    const [c, lo, hi] = swatches[{ mat: 6, bag: 4, felt: 12, duvet: 15, flat: 17 }[key] ?? 6]
    if (key === 'bag' || key === 'felt') {
      box(5, 10, 26, 15, hi, c, lo)
      ball(26, 17, 7, 8, hi, c, lo)
      ball(26, 17, 4, 5, c, lo, ink)
      dab(hi, [25, 14, 3], [28, 15, 1, 5], [24, 19, 4], [24, 16, 1, 3], [25, 16, 2])
      for (const x of [8, 15]) {
        r(x, 10, 3, 15, ink)
        b(x - 1, 15, 5, 4, gold)
        r(x, 16, 3, 1, soy)
      }
    } else {
      if (key === 'flat') {
        box(5, 15, 4, 13, ice, ash, ink)
        box(27, 15, 4, 13, ice, ash, ink)
      }
      for (let i = 0; i < 3; i++) box(4 + i, 18 - i * 5, 27 - i * 2, 8, hi, c, lo)
      if (key === 'flat') box(6, 5, 11, 6, snow, ice, blue)
      else {
        r(14, 7, 6, 19, cream)
        tape(12, 13, 10, navy)
      }
    }
  } else if (nr > ({ b: 32, d: 44, v: 48, s: 76, f: 100, n: 32 }[key[0]] ?? Infinity)) winterEdition()
  else
    switch (key) {
      case 'b01':
        tray(red, wine, rose)
        greens(23, 12)
        b(21, 13, 5, 5, cream)
        ball(26, 18, 5, 5, gold, brass, soy)
        dab(cream, [18, 11, 3, 4], [19, 12, 4], [22, 13, 2, 2], [25, 16, 3])
        belt(red, wine)
        break
      case 'b02':
        tray(herb, ocean, mint)
        stewed(soy, wine, tan)
        box(19, 14, 5, 5, snow, cream, pink)
        box(24, 10, 6, 5, snow, cream, pink)
        fleck(11, 14, herb)
        belt(herb, ocean)
        break
      case 'b03':
        tray(soy, wine, tan)
        stewed(brass, wine, pink)
        for (let i = 0; i < 3; i++) r(20 + i * 4, 13 + i * 3, 3, 1, pink)
        o(13, 15, 5, 5, soy)
        o(13, 15, 4, 4, pink)
        o(13, 15, 2, 2, gold)
        belt(tan, soy)
        break
      case 'b04':
        tray(blue, navy, ice)
        greens(25, 19)
        fish(16, 15)
        fleck(21, 12, herb)
        break
      case 'b05':
        tray(wine, ink, red)
        greens(12, 12)
        fish(19, 17, ash, smoke)
        fleck(13, 13, red, 3)
        fleck(20, 14, red, 3)
        belt(red, wine)
        break
      case 'b06':
        tray(ocean, ink, lime)
        b(5, 10, 13, 13, pink)
        fleck(6, 12, soy)
        fleck(9, 15, brass)
        stewed(tan, soy, gold)
        greens(23, 12)
        dab(red, [21, 18, 3, 2], [28, 16, 2, 2], [26, 20, 3])
        break
      case 'b07':
        tray(gold, brass, cream)
        stewed(gold, tan, cream)
        for (const [x, y] of [
          [22, 12],
          [28, 16],
          [22, 21],
        ] as const)
          ball(x, y, 3, 2, rose, red, wine)
        fleck(10, 12, herb)
        belt(red, wine)
        break
      case 'b08':
        tray(tan, soy, gold)
        stewed(tan, soy, cream)
        mushroom(24, 13)
        mushroom(16, 17)
        belt(herb, soy)
        break
      case 'b09':
        bowl(purple, navy, lilac, pink)
        fleck(13, 11, purple)
        fleck(18, 10, wine)
        greens(11, 10)
        mushroom(22, 11)
        mushroom(16, 13)
        break
      case 'b10':
        tray(red, wine, gold)
        r(6, 10, 24, 12, cream)
        for (let i = 0; i < 4; i++) {
          box(7 + i, 11 + i * 3, 8, 4, gold, brass, soy)
          box(18 + i, 11 + i * 3, 8, 4, rose, red, wine)
        }
        greens(18, 11)
        break
      case 'b11':
        tray(gold, soy, lime)
        stewed(gold, brass, cream)
        b(15, 14, 7, 7, tan)
        fleck(17, 14, pea)
        belt(blue, navy)
        break
      case 'b12':
        tray(navy, ink, blue)
        b(5, 10, 26, 13, ocean)
        triangle(11, 12)
        triangle(24, 11)
        dab(red, [11, 12, 2, 2], [24, 11, 2, 2])
        break
      case 'b13':
        bowl(herb, navy, lime, soy)
        for (let k = 0; k < 3; k++) {
          b(8 + k * 7, 11, 9, 6, tan)
          b(9 + k * 7, 12, 7, 4, soy)
          r(11 + k * 7, 13, 4, 1, gold)
        }
        box(12, 6, 8, 7, cream, pink, brass)
        box(19, 9, 8, 7, cream, pink, brass)
        fleck(13, 9, herb)
        break
      case 'b14':
        tray(ice, navy, snow)
        r(5, 10, 26, 13, ocean)
        for (const y of [11, 17])
          for (const x of [6, 14, 22]) {
            b(x, y + 1, 7, 5, pink)
            b(x + 1, y, 5, 5, cream)
            dab(snow, [x + 1, y + 1, 4], [x + 3, y + 2])
            dab(tan, [x + 2, y + 3], [x + 4, y + 2])
          }
        break
      case 'b15':
        tray(ink, wine, red)
        b(5, 10, 26, 12, snow)
        for (const y of [11, 17]) {
          box(6, y, 23, 6, gold, brass, soy)
          for (let i = 8; i < 28; i += 4) r(i, y + 1, 2, 3, soy)
        }
        dab(ocean, [12, 10, 2, 12], [17, 10, 1, 12], [23, 10, 2, 12])
        break
      case 'b16':
        bowl(red, wine, rose, snow)
        for (let i = 0; i < 5; i++) box(8 + i * 4, 8 - (i % 2), 5, 10, soy, brass, wine)
        r(10, 14, 18, 2, pink)
        for (let i = 0; i < 5; i++) r(12 + i * 4, 13, 1, 4, wine)
        greens(17, 8)
        break
      case 'b17':
        tray(mint, ocean, ice)
        for (let i = 10; i < 30; i += 7) greens(i, 14)
        for (let i = 0; i < 3; i++) box(11 + 4 * i, 12 + i, 5, 10, snow, pink, tan)
        ball(9, 19, 3, 3, rose, red, wine)
        ball(26, 19, 3, 3, rose, red, wine)
        break
      case 'b18':
        bowl(tan, brass, gold, gold)
        for (let i = 8; i < 25; i += 7) box(i, 9 + (i % 3), 6, 5, gold, '#fb7a24', brass)
        fleck(12, 10, cream, 2)
        b(25, 3, 7, 5, cream)
        dab(snow, [26, 3, 4], [26, 7, 2, 2], [25, 9, 2, 2], [24, 10, 2, 3])
        break
      case 'b19':
        tray(smoke, ash, snow)
        r(14, 10, 9, 13, snow)
        r(23, 10, 1, 13, ash)
        for (let i = 0; i < 3; i++) box(24, 10 + i * 4, 6, 4, lime, pea, herb)
        fleck(14, 12, ink)
        belt(ash, navy)
        break
      case 'b20':
        tray(pea, herb, lime)
        greens(24, 13)
        greens(13, 19)
        box(19, 16, 6, 7, cream, gold, tan)
        ball(27, 19, 3, 3, rose, red, wine)
        fried(12, 13)
        break
      case 'f01':
        bowl(blue, navy, ice, snow)
        o(17, 11, 10, 5, snow)
        fleck(9, 10, cream, 2)
        fleck(16, 7, cream, 2)
        break
      case 'f02':
        loaf(4, 11, brass, wine)
        box(15, 15, 15, 12, pink, tan, soy)
        b(17, 16, 11, 8, pink)
        fleck(18, 17, brass)
        break
      case 'f03':
        wrapped(tan, soy, cream, 20)
        o(18, 19, 7, 5, brass)
        o(18, 18, 7, 4, cream)
        fleck(14, 15, tan, 2)
        fleck(16, 17, tan)
        break
      case 'f04':
        ball(18, 14, 7, 12, cream, gold, tan)
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 6; j++) {
            r(13 + 3 * i, 5 + 3 * j, 2, 2, i < 2 ? cream : gold)
            r(13 + 3 * i, 7 + 3 * j, 2, 1, tan)
          }
        for (let i = 0; i < 10; i++) {
          b(8 + i, 13 + i, 4, 7, i < 6 ? pea : herb)
          b(25 - i, 12 + i, 4, 8, i < 5 ? lime : pea)
        }
        break
      case 'f05':
        for (let i = 0; i < 14; i++) {
          const u = 6 + i
          const a = i < 2 || i > 11 ? 4 : 8
          b(u, 20 - i, a, a, wine)
          b(u, 19 - i, a - 2, a - 2, red)
        }
        ball(23, 22, 7, 6, rose, red, wine)
        o(22, 21, 5, 4, gold)
        dab(tan, [21, 19, 3], [23, 22, 2], [11, 18], [15, 14])
        break
      case 'f06':
        ball(15, 14, 9, 9, snow, cream, pink)
        ball(23, 20, 8, 8, snow, cream, tan)
        dab(pink, [18, 19, 3], [17, 17, 2], [20, 20, 4])
        break
      case 'f07':
        for (let y = 14; y < 23; y += 3)
          for (let x = 7; x < 20; x += 5) {
            box(x + (y % 2), y - (x % 4), 11, 7, cream, tan, brass)
            b(x + 2 + (y % 2), y - (x % 4) + 2, 7, 3, soy)
            r(x + 4, y - (x % 4) + 3, 3, 1, cream)
          }
        dab(gold, [13, 10, 8], [11, 12, 14], [10, 14, 11], [17, 23, 14])
        break
      case 'f08':
        ball(13, 14, 8, 7, cream, tan, brass)
        ball(23, 19, 7, 8, pink, tan, soy)
        ball(11, 23, 6, 5, pink, tan, brass)
        fleck(11, 10, brass)
        fleck(20, 17, brass)
        break
      case 'f09':
        box(4, 10, 28, 18, snow, cream, smoke)
        ball(14, 17, 7, 6, cream, pink, tan)
        for (let i = 0; i < 3; i++) box(18 + 3 * i, 13 + i, 6, 10, snow, pink, tan)
        tape(6, 20, 11, herb)
        break
      case 'f10':
        jar(blue, navy, ice, 24, 14)
        fish(16, 20)
        break
      case 'f11':
        ball(14, 15, 7, 10, snow, cream, pink)
        ball(23, 20, 7, 8, snow, cream, tan)
        o(22, 19, 4, 5, gold)
        r(20, 16, 3, 2, cream)
        break
      case 'f12':
        for (let i = 0; i < 3; i++) {
          ball(13 + i * 5, 13 + i * 4, 8, 6, pink, brass, soy)
          dab(wine, [11 + i * 5, 12 + i * 4, 3, 3], [15 + i * 5, 14 + i * 4, 2, 3])
          r(13 + i * 5, 13 + i * 4, 2, 1, pink)
        }
        break
      case 'f13':
        box(5, 10, 25, 16, snow, pink, tan)
        b(5, 8, 25, 10, snow)
        b(6, 9, 23, 9, cream)
        r(22, 17, 7, 7, tan)
        r(8, 18, 1, 6, snow)
        fleck(10, 10, pink)
        break
      case 'f14':
        for (let i = 0; i < 3; i++) {
          box(4 + i * 4, 17 - i * 5, 20, 10, gold, soy, wine)
          b(5 + i * 4, 17 - i * 5, 18, 6, brass)
          dab(tan, [7 + i * 4, 18 - i * 5, 10], [6 + i * 4, 20 - i * 5, 5])
        }
        break
      case 'f15':
        can(pea, herb, lime)
        for (const [x, y] of [
          [15, 18],
          [20, 17],
          [18, 21],
          [22, 21],
        ] as const)
          ball(x, y, 2, 2, cream, gold, brass)
        break
      case 'f16':
        for (const [x, y] of [
          [8, 7],
          [19, 11],
          [9, 17],
        ] as const) {
          for (let i = 0; i < 5; i++) {
            const t = [0, 1, 3, 6, 8][i],
              u = [0, 3, 5, 4, 2][i]
            b(x + t, y + u, 6 - (i % 2), 6, red)
            b(x + t, y + u, 5 - (i % 2), 5, rose)
            b(x + t, y + u, 4 - (i % 2), 4, pink)
          }
          dab(red, [x + 11, y + 1, 3, 2], [x + 12, y - 1, 3, 2], [x + 8, y - 2, 2, 3])
        }
        break
      case 'f17':
        leaf(21, 9, 1)
        leaf(22, 8, -1)
        r(21, 2, 2, 10, herb)
        for (let i = 0; i < 19; i++) {
          const w = 12 - Math.floor(0.5 * i)
          r(15 - Math.floor(i * 0.56), 10 + i, w, 1, brass)
          r(15 - Math.floor(i * 0.56), 9 + i, w - 1, 1, '#ff7627')
          r(16 - Math.floor(i * 0.56), 9 + i, Math.min(3, w - 2), 1, tan)
        }
        dab(cream, [16, 10, 4], [13, 15, 3], [10, 21, 2])
        dab(brass, [20, 13, 3], [15, 19, 2], [9, 24, 2])
        break
      case 'f18':
        for (let i = 0; i < 20; i++) {
          b(9 + Math.floor(0.5 * i), 22 - i, 8, 7, herb)
          b(9 + Math.floor(0.5 * i), 22 - i, 5, 6, pea)
        }
        dab(lime, [18, 5, 3], [17, 8], [15, 12, 2], [12, 19, 2])
        o(24, 22, 6, 6, herb)
        o(23, 21, 5, 5, lime)
        fleck(20, 18, pea)
        break
      case 'f19':
        for (const [x, y] of [
          [14, 11],
          [22, 13],
          [10, 20],
          [24, 22],
          [17, 22],
        ] as const) {
          ball(x, y, 5, 5, pink, red, wine)
          dab(herb, [x - 3, y - 5, 5], [x, y - 6, 2, 3], [x + 2, y - 5, 2])
          r(x - 2, y - 6, 3, 1, pea)
        }
        break
      case 'f20':
        for (let i = 0; i < 3; i++) {
          ball(11 + i * 6, 17 - (i % 2), 5, 10, pink, red, wine)
          r(9 + i * 6, 11, 1, 7, rose)
        }
        b(13, 7, 10, 5, herb)
        b(14, 6, 7, 3, pea)
        dab(herb, [17, 3, 3, 5], [19, 2, 3])
        break
      case 'f21':
        for (const [x, y] of [
          [12, 21],
          [20, 18],
          [17, 11],
          [23, 13],
          [11, 13],
        ] as const) {
          ball(x, y, 6, 7, lime, pea, herb)
          r(x, y - 3, 1, 10, herb)
          r(x + 1, y, 1, 10, lime)
        }
        tape(10, 21, 16, red)
        b(14, 25, 8, 4, pea)
        break
      case 'f22':
        ball(18, 16, 12, 12, cream, lime, pea)
        o(18, 20, 12, 8, herb)
        o(12, 18, 6, 9, pea)
        o(23, 18, 7, 8, pea)
        for (let i = 0; i < 10; i++) {
          r(8 + i, 13 + i, 1, 3, lime)
          r(26 - i, 13 + i, 2, 4, lime)
        }
        r(16, 21, 4, 6, cream)
        break
      case 'f23':
        b(13, 13, 10, 16, lime)
        r(20, 17, 3, 11, pea)
        for (let i = 0; i < 8; i++) {
          r(8 + i, 15 + i, 3, 4, pea)
          r(23 - i, 15 + i, 3, 4, lime)
        }
        for (const [x, y] of [
          [10, 12],
          [24, 12],
          [18, 9],
          [16, 14],
        ] as const) {
          ball(x, y, 6, 6, lime, herb, ocean)
          fleck(x - 4, y - 4, pea, 2)
        }
        break
      case 'f24':
        b(12, 14, 8, 11, pink)
        b(12, 16, 5, 7, cream)
        o(15, 12, 10, 7, soy)
        o(14, 11, 9, 6, brass)
        r(10, 10, 9, 2, cream)
        r(13, 8, 2, 6, cream)
        mushroom(24, 16)
        mushroom(20, 22)
        break
      case 'f25':
        ball(13, 13, 8, 7, cream, gold, brass)
        ball(21, 20, 9, 8, gold, '#ff842b', brass)
        leaf(17, 8, 1)
        fleck(17, 17, tan)
        dab(herb, [19, 13, 3, 2], [11, 7, 4])
        break
      case 'f26':
        ball(13, 15, 8, 10, pink, brass, soy)
        fleck(10, 12, soy)
        ball(23, 20, 8, 8, pink, tan, soy)
        o(23, 19, 7, 6, pea)
        o(23, 19, 5, 5, lime)
        for (let n = 0; n < 10; n++)
          r(23 + Math.round(4 * Math.cos(n * 0.628)), 19 + Math.round(4 * Math.sin(n * 0.628)), 1, 1, ink)
        o(23, 19, 2, 2, cream)
        break
      case 'f27':
        for (let j = 0; j < 2; j++)
          for (let i = 0; i < 20; i++) {
            const x = 5 + i + j * 2,
              y = 15 + j * 5 - Math.floor((i * i) / 32)
            b(x, y, 4, Math.min(i + 2, 8, 22 - i), brass)
            b(x, y - 1, 4, Math.min(i + 2, 6, 22 - i), gold)
            r(x, y - 1, 2, 1, cream)
          }
        dab(soy, [5, 15, 2, 2], [26, 3, 3, 2], [28, 7, 3, 2])
        break
      case 'f28':
        ball(18, 20, 9, 8, cream, gold, tan)
        o(18, 14, 6, 6, gold)
        leaf(19, 8, 1)
        dab(soy, [16, 5, 2, 6], [14, 4, 3])
        fleck(15, 14, tan)
        break
      case 'f29':
        box(10, 14, 16, 15, snow, cream, blue)
        box(8, 10, 20, 12, snow, ice, blue)
        box(6, 8, 24, 5, snow, blue, navy)
        b(12, 14, 12, 10, snow)
        o(18, 18, 3, 3, blue)
        r(17, 17, 2, 3, snow)
        break
      case 'f30':
        carton(blue, navy, ice)
        dab(navy, [12, 16, 4, 3], [16, 18, 4, 4], [13, 21, 2, 2])
        break
      case 'f31':
        jar(brass, soy, red, 18, 10)
        b(14, 16, 5, 5, gold)
        b(17, 17, 5, 5, tan)
        dab(soy, [15, 18], [18, 20])
        break
      case 'f32':
        jar(ash, ink, blue, 20, 7)
        r(10, 10, 16, 13, navy)
        for (let i = 0; i < 7; i++) r(18 - i, 12 + i, 6, 2, ice)
        dab(snow, [12, 21, 8], [21, 21, 3], [22, 13, 2, 4])
        break
      case 's01':
        wrapped(blue, navy, ice, 20)
        ball(16, 19, 6, 6, cream, tan, brass)
        fleck(13, 16, soy)
        dab(cream, [21, 19, 3, 4], [23, 17, 2, 6])
        break
      case 's02':
        roll(mint, ocean, ice)
        box(18, 13, 12, 10, cream, tan, brass)
        for (const x of [20, 23, 26]) for (const y of [15, 18]) r(x, y, 1, 1, brass)
        break
      case 's03':
      case 's04': {
        const fruit = key === 's03'
        wrapped(fruit ? purple : tan, fruit ? navy : soy, fruit ? lilac : gold, fruit ? 22 : 16)
        for (let i = 0; i < 5; i++) {
          const x = 13 + (i % 3) * 4,
            y = 17 + Math.floor(i / 3) * 4
          ball(x, y, 2, 3, cream, fruit && i % 2 ? rose : brass, soy)
          r(x - 1, y - 1, 1, 2, tan)
        }
        break
      }
      case 's05':
        box(10, 3, 16, 25, soy, wine, ink)
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) box(10 + i * 5, 3 + j * 5, 5, 5, brass, soy, ink)
        r(10, 13, 16, 2, smoke)
        box(9, 15, 18, 14, rose, red, wine)
        tape(12, 19, 12, cream, soy)
        r(14, 24, 8, 1, gold)
        break
      case 's06':
        roll(red, wine, rose)
        for (let i = 0; i < 3; i++) box(16 + i * 2, 17 - i * 3, 10, 5, pink, brass, soy)
        break
      case 's07':
        wrapped(red, wine, rose, 20)
        o(19, 16, 7, 6, gold)
        tape(11, 12, 14, red)
        for (let i = 0; i < 3; i++) ball(14 + i * 4, 21 - (i % 2), 3, 3, cream, gold, tan)
        break
      case 's08':
        wrapped(herb, ocean, lime, 18)
        for (let i = 0; i < 3; i++) box(12 + 3 * i, 17 - i, 6, 8, pea, ink, ocean)
        fleck(15, 15, herb)
        break
      case 's09':
        wrapped(wine, ink, tan, 20)
        for (let i = 0; i < 3; i++) box(12 + i * 4, 15 + (i % 2) * 2, 4, 9, tan, soy, ink)
        fleck(14, 15, tan)
        break
      case 's10':
        wrapped(gold, brass, cream, 16)
        for (let i = 0; i < 3; i++) box(12 + i, 14 + i * 3, 11, 4, cream, tan, soy)
        break
      case 's11':
        roll(navy, ink, ice)
        for (let i = 0; i < 9; i++) r(25 - Math.floor(i * 0.45), 14 + i, 4, 1, ice)
        break
      case 's12':
        box(15, 2, 6, 5, cream, red, wine)
        box(10, 9, 16, 20, lilac, purple, navy)
        b(12, 6, 12, 5, purple)
        b(11, 10, 14, 14, cream, 2)
        for (const [x, y] of [
          [15, 15],
          [20, 15],
          [18, 19],
        ] as const)
          ball(x, y, 3, 3, lilac, purple, navy)
        break
      case 's13':
        for (let i = 0; i < 13; i++) {
          r(16 - i, 8 + i, 5 + 2 * i, 7, navy)
          r(17 - i, 8 + i, 3 + 2 * i, 6, ice)
          r(18 - i, 9 + i, 1 + 2 * i, 5, snow)
        }
        b(5, 21, 27, 7, blue)
        b(12, 17, 12, 11, ink)
        r(14, 19, 2, 8, ocean)
        tape(12, 11, 12, red)
        break
      case 's14':
        for (let i = 0; i < 2; i++) {
          r(12 + i * 8, 4 - i, 4, 25, red)
          box(10 + i * 8, 6 - i, 8, 20, pink, rose, wine)
          r(10 + i * 8, 11 - i, 8, 11, cream)
          r(12 + i * 8, 13 - i, 3, 7, red)
        }
        break
      case 's15':
        loaf(7, 10)
        b(5, 15, 25, 8, brass)
        b(5, 14, 25, 6, tan)
        b(8, 13, 19, 4, snow)
        fleck(9, 10, gold)
        break
      case 's16':
        wrapped(red, soy, tan, 16)
        b(13, 16, 9, 7, pink)
        b(15, 15, 9, 6, gold)
        dab(soy, [17, 17, 5], [16, 21, 3])
        break
      case 's17':
        bottle(gold, brass, cream, herb, 14)
        o(18, 19, 4, 3, tan)
        r(18, 16, 4, 1, herb)
        break
      case 's18':
        bottle(ice, blue, snow, blue, 12)
        r(13, 14, 10, 10, blue)
        dab(snow, [14, 16, 6], [19, 18, 2, 3], [15, 20, 4])
        break
      case 's19':
        carton(pea, herb, lime)
        ball(17, 19, 4, 3, cream, gold, tan)
        break
      case 's20':
        can(red, wine, rose)
        for (let i = 0; i < 12; i++) r(12 + i, 21 - Math.floor(i / 2), 1, 3, snow)
        break
      case 's21':
        carton(red, wine, rose)
        ball(17, 19, 4, 4, pink, red, wine)
        r(15, 15, 4, 2, herb)
        break
      case 's22':
        bottle(purple, ink, lilac, red, 14)
        ball(16, 18, 3, 3, rose, wine, purple)
        ball(20, 20, 3, 3, red, purple, wine)
        break
      case 's23':
        can(brass, soy, pink)
        b(14, 17, 8, 6, cream)
        r(15, 17, 6, 2, soy)
        r(22, 18, 1, 3, cream)
        break
      case 's24':
        roll(gold, brass, cream)
        b(17, 15, 13, 6, brass)
        fleck(20, 15, cream, 2)
        break
      case 'd01':
        roll(ice, blue, snow)
        box(11, 9, 15, 7, snow, cream, mint)
        r(14, 11, 9, 2, ice)
        dab(snow, [16, 6, 6, 6], [14, 5, 7, 2], [15, 4, 4])
        break
      case 'd02':
        for (let i = 0; i < 5; i++) box(10 - i, 23 - i * 4, 16 + 2 * i, 6, ice, mint, ocean)
        b(7, 7, 22, 5, ocean)
        r(8, 11, 18, 1, ice)
        break
      case 'd03':
        box(12, 4, 12, 12, cream, tan, soy)
        r(15, 7, 6, 6, navy)
        box(6, 11, 24, 18, tan, red, wine)
        r(7, 15, 21, 1, cream)
        r(9, 16, 2, 4, gold)
        b(14, 19, 9, 6, cream)
        dab(red, [16, 21, 5], [18, 20, 1, 4])
        break
      case 'd04':
        box(5, 12, 26, 16, ice, blue, navy)
        box(3, 8, 30, 6, cream, ice, blue)
        for (const x of [7, 25]) box(x, 11, 4, 7, ice, ash, navy)
        tape(12, 19, 12, snow, blue)
        break
      case 'd05':
        box(9, 5, 18, 22, ash, navy, ink)
        r(13, 6, 2, 19, ink)
        r(20, 7, 1, 19, ash)
        r(9, 12, 18, 10, pea)
        tape(12, 15, 12, herb)
        o(18, 6, 8, 3, ash)
        o(18, 6, 5, 2, ink)
        break
      case 'd06':
        wrapped(tan, red, cream, 18)
        b(12, 14, 12, 10, red)
        for (let i = 0; i < 3; i++) dab(cream, [14 + 3 * i, 19, 1, 3], [15 + 3 * i, 16, 1, 3])
        break
      case 'd07':
        for (let i = 0; i < 3; i++) {
          box(5 + i, 21 - i * 6, 26 - i, 7, snow, i === 1 ? ice : cream, i === 1 ? blue : pink)
          r(9 + i, 22 - i * 6, 2, 5, i === 1 ? blue : rose)
          r(22, 22 - i * 6, 4, 1, snow)
        }
        break
      case 'd08':
        box(7, 11, 22, 17, lime, pea, herb)
        box(10, 13, 16, 12, ash, navy, ink)
        dab(gold, [18, 14, 2, 2], [16, 16, 3, 2], [15, 18, 6, 2], [18, 20, 2, 2], [17, 22])
        r(16, 5, 4, 7, smoke)
        r(8, 5, 10, 3, ash)
        box(6, 2, 5, 8, ice, blue, navy)
        break
      case 'd09':
        box(6, 14, 24, 12, pink, rose, red)
        b(6, 10, 24, 11, pink, 2)
        b(11, 12, 14, 7, rose)
        r(13, 15, 10, 1, pink)
        dab(snow, [8, 11, 6], [7, 12, 1, 3], [25, 18, 3])
        break
      case 'd10':
        box(12, 3, 13, 26, smoke, ash, ink)
        box(12, 3, 13, 9, cream, tan, soy)
        box(12, 12, 13, 16, ice, mint, ocean)
        b(11, 11, 15, 3, navy)
        r(14, 15, 2, 10, ice)
        r(17, 20, 5, 3, snow)
        break
      case 'd11':
        for (let i = 0; i < 3; i++) box(7 - i, 22 - i * 5, 22 + i * 2, 6, lilac, purple, navy)
        box(4, 9, 28, 6, snow, cream, purple)
        dab(purple, [8, 12, 4, 5], [24, 12, 4, 5])
        r(12, 8, 11, 2, lilac)
        break
      case 'd12':
        for (let i = 0; i < 2; i++) {
          const x = 12 + i * 9,
            y = 4 + i * 4
          box(x, y, 10, 17, ice, i ? blue : ash, navy)
          box(x - 7, y + 12, 17, 9, ice, i ? blue : ash, navy)
          b(x - 7, y + 12, 6, 8, tan)
          r(x, y + 3, 10, 2, gold)
          r(x, y + 7, 10, 1, cream)
        }
        break
      case 'f33':
        b(6, 7, 8, 7, cream)
        b(8, 6, 4, 9, snow)
        r(12, 11, 6, 5, pink)
        ball(22, 20, 9, 8, pink, rose, red)
        o(17, 16, 5, 5, rose)
        dab(pink, [15, 13, 4], [21, 15, 4, 2], [24, 17, 3])
        break
      case 'f34':
        box(4, 10, 28, 17, snow, cream, smoke)
        r(6, 12, 24, 11, red)
        for (let i = 0; i < 10; i++) {
          const x = 6 + i * 2,
            y = 12 + (i % 3)
          b(x, y, 3, 8, rose)
          r(x + 1, y, 1, 5, pink)
        }
        tape(18, 19, 11, cream, red)
        break
      case 'f35':
        for (let i = 0; i < 3; i++) {
          const x = 6 + 4 * i,
            y = 8 + 4 * i
          box(x, y, 16, 11, cream, red, wine)
          dab(
            pink,
            [x + 1, y + 1, 5],
            [x + 5, y + 2, 3],
            [x + 6, y + 3, 3, 2],
            [x + 8, y + 5, 5],
            [x + 11, y + 3, 3],
            [x + 11, y + 6, 2, 2]
          )
        }
        break
      case 'f36':
        box(4, 10, 28, 17, ice, blue, navy)
        for (let i = 0; i < 2; i++) {
          box(6 + i * 11, 11 + i, 12, 12, snow, cream, pink)
          for (let j = 0; j < 4; j++) r(8 + i * 11 + 2 * j, 11 + i + j, 1, 7, pink)
        }
        r(10, 21, 14, 2, smoke)
        break
      case 'f37':
        box(4, 15, 28, 13, cream, tan, brass)
        for (const x of [9, 17, 25]) {
          ball(x, 13, 4, 7, cream, pink, tan)
          ball(x + 1, 18, 4, 7, snow, cream, pink)
        }
        box(4, 21, 28, 7, pink, tan, soy)
        dab(brass, [13, 22, 2, 4], [22, 22, 2, 4])
        break
      case 'f38':
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 22; j++) {
            r(11 + 4 * i + Math.floor(j * 0.45) - i * 2, 27 - j - i, 4, 2, j < 10 ? snow : j < 14 ? lime : herb)
            r(13 + 4 * i + Math.floor(j * 0.45) - i * 2, 27 - j - i, 2, 2, j < 10 ? ice : j < 14 ? pea : mint)
          }
        tape(14, 13, 12, red)
        break
      case 'f39':
        ball(18, 18, 10, 10, pink, '#d0658a', purple)
        for (let i = 0; i < 5; i++) r(12 + i, 9 - i, 12 - 2 * i, 3, '#d0658a')
        dab(pink, [15, 9, 1, 5], [13, 13, 1, 8], [14, 21, 1, 3], [17, 5], [18, 11, 1, 14])
        r(16, 4, 4, 4, tan)
        break
      case 'f40':
        for (let i = 0; i < 3; i++) {
          ball(12 + i * 6, 18 - i, 5, 9, lime, pea, herb)
          r(10 + i * 6, 13 - i, 1, 5, lime)
        }
        b(14, 7, 11, 5, ocean)
        dab(herb, [19, 4, 4, 6], [22, 3, 3])
        break
      case 'f41':
        for (const [x, y] of [
          [11, 15],
          [17, 11],
          [18, 18],
          [26, 14],
          [11, 22],
          [23, 23],
        ] as const) {
          ball(x, y, 4, 5, cream, tan, brass)
          dab(pink, [x - 1, y - 3, 3], [x - 2, y - 2, 2])
        }
        o(11, 21, 3, 3, gold)
        break
      case 'f42':
        ball(18, 18, 11, 10, pink, red, wine)
        leaf(17, 10, 1)
        leaf(16, 10, -1)
        r(17, 5, 3, 8, herb)
        dab(rose, [11, 14, 3], [10, 15, 3, 2], [9, 17, 2, 2], [24, 21, 1, 2])
        break
      case 'f43':
        bottle(gold, brass, cream, red, 18)
        b(21, 10, 5, 5, soy)
        r(22, 11, 3, 3, cream)
        leaf(16, 19, 1)
        break
      case 'f44':
        wrapped(soy, wine, red, 16)
        tape(12, 15, 12, cream, soy)
        dab(gold, [15, 21, 4], [16, 23, 5])
        break
      case 'f45':
        wrapped(ice, blue, snow, 18)
        b(11, 14, 14, 9, snow)
        dab(blue, [13, 17, 10], [13, 19, 7], [19, 15, 3])
        break
      case 'f46':
        jar(red, wine, tan, 16, 9)
        b(13, 14, 10, 7, red)
        dab(gold, [15, 17, 4], [18, 16, 2], [20, 15])
        break
      case 'f47':
        wrapped(cream, pink, snow, 18)
        for (let i = 10; i < 26; i += 3) r(i, 6, 1, 17, pink)
        tape(9, 12, 18, blue)
        break
      case 'f48':
        wrapped(cream, tan, snow, 22)
        tape(7, 9, 22, red)
        fleck(10, 14, tan)
        fleck(16, 17, brass)
        dab(herb, [21, 13, 3, 6], [19, 14, 2, 3], [24, 16, 2, 3])
        break
      case 'd13':
        box(4, 9, 28, 9, ice, smoke, ash)
        box(9, 10, 18, 19, snow, mint, ocean)
        box(7, 8, 22, 5, snow, smoke, ash)
        box(14, 5, 8, 5, smoke, ash, navy)
        b(13, 20, 10, 6, navy)
        dab(gold, [15, 22, 3, 2], [20, 22, 1, 2])
        break
      case 'd14':
        r(22, 11, 10, 4, soy)
        box(26, 10, 9, 6, tan, brass, soy)
        box(5, 17, 18, 11, ash, navy, ink)
        box(2, 14, 24, 9, smoke, ash, navy)
        o(14, 14, 12, 5, smoke)
        o(14, 14, 10, 4, ink)
        r(8, 14, 10, 2, navy)
        break
      case 'd15':
        box(3, 16, 30, 12, rose, red, wine)
        box(5, 12, 18, 9, ash, navy, ink)
        b(10, 13, 8, 6, blue)
        for (let i = 0; i < 3; i++) b(10 + i * 3, 8 + (i % 2) * 2, 3, 8, ice)
        dab(smoke, [5, 10, 3, 10], [20, 10, 3, 10], [25, 18, 6, 2])
        ball(26, 23, 3, 3, snow, ash, navy)
        break
      case 'd16':
        can(tan, brass, cream)
        box(15, 2, 6, 5, ice, ash, ink)
        dab(wine, [16, 20, 5, 2], [17, 18, 3, 2], [18, 17], [18, 22])
        break
      case 'd17':
        box(11, 5, 14, 10, ash, navy, ink)
        r(14, 8, 8, 5, ink)
        box(4, 11, 28, 17, smoke, ash, ink)
        box(6, 14, 23, 11, ice, navy, ink)
        for (let i = 0; i < 3; i++) r(9 + i * 3, 17, 2, 5, mint)
        dab(gold, [22, 15, 3, 3], [20, 18, 6, 2], [21, 20, 3, 3], [20, 22, 2, 2])
        break
      case 'd18':
        box(4, 9, 27, 18, snow, ice, navy)
        for (let i = 0; i < 4; i++) box(6 + i * 6, 7, 7, 17, ice, blue, navy)
        r(5, 13, 25, 4, cream)
        r(16, 13, 6, 4, red)
        break
      case 'd19':
        box(5, 6, 25, 22, cream, tan, brass)
        b(15, 7, 4, 20, soy)
        b(9, 9, 4, 5, soy)
        dab(cream, [21, 10, 6], [22, 13, 3], [8, 20, 4], [21, 22, 6])
        break
      case 'd20':
        for (let i = 0; i < 3; i++) {
          box(4 + i * 9, 11, 10, 14, snow, [tan, rose, lime][i], brass)
          box(4 + i * 9, 8, 10, 7, ice, blue, navy)
        }
        box(3, 20, 30, 8, ice, mint, herb)
        r(8, 23, 19, 2, snow)
        break
      default: {
        if (key[0] !== 'n') {
          product()
          break
        }
        const i = Number(key.slice(1)) - 1
        const [c, lo, hi] =
          [
            [red, wine, gold],
            [navy, ink, red],
            [gold, tan, cream],
            [wine, ink, rose],
            [purple, navy, lilac],
            [blue, navy, ice],
            [herb, ocean, lime],
            [pink, wine, cream],
            [red, soy, rose],
            [brass, soy, tan],
            [smoke, ash, snow],
            [pea, herb, lime],
          ][i] || swatches[[3, 0, 1, 11, 15, 9, 13, 2, 12, 4, 10, 0, 16, 3, 9, 7, 2, 1, 4, 11][i - 12]]
        if ([4, 5, 7, 8, 10, 12, 15, 16, 20, 23, 24, 26, 28, 31].includes(i)) {
          box(8, 10, 20, 19, hi, c, lo)
          box(6, 9, 24, 10, hi, c, lo)
          box(5, 7, 26, 5, snow, hi, lo)
          r(8, 9, 18, 1, lo)
          tape(10, 13, 16, cream, lo)
        } else wrapped(c, lo, hi, i % 2 ? 22 : 20)
        for (let j = 0; j < 3; j++) {
          box(12, 17 + j * 2, 13, 4, cream, gold, tan)
          r(14 + j * 3, 18 + j * 2, 2, 1, lo)
        }
        switch (i) {
          case 0:
          case 1:
          case 3:
            for (let k = 0; k < 1 + (i === 3 ? 1 : 0); k++) {
              b(13 + 6 * k, 14, 5, 5, tan)
              b(14 + 6 * k, 12, 4, 6, red)
              r(16 + 6 * k, 11, 1, 4, gold)
            }
            break
          case 2:
            box(12, 13, 10, 6, cream, tan, brass)
            break
          case 4:
            greens(18, 18)
            break
          case 5:
            fish(17, 19)
            break
          case 6:
            fleck(14, 14, herb, 3)
            break
          case 7:
            ball(16, 18, 4, 3, pink, rose, soy)
            break
          case 8:
            ball(16, 18, 4, 4, rose, red, wine)
            break
          case 9:
            mushroom(18, 16)
            break
          case 10:
            fleck(14, 16, soy)
            break
          case 11:
          case 12:
          case 26:
            fried(18, 18)
            break
          case 15:
            fish(17, 18, rose, pink)
            break
          case 16:
          case 21:
          case 25:
          case 30:
            greens(17, 17)
            break
          case 24:
            mushroom(17, 17)
            break
          case 23:
          case 29:
            drum(15, 17)
            break
          default:
            flakes(12, 14, c, hi)
        }
      }
    }
  if (raster) {
    const image = gridToImage(grid)
    if (image) {
      rasterCache.set(key, image)
      return image
    }
  }
  const paths: Record<string, string> = {}
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 36; x++) {
      const c = grid[y][x] || ((grid[y][x - 1] || grid[y][x + 1] || grid[y - 1]?.[x] || grid[y + 1]?.[x]) && ink)
      if (!c) continue
      let n = 1
      while (x + n < 36 && grid[y][x + n] === c) n++
      paths[c] = (paths[c] || '') + rails(x, y, n, 1)
      x += n - 1
    }
  const result = svg(
    'al-print',
    '36 32',
    Object.entries(paths)
      .map(([c, d]) => '<path fill="' + c + '" d="' + d + '"/>')
      .join('')
  )
  printCache.set(key, result)
  return result
}

;(() => {
  'use strict'
  const ink = '#091426'
  const deep = '#223451',
    steel = '#4b668b',
    slate = '#83a4c5',
    snow = '#bddbe7',
    white = '#f3fff8'
  const wine = '#803449',
    rust = '#b64749',
    red = '#ed5652',
    coral = '#ff8f6f'
  const brown = '#783e38',
    sienna = '#b26639',
    orange = '#ed843e',
    gold = '#ffbc57',
    cream = '#ffeda0'
  const pine = '#125068',
    jade = '#229984',
    mint = '#56ddab',
    lime = '#c9ffb8'
  const sea = '#237daa',
    blue = '#49b9e4',
    ice = '#99f3fd'

  function sprite(draw) {
    const grid = Array.from({ length: 24 }, () => Array(24).fill(null))
    const put = (color, ...rects) => {
      for (const [x, y, w = 1, h = 1] of rects) {
        for (let sy = y; sy < y + h; sy++) grid[sy].fill(color, x, x + w)
      }
    }
    const panel = (x, y, w, h, light, base, shadow) => {
      put(shadow, [x + 1, y, w - 2, h], [x, y + 1, w, h - 2])
      put(base, [x + 1, y, w - 2, h - 1], [x, y + 1, w - 1, h - 3])
      put(light, [x + 1, y, w - 2], [x, y + 1, 1, h - 3])
    }
    draw(put, panel)
    const layers = new Map()
    for (let y = 0; y < 24; y++) {
      let prev = null
      let start = 0
      for (let x = 0; x <= 24; x++) {
        let c = grid[y][x] || null
        if (!c && x < 24 && (grid[y][x - 1] || grid[y][x + 1] || grid[y - 1]?.[x] || grid[y + 1]?.[x])) c = ink
        if (prev === c) continue
        if (prev)
          layers.set(
            prev,
            (layers.get(prev) || '') + 'M' + start + ' ' + y + 'h' + (x - start) + 'v1H' + start + 'Z'
          )
        prev = c
        start = x
      }
    }
    return Array.from(layers, ([color, d]) => '<path fill="' + color + '" d="' + d + '"/>').join('')
  }

  function van(express) {
    return (r, p) => {
      const [light, base, dark, shade] = express ? [cream, gold, orange, sienna] : [white, snow, slate, steel]
      r(deep, [2, 15, 20, 3])
      p(1, 4, 13, 12, light, base, dark)
      r(shade, [12, 5, 1, 10], [2, 13, 10])
      r(light, [2, 5, 10], [3, 14, 9])
      r(orange, [3, 14, 2], [8, 14, 2])
      r(base, [15, 7, 5, 9], [20, 9, 1, 7], [21, 11, 1, 5])
      r(dark, [15, 14, 7, 2], [20, 12, 2, 2])
      r(light, [15, 7, 5], [15, 12, 6])
      r(deep, [15, 8, 5, 4], [20, 10, 1, 2], [16, 13, 2])
      r(sea, [16, 9, 3, 2], [19, 10])
      r(ice, [16, 9, 2], [16, 10])
      r(gold, [21, 14, 1, 2], [3, 3, 3])
      r(white, [21, 14], [20, 16, 3])
      r(red, [1, 14, 1, 2], [17, 6, 2])
      r(slate, [1, 16, 3], [10, 16, 5])
      if (express) {
        r(sienna, [4, 9, 6, 2], [8, 8, 1, 4], [9, 9, 2, 2])
        r(white, [3, 8, 7, 2], [7, 6, 1, 6], [8, 7, 1, 4], [9, 8, 2, 2])
      } else {
        r(slate, [3, 7, 1, 4], [5, 7, 1, 4], [7, 7, 1, 4], [9, 7, 1, 4])
        r(white, [4, 7, 1, 4], [6, 7, 1, 4], [8, 7, 1, 4], [10, 7, 1, 4])
      }
      for (const x of [4, 15]) {
        p(x, 16, 5, 5, ink, deep, ink)
        r(slate, [x + 1, 17, 3, 2], [x + 2, 19])
        r(white, [x + 1, 17, 2])
        r(steel, [x + 2, 18])
      }
    }
  }

  function cloud(r, x, y) {
    r(slate, [x, y + 4, 14, 3], [x + 1, y + 7, 12], [x + 1, y + 3, 11], [x + 4, y + 1, 6, 3], [x + 5, y, 4])
    r(snow, [x, y + 4, 13, 2], [x + 1, y + 6, 11], [x + 1, y + 3, 11], [x + 4, y + 1, 6, 3], [x + 5, y, 4])
    r(
      white,
      [x, y + 4, 1, 2],
      [x + 1, y + 3, 4],
      [x + 3, y + 2, 2],
      [x + 4, y + 1, 5],
      [x + 5, y, 3],
      [x + 4, y + 3, 5],
      [x + 6, y + 4],
      [x + 10, y + 3, 2]
    )
  }

  const art = {
    jobs: van(true),
    truck: van(false),
    shop(r, p) {
      r(sienna, [5, 4, 5, 7], [6, 3, 3], [7, 2, 2])
      r(gold, [5, 4, 4, 7], [6, 3, 3], [7, 2, 2])
      r(cream, [5, 4], [6, 3], [7, 2], [5, 6, 2], [5, 9, 2])
      r(orange, [7, 5, 2], [7, 8, 2])
      r(jade, [12, 4, 2, 6], [11, 3, 2, 3], [17, 4, 2, 7], [19, 3, 2, 4], [16, 3, 1, 6])
      r(mint, [10, 3, 2], [11, 4, 2], [17, 6, 2], [20, 2], [15, 3, 1, 4])
      r(red, [10, 7, 6, 5], [11, 6, 4])
      r(coral, [11, 7, 2])
      p(3, 9, 18, 13, cream, orange, sienna)
      r(gold, [3, 10, 14, 10], [4, 20, 13], [5, 9, 11])
      r(cream, [3, 9, 14], [4, 10, 1, 10])
      r(sienna, [17, 10, 1, 11], [6, 12, 3, 2], [12, 12, 3, 2])
      r(brown, [7, 12, 1, 4], [8, 16, 1, 2], [9, 17, 3], [12, 16], [13, 12, 1, 4])
      r(white, [7, 12], [13, 12])
    },
    body(r) {
      r(wine, [4, 4, 6], [14, 4, 6], [3, 5, 8, 10], [13, 5, 8, 10], [2, 6, 20, 8], [1, 7, 22, 5])
      for (let i = 0; i < 7; i++) r(wine, [4 + i, 15 + i, 16 - i * 2])
      r(rust, [4, 4, 6], [14, 4, 6], [3, 5, 8, 9], [13, 5, 8, 9], [2, 6, 20, 7], [1, 7, 21, 4])
      for (let i = 0; i < 7; i++) r(rust, [4 + i, 14 + i, 16 - i * 2])
      r(red, [4, 4, 6], [14, 4, 5], [3, 5, 8, 8], [13, 5, 7, 8], [2, 6, 19, 6])
      for (let i = 0; i < 6; i++) r(red, [4 + i, 13 + i, 15 - i * 2])
      r(coral, [4, 4, 6], [3, 5, 5, 2], [2, 7, 2, 2], [14, 4, 5], [13, 5, 3], [11, 6, 2])
      r(white, [4, 5, 3], [3, 6, 2], [3, 7], [15, 5, 2])
      r(wine, [2, 12, 5], [7, 10, 2, 2], [9, 13, 2, 3], [11, 12, 2, 4], [13, 8, 2, 4], [15, 12, 7])
      r(
        white,
        [1, 11, 6],
        [6, 10, 2],
        [7, 9, 2],
        [8, 10, 2, 2],
        [9, 12, 2, 2],
        [10, 14, 2],
        [11, 11, 2, 3],
        [12, 9, 2, 2],
        [13, 7, 2, 2],
        [14, 9, 2, 2],
        [15, 11, 8]
      )
    },
    info(r) {
      r(
        gold,
        [5, 5, 8, 8],
        [4, 7, 10, 4],
        [7, 4, 4, 10],
        [8, 1, 2, 2],
        [8, 15, 2, 2],
        [1, 8, 2, 2],
        [15, 8, 2, 2],
        [3, 3, 2, 2],
        [13, 3, 2, 2],
        [3, 13, 2, 2]
      )
      r(orange, [7, 13, 4], [12, 8, 2, 3], [11, 11, 2, 2])
      r(cream, [5, 6, 3], [7, 5, 3], [5, 7, 1, 3])
      cloud(r, 8, 9)
      r(blue, [11, 18, 1, 2], [10, 20], [16, 18, 1, 2], [15, 20], [20, 18, 1, 2], [19, 20])
      r(ice, [11, 18], [16, 18], [20, 18])
    },
    fun(r, p) {
      for (let i = 0; i < 4; i++) r(slate, [7 + i, 2 + i], [16 - i, 2 + i])
      r(snow, [7, 2], [16, 2])
      p(2, 6, 20, 14, '#edb3f7', '#9862ce', '#594291')
      p(3, 7, 14, 11, ink, '#352d65', '#e094e5')
      r('#534282', [5, 8, 10], [4, 9, 1, 6], [6, 15, 9])
      r(coral, [9, 10, 2, 6], [11, 11, 1, 4], [12, 12, 2, 2])
      r(cream, [8, 9, 1, 6], [9, 10, 2, 4], [11, 11, 2, 2])
      r(deep, [18, 9, 3, 3], [18, 14, 3], [18, 16, 3], [4, 20, 3], [17, 20, 3])
      r(gold, [18, 9, 2, 2])
      r(white, [18, 9])
      r(ice, [19, 7])
    },
    bank(r, p) {
      r(steel, [3, 8, 18, 2], [4, 17, 16, 3])
      for (let i = 0; i < 5; i++) r([white, white, snow, snow, slate][i], [10 - 2 * i, 2 + i, 4 + 4 * i])
      r(white, [2, 7, 20], [3, 17, 18], [2, 19, 20], [1, 21, 22])
      r(slate, [3, 18, 18], [2, 20, 20])
      for (const x of [4, 9, 14, 19]) {
        r(slate, [x - 1, 10, 3, 7])
        r(white, [x - 1, 11, 1, 5])
        r(snow, [x - 1, 10, 2], [x - 1, 16, 2])
      }
      r(gold, [10, 4, 4, 3], [11, 3, 2], [11, 7, 2])
      r(cream, [11, 4, 2, 2])
      p(14, 14, 9, 9, cream, gold, sienna)
      r(orange, [16, 15, 4, 6], [15, 16, 6, 4])
      r(cream, [16, 16], [20, 16], [17, 17, 3], [16, 18, 5], [18, 19, 1, 2])
    },
    battery(r, p) {
      r(slate, [9, 2, 6, 2])
      r(white, [9, 2, 5])
      p(5, 4, 14, 18, white, snow, slate)
      p(6, 5, 12, 16, deep, pine, pine)
      r(jade, [7, 8, 10, 12])
      r(mint, [7, 8, 9, 11])
      r(lime, [7, 8, 9], [7, 9, 1, 9])
      r(
        pine,
        [12, 7, 4, 3],
        [11, 9, 4, 2],
        [10, 10, 4, 2],
        [9, 11, 7, 4],
        [8, 12, 2, 2],
        [11, 14, 4, 2],
        [10, 15, 4, 2],
        [9, 16, 4, 2]
      )
      r(
        white,
        [13, 7, 2],
        [12, 8, 3],
        [11, 9, 3],
        [10, 10, 3],
        [9, 11, 4],
        [9, 12, 6],
        [11, 13, 4],
        [11, 14, 3],
        [10, 15, 3],
        [10, 16, 2],
        [9, 17, 2]
      )
    },
    plans(r, p) {
      p(5, 3, 17, 13, ice, blue, sea)
      r(white, [8, 5, 7], [8, 7, 4], [18, 4, 1, 2], [18, 7, 1, 2], [18, 10, 1, 2])
      p(2, 9, 19, 12, cream, gold, orange)
      r(sienna, [15, 10, 1, 2], [15, 14, 1, 2], [15, 18, 1, 2], [18, 12, 1, 6])
      r(cream, [3, 10, 11], [3, 11, 1, 7], [17, 11, 1, 6])
      r(rust, [8, 11, 1, 7], [7, 13, 3, 4], [5, 13, 7], [6, 14, 5], [6, 17, 2], [9, 17, 2])
      r(gold, [8, 17])
      r(null, [2, 14, 2, 2], [19, 14, 2, 2])
    },
    bag(r, p) {
      p(7, 4, 10, 7, brown, deep, ink)
      r(null, [9, 6, 6])
      const khaki = '#879153',
        moss = '#52613e',
        fern = '#344531',
        straw = '#c5c579'
      p(2, 7, 19, 12, straw, khaki, moss)
      r(fern, [3, 18, 16], [4, 19, 15], [2, 15, 17, 2])
      r(moss, [2, 14, 16], [3, 16, 16])
      r(straw, [3, 8, 12], [2, 9, 14], [3, 12, 12])
      p(13, 7, 9, 12, khaki, straw, fern)
      r(
        fern,
        [14, 10, 1, 6],
        [15, 9, 5],
        [20, 10, 1, 5],
        [15, 16, 4],
        [19, 12, 1, 4],
        [16, 11, 3],
        [16, 12, 1, 3],
        [17, 14]
      )
      r(khaki, [16, 17, 3], [15, 10, 4], [15, 13, 1, 3], [17, 13, 2])
      for (const x of [4, 10]) {
        r(brown, [x, 7, 3, 12])
        r(orange, [x, 7, 2, 10])
        r(gold, [x, 7, 2, 3])
        r(cream, [x, 7, 2])
        p(x - 1, 11, 4, 4, white, slate, steel)
        r(brown, [x, 12, 2, 2])
      }
    },
    tool(r, p) {
      p(7, 3, 10, 6, slate, deep, ink)
      r(null, [9, 5, 6, 2])
      p(2, 8, 20, 12, coral, red, wine)
      r(rust, [3, 15, 18, 4], [17, 9, 4, 10])
      r(wine, [2, 11, 20, 2], [18, 9, 3, 10])
      r(ink, [2, 12, 20])
      r(coral, [3, 13, 14], [3, 9, 13])
      r(red, [3, 16, 12])
      r(snow, [3, 8, 8])
      for (const x of [4, 14]) {
        p(x, 10, 4, 6, white, slate, steel)
        r(deep, [x + 1, 12, 2])
        r(snow, [x + 1, 13, 2])
      }
      r(white, [9, 15, 4, 2])
    },
    food(r) {
      r(brown, [1, 11, 22, 6], [2, 9, 20, 9], [3, 8, 18, 11], [5, 7, 14, 12], [7, 6, 10, 14])
      r(sienna, [1, 11, 22, 5], [2, 9, 20, 8], [3, 8, 18, 10], [5, 7, 14, 10], [7, 6, 10, 12])
      r(orange, [1, 11, 20, 4], [2, 9, 18, 7], [3, 8, 16, 9], [5, 7, 13, 10], [7, 6, 10, 11])
      r(gold, [1, 11, 18, 3], [2, 9, 16, 5], [3, 8, 14, 7], [5, 7, 12, 7], [7, 6, 8, 9])
      r(cream, [2, 10, 2, 2], [3, 9, 2], [5, 8, 3], [8, 7, 6], [8, 6, 6], [16, 12], [9, 14], [5, 14])
      for (const x of [4, 9, 14]) {
        const h = x === 4 ? 1 : 0
        for (let i = 0; i < 4; i++) {
          r(sienna, [x + i, 7 + h + i, 2])
          r(cream, [x - 1 + i, 8 + h + i, 2])
        }
      }
    },
    gloves(r, p) {
      for (const flip of [false, true]) {
        const x = (n) => (flip ? 23 - n : n)
        const y = flip ? 3 : 5
        for (let i = 0; i < 4; i++) {
          const a = y + [2, 0, -1, 0][i]
          r(steel, [x(2 + i * 2), a, 1, 9], [x(3 + i * 2), a, 1, 9])
          r(snow, [x(2 + i * 2), a, 1, 6])
          r(white, [x(2 + i * 2), a])
        }
        const left = flip ? 14 : 2
        p(left, y + 6, 8, 7, snow, slate, steel)
        r(snow, [x(10), y + 6, 1, 5], [x(11), y + 5, 1, 4], [x(9), y + 9, 1, 3])
        r(deep, [left + 1, y + 12, 7, 4])
        r(orange, [left + 1, y + 13, 7, 2])
        r(gold, [left + 1, y + 13, 6])
        r(steel, [left + 2, y + 7, 4], [left + 2, y + 9, 4])
      }
    },
    cup(r, p) {
      r(slate, [7, 3, 1, 3], [8, 2], [12, 2, 1, 2], [11, 4, 1, 2])
      r(white, [7, 4], [12, 3])
      p(14, 9, 8, 9, gold, sienna, brown)
      r(null, [17, 11, 3, 4], [17, 15, 2])
      p(3, 8, 14, 13, cream, orange, brown)
      r(sienna, [13, 9, 3, 10], [4, 19, 11])
      r(gold, [4, 10, 2, 8], [6, 11, 1, 6], [14, 10, 1, 8])
      r(cream, [4, 11, 1, 5])
      p(2, 7, 16, 4, white, snow, slate)
      r(brown, [4, 8, 12, 2])
      r(sienna, [5, 8, 9])
      r(white, [9, 14, 3], [10, 13, 1, 3])
    },
    jacket(r, p) {
      p(7, 2, 10, 8, slate, steel, deep)
      r(ink, [9, 3, 6, 5])
      r(deep, [5, 6, 14, 4], [3, 8, 18, 8], [2, 11, 20, 7], [3, 18, 3, 2], [18, 18, 3, 2])
      for (const x of [2, 18]) {
        p(x, 9, 4, 9, slate, steel, deep)
        r(gold, [x, 13, 4])
        r(snow, [x, 14, 4])
      }
      p(6, 6, 12, 16, '#6688aa', '#3a5478', deep)
      r(steel, [7, 6, 9, 3], [7, 12, 9], [7, 17, 9])
      r(deep, [7, 13, 10], [7, 18, 10], [8, 15, 2, 2], [14, 15, 2, 2], [10, 8, 4, 2])
      r(gold, [7, 4, 2, 3], [9, 6, 2, 3], [15, 4, 2, 3], [13, 6, 2, 3], [11, 8, 2, 2])
      r(cream, [8, 4, 1, 2], [15, 4, 1, 2], [10, 6], [13, 6])
      r(ink, [11, 10, 2, 11])
      r(slate, [11, 10, 1, 11])
      r(white, [12, 10, 1, 2])
    },
    street(r, p) {
      r(brown, [3, 7, 18, 14])
      r(gold, [4, 9, 16, 11])
      p(5, 10, 8, 8, sienna, sea, cream)
      r(blue, [6, 11, 6, 5])
      r(ice, [6, 12, 3], [6, 13, 2], [10, 15, 2], [11, 14])
      r(cream, [9, 11, 1, 6])
      r(brown, [14, 10, 5, 11], [4, 19, 9])
      r(sea, [15, 11, 3, 5])
      r(gold, [15, 17])
      r(slate, [2, 21, 20])
      r(white, [3, 20, 10], [14, 20, 5])
      p(3, 3, 18, 4, white, rust, wine)
      for (let i = 0; i < 7; i++) {
        const x = 1 + i * 3
        const color = i % 2 ? white : red
        r(color, [x, 7, 3, 3], [Math.max(2, Math.min(x, 19)), 5, 3, 2])
        r(i % 2 ? slate : rust, [x, 9, 3], [x + 1, 10])
        r(i % 2 ? snow : coral, [x, 7, 3])
      }
    },
    phone(r, p) {
      p(5, 1, 14, 22, snow, steel, deep)
      p(6, 2, 12, 20, deep, ink, ink)
      r(sea, [7, 4, 10, 15])
      r(blue, [7, 4, 10, 4], [7, 8, 7, 2], [7, 10, 4, 2], [7, 12, 2, 2])
      r(ice, [7, 4, 7, 2], [7, 6, 3])
      r(slate, [10, 2, 4], [11, 20, 2])
      r(white, [8, 6, 1, 3], [10, 6, 1, 3], [12, 6, 3], [14, 7, 1, 2])
      r(gold, [8, 13, 3, 2])
      r(mint, [13, 13, 3, 2])
      r(coral, [8, 16, 3, 2])
      r(white, [13, 16, 3, 2])
      p(14, 2, 8, 7, coral, red, wine)
      r(white, [17, 3, 2, 2], [17, 6, 2])
    },
    pack(r, p) {
      p(8, 1, 8, 5, gold, sienna, brown)
      r(null, [10, 3, 4, 2])
      p(2, 11, 20, 10, orange, sienna, brown)
      p(4, 5, 16, 17, cream, gold, brown)
      r(sienna, [5, 9, 14, 11])
      r(orange, [6, 10, 11, 10])
      p(5, 5, 14, 8, cream, '#dc9950', sienna)
      r(gold, [6, 6, 11, 4])
      r(cream, [6, 6, 8])
      r(brown, [5, 12, 13], [6, 10, 2], [16, 10, 2])
      for (const x of [7, 15]) {
        r(brown, [x, 9, 2, 7])
        r(white, [x, 12, 2, 2])
        r(slate, [x, 13, 2])
      }
      p(6, 15, 12, 6, gold, '#d49558', sienna)
      r(brown, [7, 16, 10])
      r(white, [14, 16, 1, 2])
      r(cream, [10, 8, 4, 2])
    },
    night(r) {
      r(
        orange,
        [6, 3, 6],
        [4, 4, 6],
        [3, 5, 6],
        [2, 6, 6, 9],
        [3, 14, 14, 3],
        [4, 16, 12, 2],
        [6, 18, 9],
        [8, 19, 5]
      )
      r(
        gold,
        [7, 2, 6],
        [5, 3, 6],
        [4, 4, 5],
        [3, 5, 5],
        [2, 6, 5, 7],
        [3, 11, 5, 4],
        [4, 13, 6, 3],
        [5, 14, 10, 3],
        [7, 17, 7],
        [12, 13, 5]
      )
      r(cream, [8, 2, 4], [6, 3, 3], [5, 4, 2], [4, 5, 2], [3, 6, 1, 5], [4, 12, 1, 2])
      r(white, [16, 3, 1, 5], [14, 5, 5], [20, 8, 1, 3], [19, 9, 3])
      r(ice, [11, 9])
      cloud(r, 8, 13)
    },
  }
  const glyphs = {
    gear: 'M6 0h4v3h1V2h1V1h2v1h1v2h-1v1h-1v1h3v4h-3v1h1v1h1v2h-1v1h-2v-1h-1v-1h-1v3H6v-3H5v1H4v1H2v-1H1v-2h1v-1h1v-1H0V6h3V5H2V4H1V2h1V1h2v1h1v1h1ZM6 5h4v1h1v4h-1v1H6v-1H5V6h1Z',
    sound:
      'M0 5h3V4h1V3h1V2h2v12H5v-1H4v-1H3v-1H0ZM9 5h2v1h1v4h-1v1H9V9h1V7H9ZM12 2h2v2h1v2h1v4h-1v2h-1v2h-2v-3h1V9h1V7h-1V5h-1Z',
    mute: 'M0 5h3V4h1V3h1V2h2v12H5v-1H4v-1H3v-1H0ZM9 5h2v1h1v1h1V6h1V5h2v2h-1v1h-1v1h1v1h1v2h-2v-1h-1v-1h-1v1h-1v1H9v-2h1V9h1V8h-1V7H9Z',
    full: 'M1 1h5v2H3v3H1ZM10 1h5v5h-2V3h-3ZM1 10h2v3h3v2H1ZM13 10h2v5h-5v-2h3Z',
    pause: 'M3 2h4v12H3ZM9 2h4v12H9Z',
    play: 'M3 1h2v1h2v1h1v1h2v1h1v1h2v1h1v2h-1v1h-2v1h-1v1H8v1H7v1H5v1H3Z',
    arrow: 'M8 2h2v1h1v1h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1v1h-1v1H8v-2h1v-1h1v-1h1V9H1V7h10V6h-1V5H9V4H8Z',
    clock:
      'M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2ZM5 3v1H4v1H3v6h1v1h1v1h6v-1h1v-1h1V5h-1V4h-1V3ZM7 4h2v4h2v2H7Z',
    pin: 'M5 0h6v1h2v2h1v6h-1v1h-1v1h-1v2h-1v1H9v2H7v-2H6v-1H5v-2H4v-1H3V9H2V3h1V1h2ZM6 4h4v4H6Z',
    snow: 'M7 0h2v3h1V2h2v2h-2v1H9v2h2V6h1V4h2v2h-1v1h3v2h-3v1h1v2h-2v-2h-1V9H9v2h1v1h2v2h-2v-1H9v3H7v-3H6v1H4v-2h2v-1h1V9H5v1H4v2H2v-2h1V9H0V7h3V6H2V4h2v2h1v1h2V5H6V4H4V2h2v1h1Z',
    cloud: 'M6 3h5v1h1v1h1v2h2v1h1v4h-2v1H2v-1H1v-1H0V8h1V7h1V6h2V4h2Z',
    sun: 'M7 0h2v3H7ZM7 13h2v3H7ZM0 7h3v2H0ZM13 7h3v2h-3ZM2 2h2v2H2ZM12 2h2v2h-2ZM12 12h2v2h-2ZM2 12h2v2H2ZM6 4h4v1h1v1h1v4h-1v1h-1v1H6v-1H5v-1H4V6h1V5h1Z',
    wallet: 'M1 2h12v2H2v1h13v2h1v5h-1v2H1v-1H0V3h1ZM2 7v5h7V7ZM11 8h3v2h-3Z',
    bolt: 'M7 0h6v1h-1v2h-1v1h-1v2h4v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v1H5v1H4v-2h1v-2h1V9H2V8h1V6h1V5h1V3h1V2h1Z',
    beacon: 'M3 15v-2h2l1-7H5V3h1V2h1V0h2v2h1v1h1v3h-1l1 7h2v2ZM1 3h3v2H1ZM12 3h3v2h-3ZM7 8v2h2V8Z',
    campus: 'M0 5 8 1l8 4v2H0ZM2 8h2v5H2ZM7 8h2v5H7ZM12 8h2v5h-2ZM0 14h16v2H0Z',
    homes: 'M0 9 5 4l5 5v6H6v-4H4v4H0ZM8 5V1h7v14h-4V8ZM11 3v2h2V3ZM12 8v2h1V8Z',
    plane: 'M7 1h2v5l7 4v2l-7-2v3l2 1v2l-3-1-3 1v-2l2-1v-3l-7 2v-2l7-4Z',
    lab: 'M5 0h6v2h-1v4l5 7v2H1v-2l5-7V2H5ZM7 2v5L5 10h6L9 7V2Z',
    factory: 'M1 1h3v7h1V7h1V6h1V5h2v3h1V7h1V6h1V5h3v10H1ZM3 11h2v2H3ZM7 11h2v2H7ZM11 11h2v2h-2Z',
    port: 'M7 1h2v2h3v4h2v1h2v1h-1v2h-1v1H3v-1H2V9H1V8h2V7h1V3h3ZM6 5v2h1V6h2v1h1V5ZM0 13h3v1h2v-1h2v1h2v-1h2v1h2v-1h3v2h-2v1h-4v-1H6v1H2v-1H0Z',
    hotel: 'M0 3h2v6h5V5h7v1h1v1h1v7h-2v-2H2v2H0ZM3 5h3v3H3Z',
    tower: 'M2 1h8v5h4v9H9v-3H7v3H2ZM4 3h2v2H4ZM7 3h1v2H7ZM4 7h2v2H4ZM7 7h1v2H7ZM11 8h1v2h-1ZM11 11h1v2h-1Z',
    train:
      'M4 0h8v1h2v10h-1v1h-2v1h1v1h1v2h-2v-1h-1v-1H6v1H5v1H3v-2h1v-1h1v-1H3v-1H2V1h2ZM4 3v4h8V3ZM4 9h2v1H4ZM10 9h2v1h-2Z',
    warehouse: 'M7 1h2v1h2v1h2v1h2v1h1v10h-3V7H3v8H0V5h1V4h2V3h2V2h2ZM4 8h8v2H4ZM4 11h8v1H4ZM4 13h8v2H4Z',
    save: 'M1 1h11v1h1v1h1v1h1v11H1ZM4 2v4h7V2ZM8 3h2v2H8ZM4 9v5h8V9Z',
    down: 'M7 1h2v7h1V7h1V6h1V5h2v2h-1v1h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5V9H4V8H3V7H2V5h2v1h1v1h1v1h1ZM2 13h12v2H2Z',
    check:
      'M1 7h2v1h1v1h1v1h1V9h1V8h1V7h1V6h1V5h1V4h1V3h3v2h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v1H4v-1H3v-1H2v-1H1Z',
    plus: 'M7 2h2v5h5v2H9v5H7V9H2V7h5Z',
    list: 'M1 3h2v2H1ZM1 7h2v2H1ZM1 11h2v2H1ZM5 3h10v2H5ZM5 7h10v2H5ZM5 11h10v2H5Z',
    box: 'M2 2h12v1h1v2h1v10H0V5h1V3h1ZM3 4v1H2v1h5V4ZM9 4v2h5V5h-1V4ZM2 8v5h12V8h-4v2H6V8Z',
    warn: 'M7 1h2v2h1v2h1v1h1v2h1v1h1v2h1v1h1v2H0v-2h1v-1h1V9h1V8h1V6h1V5h1V3h1ZM7 5v5h2V5ZM7 11v2h2v-2Z',
    exit: 'M1 1h7v2H3v10h5v2H1ZM10 3h2v1h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1v1h-2v-2h1v-1h1V9H5V7h7V6h-1V5h-1Z',
  }
  const cache = new Map()
  globalThis.Icon = (name) => {
    if (cache.has(name)) return cache.get(name)
    let content
    let size = 16
    if (Object.hasOwn(art, name)) {
      content = sprite(art[name])
      size = 24
    } else if (name === 'close') {
      let d = ''
      for (let i = 0; i < 10; i++)
        d += 'M' + (2 + i) + ' ' + (2 + i) + 'h3v3h-3ZM' + (11 - i) + ' ' + (2 + i) + 'h3v3h-3Z'
      content = '<path fill="currentColor" d="' + d + '"/>'
    } else if (name === 'back') {
      content = '<path fill="currentColor" transform="translate(16 0) scale(-1 1)" d="' + glyphs.arrow + '"/>'
    } else if (Object.hasOwn(glyphs, name)) {
      content = '<path fill="currentColor" fill-rule="evenodd" d="' + glyphs[name] + '"/>'
    } else return ''
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 ' +
      size +
      ' ' +
      size +
      '" aria-hidden="true" shape-rendering="crispEdges">' +
      content +
      '</svg>'
    cache.set(name, svg)
    return svg
  }
})()

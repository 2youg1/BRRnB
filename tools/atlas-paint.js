;(() => {
  'use strict'

  function drawCity(canvas) {
    const { width: vW, height: vH, river, coast, beacons, places: geo, roads, trains, stacks } = AtlasArt
    const g = canvas.getContext('2d')
    const w = (canvas.width = vW),
      h = (canvas.height = vH)
    let seed = 482
    const random = () => (seed = (Math.imul(seed, 16807) + 17) >>> 0) / 4294967296
    const roll = (a) => Math.floor(random() * a)
    const pick = (a) => a[roll(a.length)]
    const R = (c, x, y, a, b) => {
      g.fillStyle = c
      g.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b))
    }
    const path = (p) => {
      g.beginPath()
      p.forEach(([x, y], i) =>
        i ? g.lineTo(Math.round(x), Math.round(y)) : g.moveTo(Math.round(x), Math.round(y))
      )
    }
    const P = (p, c) => {
      path(p)
      g.closePath()
      g.fillStyle = c
      g.fill()
    }
    const L = (p, c, n = 1) => {
      path(p)
      g.strokeStyle = c
      g.lineWidth = n
      g.stroke()
    }
    R('#28415c', 0, 0, w, h)
    for (let i = 0; i < 10000; i++)
      R(pick(['#37536a', '#2a4059', '#344f6a']), roll(w), roll(h), roll(95), roll(40))
    const west = Array.from({ length: h }, (_, y) => [coast(y), y])
    P([[0, 0], ...west, [0, h]], '#1a4563')
    L(west, '#647889', 13)
    L(west, '#e9e4d6', 10)
    L(west, '#546777', 7)
    L(west, '#112e4a', 4)
    for (let i = 0; i < 9400; i++) {
      const y = roll(h),
        x = coast(y) - 5 - roll(192)
      if (x < 0) continue
      R(pick(['#174562', '#2c6285', '#4c7794', '#294f74']), x, y, 2 + roll(8), 1)
      if (random() > 0.985) R('#cde1f2', x - 1, y + 1, 3 + roll(4), 2)
    }
    for (let i = 0; i < 520; i++) {
      const y = roll(h)
      const x = coast(y) - 4 - roll(12)
      R('#638891', x, y, 5 + roll(8), 2)
      R('#bcccd0', x, y - 1, 2 + roll(6), 1)
    }
    const water = []
    for (let x = -5; x < w + 10; x++) water.push([x, river(x)])
    L(water, '#98b0bd', 90)
    L(water, '#668199', 86)
    L(water, '#14283b', 82)
    L(water, '#355e80', 77)
    for (let i = 0; i < 12000; i++) {
      const x = roll(w),
        y = river(x) + roll(74) - 37
      R(pick(['#275170', '#457897', '#5283a0', '#23516e', '#60899d']), x, y, 2 + roll(9), 1)
      if (random() > 0.977) R('#d6e8ee', x, y, 3 + roll(7), 2)
    }
    for (let i = 0; i < 140; i++) {
      const x = roll(w),
        y = river(x) + pick([-36, 29])
      R('#2a455d', x, y, 18, 7)
      R('#c5d4dd', x, y - 1, 17, 5)
      R('#bf7c43', x + 4, y + 2, 1, 3)
    }
    for (let x = 0; x < 120; x++) {
      const y = river(x)
      const depth = x > 85 ? Math.round((120 - x) * 0.32) : 11
      for (const side of [-1, 1])
        for (let j = 0; j < depth * 2; j++) {
          R(pick(['#1d4968', '#245575', '#336588']), x, y + 43 * side + j - depth, 1, 1)
        }
    }
    const street = (p, n = 5) => {
      L(p, '#1b2a42', n + 3)
      L(p, '#8b9eaa', n + 1)
      L(p, '#47576b', n - 1)
      g.setLineDash([4, 6])
      L(p, '#acac9f', 0.8)
      g.setLineDash([])
    }
    for (let i = -40; i < 80; i++) {
      for (const sign of [-1, 1]) {
        const q = []
        for (let j = 0; j < 120; j++) {
          const x = j * 12,
            y = i * 32 + x * 0.5 * sign
          if (x < coast(y) + 8 || Math.abs(y - river(x)) < 48) {
            if (q.length > 1) street(q, 4)
            q.length = 0
          } else q.push([x, y])
        }
        if (q.length > 1) street(q, 4)
      }
    }
    for (const p of roads) {
      const bridge = p.some(([a, b]) => b - river(a) > 0) && p.some(([a, b]) => b - river(a) < 0)
      if (bridge) {
        L(
          p.map(([x, y]) => [x + 4, y + 8]),
          '#192e49b8',
          14
        )
        L(p, '#dfdcd1', 13)
      }
      street(p, bridge ? 10 : 8)
      for (let i = 1; i < p.length; i++) {
        const [x, y] = p[i - 1],
          [u, v] = p[i]
        const len = Math.floor(Math.hypot(u - x, v - y))
        for (let j = 10; j < len; j += 12) {
          const px = x + ((u - x) * j) / len,
            py = y + ((v - y) * j) / len
          R('#172a42', px - 4, py - 5, 1, 5)
          R('#f7cc8d', px - 5, py - 5, 3, 1)
          if (roll(3) === 0 && !bridge) R(pick(['#ee865b', '#c3c8cc', '#80c0cb']), px + 2, py, 3, 2)
          if (bridge && Math.abs(py - river(px)) < 38) R('#416481', px + 4, py + 1, 3, 6)
        }
      }
    }
    const box = (x, y, a, b, k, top, left, right) => {
      P(
        [
          [x - a, y - a * 0.5],
          [x, y],
          [x, y - k],
          [x - a, y - k - a * 0.5],
        ],
        left
      )
      P(
        [
          [x + b, y - b * 0.5],
          [x, y],
          [x, y - k],
          [x + b, y - k - b * 0.5],
        ],
        right
      )
      P(
        [
          [x - a, y - k - a * 0.5],
          [x, y - k],
          [x + b, y - k - b * 0.5],
          [x + b - a, y - k - (a + b) * 0.5],
        ],
        top
      )
    }
    function pine(x, y, n) {
      R('#1e314a', x - 1, y - 4, 2, 5)
      for (let j = 1; j <= 3; j++) {
        const v = y - 1 - j * n * 0.27,
          r = (5 - j) * n * 0.108
        P(
          [
            [x - r, v + 1],
            [x, v - 5],
            [x + r, v + 1],
          ],
          '#152f42'
        )
        P(
          [
            [x - r * 0.8, v],
            [x, v - 6],
            [x + r * 0.75, v],
          ],
          pick(['#578d95', '#446c7d'])
        )
        R('#b6d3d7', x - 1, v - 4, 3, 1)
      }
    }
    const nearRoad = (x, y, a) => {
      for (const p of roads)
        for (let j = 1; j < p.length; j++) {
          const [u, v] = p[j - 1],
            [q, r] = p[j]
          const t = Math.max(
            0,
            Math.min(1, ((x - u) * (q - u) + (y - v) * (r - v)) / ((q - u) ** 2 + (r - v) ** 2))
          )
          if ((x - u - (q - u) * t) ** 2 + (y - v - (r - v) * t) ** 2 < a * a) return true
        }
      return false
    }
    function house(x, y) {
      if (x < coast(y) + 9 || Math.abs(y - river(x)) < 46) return
      if (nearRoad(x, y, 12)) {
        if (!nearRoad(x, y, 7)) pine(x, y, 9)
        return
      }
      const cold = x < 260 || x > 1080 || y < 170 || y > 810 || Math.hypot(x - 1055, y - 202) < 124
      const bricks = Math.hypot(x - 639, y - 520) < 98 || Math.hypot(x - 670, y - 311) < 60
      const plaza = Math.min(...geo.map(([u, v]) => Math.hypot(x - u, y - v))) < 36
      if (plaza || Math.hypot(x - 1068, y - 675) < 94) return
      for (const [u, v, a] of trains) if (x > u - 8 && x < a + 8 && Math.abs(y - v - (x - u) * 0.5) < 25) return
      const financial = Math.min(Math.hypot(x - 854, y - 299), Math.hypot(x - 746, y - 241)) < 122
      const factory = (x < 585 && y < 339) || (y > 620 && x < 760)
      if (random() < (cold ? 0.7 : bricks ? 0.26 : 0.18)) {
        for (let i = 0; i < 5; i++) pine(x + roll(14) - 7, y + roll(7), 8 + roll(9))
        return
      }
      const a = factory ? 12 + roll(4) : 7 + roll(8),
        b = 8 + roll(7)
      const height = factory ? 6 + roll(14) : financial ? 29 + roll(58) : bricks ? 8 + roll(12) : 10 + roll(21)
      if (
        (y > river(x) && y - height - 16 < river(x) + 42) ||
        x < Math.max(coast(y - 15), coast(y - height - 8)) + 9
      ) {
        if (x > coast(y - 5) + 7 && Math.abs(y - river(x)) > 55) pine(x, y, 9)
        return
      }
      const p = pick(
        bricks
          ? [
              ['#ae5540', '#633c42'],
              ['#be8061', '#785053'],
              ['#a6665c', '#6f363d'],
            ]
          : financial
            ? [
                ['#60839c', '#233557'],
                ['#496d96', '#152e50'],
                ['#6c9bb6', '#32536c'],
              ]
            : [
                ['#9a8b80', '#605865'],
                ['#ac927d', '#4c5367'],
                ['#8c9eaa', '#435377'],
                ['#718094', '#364d65'],
                ['#8a8688', '#525463'],
                ['#875e54', '#483a4c'],
              ]
      )
      y += 6
      P(
        [
          [x - a, y - a / 2],
          [x - 7, y + 4],
          [x, y + 1],
          [x + b + 6, y - b / 2 + 5],
          [x + b, y - b / 2],
        ],
        '#15283eaa'
      )
      box(x, y, a, b, height, pick(['#c1d6e5', '#dde1dc', '#9db4cf', '#ebede8']), p[0], p[1])
      L(
        [
          [x - a, y - height - a / 2],
          [x, y - height],
          [x + b, y - height - b / 2],
        ],
        '#f7f0de',
        1
      )
      for (let i = 3; i < height - 2; i += 4) {
        for (let j = 2; j < a - 1; j += 3)
          R(roll(6) ? '#475263' : '#ffce83', x - j, y - height + i - j * 0.5, 2, 2)
        for (let j = 1; j < b - 1; j += 3)
          R(roll(6) ? '#263951' : pick(['#dcb476', '#ffdf98', '#83c5d8']), x + j, y - height + i - j * 0.5, 2, 2)
      }
      R(pick(['#b7bccb', '#f8ae5a', '#7299c1']), x - 3, y - 5, 2, 4)
      if (bricks) {
        P(
          [
            [x - a, y - height - a / 2],
            [x, y - height],
            [x - a / 2, y - height - a * 0.25 - 6],
          ],
          '#a1493c'
        )
        P(
          [
            [x, y - height],
            [x - a / 2, y - height - a * 0.25 - 6],
            [x - a / 2 + b, y - height - a * 0.25 - 6 - b / 2],
            [x + b, y - height - b * 0.5],
          ],
          '#9bb5cc'
        )
        L(
          [
            [x - a, y - height - a / 2],
            [x - a / 2, y - height - a * 0.25 - 6],
            [x - a / 2 + b, y - height - a * 0.25 - 6 - b / 2],
          ],
          '#fce4cc',
          2
        )
        R('#ffd790', x - 3, y - height - 2, 2, 2)
      }
      if (height > 45) {
        R('#2e3b52', x + 1, y - height - 23, 1, 19)
        R('#ff7251', x, y - height - 23, 3, 2)
        R('#55708e', x - 2, y - height - 13, 5, 5)
      }
      box(x + 1, y - height - 5, 3, 3, 3, '#e2edf2', '#768597', '#394868')
    }
    for (let j = 0; j < h + 48; j += 16) for (let i = -16 + (j % 32); i < w + 18; i += 32) house(i, j)
    for (let i = 0; i < 25; i++) {
      const x = 46 + roll(w - 76),
        y = river(x) - 19 + roll(40)
      if (nearRoad(x, y, 16)) continue
      R('#244462', x - 3, y, 20, 4)
      R('#0f2d4a', x, y, 17, 2)
      R('#d68547', x + 1, y - 3, 14, 3)
      R('#fbecbe', x + 10, y - 6, 5, 4)
      R('#344763', x + 11, y - 5, 3, 1)
    }
    for (const x of [250, 321, 360, 428, 462]) {
      const y = river(x) - 43
      R('#87442e', x - 3, y - 32, 4, 32)
      R('#ff8e36', x - 3, y - 33, 2, 33)
      R('#4a4651', x - 6, y - 32, 9, 6)
      R('#f18e4c', x - 6, y - 31, 8, 4)
      L(
        [
          [x - 5, y - 29],
          [x + 5, y - 40],
          [x + 17, y - 37],
        ],
        '#efae55',
        2
      )
      L(
        [
          [x - 5, y - 29],
          [x + 17, y - 37],
          [x + 17, y - 16],
        ],
        '#9b663d',
        1
      )
    }
    for (const [x, y] of stacks) {
      R('#402739', x - 3, y, 6, 46)
      for (let i = 0; i < 6; i++) {
        R('#ba513a', x - 2, y + i * 7, 4, 4)
        R('#fce1d0', x - 2, y + i * 7 + 4, 4, 3)
      }
      R('#ff9450', x - 1, y - 1, 2, 1)
      box(x, y + 49, 7, 10, 6, '#9bafbb', '#b86144', '#643737')
    }
    for (const p of [0, 6, 18]) {
      const [x, y] = geo[p]
      for (let i = 0; i < 4; i++) {
        const a = x - 18 + 14 * i,
          b = y - 21 + i * 6
        box(a, b, 13, 26, 11, '#b5c4ce', '#9b644a', '#534055')
        for (let j = 2; j < 26; j += 5) R('#f0b86b', a + j, b - 9 - j / 2, 3, 3)
        R('#435167', a - 5, b - 7, 4, 4)
        L(
          [
            [a - 10, b - 16],
            [a + 12, b - 27],
          ],
          '#e7f0ed',
          2
        )
      }
    }
    for (const [x, y, u, v] of trains) {
      for (const offset of [-12, -6, 0, 6, 12]) {
        const p = [
          [x, y + offset],
          [u, v + offset],
        ]
        L(p, '#182b45', 5)
        g.setLineDash([2, 2])
        L(p, '#896a65', 4)
        g.setLineDash([])
        L(p, '#151d35', 2)
        L(
          [
            [x, y + offset + 1],
            [u, v + offset + 1],
          ],
          '#abbfc5'
        )
        if (offset !== 0)
          for (let j = roll(24); j < 124; j += 11)
            if (roll(3)) {
              R('#253a56', x + j, y + j / 2 + offset - 2, 10, 3)
              L(
                [
                  [x + j, y + j / 2 + offset - 3],
                  [x + j + 8, y + j / 2 + offset + 1],
                ],
                pick(['#b85c40', '#cca76f', '#7a909e', '#a7c2d6']),
                3
              )
            }
      }
      const a = x + 42,
        b = y + 5
      box(a, b, 27, 18, 14, '#a0b9d2', '#d7bd91', '#495775')
      for (let i = 2; i < 25; i += 4) R('#463e45', a - i, b - 10 - i / 2, 2, 5)
      box(a + 7, b + 3, 6, 7, 23, '#d9e7ec', '#bd6f51', '#834949')
      R('#ffdfb5', a + 3, b - 18, 4, 4)
    }
    function tower(x, y) {
      for (let i = 0; i < 28; i++) {
        R(i % 6 < 3 ? '#f8dab4' : '#b24437', x - 5 + Math.floor(i / 10), y - i, 11 - 2 * Math.floor(i / 10), 1)
        R('#6a5570', x + 5 - Math.floor(i / 10), y - i, 2, 1)
      }
      R('#443747', x - 6, y - 35, 13, 9)
      R('#ffe9a1', x - 4, y - 34, 9, 5)
      P(
        [
          [x - 8, y - 35],
          [x, y - 42],
          [x + 8, y - 35],
        ],
        '#ae4237'
      )
      R('#192837', x, y - 45, 1, 3)
    }
    for (const [x, y] of beacons) {
      P(
        [
          [x - 19, y - 4],
          [x, y - 13],
          [x + 12, y - 7],
          [x + 20, y + 12],
          [x - 2, y + 11],
          [x - 19, y + 5],
        ],
        '#314358'
      )
      P(
        [
          [x - 16, y - 6],
          [x, y - 12],
          [x + 12, y - 6],
          [x + 18, y + 8],
          [x - 2, y + 7],
          [x - 19, y + 4],
        ],
        '#c4d6df'
      )
      box(x + 13, y + 5, 8, 9, 6, '#f8fcfa', '#c27853', '#754642')
      tower(x, y)
    }
    for (const [x, y] of [
      [137, 514],
      [48, 112],
      [71, 241],
      [138, 595],
      [55, 656],
    ]) {
      for (let j = 0; j < 3; j++) {
        const u = x + j * 13,
          v = y + j * 3
        R('#536676', u, v, 64, 5)
        R('#b4c6cc', u + 1, v - 1, 64, 4)
        for (let i = 0; i < 5; i++) R('#3a4654', u + i * 7, v, 1, 2)
      }
      P(
        [
          [x - 21, y + 8],
          [x - 9, y + 4],
          [x + 13, y + 7],
          [x + 4, y + 13],
          [x - 19, y + 12],
        ],
        '#14253f'
      )
      R('#b35c41', x - 18, y + 6, 21, 3)
      R('#dae7e1', x - 10, y + 3, 8, 4)
      R('#45606e', x - 6, y - 5, 1, 8)
    }
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 4; j++) {
        const x = 1087 + i * 12 - j * 17,
          y = 210 + j * 9 + i * 6
        if (nearRoad(x, y, 6)) continue
        R('#393f59', x, y - 3, 2, 5)
        R('#465a57', x - 3, y - 7, 8, 5)
        R('#8fa097', x - 2, y - 9, 5, 2)
        R('#f6ece3', x - 2, y - 10, 4, 2)
        R('#f49255', x + 2, y - 6, 2, 2)
      }
    for (const x of [1088, 1105, 1122]) {
      const y = 155 + (x - 1088) * 0.5
      box(x, y, 14, 47, 6, '#b3e9e3', '#75acaf', '#326989')
      for (let j = 0; j < 46; j += 6)
        L(
          [
            [x - 14 + j, y - 13 - j * 0.5],
            [x - 7 + j, y - 14 - j * 0.5],
            [x + j, y - 6 - j * 0.5],
          ],
          '#d9eee4',
          2
        )
    }
    for (let i = 1; i < 5; i++) {
      const x = 354 + 14 * i,
        y = 182 + 7 * i
      P(
        [
          [x - 5, y],
          [x + 6, y],
          [x + 4, y - 7],
          [x + 6, y - 14],
          [x - 5, y - 14],
          [x - 3, y - 6],
        ],
        '#8797aa'
      )
      R('#e5e8d5', x - 5, y - 14, 11, 2)
      R('#344857', x - 3, y - 13, 7, 1)
    }
    for (const x of [231, 242, 253, 264, 275]) {
      const y = 318 + (x - 231) * 0.5
      R('#788291', x, y - 31, 10, 31)
      R('#dde0cc', x, y - 31, 6, 30)
      P(
        [
          [x - 2, y - 30],
          [x + 5, y - 38],
          [x + 12, y - 30],
        ],
        '#718da4'
      )
      R('#bd8e52', x + 1, y - 23, 5, 1)
    }
    for (const i of [8, 19, 20]) {
      const [x, y] = geo[i]
      box(x, y - 10, 30, 28, 12, '#acc9d1', '#c5906e', '#7b5a57')
      box(x, y - 14, 13, 11, 30, '#edc19b', '#ae674e', '#692e41')
      P(
        [
          [x - 15, y - 47],
          [x, y - 64],
          [x + 11, y - 50],
          [x, y - 42],
        ],
        '#175460'
      )
      R('#fff3c8', x - 7, y - 40, 5, 5)
      R('#0f3248', x - 5, y - 39, 1, 2)
      for (let j = 0; j < 8; j++) R('#f4d7ae', x + 3 * j, y - 19 - j * 1.5, 2, 9)
    }
    for (const i of [1, 5, 17, 22]) {
      const [x, y] = geo[i]
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 4; k++) {
          const a = x - 16 + j * 13 - k * 6,
            b = y - 16 + j * 6 + k * 3 - 7
          box(a, b, 11, 5, 5, pick(['#d79b6c', '#77b6b9', '#d76447', '#e7dbc4']), '#a86d50', '#33556d')
        }
    }
    for (const [x, y] of [
      [814, 239],
      [744, 298],
      [933, 293],
      [866, 177],
    ]) {
      box(x, y, 13, 14, 84, '#d4e2df', '#3e7395', '#162b56')
      for (let i = 0; i < 77; i += 4) {
        L(
          [
            [x - 13, y - 85 + i],
            [x, y - 79 + i],
            [x + 14, y - 86 + i],
          ],
          '#8cc4d7',
          1
        )
        R('#ffcd7c', x + roll(6), y - 82 + i, 3, 1)
      }
      box(x, y - 91, 6, 8, 8, '#b5ccdd', '#356684', '#233654')
      R('#273448', x, y - 115, 1, 12)
      R('#ff895e', x - 1, y - 117, 3, 2)
    }
    for (const i of [11, 23]) {
      const [x, y] = geo[i]
      for (let j = 0; j < 5; j++) {
        box(x + j * 10 - 29, y + j * 4 - 6, 9, 31, 13, '#b1d5eb', '#316988', '#6294af')
        L(
          [
            [x + j * 10 - 34, y + j * 4 - 22],
            [x + j * 10 - 5, y + j * 4 - 36],
          ],
          '#edf6f1',
          3
        )
      }
    }
    for (const j of [0, 1]) {
      const p = [
        [991 + j * 37, 690 + j * 13],
        [1100 + j * 37, 636 + j * 13],
      ]
      L(p, '#8fa6b7', 21)
      L(p, '#394d6a', 18)
      g.setLineDash([6, 4])
      L(p, '#f3e4c4', 2)
      g.setLineDash([])
      for (let i = 0; i < 13; i++) R('#ffe8a0', p[0][0] + i * 9, p[0][1] - i * 4.5 - 9, 2, 2)
    }
    P(
      [
        [1067, 671],
        [1090, 657],
        [1087, 664],
        [1078, 669],
        [1073, 688],
        [1070, 687],
        [1071, 672],
        [1063, 676],
        [1061, 682],
        [1053, 673],
        [1060, 673],
        [1066, 669],
        [1055, 660],
        [1059, 659],
      ],
      '#e0e8f1'
    )
    for (const [x, y] of [
      [1040, 616],
      [1125, 708],
    ]) {
      box(x, y, 38, 12, 9, '#c4d6e3', '#437d99', '#1b4664')
      for (let i = 0; i < 36; i += 3) R('#e0f0ec', x - i, y - 8 - i * 0.5, 1, 6)
      box(x, y - 8, 4, 5, 31, '#e3eff1', '#8a9eae', '#536e87')
      box(x, y - 34, 8, 9, 9, '#cbe8e8', '#365976', '#183655')
      R('#f5bd6d', x - 7, y - 41, 6, 2)
      R('#fff0aa', x - 3, y - 47, 2, 2)
    }
    for (const [x, y] of [
      [1040, 848],
      [785, 801],
    ]) {
      box(x, y, 51, 41, 16, '#dae4e9', '#33829d', '#215a7c')
      for (let n = 0; n < 42; n += 4) {
        const arc = []
        for (let t = 0; t <= 16; t++) {
          const q = (t * Math.PI) / 16
          const a = 25 * (Math.cos(q) - 1)
          arc.push([x + a + n, y - 16 + a * 0.5 - n * 0.5 - Math.sin(q) * 19])
        }
        if (!n) P(arc, '#35546d')
        L(arc, '#a5dce1', 3)
        L(arc, '#f5f2e4')
      }
      for (let i = 2; i < 50; i += 4) R(i % 3 ? '#8ecbd4' : '#ffe0a5', x - i, y - 12 - i * 0.5, 2, 10)
    }
    for (const way of roads) {
      if (!way.some(([x, y]) => y > river(x)) || !way.some(([x, y]) => y < river(x))) continue
      let bridge = []
      for (let j = 1; j < way.length; j++) {
        const [x, y] = way[j - 1],
          [u, v] = way[j]
        const steps = Math.ceil(Math.hypot(u - x, v - y))
        for (let m = 0; m < steps; m++) {
          const a = x + ((u - x) * m) / steps,
            b = y + ((v - y) * m) / steps
          if (Math.abs(b - river(a)) < 63) bridge.push([a, b])
        }
      }
      if (bridge.length < 16) continue
      if (bridge[0][1] > bridge.at(-1)[1]) bridge = bridge.reverse()
      g.lineJoin = 'round'
      L(
        bridge.map(([x, y]) => [x + 3, y + 6]),
        '#122942bb',
        16
      )
      L(bridge, '#1c3550', 15)
      L(bridge, '#d0d9dc', 13)
      L(bridge, '#657789', 11)
      L(bridge, '#3c5268', 9)
      g.setLineDash([3, 5])
      L(bridge, '#ffdf9f', 1)
      g.setLineDash([])
      const point = (t) => bridge[Math.max(0, Math.min(bridge.length - 1, Math.round(t * (bridge.length - 1))))]
      for (let m = 0; m <= 10; m++) {
        const [x, y] = point(m / 10)
        for (const d of [-7, 7]) {
          R('#283248', x + d - 1, y - 4, 2, 5)
          R('#f7dc9a', x + d - 1, y - 5, 2, 1)
        }
      }
      for (const side of [-1, 1]) {
        const style = bridge[0][0] > 700 ? '#71b5c5' : '#ea8c45'
        for (const t of [0.32, 0.72]) {
          const [a, b] = point(t),
            x = a + 7 * side
          for (const m of [-0.17, -0.12, -0.075, 0.075, 0.12, 0.17]) {
            const [u, v] = point(t + m)
            L(
              [
                [x, b - 23],
                [u + 7 * side, v - 2],
              ],
              style,
              1
            )
          }
          R('#3a3747', x - 2, b - 28, 4, 30)
          R(style, x - 1, b - 28, 2, 29)
          R('#fffbd5', x - 1, b - 29, 2, 2)
          R('#f3d4ae', x - 2, b - 11, 4, 2)
          if (side === 1)
            L(
              [
                [x - 14, b - 25],
                [x, b - 25],
              ],
              style,
              2
            )
        }
      }
    }
    const grad = g.createLinearGradient(0, 80, 0, h)
    grad.addColorStop(0, '#608bb84d')
    grad.addColorStop(0.5, '#32517408')
    grad.addColorStop(1, '#10244865')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  }
  globalThis.drawAtlas = drawCity
})()

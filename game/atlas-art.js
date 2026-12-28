;(() => {
  'use strict'

  const places = [
    [504, 275],
    [421, 442],
    [652, 519],
    [836, 310],
    [865, 584],
    [628, 676],
    [350, 219],
    [264, 555],
    [483, 588],
    [998, 365],
    [1065, 647],
    [834, 745],
    [543, 144],
    [253, 334],
    [683, 340],
    [834, 165],
    [1009, 526],
    [666, 819],
    [158, 192],
    [144, 481],
    [376, 729],
    [1075, 187],
    [1210, 578],
    [1002, 806],
  ]
  const width = 1420,
    height = 968
  const river = (x) => 408 + Math.sin(x * 0.008 + 1.3) * 65 + (x - 650) * 0.08
  const coastline = [
    [0, 62],
    [60, 87],
    [109, 52],
    [153, 81],
    [218, 69],
    [259, 89],
    [314, 151],
    [368, 160],
    [414, 125],
    [461, 82],
    [484, 111],
    [510, 227],
    [534, 186],
    [551, 168],
    [572, 197],
    [596, 227],
    [629, 166],
    [660, 105],
    [701, 78],
    [762, 70],
    [820, 107],
    [880, 72],
    [968, 88],
  ]
  function coast(y) {
    if (y < 0 || y >= height) return 80
    let i = 1
    while (coastline[i][0] < y) i++
    const [a, x] = coastline[i - 1],
      [b, u] = coastline[i]
    return x + ((u - x) * (y - a)) / (b - a) + 2 * Math.sin(y * 0.31) + Math.sin(y * 0.96)
  }
  const beacons = [
    [196, 551],
    [110, 476],
  ]
  const streets = [
    [0, 6, [434, 239], [386, 239]],
    [0, 12, [511, 213]],
    [0, 3, [624, 245], [711, 245]],
    [0, 1, [475, 301], [439, 383]],
    [0, 2, [529, 305], [600, 446]],
    [1, 2, [489, 451], [544, 489]],
    [1, 6, [399, 384], [370, 282]],
    [1, 7, [317, 491]],
    [1, 13, [346, 389]],
    [1, 5, [464, 523], [566, 599]],
    [2, 14, [647, 458], [677, 385]],
    [2, 8, [578, 528], [543, 559]],
    [2, 3, [726, 462], [792, 353]],
    [2, 5, [628, 594]],
    [2, 4, [731, 570], [790, 570]],
    [3, 4, [899, 376], [899, 533]],
    [3, 15, [817, 234]],
    [3, 9, [883, 355], [933, 355]],
    [4, 5, [781, 629], [727, 629]],
    [4, 9, [951, 534], [957, 424]],
    [4, 10, [942, 633], [1006, 633]],
    [4, 16, [953, 526]],
    [5, 10, [715, 698], [865, 698]],
    [5, 11, [727, 739]],
    [5, 17, [610, 779]],
    [6, 18, [259, 177], [208, 177]],
    [7, 19, [206, 498]],
    [7, 8, [328, 539], [425, 571]],
    [8, 20, [386, 640]],
    [9, 21, [977, 291], [1021, 213]],
    [10, 22, [1101, 606], [1174, 606]],
    [10, 11, [925, 688]],
    [11, 23, [877, 777], [945, 777]],
    [12, 13, [439, 144], [260, 225]],
    [13, 14, [448, 256], [546, 256], [642, 306]],
    [14, 15, [750, 251]],
    [15, 16, [935, 219], [972, 327], [974, 479]],
    [16, 17, [940, 590], [737, 707]],
    [18, 19, [116, 269], [135, 381]],
    [19, 20, [207, 588], [276, 649]],
    [21, 22, [1186, 276], [1213, 391]],
    [22, 23, [1136, 717], [1074, 781]],
    [5, 8, [540, 639]],
    [4, 11, [865, 656], [834, 683]],
  ]
  const roads = streets.map(([a, b, ...via]) => [places[a], ...via, places[b]])
  const via = [
    [0, 2, 4],
    [0, 2, 5],
    [1, 2, 3],
    [1, 2, 4],
    [3, 4, 5],
    [3, 4, 11],
    [6, 1, 2, 8],
    [7, 8, 5, 11],
    [8, 2, 3, 9],
    [8, 5, 11],
    [12, 0, 2, 5, 17],
    [18, 6, 1, 5, 11, 23],
    [20, 8, 2, 3, 9, 21],
  ]
  const progress = roads.map((p) => {
    const lengths = [0]
    for (let i = 1; i < p.length; i++)
      lengths.push(lengths[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
    return lengths.map((v) => v / lengths.at(-1))
  })
  const stacks = [
    [514, 211],
    [526, 208],
    [542, 216],
    [324, 171],
    [175, 138],
    [1154, 534],
  ]
  const trains = [
    [804, 536, 948, 608],
    [596, 781, 745, 855],
    [469, 126, 612, 197],
  ]
  function link(a, b) {
    const i = streets.findIndex(([x, y]) => (a === x && b === y) || (a === y && b === x))
    if (i >= 0) return streets[i][0] === a ? roads[i] : roads[i].slice().reverse()
    const path = via.find((p) => p[0] === Math.min(a, b) && p.at(-1) === Math.max(a, b))
    if (!path) return [places[a], places[b]]
    const points = [places[path[0]]]
    for (let n = 1; n < path.length; n++) points.push(...link(path[n - 1], path[n]).slice(1))
    return a < b ? points : points.reverse()
  }
  function move(index, f) {
    const p = roads[index],
      arc = progress[index]
    let i = 0
    while (i < arc.length - 2 && arc[i + 1] < f) i++
    const a = (f - arc[i]) / (arc[i + 1] - arc[i])
    const [x, y] = p[i],
      [u, v] = p[i + 1]
    return [x + (u - x) * a, y + (v - y) * a]
  }
  function paint(g, camera, t, dusk, sky, cold) {
    const { k, x, y } = camera
    const w = g.canvas.width,
      h = g.canvas.height
    const zoom = k * 0.5
    const px = (a) => Math.round((x + a * k) * 0.5)
    const py = (b) => Math.round((y + b * k) * 0.5)
    const size = Math.max(1, Math.round(zoom * 1.4))
    function dot(col, a, b, dx, dy) {
      g.fillStyle = col
      g.fillRect(Math.round(a), Math.round(b), dx, dy)
    }
    const wet = sky === '冻雨'
    const flow = cold ? 0.31 : wet ? 0.5 : 1
    for (let i = 0; i < roads.length; i++) {
      const p = roads[i]
      const number = dusk ? 3 : 5
      for (let n = 0; n < number; n++) {
        const phase = (t * flow) / (p.length * 3 + 5 + (i % 6)) + n / number + i * 0.163
        const [a, b] = move(i, n % 2 ? 1 - (phase % 1) : phase % 1)
        const u = px(a),
          v = py(b) + size * (1 - (n % 2) * 2)
        if (u < 0 || u > w || v < 0 || v > h) continue
        const police = i === 13 && n === 2
        dot('#142038', u - 1, v - size, size * 4, size * 2)
        dot(police ? '#dde6ee' : n % 2 ? '#9eb8cf' : '#ae6853', u, v - size, size * 3, size)
        dot(n % 2 ? '#ffd695' : '#ff8c58', u + (n % 2 ? 0 : 2) * size, v, size, 1)
        if (police) dot(Math.sin(t * 4) > 0.05 ? '#ff7856' : '#7bc2ff', u + size, v - size * 2, size * 2, size)
        if (dusk || wet) dot('#ffb65b36', u - size, v, size * 5, size * 2)
      }
    }
    for (const [a, b] of beacons) {
      const u = px(a),
        v = py(b - 32)
      if (u < -200 || u > w + 200 || v < -80 || v > h + 80) continue
      const rotation = t * 0.73 + a
      const dx = Math.cos(rotation) * 142 * zoom,
        dy = Math.sin(rotation) * 30 * zoom
      if (dusk || cold) {
        const gradient = g.createLinearGradient(u, v, u + dx, v + dy)
        gradient.addColorStop(0, '#ffedb8aa')
        gradient.addColorStop(1, '#f9f8d900')
        g.fillStyle = gradient
        g.beginPath()
        g.moveTo(u, v)
        g.lineTo(u + dx - dy * 0.5, v + dy + dx * 0.08)
        g.lineTo(u + dx + dy * 0.5, v + dy - dx * 0.08)
        g.fill()
      }
      dot('#fff4ba', u - size, v - size, 3 * size, 2 * size)
    }
    const cyan = cold ? '#d8eff8' : '#83e4d7'
    for (let i = 0; i < 12; i++) {
      const a = i * 9
      dot((Math.floor(t * 5) + 12 - i) % 12 === 0 ? '#fffbe3' : cyan, px(991 + a), py(699 - a * 0.5), size, size)
    }
    if (!cold && k > 1.16) {
      const q = (t * 0.05) % 1
      const u = px(950 + q * 208),
        v = py(710 - q * 104 - Math.max(0, q - 0.5) * 84)
      if (u > -40 && u < w + 40 && v > -40 && v < h + 40) {
        g.globalAlpha = Math.min(1, q * 8, (1 - q) * 7)
        for (let n = -5; n < 6; n++) {
          const tone = n < -3 ? '#ee705a' : '#edf0ea'
          dot(tone, u + n * zoom, v - n * 0.5 * zoom, 2 * size, size)
          if (Math.abs(n) < 4) dot('#bad6e7', u + n * zoom, v + n * zoom, size, size)
        }
        g.globalAlpha = 1
      }
    }
    for (const [a, b] of stacks) {
      const u = px(a),
        v = py(b)
      if (u < -80 || u > w || v < 0 || v > h + 80) continue
      for (let i = 0; i < 14; i++) {
        const f = (t * 0.16 + i / 14) % 1,
          d = Math.max(1, Math.round((2 + f * 17) * zoom))
        g.globalAlpha = (1 - f) * 0.45
        dot(
          cold ? '#eef9ff' : '#bac2ce',
          u + (32 * f + 3 * Math.sin(f * 10)) * zoom - d * 0.5,
          v - f * 45 * zoom - d,
          d,
          d
        )
      }
      g.globalAlpha = 1
    }
    if (dusk || cold) {
      for (let i = 0; i < 720; i++) {
        const a = (i * 751 + 88) % width,
          b = (i * 193 + 46) % height
        const u = px(a),
          v = py(b)
        if (
          u < 0 ||
          u > w ||
          v < 0 ||
          v > h ||
          Math.abs(b - river(a)) < 42 ||
          a < coast(b) ||
          Math.sin(i + Math.floor(t * 0.25) * 0.11) < -0.42
        )
          continue
        dot('#ffb2572e', u - 2 * size, v - 2 * size, 5 * size, 5 * size)
        dot('#ffcd7d', u, v, size * 2, size)
      }
    }
    for (const [a, b, c, d] of trains) {
      for (let j = 0; j < 7; j++) {
        const f = (t * flow * 0.06 + a * 0.01 - j * 0.075 + 1) % 2
        if (f > 1) continue
        const u = px(a + f * (c - a)),
          v = py(b + f * (d - b))
        dot('#304760', u, v, 5 * size, 2 * size)
        dot(j ? '#c89469' : '#fff2bf', u, v - 1, 5 * size, size)
      }
    }
    if (wet || sky === '小雪' || cold) {
      const many = wet ? 250 : cold ? 156 : 75
      for (let i = 0; i < many; i++) {
        const spread = ((i % 9) + 7) * 0.08
        const a = (i * 171 + t * spread * (wet ? 31 : 6)) % w,
          b = (i * 139 + t * spread * (wet ? 171 : 23)) % h
        dot('#e7f5ffab', a, b, spread > 1.08 ? 2 : 1, wet ? 4 : 1)
      }
    }
  }
  globalThis.AtlasArt = { width, height, river, coast, beacons, places, roads, stacks, trains, link, paint }
})()

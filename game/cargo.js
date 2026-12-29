;(() => {
  'use strict'

  const vehicles = { thin: [13, 8], insulated: [14, 7], long: [16, 9], none: [0, 0] }
  const beds = {
    flat: [9, 3, '侧翻床'],
    folded: [9, 1, '收起的侧翻床'],
    removed: [0, 0, ''],
    mat: [9, 4, '厚床垫'],
    upright: [9, 2, '立起的厚床垫'],
    bag: [10, 3, '睡袋'],
    roll: [2, 2, '卷好的睡袋'],
  }
  const cageShapes = [
    [6, 4],
    [4, 6],
  ]
  const layouts = new Map()

  function area(rect) {
    return rect ? rect.w * rect.h : 0
  }

  function arrange(length, width, bed, locker, rack) {
    const obstacles = [bed, locker, rack].filter(Boolean)
    const candidates = []
    for (let x = 0; x < length; x++) {
      for (let y = 0; y < width; y++) {
        for (const [w, h] of cageShapes) {
          if (x + w > length || y + h > width) continue
          const blocked = obstacles.some((r) => r.x + r.w > x && r.y < y + h && r.y + r.h > y)
          if (!blocked) candidates.push({ x, y, w, h })
        }
      }
    }
    let best = []
    function load(placed, choices) {
      if (placed.length > best.length) best = placed
      for (let i = 0; i < choices.length; i++) {
        if (placed.length + choices.length - i <= best.length) break
        const next = choices[i]
        const remaining = choices
          .slice(i + 1)
          .filter((r) => r.x >= next.x + next.w || r.y >= next.y + next.h || r.y + r.h <= next.y)
        load([...placed, next], remaining)
      }
    }
    load([], candidates)
    return best
  }

  function plan(mode, position, count = 0, vehicle = 'thin', rail) {
    if (
      !Object.hasOwn(vehicles, vehicle) ||
      !Object.hasOwn(beds, mode) ||
      !['front', 'rear', 'none'].includes(position) ||
      !Number.isSafeInteger(count) ||
      count < 0
    )
      throw new RangeError('货厢配置无效')
    const [length, width] = vehicles[vehicle]
    if (vehicle === 'none')
      return { length, width, bed: null, locker: null, cages: [], free: 0, capacity: 0, fits: count === 0 }
    const [w, h] = beds[mode]
    const bed = w ? { x: 0, y: 0, w, h } : null
    const locker =
      position === 'none' ? null : { x: position === 'front' ? 0 : length - 2, y: width - 2, w: 2, h: 2 }
    const rack = rail === 'tail' ? { x: length - 2, y: 0, w: 2, h: 2 } : null
    const key = [vehicle, mode, position, !!rack].join('/')
    if (!layouts.has(key)) layouts.set(key, arrange(length, width, bed, locker, rack))
    const layout = layouts.get(key)
    const capacity = layout.length
    const cages = layout.slice(0, count).map((cage) => ({ ...cage }))
    const free =
      length * width - area(bed) - area(locker) - area(rack) - cages.reduce((sum, cage) => sum + area(cage), 0)
    return {
      length,
      width,
      bed,
      locker,
      ...(rack ? { rack } : {}),
      cages,
      free,
      capacity,
      fits: count <= capacity,
    }
  }

  const tile = 12
  const ink = '#071422'
  const steel = '#9cb5c2'
  const edge = '#d2e4df'
  const navy = '#284152'
  const shade = '#172b3c'
  const chrome = [edge, steel, '#567284']
  const amber = '#ffb657'
  const rect = (x, y, w, h, color) => `<path fill="${color}" d="M${x} ${y}h${w}v${h}H${x}Z"/>`
  const path = (d, color) => `<path fill="${color}" d="${d}"/>`
  const at = (x, y, body) => `<g transform="translate(${x} ${y})">${body}</g>`
  const repeat = (values, draw) => values.map(draw).join('')

  function panel(x, y, w, h, [light, paint, dark]) {
    return (
      rect(x, y + 1, w, h - 2, ink) +
      rect(x + 1, y, w - 2, h, ink) +
      rect(x + 1, y + 1, w - 2, h - 2, dark) +
      rect(x + 1, y + 1, w - 3, h - 4, paint) +
      rect(x + 2, y + 1, w - 4, 1, light) +
      rect(x + 1, y + 2, 1, h - 6, light)
    )
  }

  function cab(paint) {
    const shell = paint ? [edge, '#' + paint.cab, shade] : chrome
    let truck =
      panel(3, 18, 35, 80, shell) +
      panel(1, 25, 5, 66, ['#507185', navy, shade]) +
      panel(9, 13, 28, 90, shell) +
      rect(11, 16, 22, 84, '#718fa0') +
      path('M16 17H31V23H23V93H31V99H16V95H13V90H11V26H13V21H16Z', ink) +
      path('M17 19H29V22H21V94H29V97H17V91H14V87H13V29H14V24H17Z', '#1d4056') +
      path('M14 28H17V23H20V34H18V38H16V42H14ZM14 58H16V54H18V50H20V53H19V57H17V61H15V65H14Z', '#568ba0') +
      panel(21, 23, 16, 70, shell)
    for (const x of [25, 29, 33]) truck += rect(x, 29, 1, 58, '#10244345') + rect(x + 1, 30, 1, 56, '#ffffec4d')
    if (paint) {
      for (const y of [25, 87]) truck += rect(22, y, 13, 2, '#' + paint.stripe)
      truck += rect(1, 50, 3, 16, paint.drive === 'electric' ? '#9de9af' : '#1c4b84')
    }
    for (const y of [6, 103]) {
      truck += rect(16, y === 6 ? 9 : 100, 3, 7, ink) + panel(13, y, 8, 7, [steel, navy, ink])
    }
    for (const y of [20, 88]) truck += rect(5, y, 3, 8, '#fff1bb') + rect(5, y + 2, 1, 3, amber)
    return truck
  }

  function chassis(dx, dy, insulated, paint) {
    let truck = rect(13, 25 + dy / 2, 172 + dx, 69, ink)
    const axle = 146 + Math.round(dx * 0.75)
    for (const y of [2, 101 + dy]) {
      truck += panel(axle, y, 27, 13, [navy, shade, ink])
      for (let x = axle + 3; x < axle + 26; x += 4) truck += rect(x, y + 2, 1, 9, ink)
    }
    truck +=
      at(0, dy / 2, cab(paint)) +
      panel(38, 4, 168 + dx, 108 + dy, paint ? [edge, '#' + paint.box, '#' + paint.box] : chrome) +
      rect(41, 8, 161 + dx, 100 + dy, ink)
    for (const y of [5, 107 + dy]) {
      for (let x = 48; x <= 184 + dx; x += 34) {
        truck += rect(x, y, 9, 4, navy) + rect(x + 1, y, 7, 3, '#648091') + rect(x + 2, y, 5, 1, edge)
        truck += rect(x + 4, y + 1, 1, 1, ink)
      }
      truck += rect(40, y + 1, 4, 2, amber) + rect(199 + dx, y + 1, 4, 2, amber)
    }
    if (insulated) {
      for (const y of [10, 100]) {
        truck += panel(44, y, 156 + dx, 6, ['#b8ebeb', '#689bb0', '#315470'])
        for (let x = 54; x < 196 + dx; x += 12) truck += rect(x, y + 1, 1, 3, '#315470')
      }
    }
    truck += rect(201 + dx, 18, 5, 80 + dy, shade)
    for (const y of [10, 90 + dy]) {
      truck +=
        panel(201 + dx, y, 7, 16, [steel, shade, ink]) +
        rect(203 + dx, y + 2, 3, 7, '#e26453') +
        rect(203 + dx, y + 10, 3, 3, amber)
    }
    for (const y of [27, 81 + dy]) truck += rect(202 + dx, y, 4, 8, steel) + rect(203 + dx, y + 2, 3, 4, navy)
    for (const x of [203, 210]) {
      truck += at(x + dx, 51 + dy / 2, path('M0 6h2V4h2V2h2V0h3v3H7v2H5v4h2v2h2v3H6v-2H4v-2H2V8H0Z', '#80d8c9'))
    }
    return truck
  }

  function floorGrid(layout) {
    const w = layout.length * tile
    const h = layout.width * tile
    let deck = rect(0, 0, w, h, '#294152')
    for (let y = 0; y < h; y += tile) {
      deck +=
        rect(0, y, w, 1, '#526778') +
        rect(0, y + 1, w, 1, '#1b3042') +
        rect(0, y + 6, w, 1, '#243a4b') +
        rect(0, y + 7, w, 1, '#304858')
    }
    for (let x = 0; x < w; x += tile) {
      deck += rect(x, 0, 1, h, '#445d6e')
      for (let y = 0; y < h; y += tile) deck += rect(x, y, 1, 1, '#7991a1')
    }
    if (layout.locker?.x > 0) {
      const top = layout.locker.y * tile
      const right = layout.locker.x * tile
      deck += '<g><title>尾门这边被工具箱挡住了。</title>' + rect(0, top, right, h - top, '#08213166')
      for (let x = -24; x < right; x += 8) {
        const leftX = Math.max(x, 0)
        const rightX = Math.min(x + 24, right)
        deck += path(
          `M${leftX} ${h + x - leftX}L${rightX} ${h + x - rightX}v1L${leftX} ${h + x - leftX + 1}Z`,
          '#b99b6a77'
        )
      }
      deck += '</g>'
    }
    return deck
  }

  function pillow(h) {
    return at(
      5,
      Math.floor((h - 24) / 2),
      panel(0, 0, 16, 24, ['#fff9dc', '#e9dfc5', '#9eaaab']) +
        path('M3 4h2v1h2v1H4v-1H3ZM10 17h2v-2h1v4H9v-1h1Z', '#c6c4b2') +
        rect(4, 8, 1, 9, '#fff4d7') +
        rect(6, 3, 7, 1, '#fff4d7')
    )
  }

  function bedding(mode, w, h) {
    const mint = ['#bbe0cc', '#64b1a3', '#327078']
    const denim = ['#b9d6db', '#6996b5', '#405e7a']
    const quilt = ['mat', 'upright'].includes(mode) ? denim : mint
    if (mode === 'roll') {
      return (
        panel(2, 1, 20, 22, mint) +
        panel(2, 2, 20, 7, mint) +
        rect(3, 13, 18, 2, mint[2]) +
        rect(3, 15, 18, 1, mint[0]) +
        repeat([6, 15], (x) => rect(x, 2, 3, 20, shade) + rect(x, 10, 3, 3, amber))
      )
    }
    if (mode === 'folded' || mode === 'upright') {
      let folded = panel(0, 0, w, h, chrome) + panel(2, 1, w - 4, h - 2, quilt)
      for (let x = 6; x < w - 4; x += 6) folded += rect(x, 3, 3, 1, quilt[0])
      return (
        folded +
        repeat(
          [13, 51, 90],
          (x) =>
            rect(x, 1, 5, h - 2, navy) +
            rect(x, 1, 1, h - 2, shade) +
            rect(x, h / 2 - 2, 5, 4, edge) +
            rect(x + 1, h / 2 - 1, 3, 2, '#748797')
        )
      )
    }
    if (mode === 'bag') {
      let bag =
        panel(1, 6, w - 2, h - 12, mint) +
        panel(4, 3, w - 9, h - 6, mint) +
        panel(8, 1, 28, h - 2, mint) +
        panel(11, 5, 22, h - 10, ['#84ada6', navy, shade]) +
        panel(14, 8, 16, h - 15, ['#fff4d8', '#e4d6b7', '#869b97']) +
        rect(32, 4, w - 39, h - 8, mint[1])
      for (let x = 40; x < w - 8; x += 10) {
        bag +=
          rect(x, 5, 1, h - 10, mint[2]) + rect(x + 1, 6, 1, h - 12, '#8bc4b1') + rect(x + 4, 6, 4, 1, mint[0])
      }
      return bag + rect(33, h - 9, w - 40, 2, navy) + rect(34, h - 9, 6, 3, amber)
    }
    let bed =
      panel(0, 0, w, h, chrome) +
      panel(2, 2, w - 4, h - 4, ['#ece1cb', '#b8c4b9', '#839e9e']) +
      pillow(h) +
      panel(24, 2, w - 26, h - 4, quilt)
    for (let x = 42; x < w - 6; x += 12) {
      bed += rect(x, 5, 2, h - 10, quilt[2]) + rect(x + 2, 5, 1, h - 10, quilt[0])
    }
    for (let y = 10; y < h - 6; y += 12)
      bed += rect(34, y, w - 39, 2, quilt[2]) + rect(35, y + 2, w - 40, 1, quilt[0])
    return (
      bed +
      rect(26, 4, 8, h - 9, '#e7e2c6') +
      rect(32, 4, 2, h - 9, '#b2bdb2') +
      rect(27, 5, 1, h - 12, '#fff4d7') +
      rect(w - 14, h - 10, 8, 4, '#efce90')
    )
  }

  function toolbox() {
    return (
      panel(0, 1, 24, 22, ['#f3a47e', '#b65047', '#762f35']) +
      rect(1, 15, 22, 2, shade) +
      rect(3, 4, 18, 1, '#eb7e57') +
      panel(5, 6, 14, 7, chrome) +
      rect(8, 8, 8, 3, shade) +
      repeat([4, 16], (x) => rect(x, 13, 4, 6, ink) + rect(x + 1, 14, 2, 4, '#fdd582'))
    )
  }

  function crate(w, h) {
    let box = panel(0, 0, w, h, chrome) + panel(2, 2, w - 4, h - 4, ['#ffdc8c', '#dd8839', '#994e2f'])
    for (let x = 6; x < w - 6; x += 6) box += rect(x, 5, 2, h - 11, '#bb652e') + rect(x + 2, 5, 1, h - 11, amber)
    box += rect(4, h / 2 - 2, w - 8, 4, '#a15332') + rect(4, h / 2 - 2, w - 8, 1, '#ffd898')
    box += repeat(
      [8, w - 13],
      (x) =>
        rect(x, 1, 5, h - 2, shade) +
        rect(x + 1, 1, 1, h - 2, '#4e6370') +
        panel(x - 1, h / 2 - 4, 7, 8, chrome) +
        rect(x + 1, h / 2 - 2, 3, 3, navy)
    )
    box += at(
      w / 2 - 9,
      h / 2 - 7,
      rect(0, 0, 18, 15, '#a15332') +
        rect(0, 0, 17, 14, '#f6e1b4') +
        rect(2, 2, 8, 1, navy) +
        rect(2, 4, 11, 1, '#937f68') +
        repeat([2, 4, 5, 8, 10, 11, 14], (x) => rect(x, 7, 1, 5, navy))
    )
    for (const x of [1, w - 6])
      for (const y of [1, h - 6]) box += rect(x, y, 5, 5, steel) + rect(x + 1, y + 1, 2, 2, shade)
    return box
  }

  function view(mode, position, count = 0, vehicle = 'thin', placed, paint, rail) {
    const layout = plan(mode, position, count, vehicle, rail)
    if (vehicle === 'none') return '<p class="note">车已交割。寄存物品随下次提车取回。</p>'
    const { bed, locker, length, width } = layout
    const cages = placed || layout.cages
    const dx = (length - vehicles.thin[0]) * tile
    const dy = Math.max(0, width - vehicles.thin[1]) * tile
    const top = (116 + dy - width * tile) / 2
    let deck = floorGrid(layout)
    const labels = ['货厢俯视图，尾门在右', '净长' + length * 20 + '厘米，净宽' + width * 20 + '厘米']
    function place({ x, y, w, h }, label, art) {
      const size = `${w * 20} × ${h * 20} 厘米`
      deck += at(
        x * tile,
        y * tile,
        `<title>${label}　${size}</title>` +
          '<g class="' +
          (label === '工具箱' ? 'locker' : label === '货笼' ? 'crate' : 'bed') +
          '">' +
          art +
          '</g>'
      )
    }
    if (bed) {
      place(bed, beds[mode][2], bedding(mode, bed.w * tile, bed.h * tile))
      labels.push('左上' + beds[mode][2])
    }
    if (locker) {
      place(locker, '工具箱', toolbox())
      labels.push(position === 'rear' ? '工具箱靠尾门，斜线处无法直推' : '工具箱靠车头')
    }
    if (layout.rack) {
      const { x } = layout.rack
      deck += rect(0, 0, x * tile, 24, '#efaa4833')
      for (let i = 0; i < x * tile - 7; i += 8) deck += path('M' + i + ' 24l6 -24h2l-6 24Z', '#e8bd6470')
      deck += at(
        x * tile,
        0,
        '<title>电源尾架 · 40 × 40 厘米</title>' +
          panel(0, 0, 24, 24, [edge, '#36586c', ink]) +
          rect(3, 4, 18, 16, ink) +
          rect(5, 6, 14, 12, '#438f84') +
          path('M12 6h4l-4 5h4l-5 7 1-5H8Z', amber)
      )
      labels.push('驻车电源尾架挡住斜线处')
    }
    for (const cage of cages) place(cage, '货笼', crate(cage.w * tile, cage.h * tile))
    labels.push('已装' + cages.length + '笼')
    return `<div class="cargo-cutaway">
      <svg viewBox="0 0 ${220 + dx} ${116 + dy}" role="img" aria-label="${labels.join('，')}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">
        ${chassis(dx, dy, vehicle === 'insulated', paint)}${at(44, top, deck)}
      </svg>
      <div aria-hidden="true"><span>车头</span><span>${length / 5} m × ${width / 5} m</span><span>尾门</span></div>
    </div>`
  }

  function own(s, count) {
    const boxes = s.job?.stow ? Dock.manifest(s).boxes : null
    return view(s.bed, s.locker, count, Garage.model(s), boxes, Motorpool.paintwork(s), s.retrofit?.rail)
  }

  globalThis.Cargo = { plan, view, own, floorGrid, bedding, toolbox }
})()

import { cellCm, shortSide } from '../game/cargo-space.js'

type Box = { x: number; y: number; w: number; h: number }
type Layout = {
  length: number
  width: number
  bed: Box | null
  locker: Box | null
  rack?: Box
  cages: Box[]
  capacity: number
}
type Frame = {
  width: number
  height: number
  x: number
  y: number
  tile: number
  label: string
  shell: string
  floor: string
  contents: string
}
type Move = {
  key: 'bed' | 'locker'
  name: string
  action: string
  layout: Layout
  sprite: string
}
type Bay = {
  frame: Frame
  layout: Layout
  night: boolean
  snow: boolean
  plate: string
  order: { name: string; count: number; loaded: boolean; destination: string } | null
  tags: { number: number; box: Box }[]
  duration: string
  conflict: string
  moves: Move[]
  both: Layout | null
}
type Preview = { key: Move['key'] | 'current' | 'both'; layout: Layout; moves: Move[] }
function projections(b: Bay) {
  const views: Preview[] = [{ key: 'current', layout: b.layout, moves: [] }]
  for (const move of b.moves) views.push({ key: move.key, layout: move.layout, moves: [move] })
  if (b.both) views.push({ key: 'both', layout: b.both, moves: b.moves })
  return views
}

const left = 10
const top = 11
const width = (f: Frame) => f.width + 24
const height = (f: Frame) => f.height + 22
const path = (color: string, d: string) => `<path fill="#${color}" d="${d}"/>`
const at = (x: number, y: number, body: string) => `<g transform="translate(${x} ${y})">${body}</g>`
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h-${w}Z`
const repeat = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')

function apron({ frame: f, night, snow }: Bay) {
  const w = width(f)
  const h = height(f)
  const warm = night ? 'f9ba64' : 'eac489'
  const curb = night ? '41536b' : '637c8a'
  const chalk = night ? '8394ad' : 'a9b6bc'
  const ice = snow ? chalk : curb
  const seam = '0d1c2b'
  const tracks = [26, h - 37]
    .map(
      (y) =>
        path('11283a77', rect(0, y, w, 11)) +
        path(
          '15233677',
          repeat(Math.ceil(w / 6), (i) => rect(i * 6, y, 2, 11))
        )
    )
    .join('')
  const lamp = (y: number) =>
    at(
      w - 31,
      y,
      path('ff774615', 'M0 4h8V2h13V0h10v24h-9v-2H9v-2H0Z') +
        path('ff6b4035', 'M1 7h12V5h10v13H11v-1H1Z') +
        path('ff765155', 'M1 9h9V8h4v8H7v-1H1Z')
    )
  const edge = (y: number) =>
    at(
      0,
      y,
      path(seam, rect(0, 0, w, 5)) +
        path(curb, rect(0, 1, w, 3)) +
        path(
          chalk,
          repeat(6, (i) => rect(i * 49 + 1, 1, 46, 1))
        ) +
        path(
          '192c42',
          repeat(6, (i) => rect(i * 49, 1, 1, 3))
        ) +
        path(ice, 'M3 0h11v2h13v1h5v2H21v1H5v1H0V1h3ZM73 0h29v2h10v2H69V1h4Z')
    )
  const ramp = at(
    w - 30,
    h / 2 - 28,
    path(seam, rect(0, 0, 29, 58)) +
      path('516678', rect(0, 1, 28, 55)) +
      path('283d51', rect(1, 2, 24, 53)) +
      path(
        '44596a',
        repeat(5, (i) => rect(3 + i * 4, 4, 2, 49))
      ) +
      path('122638', rect(24, 1, 3, 55)) +
      path(
        warm,
        repeat(7, (i) => `M24 ${i * 8 + 5}l3 -3v4l-3 3Z`)
      )
  )
  const shine = night ? path('ffa33021', `M0 18l29 14v12L0 48ZM0 ${h - 18}l29 -14v-12L0 ${h - 48}Z`) : ''
  return (
    path(night ? '182d41' : '31495a', rect(0, 0, w, h)) +
    tracks +
    path(
      curb,
      repeat(94, (i) => rect((i * 71) % w, (i * 31) % h, (i % 4) + 1, 1))
    ) +
    path(
      '10202e88',
      repeat(86, (i) => rect((i * 39) % w, (i * 23) % h, (i % 3) + 1, 1))
    ) +
    path(warm, rect(4, 8, w - 8, 1) + rect(4, h - 9, w - 8, 1)) +
    edge(0) +
    edge(h - 5) +
    path(ice, `M${w - 40} 0h37v5h-5v2h-13V5h-16V3h-3ZM0 ${h - 18}h3v5h6v4h11v3h7v4H0Z`) +
    path(
      chalk,
      repeat(9, (i) => rect(w - 44 + i * 5, h - 6 - (i % 3), 2, 1))
    ) +
    path('08162785', rect(13, top + 18, 40, h - 51) + rect(48, top + 6, w - 71, h - 18)) +
    path('0a1424aa', rect(48, top + 6, w - 72, h - 22)) +
    shine +
    ramp +
    lamp(18) +
    lamp(h - 42)
  )
}

function corners(w: number, h: number, c: string) {
  return path(c, `M0 0h8v2H2v6H0ZM${w} 0h-8v2h6v6h2ZM0 ${h}h8v-2H2v-6H0ZM${w} ${h}h-8v-2h6v-6h2Z`)
}

function gap(layout: Layout) {
  const { capacity, width, length, bed, rack, locker } = layout
  if (capacity) return null
  const lo = width - (locker?.x ? locker.h : 0)
  const high = rack?.h || 0
  const door = lo - high < shortSide
  const hi = door ? high : Math.max(high, bed?.h || 0)
  const x = door ? length - 1 : Math.max(4, (bed?.w || length) - 2)
  const span = lo - hi
  if (span <= 0 || span >= shortSide) return null
  return { x, hi, span }
}

function measure(layout: Layout, tile: number) {
  const pinch = gap(layout)
  if (!pinch) return ''
  const { x, hi, span } = pinch
  const h = span * tile
  return at(
    x * tile,
    hi * tile,
    path('fcca7d', rect(-4, 0, 9, 2) + rect(-4, h - 2, 9, 2) + rect(0, 1, 1, h - 2) + rect(-6, h / 2, 7, 1)) +
      at(
        -28,
        h / 2,
        path('112033', rect(-21, -8, 42, 17)) +
          path('eaa856', rect(-21, -8, 2, 17)) +
          `<text fill="#ffdf9e" text-anchor="middle" font-size="10" y="4">${span * cellCm} cm</text>`
      )
  )
}

function shade(layout: Layout, tile: number) {
  const w = layout.length * tile
  const h = layout.width * tile
  const objects = [layout.bed, layout.locker, layout.rack]
    .map((box) => {
      if (!box) return ''
      const x = box.x * tile
      const y = box.y * tile
      return rect(x, y, Math.min(w - x, box.w * tile + 3), Math.min(h - y, box.h * tile + 4))
    })
    .join('')
  return (
    path('0c192e87', objects) +
    path('07172253', rect(0, 0, w, 3) + rect(0, 0, 3, h) + rect(0, h - 2, w, 2)) +
    path('f4bd6713', `M${w} 15h-18v6h-16v8h-16v${h - 58}h16v8h16v6h18Z`) +
    path('f7c98017', `M${w} 19h-9v6h-9v${h - 50}h9v6h9Z`)
  )
}

function stencil({ x, y, w, h }: Box, tile: number) {
  const a = w * tile - 4
  const b = h * tile - 4
  return at(
    x * tile + 2,
    y * tile + 2,
    path('50d9b227', rect(0, 0, a, b)) +
      `<rect x="1" y="1" width="${a - 2}" height="${b - 2}" stroke="#83dbc9" stroke-dasharray="3 3" fill="none"/>` +
      corners(a, b, 'adffe1') +
      at(a / 2 - 6, b / 2 - 5, path('83d5bd', 'M0 4h2V2h2V0h3v2H5v2H3v2h2v2h2v2H4V8H2V6H0ZM5 4h8v2H5Z'))
  )
}

function hatch(box: Box, tile: number) {
  const w = box.x * tile
  const h = box.h * tile
  const stripes = repeat(Math.ceil((w + h) / 8), (i) => {
    const x = i * 8 - h
    const x1 = Math.max(x, 0)
    const x2 = Math.min(x + h, w)
    return `M${x1} ${h + x - x1}L${x2} ${h + x - x2}v2L${x1} ${h + x - x1 + 2}Z`
  })
  return at(0, box.y * tile, path('181b27a1', rect(0, 0, w, h)) + path('f1a65d82', stripes))
}

function marks(b: Bay, { layout, key }: Preview) {
  const tile = b.frame.tile
  const { locker, rack, cages } = layout
  return (
    `<g data-plan="${key}">` +
    (locker?.x ? hatch(locker, tile) : '') +
    (rack ? hatch(rack, tile) : '') +
    shade(layout, tile) +
    (b.order?.loaded ? '' : cages.map((c) => stencil(c, tile)).join('')) +
    measure(layout, tile) +
    '</g>'
  )
}

function projected({ frame: { tile }, moves }: Bay) {
  return moves
    .map(({ key, layout, sprite }) => {
      const slot = layout[key]
      if (!slot) return ''
      return (
        `<g class="cg-alt-${key}">` +
        at(slot.x * tile, slot.y * tile, sprite + corners(slot.w * tile, slot.h * tile, 'ffe39a')) +
        '</g>'
      )
    })
    .join('')
}

function labels({ tags, frame: { tile } }: Bay) {
  return tags
    .map(({ number, box }) =>
      at(
        (box.x + box.w / 2) * tile,
        (box.y + box.h / 2) * tile,
        path('0b2235', rect(-11, -8, 22, 17)) +
          path('fce9c2', rect(-10, -7, 20, 14)) +
          `<text fill="#283645" font-size="10" font-weight="bold" text-anchor="middle" y="4">${number}</text>`
      )
    )
    .join('')
}

function target({ frame: f, layout }: Bay, move: Move) {
  const box = layout[move.key]
  const to = move.layout[move.key]
  if (!box || !to) return ''
  const pos = (r: Box, prefix: string) => {
    const x = left + f.x + (r.x + r.w / 2) * f.tile
    const y = top + f.y + (r.y + r.h / 2) * f.tile
    return `--${prefix}x:${(100 * x) / width(f)}%;--${prefix}y:${(100 * y) / height(f)}%;--${prefix}w:${(100 * r.w * f.tile) / width(f)}%;--${prefix}h:${(100 * r.h * f.tile) / height(f)}%`
  }
  const title = `试摆 · ${move.action}`
  return `<button type="button" class="cg-target" data-go="cargo-try:${move.key}" data-shift="${(to.x - box.x) * f.tile}" style="${pos(box, '')};${pos(to, 'to-')}" aria-pressed="false" aria-label="${title}" title="${title}"></button>`
}

function scene(b: Bay, views: Preview[]) {
  const { frame: f, moves } = b
  const length = b.layout.length * f.tile
  const span = b.layout.width * f.tile
  const lamp = b.night
    ? path('10234269', rect(0, 0, length, span)) +
      path('d27e3a2b', `M${length} 8h-18v5h-19v6h-17v10h-15v${span - 58}h15v10h17v6h19v5h18Z`) +
      path('ffbf672c', `M${length} 11h-9v5h-12v9h-13v${span - 50}h13v9h12v5h9Z`)
    : ''
  const frost = b.snow
    ? path('c4e2ee', 'M44 4h11v2h-5v1h-8V5h2ZM33 14h4v2h-8v-1h4ZM7 46h3v18H8v4H7ZM88 5h6v1h-6Z') +
      path(
        'def2ef',
        repeat(13, (i) => rect(105 + i * 7, 4 + (i % 2), 2 + (i % 4), 1))
      )
    : ''
  const floor = f.floor + lamp + views.map((v) => marks(b, v)).join('')
  const deck = at(f.x, f.y, floor + f.contents + projected(b) + labels(b))
  const truck = at(left, top, f.shell + frost + deck)
  return `<div class="cargo-cutaway cg-map">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width(f)} ${height(f)}" shape-rendering="crispEdges" role="img" aria-label="${describe(b, views[0])}">
      ${apron(b)}${truck}
    </svg>
    ${moves.map((m) => target(b, m)).join('')}
  </div>`
}

function clearance({ locker, rack, capacity }: Layout) {
  if (!capacity) return `货笼窄边 ${shortSide * cellCm} cm`
  if (rack && locker?.x) return '尾门两侧受阻'
  if (rack) return '电源尾架挡住一侧'
  if (locker?.x) return '工具箱挡住一侧'
  return '尾门畅通'
}

function describe(b: Bay, { layout, moves }: Preview) {
  const pinch = gap(layout)
  const base = moves.length
    ? '试摆，' + moves.map((m) => m.action).join('，') + '，' + clearance(layout)
    : b.frame.label
  return base + (pinch ? '，通道净宽' + pinch.span * cellCm + '厘米' : '')
}

function ticket(b: Bay, view: Preview) {
  const { key, layout, moves } = view
  const { order } = b
  const need = order && !order.loaded ? order.count : 0
  const missing = Math.max(0, need - layout.capacity)
  const title =
    key === 'both' ? '试摆 · 两件' : moves.length ? '试摆 · ' + moves[0].action : order ? order.name : '空车'
  const info = order && !order.loaded && !moves.length ? `<span> · ${order.count} 笼</span>` : ''
  const status = missing ? '差 ' + missing + ' 个货位' : need ? '货位够用' : ''
  const label = order?.loaded ? '已装 ' + order.count + ' 笼' : '可直推 ' + layout.capacity + ' 笼'
  const detail = order?.loaded ? '送往' + order.destination : clearance(layout)
  return `<div class="cg-ticket" data-plan="${key}" data-description="${describe(b, view)}">
    <div><b>${title}</b>${info}<small>${detail}</small></div>
    <div${missing || !layout.capacity ? ' class="cg-short"' : ''}><b>${label}</b><small>${status}</small></div>
  </div>`
}

const quilt =
  path('07192d', 'M0 1h24v22H0Z') +
  path('578385', 'M1 2h22v20H1Z') +
  path('eff2d9', 'M2 3h20v6H2Z') +
  path('c6cec3', 'M3 7h18v2H3ZM4 4h2v1H4Z') +
  path('244354', 'M2 9h20v12H2Z') +
  path('5bb09e', 'M2 10h20v10H2Z') +
  path('bde3ce', 'M2 10h20v2H2ZM3 13h1v6H3Z') +
  path('43767a', 'M8 12h1v8H8ZM15 12h1v8h-1Z')

function control(m: Move, b: Bay) {
  const icon = `<svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges">${m.key === 'bed' ? quilt : m.sprite}</svg>`
  const capacity = m.layout.capacity
  const same = capacity === b.layout.capacity
  const room = capacity ? (same ? '仍可装' : '可装') + ' ' + capacity + ' 笼' : '装不下'
  const insufficient = b.both && b.order && b.both.capacity < b.order.count
  const combined = b.both
    ? `<button class="lb-move cg-add${insufficient ? ' cg-short' : ''}" data-go="cargo-add:${m.key}">
    <span><small>${m.action}</small><b>一起试摆</b></span><em><b>共 ${b.both.capacity} 笼</b></em>
  </button>`
    : ''
  return `<div class="cg-move">
    <button class="cg-icon" data-go="cargo-icon:${m.key}" aria-pressed="false" aria-label="试摆 · ${m.action}">${icon}<small>试摆</small><small>复位</small></button>
    <button class="lb-move" data-go="move:${m.key}">
      <span><small>${m.name}</small><b><i>先</i>${m.action}</b></span>
      <em><b>${room}</b><small>${b.duration}</small></em>
    </button>
    ${combined}
  </div>`
}

export function cargoBay(b: Bay) {
  const note = b.layout.rack ? '<div class="cg-rack">电源尾架占了 40 × 40 cm，工坊可改到壁轨。</div>' : ''
  const views = projections(b)
  const tickets = views.map((v) => ticket(b, v)).join('')
  const controls = b.moves.map((m) => control(m, b)).join('')
  return `<div class="cg-bay"><div class="lb-panel">${b.plate}${scene(b, views)}
    <div class="cg-orders" role="status">${tickets}</div>${note}
  </div>${b.conflict}${controls}
  <button type="button" class="cg-cancel" data-go="cargo-clear">取消试摆</button></div>`
}

function selectView(bay: HTMLElement, view: Preview['key']) {
  if (view === 'current') delete bay.dataset.preview
  else bay.dataset.preview = view
  for (const target of bay.querySelectorAll<HTMLButtonElement>('[aria-pressed]')) {
    const key = target.dataset.go?.split(':')[1]
    target.setAttribute('aria-pressed', String(view === 'both' || view === key))
  }
  const ticket = bay.querySelector<HTMLElement>(`.cg-ticket[data-plan="${view}"]`)
  if (ticket?.dataset.description)
    bay.querySelector('.cg-map svg')?.setAttribute('aria-label', ticket.dataset.description)
}

export function dropPreview(panels: HTMLElement) {
  const bay = panels.querySelector<HTMLElement>('.cg-bay[data-preview]')
  if (!bay) return false
  const target = bay.querySelector<HTMLButtonElement>('.cg-target[aria-pressed="true"]')
  selectView(bay, 'current')
  target?.focus({ preventScroll: true })
  target?.scrollIntoView({ block: 'nearest' })
  return true
}

export function previewCargo(panels: HTMLElement, key: string) {
  const bay = panels.querySelector<HTMLElement>('.cg-bay')
  if (!bay || (key !== 'bed' && key !== 'locker')) return
  const active = bay.dataset.preview
  if (active === key) return dropPreview(panels)
  const other = key === 'bed' ? 'locker' : 'bed'
  selectView(bay, active === 'both' ? other : active ? 'both' : key)
  const first = active === 'both' ? other : active || key
  const button = bay.querySelector<HTMLButtonElement>(`[data-go="move:${first}"]`)
  button?.focus({ preventScroll: true })
  button?.scrollIntoView({ block: 'nearest' })
}

export function cargoMoved(panels: HTMLElement, key: string, still: boolean) {
  const bay = panels.querySelector<HTMLElement>('.cg-bay')
  if (!bay || still || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const moved = bay.querySelector<SVGGElement>(key === 'locker' ? '.locker' : '.bed')
  if (!moved) return
  const target = bay.querySelector<HTMLButtonElement>(`[data-go="cargo-try:${key}"]`)
  const x = Number(target?.dataset.shift || 0)
  moved.animate(
    [
      { transform: `translate(${x}px,0)` },
      { transform: `translate(${x * 0.6}px,-4px)` },
      { transform: 'translate(0,0)' },
    ],
    { duration: 320, easing: 'steps(8,end)' }
  )
}

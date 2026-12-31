type Box = { x: number; y: number; w: number; h: number }
type Layout = {
  length: number
  width: number
  bed: Box | null
  locker: Box | null
  rack?: Box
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
type Move = { name: string; action: string } & ({ key: 'bed' } | { key: 'locker'; sprite: string })
type Bay = {
  frame: Frame
  layout: Layout
  night: boolean
  snow: boolean
  plate: string
  order: { name: string; count: number; loaded: boolean; destination: string } | null
  tags: { number: number; box: Box }[]
  damp: boolean
  moves: Move[]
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

function wear(w: number, h: number, damp: boolean) {
  const tracks = repeat(12, (i) => {
    const x = w - 20 - ((i * 31) % (w - 26))
    const y = 6 + ((i * 29) % (h - 14))
    return rect(x, y, 4 + (i % 5), 1) + rect(x + 9, y + 1, 2, 1)
  })
  const scuffs = path('8aa5a84c', tracks)
  if (!damp) return scuffs
  const water = at(
    w - 56,
    h - 38,
    path('0c2438ad', 'M1 9h6V7h9V5h14v3h6v2h7v2h-4v2h-9v3H12v-2H4v-2H1ZM33 4h7v2h-7ZM45 8h5v2h-5Z') +
      path('88c2cc99', 'M5 12h6v1H5ZM16 15h8v1h-8ZM26 8h4v1h-4ZM46 8h2v1h-2Z')
  )
  return scuffs + water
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

function scene(b: Bay) {
  const { frame: f } = b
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
  const floor = f.floor + wear(length, span, b.damp) + lamp + shade(b.layout, f.tile)
  const deck = at(f.x, f.y, floor + f.contents + labels(b))
  const truck = at(left, top, f.shell + frost + deck)
  return `<div class="cargo-cutaway cg-map">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width(f)} ${height(f)}" shape-rendering="crispEdges" role="img" aria-label="${f.label}">
      ${apron(b)}${truck}
    </svg>
  </div>`
}

function ticket({ order, layout }: Bay) {
  const name = order?.name || '空车'
  const status = order ? (order.loaded ? '已装' : '留单') + ' · ' + order.count + ' 笼' : ''
  const route = order ? '<small>送往' + order.destination + '</small>' : ''
  const rack = layout.rack ? '<small>电源尾架 · 40 × 40 cm</small>' : ''
  return `<div class="cg-ticket"><div><b>${name}</b>${route}</div><div><b>${status}</b>${rack}</div></div>`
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

function control(m: Move) {
  const icon = m.key === 'bed' ? quilt : m.sprite
  return `<button type="button" class="lb-move" data-go="move:${m.key}">
    <svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges">${icon}</svg>
    <span>${m.name}</span><b>${m.action}</b>
  </button>`
}

export function cargoBay(b: Bay) {
  return `<div class="cg-bay"><div class="lb-panel">${b.plate}${scene(b)}${ticket(b)}</div>
    ${b.moves.map(control).join('')}</div>`
}

export function captureCargoMove(panels: HTMLElement, key: Move['key']) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const item = () => panels.querySelector<SVGGElement>(key === 'locker' ? '.cg-map .locker' : '.cg-map .bed')
  const before = item()
  if (!before) return
  const x = (el: SVGGElement) => {
    const group = el.parentNode
    return group instanceof SVGGElement && group.transform.baseVal.numberOfItems
      ? group.transform.baseVal.getItem(0).matrix.e
      : 0
  }
  const from = x(before)
  return () => {
    const moved = item()
    if (!moved) return
    const travel = from - x(moved)
    moved.animate(
      [
        { transform: `translate(${travel}px,0)` },
        { transform: `translate(${travel * 0.6}px,-4px)` },
        { transform: 'translate(0,0)' },
      ],
      { duration: 320, easing: 'steps(8,end)' }
    )
  }
}

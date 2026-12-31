import { gate, loadingFloor, apron, motion, type YardView } from './dock-view.ts'
import { vehicleDock } from './vehicle-view.ts'
import { DockYard } from './dock-yard.ts'
import { DockCases, type Gauge } from './dock-cases.ts'
import { CampPixel, type Pixels } from './camp-pixel.ts'
import { canvas as getCanvas, element } from './room-elements.ts'
import { slack, tension, marks } from './dock-rules.ts'
import type { DockBox, DockBoard, DockPlan, DockTag, DockStage, DockState, DockJob } from './dock-state'
import type { Weather } from './climate'
import type { Paint, Truck } from './vehicle'
export type Dispatch = DockJob & { open: number; close: number; delay?: number; route?: { bridge?: boolean } }
export type DockWork = DockState & { job: Dispatch | null }
type Point = { x: number; y: number }
type Actor = Point & { k: number }
type Grid = ReturnType<typeof loadingFloor>
export type DockGrip = NonNullable<Parameters<typeof motion>[1]> & { aim: number; over: string; swing?: number }
export type DockScene = {
  s: DockWork & { job: Dispatch }
  zone: number
  weather: Weather
  what: DockStage | 'order'
  p: DockBoard | null
  q: DockPlan
  review: { open: boolean; reason?: string } | null
  moves: { item: 'bed' | 'locker'; label: string }[]
  water: number
  act: (cmd: string, body: string, cls: string, attrs?: string) => string
  chosen: number
  turn: 0 | 1
  lid: number
  cursor: DockBox | null
  adjust: boolean
  motion: string
  target: number
  chat: boolean
  pet: boolean
  hint: string
}
type Setup = DockScene & { model: Truck | null; still: boolean }
type Hit = { go: string; title: string; r: DockBox; cls: string; text: string }
export type DockFrame = Setup & {
  w: number
  h: number
  paint: Paint | null
  unit: number
  portrait: boolean
  floor: number
  booth: number
  front: boolean
  order: boolean
  broken: boolean
  snowing: boolean
  wet: boolean
  night: boolean
  hits: Hit[]
  carts: DockBox[]
  pieces: { up: DockBox; down: DockBox }[]
  eyes: Point[]
  hook?: Point
  gauge?: Gauge
  stain?: DockBox
  squeegee?: Point
  paper?: DockBox
  cat?: Actor
  frame?: YardView
  door?: DockBox
  grid?: Grid
  apron?: DockBox
  park?: DockBox
  land?: DockBox
}
type Work = DockFrame & { p: DockBoard }
type Deck = Work & { grid: Grid; apron: DockBox }
type Dependencies = { W: { daylight(s: DockWork): boolean }; Motorpool: { paintwork(s: DockWork): Paint | null } }
const {
  ink,
  navy,
  steel,
  tin,
  chrome,
  snow,
  paper,
  light,
  gold,
  amber,
  red,
  teal,
  salt,
  bevel,
  bolt,
  bench,
  hazard,
} = DockYard
const { wood, crate, topper, drawBand, buckle, ring, gauge, hand } = DockCases
const { round } = Math
const name = (b: DockTag) => b.number + ' 号 · ' + b.tag
const rect = (x: number, y: number, w: number, h: number) => ({
  x: round(x),
  y: round(y),
  w: round(w),
  h: round(h),
})
const mid = (r: DockBox) => ({ x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 })
function stencil(p: Pixels, x: number, y: number, text: string, fg: string = paper, bg = '#0a192ee0', size = 11) {
  size = size < 12 ? 12 : size
  const w = round([...text].reduce((a, b) => a + (b.charCodeAt(0) < 128 ? 0.55 : 1), 0) * size) + 8
  p.rect(x - w * 0.5 - 1, y - size * 0.5 - 3, w + 2, size + 6, ink)
  p.rect(x - w * 0.5, y - size * 0.5 - 2, w, size + 4, bg)
  p.label(x, y + 0.5, text, size, fg)
}
function zone(
  m: DockFrame,
  go: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  cls = '',
  text = ''
) {
  const r = rect(x - w / 2, y - h / 2, w, h)
  const area = { go, title, r, cls, text }
  m.hits.push(area)
  return area
}
function square(p: Pixels, r: DockBox, c: string, fill = false) {
  const { x, y, w, h } = r
  if (fill) p.rect(x, y, w, h, c + '22')
  for (const a of [x, x + w])
    for (const b of [y, y + h]) {
      p.line(a, b, a + (a === x ? 7 : -7), b, c, 2)
      p.line(a, b, a, b + (b === y ? 7 : -7), c, 2)
    }
}
function operator(p: Pixels, m: DockFrame) {
  const { w, h } = p
  const { portrait, front } = m
  const deskY = front ? Math.floor(h * (portrait ? 0.535 : 0.632)) : m.floor - 1
  const x = front ? w * 0.868 : w * 0.885
  const k = front
    ? Math.min(1.58, (w * 0.228) / 48)
    : Math.min(1.03, (w * 0.16) / 48, Math.max(0.64, (deskY - 50 / m.unit) / 54))
  const table = front ? round(w * 0.25) : round(w * 0.24)
  const u = w - table
  const waterX = u + (front ? table * 0.17 : table * 0.16)
  const waterScale = Math.min(1.3, (table * 0.19) / 19)
  const end = front ? Math.min(h * 0.79, deskY + 44) : deskY + 8
  const clerk = { x, y: deskY, k }
  zone(m, 'dockview:clerk', '问师傅', x, deskY - 24 * k, 44 * k, 50 * k, 'dk-spot', '问师傅')
  if (m.p)
    zone(
      m,
      'dock:water',
      '接水 · ' + m.water + ' 分钟',
      waterX,
      deskY - 12 * waterScale,
      Math.max(31, 25 * waterScale),
      Math.max(35, 31 * waterScale),
      'dk-spot',
      '接水 ' + m.water + ' 分'
    )
  if (front) {
    bevel(p, u, deskY, table, end - deskY, '#38656a')
    for (let i = u + 4; i < w; i += 7) {
      p.rect(i, deskY + 5, 2, end - deskY - 5, '#233847')
      p.rect(i + 2, deskY + 5, 1, end - deskY - 5, '#6a9392')
    }
    p.rect(u, end - 3, table, 3, navy)
    bevel(p, u - 4, deskY - 2, table + 6, 5, '#b57345')
    if (end - deskY > 24) stencil(p, x, deskY + 16, m.p?.drop ? '收 货 处' : '发 货 处', light, '#913e32', 12)
    const boxX = m.portrait ? w * 0.167 : w * 0.085,
      boxY = round(h * (m.order ? (m.portrait ? 0.61 : 0.72) : 0.85))
    const ratio = portrait ? 0.93 : 1.45
    wood(p, boxX - 25 * ratio, boxY, 50 * ratio, 33 * ratio, true)
    m.cat = { x: boxX, y: boxY, k: ratio }
    zone(m, 'dockview:cat', '摸摸猫', boxX, boxY - 9 * ratio, 37 * ratio, 24 * ratio, 'dk-spot', '摸摸猫')
  } else bevel(p, u, deskY, table, 5, '#a56843')
  return { clerk, waterJug: { x: waterX, y: deskY, k: waterScale } }
}
function gateControls(m: DockFrame) {
  if (!m.model) return
  const { x, body, base, door, frame } = gate({ ...m, model: m.model })
  m.door = door
  m.frame = frame
  if (!m.front) return
  const { x: dx, y: dy, h, w } = door
  if (m.order) {
    zone(m, 'nav:cargo', '整理货厢', x + body * 0.265, base - 9, 78, 42, 'dk-cab', '整理货厢')
    if (m.broken)
      zone(
        m,
        'nav:workshop',
        '带着车钥匙去修尾门',
        dx,
        dy + h * 0.66,
        Math.max(54, w * 0.73),
        41,
        'dk-repair',
        '去修尾门'
      )
    return
  }
  if (!m.p) return
  const jam = m.what === 'jam',
    close = m.p.open
  const go = jam ? 'nudge:' + m.p.jam : close ? m.what : m.p.shut ? 'close' : 'open'
  const tag = jam ? '← 推箱角' : close ? '↓ 拉下尾门' : m.p.shut ? '锁门 →' : '↑ 掀开尾门'
  const handleY = dy + h * (close ? 0.063 : jam ? 0.81 : m.p.shut ? 0.9 : 0.865)
  zone(m, 'dock:' + go, tag, dx, handleY, Math.max(59, w * 0.86), Math.max(31, h * 0.24), 'dk-handle', tag)
  if (m.p.shut && !m.p.drop)
    zone(
      m,
      'dock:reopen',
      '再掀一次，检查织带',
      dx,
      dy + h * 0.25,
      Math.max(52, w * 0.74),
      Math.max(28, h * 0.23),
      'dk-check',
      '再掀门'
    )
  if (close && !m.p.drop)
    zone(
      m,
      'dockview:adjust',
      '回去查织带',
      dx,
      dy + h * 0.69,
      Math.max(52, w * 0.73),
      Math.max(28, h * 0.26),
      'dk-check',
      '查织带'
    )
}
function yard(p: Pixels, m: DockFrame) {
  const { w, h, rect: fill } = p
  if (!m.paint) {
    hazard(p, round(w * 0.14), round(h * 0.47), round(w * 0.44), 7)
    stencil(p, w * 0.34, h * 0.42, '等车靠台', paper, navy, 14)
  }
  const y = round(h * (m.order ? (m.portrait ? 0.623 : 0.714) : 0.848))
  bench(p, 0, y, w, h - y)
  bevel(p, 0, y - 2, w, 3, '#b48060', 1)
  p.patch(0, y, w, 9, salt, w * 0.2, 4)
  if (m.order) {
    const pw = Math.min(m.portrait ? w * 0.681 : w * 0.47, 302)
    const ph = round(h * (m.portrait ? 0.251 : 0.195))
    const px = round(m.portrait ? w * 0.024 : w * 0.249),
      py = round(y + 6)
    m.paper = rect(px, py, pw, ph)
    fill(px + 3, py + 5, pw, ph, '#161429ac')
    fill(px - 3, py - 2, pw + 6, ph + 6, '#6a3633')
    fill(px, py, pw, ph, paper)
    for (let j = 0; j < pw; j += 4) fill(px + j, py + ph - 2, 1, 2, '#8b5c4b')
    p.patch(px, py, pw, ph, ['#fffcdb6e', '#cd965e33'], pw * 0.67, 3)
    for (const j of [px + 6, px + pw - 12]) bevel(p, j, py - 5, 8, 9, steel, 1)
    const x = px + pw + (m.portrait ? (w - pw - px) * 0.53 : w * 0.087),
      z = py + ph * 0.54
    p.ellipse(x + 3, z + 8, 20, 7, '#20162892')
    bevel(p, x - 17, z - 2, 34, 11, '#962e2d')
    fill(x - 15, z + 5, 30, 2, paper)
    bevel(p, x - 11, z - 6, 22, 4, '#6c2c2e', 1)
    p.ellipse(x, z - 7, 7, 5, ink)
    fill(x - 6, z - 18, 12, 12, '#a3362c')
    p.ellipse(x, z - 18, 11, 8, ink)
    p.ellipse(x, z - 18, 10, 7, red)
    p.ellipse(x - 2, z - 20, 6, 3, '#eb7853')
    fill(x - 6, z - 21, 6, 1, light)
    if (!m.review?.open) stencil(p, x, z - 9, '暂缓', paper, '#682f32', 12)
    zone(
      m,
      'load',
      '验厢领货',
      x,
      z - 2,
      Math.min(w - px - pw - 6, 68),
      Math.max(49, ph * 0.82),
      'dk-stamp',
      m.review?.open ? '验厢领货' : '暂停领货'
    )
  } else if (m.what === 'close' && m.p?.drop) {
    m.paper = rect(w * 0.12, y + 4, w * 0.76, round((h - y) * 0.43))
    fill(m.paper.x + 3, y + 6, m.paper.w, m.paper.h, ink)
    fill(m.paper.x, y + 4, m.paper.w, m.paper.h, paper)
  } else {
    for (let i = 0; i < m.q.load.length; i++) {
      const x = round(w * 0.49 + (i - (m.q.load.length - 1) / 2) * Math.min(70, w * 0.235))
      bevel(p, x - 27, y + 3, 54, 17, paper, 1)
      p.label(x, y + 12, m.q.load[i].number + ' ' + m.q.load[i].tag, 11, '#773929')
      if (m.p?.drop && m.q.load[i].rank < m.p.landed) p.line(x - 22, y + 12, x + 22, y + 12, red, 2)
    }
  }
  const coilX = w * (m.portrait ? 0.92 : 0.89),
    coilY = y + 16
  if (!m.order && !m.p?.drop) {
    for (let j = 0; j < 3; j++) {
      p.ellipse(coilX, coilY - j * 3, 15, 7, '#452435')
      p.ellipse(coilX, coilY - j * 3 - 1, 14, 6, '#e9a748')
      p.ellipse(coilX, coilY - j * 3 - 2, 11, 4, '#a96030')
      p.ellipse(coilX, coilY - j * 3 - 2, 9, 3, '#312337')
    }
  }
}
function shelf(p: Pixels, m: Work) {
  const { w, h, rect: fill } = p
  const n = m.q.load.length
  const span = Math.min((w * 0.956) / n, m.portrait ? 129 : 178)
  const x0 = (w - n * span) / 2
  const top = round(m.floor + (h - m.floor) * (m.portrait ? 0.284 : 0.25))
  const base = round(h * (m.portrait ? 0.786 : 0.812))
  const size = Math.min(span * (m.portrait ? 0.866 : 0.801), (base - top) * 0.989)
  const th = Math.min(size * 0.37, (top - m.floor) * 0.69)
  const bh = Math.min(size * (m.portrait ? 1.072 : 0.75), (base - top) * 0.68)
  const bw = Math.min(size, bh * 1.85)
  const tw = Math.min(size * 0.84, th * 3.4)
  bench(p, 0, top - th - 9, w, th + 19)
  fill(0, top + 10, w, 4, ink)
  bevel(p, 0, top + 11, w, 9, '#43505f')
  for (let x = 4; x < w; x += 17) bolt(p, x, top + 15)
  for (let k = 0; k < 2; k++) hazard(p, k ? w - 35 : 0, top + 11, 35, 7)
  for (const [i, b] of m.q.load.entries()) {
    const x = x0 + (i + 0.5) * span
    fill(x - span * 0.48, base - bh * 0.74, span * 0.96, bh * 0.94, '#9eacbe15')
    p.line(x - span * 0.48, base - bh * 0.74, x - span * 0.48, base + 14, '#f0ca87a8', 2)
    p.line(x - span * 0.47, base + 14, x + span * 0.47, base + 14, '#f0ca87a8', 2)
    const tag = m.q.load[b.lid].number + ' ' + m.q.kit[1]
    const up = rect(x - tw / 2, top - th, tw, th)
    const down = rect(x - bw / 2, base - bh, bw, bh)
    m.pieces.push({ up, down })
    if (!m.p.tops[b.lid])
      zone(
        m,
        'dockview:lid:' + i,
        tag,
        x,
        top - th * 0.5 + 1,
        Math.max(tw + 8, 44),
        Math.max(th + 20, 45),
        'dk-lid',
        tag
      )
    if (!m.p.tops[i]) zone(m, 'dock:stack:' + i, name(b), x, base - bh * 0.5 + 2, bw + 6, bh + 15, 'dk-crate')
    if (m.p.tops[b.lid]) stencil(p, x, top - th * 0.5, '已取', tin, '#492836a8')
  }
}
function shelfFrame(p: Pixels, m: Work, d: DockGrip | undefined, tween: number) {
  const { q } = m
  for (const [i, { up, down }] of m.pieces.entries()) {
    const b = q.load[i],
      hold = d?.kind === 'lid' && d.index === i,
      done = m.p.tops[i]
    if (!m.p.tops[b.lid] && !hold) topper(p, m, i, up.x, up.y, up.w, up.h)
    if (m.lid === i && !hold) square(p, up, gold)
    const over = d?.over === 'dock:stack:' + i
    crate(p, m, down.x, down.y, down.w, down.h, i, done, true)
    if (over) square(p, down, paper, true)
    const { x } = mid(down)
    stencil(p, x, down.y + down.h * 0.69, b.number + ' ' + q.kit[0], ink, paper, 12)
    stencil(p, x, down.y + down.h + 8, done ? '已配齐' : b.tag, done ? teal : gold)
    if (m.motion === 'stack' && m.target === i && tween < 0.95)
      topper(p, m, i, down.x, down.y - round((1 - tween) * 28), down.w, up.h)
  }
  if (d?.kind === 'lid') {
    const i = d.index,
      { up: r } = m.pieces[i]
    topper(p, m, i, d.x - r.w * 0.5, d.y - r.h * 0.55, r.w, r.h)
    stencil(p, d.x, d.y - r.h * 0.59, String(q.load[q.load[i].lid].number), ink, paper)
    hand(p, d.x + 7, d.y + 5, 0.8, true)
  }
}
function waterMark(p: Pixels, m: Work) {
  const active = ['mat', 'roll', 'scrape'].includes(m.what)
  if (m.p.damp && active && m.stain) {
    const { x: a, y: b } = mid(m.stain)
    for (let i = 0; i < 17; i++) {
      const cx = a + Math.sin(i * 9) * 19,
        cy = b + Math.cos(i * 3) * 8
      p.ellipse(cx, cy, 4 + (i % 7), 2 + (i % 4), '#132c4b7d')
      p.rect(cx - 1, cy, 5, 1, i % 3 ? tin : snow)
    }
    if (m.what === 'scrape') p.shape([a + 18, b - 7, a + 33, b + 9, a + 11, b + 7], teal)
  }
}
function deck(p: Pixels, m: Work) {
  const { w, h } = p
  const { q, portrait, what } = m
  const mat = ['mat', 'roll', 'scrape'].includes(what)
  if (!m.model) throw new Error('车厢未就绪')
  const grid = loadingFloor({ ...m, model: m.model })
  const { deck, cell, row, boundary } = grid

  const { x, y } = deck
  const base = portrait ? boundary + 4 : round(h * 0.294)
  const floor = portrait
    ? rect(w * 0.03, base, w * 0.94, h * 0.88 - base)
    : rect(w * 0.642, base, w * 0.343, h * 0.599)
  const work = Object.assign(m, { grid, apron: floor })
  if (mat) {
    const band = portrait ? round(h * 0.755) : round(h * 0.453)
    const ax = portrait ? round(w * 0.11) : round(w * 0.09)
    const az = portrait ? ax + 54 : ax
    for (let i = 0; i < 2; i++) {
      const a = i ? az : ax,
        b = portrait ? band : band + i * 50
      p.ellipse(a, b + 11, 24, 8, '#06112485')
      for (let n = 0; n < 4; n++) {
        p.ellipse(a, b + 7 - n * 3, 18, 9, '#692e29')
        p.ellipse(a, b + 6 - n * 3, 18, 8, amber)
        p.ellipse(a, b + 6 - n * 3, 13, 6, gold)
        p.ellipse(a, b + 6 - n * 3, 10, 5, '#33263b')
      }
      drawBand(p, a + 13, b + 6, a + 16, b + 21, 5)
      buckle(p, a + 16, b + 16, 0.81)
    }
  }
  const { length, width } = m.q
  const tagY = Math.max(m.floor + 8, grid.top - 4)
  stencil(
    p,
    x + deck.w * 0.46,
    tagY,
    '车头  ←  ' + length * 20 + ' × ' + width * 20 + ' cm  →  尾门',
    paper,
    navy,
    11
  )
  for (const { item, label } of m.moves) {
    const gear = q[item]
    if (!gear) continue
    const r = grid.area(gear)
    const u = item === 'bed' ? r.x + Math.min(39, r.w * 0.5) : r.x + r.w * 0.5
    const v = item === 'bed' ? r.y + 6 : r.y + r.h - 8
    const a = item === 'locker' && r.x > x ? Math.min(u - 22, x + deck.w - 69) : Math.max(u + 20, x + 38)
    zone(m, 'dock:move:' + item, (item === 'locker' ? '工具箱 · ' : '') + label, a, v, 65, 41, 'dk-gear', label)
  }
  if (mat) {
    const { w: dx, h: dy } = deck
    const b = what === 'mat',
      a = b ? x + dx - 6 : x + 6
    if (what !== 'scrape')
      zone(
        m,
        'dock:' + what,
        b ? '往车头拉开防潮布' : '向尾门卷起防潮布',
        a,
        y + dy / 2,
        Math.max(31, cell * 1.65),
        dy,
        'dk-spool',
        b ? '← 铺开' : '卷起 →'
      )
    if (m.p.damp) {
      const edge = (q.bed?.h ?? 0) * row
      m.stain = rect(x + dx * 0.65 - 23, y + edge + (dy - edge) * (q.stain ? 0.68 : 0.35) - 18, 46, 36)
      const u = mid(m.stain)
      const key = what === 'scrape' ? 'scrape' : 'wipe'
      const v = boundary + (portrait ? 56 : 10)
      m.squeegee = { x: x + dx * 0.64, y: v }
      zone(m, 'dockview:blade', '拿起刮水板', x + dx * 0.64, v, 74, 41, 'dk-blade', '刮水板')
      zone(
        m,
        'dock:' + key + ':' + q.stain,
        key === 'scrape' ? '撬开湿布角' : '刮开积水',
        u.x,
        u.y,
        54,
        42,
        'dk-wet',
        key === 'scrape' ? '撬开' : '水印'
      )
    }
    return work
  }
  for (const [i, r] of m.p.boxes.entries()) {
    if (!r) continue
    const area = grid.boxArea(r)
    const { x: a, y: b } = mid(area)
    const held = m.p.bands[i] !== -1
    const text = name(q.load[i]) + (held ? (slack(m.p, i) ? '，织带松' : '，已系紧') : '')
    zone(m, 'dockview:select:' + i, text, a, b, area.w - 2, area.h - 2, 'dk-box')
  }
  if (what === 'push') loading(p, work)
  else if (what === 'land') unloading(p, work)
  else tying(p, work)
  return work
}
function loading(p: Pixels, m: Deck) {
  const { x, y, w, h } = m.apron
  const { q, portrait } = m
  const n = q.load.length
  const span = w / n
  const bw = Math.min(span * 0.81, portrait ? h * 1.1 : h * 0.74)
  const bh = Math.min(h * 0.45, bw * 0.9)
  const cy = y + h * 0.413
  const bottom = y + h * 0.829
  p.rect(x - 5, y + 9, w + 10, h - 14, '#1a27367a')
  p.rect(x - 5, y + 9, w + 10, 1, tin)
  hazard(p, x - 5, y + 10, w + 10, 4)
  for (const [i, b] of q.load.entries()) {
    const a = x + span * (i + 0.5)
    p.line(a - span * 0.5, y + 13, a - span * 0.5, cy + bh * 0.5 + 12, '#fec3657a', 2, 6)
    const r = rect(a - bw * 0.5, cy - bh * 0.5, bw, bh)
    m.carts[i] = r
    if (!m.p.boxes[i]) {
      zone(m, 'dockview:select:' + i, name(b), a, cy, Math.max(bw + 6, 50), bh + 21, 'dk-fork')
    } else {
      stencil(p, a, cy - 8, String(b.number), tin, '#18263b90')
      stencil(p, a, cy + 8, '空车', tin, '#18263b90', 10)
    }
  }
  const a = x + w * 0.5
  const r = round(Math.min(18, h * 0.12))
  p.ellipse(a + 1, bottom + 3, r + 4, r * 0.7, ink)
  p.ellipse(a, bottom, r + 3, r * 0.7, steel)
  p.ellipse(a, bottom, r + 2, r * 0.65, navy)
  if (m.p.boxes[m.chosen]) {
    p.path([a - 9, bottom, a + 9, bottom, a + 3, bottom - 6, a + 9, bottom, a + 3, bottom + 6], gold, 2)
    zone(m, 'dock:pull:' + m.chosen, '拉回推车', a, bottom, 66, 40, 'dk-turn', '拉回推车')
  } else {
    p.path(
      [
        a - 9,
        bottom + 1,
        a - 5,
        bottom - 5,
        a + 5,
        bottom - 5,
        a + 9,
        bottom + 1,
        a + 5,
        bottom + 4,
        a - 4,
        bottom + 4,
      ],
      gold,
      2
    )
    p.path([a, bottom, a - 5, bottom + 4, a, bottom + 8], gold, 2)
    zone(m, 'dockview:rotate', '推车转向 · R', a, bottom, 62, 42, 'dk-turn', m.turn ? '转回纵向' : '转成横向')
    if (m.chosen >= 0) {
      if (!m.cursor) return
      const r = m.grid.area(m.cursor)
      const u = mid(r)
      zone(m, 'dock:push', '推入 ' + m.q.load[m.chosen].number + ' 号', u.x, u.y, r.w, r.h, 'dk-ghost')
    }
  }
}
function tying(p: Pixels, m: Deck) {
  const { q, chosen: i } = m
  const { x, y, w, h } = m.apron
  const { rect: fill } = p
  const b = q.load[i]
  const placed = m.p.bands[i]
  const angled = m.p.ratchet && placed >= 0
  const cx = x + w * 0.5
  const ringY = y + Math.min(h * 0.16, 25)
  const panel = round(Math.min(h * 0.14, 25))
  bevel(p, x, y - 2, w, h, '#384353')
  fill(x + 3, y, w - 6, h - 5, ink)
  bevel(p, x + 4, y + 3, w - 8, panel + 7, steel, 1)
  p.patch(x + 4, y + 4, w - 8, panel, salt, 110, 3)
  for (let i = 0; i < 3; i++) {
    const val = x + w * (0.18 + i * 0.32)
    ring(p, val, ringY, Math.min(11, round(h * 0.07)), b.ring === i)
    zone(
      m,
      'dock:tie:' + m.chosen + '.' + i,
      (b.ring === i ? '白线 · ' : '') + marks[i] + '环',
      val,
      ringY,
      w * 0.279,
      Math.max(30, h * 0.17),
      'dk-ring'
    )
    m.eyes.push({ x: val, y: ringY + 8 })
  }
  const bodyY = y + panel + 18
  crate(p, m, x + 10, bodyY, w - 20, h - panel - 29, i, true)
  const mark = m.eyes[b.ring]
  if (placed === -1) {
    p.line(cx, y + h - 32, mark.x, mark.y, '#233453ae', 4, 5)
    p.line(cx, y + h - 32, mark.x, mark.y, light, 2, 5)
  }
  const low = y + h * 0.78
  m.hook = { x: cx, y: low }
  if (!angled) {
    zone(m, 'dockview:belt', '向白漆环拉带钩', cx, low, 62, 44, 'dk-hook', '拉带钩')
  } else {
    const r = round(Math.min(h * 0.215, w * 0.201))
    const yy = round(y + h * 0.592)
    const stops = [-0.94, 0, 0.94].map((v) => ({ x: cx + Math.sin(v) * r, y: yy - Math.cos(v) * r }))
    m.gauge = { x: cx, y: yy, r, stops }
    const pressure = m.p.teeth[i]
    for (const [tooth, point] of stops.entries()) {
      const side = tooth === tension(m.p, i) ? '白线 · ' : ''
      zone(
        m,
        'dock:cinch:' + i + '.' + tooth,
        side + '第 ' + (tooth + 1) + ' 齿',
        point.x,
        point.y,
        r * 0.83,
        r * 0.84,
        'dk-tooth'
      )
    }
    const handle = stops[pressure] || { x: cx - r * 0.79, y: yy + r * 0.24 }
    if (pressure < 0)
      zone(
        m,
        'dockview:handle',
        '棘轮手柄',
        handle.x,
        handle.y,
        Math.max(27, r * 0.81),
        Math.max(27, r * 0.79),
        'dk-lever'
      )
  }
  const other = placed < 0 ? 'dock:pull:' + i : 'dock:free:' + i
  const text = placed < 0 ? '拉回' : '拆带'
  const end = round(y + h - 16)
  zone(m, other, text, x + w * 0.157, end, w * 0.31, 31, 'dk-tab', text)
  if (m.what === 'close' || m.what === 'shut')
    zone(m, 'dockview:gate', '看尾门', x + w * 0.835, end, w * 0.315, 32, 'dk-tab', '尾门 →')
  stencil(p, x + w * 0.164, bodyY + 10, String(b.number) + '号', ink, paper, 11)
  if (placed >= 0) {
    const value = m.p.ratchet && m.p.teeth[i] === -1 ? '待压紧' : slack(m.p, i) ? '有余量' : '已压紧'
    stencil(p, cx, end + 2, value, value === '有余量' ? gold : teal)
  }
}
function unloading(p: Pixels, m: Deck) {
  const { q } = m
  const { x, y, w, h } = m.apron
  const { rect: fill } = p
  const cy = round(y + h * 0.34)
  const bottom = round(y + h * 0.82)
  const due = q.load.find((b) => b.rank === m.p.landed)
  if (!due) return
  const pad = rect(x + 3, cy - h * 0.206, w - 6, h * 0.39)
  p.rect(pad.x, pad.y, pad.w, pad.h, ink)
  for (let j = pad.x + 3; j < pad.x + pad.w - 5; j += 9) {
    bevel(p, j, pad.y + 2, 7, pad.h - 7, steel, 1)
    fill(j + 2, pad.y + 2, 2, pad.h - 7, tin)
    fill(j + 3, pad.y + 5, 1, pad.h - 13, chrome)
  }
  for (const d of [pad.y - 3, pad.y + pad.h - 2]) {
    bevel(p, pad.x - 1, d, pad.w, 5, '#317168', 1)
    fill(pad.x + 1, d + 2, pad.w - 4, 1, teal)
  }
  const id = m.chosen
  const tied = m.p.bands[id] >= 0
  const left = x + w * 0.154
  zone(
    m,
    'dock:land',
    '收 ' + due.number + ' 号 · ' + due.tag,
    x + w * (tied ? 0.659 : 0.51),
    cy,
    w * (tied ? 0.64 : 0.92),
    pad.h,
    'dk-deliver',
    '收 ' + due.number + ' 号'
  )
  if (tied) {
    drawBand(p, left, pad.y, left, pad.y + pad.h, 10)
    buckle(p, left, cy - 7, 1.56)
    zone(
      m,
      'dock:free:' + id,
      '向下扳开 ' + q.load[id].number + ' 号棘轮',
      left,
      cy,
      w * 0.3,
      pad.h + 16,
      'dk-free',
      '↓ 松带'
    )
  }
  const park = rect(x + 2, bottom - h * 0.174, w - 4, h * 0.334)
  fill(park.x, park.y, park.w, park.h, '#16243bc2')
  for (const u of [park.y, park.y + park.h - 2]) fill(park.x, u, park.w, 2, '#edb450')
  for (const u of [park.x, park.x + park.w - 3]) fill(u, park.y, 3, park.h, '#edb450')
  for (let i = 0; i < Math.floor(w * 0.42); i++) {
    fill(x + 6 + p.rand(w - 18), park.y + 4 + p.rand(park.h - 8), p.rand(6) + 1, 1, '#55708c66')
  }
  for (let j = 0; j < 3; j++) {
    const a = x + w * (0.64 + j * 0.097)
    p.path([a - 5, cy + 11, a, cy + 16, a + 5, cy + 11], teal, 2)
  }
  const parked = q.load.flatMap((a, i) => (!m.p.boxes[i] && a.rank >= m.p.landed ? [i] : []))
  for (const [n, i] of parked.entries()) {
    const size = Math.min(h * 0.29, w * 0.23)
    const a = x + w * (parked.length === q.load.length ? (n + 0.5) / parked.length : 0.135 + n * 0.24)
    m.carts[i] = rect(a - size * 0.5, bottom - size * 0.5, size, size * 0.91)
    zone(m, 'dockview:select:' + i, name(q.load[i]) + ' · 暂放', a, bottom, size, size + 4, 'dk-fork')
  }
  if (parked.length < q.load.length)
    zone(
      m,
      'dock:park',
      '黄线暂放',
      x + w * 0.718,
      bottom,
      w * 0.47,
      park.h,
      'dk-park',
      parked.length < q.load.length - 1 ? '黄线暂放' : '暂放'
    )
  m.park = park
  m.land = pad
}
function belt(p: Pixels, m: Deck, d: DockGrip | undefined) {
  if (!m.hook) return
  const { x, y } = m.hook
  const band = m.p.bands[m.chosen]
  const top = d?.kind === 'hook' ? d : m.eyes[band] || { x, y }
  const a = top.x,
    b = top.y
  const aim = d?.kind === 'lever' ? d.aim : m.p.teeth[m.chosen]
  const right = m.gauge && aim === tension(m.p, m.chosen) && band === m.q.load[m.chosen].ring
  if (m.gauge && !right) {
    const pivot = m.gauge
    const dx = a > pivot.x ? 1 : -1
    const u = pivot.x + dx * pivot.r * 1.28
    const v = (a - pivot.x) * 0.55 + pivot.x
    drawBand(p, x, y + 20, u, pivot.y + 10, 8)
    drawBand(p, u, pivot.y + 10, v, pivot.y - pivot.r * 0.91, 8)
    drawBand(p, v, pivot.y - pivot.r * 0.91, a, b + 6, 8)
  } else drawBand(p, x, y + 20, a, b + 6, 8)
  p.path([a, b + 9, a + 5, b + 5, a + 5, b - 4, a + 2, b - 8, a - 3, b - 8, a - 7, b - 3, a - 7, b + 2], ink, 6)
  p.path([a, b + 9, a + 5, b + 5, a + 5, b - 4, a + 2, b - 8, a - 3, b - 8, a - 7, b - 3, a - 7, b + 2], gold, 3)
  p.path([a - 5, b - 3, a - 3, b - 6, a + 2, b - 6], light)
  if (m.gauge) {
    gauge(p, m.gauge, tension(m.p, m.chosen), aim, d?.swing)
  }
  if (d?.kind === 'hook' || d?.kind === 'lever') hand(p, d.x + 9, d.y + 9, 0.93, true)
}
function squeegee(p: Pixels, x: number, y: number) {
  bevel(p, x - 18, y - 4, 36, 5, chrome, 1)
  p.rect(x - 18, y - 5, 36, 2, teal)
  p.line(x, y, x + 12, y + 10, ink, 6)
  p.line(x, y, x + 12, y + 10, amber, 4)
  p.line(x, y - 1, x + 11, y + 9, gold)
}
function freight(p: Pixels, m: Deck, d: DockGrip | undefined) {
  const { q, what, chosen, p: state } = m
  const moving = d?.kind === 'fork' || d?.kind === 'box' || d?.kind === 'pull'
  const id = moving ? d.index : chosen
  const ghost = what === 'push' && id >= 0 && !state.boxes[id] && (!moving || d.onDeck)
  if (ghost) {
    const cursor = d?.cursor || m.cursor
    if (!cursor) return
    const r = m.grid.area(cursor)
    square(p, r, paper)
    stencil(p, mid(r).x, mid(r).y, '推入 ' + q.load[id].number, ink, paper, 11)
  }
  for (const [i, b] of q.load.entries()) {
    const slot = state.boxes[i]
    const r = slot ? m.grid.boxArea(slot) : m.carts[i]
    if (!r || (moving && id === i && !slot)) continue
    const badge =
      slot && state.bands[i] >= 0
        ? state.ratchet && state.teeth[i] < 0
          ? '挂钩'
          : slack(state, i)
            ? '带松'
            : '已系'
        : b.tag
    const text = String(b.number) + (what === 'land' && !slot ? '' : ' ' + badge)
    const center = mid(r)
    stencil(p, center.x, center.y + r.h * 0.29, text, slot ? paper : ink, slot ? '#09182bde' : paper, 11)
    if (i === id && !moving) square(p, r, gold)
  }
  if (m.hook) belt(p, m, d)
  if (!d) return
  if (moving && d.onDeck && ghost) hand(p, d.x + 9, d.y + 6, 0.83, true)
  else if (moving) {
    const size = round(Math.min(67, m.grid.cell * 4.3))
    stencil(p, d.x, d.y - 6, String(q.load[id].number), ink, paper)
    hand(p, d.x + size * 0.42, d.y + 2, 0.76, true)
  }
  if (d.kind === 'swipe' && d.key === 'free') {
    buckle(p, d.x, d.y, 1.6)
    hand(p, d.x + 5, d.y + 3, 0.87, true)
  }
}
function hasBoard(m: DockFrame): m is Work {
  return !!m.p
}
export function createDockArt(deps: Dependencies) {
  function ready(canvas: HTMLCanvasElement, input: Setup, width: number, height: number) {
    const portrait = width / height < 1.08
    const unit = Math.max(1, portrait ? Math.min(width / 276, height / 418) : Math.min(width / 553, height / 340))
    const w = round(width / unit),
      h = round(height / unit)
    const paint = deps.Motorpool.paintwork(input.s)
    const room = CampPixel.create(canvas, 593, w, h)
    const parent = canvas.parentElement
    if (!parent) throw new Error('货台未挂载')
    const hands = CampPixel.create(getCanvas(parent, '.dk-hands'), 319, w, h)
    const host = element(parent, '.dk-van')
    const bg = document.createElement('canvas')
    const p = CampPixel.create(bg, input.zone * 701 + 113, w, h)
    const front =
      ['order', 'gate', 'jam'].includes(input.what) || (['close', 'shut'].includes(input.what) && !input.adjust)
    const order = input.what === 'order'
    const floor = round(h * (front ? (portrait ? 0.46 : 0.533) : portrait ? 0.218 : 0.255))
    const booth = round(w * (front ? 0.758 : 0.805))
    const snowing = input.weather.sky.includes('雪')
    const m: DockFrame = {
      ...input,
      w,
      h,
      paint,
      unit,
      portrait,
      floor,
      booth,
      front,
      order,
      broken: order && input.s.job.type === 'lock' && input.s.door >= 4 && [0, 6].includes(input.zone),
      snowing,
      wet: snowing || input.weather.storm || input.weather.precip > 0,
      night: !deps.W.daylight(input.s),
      hits: [],
      carts: [],
      pieces: [],
      eyes: [],
    }
    DockYard.shed(p, m)
    const { clerk: c, waterJug: j } = operator(p, m)
    let floorView: Deck | undefined
    const work = hasBoard(m) ? m : null
    if (front || m.what === 'stack') gateControls(m)
    if (front) yard(p, m)
    else if (work && m.what === 'stack') shelf(p, work)
    else if (work && m.model) {
      floorView = deck(p, work)
      m.frame = apron({ ...work, model: m.model }, floorView.grid)
    }
    const { model } = m
    const rig = m.frame ? { frame: m.frame, p: m.p, what: m.what, w: m.w, h: m.h } : null
    const update =
      model && rig
        ? vehicleDock(
            host,
            () => model,
            front ? 'gate' : m.what === 'stack' ? 'shed' : 'deck',
            m.still,
            rig.frame
          )
        : null
    function draw(t: number, d?: DockGrip, f = 1) {
      const { ctx } = room
      ctx.drawImage(bg, 0, 0)
      hands.ctx.clearRect(0, 0, w, h)
      if (update && rig) update(motion(rig, d))
      DockYard.air(room, m, t)

      DockYard.person(room, c.x, c.y, c.k, t, !!m.p?.drop, m.chat)
      DockYard.thermos(room, j.x, j.y, j.k)
      for (let i = 0; i < 3; i++) {
        const tick = (i * 5 + t) % 19
        room.rect(j.x - 10 + Math.sin(tick * 0.37) * 2, j.y - 11 * j.k - tick, 2, 2, '#fffce861')
      }
      if (front) {
        const a = m.cat
        if (a) DockYard.cat(room, a.x, a.y, a.k, t, m.pet)
        if (d?.kind === 'swipe') hand(hands, d.x + 5, d.y + 6, 1.08, true)
      } else if (work && m.what === 'stack') shelfFrame(room, work, d, f)
      else if (floorView) {
        const sliding = d?.kind === 'swipe' && ['mat', 'roll'].includes(d.key)
        waterMark(hands, floorView)
        if (m.squeegee) {
          const a = d?.kind === 'blade' ? d : m.squeegee
          squeegee(hands, a.x, a.y)
        }
        if (sliding || d?.kind === 'blade') hand(hands, d.x + 8, d.y + 3, 0.86, true)
        freight(hands, floorView, d)
      }
    }
    draw(0)
    return Object.assign(draw, { view: m })
  }
  return Object.freeze({ ready })
}
export type DockArtApi = ReturnType<typeof createDockArt>

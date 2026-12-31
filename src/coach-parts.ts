import {
  coachKinds,
  coachModel,
  type CoachKind,
  type CoachModel,
  type CoachScene,
  type CoachView,
} from './coach-model.ts'
import { bedding, equipment, locker } from './furnishings.ts'
import { waybill } from './freight.ts'
import type { Builder, Point, Motion } from './coachwork'
import type { FitPlan } from './fit-space'
import type { Truck, Load } from './vehicle'
import type { YardView } from './dock-view'
import { condition, volume } from './cabin/layout.ts'
import { initial } from './cabin/routine.ts'
import { dx, dz } from './cabin/fittings.ts'

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
const flip = (p: Point): Point => [p[0], p[1], -p[2]]
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (p: Point): Point => {
  const f = Math.hypot(...p) || 1
  return [p[0] / f, p[1] / f, p[2] / f]
}
const X: Point = [1, 0, 0],
  Y: Point = [0, 1, 0],
  Z: Point = [0, 0, 1]
const frame = (a: Point, b: Point): [Point, Point, Point] => {
  const v = unit(minus(b, a))
  const u = unit(cross(v, Math.abs(v[1]) < 0.9 ? Y : Z))
  return [u, v, cross(u, v)]
}

class Additions implements Builder {
  readonly rows = new Map<CoachKind, number[]>()
  handle = ''
  zoom = 1
  offset: Point = [0, 0, 0]
  readonly t: Truck
  readonly model: CoachModel
  readonly deck: boolean
  constructor(t: Truck, model: CoachModel, deck: boolean) {
    this.t = t
    this.model = model
    this.deck = deck
  }
  private row(k: CoachKind) {
    const list = this.rows.get(k) ?? []
    this.rows.set(k, list)
    return list
  }
  private center([x, y, z]: Point): Point {
    return [
      x * this.zoom + this.offset[0] - this.t.length / 2,
      y * this.zoom + this.offset[1],
      this.t.width / 2 - z * this.zoom - this.offset[2],
    ]
  }
  private emit(
    k: CoachKind,
    at: Point,
    size: Point,
    col: number,
    tag: number,
    r = 0,
    basis: readonly Point[] = [X, Y, Z]
  ) {
    const a = this.row(k)
    const p = this.center(at),
      axes: [Point, Point, Point] = [flip(basis[0]), flip(basis[1]), flip(basis[2])]
    const half: Point = [(size[0] * this.zoom) / 2, (size[1] * this.zoom) / 2, (size[2] * this.zoom) / 2]
    for (let i = 0; i < 3; i++) a.push(...axes[i], half[i])
    a.push(
      ...p,
      Math.min(r * this.zoom, 0.95 * Math.min(...half)),
      ((col >> 16) & 255) / 255,
      ((col >> 8) & 255) / 255,
      (col & 255) / 255,
      tag
    )
    if (this.handle) this.model.solids.push({ p, half, axes, handle: this.handle })
  }
  block(x: number, y: number, z: number, w: number, h: number, d: number, col: number, r = 0, tag = 6) {
    this.emit('box', [x, y, z], [w, h, d], col, tag, r)
  }
  cloth(
    k: 'cover' | 'pillow',
    p: Point,
    size: Point,
    col: number,
    upright = false,
    tag = k === 'cover' ? 31 : 32
  ) {
    const rear = this.t.head === 'rear' && tag >= 100 && tag < 200
    this.emit(k, p, size, col, tag, 0, upright ? [X, Z, Y] : rear ? [[-1, 0, 0], Y, [0, 0, -1]] : undefined)
  }
  tube(a: Point, b: Point, r: number, col: number) {
    this.emit('tube', mid(a, b), [r * 2, Math.hypot(...minus(b, a)), r * 2], col, 6, 0, frame(a, b))
  }
  beam(a: Point, b: Point, w: number, d: number, col: number) {
    this.emit('box', mid(a, b), [w, Math.hypot(...minus(b, a)), d], col, 6, 0.002, frame(a, b))
  }
  quad(a: Point, b: Point, c: Point, d: Point, col: number) {
    const u = minus(b, a),
      v = minus(d, a)
    this.emit('box', mid(mid(a, c), mid(b, d)), [Math.hypot(...u), Math.hypot(...v), 0.0025], col, 21, 0, [
      unit(u),
      unit(v),
      unit(cross(u, v)),
    ])
  }
  freight(source: Load) {
    const { at } = source
    const [x, y, z] = this.center([at.x + at.length / 2, 0, at.z + at.width / 2])
    const template = cart(at.length, at.width)
    const paint = this.t.kit
    const color =
      paint === 'fish'
        ? 0x5c8984
        : paint === 'linen'
          ? 0xbcafa0
          : paint === 'bag'
            ? 0x6d5037
            : paint === 'case'
              ? 0x63717b
              : paint === 'apple'
                ? 0xa8764e
                : 0
    for (const kind of coachKinds) {
      const data = template.parts[kind]
      if (data.length === 0) continue
      const a = this.row(kind)
      for (let i = 0; i < data.length; i += 20) {
        const j = a.length
        for (let k = 0; k < 20; k++) a.push(data[i + k])
        for (const k of [3, 7, 11, 15]) a[j + k] *= this.zoom
        a[j + 12] = x + this.zoom * data[i + 12]
        a[j + 13] = y + this.zoom * data[i + 13]
        a[j + 14] = z + this.zoom * data[i + 14]
        if (color && data[i + 19] === 24) {
          a[j + 16] = (color >> 16) / 255
          a[j + 17] = ((color >> 8) & 255) / 255
          a[j + 18] = (color & 255) / 255
        }
      }
    }
    this.handle = 'cage' + source.id
    this.model.solids.push({
      p: [x, y + 0.54 * this.zoom, z],
      half: [at.length * 0.5 * this.zoom, 0.54 * this.zoom, at.width * 0.5 * this.zoom],
      axes: [X, Y, Z],
      handle: this.handle,
    })
    waybill(this, source, this.deck)
    this.handle = ''
  }
  finish() {
    for (const [k, items] of this.rows) {
      const data = this.model.parts[k]
      const merged = new Float32Array(data.length + items.length)
      merged.set(data)
      merged.set(items, data.length)
      this.model.parts[k] = merged
    }
    return this.model
  }
}
const carts = new Map<string, CoachModel>()
function cart(length: number, width: number) {
  const k = length + 'x' + width
  let geometry = carts.get(k)
  if (!geometry) {
    const w = length / dx,
      d = width / dz
    geometry = coachModel(
      {
        current: { items: [], links: {}, pack: false },
        lines: [],
        cages: [{ x: 26 - w / 2, y: 16 - d / 2, w, d, h: 22 }],
      },
      { mode: 'freight' }
    )
    carts.set(k, geometry)
  }
  return geometry
}

export function cabinScene(t: Truck, view: CoachView): CoachScene {
  const current: FitPlan = t.fitout ?? { items: [], links: {}, pack: false, serial: 0 }
  const bedding = t.head
    ? {
        ...current,
        items: current.items.map((item) =>
          item.t === 'mat' && !item.fold ? { ...item, turn: t.head === 'rear' ? 2 : 0 } : item
        ),
      }
    : current
  const grid = condition(current, view.leaves ? [...view.leaves] : [0, 0, 0])
  const power = t.heater === 'on' && t.battery === 'pack'
  const energy = {
    ...grid,
    light: t.portable && !!grid.light,
    heat: grid.heat && power,
    working: grid.working && t.motor >= 4,
    spinning: t.motor >= 4,
    strip: t.portable && !!grid.strip,
  }
  const water = { ...initial(), ...current.water }
  return { current: bedding, paint: t.paint, water, energy, linen: t.linen, wallPad: t.wallPad }
}

function dimensions(model: CoachModel, t: Truck) {
  if (t.paint.type === 'thin') return
  const sx = t.length / 2.6,
    sy = t.height / 1.78,
    sz = t.width / 1.6
  for (const kind of coachKinds) {
    const data = model.parts[kind]
    for (let i = 0; i < data.length; i += 20) {
      const cab = data[i + 12] < -1.399
      if (cab) {
        data[i + 12] -= t.length / 2 - 1.3
        continue
      }
      data[i + 12] *= sx
      data[i + 13] *= sy
      data[i + 14] *= sz
      for (let j = i; j < i + 12; j += 4) {
        data[j] *= sx
        data[j + 1] *= sy
        data[j + 2] *= sz
      }
    }
  }
}
function trim(m: Additions, t: Truck) {
  const { length: l, height: h, width: w } = t
  const stripe = Number.parseInt(t.paint.stripe, 16)
  for (const side of [-1, 1]) {
    const z = (v: number) => (side < 0 ? w + v : -v)
    m.block(l / 2, h * 0.392, z(0.113), l - 0.096, 0.087, 0.012, stripe, 0.002, 8)
    if (t.paint.style % 2) m.block(l / 2, h * 0.392 - 0.087, z(0.113), l - 0.096, 0.031, 0.012, stripe, 0.002, 8)
    if (t.paint.style % 4 >= 2)
      for (const a of [0.09, 0.142]) m.block(l * a, h * 0.636, z(0.12), 0.076, h * 0.684, 0.016, stripe, 0.001, 8)
    m.block(l * 0.5, h * 0.641, z(0.119), 1.506, 0.393, 0.035, 0x373c3b, 0.009, 4)
    m.block(l * 0.5, h * 0.641, z(0.139), 1.478, 0.369, 0.011, 0xf3e8ca, 0, 40)
    m.block(-0.892, 0.274, w / 2 - side * 0.939, 1.328, 0.086, 0.024, stripe, 0.003, 8)
  }
  m.block(-1.738, -0.086, w / 2, 0.015, 0.119, 0.467, 0x254589, 0, 41)
  m.block(l + 0.126, -0.245, w / 2, 0.021, 0.123, 0.475, 0x254589, 0, 41)
}
function defaults(m: Additions, t: Truck, view: CoachView, pose: Motion) {
  const deck = view.mode === 'deck'
  const all = view.mode === 'truck' || !view.wallNear
  const showLeft = all || view.wallNear === 'L'
  if (showLeft || deck) {
    m.handle = 'bed'
    bedding(m, t)
    m.handle = ''
  }
  m.handle = 'locker'
  m.offset = pose.lift ?? [0, 0, 0]
  locker(m, t)
  m.offset = [0, 0, 0]
  m.handle = ''
  if ((!deck && showLeft) || t.rack) {
    const fitted = t.fitout?.items ?? []
    equipment(m, {
      ...t,
      heater: fitted.some((o) => o.t === 'heater') ? 'none' : t.heater,
      battery: t.fitout?.pack && !t.rack ? 'none' : t.battery,
    })
  }
  if (t.contents.mesh && t.bedding) {
    const b = t.bedding
    for (let i = 0; i < 18; i++)
      m.block(b.x + (b.length * (i + 0.5)) / 18, 0.015, b.width / 2, 0.032, 0.01, b.width - 0.023, 0x4d5554)
  }
  if (t.contents.curtainRoll && view.frontVisible)
    m.tube([0.073, 1.48, 0.12], [0.073, 1.48, t.width - 0.12], 0.065, 0x444546)
}

function underlay(m: Additions, t: Truck, progress: number) {
  if (!progress && !t.liner) return
  const color = progress ? 0x485866 : 0x646b62
  const begin = t.length * (1 - (progress || 1))
  const end = t.length - 0.037
  if (begin >= end) return
  const fixed = [t.locker, t.rack, t.bedding].flatMap((r) => (r ? [r] : []))
  for (const item of t.fitout?.items ?? []) {
    if (item.f !== 'F' || item.z || item.t === 'quilt') continue
    const r = volume(item)
    fixed.push({
      x: t.length / 2 + (r.x - 26) * dx,
      z: t.width / 2 + (r.y - 16) * dz,
      length: r.w * dx,
      width: r.d * dz,
    })
  }
  const seams = [0.046, t.width - 0.046]
  for (const b of fixed) seams.push(Math.max(0.046, b.z - 0.01), Math.min(t.width - 0.046, b.z + b.width + 0.01))
  seams.sort((a, b) => a - b)
  for (let i = 1; i < seams.length; i++) {
    const lo = seams[i - 1],
      hi = seams[i],
      z = (lo + hi) / 2
    if (hi - lo < 0.001) continue
    const edge = fixed.reduce(
      (x, r) => (r.z < hi && lo < r.z + r.width ? Math.max(x, r.x + r.length + 0.012) : x),
      Math.max(begin, 0.04)
    )
    if (end <= edge) continue
    const center = (edge + end) / 2
    m.block(center, 0.012, z, end - edge, 0.006, hi - lo, color, 0, 21)
    m.block(edge + 0.008, 0.017, z, 0.016, 0.003, hi - lo, 0x919381, 0, 21)
    for (let x = end - 0.2; x > edge; x -= 0.2) m.block(x, 0.0153, z, 0.003, 0.0005, hi - lo, 0x777e80, 0, 21)
    if (progress && progress < 1) m.tube([edge, 0.041, lo], [edge, 0.041, hi], 0.04, 0x4a6174)
  }
}

export function assemble(t: Truck, scene: CoachScene, view: CoachView, pose: Motion, yard?: YardView) {
  const model = coachModel(scene, view)
  dimensions(model, t)
  const m = new Additions(t, model, view.mode === 'deck')
  if (view.mode === 'truck') trim(m, t)
  if (view.interior !== false) {
    defaults(m, t, view, pose)
    underlay(m, t, pose.mat)
    for (const f of t.freight) m.freight(f)
  }
  for (const b of yard?.carts ?? []) {
    const moving = b.id === pose.carry?.id ? pose.carry : null
    const length = moving?.length ?? 1.2,
      width = moving?.width ?? 0.8
    m.zoom = moving?.scale ?? b.scale
    m.offset = moving ? [moving.x, 0.057, moving.z] : [b.centerX, 0, b.centerZ]
    m.freight({
      at: { x: -length / 2, z: -width / 2, length, width },
      strapped: false,
      loose: false,
      tag: '',
      number: b.number,
      id: b.id,
    })
  }
  return m.finish()
}

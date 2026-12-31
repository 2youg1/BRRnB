import { arrange, cellCm, clearanceCm, shortSide, shortVan } from './clearance.ts'
import {
  type Volume,
  type Water,
  type Contents,
  validWater,
  personal,
  sizes,
  initial,
  tickWater,
  drink,
} from './routine.ts'
import { span, fasteners, wiring } from './spans.ts'
export const faces = { F: '地板', L: '左壁', R: '右壁', T: '厢顶' }
export const types = {
  quilt: { name: '隔热毯', size: [16, 12], faces: 'LRFT', limit: 24 },
  mat: { name: '三折床垫', size: [36, 14], faces: 'F', limit: 1 },
  deck: { name: '壁挂层板', size: [38, 16], faces: 'LR', limit: 4 },
  bin: { name: '周转箱', size: [10, 8], faces: 'F', limit: 5 },
  cell: { name: '储能箱', size: [8, 8], faces: 'F', limit: 1 },
  strip: { name: '带线插排', size: [8, 2], faces: 'LR', limit: 1 },
  lamp: { name: '检修灯', size: [4, 6], faces: 'LRT', limit: 1 },
  fan: { name: '抽风机', size: [6, 6], faces: 'LRT', limit: 1 },
  vent: { name: '排风口', size: [4, 4], faces: 'LRT', limit: 1 },
  inlet: { name: '进风口', size: [4, 4], faces: 'LR', limit: 1 },
  flask: { name: '保温瓶', size: [3, 3], faces: 'F', limit: 1 },
  mug: { name: '搪瓷小碗', size: [4, 3], faces: 'F', limit: 1 },
  boots: { name: '防水工靴', size: [7, 7], faces: 'F', limit: 1 },
  heater: { name: '驻车电暖器', size: [10, 6], faces: 'LR', limit: 1 },
}
export const circuits = {
  supply: ['cell', 'strip', '插排自带线', 30],
  light: ['cell', 'lamp', '检修灯线', 120],
  motor: ['cell', 'fan', '风机电线', 150],
  heat: ['pack', 'heater', '暖器专线', 120],
  duct: ['fan', 'vent', '排风管', 88],
} as const
export type FitType = keyof typeof types
export type FitFace = keyof typeof faces
export type FitCircuit = keyof typeof circuits
export type FitFix = Exclude<keyof typeof fasteners, 'screw'>
export type FitPin = { at: [number, number, number]; fix: FitFix }
export type FitLink = {
  feed: 'strip' | 'cell'
  rigid: boolean
  gap: number
  fix: FitFix
  pins: FitPin[]
}
export type FitItem = {
  id: number
  t: FitType
  f: FitFace
  u: number
  v: number
  z: number
  a: number
  b: number
  fold: boolean
  turn: number
  mode?: number
}
export type FitWater = Water
export type PackedThing = { id: number; t: 'mug' | 'flask'; u: number; v: number; turn: number }
export type FitPlan = {
  boxed?: PackedThing[]
  items: FitItem[]
  links: Partial<Record<FitCircuit, FitLink>>
  serial: number
  pack: boolean
  water?: FitWater
}
export type Layout = Pick<FitPlan, 'items' | 'links' | 'pack' | 'boxed'>
type Modes = Partial<Record<FitType, number>>
type Actions = Record<number, { doors?: number[]; modes?: Modes; drinks?: string[] }>
type Point = readonly number[]
type Obstacle = Volume & { id?: number; name: string }
type Wire = Pick<ReturnType<typeof span>, 'error' | 'pts' | 'length'> &
  Partial<Pick<ReturnType<typeof span>, 'clamps' | 'spec' | 'drop'>> & {
    name: string
    key: FitCircuit
    short?: number
  }
export const names = Object.keys(types) as FitType[]
export const height = (f: FitFace) => (f === 'F' || f === 'T' ? 32 : 34)
export const limit = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
export const one = (s: Layout, t: FitType) => s.items.find((o) => o.t === t)
export const item = (s: Layout, id: number) => s.items.find((o) => o.id === id)
export const wall = (f: FitFace) => f === 'L' || f === 'R'
export const movable = (t: FitType) => ['mat', 'cell', 'bin', ...personal].includes(t)
export const levels = { lamp: 1, strip: 1, fan: 1, heater: 2 }
const hasLevel = (t: FitType): t is keyof typeof levels => Object.hasOwn(levels, t)
export const setting = (o: FitItem | undefined) => o?.mode ?? (o && hasLevel(o.t) ? levels[o.t] : undefined)
export const cycle = (type: keyof typeof levels, mode: number) => (mode > 0 ? mode - 1 : levels[type])
export const title = (o: FitItem) => types[o.t].name + (o.fold ? ' · 折好' : '')
export const empty = (): FitPlan => ({ items: [], links: {}, pack: false, serial: 0 })
const inside = (a: number, b: number, x: number, w: number) => a >= x && a + b <= x + w
const overlaps = (a: number, b: number, c: number, d: number) => a < c + d && c < a + b
export function hits(a: Volume, b: Volume) {
  return overlaps(a.x, a.w, b.x, b.w) && overlaps(a.y, a.d, b.y, b.d) && overlaps(a.z, a.h, b.z, b.h)
}
export function dimensions(o: FitItem) {
  let [w, d] = types[o.t].size
  if (o.t === 'quilt' || o.t === 'deck') {
    w = o.a
    d = o.b
  }
  if (o.t === 'mat' && o.fold) w = 12
  if (o.turn % 2) [w, d] = [d, w]
  return [w, d]
}
const depth: Modes = { quilt: 0, strip: 1, lamp: 2, fan: 3, inlet: 1, vent: 1, heater: 3 }
export function volume(o: FitItem): Volume {
  const [w, d] = dimensions(o)
  const l = o.f === 'L'
  if (o.t === 'deck') return { x: o.u, y: l ? 0 : 32 - d, z: o.v, w, d, h: 1 }
  if (o.f === 'F')
    return {
      x: o.u,
      y: o.v,
      z: o.z,
      w,
      d,
      h:
        o.t === 'mat'
          ? o.fold
            ? 6
            : 2
          : o.t === 'cell'
            ? 9
            : o.t === 'bin'
              ? 7
              : o.t === 'boots' || o.t === 'mug' || o.t === 'flask'
                ? sizes[o.t]
                : 0,
    }
  const n = depth[o.t] ?? 0
  if (o.f === 'T') return { x: o.u, y: o.v, z: 34 - n, w, d, h: n }
  return { x: o.u, y: l ? 0 : 32 - n, z: o.v, w, d: n, h: d }
}
export function footprint(o: FitItem) {
  const [w, d] = dimensions(o)
  return [w, o.t === 'deck' ? 1 : d]
}
export function bound(o: FitItem) {
  const [w, h] = footprint(o)
  o.u = limit(Math.round(o.u), 0, Math.max(0, 52 - w))
  o.v = limit(Math.round(o.v), o.t === 'deck' ? 3 : 0, Math.max(0, height(o.f) - h))
  return o
}
const top = (v: Volume) => v.z + v.h
export function supports(s: Layout, o: FitItem) {
  if (!movable(o.t)) return [0]
  const b = volume(o),
    levels = [0]
  for (const p of s.items)
    if (p.id !== o.id && (p.t === 'deck' || p.t === 'bin')) {
      const v = volume(p)
      if (inside(b.x, b.w, v.x, v.w) && inside(b.y, b.d, v.y, v.d) && top(v) + b.h <= 34) levels.push(top(v))
    }
  return [...new Set(levels)].sort((a, b) => a - b)
}
export function create(s: FitPlan, t: FitType, f: FitFace): FitItem {
  const [a, b] = types[t].size
  const [u, v] = {
    mat: [5, 1],
    mug: [9, 16],
    flask: [5, 16],
    boots: [30, 24],
    deck: [4, 13],
    cell: [43, 3],
    bin: [39, 21],
    strip: [36, 21],
    lamp: [10, 24],
    heater: [23, 12],
    fan: [26, 23],
    inlet: [42, 5],
    vent: [37, 27],
    quilt: [7, 2],
  }[t]
  return {
    t,
    id: s.serial + 1,
    f: types[t].faces.includes(f) ? f : (types[t].faces[0] as FitFace),
    u,
    v,
    a,
    b,
    z: 0,
    fold: false,
    turn: 0,
  }
}
export function put(s: FitPlan, o: FitItem) {
  const p = structuredClone(s),
    i = p.items.findIndex((x) => x.id === o.id)
  if (i === -1) {
    p.items.push({ ...o })
    p.serial = Math.max(p.serial, o.id)
  } else {
    const before = p.items[i]
    if (before.t === 'deck' || before.t === 'bin') {
      const a = volume(before),
        b = volume(o),
        stack = [a]
      const moving = new Set([o.id])
      while (stack.length) {
        const r = stack.pop()
        if (!r) break
        for (const x of p.items)
          if (!moving.has(x.id) && movable(x.t)) {
            const v = volume(x)
            if (v.z === top(r) && inside(v.x, v.w, r.x, r.w) && inside(v.y, v.d, r.y, r.d)) {
              moving.add(x.id)
              stack.push(v)
              x.u += b.x - a.x
              x.v += b.y - a.y
              x.z += b.z - a.z
            }
          }
      }
    }
    p.items[i] = { ...o }
  }
  return p
}
export function remove(s: FitPlan, id: number) {
  const p = structuredClone(s),
    obj = item(p, id)
  p.items = p.items.filter((o) => o.id !== id)
  if (obj)
    for (const key of Object.keys(circuits) as FitCircuit[]) {
      const [from, to] = circuits[key]
      if ((p.links[key]?.feed === 'strip' ? 'strip' : from) === obj.t || to === obj.t) delete p.links[key]
    }
  return p
}
export const area = (s: Layout) => s.items.filter((x) => x.t === 'quilt').reduce((v, o) => v + o.a * o.b, 0)
export const facePoint = (f: FitFace, u: number, v: number) =>
  f === 'F' ? [u, v, 0] : f === 'T' ? [u, v, 34] : [u, f === 'L' ? 0 : 32, v]
export const pos = (o: FitItem) => {
  const [w, d] = dimensions(o)
  return facePoint(o.f, o.u + w / 2, o.v + d / 2)
}
const socket = { x: 3, y: 0, z: 12, w: 4, d: 1, h: 3 }
const validFix = (k: string): k is FitFix => k !== 'screw' && Object.hasOwn(fasteners, k)
export function validate(s: FitPlan) {
  if (
    !s ||
    (s.water !== undefined && !validWater(s.water)) ||
    !Number.isSafeInteger(s.serial) ||
    s.serial < 0 ||
    typeof s.pack !== 'boolean' ||
    !Array.isArray(s.items) ||
    !s.links ||
    typeof s.links !== 'object' ||
    Array.isArray(s.links) ||
    s.items.length > 45
  )
    return '布置记录有误'
  const seen = new Set<number>(),
    counts: Partial<Record<FitType, number>> = {}
  for (const o of s.items) {
    if (
      !o ||
      !names.includes(o.t) ||
      ![o.u, o.v, o.z, o.id, o.a, o.b, o.turn].every(Number.isSafeInteger) ||
      o.id <= 0 ||
      o.id > s.serial ||
      seen.has(o.id) ||
      o.turn < 0 ||
      o.turn > 3 ||
      typeof o.fold !== 'boolean' ||
      typeof o.f !== 'string' ||
      o.f.length !== 1 ||
      !types[o.t].faces.includes(o.f)
    )
      return '安装面或物件记录有误'
    if ((o.fold && o.t !== 'mat') || (o.turn && !(movable(o.t) || o.t === 'quilt')) || (!movable(o.t) && o.z))
      return '物件姿态无效'
    if (
      o.mode !== undefined &&
      (!hasLevel(o.t) || !Number.isInteger(o.mode) || o.mode < 0 || o.mode > levels[o.t])
    )
      return '开关状态无效'
    seen.add(o.id)
    const total = (counts[o.t] ?? 0) + 1
    counts[o.t] = total
    if (total > types[o.t].limit) return '没有多余的' + title(o)
    if (o.t === 'quilt' && (o.a < 2 || o.b < 2 || o.a > 52 || o.b > 52)) return '毯片每边至少 10 厘米'
    if (o.t === 'deck' && (o.a < 8 || o.a > 44 || o.b < 5 || o.b > 16 || o.v < 3))
      return '层板尺寸或高度超出支架范围'
    const [w, h] = footprint(o)
    if (o.u < 0 || o.u + w > 52 || o.v < 0 || o.v + h > height(o.f) || o.z < 0 || top(volume(o)) > 34)
      return title(o) + ' 伸出了厢体'
  }
  if (area(s) > 2000) return '这卷隔热毯只够裁 5 平方米，试试缩小尺寸'
  for (const o of s.items) {
    const a = volume(o)
    if (s.pack && o.f === 'L' && overlaps(o.u, a.w, socket.x, socket.w) && overlaps(o.v, a.h, socket.z, socket.h))
      return title(o) + ' 挡住了驻车电源座'
    if (!supports(s, o).includes(o.z)) return title(o) + ' 下方缺支撑，先把它移开'
    if (o.t === 'mat' && !o.fold) {
      const rest = { ...a, h: 11 }
      if (top(rest) > 34 || s.items.some((x) => x.id !== o.id && x.t !== 'quilt' && hits(rest, volume(x))))
        return '床面上方不够躺下，移高层板或换个位置'
    }
    for (const p of s.items)
      if (p.id < o.id) {
        const b = volume(p)
        if (o.t === 'quilt' || p.t === 'quilt') {
          if (p.f !== o.f || (o.f === 'F' && p.t !== o.t)) continue
          const [w, h] = footprint(o),
            [k, l] = footprint(p)
          if (overlaps(o.u, w, p.u, k) && overlaps(o.v, h, p.v, l))
            return '这块面上已经有' + title(p) + '，给固定点留个口'
        } else if (hits(a, b)) return title(o) + ' 和' + title(p) + '占了同一处'
      }
  }
  for (const [key, v] of Object.entries(s.links)) {
    if (
      !Object.hasOwn(circuits, key) ||
      (key === 'supply' && v?.rigid) ||
      !v ||
      typeof v.rigid !== 'boolean' ||
      !['strip', 'cell'].includes(v.feed) ||
      (v.feed === 'strip' && !['light', 'motor'].includes(key)) ||
      !validFix(v.fix) ||
      !Number.isInteger(v.gap) ||
      v.gap < 0 ||
      v.gap > 60 ||
      !Array.isArray(v.pins) ||
      v.pins.length > 14 ||
      v.pins.some((pin) => {
        if (!pin || !validFix(pin.fix)) return true
        const p = pin.at
        return (
          !Array.isArray(p) ||
          p.length !== 3 ||
          !p.every(Number.isInteger) ||
          p[0] < 0 ||
          p[0] > 52 ||
          p[1] < 0 ||
          p[1] > 32 ||
          p[2] < 0 ||
          p[2] > 34 ||
          !(p[1] === 0 || p[1] === 32 || p[2] === 0 || p[2] === 34)
        )
      })
    )
      return '固定扣位置无效'
  }
  return ''
}

const ring = 132
function at(i: number) {
  const x = i % 53,
    r = Math.floor(i / 53)
  if (r < 32) return [x, r, 0]
  if (r < 66) return [x, 32, r - 32]
  if (r < 98) return [x, 98 - r, 34]
  return [x, 0, 132 - r]
}
let surface: number[][] | undefined
const grid = () => (surface ??= Array.from({ length: 53 * ring }, (_, i) => at(i)))
function number([x, y, z]: Point) {
  const r = z === 0 ? y : y === 32 ? 32 + z : z === 34 ? 98 - y : 132 - z
  return (r % ring) * 53 + x
}
export function anchor(s: Layout, t: FitType | 'pack') {
  if (t === 'pack') return s.pack ? [5, 0, 13] : null
  const o = one(s, t)
  if (!o) return null
  if (t === 'cell') {
    const r = volume(o)
    const y = r.y + r.d / 2
    return [r.x + 4, y < 16 ? 0 : 32, r.z + 4]
  }
  return pos(o)
}
function blocked(s: Layout, key: FitCircuit, a: FitType | 'pack', b: FitType) {
  const lattice = grid()
  const objects = s.items.filter((o) => o.t !== 'quilt' && o.t !== a && o.t !== b).map(volume)
  if (s.pack && a !== 'pack') objects.push(socket)
  const forbidden = new Uint8Array(lattice.length)
  for (let i = 0; i < lattice.length; i++) {
    const [x, y, z] = lattice[i]
    if (key === 'duct' && (z < 2 || x < 1 || x > 51)) {
      forbidden[i] = 1
      continue
    }
    if (objects.some((o) => x > o.x && x < o.x + o.w && y >= o.y && y <= o.y + o.d && z >= o.z && z <= top(o)))
      forbidden[i] = 1
  }
  return forbidden
}
function path(a: Point, b: Point, off: Uint8Array) {
  const lattice = grid()
  const start = number(a),
    end = number(b)
  if (
    off[start] !== 0 ||
    off[end] !== 0 ||
    !a.every((v, i) => lattice[start][i] === v) ||
    !b.every((v, i) => lattice[end][i] === v)
  )
    return null
  const queue = new Int16Array(off.length),
    prev = new Int16Array(off.length).fill(-1)
  queue[0] = start
  prev[start] = start
  let n = 1
  for (let i = 0; i < n && prev[end] < 0; i++) {
    const h = queue[i],
      x = h % 53
    const add = (j: number) => {
      if (!off[j] && prev[j] === -1) {
        prev[j] = h
        queue[n++] = j
      }
    }
    if (x > 0) add(h - 1)
    if (x < 52) add(h + 1)
    add((h + 53) % off.length)
    add((h - 53 + off.length) % off.length)
  }
  if (prev[end] === -1) return null
  const result = [lattice[end]]
  for (let v = end; v !== start;) {
    v = prev[v]
    result.push(lattice[v])
  }
  return result.reverse()
}
function compact(coords: Point[]) {
  const pts: Point[] = []
  for (const p of coords) {
    const a = pts.at(-2),
      b = pts.at(-1)
    if (b && b.every((q, i) => p[i] === q)) continue
    if (a && b && p.every((q, i) => (b[i] - a[i]) * (q - b[i]) >= 0 && (b[i] === a[i]) === (q === b[i])))
      pts.pop()
    pts.push(p)
  }
  return pts
}
const meters = (n: number) => (n / 20).toFixed(2) + ' 米'
export function route(s: Layout, key: FitCircuit, choice = wiring(key)): Wire {
  const [from, b, name, max] = circuits[key],
    a = choice.feed === 'strip' ? 'strip' : from
  const pins = choice.pins.map((p) => p.at)
  const start = anchor(s, a),
    end = anchor(s, b)
  const bad = (error: string, pts: Point[] = [], length = 0) => ({ error, pts, length, name, key })
  if (!start || !end)
    return bad('先放好' + (!start ? (a === 'pack' ? '驻车电池' : types[a].name) : types[b].name))
  const direct = key === 'supply' && !pins.length && !choice.gap
  const off = direct ? null : blocked(s, key, a, b)
  if (pins.some((p, i) => p.every((x, j) => x === (pins[i - 1] || start)[j]) || p.every((x, j) => x === end[j])))
    return bad('固定点已在接头或上一处固定点上')
  const pts: Point[] = []
  let last: Point = start
  if (direct) {
    const cell = one(s, 'cell')
    if (!cell) return bad('先放好储能箱')
    const [x, y] = [
      [2, 7],
      [1, 2],
      [6, 1],
      [7, 6],
    ][cell.turn]
    pts.push([cell.u + x, cell.v + y, cell.z + 9], end)
  } else if (a === 'cell') {
    const cell = one(s, a)
    if (!cell) return bad('先放好储能箱')
    const v = volume(cell)
    const port = [start[0], start[1] === 0 ? v.y : v.y + v.d, start[2]]
    if (port[1] !== start[1]) {
      const lead = {
        x: start[0] - 0.1,
        y: Math.min(port[1], start[1]),
        z: start[2] - 0.1,
        w: 0.2,
        d: Math.abs(port[1] - start[1]),
        h: 0.2,
      }
      if (s.items.some((o) => o.t !== 'cell' && o.t !== 'quilt' && hits(lead, volume(o))))
        return bad('储能箱到最近侧壁之间挡住了，换个位置')
      pts.push(port)
    }
  }
  if (off)
    for (const p of [...pins, end]) {
      const part = path(last, p, off)
      if (!part) return bad('固定扣被挡住或管路不通，换个位置', compact([...pts, last, p, end]))
      pts.push(...compact(part).slice(pts.length && pts[pts.length - 1].every((v, i) => v === last[i]) ? 1 : 0))
      last = p
    }
  let result = span(s, key, choice, pts)
  if (key === 'supply' && result.length > max) {
    let lo = 0,
      hi = 1
    result = span(s, key, choice, pts, 0)
    if (result.length <= max) {
      for (let i = 0; i < 8; i++) {
        const tension = (lo + hi) / 2
        const next = span(s, key, choice, pts, tension)
        if (next.length <= max) {
          lo = tension
          result = next
        } else hi = tension
      }
    }
  }
  let error = result.error
  const short = Math.max(0, result.length - max)
  if (short > 1e-6)
    error = name + '只有 ' + meters(max) + '，还差 ' + Math.max(1, Math.round(short * 5)) + ' 厘米'
  const bed = one(s, 'mat')
  for (let i = 1; i < result.pts.length && !error; i++) {
    const p = result.pts[i - 1],
      q = result.pts[i]
    const run = boxForRun(p, q, 0.02)
    const obstacle = s.items.find((o) => {
      if (o.t === a || o.t === b || o.t === 'quilt') return false
      const v = volume(o)
      return hits(run, { ...v, x: v.x + 0.04, w: v.w - 0.08 })
    })
    if (obstacle) error = '下垂处碰到' + title(obstacle) + '，加密固定或改道'
    if (bed && !bed.fold && run.z > 0 && hits(run, { ...volume(bed), h: 10 }) && key === 'duct')
      error = '风管落进了铺位，往高处走'
  }
  return { ...result, name, key, error, short: short > 1e-6 ? short : 0 }
}
export function stock(lines: Wire[]) {
  const counts: Partial<Record<keyof typeof fasteners, number>> = {}
  for (const l of lines) for (const p of l.clamps || []) counts[p.kind] = (counts[p.kind] || 0) + 1
  const short = (Object.keys(counts) as (keyof typeof fasteners)[]).find(
    (k) => (counts[k] ?? 0) > fasteners[k].qty
  )
  return { counts, error: short ? fasteners[short].name + '不够，试试挪近设备或改道' : '' }
}
export const routes = (s: Layout) => (Object.keys(s.links) as FitCircuit[]).map((k) => route(s, k, s.links[k]))
export function boxForRun(a: Point, b: Point, r = 0.12) {
  const v = a.map((x, i) => Math.min(x, b[i]) - r),
    d = a.map((x, i) => Math.abs(x - b[i]) + r * 2)
  return { x: v[0], y: v[1], z: v[2], w: d[0], d: d[1], h: d[2] }
}
export function condition(
  s: Layout,
  leaves: readonly number[] = [0, 0, 0],
  fumes = 'none',
  modes: Modes = {},
  lines = routes(s)
) {
  const level = (t: FitType) => modes[t] ?? setting(one(s, t)) ?? 0
  const linked = (k: FitCircuit): boolean =>
    lines.some((l) => l.key === k && !l.error) &&
    (s.links[k]?.feed !== 'strip' || (level('strip') > 0 && linked('supply')))
  const intake = one(s, 'inlet'),
    outlet = one(s, 'vent')
  const jam = (o: FitItem | undefined) =>
    o &&
    s.items.some((t) => {
      if (t.id === o.id || t.t === 'quilt') return false
      const b = volume(o)
      if (o.f === 'T') {
        b.z -= 2
        b.h += 2
      } else {
        b.d += 2
        if (o.f === 'R') b.y -= 2
      }
      return hits(b, volume(t))
    })
  const covered = (o: FitItem | undefined) => o && wall(o.f) && o.u + 4 > 37 && leaves[o.f === 'L' ? 1 : 0] > 0.94
  const outside = fumes !== 'none' && ((intake && intake.f === fumes) || leaves[fumes === 'L' ? 1 : 0] > 0.15)
  const near =
    intake && outlet && intake.f === outlet.f && Math.hypot(outlet.u - intake.u, outlet.v - intake.v) < 10
  const issue = !one(s, 'fan')
    ? '没装抽风机'
    : !level('fan')
      ? '风机已关'
      : s.links.motor?.feed === 'strip' && one(s, 'strip') && !level('strip')
        ? '插排已关'
        : !linked('motor')
          ? '风机没接上电'
          : !linked('duct')
            ? '风管还没接到外面'
            : !intake
              ? '缺进风口'
              : jam(intake) || jam(one(s, 'fan'))
                ? '厢内物件堵住了风口'
                : covered(outlet) || covered(intake)
                  ? '贴边的尾门挡住风口'
                  : near
                    ? '进排风口挤在一起'
                    : outside
                      ? '邻车尾气飘向进风侧'
                      : ''
  const working = !issue
  const strip = !!level('strip') && linked('supply')
  const light = !!level('lamp') && linked('light')
  const watts = linked('heat') ? [0, 114, 210][level('heater')] || 0 : 0
  return {
    lines,
    issue,
    working,
    outside,
    strip,
    light,
    watts,
    heat: watts > 0,
    fan: !!level('fan') && linked('motor'),
    load: (light ? 6 : 0) + (working ? 18 : 0),
  }
}
export function night(s: FitPlan, fumes = 'none', actions: Actions = {}) {
  const b = one(s, 'mat'),
    p = condition(s, [0, 0, 0], fumes)
  if (!b || b.fold) return { error: '先找块能躺下的地方，把床垫铺平。' }
  if (p.outside) return { error: '进风侧能闻到邻车尾气。换个车位或挪进风口。' }
  const v = volume(b),
    head = b.turn === 2 ? v.x + v.w - 6 : v.x + 6
  const quilt = s.items.filter((i) => i.t === 'quilt')
  const against = quilt.some(
    (q) =>
      wall(q.f) &&
      head >= q.u &&
      head <= q.u + dimensions(q)[0] &&
      q.v <= b.z + 6 &&
      q.v + dimensions(q)[1] >= b.z + 4 &&
      (q.f === 'L' ? v.y : 32 - v.y - v.d) <= 3
  )
  const under = quilt.some(
    (q) =>
      q.f === 'F' &&
      v.z === 0 &&
      head >= q.u &&
      head <= q.u + dimensions(q)[0] &&
      v.y + 7 >= q.v &&
      v.y + 7 <= q.v + dimensions(q)[1]
  )
  let temp = -7,
    damp = 0,
    air = 0,
    wh = one(s, 'cell') ? 180 : 0,
    pack = s.pack ? 1440 : 0,
    fanOff = 0,
    heatOff = 0
  const hours = [],
    timeline = [],
    steps = [],
    modes: Modes = {}
  const water = { ...(s.water || initial()) }
  const things: Contents = Object.fromEntries(
    s.items.filter((o) => personal.includes(o.t) || ['heater', 'mat'].includes(o.t)).map((o) => [o.t, volume(o)])
  )
  if (things.mug && things.mug.z === 0) {
    const x = things.mug.x + things.mug.w / 2,
      y = things.mug.y + things.mug.d / 2
    things.insulated = quilt.some(
      (q) => q.f === 'F' && inside(x, 0, q.u, dimensions(q)[0]) && inside(y, 0, q.v, dimensions(q)[1])
    )
  }
  let power = p,
    doors = [0, 0, 0]
  for (let t = 0; t <= 480; t += 5) {
    const tick = t / 5
    if (t === 60) modes.lamp = 0
    if (t === 0 || t === 60 || actions[tick]) {
      doors = actions[tick]?.doors || doors
      Object.assign(modes, actions[tick]?.modes)
      for (const action of actions[tick]?.drinks || []) drink(water, action)
      power = condition(s, doors, fumes, modes, p.lines)
    }
    const state = {
      temp: Math.round(temp),
      wh: Math.floor(wh),
      pack: Math.floor(pack),
      damp,
      lit: power.light && wh >= 0.5,
      warm: power.heat && pack >= power.watts / 12,
      fan: power.working && wh >= 1.5,
      strip: power.strip && wh >= 0.5,
      watts: power.watts,
      modes: { ...modes },
      water: { ...water },
      doors: [...doors],
      outside: power.outside,
    }
    steps.push(state)
    if (t % 60 === 0) {
      if (t) hours.push(Math.round(temp))
      timeline.push(state)
    }
    if (t === 480) break
    const outside = -7 - 6 * Math.sin((t / 480) * Math.PI)
    const lit = power.light && wh >= 0.5
    if (lit) wh -= 0.5
    const fan = power.working && wh >= 1.5
    if (fan) wh -= 1.5
    else if (power.working && !fanOff) fanOff = t
    const warm = power.heat && pack >= power.watts / 12
    if (warm) pack -= power.watts / 12
    else if (power.heat && !heatOff) heatOff = t
    const draft = (doors[0] > 0.15 ? 0.34 : 0) + (doors[1] > 0.15 ? 0.34 : 0) + doors[2] * 0.045
    const leak = draft + 0.11 - (area(s) / 2000) * 0.041 + (fan ? 0.019 : 0) + (one(s, 'inlet') ? 0.007 : 0)
    temp += (outside - temp) * leak + 0.13 + (warm ? (1.03 * power.watts) / 210 : 0)
    air = Math.max(0, air + (fan ? -0.21 : one(s, 'inlet') ? 0.057 : 0.123))
    if (draft > 0) {
      air *= 1 - draft * 0.8
      damp *= 1 - draft * 0.66
    }
    const vapor = tickWater(water, things, temp, warm ? power.watts : 0, fan)
    damp = limit(damp + vapor + (fan ? -0.47 : 0.76) + (temp < -6 ? 0.31 : 0), 0, 100)
  }
  const floor = under || b.z > 0
  const side = v.y <= 3 || v.y + v.d >= 29
  const notes = [
    against
      ? '肩边贴着隔热毯，翻身没碰到冷铁。'
      : side
        ? '肩边一翻身就碰到冷壁。'
        : '枕头离两侧铁皮都有一点距离。',
    floor ? (under ? '垫子下还隔着一层毯。' : '架高的铺位离开了铁地板。') : '床垫下面直接贴着铁地板。',
    air > 4 ? '半夜闷醒了，门框上都是水。' : damp > 25 ? '天亮时被角发潮。' : '风机一直把潮气往外送。',
  ]
  if (heatOff) notes.push('后半夜驻车电池见底，暖风停了。')
  if (fanOff) notes.push('储能箱没电，风机停了。')
  return {
    hours,
    timeline,
    steps,
    actions,
    notes,
    wh: Math.floor(wh),
    pack: Math.floor(pack),
    air,
    damp,
    against,
    under,
  }
}

export function cargoObstacles(s: Layout, lines = routes(s)) {
  const obstacles: Obstacle[] = s.items
    .filter((o) => o.t !== 'quilt')
    .map((o) => ({ ...volume(o), name: title(o), id: o.id }))
  if (s.pack) obstacles.push({ ...socket, name: '驻车电源座' })
  for (const line of lines)
    if (!line.error) {
      for (let i = 1; i < line.pts.length; i++) {
        const a = line.pts[i - 1],
          b = line.pts[i]
        const hose = line.key === 'duct'
        if (!hose && a[1] === b[1] && (a[1] === 0 || a[1] === 32)) continue
        obstacles.push({ ...boxForRun(a, b, hose ? 0.75 : 0.1), name: line.name })
      }
    }
  return obstacles
}

const unit = cellCm / 5
const clearance = clearanceCm / 5
export function cargoFloor(s: Layout, lines = routes(s)) {
  return cargoObstacles(s, lines)
    .filter((o) => o.x < shortVan[0] * unit && o.z < clearance && o.z + o.h > 0)
    .map((o) => ({
      x: o.x / unit,
      y: o.y / unit,
      w: o.w / unit,
      h: o.d / unit,
      baseCm: o.z * 5,
      name: o.name,
      id: o.id,
    }))
}

export function cargo(s: Layout, lines = routes(s)) {
  const [length, width] = shortVan
  const floor = cargoFloor(s, lines)
  const blocks = new Map<number | string, { id?: number; name: string; tail: boolean }>()
  const tail = length - shortSide
  const cells = arrange(length, width, floor, (o) => {
    blocks.set(o.id || o.name, { id: o.id, name: o.name, tail: o.x + o.w > tail })
  })
  const cages = cells.map((c) => ({
    x: c.x * unit,
    y: c.y * unit,
    w: c.w * unit,
    d: c.h * unit,
    z: 0,
    h: clearance,
  }))
  return {
    cages,
    capacity: cages.length,
    blockers: [...blocks.values()].sort((a, b) => Number(b.tail) - Number(a.tail)),
  }
}
export function stow(s: FitPlan) {
  const base = structuredClone(s)
  for (const key of ['light', 'motor', 'heat', 'supply'] as const) delete base.links[key]
  const loose = base.items
    .filter((o) => movable(o.t) && o.z === 0)
    .sort((a, b) => Number(b.t === 'mat') - Number(a.t === 'mat'))
  const locked = loose.filter((o) => o.t === 'bin' && validate(remove(base, o.id)))
  const move = loose.filter((o) => !locked.includes(o))
  base.items = base.items.filter((o) => !move.includes(o))
  let best = null
  for (const reverse of [false, true])
    for (const elevated of [true, false]) {
      let plan: FitPlan | null = base
      for (const source of move) {
        const o = { ...source, turn: 0, fold: source.t === 'mat' }
        const [w, d] = dimensions(o)
        const choices = []
        if (elevated)
          for (const p of plan.items)
            if (p.t === 'deck' || p.t === 'bin') {
              const r = volume(p)
              if (top(r) >= 22 && r.w >= w && r.d >= d) {
                for (let x = r.x; x <= r.x + r.w - w; x += 2) choices.push([x, r.y, top(r)])
              }
            }
        for (let x = 0; x <= 52 - w; x += 2)
          for (const y of [0, 32 - d]) choices.push([x, reverse ? 32 - d - y : y, 0])
        let trial
        for (const [u, v, z] of choices) {
          if (z === 0 && u < 6 && v < 19 && v + d > 13 && o.t !== 'mat') continue
          trial = put(plan, { ...o, u, v, z })
          if (!validate(trial)) break
          trial = null
        }
        if (!trial) {
          plan = null
          break
        }
        plan = trial
      }
      if (!plan || routes(plan).some((l) => l.error) || stock(routes(plan)).error) continue
      const capacity = cargo(plan).capacity
      if (!best || best.capacity < capacity) best = { plan, capacity }
    }
  return best
}

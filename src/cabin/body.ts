import type { Point, Kind } from './shapes'
import type { CabinDrawing } from './fittings'
export type Basis = readonly [Point, Point, Point]
export type Solid = { p: Point; half: Point; axes: Basis; handle: string }
type Settings = {
  leaves: readonly number[]
  active?: string
  dock?: boolean
  interior?: boolean
  chassis?: boolean
  loose?: boolean
}
import { lineWall } from './panels.ts'
import { fittings } from './fittings.ts'
import { shapeBuffers, clamp, vec, sub, norm, cross, yAxis } from './shapes.ts'
const { PI, sin, cos } = Math
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const xAxis: Point = [1, 0, 0],
  zAxis: Point = [0, 0, 1]
const basis: Basis = [xAxis, yAxis, zAxis]
const rotZ = (a: number): Basis => [[cos(a), sin(a), 0], [-sin(a), cos(a), 0], zAxis]
const rotX = (a: number): Basis => [xAxis, [0, cos(a), sin(a)], [0, -sin(a), cos(a)]]
const rotY = (a: number): Basis => [[cos(a), 0, -sin(a)], yAxis, [sin(a), 0, cos(a)]]
function axes(a: Basis, b: Basis): Basis {
  const rotate = (v: Point): Point => {
    const component = (i: number) => a[0][i] * v[0] + a[1][i] * v[1] + a[2][i] * v[2]
    return [component(0), component(1), component(2)]
  }
  return [rotate(b[0]), rotate(b[1]), rotate(b[2])]
}
const rgbCache = new Map<string, number[]>()
function rgb(c: string) {
  const hit = rgbCache.get(c)
  if (hit) return hit
  const color = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
  rgbCache.set(c, color)
  return color
}
const insideSteel = '969992',
  brushed = '7e8282',
  aluminium = 'aaa9a0',
  dark = '26282a'
const steel = '747479',
  black = '1b202b',
  seal = '111824',
  brass = '977253',
  ink = '282c37'
const pale = 'ccc9c1'

export type Primitives = ReturnType<typeof primitives>
function primitives() {
  const parts = shapeBuffers(),
    solids: Solid[] = []
  let transform: [Point, Basis] | null = null,
    handle = ''
  function place(p: Point, orientation: Basis): [Point, Basis] {
    if (!transform) return [p, orientation]
    const [t, b] = transform
    const a = vec(vec(vec(t, b[0], p[0]), b[1], p[1]), b[2], p[2])
    return [a, axes(b, orientation)]
  }
  function part(
    type: Kind,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    col: string,
    tag = 0,
    rad = 0,
    axes = basis
  ) {
    const [p, b] = place([x, y, z], axes)
    x = p[0]
    y = p[1]
    z = p[2]
    axes = b
    const half: Point = [w * 0.5, h * 0.5, l * 0.5]
    for (let i = 0; i < 3; i++) parts[type].push(...axes[i], half[i])
    parts[type].push(x, y, z, Math.min(rad, 0.95 * Math.min(...half)), ...rgb(col), tag)
    if (handle !== 'pass') solids.push({ p: [x, y, z], axes, half, handle })
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: string,
    t = 0,
    r = 0.004,
    a = basis
  ) {
    part('box', x, y, z, w, h, l, c, t, r, a)
  }
  function tube(x: number, y: number, z: number, r: number, h: number, c: string, t = 0, a = basis) {
    part('tube', x, y, z, r * 2, h, r * 2, c, t, 0, a)
  }
  function ball(x: number, y: number, z: number, w: number, h: number, l: number, c: string, t = 0, a = basis) {
    part('ball', x, y, z, w, h, l, c, t, 0, a)
  }
  function rod(start: Point, end: Point, r: number, c: string, t = 0) {
    const d = sub(end, start),
      u = norm(d),
      q = norm(cross(u, Math.abs(u[1]) < 0.9 ? yAxis : zAxis))
    tube(...vec(start, d, 0.5), r, Math.hypot(...d), c, t, [q, u, cross(q, u)])
  }
  function arc(fn: (t: number) => Point, n: number, r: number, c: string, t = 0) {
    for (let i = 0; i < n; i++) rod(fn(i / n), fn((i + 1) / n), r, c, t)
  }
  function ribs(
    cx: number,
    cy: number,
    cz: number,
    width: number,
    height: number,
    count: number,
    material = insideSteel,
    tag = 1
  ) {
    const w = width / count
    for (let i = 0; i < count; i++)
      part('rib', cx - width / 2 + w * (i + 0.5), cy, cz, w, height, 0.025, material, tag)
  }
  function bolt(x: number, y: number, z: number, r = 0.007, color = steel, t = 6) {
    tube(x, y, z, r, 0.005, color, t, rotX(PI * 0.5))
  }
  const pose = (p?: Point, a: Basis = basis) => {
    transform = p ? [p, a] : null
  }
  const mark = (k: string) => {
    handle = k
  }
  return { parts, solids, part, box, ball, rod, tube, bolt, ribs, arc, basis, rotX, rotY, rotZ, pose, mark }
}
export function buildBody(
  scene: CabinDrawing,
  { leaves, active = 'inside', dock: drawDock = false, interior = true, chassis = false, loose = false }: Settings
) {
  const brush = primitives()
  const { parts, solids, box, rod, tube, bolt, ribs, arc, pose, mark } = brush
  function walls() {
    for (const s of [-1, 1]) {
      pose([0, 0, s * 0.8], s === -1 ? basis : rotY(PI))
      box(0, 0.91, -0.049, 2.65, 1.825, 0.025, '3c424c', 8)
      ribs(0, 0.906, -0.013, 2.6, 1.79, 16)
      mark('pass')
      lineWall(brush, scene.wallPad, 0, 0.902, 0.002, 2.439, 1.567, 1, 0.024)
      mark('')
      ribs(0, 0.913, -0.072, 2.6, 1.771, 16, scene.paint?.box ?? pale, 8)
      for (const y of [0.059, 1.741]) {
        box(0, y, 0.002, 2.61, 0.101, 0.034, brushed, 6, 0.004)
        box(0, y + (y < 0.1 ? 0.052 : -0.052), 0.006, 2.585, 0.012, 0.027, aluminium, 6, 0.002)
        for (let j = -7; j <= 7; j++) bolt(j * 0.1625, y, 0.021)
      }
      for (const x of [-1.261, 1.261]) {
        box(x, 0.901, 0.014, 0.078, 1.79, 0.062, brushed, 6, 0.004)
        box(x * 0.971, 0.899, 0.033, 0.011, 1.589, 0.029, steel, 6, 0.002)
        for (let j = 0; j <= 5; j++) bolt(x, 0.167 + j * 0.29, 0.048)
      }
      for (const y of [0.033, 1.794]) {
        box(0, y, -0.083, 2.643, 0.099, 0.039, pale, 8, 0.006)
        for (let j = -7; j <= 7; j++) bolt(j * 0.163, y, -0.106, 0.007, brushed, 8)
      }
      for (const x of [-1.289, 1.296]) box(x, 0.917, -0.088, 0.093, 1.849, 0.042, 'b6b6b0', 8, 0.004)
      for (let i = 0; i < 11; i++)
        box((i - 5) * 0.232, 0.064, -0.105, 0.226, 0.046, 0.003, i % 2 ? 'cecbc9' : 'd54a38', 8, 0.001)
      for (const x of [-1.004, 1.083]) {
        box(x, -0.055, -0.092, 0.121, 0.045, 0.041, dark, 4)
        box(x, -0.055, -0.114, 0.096, 0.026, 0.009, 'd59344', 18)
      }
      pose()
    }
    box(0, -0.053, 0, 2.69, 0.085, 1.782, ink, 4)
    box(0, -0.009, 0, 2.632, 0.022, 1.605, '716e67', 2, 0.001)
    for (const s of [-1, 1]) {
      box(0, 0.007, s * 0.77, 2.58, 0.014, 0.054, brushed, 6)
      box(0, 0.026, s * 0.795, 2.57, 0.055, 0.012, aluminium, 6)
      for (let j = -6; j < 7; j++) tube(j * 0.2, 0.016, s * 0.77, 0.007, 0.004, dark, 6)
    }
    box(0, 1.825, 0, 2.705, 0.062, 1.77, 'aaa9a2', 8)
    for (let j = -3; j <= 3; j++) {
      const x = j * 0.368
      box(x, 1.79, 0, 0.364, 0.019, 1.608, '858983', 6)
      box(x - 0.182, 1.757, 0, 0.045, 0.054, 1.601, steel, 6, 0.004)
      box(x - 0.182, 1.733, 0, 0.062, 0.017, 1.602, brushed, 6, 0.003)
      for (const k of [-1, 1]) box(x + 0.096 * k, 1.777, 0, 0.041, 0.015, 1.6, brushed, 6, 0.003)
    }
    box(1.278, 0.004, 0, 0.105, 0.009, 1.651, 'a29d8e', 6, 0.002)
    for (let i = -4; i <= 4; i++) tube(1.256, 0.01, 0.164 * i, 0.008, 0.004, dark, 6)
    box(1.319, 1.757, 0, 0.067, 0.106, 1.78, 'bbb8b4', 6)
    for (let j = -4; j <= 4; j++) tube(1.355, 1.752, j * 0.171, 0.009, 0.007, steel, 4, rotZ(PI * 0.5))
  }
  function accessDoor() {
    pose([-1.3, 0, 0], rotY(PI * 0.5))
    for (const s of [-1, 1]) {
      ribs(s * 0.548, 0.89, -0.013, 0.514, 1.754, 3)
      mark('pass')
      lineWall(brush, scene.wallPad, s * 0.553, 0.893, 0.002, 0.435, 1.58, 1, 0.024)
      mark('')
      box(s * 0.558, 0.895, -0.041, 0.535, 1.799, 0.022, '767a7f', 8)
      box(s * 0.305, 0.867, 0.017, 0.058, 1.73, 0.041, brushed, 6)
      box(s * 0.276, 0.862, 0.032, 0.014, 1.669, 0.014, dark, 6, 0.001)
      for (let j = 0; j < 6; j++) bolt(s * 0.308, 0.152 + 0.255 * j, 0.041)
      for (const y of [0.052, 1.733]) {
        box(s * 0.552, y, 0.003, 0.49, 0.096, 0.045, steel, 6, 0.002)
        for (let j = 0; j < 3; j++) bolt(s * (0.397 + 0.159 * j), y, 0.028)
      }
    }
    box(0, 1.704, 0, 0.651, 0.162, 0.085, '74797e', 6)
    box(0, 1.592, -0.042, 0.548, 0.125, 0.125, steel, 6)
    box(0, 1.534, 0.016, 0.546, 0.022, 0.041, dark, 6)
    box(0, 1.663, 0.052, 0.683, 0.047, 0.025, brushed, 6)
    box(0, 0.087, -0.015, 0.582, 0.176, 0.076, '54575c', 6)
    box(0, 0.173, 0.012, 0.566, 0.023, 0.081, 'aaa69c', 6)
    box(0, 0.183, -0.089, 0.56, 0.026, 0.167, brushed, 6)
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) bolt(s * (0.186 + 0.108 * j), 1.668, 0.067)
    mark('front')
    const x = 0.557 * leaves[2]
    box(x, 0.85, -0.093, 0.566, 1.391, 0.046, dark, 6)
    ribs(x, 0.85, -0.061, 0.541, 1.346, 4, '858989')
    lineWall(brush, scene.wallPad, x, 0.85, -0.047, 0.463, 1.28, 1, 0.015)
    for (const s of [-1, 1]) {
      box(x + s * 0.253, 0.85, -0.043, 0.042, 1.377, 0.026, '97978f', 6, 0.002)
      box(x, 0.85 + 0.665 * s, -0.049, 0.542, 0.048, 0.036, brushed, 6, 0.003)
    }
    box(x - 0.181, 0.897, -0.032, 0.102, 0.24, 0.012, steel, 6)
    box(x - 0.181, 0.897, -0.024, 0.082, 0.212, 0.009, seal, 6)
    box(x - 0.201, 0.897, -0.017, 0.022, 0.202, 0.016, aluminium, 6, 0.005)
    for (const j of [-1, 1]) bolt(x - 0.181, 0.897 + j * 0.112, -0.025, 0.005)
    mark('')
    pose()
  }
  function tailgate(s: number, i: number) {
    const travel = leaves[i]
    const opened = clamp((travel - 0.11) / 0.89, 0, 1)
    const theta = s * (PI / 2 - PI * 1.5 * opened)
    const b = rotY(theta)
    const pivot: Point = [1.536, 0, s * 0.935]
    for (const h of [0.285, 0.903, 1.514]) {
      box(1.407, h, s * 0.92, 0.252, 0.097, 0.044, brushed, 8)
      for (const d of [-1, 1]) tube(pivot[0], h + d * 0.066, pivot[2], 0.031, 0.054, dark, 4)
      tube(pivot[0], h, pivot[2], 0.015, 0.204, steel, 4)
    }
    const turn = clamp(travel / 0.105, 0, 1)
    const hand = Math.sin(turn * PI)
    pose(vec(vec(pivot, b[0], 0.083), b[2], -0.126 * s), b)
    mark(i ? 'right' : 'left')
    const center = 0.424
    box(center, 0.903, 0, 0.838, 1.776, 0.071, '8f918f', 8, 0.005)
    const into = -s
    for (const face of [-1, 1]) {
      const exterior = face === -into
      const m = exterior ? 8 : 6
      const surf = face * 0.048
      box(center, 0.9, surf, 0.824, 1.748, 0.019, exterior ? pale : '818588', m, 0.003)
      for (const x of [0.044, 0.808]) {
        box(x, 0.9, surf + face * 0.015, 0.062, 1.754, 0.028, exterior ? 'aea9a0' : brushed, m)
        for (let j = 0; j < 7; j++) bolt(x, 0.114 + j * 0.26, surf + face * 0.032, 0.008, steel, m)
      }
      for (const y of [0.076, 0.407, 1.402, 1.734]) {
        box(center, y, surf + face * 0.019, 0.766, 0.061, 0.032, exterior ? 'aba9a3' : steel, m)
        for (let j = 0; j < 5; j++) bolt(0.116 + j * 0.154, y, surf + face * 0.039, 0.006, '484b52', m)
      }
      if (exterior) {
        if (i === 0) box(0.846, 0.902, face * 0.08, 0.063, 1.727, 0.018, 'aea79d', 8)
        for (const x of [0.162, 0.37, 0.578])
          box(x, 0.178, face * 0.063, 0.199, 0.067, 0.006, x > 0.28 && x < 0.5 ? 'd7d6cd' : '993738', 8)
        for (const y of [0.285, 0.903, 1.514]) {
          box(0.11, y, face * 0.045, 0.229, 0.094, 0.055, '908f8a', 8)
          box(0.006, y, face * 0.078, 0.19, 0.076, 0.026, brushed, 4)
          box(-0.078, y, face * 0.105, 0.044, 0.076, 0.066, steel, 4)
          tube(-0.083, y, face * 0.126, 0.029, 0.082, brushed, 4)
          for (let j = 0; j < 3; j++) bolt(0.088 + j * 0.053, y, face * 0.076, 0.011, dark, 8)
        }
        tube(0.661, 0.905, face * 0.112, 0.018, 1.829, '9b9589', 4)
        for (const y of [0.158, 0.639, 1.176, 1.657]) {
          box(0.661, y, face * 0.083, 0.109, 0.057, 0.026, brushed, 8)
          box(0.661, y, face * 0.112, 0.058, 0.06, 0.05, 'aaa9a4', 4, 0.008)
          for (const j of [-1, 1]) bolt(0.661 + j * 0.043, y, face * 0.1, 0.008, dark, 8)
        }
        for (const sgn of [-1, 1]) {
          const h = 0.902 + sgn * 0.914
          tube(0.661, h, face * 0.112, 0.028, 0.053, dark, 4)
          rod(
            [0.661, h, face * 0.112],
            [0.661 - 0.059 * cos(turn * 1.34), h, face * (0.112 + 0.036 * sin(turn * 1.34))],
            0.014,
            'b1a795',
            4
          )
        }
        box(0.427, 0.712, face * 0.078, 0.124, 0.122, 0.026, 'aea999', 8)
        box(0.427, 0.689, face * 0.106, 0.072, 0.043, 0.044, dark, 4)
        const u = 0.661 - 0.339 * cos(hand * 0.78)
        const z = face * (0.112 + 0.339 * sin(hand * 0.78))
        rod([0.661, 0.725, face * 0.112], [u, 0.725 + 0.119 * hand, z], 0.018, 'aaa89e', 4)
        rod(
          [mix(0.661, u, 0.656), 0.725 + 0.078 * hand, mix(face * 0.112, z, 0.656)],
          [u, 0.725 + 0.119 * hand, z],
          0.023,
          black,
          4
        )
        box(0.422, 0.753 + 0.042 * hand, face * 0.127, 0.039, 0.084, 0.023, brushed, 4)
        bolt(0.422, 0.767 + 0.037 * hand, face * 0.14, 0.012, black, 8)
        box(0.803, 0.571, face * 0.089, 0.056, 0.091, 0.058, steel, 4)
      } else {
        for (const x of [0.168, 0.336, 0.504, 0.672])
          box(x, 0.895, face * 0.064, 0.068, 0.925, 0.027, '737778', 6, 0.012)
        lineWall(brush, scene.wallPad, center, 0.241, face * 0.059, 0.696, 0.267, face)
        lineWall(brush, scene.wallPad, center, 0.904, face * 0.078, 0.696, 0.93, face)
        lineWall(brush, scene.wallPad, center, 1.568, face * 0.059, 0.696, 0.269, face)
        for (const y of [0.764, 0.925]) box(0.714, y, face * 0.088, 0.038, 0.038, 0.058, brushed, 6)
        tube(0.714, 0.845, face * 0.118, 0.013, 0.188, dark, 6)
      }
    }
    box(0.84, 0.901, 0, 0.014, 1.776, 0.097, seal, 4)
    for (const k of [0.017, 0.827]) box(k, 0.891, into * 0.044, 0.017, 1.764, 0.027, seal, 6)
    for (const h of [0.021, 1.782]) box(0.417, h, into * 0.042, 0.819, 0.024, 0.026, dark, 6)
    mark('')
    pose()
  }

  function keepers() {
    for (const s of [-1, 1]) {
      for (const h of [-0.015, 1.822]) {
        const z = s * 0.191
        box(1.4, h, z, 0.164, 0.053, 0.172, '999587', 8, 0.003)
        box(1.479, h, z, 0.089, 0.048, 0.119, brushed, 4, 0.003)
        box(1.533, h, z + s * 0.034, 0.028, 0.054, 0.086, '625e57', 4)
        for (const k of [-1, 1]) tube(1.488, h, z + k * 0.066, 0.009, 0.018, ink, 4, rotZ(PI * 0.5))
      }
      box(0.65, 0.567, s * 0.918, 0.133, 0.101, 0.048, dark, 4)
      box(0.65, 0.571, s * 0.94, 0.079, 0.053, 0.031, brushed, 4)
    }
  }
  function truck() {
    const paint = scene.paint?.cab ?? 'c0bdb2'
    box(-0.763, -0.241, 0, 3.947, 0.173, 1.289, seal, 0, 0.03)
    box(-0.704, -0.116, 0, 4.087, 0.142, 1.624, '434443', 4, 0.02)
    box(-2.18, -0.025, 0, 1.492, 0.061, 1.76, ink, 4)
    box(-2.23, 1.627, 0, 1.34, 0.107, 1.835, paint, 8, 0.052)
    for (let j = -3; j <= 3; j++) box(-2.224, 1.681, j * 0.206, 1.12, 0.016, 0.088, paint, 8, 0.006)
    box(-2.878, 0.263, 0, 0.141, 0.661, 1.776, paint, 8, 0.037)
    box(-2.804, 0.511, 0, 0.262, 0.143, 1.649, '303236', 15, 0.015)
    box(-2.769, 0.219, 0, 0.11, 0.451, 1.604, '323338', 15, 0.015)
    box(-2.67, 0.481, 0, 0.113, 0.206, 0.46, '353637', 15, 0.016)
    box(-2.611, 0.514, 0, 0.01, 0.078, 0.372, '0d151e', 15)
    for (let j = 0; j < 5; j++) box(-2.601, 0.521, (j - 2) * 0.071, 0.014, 0.063, 0.006, steel, 15)
    for (const s of [-1, 1]) tube(-2.604, 0.434, s * 0.134, 0.021, 0.027, steel, 15, rotZ(PI * 0.5))
    box(-2.862, 1.03, 0, 0.039, 1.068, 1.693, '132541', 11, 0.01, rotZ(-0.182))
    for (let i = -5; i <= 5; i++) box(-2.954, 0.294, i * 0.094, 0.011, 0.129, 0.058, seal, 4)
    for (let i = -1; i <= 1; i++) box(-2.964, 0.31 + i * 0.051, 0, 0.016, 0.023, 1.084, steel, 4)
    box(-2.949, -0.068, 0, 0.145, 0.218, 1.81, '3e4145', 4, 0.019)
    box(-2.808, 1.488, 0, 0.164, 0.08, 1.74, dark, 4)
    box(-2.71, 1.461, 0, 0.058, 0.097, 0.244, dark, 4)
    for (const s of [-1, 1]) {
      const z = s * 0.857
      box(-2.175, 0.25, z, 1.425, 0.661, 0.06, paint, 8, 0.038)
      box(-2.168, 1.061, z, 1.143, 1.001, 0.027, '1a2634', 11)
      box(-2.826, 1.021, z, 0.075, 1.061, 0.087, paint, 8, 0.016, rotZ(-0.18))
      box(-1.553, 0.782, z, 0.19, 1.602, 0.08, paint, 8, 0.02)
      box(-2.04, 1.071, z, 0.038, 1.002, 0.046, '525253', 4)
      box(-2.21, 0.597, z, 1.341, 0.053, 0.078, seal, 4)
      box(-1.762, 0.488, z + s * 0.042, 0.151, 0.034, 0.041, seal, 4)
      box(-1.515, 0.779, s * 0.548, 0.079, 1.607, 0.579, brushed, 8)
      box(-1.514, 1.592, 0, 0.088, 0.114, 1.712, steel, 8)
      box(-1.524, 0.073, 0, 0.076, 0.181, 1.691, dark, 4)
      box(-1.912, 0.254, s * 0.508, 0.579, 0.218, 0.528, '433e3c', 3, 0.05)
      box(-1.685, 0.589, s * 0.508, 0.141, 0.797, 0.533, '54504c', 3, 0.049, rotZ(0.103))
      box(-1.628, 1.083, s * 0.509, 0.14, 0.195, 0.303, '373a42', 3, 0.041)
      for (const u of [-1, 1]) tube(-1.645, 0.981, s * 0.509 + u * 0.083, 0.012, 0.149, steel, 4)
      box(-1.884, 0.119, s * 0.506, 0.402, 0.211, 0.426, black, 15)
      for (const i of [0, 1]) tube(-1.836, 0.094 + i * 0.081, s * 0.508, 0.053, 0.594, dark, 15, rotX(PI / 2))
      box(-2.954, 0.195, s * 0.7, 0.03, 0.169, 0.241, '8f928c', 18)
      box(-2.942, 0.202, s * 0.842, 0.054, 0.161, 0.073, 'd97d2b', 18)
      for (const j of [0, 1]) {
        const y = 0.71 + j * 0.44
        rod([-2.709, y, z], [-2.724, y + 0.061, z + s * 0.261], 0.02, seal, 4)
      }
      box(-2.736, 0.987, s * 1.103, 0.086, 0.382, 0.173, ink, 4, 0.026)
      box(-2.689, 0.987, s * 1.103, 0.012, 0.339, 0.136, steel, 4)
      rod([-2.95, 0.638, s * 0.573], [-2.938, 0.749, s * 0.19], 0.009, black)
      rod([-2.937, 0.753, s * 0.037], [-2.937, 0.772, s * 0.44], 0.014, black)
      for (const x of [-2.333, 0.743]) {
        const ax = rotX(PI / 2)
        tube(x, -0.431, s * 0.737, 0.331, 0.224, '12141a', 0, ax)
        tube(x, -0.431, s * 0.846, 0.282, 0.026, '171720', 0, ax)
        tube(x, -0.431, s * 0.861, 0.204, 0.021, '7f7a75', 4, ax)
        tube(x, -0.431, s * 0.872, 0.169, 0.017, '2e3031', 4, ax)
        tube(x, -0.431, s * 0.893, 0.084, 0.041, steel, 4, ax)
        for (let j = 0; j < 8; j++) {
          const a = (PI * j) / 4
          tube(x + 0.124 * sin(a), -0.431 + 0.124 * cos(a), s * 0.889, 0.024, 0.023, seal, 0, ax)
          tube(x + 0.064 * sin(a), -0.431 + 0.064 * cos(a), s * 0.914, 0.011, 0.012, black, 4, ax)
        }
        for (let i = 0; i < 32; i++) {
          const a = (i * PI) / 16
          box(
            x + 0.325 * sin(a),
            -0.431 + 0.325 * cos(a),
            s * 0.749,
            0.049,
            0.019,
            0.211,
            '17191c',
            0,
            0.002,
            rotZ(-a)
          )
        }
        box(x + 0.335, -0.425, s * 0.711, 0.034, 0.412, 0.261, seal)
      }
      box(0, -0.104, s * 0.841, 2.664, 0.121, 0.047, brushed, 4)
      for (const x of [-1.344, 0.085]) box(x, -0.245, s * 0.762, 0.065, 0.284, 0.061, steel, 4)
      box(1.369, -0.137, s * 0.56, 0.093, 0.188, 0.441, seal)
      box(1.421, -0.134, s * 0.612, 0.032, 0.127, 0.224, 'b8382b', 18)
      box(1.421, -0.134, s * 0.453, 0.032, 0.127, 0.083, 'dda553', 18)
    }
    arc(
      (t) => [-2.55 + 0.067 * sin(t * 2 * PI), 0.665 + 0.13 * sin(t * 2 * PI), 0.5 + 0.169 * cos(t * 2 * PI)],
      28,
      0.016,
      seal,
      15
    )
    rod([-2.724, 0.503, 0.501], [-2.536, 0.67, 0.501], 0.043, dark, 15)
    box(-2.539, 0.661, 0.5, 0.053, 0.082, 0.284, dark, 15)
    box(1.383, -0.353, 0, 0.137, 0.127, 1.684, ink, 4, 0.013)
    box(1.422, -0.157, 0, 0.027, 0.158, 0.411, '997441', 4)
    for (let i = 0; i < 7; i++)
      box(1.438, -0.159, -0.156 + i * 0.053, 0.011, 0.087, i === 1 ? 0.012 : 0.029, black)
  }
  function dock() {
    for (let j = -6; j <= 6; j++) {
      const z = j * 1.58 + 0.34
      box(6.75, -0.263, z, 0.081, 1.095, 0.084, '565863', 8)
      box(6.75, 0.288, z, 0.109, 0.025, 0.119, '9bacca', 4)
      box(6.75, -0.718, z, 0.209, 0.096, 0.16, brushed, 8)
    }
    for (const y of [-0.39, 0.15]) {
      box(6.696, y, 0, 0.07, 0.075, 19.52, '596171', 8)
      box(6.696, y + 0.046, 0, 0.074, 0.021, 19.52, '8f9faa', 4)
    }
  }
  function electrical() {
    mark('starter')
    box(-0.897, -0.367, 0.663, 0.633, 0.329, 0.422, '30353b', 4, 0.006)
    box(-0.897, -0.54, 0.653, 0.685, 0.033, 0.487, brushed, 8)
    box(-0.897, -0.217, 0.675, 0.651, 0.043, 0.452, '525357', 8, 0.006)
    for (const s of [-1, 1]) {
      box(-0.897 + s * 0.253, -0.376, 0.882, 0.036, 0.336, 0.025, steel, 8)
      box(-0.897 + s * 0.253, -0.276, 0.906, 0.066, 0.093, 0.035, '959490', 4)
      box(-0.897 + s * 0.253, -0.263, 0.928, 0.042, 0.013, 0.013, black)
    }
    box(-0.897, -0.384, 0.878, 0.194, 0.081, 0.012, 'cac6af', 8)
    for (const x of [-0.036, 0.036]) {
      box(-0.897 + x, -0.382, 0.887, 0.036, 0.008, 0.005, dark)
      if (x < 0) box(-0.897 + x, -0.382, 0.888, 0.008, 0.036, 0.005, dark)
    }
    mark('outlet')
    box(-2.644, 0.411, 0.028, 0.084, 0.136, 0.144, black, 15)
    for (const [x, r, c] of [
      [-2.593, 0.044, '292d30'],
      [-2.579, 0.036, 'ad9e85'],
      [-2.575, 0.029, '0a0b0f'],
    ] as const)
      tube(x, 0.412, 0.028, r, 0.012, c, 4, rotZ(PI * 0.5))
    box(-2.584, 0.419, -0.027, 0.021, 0.015, 0.07, dark, 15)
    tube(-2.572, 0.41, -0.068, 0.036, 0.013, '393b41', 4, rotZ(-1.39))
    mark('')
    if (active === 'portable' && !scene.current.items.length && !scene.current.pack) {
      const x = -1.004,
        z = -0.546
      box(x, 0.182, z, 0.378, 0.336, 0.366, '494945', 6, 0.025)
      for (const y of [0.047, 0.321]) {
        box(x, y, z, 0.389, 0.057, 0.382, '181c22', 6, 0.016)
        for (const i of [-1, 1]) bolt(x + i * 0.151, y, z + 0.193, 0.006, steel)
      }
      for (const i of [-1, 1]) box(x + i * 0.105, 0.381, z, 0.034, 0.089, 0.041, '1c1b19', 6)
      box(x, 0.43, z, 0.244, 0.033, 0.043, '443e30', 6, 0.012)
      box(x, 0.199, z + 0.186, 0.252, 0.115, 0.013, '202020', 6)
      for (const i of [-1, 1]) {
        tube(x + 0.052 * i, 0.202, z + 0.193, 0.037, 0.013, '837661', 6, rotX(PI * 0.5))
        tube(x + 0.052 * i, 0.202, z + 0.2, 0.029, 0.01, '121519', 6, rotX(PI * 0.5))
      }
      for (let i = -3; i <= 3; i++) box(x + 0.192, 0.178, z + i * 0.029, 0.014, 0.136, 0.011, '191f28', 6)
    }
    if (scene.current.pack || (!scene.current.items.length && (active === 'house' || active === 'sockets'))) {
      box(-0.714, -0.384, -0.71, 0.699, 0.349, 0.35, '756f67', 8, 0.018)
      box(-0.714, -0.389, -0.89, 0.681, 0.316, 0.028, black, 4)
      box(-0.714, -0.381, -0.907, 0.666, 0.292, 0.023, '989898', 8)
      for (const i of [-1, 1]) box(-0.714 + i * 0.23, -0.29, -0.934, 0.078, 0.096, 0.028, seal, 4, 0.005)
      box(-0.714, -0.384, -0.93, 0.147, 0.073, 0.016, brass, 4)
      box(-0.714, -0.384, -0.94, 0.084, 0.011, 0.009, dark, 4)
      box(-0.714, -0.384, -0.94, 0.011, 0.047, 0.011, dark, 4)
      if (scene.current.pack) return
      box(-0.92, 0.716, -0.788, 0.265, 0.145, 0.022, ink, 6)
      box(-0.92, 0.716, -0.774, 0.244, 0.121, 0.014, brushed, 6)
      for (const s of [-1, 1]) {
        for (const j of [-1, 1]) bolt(-0.92 + s * 0.109, 0.716 + 0.047 * j, -0.764, 0.005, dark)
        const x = -0.92 + s * 0.049
        tube(x, 0.716, -0.751, 0.043, 0.03, dark, 6, rotX(PI / 2))
        tube(x, 0.716, -0.733, 0.035, 0.008, '9f9c91', 6, rotX(PI / 2))
        tube(x, 0.716, -0.727, 0.029, 0.006, '101319', 6, rotX(PI / 2))
        if (s === -1) for (const j of [-1, 1]) box(x, 0.716 + j * 0.009, -0.722, 0.027, 0.005, 0.005, 'cbc5b7', 6)
      }
    }
  }

  if (scene.open) {
    if (chassis) truck()
    if (scene.overview && scene.frontVisible) accessDoor()
  } else if (!loose) {
    if (drawDock) dock()
    truck()
    walls()
    accessDoor()
    keepers()
    electrical()
    tailgate(-1, 0)
    tailgate(1, 1)
  }
  if (scene.open || interior) {
    const drawFittings = fittings(brush)
    drawFittings(scene)
  }
  return { parts, solids }
}

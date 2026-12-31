import { mattressPanel } from './mattress.ts'
import { linenView, quiltLayers } from './linen.ts'
import { foldPitch, type WallPad } from '../bedding.ts'
import { lineWall } from './panels.ts'
import type { CoachScene, CoachEnergy, CoachLine, CoachCage } from '../coach-model'
import type { Basis, Primitives } from './body'
import { mapPoint, type Point } from './shapes.ts'
import type { Volume, Water } from './routine'
type Mounted = V.FitItem | { id: 0; t: 'pack'; f: 'L'; u: number; v: number }
type WirePoint = readonly number[]
type Tug = { points: readonly WirePoint[]; mounts: NonNullable<CoachLine['clamps']>; goal: WirePoint }
type Energy = CoachEnergy & { lines: readonly CoachLine[] }
export type CabinDrawing = CoachScene & {
  energy: Energy
  water: Water
  open: boolean
  overview: boolean
  wallNear: 'L' | 'R' | null
  face: V.FitFace
  frontVisible: boolean
  cages: readonly CoachCage[]
  short?: CoachLine
  loose?: Tug
  circuit?: V.FitCircuit
  choice?: V.FitLink
  hover?: WirePoint
  focusPin?: number
  ghost?: boolean
  blockers?: number[]
  status?: string
}
import { possessions } from './effects.ts'
import { personal } from './routine.ts'
import { hinge, ease } from './motion.ts'
import * as V from './layout.ts'
export const dx = 0.0474,
  dz = 0.048,
  dy = 0.0496,
  base = 0.011
export const xyz = ([x, y, z]: WirePoint): [number, number, number] => [
  (x - 26) * dx,
  base + z * dy,
  (16 - y) * dz,
]
const position = (o: V.FitItem) => {
  const b = V.volume(o)
  return xyz([b.x + b.w / 2, b.y + b.d / 2, b.z + b.h / 2])
}
export function drinkLight(scene: CoachScene) {
  const cup = V.one(scene.current, 'mug'),
    w = scene.water
  if (!cup || !w?.serving || !w.tea || w.tea <= 31) return [0, 0, 0, 0]
  const p = position(cup)
  p[1] += 0.041
  return [...p, Math.min(1, (w.tea - 31) / 32) * ease(((scene.pouring ?? 1) - 0.375) / 0.33)]
}
export function lighting(scene: { current: V.Layout; energy: CoachEnergy }) {
  const lamp = V.one(scene.current, 'lamp'),
    heat = V.one(scene.current, 'heater')
  return [
    ...(lamp
      ? position(lamp).map(
          (v, i) =>
            v + (lamp.f === 'T' ? (i === 1 ? -0.105 : 0) : i === 2 ? (lamp.f === 'L' ? -0.115 : 0.115) : 0)
        )
      : [0, 0, 0]),
    Number(scene.energy.light),
    ...(heat ? position(heat) : [0, 0, 0]),
    scene.energy.heat ? (scene.energy.watts ?? 0) / 210 : 0,
  ]
}
export function fittings({
  part,
  box,
  ball,
  rod,
  tube,
  bolt,
  ribs,
  pose,
  mark,
  basis,
  rotX,
  rotY,
  rotZ,
}: Primitives) {
  const pi = Math.PI,
    black = '151d25',
    steel = '969b99',
    tin = 'bfb8a8',
    iron = '404851',
    seal = '23252a'
  const handheld = possessions({ box, tube, ball, rod, part, rotY, rotZ })
  const signs = [-1, 1]
  function workSurface(face: V.FitFace, grid = true, pad?: WallPad) {
    mark('pass')
    const wall = V.wall(face)
    if (wall) {
      const s = face === 'L' ? 1 : -1
      pose([0, 0, s * 0.792], s > 0 ? rotY(pi) : basis)
      ribs(0, 0.862, -0.014, 2.54, 1.723, 16)
      lineWall({ box, ball, rotY }, pad, 0, 0.862, 0.002, 2.452, 1.59)
      for (const y of [0.032, 1.692]) {
        box(0, y, 0.007, 2.58, 0.065, 0.027, steel, 6)
        for (let i = -6; i <= 6; i++) bolt(i * 0.2, y, 0.024, 0.008, iron)
      }
      for (const sign of signs) box(sign * 1.258, 0.866, 0.003, 0.054, 1.74, 0.046, steel, 6)
      pose()
    } else {
      const roof = face === 'T',
        y = roof ? 1.739 : -0.024
      box(0, y, 0, 2.55, 0.059, 1.589, roof ? '939999' : '817b71', roof ? 6 : 2)
      for (const sign of signs) {
        box(0, y, sign * 0.786, 2.555, 0.077, 0.036, steel, 6)
        box(sign * 1.254, y, 0, 0.038, 0.078, 1.578, steel, 6)
        for (let i = -6; i <= 6; i++)
          tube(i * 0.194, y + (roof ? -0.04 : 0.04), sign * 0.786, 0.007, 0.005, seal, 6)
      }
      if (roof) for (let i = -3; i <= 3; i++) box(i * 0.366, 1.71, 0, 0.048, 0.024, 1.55, steel, 6)
      else {
        box(-1.258, 0.011, 0, 0.035, 0.009, 0.551, 'c3a274', 6)
        for (let i = 0; i < 3; i++)
          for (const side of signs)
            rod([-1.201 + i * 0.029, 0.015, 0], [-1.14 + i * 0.029, 0.015, side * 0.051], 0.004, 'f2b367', 28)
      }
    }
    if (!grid) return
    const end = V.height(face)
    const at = (a: number, b: number) => xyz(V.facePoint(face, a, b))
    for (let i = 0; i <= 52; i += 2)
      rod(at(i, 0), at(i, end), i % 4 ? 0.0009 : 0.0016, i % 4 ? '465666' : '7a8b96', 27)
    for (let j = 0; j <= end; j += 2)
      rod(at(0, j), at(52, j), j % 4 ? 0.0009 : 0.0016, j % 4 ? '465666' : '7a8b96', 27)
    for (const i of [0, 52])
      for (const j of [0, end]) {
        const p = at(i, j)
        rod(p, at(i ? 49 : 3, j), 0.005, 'c7ac84', 28)
        rod(p, at(i, j ? end - 3 : 3), 0.005, 'c7ac84', 28)
      }
  }
  function frame(v: CoachCage, col: string, highlight = false) {
    const f = (x: number, y: number, z: number) => xyz([v.x + x * v.w, v.y + y * v.d, (v.z ?? 0) + z * v.h])
    const r = highlight ? 0.0052 : 0.0033
    for (const i of [0, 1])
      for (const j of [0, 1]) {
        const edge = (a: Point, b: Point) => {
          const len = Math.hypot(...mapPoint(a, (x, k) => x - b[k]))
          if (!highlight) {
            rod(a, b, r, col, 28)
            return
          }
          const q = Math.min(0.5, 0.068 / len)
          const tip = (p: Point, d: Point) => mapPoint(p, (x, k) => x + (d[k] - x) * q)
          rod(a, tip(a, b), r, col, 28)
          rod(b, tip(b, a), r, col, 28)
          rod(a, b, 0.0013, col, 28)
        }
        if (v.w) edge(f(0, i, j), f(1, i, j))
        if (v.d) edge(f(i, 0, j), f(i, 1, j))
        if (v.h) edge(f(i, j, 0), f(i, j, 1))
      }
  }
  function mattress(scene: CabinDrawing, fraction: number) {
    const linen = scene.linen && linenView(scene.linen)
    const h = foldPitch(scene.linen)
    for (let i = 0; i < 3; i++) {
      const { x, y, rot } = hinge(i, fraction, h)
      const shape = (
        rx: number,
        ry: number,
        z: number,
        w: number,
        h: number,
        d: number,
        c: string,
        r: number,
        tag = 21
      ) =>
        box(
          x + rx * Math.cos(rot) - ry * Math.sin(rot),
          y + rx * Math.sin(rot) + ry * Math.cos(rot),
          z,
          w,
          h,
          d,
          c,
          tag,
          r,
          rotZ(rot)
        )
      if (linen) {
        const { base, height } = linen
        if (base) mattressPanel(shape, base, 0.566, 0.657, i)
        else shape(0, 0, 0, 0.566, height, 0.657, '736e65', 0.003)
        continue
      }
      shape(0, 0, 0, 0.566, 0.094, 0.657, '414743', 0.027)
      for (const sign of signs) {
        shape(0, sign * 0.034, 0, 0.565, 0.007, 0.658, '938676', 0.003)
        shape(0.138, 0, sign * 0.327, 0.079, 0.033, 0.006, 'ccbd9c', 0.002)
        shape(0.14, 0.006, sign * 0.331, 0.047, 0.005, 0.002, '6f6351', 0.001)
        shape(0.134, -0.003, sign * 0.331, 0.034, 0.004, 0.002, '837559', 0.001)
        if (i === 1) shape(sign * 0.151, 0, 0, 0.046, 0.096, 0.661, '272a25', 0.012)
      }
    }
    const unroll = 1 - ease(fraction / 0.15)
    if (linen) {
      const { pillow, top } = linen
      if (unroll > 0.001) {
        part('pillow', -0.003, h + 0.062, 0, 0.386, 0.138 * unroll, 0.526 * unroll, pillow, 32, 0, rotY(-0.079))
        if (top) {
          const len = 1.184 * unroll
          for (const layer of quiltLayers(top, top.depth, 0.667))
            part(
              'cover',
              0.211 + len * 0.5,
              h + layer.offset,
              0,
              len,
              layer.depth,
              layer.width,
              layer.color,
              top.tag
            )
        }
      }
      if (fraction > 0.91) {
        const loft = (top?.depth ?? 0) * 0.84
        if (top)
          for (const layer of quiltLayers(top, loft, 0.64))
            part(
              'cover',
              0,
              h * 3 + layer.offset - 0.04 * loft,
              0,
              0.53,
              layer.depth,
              layer.width,
              layer.color,
              top.tag
            )
        const bound = h * 3 + loft
        const fast = ease((fraction - 0.91) / 0.09)
        const clasp = bound * 0.68
        const buckle = Math.min(1, bound * 7)
        for (const sign of signs) {
          const z = 0.213 * sign
          box(0, bound / 2, z, 0.571, bound + 0.006, 0.042 * fast, '785435', 21, 0.003)
          box(0.286, clasp, z, 0.007, 0.071 * buckle, 0.051 * fast, 'b89d70', 6, 0.003)
          box(0.29, clasp, z, 0.003, 0.049 * buckle, 0.038 * fast, '392f2b', 21, 0.002)
          box(0.292, clasp - 0.004, z, 0.003, 0.009 * buckle, 0.045 * fast, 'dbc59a', 6, 0.001)
        }
      }
      return
    }
    if (unroll > 0.001) {
      part('pillow', -0.003, 0.158, 0, 0.386, 0.138 * unroll, 0.526 * unroll, 'c3b99e', 32, 0, rotY(-0.079))
      const len = 1.184 * unroll
      part('cover', 0.211 + len * 0.5, 0.123, 0, len, 0.093, 0.667, '93523b', 31)
    }
    if (fraction > 0.91) {
      const fast = ease((fraction - 0.91) / 0.09)
      for (const s of signs) {
        box(s * 0.18, 0.145, 0, 0.048 * fast, 0.299, 0.663, '272e33', 21, 0.009)
        box(s * 0.18, 0.297, 0.046, 0.061, 0.019, 0.078, '93876f', 6, 0.004)
        box(s * 0.18, 0.307, 0.046, 0.036, 0.009, 0.046, seal, 6)
        for (const k of signs) box(s * 0.18, 0.313, 0.046 + 0.019 * k, 0.052, 0.006, 0.009, tin, 6, 0.001)
      }
    }
  }
  function luggage(o: V.FitItem, v: Volume, closed: number | undefined) {
    const w = v.w * dx,
      h = v.h * dy,
      d = v.d * dz
    const cell = o.t === 'cell'
    if (cell) {
      box(0, -0.033, 0, 0.36, 0.35, 0.36, '676c60', 6, 0.022)
      for (const i of signs) {
        box(0, -0.034 + i * 0.151, 0, 0.372, 0.063, 0.373, black, 6, 0.014)
        box(i * 0.113, 0.17, 0, 0.029, 0.09, 0.045, iron, 6)
        for (const j of signs) bolt(i * 0.153, 0.121 * j - 0.03, 0.188, 0.008, steel)
      }
      box(0, 0.201, 0, 0.249, 0.03, 0.044, 'a06a33', 6, 0.01)
      tube(-2 * dx, 0.184, -3 * dz, 0.04, 0.046, iron, 6)
      tube(-2 * dx, 0.213, -3 * dz, 0.032, 0.018, black, 6)
      for (const i of signs) box(-2 * dx + i * 0.012, 0.223, -3 * dz, 0.006, 0.004, 0.018, steel, 6)
      for (const s of signs) {
        box(0.182 * s, -0.037, 0, 0.014, 0.212, 0.289, black, 6)
        for (let j = -4; j <= 4; j++) box(0.191 * s, -0.037, 0.027 * j, 0.006, 0.166, 0.009, '666969', 6)
        box(-0.092, -0.026, 0.183 * s, 0.104, 0.056, 0.009, black, 6)
        for (let i = 0; i < 4; i++) box(-0.123 + 0.018 * i, -0.026, 0.19 * s, 0.011, 0.024, 0.004, '60c7b4', 28)
        for (let i = 0; i < 2; i++) {
          tube(0.043 + i * 0.064, -0.035, 0.184 * s, 0.029, 0.015, steel, 6, rotX(pi / 2))
          tube(0.043 + i * 0.064, -0.035, 0.188 * s, 0.022, 0.014, seal, 6, rotX(pi / 2))
        }
      }
    } else {
      if (closed) {
        for (const side of signs) {
          const x = side * (w / 2 - 0.082)
          box(x, h / 2 + 0.002, 0, 0.032, 0.008, d - 0.002, '88542c', 21, 0.002)
          for (const edge of signs) {
            box(x, 0, (edge * d) / 2, 0.032, h, 0.009, '734222', 21, 0.002)
            box(x, 0.083, edge * (d / 2 + 0.009), 0.048, 0.058, 0.013, steel, 6, 0.003)
            box(x, 0.083, edge * (d / 2 + 0.015), 0.036, 0.028, 0.009, '313737', 6)
          }
        }
      }
      box(0, -0.013, 0, w - 0.03, h - 0.028, d - 0.03, '44504f', 6, 0.012)
      for (let i = 0; i < 3; i++)
        box(0, h / 2 - 0.025 - i * 0.039, 0, w - 0.004, i ? 0.01 : 0.047, d - 0.005, '60665b', 6)
      for (const s of signs) {
        for (let i = -2; i <= 2; i++)
          box(i * w * 0.173, -0.032, s * (d / 2 - 0.016), 0.014, h - 0.088, 0.02, '626c62', 6)
        box(s * (w / 2 - 0.011), 0.073, 0, 0.014, 0.058, 0.134, black, 6)
        box(0.07, -0.032, s * (d / 2 - 0.004), 0.121, 0.064, 0.005, 'c8bc9f', 21)
      }
    }
  }
  function mounted(o: Mounted, power: Energy, links: V.Layout['links']) {
    const [u, v] = o.t === 'pack' ? [4, 3] : V.dimensions(o),
      w = u * dx,
      h = v * (V.wall(o.f) ? dy : dz)
    if (o.t === 'quilt') {
      box(0, 0, 0.009, w - 0.005, h - 0.005, 0.019, '848678', 20, 0.006)
      for (const s of signs) {
        box(0, s * (h / 2 - 0.01), 0.02, w - 0.002, 0.018, 0.006, '393f3b', 21)
        box(s * (w / 2 - 0.01), 0, 0.02, 0.018, h - 0.002, 0.006, '393f3b', 21)
        for (const i of signs) {
          const x = s * (w / 2 - 0.026),
            y = i * (h / 2 - 0.024)
          box(x, y, 0.023, 0.046, 0.044, 0.006, '5c6052', 21)
          bolt(x, y, 0.028, 0.008, 'b6a082')
        }
      }
      return
    }
    box(0, 0, 0.014, w - 0.006, h - 0.005, 0.03, iron, 6, 0.012)
    for (const s of signs)
      for (const i of signs) bolt(s * (w / 2 - 0.014), i * (h / 2 - 0.014), 0.033, 0.006, tin)
    if (o.t === 'lamp') {
      box(0, 0, 0.04, 0.149, 0.25, 0.045, '605d4d', 6, 0.016)
      box(0, 0, 0.067, 0.129, 0.208, 0.046, power.light ? 'ffba69' : 'b0b1a3', power.light ? 23 : 6, 0.02)
      box(0.048, -0.126, 0.053, 0.032, 0.022, 0.018, seal, 6, 0.005)
      box(0.048, -0.126, 0.064, 0.02, 0.012, 0.009, power.light ? 'ffc15e' : 'b6b5aa', 6, 0.002)
      for (const i of [-1, 0, 1]) box(i * 0.052, 0, 0.09, 0.005, 0.231, 0.006, iron, 6)
      for (const s of signs) box(0, s * 0.071, 0.089, 0.15, 0.007, 0.008, steel, 6)
    } else if (o.t === 'heater') {
      box(0, 0, 0.076, w - 0.024, h - 0.024, 0.119, '807961', 6, 0.018)
      box(0, 0.016, 0.138, w - 0.068, 0.163, 0.015, black, 6)
      for (let i = -3; i <= 3; i++) {
        const glowing = power.heat && (power.watts === 210 || i % 2 === 0)
        box(0, 0.017 + i * 0.02, 0.148, w - 0.094, 0.009, 0.012, glowing ? 'fc651f' : '5c5046', glowing ? 23 : 6)
      }
      const twist = power.watts === 210 ? 0.85 : power.heat ? 0 : -0.85
      rod(
        [0.166, -0.095, 0.151],
        [0.166 + 0.018 * Math.sin(twist), -0.095 + 0.018 * Math.cos(twist), 0.151],
        0.0027,
        tin,
        6
      )
      for (const i of [-1, 0, 1]) box(i * 0.15, 0.016, 0.15, 0.009, 0.171, 0.013, iron, 6)
      tube(0.166, -0.095, 0.139, 0.023, 0.02, black, 6, rotX(pi / 2))
    } else if (o.t === 'strip' || o.t === 'pack') {
      box(0, 0, 0.032, w - 0.018, h - 0.012, 0.034, tin, 6, 0.009)
      const n = o.t === 'pack' ? 2 : 3
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 0.073
        tube(x, 0, 0.049, 0.03, 0.006, iron, 6, rotX(pi / 2))
        for (const s of signs) box(x + s * 0.01, 0, 0.053, 0.005, 0.018, 0.005, black, 6)
      }
      const sockets: readonly [V.FitCircuit, number][] =
        o.t === 'strip'
          ? [
              ['light', 1],
              ['motor', -1],
            ]
          : [['heat', -1]]
      for (const [key, sign] of sockets) {
        if (o.t === 'strip' ? links[key]?.feed !== 'strip' : !links.heat) continue
        const x = sign * (o.t === 'strip' ? 0.073 : 0.0365)
        const c = key === 'light' ? 'c8b697' : black
        tube(x, 0, 0.072, 0.024, 0.042, c, 21, rotX(pi / 2))
        const paint = key === 'heat' ? 'b06643' : key === 'motor' ? '51999c' : 'c99a55'
        rod([x, 0, 0.082], [x, -0.034, 0.097], 0.008, paint, 21)
        rod([x, -0.034, 0.097], [0.005, -0.056, 0.041], 0.008, paint, 21)
      }
      if (o.t === 'strip') {
        const cord = power.lines.find((l) => l.key === 'supply')
        const spare = Math.max(0, 30 - (cord?.length || 0))
        for (let j = 0; j < Math.floor(spare / 6); j++) {
          tube(w / 2 - 0.016, -0.053, 0.009 + j * 0.012, 0.029, 0.009, '6a4a34', 6, rotX(pi / 2))
          tube(w / 2 - 0.016, -0.053, 0.012 + j * 0.012, 0.021, 0.01, black, 6, rotX(pi / 2))
        }
      }
      const lit = power.strip || o.t === 'pack'
      const sx = -w / 2 + 0.031
      if (o.t === 'strip') {
        box(sx, 0, 0.052, 0.036, 0.059, 0.01, black, 6, 0.004)
        box(sx, 0, 0.061, 0.027, 0.048, 0.015, lit ? '9f3422' : '5c271f', 6, 0.004, rotX(lit ? -0.17 : 0.17))
      }
      box(sx, 0, 0.071, 0.013, 0.007, 0.003, lit ? '87ffde' : '60372a', lit ? 28 : 6)
    } else if (o.t === 'fan') {
      for (const [r, z, c] of [
        [0.124, 0.066, iron],
        [0.11, 0.132, steel],
        [0.1, 0.139, black],
      ] as const)
        tube(0, 0, z, r, z > 0.1 ? 0.012 : 0.115, c, 6, rotX(pi / 2))
      if (power.spinning) tube(0, 0, 0.146, 0.097, 0.008, steel, 36, rotX(pi / 2))
      else
        for (let j = 0; j < 6; j++) {
          const a = (j * pi) / 3
          box(
            Math.cos(a) * 0.055,
            Math.sin(a) * 0.055,
            0.146,
            0.079,
            0.037,
            0.008,
            '787d77',
            33,
            0.004,
            rotZ(a + 0.33)
          )
        }
      tube(0, 0, 0.15, 0.025, 0.015, steel, 6, rotX(pi / 2))
      for (let j = -4; j <= 4; j++)
        box(0, j * 0.022, 0.158, 2 * Math.sqrt(0.0111 - (j * 0.022) ** 2), 0.005, 0.005, iron, 6)
    } else {
      box(0, 0, 0.03, w - 0.033, h - 0.035, 0.01, black, 6)
      for (let i = -3; i <= 3; i++)
        box(0, i * 0.02, 0.04, w - 0.029, 0.009, 0.018, o.t === 'inlet' ? steel : '998065', 6, 0.003, rotX(0.35))
    }
  }
  function pour(scene: CabinDrawing, bottom: Point, t: number) {
    const mug = V.one(scene.current, 'mug')
    if (!mug) return
    const cup = position(mug)
    const dx = cup[0] - bottom[0],
      dz = cup[2] - bottom[2]
    const length = Math.hypot(dx, dz) || 1
    const right: Point = [dx / length, 0, dz / length],
      front: Point = [-right[2], 0, right[0]]
    const moving = ease((0.5 - Math.abs(t - 0.5)) / 0.36)
    const angle = ease((0.5 - Math.abs(t - 0.5) - 0.11) / 0.25) * 1.903
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const goal = cup.map((x, i) => x - right[i] * 0.237 + (i === 1 ? 0.226 : 0))
    const center = mapPoint(bottom, (x, i) => x + (goal[i] - x) * moving)
    center[1] += 0.125 * Math.sin(moving * Math.PI)
    const bearing: Basis = [
      mapPoint(right, (x, i) => c * x - (i === 1 ? s : 0)),
      mapPoint(right, (x, i) => s * x + (i === 1 ? c : 0)),
      front,
    ]
    if (t > 0.042 && t < 0.958) {
      pose()
      tube(bottom[0], bottom[1] + 0.025, bottom[2], 0.05, 0.048, 'a19d89', 34)
      tube(bottom[0], bottom[1] + 0.051, bottom[2], 0.045, 0.004, '2c2f2e', 6)
    }
    if (t > 0.358 && t < 0.642) {
      const amount = Math.sin(((t - 0.358) * Math.PI) / 0.284)
      const tip = mapPoint(center, (x, i) => x + bearing[1][i] * 0.24)
      const stream = (f: number) =>
        mapPoint(tip, (x, i) => (i === 1 ? x - 0.209 * f * f : x + right[i] * 0.021 * f))
      for (let i = 0; i < 9; i++)
        rod(stream(i / 9), stream((i + 1) / 9), 0.005 * Math.sqrt(amount) * (1 - i / 24), 'd3d6ce', 35)
    }
    pose(center, bearing)
  }
  function drawItem(o: Mounted, scene: CabinDrawing) {
    mark(o.id ? 'obj' + o.id : 'pass')
    if (o.t === 'deck') {
      const v = V.volume(o)
      const w = v.w * dx,
        d = v.d * dz
      pose(position(o), o.f === 'L' ? rotY(pi) : basis)
      box(0, 0, 0, w, 0.046, d, 'a18159', 24, 0.004)
      box(0, 0.009, d / 2, 0.998 * w, 0.027, 0.01, '705536', 24)
      for (const s of signs) {
        const x = s * (w / 2 - 0.08)
        box(x, -0.04, 0, 0.035, 0.032, d, iron, 6)
        box(x, -0.069, -d / 2 + 0.009, 0.033, 0.138, 0.018, steel, 6)
        rod([x, -0.12, -d / 2 + 0.01], [x, -0.049, d * 0.25], 0.013, steel, 6)
      }
    } else if (o.t !== 'pack' && V.movable(o.t)) {
      const step = scene.moving?.get(o.id)
      const piece = step?.piece || o
      const c = position(piece),
        theta = ((step?.turn ?? o.turn) * pi) / 2
      c[1] += step?.lift || 0
      if (o.t === 'mat') {
        if (!piece.fold) {
          c[0] -= 0.568 * Math.cos(theta)
          c[2] += 0.568 * Math.sin(theta)
        }
        c[1] = base + piece.z * dy + (step?.lift || 0)
        pose(c, rotY(theta))
        mattress(scene, step?.amount ?? Number(o.fold))
      } else if (personal.includes(o.t)) {
        c[1] = base + piece.z * dy + (step?.lift || 0)
        pose(c, rotY(theta))
        const t = scene.pouring
        if (o.t === 'flask' && t != null) pour(scene, c, t)
        handheld(
          o.t,
          t == null
            ? scene.water
            : { ...scene.water, fill: ease((t - 0.36) / 0.28), open: t > 0.042 && t < 0.958 }
        )
      } else {
        pose(c, rotY(theta))
        luggage(
          o,
          { ...V.volume(o), w: V.types[o.t].size[0], d: V.types[o.t].size[1] },
          scene.current.boxed?.length
        )
      }
    } else {
      const f = o.f
      pose(
        xyz(o.t === 'pack' ? [5, 0, 13.5] : V.pos(o)),
        f === 'T' ? rotX(pi / 2) : f === 'F' ? rotX(-pi / 2) : f === 'L' ? rotY(pi) : basis
      )
      mounted(o, scene.energy, scene.current.links)
    }
    pose()
  }
  function path(line: CoachLine, scene: CabinDrawing) {
    if (line.pts.length < 2) return
    const duct = line.key === 'duct'
    const radius = (line.spec?.radius || 0.15) * 0.05
    const col = line.short
      ? 'eeac62'
      : line.error
        ? 'ff573c'
        : { supply: 'c28043', heat: 'd46c38', motor: '59989b', light: 'd4af6d', duct: '888981' }[line.key]
    const tag = line.error || scene.circuit === line.key ? 28 : 6
    function wirePoint(p: WirePoint): Point {
      const [x, y, z] = xyz(p),
        r = radius + 0.009
      return [x, Math.max(base + r, Math.min(1.7 - r, y)), Math.max(-0.768 + r, Math.min(0.768 - r, z))]
    }
    const tug = scene.short === line ? scene.loose : null
    const pts = (tug ? tug.points : line.pts).map(wirePoint)
    if (!tug && line.key === 'supply' && line.spec) {
      const p = pts[0]
      tube(...p, 0.029, 0.052, 'dbc89f', 21)
    }
    if (tug) {
      const tip = pts[pts.length - 1],
        last = pts[pts.length - 4],
        goal = wirePoint(tug.goal)
      const length = Math.hypot(...mapPoint(tip, (x, i) => x - last[i])) || 1
      const toward = mapPoint(tip, (x, i) => (x - last[i]) / length)
      const at = (dist: number, offset = 0) =>
        mapPoint(tip, (x, i) => x - dist * toward[i] + (i === 0 ? toward[1] : i === 1 ? -toward[0] : 0) * offset)
      mark('plug')
      rod(at(0.023), at(0.087), 0.028, 'f0d7aa', 21)
      for (const i of signs) rod(at(0, i * 0.012), at(0.025, i * 0.012), 0.004, 'e9b559', 28)
      mark('pass')
      ball(...goal, 0.05, 0.05, 0.05, '81e7c1', 28)
      for (let i = 1; i <= 6; i++)
        ball(...mapPoint(tip, (x, j) => x + ((goal[j] - x) * i) / 7), 0.009, 0.009, 0.009, 'f09664', 28)
    }
    const rigid = scene.current.links[line.key]?.rigid
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i]
      rod(a, b, radius, col, tag)
      if (duct && !rigid) {
        const n = Math.floor(Math.hypot(...mapPoint(a, (x, j) => x - b[j])) / 0.035)
        const at = (t: number) => mapPoint(a, (x, j) => x + (b[j] - x) * t)
        for (let k = 0; k < n; k++) rod(at(k / n), at((k + 0.31) / n), radius + 0.0025, '575b5b', 6)
      }
      if (i < pts.length - 1) ball(...b, radius * 2, radius * 2, radius * 2, col, tag)
    }
    for (const [index, p] of (tug ? tug.mounts : line.clamps || []).entries()) {
      const active = scene.circuit === line.key
      if (active && !tug) mark('fix' + index)
      const [x, y, z] = wirePoint(p.at),
        ceiling = p.at[2] === 34
      const color = p.issue
        ? 'ff4838'
        : {
            tape: 'b9ad84',
            cloth: 'a49f8e',
            electric: '27272d',
            tie: 'd5c3a1',
            clip: 'd1d0c1',
            clamp: '64676b',
            bracket: 'b98750',
            screw: 'aa9d85',
          }[p.kind]
      const [du, dv, dh] = p.axis
      const wall = p.at[1] === 0 || p.at[1] === 32
      const normal: Point = wall ? [0, 0, p.at[1] === 0 ? -1 : 1] : [0, ceiling ? -1 : 1, 0]
      const axis: Point = wall ? [du, dh, 0] : [du, 0, -dv]
      const size = Math.hypot(...axis)
      const along: Point = size ? mapPoint(axis, (t) => t / size) : [1, 0, 0]
      const cross = mapPoint(
        normal,
        (_, i) => along[(i + 1) % 3] * normal[(i + 2) % 3] - along[(i + 2) % 3] * normal[(i + 1) % 3]
      )
      pose([x, y, z], [cross, along, normal])
      const tape = ['tape', 'cloth', 'electric'].includes(p.kind)
      const flange = p.kind === 'bracket'
      const tight = p.kind === 'tie'
      const satin = tape ? 21 : 6
      const width = (tight ? 0.008 : tape ? 0.027 : p.kind === 'screw' ? 0.015 : 0.02) * (active ? 1.4 : 1)
      const r = radius + 0.003
      const renderTag = p.issue ? 28 : satin
      const widthEnd = tape ? 0.03 : tight ? 0.01 : 0.019
      for (const s of signs) {
        const x = s * (r + widthEnd / 2)
        box(x, 0, -radius - 0.004, widthEnd + 0.005, width, tape ? 0.003 : 0.007, color, renderTag, 0.001)
        if (!tape && !tight) {
          bolt(x, 0, -radius + 0.001, 0.006, tin)
          box(x, 0, -radius + 0.004, 0.008, 0.0015, 0.002, iron, 6, 0.0005, rotZ(s * 0.56))
        }
        box(s * r, 0, -radius / 2, 0.004, width, radius + 0.005, color, renderTag, 0.001)
      }
      for (let j = 0; j < 10; j++) {
        const theta = (pi * (j + 0.5)) / 10
        box(
          r * Math.cos(theta),
          0,
          r * Math.sin(theta),
          r * 0.342,
          width,
          tape ? 0.003 : 0.005,
          color,
          renderTag,
          0.001,
          rotY(pi / 2 - theta)
        )
      }
      if (flange) box(0, -width * 0.75, -radius * 0.49, r * 2.7, 0.012, r * 1.65, '9b7b57', 6, 0.002)
      if (tight) box(r, 0, r * 0.53, 0.011, 0.015, 0.014, 'cbbd9d', 6, 0.002)
      if (active && p.pinIndex === scene.focusPin && (scene.focusPin ?? -1) >= 0)
        for (const s of signs)
          box(0, s * (width * 0.55 + 0.004), r + 0.006, 2 * r + 0.012, 0.005, 0.004, 'ffbe55', 28)
      pose()
      mark('pass')
    }
  }
  function cage(v: CoachCage) {
    const w = v.w * dx - 0.049,
      d = v.d * dz - 0.048,
      h = v.h * dy
    pose(xyz([v.x + v.w / 2, v.y + v.d / 2, 0]), basis)
    box(0, 0.128, 0, w, 0.049, d, iron, 6)
    for (const s of signs)
      for (const k of signs) {
        const x = s * (w / 2 - 0.059),
          z = k * (d / 2 - 0.059)
        tube(x, 0.061, z, 0.058, 0.041, seal, 6, rotX(pi / 2))
        tube(x, 0.061, z, 0.033, 0.047, steel, 6, rotX(pi / 2))
        box(x, 0.061, z, 0.048, 0.012, 0.051, iron, 6, 0.002, rotZ(((v.travel || 0) * dx) / 0.058))
        box(x, 0.107, z, 0.091, 0.021, 0.06, tin, 6)
        tube((s * w) / 2, h / 2 + 0.052, (k * d) / 2, 0.016, h - 0.109, steel, 6)
      }
    for (const s of signs) {
      for (let i = 0; i <= 6; i++) {
        box((s * w) / 2, 0.17 + i * 0.149, 0, 0.015, 0.012, d, steel, 6)
        box(0, 0.17 + i * 0.149, (s * d) / 2, w, 0.012, 0.015, steel, 6)
      }
      for (let i = -3; i <= 3; i++) {
        box((s * w) / 2, 0.621, (i * d) / 8, 0.011, 0.892, 0.011, steel, 6)
        box((i * w) / 8, 0.621, (s * d) / 2, 0.011, 0.892, 0.011, steel, 6)
      }
      for (const i of signs) {
        box(i * w * 0.237, 0.408, s * d * 0.24, w * 0.464, 0.515, d * 0.463, '9c764f', 24)
        box(i * w * 0.237, 0.409, s * d * 0.24, 0.054, 0.522, d * 0.47, 'c0925d', 21)
        const x = i * w * 0.237 + 0.082,
          z = s * d * 0.473
        box(x, 0.457, z, 0.081, 0.11, 0.003, 'ded2b6', 21, 0.001)
        for (let j = 0; j < 9; j++)
          box(x - 0.031 + j * 0.0076, 0.435, z + s * 0.002, j % 3 ? 0.0025 : 0.004, 0.034, 0.001, '39332b', 6)
        for (let j = 0; j < 3; j++)
          box(x - 0.006, 0.49 - 0.007 * j, z + s * 0.002, j === 1 ? 0.049 : 0.036, 0.002, 0.001, '897e6d', 21)
      }
    }
    box(-w * 0.13, 0.841, 0, w * 0.648, 0.343, d * 0.876, 'b08e62', 24)
    box(-w * 0.13, 0.843, 0, 0.046, 0.349, d * 0.88, '765f43', 24)
    for (const s of signs) {
      box(-w * 0.13, 0.845, s * d * 0.438, 0.235, 0.106, 0.005, 'c5ac7f', 21)
      for (const side of signs) {
        const x = -w * 0.13 + side * 0.058
        box(x, 0.845, s * d * 0.443, 0.009, 0.066, 0.003, '513823', 21)
        for (const j of signs)
          rod([x, 0.878, s * d * 0.443], [x + j * 0.019, 0.854, s * d * 0.443], 0.004, '513823', 21)
      }
    }
    pose()
  }
  return function draw(scene: CabinDrawing) {
    if (scene.open && scene.overview) {
      workSurface('F', scene.editing?.f === 'F')
      if (scene.wallNear) workSurface(scene.wallNear, scene.editing?.f === scene.wallNear, scene.wallPad)
      mark('pass')
      box(0, -0.099, 0, 2.59, 0.1, 1.625, '333e4a', 6, 0.009)
      box(0, -0.047, 0, 2.604, 0.036, 1.642, iron, 6, 0.006)
      for (const s of signs) {
        box(0, -0.012, s * 0.812, 2.6, 0.044, 0.018, tin, 6)
        box(1.3, -0.092, s * 0.55, 0.06, 0.057, 0.249, '923d2a', 6)
        for (let i = 0; i < 4; i++) box(1.333, -0.093, s * (0.475 + 0.049 * i), 0.006, 0.042, 0.021, 'daa468', 6)
        if (scene.wallNear) box(1.27, 0.856, scene.wallNear === 'L' ? 0.79 : -0.79, 0.06, 1.76, 0.089, steel, 6)
      }
      box(1.277, 0.008, 0, 0.042, 0.029, 1.583, 'ad9e86', 6)
      for (let i = -4; i <= 4; i++) tube(1.277, 0.027, i * 0.168, 0.008, 0.006, iron, 6)
      if (scene.frontVisible) box(-1.285, 1.768, 0, 0.107, 0.05, 1.694, tin, 6)
    } else if (scene.open) workSurface(scene.face, !!scene.editing || !!scene.circuit, scene.wallPad)
    else
      for (const o of scene.current.items)
        if (o.t === 'inlet' || o.t === 'vent') {
          const [x, y, z] = xyz(V.pos(o)),
            top = o.f === 'T'
          pose(
            [x, top ? 1.863 : y, top ? z : Math.sign(z) * 0.89],
            top ? rotX(-pi / 2) : z < 0 ? rotY(pi) : basis
          )
          box(0, 0, 0, 0.21, 0.21, 0.021, steel, 8)
          box(0, 0, 0.012, 0.178, 0.154, 0.013, black, 8)
          for (let i = -3; i <= 3; i++) box(0, i * 0.021, 0.018, 0.184, 0.012, 0.018, tin, 8, 0.002, rotX(0.46))
          pose()
        }
    if (scene.current.pack && (!scene.overview || !scene.open || scene.wallNear === 'L'))
      drawItem({ id: 0, t: 'pack', f: 'L', u: 3, v: 12 }, scene)
    for (const o of scene.current.items) {
      if (scene.open && scene.overview) {
        if (o.f === 'T' || (V.wall(o.f) && o.f !== scene.wallNear && o.t !== 'deck')) continue
        drawItem(o, scene)
        continue
      }
      if (scene.open && scene.face === 'T' && o.f !== 'T') continue
      if (scene.open && V.wall(scene.face) && o.f !== scene.face && (o.f !== 'F' || o.t === 'quilt')) continue
      if (scene.open && scene.face === 'F' && o.f === 'T') continue
      drawItem(o, scene)
    }
    mark('pass')
    for (const l of scene.energy.lines) {
      if (scene.open && scene.overview) {
        const [a, b] = V.circuits[l.key]
        const mountedOn = V.one(scene.current, b)?.f
        if (mountedOn && mountedOn !== scene.wallNear) continue
        if (a === 'pack' && scene.wallNear !== 'L') continue
      }
      path(l, scene)
    }
    for (const id of scene.blockers || []) {
      const o = V.item(scene.current, id)
      if (o) frame(V.volume(o), 'ff6d46', true)
    }
    if (scene.open && scene.editing && !scene.moving?.size)
      frame(V.volume(scene.editing), scene.status ? 'ff6048' : 'ffbc60', true)
    if (scene.circuit && scene.choice && scene.hover) {
      const at = xyz
      for (const [i, pin] of scene.choice.pins.entries()) {
        mark('pin' + i)
        ball(...at(pin.at), 0.062, 0.062, 0.062, 'ffbf60', 28)
      }
      mark('pass')
      ball(...at(scene.hover), 0.053, 0.053, 0.053, '8ddfd6', 28)
    }
    if (scene.rolling) {
      for (const c of scene.rolling) cage(c)
    } else if (!scene.moving?.size && (scene.overview || scene.face !== 'T' || !scene.open))
      for (const c of scene.cages) {
        if (scene.ghost) frame(c, '80d9c8')
        else cage(c)
      }
    mark('')
  }
}

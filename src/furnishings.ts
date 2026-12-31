import { mattressPanel } from './cabin/mattress.ts'
import { linenView, quiltLayers } from './cabin/linen.ts'
import type { Builder, Fitting, Furniture, Point } from './coachwork'

const iron = 0x364353
const nickel = 0x95a4a3
const brass = 0xd9a052
const leather = 0x774533
const canvas = 0x233e48
const floor = 0.006
const dry = { shell: 0x367a77, trim: 0x235557, lining: 0xead3a5, tape: 0xb89366 }
const wet = { shell: 0x2d5559, trim: 0x1c4048, lining: 0xb8aa91, tape: 0x877459 }
type Cloth = typeof dry

function fabric(
  m: Builder,
  rows: number,
  columns: number,
  point: (u: number, v: number) => Point,
  color: (row: number, column: number) => number
) {
  let previous: Point[] = []
  for (let i = 0; i <= rows; i++) {
    const edge: Point[] = []
    for (let j = 0; j <= columns; j++) {
      edge.push(point(i / rows, j / columns))
      if (i && j) m.quad(previous[j - 1], previous[j], edge[j], edge[j - 1], color(i - 1, j - 1))
    }
    previous = edge
  }
}

function covers(m: Builder, b: Fitting, y: number, cloth: Cloth, bag = false, rear = false) {
  const z = b.z + b.width / 2
  const x = b.x + b.length * (rear ? 0.82 : 0.18)
  m.cloth('pillow', [x, y + 0.064, z], [b.length * 0.214, 0.136, b.width * 0.73], cloth.lining)
  m.cloth(
    'cover',
    [b.x + b.length * (rear ? 0.375 : 0.625), y + 0.033, z],
    [b.length * 0.695, bag ? 0.127 : 0.098, b.width * 0.98],
    bag ? cloth.shell : 0x93523b
  )
}

function buckle(m: Builder, x: number, y: number, z: number) {
  m.block(x, y, z, 0.066, 0.047, 0.013, brass, 0.005)
  m.block(x, y, z + 0.007, 0.041, 0.025, 0.006, leather)
}

function bedroll(m: Builder, b: Fitting, cloth: Cloth) {
  const x = b.x + b.length / 2
  const z = b.z + b.width / 2
  const y = floor + 0.172
  m.tube([x - 0.18, y, z], [x + 0.18, y, z], 0.165, cloth.shell, 20)
  for (const s of [-1, 1]) {
    const a = x + s * 0.105
    m.tube([a - 0.023, y, z], [a + 0.023, y, z], 0.172, leather, 20)
    buckle(m, a, y + 0.04, z + 0.167)
    fabric(
      m,
      36,
      2,
      (u, v) => {
        const angle = u * 4 * Math.PI
        const radius = 0.015 + 0.123 * u + v * 0.024
        return [x + s * 0.182, y + Math.cos(angle) * radius, z + Math.sin(angle) * radius]
      },
      (_, j) => (j ? cloth.lining : cloth.trim)
    )
  }
  m.beam([x - 0.105, y + 0.165, z], [x + 0.105, y + 0.165, z], 0.029, 0.046, leather)
}

function boundMattress(m: Builder, b: Fitting, cloth: Cloth) {
  const x = b.x + b.length / 2
  const z = b.z
  m.block(x, floor + 0.4, z + 0.104, b.length - 0.032, 0.8, 0.18, cloth.lining, 0.042)
  m.block(x, floor + 0.4, z + 0.217, b.length - 0.056, 0.74, 0.075, cloth.trim, 0.033)
  m.cloth('cover', [x, floor + 0.41, z + 0.265], [b.length - 0.094, 0.129, 0.743], 0x773929, true)
  for (const offset of [-0.49, 0.49]) {
    const a = x + offset
    m.block(a, floor + 0.403, z + 0.37, 0.054, 0.732, 0.016, leather)
    m.beam([a, floor + 0.769, z + 0.37], [a, floor + 0.806, z + 0.168], 0.015, 0.054, leather)
    m.block(a, floor + 0.804, z + 0.101, 0.054, 0.015, 0.14, leather)
    buckle(m, a, floor + 0.513, z + 0.382)
  }
}

function foldingBed(m: Builder, b: Fitting, cloth: Cloth, folded: boolean, rear: boolean) {
  const x = b.x + b.length / 2
  const hinge = 0.234
  const pivot = 0.097
  const point = (a: number, y: number, z: number): Point =>
    folded ? [x + a, hinge + z - pivot, b.z + 0.03 + pivot - y] : [x + a, hinge + y, b.z + 0.03 + z]
  const panel = (y: number, z: number, h: number, w: number, color: number, bevel: number) =>
    m.block(...point(0, y, z), b.length - 0.042, folded ? w : h, folded ? h : w, color, bevel)
  panel(0.006, 0.281, 0.029, 0.526, 0xb47c50, 0.007)
  panel(0.064, 0.281, 0.092, 0.52, cloth.lining, 0.022)
  for (const edge of [0.025, 0.536]) {
    m.tube(point(-0.882, 0, edge), point(0.882, 0, edge), 0.018, iron)
  }
  for (const side of [-1, 1]) {
    const a = side * 0.705
    m.block(x + a, hinge - 0.043, b.z + 0.067, 0.093, 0.081, 0.13, iron, 0.008)
    m.tube(point(a - 0.059, 0, pivot), point(a + 0.059, 0, pivot), 0.026, nickel)
    const foot = (z: number) => (folded ? point(a - side * 0.19, -0.041, z) : point(a, -hinge + floor + 0.014, z))
    for (const edge of [0.154, 0.478]) {
      m.tube(point(a, -0.028, edge), foot(edge), 0.014, nickel)
      m.tube(point(a, -0.028, edge - 0.026), point(a, -0.028, edge + 0.026), 0.021, iron)
    }
    m.tube(foot(0.131), foot(0.501), 0.014, iron)
    if (folded) {
      const anchor = hinge - pivot
      m.block(x + side * 0.42, anchor + 0.281, b.z + 0.153, 0.055, 0.55, 0.014, leather)
      m.block(x + side * 0.42, anchor + 0.556, b.z + 0.085, 0.055, 0.013, 0.148, leather)
      buckle(m, x + side * 0.42, anchor + 0.411, b.z + 0.165)
    }
  }
  if (folded) {
    m.tube([x - 0.769, 0.756, b.z + 0.094], [x + 0.764, 0.756, b.z + 0.094], 0.083, cloth.shell, 16)
    for (const a of [-0.588, 0.507]) {
      m.tube([x + a, 0.756, b.z + 0.094], [x + a + 0.055, 0.756, b.z + 0.094], 0.087, leather, 14)
      buckle(m, x + a + 0.027, 0.762, b.z + 0.182)
    }
    m.block(x - 0.312, 0.885, b.z + 0.095, 0.638, 0.129, 0.156, cloth.lining, 0.062)
    m.block(x - 0.312, 0.881, b.z + 0.095, 0.075, 0.134, 0.167, canvas, 0.026)
  } else {
    covers(m, { ...b, z: b.z + 0.04, width: 0.54 }, hinge + 0.106, cloth, false, rear)
  }
}

function tailored(m: Builder, b: Fitting, f: Furniture, cloth: ReturnType<typeof linenView>) {
  const { base, top, height, pillow } = cloth
  const x = b.x + b.length / 2
  const standing = f.bed === 'upright'
  const width = standing ? 0.77 : b.width - 0.032
  const z = standing ? b.z + 0.031 : b.z + b.width / 2
  const y = standing ? floor + 0.4 : floor + 0.009
  if (base) {
    mattressPanel(
      (dx, dy, dz, l, h, w, color, r, tag = 21) => {
        const offset = height * 0.5 + dy
        m.block(
          x + dx,
          y + (standing ? dz : offset),
          z + (standing ? offset : dz),
          l,
          standing ? w : h,
          standing ? h : w,
          Number.parseInt(color, 16),
          r,
          tag
        )
      },
      base,
      b.length - 0.043,
      width
    )
  } else
    m.block(
      x,
      y + (standing ? 0 : 0.004),
      z + (standing ? 0.004 : 0),
      b.length - 0.043,
      standing ? width : 0.008,
      standing ? 0.008 : width,
      0x736e65,
      0.003,
      21
    )
  if (!standing) {
    const head = b.x + b.length * (f.head === 'rear' ? 0.82 : 0.18)
    m.cloth(
      'pillow',
      [head, y + height + 0.063, z],
      [b.length * 0.211, 0.14, width * 0.76],
      Number.parseInt(pillow, 16)
    )
  }
  const loft = top ? Math.min(top.depth, standing ? 0.35 - height : 1) : 0
  if (top) {
    const mid = standing ? x : b.x + b.length * (f.head === 'rear' ? 0.375 : 0.625)
    const len = b.length * (standing ? 0.94 : 0.704)
    const layers = quiltLayers(top, loft, width + (standing ? -0.044 : 0.009), width + 0.028)
    for (const { offset, depth, width: w, color } of layers) {
      m.cloth(
        'cover',
        [mid, y + (standing ? 0 : height + offset), z + (standing ? height + offset : 0)],
        [len, depth, w],
        Number.parseInt(color, 16),
        standing,
        top.tag
      )
    }
  }
  if (standing) {
    const edge = z + height + loft * 0.96 + 0.012
    for (const off of [-0.49, 0.49]) {
      m.block(x + off, y, edge, 0.048, width + 0.013, 0.012, leather)
      m.beam([x + off, y + width / 2, edge], [x + off, y + width / 2, z], 0.014, 0.048, leather)
      buckle(m, x + off, y + 0.12, edge + 0.007)
    }
  }
}

export function bedding(m: Builder, f: Furniture) {
  const b = f.bedding
  if (!b) return
  if (f.linen) return tailored(m, b, f, linenView(f.linen))
  const cloth = f.damp ? wet : dry
  switch (f.bed) {
    case 'roll':
      return bedroll(m, b, cloth)
    case 'upright':
      return boundMattress(m, b, cloth)
    case 'folded':
    case 'flat':
      return foldingBed(m, b, cloth, f.bed === 'folded', f.head === 'rear')
    case 'mat':
    case 'bag': {
      const bag = f.bed === 'bag'
      if (!bag) {
        const x = b.x + b.length / 2
        const z = b.z + b.width / 2
        m.block(x, floor + 0.082, z, b.length - 0.027, 0.164, b.width - 0.027, cloth.lining, 0.036)
        m.block(x, floor + 0.055, z, b.length - 0.023, 0.019, b.width - 0.023, cloth.tape, 0.008)
      }
      const base = bag ? floor : floor + 0.157
      covers(m, b, base, cloth, bag, f.head === 'rear')
    }
  }
}

export function locker(m: Builder, f: Furniture) {
  if (!f.locker) return
  const b = f.locker
  const x = b.x + b.length / 2
  const z = b.z + b.width / 2
  m.block(x, floor + 0.107, z, 0.355, 0.214, 0.335, 0x984331, 0.018)
  m.block(x, floor + 0.023, z, 0.36, 0.028, 0.34, iron, 0.009)
  m.block(x, 0.208, z, 0.372, 0.029, 0.351, iron, 0.008)
  m.block(x, 0.248, z, 0.37, 0.061, 0.35, 0xc55c38, 0.018)
  m.block(x, 0.177, z + 0.169, 0.098, 0.034, 0.006, 0xd8bf89, 0.003)
  for (const side of [-1, 1]) {
    const a = x + side * 0.113
    m.block(a, 0.202, z + 0.176, 0.048, 0.097, 0.014, iron, 0.005)
    m.block(a, 0.199, z + 0.186, 0.032, 0.052, 0.014, nickel, 0.005)
    m.tube([a - 0.022, 0.228, z + 0.19], [a + 0.022, 0.228, z + 0.19], 0.008, brass)
    m.block(x, 0.281, z + side * 0.113, 0.302, 0.01, 0.021, 0xe87d4d, 0.005)
    const hx = x + side * 0.083
    m.block(hx, 0.279, z, 0.051, 0.018, 0.058, iron, 0.008)
    m.tube([hx, 0.28, z], [hx, 0.332, z], 0.012, nickel)
  }
  m.tube([x - 0.094, 0.332, z], [x + 0.094, 0.332, z], 0.018, iron, 10)
}

function power(m: Builder, rack: Fitting | null, battery: Furniture['battery'], x: number) {
  const y = rack ? 0.132 : 1.115
  const z = rack ? rack.z + rack.width / 2 : 0.105
  if (rack) {
    for (const s of [-1, 1]) {
      const a = x + s * 0.15
      m.block(a, floor + 0.015, z, 0.051, 0.03, 0.377, iron, 0.006)
      m.beam([a, 0.028, z - 0.16], [a, y, z - 0.085], 0.026, 0.034, nickel)
      m.beam([a, 0.028, z + 0.16], [a, y, z + 0.085], 0.026, 0.034, nickel)
    }
  }
  m.block(x, y + 0.015, z, 0.376, 0.03, 0.2, iron, 0.009)
  m.block(x, y + 0.116, z - 0.085, 0.374, 0.231, 0.031, iron, 0.009)
  for (const s of [-1, 1]) {
    m.block(x + s * 0.169, y + 0.055, z + 0.013, 0.024, 0.06, 0.168, nickel, 0.007)
    m.block(x + s * 0.134, y + 0.022, z + 0.101, 0.052, 0.016, 0.005, brass)
  }
  if (battery === 'socket') {
    m.block(x, y + 0.112, z - 0.067, 0.126, 0.066, 0.037, canvas, 0.009)
    for (const s of [-1, 1]) {
      const a = x + s * 0.033
      m.tube([a, y + 0.112, z - 0.049], [a, y + 0.112, z - 0.026], 0.011, brass)
    }
  } else if (battery === 'pack') {
    m.block(x, y + 0.105, z + 0.012, 0.311, 0.154, 0.161, 0x526772, 0.013)
    m.block(x, y + 0.174, z + 0.012, 0.314, 0.042, 0.166, canvas, 0.011)
    m.block(x, y + 0.107, z + 0.093, 0.13, 0.05, 0.006, 0xd7c9a9, 0.002)
    for (const s of [-1, 1]) {
      const a = x + s * 0.117
      m.block(a, y + 0.198, z + 0.017, 0.044, 0.018, 0.058, s === 1 ? 0xc76441 : iron, 0.005)
      m.block(x + s * 0.063, y + 0.205, z + 0.017, 0.018, 0.035, 0.027, iron, 0.004)
    }
    m.tube([x - 0.067, y + 0.222, z + 0.017], [x + 0.067, y + 0.222, z + 0.017], 0.013, leather)
  }
}

function heater(m: Builder, x: number, on: boolean) {
  const y = 1.233
  m.block(x, y, 0.026, 0.454, 0.148, 0.049, iron, 0.012)
  m.block(x, y, 0.094, 0.418, 0.221, 0.132, 0xd6bf95, 0.031)
  m.block(x - 0.052, y, 0.159, 0.247, 0.153, 0.021, iron, 0.01)
  for (let i = -2; i <= 2; i++) {
    m.block(x - 0.052, y + 0.026 * i, 0.174, 0.241, 0.011, 0.022, 0x9c9786, 0.004)
  }
  const dial = x + 0.133
  m.tube([dial, y - 0.018, 0.154], [dial, y - 0.018, 0.186], 0.035, iron, 12)
  const direction = on ? 1 : -1
  m.beam([dial, y - 0.018, 0.187], [dial + direction * 0.02, y + 0.002, 0.187], 0.007, 0.007, 0xead3a5)
  m.tube([dial, y + 0.047, 0.158], [dial, y + 0.047, 0.166], 0.014, on ? 0xff883e : 0x68372b)
}

function curtains(m: Builder, width: number) {
  const top = 1.555
  const half = width / 2
  m.tube([0.033, top, 0.016], [0.033, top, width - 0.016], 0.012, brass)
  for (const s of [-1, 1]) {
    const length = half - 0.035
    const folds = Math.round(length / 0.102)
    const heights = [0, 0.035, 0.94, 0.966, 1]
    fabric(
      m,
      heights.length - 1,
      folds * 3,
      (u, v) => {
        const drop = heights[Math.round(u * (heights.length - 1))]
        const wave = Math.cos(2 * Math.PI * folds * v)
        return [
          0.032 + 0.017 * wave - 0.006 * drop,
          top - 0.01 - drop * (0.619 + 0.006 * wave + 0.01 * Math.sin(5 * v)),
          half + s * (0.003 + length * v + 0.028 * drop ** 3 * (1 - v)),
        ]
      },
      (i) => (i === 2 ? 0xb2916d : i === 1 ? 0x465968 : 0x293e4b)
    )
    for (let i = 0; i < folds; i++) {
      const z = half + s * (0.003 + (length * (i + 0.5)) / folds)
      m.block(0.03, top - 0.003, z, 0.038, 0.04, 0.023, leather, 0.005)
    }
  }
}

export function equipment(m: Builder, f: Furniture) {
  if (f.curtain) {
    m.handle = 'curtain'
    curtains(m, f.width)
    m.handle = ''
  }
  const x = f.rack ? f.rack.x + f.rack.length / 2 : f.length * 0.65
  if (f.rack || f.battery !== 'none') power(m, f.rack, f.battery, x)
  if (f.heater !== 'none') {
    const h = 0.71
    if (f.battery !== 'none') {
      const cable: Point = [x, 1.18, 0.024]
      m.tube([h + 0.202, 1.18, 0.024], cable, 0.01, iron)
      if (f.rack) {
        m.tube(cable, [x, 0.246, 0.024], 0.01, iron)
        m.tube([x, 0.246, 0.024], [x, 0.246, f.rack.z + 0.11], 0.01, iron)
      }
    }
    m.handle = 'heater'
    heater(m, h, f.heater === 'on')
    m.handle = ''
  }
}
